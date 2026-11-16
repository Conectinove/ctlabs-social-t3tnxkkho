import pb from '@/lib/pocketbase/client'
import { listConnectors } from '@/lib/skipConnectors'

/**
 * Sentimento de comentários — análise REAL, via OpenAI conectada do usuário
 * (toolkit "openai", ferramenta OPENAI_CHAT_COMPLETION, canal de execução
 * real do Skip). Os comentários vêm da coleção `comments`, filtrados pelos
 * posts do usuário e pelo período do relatório. Nada é simulado: sem IA
 * conectada ou sem comentários, a UI mostra "—" honesto.
 */

export interface SentimentComment {
  id: string
  content: string
  post: string
  author: string
  created: string
}

export interface SentimentResult {
  positive: number
  neutral: number
  negative: number
  total: number
  /** Exemplos reais (até 2 por categoria) devolvidos pela análise. */
  examples: {
    positive: string[]
    neutral: string[]
    negative: string[]
  }
  /** Resumo em uma frase gerado pela IA (ou null). */
  summary: string | null
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export async function isOpenAiConnected(): Promise<boolean> {
  try {
    const states = await listConnectors()
    return states.some((s) => s.toolkit === 'openai' && s.status === 'connected')
  } catch {
    return false
  }
}

/** Comentários reais nos posts do usuário dentro do período (created >= from). */
export async function fetchPeriodComments(
  userId: string,
  fromDate?: string,
  toDate?: string,
  limit = 120,
): Promise<SentimentComment[]> {
  if (!userId) return []
  // Posts do usuário no período — base para filtrar os comentários.
  const postsFilter = toDate
    ? `author = '${userId}' && created >= '${fromDate}' && created <= '${toDate}'`
    : `author = '${userId}' && created >= '${fromDate}'`
  const posts = await pb.collection('posts').getFullList<Record<string, unknown>>({
    filter: postsFilter,
    fields: 'id',
    batch: 5,
  })
  const postIds = posts.map((p) => String(p.id))
  if (!postIds.length) return []

  // A API do PocketBase não aceita OR gigante de forma confiável em
  // getFullList — busca por batch de IDs de posts.
  const comments: SentimentComment[] = []
  const CHUNK = 25
  for (let i = 0; i < postIds.length; i += CHUNK) {
    const chunk = postIds.slice(i, i + CHUNK)
    const filter = `post in ("${chunk.join('","')}") && created >= '${fromDate}'`
    const page = await pb.collection('comments').getList<SentimentComment>(1, limit, {
      filter,
      sort: '-created',
      fields: 'id,content,post,author,created',
    })
    comments.push(...page.items)
    if (comments.length >= limit) break
  }
  return comments.slice(0, limit)
}

const SYSTEM_PROMPT = `Você é um analista de sentimento para um criador de conteúdo. Recebe uma lista de comentários (numerados) e devolve EXCLUSIVAMENTE um JSON válido, sem texto ao redor, no formato:
{"positive": n, "neutral": n, "negative": n, "summary": "uma frase curta em português", "examples": {"positive": ["..."], "neutral": ["..."], "negative": ["..."]}}
Regras: positive+neutral+negative = total de comentários recebidos; examples contém até 2 trechos REAIS (recortados, máx. 140 caracteres) por categoria, escolhidos dos comentários recebidos; se uma categoria não tiver exemplos, use [].`

/** Chama a OpenAI conectada do usuário (execução real do Skip). */
export async function analyzeSentimentWithOpenAi(
  comments: SentimentComment[],
): Promise<SentimentResult> {
  const { execute } = await import('@/lib/skipConnectors')
  const numbered = comments
    .slice(0, 80)
    .map((c, i) => `${i + 1}. ${c.content.replace(/\s+/g, ' ').slice(0, 300)}`)
    .join('\n')

  const result = await execute('OPENAI_CHAT_COMPLETION', {
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: numbered },
    ],
    temperature: 0,
  })
  if (!result.successful) {
    throw new Error(result.error || 'Falha na análise de sentimento.')
  }

  // A OpenAI (Composio) devolve o texto em data.choices[0].message.content.
  let text: string | null = null
  const data = result.data
  if (isRecord(data) && Array.isArray(data.choices) && data.choices.length > 0) {
    const first = data.choices[0]
    if (isRecord(first) && isRecord(first.message) && typeof first.message.content === 'string') {
      text = first.message.content
    }
  }
  if (!text && isRecord(data) && typeof data.content === 'string') text = data.content
  if (!text) throw new Error('Resposta inesperada da análise de sentimento.')

  // Tolerante: recorta o primeiro {...} balanceado do texto.
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('A IA não devolveu o JSON esperado.')
  let parsed: unknown
  try {
    parsed = JSON.parse(text.slice(start, end + 1))
  } catch {
    throw new Error('A IA não devolveu o JSON esperado.')
  }
  if (!isRecord(parsed)) throw new Error('A IA não devolveu o JSON esperado.')

  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const positive = num(parsed.positive)
  const neutral = num(parsed.neutral)
  const negative = num(parsed.negative)
  if (positive === null || neutral === null || negative === null) {
    throw new Error('A IA não devolveu as contagens de sentimento.')
  }
  const strArr = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, 2) : []

  const ex = isRecord(parsed.examples) ? parsed.examples : {}
  return {
    positive,
    neutral,
    negative,
    total: positive + neutral + negative,
    summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary : null,
    examples: {
      positive: strArr(ex.positive),
      neutral: strArr(ex.neutral),
      negative: strArr(ex.negative),
    },
  }
}
