// Helper module for PostsPerformanceTab period comparison (últimos 30 dias vs. 30 anteriores)
// Uses only data already loaded by getCreatorPostsPerformance — no new backend calls.
import { CreatorPostPerformanceItem, exportPostsPerformanceToCSV } from '@/services/salesReports'

export interface PeriodTotals {
  posts: number
  views: number
  likes: number
  comments: number
  shares: number
  bookmarks: number
  // Alcance/impressões e cliques no link NÃO existem na coleção `posts`:
  // ficam null (exibidos como "—"), nunca inventados.
  impressions: number | null
  clicks: number | null
  ctrPercent: number | null
  revenueCents: number
  engagementRatePercent: number
  /** Comentários por curtida × 100 (null quando não há curtidas no período). */
  commentRatePercent: number | null
  /** % dos posts com comentários que o criador respondeu (null sem base). */
  replyRatePercent: number | null
}

export type MetricVariationKey =
  | 'views'
  | 'likes'
  | 'comments'
  | 'shares'
  | 'bookmarks'
  | 'impressions'
  | 'clicks'
  | 'ctr'
  | 'revenue'
  | 'engagement'
  | 'commentRate'
  | 'replyRate'

export interface MetricVariation {
  key: MetricVariationKey
  label: string
  /** null = sem dado real (métrica indisponível na coleção posts) — a UI exibe "—". */
  current: number | null
  previous: number | null
  variationPercent: number | null // null = sem base comparável no período anterior
  format: 'number' | 'percent' | 'currency' | 'ctr'
  /** true quando a métrica não existe na coleção `posts` (impressões/cliques/CTR). */
  unavailable?: boolean
}

export interface PeriodWindow {
  label: string
  start: Date
  end: Date
  posts: CreatorPostPerformanceItem[]
  totals: PeriodTotals
}

export const DEFAULT_WINDOW_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

function startOfDay(d: Date): Date {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function inWindow(post: CreatorPostPerformanceItem, start: Date, end: Date): boolean {
  if (!post.created) return false
  const t = new Date(post.created).getTime()
  return t >= start.getTime() && t < end.getTime()
}

function computeTotals(posts: CreatorPostPerformanceItem[]): PeriodTotals {
  let views = 0
  let likes = 0
  let comments = 0
  let shares = 0
  let bookmarks = 0
  let revenueCents = 0
  let answeredPosts = 0

  for (const p of posts) {
    views += p.views || 0
    likes += p.likes || 0
    comments += p.comments || 0
    shares += p.shares || 0
    // Salvamentos = dado real, agregado de saved_posts (bookmarks em creator.ts)
    bookmarks += p.bookmarks || 0
    revenueCents += p.revenueCents || 0
    if ((p.comments || 0) > 0 && p.realReplyRatePercent != null) answeredPosts += 1
  }

  const engagementRatePercent =
    views > 0 ? Number((((likes + comments + shares) / views) * 100).toFixed(1)) : 0

  // Taxa de comentários consolidada: comentários ÷ curtidas × 100 ("—" sem curtidas).
  const commentRatePercent = likes > 0 ? Number(((comments / likes) * 100).toFixed(1)) : null

  // Taxa de resposta consolidada: posts com comentários respondidos ÷ posts com
  // comentários × 100 ("—" quando nenhum post do período tem comentários).
  const postsWithComments = posts.filter((p) => (p.comments || 0) > 0).length
  const replyRatePercent =
    postsWithComments > 0 ? Number(((answeredPosts / postsWithComments) * 100).toFixed(1)) : null

  return {
    posts: posts.length,
    views,
    likes,
    comments,
    shares,
    bookmarks,
    impressions: null,
    clicks: null,
    ctrPercent: null,
    revenueCents,
    engagementRatePercent,
    commentRatePercent,
    replyRatePercent,
  }
}

function variationPercent(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous <= 0) return null
  return Number((((current - previous) / previous) * 100).toFixed(1))
}

