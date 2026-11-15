import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Download,
  Loader2,
  Megaphone,
  Target,
  Palette,
  FileText,
  Sparkles,
  Trophy,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ChevronDown } from 'lucide-react'
import { getMyCreativeResults, type LabsCreativeResultRecord } from '@/services/labsCreatives'
import {
  buildCreativeReport,
  exportCreativeReportToCSV,
  EMPTY_FILTERS,
  filterRecords,
  type CreativeReportFilters,
  type CreativeReportSummary,
} from './creativesReport'
import { TONE_OPTIONS, GOAL_OPTIONS } from './creativesShared'
import { CreativeEvolutionChart } from './CreativeEvolutionChart'

interface CreativeReportSectionProps {
  refreshKey: number
}

/**
 * Relatório de desempenho dos criativos do Labs: métricas agregadas dos lotes
 * persistidos (labs_creatives_results), filtros por tom/objetivo, comparativos
 * entre lotes (melhor tom/objetivo e taxa de uso), gráfico de evolução semanal
 * e exportação CSV que respeita os filtros ativos.
 */
export function CreativeReportSection({ refreshKey }: CreativeReportSectionProps) {
  const [records, setRecords] = useState<LabsCreativeResultRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [filters, setFilters] = useState<CreativeReportFilters>(EMPTY_FILTERS)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const list = await getMyCreativeResults(200)
        if (cancelled) return
        setRecords(list)
      } catch {
        if (!cancelled) setRecords([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const summary: CreativeReportSummary | null = useMemo(
    () => (records.length ? buildCreativeReport(records, filters) : null),
    [records, filters],
  )

  const filteredCount = useMemo(() => filterRecords(records, filters).length, [records, filters])

  const hasData = records.length > 0
  const filtersActive = filters.tone !== 'all' || filters.goal !== 'all'

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-4">
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 rounded-full px-3 text-[11px] font-bold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <BarChart3 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
          Relatório de desempenho dos criativos
          <ChevronDown
            className={`ml-1 h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Carregando relatório…
            </div>
          ) : !hasData ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Sparkles className="h-6 w-6 text-zinc-300" aria-hidden />
              <p className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                Nenhum criativo gerado ainda
              </p>
              <p className="max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                Gere variações no gerador acima — cada lote fica registrado aqui com tom, objetivo,
                se foi usado e um histórico completo para exportar em CSV.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Filtros por tom e objetivo */}
              <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                <ReportFilterRow
                  label="Tom"
                  value={filters.tone}
                  options={[
                    { value: 'all', label: 'Todos os tons' },
                    ...TONE_OPTIONS.map((t) => ({ value: t.value, label: t.label })),
                  ]}
                  onChange={(tone) => setFilters((f) => ({ ...f, tone }))}
                />
                <ReportFilterRow
                  label="Objetivo"
                  value={filters.goal}
                  options={[
                    { value: 'all', label: 'Todos os objetivos' },
                    ...GOAL_OPTIONS.map((g) => ({ value: g.value, label: g.label })),
                  ]}
                  onChange={(goal) => setFilters((f) => ({ ...f, goal }))}
                />
                {filtersActive && (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Mostrando {filteredCount} de {records.length} lote(s). Comparativos e gráfico
                    consideram sempre o histórico completo.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <ReportMetric
                  icon={<Megaphone className="h-3.5 w-3.5" aria-hidden />}
                  label="Lotes gerados"
                  value={String(summary!.totalBatches)}
                />
                <ReportMetric
                  icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />}
                  label="Criativos gerados"
                  value={String(summary!.totalVariations)}
                />
                <ReportMetric
                  icon={<Target className="h-3.5 w-3.5" aria-hidden />}
                  label="Usados"
                  value={String(summary!.usedVariations)}
                />
                <ReportMetric
                  icon={<Palette className="h-3.5 w-3.5" aria-hidden />}
                  label="Taxa de uso"
                  value={`${summary!.usageRate}%`}
                />
              </div>

              {/* Comparativos entre lotes */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <ComparisonCard
                  icon={<Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden />}
                  title="Melhor tom de voz"
                  best={summary!.bestTone}
                  rows={summary!.toneComparison}
                  emptyText="Sem lotes suficientes para comparar tons."
                />
                <ComparisonCard
                  icon={<Target className="h-3.5 w-3.5 text-emerald-500" aria-hidden />}
                  title="Melhor objetivo"
                  best={summary!.bestGoal}
                  rows={summary!.goalComparison}
                  emptyText="Sem lotes suficientes para comparar objetivos."
                />
              </div>

              {/* Gráfico de evolução (SVG, padrão do dashboard de vendas) */}
              <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-zinc-500">
                  <TrendingUp className="h-3 w-3" aria-hidden /> Evolução das gerações
                </p>
                <CreativeEvolutionChart timeline={summary!.timeline} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DistributionCard
                  title="Criativos por tom de voz"
                  items={summary!.byTone.map((t) => ({ label: t.label, count: t.count }))}
                />
                <DistributionCard
                  title="Criativos por objetivo"
                  items={summary!.byGoal.map((g) => ({ label: g.label, count: g.count }))}
                />
              </div>

              {summary!.topBriefings.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-zinc-500">
                    <FileText className="h-3 w-3" aria-hidden /> Briefings mais frequentes
                  </p>
                  <ul className="space-y-1">
                    {summary!.topBriefings.map((b) => (
                      <li
                        key={b.briefing}
                        className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <span className="truncate text-zinc-700 dark:text-zinc-200">
                          {b.briefing}
                        </span>
                        <span className="shrink-0 font-bold text-zinc-400">×{b.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => exportCreativeReportToCSV(records, filters)}
                  className="rounded-full text-[11px] font-bold"
                >
                  <Download className="mr-1.5 h-3 w-3" aria-hidden />
                  Exportar CSV{filtersActive ? ' (com filtros)' : ''}
                </Button>
              </div>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function ReportFilterRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
}) {
  return (
    <label className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-zinc-500">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs font-medium normal-case text-zinc-700 outline-none focus:border-[#4d0cff] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function ComparisonCard({
  icon,
  title,
  best,
  rows,
  emptyText,
}: {
  icon: React.ReactNode
  title: string
  best: { label: string; usageRate: number; batches: number } | null
  rows: Array<{ label: string; batches: number; usageRate: number }>
  emptyText: string
}) {
  const maxRate = Math.max(1, ...rows.map((r) => r.usageRate))
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-zinc-500">
        {icon} {title}
      </p>
      {!best ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{emptyText}</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            <span className="font-black text-zinc-900 dark:text-white">{best.label}</span> lidera
            com <span className="font-bold">{best.usageRate}%</span> de uso em {best.batches}{' '}
            lote(s).
          </p>
          {rows.map((r) => (
            <div key={r.label}>
              <div className="mb-0.5 flex items-center justify-between text-[11px]">
                <span className="font-bold text-zinc-700 dark:text-zinc-200">{r.label}</span>
                <span className="text-zinc-400">
                  {r.usageRate}% · {r.batches} lote(s)
                </span>
              </div>
              <Progress value={(r.usageRate / maxRate) * 100} className="h-1.5" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ReportMetric({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-zinc-400">
        {icon}
        {label}
      </div>
      <p className="mt-1 text-lg font-black text-zinc-900 dark:text-white">{value}</p>
    </div>
  )
}

function DistributionCard({
  title,
  items,
}: {
  title: string
  items: Array<{ label: string; count: number }>
}) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-zinc-500">{title}</p>
      <div className="space-y-2">
        {items.map((i) => (
          <div key={i.label}>
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span className="font-bold text-zinc-700 dark:text-zinc-200">{i.label}</span>
              <span className="text-zinc-400">{i.count}</span>
            </div>
            <Progress value={(i.count / max) * 100} className="h-1.5" />
          </div>
        ))}
      </div>
    </div>
  )
}

// toneLabelOf/goalLabelOf permanecem importados para uso futuro do detalhe por lote
export { toneLabelOf, goalLabelOf as _goalLabelOf } from './creativesShared'
