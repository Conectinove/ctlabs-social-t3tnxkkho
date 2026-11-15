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
import { getLabsTemplates } from '@/services/labs'
import { WEEKDAY_LABELS, formatHour, type BestTimesAnalysis } from '@/hooks/useBestTimes'
import { Post } from '@/types'

/**
 * "Planejar com IA" no criador de posts: briefing da campanha → o AGENTE
 * nativo (mesmo "ctlabs-manager" do "Pedir ajuda à IA" e do Labs) devolve um
 * plano em JSON com data/hora/texto de cada post da série → "Aplicar plano"
 * preenche o agendamento em massa do CreatePostDialog.
 *
 * CANAL REAL: streamAssistantChat → hook assistant_pb.js → $ai.agent, com
 * streaming SSE. Sem OpenAI (503) mostra convite honesto via ConnectorButton
 * — nada simulado.
 *
 * CONTEXTO REAL enviado com o pedido (não é prompt vazio):
 * - melhores horários do histórico do usuário (useBestTimes, mesmo cálculo do portal);
 * - posts já agendados (scheduledDates) para o agente não colidir;
 * - templates Labs disponíveis como inspiração de formato.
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
  /** Análise real de melhores horários (useBestTimes) — vai no pedido ao agente. */
  bestTimes?: BestTimesAnalysis | null
  /** Datas/horas já agendadas pelo usuário (datetime-local) para evitar colisão. */
  scheduledSlots?: string[]
  /** Aplica o plano no CreatePostDialog. */
  onApplyPlan: (plan: AiPostPlan) => void
}

type Phase = 'idle' | 'streaming' | 'error' | 'not-connected'

const DAY_MS = 24 * 60 * 60 * 1000
/** Mínimo de posts publicados para confiar nos melhores horários (useBestTimes). */
const MIN_HISTORY = 5
/** Máximo de slots agendados citados no pedido (prompt enxuto). */
const MAX_SCHEDULED_SLOTS = 30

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

/** Monta o contexto real do criador (horários, agendados, templates) p/ o agente. */
export function buildPlannerContext(
  briefing: string,
  bestTimes: BestTimesAnalysis | null | undefined,
  scheduledSlots: string[],
  templateTitles: string[],
): string {
  const parts: string[] = []
  parts.push(`Briefing da campanha: ${briefing}`)

  if (bestTimes?.hasEnoughHistory && bestTimes.bestSlots.length > 0) {
    const slots = bestTimes.bestSlots.map(
      (s) =>
        `${WEEKDAY_LABELS[s.dayOfWeek]} às ${formatHour(s.hour)} (engajamento médio ${s.score.toFixed(1)})`,
    )
    parts.push(
      'Melhores horários do histórico real deste criador: ' +
        slots.join('; ') +
        '. Prefira fortemente esses dias e horários.',
    )
  } else {
    parts.push(
      'Histórico insuficiente para melhores horários — distribua em horários plausíveis entre 08:00 e 21:00.',
    )
  }

  const slots = scheduledSlots
    .filter((s) => s.trim() && !Number.isNaN(new Date(s).getTime()))
    .slice(0, MAX_SCHEDULED_SLOTS)
  if (slots.length > 0) {
    parts.push(
      'Posts já agendados por este criador (NÃO colida com estes dias/horários; respeite ao menos 30 min de folga): ' +
        slots.join('; ') +
        '.',
    )
  }

  if (templateTitles.length > 0) {
    parts.push(
      'Templates Labs disponíveis (alinhados ao formato quando fizer sentido): ' +
        templateTitles.slice(0, 10).join('; ') +
        '.',
    )
  }
  return parts.join('\n\n')
}

export function AiPostPlannerDialog({
  open,
  onOpenChange,
  historyPosts,
  bestTimes,
  scheduledSlots = [],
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

    // Templates são best-effort: sem them o plano sai igual (nunca bloqueia).
    let templateTitles: string[] = []
    try {
      templateTitles = (await getLabsTemplates({ limit: 10 })).map((t) => t.title).filter(Boolean)
    } catch {
      templateTitles = []
    }

    const message =
      'Planeje uma série de posts para a rede social Ctlabs Social usando o contexto real abaixo.\n\n' +
      buildPlannerContext(ask, bestTimes, scheduledSlots, templateTitles) +
      '\n\nResponda SOMENTE com um JSON válido, sem texto fora dele, no formato: ' +
      '{"posts":[{"date":"YYYY-MM-DD","time":"HH:MM","text":"texto do post"}]}. ' +
      'Regras: primeira data a partir de amanhã (datas futuras, nunca passadas), ' +
      'horários entre 08:00 e 21:00 no fuso local respeitando os melhores horários e as colisões evitadas acima, ' +
      'de 3 a 6 posts, textos prontos para publicar (podem usar **negrito**, *itálico*, emojis e links), sem repetição.'

    let acc = ''
    try {
      await streamAssistantChat({
        message,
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
            Descreva a campanha e o assistente do portal devolve um plano de série considerando seus
            melhores horários reais e os posts já agendados. Você revisa e aplica no agendamento em
            massa.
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

          <div className="flex flex-wrap gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
            {hasEnoughHistory ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                ✓ melhores horários do seu histórico
              </span>
            ) : (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                histórico curto — horários livres
              </span>
            )}
            {scheduledSlots.filter((s) => s.trim()).length > 0 && (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {scheduledSlots.filter((s) => s.trim()).length} post(s) já agendado(s)
              </span>
            )}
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
