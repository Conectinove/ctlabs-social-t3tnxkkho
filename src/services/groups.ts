import pb from '@/lib/pocketbase/client'
import { Group, GroupMessage } from '@/types'

export interface CreateGroupData {
  name: string
  description?: string
  image?: File
  is_paid?: boolean
  price_cents?: number
  discord_webhook_url?: string
}

export interface UpdateGroupData {
  name?: string
  description?: string
  image?: File
  is_paid?: boolean
  price_cents?: number
  discord_webhook_url?: string
}

/** Atualizar dados do grupo (nome, descrição, imagem, cobrança, webhook) — pelo dono */
export const updateGroup = async (groupId: string, data: UpdateGroupData): Promise<Group> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  if (data.name !== undefined) formData.append('name', data.name)
  if (data.description !== undefined) formData.append('description', data.description)
  if (data.is_paid !== undefined) formData.append('is_paid', data.is_paid ? 'true' : 'false')
  if (data.price_cents !== undefined) formData.append('price_cents', String(data.price_cents))
  if (data.discord_webhook_url !== undefined)
    formData.append('discord_webhook_url', data.discord_webhook_url)
  if (data.image) formData.append('image', data.image)

  return await pb.collection('groups').update<Group>(groupId, formData, {
    expand: 'owner,pinned_message,pinned_message.sender',
  })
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
  formData.append('moderators', currentUserId)
  formData.append('is_paid', data.is_paid ? 'true' : 'false')
  if (data.price_cents !== undefined) {
    formData.append('price_cents', String(data.price_cents))
  }
  if (data.discord_webhook_url !== undefined) {
    formData.append('discord_webhook_url', data.discord_webhook_url)
  }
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

/** Lista mensagens de um grupo (geral ou vip) */
export const getGroupMessages = async (
  groupId: string,
  isVip: boolean = false,
): Promise<GroupMessage[]> => {
  const vipFilter = isVip ? `is_vip=true` : `is_vip=false || is_vip=null`
  const res = await pb.collection('group_messages').getList<GroupMessage>(1, 100, {
    filter: `group='${groupId}' && (${vipFilter})`,
    sort: 'created',
    expand: 'sender',
  })
  return res.items
}

/** Envia mensagem no grupo e atualiza o resumo do grupo (suporta canal VIP) */
export const sendGroupMessage = async (
  groupId: string,
  text: string,
  isVip: boolean = false,
  audioFile?: File | Blob | null,
): Promise<GroupMessage> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  let message: GroupMessage

  if (audioFile) {
    const formData = new FormData()
    formData.append('group', groupId)
    formData.append('sender', currentUserId)
    formData.append('text', text || 'Mensagem de voz 🎙️')
    if (isVip) formData.append('is_vip', 'true')
    const file =
      audioFile instanceof File
        ? audioFile
        : new File([audioFile], 'grupo_voz.webm', { type: audioFile.type || 'audio/webm' })
    formData.append('audio', file)

    message = await pb.collection('group_messages').create<GroupMessage>(formData, {
      expand: 'sender',
    })
  } else {
    message = await pb.collection('group_messages').create<GroupMessage>(
      {
        group: groupId,
        sender: currentUserId,
        text,
        is_vip: isVip,
      },
      {
        expand: 'sender',
      },
    )
  }

  // Atualizar last_message_text e last_message_time no grupo se for mensagem geral
  if (!isVip) {
    await pb
      .collection('groups')
      .update(groupId, {
        last_message_text: text || 'Mensagem de voz 🎙️',
        last_message_time: new Date().toISOString(),
      })
      .catch(() => {})
  }

  return message
}

/** Fixar / desafixar mensagem no chat do grupo (dono ou moderador) */
export const pinGroupMessage = async (
  groupId: string,
  messageId: string | null,
): Promise<Group> => {
  return await pb
    .collection('groups')
    .update<Group>(
      groupId,
      { pinned_message: messageId },
      { expand: 'owner,pinned_message,pinned_message.sender' },
    )
}

/**
 * Atualizar cargo do membro no grupo (moderador, VIP, colaborador ou membro comum).
 * Apenas o dono pode alterar papéis.
 */
