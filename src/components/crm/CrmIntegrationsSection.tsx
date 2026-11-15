import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plug,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { useToast } from '@/hooks/use-toast'
import { getLeads } from '@/services/crm'
import {
  CRM_IMPORT_TARGETS,
  CRM_PLATFORMS,
  CrmImportTargetId,
  CrmPlatformId,
  downloadLeadsForImport,
  exportLeadsToPlatform,
  listCrmSyncLog,
} from '@/services/crmIntegrations'
import { listConnectors } from '@/lib/skipConnectors'

interface SyncLogItem {
  id: string
  platform: string
  status: string
  leads_exported: number
  leads_total: number
  detail: string
  created: string
}

const CSV_TARGET_LOG_LABEL: Record<CrmImportTargetId, string> = {
  notion: 'Notion (CSV)',
  airtable: 'Airtable (CSV)',
  monday: 'Monday.com (CSV)',
  zendesk: 'Zendesk (CSV)',
}

const PLATFORM_LOG_LABEL: Record<string, string> = {
  hubspot: 'HubSpot',
  pipedrive: 'Pipedrive',
  zoho: 'Zoho CRM',
  ...CSV_TARGET_LOG_LABEL,
}

/** Seção "Integrações de CRM": conectar HubSpot/Pipedrive/Zoho e exportar leads */
export default function CrmIntegrationsSection() {
  const { toast } = useToast()
  const [connectorStates, setConnectorStates] = useState<Record<string, boolean>>({})
  const [syncLog, setSyncLog] = useState<SyncLogItem[]>([])
  const [exporting, setExporting] = useState<CrmPlatformId | CrmImportTargetId | null>(null)
  const [loadingLeads, setLoadingLeads] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const states = await listConnectors()
      const map: Record<string, boolean> = {}
      states.forEach((s) => {
        map[s.toolkit] = s.status === 'connected'
      })
      setConnectorStates(map)
    } catch {
      // sem conectores: cada card mostra o convite honesto
    }
    setSyncLog(await listCrmSyncLog())
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const handleExport = async (platform: CrmPlatformId) => {
    setLoadingLeads(true)
    let leads
    try {
      leads = await getLeads()
    } catch {
      leads = []
    }
    setLoadingLeads(false)
    if (!leads.length) {
      toast({
        title: 'Nenhum lead para exportar',
        description: 'Cadastre leads no CRM antes de exportar.',
      })
      return
    }
    setExporting(platform)
    const result = await exportLeadsToPlatform(platform, leads)
    setExporting(null)
    if (result.exported > 0) {
      toast({
        title: 'Leads exportados',
        description:
          `${result.exported} de ${leads.length} lead(s) enviados para ${PLATFORM_LOG_LABEL[platform]}` +
          (result.failed > 0 ? ` (${result.failed} falharam).` : '.'),
      })
    } else {
      toast({
        title: 'Falha na exportação',
        description: result.error || 'Não foi possível enviar os leads.',
        variant: 'destructive',
      })
    }
    refresh()
  }

  /** Exporta CSV de leads para importação manual (Notion/Airtable/Monday/Zendesk). */
  const handleDownloadImport = async (target: CrmImportTargetId) => {
    setLoadingLeads(true)
    let leads
    try {
      leads = await getLeads()
    } catch {
      leads = []
    }
    setLoadingLeads(false)
    if (!leads.length) {
      toast({
        title: 'Nenhum lead para exportar',
        description: 'Cadastre leads no CRM antes de exportar.',
      })
      return
    }
    setExporting(target)
    const count = await downloadLeadsForImport(target, leads)
    setExporting(null)
    if (count > 0) {
      toast({
        title: `CSV pronto para o ${CSV_TARGET_LOG_LABEL[target]}`,
        description: `${count} lead(s) no arquivo baixado. Siga o passo a passo do destino para importar.`,
      })
    } else {
      toast({
        title: 'Falha ao gerar o CSV',
        variant: 'destructive',
      })
    }
    refresh()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Plug className="h-4 w-4" /> Integrações de CRM
        </CardTitle>
        <CardDescription>
          Conecte suas contas de CRM e exporte seus leads do Ctlabs (nome, e-mail, telefone, origem,
          status e notas) para a plataforma escolhida.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Destinos de importação manual por CSV (sem conector no plano atual) */}
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 space-y-2.5">
          <div className="flex items-start gap-2">
            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
            <p className="text-[11px] leading-relaxed text-zinc-600">
              <span className="font-bold text-zinc-800">Importação manual (CSV):</span> baixa um
              arquivo pronto no formato de cada destino. Sem API automática — o passo a passo de
              importação é o indicado em cada card.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CRM_IMPORT_TARGETS.map((target) => (
              <div key={target.id} className="flex flex-col rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{target.name}</span>
                  <Badge
                    variant="outline"
                    className="bg-zinc-100 text-zinc-600 border-zinc-200 text-[10px]"
                  >
                    CSV
                  </Badge>
                </div>
                <p className="text-[11px] text-zinc-500 leading-snug flex-1">{target.hint}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={exporting !== null || loadingLeads}
                  onClick={() => handleDownloadImport(target.id)}
                >
                  {exporting === target.id ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gerando…
                    </>
                  ) : (
                    <>
                      <Download className="mr-2 h-4 w-4" /> Baixar CSV
                    </>
                  )}
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {CRM_PLATFORMS.map((platform) => {
            const connected = Boolean(connectorStates[platform.id])
            return (
              <div key={platform.id} className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm">{platform.name}</span>
                  {connected && (
                    <Badge
                      variant="outline"
                      className="bg-emerald-50 text-emerald-700 border-emerald-200"
                    >
                      Conectado
                    </Badge>
                  )}
                </div>
                <ConnectorButton toolkit={platform.id} name={platform.name} />
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={!connected || exporting !== null || loadingLeads}
                  onClick={() => handleExport(platform.id)}
                >
                  {exporting === platform.id ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Exportando…
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" /> Exportar leads
                    </>
                  )}
                </Button>
              </div>
            )
          })}
        </div>

        {syncLog.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Últimas exportações</h4>
              <Button size="sm" variant="ghost" onClick={refresh}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="space-y-1">
              {syncLog.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-2">
                    {log.status === 'erro' ? (
                      <XCircle className="h-3.5 w-3.5 text-rose-500" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    )}
                    {PLATFORM_LOG_LABEL[log.platform] || log.platform}
                  </span>
                  <span className="text-muted-foreground">
                    {log.leads_exported}/{log.leads_total} leads ·{' '}
                    {new Date(log.created).toLocaleString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
