import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Sparkles,
  Send,
  Loader2,
  X,
  Plug,
  History,
  MessageSquare,
  Bot,
  Copy,
  Check,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { AssistantMemoryPanel } from '@/components/labs/AssistantMemoryPanel'
import EmptyState from '@/components/EmptyState'
import {
  listAssistantConversations,
  listAssistantMessages,
  streamAssistantChat,
  AssistantChatError,
  type AssistantConversation,
  type AssistantMessage,
} from '@/services/assistantAgent'

const SUGGESTIONS = [
  'Resumo dos meus leads',
  'Melhores horários para postar',
  'Posts com melhor engajamento',
  'Receita por origem',
  'O que está agendado para publicar?',
  'Posts salvos: quantos e de quem?',
  'Marque a tarefa "revisar copy" como concluída',
  'Mude o lead Ana Souza para Em negociação',
]

const WELCOME: AssistantMessage = {
  role: 'assistant',
  content:
    'Oi! Sou o Ctlabs Manager, assistente AVANÇADO de gestão do portal. Além de resumir (leads do CRM, agendamentos, receita registrada/simulada, comunidades, salvamentos), eu EXECUTO análises no banco real: conto, listo e cruzo coleções — e também ajudo a redigir posts e planos de campanha. Onde não há dado, respondo "—" (nunca invento números). O que você quer analisar?',
}

type Phase = 'idle' | 'loading' | 'streaming' | 'error' | 'not-connected'

