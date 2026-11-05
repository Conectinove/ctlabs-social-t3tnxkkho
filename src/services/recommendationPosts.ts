import pb from '@/lib/pocketbase/client'
import { Post, PostPurchase } from '@/types'
import {
  getRecommendationContext,
  rankPosts,
  RecommendationContext,
} from '@/services/recommendation'

/** Carrega posts para a aba "Para Você", reordenados pela pontuação de recomendação. */
export const getRecommendedPosts = async (options?: {
  page?: number
  perPage?: number
  baseFilter?: string
}): Promise<Post[]> => {
  const currentUserId = pb.authStore.record?.id
  const [result, context] = await Promise.all([
    pb.collection('posts').getList<Post>(options?.page || 1, options?.perPage || 30, {
      sort: '-created',
      filter: options?.baseFilter || '',
      expand: 'author,community',
    }),
    getRecommendationContext(currentUserId),
  ])
  return rankPosts(result.items, context)
}

/** O usuário já desbloqueou este post pago? */
export const hasPurchasedPost = async (postId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb
      .collection('post_purchases')
      .getFirstListItem<PostPurchase>(`post='${postId}' && buyer='${currentUserId}'`)
    return true
  } catch {
    return false
  }
}

/** Registra a compra simulada de um post pago. */
export const purchasePost = async (postId: string, priceCents: number) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  await pb.collection('post_purchases').create({
    post: postId,
    buyer: currentUserId,
    price_cents: priceCents,
  })
}

/** Extensão opcional do serviço de posts (mantida junto, sem duplicar código). */
export type { RecommendationContext }
