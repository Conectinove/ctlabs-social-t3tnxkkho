import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import type { GoogleAdsRemoteCampaign, MetaAdsRemoteCampaign } from '@/services/ads'
import type { AdCampaign } from '@/types'
import { fetchRevenueByPost } from '@/services/adsRevenue'
import { formatBRL } from '@/lib/monetization'
import { BarChart3, Facebook, TrendingUp } from 'lucide-react'

interface PlatformComparisonProps {
  remoteGoogleAds: GoogleAdsRemoteCampaign[]
  remoteMetaAds: MetaAdsRemoteCampaign[]
  isGoogleConnected: boolean
  isMetaConnected: boolean
  /** Campanhas cadastradas — base da receita simulada (post vinculado → post_purchases) p/ ROAS */
  campaigns: AdCampaign[]
}

interface PlatformTotals {
  spentCents: number
  impressions: number
  clicks: number
  ctr: number // fração
  conversions: number
  count: number
  /** Receita simulada somada dos posts vinculados às campanhas cadastradas da plataforma. */
  revenueCents: number
  /** ROAS = receita simulada ÷ investimento; null quando não há investimento (mostra "—"). */
  roas: number | null
  /** Métricas derivadas — null quando a divisão de origem é zero ("—"). */
  cpmCents: number | null
  cpcCents: number | null
  cpaCents: number | null
  convRate: number | null
}

const EMPTY: PlatformTotals = {
  spentCents: 0,
  impressions: 0,
  clicks: 0,
  ctr: 0,
  conversions: 0,
  count: 0,
  revenueCents: 0,
  roas: null,
  cpmCents: null,
  cpcCents: null,
  cpaCents: null,
  convRate: null,
}

function sumTotals<
  T extends { spentCents: number; impressions: number; clicks: number; conversions: number },
>(remoteCampaigns: T[], revenueCents: number): PlatformTotals {
  if (remoteCampaigns.length === 0) return { ...EMPTY, revenueCents }
  const spentCents = remoteCampaigns.reduce((acc, c) => acc + (c.spentCents || 0), 0)
  const impressions = remoteCampaigns.reduce((acc, c) => acc + (c.impressions || 0), 0)
  const clicks = remoteCampaigns.reduce((acc, c) => acc + (c.clicks || 0), 0)
  const conversions = remoteCampaigns.reduce((acc, c) => acc + (c.conversions || 0), 0)
  return {
    spentCents,
    impressions,
    clicks,
    conversions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    count: remoteCampaigns.length,
    revenueCents,
    // ROAS = receita simulada dos posts vinculados ÷ investimento; "—" sem investimento
    roas: spentCents > 0 ? revenueCents / spentCents : null,
    // Métricas derivadas — null quando a divisão de origem é zero (a UI mostra "—")
    cpmCents: impressions > 0 ? (spentCents / impressions) * 1000 : null,
    cpcCents: clicks > 0 ? spentCents / clicks : null,
    cpaCents: conversions > 0 ? spentCents / conversions : null,
    convRate: clicks > 0 ? conversions / clicks : null,
  }
}

/** Diferença percentual de b em relação a a (a é a base). Sem base, sem comparação. */
function diffPct(a: number, b: number): number | null {
  if (a <= 0) return null
  return ((b - a) / a) * 100
}

function DiffBadge({ value, invert = false }: { value: number | null; invert?: boolean }) {
  if (value === null) return <span className="text-[11px] text-zinc-400">—</span>
  const rounded = Math.round(value * 10) / 10
  const good = invert ? rounded < 0 : rounded > 0
  const neutral = rounded === 0
  if (neutral) {
    return (
      <span className="text-[10px] font-bold border border-zinc-200 rounded-full px-2 py-0.5 text-zinc-500">
        = Google
      </span>
    )
  }
  return (
    <span
      className={`text-[10px] font-bold border rounded-full px-2 py-0.5 ${
        good
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-rose-200 bg-rose-50 text-rose-700'
      }`}
    >
      {rounded > 0 ? '+' : ''}
      {rounded.toFixed(1).replace('.', ',')}%
    </span>
  )
}

function MetricRow({
  label,
  googleValue,
  metaValue,
  metaDiff,
  invertDiff = false,
}: {
  label: string
  googleValue: React.ReactNode
  metaValue: React.ReactNode
  metaDiff?: number | null
  invertDiff?: boolean
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2 border-b border-zinc-100 last:border-0">
      <span className="text-xs font-bold text-zinc-900 text-right tabular-nums">{googleValue}</span>
      <div className="flex flex-col items-center w-24 sm:w-32">
        <span className="text-[10px] text-zinc-400 text-center leading-tight">{label}</span>
        {metaDiff !== undefined && (
          <span className="mt-0.5">
            <DiffBadge value={metaDiff} invert={invertDiff} />
          </span>
        )}
      </div>
      <span className="text-xs font-bold text-zinc-900 text-left tabular-nums">{metaValue}</span>
    </div>
  )
}

