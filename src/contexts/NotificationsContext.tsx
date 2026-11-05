import React, { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import pb from '@/lib/pocketbase/client'
import { NotificationItem, Message } from '@/types'

interface NotificationsContextValue {
  unreadNotifications: number
  unreadMessages: number
  refreshCounts: () => Promise<void>
}

const NotificationsContext = createContext<NotificationsContextValue>({
  unreadNotifications: 0,
  unreadMessages: 0,
  refreshCounts: async () => {},
})

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)

  const refreshCounts = async () => {
    if (!user) {
      setUnreadNotifications(0)
      setUnreadMessages(0)
      return
    }

    try {
      const [notifsRes, msgsRes] = await Promise.all([
        pb.collection('notifications').getList(1, 1, {
          filter: `user='${user.id}' && read=false`,
        }),
        pb.collection('messages').getList(1, 1, {
          filter: `recipient='${user.id}' && read=false`,
        }),
      ])
      setUnreadNotifications(notifsRes.totalItems)
      setUnreadMessages(msgsRes.totalItems)
    } catch {
      // Ignora falhas de rede transitórias
    }
  }

  useEffect(() => {
    refreshCounts()
    if (!user) return

    // Polling de backup a cada 5 segundos para garantir contagens sempre frescas
    const interval = setInterval(() => {
      refreshCounts()
    }, 5000)

    return () => clearInterval(interval)
  }, [user?.id])

  // Subscrições realtime para notificações e mensagens privadas
  useEffect(() => {
    if (!user) return

    let unsubNotifs: (() => void) | null = null
    let unsubMsgs: (() => void) | null = null

    // 1. Escuta notificações destinadas ao usuário conectado
    pb.collection('notifications')
      .subscribe<NotificationItem>('*', (e) => {
        if (e.record.user === user.id) {
          if (e.action === 'create' && !e.record.read) {
            setUnreadNotifications((prev) => prev + 1)
          } else if (e.action === 'update') {
            refreshCounts()
          } else if (e.action === 'delete') {
            refreshCounts()
          }
        }
      })
      .then((u) => {
        unsubNotifs = u
      })
      .catch(() => {})

    // 2. Escuta mensagens diretas privadas recebidas
    pb.collection('messages')
      .subscribe<Message>('*', (e) => {
        if (e.record.recipient === user.id) {
          if (e.action === 'create' && !e.record.read) {
            setUnreadMessages((prev) => prev + 1)
          } else if (e.action === 'update' || e.action === 'delete') {
            refreshCounts()
          }
        }
      })
      .then((u) => {
        unsubMsgs = u
      })
      .catch(() => {})

    return () => {
      if (unsubNotifs) unsubNotifs()
      else
        pb.collection('notifications')
          .unsubscribe('*')
          .catch(() => {})

      if (unsubMsgs) unsubMsgs()
      else
        pb.collection('messages')
          .unsubscribe('*')
          .catch(() => {})
    }
  }, [user?.id])

  return (
    <NotificationsContext.Provider
      value={{
        unreadNotifications,
        unreadMessages,
        refreshCounts,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationsContext)
}
