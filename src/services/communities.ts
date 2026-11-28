import pb from '@/lib/pocketbase/client'
import { Community, CommunityMember } from '@/types'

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
