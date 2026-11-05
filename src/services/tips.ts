import pb from '@/lib/pocketbase/client'
import { Tip } from '@/types'

export interface SendTipData {
  creatorId: string
  postId?: string
  amountCents: number
}

/** Valores pré-definidos de gorjeta (ilustrativos — sem cobrança real). */
export const TIP_PRESETS_CENTS = [500, 1000, 2500]

/** Registra uma gorjeta simulada (nenhuma cobrança real é processada). */
export const sendTip = async ({ creatorId, postId, amountCents }: SendTipData) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  if (currentUserId === creatorId) throw new Error('Você não pode gorjetar seu próprio post')
  const created = await pb.collection('tips').create<Tip>({
    sender: currentUserId,
    creator: creatorId,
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
