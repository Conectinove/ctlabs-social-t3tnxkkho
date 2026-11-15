import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Flame } from 'lucide-react'
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'

/**
 * Mapa de calor dia × hora do engajamento real dos posts do criador.
 * Intensidade pela média do score de engajamento dos posts daquele bucket;
 * bucket sem base exibe "—" (nunca número inventado).
 */

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const HOUR_BANDS: { label: string; hours: number[] }[] = [
  { label: '00–05', hours: [0, 1, 2, 3, 4, 5] },
  { label: '06–11', hours: [6, 7, 8, 9, 10, 11] },
  { label: '12–17', hours: [12, 13, 14, 15, 16, 17] },
  { label: '18–23', hours: [18, 19, 20, 21, 22, 23] },
]

export interface EngagementHeatmapCell {
  day: number
  band: number
  avgScore: number
  postCount: number
}

export function buildEngagementHeatmap(posts: CreatorPostPerformanceItem[]): {
  cells: EngagementHeatmapCell[]
  maxAvg: number
  totalPosts: number
} {
  const buckets = new Map<string, { total: number; count: number; day: number; band: number }>()
  for (const post of posts) {
    if (!post.created) continue
    const date = new Date(post.created)
    if (Number.isNaN(date.getTime())) continue
    const day = date.getDay()
    const band = Math.floor(date.getHours() / 6)
    const key = `${day}-${band}`
    const b = buckets.get(key) || { total: 0, count: 0, day, band }
    b.total += postEngagementScoreOf(post)
    b.count += 1
    buckets.set(key, b)
  }
  const cells: EngagementHeatmapCell[] = [...buckets.values()].map((b) => ({
    day: b.day,
    band: b.band,
    avgScore: b.total / b.count,
    postCount: b.count,
  }))
  const maxAvg = cells.reduce((m, c) => Math.max(m, c.avgScore), 0)
  return { cells, maxAvg, totalPosts: posts.length }
}

function cellBackground(cell: EngagementHeatmapCell | undefined, maxAvg: number): string {
  if (!cell || maxAvg <= 0) return 'bg-muted/40'
  const intensity = Math.min(1, cell.avgScore / maxAvg)
  const levels = [
    'bg-[#4d0cff]/10',
    'bg-[#4d0cff]/25',
    'bg-[#4d0cff]/45',
    'bg-[#4d0cff]/65',
    'bg-[#4d0cff]/85',
  ]
  return levels[Math.min(4, Math.floor(intensity * 5))]
}

export function EngagementHeatmap({ posts }: { posts: CreatorPostPerformanceItem[] }) {
  const { cells, maxAvg, totalPosts } = buildEngagementHeatmap(posts)

  if (totalPosts === 0) return null

  const findCell = (day: number, band: number) =>
    cells.find((c) => c.day === day && c.band === band)

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500" />
              Mapa de calor — engajamento por dia e faixa de hora
            </CardTitle>
            <CardDescription className="text-xs">
              Média do score de engajamento dos posts publicados em cada dia da semana × faixa de
              hora. &quot;—&quot; significa sem posts publicados naquele bucket (nenhum número
              inventado).
            </CardDescription>
          </div>
          {/* Legenda */}
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span>Menos</span>
            {[
              'bg-[#4d0cff]/10',
              'bg-[#4d0cff]/25',
              'bg-[#4d0cff]/45',
              'bg-[#4d0cff]/65',
              'bg-[#4d0cff]/85',
            ].map((cls) => (
              <span key={cls} className={`h-3 w-5 rounded-sm ${cls}`} aria-hidden />
            ))}
            <span>Mais</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table
          className="w-full min-w-[520px] text-xs border-separate"
          style={{ borderSpacing: '4px' }}
        >
          <thead>
            <tr>
              <th className="text-left text-[10px] font-medium text-muted-foreground pb-1">
                Dia / Hora
              </th>
              {HOUR_BANDS.map((band, i) => (
                <th
                  key={band.label}
                  className="text-center text-[10px] font-medium text-muted-foreground pb-1"
                >
                  {band.label}h
                </th>
              ))}
              <th
                key="total"
                className="text-center text-[10px] font-medium text-muted-foreground pb-1"
              >
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {WEEKDAYS.map((dayLabel, day) => {
              const dayCells = HOUR_BANDS.map((_, band) => findCell(day, band))
              const dayPosts = dayCells.reduce((s, c) => s + (c?.postCount || 0), 0)
              const dayAvg =
                dayCells.length > 0
                  ? dayCells.reduce((s, c) => s + (c ? c.avgScore * c.postCount : 0), 0) / dayPosts
                  : 0
              return (
                <tr key={dayLabel}>
                  <td className="text-[11px] font-medium text-muted-foreground pr-2">{dayLabel}</td>
                  {HOUR_BANDS.map((band, bandIdx) => {
                    const cell = findCell(day, bandIdx)
                    return (
                      <td key={band.label} className="p-0">
                        <div
                          className={`h-9 rounded-md grid place-items-center font-semibold text-[11px] transition-colors ${cellBackground(cell, maxAvg)} ${cell && cell.avgScore / (maxAvg || 1) > 0.6 ? 'text-white' : 'text-foreground'}`}
                          title={
                            cell
                              ? `${dayLabel} ${band.label}h — ${cell.postCount} post(s), score médio ${Math.round(cell.avgScore)}`
                              : `${dayLabel} ${band.label}h — sem base`
                          }
                        >
                          {cell ? Math.round(cell.avgScore) : '—'}
                        </div>
                      </td>
                    )
                  })}
                  <td key="total" className="p-0 text-center text-[11px] text-muted-foreground">
                    {dayPosts > 0 ? `${Math.round(dayAvg)} (${dayPosts})` : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="text-[10px] text-muted-foreground mt-2">
          Score = curtidas + comentários×2 + reposts×3 + salvamentos×2 de cada post. Base:{' '}
          {totalPosts} post(s) publicados.
        </p>
      </CardContent>
    </Card>
  )
}

export default EngagementHeatmap
