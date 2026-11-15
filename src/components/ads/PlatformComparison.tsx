import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import type { GoogleAdsRemoteCampaign, MetaAdsRemoteCampaign } from '@/services/ads'
import { formatBRL } from '@/lib/monetization'
import { BarChart3, Facebook, TrendingUp } from 'lucide-react'

interface PlatformComparisonProps {
  remoteGoogleAds: GoogleAdsRemoteCampaign[]
  remoteMetaAds: MetaAdsRemoteCampaign[]
  isGoogleConnected: boolean
  isMetaConnected: boolean
}

interface PlatformTotals {
  spentCents: number
  impressions: number
  clicks: number
  ctr: number // fração
  conversions: number
  count: number
}

const EMPTY: PlatformTotals = {
  spentCents: 0,
  impressions: 0,
  clicks: 0,
  ctr: 0,
  conversions: 0,
  count: 0,
}

function sumTotals<
  T extends { spentCents: number; impressions: number; clicks: number; conversions: number },
>(campaigns: T[]): PlatformTotals {
  if (campaigns.length === 0) return EMPTY
  const spentCents = campaigns.reduce((acc, c) => acc + (c.spentCents || 0), 0)
  const impressions = campaigns.reduce((acc, c) => acc + (c.impressions || 0), 0)
  const clicks = campaigns.reduce((acc, c) => acc + (c.clicks || 0), 0)
  const conversions = campaigns.reduce((acc, c) => acc + (c.conversions || 0), 0)
  return {
    spentCents,
    impressions,
    clicks,
    conversions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    count: campaigns.length,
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
      <Badge variant="outline" className="text-[10px] border-zinc-200 text-zinc-500">
        = Google
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className={`text-[10px] font-bold ${
        good
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-rose-200 bg-rose-50 text-rose-700'
      }`}
    >
      {rounded > 0 ? '+' : ''}
      {rounded.toFixed(1).replace('.', ',')}%
    </Badge>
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
 */
export function PlatformComparison({
  remoteGoogleAds,
  remoteMetaAds,
  isGoogleConnected,
  isMetaConnected,
}: PlatformComparisonProps) {
  const google = useMemo(() => sumTotals(remoteGoogleAds), [remoteGoogleAds])
  const meta = useMemo(() => sumTotals(remoteMetaAds), [remoteMetaAds])

  const diffs = {
    spent: diffPct(google.spentCents, meta.spentCents),
    impressions: diffPct(google.impressions, meta.impressions),
    clicks: diffPct(google.clicks, meta.clicks),
    ctr: diffPct(google.ctr, meta.ctr),
    conversions: diffPct(google.conversions, meta.conversions),
  }

  return (
    <Card className="border-zinc-200 shadow-2xs">
      <CardHeader className="pb-3 border-b border-zinc-100">
        <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
          <span>Comparativo Google vs Meta</span>
          <TrendingUp className="h-3.5 w-3.5 text-zinc-300" />
        </CardTitle>
        <p className="text-xs text-zinc-500 mt-0.5">
          Métricas reais das contas conectadas, lado a lado (últimos 30 dias por campanha)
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
            <p className="pt-3 text-[11px] text-zinc-400 text-center">
              {google.count} campanha(s) no Google · {meta.count} campanha(s) na Meta — puxadas
              diretamente das APIs, nada simulado.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
