import { isOpenAiConnected } from '@/services/commentSentiment'

/**
 * Resumo com IA — o MESMO canal real de IA do resto do portal:
 * toolkit "openai" (conectado pelo usuário via ConnectorButton) e
 * ferramenta OPENAI_CHAT_COMPLETION, exatamente como a análise de
 * sentimento dos comentários. Nada é simulado: sem OpenAI conectada
 * o chamador mostra o convite para conectar — nunca texto fabricado.
 */

export interface AiSummary {
  /** Um parágrafo curto em português explicando o que os números dizem. */
  paragraph: string
  /** 1 a 2 recomendações acionáveis. */
  recommendations: string[]
}

export { isOpenAiConnected }

const SYSTEM_PROMPT = `Você é analista de dados do portal Ctlabs Social. Recebe métricas REAIS de uma tela, em texto estruturado, e responde EXCLUSIVAMENTE um JSON válido, sem texto ao redor, no formato:
{"paragraph": "um parágrafo curto (3 a 5 frases) em português explicando o que os números dizem", "recommendations": ["1 a 2 recomendações curtas e acionáveis em português"]}
Regras: use SOMENTE os números recebidos; não invente dados que não estão no texto; quando um valor for "—", trate como sem dado (não invente causa); português do Brasil, tom direto.
Quando a tela for o FUNIL DE VENDAS, o "paragraph" deve ser um diagnóstico do funil: identificar o maior gargalo de conversão (etapa com maior perda relativa), onde os leads se acumulam e comparar as etapas com maior perda. As "recommendations" devem dar 1–2 ações práticas para as etapas com problema. Resposta curta, em português do Brasil.`

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** Chama a OpenAI conectada do usuário (execução real do Skip). */
export async function requestAiSummary(title: string, metrics: string): Promise<AiSummary> {
  const { execute } = await import('@/lib/skipConnectors')
  const result = await execute('OPENAI_CHAT_COMPLETION', {
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `TELA: ${title}\n\nMÉTRICAS REAIS:\n${metrics}` },
    ],
    temperature: 0.3,
  })
  if (!result.successful) {
    throw new Error(result.error || 'Falha ao gerar o resumo com IA.')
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
  if (!isRecord(parsed) || typeof parsed.paragraph !== 'string' || !parsed.paragraph.trim()) {
    throw new Error('A IA não devolveu o resumo esperado.')
  }
  const recs = Array.isArray(parsed.recommendations)
    ? parsed.recommendations
        .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
        .slice(0, 2)
    : []
  return { paragraph: parsed.paragraph.trim(), recommendations: recs }
}
