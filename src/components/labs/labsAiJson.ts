// Utilitários compartilhados por quem consome o agente nativo com saída JSON
// (painel Editar com IA e Super Agente Criador). Parsing tolerante: só o que
// veio de verdade no stream é usado — nunca conteúdo inventado no cliente.

/** Extrai o primeiro objeto/array JSON embutido no texto do stream (ou null). */
export function extractJson(body: string): unknown | null {
  const start = body.search(/[[{]/)
  if (start < 0) return null
  const opener = body[start]
  const closer = opener === '[' ? ']' : '}'
  const end = body.lastIndexOf(closer)
  if (end <= start) return null
  try {
    return JSON.parse(body.slice(start, end + 1))
  } catch {
    return null
  }
}

/** Mensagem amigável do erro: AssistantChatError 503 significa IA desconectada. */
export function isAiNotConnected(err: unknown): boolean {
  return (
    err instanceof Error &&
    err.name === 'AssistantChatError' &&
    'status' in err &&
    (err as { status?: number }).status === 503
  )
}

export const NOT_CONNECTED_HINT =
  'Conecte a OpenAI nos Conectores (menu do usuário → Conectores) para gerar conteúdo de verdade — nada é simulado aqui.'
