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

/** Retorna o número de assinantes de um criador específico (ou total global se omitido) */
export const getCreatorSubscribersCount = async (creatorId?: string): Promise<number> => {
  try {
    const filter = creatorId
      ? `active=true && (creator='${creatorId}' || user='${creatorId}')`
      : 'active=true'
    const res = await pb.collection('subscriptions').getList(1, 1, { filter })
    return res.totalItems
  } catch {
    return 0
  }
}

export const getSubscribersCount = getCreatorSubscribersCount

/** Verifica se o usuário atual é assinante ativo de um determinado criador (ou premium global) */
export const checkIsCreatorSubscriber = async (
  userId?: string | null,
  creatorId?: string | null,
): Promise<boolean> => {
  if (!userId) return false
  // O próprio criador tem acesso aos seus conteúdos
  if (creatorId && userId === creatorId) return true

  try {
    const sub = await pb
      .collection('subscriptions')
      .getFirstListItem<Subscription>(`user='${userId}' && active=true`)
    if (!sub) return false
    // Se a assinatura for global ou estiver associada ao criador
    if (!sub.creator || !creatorId || sub.creator === creatorId) {
      return true
    }
    return false
  } catch {
    return false
  }
}

/** Registra (ou reativa) a assinatura ilustrativa e marca o perfil como premium. */
export const subscribe = async (
  userId: string,
  creatorId?: string,
  planDetails?: {
    title?: string
    priceCents?: number
    paymentMethod?: string
    tierId?: string
    tierName?: string
    isLifetime?: boolean
  },
) => {
  const existing = await getSubscription(userId)
  const planName = planDetails?.title || planDetails?.tierName || PREMIUM_PLAN.name
  const price = planDetails?.priceCents ?? PREMIUM_PLAN.priceCents
  const paymentMethod = planDetails?.paymentMethod || 'pix'
  const tierId = planDetails?.tierId
  const tierName = planDetails?.tierName || planName
  const isLifetime = Boolean(planDetails?.isLifetime)

  // Próxima renovação simulada: para vitalício é perpétua (+100 anos), para mensal daqui a 30 dias
  const nextRenewal = new Date()
  if (isLifetime) {
    nextRenewal.setFullYear(nextRenewal.getFullYear() + 100)
  } else {
    nextRenewal.setDate(nextRenewal.getDate() + 30)
  }
  const renewalDateStr = nextRenewal.toISOString()

  if (existing) {
    await pb.collection('subscriptions').update<Subscription>(existing.id, {
      active: true,
      plan: planName,
      price_cents: price,
      payment_method: paymentMethod,
      ...(creatorId ? { creator: creatorId } : {}),
      ...(tierId ? { tier_id: tierId } : {}),
      ...(tierName ? { tier_name: tierName } : {}),
      is_lifetime: isLifetime,
      renewal_date: renewalDateStr,
    })
  } else {
    await pb.collection('subscriptions').create<Subscription>({
      user: userId,
      plan: planName,
      price_cents: price,
      active: true,
      payment_method: paymentMethod,
      ...(creatorId ? { creator: creatorId } : {}),
      ...(tierId ? { tier_id: tierId } : {}),
      ...(tierName ? { tier_name: tierName } : {}),
      is_lifetime: isLifetime,
      renewal_date: renewalDateStr,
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
        amount_cents: price,
        read: false,
      })
    } catch {
      /* ignore */
    }
  }

  // Conversão simulada para afiliado (se o assinante foi indicado)
  try {
    const { processAffiliateConversion } = await import('@/services/affiliates')
    await processAffiliateConversion({
      buyerId: userId,
      actionType: 'subscription',
      amountCents: price,
      description: `Assinatura de plano ${planName}`,
    })
  } catch {
    /* ignore */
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
