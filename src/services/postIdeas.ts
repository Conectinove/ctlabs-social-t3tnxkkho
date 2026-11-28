import { isOpenAiConnected } from '@/services/commentSentiment'

/**
 * Ideias de post com IA — o MESMO canal real de IA do resto do portal:
 * toolkit "openai" (conectado pelo usuário via ConnectorButton) e a
 * ferramenta OPENAI_CHAT_COMPLETION, exatamente como o resumo do dashboard
 * e a análise de sentimento. Nada é simulado: sem OpenAI conectada o
 * chamador mostra o convite para conectar — nunca texto fabricado.
 */

export { isOpenAiConnected }

export interface PostIdea {
  /** Gancho curto (primeira linha do post sugerido). */
  hook: string
  /** Descrição curta do que o post aborda. */
  description: string
}

/** Contexto REAL: resumo dos posts recentes do próprio usuário. */
export interface PostIdeaContext {
  totalPosts: number
  lines: string
}

const SYSTEM_PROMPT = `Você é estrategista de conteúdo do portal Ctlabs Social. Recebe o histórico REAL dos posts recentes de um criador (tema e engajamento: curtidas/comentários) e responde EXCLUSIVAMENTE um JSON válido, sem texto ao redor, no formato:
{"ideas":[{"hook":"gancho curto de primeira linha do post","description":"1 ou 2 frases explicando o post"}]}
Regras: gere 3 a 5 ideias; baseie-se SOMENTE nos temas do histórico recebido (varie ângulos: o que engajou mais, lacunas de tema, formatos); não invente métricas; português do Brasil, tom direto e humano. Cada "hook" deve poder ser colado como início de um post real.`

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const MAX_IDEA_POSTS = 20
const MAX_LINE_LENGTH = 280

/**
 * Monta o contexto REAL a partir dos posts recentes do usuário — o que a IA
 * realmente recebe. Nada de exemplo/fabricação: com 0 posts o chamador nem
 * deve chamar a IA (o painel mostra o estado vazio).
 */
export function buildPostIdeaContext(
  posts: Array<{ content?: string; likes_count?: number; comments_count?: number }>,
): PostIdeaContext {
  const lines = posts
    .slice(0, MAX_IDEA_POSTS)
    .map((p, i) => {
      const theme = (p.content || '(sem texto)')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_LINE_LENGTH)
      const likes = p.likes_count || 0
      const comments = p.comments_count || 0
      return `${i + 1}. Tema: "${theme}" — ${likes} curtida(s), ${comments} comentário(s)`
    })
    .join('\n')
  return { totalPosts: posts.length, lines }
}

/** Chama a OpenAI conectada do usuário (execução real do Skip). */
export async function requestPostIdeas(context: PostIdeaContext): Promise<PostIdea[]> {
  const { execute } = await import('@/lib/skipConnectors')
  const result = await execute('OPENAI_CHAT_COMPLETION', {
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `HISTÓRICO REAL DOS MEUS POSTS RECENTES (${context.totalPosts} posts, mais recentes primeiro):\n${context.lines}`,
      },
    ],
    temperature: 0.7,
  })
  if (!result.successful) {
    throw new Error(result.error || 'Falha ao gerar ideias com IA.')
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
  if (!text) throw new Error('Resposta inesperada da IA.')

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
  if (!isRecord(parsed) || !Array.isArray(parsed.ideas) || parsed.ideas.length === 0) {
    throw new Error('A IA não devolveu ideias.')
  }
  const ideas = parsed.ideas
    .filter(isRecord)
    .map((raw) => ({
      hook: typeof raw.hook === 'string' ? raw.hook.trim() : '',
      description: typeof raw.description === 'string' ? raw.description.trim() : '',
    }))
    .filter((i) => i.hook.length > 0)
    .slice(0, 5)
  if (ideas.length === 0) throw new Error('A IA não devolveu ideias utilizáveis.')
  return ideas
}
