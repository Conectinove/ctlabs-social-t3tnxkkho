import { pb } from '@/lib/pocketbase/client'

export type SalesSourceKey =
  | 'subscriptions'
  | 'post_purchases'
  | 'bundle_purchases'
  | 'tips'
  | 'orders'
  | 'event_attendees'
  | 'group_payments'
  | 'instagram'

export interface SalesSourceBreakdownItem {
  count: number
  total_cents: number
  label: string
}

export type SalesSourcesBreakdown = Record<SalesSourceKey, SalesSourceBreakdownItem>

export interface SalesReportCreator {
  userId: string
  username: string
  name: string
  total_cents: number
  transactions_count: number
}

export interface DailySalesReport {
  id: string
  report_date: string // e.g. "2026-11-06 00:00:00.000Z" ou "2026-11-06"
  total_cents: number
  transactions_count: number
  breakdown: SalesSourcesBreakdown
  top_creators: SalesReportCreator[]
  summary: string
  created?: string
}

export interface PreviousMonthComparison {
  previous_month_key: string
  previous_total_cents: number
  previous_transactions_count: number
  growth_revenue_percent: number
  growth_transactions_percent: number
  has_previous_data: boolean
}

export interface MonthlySalesReport {
  id: string
  report_month: string // e.g. "2026-11-01 00:00:00.000Z"
  month_key: string // e.g. "2026-11"
  total_cents: number
  transactions_count: number
  breakdown: SalesSourcesBreakdown
  top_creators: SalesReportCreator[]
  previous_month_comparison: PreviousMonthComparison
  summary: string
  created?: string
}

export const ALL_SALES_SOURCES: {
  key: SalesSourceKey
  label: string
  description: string
  badgeColor: string
}[] = [
  {
    key: 'subscriptions',
    label: 'Assinaturas',
    description: 'Assinaturas VIP e de Criadores',
    badgeColor: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  },
  {
    key: 'post_purchases',
    label: 'Posts Pagos',
    description: 'Desbloqueio de posts avulsos',
    badgeColor: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
  },
  {
    key: 'bundle_purchases',
    label: 'Pacotes / Bundles',
    description: 'Combos de posts com créditos',
    badgeColor: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
  },
  {
    key: 'tips',
    label: 'Tips / Doações',
    description: 'Gorjetas enviadas a criadores',
    badgeColor: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  {
    key: 'orders',
    label: 'Marketplace',
    description: 'Vendas de produtos no shopping',
    badgeColor: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  },
  {
    key: 'event_attendees',
    label: 'Ingressos',
    description: 'Eventos e lives pagos',
    badgeColor: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
  },
  {
    key: 'group_payments',
    label: 'Grupos Pagos',
    description: 'Acesso mensal/único a grupos',
    badgeColor: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30',
  },
  {
    key: 'instagram',
    label: 'Instagram',
    description: 'Vendas atribuídas a posts compartilhados no Instagram',
    badgeColor: 'bg-pink-500/15 text-pink-600 dark:text-pink-400 border-pink-500/30',
  },
]

export const DEFAULT_SOURCE_KEYS: SalesSourceKey[] = ALL_SALES_SOURCES.map((s) => s.key)

export function normalizeBreakdown(
  raw: Partial<SalesSourcesBreakdown> | undefined,
): SalesSourcesBreakdown {
  const base: SalesSourcesBreakdown = {
    subscriptions: {
      count: 0,
      total_cents: 0,
      label: 'Assinaturas de Criador e Premium (simuladas)',
    },
    post_purchases: { count: 0, total_cents: 0, label: 'Desbloqueio de Posts Pagos (simuladas)' },
    bundle_purchases: { count: 0, total_cents: 0, label: 'Pacotes / Bundles de Posts (simuladas)' },
    tips: { count: 0, total_cents: 0, label: 'Tips e Doações a Criadores (simuladas)' },
    orders: { count: 0, total_cents: 0, label: 'Marketplace de Produtos (simuladas)' },
    event_attendees: {
      count: 0,
      total_cents: 0,
      label: 'Ingressos de Eventos / Lives (simuladas)',
    },
    group_payments: { count: 0, total_cents: 0, label: 'Acesso a Grupos Pagos (simuladas)' },
    instagram: { count: 0, total_cents: 0, label: 'Vendas Atribuídas ao Instagram (simuladas)' },
  }

  if (!raw) return base

  for (const s of ALL_SALES_SOURCES) {
    const item = raw[s.key]
    if (item && typeof item === 'object') {
      base[s.key] = {
        count: Number(item.count) || 0,
        total_cents: Number(item.total_cents) || 0,
        label: item.label || s.label,
      }
    }
  }

  return base
}

/**
 * Busca o último relatório diário.
 * Se a rota customizada falhar, busca diretamente na coleção daily_sales_reports via PocketBase SDK.
 */
export async function getLatestDailySalesReport(): Promise<DailySalesReport | null> {
  try {
    const res = await pb.send<DailySalesReport>('/backend/v1/reports/daily-sales/latest', {
      method: 'GET',
    })
    if (res && res.id) {
      return {
        ...res,
        breakdown: normalizeBreakdown(res.breakdown),
      }
    }
  } catch {
    /* intentionally ignored */
  }

  // Fallback direto via SDK
  try {
    const records = await pb.collection('daily_sales_reports').getList(1, 1, {
      sort: '-report_date',
    })
    if (records.items.length > 0) {
      const rec = records.items[0]
      return {
        id: rec.id,
        report_date: rec.report_date,
        total_cents: rec.total_cents || 0,
        transactions_count: rec.transactions_count || 0,
        breakdown: normalizeBreakdown(rec.breakdown),
        top_creators: Array.isArray(rec.top_creators) ? rec.top_creators : [],
        summary: rec.summary || '',
        created: rec.created,
      }
    }
  } catch {
    /* intentionally ignored */
  }

  return null
}

/**
 * Lista relatórios diários persistidos com filtro opcional de período.
 */
export async function listDailySalesReports(params?: {
  from?: string
  to?: string
  limit?: number
}): Promise<DailySalesReport[]> {
  const from = params?.from?.trim()
  const to = params?.to?.trim()
  const limit = params?.limit || 60

  try {
    const query = new URLSearchParams()
    if (from) query.set('from', from)
    if (to) query.set('to', to)
    const url = `/backend/v1/reports/daily-sales${query.toString() ? `?${query.toString()}` : ''}`
    const res = await pb.send<{ items: DailySalesReport[] }>(url, { method: 'GET' })
    if (res && Array.isArray(res.items)) {
      return res.items.map((it) => ({
        ...it,
        breakdown: normalizeBreakdown(it.breakdown),
      }))
    }
  } catch {
    /* intentionally ignored */
  }

  // Fallback direto no PocketBase
  try {
    let filter = ''
    if (from) filter += `report_date >= '${from} 00:00:00'`
    if (to) {
      if (filter) filter += ' && '
      filter += `report_date <= '${to} 23:59:59'`
    }

    const records = await pb.collection('daily_sales_reports').getList(1, limit, {
      filter: filter || undefined,
      sort: '-report_date',
    })

    return records.items.map((rec) => ({
      id: rec.id,
      report_date: rec.report_date,
      total_cents: rec.total_cents || 0,
      transactions_count: rec.transactions_count || 0,
      breakdown: normalizeBreakdown(rec.breakdown),
      top_creators: Array.isArray(rec.top_creators) ? rec.top_creators : [],
      summary: rec.summary || '',
      created: rec.created,
    }))
  } catch (_) {
    return []
  }
}

/**
 * Dispara geração manual do diário
 */
export async function triggerDailySalesReportRun(
  date?: string,
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await pb.send<{ success: boolean; message: string }>(
      '/backend/v1/reports/daily-sales/run',
      {
        method: 'POST',
        body: date ? { date } : {},
      },
    )
    return res
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, message: msg }
  }
}