export const setMemberRole = async (
  groupId: string,
  memberId: string,
  role: 'moderator' | 'vip' | 'collaborator' | 'announcer' | 'recruiter' | 'member',
): Promise<Group> => {
  const group = await pb.collection('groups').getOne<Group>(groupId)
  let mods = Array.isArray(group.moderators) ? [...group.moderators] : []
  let vips = Array.isArray(group.vips) ? [...group.vips] : []
  let collabs = Array.isArray(group.collaborators) ? [...group.collaborators] : []
  let announcers = Array.isArray(group.announcers) ? [...group.announcers] : []
  let recruiters = Array.isArray(group.recruiters) ? [...group.recruiters] : []

  // Dono nunca perde cargo de moderação
  if (memberId !== group.owner) {
    mods = mods.filter((id) => id !== memberId)
  }
  vips = vips.filter((id) => id !== memberId)
  collabs = collabs.filter((id) => id !== memberId)
  announcers = announcers.filter((id) => id !== memberId)
  recruiters = recruiters.filter((id) => id !== memberId)

  if (role === 'moderator') {
    if (!mods.includes(memberId)) mods.push(memberId)
  } else if (role === 'vip') {
    if (!vips.includes(memberId)) vips.push(memberId)
  } else if (role === 'collaborator') {
    if (!collabs.includes(memberId)) collabs.push(memberId)
  } else if (role === 'announcer') {
    if (!announcers.includes(memberId)) announcers.push(memberId)
  } else if (role === 'recruiter') {
    if (!recruiters.includes(memberId)) recruiters.push(memberId)
  }

  return await pb.collection('groups').update<Group>(
    groupId,
    {
      moderators: mods,
      vips,
      collaborators: collabs,
      announcers,
      recruiters,
    },
    { expand: 'owner' },
  )
}

/** Atribuir ou remover cargo de moderador (somente dono) */
export const toggleGroupModerator = async (groupId: string, memberId: string): Promise<Group> => {
  const group = await pb.collection('groups').getOne<Group>(groupId)
  const currentMods = Array.isArray(group.moderators) ? [...group.moderators] : []
  const isMod = currentMods.includes(memberId)
  const newMods = isMod ? currentMods.filter((id) => id !== memberId) : [...currentMods, memberId]

  return await pb
    .collection('groups')
    .update<Group>(groupId, { moderators: newMods }, { expand: 'owner' })
}

/**
 * Registra pagamento simulado de entrada em grupo pago e insere o usuário nos membros do grupo
 */
export const purchaseGroupAccess = async (
  groupId: string,
  paymentMethod: string = 'pix',
): Promise<Group> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const group = await pb.collection('groups').getOne<Group>(groupId)
  const priceCents = group.price_cents || 0

  // 1. Criar registro de group_payments se ainda não existir
  try {
    await pb.collection('group_payments').create({
      group: groupId,
      user: currentUserId,
      amount_cents: priceCents,
      payment_method: paymentMethod,
    })
  } catch (err: any) {
    console.warn('Registro de pagamento de grupo existente ou aviso:', err)
  }

  // 2. Adicionar aos membros do grupo
  const members = Array.isArray(group.members) ? [...group.members] : []
  if (!members.includes(currentUserId)) {
    members.push(currentUserId)
    return await pb.collection('groups').update<Group>(groupId, { members }, { expand: 'owner' })
  }
  return group
}

/**
 * Verifica se o usuário atual já pagou pelo acesso ao grupo
 */
export const hasPurchasedGroup = async (groupId: string, userId?: string): Promise<boolean> => {
  const uid = userId || pb.authStore.record?.id
  if (!uid) return false
  try {
    const list = await pb.collection('group_payments').getList(1, 1, {
      filter: `group='${groupId}' && user='${uid}'`,
    })
    return list.items.length > 0
  } catch {
    return false
  }
}

/**
 * Lista os pagantes do grupo (apenas o dono pode ver)
 */
export const getGroupPayments = async (groupId: string): Promise<any[]> => {
  try {
    const list = await pb.collection('group_payments').getFullList({
      filter: `group='${groupId}'`,
      expand: 'user',
      sort: '-created',
    })
    return list
  } catch (err) {
    console.warn('Erro ao buscar pagantes do grupo:', err)
    return []
  }
}

/** Deletar mensagem do grupo (autor, dono do grupo ou moderador) */
export const deleteGroupMessage = async (groupId: string, messageId: string): Promise<void> => {
  // Se era a mensagem fixada, desfixar primeiro
  const group = await pb.collection('groups').getOne<Group>(groupId)
  if (group.pinned_message === messageId) {
    await pb
      .collection('groups')
      .update(groupId, { pinned_message: null })
      .catch(() => {})
  }
  await pb.collection('group_messages').delete(messageId)
}
