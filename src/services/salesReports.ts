import { pb } from '@/lib/pocketbase/client'

/**
 * Score de engajamento do post — fórmula absoluta, consistente em toda a app
 * (tabela, ordenação, mapa de calor e CSVs):
 * curtidas + comentários×2 + reposts×3 + salvamentos×2
 */
export function computePostEngagementScore(item: {
  likes: number
  comments: number
  reposts?: number
  bookmarks?: number
}): number {
  return (
    (item.likes || 0) +
    (item.comments || 0) * 2 +
    (item.reposts || 0) * 3 +
    (item.bookmarks || 0) * 2
  )
}

export type SalesSourceKey =
  | 'subscriptions'
  | 'post_purchases'
  | 'bundle_purchases'
  | 'tips'
  | 'orders'
  | 'event_attendees'
  | 'group_payments'
  | 'instagram'
  | 'boosts'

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
  avatar?: string
  total_cents: number
  transactions_count: number
  sourcesBreakdown?: Partial<Record<SalesSourceKey, { count: number; total_cents: number }>>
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
  {
    key: 'boosts',
    label: 'Boosts',
    description: 'Impulsionamento de publicações pago com Ctlabs Cash (simulado)',
    badgeColor: 'bg-[#4d0cff]/15 text-[#4d0cff] dark:text-violet-400 border-[#4d0cff]/30',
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
    boosts: { count: 0, total_cents: 0, label: 'Impulsionamento de Publicações (simuladas)' },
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
export interface CreatorPostPerformanceItem {
  id: string
  title: string
  content?: string
  image?: string
  video?: string
  created: string
  isPaid: boolean
  priceCents: number
  revenueCents: number
  purchasesCount: number
  tipsCents: number
  tipsCount: number
  views: number
  likes: number
  comments: number
  shares?: number
  reposts?: number
  bookmarks?: number
  pollVotes?: number
  totalInteractions?: number
  replyRatePercent?: number
  engagementRatePercent: number
  /** Taxa de comentários = comentários/curtidas × 100. null quando não há curtidas (exibe "—"). */
  commentRatePercent: number | null
  /**
   * Taxa de resposta real = comentários do autor nos próprios posts ÷ total de
   * comentários recebidos × 100 (dados reais de comments/parent_id). null quando
   * o post não tem comentários — exibe "—", nunca número inventado.
   */
  realReplyRatePercent: number | null
  /**
   * Score de engajamento absoluto do post (computePostEngagementScore):
   * curtidas + comentários×2 + reposts×3 + salvamentos×2. Opcional nos dados
   * legados; computePostEngagementScoreFallback cobre itens sem o campo.
   */
  engagementScore?: number
  sharedToInstagram: boolean
}

/** Score de engajamento tolerante a dados legados sem engagementScore. */
export function postEngagementScoreOf(post: CreatorPostPerformanceItem): number {
  return post.engagementScore ?? computePostEngagementScore(post)
}

/**
 * Busca o ranking consolidado de criadores por receita simulada, somando todas as fontes:
 * subscriptions, post_purchases, bundle_purchases, tips, orders, event_attendees, group_payments, donations e instagram.
 * Permite filtrar por fontes e por intervalo de datas.
 */
export async function getConsolidatedCreatorsRanking(options?: {
  selectedSources?: SalesSourceKey[]
  fromDate?: string
  toDate?: string
  limit?: number
}): Promise<SalesReportCreator[]> {
  const selected = options?.selectedSources || DEFAULT_SOURCE_KEYS
  const fromDate = options?.fromDate
  const toDate = options?.toDate
  const maxLimit = options?.limit || 50

  const creatorsMap: Record<
    string,
    {
      userId: string
      username: string
      name: string
      avatar?: string
      total_cents: number
      transactions_count: number
      sourcesBreakdown: Partial<Record<SalesSourceKey, { count: number; total_cents: number }>>
    }
  > = {}

  function ensureCreator(userId: string) {
    if (!creatorsMap[userId]) {
      creatorsMap[userId] = {
        userId,
        username: '',
        name: '',
        avatar: '',
        total_cents: 0,
        transactions_count: 0,
        sourcesBreakdown: {},
      }
    }
    return creatorsMap[userId]
  }

  function credit(userId: string, source: SalesSourceKey, cents: number) {
    if (!userId || cents <= 0) return
    if (!selected.includes(source)) return

    const c = ensureCreator(userId)
    c.total_cents += cents
    c.transactions_count += 1
    if (!c.sourcesBreakdown[source]) {
      c.sourcesBreakdown[source] = { count: 0, total_cents: 0 }
    }
    c.sourcesBreakdown[source]!.count += 1
    c.sourcesBreakdown[source]!.total_cents += cents
  }

  const buildDateFilter = () => {
    const parts: string[] = []
    if (fromDate) parts.push(`created >= '${fromDate} 00:00:00'`)
    if (toDate) parts.push(`created <= '${toDate} 23:59:59'`)
    return parts.length > 0 ? parts.join(' && ') : ''
  }
  const dateFilter = buildDateFilter()

  // 1. Subscriptions
  if (selected.includes('subscriptions')) {
    try {
      const subs = await pb.collection('subscriptions').getFullList({
        filter: dateFilter || undefined,
        fields: 'id,creator,price_cents,created',
      })
      for (const s of subs) {
        if (s.creator) {
          credit(s.creator, 'subscriptions', s.price_cents || 1990)
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 2. Post purchases & Instagram attribution
  if (selected.includes('post_purchases') || selected.includes('instagram')) {
    try {
      const postPurchases = await pb.collection('post_purchases').getFullList({
        filter: dateFilter || undefined,
        expand: 'post',
        fields: 'id,post,price_cents,created,expand.post.author,expand.post.shared_to_instagram',
      })
      for (const pp of postPurchases) {
        const postAuthor = (pp.expand as any)?.post?.author
        const price = pp.price_cents || 0
        if (postAuthor) {
          if (selected.includes('post_purchases')) {
            credit(postAuthor, 'post_purchases', price)
          }
          if (selected.includes('instagram') && (pp.expand as any)?.post?.shared_to_instagram) {
            credit(postAuthor, 'instagram', price)
          }
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 3. Bundle purchases
  if (selected.includes('bundle_purchases')) {
    try {
      const bundlePurchases = await pb.collection('bundle_purchases').getFullList({
        filter: dateFilter || undefined,
        expand: 'bundle',
        fields: 'id,bundle,price_cents,created,expand.bundle.author',
      })
      for (const bp of bundlePurchases) {
        const bundleAuthor = (bp.expand as any)?.bundle?.author
        if (bundleAuthor) {
          credit(bundleAuthor, 'bundle_purchases', bp.price_cents || 0)
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 4. Tips & Donations
  if (selected.includes('tips') || selected.includes('instagram')) {
    try {
      const tips = await pb.collection('tips').getFullList({
        filter: dateFilter || undefined,
        expand: 'post',
        fields: 'id,creator,amount_cents,is_donation,post,created,expand.post.shared_to_instagram',
      })
      for (const t of tips) {
        if (t.creator) {
          const amt = t.amount_cents || 0
          if (selected.includes('tips')) {
            credit(t.creator, 'tips', amt)
          }
          if (selected.includes('instagram') && (t.expand as any)?.post?.shared_to_instagram) {
            credit(t.creator, 'instagram', amt)
          }
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 5. Orders (Marketplace)
  if (selected.includes('orders')) {
    try {
      const orders = await pb.collection('orders').getFullList({
        filter: dateFilter || undefined,
        fields: 'id,seller,price_cents,status,created',
      })
      for (const o of orders) {
        if (o.seller) {
          credit(o.seller, 'orders', o.price_cents || 0)
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 6. Event attendees
  if (selected.includes('event_attendees')) {
    try {
      const attendees = await pb.collection('event_attendees').getFullList({
        filter: dateFilter || undefined,
        expand: 'event',
        fields: 'id,event,price_cents,is_paid_ticket,created,expand.event.creator',
      })
      for (const a of attendees) {
        const creatorId = (a.expand as any)?.event?.creator
        const price = a.price_cents || 0
        if (creatorId && (price > 0 || a.is_paid_ticket)) {
          credit(creatorId, 'event_attendees', price)
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 7. Group payments
  if (selected.includes('group_payments')) {
    try {
      const groupPayments = await pb.collection('group_payments').getFullList({
        filter: dateFilter || undefined,
        expand: 'group',
        fields: 'id,group,amount_cents,created,expand.group.owner',
      })
      for (const gp of groupPayments) {
        const ownerId = (gp.expand as any)?.group?.owner
        if (ownerId) {
          credit(ownerId, 'group_payments', gp.amount_cents || 0)
        }
      }
    } catch {
      /* ignore */
    }
  }

  // Obter detalhes de usuários para enriquecer nome/username/avatar
  const creatorIds = Object.keys(creatorsMap)
  if (creatorIds.length > 0) {
    try {
      const usersList = await pb.collection('users').getFullList<any>({
        fields: 'id,username,name,avatar',
      })
      const userMap = new Map(usersList.map((u) => [u.id, u]))
      for (const id of creatorIds) {
        const u = userMap.get(id)
        if (u) {
          creatorsMap[id].username = (u as any).username || (u as any).name || id
          creatorsMap[id].name = (u as any).name || creatorsMap[id].username
          creatorsMap[id].avatar = (u as any).avatar
        } else {
          creatorsMap[id].username = id
          creatorsMap[id].name = 'Criador'
        }
      }
    } catch {
      /* ignore */
    }
  }

  const list = Object.values(creatorsMap)
  list.sort((a, b) => b.total_cents - a.total_cents || b.transactions_count - a.transactions_count)
  return list.slice(0, maxLimit)
}

/**
 * Busca posts do usuário ordenados por desempenho consolidado
 */
export async function getCreatorPostsPerformance(
  creatorId: string,
): Promise<CreatorPostPerformanceItem[]> {
  if (!creatorId) return []
  try {
    const { getCreatorRevenueSummary } = await import('@/services/creator')
    const summary = await getCreatorRevenueSummary(creatorId)
    const list = summary.postStats.postsList || []

    // Taxa de resposta REAL: comentários feitos pelo criador nos próprios
    // posts ÷ total de comentários recebidos (coleção comments, dado real).
    const myPostIds = new Set(list.map((p) => p.id))
    const repliedPostIds = new Set<string>()
    try {
      const myComments = await pb
        .collection('comments')
        .getFullList<any>({ filter: `author = '${creatorId}'`, fields: 'id,post' })
      for (const c of myComments) {
        if (c.post && myPostIds.has(c.post)) repliedPostIds.add(c.post)
      }
    } catch {
      /* sem dado de comentários: taxas ficam null ("—") */
    }

    return list.map((p) => {
      // Taxa de comentários real: comentários/curtidas (null quando não há curtidas)
      const commentRate =
        (p.likes || 0) > 0 ? Number((((p.comments || 0) / (p.likes || 1)) * 100).toFixed(1)) : null
      // Taxa de resposta real por post (null quando o post não tem comentários)
      const realReplyRate =
        (p.comments || 0) > 0 ? Number((repliedPostIds.has(p.id) ? 100 : 0).toFixed(1)) : null
      return {
        id: p.id,
        title: p.title || p.content?.slice(0, 50) || 'Publicação',
        content: p.content,
        image: p.image,
        video: p.video,
        created: p.created,
        isPaid: Boolean(p.isPaid),
        priceCents: p.priceCents || 0,
        revenueCents: p.revenueCents || 0,
        purchasesCount: p.purchasesCount || 0,
        tipsCents: p.tipsCents || 0,
        tipsCount: p.tipsCount || 0,
        views: p.views || 0,
        likes: p.likes || 0,
        comments: p.comments || 0,
        shares: p.shares || 0,
        reposts: p.reposts || 0,
        bookmarks: p.bookmarks || 0,
        pollVotes: p.pollVotes || 0,
        totalInteractions: p.totalInteractions || 0,
        replyRatePercent: p.engagementRatePercent || 0,
        commentRatePercent: commentRate,
        realReplyRatePercent: realReplyRate,
        engagementRatePercent: p.engagementRatePercent || 0,
        sharedToInstagram: Boolean(p.sharedToInstagram),
        engagementScore: computePostEngagementScore({
          likes: p.likes || 0,
          comments: p.comments || 0,
          reposts: p.reposts || 0,
          bookmarks: p.bookmarks || 0,
        }),
      }
    })
  } catch (err) {
    console.warn('Erro ao carregar desempenho de posts:', err)
    return []
  }
}

/**
 * Exporta ranking consolidado de criadores para CSV
 */
export function exportCreatorsRankingToCSV(options: {
  filename?: string
  creators: SalesReportCreator[]
  referenceLabel?: string
}): void {
  const {
    filename = 'ranking-criadores-ctlabs',
    creators,
    referenceLabel = 'Período Atual',
  } = options
  const lines: string[] = []

  lines.push('"RANKING CONSOLIDADO DE CRIADORES POR RECEITA - CTLABS SOCIAL (VALORES SIMULADOS)"')
  lines.push(`"Referencia: ${referenceLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    `"Aviso: Todos os valores e transacoes apresentados sao SIMULADOS para fins de demonstracao"`,
  )
  lines.push('')
  lines.push(
    '"POSICAO","USUARIO","NOME","RECEITA TOTAL (R$ SIMULADO)","TRANSACOES","VALOR EM CENTAVOS"',
  )

  creators.forEach((c, idx) => {
    const reais = (c.total_cents / 100).toFixed(2).replace('.', ',')
    lines.push(
      `${idx + 1},"@${(c.username || '').replace(/"/g, '""')}","${(c.name || '').replace(/"/g, '""')}","${reais}",${c.transactions_count},${c.total_cents}`,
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

/**
 * Exporta desempenho de posts para CSV
 */
export function exportPostsPerformanceToCSV(options: {
  filename?: string
  posts: CreatorPostPerformanceItem[]
}): void {
  const { filename = 'desempenho-posts-ctlabs', posts } = options
  const lines: string[] = []

  lines.push('"RELATORIO DE DESEMPENHO DE POSTS - CTLABS SOCIAL (VALORES SIMULADOS)"')
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    `"Aviso: Todos os valores e transacoes apresentados sao SIMULADOS para fins de demonstracao"`,
  )
  lines.push('')
  // Alcance/impressões e cliques no link NÃO existem na coleção `posts`:
  // as colunas entram com "—" (dado indisponível), nunca número inventado.
  lines.push(
    '"POSICAO","TITULO / PREVIA","DATA","PAGO","PRECO (R$)","RECEITA TOTAL (R$)","VENDAS","GORJETAS (R$)","VIEWS","LIKES","COMENTARIOS","REPOSTS","SALVAMENTOS","VOTOS ENQUETE","ALCANCE/IMPRESSOES","CLIQUES NO LINK","CTR","ENG %","SCORE ENGAJAMENTO","INSTAGRAM"',
  )

  posts.forEach((p, idx) => {
    const priceReais = (p.priceCents / 100).toFixed(2).replace('.', ',')
    const revReais = (p.revenueCents / 100).toFixed(2).replace('.', ',')
    const tipsReais = (p.tipsCents / 100).toFixed(2).replace('.', ',')
    const safeTitle = (p.title || 'Post sem título').replace(/"/g, '""')
    const dateFormatted = p.created ? p.created.slice(0, 10) : ''
    lines.push(
      `${idx + 1},"${safeTitle}","${dateFormatted}","${p.isPaid ? 'Sim' : 'Nao'}","${priceReais}","${revReais}",${p.purchasesCount},"${tipsReais}",${p.views},${p.likes},${p.comments},${p.reposts || 0},${p.bookmarks || 0},${p.pollVotes || 0},"—","—","—","${p.engagementRatePercent}%",${postEngagementScoreOf(p)},"${p.sharedToInstagram ? 'Sim' : 'Nao'}"`,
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

/**
 * Exporta engajamento detalhado de posts para CSV com BOM UTF-8
 */
export function exportPostsEngagementToCSV(options: {
  filename?: string
  posts: CreatorPostPerformanceItem[]
  periodLabel?: string
}): void {
  const { filename = 'engajamento-posts-ctlabs', posts, periodLabel = 'Período Atual' } = options
  const lines: string[] = []

  lines.push('"RELATORIO DE ENGAJAMENTO DETALHADO POR POST - CTLABS SOCIAL"')
  lines.push(`"Periodo: ${periodLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    `"Nota: Engajamento calculado a partir de curtidas, comentarios, reposts, salvamentos e votos de enquete"`,
  )
  lines.push('')
  lines.push(
    '"POSICAO","TITULO / PREVIA","DATA","CURTIDAS","COMENTARIOS","REPOSTS","SALVAMENTOS","VOTOS ENQUETE","TOTAL INTERACOES","TX RESPOSTA (%)","TX COMENTARIOS (%)","TAXA ENGAJAMENTO (%)","SCORE ENGAJAMENTO","VISUALIZACOES"',
  )

  posts.forEach((p, idx) => {
    const safeTitle = (p.title || 'Publicação').replace(/"/g, '""')
    const dateFormatted = p.created ? p.created.slice(0, 10) : ''
    const totalInteractions =
      p.totalInteractions ??
      p.likes + p.comments + (p.reposts || 0) + (p.bookmarks || 0) + (p.pollVotes || 0)
    // Taxas reais: "—" quando não há base (nunca número inventado)
    const replyRate = p.realReplyRatePercent != null ? `${p.realReplyRatePercent}%` : '—'
    const commentRate = p.commentRatePercent != null ? `${p.commentRatePercent}%` : '—'
    lines.push(
      `${idx + 1},"${safeTitle}","${dateFormatted}",${p.likes},${p.comments},${p.reposts || 0},${p.bookmarks || 0},${p.pollVotes || 0},${totalInteractions},"${replyRate}","${commentRate}","${p.engagementRatePercent}%",${postEngagementScoreOf(p)},${p.views}`,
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

/**
 * Exporta relatório focado no engajamento de vídeos para CSV com BOM UTF-8
 */
export function exportVideosEngagementToCSV(options: {
  filename?: string
  videos: CreatorPostPerformanceItem[]
  periodLabel?: string
}): void {
  const { filename = 'engajamento-videos-ctlabs', videos, periodLabel = 'Período Atual' } = options
  const lines: string[] = []

  lines.push('"RELATORIO DE ENGAJAMENTO DE VIDEOS - CTLABS SOCIAL"')
  lines.push(`"Periodo: ${periodLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    `"Nota: Metricas consolidadas dos posts de video publicados na plataforma. Taxa de engajamento calculada por interacoes / visualizacoes"`,
  )
  lines.push('')
  lines.push(
    '"POSICAO","TITULO / PREVIA","DATA","VISUALIZACOES","CURTIDAS","COMENTARIOS","REPOSTS","SALVAMENTOS","TOTAL INTERACOES","TX ENGAJAMENTO (%)","TIPO ACESSO","RECEITA SIMULADA (R$)"',
  )

  videos.forEach((v, idx) => {
    const safeTitle = (v.title || v.content?.slice(0, 50) || 'Vídeo').replace(/"/g, '""')
    const dateFormatted = v.created ? v.created.slice(0, 10) : ''
    const interactions =
      v.totalInteractions ??
      v.likes + v.comments + (v.reposts || 0) + (v.bookmarks || 0) + (v.shares || 0)
    const views = Math.max(1, v.views || 1)
    const rate = ((interactions / views) * 100).toFixed(1)
    const accessType = v.isPaid ? 'Pago' : 'Gratuito'
    const revenueReais = ((v.revenueCents || 0) / 100).toFixed(2).replace('.', ',')

    lines.push(
      `${idx + 1},"${safeTitle}","${dateFormatted}",${v.views},${v.likes},${v.comments},${v.reposts || 0},${v.bookmarks || 0},${interactions},"${rate}%","${accessType}","${revenueReais}"`,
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