/**
 * Comparativo lado a lado Google Ads vs Meta Ads com dados reais das contas
 * conectadas. Lado desconectado mostra convite honesto para conectar — nunca zeros.
 * O ROAS cruza o investimento de cada plataforma com a receita SIMULADA dos posts
 * vinculados às campanhas cadastradas dessa plataforma (post → post_purchases).
 */
export function PlatformComparison({
  remoteGoogleAds,
  remoteMetaAds,
  isGoogleConnected,
  isMetaConnected,
  campaigns,
}: PlatformComparisonProps) {
  // Receita simulada por post vinculado — uma única busca para as duas plataformas
  const [revenueByPost, setRevenueByPost] = useState<Map<string, number>>(new Map())
  useEffect(() => {
    let cancelled = false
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
  }, [campaigns])

  // Só campanhas cadastradas da plataforma com post vinculado entram no cruzamento
  const googleRevenue = useMemo(() => {
    let total = 0
    for (const c of campaigns) {
      if (c.platform !== 'google_ads' || !c.post) continue
      total += revenueByPost.get(c.post as string) || 0
    }
    return total
  }, [campaigns, revenueByPost])

  const metaRevenue = useMemo(() => {
    let total = 0
    for (const c of campaigns) {
      if (c.platform !== 'meta_ads' || !c.post) continue
      total += revenueByPost.get(c.post as string) || 0
    }
    return total
  }, [campaigns, revenueByPost])

  const google = useMemo(
    () => sumTotals(remoteGoogleAds, googleRevenue),
    [remoteGoogleAds, googleRevenue],
  )
  const meta = useMemo(() => sumTotals(remoteMetaAds, metaRevenue), [remoteMetaAds, metaRevenue])

  const diffs = {
    spent: diffPct(google.spentCents, meta.spentCents),
    impressions: diffPct(google.impressions, meta.impressions),
    clicks: diffPct(google.clicks, meta.clicks),
    ctr: diffPct(google.ctr, meta.ctr),
    conversions: diffPct(google.conversions, meta.conversions),
    cpm: diffPct(google.cpmCents || -1, meta.cpmCents || -1),
    cpc: diffPct(google.cpcCents || -1, meta.cpcCents || -1),
    cpa: diffPct(google.cpaCents || -1, meta.cpaCents || -1),
    convRate: diffPct(google.convRate || -1, meta.convRate || -1),
    roas: diffPct(google.roas || -1, meta.roas || -1),
  }
  // Diff com base "ausente" (null de ambos os lados) vira null — nada para comparar
  const noneMissing = (g: number | null, m: number | null) =>
    g === null || m === null ? null : undefined
  const gcpm = google.cpmCents
  const mcpm = meta.cpmCents
  const gcpc = google.cpcCents
  const mcpc = meta.cpcCents
  const gcpa = google.cpaCents
  const mcpa = meta.cpaCents
  const gcr = google.convRate
  const mcr = meta.convRate
  const groas = google.roas
  const mroas = meta.roas

  return (
    <Card className="border-zinc-200 shadow-2xs">
      <CardHeader className="pb-3 border-b border-zinc-100">
        <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
          <span>Comparativo Google vs Meta</span>
          <TrendingUp className="h-3.5 w-3.5 text-zinc-300" />
        </CardTitle>
        <p className="text-xs text-zinc-500 mt-0.5">
          Métricas reais das contas conectadas, lado a lado (últimos 30 dias por campanha). O ROAS é
          cruzado com receita simulada dos posts vinculados.
        </p>
      </CardHeader>

      <CardContent className="p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pb-3 border-b-2 border-zinc-100">
          <div className="flex items-center justify-end gap-1.5">
            <span className="text-xs font-black text-zinc-900">Google Ads</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
          </div>
          <span className="w-24 sm:w-32" />
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1877F2]" />
            <span className="text-xs font-black text-zinc-900">Meta Ads</span>
          </div>
        </div>

        {/* Conectado: métricas somadas; desconectado: convite para conectar */}
        {!isGoogleConnected || !isMetaConnected ? (
          <div className="grid sm:grid-cols-2 gap-3 pt-4">
            {!isGoogleConnected && (
              <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/40 p-4 flex flex-col items-center gap-2 text-center">
                <Facebook className="h-5 w-5 text-blue-400 rotate-180" aria-hidden />
                <p className="text-xs font-bold text-zinc-800">Google Ads não conectado</p>
                <p className="text-[11px] text-zinc-500">
                  Conecte sua conta do Google Ads para comparar investimento, impressões, cliques,
                  CTR e conversões reais com a Meta.
                </p>
                <ConnectorButton toolkit="googleads" name="Google Ads" className="mt-1" />
              </div>
            )}
            {!isMetaConnected && (
              <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-4 flex flex-col items-center gap-2 text-center">
                <Facebook className="h-5 w-5 text-sky-400" aria-hidden />
                <p className="text-xs font-bold text-zinc-800">Meta Ads não conectado</p>
                <p className="text-[11px] text-zinc-500">
                  Conecte sua conta do Facebook/Meta para comparar investimento, impressões,
                  cliques, CTR e conversões reais com o Google.
                </p>
                <ConnectorButton toolkit="facebook" name="Meta Ads" className="mt-1" />
              </div>
            )}
          </div>
        ) : null}

        {isGoogleConnected && isMetaConnected && (
          <div className="pt-2">
            <MetricRow
              label="Investimento"
              googleValue={formatBRL(google.spentCents)}
              metaValue={formatBRL(meta.spentCents)}
              metaDiff={diffs.spent}
              invertDiff
            />
            <MetricRow
              label="Impressões"
              googleValue={google.impressions.toLocaleString('pt-BR')}
              metaValue={meta.impressions.toLocaleString('pt-BR')}
              metaDiff={diffs.impressions}
            />
            <MetricRow
              label="Cliques"
              googleValue={google.clicks.toLocaleString('pt-BR')}
              metaValue={meta.clicks.toLocaleString('pt-BR')}
              metaDiff={diffs.clicks}
            />
            <MetricRow
              label="CTR"
              googleValue={`${(google.ctr * 100).toFixed(2).replace('.', ',')}%`}
              metaValue={`${(meta.ctr * 100).toFixed(2).replace('.', ',')}%`}
              metaDiff={diffs.ctr}
            />
            <MetricRow
              label="Conversões"
              googleValue={google.conversions.toLocaleString('pt-BR')}
              metaValue={meta.conversions.toLocaleString('pt-BR')}
              metaDiff={diffs.conversions}
            />
            <MetricRow
              label="CPM (custo / mil impressões)"
              googleValue={gcpm !== null ? formatBRL(Math.round(gcpm)) : '—'}
              metaValue={mcpm !== null ? formatBRL(Math.round(mcpm)) : '—'}
              metaDiff={noneMissing(gcpm, mcpm) === null ? null : diffs.cpm}
              invertDiff
            />
            <MetricRow
              label="CPC (custo por clique)"
              googleValue={gcpc !== null ? formatBRL(Math.round(gcpc)) : '—'}
              metaValue={mcpc !== null ? formatBRL(Math.round(mcpc)) : '—'}
              metaDiff={noneMissing(gcpc, mcpc) === null ? null : diffs.cpc}
              invertDiff
            />
            <MetricRow
              label="CPA (custo por aquisição)"
              googleValue={gcpa !== null ? formatBRL(Math.round(gcpa)) : '—'}
              metaValue={mcpa !== null ? formatBRL(Math.round(mcpa)) : '—'}
              metaDiff={noneMissing(gcpa, mcpa) === null ? null : diffs.cpa}
              invertDiff
            />
            <MetricRow
              label="Taxa de conversão (conv. ÷ cliques)"
              googleValue={gcr !== null ? `${(gcr * 100).toFixed(2).replace('.', ',')}%` : '—'}
              metaValue={mcr !== null ? `${(mcr * 100).toFixed(2).replace('.', ',')}%` : '—'}
              metaDiff={noneMissing(gcr, mcr) === null ? null : diffs.convRate}
            />
            <MetricRow
              label="ROAS (receita simulada ÷ investimento)"
              googleValue={groas !== null ? `${groas.toFixed(2).replace('.', ',')}x` : '—'}
              metaValue={mroas !== null ? `${mroas.toFixed(2).replace('.', ',')}x` : '—'}
              metaDiff={noneMissing(groas, mroas) === null ? null : diffs.roas}
            />
            <p className="pt-3 text-[11px] text-zinc-400 text-center">
              {google.count} campanha(s) no Google · {meta.count} campanha(s) na Meta — puxadas
              diretamente das APIs, nada simulado. ROAS cruzado com receita simulada (posts
              vinculados → post_purchases).
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
