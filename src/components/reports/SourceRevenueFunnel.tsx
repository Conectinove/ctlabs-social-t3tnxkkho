/**
 * Funil de receita por origem do lead (aba Receita por Lead em /relatorios).
 * Gráfico em SVG (padrão dos demais gráficos do portal: sem lib de charts) +
 * tabela, ordem decrescente por receita e "—" onde não há receita.
 * A receita exibida é SIMULADA (distribuição entre leads convertidos).
 */
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Download } from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import type { LeadSourceRevenueRow } from '@/services/leadRevenue'

function moneyOrDash(cents: number | null): string {
  return cents === null ? '—' : formatBRL(cents / 100)
}

interface SourceRevenueFunnelProps {
  rows: LeadSourceRevenueRow[]
  onExportCSV?: () => void
}

const FUNNEL_COLORS = [
  '#4d0cff',
  '#7c3aed',
  '#a855f7',
  '#c084fc',
  '#8b5cf6',
  '#6d28d9',
  '#5b21b6',
  '#9333ea',
]

const W = 720
const H = 240
const TRAPEZOID_GAP = 4

export function SourceRevenueFunnel({ rows, onExportCSV }: SourceRevenueFunnelProps) {
  const sorted = [...rows].sort(
    (a, b) => (b.revenueCents || 0) - (a.revenueCents || 0) || b.leadsCount - a.leadsCount,
  )
  const funnelRows = sorted.filter((r) => (r.revenueCents || 0) > 0)
  const maxCents = Math.max(0, ...funnelRows.map((r) => r.revenueCents || 0))

  // Largura proporcional da banda i: a maior é W; as seguintes afunilam.
  const widths = funnelRows.map((r) =>
    maxCents > 0 ? Math.max(24, (W * (r.revenueCents || 0)) / maxCents) : 24,
  )

  const bandH =
    funnelRows.length > 0
      ? Math.min(44, (H - TRAPEZOID_GAP * (funnelRows.length - 1)) / funnelRows.length)
      : 0

  return (
    <Card className="shadow-2xs">
      <CardHeader className="pb-2 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <CardTitle className="text-sm font-bold text-zinc-900">
            Funil de receita por origem (simulada)
          </CardTitle>
          <CardDescription className="text-[11px]">
            Receita atribuída (distribuição simulada entre leads convertidos) agrupada pela origem
            do lead no CRM — &quot;—&quot; onde a origem não tem receita.
          </CardDescription>
        </div>
        {onExportCSV && (
          <Button
            variant="outline"
            size="sm"
            onClick={onExportCSV}
            className="gap-2 text-xs h-8 shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Gráfico de funil em SVG (só origens com receita) */}
        {funnelRows.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4 text-center">
            Nenhuma origem com receita atribuída ainda — sem funil para exibir.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full min-w-[480px] select-none"
              role="img"
              aria-label="Funil de receita por origem do lead"
            >
              {funnelRows.map((r, i) => {
                const topW = widths[i]
                const bottomW =
                  i + 1 < funnelRows.length ? widths[i + 1] : Math.max(16, widths[i] * 0.7)
                const y = i * (bandH + TRAPEZOID_GAP)
                const xTop = (W - topW) / 2
                const xBottom = (W - bottomW) / 2
                const color = FUNNEL_COLORS[i % FUNNEL_COLORS.length]
                const totalRevenue = funnelRows.reduce((s, x) => s + (x.revenueCents || 0), 0)
                const pct =
                  totalRevenue > 0 ? Math.round(((r.revenueCents || 0) / totalRevenue) * 100) : 0
                const labelInside = topW > 150
                return (
                  <g key={r.source}>
                    <polygon
                      points={`${xTop},${y} ${xTop + topW},${y} ${xBottom + bottomW},${y + bandH} ${xBottom},${y + bandH}`}
                      fill={color}
                      opacity={0.92}
                    />
                    <text
                      x={W / 2}
                      y={y + bandH / 2 - 2}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={labelInside ? '#ffffff' : color}
                    >
                      {r.label}
                      {labelInside ? '' : ' —'} {moneyOrDash(r.revenueCents)}
                    </text>
                    <text
                      x={W / 2}
                      y={y + bandH / 2 + 11}
                      textAnchor="middle"
                      fontSize="9"
                      fill={labelInside ? 'rgba(255,255,255,0.85)' : '#71717a'}
                    >
                      {r.convertedCount}/{r.leadsCount} convertidos · {pct}% da receita
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        )}

        {/* Tabela complementar (todas as origens, inclusive sem receita) */}
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-zinc-500 border-b">
                <th className="py-2 pr-2 font-medium">Origem</th>
                <th className="py-2 pr-2 font-medium">Leads</th>
                <th className="py-2 pr-2 font-medium">Convertidos</th>
                <th className="py-2 font-medium">Receita (simulada)</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.source} className="border-b border-zinc-50 last:border-0">
                  <td className="py-2 pr-2 font-medium text-zinc-900">{r.label}</td>
                  <td className="py-2 pr-2 text-zinc-700">{r.leadsCount}</td>
                  <td className="py-2 pr-2 text-zinc-700">{r.convertedCount}</td>
                  <td className="py-2 font-medium">
                    {r.revenueCents === null ? (
                      <span className="text-zinc-400">—</span>
                    ) : (
                      <span className="text-emerald-600">{moneyOrDash(r.revenueCents)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

export default SourceRevenueFunnel
