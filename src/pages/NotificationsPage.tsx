import { useEffect, useState } from 'react'
import { Bell, Heart, Loader2, MessageCircle, UserPlus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { NotificationItem } from '@/types'
import { getNotifications, markNotificationRead } from '@/services/social'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { Button } from '@/components/ui/button'
import { timeAgo } from '@/lib/media'
import { cn } from '@/lib/utils'

export default function NotificationsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    getNotifications()
      .then(setItems)
      .finally(() => setLoading(false))
  }, [user])
  const openItem = async (item: NotificationItem) => {
    if (!item.read) {
      await markNotificationRead(item.id)
      setItems((p) => p.map((n) => (n.id === item.id ? { ...n, read: true } : n)))
    }
    navigate(item.post ? `/post/${item.post}` : `/perfil/${item.actor}`)
  }
  const copy = (item: NotificationItem) =>
    item.type === 'like'
      ? 'curtiu sua publicação'
      : item.type === 'comment'
        ? 'comentou na sua publicação'
        : 'começou a seguir você'
  const Icon = ({ type }: { type: NotificationItem['type'] }) =>
    type === 'like' ? (
      <Heart className="h-4 w-4 fill-current text-[#ff2449]" />
    ) : type === 'comment' ? (
      <MessageCircle className="h-4 w-4 text-[#4d0cff]" />
    ) : (
      <UserPlus className="h-4 w-4 text-emerald-500" />
    )
  return (
    <div className="mx-auto min-h-screen w-full max-w-[720px] border-x border-zinc-200">
      <PageHeader title="Notificações" subtitle="Acompanhe o que acontece com seu perfil" />
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : !user ? (
        <EmptyState
          icon={Bell}
          title="Entre para ver suas notificações"
          description="Curtidas, comentários e novos seguidores aparecerão aqui."
          action={
            <Button onClick={() => openAuth('login')} className="rounded-full bg-[#4d0cff]">
              Entrar
            </Button>
          }
        />
      ) : items.length ? (
        <div>
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => openItem(item)}
              className={cn(
                'flex w-full items-start gap-3 border-b p-4 text-left sm:px-6',
                !item.read && 'bg-violet-50/50',
              )}
            >
              <div className="relative">
                <ProfileAvatar user={item.expand?.actor} size="md" />
                <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2 border-white bg-white">
                  <Icon type={item.type} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-5">
                  <span className="font-black">
                    {item.expand?.actor?.name || item.expand?.actor?.username}
                  </span>{' '}
                  {copy(item)}
                </p>
                <p className="mt-1 text-xs text-zinc-400">{timeAgo(item.created)}</p>
              </div>
              {!item.read && <span className="mt-2 h-2.5 w-2.5 rounded-full bg-[#4d0cff]" />}
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Bell}
          title="Tudo tranquilo por aqui"
          description="Você ainda não recebeu notificações. Participe de conversas e siga novos criadores."
        />
      )}
    </div>
  )
}