export function buildPeriodComparison(
  posts: CreatorPostPerformanceItem[],
  windowDays: number = DEFAULT_WINDOW_DAYS,
): { current: PeriodWindow; previous: PeriodWindow; variations: MetricVariation[] } {
  const now = new Date()
  const currentStart = startOfDay(new Date(now.getTime() - (windowDays - 1) * DAY_MS))
  const currentEnd = new Date(startOfDay(now).getTime() + DAY_MS)
  const previousStart = new Date(currentStart.getTime() - windowDays * DAY_MS)

  const currentPosts = posts.filter((p) => inWindow(p, currentStart, currentEnd))
  const previousPosts = posts.filter((p) => inWindow(p, previousStart, currentStart))

  const current: PeriodWindow = {
    label: `Últimos ${windowDays} dias`,
    start: currentStart,
    end: currentEnd,
    posts: currentPosts,
    totals: computeTotals(currentPosts),
  }
  const previous: PeriodWindow = {
    label: `${windowDays} dias anteriores`,
    start: previousStart,
    end: currentStart,
    posts: previousPosts,
    totals: computeTotals(previousPosts),
  }

  return {
    current,
    previous,
    variations: buildMetricVariations(current.totals, previous.totals),
  }
}

export function buildMetricVariations(
  current: PeriodTotals,
  previous: PeriodTotals,
): MetricVariation[] {
  return [
    {
      key: 'views',
      label: 'Visualizações',
      current: current.views,
      previous: previous.views,
      variationPercent: variationPercent(current.views, previous.views),
      format: 'number',
    },
    {
      key: 'likes',
      label: 'Curtidas',
      current: current.likes,
      previous: previous.likes,
      variationPercent: variationPercent(current.likes, previous.likes),
      format: 'number',
    },
    {
      key: 'comments',
      label: 'Comentários',
      current: current.comments,
      previous: previous.comments,
      variationPercent: variationPercent(current.comments, previous.comments),
      format: 'number',
    },
    {
      key: 'shares',
      label: 'Compartilhamentos',
      current: current.shares,
      previous: previous.shares,
      variationPercent: variationPercent(current.shares, previous.shares),
      format: 'number',
    },
    {
      key: 'bookmarks',
      label: 'Salvamentos',
      current: current.bookmarks,
      previous: previous.bookmarks,
      variationPercent: variationPercent(current.bookmarks, previous.bookmarks),
      format: 'number',
    },
    {
      key: 'impressions',
      label: 'Alcance / Impressões',
      current: null,
      previous: null,
      variationPercent: null,
      format: 'number',
      unavailable: true,
    },
    {
      key: 'clicks',
      label: 'Cliques no link',
      current: null,
      previous: null,
      variationPercent: null,
      format: 'number',
      unavailable: true,
    },
    {
      key: 'ctr',
      label: 'CTR',
      current: null,
      previous: null,
      variationPercent: null,
      format: 'ctr',
      unavailable: true,
    },
    {
      key: 'revenue',
      label: 'Receita',
      current: current.revenueCents,
      previous: previous.revenueCents,
      variationPercent: variationPercent(current.revenueCents, previous.revenueCents),
      format: 'currency',
    },
    {
      key: 'engagement',
      label: 'Taxa de engajamento',
      current: current.engagementRatePercent,
      previous: previous.engagementRatePercent,
      variationPercent: variationPercent(
        current.engagementRatePercent,
        previous.engagementRatePercent,
      ),
      format: 'percent',
    },
    {
      key: 'commentRate',
      label: 'Taxa de comentários',
      current: current.commentRatePercent,
      previous: previous.commentRatePercent,
      variationPercent: variationPercent(current.commentRatePercent, previous.commentRatePercent),
      format: 'percent',
    },
    {
      key: 'replyRate',
      label: 'Taxa de resposta',
      current: current.replyRatePercent,
      previous: previous.replyRatePercent,
      variationPercent: variationPercent(current.replyRatePercent, previous.replyRatePercent),
      format: 'percent',
    },
  ]
}

export interface PeriodPerformanceSummary {
  windowDays: number
  current: PeriodWindow
  previous: PeriodWindow
  variations: MetricVariation[]
  bestPosts: CreatorPostPerformanceItem[]
  worstPosts: CreatorPostPerformanceItem[]
}