/**
 * Busca o último relatório mensal de vendas
 */
export async function getLatestMonthlySalesReport(): Promise<MonthlySalesReport | null> {
  try {
    const res = await pb.send<MonthlySalesReport>('/backend/v1/reports/monthly-sales/latest', {
      method: 'GET',
    })
    if (res && res.id) {
      return {
        ...res,
        breakdown: normalizeBreakdown(res.breakdown),
      }
    }
  } catch {
    /* intentionally ignored */
  }

  // Fallback via PocketBase SDK
  try {
    const records = await pb.collection('monthly_sales_reports').getList(1, 1, {
      sort: '-report_month',
    })
    if (records.items.length > 0) {
      const rec = records.items[0]
      return {
        id: rec.id,
        report_month: rec.report_month,
        month_key: rec.month_key || '',
        total_cents: rec.total_cents || 0,
        transactions_count: rec.transactions_count || 0,
        breakdown: normalizeBreakdown(rec.breakdown),
        top_creators: Array.isArray(rec.top_creators) ? rec.top_creators : [],
        previous_month_comparison: rec.previous_month_comparison || {
          previous_month_key: '',
          previous_total_cents: 0,
          previous_transactions_count: 0,
          growth_revenue_percent: 0,
          growth_transactions_percent: 0,
          has_previous_data: false,
        },
        summary: rec.summary || '',
        created: rec.created,
      }
    }
  } catch {
    /* intentionally ignored */
  }

  return null
}

/**
 * Lista relatórios mensais persistidos
 */
