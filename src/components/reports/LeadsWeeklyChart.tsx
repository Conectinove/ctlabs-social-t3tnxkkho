import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CrmLead } from '@/types'

/**
 * Gráfico de leads criados por semana (SVG de área, mesmo padrão visual dos
 * gráficos das abas Agendamentos/Desempenho). Sempre mostra as últimas 8
 * semanas — semana sem leads aparece com zero, que aqui é dado real (não
 * disfarça ausência de base: a base é a própria lista de leads filtrada).
 */

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKS = 8
const WIDTH = 500
const HEIGHT = 150
const PAD_LEFT = 30
const PAD_RIGHT = 15
const PAD_TOP = 15
const PAD_BOTTOM = 25

export interface WeeklyLeadPoint {
  /** Rótulo curto da semana, ex. "12/05". */
  label: string
  count: number
}

/** Agrupa leads por semana (semana = janela de 7 dias terminando agora). */
export function leadsByWeek(leads: CrmLead[], weeks = WEEKS): WeeklyLeadPoint[] {
  const now = Date.now()
  const windows: { startMs: number; endMs: number; label: string; count: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const endMs = now - i * 7 * DAY_MS
    const startMs = endMs - 7 * DAY_MS
    const d = new Date(endMs)
    windows.push({
      startMs,
      endMs,
      label: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
      count: 0,
    })
  }
  for (const lead of leads) {
    const t = new Date(lead.created).getTime()
    if (Number.isNaN(t)) continue
    for (const w of windows) {
      if (t > w.startMs && t <= w.endMs) {
        w.count++
        break
      }
    }
  }
  return windows.map(({ label, count }) => ({ label, count }))
}

export default function LeadsWeeklyChart({ leads }: { leads: CrmLead[] }) {
  const data = useMemo(() => leadsByWeek(leads), [leads])
  const maxVal = Math.max(1, ...data.map((d) => d.count))

  const points = data.map((d, index) => ({
    x: PAD_LEFT + (index / Math.max(1, data.length - 1)) * (WIDTH - PAD_LEFT - PAD_RIGHT),
    y: HEIGHT - PAD_BOTTOM - (d.count / maxVal) * (HEIGHT - PAD_TOP - PAD_BOTTOM),
    ...d,
  }))

  const pathD = points.reduce(
    (acc, p, idx) => (idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
    '',
  )
  const areaD =
    points.length > 1
      ? `${pathD} L ${points[points.length - 1].x} ${HEIGHT - PAD_BOTTOM} L ${points[0].x} ${HEIGHT - PAD_BOTTOM} Z`
      : ''

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm">
          <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
          Leads por semana{' '}
          <span className="text-[10px] font-normal text-zinc-400">(últimas {WEEKS} semanas)</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-36 w-full select-none">
          <defs>
            <linearGradient id="leadsWeeklyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4d0cff" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#4d0cff" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Grid horizontal com escala */}
          {[0, 0.5, 1].map((pct) => {
            const y = HEIGHT - PAD_BOTTOM - pct * (HEIGHT - PAD_TOP - PAD_BOTTOM)
            const val = Math.round(pct * maxVal)
            return (
              <g key={pct}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={WIDTH - PAD_RIGHT}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="2 3"
                  className="text-border opacity-60"
                />
                <text
                  x={PAD_LEFT - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-muted-foreground font-mono text-[9px]"
                >
                  {val}
                </text>
              </g>
            )
          })}

          {areaD && <path d={areaD} fill="url(#leadsWeeklyGrad)" />}
          {points.length > 1 && (
            <path
              d={pathD}
              fill="none"
              stroke="#4d0cff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {points.map((p, idx) => (
            <circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r="3"
              fill="#ffffff"
              stroke="#4d0cff"
              strokeWidth="2"
            />
          ))}

          {/* Rótulos do eixo X: primeira, do meio e última semana */}
          {[0, Math.floor((points.length - 1) / 2), points.length - 1].map((idx) =>
            points[idx] ? (
              <text
                key={idx}
                x={points[idx].x}
                y={HEIGHT - 8}
                textAnchor="middle"
                className="fill-muted-foreground text-[9px]"
              >
                {points[idx].label}
              </text>
            ) : null,
          )}
        </svg>
      </CardContent>
    </Card>
  )
}
