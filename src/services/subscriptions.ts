import { Subscription } from '@/types'
import pb from '@/lib/pocketbase/client'
import { PREMIUM_PLAN } from '@/lib/monetization'

/** O usuário atual é assinante do Ctlabs Premium? */
export const isSubscriber = (userId?: string | null) => Boolean(userId)

export const getSubscription = async (userId: string): Promise<Subscription | null> => {
  try {
    return await pb.collection('subscriptions').getFirstListItem<Subscription>(`user='${userId}'`)
  } catch {
    return null
  }
}

/** Registra (ou reativa) a assinatura ilustrativa e marca o perfil como premium. */
export const subscribe = async (userId: string, creatorId?: string) => {
  const existing = await getSubscription(userId)
  if (existing) {
    await pb.collection('subscriptions').update<Subscription>(existing.id, {
      active: true,
      plan: PREMIUM_PLAN.name,
      price_cents: PREMIUM_PLAN.priceCents,
    })
  } else {
    await pb.collection('subscriptions').create<Subscription>({
      user: userId,
      plan: PREMIUM_PLAN.name,
      price_cents: PREMIUM_PLAN.priceCents,
      active: true,
    })
  }
  const updated = await pb.collection('users').update(userId, { is_premium: true })

  // Se a assinatura foi realizada com referência a um criador específico ou para os criadores seguidos
  if (creatorId && creatorId !== userId) {
    try {
      await pb.collection('notifications').create({
        user: creatorId,
        actor: userId,
        type: 'subscription',
        amount_cents: PREMIUM_PLAN.priceCents,
        read: false,
      })
    } catch {
      /* ignore */
    }
  }

  return updated
}

/** Cancela: desativa a assinatura e remove a flag premium do perfil. */
export const unsubscribe = async (userId: string) => {
  const existing = await getSubscription(userId)
  if (existing) {
    await pb.collection('subscriptions').update<Subscription>(existing.id, { active: false })
  }
  const updated = await pb.collection('users').update(userId, { is_premium: false })
  return updated
}