const fmtTime = (iso?: string) => {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

/** Contexto inicial vindo de outra tela (ex.: lead do CRM), injetado na 1ª mensagem. */
export interface AssistantInitialContext {
  /** Mensagem pronta com o contexto ("Estou vendo o lead X, status Y…"). */
  message: string
  /** Rótulo curto exibido no topo do chat. */
  chip?: string
}

interface LabsAssistantTabTabPropsUnused {}
interface LabsAssistantTabProps {
  initialContext?: AssistantInitialContext | null
  /** Chamado após o contexto inicial ser consumido (limpa o estado no pai). */
  onContextConsumed?: () => void
  /** Quando false, omite o painel de Memória (ex.: CRM usa chat puro). */
  showMemoryPanel?: boolean
  /** Chips extras antes das sugestões padrão (ex.: CRM: "Resumo do meu pipeline"). */
  extraSuggestions?: string[]
}

/**
 * Aba "Assistente" do Labs — chat com o agente nativo Ctlabs Manager.
 * Memória persistente: lista conversas anteriores e restaura mensagens.
 * Sem OpenAI conectada (503 do hook), mostra convite honesto para conectar.
 */
export function LabsAssistantTab({
  initialContext,
  onContextConsumed,
  showMemoryPanel = true,
  extraSuggestions = [],
}: LabsAssistantTabProps) {
  const { toast } = useToast()
  const [phase, setPhase] = useState<Phase>('idle')
  const [messages, setMessages] = useState<AssistantMessage[]>([WELCOME])
  const [input, setInput] = useState('')
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [conversations, setConversations] = useState<AssistantConversation[] | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const sentContextRef = useRef(false)

  const loadConversations = useCallback(async () => {
    try {
      const list = await listAssistantConversations(20)
      setConversations(list)
    } catch {
      setConversations([])
    }
  }, [])

  useEffect(() => {
    void loadConversations()
  }, [loadConversations])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, phase])

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  // Contexto vindo do CRM (lead selecionado): entra como 1ª mensagem do usuário.
  useEffect(() => {
    if (!initialContext || sentContextRef.current) return
    sentContextRef.current = true
    setMessages((prev) => [...prev, { role: 'user', content: initialContext.message }])
    void send(initialContext.message)
    onContextConsumed?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialContext])

  const openConversation = async (conv: AssistantConversation) => {
    setShowHistory(false)
    setError(null)
    setPhase('loading')
    try {
      const msgs = await listAssistantMessages(conv.id)
      setMessages(msgs.length > 0 ? msgs : [WELCOME])
      setConversationId(conv.id)
      setPhase('idle')
    } catch {
      setError('Não foi possível abrir esta conversa.')
      setPhase('error')
    }
  }

  const startNewChat = () => {
    abortRef.current?.abort()
    setConversationId(null)
    setMessages([WELCOME])
    setError(null)
    setPhase('idle')
    setInput('')
  }

  const send = async (text?: string) => {
    const content = (text ?? input).trim()
    if (!content || phase === 'loading' || phase === 'streaming') return

    const userMsg: AssistantMessage = { role: 'user', content }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setError(null)
    setPhase('streaming')

    const ctrl = new AbortController()
    abortRef.current = ctrl
    let assistantText = ''
    setMessages((prev) => [...prev, { role: 'assistant', content: '' }])

    try {
      await streamAssistantChat({
        message: content,
        conversationId,
        signal: ctrl.signal,
        onConversationId: (id) => setConversationId(id),
        onToken: (tok) => {
          assistantText += tok
          const snapshot = assistantText
          setMessages((prev) => {
            const copy = [...prev]
            copy[copy.length - 1] = { role: 'assistant', content: snapshot }
            return copy
          })
        },
      })
      setPhase('idle')
      void loadConversations()
    } catch (err) {
      if (err instanceof AssistantChatError && err.status === 503) {
        setPhase('not-connected')
        return
      }
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível falar com o assistente. Tente novamente.'
      setError(msg)
      setPhase('error')
      toast({
        title: 'Falha no assistente',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      abortRef.current = null
    }
  }

  const copyMessage = async (idx: number, text: string) => {
    if (!text.trim()) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIdx(idx)
      setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1600)
    } catch {
      toast({
        title: 'Não foi possível copiar',
        description: 'Seu navegador bloqueou a cópia automática.',
        variant: 'destructive',
      })
    }
  }

  const busy = phase === 'streaming' || phase === 'loading'
  const onlyWelcome = messages.length === 1 && messages[0].role === 'assistant' && !initialContext

  return (
    <div className="space-y-3">
      {showMemoryPanel && <AssistantMemoryPanel onCleared={() => void loadConversations()} />}

      <section className="rounded-3xl border border-zinc-200/90 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
        {/* header */}
        <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-500/10">
              <Bot className="h-5 w-5 text-violet-600" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 truncate text-sm font-black text-zinc-900 dark:text-white">
                Ctlabs Manager
                <span className="shrink-0 rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                  avançado
                </span>
              </h2>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                Análises no banco real (contar, listar, cruzar) · redação de posts e campanhas ·
                ações no CRM (com confirmação antes de gravar)
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowHistory((v) => !v)}
              aria-label={showHistory ? 'Fechar histórico' : 'Abrir histórico de conversas'}
              className="h-8 rounded-full px-2 text-xs font-bold"
            >
              <History className="h-3.5 w-3.5" aria-hidden />
              Histórico
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={startNewChat}
              aria-label="Iniciar nova conversa"
              className="h-8 rounded-full px-2 text-xs font-bold"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden />
              Nova
            </Button>
          </div>
        </div>

        {/* histórico lateral/expansão */}
        {showHistory && (
          <div className="border-b border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
            {conversations === null ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-9 rounded-lg" />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <p className="py-2 text-center text-xs text-zinc-500 dark:text-zinc-400">
                Nenhuma conversa anterior ainda. Comece uma abaixo — ela fica salva aqui.
              </p>
            ) : (
              <div className="space-y-1">
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void openConversation(c)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left text-xs transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                  >
                    <span className="min-w-0 flex-1 truncate font-bold text-zinc-800 dark:text-zinc-200">
                      {c.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-zinc-400">
                      {fmtTime(c.updated_at) || fmtTime(c.created_at)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* estado vazio: nenhuma conversa ainda — convite para começar */}
        {onlyWelcome && phase === 'idle' && (
          <EmptyState
            icon={MessageSquare}
            title="Nenhuma conversa ainda"
            description="Pergunte qualquer coisa sobre o portal: desempenho, leads, agendamentos, receita. Suas conversas ficam salvas na memória do assistente."
          />
        )}

        {/* convite honesto quando a IA não está conectada */}
        {phase === 'not-connected' && (
          <div className="mx-4 mt-3 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-950/30">
            <div className="flex items-start gap-2">
              <Plug
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden
              />
              <div>
                <p className="font-bold text-amber-800 dark:text-amber-200">
                  Conecte a OpenAI nos Conectores
                </p>
                <p className="mt-1 text-amber-700 dark:text-amber-300">
                  O assistente usa IA de verdade — sem a conexão, não há resposta para mostrar (nada
                  é simulado). Abra o menu do usuário → Conectores e conecte a OpenAI.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setPhase('idle')}
                className="ml-auto shrink-0 text-amber-600 dark:text-amber-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* erro genérico */}
        {phase === 'error' && error && (
          <div className="mx-4 mt-3 rounded-xl border border-red-300/60 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        {/* mensagens */}
        {!onlyWelcome && (
          <div ref={scrollRef} className="h-[420px] overflow-y-auto px-4 py-4">
            {phase === 'loading' ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-3/4 rounded-2xl" />
                <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
                <Skeleton className="h-14 w-2/3 rounded-2xl" />
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((m, i) => {
                  const isWelcome = m === WELCOME
                  return (
                    <div
                      key={i}
                      className={
                        m.role === 'user'
                          ? 'ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-zinc-900 px-3.5 py-2.5 text-sm text-white dark:bg-white dark:text-zinc-950'
                          : 'mr-auto max-w-[85%] rounded-2xl rounded-bl-md border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100'
                      }
                    >
                      <p className="whitespace-pre-wrap break-words">
                        {m.content ||
                          (phase === 'streaming' && i === messages.length - 1 ? (
                            <span className="inline-flex items-center gap-1 text-zinc-400">
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                              pensando…
                            </span>
                          ) : (
                            '—'
                          ))}
                      </p>
                      <div
                        className={
                          'mt-1 flex items-center gap-2 text-[10px] ' +
                          (m.role === 'user'
                            ? 'justify-end text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-400 dark:text-zinc-500')
                        }
                      >
                        <span>{fmtTime(m.created_at)}</span>
                        {!isWelcome && m.content && (
                          <button
                            type="button"
                            onClick={() => void copyMessage(i, m.content)}
                            aria-label="Copiar mensagem"
                            className="inline-flex items-center gap-0.5 font-bold opacity-70 transition hover:opacity-100"
                          >
                            {copiedIdx === i ? (
                              <Check className="h-3 w-3 text-emerald-500" aria-hidden />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden />
                            )}
                            {copiedIdx === i ? 'Copiado' : 'Copiar'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* sugestões (chips clicáveis) */}
        {messages.length <= 2 && phase === 'idle' && !onlyWelcome && (
          <div className="flex flex-wrap gap-1.5 px-4 pb-2">
            {[...new Set([...extraSuggestions, ...SUGGESTIONS])].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                disabled={busy}
                className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-[11px] font-bold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300 dark:hover:bg-violet-500/20"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* sugestões no estado vazio (sem conversa): mesmas chips, acima do convite */}
        {onlyWelcome && phase === 'idle' && (
          <div className="flex flex-wrap gap-1.5 px-4 pb-2">
            {[...new Set([...extraSuggestions, ...SUGGESTIONS])].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-[11px] font-bold text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300 dark:hover:bg-violet-500/20"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* input */}
        <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void send()
            }}
          >
            <textarea
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                // textarea que cresce até o limite de altura
                const el = e.target as HTMLTextAreaElement
                el.style.height = 'auto'
                el.style.height = Math.min(el.scrollHeight, 128) + 'px'
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
              rows={2}
              placeholder="Pergunte sobre o portal: leads, agendamentos, receita…"
              aria-label="Mensagem para o assistente"
              disabled={busy}
              className="max-h-32 min-h-[44px] flex-1 resize-none overflow-y-auto rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <Button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Enviar mensagem"
              className="h-11 w-11 shrink-0 rounded-full bg-violet-600 p-0 text-white hover:bg-violet-700"
            >
              {phase === 'streaming' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Send className="h-4 w-4" aria-hidden />
              )}
            </Button>
          </form>
          <p className="mt-2 flex items-center gap-1 text-[10px] text-zinc-400">
            <Sparkles className="h-3 w-3" aria-hidden />
            O assistente executa análises no banco real (posts, leads, receita, comunidades) — onde
            não há dado, responde "—". Também grava no CRM (concluir tarefa, atualizar status do
            lead), sempre pedindo sua confirmação antes.
          </p>
        </div>
      </section>
    </div>
  )
}

export default LabsAssistantTab
