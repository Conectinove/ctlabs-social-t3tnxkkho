import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarClock, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'
import { Post } from '@/types'

/**
 * "Planejar com IA" no criador de posts: briefing da campanha → o agente
 * nativo (mesmo motor do "Pedir ajuda à IA" e do Labs) devolve um plano em
 * JSON com data/hora/texto de cada post da série → "Aplicar plano" preenche
 * o agendamento em massa do CreatePostDialog.
 *
 * CANAL REAL: streamAssistantChat → hook assistant_pb.js → agente nativo.
 * Sem OpenAI (503) mostra convite honesto via ConnectorButton — nada simulado.
 *
 * Regra do projeto: a PARSING fica aqui; a aplicação do plano (setState em
 * massa) fica no CreatePostDialog via callbacks — o arquivo gigante só muda
 * o mínimo.
 */

/** Janela do slot: dia ISO (YYYY-MM-DD) + hora "HH:MM". */
export interface AiPlannedPost {
  date: string
  time: string
  text: string
}

export interface AiPostPlan {
  posts: AiPlannedPost[]
  /** Aviso honesto quando o histórico é curto (fallback de melhores horários). */
  bestTimesNotice?: string
}

export interface AiPostPlannerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Posts já publicados do criador (histórico para melhores horários). */
  historyPosts: Post[]
  /** Aplica o plano no CreatePostDialog. */
  onApplyPlan: (plan: AiPostPlan) => void
}

type Phase = 'idle' | 'streaming' | 'error' | 'not-connected'

const DAY_MS = 24 * 60 * 60 * 1000
/** Mínimo de posts publicados para confiar nos melhores horários (useBestTimes). */
const MIN_HISTORY = 5

/** Corta fences ```json ... ``` e devolve o primeiro objeto/array JSON válido. */
function extractJson(raw: string): unknown {
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fence ? fence[1] : raw
  const start = body.search(/[[{]/)
  if (start === -1) return null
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

/** Validação tolerante: só aceita o que veio de verdade no JSON da IA. */
function toPlan(parsed: unknown): AiPostPlan | null {
  const postsRaw = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { posts?: unknown[] }).posts)
      ? (parsed as { posts: unknown[] }).posts
      : null
  if (!postsRaw || postsRaw.length === 0) return null
  const posts: AiPlannedPost[] = []
  for (const item of postsRaw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const date = typeof o.date === 'string' ? o.date : ''
    const time = typeof o.time === 'string' ? o.time : ''
    const text = typeof o.text === 'string' ? o.text : ''
    // Data real e hora plausível — sem chutes.
    const dateOk =
      /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(`${date}T12:00:00`).getTime())
    const timeOk =
      /^\d{2}:\d{2}$/.test(time) && Number(time.slice(0, 2)) < 24 && Number(time.slice(3, 5)) < 60
    if (!dateOk || !timeOk || !text.trim()) continue
    posts.push({ date, time, text: text.trim() })
  }
  if (!posts.length) return null
  return { posts }
}

/** Distribui em dias consecutivos a partir de amanhã (fallback honesto). */
export function fallbackDailySchedule(count: number): { date: string; time: string }[] {
  const out: { date: string; time: string }[] = []
  for (let i = 1; i <= count; i++) {
    const d = new Date(Date.now() + i * DAY_MS)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({ date: iso, time: '10:00' })
  }
  return out
}

