import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Download,
  Wallet,
  Users,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  FileDown,
  Filter,
  Receipt,
  ShoppingBag,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { formatBRL } from '@/lib/monetization'
import type { CrmLeadStatus } from '@/types'
import { CRM_STATUS_LABELS } from '@/services/crm'
import { LeadRevenuePrintView } from './LeadRevenuePrintView'
import { SourceRevenueFunnel } from './SourceRevenueFunnel'
import {
  LeadRevenueRow,
  LeadRevenueSummary,
  RevenuePeriodComparison,
  LeadSourceRevenueRow,
  CollectionRevenueRow,
  exportLeadRevenueToCSV,
  exportSourceRevenueToCSV,
  getLeadRevenueSummary,
} from '@/services/leadRevenue'

const statusLabelOf = (status: string): string =>
  (CRM_STATUS_LABELS as Record<string, { label: string }>)[status]?.label || status

function moneyOrDash(cents: number | null): string {
  return cents === null ? '—' : formatBRL(cents / 100)
}

function dateOrDash(iso: string | null): string {
  if (!iso) return '—'
  return iso.slice(0, 10).split('-').reverse().join('/')
}

export function LeadRevenueTab() {
  const { toast } = useToast()
  const [summary, setSummary] = useState<LeadRevenueSummary | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const s = await getLeadRevenueSummary()
      setSummary(s)
    } catch (err) {
      console.warn('Erro ao carregar receita por lead:', err)
      toast({
        title: 'Erro ao carregar receita por lead',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  const handleExport = () => {
    if (!summary) return
    exportLeadRevenueToCSV({ summary })
    toast({ title: 'CSV exportado', description: 'Arquivo gerado com BOM UTF-8.' })
  }

  const handleExportSourceCSV = () => {
    if (!summary) return
    exportSourceRevenueToCSV({ summary })
    toast({
      title: 'CSV do funil por origem exportado',
      description: 'Arquivo gerado com BOM UTF-8.',
    })
  }

  const handleExportPDF = () => {
    if (!summary) return
    // Padrão do calendário de agendamentos: a visão dedicada de impressão
    // (LeadRevenuePrintView) entra no lugar do app via @media print.
    window.print()
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho + aviso honesto */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Receita por Lead</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Cruzamento entre vendas e leads do CRM.{' '}
            <span className="font-semibold text-amber-600">Receita simulada</span> — distribuição
            entre leads convertidos, sem vínculo real venda↔lead.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={loading || !summary || summary.rows.length === 0}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            disabled={loading || !summary || summary.rows.length === 0}
            className="gap-2"
          >
            <FileDown className="h-4 w-4" />
            Exportar PDF
          </Button>
        </div>
      </div>

      {/* Cards de totais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-emerald-600" />
              Receita total (simulada)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <p className="text-xl font-bold text-zinc-900">
                {summary && summary.transactionsTotal > 0
                  ? formatBRL(summary.totalRevenueCents / 100)
                  : '—'}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
              Receita média por lead
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <p className="text-xl font-bold text-zinc-900">
                {moneyOrDash(
                  summary && summary.leadsWithRevenue > 0 ? summary.averageRevenueCents : null,
                )}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#4d0cff]" />
              Leads com receita
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <p className="text-xl font-bold text-zinc-900">
                {summary ? String(summary.leadsWithRevenue) : '—'}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-zinc-400" />
              Sem receita atribuída
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <p className="text-xl font-bold text-zinc-900">
                {summary ? String(summary.leadsWithoutRevenue) : '—'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Ticket médio POR VENDA (sobre as vendas reais das 7 coleções) */}
      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
                <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                Ticket médio por venda (real)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold text-zinc-900">
                {moneyOrDash(
                  summary && summary.transactionsTotal > 0 && summary.totalRevenueCents > 0
                    ? Math.round(summary.totalRevenueCents / summary.transactionsTotal)
                    : null,
                )}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                Receita total ÷ {summary?.transactionsTotal ?? 0}{' '}
                {(summary?.transactionsTotal ?? 0) === 1 ? 'venda' : 'vendas'} das 7 coleções
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
                <ShoppingBag className="h-3.5 w-3.5 text-rose-600" />
                Vendas por coleção
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold text-zinc-900">
                {summary && summary.transactionsTotal > 0 ? String(summary.transactionsTotal) : '—'}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                subs, posts, bundles, tips, orders, ingressos e grupos
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Receita por coleção de origem (REAL — sem coleção 'transactions') */}
      {!loading && summary && summary.revenueByCollection.length > 0 && (
        <CollectionRevenueTable rows={summary.revenueByCollection} />
      )}

      {/* Comparativo: últimos 30 dias vs. 30 anteriores (vendas reais) */}
      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <PeriodComparisonCards comparison={summary?.periodComparison ?? null} />
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : !summary || summary.rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-zinc-500">
            Nenhum lead cadastrado ainda no CRM. Cadastre leads para ver a receita por lead aqui.
          </CardContent>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Top leads por receita */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-zinc-900">
                Top leads por receita (simulada)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {summary.topLeads.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  Nenhum lead convertido (status &quot;ganho&quot;) ainda — sem receita para
                  distribuir.
                </p>
              ) : (
                summary.topLeads.map((row, idx) => (
                  <div
                    key={row.leadId}
                    className="flex items-center justify-between gap-3 text-sm border-b border-zinc-100 pb-2 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-zinc-400 w-5 shrink-0">
                        {idx + 1}º
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 truncate">{row.name}</p>
                        <p className="text-xs text-zinc-500 truncate">{row.email}</p>
                      </div>
                    </div>
                    <span className="font-bold text-emerald-600 shrink-0">
                      {moneyOrDash(row.revenueCents)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Tabela completa */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-zinc-900">
                Todos os leads ({summary.rows.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-96 overflow-y-auto">
              <div className="-mx-4 px-4 overflow-x-auto sm:mx-0 sm:px-0">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-zinc-500 border-b">
                      <th className="py-2 pr-2 font-medium">Lead</th>
                      <th className="py-2 pr-2 font-medium">Status</th>
                      <th className="py-2 pr-2 font-medium">Receita (simulada)</th>
                      <th className="py-2 font-medium">Conversão</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.rows.map((row: LeadRevenueRow) => (
                      <tr key={row.leadId} className="border-b border-zinc-50 last:border-0">
                        <td className="py-2 pr-2">
                          <p className="font-medium text-zinc-900 truncate max-w-40">{row.name}</p>
                          <p className="text-xs text-zinc-500 truncate max-w-40">{row.email}</p>
                        </td>
                        <td className="py-2 pr-2">
                          <Badge variant="outline" className="text-[10px]">
                            {statusLabelOf(row.status as CrmLeadStatus) || '—'}
                          </Badge>
                        </td>
                        <td className="py-2 pr-2 font-medium">
                          {row.revenueCents === null ? (
                            <span className="text-zinc-400">—</span>
                          ) : (
                            <span className="text-emerald-600">
                              {moneyOrDash(row.revenueCents)}
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-xs text-zinc-500">
                          {dateOrDash(row.conversionDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Funil de receita por origem do lead (SVG + tabela + CSV) */}
      {!loading && summary && summary.revenueBySource.length > 0 && (
        <SourceRevenueFunnel rows={summary.revenueBySource} onExportCSV={handleExportSourceCSV} />
      )}

      {/* Versão dedicada de impressão (Exportar PDF) — visível apenas no print */}
      {!loading && summary && summary.rows.length > 0 && <LeadRevenuePrintView summary={summary} />}
    </div>
  )
}

function pctOfDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

/** Receita REAL por coleção de origem (orders = Marketplace etc.; 'transactions' não existe). */
function CollectionRevenueTable({ rows }: { rows: CollectionRevenueRow[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-bold text-zinc-900">Receita por fonte/coleção</CardTitle>
        <p className="text-[11px] text-zinc-500 mt-0.5">
          Vendas reais — a coleção &quot;transactions&quot; não existe; cada linha é uma coleção
          real do banco.
        </p>
      </CardHeader>
      <CardContent>
        <div className="-mx-4 px-4 overflow-x-auto sm:mx-0 sm:px-0">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-left text-xs text-zinc-500 border-b">
                <th className="py-2 pr-2 font-medium">Fonte</th>
                <th className="py-2 pr-2 font-medium">Vendas</th>
                <th className="py-2 font-medium">Receita</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.collection} className="border-b border-zinc-50 last:border-0">
                  <td className="py-2 pr-2">
                    <p className="font-medium text-zinc-900">{row.label}</p>
                    <p className="text-[10px] text-zinc-400">{row.collection}</p>
                  </td>
                  <td className="py-2 pr-2 tabular-nums text-zinc-700">
                    {row.salesCount > 0 ? String(row.salesCount) : '—'}
                  </td>
                  <td className="py-2 font-medium">
                    {row.revenueCents === null ? (
                      <span className="text-zinc-400">—</span>
                    ) : (
                      <span className="text-emerald-600">{formatBRL(row.revenueCents / 100)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

function PeriodComparisonCards({ comparison }: { comparison: RevenuePeriodComparison | null }) {
  const current = comparison?.current ?? { revenueCents: 0, salesCount: 0 }
  const previous = comparison?.previous ?? null

  // Período "Tudo" na prática: o resumo é sempre de todos os períodos, e o
  // comparativo é apenas informativo — sem base anterior, "— sem base".
  const pct = previous ? pctOfDelta(current.revenueCents, previous.revenueCents) : null
  const up = pct !== null && pct > 0
  const down = pct !== null && pct < 0

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            Receita nos últimos 30 dias (simulada)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xl font-bold text-zinc-900">
            {current.revenueCents > 0 ? formatBRL(current.revenueCents / 100) : '—'}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            {current.salesCount} {current.salesCount === 1 ? 'venda' : 'vendas'} no período
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
            {down ? (
              <TrendingDown className="h-3.5 w-3.5 text-rose-600" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5 text-zinc-400" />
            )}
            Receita nos 30 dias anteriores
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xl font-bold text-zinc-900">
            {!previous ? (
              <span className="text-zinc-400">— sem base no período anterior</span>
            ) : previous.revenueCents > 0 ? (
              formatBRL(previous.revenueCents / 100)
            ) : (
              '—'
            )}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            {!previous ? (
              'Nenhuma venda nos 30 dias anteriores'
            ) : (
              <>
                {previous.salesCount} {previous.salesCount === 1 ? 'venda' : 'vendas'} ·{' '}
                {pct === null ? (
                  'sem variação calculável'
                ) : (
                  <span
                    className={
                      up
                        ? 'text-emerald-600 font-semibold'
                        : down
                          ? 'text-rose-600 font-semibold'
                          : ''
                    }
                  >
                    {up ? '▲' : down ? '▼' : '→'} {Math.abs(pct)}% vs. anteriores
                  </span>
                )}
              </>
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
