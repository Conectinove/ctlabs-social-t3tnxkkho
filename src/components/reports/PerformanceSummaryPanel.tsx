import React, { useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Trophy,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { CreatorPostPerformanceItem } from '@/services/salesReports'
import {
  DEFAULT_WINDOW_DAYS,
  MetricVariation,
  buildPeriodPerformanceSummary,
  exportPeriodPerformanceToCSV,
  formatVariationPercent,
} from '@/lib/performanceComparison'

interface PerformanceSummaryPanelProps {
  posts: CreatorPostPerformanceItem[]
}

const WINDOW_OPTIONS = [7, 30, 90]

function variationColor(vp: number | null): string {
  if (vp === null) return 'text-muted-foreground'
  if (vp > 0) return 'text-emerald-600 dark:text-emerald-400'
  if (vp < 0) return 'text-red-600 dark:text-red-400'
  return 'text-muted-foreground'
}

function variationIcon(vp: number | null) {
  if (vp === null) return <span className="text-muted-foreground">—</span>
  if (metricUp(vp)) return <ArrowUpRight className="w-3.5 h-3.5" />
  return <ArrowDownRight className="w-3.5 h-3.5" />
}

function metricUp(vp: number | null): boolean {
  return vp !== null && vp > 0
}

export const PerformanceSummaryPanel: React.FC<PerformanceSummaryPanelProps> = ({ posts }) => {
  const [windowDays, setWindowDays] = useState<number>(DEFAULT_WINDOW_DAYS)

  const summary = useMemo(
    () => buildPeriodPerformanceSummary(posts, windowDays, 5),
    [posts, windowDays],
  )

  const handleExport = () => {
    exportPeriodPerformanceToCSV({
      summary,
      filename: `relatorio-desempenho-${windowDays}d`,
    })
  }

  return (
    <div className="space-y-4">
      {/* Controles: janela + export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
            <Activity className="w-3.5 h-3.5" /> Comparativo de período:
          </span>
          <ToggleGroup
            type="single"
            value={String(windowDays)}
            onValueChange={(v) => {
              if (v) setWindowDays(Number(v))
            }}
            className="gap-1"
          >
            {WINDOW_OPTIONS.map((d) => (
              <ToggleGroupItem key={d} value={String(d)} className="h-7 px-3 text-xs">
                {d}d
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExport}
          className="gap-2 text-xs h-8 shadow-sm self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar resumo em CSV
        </Button>
      </div>

      {/* Cards consolidados com variação vs. período anterior */}
      {summary.variations.length === 0 ? (
        <Card className="border shadow-sm">
          <CardContent className="py-8 text-center text-xs text-muted-foreground">
            Nenhuma métrica consolidada para exibir ainda.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {summary.variations.map((v: MetricVariation) => {
            const up = metricUp(v.variationPercent)
            const neutral = v.variationPercent === null
            return (
              <Card key={v.key} className="border shadow-sm">
                <CardHeader className="pb-1">
                  <CardDescription className="text-[11px] flex items-center gap-1.5">
                    <span className="truncate">{v.label}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0 space-y-1">
                  <p className="text-lg font-bold text-foreground leading-tight">
                    {v.current === null
                      ? '—'
                      : v.format === 'currency'
                        ? formatBRL(v.current)
                        : v.format === 'percent'
                          ? `${v.current}%`
                          : v.format === 'ctr'
                            ? `${v.current.toFixed(2).replace('.', ',')}%`
                            : v.current}
                  </p>
                  <div className="flex items-center gap-1 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-0.5 ${variationColor(v.variationPercent)}`}
                    >
                      {variationIcon(v.variationPercent)}
                      {formatVariationPercent(v.variationPercent)}
                    </span>
                    <span className="text-muted-foreground">vs. anteriores</span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Melhores / Piores posts do período */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              Melhores posts ({summary.current.label})
            </CardTitle>
            <CardDescription className="text-[11px]">
              Ordenados por taxa de engajamento no período
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {summary.bestPosts.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                Nenhum post com visualizações neste período.
              </p>
            ) : (
              <div className="divide-y text-xs">
                {summary.bestPosts.map((p, idx) => (
                  <PeriodPostRow key={p.id} post={p} rank={idx + 1} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-red-500" />
              Piores posts ({summary.current.label})
            </CardTitle>
            <CardDescription className="text-[11px]">
              Menor taxa de engajamento — candidatos a revisão
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {summary.worstPosts.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                Nenhum post com visualizações neste período.
              </p>
            ) : (
              <div className="divide-y text-xs">
                {summary.worstPosts.map((p, idx) => (
                  <PeriodPostRow key={p.id} post={p} rank={idx + 1} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Nota de período */}
      <p className="text-[11px] text-muted-foreground">
        Comparando {summary.current.label} ({summary.current.start.toLocaleDateString('pt-BR')} a{' '}
        {summary.current.end.toLocaleDateString('pt-BR')}) com {summary.previous.label} (
        {summary.previous.start.toLocaleDateString('pt-BR')} a{' '}
        {summary.previous.end.toLocaleDateString('pt-BR')}).
      </p>
    </div>
  )
}

interface PeriodPostRowProps {
  post: CreatorPostPerformanceItem
  rank: number
}

function PeriodPostRow({ post, rank }: PeriodPostRowProps) {
  return (
    <div className="py-2 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-5 text-center font-bold text-muted-foreground shrink-0">{rank}º</span>
        <div className="min-w-0">
          <p className="font-medium text-foreground truncate max-w-xs">{post.title}</p>
          <p className="text-[10px] text-muted-foreground">
            {post.created ? new Date(post.created).toLocaleDateString('pt-BR') : '—'} • {post.views}{' '}
            views • {post.engagementRatePercent}% eng.
          </p>
        </div>
      </div>
      <span className="font-semibold text-primary text-xs shrink-0">
        {formatBRL(post.revenueCents)}
      </span>
    </div>
  )
}

export default PerformanceSummaryPanel
