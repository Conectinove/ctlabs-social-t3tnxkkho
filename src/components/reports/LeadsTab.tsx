import { useEffect, useMemo, useState } from 'react'
import { Download, Loader2, Users, Target, Filter, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { getLeads, CRM_STATUS_LABELS, CRM_SOURCE_LABELS } from '@/services/crm'
import { CrmLead, CrmLeadSource, CrmLeadStatus } from '@/types'

/**
 * Aba "Leads" em /relatorios — performance de leads com dado real do banco:
 * funil por status, taxa de conversão (ganhos ÷ total), leads por origem e
 * exportação CSV com BOM (padrão dos outros CSVs da página).
 * "—" quando não há base.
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

  const funnel = useMemo(() => {
    const byStatus = new Map<CrmLeadStatus, number>()
    for (const lead of leads) byStatus.set(lead.status, (byStatus.get(lead.status) || 0) + 1)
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
  }, [leads])

  const bySource = useMemo(() => {
    const map = new Map<string, number>()
    for (const lead of leads) {
      const key = sourceLabelOf(lead.source)
      map.set(key, (map.get(key) || 0) + 1)
    }
    const max = Math.max(1, ...map.values())
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({ label, count, pct: (count / max) * 100 }))
  }, [leads])

  const total = leads.length
  const won = leads.filter((l) => l.status === 'ganho').length
  const lost = leads.filter((l) => l.status === 'perdido').length
  const conversion = total > 0 ? (won / total) * 100 : null
  const activePipeline = total - won - lost

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10 text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  if (!total) {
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
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
            <Users className="h-4 w-4 text-[#4d0cff]" />
            Performance de leads
          </h3>
          <p className="text-xs text-zinc-500">Funil, conversão e origem — dado real do seu CRM.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => exportLeadsPerformanceToCSV(leads)}>
          <Download className="h-4 w-4" />
          CSV
        </Button>
      </div>

      {/* Cards de total/período */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
              <Users className="h-3.5 w-3.5" /> Total de leads
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-zinc-900">{total}</p>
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
            <p className="mt-1 text-2xl font-black tabular-nums text-blue-600">{activePipeline}</p>
            <p className="text-[10px] text-zinc-400">fora de ganho/perdido</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
              <Filter className="h-3.5 w-3.5 text-rose-500" /> Perdidos
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-rose-500">{lost}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Funil por status */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Funil de leads por status</CardTitle>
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
    </div>
  )
}
