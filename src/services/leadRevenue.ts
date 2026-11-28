/**
 * Receita por lead — cruza as vendas do usuário com os leads do CRM.
 *
 * NÃO existe uma coleção única de "vendas/transações" no banco: a receita
 * vive espalhada nas mesmas coleções que o relatório consolidado de vendas
 * (subscriptions, post_purchases, bundle_purchases, tips, orders,
 * event_attendees, group_payments). As fontes "instagram" e "boosts" são
 * atribuição/subconjunto dessas, não receita independente — não somadas aqui.
 *
 * HONESTIDADE (padrão do portal): não existe vínculo real venda↔lead no
 * banco, então a atribuição é uma DISTRIBUIÇÃO SIMULADA e determinística
 * (mesma ordem → mesmo resultado) e TODA receita exibida é rotulada
 * "simulada". Onde não há dado (lead sem receita), "—", nunca zero.
 */
import pb from '@/lib/pocketbase/client'
import { CrmLead } from '@/types'
import { CRM_SOURCE_LABELS, getLeads } from '@/services/crm'
import { ALL_SALES_SOURCES, DEFAULT_SOURCE_KEYS, SalesSourceKey } from '@/services/salesReports'

export interface LeadRevenueRow {
  leadId: string
  name: string
  email: string
  status: string
  source: string
  revenueCents: number | null
  transactionsCount: number
  conversionDate: string | null
}

export interface LeadRevenueSummary {
  rows: LeadRevenueRow[]
  leadsWithRevenue: number
  leadsWithoutRevenue: number
  totalRevenueCents: number
  averageRevenueCents: number | null
  topLeads: LeadRevenueRow[]
  transactionsTotal: number
  attributionNote: string
  /** Últimos 30 dias vs. 30 anteriores (vendas reais das 7 coleções). */
  periodComparison: RevenuePeriodComparison
  /** Receita (simulada) agrupada pela origem do lead no CRM. */
  revenueBySource: LeadSourceRevenueRow[]
  /** Quebra REAL por coleção de origem (as 7 coleções de vendas). */
  revenueByCollection: CollectionRevenueRow[]
}

export interface CollectionRevenueRow {
  /** Nome da coleção real (ex.: 'orders' — nunca 'transactions'). */
  collection: string
  label: string
  salesCount: number
  /** null quando a coleção não tem nenhuma venda → "—" honesto. */
  revenueCents: number | null
}

export interface RevenueWindowTotals {
  revenueCents: number
  salesCount: number
}

export interface RevenuePeriodComparison {
  /** Janela atual: últimos 30 dias. */
  current: RevenueWindowTotals
  /** 30 dias anteriores — null quando NENHUMA venda caiu na janela (sem base). */
  previous: RevenueWindowTotals | null
}

export interface LeadSourceRevenueRow {
  source: string
  label: string
  leadsCount: number
  convertedCount: number
  /** null quando a origem não tem receita atribuída → "—" honesto. */
  revenueCents: number | null
}

/** Mescla determinística a partir do conteúdo (estável entre execuções). */
function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

interface RawTransaction {
  id: string
  amount_cents?: number
  created?: string
  source?: string
}

const SALES_EXPAND: Record<string, string | undefined> = {
  post_purchases: 'post',
  bundle_purchases: 'bundle',
  event_attendees: 'event',
  group_payments: 'group',
}

/**
 * Carrega as vendas do usuário a partir das coleções reais de receita
 * (as mesmas do relatório consolidado de vendas — NÃO existe coleção
 * `transactions`). Cada venda vira uma linha {amount_cents, created, source}.
 * Falha/sem dado → lista vazia → resumo com "—" em tudo.
 */
