import React, { useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FileText, Percent, Trophy, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'
import { PeriodPerformanceSummary } from '@/lib/performanceComparison'

interface ExecutivePerformanceBlockProps {
  summary: PeriodPerformanceSummary
  allPosts: CreatorPostPerformanceItem[]
}

/**
 * Visão executiva no topo da aba Desempenho de Posts: total publicado no
 * período, média de engajamento por post, melhor post em destaque (vencedor
 * único) e comparação com o período anterior — tudo via
 * buildPeriodPerformanceSummary (dado real; "—" sem base comparável).
 */
export function ExecutivePerformanceBlock({ summary, allPosts }: ExecutivePerformanceBlockProps) {
  const { current, previous, variations } = summary

  const engagementVariation = useMemo(
    () => variations.find((v) => v.key === 'engagement') ?? null,
    [variations],
  )

  // Média de engajamento (% por post) no período atual — real; "—" sem base.
  const avgEngagement =
    current.posts.length > 0 && current.totals.views > 0
      ? current.totals.engagementRatePercent
      : null
  const prevAvgEngagement =
    previous.posts.length > 0 && previous.totals.views > 0
      ? previous.totals.engagementRatePercent
      : null

  // Melhor post do período (vencedor único): maior taxa de engajamento com views > 0.
  const bestPost: CreatorPostPerformanceItem | null = summary.bestPosts[0] ?? null

  const delta = (cur: number | null, prev: number | null): number | null => {
    if (cur === null || prev === null || prev <= 0) return null
    return Number((((cur - prev) / prev) * 100).toFixed(1))
  }
  const avgDelta = delta(avgEngagement, prevAvgEngagement)
  const postsDelta = delta(current.totals.posts, previous.totals.posts)

  const deltaBadge = (v: number | null) => {
    if (v === null) return <span className="text-[11px] text-muted-foreground">— sem base</span>
    const up = v > 0
    const flat = v === 0
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${
          flat
            ? 'text-muted-foreground'
            : up
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-red-600 dark:text-red-400'
        }`}
      >
        {flat ? (
          <Minus className="w-3 h-3" />
        ) : up ? (
          <TrendingUp className="w-3 h-3" />
        ) : (
          <TrendingDown className="w-3 h-3" />
        )}
        {v > 0 ? '▲' : '▼'} {Math.abs(v)}% vs. {summary.previous.label.toLowerCase()}
      </span>
    )
  }

  const periodLabel = `${summary.current.start.toLocaleDateString('pt-BR')} – ${summary.current.end.toLocaleDateString('pt-BR')}`

  return (
    <Card className="border shadow-sm bg-gradient-to-br from-primary/5 via-card to-card">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-primary" />
            Como meus posts performaram
          </p>
          <Badge variant="outline" className="text-[10px]">
            {summary.current.label} ({periodLabel})
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Total publicado */}
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <FileText className="w-3 h-3" /> Total publicado
            </p>
            <p className="text-2xl font-black text-foreground leading-tight">
              {current.totals.posts}
            </p>
            <div className="mt-0.5">{deltaBadge(postsDelta)}</div>
          </div>

          {/* Média de engajamento por post */}
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Percent className="w-3 h-3" /> Média de engajamento/post
            </p>
            <p className="text-2xl font-black text-foreground leading-tight">
              {avgEngagement === null ? '—' : `${avgEngagement}%`}
            </p>
            <div className="mt-0.5">{deltaBadge(avgDelta)}</div>
          </div>

          {/* Melhor post em destaque (vencedor único) */}
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 sm:col-span-1">
            <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1 font-medium">
              <Trophy className="w-3 h-3" /> Melhor post do período
            </p>
            {bestPost ? (
              <div className="mt-1 space-y-1">
                <p className="text-sm font-bold text-foreground line-clamp-2 leading-snug">
                  {bestPost.title}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {bestPost.engagementRatePercent}% eng. • {bestPost.likes} curtidas •{' '}
                  {bestPost.comments} coment. • {bestPost.views} views
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Score {postEngagementScoreOf(bestPost)} •{' '}
                  {bestPost.created ? new Date(bestPost.created).toLocaleDateString('pt-BR') : '—'}
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground mt-1">
                — sem posts com visualizações no período ({allPosts.length} no total carregado).
              </p>
            )}
          </div>
        </div>

        {engagementVariation && (
          <p className="text-[11px] text-muted-foreground">
            Taxa de engajamento consolidada: {engagementVariation.current ?? '—'}% neste período vs.{' '}
            {engagementVariation.previous ?? '—'}% em {summary.previous.label.toLowerCase()} (
            {engagementVariation.variationPercent === null
              ? '— sem base'
              : `${engagementVariation.variationPercent > 0 ? '▲' : engagementVariation.variationPercent < 0 ? '▼' : '▬'} ${Math.abs(engagementVariation.variationPercent)}%`}
            ).
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export default ExecutivePerformanceBlock
