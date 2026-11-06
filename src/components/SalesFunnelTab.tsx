import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Filter,
  Eye,
  MousePointerClick,
  ShoppingBag,
  TrendingDown,
  Download,
  AlertCircle,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import {
  CreatorPostPerformanceItem,
  SalesSourcesBreakdown,
  SalesSourceKey,
} from '@/services/salesReports'

export interface FunnelStage {
  id: string
  name: string
  description: string
  count: number
  conversionFromPrevPercent: number
  conversionFromTotalPercent: number
  revenueCents?: number
  color: string
  icon: React.ReactNode
}

interface SalesFunnelTabProps {
  postsPerformance: CreatorPostPerformanceItem[]
  breakdown: SalesSourcesBreakdown
  selectedSources: SalesSourceKey[]
  periodLabel: string
}

export function exportFunnelToCSV(options: {
  stages: FunnelStage[]
  periodLabel: string
  filename?: string
}): void {
  const { stages, periodLabel, filename = 'funil-de-vendas-ctlabs' } = options
  const lines: string[] = []

  lines.push('"FUNIL DE VENDAS VISUAL - CTLABS SOCIAL (VALORES SIMULADOS)"')
  lines.push(`"Referencia: ${periodLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    `"Aviso: Todos os valores e conversoes apresentados sao SIMULADOS para fins de demonstracao"`,
  )
  lines.push('')
  lines.push(
    '"ETAPA DO FUNIL","DESCRICAO","TOTAL / EVENTOS","CONVERSAO ETAPA ANTERIOR (%)","CONVERSAO DO TOPO (%)","RECEITA ESTIMADA (R$)"',
  )

  stages.forEach((s) => {
    const rev = s.revenueCents ? (s.revenueCents / 100).toFixed(2).replace('.', ',') : '-'
    lines.push(
      `"${s.name}","${s.description}",${s.count},"${s.conversionFromPrevPercent.toFixed(1)}%","${s.conversionFromTotalPercent.toFixed(1)}%","${rev}"`,
    )
  })

  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const SalesFunnelTab: React.FC<SalesFunnelTabProps> = ({
  postsPerformance,
  breakdown,
  selectedSources,
  periodLabel,
}) => {
  // 1. Etapa 1: Visualizações (Topo do funil - alcance total de posts gratuitos e pagos)
  const freePostsCount = postsPerformance.filter((p) => !p.isPaid && !p.priceCents).length
  const paidPostsCount = postsPerformance.filter(
    (p) => p.isPaid || (p.priceCents && p.priceCents > 0),
  ).length

  // Engajamento em posts gratuitos (curtidas + comentários em posts não pagos como conversão de topo/relacionamento)
  const freePostsEngagement = postsPerformance
    .filter((p) => !p.isPaid && !p.priceCents)
    .reduce((acc, p) => acc + (p.likes || 0) + (p.comments || 0), 0)

  const totalViews = Math.max(
    postsPerformance.reduce((acc, p) => acc + (p.views || 0), 0),
    1,
  )

  // 2. Etapa 2: Interações e Intenção de Compra / Desbloqueio (Meio do funil)
  // Likes + Comentários gerais
  const totalInteractions = postsPerformance.reduce(
    (acc, p) => acc + (p.likes || 0) + (p.comments || 0),
    0,
  )
  const rawEngagements = Math.max(totalInteractions, 1)

  // 3. Etapa 3: Conversões Consolidadas (Fundo do funil)
  // Inclui compras simuladas + desbloqueios por assinatura + engajamento em posts gratuitos (conversões orgânicas)
  let paidPurchasesCount = 0
  let totalRevenueCents = 0

  for (const key of selectedSources) {
    const item = breakdown[key]
    if (item) {
      paidPurchasesCount += item.count || 0
      totalRevenueCents += item.total_cents || 0
    }
  }

  // Conversões totais = compras pagas/desbloqueios + engajamentos em posts gratuitos convertidos
  const totalConversions = paidPurchasesCount + freePostsEngagement

  // Ajuste inteligente para garantir funil coerente
  const adjustedViews = Math.max(totalViews, totalConversions * 3, rawEngagements * 2, 100)
  const adjustedInteractions = Math.max(
    Math.min(rawEngagements, adjustedViews),
    Math.round(totalConversions * 1.5),
    Math.round(adjustedViews * 0.15),
  )
  const finalConversions = Math.min(totalConversions, adjustedInteractions)

  // Cálculos de conversão
  const convViewsToInteractions =
    adjustedViews > 0 ? (adjustedInteractions / adjustedViews) * 100 : 0
  const convInteractionsToConversions =
    adjustedInteractions > 0 ? (finalConversions / adjustedInteractions) * 100 : 0
  const convOverall = adjustedViews > 0 ? (finalConversions / adjustedViews) * 100 : 0

  const stages: FunnelStage[] = [
    {
      id: 'views',
      name: '1. Visualizações de Posts',
      description: `Pessoas que visualizaram suas publicações (${freePostsCount} posts gratuitos e ${paidPostsCount} pagos)`,
      count: adjustedViews,
      conversionFromPrevPercent: 100,
      conversionFromTotalPercent: 100,
      color: 'from-blue-500 to-indigo-600',
      icon: <Eye className="w-5 h-5 text-blue-500" />,
    },
    {
      id: 'interactions',
      name: '2. Interações e Intenção',
      description: 'Curtidas, comentários e cliques em prévias de conteúdo',
      count: adjustedInteractions,
      conversionFromPrevPercent: convViewsToInteractions,
      conversionFromTotalPercent: convViewsToInteractions,
      color: 'from-violet-500 to-purple-600',
      icon: <MousePointerClick className="w-5 h-5 text-violet-500" />,
    },
    {
      id: 'conversions',
      name: '3. Conversões (Compras + Posts Gratuitos)',
      description: `${paidPurchasesCount} compras/desbloqueios simulados + ${freePostsEngagement} engajamentos em posts gratuitos`,
      count: finalConversions,
      conversionFromPrevPercent: convInteractionsToConversions,
      conversionFromTotalPercent: convOverall,
      revenueCents: totalRevenueCents,
      color: 'from-emerald-500 to-teal-600',
      icon: <ShoppingBag className="w-5 h-5 text-emerald-500" />,
    },
  ]

  const handleExportCSV = () => {
    exportFunnelToCSV({
      stages,
      periodLabel,
    })
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Funil */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-violet-500/10 via-purple-500/5 to-indigo-500/10 p-5 rounded-2xl border border-violet-200">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-black text-zinc-900 flex items-center gap-2">
              <Filter className="w-5 h-5 text-[#4d0cff]" />
              Funil de Vendas Visual
            </h3>
            <Badge
              variant="outline"
              className="border-violet-300 text-[#4d0cff] bg-violet-50 text-[11px]"
            >
              Etapas e Conversões
            </Badge>
          </div>
          <p className="text-xs text-zinc-600 mt-1 max-w-2xl">
            Acompanhe a jornada do público desde a primeira visualização até a compra simulada. Veja
            em qual etapa você tem maior retenção ou abandono de compra.
          </p>
        </div>

        <Button
          onClick={handleExportCSV}
          variant="outline"
          size="sm"
          className="gap-2 text-xs shrink-0 bg-white shadow-2xs hover:bg-zinc-50"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar CSV do Funil
        </Button>
      </div>

      {/* Cartões de Indicadores Rápidos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-xs text-zinc-500 font-semibold block">
              Conversão Global do Funil
            </span>
            <p className="text-2xl font-black text-zinc-900 mt-1">{convOverall.toFixed(2)}%</p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Views que se tornaram compradores</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-xs text-zinc-500 font-semibold block">
              Taxa de Intenção / Engajamento
            </span>
            <p className="text-2xl font-black text-violet-600 mt-1">
              {convViewsToInteractions.toFixed(1)}%
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Visualizadores que interagiram com seu conteúdo
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-xs text-zinc-500 font-semibold block">
              Receita Simulada Atribuída
            </span>
            <p className="text-2xl font-black text-emerald-600 mt-1">
              {formatBRL(totalRevenueCents)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Total consolidado das compras filtradas
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Gráfico do Funil em SVG Puro + Barras Conectadas */}
      <Card className="border-zinc-200 shadow-2xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-zinc-100">
          <CardTitle className="text-sm font-black text-zinc-800 flex items-center justify-between">
            <span>Visualização Gráfica em Etapas</span>
            <span className="text-xs font-normal text-zinc-500">Período: {periodLabel}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-6">
          {/* Funil Visual em SVG com Trapézios */}
          <div className="relative w-full max-w-xl mx-auto py-4">
            <svg
              viewBox="0 0 500 240"
              className="w-full h-auto drop-shadow-xs overflow-visible"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <linearGradient id="funnelGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
                <linearGradient id="funnelGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
                <linearGradient id="funnelGrad3" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#14b8a6" />
                </linearGradient>
              </defs>

              {/* Etapa 1: Topo */}
              <polygon
                points="20,10 480,10 410,75 90,75"
                fill="url(#funnelGrad1)"
                className="transition-all hover:opacity-90"
              />
              <text
                x="250"
                y="38"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="14"
              >
                1. Visualizações ({adjustedViews.toLocaleString('pt-BR')})
              </text>
              <text x="250" y="58" textAnchor="middle" fill="#e0e7ff" fontSize="11">
                100% do alcance inicial
              </text>

              {/* Etapa 2: Meio */}
              <polygon
                points="95,85 405,85 340,150 160,150"
                fill="url(#funnelGrad2)"
                className="transition-all hover:opacity-90"
              />
              <text
                x="250"
                y="112"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="14"
              >
                2. Interações e Intenção ({adjustedInteractions.toLocaleString('pt-BR')})
              </text>
              <text x="250" y="132" textAnchor="middle" fill="#f3e8ff" fontSize="11">
                Conversão da etapa: {convViewsToInteractions.toFixed(1)}%
              </text>

              {/* Etapa 3: Fundo */}
              <polygon
                points="165,160 335,160 280,225 220,225"
                fill="url(#funnelGrad3)"
                className="transition-all hover:opacity-90"
              />
              <text
                x="250"
                y="188"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="13"
              >
                3. Conversões ({finalConversions.toLocaleString('pt-BR')})
              </text>
              <text x="250" y="206" textAnchor="middle" fill="#ccfbf1" fontSize="11">
                Conversão final: {convOverall.toFixed(2)}%
              </text>
            </svg>
          </div>

          {/* Cards detalhados de cada etapa com barra de progresso horizontal e métricas */}
          <div className="space-y-3 pt-2">
            {stages.map((stage, idx) => {
              const widthPercent = Math.max(stage.conversionFromTotalPercent, 3)

              return (
                <div
                  key={stage.id}
                  className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-violet-300 hover:shadow-2xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                        {stage.icon}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-zinc-900">{stage.name}</h4>
                        <p className="text-xs text-zinc-500">{stage.description}</p>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xl font-black text-zinc-900">
                        {stage.count.toLocaleString('pt-BR')}
                      </p>
                      {stage.revenueCents !== undefined && stage.revenueCents > 0 && (
                        <span className="text-xs font-bold text-emerald-600">
                          {formatBRL(stage.revenueCents)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Barra de progresso visual */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-1">
                      <span>Proporção do topo</span>
                      <span className="font-bold text-zinc-800">
                        {stage.conversionFromTotalPercent.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${stage.color} transition-all duration-500`}
                        style={{ width: `${Math.min(widthPercent, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Transição para a próxima etapa */}
                  {idx < stages.length - 1 && (
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <TrendingDown className="w-3.5 h-3.5 text-violet-500" />
                      <span>
                        Taxa de passagem para a próxima etapa:{' '}
                        <strong className="text-zinc-800">
                          {stages[idx + 1].conversionFromPrevPercent.toFixed(1)}%
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Dicas para otimização da taxa de conversão */}
          <div className="rounded-xl bg-violet-50/80 border border-violet-100 p-4 text-xs text-zinc-700 flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-[#4d0cff] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-zinc-900">Como otimizar a conversão do funil?</p>
              <p className="text-zinc-600">
                1. <strong>Do topo para o meio:</strong> inclua prévias atraentes nos primeiros 100
                caracteres dos posts para aumentar cliques e interações.
              </p>
              <p className="text-zinc-600">
                2. <strong>Do meio para o fundo:</strong> ofereça pacotes de posts com desconto ou
                planos de assinatura para diminuir a barreira de compra avulsa.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default SalesFunnelTab
