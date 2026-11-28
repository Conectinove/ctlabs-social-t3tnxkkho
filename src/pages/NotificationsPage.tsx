import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Bell,
  CheckCheck,
  Clock,
  Crown,
  HandCoins,
  Heart,
  Loader2,
  MessageCircle,
  Repeat2,
  ShoppingBag,
  UserPlus,
  Users2,
  Layers,
  Coins,
  Contact,
  CalendarClock,
  Share2,
  AtSign,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { NotificationItem } from '@/types'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/social'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useNotifications } from '@/contexts/NotificationsContext'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import { timeAgo } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
import { cn } from '@/lib/utils'

type FilterTab = 'all' | 'interactions' | 'communities' | 'revenue' | 'followers'

export default function NotificationsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { refreshCounts } = useNotifications()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [markingAll, setMarkingAll] = useState(false)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const navigate = useNavigate()

  const loadNotifications = async (showLoading = false) => {
    if (!user) return
    if (showLoading) setLoading(true)
    try {
      const data = await getNotifications()
      setItems(data)
    } finally {
      if (showLoading) setLoading(false)
    }
  }

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    loadNotifications(true)

    // Realtime listener para novas notificações na página
    let unsub: (() => void) | null = null
    pb.collection('notifications')
      .subscribe<NotificationItem>('*', async (e) => {
        if (e.record.user === user.id) {
          // Se for nova notificação, busca expand ou recarrega
          if (e.action === 'create') {
            try {
              const fullRecord = await pb
                .collection('notifications')
                .getOne<NotificationItem>(e.record.id, {
                  expand: 'actor,post,community',
                })
              setItems((prev) => {
                if (prev.some((n) => n.id === fullRecord.id)) return prev
                return [fullRecord, ...prev]
              })
            } catch {
              loadNotifications(false)
            }
          } else if (e.action === 'update') {
            setItems((prev) => prev.map((n) => (n.id === e.record.id ? { ...n, ...e.record } : n)))
          } else if (e.action === 'delete') {
            setItems((prev) => prev.filter((n) => n.id !== e.record.id))
          }
          refreshCounts()
        }
      })
      .then((u) => {
        unsub = u
      })
      .catch(() => {})

    // Polling de backup a cada 4 segundos caso WebSockets estejam instáveis
    const pollInterval = setInterval(() => {
      loadNotifications(false)
    }, 4000)

    return () => {
      if (unsub) unsub()
      else
        pb.collection('notifications')
          .unsubscribe('*')
          .catch(() => {})
      clearInterval(pollInterval)
    }
  }, [user?.id])

  const openItem = async (item: NotificationItem) => {
    if (!item.read) {
      await markNotificationRead(item.id)
      setItems((p) => p.map((n) => (n.id === item.id ? { ...n, read: true } : n)))
      refreshCounts()
    }
    if (item.type === 'new_lead') {
      navigate('/crm')
    } else if (item.type === 'post_due') {
      // Post agendado chegou à hora: leva ao post (o scheduled também tem
      // página) — post é o vínculo real gravado pelo hook.
      navigate(item.post ? `/post/${item.post}` : '/')
    } else if (item.post) {
      navigate(`/post/${item.post}`)
    } else if (item.community && item.expand?.community?.slug) {
      navigate(`/comunidade/${item.expand.community.slug}`)
    } else {
      navigate(`/perfil/${item.actor}`)
    }
  }

  const handleMarkAllRead = async () => {
    if (!user) return
    setMarkingAll(true)
    try {
      await markAllNotificationsRead(user.id)
      setItems((prev) => prev.map((n) => ({ ...n, read: true })))
      refreshCounts()
    } finally {
      setMarkingAll(false)
    }
  }

  const unreadCount = useMemo(() => items.filter((i) => !i.read).length, [items])

  const filteredItems = useMemo(() => {
    switch (activeTab) {
      case 'interactions':
        return items.filter((i) =>
          ['like', 'comment', 'repost', 'poll_vote', 'share', 'mention'].includes(i.type),
        )
      case 'communities':
        return items.filter((i) =>
          ['community_post', 'community_member_joined', 'new_community'].includes(i.type),
        )
      case 'revenue':
        return items.filter((i) =>
          ['tip', 'donation', 'purchase', 'bundle_purchase', 'subscription'].includes(i.type),
        )
      case 'followers':
        return items.filter((i) => i.type === 'follow')
      default:
        return items
    }
  }, [items, activeTab])

  const copy = (item: NotificationItem) => {
    switch (item.type) {
      case 'like':
        return 'curtiu sua publicação'
      case 'comment':
        return 'comentou na sua publicação'
      case 'follow':
        return 'começou a seguir você'
      case 'repost':
        return 'repostou sua publicação no feed'
      case 'share':
        return 'compartilhou sua publicação'
      case 'mention':
        return 'mencionou você em uma publicação'
      case 'poll_vote':
        return 'votou na sua enquete'
      case 'tip':
        return item.amount_cents
          ? `enviou uma gorjeta de ${formatBRL(item.amount_cents)}`
          : 'enviou uma gorjeta para você'
      case 'donation':
        return item.amount_cents
          ? `fez uma doação de ${formatBRL(item.amount_cents)} diretamente para seu perfil`
          : 'fez uma doação avulsa para seu perfil'
      case 'purchase':
        return item.amount_cents
          ? `comprou seu post pago por ${formatBRL(item.amount_cents)}`
          : 'desbloqueou seu post pago'
      case 'bundle_purchase':
        return item.amount_cents
          ? `comprou seu combo de posts por ${formatBRL(item.amount_cents)}`
          : 'desbloqueou seu combo de posts'
      case 'subscription':
        return item.amount_cents
          ? `assinou seu plano Ctlabs Premium (${formatBRL(item.amount_cents)}/mês)`
          : 'assinou seu conteúdo exclusivo Ctlabs Premium'
      case 'community_post':
        return item.expand?.community?.name
          ? `publicou na comunidade ${item.expand.community.name}`
          : 'publicou em uma comunidade que você participa'
      case 'community_member_joined':
        return item.expand?.community?.name
          ? `entrou na sua comunidade ${item.expand.community.name}`
          : 'entrou na sua comunidade'
      case 'new_community':
        return item.expand?.community?.name
          ? `criou a comunidade ${item.expand.community.name} — confira e participe`
          : 'criou uma nova comunidade — confira e participe'
      case 'scheduled_published':
        return 'seu post agendado foi publicado automaticamente e já está disponível no feed!'
      case 'new_lead':
        return 'você tem um novo lead no seu CRM — abra o CRM para acompanhar'
      case 'post_due':
        return 'seu post agendado chegou à hora de publicar — confira a agenda'
      default:
        return 'interagiu com você'
    }
  }

  const Icon = ({ type }: { type: NotificationItem['type'] }) => {
    switch (type) {
      case 'like':
        return <Heart className="h-4 w-4 fill-current text-[#ff2449]" />
      case 'comment':
        return <MessageCircle className="h-4 w-4 text-[#4d0cff]" />
      case 'repost':
        return <Repeat2 className="h-4 w-4 text-[#4d0cff]" />
      case 'share':
        return <Share2 className="h-4 w-4 text-emerald-500" />
      case 'mention':
        return <AtSign className="h-4 w-4 text-[#ff8a00]" />
      case 'poll_vote':
        return <BarChart3 className="h-4 w-4 text-sky-500" />
      case 'tip':
        return <HandCoins className="h-4 w-4 text-amber-500" />
      case 'donation':
        return <Coins className="h-4 w-4 text-rose-500" />
      case 'purchase':
        return <ShoppingBag className="h-4 w-4 text-violet-600" />
      case 'bundle_purchase':
        return <Layers className="h-4 w-4 text-[#4d0cff]" />
      case 'subscription':
        return <Crown className="h-4 w-4 text-amber-600" />
      case 'community_post':
      case 'community_member_joined':
      case 'new_community':
        return <Users2 className="h-4 w-4 text-[#4d0cff]" />
      case 'scheduled_published':
        return <Clock className="h-4 w-4 text-amber-600" />
      case 'new_lead':
        return <Contact className="h-4 w-4 text-emerald-600" />
      case 'post_due':
        return <CalendarClock className="h-4 w-4 text-amber-600" />
      case 'follow':
      default:
        return <UserPlus className="h-4 w-4 text-emerald-500" />
    }
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[720px] sm:border-x border-zinc-200">
      <PageHeader
        title="Notificações"
        subtitle={
          unreadCount > 0
            ? `${unreadCount} não lida${unreadCount > 1 ? 's' : ''}`
            : 'Acompanhe o que acontece com seu perfil'
        }
        action={
          user && unreadCount > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllRead}
              disabled={markingAll}
              className="rounded-full border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-100"
            >
              {markingAll ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="mr-1.5 h-3.5 w-3.5 text-[#4d0cff]" />
              )}
              Marcar todas como lidas
            </Button>
          ) : undefined
        }
      />

      {/* Abas de filtro por tipo */}
      {user && (
        <div className="flex border-b border-zinc-200 bg-white px-2">
          {[
            { id: 'all' as FilterTab, label: 'Todas' },
            { id: 'interactions' as FilterTab, label: 'Interações' },
            { id: 'communities' as FilterTab, label: 'Comunidades' },
            { id: 'revenue' as FilterTab, label: 'Receita' },
            { id: 'followers' as FilterTab, label: 'Seguidores' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'relative flex-1 py-3 text-center text-xs font-bold transition sm:text-sm',
                activeTab === tab.id ? 'text-[#4d0cff]' : 'text-zinc-500 hover:text-zinc-800',
              )}
            >
              {tab.label}
              {activeTab === tab.id && (
                <span className="absolute bottom-0 left-4 right-4 h-0.5 rounded-full bg-[#4d0cff]" />
              )}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : !user ? (
        <EmptyState
          icon={Bell}
          title="Entre para ver suas notificações"
          description="Curtidas, comentários, gorjetas, compras e novos seguidores aparecerão aqui."
          action={
            <Button onClick={() => openAuth('login')} className="rounded-full bg-[#4d0cff]">
              Entrar
            </Button>
          }
        />
      ) : filteredItems.length ? (
        <div>
          {filteredItems.map((item) => (
            <button
              key={item.id}
              onClick={() => openItem(item)}
              className={cn(
                'flex w-full items-start gap-3 border-b border-zinc-100 p-4 text-left transition hover:bg-zinc-50 sm:px-6',
                !item.read && 'bg-violet-50/50',
              )}
            >
              <div className="relative">
                <ProfileAvatar user={item.expand?.actor} size="md" />
                <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2 border-white bg-white shadow-sm">
                  <Icon type={item.type} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-5 text-zinc-900">
                  <span className="font-black">
                    {item.expand?.actor?.name || item.expand?.actor?.username || 'Usuário'}
                  </span>{' '}
                  <span className="text-zinc-700">{copy(item)}</span>
                </p>
                <p className="mt-1 text-xs text-zinc-400">{timeAgo(item.created)}</p>
              </div>
              {!item.read && (
                <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#4d0cff]" />
              )}
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Bell}
          title={
            activeTab === 'all'
              ? 'Tudo tranquilo por aqui'
              : activeTab === 'revenue'
                ? 'Nenhuma receita registrada ainda'
                : activeTab === 'interactions'
                  ? 'Nenhuma interação nesta categoria'
                  : 'Nenhum novo seguidor no momento'
          }
          description={
            activeTab === 'all'
              ? 'Você ainda não recebeu notificações. Participe de conversas e siga novos criadores.'
              : 'Quando houver atividades nesta aba, elas serão listadas aqui.'
          }
        />
      )}
    </div>
  )
}
