import { useEffect, useMemo, useState } from 'react'
import {
  Download,
  Loader2,
  Users,
  Target,
  Filter,
  TrendingUp,
  ArrowDownRight,
  ArrowUpRight,
  SearchX,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import LeadsWeeklyChart from '@/components/reports/LeadsWeeklyChart'
import LeadChannelResponseCard from '@/components/reports/LeadChannelResponseCard'
import { SalesFunnelChart } from './SalesFunnelChart'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAuth } from '@/contexts/AuthContext'
import { getLeads, CRM_STATUS_LABELS, CRM_SOURCE_LABELS } from '@/services/crm'
import { CrmLead, CrmLeadSource, CrmLeadStatus } from '@/types'

/**
 * Aba "Leads" em /relatorios — performance de leads com dado real do banco:
 * comparativo de período (30d vs 30 anteriores), filtros por período/origem/
 * status, funil por status, taxa de conversão (ganhos ÷ total), leads por
 * origem e exportação CSV com BOM (padrão dos outros CSVs da página).
 * "—" quando não há base — nunca zero disfarçado.
 */

const BOM = '\uFEFF'

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const s = String(value)
  if (/[",;\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

const statusLabelOf = (status: CrmLeadStatus): string =>
  (CRM_STATUS_LABELS as Record<string, { label: string }>)[status]?.label || status

const sourceLabelOf = (source?: CrmLeadSource): string =>
  source ? (CRM_SOURCE_LABELS as Record<string, string>)[source] || source : 'Outro Canal'

/** Ordem real do funil de vendas (mesma de CRM_STATUS_LABELS). */
const FUNNEL_ORDER: CrmLeadStatus[] = [
  'novo',
  'contato_feito',
  'qualificado',
  'proposta',
  'proposta_enviada',
  'negociacao',
  'ganho',
  'perdido',
]

const PERIOD_OPTIONS = [7, 30, 90] as const
type PeriodDays = (typeof PERIOD_OPTIONS)[number] | 'all'

const DAY_MS = 24 * 60 * 60 * 1000

interface WindowBounds {
  startMs: number
  endMs: number
  hasBounds: boolean
  label: string
}

/** Janela [startMs, endMs] relativa a "agora". Sem limite quando "tudo". */
function windowBounds(days: number | 'all', offsetWindows = 0): WindowBounds {
  if (days === 'all') {
    return { startMs: 0, endMs: Number.MAX_SAFE_INTEGER, hasBounds: false, label: 'todo o período' }
  }
  const endMs = Date.now() - offsetWindows * days * DAY_MS
  const startMs = endMs - days * DAY_MS
  return {
    startMs,
    endMs,
    hasBounds: true,
    label: offsetWindows === 0 ? `últimos ${days} dias` : `${days} dias anteriores`,
  }
}

function inWindow(iso: string | undefined, w: WindowBounds): boolean {
  if (!w.hasBounds) return true
  if (!iso) return false
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return false
  return t > w.startMs && t <= w.endMs
}

/** Variação % entre atual e anterior. null = sem base no período anterior. */
function variationPercent(current: number, previous: number | null): number | null {
  if (previous === null || previous <= 0) return null
  return ((current - previous) / previous) * 100
}

function VariationBadge({ vp }: { vp: number | null }) {
  if (vp === null) {
    return <span className="text-[10px] text-zinc-400">— sem base no período anterior</span>
  }
  const up = vp > 0
  const flat = vp === 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-bold tabular-nums ${
        flat ? 'text-zinc-400' : up ? 'text-emerald-600' : 'text-rose-500'
      }`}
    >
      {flat ? '—' : up ? '▲' : '▼'} {Math.abs(vp).toFixed(1)}%
    </span>
  )
}

export function exportLeadsPerformanceToCSV(leads: CrmLead[]): void {
  const lines = ['"RELATORIO DE PERFORMANCE DE LEADS - CTLABS SOCIAL"']
  lines.push(`"Gerado em: ${new Date().toLocaleString('pt-BR')}"`)
  lines.push(`"Total de leads: ${leads.length}"`)
  const won = leads.filter((l) => l.status === 'ganho').length
  lines.push(
    `"Taxa de conversao: ${leads.length ? ((won / leads.length) * 100).toFixed(1) : '—'}%"`,
  )
  lines.push('')
  lines.push(
    ['NOME', 'E-MAIL', 'TELEFONE', 'ORIGEM', 'STATUS', 'ULTIMO CONTATO', 'CRIADO EM', 'NOTAS']
      .map(csvEscape)
      .join(';'),
  )
  for (const lead of leads) {
    lines.push(
      [
        lead.name,
        lead.email || '—',
        lead.phone || '—',
        sourceLabelOf(lead.source),
        statusLabelOf(lead.status),
        lead.last_contact_date ? new Date(lead.last_contact_date).toLocaleDateString('pt-BR') : '—',
        new Date(lead.created).toLocaleDateString('pt-BR'),
        lead.notes || '',
      ]
        .map(csvEscape)
        .join(';'),
    )
  }
  const blob = new Blob([BOM + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `performance-leads-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export default function LeadsTab() {
  const { user } = useAuth()
  const [leads, setLeads] = useState<CrmLead[]>([])
  const [loading, setLoading] = useState(false)

  // Filtros: período (janela atual) + origem + status.
  const [period, setPeriod] = useState<PeriodDays>(30)
  const [sourceFilter, setSourceFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    setLoading(true)
    getLeads()
      .then((rows) => {
        if (!cancelled) setLeads(rows)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  // Origens e status que realmente existem nos dados (para os <Select>).
  const availableSources = useMemo(() => {
    const set = new Set<CrmLeadSource>()
    for (const l of leads) if (l.source) set.add(l.source)
    return [...set]
  }, [leads])

  const filtered = useMemo(() => {
    const w = windowBounds(period)
    return leads.filter((l) => {
      if (!inWindow(l.created, w)) return false
      if (sourceFilter !== 'all' && (l.source || '') !== sourceFilter) return false
      if (statusFilter !== 'all' && l.status !== statusFilter) return false
      return true
    })
  }, [leads, period, sourceFilter, statusFilter])

  const hasActiveFilter = period !== 'all' || sourceFilter !== 'all' || statusFilter !== 'all'

  const funnel = useMemo(() => {
    const byStatus = new Map<CrmLeadStatus, number>()
    for (const lead of filtered) byStatus.set(lead.status, (byStatus.get(lead.status) || 0) + 1)
    const max = Math.max(1, ...byStatus.values())
    return FUNNEL_ORDER.map((status) => ({
      status,
      label: statusLabelOf(status),
      badgeClass:
        (CRM_STATUS_LABELS as Record<string, { badgeClass: string }>)[status]?.badgeClass || '',
      color: (CRM_STATUS_LABELS as Record<string, { color: string }>)[status]?.color || '#71717a',
      count: byStatus.get(status) || 0,
      pct: ((byStatus.get(status) || 0) / max) * 100,
    }))
  }, [filtered])

  const bySource = useMemo(() => {
    const map = new Map<string, number>()
    for (const lead of filtered) {
      const key = sourceLabelOf(lead.source)
      map.set(key, (map.get(key) || 0) + 1)
    }
    const max = Math.max(1, ...map.values())
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({ label, count, pct: (count / max) * 100 }))
  }, [filtered])

  const total = filtered.length
  const won = filtered.filter((l) => l.status === 'ganho').length
  const lost = filtered.filter((l) => l.status === 'perdido').length
  const conversion = total > 0 ? (won / total) * 100 : null
  const activePipeline = total - won - lost

  // Comparativo: mesma janela do filtro deslocada um período para trás.
  // Com período "tudo" não há período anterior — comparação honestamente ausente.
  const comparison = useMemo(() => {
    if (period === 'all') return null
    const cur = windowBounds(period, 0)
    const prev = windowBounds(period, 1)
    const prevLeads = leads.filter((l) => inWindow(l.created, prev))
    const prevTotal = prevLeads.length
    const prevWon = prevLeads.filter((l) => l.status === 'ganho').length
    const prevConversion = prevTotal > 0 ? (prevWon / prevTotal) * 100 : null
    return {
      prev: prev,
      prevTotal,
      totalVar: variationPercent(total, prevTotal > 0 ? prevTotal : null),
      conversionVar: variationPercent(conversion ?? 0, prevConversion),
      cur,
    }
  }, [leads, period, total, conversion])

  const periodLabel = period === 'all' ? 'todo o período' : `últimos ${period} dias`

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10 text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  if (!leads.length) {
    return (
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
          <Users className="h-4 w-4 text-[#4d0cff]" />
          Performance de leads
        </h3>
        <div className="rounded-xl border border-dashed border-zinc-200 py-10 text-center text-sm text-zinc-500">
          Nenhum lead cadastrado no CRM ainda. Cadastre leads na página do CRM para ver o funil
          aqui.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
            <Users className="h-4 w-4 text-[#4d0cff]" />
            Performance de leads
          </h3>
          <p className="text-xs text-zinc-500">Funil, conversão e origem — dado real do seu CRM.</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => exportLeadsPerformanceToCSV(filtered)}
          disabled={!filtered.length}
        >
          <Download className="h-4 w-4" />
          CSV
        </Button>
      </div>

      {/* Filtros: período + origem + status */}
      <Card>
        <CardContent className="flex flex-col lg:flex-row lg:items-center gap-3 p-3">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-xs font-semibold text-zinc-500">
              <Filter className="h-3.5 w-3.5" /> Período:
            </span>
            <ToggleGroup
              type="single"
              value={String(period)}
              onValueChange={(v) => {
                if (!v) return
                setPeriod(v === 'all' ? 'all' : (Number(v) as PeriodDays))
              }}
              className="gap-1"
            >
              {PERIOD_OPTIONS.map((d) => (
                <ToggleGroupItem key={d} value={String(d)} className="h-7 px-2.5 text-xs">
                  {d}d
                </ToggleGroupItem>
              ))}
              <ToggleGroupItem value="all" className="h-7 px-2.5 text-xs">
                Tudo
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-500">Origem:</span>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="h-7 w-[170px] text-xs">
                <SelectValue placeholder="Todas as origens" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as origens</SelectItem>
                {availableSources.map((s) => (
                  <SelectItem key={s} value={s}>
                    {sourceLabelOf(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-500">Status:</span>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-7 w-[170px] text-xs">
                <SelectValue placeholder="Todos os status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                {FUNNEL_ORDER.map((s) => (
                  <SelectItem key={s} value={s}>
                    {statusLabelOf(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilter && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-zinc-500"
              onClick={() => {
                setPeriod('all')
                setSourceFilter('all')
                setStatusFilter('all')
              }}
            >
              Limpar filtros
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Estado "nenhum resultado" com filtro ativo (diferente de "sem leads") */}
      {!filtered.length ? (
        <div className="rounded-xl border border-dashed border-zinc-200 py-10 text-center">
          <SearchX className="mx-auto h-6 w-6 text-zinc-300" />
          <p className="mt-2 text-sm font-semibold text-zinc-600">
            Nenhum lead com os filtros escolhidos
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Ajuste o período, a origem ou o status para ver resultados.
          </p>
        </div>
      ) : (
        <>
          {/* Cards de total/período com comparativo 30d vs 30 anteriores */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
                  <Users className="h-3.5 w-3.5" /> Total de leads
                </p>
                <p className="mt-1 text-2xl font-black tabular-nums text-zinc-900">{total}</p>
                <div className="mt-1">
                  {comparison ? (
                    <div className="flex items-center gap-1">
                      <VariationBadge vp={comparison.totalVar} />
                      <span className="text-[10px] text-zinc-400">vs. {comparison.prev.label}</span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-zinc-400">
                      — sem base de comparação (período "Tudo")
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
                  <Target className="h-3.5 w-3.5 text-emerald-600" /> Taxa de conversão
                </p>
                <p className="mt-1 text-2xl font-black tabular-nums text-emerald-600">
                  {conversion === null ? '—' : `${conversion.toFixed(1)}%`}
                </p>
                <div className="mt-1">
                  {comparison ? (
                    <div className="flex items-center gap-1">
                      <VariationBadge vp={comparison.conversionVar} />
                      <span className="text-[10px] text-zinc-400">vs. {comparison.prev.label}</span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-zinc-400">
                      — sem base de comparação (período "Tudo")
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-400">
                  {won} ganho(s) ÷ {total} leads
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
                  <TrendingUp className="h-3.5 w-3.5 text-blue-600" /> Em negociação
                </p>
                <p className="mt-1 text-2xl font-black tabular-nums text-blue-600">
                  {activePipeline}
                </p>
                <p className="text-[10px] text-zinc-400">fora de ganho/perdido</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
                  <Filter className="h-3.5 w-3.5 text-rose-500" /> Perdidos
                </p>
                <p className="mt-1 text-2xl font-black tabular-nums text-rose-500">{lost}</p>
                <p className="text-[10px] text-zinc-400">{periodLabel}</p>
              </CardContent>
            </Card>
          </div>

          {/* Funil de vendas VISUAL — degrau com conversão entre etapas (dados reais) */}
          <SalesFunnelChart leads={filtered} periodLabel={periodLabel} />

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Funil por status */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  Funil de leads por status{' '}
                  <span className="text-[10px] font-normal text-zinc-400">({periodLabel})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {funnel.map((row) => (
                  <div key={row.status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-700">{row.label}</span>
                      <span className="font-bold tabular-nums text-zinc-900">{row.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Leads por origem */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Leads por origem</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {bySource.map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-700">{row.label}</span>
                      <span className="font-bold tabular-nums text-zinc-900">
                        {row.count}
                        <span className="ml-1.5 text-[10px] font-medium text-zinc-400">
                          {((row.count / total) * 100).toFixed(0)}%
                        </span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-[#4d0cff] transition-all"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
          {/* Recurso: gráfico de leads por semana (respeita os filtros da aba) */}
          <LeadsWeeklyChart leads={filtered} />

          {/* Recurso: contato por canal — envios reais do log; taxa em "—" */}
          <LeadChannelResponseCard />
        </>
      )}
    </div>
  )
}
