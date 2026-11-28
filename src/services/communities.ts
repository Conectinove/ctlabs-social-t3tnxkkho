import pb from '@/lib/pocketbase/client'
import { Community, CommunityMember } from '@/types'

/**
 * Normaliza texto para busca tolerante: minúsculas e sem acentos, para que
 * "tecnlg" encontre "Tecnologia" e "musica" encontre "Música".
 */
export const normalizeSearchText = (value?: string | null) =>
  (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export const searchCommunities = (communities: Community[], rawQuery: string) => {
  const q = normalizeSearchText(rawQuery).trim()
  if (!q) return communities
  const tokens = q.split(/\s+/).filter(Boolean)

  const scored = communities
    .map((c) => {
      const name = normalizeSearchText(c.name)
      const description = normalizeSearchText(c.description)
      const haystack = `${name} ${description}`

      let score = 0
      // Cada token precisa casar em algum lugar (nome pesa mais que descrição).
      for (const token of tokens) {
        if (name.includes(token)) score += 4
        else if (description.includes(token)) score += 2
        else if (haystack.split(/\s+/).some((w) => w.startsWith(token))) score += 1
        else return null // token ausente — não é resultado
      }
      // Bônus de ranqueamento: nome que começa com o termo e popularidade.
      if (name.startsWith(tokens[0])) score += 2
      score += Math.min(3, (c.members_count || 0) / 500)
      return { c, score }
    })
    .filter((x): x is { c: Community; score: number } => x !== null)

  return scored
    .sort((a, b) => b.score - a.score || (b.c.members_count || 0) - (a.c.members_count || 0))
    .map((x) => x.c)
}

export const getCommunities = async (limit = 20) => {
  const result = await pb.collection('communities').getList<Community>(1, limit, {
    sort: '-members_count',
    expand: 'owner',
  })
  return result.items
}

export const getCommunityBySlug = async (slug: string) => {
  return await pb.collection('communities').getFirstListItem<Community>(`slug='${slug}'`, {
    expand: 'owner',
  })
}

export const createCommunity = async (data: {
  name: string
  slug: string
  description?: string
  image?: File | null
}) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  formData.append('name', data.name)
  formData.append('slug', data.slug.toLowerCase().replace(/[^a-z0-9-]/g, ''))
  if (data.description) formData.append('description', data.description)
  formData.append('owner', currentUserId)
  formData.append('members_count', '1')
  if (data.image) formData.append('image', data.image)

  const comm = await pb.collection('communities').create<Community>(formData)

  // Criar membro fundador
  await pb.collection('community_members').create({
    community: comm.id,
    user: currentUserId,
    role: 'owner',
  })

  // Notificar os seguidores do fundador sobre a nova comunidade (mesmo
  // mecanismo de curtidas/comentários/seguidores: coleção notifications).
  try {
    const followers = await pb.collection('follows').getFullList({
      filter: `following='${currentUserId}'`,
      expand: 'follower',
    })
    const recipientIds = followers
      .map((f: any) => f.expand?.follower?.id as string | undefined)
      .filter((id): id is string => Boolean(id) && id !== currentUserId)
    await Promise.all(
      recipientIds.map((recipientId) =>
        pb
          .collection('notifications')
          .create({
            user: recipientId,
            actor: currentUserId,
            type: 'new_community',
            community: comm.id,
            read: false,
          })
          .catch(() => {}),
      ),
    )
  } catch {
    /* falha na notificação não bloqueia a criação da comunidade */
  }

  return comm
}

export const updateCommunity = async (
  communityId: string,
  data: { name?: string; description?: string },
) => {
  return await pb.collection('communities').update<Community>(communityId, {
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.description !== undefined ? { description: data.description } : {}),
  })
}

export const checkIsMember = async (communityId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb
      .collection('community_members')
      .getFirstListItem(`community='${communityId}' && user='${currentUserId}'`)
    return true
  } catch {
    return false
  }
}

export const toggleJoinCommunity = async (communityId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  try {
    const existing = await pb
      .collection('community_members')
      .getFirstListItem<CommunityMember>(`community='${communityId}' && user='${currentUserId}'`)
    await pb.collection('community_members').delete(existing.id)

    try {
      const comm = await pb.collection('communities').getOne<Community>(communityId)
      const count = Math.max(1, (comm.members_count || 1) - 1)
      await pb.collection('communities').update(communityId, { members_count: count })
    } catch {
      /* intentionally ignored */
    }

    return { joined: false }
  } catch {
    await pb.collection('community_members').create({
      community: communityId,
      user: currentUserId,
      role: 'member',
    })

    try {
      const comm = await pb.collection('communities').getOne<Community>(communityId)
      const count = (comm.members_count || 0) + 1
      await pb.collection('communities').update(communityId, { members_count: count })

      // Notificar o dono/moderador da comunidade (se diferente de quem entrou)
      if (comm.owner && comm.owner !== currentUserId) {
        const { getMyBlockRelationshipIds } = await import('@/services/blocks')
        const { allHiddenUserIds } = await getMyBlockRelationshipIds(currentUserId)
        if (!allHiddenUserIds.includes(comm.owner)) {
          pb.collection('notifications')
            .create({
              user: comm.owner,
              actor: currentUserId,
              type: 'community_member_joined',
              community: communityId,
              read: false,
            })
            .catch(() => {})
        }
      }
    } catch {
      /* intentionally ignored */
    }

    return { joined: true }
  }
}

export const getUserCommunities = async (userId: string) => {
  const result = await pb.collection('community_members').getList<CommunityMember>(1, 50, {
    filter: `user='${userId}'`,
    expand: 'community,community.owner',
  })
  return result.items.map((m) => m.expand?.community).filter(Boolean) as Community[]
}

export const getCommunityMembers = async (communityId: string) => {
  const result = await pb.collection('community_members').getList<CommunityMember>(1, 50, {
    filter: `community='${communityId}'`,
    expand: 'user',
  })
  return result.items
}