/** Melhores/piores por taxa de engajamento dentro do período atual (mín. 1 view para engajar). */
export function buildPeriodPerformanceSummary(
  posts: CreatorPostPerformanceItem[],
  windowDays: number = DEFAULT_WINDOW_DAYS,
  limit = 5,
): PeriodPerformanceSummary {
  const { current, previous } = buildPeriodComparison(posts, windowDays)
  const variations = buildMetricVariations(current.totals, previous.totals)

  const rankable = current.posts.filter((p) => (p.views || 0) > 0)
  const ranked = [...rankable].sort((a, b) => {
    if (b.engagementRatePercent !== a.engagementRatePercent) {
      return b.engagementRatePercent - a.engagementRatePercent
    }
    return (b.views || 0) - (a.views || 0)
  })

  return {
    windowDays,
    current: { ...current, label: `Últimos ${windowDays} dias` },
    previous: { ...previous, label: `${windowDays} dias anteriores` },
    variations,
    bestPosts: ranked.slice(0, limit),
    worstPosts: [...ranked].reverse().slice(0, limit),
  }
}

function formatMetricValue(value: number | null, format: MetricVariation['format']): string {
  if (value === null) return '—'
  if (format === 'currency') return formatBRLFromCents(value)
  if (format === 'percent') return `${value}%`
  if (format === 'ctr') return `${value.toFixed(2).replace('.', ',')}%`
  return String(value)
}

function formatBRLFromCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function formatVariationPercent(variationPercent: number | null): string {
  if (variationPercent === null) return '—'
  const sign = variationPercent > 0 ? '+' : ''
  return `${sign}${variationPercent}%`
}

export interface PeriodPerformanceCSVInput {
  summary: PeriodPerformanceSummary
  filename?: string
}

/** Exporta o resumo consolidado + comparação de períodos + melhores/piores posts em CSV (com BOM p/ Excel). */
export function exportPeriodPerformanceToCSV({
  summary,
  filename = 'relatorio-desempenho-periodo',
}: PeriodPerformanceCSVInput): void {
  const escapeCSV = (value: string | number | null | undefined): string => {
    if (value === null || value === undefined) return ''
    const str = String(value)
    if (/[";\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
    return str
  }

  const lines: string[] = []
  const { current, previous, variations, bestPosts, worstPosts, windowDays } = summary

  lines.push('Relatorio de desempenho por periodo')
  lines.push(`Janela;Ultimos ${windowDays} dias vs ${windowDays} dias anteriores`)
  lines.push(
    `Periodo atual;${current.start.toLocaleDateString('pt-BR')} a ${current.end.toLocaleDateString('pt-BR')}`,
  )
  lines.push(
    `Periodo anterior;${previous.start.toLocaleDateString('pt-BR')} a ${previous.end.toLocaleDateString('pt-BR')}`,
  )
  lines.push('')
  lines.push('Metrica;Periodo atual;Periodo anterior;Variacao (%)')
  for (const v of variations) {
    lines.push(
      [
        v.label,
        v.current === null ? '—' : formatMetricValue(v.current, v.format),
        v.previous === null ? '—' : formatMetricValue(v.previous, v.format),
        v.variationPercent === null ? '—' : formatVariationPercent(v.variationPercent),
      ].join(';'),
    )
  }
  lines.push('')

  const postRows = (heading: string, list: CreatorPostPerformanceItem[]) => {
    lines.push(heading)
    lines.push(
      'Titulo;Data;Views;Curtidas;Comentarios;Salvamentos;Taxa engajamento (%);Receita (BRL)',
    )
    if (list.length === 0) {
      lines.push('(sem posts com views no periodo)')
      return
    }
    for (const p of list) {
      lines.push(
        [
          p.title || '(sem titulo)',
          p.created ? new Date(p.created).toLocaleDateString('pt-BR') : '',
          p.views || 0,
          p.likes || 0,
          p.comments || 0,
          p.bookmarks || 0,
          p.engagementRatePercent,
          (p.revenueCents || 0) / 100,
        ].join(';'),
      )
    }
    lines.push('')
  }

  postRows('Melhores posts do periodo', bestPosts)
  postRows('Piores posts do periodo', worstPosts)

  const csv = '\uFEFF' + lines.join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// reexport para o painel usar o export existente da tabela detalhada
export { exportPostsPerformanceToCSV }
