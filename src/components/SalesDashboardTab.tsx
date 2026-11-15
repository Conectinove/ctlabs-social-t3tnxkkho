import React, { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  TrendingUp,
  DollarSign,
  PieChart as PieIcon,
  BarChart3,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Percent,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import {
  SalesSourcesBreakdown,
  DailySalesReport,
  MonthlySalesReport,
  SalesSourceKey,
  ALL_SALES_SOURCES,
} from '@/services/salesReports'

interface SalesDashboardTabProps {
  dailyReportsList: DailySalesReport[]
  activeDailyReport?: DailySalesReport | null
  activeMonthlyReport: MonthlySalesReport | null
  currentBreakdown?: SalesSourcesBreakdown | null
  selectedSources: SalesSourceKey[]
  onSelectSources?: (sources: SalesSourceKey[]) => void
  loading?: boolean
}

export const SalesDashboardTab: React.FC<SalesDashboardTabProps> = ({
  dailyReportsList,
  activeDailyReport,
  activeMonthlyReport,
  currentBreakdown: propBreakdown,
  selectedSources,
  onSelectSources,
  loading,
}) => {
  const currentBreakdown =
    propBreakdown || activeDailyReport?.breakdown || activeMonthlyReport?.breakdown || null
  // 1. Dados dos últimos 30 dias (usando dailyReportsList + interpolação de dias faltantes)
  const last30DaysData = useMemo(() => {
    const days: { dateStr: string; label: string; totalCents: number; count: number }[] = []
    const now = new Date()

    // Map dos relatórios diários conhecidos por 'YYYY-MM-DD'
    const reportByDate = new Map<string, DailySalesReport>()
    for (const r of dailyReportsList) {
      if (r.report_date) {
        const d = r.report_date.slice(0, 10)
        reportByDate.set(d, r)
      }
    }

    // Gerar 30 dias do mais antigo ao mais recente (hoje)
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
      const dateStr = d.toISOString().slice(0, 10)
      const dayLabel = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`

      const report = reportByDate.get(dateStr)
      let totalCents = 0
      let count = 0

      if (report && report.breakdown) {
        for (const sKey of selectedSources) {
          const item = report.breakdown[sKey]
          if (item) {
            totalCents += item.total_cents || 0
            count += item.count || 0
          }
        }
      }

      days.push({
        dateStr,
        label: dayLabel,
        totalCents,
        count,
      })
    }

    return days
  }, [dailyReportsList, selectedSources])

  // Máximo do gráfico para escalar as barras
  const maxDayCents = useMemo(() => {
    const max = Math.max(...last30DaysData.map((d) => d.totalCents), 0)
    return max > 0 ? max : 10000 // default fallback R$ 100 se zerado
  }, [last30DaysData])

  // Total dos últimos 7 dias
  const last7DaysTotal = useMemo(() => {
    const last7 = last30DaysData.slice(-7)
    const totalCents = last7.reduce((acc, d) => acc + d.totalCents, 0)
    const totalCount = last7.reduce((acc, d) => acc + d.count, 0)
    return { totalCents, totalCount }
  }, [last30DaysData])

  // Total do mês atual (do activeMonthlyReport ou acumulado dos 30 dias se o relatório mensal ainda não tiver sido consolidado)
  const currentMonthTotal = useMemo(() => {
    if (activeMonthlyReport && activeMonthlyReport.breakdown) {
      let cents = 0
      let count = 0
      for (const sKey of selectedSources) {
        const item = activeMonthlyReport.breakdown[sKey]
        if (item) {
          cents += item.total_cents || 0
          count += item.count || 0
        }
      }
      return { totalCents: cents, totalCount: count }
    }
    // Fallback acumulando dias do mês atual
    const currentYearMonth = new Date().toISOString().slice(0, 7)
    const thisMonthDays = last30DaysData.filter((d) => d.dateStr.startsWith(currentYearMonth))
    return {
      totalCents: thisMonthDays.reduce((acc, d) => acc + d.totalCents, 0),
      totalCount: thisMonthDays.reduce((acc, d) => acc + d.count, 0),
    }
  }, [activeMonthlyReport, last30DaysData, selectedSources])

  // Comparação vs mês anterior
  const vsPrevMonthPercent = activeMonthlyReport?.previous_month_comparison?.growth_revenue_percent

  // 2. Distribuição por fonte de venda
  const sourcesDistribution = useMemo(() => {
    if (!currentBreakdown) return []

    let totalCents = 0
    for (const sKey of selectedSources) {
      const item = currentBreakdown[sKey]
      if (item) totalCents += item.total_cents || 0
    }

    const dist: {
      key: SalesSourceKey
      label: string
      cents: number
      count: number
      percentage: number
      badgeColor: string
      colorHex: string
    }[] = []

    const colorMap: Record<SalesSourceKey, string> = {
      subscriptions: '#8b5cf6', // roxo
      post_purchases: '#3b82f6', // azul
      bundle_purchases: '#6366f1', // indigo
      tips: '#eab308', // amarelo
      orders: '#10b981', // verde
      event_attendees: '#f97316', // laranja
      group_payments: '#06b6d4', // ciano
      instagram: '#ec4899', // rosa instagram
      boosts: '#4d0cff', // roxo da marca — impulsionamento de publicações
    }

    for (const src of ALL_SALES_SOURCES) {
      if (!selectedSources.includes(src.key)) continue
      const item = currentBreakdown[src.key] || { count: 0, total_cents: 0 }
      const cents = item.total_cents || 0
      const pct = totalCents > 0 ? Number(((cents / totalCents) * 100).toFixed(1)) : 0

      dist.push({
        key: src.key,
        label: src.label,
        cents,
        count: item.count || 0,
        percentage: pct,
        badgeColor: src.badgeColor,
        colorHex: colorMap[src.key] || '#94a3b8',
      })
    }

    dist.sort((a, b) => b.cents - a.cents)
    return dist
  }, [currentBreakdown, selectedSources])

  // Donut SVG slices calculation
  const donutSlices = useMemo(() => {
    const totalCents = sourcesDistribution.reduce((acc, s) => acc + s.cents, 0)
    if (totalCents === 0) return []

    let cumulativeAngle = 0
    return sourcesDistribution.map((s) => {
      const angle = (s.cents / totalCents) * 360
      const startAngle = cumulativeAngle
      cumulativeAngle += angle
      return {
        ...s,
        startAngle,
        angle,
      }
    })
  }, [sourcesDistribution])

  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-muted-foreground animate-pulse">
        Carregando dados visuais do dashboard...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Cards de Resumo Superior */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total do Mês Atual */}
        <Card className="border shadow-sm bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="text-xs font-medium flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                Total do Mês Atual (Simulado)
              </CardDescription>
              {vsPrevMonthPercent !== undefined && (
                <Badge
                  variant="outline"
                  className={`text-[10px] gap-1 ${
                    vsPrevMonthPercent >= 0
                      ? 'border-emerald-500/40 text-emerald-600 bg-emerald-500/10'
                      : 'border-rose-500/40 text-rose-600 bg-rose-500/10'
                  }`}
                >
                  {vsPrevMonthPercent >= 0 ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {vsPrevMonthPercent >= 0 ? '+' : ''}
                  {vsPrevMonthPercent}% vs mês ant.
                </Badge>
              )}
            </div>
            <CardTitle className="text-2xl font-bold flex items-baseline gap-2 pt-1">
              <span>{formatBRL(currentMonthTotal.totalCents)}</span>
              <Badge variant="secondary" className="text-[10px] font-normal">
                simulado
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {currentMonthTotal.totalCount} transação(ões) no período ({selectedSources.length}{' '}
            fontes ativas)
          </CardContent>
        </Card>

        {/* Total dos Últimos 7 Dias */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-medium flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              Últimos 7 Dias (Simulado)
            </CardDescription>
            <CardTitle className="text-2xl font-bold flex items-baseline gap-2 pt-1">
              <span>{formatBRL(last7DaysTotal.totalCents)}</span>
              <Badge variant="secondary" className="text-[10px] font-normal">
                simulado
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {last7DaysTotal.totalCount} transação(ões) nos últimos 7 dias
          </CardContent>
        </Card>

        {/* Variação vs Mês Anterior */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-medium flex items-center gap-1.5">
              <Percent className="w-3.5 h-3.5 text-blue-500" />
              Variação vs. Mês Anterior
            </CardDescription>
            <CardTitle className="text-2xl font-bold pt-1">
              {vsPrevMonthPercent !== undefined ? (
                <span
                  className={
                    vsPrevMonthPercent >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {vsPrevMonthPercent >= 0 ? `+${vsPrevMonthPercent}%` : `${vsPrevMonthPercent}%`}
                </span>
              ) : (
                <span className="text-muted-foreground text-lg">Sem histórico anterior</span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {activeMonthlyReport?.previous_month_comparison?.has_previous_data
              ? `Comparado com faturamento do mês anterior (${formatBRL(activeMonthlyReport.previous_month_comparison.previous_total_cents || 0)})`
              : 'Histórico consolidado automaticamente no 1º dia de cada mês'}
          </CardContent>
        </Card>
      </div>

      {/* Gráfico 1: Receita por Dia (Últimos 30 Dias) */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                Evolução da Receita por Dia (Últimos 30 Dias)
              </CardTitle>
              <CardDescription className="text-xs">
                Baseado nos relatórios diários de vendas gravados e consolidados (valores simulados)
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-primary" />
              <span>Receita diária (R$)</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Gráfico em barras SVG responsivo e interativo */}
          <div className="w-full pt-4 pb-2">
            <div className="h-48 flex items-end gap-1 sm:gap-1.5 border-b border-border/80 px-1">
              {last30DaysData.map((day, idx) => {
                const heightPct = Math.max(4, Math.round((day.totalCents / maxDayCents) * 100))
                const hasValue = day.totalCents > 0
                return (
                  <div
                    key={day.dateStr}
                    className="flex-1 flex flex-col items-center justify-end h-full group relative"
                  >
                    {/* Tooltip on hover */}
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none absolute bottom-full mb-2 z-20 bg-popover text-popover-foreground text-[10px] rounded-md px-2 py-1 shadow-md border whitespace-nowrap">
                      <p className="font-semibold">
                        {day.label} ({day.dateStr})
                      </p>
                      <p className="text-primary font-bold">{formatBRL(day.totalCents)}</p>
                      <p className="text-muted-foreground text-[9px]">{day.count} transações</p>
                    </div>

                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-sm transition-all duration-300 ${
                        hasValue
                          ? 'bg-primary hover:bg-primary/80 group-hover:ring-1 group-hover:ring-primary/40'
                          : 'bg-muted/40'
                      }`}
                    />
                  </div>
                )
              })}
            </div>

            {/* Eixo X com labels selecionadas (a cada 5 dias para não poluir) */}
            <div className="flex justify-between text-[10px] text-muted-foreground mt-2 px-1">
              <span>{last30DaysData[0]?.label}</span>
              <span>{last30DaysData[7]?.label}</span>
              <span>{last30DaysData[14]?.label}</span>
              <span>{last30DaysData[21]?.label}</span>
              <span>{last30DaysData[29]?.label} (Hoje)</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Gráfico 2: Distribuição por Fonte (Donut + Barras Horizontais) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfico Donut Visual */}
        <Card className="border shadow-sm lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-primary" />
              Composição por Fonte
            </CardTitle>
            <CardDescription className="text-xs">
              Participação de cada canal na receita simulada ativa
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center pt-2">
            {sourcesDistribution.length === 0 || sourcesDistribution.every((s) => s.cents === 0) ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Sem dados de vendas para desenhar o gráfico circular.
              </div>
            ) : (
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  {donutSlices.map((slice, i) => {
                    const strokeDasharray = `${(slice.angle / 360) * (2 * Math.PI * 35)} ${2 * Math.PI * 35}`
                    const strokeDashoffset = `-${(slice.startAngle / 360) * (2 * Math.PI * 35)}`
                    return (
                      <circle
                        key={slice.key}
                        cx="50"
                        cy="50"
                        r="35"
                        fill="transparent"
                        stroke={slice.colorHex}
                        strokeWidth="18"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-300 hover:opacity-80"
                      />
                    )
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] text-muted-foreground uppercase font-medium">
                    Fontes
                  </span>
                  <span className="text-sm font-bold">
                    {sourcesDistribution.filter((s) => s.cents > 0).length} ativas
                  </span>
                  <span className="text-[9px] text-muted-foreground">simulado</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Barras Horizontais com Percentuais e Totais */}
        <Card className="border shadow-sm lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-500" />
              Distribuição Detalhada das Fontes de Receita
            </CardTitle>
            <CardDescription className="text-xs">
              Valores simulados consolidados para o período e fontes ativas
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sourcesDistribution.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Nenhuma fonte selecionada no filtro transversal acima.
              </div>
            ) : (
              <div className="space-y-3.5 pt-1">
                {sourcesDistribution.map((src) => {
                  return (
                    <div key={src.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: src.colorHex }}
                          />
                          <span className="font-semibold text-foreground">{src.label}</span>
                          {src.key === 'instagram' && (
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1 py-0 h-4 border-pink-500/40 text-pink-600"
                            >
                              Instagram
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-muted-foreground text-[11px]">
                            {src.count} tx ({src.percentage}%)
                          </span>
                          <span className="font-bold text-foreground min-w-[70px] text-right">
                            {formatBRL(src.cents)}
                          </span>
                        </div>
                      </div>

                      {/* Barra de progresso */}
                      <div className="w-full bg-muted/50 rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(src.percentage > 0 ? 2 : 0, src.percentage)}%`,
                            backgroundColor: src.colorHex,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
export default SalesDashboardTab
