import { isOpenAiConnected } from '@/services/commentSentiment'

/**
 * ✨ IA para o formulário de anúncio do marketplace — o MESMO canal real
 * de IA do resto do portal: toolkit "openai" conectado pelo usuário via
 * ConnectorButton + ferramenta OPENAI_CHAT_COMPLETION (padrão aiSummary/
 * commentSentiment). Nada é simulado: sem OpenAI conectada o chamador
 * mostra o convite para conectar — nunca texto fabricado.
 */

export { isOpenAiConnected }

export interface ProductListingSuggestion {
  title: string
  description: string
}

const SYSTEM_PROMPT = `Você é redator de anúncios do marketplace do portal Ctlabs Social. Recebe o que o vendedor quer vender (rascunho livre: título, descrição, preço) e responde EXCLUSIVAMENTE um JSON válido, sem texto ao redor, no formato:
{"title": "título curto e objetivo do anúncio (máx. 90 caracteres)", "description": "descrição vendável em português (3 a 6 frases curtas, destacando estado, diferenciais e entrega)"}
Regras: invente o mínimo possível — refine o que o vendedor escreveu, não crie características que não estão no texto; quando um dado não foi informado (estado, entrega), prefira uma frase neutra a inventar; português do Brasil, tom direto e honesto.`

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export interface ProductListingInput {
  draftTitle: string
  draftDescription: string
  priceLabel: string
}

/** Chama a OpenAI conectada do usuário (execução real do Skip). */
export async function requestProductListing(
  input: ProductListingInput,
): Promise<ProductListingSuggestion> {
  const { execute } = await import('@/lib/skipConnectors')
  const parts: string[] = []
  if (input.draftTitle.trim()) parts.push(`TÍTULO (rascunho): ${input.draftTitle.trim()}`)
  if (input.draftDescription.trim())
    parts.push(`DESCRIÇÃO (rascunho): ${input.draftDescription.trim()}`)
  if (input.priceLabel) parts.push(`PREÇO: ${input.priceLabel}`)
  if (!parts.length) {
    throw new Error('Escreva um rascunho primeiro — a IA refina o que você já digitou.')
  }

  const result = await execute('OPENAI_CHAT_COMPLETION', {
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: parts.join('\n\n') },
    ],
    temperature: 0.4,
  })
  if (!result.successful) {
    throw new Error(result.error || 'Falha ao gerar a sugestão com IA.')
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
  if (!isRecord(parsed) || typeof parsed.title !== 'string' || !parsed.title.trim()) {
    throw new Error('A IA não devolveu o título esperado.')
  }
  const description = typeof parsed.description === 'string' ? parsed.description.trim() : ''
  return {
    title: parsed.title.trim().slice(0, 120),
    description: description.slice(0, 2000),
  }
}
