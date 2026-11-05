import pb from '@/lib/pocketbase/client'
import { Message, NotificationItem } from '@/types'

export const getNotifications = async () => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return []
  const result = await pb.collection('notifications').getList<NotificationItem>(1, 50, {
    sort: '-created',
    filter: `user='${currentUserId}'`,
    expand: 'actor,post,community',
  })

  // Filtra notificações de autores bloqueados mutuamente
  try {
    const { getMyBlockRelationshipIds } = await import('@/services/blocks')
    const { allHiddenUserIds } = await getMyBlockRelationshipIds(currentUserId)
    if (allHiddenUserIds.length > 0) {
      return result.items.filter((item) => !allHiddenUserIds.includes(item.actor))
    }
  } catch {
    // fallback
  }

  return result.items
}
export const markNotificationRead = async (id: string) => {
  await pb.collection('notifications').update(id, { read: true })
}

export const markAllNotificationsRead = async (userId?: string) => {
  const currentUserId = userId || pb.authStore.record?.id
  if (!currentUserId) return
  const unread = await pb.collection('notifications').getList<NotificationItem>(1, 100, {
    filter: `user='${currentUserId}' && read=false`,
  })
  await Promise.all(
    unread.items.map((item) =>
      pb
        .collection('notifications')
        .update(item.id, { read: true })
        .catch(() => {}),
    ),
  )
}

export const getMessages = async () => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return []
  const result = await pb.collection('messages').getList<Message>(1, 200, {
    sort: 'created',
    expand: 'sender,recipient',
  })
  return result.items
}

export const sendMessage = async (recipientId: string, text: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  return await pb.collection('messages').create<Message>(
    {
      sender: currentUserId,
      recipient: recipientId,
      text,
      read: false,
    },
    {
      expand: 'sender,recipient',
    },
  )
}

export const markMessageRead = async (id: string) => {
  await pb.collection('messages').update(id, { read: true })
}
