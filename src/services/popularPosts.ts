import { pb } from '@/lib/pocketbase/client'
import { Post } from '@/types'

const ONE_DAY_MS = 24 * 60 * 60 * 1000

export interface PopularPost {
  post: Post
  score: number
}

/**
 * Critério transparente: engajamento (curtidas + comentários + compartilhamentos + reposts)
 * dos últimos 14 dias, ordenado do maior para o menor. Retorna no máximo 5 posts.
 * A ordenação por engajamento é feita no cliente porque o PocketBase não permite
 * ordenar por soma de campos.
 */
export async function getPopularPosts(limit = 5): Promise<PopularPost[]> {
  const since = new Date(Date.now() - 14 * ONE_DAY_MS).toISOString().replace('T', ' ')
  const records = await pb.collection('posts').getList(1, 60, {
    filter: `created >= "${since}" && (is_paid = false || is_paid = null)`,
    sort: '-likes_count',
    expand: 'author,community,repost_of.author',
  })

  return records.items
    .map((record) => {
      const post = record as unknown as Post
      const score =
        (post.likes_count || 0) +
        (post.comments_count || 0) +
        (post.shares_count || 0) +
        (post.reposts_count || 0)
      return { post, score }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

/** Formata o critério de ranqueamento para exibição. */
export function popularScoreLabel(score: number): string {
  return `${score} ${score === 1 ? 'interação' : 'interações'} em 14 dias`
}
