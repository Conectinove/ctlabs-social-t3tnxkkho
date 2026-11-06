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
      expand: 'author,community,repost_of,repost_of.author,repost_of.community',
    }),
    getRecommendationContext(currentUserId),
  ])

  let items = result.items
  if (currentUserId) {
    try {
      const { getMyBlockRelationshipIds } = await import('@/services/blocks')
      const { allHiddenUserIds } = await getMyBlockRelationshipIds(currentUserId)
      if (allHiddenUserIds.length > 0) {
        items = items.filter((p) => {
          const authorId = p.author
          const repostAuthor = p.expand?.repost_of?.author
          return (
            !allHiddenUserIds.includes(authorId) &&
            (!repostAuthor || !allHiddenUserIds.includes(repostAuthor))
          )
        })
      }
    } catch {
      // fallback
    }
  }

  // Filtro adicional no cliente para garantir que agendados para o futuro de outros autores nunca vazem
  const nowTime = Date.now()
  const filtered = items.filter((p) => {
    if (!p.scheduled_at) return true
    const scheduledTime = new Date(p.scheduled_at).getTime()
    if (isNaN(scheduledTime) || scheduledTime <= nowTime) return true
    return Boolean(currentUserId && p.author === currentUserId)
  })

  return rankPosts(filtered, context)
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
export const purchasePost = async (
  postId: string,
  priceCents: number,
  paymentMethod: string = 'pix',
) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  const created = await pb.collection('post_purchases').create({
    post: postId,
    buyer: currentUserId,
    price_cents: priceCents,
    payment_method: paymentMethod,
  })

  // Notificar o autor do post comprado
  try {
    const post = await pb.collection('posts').getOne<Post>(postId)
    if (post.author && post.author !== currentUserId) {
      await pb.collection('notifications').create({
        user: post.author,
        actor: currentUserId,
        type: 'purchase',
        post: postId,
        amount_cents: priceCents,
        read: false,
      })
    }
  } catch {
    /* falha não-bloqueante */
  }

  // Conversão simulada para afiliado (se o comprador foi indicado)
  if (priceCents > 0) {
    try {
      const { processAffiliateConversion } = await import('@/services/affiliates')
      await processAffiliateConversion({
        buyerId: currentUserId,
        actionType: 'post_sale',
        amountCents: priceCents,
        description: 'Compra de post exclusivo pago',
      })
    } catch {
      /* ignore */
    }
  }

  return created
}

/** Desbloqueia post pago utilizando a assinatura ativa do criador (sem cobrança). */
export const unlockPostWithSubscription = async (postId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const created = await pb.collection('post_purchases').create({
    post: postId,
    buyer: currentUserId,
    price_cents: 0,
    payment_method: 'subscription',
  })

  // Notificar o autor do post sobre o desbloqueio por assinante
  try {
    const post = await pb.collection('posts').getOne<Post>(postId)
    if (post.author && post.author !== currentUserId) {
      await pb.collection('notifications').create({
        user: post.author,
        actor: currentUserId,
        type: 'purchase',
        post: postId,
        amount_cents: 0,
        read: false,
      })
    }
  } catch {
    /* falha não-bloqueante */
  }

  return created
}

/** Extensão opcional do serviço de posts (mantida junto, sem duplicar código). */
export type { RecommendationContext }
