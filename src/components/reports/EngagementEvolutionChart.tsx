import React, { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { TrendingUp, TrendingDown, ImageIcon, Type, LineChart, Image, FileText } from 'lucide-react'
import { CreatorPostPerformanceItem } from '@/services/salesReports'

interface EngagementEvolutionChartProps {
  posts: CreatorPostPerformanceItem[]
}

/** Post tem imagem/video anexo (`image`/`video` vêm do mapeador de desempenho). */
const hasMediaOf = (p: CreatorPostPerformanceItem) => Boolean(p.image || p.video)

/** Comprimento do texto do post (0 quando vazio). */
const contentLengthOf = (p: CreatorPostPerformanceItem) => (p.content ? p.content.length : 0)

/** Engajamento de um post (curtidas + comentários + reposts + salvamentos). */
const interactionsOf = (p: CreatorPostPerformanceItem) =>
  (p.likes || 0) + (p.comments || 0) + (p.reposts || 0) + (p.bookmarks || 0)

/** Segunda-feira (00:00) da semana da data dada. */
function startOfWeek(d: Date): Date {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  const dow = (copy.getDay() + 6) % 7 // 0 = segunda
  copy.setDate(copy.getDate() - dow)
  return copy
}

const fmtWeek = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

const SHORT_DAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Gráfico SVG de linha/área — evolução do engajamento semanal (interações reais:
 * curtidas + comentários + reposts + salvamentos, sem estimativa) nos últimos
 * 12 semanas do período filtrado, com pontos por dia e "—" quando sem base.
 * Mais barra de comparação por tipo de post (com/sem imagem, comprimento do texto).
 */
export function EngagementEvolutionChart({ posts }: EngagementEvolutionChartProps) {
  const weekly = useMemo(() => {
    const withDate = posts.filter((p) => p.created && !isNaN(new Date(p.created).getTime()))
    if (withDate.length === 0) return []
    const times = withDate.map((p) => new Date(p.created as string).getTime())
    const maxTime = Math.max(...times)
    const lastWeek = startOfWeek(new Date(maxTime))
    const firstWeek = startOfWeek(new Date(times[0] as number))
    const weekCount = Math.min(
      12,
      Math.max(1, Math.round((lastWeek.getTime() - firstWeek.getTime()) / (7 * DAY_MS)) + 1),
    )
    const firstShown = new Date(lastWeek.getTime() - (weekCount - 1) * 7 * DAY_MS)

    const buckets: { start: Date; interactions: number; posts: number }[] = Array.from(
      { length: weekCount },
      (_, i) => ({
        start: new Date(firstShown.getTime() + i * 7 * DAY_MS),
        interactions: 0,
        posts: 0,
      }),
    )
    for (const p of withDate) {
      const t = new Date(p.created as string).getTime()
      const idx = Math.floor(
        (startOfWeek(new Date(t)).getTime() - firstShown.getTime()) / (7 * DAY_MS),
      )
      if (idx < 0 || idx >= weekCount) continue
      buckets[idx].interactions += interactionsOf(p)
      buckets[idx].posts += 1
    }
    return buckets
  }, [posts])

  const dailyTop = useMemo(() => {
    const withDate = posts.filter((p) => p.created && !isNaN(new Date(p.created).getTime()))
    if (withDate.length === 0) return []
    const counts = new Array<number>(7).fill(0)
    for (const p of withDate) {
      const dow = new Date(p.created as string).getDay()
      counts[dow] += interactionsOf(p)
    }
    return counts
  }, [posts])

  const byType = useMemo(() => {
    const withMedia = posts.filter(hasMediaOf)
    const textOnly = posts.filter((p) => !hasMediaOf(p))
    const sum = (list: CreatorPostPerformanceItem[]) =>
      list.reduce(
        (acc, p) => {
          acc.int += interactionsOf(p)
          acc.likes += p.likes || 0
          acc.comments += p.comments || 0
          return acc
        },
        { int: 0, likes: 0, comments: 0 },
      )
    const m = sum(withMedia)
    const t = sum(textOnly)
    const long = posts.filter((p) => contentLengthOf(p) > 280)
    const short = posts.filter((p) => contentLengthOf(p) <= 280)
    const l = sum(long)
    const s = sum(short)
    return {
      media: { list: withMedia, ...m },
      textOnly: { list: textOnly, ...t },
      long: { list: long, ...l },
      short: { list: short, ...s },
    }
  }, [posts])

  const hasMediaBase = byType.media.list.length > 0 && byType.textOnly.list.length > 0
  const hasLengthBase = byType.long.list.length > 0 && byType.short.list.length > 0

  if (weekly.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <LineChart className="w-4 h-4 text-primary" />
            Evolução do Engajamento
          </CardTitle>
          <CardDescription className="text-xs">
            Sem posts no período filtrado — publique ou amplie o período para ver a evolução.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const maxInt = Math.max(...weekly.map((w) => w.interactions), 1)
  const W = 640
  const H = 180
  const PAD_X = 8
  const PAD_TOP = 12
  const PAD_BOTTOM = 26
  const plotW = W - PAD_X * 2
  const plotH = H - PAD_TOP - PAD_BOTTOM
  const step = weekly.length > 1 ? plotW / (weekly.length - 1) : 0
  const pts = weekly.map((w, i) => ({
    x: PAD_X + (weekly.length > 1 ? i * step : plotW / 2),
    y: PAD_TOP + plotH - (w.interactions / maxInt) * plotH,
    w,
  }))
  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')
  const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${PAD_TOP + plotH} L${pts[0].x.toFixed(1)},${PAD_TOP + plotH} Z`
  const avgAll =
    weekly.reduce((a, w) => a + w.interactions, 0) /
    Math.max(
      weekly.reduce((a, w) => a + w.posts, 0),
      1,
    )

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
      {/* ===== Gráfico de evolução semanal (SVG puro, sem lib extra) ===== */}
      <Card className="xl:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <LineChart className="w-4 h-4 text-primary" />
            Evolução do Engajamento
          </CardTitle>
          <CardDescription className="text-xs">
            Interações reais por semana (curtidas + comentários + reposts + salvamentos) — últimos{' '}
            {weekly.length} {weekly.length === 1 ? 'semana' : 'semanas'} do período filtrado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto"
              role="img"
              aria-label="Gráfico de linha: engajamento por semana"
            >
              <defs>
                <linearGradient id="engGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(16 185 129)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="rgb(16 185 129)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 0.5, 1].map((f) => (
                <line
                  key={f}
                  x1={PAD_X}
                  x2={W - PAD_X}
                  y1={PAD_TOP + plotH * f}
                  y2={PAD_TOP + plotH * f}
                  className="stroke-zinc-200 dark:stroke-zinc-800"
                  strokeWidth="1"
                  strokeDasharray={f === 1 ? undefined : '4 4'}
                />
              ))}
              <path d={areaPath} fill="url(#engGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="rgb(5 150 105)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {pts.map((p, i) => (
                <g key={i}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={p.w.posts > 0 ? 4 : 2.5}
                    className={
                      p.w.posts > 0 ? 'fill-emerald-600' : 'fill-zinc-300 dark:fill-zinc-700'
                    }
                  >
                    <title>
                      {p.w.posts > 0
                        ? `Semana de ${fmtWeek(p.w.start)}: ${p.w.interactions} interações em ${p.w.posts} post(s)`
                        : `Semana de ${fmtWeek(p.w.start)}: sem posts`}
                    </title>
                  </circle>
                  {(i % Math.ceil(weekly.length / 6) === 0 || i === weekly.length - 1) && (
                    <text
                      x={p.x}
                      y={H - 8}
                      textAnchor="middle"
                      className="fill-zinc-400 text-[9px]"
                    >
                      {fmtWeek(p.w.start)}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Média de {avgAll % 1 === 0 ? avgAll : avgAll.toFixed(1)} interações por post nas semanas
            com publicações; semanas sem posts ficam no piso do gráfico (sem dado — nada estimado).
          </p>
        </CardContent>
      </Card>

      {/* ===== Comparação por tipo de post (barras horizontais) ===== */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-primary" />
            Comparação por tipo de post
          </CardTitle>
          <CardDescription className="text-xs">
            Interações reais agrupadas por formato e comprimento do texto.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Com vs. sem imagem */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground mb-2">
              <Image className="w-3.5 h-3.5 text-pink-500" /> Com imagem × somente texto
            </div>
            {hasMediaBase ? (
              <div className="space-y-1.5">
                {(['media', 'textOnly'] as const).map((k) => {
                  const g = byType[k]
                  const maxRef = Math.max(byType.media.int, byType.textOnly.int, 1)
                  return (
                    <div key={k}>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{k === 'media' ? 'Com imagem' : 'Somente texto'}</span>
                        <span>
                          {g.int} int. · {g.list.length} post(s)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={
                            'h-full rounded-full ' + (k === 'media' ? 'bg-pink-500' : 'bg-zinc-400')
                          }
                          style={{ width: `${Math.max(4, (g.int / maxRef) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                — sem base: é preciso ter posts com imagem E somente texto no período.
              </p>
            )}
          </div>

          {/* Texto longo vs. curto */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground mb-2">
              <Type className="w-3.5 h-3.5 text-sky-500" /> Texto longo × curto (280+ caracteres)
            </div>
            {hasLengthBase ? (
              <div className="space-y-1.5">
                {(['long', 'short'] as const).map((k) => {
                  const g = byType[k]
                  const maxRef = Math.max(byType.long.int, byType.short.int, 1)
                  return (
                    <div key={k}>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{k === 'long' ? 'Longo (280+)' : 'Curto (até 280)'}</span>
                        <span>
                          {g.int} int. · {g.list.length} post(s)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={
                            'h-full rounded-full ' + (k === 'long' ? 'bg-sky-500' : 'bg-sky-300')
                          }
                          style={{ width: `${Math.max(4, (g.int / maxRef) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                — sem base: é preciso ter posts longos E curtos no período.
              </p>
            )}
          </div>

          {/* Curtidas e comentários de cada grupo (resumo honesto) */}
          <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
            {(
              [
                ['Com imagem', byType.media, <ImageIcon key="i" className="w-3 h-3" />],
                ['Somente texto', byType.textOnly, <FileText key="t" className="w-3 h-3" />],
              ] as const
            ).map(([label, g, icon]) => (
              <div key={label} className="rounded-lg border bg-muted/30 p-2">
                <p className="flex items-center gap-1 font-semibold text-foreground">
                  {icon} {label}
                </p>
                <p className="text-muted-foreground mt-0.5">
                  Curtidas: {g.likes} · Coment.: {g.comments}
                  {g.likes === 0 && g.comments === 0 && g.int === 0 ? ' — sem dado' : ''}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default EngagementEvolutionChart
