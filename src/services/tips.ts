import pb from '@/lib/pocketbase/client'
import { Tip } from '@/types'

export interface SendTipData {
  creatorId: string
  postId?: string
  amountCents: number
  paymentMethod?: string
}

/** Valores pré-definidos de gorjeta (ilustrativos — sem cobrança real). */
export const TIP_PRESETS_CENTS = [500, 1000, 2500]

/** Registra uma gorjeta simulada (nenhuma cobrança real é processada). */
export const sendTip = async ({
  creatorId,
  postId,
  amountCents,
  paymentMethod = 'pix',
}: SendTipData) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  if (currentUserId === creatorId) throw new Error('Você não pode gorjetar seu próprio post')
  const created = await pb.collection('tips').create<Tip>({
    sender: currentUserId,
    creator: creatorId,
    payment_method: paymentMethod,
    ...(postId ? { post: postId } : {}),
    amount_cents: Math.max(1, Math.round(amountCents)),
  })

  // Gerar notificação para o criador
  try {
    await pb.collection('notifications').create({
      user: creatorId,
      actor: currentUserId,
      type: 'tip',
      post: postId || undefined,
      amount_cents: Math.max(1, Math.round(amountCents)),
      read: false,
    })
  } catch {
    /* falha não-bloqueante */
  }

  return created
}

/** Últimas gorjetas RECEBIDAS por um criador (visível para o próprio criador). */
export const getReceivedTips = async (creatorId: string, limit = 20) => {
  const result = await pb.collection('tips').getList<Tip>(1, limit, {
    filter: `creator='${creatorId}'`,
    sort: '-created',
    expand: 'sender,post',
  })
  return result.items
}

/** Últimas gorjetas ENVIADAS pelo usuário logado. */
export const getSentTips = async (senderId: string, limit = 20) => {
  const result = await pb.collection('tips').getList<Tip>(1, limit, {
    filter: `sender='${senderId}'`,
    sort: '-created',
    expand: 'creator,post',
  })
  return result.items
}

/** Total recebido por um criador, em centavos. */
export const getTotalReceivedCents = async (creatorId: string) => {
  const tips = await pb.collection('tips').getFullList({
    filter: `creator='${creatorId}'`,
    fields: 'id,amount_cents',
    perPage: 200,
  })
  return tips.reduce((sum, tip) => sum + (tip.amount_cents || 0), 0)
}

export interface SupporterLeaderboardItem {
  userId: string
  name: string
  username?: string
  avatar?: string
  totalAmountCents: number
  tipsCount: number
}

/**
 * Retorna ranking agregado de apoiadores que mais gorjetaram para o criador,
 * ordenado pelo maior valor total acumulado.
 */
export const getSupportersLeaderboard = async (
  creatorId: string,
): Promise<SupporterLeaderboardItem[]> => {
  try {
    const tips = await pb.collection('tips').getFullList<Tip>({
      filter: `creator='${creatorId}'`,
      expand: 'sender',
      sort: '-created',
    })

    const map = new Map<string, SupporterLeaderboardItem>()

    for (const t of tips) {
      const senderId = t.sender
      if (!senderId) continue
      const senderUser = (t.expand as any)?.sender
      const amt = t.amount_cents || 0

      const existing = map.get(senderId)
      if (existing) {
        existing.totalAmountCents += amt
        existing.tipsCount += 1
        if (senderUser) {
          existing.name = senderUser.name || existing.name
          existing.username = senderUser.username || existing.username
          existing.avatar = senderUser.avatar || existing.avatar
        }
      } else {
        map.set(senderId, {
          userId: senderId,
          name: senderUser?.name || senderUser?.username || 'Apoiador',
          username: senderUser?.username,
          avatar: senderUser?.avatar,
          totalAmountCents: amt,
          tipsCount: 1,
        })
      }
    }

    const list = Array.from(map.values())
    list.sort((a, b) => b.totalAmountCents - a.totalAmountCents)
    return list
  } catch (err) {
    console.warn('Erro ao buscar ranking de apoiadores:', err)
    return []
  }
}
