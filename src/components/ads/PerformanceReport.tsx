import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { BarChart3, Download, Trophy, ArrowUpDown } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { AdCampaign } from '@/types'
import { CAMPAIGN_PLATFORM_LABELS, CAMPAIGN_STATUS_LABELS } from '@/services/ads'
import { fetchRevenueByPost } from '@/services/adsRevenue'
import { formatBRL } from '@/lib/monetization'
import { useAuth } from '@/contexts/AuthContext'

type SortKey =
  | 'name'
  | 'platform'
  | 'status'
  | 'spent_cents'
  | 'impressions'
  | 'clicks'
  | 'ctr'
  | 'conversions'
  | 'revenue_cents'

type SortDir = 'asc' | 'desc'

interface CampaignPerformanceRow {
  id: string
  name: string
  platform: string
  status: string
  spent_cents: number
  impressions: number
  clicks: number
  ctr: number
  conversions: number
  revenue_cents: number | null
}

function formatPct(n: number): string {
  return `${(n * 100).toFixed(2).replace('.', ',')}%`
}

function exportToCsvBom(rows: CampaignPerformanceRow[]): void {
  const sep = ';'
  const header = [
    'Campanha',
    'Plataforma',
    'Status',
    'Investimento (BRL)',
    'Impressões',
    'Cliques',
    'CTR (%)',
    'Conversões',
    'Receita simulada (BRL)',
  ]
  const lines = rows.map((r) =>
    [
      r.name,
      r.platform,
      r.status,
      (r.spent_cents / 100).toFixed(2).replace('.', ','),
      String(r.impressions),
      String(r.clicks),
      formatPct(r.ctr),
      String(r.conversions),
      r.revenue_cents === null ? '' : (r.revenue_cents / 100).toFixed(2).replace('.', ','),
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(sep),
  )

  // BOM UTF-8 + separador ";" para abrir direto no Excel em pt-BR
  const csv = '\uFEFF' + [header.join(sep), ...lines].join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'relatorio-performance-campanhas.csv'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

interface PerformanceReportProps {
  campaigns: AdCampaign[]
  loading?: boolean
}

/**
 * Relatório de performance das campanhas de anúncios:
 * período, métricas por campanha (investimento, impressões, cliques, CTR,
 * conversões e receita simulada do post vinculado), top campanhas, tabela
 * ordenável e exportação CSV (UTF-8 com BOM, separador ";" para o Excel).
 */
export function PerformanceReport({ campaigns, loading }: PerformanceReportProps) {
  const { user } = useAuth()
  const [days, setDays] = useState<7 | 30 | 90 | 0>(30)
  const [sortKey, setSortKey] = useState<SortKey>('spent_cents')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [revenueByPost, setRevenueByPost] = useState<Map<string, number>>(new Map())

  const hasLinkedPosts = campaigns.some((c) => !!c.post)

  // Receita "simulada" — soma das vendas do post vinculado (campaign.post → post_purchases)
  const postKey = campaigns.map((c) => c.id + ':' + (c.post || '')).join('|')
  useEffect(() => {
    let cancelled = false
    if (!hasLinkedPosts) {
      setRevenueByPost(new Map())
      return
    }
    fetchRevenueByPost(campaigns).then((map) => {
      if (!cancelled) setRevenueByPost(map)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postKey])

  const rows: CampaignPerformanceRow[] = useMemo(() => {
    const now = Date.now()
    const cutoff = days > 0 ? now - days * 24 * 60 * 60 * 1000 : 0
    return campaigns
      .filter((c) => !cutoff || new Date(c.created).getTime() >= cutoff)
      .map((c) => ({
        id: c.id,
        name: c.name,
        platform: c.platform,
        status: c.status,
        spent_cents: c.spent_cents || 0,
        impressions: c.impressions || 0,
        clicks: c.clicks || 0,
        ctr: (c.impressions || 0) > 0 ? (c.clicks || 0) / (c.impressions || 0) : 0,
        conversions: c.conversions || 0,
        revenue_cents: c.post ? (revenueByPost.get(c.post) ?? null) : null,
      }))
  }, [campaigns, days, revenueByPost])

  const sorted = useMemo(() => {
    const copy = [...rows]
    copy.sort((a, b) => {
      const av = a[sortKey]
      const bv = b[sortKey]
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
      }
      const an = typeof av === 'number' ? av : av === null ? -1 : 0
      const bn = typeof bv === 'number' ? bv : bv === null ? -1 : 0
      return sortDir === 'asc' ? an - bn : bn - an
    })
    return copy
  }, [rows, sortKey, sortDir])

  const topBySpent = useMemo(
    () => [...rows].sort((a, b) => b.spent_cents - a.spent_cents).slice(0, 3),
    [rows],
  )
  const topByRevenue = useMemo(
    () =>
      [...rows]
        .filter((r) => r.revenue_cents !== null)
        .sort((a, b) => (b.revenue_cents || 0) - (a.revenue_cents || 0))
        .slice(0, 3),
    [rows],
  )

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          spent_cents: acc.spent_cents + r.spent_cents,
          impressions: acc.impressions + r.impressions,
          clicks: acc.clicks + r.clicks,
          conversions: acc.conversions + r.conversions,
          revenue_cents: acc.revenue_cents + (r.revenue_cents || 0),
        }),
        { spent_cents: 0, impressions: 0, clicks: 0, conversions: 0, revenue_cents: 0 },
      ),
    [rows],
  )
  const totalCtr = totals.impressions > 0 ? totals.clicks / totals.impressions : 0

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'name' || key === 'platform' || key === 'status' ? 'asc' : 'desc')
    }
  }

  const SortHeader = ({ k, children }: { k: SortKey; children: React.ReactNode }) => (
    <th className="px-2 py-2 text-left font-bold text-zinc-500 whitespace-nowrap">
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className="inline-flex items-center gap-1 hover:text-zinc-900 transition-colors"
        aria-label={`Ordenar por ${typeof children === 'string' ? children : k}`}
      >
        {children}
        <ArrowUpDown
          className={`h-3 w-3 ${sortKey === k ? 'text-[#4d0cff]' : 'text-zinc-300'}`}
          aria-hidden
        />
      </button>
    </th>
  )

  if (loading) {
    return (
      <Card className="border-zinc-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-zinc-100">
          <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
            <span>Relatório de Performance das Campanhas</span>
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
          <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
          <span>Relatório de Performance das Campanhas</span>
        </CardTitle>
        <p className="text-xs text-zinc-500 mt-0.5">
          Investimento, impressões, cliques, CTR, conversões e receita simulada (vendas do post
          vinculado) por campanha
        </p>
      </CardHeader>

      <CardContent className="p-4 space-y-4">
        {/* Período + exportação */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Período do relatório"
            className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1"
          >
            {([7, 30, 90, 0] as const).map((d) => (
              <button
                key={d}
                role="tab"
                aria-selected={days === d}
                onClick={() => setDays(d)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  days === d
                    ? 'bg-[#4d0cff] text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {d === 0 ? 'Tudo' : `${d} dias`}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCsvBom(sorted)}
            disabled={sorted.length === 0}
            aria-label="Exportar relatório de performance em CSV"
            className="gap-1.5 text-xs font-bold border-zinc-200"
          >
            <Download className="h-3.5 w-3.5" aria-hidden /> Exportar CSV
          </Button>
        </div>

        {rows.length === 0 ? (
          <div className="py-10 text-center text-zinc-400 space-y-2">
            <BarChart3 className="h-8 w-8 mx-auto text-zinc-300" aria-hidden />
            <p className="text-xs font-bold text-zinc-700">
              {campaigns.length === 0
                ? 'Cadastre campanhas para ver o relatório de performance.'
                : 'Nenhuma campanha no período selecionado.'}
            </p>
            <p className="text-[11px] text-zinc-400">
              {user
                ? 'Os dados vêm das campanhas cadastradas nesta conta.'
                : 'Entre na sua conta para ver os dados das suas campanhas.'}
            </p>
          </div>
        ) : (
          <>
            {/* Top campanhas em destaque */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 mb-2">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden /> Top investimento
                </p>
                <div className="space-y-1.5">
                  {topBySpent.map((r, i) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className="font-black text-zinc-400 w-4">{i + 1}.</span>
                        <span className="font-bold text-zinc-900 truncate">{r.name}</span>
                      </span>
                      <span className="font-black text-zinc-900 shrink-0 tabular-nums">
                        {formatBRL(r.spent_cents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-violet-800 mb-2">
                  <Trophy className="h-3.5 w-3.5 text-violet-500" aria-hidden /> Top receita
                  simulada
                </p>
                <div className="space-y-1.5">
                  {topByRevenue.length === 0 ? (
                    <p className="text-xs text-zinc-500">Sem vendas atribuídas no período.</p>
                  ) : (
                    topByRevenue.map((r, i) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span className="font-black text-violet-400 w-4">{i + 1}.</span>
                          <span className="font-bold text-zinc-900 truncate">{r.name}</span>
                        </span>
                        <span className="font-black text-violet-700 shrink-0 tabular-nums">
                          {formatBRL(r.revenue_cents || 0)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Tabela ordenável */}
            <div className="overflow-x-auto rounded-lg border border-zinc-200">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200">
                  <tr>
                    <SortHeader k="name">Campanha</SortHeader>
                    <SortHeader k="platform">Plataforma</SortHeader>
                    <SortHeader k="status">Status</SortHeader>
                    <SortHeader k="spent_cents">Investimento</SortHeader>
                    <SortHeader k="impressions">Impressões</SortHeader>
                    <SortHeader k="clicks">Cliques</SortHeader>
                    <SortHeader k="ctr">CTR</SortHeader>
                    <SortHeader k="conversions">Conversões</SortHeader>
                    <SortHeader k="revenue_cents">Receita simulada</SortHeader>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {sorted.map((r) => {
                    const platMeta =
                      CAMPAIGN_PLATFORM_LABELS[r.platform as keyof typeof CAMPAIGN_PLATFORM_LABELS]
                    const statusMeta =
                      CAMPAIGN_STATUS_LABELS[r.status as keyof typeof CAMPAIGN_STATUS_LABELS]
                    return (
                      <tr key={r.id} className="hover:bg-zinc-50/70 transition-colors">
                        <td className="px-2 py-2 font-bold text-zinc-900 max-w-[160px] truncate">
                          {r.name}
                        </td>
                        <td className="px-2 py-2">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold ${platMeta?.badgeClass || 'bg-zinc-100 text-zinc-700'}`}
                          >
                            {platMeta?.label || r.platform}
                          </Badge>
                        </td>
                        <td className="px-2 py-2">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold ${statusMeta?.badgeClass || 'bg-zinc-100 text-zinc-700'}`}
                          >
                            {statusMeta?.label || r.status}
                          </Badge>
                        </td>
                        <td className="px-2 py-2 font-bold text-zinc-900 tabular-nums">
                          {formatBRL(r.spent_cents)}
                        </td>
                        <td className="px-2 py-2 text-zinc-700 tabular-nums">
                          {r.impressions.toLocaleString('pt-BR')}
                        </td>
                        <td className="px-2 py-2 text-zinc-700 tabular-nums">
                          {r.clicks.toLocaleString('pt-BR')}
                        </td>
                        <td className="px-2 py-2 font-bold text-purple-700 tabular-nums">
                          {formatPct(r.ctr)}
                        </td>
                        <td className="px-2 py-2 font-bold text-emerald-700 tabular-nums">
                          {r.conversions.toLocaleString('pt-BR')}
                        </td>
                        <td
                          className="px-2 py-2 font-bold text-violet-700 tabular-nums"
                          title={
                            r.revenue_cents === null
                              ? 'Sem post vinculado — receita não atribuída'
                              : 'Receita simulada: vendas do post vinculado à campanha'
                          }
                        >
                          {r.revenue_cents === null ? '—' : formatBRL(r.revenue_cents)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-zinc-50 border-t border-zinc-200 font-black text-zinc-900">
                  <tr>
                    <td className="px-2 py-2" colSpan={3}>
                      Total do período ({sorted.length} campanha(s))
                    </td>
                    <td className="px-2 py-2 tabular-nums">{formatBRL(totals.spent_cents)}</td>
                    <td className="px-2 py-2 tabular-nums">
                      {totals.impressions.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-2 py-2 tabular-nums">
                      {totals.clicks.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-2 py-2 tabular-nums text-purple-700">
                      {formatPct(totalCtr)}
                    </td>
                    <td className="px-2 py-2 tabular-nums text-emerald-700">
                      {totals.conversions.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-2 py-2 tabular-nums text-violet-700">
                      {formatBRL(totals.revenue_cents)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <p className="text-[11px] text-zinc-400">
              A receita por campanha é estimada ("simulada") pela soma das vendas do post vinculado
              (campaign.post → post_purchases) — não há rastreamento direto de conversões entre
              anúncios e vendas. Exportação em UTF-8 com BOM (abre direto no Excel).
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}

export default PerformanceReport
