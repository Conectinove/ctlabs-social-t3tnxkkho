import pb from '@/lib/pocketbase/client'
import {
  AdCampaign,
  AdCampaignPlatform,
  AdCampaignReport,
  AdCampaignStatus,
  AdReportSocialNetwork,
  Post,
} from '@/types'

export interface CreateCampaignInput {
  name: string
  platform: AdCampaignPlatform
  status?: AdCampaignStatus
  post?: string
  budget_cents?: number
  spent_cents?: number
  impressions?: number
  clicks?: number
  conversions?: number
  notes?: string
  start_date?: string
  end_date?: string
  external_id?: string
}

export interface UpdateCampaignInput {
  name?: string
  platform?: AdCampaignPlatform
  status?: AdCampaignStatus
  post?: string | null
  budget_cents?: number
  spent_cents?: number
  impressions?: number
  clicks?: number
  conversions?: number
  notes?: string
  start_date?: string
  end_date?: string
  external_id?: string
}

export interface GoogleAdsAccountStatus {
  connected: boolean
  customerIds?: string[]
  primaryCustomerId?: string
  errorMessage?: string
}

export interface GoogleAdsRemoteCampaign {
  id: string
  name: string
  status: string
  budgetCents: number
  spentCents: number
  impressions: number
  clicks: number
  conversions: number
  ctr: number
  costPerClickCents: number
}

export const CAMPAIGN_PLATFORM_LABELS: Record<
  AdCampaignPlatform,
  { label: string; color: string; badgeClass: string }
