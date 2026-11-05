import pb from '@/lib/pocketbase/client'
import { Group, GroupMessage } from '@/types'

export interface CreateGroupData {
  name: string
  description?: string
  image?: File
}

/** Cria um novo grupo */
export const createGroup = async (data: CreateGroupData): Promise<Group> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  formData.append('owner', currentUserId)
  formData.append('name', data.name)
  formData.append('description', data.description || '')
  formData.append('members', currentUserId) // dono já é membro inicial
  if (data.image) formData.append('image', data.image)

  return await pb.collection('groups').create<Group>(formData, {
    expand: 'owner',
  })
}

/** Lista todos os grupos disponíveis */
export const getGroups = async (): Promise<Group[]> => {
  const res = await pb.collection('groups').getList<Group>(1, 100, {
    sort: '-last_message_time,-created',
    expand: 'owner',
  })
  return res.items
}

/** Busca grupo específico */
export const getGroupById = async (id: string): Promise<Group> => {
  return await pb.collection('groups').getOne<Group>(id, {
    expand: 'owner',
  })
}

/** Entrar no grupo */
export const joinGroup = async (groupId: string): Promise<Group> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const group = await pb.collection('groups').getOne<Group>(groupId)
  const members = Array.isArray(group.members) ? [...group.members] : []
  if (!members.includes(currentUserId)) {
    members.push(currentUserId)
  }

  return await pb.collection('groups').update<Group>(
    groupId,
    { members },
    {
      expand: 'owner',
    },
  )
}

/** Sair do grupo */
export const leaveGroup = async (groupId: string): Promise<Group> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const group = await pb.collection('groups').getOne<Group>(groupId)
  const members = Array.isArray(group.members)
    ? group.members.filter((m) => m !== currentUserId)
    : []

  return await pb.collection('groups').update<Group>(
    groupId,
    { members },
    {
      expand: 'owner',
    },
  )
}

/** Dono remove um membro do grupo */
export const removeMemberFromGroup = async (groupId: string, memberId: string): Promise<Group> => {
  const group = await pb.collection('groups').getOne<Group>(groupId)
  const members = Array.isArray(group.members) ? group.members.filter((m) => m !== memberId) : []

  return await pb.collection('groups').update<Group>(
    groupId,
    { members },
    {
      expand: 'owner',
    },
  )
}

/** Lista mensagens de um grupo */
export const getGroupMessages = async (groupId: string): Promise<GroupMessage[]> => {
  const res = await pb.collection('group_messages').getList<GroupMessage>(1, 100, {
    filter: `group='${groupId}'`,
    sort: 'created',
    expand: 'sender',
  })
  return res.items
}

/** Envia mensagem no grupo e atualiza o resumo do grupo */
export const sendGroupMessage = async (groupId: string, text: string): Promise<GroupMessage> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const message = await pb.collection('group_messages').create<GroupMessage>(
    {
      group: groupId,
      sender: currentUserId,
      text,
    },
    {
      expand: 'sender',
    },
  )

  // Atualizar last_message_text e last_message_time no grupo
  await pb
    .collection('groups')
    .update(groupId, {
      last_message_text: text,
      last_message_time: new Date().toISOString(),
    })
    .catch(() => {})

  return message
}
