// Chat com o agente nativo "Ctlabs Manager" (Skip Cloud $ai.agents).
// O agente é declarado em pocketbase/migrations/0064_ctlabs_manager_agent.js
// e servido por pocketbase/hooks/assistant_pb.js (SSE + histórico).
import pb from '@/lib/pocketbase/client'

export const ASSISTANT_AGENT_SLUG = 'ctlabs-manager'
export const DONNA_AGENT_SLUG = 'donna-studio'
/** Slugs aceitos pelo hook assistant_pb.js (canal único de chat). */
export const ASSISTANT_AGENT_SLUGS = [ASSISTANT_AGENT_SLUG, DONNA_AGENT_SLUG] as const

export interface AssistantConversation {
  id: string
  title: string
  created_at: string
  updated_at: string
  message_count?: number
}

export interface AssistantMessage {
  /** O audit trail do agente também traz 'tool' (linhas intermediárias). */
  role: 'user' | 'assistant' | 'tool'
  content: string
  created_at?: string
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const PLURAL_CONVERSATIONS = ['conversations', 'conversation'] as const
const PLURAL_MESSAGES = ['messages', 'message'] as const

const pickArray = (obj: Record<string, unknown>, keys: readonly string[]): unknown[] | null => {
  for (const k of keys) {
    if (Array.isArray(obj[k])) return obj[k]
  }
  return null
}

const toConversation = (v: unknown): AssistantConversation | null => {
  if (!isRecord(v) || typeof v.id !== 'string') return null
  return {
    id: v.id,
    title: typeof v.title === 'string' && v.title.trim() ? v.title : 'Conversa sem título',
    created_at: typeof v.created_at === 'string' ? v.created_at : '',
    updated_at: typeof v.updated_at === 'string' ? v.updated_at : '',
    message_count: typeof v.message_count === 'number' ? v.message_count : undefined,
  }
}

const toMessage = (v: unknown): AssistantMessage | null => {
  if (!isRecord(v)) return null
  // O audit trail traz linhas intermediárias (role "tool" e assistentes com
  // tool_calls e conteúdo vazio) — elas NÃO são balões de conversa e o painel
  // de histórico não deve desenhá-las.
  const role = v.role === 'user' || v.role === 'assistant' ? v.role : null
  if (!role) return null
  const content = typeof v.content === 'string' ? v.content : ''
  if (role === 'assistant' && !content.trim()) return null
  return {
    role,
    content,
    created_at: typeof v.created_at === 'string' ? v.created_at : undefined,
  }
}

/**
 * Busca as conversas anteriores do usuário (memória persistente do agente).
 * Retornos tolerantes: a UI mostra vazio se nada chegou no formato esperado.
 */
export const listAssistantConversations = async (limit = 20): Promise<AssistantConversation[]> => {
  const res: unknown = await pb.send(
    `/backend/v1/assistant/conversations?limit=${encodeURIComponent(String(limit))}`,
    { method: 'GET' },
  )
  if (!isRecord(res)) return []
  const raw =
    pickArray(res, PLURAL_CONVERSATIONS) ??
    (Array.isArray(res.result) ? res.result : null) ??
    (Array.isArray(res.data) ? res.data : null)
  if (!raw) return []
  return raw.map(toConversation).filter((c): c is AssistantConversation => c !== null)
}

/** Extrai a mensagem de erro real do corpo devolvido pelo hook, se houver. */
const realErrorMessage = (err: unknown): string | null => {
  if (err && typeof err === 'object' && 'response' in err) {
    const body = (err as { response?: unknown }).response
    if (isRecord(body)) {
      if (typeof body.error === 'string' && body.error.trim()) return body.error
      if (typeof body.message === 'string' && body.message.trim()) return body.message
    }
  }
  return null
}

/** Apaga TODA a memória do agente para o usuário autenticado (rota real do hook). */
export const clearAssistantMemory = async (): Promise<AssistantMemorySummary> => {
  let res: unknown
  try {
    res = await pb.send('/backend/v1/assistant/memory', { method: 'DELETE' })
  } catch (err) {
    // O ClientResponseError do SDK não traz o nosso campo "error" no .message
    // (só lê data.message) — desenrola o corpo real para a UI mostrar o erro
    // honesto do backend (501 do plugin, 503 sem OpenAI etc.), nunca um genérico.
    throw new Error(realErrorMessage(err) ?? 'O backend não confirmou a limpeza da memória.')
  }
  if (!isRecord(res) || res.ok !== true) {
    throw new Error('O backend não confirmou a limpeza da memória.')
  }
  return {
    ok: true,
    deletedConversations:
      typeof res.deletedConversations === 'number' ? res.deletedConversations : null,
    deletedMessages: typeof res.deletedMessages === 'number' ? res.deletedMessages : null,
  }
}

/** Mensagens de uma conversa anterior — restaura o chat na tela. */
export const listAssistantMessages = async (
  conversationId: string,
): Promise<AssistantMessage[]> => {
  const res: unknown = await pb.send(
    `/backend/v1/assistant/conversations/${encodeURIComponent(conversationId)}/messages`,
    { method: 'GET' },
  )
  if (!isRecord(res)) return []
  const raw =
    pickArray(res, PLURAL_MESSAGES) ??
    (Array.isArray(res.result) ? res.result : null) ??
    (Array.isArray(res.data) ? res.data : null)
  if (!raw) return []
  return raw.map(toMessage).filter((m): m is AssistantMessage => m !== null)
}

export interface ChatStreamOptions {
  message: string
  conversationId?: string | null
  /** Agente nativo a falar (default: ctlabs-manager; DONNA STUDIO: donna-studio). */
  agent?: string
  onToken: (text: string) => void
  onConversationId?: (id: string) => void
  signal?: AbortSignal
}

export interface AssistantMemorySummary {
  ok: boolean
  /** Nulo quando o backend usa a API pública do plugin (não devolve contagem). */
  deletedConversations: number | null
  deletedMessages: number | null
}

/** Erro com status para a UI distinguir 503 (IA não conectada) de falha genérica. */
export class AssistantChatError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'AssistantChatError'
    this.status = status
  }
}

