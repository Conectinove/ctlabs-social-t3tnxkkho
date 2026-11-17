import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Sparkles,
  Send,
  Loader2,
  X,
  Plug,
  History,
  MessageSquare,
  Wand2,
  Copy,
  Check,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import EmptyState from '@/components/EmptyState'
import {
  listAssistantConversations,
  listAssistantMessages,
  streamAssistantChat,
  AssistantChatError,
  DONNA_AGENT_SLUG,
  type AssistantConversation,
  type AssistantMessage,
} from '@/services/assistantAgent'

interface QuickCommand {
  /** Comando com placeholder, ex.: "/criar-post [objetivo]" */
  cmd: string
  /** Rótulo curto do chip. */
  label: string
  /** true = comando completo já é enviável (sem argumento). */
  argless?: boolean
  /** Texto de apoio dentro do chip (hint curto). */
  hint?: string
}

/** Comandos rápidos da seção 16 da persona DONNA STUDIO. */
const QUICK_COMMANDS: QuickCommand[] = [
  { cmd: '/inspirar ', label: '/inspirar', hint: '[tema]' },
  { cmd: '/criar-post ', label: '/criar-post', hint: '[objetivo]' },
  { cmd: '/criar-carrossel ', label: '/criar-carrossel', hint: '[tema]' },
  { cmd: '/criar-foto ', label: '/criar-foto', hint: '[produto ou pessoa]' },
  { cmd: '/editar-imagem ', label: '/editar-imagem', hint: '[alteração]' },
  { cmd: '/trocar-fundo ', label: '/trocar-fundo', hint: '[cenário]' },
  { cmd: '/remover-objeto ', label: '/remover-objeto', hint: '[elemento]' },
  { cmd: '/criar-video ', label: '/criar-vídeo', hint: '[objetivo e duração]' },
  { cmd: '/editar-video ', label: '/editar-vídeo', hint: '[alterações]' },
  { cmd: '/animar-foto ', label: '/animar-foto', hint: '[movimento]' },
  { cmd: '/adaptar ', label: '/adaptar', hint: '[rede ou formato]' },
  { cmd: '/campanha ', label: '/campanha', hint: '[oferta]' },
  { cmd: '/calendario ', label: '/calendário', hint: '[período]' },
  { cmd: '/analisar ', label: '/analisar', hint: '[dados]' },
  { cmd: '/kit-marca', label: '/kit-marca', argless: true },
]

const WELCOME: AssistantMessage = {
  role: 'assistant',
  content:
    'Oi! Sou a DONNA STUDIO, sua diretora criativa. O que vamos criar hoje: uma imagem, uma foto, um carrossel ou um vídeo?\n\nPosso inspirar, criar, editar, adaptar, planejar e analisar — e trabalho preservando a identidade da sua marca. Vídeo e áudio eu entrego como roteiro, storyboard e plano de edição (claramente identificados como preparação), porque a plataforma não gera mídia audiovisual.',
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

/**
 * Aba "DONNA STUDIO" do Labs — chat com a agente nativa donna-studio
 * (mesmo canal real do Ctlabs Manager: streamAssistantChat → assistant_pb.js).
 * Chips dos comandos rápidos da seção 16 preenchem o campo (com argumento,
 * deixam o usuário digitar o [tema]/[objetivo]).
 * Sem OpenAI conectada (503 do hook), mostra convite honesto para conectar.
 */
export function LabsDonnaTab() {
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
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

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
        agent: DONNA_AGENT_SLUG,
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
          : 'Não foi possível falar com a DONNA. Tente novamente.'
      setError(msg)
      setPhase('error')
      toast({
        title: 'Falha na DONNA STUDIO',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      abortRef.current = null
    }
  }

  const applyCommand = (qc: QuickCommand) => {
    if (qc.argless) {
      // /kit-marca: já é enviável — envia direto.
      void send(qc.cmd.trim())
      return
    }
    // Com argumento: preenche o campo e foca para o usuário digitar o [tema].
    setInput(qc.cmd)
    setPhase((p) => (p === 'not-connected' ? 'idle' : p))
    setError(null)
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (el) {
        el.focus()
        el.style.height = 'auto'
        el.style.height = Math.min(el.scrollHeight, 128) + 'px'
      }
    })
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
  const onlyWelcome = messages.length === 1 && messages[0].role === 'assistant'

  return (
    <div className="space-y-3">
      <section className="rounded-3xl border border-zinc-200/90 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
        {/* header */}
        <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pink-500/10">
              <Wand2 className="h-5 w-5 text-pink-600" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 truncate text-sm font-black text-zinc-900 dark:text-white">
                DONNA STUDIO
                <span className="shrink-0 rounded-full bg-pink-100 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-pink-700 dark:bg-pink-500/20 dark:text-pink-300">
                  estúdio criativo
                </span>
              </h2>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                Direção criativa · imagens e fotos · carrosséis O.B.A.A. · adaptação por rede ·
                calendários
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

        {/* histórico */}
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

        {/* estado vazio */}
        {onlyWelcome && phase === 'idle' && (
          <EmptyState
            icon={Wand2}
            title="Nenhuma criação ainda"
            description="Descreva o que você quer criar — imagem, foto, carrossel, vídeo — ou use um comando rápido abaixo. Referências e materiais da marca ajudam a DONNA a acertar de primeira."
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
                  A DONNA usa IA de verdade — sem a conexão, não há resposta para mostrar (nada é
                  simulado). Abra o menu do usuário → Conectores e conecte a OpenAI.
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
                              criando…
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

        {/* chips dos comandos rápidos (seção 16) — preenchem o campo */}
        {phase === 'idle' && (
          <div className="flex flex-wrap gap-1.5 px-4 pb-2">
            {QUICK_COMMANDS.map((qc) => (
              <button
                key={qc.label}
                type="button"
                onClick={() => applyCommand(qc)}
                disabled={busy}
                title={qc.argless ? 'Gerar kit-marca agora' : 'Preenche o comando — digite o resto'}
                className="rounded-full border border-pink-200 bg-pink-50 px-3 py-1.5 text-[11px] font-bold text-pink-700 transition hover:bg-pink-100 disabled:opacity-50 dark:border-pink-500/30 dark:bg-pink-500/10 dark:text-pink-300 dark:hover:bg-pink-500/20"
              >
                {qc.label}
                {qc.hint && (
                  <span className="ml-1 font-normal text-pink-500/70 dark:text-pink-400/70">
                    {qc.hint}
                  </span>
                )}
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
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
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
              placeholder='Ex.: "/criar-carrossel hidratação capilar para o inverno" ou descreva sua ideia'
              aria-label="Mensagem para a DONNA STUDIO"
              disabled={busy}
              className="max-h-32 min-h-[44px] flex-1 resize-none overflow-y-auto rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <Button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Enviar mensagem"
              className="h-11 w-11 shrink-0 rounded-full bg-pink-600 p-0 text-white hover:bg-pink-700"
            >
              {phase === 'streaming' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Send className="h-4 w-4" aria-hidden />
              )}
            </Button>
          </form>
          <p className="mt-2 flex items-start gap-1 text-[10px] text-zinc-400">
            <Sparkles className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            Aviso honesto: a plataforma NÃO gera vídeo nem áudio — nesses pedidos a DONNA entrega
            roteiro, storyboard e plano de edição, identificados como preparação. Imagens e fotos
            geradas pela OpenAI conectada são reais.
          </p>
        </div>
      </section>
    </div>
  )
}

export default LabsDonnaTab