> = {
  google_ads: {
    label: 'Google Ads',
    color: '#4285F4',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  meta_ads: {
    label: 'Meta Ads',
    color: '#0866FF',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  instagram: {
    label: 'Instagram Ads',
    color: '#E1306C',
    badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
  },
  facebook: {
    label: 'Facebook Ads',
    color: '#1877F2',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  tiktok: {
    label: 'TikTok Ads',
    color: '#000000',
    badgeClass: 'bg-zinc-100 text-zinc-900 border-zinc-300',
  },
  ctlabs_interno: {
    label: 'Campanha Ctlabs',
    color: '#4d0cff',
    badgeClass: 'bg-violet-50 text-[#4d0cff] border-violet-200',
  },
  outro: {
    label: 'Outro Canal',
    color: '#6b7280',
    badgeClass: 'bg-gray-50 text-gray-700 border-gray-200',
  },
}

export const CAMPAIGN_STATUS_LABELS: Record<
  AdCampaignStatus,
  { label: string; badgeClass: string }
> = {
  ativo: { label: 'Ativa', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pausado: { label: 'Pausada', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  concluido: { label: 'Concluída', badgeClass: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
  rascunho: { label: 'Rascunho', badgeClass: 'bg-blue-50 text-blue-600 border-blue-200' },
}

/**
 * Verifica se a conta do Google Ads está conectada pelo usuário atual
 * e tenta listar os clientes acessíveis
 */
export async function getGoogleAdsAccountStatus(): Promise<GoogleAdsAccountStatus> {
  try {
    const { listConnectors, execute } = await import('@/lib/skipConnectors')
    const list = await listConnectors()
    const found = list.find((c) => c.toolkit === 'googleads')

    if (!found || found.status !== 'connected') {
      return { connected: false }
    }

    // Testa chamada real para obter contas acessíveis
    const res = await execute('GOOGLEADS_LIST_ACCESSIBLE_CUSTOMERS', {})
    if (!res.successful) {
      return {
        connected: true,
        errorMessage: res.error || 'Não foi possível listar as contas de cliente do Google Ads.',
      }
    }

    const data = res.data as any
    const rawCustomers: string[] =
      data?.resource_names || data?.resourceNames || (Array.isArray(data) ? data : [])

    const customerIds = rawCustomers
      .map((r) => (typeof r === 'string' ? r.replace('customers/', '').replace(/-/g, '') : ''))
      .filter(Boolean)

    return {
      connected: true,
      customerIds,
      primaryCustomerId: customerIds[0] || undefined,
    }
  } catch (err: any) {
    console.warn('Erro ao consultar status Google Ads:', err)
    return {
      connected: false,
      errorMessage: err?.message || 'Falha ao comunicar com Google Ads',
    }
  }
}

/**
 * Busca campanhas e métricas reais do Google Ads através da chamada GOOGLEADS_SEARCH_GAQL
 * Nunca inventa números: se vazio ou erro, retorna lista vazia ou lança erro honesto
 */
export async function fetchGoogleAdsCampaigns(
  customerId?: string,
): Promise<{ campaigns: GoogleAdsRemoteCampaign[]; error?: string }> {
  try {
    const { execute } = await import('@/lib/skipConnectors')
    const query =
      'SELECT campaign.id, campaign.name, campaign.status, metrics.impressions, metrics.clicks, metrics.ctr, metrics.conversions, metrics.cost_micros FROM campaign ORDER BY metrics.impressions DESC LIMIT 25'

    const args: { query: string; customer_id?: string } = { query }
    if (customerId) args.customer_id = customerId

    const res = await execute('GOOGLEADS_SEARCH_GAQL', args)

    if (!res.successful) {
      return {
        campaigns: [],
        error: res.error || 'Erro ao consultar métricas da API Google Ads.',
      }
    }

    const data = res.data as any
    const rows: any[] = Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data)
        ? data
        : []

    const campaigns: GoogleAdsRemoteCampaign[] = rows.map((row) => {
      const camp = row.campaign || {}
      const metrics = row.metrics || {}
      const costMicros = Number(metrics.cost_micros || 0)
      const costCents = Math.round(costMicros / 10000) // 1 milhão de micros = 1 moeda
      const clicks = Number(metrics.clicks || 0)
      const impressions = Number(metrics.impressions || 0)
      const conversions = Number(metrics.conversions || 0)
      const ctr = Number(metrics.ctr || (impressions > 0 ? clicks / impressions : 0))
      const cpcCents = clicks > 0 ? Math.round(costCents / clicks) : 0

      return {
        id: String(camp.id || Math.random().toString(36).substring(2)),
        name: String(camp.name || 'Campanha Google Ads'),
        status: String(camp.status || 'ENABLED'),
        budgetCents: 0,
        spentCents: costCents,
        impressions,
        clicks,
        conversions,
        ctr,
        costPerClickCents: cpcCents,
      }
    })

    return { campaigns }
  } catch (err: any) {
    return {
      campaigns: [],
      error: err?.message || 'Falha ao buscar campanhas do Google Ads',
    }
  }
}

export interface MetaAdsAccountStatus {
  connected: boolean
  accounts?: { id: string; name: string }[]
  primaryAccountId?: string
  primaryAccountName?: string
  errorMessage?: string
}

export interface MetaAdsRemoteCampaign {
  id: string
  name: string
  status: string
  budgetCents: number
  spentCents: number
  impressions: number
  clicks: number
  conversions: number
  ctr: number
  costPerClickCents: number
}

/**
 * Verifica se a conta do Facebook/Meta está conectada pelo usuário atual
 * e lista as contas de anúncio acessíveis (Meta Marketing API via conector).
 * Nunca inventa números: sem conexão ou sem contas, retorna estado honesto.
 */
export async function getMetaAdsAccountStatus(): Promise<MetaAdsAccountStatus> {
  try {
    const { listConnectors, execute } = await import('@/lib/skipConnectors')
    const list = await listConnectors()
    const found = list.find((c) => c.toolkit === 'facebook')

    if (!found || found.status !== 'connected') {
      return { connected: false }
    }

    const res = await execute('FACEBOOK_LIST_AD_ACCOUNTS', {
      limit: 25,
      fields: 'id,name,account_id,currency',
    })

    if (!res.successful) {
      return {
        connected: true,
        errorMessage: res.error || 'Não foi possível listar as contas de anúncio da Meta.',
      }
    }

    const data = res.data as any
    const rawList: any[] = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : []

    const accounts = rawList
      .map((a) => ({
        id: String(
          a.account_id || (typeof a.id === 'string' ? a.id.replace(/^act_/, '') : '') || '',
        ),
        name: String(a.name || 'Conta de anúncios'),
      }))
      .filter((a) => a.id)

    return {
      connected: true,
      accounts,
      primaryAccountId: accounts[0]?.id,
      primaryAccountName: accounts[0]?.name,
    }
  } catch (err: any) {
    console.warn('Erro ao consultar status Meta Ads:', err)
    return {
      connected: false,
      errorMessage: err?.message || 'Falha ao comunicar com a Meta Ads',
    }
  }
}

/**
 * Busca campanhas e métricas reais da Meta Ads (conta Facebook conectada):
 * lista campanhas da conta e consulta insights de cada uma (últimos 30 dias).
 * Nunca inventa números: sem conexão, sem contas ou com erro, retorna estado honesto.
 */
export async function fetchMetaAdsCampaigns(
  adAccountId?: string,
): Promise<{ campaigns: MetaAdsRemoteCampaign[]; error?: string }> {
  try {
    const { execute } = await import('@/lib/skipConnectors')

    let accountId = adAccountId
    if (!accountId) {
      const status = await getMetaAdsAccountStatus()
      if (!status.connected) {
        return { campaigns: [], error: 'Conta do Facebook/Meta não conectada.' }
      }
      accountId = status.primaryAccountId
      if (!accountId) {
        return {
          campaigns: [],
          error: 'Nenhuma conta de anúncios da Meta foi encontrada na sua conta do Facebook.',
        }
      }
    }

    const actId = accountId.startsWith('act_') ? accountId : `act_${accountId}`

    const res = await execute('FACEBOOK_LIST_AD_ACCOUNT_CAMPAIGNS', {
      ad_account_id: actId,
      limit: 25,
      fields: 'id,name,status,effective_status,daily_budget,lifetime_budget',
    })

    if (!res.successful) {
      return {
        campaigns: [],
        error: res.error || 'Erro ao consultar campanhas da Meta Ads.',
      }
    }

    const data = res.data as any
    const rows: any[] = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : []

    const campaigns: MetaAdsRemoteCampaign[] = await Promise.all(
      rows.slice(0, 12).map(async (row) => {
        const id = String(row.id || '')
        let spentCents = 0
        let impressions = 0
        let clicks = 0
        let conversions = 0

        if (id) {
          try {
            const insightsRes = await execute('FACEBOOK_GET_AD_INSIGHTS', {
              advertising_object_id: id,
              fields: 'impressions,clicks,spend,conversions',
              date_preset: 'last_30d',
            })

            if (insightsRes.successful) {
              const insRaw = insightsRes.data as any
              const insList: any[] = Array.isArray(insRaw?.data)
                ? insRaw.data
                : Array.isArray(insRaw)
                  ? insRaw
                  : []
              const ins = insList[0] || {}
              spentCents = Math.round(parseFloat(String(ins.spend || '0')) * 100)
              impressions = Math.round(Number(ins.impressions || 0))
              clicks = Math.round(Number(ins.clicks || 0))
              conversions = Math.round(Number(ins.conversions || 0))
            }
          } catch (insErr) {
            console.warn(`Erro ao buscar insights da campanha Meta ${id}:`, insErr)
          }
        }

        const ctr = impressions > 0 ? clicks / impressions : 0

        return {
          id,
          name: String(row.name || 'Campanha Meta Ads'),
          status: String(row.effective_status || row.status || 'UNKNOWN'),
          budgetCents: Number(row.daily_budget || row.lifetime_budget || 0),
          spentCents,
          impressions,
          clicks,
          conversions,
          ctr,
          costPerClickCents: clicks > 0 ? Math.round(spentCents / clicks) : 0,
        }
      }),
    )

    return { campaigns }
  } catch (err: any) {
    return {
      campaigns: [],
      error: err?.message || 'Falha ao buscar campanhas da Meta Ads',
    }
  }
}

/**
 * Lista as campanhas salvas no Ctlabs Social (incluindo vínculos com posts nativos)
 */
export async function getCampaigns(): Promise<AdCampaign[]> {
  try {
    const records = await pb.collection('ad_campaigns').getFullList({
      sort: '-created',
      expand: 'post,post.author',
      requestKey: null,
    })
    return records as unknown as AdCampaign[]
  } catch (err) {
    console.warn('Erro ao buscar campanhas:', err)
    return []
  }
}

/**
 * Cria uma campanha
 */
export async function createCampaign(input: CreateCampaignInput): Promise<AdCampaign> {
  const currentUserId = pb.authStore.model?.id
  if (!currentUserId) throw new Error('Usuário não autenticado')

  const record = await pb.collection('ad_campaigns').create({
    creator: currentUserId,
    name: input.name.trim(),
    platform: input.platform,
    status: input.status || 'ativo',
    post: input.post || undefined,
    budget_cents: input.budget_cents || 0,
    spent_cents: input.spent_cents || 0,
    impressions: input.impressions || 0,
    clicks: input.clicks || 0,
    conversions: input.conversions || 0,
    notes: input.notes?.trim() || undefined,
    start_date: input.start_date || undefined,
    end_date: input.end_date || undefined,
    external_id: input.external_id || undefined,
  })

  return record as unknown as AdCampaign
}

/**
 * Atualiza uma campanha
 */
export async function updateCampaign(
  campaignId: string,
  input: UpdateCampaignInput,
): Promise<AdCampaign> {
  const record = await pb.collection('ad_campaigns').update(campaignId, {
    ...input,
    post: input.post === null ? null : input.post || undefined,
  })
  return record as unknown as AdCampaign
}

/**
 * Deleta uma campanha
 */
export async function deleteCampaign(campaignId: string): Promise<boolean> {
  try {
    await pb.collection('ad_campaigns').delete(campaignId)
    return true
  } catch (err) {
    console.error('Erro ao excluir campanha:', err)
    return false
  }
}

/**
 * Lista posts do usuário para permitir vincular a uma campanha de anúncio
 */
export async function getMyPostsForCampaign(): Promise<Post[]> {
  const currentUserId = pb.authStore.model?.id
  if (!currentUserId) return []

  try {
    const records = await pb.collection('posts').getFullList({
      filter: `author = '${currentUserId}'`,
      sort: '-created',
      limit: 50,
      requestKey: null,
    })
    return records as unknown as Post[]
  } catch (err) {
    console.warn('Erro ao buscar posts para vincular:', err)
    return []
  }
}

/**
 * Exporta campanhas para CSV com BOM UTF-8
 */
export function exportCampaignsToCSV(
  campaigns: AdCampaign[],
  filename = 'campanhas-anuncios-ctlabs',
): void {
  const lines: string[] = []
  lines.push('"CAMPANHAS & ANUNCIOS - CTLABS SOCIAL"')
  lines.push(`"Gerado em: ${new Date().toLocaleString('pt-BR')}"`)
  lines.push(`"Total de Campanhas: ${campaigns.length}"`)
  lines.push('')
  lines.push(
    '"NOME DA CAMPANHA","PLATAFORMA","STATUS","ORCAMENTO (R$)","GASTO (R$)","IMPRESSOES","CLIQUES","CTR (%)","CONVERSOES","POST VINCULADO"',
  )

  campaigns.forEach((c) => {
    const plat = CAMPAIGN_PLATFORM_LABELS[c.platform]?.label || c.platform
    const stat = CAMPAIGN_STATUS_LABELS[c.status]?.label || c.status
    const budget = c.budget_cents ? (c.budget_cents / 100).toFixed(2).replace('.', ',') : '0,00'
    const spent = c.spent_cents ? (c.spent_cents / 100).toFixed(2).replace('.', ',') : '0,00'
    const imps = c.impressions || 0
    const clicks = c.clicks || 0
    const ctr = imps > 0 ? ((clicks / imps) * 100).toFixed(2) : '0,00'
    const convs = c.conversions || 0
    const linkedPost =
      c.expand?.post?.title ||
      c.expand?.post?.content?.slice(0, 30) ||
      (c.post ? 'Post ID ' + c.post : 'Nenhum')

    lines.push(
      `"${c.name}","${plat}","${stat}","${budget}","${spent}",${imps},${clicks},"${ctr}%",${convs},"${linkedPost.replace(/"/g, '""')}"`,
    )
  })

  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/* ------------------------------------------------------------------ */
/* Relatórios de campanha personalizados (coleção ad_campaign_reports) */
/* ------------------------------------------------------------------ */

export type AdCampaignReportMetricKey = 'spend' | 'impressions' | 'clicks' | 'ctr' | 'conversions'

export const CAMPAIGN_REPORT_METRICS: { key: AdCampaignReportMetricKey; label: string }[] = [
  { key: 'spend', label: 'Investimento (R$)' },
  { key: 'impressions', label: 'Impressões' },
  { key: 'clicks', label: 'Cliques' },
  { key: 'ctr', label: 'CTR (%)' },
  { key: 'conversions', label: 'Conversões' },
]

export interface SaveCampaignReportInput {
  name: string
  date_from?: string
  date_to?: string
  metrics: AdCampaignReportMetricKey[]
  campaign_ids: string[]
}

export interface CampaignReportSocialColumn {
  key: AdReportSocialNetwork
  label: string
  connected: boolean
  /** Nome/arroba da conta conectada, quando disponível */
  detail: string
  followersCount: number | null
}

/** Campos json do PocketBase podem chegar como array ou como string JSON */
export function normalizeReportStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v)).filter(Boolean)
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed.map((v) => String(v)).filter(Boolean) : []
    } catch {
      return []
    }
  }
  return []
}

/** Filtra campanhas locais pelos ids e período escolhidos no relatório */
export function filterCampaignsForReport(
  campaigns: AdCampaign[],
  report: { campaign_ids?: unknown; date_from?: string | null; date_to?: string | null },
): AdCampaign[] {
  const ids = normalizeReportStringArray(report.campaign_ids)

  return campaigns.filter((c) => {
    if (ids.length > 0 && !ids.includes(c.id)) return false
    if (!report.date_from && !report.date_to) return true

    const ref = c.start_date || c.created
    const t = new Date(ref).getTime()
    if (Number.isNaN(t)) return true
    if (report.date_from && t < new Date(report.date_from).getTime()) return false
    if (report.date_to) {
      const end = new Date(report.date_to)
      end.setHours(23, 59, 59, 999)
      if (t > end.getTime()) return false
    }
    return true
  })
}

/**
 * Lista os relatórios de campanha salvos pelo usuário atual
 */
export async function getCampaignReports(): Promise<AdCampaignReport[]> {
  try {
    const records = await pb.collection('ad_campaign_reports').getFullList({
      sort: '-updated',
      requestKey: null,
    })
    return records as unknown as AdCampaignReport[]
  } catch (err) {
    console.warn('Erro ao buscar relatórios de campanha:', err)
    return []
  }
}

/**
 * Salva um relatório de campanha personalizado (período, métricas e campanhas)
 */
export async function createCampaignReport(
  input: SaveCampaignReportInput,
): Promise<AdCampaignReport> {
  const currentUserId = pb.authStore.model?.id
  if (!currentUserId) throw new Error('Usuário não autenticado')

  const record = await pb.collection('ad_campaign_reports').create({
    creator: currentUserId,
    name: input.name.trim(),
    date_from: input.date_from || undefined,
    date_to: input.date_to || undefined,
    metrics: input.metrics,
    campaign_ids: input.campaign_ids,
  })

  return record as unknown as AdCampaignReport
}

/**
 * Exclui um relatório de campanha salvo
 */
export async function deleteCampaignReport(reportId: string): Promise<boolean> {
  try {
    await pb.collection('ad_campaign_reports').delete(reportId)
    return true
  } catch (err) {
    console.error('Erro ao excluir relatório de campanha:', err)
    return false
  }
}

function downloadCsvFile(lines: string[], filename: string): void {
  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Exporta um relatório de campanha personalizado para CSV com BOM UTF-8,
 * incluindo colunas das redes sociais (Facebook, Instagram e LinkedIn).
 * Sem conta conectada, a coluna registra "nao conectado" — sem números inventados.
 */
export function exportCampaignReportToCSV(
  report: { name: string; date_from?: string; date_to?: string; metrics: unknown },
  campaigns: AdCampaign[],
  socialColumns: CampaignReportSocialColumn[],
  filename = 'relatorio-campanha-ctlabs',
): void {
  const lines: string[] = []
  lines.push(`"RELATORIO DE CAMPANHA: ${report.name.replace(/"/g, '""')}"`)
  lines.push(`"Gerado em: ${new Date().toLocaleString('pt-BR')}"`)

  const periodFrom = report.date_from
    ? new Date(report.date_from).toLocaleDateString('pt-BR')
    : 'início'
  const periodTo = report.date_to ? new Date(report.date_to).toLocaleDateString('pt-BR') : 'hoje'
  lines.push(`"Periodo: ${periodFrom} a ${periodTo}"`)
  lines.push('')

  const metricKeys = normalizeReportStringArray(report.metrics).filter((m) =>
    CAMPAIGN_REPORT_METRICS.some((k) => k.key === m),
  )

  const header = [
    '"CAMPANHA"',
    '"PLATAFORMA"',
    '"STATUS"',
    ...metricKeys.map((m) => `"${CAMPAIGN_REPORT_METRICS.find((k) => k.key === m)?.label || m}"`),
    ...socialColumns.map((s) => `"${s.label} (SEGUIDORES)"`),
  ]
  lines.push(header.join(','))

  const metricValue = (c: AdCampaign, key: string): string => {
    switch (key) {
      case 'spend':
        return c.spent_cents ? (c.spent_cents / 100).toFixed(2).replace('.', ',') : '0,00'
      case 'impressions':
        return String(c.impressions || 0)
      case 'clicks':
        return String(c.clicks || 0)
      case 'ctr': {
        const imps = c.impressions || 0
        const clicks = c.clicks || 0
        return imps > 0 ? ((clicks / imps) * 100).toFixed(2) : '0,00'
      }
      case 'conversions':
        return String(c.conversions || 0)
      default:
        return ''
    }
  }

  campaigns.forEach((c) => {
    const plat = CAMPAIGN_PLATFORM_LABELS[c.platform]?.label || c.platform
    const stat = CAMPAIGN_STATUS_LABELS[c.status]?.label || c.status
    const cells = [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${plat}"`,
      `"${stat}"`,
      ...metricKeys.map((k) => metricValue(c, k)),
      ...socialColumns.map((s) =>
        s.connected && s.followersCount != null ? String(s.followersCount) : 'nao conectado',
      ),
    ]
    lines.push(cells.join(','))
  })

  downloadCsvFile(lines, filename)
}