/**
 * Envia uma mensagem ao agente e consome o stream SSE da resposta.
 * Eventos esperados (flexível): data: {"delta": "..."} | {"token": "..."} |
 * {"content": "..."} — qualquer outra forma é ignorada, nunca inventada.
 */
export const streamAssistantChat = async (opts: ChatStreamOptions): Promise<void> => {
  const authHeaders: Record<string, string> = {}
  const token = pb.authStore.token
  if (token) authHeaders.Authorization = token

  const res = await fetch(`${import.meta.env.VITE_POCKETBASE_URL}/backend/v1/assistant/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({
      message: opts.message,
      conversation_id: opts.conversationId || undefined,
      agent: opts.agent || undefined,
    }),
    signal: opts.signal,
  })

  if (!res.ok) {
    let msg = 'Falha ao falar com o assistente.'
    try {
      const data: unknown = await res.json()
      if (isRecord(data) && typeof data.error === 'string') msg = data.error
    } catch {
      // corpo não-JSON: mantém a mensagem padrão
    }
    throw new AssistantChatError(res.status, msg)
  }

  const headerConvId = res.headers.get('X-Conversation-Id')
  if (headerConvId) opts.onConversationId?.(headerConvId)

  if (!res.body) {
    throw new AssistantChatError(502, 'Resposta sem conteúdo do assistente.')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let sawEvent = false

  const handleEventData = (raw: string) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    // Formatos SSE tolerados: "data: {...}" já removido pelo chamador.
    try {
      const evt: unknown = JSON.parse(trimmed)
      if (!isRecord(evt)) return
      const delta =
        (typeof evt.delta === 'string' && evt.delta) ||
        (typeof evt.token === 'string' && evt.token) ||
        (typeof evt.content === 'string' && evt.content) ||
        (typeof evt.text === 'string' && evt.text) ||
        ''
      if (delta) {
        sawEvent = true
        opts.onToken(delta)
      }
      if (typeof evt.conversation_id === 'string' && evt.conversation_id) {
        opts.onConversationId?.(evt.conversation_id)
      }
      if (evt.done === true || evt.end === true) {
        // fim do stream — nada a fazer, o loop fecha pelo [DONE]
      }
    } catch {
      // evento não-JSON (ex.: "data: [DONE]") — ignorado
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop() ?? ''
    for (const part of parts) {
      for (const line of part.split('\n')) {
        if (!line.startsWith('data:')) continue
        const payload = line.slice(5)
        if (payload.trim() === '[DONE]') continue
        handleEventData(payload)
      }
    }
  }

  if (!sawEvent) {
    throw new AssistantChatError(502, 'O assistente não retornou conteúdo. Tente novamente.')
  }
}
