import type { CreatorPostPerformanceItem } from '@/services/salesReports'
import { postEngagementScoreOf } from '@/services/salesReports'
import type { ShareEventRecord } from '@/services/engagementTracking'

/**
 * Monta o payload REAL (somente números da aba) para o card ✨
 * "Desempenho dos posts" — nenhum dado simulado: tudo deriva de
 * CreatorPostPerformanceItem[] + share_events já carregados pela aba.
 */
export function buildPostsPerformanceAiPayload(
  posts: CreatorPostPerformanceItem[],
  shareEvents: ShareEventRecord[],
): string {
  const total = posts.length
  const avgEngagement =
    total > 0
      ? Math.round((posts.reduce((s, p) => s + p.engagementRatePercent, 0) / total) * 10) / 10
      : null
  const totalRevenueCents = posts.reduce((s, p) => s + p.revenueCents, 0)
  const totalViews = posts.reduce((s, p) => s + p.views, 0)
  const totalLikes = posts.reduce((s, p) => s + p.likes, 0)
  const totalComments = posts.reduce((s, p) => s + p.comments, 0)

  // Melhor post = maior score de engajamento (mesma métrica da ordenação da aba)
  const best = posts.reduce<CreatorPostPerformanceItem | null>(
    (bestSoFar, p) =>
      bestSoFar === null || postEngagementScoreOf(p) > postEngagementScoreOf(bestSoFar)
        ? p
        : bestSoFar,
    null,
  )

  // Distribuição por faixa de score (mesma métrica da ordenação por score)
  const bands = { baixo: 0, medio: 0, alto: 0 } as Record<string, number>
  for (const p of posts) {
    const s = postEngagementScoreOf(p)
    if (s >= 50) bands.alto++
    else if (s >= 20) bands.medio++
    else bands.baixo++
  }

  // Comparativo por rede: compartilhamentos reais (share_events)
  const byChannel = new Map<string, number>()
  for (const ev of shareEvents) {
    const ch = (ev.channel || 'outros').toLowerCase()
    byChannel.set(ch, (byChannel.get(ch) ?? 0) + 1)
  }
  const channelLines =
    byChannel.size > 0
      ? Array.from(byChannel.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([ch, n]) => `  - ${ch}: ${n} compartilhamento(s)`)
          .join('\n')
      : '  (nenhum compartilhamento registrado)'

  const bestLine =
    best !== null
      ? `Melhor post (maior score): "${best.title}" — score ${postEngagementScoreOf(best)}, ${best.views} views, ${best.likes} curtidas, ${best.comments} comentários, ${best.engagementRatePercent}% eng., receita R$ ${(best.revenueCents / 100).toFixed(2)}`
      : 'Melhor post: (nenhum)'

  return [
    `Total de posts publicados: ${total}`,
    `Média de engajamento: ${avgEngagement === null ? '—' : `${avgEngagement}%`}`,
    `Receita total no período: R$ ${(totalRevenueCents / 100).toFixed(2)}`,
    `Totais: ${totalViews} views, ${totalLikes} curtidas, ${totalComments} comentários`,
    bestLine,
    `Distribuição por faixa de score: alto (≥50) = ${bands.alto}, médio (20-49) = ${bands.medio}, baixo (<20) = ${bands.baixo}`,
    'Compartilhamentos por rede (share_events):',
    channelLines,
  ].join('\n')
}
