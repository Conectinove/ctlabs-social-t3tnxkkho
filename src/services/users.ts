import pb from '@/lib/pocketbase/client'
import { User, Follow } from '@/types'

/**
 * Detecta o erro de autocancelamento do SDK do PocketBase (ClientResponseError
 * com isAbort/status 0), disparado quando duas requisições idênticas partem do
 * mesmo client em paralelo (ex.: getUsers concorrentes em um Promise.all ou
 * remontagem rápida da página).
 */
const isAutoCancelled = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false
  const e = err as { isAbort?: boolean; status?: number; message?: string }
  if (e.isAbort) return true
  return e.status === 0 && /abort/i.test(e.message || '')
}

export const getUsers = async (options?: { filter?: string; limit?: number; sort?: string }) => {
  try {
    // requestKey: null desativa o dedup/autocancel do SDK para esta chamada:
    // chamadas idênticas em paralelo (perfil, busca, conversas) não se cancelam.
    const result = await pb.collection('users').getList<User>(1, options?.limit || 30, {
      filter: options?.filter || '',
      sort: options?.sort || '-created',
      requestKey: null,
    })
    return result.items
  } catch (err) {
    // Cancelamento por navegação nunca deve estourar como erro de runtime.
    if (isAutoCancelled(err)) return []
    throw err
  }
}

export const getUserById = async (id: string) => {
  return await pb.collection('users').getOne<User>(id, { requestKey: null })
}

export const checkIsFollowing = async (userId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb
      .collection('follows')
      .getFirstListItem(`follower='${currentUserId}' && following='${userId}'`)
    return true
  } catch {
    return false
  }
}

export const toggleFollow = async (userId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  if (currentUserId === userId) throw new Error('Não é possível seguir a si mesmo')

  try {
    const existing = await pb
      .collection('follows')
      .getFirstListItem<Follow>(`follower='${currentUserId}' && following='${userId}'`)
    await pb.collection('follows').delete(existing.id)
    return { following: false }
  } catch {
    await pb.collection('follows').create({
      follower: currentUserId,
      following: userId,
    })

    // Gerar notificação para o usuário seguido
    try {
      await pb.collection('notifications').create({
        user: userId,
        actor: currentUserId,
        type: 'follow',
        read: false,
      })
    } catch {
      /* intentionally ignored */
    }

    return { following: true }
  }
}

export const getFollowingIds = async (userId: string) => {
  try {
    const result = await pb.collection('follows').getList<Follow>(1, 200, {
      filter: `follower='${userId}'`,
      expand: 'following',
    })
    return result.items.map((f) => f.following)
  } catch {
    return []
  }
}

export const updateProfile = async (data: {
  name?: string
  username?: string
  bio?: string
  avatar?: File | null
  banner?: File | null
  oldPassword?: string
  password?: string
  email_notifications?: boolean
  show_online_status?: boolean
  private_profile?: boolean
  stream_platform?: string
  stream_url?: string
  stream_title?: string
  is_live?: boolean
  stream_started?: string
  subscription_title?: string
  subscription_price_cents?: number
  subscription_benefits?: string[]
  subscription_tiers?: any[]
  subscription_cover?: File | null
  creator_community?: string
  social_links?: import('@/types').UserSocialLinks
}) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  if (data.name !== undefined) formData.append('name', data.name)
  if (data.username !== undefined)
    formData.append('username', data.username.toLowerCase().replace(/[^a-z0-9_]/g, ''))
  if (data.bio !== undefined) formData.append('bio', data.bio)
  if (data.avatar) formData.append('avatar', data.avatar)
  if (data.banner) formData.append('banner', data.banner)
  if (data.email_notifications !== undefined)
    formData.append('email_notifications', String(data.email_notifications))
  if (data.show_online_status !== undefined)
    formData.append('show_online_status', String(data.show_online_status))
  if (data.private_profile !== undefined)
    formData.append('private_profile', String(data.private_profile))
  if (data.stream_platform !== undefined) formData.append('stream_platform', data.stream_platform)
  if (data.stream_url !== undefined) formData.append('stream_url', data.stream_url)
  if (data.stream_title !== undefined) formData.append('stream_title', data.stream_title)
  if (data.subscription_title !== undefined)
    formData.append('subscription_title', data.subscription_title)
  if (data.subscription_price_cents !== undefined)
    formData.append('subscription_price_cents', String(data.subscription_price_cents))
  if (data.subscription_benefits !== undefined)
    formData.append('subscription_benefits', JSON.stringify(data.subscription_benefits))
  if (data.subscription_tiers !== undefined)
    formData.append('subscription_tiers', JSON.stringify(data.subscription_tiers))
  if (data.subscription_cover) formData.append('subscription_cover', data.subscription_cover)
  if (data.creator_community !== undefined)
    formData.append('creator_community', data.creator_community)
  if (data.social_links !== undefined)
    formData.append('social_links', JSON.stringify(data.social_links))
  if (data.is_live !== undefined) formData.append('is_live', String(data.is_live))
  if (data.stream_started !== undefined) formData.append('stream_started', data.stream_started)
  if (data.password) {
    if (!data.oldPassword) throw new Error('Informe sua senha atual')
    formData.append('oldPassword', data.oldPassword)
    formData.append('password', data.password)
    formData.append('passwordConfirm', data.password)
  }

  return await pb.collection('users').update<User>(currentUserId, formData)
}

export const getFollowersCount = async (userId: string) => {
  try {
    const r = await pb.collection('follows').getList(1, 1, { filter: `following='${userId}'` })
    return r.totalItems
  } catch {
    return 0
  }
}

export const getFollowingCount = async (userId: string) => {
  try {
    const r = await pb.collection('follows').getList(1, 1, { filter: `follower='${userId}'` })
    return r.totalItems
  } catch {
    return 0
  }
}

/** Retorna a lista de usuários que seguem determinado usuário (seguidores). */
export const getFollowersList = async (userId: string): Promise<User[]> => {
  try {
    const records = await pb.collection('follows').getFullList({
      filter: `following='${userId}'`,
      expand: 'follower',
      sort: '-created',
    })
    return records
      .map((r: any) => r.expand?.follower as User | undefined)
      .filter((u): u is User => Boolean(u))
  } catch {
    return []
  }
}

/** Retorna a lista de usuários que determinado usuário segue (seguindo). */
export const getFollowingList = async (userId: string): Promise<User[]> => {
  try {
    const records = await pb.collection('follows').getFullList({
      filter: `follower='${userId}'`,
      expand: 'following',
      sort: '-created',
    })
    return records
      .map((r: any) => r.expand?.following as User | undefined)
      .filter((u): u is User => Boolean(u))
  } catch {
    return []
  }
}
