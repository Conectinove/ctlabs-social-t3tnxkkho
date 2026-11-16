import { Heart, MessageCircle, Repeat, Bookmark, Zap } from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'

/**
 * Especificações e cálculos compartilhados do comparativo de dois posts
 * (ComparePostsDialog + ComparePostsPrintView): definição das métricas,
 * delta relativo, detecção de "grande vantagem" (>= 50%) e a base do
 * período anterior (média das métricas dos posts publicados na janela
 * anterior — o banco só guarda métricas cumulativas por post, então a
 * comparação honesta é contra a média do período, nunca número inventado).
 */

export interface MetricSpec {
  key: string
  label: string
  icon: React.ReactNode
  /** Valor numérico bruto (null = dado faltante → "—"). */
  valueOf: (post: CreatorPostPerformanceItem) => number | null
  /** Formatação do valor para exibição ("—" quando null). */
  format: (v: number) => string
  /** true quando o maior valor vence (todas as métricas aqui). */
  higherIsBetter?: true
}

export const fmtInt = (v: number) => v.toLocaleString('pt-BR')

export const METRICS: MetricSpec[] = [
  {
    key: 'score',
    label: 'Score de engajamento',
    icon: <Zap className="w-3.5 h-3.5 text-violet-600" aria-hidden />,
    valueOf: (p) => postEngagementScoreOf(p),
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'likes',
    label: 'Curtidas',
    icon: <Heart className="w-3.5 h-3.5 text-rose-500" aria-hidden />,
    valueOf: (p) => p.likes,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'comments',
    label: 'Comentários',
    icon: <MessageCircle className="w-3.5 h-3.5 text-blue-500" aria-hidden />,
    valueOf: (p) => p.comments,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'reposts',
    label: 'Reposts',
    icon: <Repeat className="w-3.5 h-3.5 text-emerald-500" aria-hidden />,
    valueOf: (p) => p.reposts ?? null,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'bookmarks',
    label: 'Salvamentos',
    icon: <Bookmark className="w-3.5 h-3.5 text-amber-500" aria-hidden />,
    valueOf: (p) => p.bookmarks ?? null,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'revenue',
    label: 'Receita vinculada',
    icon: <span className="text-xs font-black text-emerald-600">R$</span>,
    valueOf: (p) => {
      // Receita = vendas do post + tips (mesma conta do detalhe e da tabela).
      const total = (p.revenueCents || 0) + (p.tipsCents || 0)
      return total > 0 ? total : null
    },
    format: (v) => formatBRL(v),
    higherIsBetter: true,
  },
]

export const SCORE_FORMULA = 'curtidas + comentários×2 + reposts×3 + salvamentos×2'

/** Delta entre dois valores positivos (b relativo a a), em % — null sem base. */
export function relativeDelta(a: number, b: number): number | null {
  if (a <= 0) return null
  return Math.round(((b - a) / a) * 100)
}

/**
 * "Grande vantagem" (>= 50% do vencedor sobre o perdedor). Sem base no
 * perdedor (valor 0) qualquer vantagem do vencedor conta como grande.
 */
export function isBigAdvantage(winnerValue: number, loserValue: number): boolean {
  if (winnerValue <= loserValue) return false
  if (loserValue <= 0) return true
  return (winnerValue - loserValue) / loserValue >= 0.5
}

/** Vantagem do vencedor sobre o perdedor em % — null quando o perdedor é 0. */
export function advantagePercentOf(winnerValue: number, loserValue: number): number | null {
  if (loserValue <= 0) return null
  return Math.round(((winnerValue - loserValue) / loserValue) * 100)
}

export interface PreviousPeriodInfo {
  /** Rótulo da janela anterior (ex.: "30 dias anteriores"). */
  windowLabel: string
  /** false quando nenhum post foi publicado na janela anterior (UI mostra "—"). */
  hasPosts: boolean
  postsInWindow: number
  /** Média da métrica entre os posts da janela anterior (null = nenhum tem o dado). */
  baseline: Record<string, number | null>
}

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

/**
 * Base do período anterior equivalente (se o filtro é 30 dias, os 30 dias
 * anteriores), calculada a partir da lista completa de posts que a aba já
 * carrega — nenhuma query nova.
 */
export function computePreviousPeriodBaseline(
  allPosts: CreatorPostPerformanceItem[],
  windowDays: number,
): PreviousPeriodInfo {
  const now = new Date()
  const currentStart = startOfDay(new Date(now.getTime() - (windowDays - 1) * DAY_MS))
  const previousStart = new Date(currentStart.getTime() - windowDays * DAY_MS)
  const prevPosts = allPosts.filter((p) => inWindow(p, previousStart, currentStart))

  const baseline: Record<string, number | null> = {}
  for (const m of METRICS) {
    const values = prevPosts.map(m.valueOf).filter((v): v is number => v !== null)
    baseline[m.key] =
      values.length > 0 ? values.reduce((acc, v) => acc + v, 0) / values.length : null
  }

  return {
    windowLabel: `${windowDays} dias anteriores`,
    hasPosts: prevPosts.length > 0,
    postsInWindow: prevPosts.length,
    baseline,
  }
}

/**
 * Variação do valor atual de um post vs. a média do período anterior, em %
 * (null = sem base comparável → a UI exibe "—").
 */
export function previousPeriodDelta(
  post: CreatorPostPerformanceItem,
  spec: MetricSpec,
  prev: PreviousPeriodInfo | null,
): number | null {
  if (!prev || !prev.hasPosts) return null
  const current = spec.valueOf(post)
  const base = prev.baseline[spec.key]
  if (current === null || base === null || base <= 0) return null
  return Math.round(((current - base) / base) * 100)
}
