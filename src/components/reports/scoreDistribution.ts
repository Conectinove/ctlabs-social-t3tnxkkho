import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'

/**
 * Distribuição de score de engajamento (curtidas + comentários×2 + reposts×3 +
 * salvamentos×2) em tercis dos posts do período: baixo / médio / alto.
 * Fonte ÚNICA do cálculo — usada pela aba Engajamento (PostsEngagementTab) e
 * pelo detalhe do post (PostPerformanceDetailDialog). Menos de 3 posts não tem
 * tercil: devolve null e a UI mostra "—" — nada inventado.
 */
export interface ScoreDistribution {
  total: number
  /** Corte do tercil inferior (baixo ≤ t1). */
  t1: number
  /** Corte do tercil médio (medio ≤ t2, acima disso alto). */
  t2: number
  baixo: ScoredPost[]
  medio: ScoredPost[]
  alto: ScoredPost[]
}

export interface ScoredPost {
  post: CreatorPostPerformanceItem
  score: number
}

export function buildScoreDistribution(
  posts: CreatorPostPerformanceItem[],
): ScoreDistribution | null {
  const withScores = posts.map((p) => ({ post: p, score: postEngagementScoreOf(p) }))
  if (withScores.length < 3) return null
  const sorted = [...withScores].sort((a, b) => a.score - b.score)
  const cut = (t: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(t * sorted.length))].score
  const t1 = cut(1 / 3)
  const t2 = cut(2 / 3)
  return {
    total: withScores.length,
    t1,
    t2,
    baixo: withScores.filter((x) => x.score <= t1),
    medio: withScores.filter((x) => x.score > t1 && x.score <= t2),
    alto: withScores.filter((x) => x.score > t2),
  }
}

/**
 * Posição do post no ranking geral do período (1º = maior score). null quando
 * o post não está no conjunto do período — a UI mostra "—".
 */
export function postRankInPeriod(
  post: CreatorPostPerformanceItem,
  periodPosts: CreatorPostPerformanceItem[],
): { position: number; total: number } | null {
  const ranked = [...periodPosts]
    .map((p) => ({ id: p.id, score: postEngagementScoreOf(p) }))
    .sort((a, b) => b.score - a.score)
  const idx = ranked.findIndex((x) => x.id === post.id)
  if (idx < 0) return null
  return { position: idx + 1, total: ranked.length }
}