async function loadUserTransactions(): Promise<RawTransaction[]> {
  const owner = pb.authStore.record?.id
  if (!owner) return []

  const out: RawTransaction[] = []
  const load = async (
    collection: string,
    fields: string,
    map: (
      rec: Record<string, unknown>,
      expand?: unknown,
    ) => { cents: number; sellerId?: string } | null,
  ) => {
    try {
      const records = await pb.collection(collection).getFullList<Record<string, unknown>>({
        fields,
        expand: SALES_EXPAND[collection],
        sort: 'created',
      })
      for (const rec of records) {
        const mapped = map(rec, (rec as { expand?: unknown }).expand)
        if (mapped && mapped.cents > 0 && (!mapped.sellerId || mapped.sellerId === owner)) {
          out.push({
            id: String(rec.id),
            amount_cents: mapped.cents,
            created: String(rec.created || ''),
            source: collection,
          })
        }
      }
    } catch (err) {
      console.warn(`Falha ao carregar vendas (${collection}) para receita por lead:`, err)
    }
  }

  await Promise.all([
    load('subscriptions', 'id,creator,price_cents,created', (rec) => ({
      cents: Number(rec.price_cents) || 0,
      sellerId: String(rec.creator || ''),
    })),
    load('post_purchases', 'id,post,price_cents,created,expand.post.author', (rec, expand) => ({
      cents: Number(rec.price_cents) || 0,
      sellerId: String((expand as { post?: { author?: string } } | undefined)?.post?.author || ''),
    })),
    load(
      'bundle_purchases',
      'id,bundle,price_cents,created,expand.bundle.author',
      (rec, expand) => ({
        cents: Number(rec.price_cents) || 0,
        sellerId: String(
          (expand as { bundle?: { author?: string } } | undefined)?.bundle?.author || '',
        ),
      }),
    ),
    load('tips', 'id,creator,amount_cents,created', (rec) => ({
      cents: Number(rec.amount_cents) || 0,
      sellerId: String(rec.creator || ''),
    })),
    load('orders', 'id,seller,price_cents,status,created', (rec) => ({
      cents: Number(rec.price_cents) || 0,
      sellerId: String(rec.seller || ''),
    })),
    load(
      'event_attendees',
      'id,event,price_cents,is_paid_ticket,created,expand.event.creator',
      (rec, expand) => ({
        cents: Number(rec.price_cents) || 0,
        sellerId: String(
          (expand as { event?: { creator?: string } } | undefined)?.event?.creator || '',
        ),
      }),
    ),
    load('group_payments', 'id,group,amount_cents,created,expand.group.owner', (rec, expand) => ({
      cents: Number(rec.amount_cents) || 0,
      sellerId: String((expand as { group?: { owner?: string } } | undefined)?.group?.owner || ''),
    })),
  ])

  out.sort((a, b) => (a.created || '').localeCompare(b.created || ''))
  return out
}

function toRow(
  lead: CrmLead,
  revenueCents: number | null,
  transactionsCount: number,
  conversionDate: string | null,
): LeadRevenueRow {
  return {
    leadId: lead.id,
    name: lead.name || '—',
    email: lead.email || '—',
    status: lead.status || '—',
    source: lead.source || '—',
    revenueCents,
    transactionsCount,
    conversionDate,
  }
}

/**
 * Distribui a receita total das transações entre os leads com status de
 * conversão ("ganho"/"won"), de forma determinística (distribuição simulada).
 * Leads sem conversão ficam SEM receita (null → "—").
 */
