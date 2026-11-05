import pb from '@/lib/pocketbase/client'
import { Block, User } from '@/types'

/**
 * Retorna os IDs dos usuários bloqueados pelo usuário atual
 * E os IDs dos usuários que bloquearam o usuário atual (bloqueio mútuo na exibição).
 */
export const getMyBlockRelationshipIds = async (
  userId?: string,
): Promise<{
  blockedByMeIds: string[]
  blockedMeIds: string[]
  allHiddenUserIds: string[]
}> => {
  const currentUserId = userId || pb.authStore.record?.id
  if (!currentUserId) {
    return { blockedByMeIds: [], blockedMeIds: [], allHiddenUserIds: [] }
  }

  try {
    const list = await pb.collection('blocks').getFullList<Block>({
      filter: `blocker='${currentUserId}' || blocked='${currentUserId}'`,
      sort: '-created',
    })

    const blockedByMeIds: string[] = []
    const blockedMeIds: string[] = []
    const set = new Set<string>()

    for (const b of list) {
      if (b.blocker === currentUserId) {
        blockedByMeIds.push(b.blocked)
        set.add(b.blocked)
      } else if (b.blocked === currentUserId) {
        blockedMeIds.push(b.blocker)
        set.add(b.blocker)
      }
    }

    return {
      blockedByMeIds,
      blockedMeIds,
      allHiddenUserIds: Array.from(set),
    }
  } catch {
    return { blockedByMeIds: [], blockedMeIds: [], allHiddenUserIds: [] }
  }
}

/**
 * Retorna a lista de registros de bloqueio criados pelo usuário logado com o usuário expandido.
 */
export const getMyBlockedUsers = async (): Promise<Block[]> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return []

  try {
    const list = await pb.collection('blocks').getFullList<Block>({
      filter: `blocker='${currentUserId}'`,
      sort: '-created',
      expand: 'blocked',
    })
    return list
  } catch {
    return []
  }
}

/**
 * Verifica se existe bloqueio ativo entre dois usuários (em qualquer direção).
 */
export const checkIsBlocked = async (
  targetUserId: string,
): Promise<{ blockedByMe: boolean; blockedByThem: boolean; isBlocked: boolean }> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId || !targetUserId || currentUserId === targetUserId) {
    return { blockedByMe: false, blockedByThem: false, isBlocked: false }
  }

  try {
    const list = await pb.collection('blocks').getFullList<Block>({
      filter: `(blocker='${currentUserId}' && blocked='${targetUserId}') || (blocker='${targetUserId}' && blocked='${currentUserId}')`,
    })

    const blockedByMe = list.some((b) => b.blocker === currentUserId && b.blocked === targetUserId)
    const blockedByThem = list.some(
      (b) => b.blocker === targetUserId && b.blocked === currentUserId,
    )

    return {
      blockedByMe,
      blockedByThem,
      isBlocked: blockedByMe || blockedByThem,
    }
  } catch {
    return { blockedByMe: false, blockedByThem: false, isBlocked: false }
  }
}

/**
 * Bloqueia um usuário (cria o registro na coleção blocks e remove eventual follow).
 */
export const blockUser = async (targetUserId: string): Promise<Block> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  if (currentUserId === targetUserId) throw new Error('Você não pode bloquear a si mesmo')

  // Se já seguir, remover follow
  try {
    const existingFollow = await pb
      .collection('follows')
      .getFirstListItem(`follower='${currentUserId}' && following='${targetUserId}'`)
    await pb.collection('follows').delete(existingFollow.id)
  } catch {
    /* intentionally ignored */
  }

  try {
    const theyFollow = await pb
      .collection('follows')
      .getFirstListItem(`follower='${targetUserId}' && following='${currentUserId}'`)
    await pb.collection('follows').delete(theyFollow.id)
  } catch {
    /* intentionally ignored */
  }

  return await pb.collection('blocks').create<Block>(
    {
      blocker: currentUserId,
      blocked: targetUserId,
    },
    {
      expand: 'blocked',
    },
  )
}

/**
 * Desbloqueia um usuário removendo o registro onde o usuário atual é o bloqueador.
 */
export const unblockUser = async (targetUserId: string): Promise<void> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const existing = await pb
    .collection('blocks')
    .getFirstListItem<Block>(`blocker='${currentUserId}' && blocked='${targetUserId}'`)

  await pb.collection('blocks').delete(existing.id)
}
