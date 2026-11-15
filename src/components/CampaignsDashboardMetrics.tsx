import React, { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { AdCampaign, CrmLead } from '@/types'
import { GoogleAdsRemoteCampaign, MetaAdsRemoteCampaign } from '@/services/ads'
import { getLeads } from '@/services/crm'
import { formatBRL } from '@/lib/monetization'
import {
  Megaphone,
  DollarSign,
  Eye,
  MousePointerClick,
  TrendingUp,
  BarChart3,
  Users,
  Wallet,
} from 'lucide-react'

type AnyRemoteCampaign = GoogleAdsRemoteCampaign | MetaAdsRemoteCampaign

interface CampaignsDashboardMetricsProps {
  campaigns: AdCampaign[]
  /** Campanhas reais da conta Google Ads conectada */
  remoteGoogleAds: AnyRemoteCampaign[]
  isGoogleAdsConnected: boolean
  /** Campanhas reais da conta Meta Ads conectada */
  remoteMetaAds: AnyRemoteCampaign[]
  isMetaAdsConnected: boolean
}

/** Receita "simulada" por campanha: soma dos post_purchases do post vinculado à campanha. */
async function fetchRevenueByCampaign(campaigns: AdCampaign[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  const campaignsWithPost = campaigns.filter((c) => !!c.post)
  if (campaignsWithPost.length === 0) return map

  const postIds = Array.from(new Set(campaignsWithPost.map((c) => c.post as string)))
  const filters = postIds.map((id) => `post = '${id}'`).join(' || ')

  try {
    const { pb } = await import('@/lib/pocketbase/client')
    const purchases = await pb.collection('post_purchases').getFullList({
      filter: filters,
      fields: 'id,post,price_cents',
      requestKey: null,
    })
    for (const pp of purchases) {
      const postId = (pp as { post?: string }).post
      if (!postId) continue
      map.set(postId, (map.get(postId) || 0) + (pp.price_cents || 0))
    }
  } catch {
    /* Sem vendas atribuídas: mantém o mapa vazio (estado honesto) */
  }
  return map
}

export function CampaignsDashboardMetrics({
  campaigns,
  remoteGoogleAds,
  isGoogleAdsConnected,
  remoteMetaAds,
  isMetaAdsConnected,
}: CampaignsDashboardMetricsProps) {
  // Receita por campanha (via post vinculado → post_purchases)
  const [revenueByPost, setRevenueByPost] = useState<Map<string, number>>(new Map())
  const hasLinkedPosts = campaigns.some((c) => !!c.post)

  useEffect(() => {
    let cancelled = false
    if (!hasLinkedPosts) {
      setRevenueByPost(new Map())
      return
    }
    fetchRevenueByCampaign(campaigns).then((map) => {
      if (!cancelled) setRevenueByPost(map)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaigns.map((c) => c.id + ':' + (c.post || '')).join('|')])

  // Leads do CRM (para o custo por lead)
  const [leads, setLeads] = useState<CrmLead[]>([])
  useEffect(() => {
    let cancelled = false
    getLeads()
      .then((list) => {
        if (!cancelled) setLeads(list)
      })
      .catch(() => {
        if (!cancelled) setLeads([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Total de gastos
  const totalLocalSpentCents = campaigns.reduce((acc, c) => acc + (c.spent_cents || 0), 0)
  const totalRemoteSpentCents = remoteGoogleAds.reduce((acc, c) => acc + c.spentCents, 0)
  const totalMetaSpentCents = remoteMetaAds.reduce((acc, c) => acc + c.spentCents, 0)
  const totalSpentCents =
    totalLocalSpentCents +
    (isGoogleAdsConnected ? totalRemoteSpentCents : 0) +
    (isMetaAdsConnected ? totalMetaSpentCents : 0)

  // Total de impressões
  const totalLocalImps = campaigns.reduce((acc, c) => acc + (c.impressions || 0), 0)
  const totalRemoteImps = remoteGoogleAds.reduce((acc, c) => acc + c.impressions, 0)
  const totalMetaImps = remoteMetaAds.reduce((acc, c) => acc + c.impressions, 0)
  const totalImps =
    totalLocalImps +
    (isGoogleAdsConnected ? totalRemoteImps : 0) +
    (isMetaAdsConnected ? totalMetaImps : 0)

  // Total de cliques
  const totalLocalClicks = campaigns.reduce((acc, c) => acc + (c.clicks || 0), 0)
  const totalRemoteClicks = remoteGoogleAds.reduce((acc, c) => acc + c.clicks, 0)
  const totalMetaClicks = remoteMetaAds.reduce((acc, c) => acc + c.clicks, 0)
  const totalClicks =
    totalLocalClicks +
    (isGoogleAdsConnected ? totalRemoteClicks : 0) +
    (isMetaAdsConnected ? totalMetaClicks : 0)

  // Total de conversões
  const totalLocalConvs = campaigns.reduce((acc, c) => acc + (c.conversions || 0), 0)
  const totalRemoteConvs = remoteGoogleAds.reduce((acc, c) => acc + c.conversions, 0)
  const totalMetaConvs = remoteMetaAds.reduce((acc, c) => acc + c.conversions, 0)
  const totalConvs =
    totalLocalConvs +
    (isGoogleAdsConnected ? totalRemoteConvs : 0) +
    (isMetaAdsConnected ? totalMetaConvs : 0)

  // CTR Médio
  const avgCtr = totalImps > 0 ? (totalClicks / totalImps) * 100 : 0

  // Receita total atribuída (simulada) — via posts vinculados
  const totalRevenueCents = useMemo(
    () => campaigns.reduce((acc, c) => acc + (revenueByPost.get(c.post || '') || 0), 0),
    [campaigns, revenueByPost],
  )

  // Custo por Lead (CPL) = investimento ÷ leads do CRM; "—" em divisão por zero
  const leadCount = leads.length
  const costPerLead = leadCount > 0 && totalSpentCents > 0 ? totalSpentCents / leadCount : null

  // Post vinculado analytics
  const linkedPostsCount = campaigns.filter((c) => !!c.post).length

  // Dados para o gráfico de barras SVG de campanhas com mais cliques
  const combinedList = [
    ...campaigns.map((c) => ({
      name: c.name,
      clicks: c.clicks || 0,
      impressions: c.impressions || 0,
      spent: (c.spent_cents || 0) / 100,
      revenueCents: revenueByPost.get(c.post || '') ?? null,
      source: 'Ctlabs / Campanha',
      color: '#4d0cff',
    })),
    ...(isGoogleAdsConnected
      ? remoteGoogleAds.map((r) => ({
          name: r.name,
          clicks: r.clicks,
          impressions: r.impressions,
          spent: r.spentCents / 100,
          revenueCents: null as number | null,
          source: 'Google Ads (real)',
          color: '#4285F4',
        }))
      : []),
    ...(isMetaAdsConnected
      ? remoteMetaAds.map((r) => ({
          name: r.name,
          clicks: r.clicks,
          impressions: r.impressions,
          spent: r.spentCents / 100,
          revenueCents: null as number | null,
          source: 'Meta Ads (real)',
          color: '#1877F2',
        }))
      : []),
  ]
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 6)

  const maxClicks = Math.max(...combinedList.map((c) => c.clicks), 1)

  return (
    <div className="space-y-4">
      {/* 6 Cards de Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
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
              {isGoogleAdsConnected || isMetaAdsConnected
                ? 'Campanhas + plataformas conectadas'
                : 'Campanhas cadastradas'}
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

        {/* Receita atribuída (simulada) */}
        <Card className="border-violet-200 bg-violet-50/40 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Receita Atribuída</span>
              <Wallet className="h-4 w-4 text-violet-600" />
            </div>
            <p className="text-2xl font-black text-violet-700">{formatBRL(totalRevenueCents)}</p>
            <p className="text-[11px] text-zinc-500 font-semibold">
              {totalRevenueCents > 0
                ? 'Simulada — vendas dos posts vinculados'
                : 'Sem vendas atribuídas'}
            </p>
          </CardContent>
        </Card>

        {/* Custo por Lead */}
        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Custo por Lead</span>
              <Users className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-2xl font-black text-zinc-900">
              {costPerLead !== null ? formatBRL(Math.round(costPerLead)) : '—'}
            </p>
            <p className="text-[11px] text-zinc-400">
              {leadCount > 0
                ? `${leadCount.toLocaleString('pt-BR')} lead(s) no CRM`
                : 'Sem leads cadastrados no CRM'}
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
          <div className="hidden sm:flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
              <span>Google Ads</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1877F2]" />
              <span>Meta Ads</span>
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
                Conecte seu Google Ads ou Meta Ads, ou cadastre campanhas manuais para visualizar
                gráficos de desempenho.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {combinedList.map((item, idx) => {
                const percent = Math.min(100, Math.max(5, (item.clicks / maxClicks) * 100))
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-zinc-900 truncate max-w-[140px] sm:max-w-xs">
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
                        {item.revenueCents !== null && (
                          <span
                            className="text-violet-700 font-semibold"
                            title="Receita simulada (vendas do post vinculado)"
                          >
                            {item.revenueCents > 0
                              ? formatBRL(item.revenueCents)
                              : 'sem vendas atribuídas'}
                          </span>
                        )}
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
              <p className="pt-1 text-[11px] text-zinc-400">
                Receita por campanha é estimada ("simulada") pela soma das vendas do post vinculado
                — não há rastreamento direto de conversões entre anúncios e vendas.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