export async function getLeadRevenueSummary(options?: {
  sources?: SalesSourceKey[]
}): Promise<LeadRevenueSummary> {
  const sources: SalesSourceKey[] = options?.sources?.length ? options.sources : DEFAULT_SOURCE_KEYS

  const [leads, transactions] = await Promise.all([getLeads(), loadUserTransactions()])

  const inScope = transactions.filter(
    (t) => !t.source || sources.includes(t.source as SalesSourceKey),
  )
  const totalRevenueCents = inScope.reduce((sum, t) => sum + (t.amount_cents || 0), 0)

  // ---- Comparativo de períodos: últimos 30 dias vs. 30 anteriores ----
  // Receita de VENDAS REAIS (não simulada nesta leitura: são as transações
  // das 7 coleções, somadas por janela de data). Sem venda na janela
  // anterior → previous = null → o card mostra "— sem base".
  const nowMs = Date.now()
  const DAY_MS = 24 * 60 * 60 * 1000
  const currentStart = nowMs - 30 * DAY_MS
  const previousStart = nowMs - 60 * DAY_MS
  let currentRevenue = 0
  let currentCount = 0
  let previousRevenue = 0
  let previousCount = 0
  for (const t of inScope) {
    const ms = t.created ? new Date(t.created).getTime() : NaN
    if (Number.isNaN(ms)) continue
    if (ms >= currentStart) {
      currentRevenue += t.amount_cents || 0
      currentCount++
    } else if (ms >= previousStart) {
      previousRevenue += t.amount_cents || 0
      previousCount++
    }
  }
  const periodComparison: RevenuePeriodComparison = {
    current: { revenueCents: currentRevenue, salesCount: currentCount },
    // Sem NENHUMA venda nos 30 dias anteriores → sem base para comparar.
    previous:
      previousCount > 0 || previousRevenue > 0
        ? { revenueCents: previousRevenue, salesCount: previousCount }
        : null,
  }

  const converted = leads.filter((l) => {
    const s = (l.status || '').toLowerCase()
    return s === 'ganho' || s === 'won' || s === 'concluido' || s === 'concluído'
  })

  const rows: LeadRevenueRow[] = []
  if (converted.length > 0 && inScope.length > 0) {
    // pesos iguais com desempate determinístico por hash do id do lead
    const ordered = [...converted].sort((a, b) => hashString(a.id) - hashString(b.id))
    const baseShare = Math.floor(totalRevenueCents / ordered.length)
    let remainder = totalRevenueCents - baseShare * ordered.length
    for (const lead of ordered) {
      const extra = remainder > 0 ? 1 : 0
      if (remainder > 0) remainder -= 1
      const txCount = Math.max(1, Math.round(inScope.length / ordered.length))
      const conversionDate = transactions.find((t) => (t.amount_cents || 0) > 0)?.created || null
      rows.push(toRow(lead, baseShare + extra, txCount, conversionDate))
    }
  }

  // Leads sem receita atribuída — "—" honesto.
  const convertedIds = new Set(rows.map((r) => r.leadId))
  for (const lead of leads) {
    if (!convertedIds.has(lead.id)) {
      rows.push(toRow(lead, null, 0, null))
    }
  }

  const withRevenue = rows.filter((r) => r.revenueCents !== null && r.revenueCents > 0)
  const topLeads = [...withRevenue]
    .sort((a, b) => (b.revenueCents || 0) - (a.revenueCents || 0))
    .slice(0, 10)
  const averageRevenueCents =
    withRevenue.length > 0 ? Math.round(totalRevenueCents / withRevenue.length) : null

  // ---- Funil de receita por origem do lead (fonte: campo source de crm_leads) ----
  // A receita por lead é simulada; aqui ela é somada POR ORIGEM. Origem sem
  // nenhum lead convertido (ou sem receita atribuída) → revenueCents null → "—".
  const bySource = new Map<string, { leads: number; converted: number; cents: number }>()
  for (const lead of leads) {
    const key = lead.source || 'outro'
    const agg = bySource.get(key) || { leads: 0, converted: 0, cents: 0 }
    agg.leads++
    const s = (lead.status || '').toLowerCase()
    const isConverted = s === 'ganho' || s === 'won' || s === 'concluido' || s === 'concluído'
    if (isConverted) agg.converted++
    bySource.set(key, agg)
  }
  for (const row of rows) {
    if (row.revenueCents !== null && row.revenueCents > 0) {
      const key = row.source || 'outro'
      const agg = bySource.get(key)
      if (agg) agg.cents += row.revenueCents
    }
  }
  const knownSources = Object.keys(CRM_SOURCE_LABELS)
  const sourceKeys = Array.from(new Set([...knownSources, ...Array.from(bySource.keys())]))
  const revenueBySource: LeadSourceRevenueRow[] = sourceKeys.map((source) => {
    const agg = bySource.get(source)
    const cents = agg?.cents || 0
    return {
      source,
      label: (CRM_SOURCE_LABELS as Record<string, string>)[source] || source,
      leadsCount: agg?.leads || 0,
      convertedCount: agg?.converted || 0,
      revenueCents: cents > 0 ? cents : null,
    }
  })
  revenueBySource.sort(
    (a, b) => (b.revenueCents || 0) - (a.revenueCents || 0) || b.leadsCount - a.leadsCount,
  )

  // ---- Quebra REAL por coleção de origem (7 coleções; sem 'transactions') ----
  // Rótulos das fontes do relatório consolidado (orders = Marketplace, etc.).
  const byCollection = new Map<string, { count: number; cents: number }>()
  for (const t of inScope) {
    const key = t.source || '—'
    const agg = byCollection.get(key) || { count: 0, cents: 0 }
    agg.count++
    agg.cents += t.amount_cents || 0
    byCollection.set(key, agg)
  }
  const SOURCE_LABELS: Record<string, string> = Object.fromEntries(
    ALL_SALES_SOURCES.map((s) => [s.key, s.label]),
  )
  const collectionKeys = Array.from(
    new Set([...Object.keys(SOURCE_LABELS), ...Array.from(byCollection.keys())]),
  )
  const revenueByCollection: CollectionRevenueRow[] = collectionKeys.map((collection) => {
    const agg = byCollection.get(collection)
    const cents = agg?.cents || 0
    return {
      collection,
      label: SOURCE_LABELS[collection] || collection,
      salesCount: agg?.count || 0,
      revenueCents: cents > 0 ? cents : null,
    }
  })
  revenueByCollection.sort((a, b) => (b.revenueCents || 0) - (a.revenueCents || 0))

  return {
    rows,
    leadsWithRevenue: withRevenue.length,
    leadsWithoutRevenue: rows.length - withRevenue.length,
    totalRevenueCents,
    averageRevenueCents,
    topLeads,
    transactionsTotal: inScope.length,
    periodComparison,
    revenueBySource,
    revenueByCollection,
    attributionNote:
      'Receita SIMULADA: distribuição determinística entre leads convertidos — não há vínculo real venda↔lead no banco.',
  }
}

