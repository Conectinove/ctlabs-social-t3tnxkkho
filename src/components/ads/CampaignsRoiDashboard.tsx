import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { AdCampaign } from '@/types'
import { CAMPAIGN_PLATFORM_LABELS } from '@/services/ads'
import { fetchRevenueByPost } from '@/services/adsRevenue'
import { formatBRL } from '@/lib/monetization'
import { BarChart3, Info, TrendingUp } from 'lucide-react'

interface CampaignsRoiDashboardProps {
  campaigns: AdCampaign[]
  loading?: boolean
}

interface CampaignRoiRow {
  id: string
  name: string
  platform: string
  spentCents: number
  revenueCents: number
  /** Receita atribuída ao post vinculado? false = sem vínculo (receita 0 honesta). */
  hasLinkedPost: boolean
}

function platformLabel(platform: string): string {
  return (
    CAMPAIGN_PLATFORM_LABELS[platform as keyof typeof CAMPAIGN_PLATFORM_LABELS]?.label || platform
  )
}

/**
 * Dashboard de ROI por campanha: barras SVG puras comparando investimento vs
 * receita SIMULADA (post vinculado → post_purchases) + ROI % consolidado.
 * Receita zero em campanha sem post vinculado — nunca inventa número.
 */
export function CampaignsRoiDashboard({ campaigns, loading }: CampaignsRoiDashboardProps) {
  const [revenueByPost, setRevenueByPost] = useState<Map<string, number>>(new Map())

  const hasLinkedPosts = campaigns.some((c) => !!c.post)
  const postKey = campaigns.map((c) => c.id + ':' + (c.post || '')).join('|')

  useEffect(() => {
    let cancelled = false
    if (!hasLinkedPosts) {
      setRevenueByPost(new Map())
      return
    }
    fetchRevenueByPost(campaigns)
      .then((map) => {
        if (!cancelled) setRevenueByPost(map)
      })
      .catch(() => {
        if (!cancelled) setRevenueByPost(new Map())
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postKey])

  const rows: CampaignRoiRow[] = useMemo(
    () =>
      campaigns
        .map((c) => ({
          id: c.id,
          name: c.name,
          platform: c.platform,
          spentCents: c.spent_cents || 0,
          revenueCents: c.post ? revenueByPost.get(c.post as string) || 0 : 0,
          hasLinkedPost: !!c.post,
        }))
        .sort((a, b) => b.spentCents - a.spentCents),
    [campaigns, revenueByPost],
  )

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          spentCents: acc.spentCents + r.spentCents,
          revenueCents: acc.revenueCents + r.revenueCents,
        }),
        { spentCents: 0, revenueCents: 0 },
      ),
    [rows],
  )

  /** ROI % consolidado = (receita simulada − investimento) ÷ investimento; null sem investimento. */
  const consolidatedRoi = useMemo(() => {
    if (totals.spentCents <= 0) return null
    return ((totals.revenueCents - totals.spentCents) / totals.spentCents) * 100
  }, [totals])

  // Escala das barras: o maior valor entre investimento e receita
  const maxCents = useMemo(
    () => Math.max(...rows.map((r) => Math.max(r.spentCents, r.revenueCents)), 1),
    [rows],
  )

  const BAR_H = 12
  const GAP = 34
  const SVG_W = 560
  const LABEL_W = 150
  const VALUE_W = 150
  const BAR_W = SVG_W - LABEL_W - VALUE_W
  const svgH = rows.length * GAP + 16

  if (loading) {
    return (
      <Card className="border-zinc-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-zinc-100">
          <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#4d0cff]" />
            <span>Dashboard de ROI por Campanha</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-2">
          <div className="h-10 rounded-lg bg-zinc-100 animate-pulse" />
          <div className="h-24 rounded-lg bg-zinc-100 animate-pulse" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-zinc-200 shadow-2xs">
      <CardHeader className="pb-3 border-b border-zinc-100">
        <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#4d0cff]" />
          <span>Dashboard de ROI por Campanha</span>
          <Badge className="text-[10px] font-bold border-[#4d0cff]/30 bg-[#4d0cff]/5 text-[#4d0cff]">
            cruzado com receita simulada
          </Badge>
        </CardTitle>
        <p className="text-xs text-zinc-500 mt-0.5">
          Investimento de cada campanha vs receita simulada (vendas do post vinculado ao anúncio)
        </p>
      </CardHeader>

      <CardContent className="p-4 space-y-4">
        {rows.length === 0 ? (
          <div className="py-10 text-center text-zinc-400 space-y-2">
            <TrendingUp className="h-8 w-8 mx-auto text-zinc-300" aria-hidden />
            <p className="text-xs font-bold text-zinc-700">
              Cadastre campanhas para ver o ROI por campanha.
            </p>
            <p className="text-[11px] text-zinc-400">
              O ROI cruza o investimento cadastrado com a receita simulada do post vinculado.
            </p>
          </div>
        ) : (
          <>
            {/* ROI consolidado */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3">
                <p className="text-[10px] font-bold text-zinc-500">Investimento total</p>
                <p className="text-sm font-black text-zinc-900 tabular-nums">
                  {formatBRL(totals.spentCents)}
                </p>
              </div>
              <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3">
                <p className="text-[10px] font-bold text-violet-700">Receita simulada total</p>
                <p className="text-sm font-black text-violet-700 tabular-nums">
                  {formatBRL(totals.revenueCents)}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3">
                <p className="text-[10px] font-bold text-zinc-500">ROI consolidado</p>
                <p
                  className={`text-sm font-black tabular-nums ${
                    consolidatedRoi === null
                      ? 'text-zinc-400'
                      : consolidatedRoi >= 0
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                  }`}
                >
                  {consolidatedRoi === null
                    ? '—'
                    : `${consolidatedRoi >= 0 ? '+' : ''}${consolidatedRoi
                        .toFixed(1)
                        .replace('.', ',')}%`}
                </p>
                {consolidatedRoi === null && (
                  <p className="text-[10px] text-zinc-400 mt-0.5">sem investimento registrado</p>
                )}
              </div>
            </div>

            {/* Barras SVG: investimento (cinza) vs receita simulada (roxo) por campanha */}
            <div className="overflow-x-auto">
              <svg
                width={SVG_W}
                height={svgH}
                viewBox={`0 0 ${SVG_W} ${svgH}`}
                className="max-w-full"
                role="img"
                aria-label="Barras de investimento versus receita simulada por campanha"
              >
                {rows.map((r, i) => {
                  const y = 8 + i * GAP
                  const spentW = Math.max(
                    (r.spentCents / maxCents) * BAR_W,
                    r.spentCents > 0 ? 2 : 0,
                  )
                  const revW = Math.max(
                    (r.revenueCents / maxCents) * BAR_W,
                    r.revenueCents > 0 ? 2 : 0,
                  )
                  return (
                    <g key={r.id}>
                      <text
                        x={0}
                        y={y + BAR_H / 2 - 1}
                        fontSize={10}
                        fontWeight={700}
                        fill="#18181b"
                        textAnchor="start"
                      >
                        {r.name.length > 22 ? r.name.slice(0, 21) + '…' : r.name}
                      </text>
                      <text x={0} y={y + BAR_H / 2 + 9} fontSize={8.5} fill="#a1a1aa">
                        {platformLabel(r.platform)}
                      </text>
                      {/* investimento */}
                      <rect x={LABEL_W} y={y} width={spentW} height={BAR_H} rx={3} fill="#d4d4d8" />
                      <text
                        x={LABEL_W + spentW + 6}
                        y={y + BAR_H / 2 - 1}
                        fontSize={9}
                        fontWeight={700}
                        fill="#52525b"
                        textAnchor="start"
                      >
                        {formatBRL(r.spentCents)}
                      </text>
                      {/* receita simulada */}
                      <rect
                        x={LABEL_W}
                        y={y + BAR_H + 2}
                        width={revW}
                        height={BAR_H}
                        rx={3}
                        fill="#4d0cff"
                      />
                      <text
                        x={LABEL_W + revW + 6}
                        y={y + BAR_H + 2 + BAR_H / 2 + 3}
                        fontSize={9}
                        fontWeight={700}
                        fill={r.hasLinkedPost ? '#4d0cff' : '#a1a1aa'}
                        textAnchor="start"
                      >
                        {r.hasLinkedPost ? formatBRL(r.revenueCents) : 'sem post vinculado'}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>

            {/* Legenda */}
            <div className="flex flex-wrap items-center gap-4 text-[10px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-2.5 rounded-sm bg-zinc-300" aria-hidden />
                Investimento (cadastrado)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-2.5 rounded-sm bg-[#4d0cff]" aria-hidden />
                Receita simulada (post vinculado → post_purchases)
              </span>
            </div>

            <p className="flex items-start gap-1.5 text-[11px] text-zinc-400">
              <Info className="h-3 w-3 mt-0.5 shrink-0" aria-hidden />
              ROI cruzado com receita simulada: a receita é estimada pelas vendas do post vinculado
              à campanha (campaign.post → post_purchases) — não há rastreamento direto de conversões
              entre anúncios e vendas. Campanha sem post vinculado não tem receita atribuída.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
