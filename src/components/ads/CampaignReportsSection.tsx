import React, { useEffect, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { AdCampaign, AdReportSocialNetwork } from '@/types'
import {
  getCampaignReports,
  createCampaignReport,
  deleteCampaignReport,
  filterCampaignsForReport,
  exportCampaignReportToCSV,
  normalizeReportStringArray,
  CAMPAIGN_REPORT_METRICS,
  AdCampaignReportMetricKey,
  CampaignReportSocialColumn,
} from '@/services/ads'
import {
  BarChart3,
  Plus,
  Trash2,
  Download,
  FileText,
  Calendar,
  CheckSquare,
  Square,
  Loader2,
} from 'lucide-react'

interface CampaignReportsSectionProps {
  /** Campanhas locais cadastradas no Ctlabs Social */
  campaigns: AdCampaign[]
  /** Colunas das redes sociais (status de conexão + seguidores reais) */
  socialColumns: CampaignReportSocialColumn[]
  /** Seção "Fontes de dados" (Google Analytics + Mailchimp) embutida nos relatórios */
  dataSourceSection?: React.ReactNode
}

const inputClass =
  'w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:border-[#4d0cff] focus:outline-none'

/**
 * Seção de relatórios de campanha personalizados na página de Anúncios:
 * cria relatório por período/métricas/campanhas, salva com nome, lista os
 * salvos, reabre e exporta CSV com BOM UTF-8 (incluindo colunas sociais).
 */
export function CampaignReportsSection({
  campaigns,
  socialColumns,
  dataSourceSection,
}: CampaignReportsSectionProps) {
  const { toast } = useToast()

  const [reports, setReports] = useState<AdReportRecord[]>([])
  const [loadingReports, setLoadingReports] = useState(true)
  const [creating, setCreating] = useState(false)
  const [exportingId, setExportingId] = useState<string | null>(null)

  // Formulário
  const [name, setName] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [metrics, setMetrics] = useState<AdCampaignReportMetricKey[]>([
    'spend',
    'impressions',
    'clicks',
  ])
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  useEffect(() => {
    loadReports()
  }, [])

  const loadReports = async () => {
    setLoadingReports(true)
    const list = await getCampaignReports()
    setReports(list)
    setLoadingReports(false)
  }

  const toggleMetric = (key: AdCampaignReportMetricKey) => {
    setMetrics((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }

  const toggleCampaign = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]))
  }

  const handleCreate = async () => {
    if (!name.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Dê um nome ao relatório para salvá-lo.',
        variant: 'destructive',
      })
      return
    }
    if (metrics.length === 0) {
      toast({
        title: 'Selecione ao menos uma métrica',
        variant: 'destructive',
      })
      return
    }

    setCreating(true)
    try {
      await createCampaignReport({
        name: name.trim(),
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        metrics,
        campaign_ids: selectedIds,
      })
      toast({
        title: 'Relatório salvo!',
        description: `"${name.trim()}" está disponível na lista de relatórios salvos.`,
      })
      setName('')
      setDateFrom('')
      setDateTo('')
      setMetrics(['spend', 'impressions', 'clicks'])
      setSelectedIds([])
      loadReports()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar relatório',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: string, reportName: string) => {
    if (!window.confirm(`Excluir o relatório "${reportName}"?`)) return
    const ok = await deleteCampaignReport(id)
    if (ok) {
      toast({ title: 'Relatório excluído', description: `"${reportName}" removido.` })
      loadReports()
    } else {
      toast({ title: 'Erro ao excluir relatório', variant: 'destructive' })
    }
  }

  const handleExport = async (report: AdReportRecord) => {
    setExportingId(report.id)
    try {
      const rows = filterCampaignsForReport(campaigns, report)
      exportCampaignReportToCSV(
        {
          name: report.name,
          date_from: report.date_from || undefined,
          date_to: report.date_to || undefined,
          metrics: report.metrics,
        },
        rows,
        socialColumns,
        `relatorio-${report.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}`,
      )
      toast({
        title: 'Exportação iniciada',
        description: `${rows.length} campanha(s) exportadas com colunas das redes sociais.`,
      })
    } finally {
      setExportingId(null)
    }
  }

  const metricLabel = (key: string) =>
    CAMPAIGN_REPORT_METRICS.find((m) => m.key === key)?.label || key

  return (
    <Card className="border-zinc-200 shadow-2xs" id="relatorios-campanha">
      <CardHeader className="pb-3 border-b border-zinc-100 flex flex-row items-center justify-between">
        <div className="space-y-0.5">
          <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
            <span>Relatórios de Campanha Personalizados</span>
          </CardTitle>
          <p className="text-xs text-zinc-500">
            Escolha período, métricas e campanhas; salve com nome, reabra e exporte em CSV com as
            redes sociais
          </p>
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-5">
        {/* Fontes de dados reais (Google Analytics + Mailchimp) via conector */}
        {dataSourceSection}

        {/* Formulário de criação */}
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1 space-y-1">
              <label htmlFor="report-name" className="text-[11px] font-bold text-zinc-600">
                Nome do relatório
              </label>
              <input
                id="report-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Vendas de Novembro"
                className={inputClass}
                maxLength={80}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="report-from" className="text-[11px] font-bold text-zinc-600">
                De
              </label>
              <input
                id="report-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="report-to" className="text-[11px] font-bold text-zinc-600">
                Até
              </label>
              <input
                id="report-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-zinc-600">Métricas</span>
            <div className="flex flex-wrap gap-1.5">
              {CAMPAIGN_REPORT_METRICS.map((m) => {
                const active = metrics.includes(m.key)
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => toggleMetric(m.key)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'border-[#4d0cff] bg-[#4d0cff] text-white'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-[#4d0cff]/40'
                    }`}
                  >
                    {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3" />}
                    {m.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-zinc-600">
              Campanhas {selectedIds.length === 0 && '(vazio = todas)'}
            </span>
            {campaigns.length === 0 ? (
              <p className="text-[11px] text-zinc-400">
                Nenhuma campanha cadastrada ainda — o relatório cobrirá as campanhas futuras.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {campaigns.map((c) => {
                  const active = selectedIds.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCampaign(c.id)}
                      aria-pressed={active}
                      className={`inline-flex max-w-[220px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-emerald-400'
                      }`}
                    >
                      {active ? (
                        <CheckSquare className="h-3 w-3 shrink-0" />
                      ) : (
                        <Square className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate">{c.name}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <Button
            onClick={handleCreate}
            disabled={creating}
            className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white text-xs font-bold gap-1.5 w-full sm:w-auto"
            aria-label="Salvar relatório"
          >
            {creating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Salvar Relatório
          </Button>
        </div>

        {/* Lista de relatórios salvos */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold text-zinc-600 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-zinc-400" />
            Relatórios salvos
          </span>

          {loadingReports ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : reports.length === 0 ? (
            <div className="py-6 text-center space-y-1">
              <Calendar className="h-7 w-7 mx-auto text-zinc-300" />
              <p className="text-xs font-medium text-zinc-500">
                Nenhum relatório salvo ainda. Crie o primeiro acima.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
              {reports.map((r) => {
                const savedMetrics = normalizeReportStringArray(r.metrics)
                return (
                  <div
                    key={r.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-zinc-900">{r.name}</span>
                        <Badge variant="outline" className="text-[10px] border-zinc-200">
                          {normalizeReportStringArray(r.campaign_ids).length === 0
                            ? 'Todas as campanhas'
                            : `${normalizeReportStringArray(r.campaign_ids).length} campanha(s)`}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-zinc-500 flex items-center gap-1 flex-wrap">
                        <Calendar className="h-3 w-3 shrink-0" />
                        {r.date_from ? new Date(r.date_from).toLocaleDateString('pt-BR') : 'Início'}
                        {' → '}
                        {r.date_to ? new Date(r.date_to).toLocaleDateString('pt-BR') : 'Hoje'}
                        <span className="text-zinc-300">·</span>
                        {savedMetrics.map(metricLabel).join(', ') || 'Sem métricas'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleExport(r)}
                        disabled={exportingId === r.id}
                        className="h-8 text-[11px] font-bold gap-1"
                        aria-label={`Exportar relatório ${r.name} em CSV`}
                      >
                        {exportingId === r.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        CSV
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(r.id, r.name)}
                        className="h-8 w-8 p-0 text-zinc-400 hover:text-rose-600"
                        aria-label={`Excluir relatório ${r.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Colunas sociais incluídas nos CSVs */}
        <div className="rounded-xl border border-zinc-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold text-zinc-700">Colunas sociais nos CSVs</p>
            <p className="text-[11px] text-zinc-500">
              Cada exportação traz colunas de Facebook, Instagram e LinkedIn — seguidores reais das
              contas conectadas, "nao conectado" nas demais.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {socialColumns.map((s) => (
              <Badge
                key={s.key}
                variant="outline"
                className={`text-[10px] font-bold ${
                  s.connected
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-zinc-200 text-zinc-400'
                }`}
              >
                {s.label}: {s.connected ? s.detail || 'conectado' : 'conectar'}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/** O tipo vem de services/ads.ts; repetido aqui apenas para o export nomeado local. */
type AdReportRecord = Awaited<ReturnType<typeof getCampaignReports>>[number]

export type { AdReportRecord }