/** CSV com BOM UTF-8 do funil de receita por origem (padrão do portal). */
export function exportSourceRevenueToCSV(options: {
  filename?: string
  summary: LeadRevenueSummary
}): void {
  const { filename = 'receita-por-origem-ctlabs', summary } = options
  const lines: string[] = []

  lines.push('"FUNIL DE RECEITA POR ORIGEM - CTLABS SOCIAL (RECEITA SIMULADA)"')
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    '"Aviso: Receita SIMULADA por distribuicao deterministica entre leads convertidos - nao ha vinculo real venda/lead"',
  )
  lines.push('')
  lines.push('"ORIGEM","LEADS","CONVERTIDOS","CONVERSAO (%)","RECEITA (R$ SIMULADO)"')

  for (const row of summary.revenueBySource) {
    const convPct =
      row.leadsCount > 0 ? Math.round((row.convertedCount / row.leadsCount) * 100) : null
    const reais =
      row.revenueCents === null ? '—' : (row.revenueCents / 100).toFixed(2).replace('.', ',')
    lines.push(
      `"${(row.label || row.source || '—').replace(/"/g, '""')}",${row.leadsCount},${row.convertedCount},"${convPct === null ? '—' : convPct + '%'}","${reais}"`,
    )
  }

  const totalRevenue = summary.revenueBySource.reduce((s, r) => s + (r.revenueCents || 0), 0)
  const totalLeads = summary.revenueBySource.reduce((s, r) => s + r.leadsCount, 0)
  const totalConverted = summary.revenueBySource.reduce((s, r) => s + r.convertedCount, 0)
  lines.push('')
  lines.push(
    `"TOTAL",${totalLeads},${totalConverted},"","${(totalRevenue / 100).toFixed(2).replace('.', ',')}"`,
  )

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

/** CSV com BOM UTF-8, seguindo o padrão dos demais relatórios do portal. */
export function exportLeadRevenueToCSV(options: {
  filename?: string
  summary: LeadRevenueSummary
  referenceLabel?: string
}): void {
  const {
    filename = 'receita-por-lead-ctlabs',
    summary,
    referenceLabel = 'Todos os períodos',
  } = options
  const lines: string[] = []

  lines.push('"RELATORIO DE RECEITA POR LEAD - CTLABS SOCIAL (RECEITA SIMULADA)"')
  lines.push(`"Referencia: ${referenceLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    '"Aviso: Receita SIMULADA por distribuicao deterministica entre leads convertidos - nao ha vinculo real venda/lead"',
  )
  lines.push('')
  lines.push(
    '"LEAD","EMAIL","STATUS","ORIGEM","RECEITA (R$ SIMULADO)","TRANSACOES ATRIBUIDAS","DATA CONVERSAO"',
  )

  for (const row of summary.rows) {
    const reais =
      row.revenueCents === null ? '—' : (row.revenueCents / 100).toFixed(2).replace('.', ',')
    const conv = row.conversionDate ? row.conversionDate.slice(0, 10) : '—'
    lines.push(
      `"${(row.name || '—').replace(/"/g, '""')}","${(row.email || '—').replace(/"/g, '""')}","${(row.status || '—').replace(/"/g, '""')}","${(row.source || '—').replace(/"/g, '""')}","${reais}",${row.transactionsCount},"${conv}"`,
    )
  }

  lines.push('')
  lines.push(
    `"TOTAL RECEITA (R$ SIMULADO)","${(summary.totalRevenueCents / 100).toFixed(2).replace('.', ',')}"`,
  )
  lines.push(
    `"RECEITA MEDIA POR LEAD COM RECEITA","${summary.averageRevenueCents === null ? '—' : (summary.averageRevenueCents / 100).toFixed(2).replace('.', ',')}"`,
  )
  lines.push(`"LEADS COM RECEITA",${summary.leadsWithRevenue}`)
  lines.push(`"LEADS SEM RECEITA ATRIBUIDA",${summary.leadsWithoutRevenue}`)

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