export async function listMonthlySalesReports(): Promise<MonthlySalesReport[]> {
  try {
    const res = await pb.send<{ items: MonthlySalesReport[] }>(
      '/backend/v1/reports/monthly-sales',
      {
        method: 'GET',
      },
    )
    if (res && Array.isArray(res.items)) {
      return res.items.map((it) => ({
        ...it,
        breakdown: normalizeBreakdown(it.breakdown),
      }))
    }
  } catch {
    /* intentionally ignored */
  }

  try {
    const records = await pb.collection('monthly_sales_reports').getList(1, 24, {
      sort: '-report_month',
    })
    return records.items.map((rec) => ({
      id: rec.id,
      report_month: rec.report_month,
      month_key: rec.month_key || '',
      total_cents: rec.total_cents || 0,
      transactions_count: rec.transactions_count || 0,
      breakdown: normalizeBreakdown(rec.breakdown),
      top_creators: Array.isArray(rec.top_creators) ? rec.top_creators : [],
      previous_month_comparison: rec.previous_month_comparison || {
        previous_month_key: '',
        previous_total_cents: 0,
        previous_transactions_count: 0,
        growth_revenue_percent: 0,
        growth_transactions_percent: 0,
        has_previous_data: false,
      },
      summary: rec.summary || '',
      created: rec.created,
    }))
  } catch (_) {
    return []
  }
}

/**
 * Dispara geração manual do mensal
 */
export async function triggerMonthlySalesReportRun(
  monthKey?: string,
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await pb.send<{ success: boolean; message: string }>(
      '/backend/v1/reports/monthly-sales/run',
      {
        method: 'POST',
        body: monthKey ? { month_key: monthKey } : {},
      },
    )
    return res
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, message: msg }
  }
}

/**
 * Marca um post como compartilhado no Instagram para atribuição de vendas simuladas futuras.
 */
export async function markPostSharedToInstagram(postId: string): Promise<boolean> {
  if (!postId) return false
  try {
    await pb.collection('posts').update(postId, {
      shared_to_instagram: true,
    })
    return true
  } catch (_) {
    return false
  }
}

/**
 * Calcula totais filtrados por fontes selecionadas
 */
export function calculateFilteredTotals(
  breakdown: SalesSourcesBreakdown,
  selectedSources: SalesSourceKey[],
): {
  totalCents: number
  transactionsCount: number
  filteredBreakdown: Partial<SalesSourcesBreakdown>
} {
  let totalCents = 0
  let transactionsCount = 0
  const filteredBreakdown: Partial<SalesSourcesBreakdown> = {}

  for (const key of selectedSources) {
    const item = breakdown[key]
    if (item) {
      totalCents += item.total_cents
      transactionsCount += item.count
      filteredBreakdown[key] = item
    }
  }

  return { totalCents, transactionsCount, filteredBreakdown }
}

/**
 * Exporta dados de relatório para arquivo CSV e dispara download no navegador.
 */
export function exportReportToCSV(options: {
  title: string
  referenceLabel: string
  filename: string
  breakdown: SalesSourcesBreakdown
  selectedSources?: SalesSourceKey[]
  topCreators?: SalesReportCreator[]
  summary?: string
}): void {
  const {
    title,
    referenceLabel,
    filename,
    breakdown,
    selectedSources = DEFAULT_SOURCE_KEYS,
    topCreators = [],
  } = options

  const lines: string[] = []

  // Cabeçalho institucional
  lines.push(`"${title} - CTLABS SOCIAL (VALORES SIMULADOS)"`)
  lines.push(`"Referencia: ${referenceLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    `"Aviso: Todos os valores e transacoes apresentados sao SIMULADOS para fins de demonstracao"`,
  )
  lines.push('')

  // Tabela por fonte
  lines.push(
    '"FONTE DE VENDA","DESCRICAO","TRANSACOES (SIMULADAS)","RECEITA (R$ SIMULADO)","VALOR EM CENTAVOS"',
  )

  let totalCents = 0
  let totalCount = 0

  for (const s of ALL_SALES_SOURCES) {
    if (!selectedSources.includes(s.key)) continue
    const item = breakdown[s.key] || { count: 0, total_cents: 0, label: s.label }
    const reais = (item.total_cents / 100).toFixed(2).replace('.', ',')
    lines.push(
      `"${s.label}","${item.label.replace(/"/g, '""')}",${item.count},"${reais}",${item.total_cents}`,
    )
    totalCents += item.total_cents
    totalCount += item.count
  }

  const totalReais = (totalCents / 100).toFixed(2).replace('.', ',')
  lines.push(
    `"TOTAL FILTRADO","Consolidado das fontes selecionadas",${totalCount},"${totalReais}",${totalCents}`,
  )
  lines.push('')

  // Top Criadores
  if (topCreators.length > 0) {
    lines.push('"TOP CRIADORES / VENDEDORES"')
    lines.push(
      '"POSICAO","USUARIO","NOME","TRANSACOES","RECEITA GERADA (R$ SIMULADO)","VALOR EM CENTAVOS"',
    )
    topCreators.forEach((c, idx) => {
      const cReais = (c.total_cents / 100).toFixed(2).replace('.', ',')
      lines.push(
        `${idx + 1},"@${(c.username || '').replace(/"/g, '""')}","${(c.name || '').replace(/"/g, '""')}",${c.transactions_count},"${cReais}",${c.total_cents}`,
      )
    })
    lines.push('')
  }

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
