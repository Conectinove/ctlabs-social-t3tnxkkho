import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/contexts/AuthContext'
import { Mail, MousePointerClick, Download, Plug, AlertTriangle } from 'lucide-react'
import { listEmailSendLogs, EmailSendLogRecord } from '@/services/engagementTracking'
import {
  getGoogleAdsAccountStatus,
  fetchGoogleAdsCampaigns,
  GoogleAdsRemoteCampaign,
  getMetaAdsAccountStatus,
  fetchMetaAdsCampaigns,
  MetaAdsRemoteCampaign,
} from '@/services/ads'

const CHANNEL_LABEL: Record<string, string> = {
  gmail: 'Gmail',
  outlook: 'Outlook',
}

function formatDateTime(iso: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function escapeCSV(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[";\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

function downloadCSV(filename: string, lines: string[]) {
  const csv = '\uFEFF' + lines.join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

interface AdClickRow {
  platform: 'google' | 'meta'
  campaign: string
  clicks: number
}

interface AdLoadState {
  loading: boolean
  connected: boolean
  rows: AdClickRow[]
  failed: boolean
}

export function ClicksEmailsTab() {
  const { user } = useAuth()
  const [loadingEmails, setLoadingEmails] = useState(true)
  const [emailLogs, setEmailLogs] = useState<EmailSendLogRecord[]>([])
  const [google, setGoogle] = useState<AdLoadState>({
    loading: true,
    connected: false,
    rows: [],
    failed: false,
  })
  const [meta, setMeta] = useState<AdLoadState>({
    loading: true,
    connected: false,
    rows: [],
    failed: false,
  })

  useEffect(() => {
    let cancelled = false

    async function loadEmails() {
      if (!user?.id) {
        setLoadingEmails(false)
        return
      }
      try {
        const logs = await listEmailSendLogs()
        if (!cancelled) setEmailLogs(logs)
      } catch (err) {
        console.warn('Erro ao carregar log de e-mails:', err)
      } finally {
        if (!cancelled) setLoadingEmails(false)
      }
    }

    async function loadPlatform(platform: 'google' | 'meta', setter: (s: AdLoadState) => void) {
      try {
        const status =
          platform === 'google'
            ? await getGoogleAdsAccountStatus()
            : await getMetaAdsAccountStatus()
        const connected = Boolean(status?.connected)
        if (!connected) {
          setter({ loading: false, connected: false, rows: [], failed: false })
          return
        }
        // fetchGoogleAdsCampaigns / fetchMetaAdsCampaigns retornam { campaigns, error? }
        const result =
          platform === 'google' ? await fetchGoogleAdsCampaigns() : await fetchMetaAdsCampaigns()
        const campaigns = (result?.campaigns || []) as (
          | GoogleAdsRemoteCampaign
          | MetaAdsRemoteCampaign
        )[]
        const rows: AdClickRow[] = campaigns
          .map((c) => ({
            platform,
            campaign: c.name || '—',
            clicks: Number(c.clicks ?? 0),
          }))
          .filter((r) => Number.isFinite(r.clicks))
        setter({
          loading: false,
          connected: true,
          rows,
          failed: Boolean(result?.error) && rows.length === 0,
        })
      } catch (err) {
        console.warn(`Erro ao carregar cliques (${platform} ads):`, err)
        setter({ loading: false, connected: false, rows: [], failed: true })
      }
    }

    loadEmails()
    loadPlatform('google', (s) => !cancelled && setGoogle(s))
    loadPlatform('meta', (s) => !cancelled && setMeta(s))

    return () => {
      cancelled = true
    }
  }, [user?.id])

  const handleExportCSV = () => {
    const lines: string[] = []
    lines.push('Relatorio de cliques e e-mails - Ctlabs Social')
    lines.push(`Gerado em;${new Date().toLocaleString('pt-BR')}`)
    lines.push('')
    lines.push('Log de e-mails a leads')
    lines.push('Destinatario;Assunto;Canal;Lead;Data')
    if (emailLogs.length === 0) {
      lines.push('(sem registros);;; ;')
    } else {
      for (const l of emailLogs) {
        lines.push(
          [
            l.recipient || '—',
            l.subject || '—',
            CHANNEL_LABEL[l.channel] || l.channel || '—',
            l.expand?.lead?.name || l.expand?.lead?.email || '—',
            formatDateTime(l.created),
          ]
            .map(escapeCSV)
            .join(';'),
        )
      }
    }
    lines.push('')
    lines.push('Cliques de campanhas')
    lines.push('Plataforma;Campanha;Cliques')
    const adRows = [...google.rows, ...meta.rows]
    if (adRows.length === 0) {
      lines.push('(sem dados);;—')
    } else {
      for (const r of adRows) {
        lines.push(
          [r.platform === 'google' ? 'Google Ads' : 'Meta Ads', r.campaign, r.clicks]
            .map(escapeCSV)
            .join(';'),
        )
      }
    }
    downloadCSV('relatorio-cliques-emails.csv', lines)
  }

  const loadingAny = loadingEmails || google.loading || meta.loading
  if (loadingAny) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  const adRows = [...google.rows, ...meta.rows]
  const adsConnected = google.connected || meta.connected
  const adsFailed = google.failed || meta.failed

  return (
    <div className="space-y-4">
      {/* ===== Log de e-mails a leads ===== */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Mail className="w-4 h-4 text-primary" /> E-mails enviados a leads ({emailLogs.length})
          </CardTitle>
          <CardDescription className="text-[11px]">
            Registro real de cada envio feito pelo diálogo "Enviar e-mail" do CRM (Gmail ou
            Outlook).
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          {emailLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              Nenhum e-mail registrado ainda. Envie um e-mail a um lead no CRM (aba CRM → "Enviar
              e-mail") e ele aparecerá aqui.
            </p>
          ) : (
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="w-full min-w-[560px] text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-3 font-semibold">Destinatário</th>
                    <th className="py-2 pr-3 font-semibold">Assunto</th>
                    <th className="py-2 pr-3 font-semibold">Canal</th>
                    <th className="py-2 pr-3 font-semibold">Lead</th>
                    <th className="py-2 font-semibold">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {emailLogs.map((l) => (
                    <tr key={l.id} className="align-top">
                      <td className="py-2 pr-3 font-medium text-foreground break-all">
                        {l.recipient || '—'}
                      </td>
                      <td className="py-2 pr-3 text-foreground/90 max-w-[220px] truncate">
                        {l.subject || '—'}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge variant="secondary" className="text-[10px]">
                          {CHANNEL_LABEL[l.channel] || l.channel || '—'}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {l.expand?.lead?.name || l.expand?.lead?.email || '—'}
                      </td>
                      <td className="py-2 text-muted-foreground whitespace-nowrap">
                        {formatDateTime(l.created)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ===== Cliques das campanhas ===== */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <MousePointerClick className="w-4 h-4 text-emerald-600" /> Cliques das campanhas
          </CardTitle>
          <CardDescription className="text-[11px]">
            Cliques reais reportados pelas plataformas de anúncio (Google Ads e Meta Ads).
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          {adsFailed && (
            <p className="text-xs text-amber-700 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> Não foi possível consultar as plataformas
              agora. Tente novamente mais tarde.
            </p>
          )}
          {!adsConnected && !adsFailed ? (
            <div className="py-6 text-center">
              <Plug className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="font-semibold text-sm text-foreground">Nenhuma conta conectada</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Conecte sua conta do Google Ads ou Meta Ads na página de Anúncios para ver os
                cliques das suas campanhas aqui.
              </p>
            </div>
          ) : adRows.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">—</p>
          ) : (
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="w-full min-w-[420px] text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-3 font-semibold">Plataforma</th>
                    <th className="py-2 pr-3 font-semibold">Campanha</th>
                    <th className="py-2 font-semibold">Cliques</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {adRows.map((r, i) => (
                    <tr key={`${r.platform}-${i}`}>
                      <td className="py-2 pr-3">
                        <Badge variant="outline" className="text-[10px]">
                          {r.platform === 'google' ? 'Google Ads' : 'Meta Ads'}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 font-medium text-foreground max-w-[260px] truncate">
                        {r.campaign}
                      </td>
                      <td className="py-2 font-bold text-foreground">
                        {r.clicks > 0 ? r.clicks.toLocaleString('pt-BR') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-2 text-xs h-8">
          <Download className="w-3.5 h-3.5" />
          Exportar cliques &amp; e-mails em CSV
        </Button>
      </div>
    </div>
  )
}

export default ClicksEmailsTab
