import pb from '@/lib/pocketbase/client'
import { Message, NotificationItem } from '@/types'

export const getNotifications = async () => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return []
  const result = await pb.collection('notifications').getList<NotificationItem>(1, 50, {
    filter: `user='${currentUserId}'`,
    sort: '-created',
    expand: 'actor,post,post.author',
  })
  return result.items
}

export const markNotificationRead = async (id: string) => {
  await pb.collection('notifications').update(id, { read: true })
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
