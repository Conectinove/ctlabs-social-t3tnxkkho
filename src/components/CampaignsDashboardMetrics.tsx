import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { AdCampaign } from '@/types'
import { GoogleAdsRemoteCampaign, MetaAdsRemoteCampaign } from '@/services/ads'
import { Megaphone, DollarSign, Eye, MousePointerClick, TrendingUp, BarChart3 } from 'lucide-react'

type AnyRemoteCampaign = GoogleAdsRemoteCampaign | MetaAdsRemoteCampaign

interface CampaignsDashboardMetricsProps {
  campaigns: AdCampaign[]
  /** Campanhas reais da plataforma atualmente conectada (Google ou Meta) */
  remoteGoogleAds: AnyRemoteCampaign[]
  isGoogleAdsConnected: boolean
}

export function CampaignsDashboardMetrics({
  campaigns,
  remoteGoogleAds,
  isGoogleAdsConnected,
}: CampaignsDashboardMetricsProps) {
  // Total de gastos
  const totalLocalSpentCents = campaigns.reduce((acc, c) => acc + (c.spent_cents || 0), 0)
  const totalRemoteSpentCents = remoteGoogleAds.reduce((acc, c) => acc + c.spentCents, 0)
  const totalSpentCents = isGoogleAdsConnected
    ? totalLocalSpentCents + totalRemoteSpentCents
    : totalLocalSpentCents

  // Total de impressões
  const totalLocalImps = campaigns.reduce((acc, c) => acc + (c.impressions || 0), 0)
  const totalRemoteImps = remoteGoogleAds.reduce((acc, c) => acc + c.impressions, 0)
  const totalImps = isGoogleAdsConnected ? totalLocalImps + totalRemoteImps : totalLocalImps

  // Total de cliques
  const totalLocalClicks = campaigns.reduce((acc, c) => acc + (c.clicks || 0), 0)
  const totalRemoteClicks = remoteGoogleAds.reduce((acc, c) => acc + c.clicks, 0)
  const totalClicks = isGoogleAdsConnected ? totalLocalClicks + totalRemoteClicks : totalLocalClicks

  // Total de conversões
  const totalLocalConvs = campaigns.reduce((acc, c) => acc + (c.conversions || 0), 0)
  const totalRemoteConvs = remoteGoogleAds.reduce((acc, c) => acc + c.conversions, 0)
  const totalConvs = isGoogleAdsConnected ? totalLocalConvs + totalRemoteConvs : totalLocalConvs

  // CTR Médio
  const avgCtr = totalImps > 0 ? (totalClicks / totalImps) * 100 : 0

  // Post vinculado analytics
  const linkedPostsCount = campaigns.filter((c) => !!c.post).length

  // Dados para o gráfico de barras SVG de campanhas com mais cliques
  const combinedList = [
    ...campaigns.map((c) => ({
      name: c.name,
      clicks: c.clicks || 0,
      impressions: c.impressions || 0,
      spent: (c.spent_cents || 0) / 100,
      source: 'Ctlabs / Campanha',
      color: '#4d0cff',
    })),
    ...remoteGoogleAds.map((r) => ({
      name: r.name,
      clicks: r.clicks,
      impressions: r.impressions,
      spent: r.spentCents / 100,
      source: 'Plataforma conectada (real)',
      color: '#4285F4',
    })),
  ]
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 6)

  const maxClicks = Math.max(...combinedList.map((c) => c.clicks), 1)

  return (
    <div className="space-y-4">
      {/* 4 Cards de Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Investimento Total</span>
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-zinc-900">
              R$ {(totalSpentCents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-zinc-400">
              {isGoogleAdsConnected ? 'Campanhas + plataforma conectada' : 'Campanhas cadastradas'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Impressões Totais</span>
              <Eye className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-2xl font-black text-zinc-900">{totalImps.toLocaleString('pt-BR')}</p>
            <p className="text-[11px] text-zinc-400">Exibições de anúncios e posts</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Cliques & CTR</span>
              <MousePointerClick className="h-4 w-4 text-purple-600" />
            </div>
            <p className="text-2xl font-black text-zinc-900">
              {totalClicks.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] text-purple-700 font-semibold">
              Taxa de cliques (CTR): {avgCtr.toFixed(2)}%
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Conversões Geradas</span>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-emerald-600">
              {totalConvs.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] text-zinc-400">
              {linkedPostsCount > 0
                ? `${linkedPostsCount} campanha(s) vinculada(s) a posts`
                : 'Vincule a posts para métricas completas'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Gráfico SVG de Comparativo de Campanhas por Cliques */}
      <Card className="border-zinc-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-zinc-100 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
              <span>Desempenho por Campanha (Cliques & Volume)</span>
            </CardTitle>
            <p className="text-xs text-zinc-500 mt-0.5">
              Comparativo visual entre campanhas ativas e anúncios conectados
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
              <span>Plataforma conectada</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4d0cff]" />
              <span>Ctlabs / Outros</span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {combinedList.length === 0 ? (
            <div className="py-8 text-center text-zinc-400 space-y-2">
              <Megaphone className="h-8 w-8 mx-auto text-zinc-300" />
              <p className="text-xs">Nenhum dado de clique registrado ainda.</p>
              <p className="text-[11px] text-zinc-400">
                Conecte seu Google Ads ou cadastre campanhas manuais para visualizar gráficos de
                desempenho.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {combinedList.map((item, idx) => {
                const percent = Math.min(100, Math.max(5, (item.clicks / maxClicks) * 100))
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-zinc-900 truncate max-w-[200px] sm:max-w-xs">
                          {item.name}
                        </span>
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0 border-zinc-200 text-zinc-500 hidden sm:inline-flex"
                        >
                          {item.source}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-zinc-400 text-[11px]">
                          {item.impressions.toLocaleString('pt-BR')} imps
                        </span>
                        <span className="font-black text-zinc-900">
                          {item.clicks.toLocaleString('pt-BR')} cliques
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-zinc-100 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="h-2.5 rounded-full transition-all duration-500"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: item.color,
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
  )
}
