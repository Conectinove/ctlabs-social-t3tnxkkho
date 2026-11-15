import { useEffect, useState } from 'react'
import { Megaphone, Sparkles, Loader2, BarChart3 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, execute } from '@/lib/skipConnectors'

export interface DataSourceSectionProps {
  toolkit: 'google_analytics' | 'mailchimp'
  title: string
  description: string
}

interface DataRow {
  label: string
  value: string
}

interface DataSourceState {
  connected: boolean
  loading: boolean
  error: string | null
  rows: DataRow[]
  footnote: string | null
}

const INITIAL_STATE: DataSourceState = {
  connected: false,
  loading: false,
  error: null,
  rows: [],
  footnote: null,
}

function formatInt(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(n)
}

/**
 * Carrega dados REAIS de Google Analytics (sessões/usuários últimos 28 dias)
 * ou Mailchimp (listas, membros, campanhas recentes) via conector do usuário.
 * Nunca inventa números: sem conexão ou em erro, mostra o convite/aviso.
 */
export function DataSourceSection({ toolkit, title, description }: DataSourceSectionProps) {
  const [state, setState] = useState<DataSourceState>(INITIAL_STATE)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setState((s) => ({ ...s, loading: true, error: null, rows: [], footnote: null }))
      try {
        const connectors = await listConnectors()
        if (cancelled) return
        const conn = connectors.find((c) => c.toolkit === toolkit)
        if (!conn || conn.status !== 'connected') {
          setState({ ...INITIAL_STATE, connected: false })
          return
        }
        if (toolkit === 'google_analytics') {
          await loadGoogleAnalytics(cancelled)
        } else {
          await loadMailchimp(cancelled)
        }
      } catch (err) {
        if (cancelled) return
        setState({
          ...INITIAL_STATE,
          connected: true,
          error:
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os dados da fonte agora.',
        })
      }
    }

    async function loadGoogleAnalytics(cancelled: boolean) {
      // 1) Descobre a propriedade padrão do usuário
      const accRes = await execute('GOOGLEANALYTICS_LIST_ACCOUNT_SUMMARIES', { pageSize: 10 })
      if (cancelled) return
      const accData = (accRes.successful && accRes.data) || accRes
      const accounts =
        (accData as any)?.accountSummaries || (accData as any)?.data?.accountSummaries || []
      const firstAccount = Array.isArray(accounts) ? accounts[0] : undefined
      const firstProp =
        firstAccount?.propertySummaries?.[0]?.property || firstAccount?.property || null
      if (!firstProp) {
        setState({
          ...INITIAL_STATE,
          connected: true,
          error:
            'Nenhuma propriedade do Google Analytics encontrada na sua conta para exibir aqui.',
        })
        return
      }
      // 2) Relatório real de sessões/usuários dos últimos 28 dias
      const endDate = new Date().toISOString().slice(0, 10)
      const startDate = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const reportRes = await execute('GOOGLEANALYTICS_RUN_REPORT', {
        property: firstProp,
        dateRanges: [{ startDate, endDate }],
        metrics: [{ name: 'sessions' }, { name: 'totalUsers' }, { name: 'screenPageViews' }],
      })
      if (cancelled) return
      const repData = (reportRes.successful && reportRes.data) || reportRes
      const rep = (repData as any)?.reports?.[0] || (repData as any)?.data?.reports?.[0]
      const row = rep?.rows?.[0]?.metricValues
      if (!row) {
        setState({
          ...INITIAL_STATE,
          connected: true,
          rows: [],
          footnote:
            'Conectado, mas a propriedade ainda não retornou dados para os últimos 28 dias.',
        })
        return
      }
      setState({
        ...INITIAL_STATE,
        connected: true,
        rows: [
          { label: 'Sessões (28 dias)', value: formatInt(Number(row[0]?.value || 0)) },
          { label: 'Usuários totais (28 dias)', value: formatInt(Number(row[1]?.value || 0)) },
          { label: 'Visualizações de página', value: formatInt(Number(row[2]?.value || 0)) },
        ],
        footnote: `Fonte: Google Analytics Data API — propriedade ${firstProp.replace('properties/', '')}. Últimos 28 dias.`,
      })
    }

    async function loadMailchimp(cancelled: boolean) {
      const listsRes = await execute('MAILCHIMP_LIST_ALL_LISTS', { count: 10 })
      if (cancelled) return
      const listsData = (listsRes.successful && listsRes.data) || listsRes
      const lists = (listsData as any)?.lists || (listsData as any)?.data?.lists || []
      if (!Array.isArray(lists) || lists.length === 0) {
        setState({
          ...INITIAL_STATE,
          connected: true,
          error: 'Conectado ao Mailchimp, mas nenhuma lista de contatos foi encontrada.',
        })
        return
      }
      const rows: DataRow[] = []
      let recentCampaignsCount = 0
      try {
        const campRes = await execute('MAILCHIMP_LIST_ALL_RECENT_CAMPAIGNS', { count: 10 })
        if (cancelled) return
        const campData = (campRes.successful && campRes.data) || campRes
        const camps = (campData as any)?.campaigns || (campData as any)?.data?.campaigns || []
        recentCampaignsCount = Array.isArray(camps) ? camps.length : 0
      } catch {
        recentCampaignsCount = 0
      }
      for (const l of lists.slice(0, 3)) {
        rows.push({
          label: l.name || 'Lista sem nome',
          value: `${formatInt(Number(l.stats?.member_count || l.member_count || 0))} membros`,
        })
      }
      setState({
        ...INITIAL_STATE,
        connected: true,
        rows,
        footnote: `Fonte: Mailchimp Marketing API — ${lists.length} lista(s) e ${recentCampaignsCount} campanha(s) recente(s) carregadas.`,
      })
    }

    load()
    return () => {
      cancelled = true
    }
  }, [toolkit, refreshKey])

  const reload = () => setRefreshKey((k) => k + 1)

  return (
    <Card className="border-zinc-200 dark:border-zinc-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-black text-zinc-900 dark:text-white">
          {toolkit === 'google_analytics' ? (
            <BarChart3 className="h-4 w-4 text-amber-500" aria-hidden />
          ) : (
            <Megaphone className="h-4 w-4 text-amber-500" aria-hidden />
          )}
          {title}
        </CardTitle>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{description}</p>
      </CardHeader>
      <CardContent>
        {state.loading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-3/4" />
          </div>
        ) : !state.connected ? (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p className="mb-3 text-xs text-zinc-600 dark:text-zinc-300">
              Nenhuma conta conectada. Conecte sua conta para ver dados reais — números inventados
              não aparecem aqui.
            </p>
            <ConnectorButton
              toolkit={toolkit}
              name={toolkit === 'google_analytics' ? 'Google Analytics' : 'Mailchimp'}
            />
            <div className="mt-3">
              <Button variant="ghost" size="sm" className="text-xs" onClick={reload}>
                Já conectei — atualizar
              </Button>
            </div>
          </div>
        ) : state.error ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            {state.error}
          </div>
        ) : state.rows.length > 0 ? (
          <div className="space-y-2">
            {state.rows.map((r) => (
              <div
                key={r.label}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-xs dark:border-zinc-800"
              >
                <span className="font-medium text-zinc-700 dark:text-zinc-300">{r.label}</span>
                <span className="font-black text-zinc-900 dark:text-white">{r.value}</span>
              </div>
            ))}
            {state.footnote && <p className="text-[10px] text-zinc-400">{state.footnote}</p>}
          </div>
        ) : (
          <div className="rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            {state.footnote || 'Sem dados disponíveis desta fonte para exibir agora.'}
          </div>
        )}
        {state.connected && !state.loading && !state.error && (
          <div className="mt-3 flex items-center justify-between">
            <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-300">
              dados reais via conector
            </Badge>
            <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={reload}>
              <Sparkles className="h-3 w-3" aria-hidden /> Atualizar
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default DataSourceSection
