import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/contexts/AuthContext'
import pb from '@/lib/pocketbase/client'
import { useToast } from '@/hooks/use-toast'
import { Post } from '@/types'
import {
  syncScheduledPostsToCalendar,
  downloadIcsFile,
  CalendarSyncEventInput,
  CalendarSyncResponse,
} from '@/services/calendarSync'
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarCheck2,
  Clock,
  Download,
  CalendarX2,
  LayoutList,
  FileDown,
  Loader2,
} from 'lucide-react'
import { ScheduleCalendarView } from './ScheduleCalendarView'
import { ScheduledPrintView } from './ScheduledPrintView'
import { analyzeBestTimes, formatHour, MIN_POSTS_FOR_SUGGESTION } from '@/hooks/useBestTimes'
import { Lightbulb, History } from 'lucide-react'

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const DAY_MS = 24 * 60 * 60 * 1000

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function escapeCSV(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[";\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

interface WeekdayBar {
  day: number
  label: string
  count: number
}

interface HourBar {
  hour: number
  label: string
  count: number
}

export function ScheduledReportsTab() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [view, setView] = useState<'lista' | 'calendario'>('lista')
  const [scheduledPosts, setScheduledPosts] = useState<Post[]>([])
  const [syncing, setSyncing] = useState(false)
  const [publishedHistory, setPublishedHistory] = useState<Post[]>([])

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!user?.id) {
        setLoading(false)
        return
      }
      setLoading(true)
      setFailed(false)
      try {
        const records = await pb.collection('posts').getFullList<Post>({
          filter: `author='${user.id}' && scheduled_at!=''`,
          sort: 'scheduled_at',
          fields: 'id,title,content,type,created,scheduled_at,status,author',
        })
        if (!cancelled) setScheduledPosts(records || [])
        const publishedRecords = await pb.collection('posts').getFullList<Post>({
          filter: `author='${user.id}' && scheduled_at=''`,
          sort: '-created',
          fields: 'id,created,likes_count,comments_count,shares_count,bookmarks_count,scheduled_at',
          requestKey: null,
        })
        if (!cancelled) setPublishedHistory(publishedRecords || [])
      } catch (err) {
        console.warn('Erro ao carregar posts agendados:', err)
        if (!cancelled) setFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const { upcoming, overdue, next7Days, weekdayBars, hourBars } = useMemo(() => {
    const now = Date.now()
    const upcoming: Post[] = []
    const overdue: Post[] = []
    let next7Days = 0
    const weekdayCounts = new Array(7).fill(0) as number[]
    const hourCounts = new Array(24).fill(0) as number[]

    for (const p of scheduledPosts) {
      if (!p.scheduled_at) continue
      const t = new Date(p.scheduled_at).getTime()
      if (!Number.isFinite(t)) continue
      if (t <= now) {
        overdue.push(p)
        continue
      }
      upcoming.push(p)
      if (t <= now + 7 * DAY_MS) next7Days += 1
      weekdayCounts[new Date(p.scheduled_at).getDay()] += 1
      hourCounts[new Date(p.scheduled_at).getHours()] += 1
    }

    upcoming.sort(
      (a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime(),
    )
    overdue.sort(
      (a, b) => new Date(b.scheduled_at!).getTime() - new Date(a.scheduled_at!).getTime(),
    )

    const weekdayBars: WeekdayBar[] = WEEKDAY_LABELS.map((label, day) => ({
      day,
      label,
      count: weekdayCounts[day],
    }))
    const hourBars: HourBar[] = hourCounts.map((count, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}h`,
      count,
    }))

    return { upcoming, overdue, next7Days, weekdayBars, hourBars }
  }, [scheduledPosts])

  // Hooks devem rodar incondicionalmente: calculado antes de qualquer early return.
  const bestTimesAnalysis = useMemo(() => analyzeBestTimes(publishedHistory), [publishedHistory])

  const buildSyncEvents = (): CalendarSyncEventInput[] =>
    scheduledPosts
      .filter((p) => p.scheduled_at)
      .map((p) => ({
        post_id: p.id,
        title: p.title || p.content?.slice(0, 80) || 'Publicação agendada — Ctlabs Social',
        description: p.content || '',
        start_datetime: p.scheduled_at!,
      }))

  // Sincroniza com o Google Calendar da CONTA DE DONO (owner mode). Sem a
  // conexão do dono, o hook responde not_connected e mantemos o fallback .ics.
  const handleGoogleCalendarSync = async () => {
    const events = buildSyncEvents()
    if (events.length === 0) {
      toast({
        title: 'Nada para sincronizar',
        description: 'Você não tem posts agendados com data e hora.',
      })
      return
    }

    setSyncing(true)
    try {
      const res: CalendarSyncResponse = await syncScheduledPostsToCalendar(events)

      if (res.not_connected) {
        toast({
          title: 'Google Calendar do dono não conectado',
          description:
            'Conecte a conta de dono do Google Calendar no painel de Conectores para criar os eventos automaticamente. Enquanto isso, use o botão .ics abaixo.',
          variant: 'destructive',
        })
        return
      }

      if (!res.ok && !res.created) {
        toast({
          title: 'Falha na sincronização',
          description: res.error || 'Não foi possível criar os eventos no Calendar.',
          variant: 'destructive',
        })
        return
      }

      toast({
        title: 'Sincronização concluída',
        description: `${res.created ?? 0} evento(s) criado(s) no Google Calendar${
          res.failed ? `, ${res.failed} falharam` : ''
        }.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro inesperado na sincronização',
        description: err?.message || 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setSyncing(false)
    }
  }

  // Fallback honesto: arquivo .ics gerado no navegador, importável em
  // qualquer calendário (Google, Outlook, Apple) — funciona sempre.
  const handleDownloadIcs = () => {
    const events = buildSyncEvents()
    if (events.length === 0) {
      toast({
        title: 'Nada para exportar',
        description: 'Você não tem posts agendados com data e hora.',
      })
      return
    }
    downloadIcsFile(
      events.map((e) => ({
        title: e.title,
        description: e.description,
        start_datetime: e.start_datetime,
      })),
    )
    toast({
      title: 'Arquivo .ics gerado',
      description: `${events.length} evento(s) no arquivo — importe em qualquer calendário.`,
    })
  }

  const handleExportCSV = () => {
    const lines: string[] = []
    lines.push('Relatorio de agendamentos - Ctlabs Social')
    lines.push(`Gerado em;${new Date().toLocaleString('pt-BR')}`)
    lines.push('')
    lines.push('Resumo')
    lines.push(`Total agendados;${scheduledPosts.length}`)
    lines.push(`Proximos 7 dias;${next7Days}`)
    lines.push(`Atrasados/vencidos pendentes;${overdue.length}`)
    lines.push('')
    lines.push('Tipo;Titulo;Data agendada;Situacao')
    for (const p of [...upcoming, ...overdue]) {
      const t = new Date(p.scheduled_at!).getTime()
      const sit = t <= Date.now() ? 'Vencido' : 'Futuro'
      lines.push(
        [
          p.type || 'post',
          p.title || p.content?.slice(0, 60) || '(sem titulo)',
          formatDateTime(p.scheduled_at!),
          sit,
        ]
          .map(escapeCSV)
          .join(';'),
      )
    }
    lines.push('')
    lines.push('Distribuicao por dia da semana;Quantidade')
    for (const w of weekdayBars) lines.push(`${w.label};${w.count}`)
    lines.push('')
    lines.push('Distribuicao por hora;Quantidade')
    for (const h of hourBars) lines.push(`${h.label};${h.count}`)

    const csv = '\uFEFF' + lines.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'relatorio-agendamentos.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (failed) {
    return (
      <Card className="border shadow-sm">
        <CardContent className="py-8 text-center text-xs text-muted-foreground">
          Não foi possível carregar os agendamentos agora. Tente novamente mais tarde.
        </CardContent>
      </Card>
    )
  }

  if (scheduledPosts.length === 0) {
    return (
      <Card className="border shadow-sm">
        <CardContent className="py-12 text-center">
          <CalendarClock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="font-semibold text-sm text-foreground">Nenhum post agendado</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Ao criar uma publicação, ative a opção "Agendar publicação" para programá-la — o
            relatório de agendamentos aparece aqui.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Cards resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border shadow-sm">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-primary" /> Total agendados
            </span>
            <p className="text-2xl font-black text-foreground mt-1">{scheduledPosts.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Publicações com data marcada</p>
          </CardContent>
        </Card>
        <Card className="border shadow-sm">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-500" /> Próximos 7 dias
            </span>
            <p className="text-2xl font-black text-blue-600 mt-1">{next7Days}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Vão ser publicados na semana</p>
          </CardContent>
        </Card>
        <Card className="border shadow-sm">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Atrasados / vencidos
            </span>
            <p className="text-2xl font-black text-amber-600 mt-1">{overdue.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Pendentes de publicação automática
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Alternador Lista / Calendário */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex rounded-md border p-0.5 bg-muted/40">
          <button
            type="button"
            onClick={() => setView('lista')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors ${
              view === 'lista' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" /> Lista
          </button>
          <button
            type="button"
            onClick={() => setView('calendario')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors ${
              view === 'calendario'
                ? 'bg-background shadow-sm text-foreground'
                : 'text-muted-foreground'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" /> Calendário
          </button>
        </div>
      </div>

      {view === 'calendario' && <ScheduleCalendarView posts={scheduledPosts} />}

      {view === 'lista' && (
        <>
          {/* Listas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary" /> Agendados futuros ({upcoming.length})
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Em ordem cronológica — publicados automaticamente no horário
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {upcoming.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Nenhum agendamento futuro.
                  </p>
                ) : (
                  <div className="divide-y text-xs">
                    {upcoming.map((p) => (
                      <ScheduleRow key={p.id} post={p} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CalendarX2 className="w-4 h-4 text-amber-500" /> Vencidos pendentes (
                  {overdue.length})
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Passaram do horário e aguardam o processamento automático
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {overdue.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Nenhum agendamento vencido. 👍
                  </p>
                ) : (
                  <div className="divide-y text-xs">
                    {overdue.map((p) => (
                      <ScheduleRow key={p.id} post={p} overdue />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Distribuição por dia da semana */}
          <DistributionBarsCard title="Distribuição por dia da semana" bars={weekdayBars} />
          {/* Distribuição por hora */}
          <DistributionBarsCard title="Distribuição por hora do dia" bars={hourBars} />
        </>
      )}

      {/* Previsão de melhores dias/horários — agrega o engajamento real do histórico publicado */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-emerald-600" />
            Melhores dias e horários (baseado no histórico)
          </CardTitle>
          <CardDescription className="text-[11px]">
            Engajamento médio (curtidas + comentários + compartilhamentos + salvamentos) das suas
            publicações já publicadas
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          {!bestTimesAnalysis.hasEnoughHistory ? (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground py-2">
              <History className="w-3.5 h-3.5 shrink-0" />
              Histórico insuficiente: {bestTimesAnalysis.totalPosts} de {MIN_POSTS_FOR_SUGGESTION}{' '}
              posts publicados necessários para prever horários com base real.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {bestTimesAnalysis.bestDay && (
                  <Badge variant="secondary" className="text-[11px] gap-1">
                    📅 Melhor dia:{' '}
                    {
                      ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][
                        bestTimesAnalysis.bestDay.dayOfWeek
                      ]
                    }
                  </Badge>
                )}
                {bestTimesAnalysis.bestHour && (
                  <Badge variant="secondary" className="text-[11px] gap-1">
                    ⏰ Melhor horário: {formatHour(bestTimesAnalysis.bestHour.hour)}
                  </Badge>
                )}
                <Badge variant="outline" className="text-[11px]">
                  {bestTimesAnalysis.totalPosts} posts analisados
                </Badge>
              </div>
              {bestTimesAnalysis.bestSlots.length > 0 && (
                <ul className="text-xs text-muted-foreground space-y-0.5">
                  {bestTimesAnalysis.bestSlots.map((slot) => (
                    <li key={`${slot.dayOfWeek}-${slot.hour}`}>
                      <span className="font-semibold text-foreground">
                        {
                          ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][
                            slot.dayOfWeek
                          ]
                        }{' '}
                        às {formatHour(slot.hour)}
                      </span>{' '}
                      — engajamento médio de {Math.round(slot.score)} por post ({slot.sampleCount}{' '}
                      posts nesse horário)
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleGoogleCalendarSync}
          disabled={syncing}
          className="gap-2 text-xs h-8"
        >
          {syncing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CalendarCheck2 className="w-3.5 h-3.5" />
          )}
          Sincronizar com Google Calendar
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleDownloadIcs}
          className="gap-2 text-xs h-8"
        >
          <CalendarClock className="w-3.5 h-3.5" />
          Baixar .ics (qualquer calendário)
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="gap-2 text-xs h-8"
        >
          <FileDown className="w-3.5 h-3.5" />
          Exportar PDF
        </Button>
        <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-2 text-xs h-8">
          <Download className="w-3.5 h-3.5" />
          Exportar agendamentos em CSV
        </Button>
      </div>

      {/* Versão dedicada de impressão (Exportar PDF) — visível apenas no print */}
      <ScheduledPrintView
        posts={scheduledPosts}
        upcoming={upcoming}
        overdue={overdue}
        next7Days={next7Days}
        view={view}
      />
    </div>
  )
}

interface ScheduleRowProps {
  post: Post
  overdue?: boolean
}

function ScheduleRow({ post, overdue }: ScheduleRowProps) {
  return (
    <Link
      to={`/post/${post.id}`}
      className="py-2 flex items-center justify-between gap-2 hover:bg-muted/40 rounded px-1 -mx-1 transition-colors"
      title="Abrir publicação"
    >
      <div className="min-w-0">
        <p className="font-medium text-foreground truncate max-w-xs group-hover:text-primary">
          {post.title || post.content?.slice(0, 50) || '(sem título)'}
        </p>
        <p className="text-[10px] text-muted-foreground">
          {post.type || 'post'} • criado{' '}
          {post.created ? new Date(post.created).toLocaleDateString('pt-BR') : '—'}
        </p>
      </div>
      <Badge variant={overdue ? 'destructive' : 'secondary'} className="text-[10px] shrink-0 gap-1">
        <Clock className="w-2.5 h-2.5" />
        {formatDateTime(post.scheduled_at!)}
      </Badge>
    </Link>
  )
}

interface DistributionBarsCardProps {
  title: string
  bars: { label: string; count: number }[]
}

function DistributionBarsCard({ title, bars }: DistributionBarsCardProps) {
  const max = Math.max(1, ...bars.map((b) => b.count))
  const W = 720
  const H = 200
  const PAD_L = 30
  const PAD_B = 26
  const chartW = W - PAD_L - 8
  const chartH = H - PAD_B - 10
  const barGap = 6
  const barW = Math.max(6, chartW / bars.length - barGap)

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
        <CardDescription className="text-[11px]">
          Quantidade de publicações agendadas por faixa
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px] select-none">
          {[0.25, 0.5, 0.75, 1].map((f) => {
            const y = 10 + chartH - chartH * f
            return (
              <g key={f}>
                <line
                  x1={PAD_L}
                  x2={W - 8}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-border"
                  strokeDasharray="3 3"
                />
                <text x={4} y={y + 3} fontSize="9" className="fill-muted-foreground">
                  {Math.round(max * f)}
                </text>
              </g>
            )
          })}
          {bars.map((b, i) => {
            const h = max > 0 ? (b.count / max) * chartH : 0
            const x = PAD_L + i * (barW + barGap)
            const y = 10 + chartH - h
            return (
              <g key={b.label}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(h, b.count > 0 ? 2 : 0)}
                  rx={3}
                  className="fill-primary/80"
                >
                  <title>{`${b.label}: ${b.count}`}</title>
                </rect>
                {b.count > 0 && (
                  <text
                    x={x + barW / 2}
                    y={y - 3}
                    fontSize="9"
                    textAnchor="middle"
                    className="fill-muted-foreground"
                  >
                    {b.count}
                  </text>
                )}
                <text
                  x={x + barW / 2}
                  y={H - 8}
                  fontSize="9"
                  textAnchor="middle"
                  className="fill-muted-foreground"
                >
                  {b.label}
                </text>
              </g>
            )
          })}
        </svg>
      </CardContent>
    </Card>
  )
}

export default ScheduledReportsTab