export function AiPostPlannerDialog({
  open,
  onOpenChange,
  historyPosts,
  onApplyPlan,
}: AiPostPlannerDialogProps) {
  const [briefing, setBriefing] = useState('')
  const [raw, setRaw] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [open])

  useEffect(() => () => abortRef.current?.abort(), [])

  const busy = phase === 'streaming'

  /** Temos base real para sugerir horários? (mesma regra do useBestTimes) */
  const hasEnoughHistory = historyPosts.length >= MIN_HISTORY

  const plan = useMemo(() => (raw.trim() ? toPlan(extractJson(raw)) : null), [raw])

  const generate = async () => {
    const ask = briefing.trim()
    if (!ask || busy) return
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setPhase('streaming')
    setRaw('')
    let acc = ''
    try {
      await streamAssistantChat({
        message:
          'Planeje uma série de posts para a rede social Ctlabs Social. Contexto do criador: ' +
          ask +
          '\n\nResponda SOMENTE com um JSON válido, sem texto fora dele, no formato: ' +
          '{"posts":[{"date":"YYYY-MM-DD","time":"HH:MM","text":"texto do post"}]}. ' +
          'Regra: primeira data a partir de amanhã (datas futuras, nunca passadas), ' +
          'horários entre 08:00 e 21:00 no fuso local, de 3 a 6 posts, textos prontos ' +
          'para publicar (podem usar **negrito**, *itálico*, emojis e links), sem repetição.',
        conversationId: null,
        signal: ctrl.signal,
        onToken: (tok) => {
          acc += tok
          setRaw(acc)
        },
      })
      setPhase('idle')
    } catch (err) {
      if (err instanceof AssistantChatError && err.status === 503) {
        setPhase('not-connected')
        return
      }
      setPhase('error')
    }
  }

  /** Prévia legível do plano (com fallback honesto quando aplicável). */
  const preview = useMemo(() => {
    if (!plan) return null
    const notice = hasEnoughHistory
      ? undefined
      : `Histórico insuficiente (${historyPosts.length} posts publicados; mínimo ${MIN_HISTORY}) — horários sugeridos pela IA mantidos, sem cálculo de melhores horários.`
    return { plan, notice }
  }, [plan, hasEnoughHistory, historyPosts.length])

  const handleApply = () => {
    if (!plan) return
    onApplyPlan(plan)
    onOpenChange(false)
    setBriefing('')
    setRaw('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <CalendarClock className="h-4 w-4 text-violet-600" aria-hidden />
            Planejar com IA
          </DialogTitle>
          <DialogDescription>
            Descreva a campanha (assunto, público, objetivo) e a IA devolve um plano de série:
            datas, horários e texto de cada post. Você revisa e aplica no agendamento em massa.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ai-plan-briefing" className="text-xs font-bold">
              Qual é a campanha?
            </Label>
            <Textarea
              id="ai-plan-briefing"
              value={briefing}
              onChange={(e) => setBriefing(e.target.value)}
              rows={3}
              placeholder="Ex.: série de 5 posts sobre o lançamento do meu novo módulo, público iniciante, terminando com CTA para o link da bio…"
              disabled={busy}
              className="text-sm"
            />
          </div>

          {phase === 'not-connected' && (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-bold">Conecte a OpenAI nos Conectores</p>
              <p className="mt-1 text-amber-700 dark:text-amber-300">
                O planejamento usa o assistente real do portal — sem a conexão, não há plano para
                mostrar (nada é simulado).
              </p>
              <div className="mt-2">
                <ConnectorButton toolkit="openai" name="OpenAI" />
              </div>
            </div>
          )}

          {phase === 'error' && (
            <div className="rounded-xl border border-red-300/60 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
              Não foi possível gerar o plano agora. Tente novamente.
            </div>
          )}

          {(raw || busy) && phase !== 'not-connected' && (
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Plano da IA</Label>
              <div className="max-h-56 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950">
                {plan ? (
                  <ol className="space-y-2">
                    {plan.posts.map((p, i) => (
                      <li key={i} className="text-xs">
                        <span className="font-bold text-[#4d0cff]">
                          {new Date(`${p.date}T12:00:00`).toLocaleDateString('pt-BR')} às {p.time}
                        </span>
                        <span className="mt-0.5 block whitespace-pre-wrap break-words text-zinc-700 dark:text-zinc-200">
                          {p.text}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : raw.trim() ? (
                  <p className="text-xs text-zinc-400">
                    A resposta ainda não veio no formato de plano (JSON com datas, horários e
                    textos). Aguarde o fim do stream ou tente reformular o briefing.
                  </p>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                    planejando…
                  </span>
                )}
              </div>
              {preview?.notice && (
                <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
                  {preview.notice}
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Fechar
          </Button>
          {plan ? (
            <Button onClick={handleApply} className="bg-[#4d0cff] text-white hover:bg-[#3d00e0]">
              <Sparkles className="h-4 w-4" aria-hidden />
              Aplicar plano ({plan.posts.length} {plan.posts.length === 1 ? 'post' : 'posts'})
            </Button>
          ) : (
            <Button
              onClick={() => void generate()}
              disabled={busy || !briefing.trim()}
              className="bg-violet-600 text-white hover:bg-violet-700"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden />
              )}
              Gerar plano
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default AiPostPlannerDialog
