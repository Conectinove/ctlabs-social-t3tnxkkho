import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plug, RefreshCw, Send, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { useToast } from '@/hooks/use-toast'
import { getLeads } from '@/services/crm'
import {
  CRM_PLATFORMS,
  CrmPlatformId,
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
  error_message: string
  created: string
}

const PLATFORM_LOG_LABEL: Record<string, string> = {
  hubspot: 'HubSpot',
  pipedrive: 'Pipedrive',
  zoho: 'Zoho CRM',
}

/** Seção "Integrações de CRM": conectar HubSpot/Pipedrive/Zoho e exportar leads */
export default function CrmIntegrationsSection() {
  const { toast } = useToast()
  const [connectorStates, setConnectorStates] = useState<Record<string, boolean>>({})
  const [syncLog, setSyncLog] = useState<SyncLogItem[]>([])
  const [exporting, setExporting] = useState<CrmPlatformId | null>(null)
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
