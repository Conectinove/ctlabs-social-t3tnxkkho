import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import EventDialog from '@/components/EventDialog'
import EventCheckoutDialog from '@/components/EventCheckoutDialog'
import LiveStreamPlayerDialog from '@/components/LiveStreamPlayerDialog'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { EventItem } from '@/types'
import {
  getEvents,
  toggleEventAttendance,
  cancelEvent,
  checkIsAttending,
  getEventTicketsRevenue,
  checkHasEventReminder,
  toggleEventReminder,
  checkAndNotifyEventReminders,
} from '@/services/events'
import EventChatDialog from '@/components/EventChatDialog'
import { Bell, BellOff, MessageSquare, Eye } from 'lucide-react'
import { eventImageUrl } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
import { cn } from '@/lib/utils'
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Filter,
  Loader2,
  Plus,
  Radio,
  Users2,
  Ticket,
  Play,
  DollarSign,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react'

type DateFilter = 'all' | 'today' | 'this_week' | 'upcoming' | 'past'
type EventSort = 'date_asc' | 'date_desc' | 'popularity'
type MyEventsScope = 'all' | 'created' | 'attending'

const CATEGORY_OPTIONS: { id: string; label: string }[] = [
  { id: 'all', label: 'Todas as categorias' },
  { id: 'live', label: 'Transmissão ao vivo' },
  { id: 'meetup', label: 'Meetup / Encontro' },
  { id: 'gaming', label: 'Jogatina' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'outro', label: 'Outro' },
]

const CATEGORY_LABELS: Record<string, string> = {
  live: 'Transmissão ao vivo',
  meetup: 'Meetup / Encontro',
  gaming: 'Jogatina',
  podcast: 'Podcast',
  outro: 'Evento',
}

export default function EventsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [dateFilter, setDateFilter] = useState<DateFilter>('upcoming')
  const [sortBy, setSortBy] = useState<EventSort>('date_asc')
  const [myEventsScope, setMyEventsScope] = useState<MyEventsScope>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null)
  const [attendingMap, setAttendingMap] = useState<Record<string, boolean>>({})
  const [remindersMap, setRemindersMap] = useState<Record<string, boolean>>({})
  const [checkoutEvent, setCheckoutEvent] = useState<EventItem | null>(null)
  const [watchingEvent, setWatchingEvent] = useState<EventItem | null>(null)
  const [chatEvent, setChatEvent] = useState<EventItem | null>(null)
  const [ticketsRevenue, setTicketsRevenue] = useState<{ totalCents: number; paidCount: number }>({
    totalCents: 0,
    paidCount: 0,
  })

  const load = async () => {
    setLoading(true)
    try {
      const items = await getEvents()
      setEvents(items)
      if (user) {
        const attMap: Record<string, boolean> = {}
        const remMap: Record<string, boolean> = {}
        await Promise.all(
          items.map(async (ev) => {
            const [isAtt, isRem] = await Promise.all([
              checkIsAttending(ev.id),
              checkHasEventReminder(ev.id),
            ])
            attMap[ev.id] = isAtt
            remMap[ev.id] = isRem
          }),
        )
        setAttendingMap(attMap)
        setRemindersMap(remMap)
        getEventTicketsRevenue(user.id)
          .then(setTicketsRevenue)
          .catch(() => {})
        checkAndNotifyEventReminders().catch(() => {})
      }
    } catch {
      setEvents([])
    } finally {
      setLoading(false)
    }
  }

  const handleToggleReminder = async (ev: EventItem) => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      const res = await toggleEventReminder(ev.id)
      setRemindersMap((prev) => ({ ...prev, [ev.id]: res.reminded }))
      toast({
        title: res.reminded ? 'Lembrete ativado!' : 'Lembrete removido',
        description: res.reminded
          ? `Você receberá uma notificação quando "${ev.title}" começar.`
          : 'Você não receberá lembrete para este evento.',
      })
    } catch {
      toast({
        title: 'Erro ao configurar lembrete',
        description: 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  useEffect(() => {
    load()
  }, [user?.id])

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)

  // Fim da semana (domingo próximo)
  const currentDay = now.getDay()
  const daysUntilSunday = 7 - currentDay
  const endOfWeek = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilSunday,
    23,
    59,
    59,
    999,
  )

  // Separar em status e datas
  const enriched = events.map((ev) => {
    const d = new Date(ev.event_date)
    const diffHours = (d.getTime() - now.getTime()) / (1000 * 3600)
    let isLive = false
    let isPast = false
    if (diffHours >= -2 && diffHours <= 1) {
      isLive = true
    } else if (diffHours < -2) {
      isPast = true
    }
    return { ...ev, isLive, isPast, dateObj: d }
  })

  // Filtragem combinada por Categoria, Data e Meus Eventos + Ordenação
  const filteredEvents = enriched
    .filter((ev) => {
      // Filtro de categoria
      if (selectedCategory !== 'all' && ev.category !== selectedCategory) {
        return false
      }

      // Filtro de "Meus eventos"
      if (myEventsScope === 'created') {
        if (!user || ev.creator !== user.id) return false
      } else if (myEventsScope === 'attending') {
        if (!user || !attendingMap[ev.id]) return false
      }

      // Filtro de data (hoje, esta semana, futuros/próximos, todos, passados)
      if (dateFilter === 'today') {
        return ev.dateObj >= startOfToday && ev.dateObj <= endOfToday
      }
      if (dateFilter === 'this_week') {
        return ev.dateObj >= startOfToday && ev.dateObj <= endOfWeek
      }
      if (dateFilter === 'upcoming') {
        return ev.dateObj >= startOfToday || ev.isLive
      }
      if (dateFilter === 'past') {
        return ev.isPast
      }

      return true // 'all'
    })
    .sort((a, b) => {
      if (sortBy === 'popularity') {
        return (b.attendees_count || 0) - (a.attendees_count || 0)
      }
      if (sortBy === 'date_desc') {
        return b.dateObj.getTime() - a.dateObj.getTime()
      }
      // date_asc padrão (próximos eventos primeiro)
      return a.dateObj.getTime() - b.dateObj.getTime()
    })

  const handleToggleAttendance = async (event: EventItem) => {
    if (!user) {
      openAuth('login')
      return
    }

    const eventId = event.id
    const isAttending = Boolean(attendingMap[eventId])

    // Se o evento é pago e o usuário ainda NÃO está inscrito, abre modal de checkout simulado
    if (event.is_paid && !isAttending) {
      setCheckoutEvent(event)
      return
    }

    try {
      const res = await toggleEventAttendance(eventId)
      setAttendingMap((prev) => ({ ...prev, [eventId]: res.attending }))
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, attendees_count: res.attendees_count } : e)),
      )
      toast({
        title: res.attending ? 'Presença confirmada!' : 'Presença cancelada',
        description: res.attending
          ? 'Você confirmou que vai participar deste evento.'
          : 'Sua presença foi desmarcada.',
      })
    } catch (err) {
      toast({
        title: 'Erro',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    }
  }

  const handleCancel = async (eventId: string) => {
    if (!confirm('Deseja cancelar este evento?')) return
    try {
      await cancelEvent(eventId)
      setEvents((prev) => prev.map((e) => (e.id === eventId ? { ...e, is_cancelled: true } : e)))
      toast({ title: 'Evento cancelado' })
    } catch {
      toast({ title: 'Erro ao cancelar evento', variant: 'destructive' })
    }
  }

  const formatEventDate = (d: Date) => {
    return d.toLocaleDateString('pt-BR', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    dateFilter !== 'upcoming' ||
    sortBy !== 'date_asc' ||
    myEventsScope !== 'all'

  const resetFilters = () => {
    setSelectedCategory('all')
    setDateFilter('upcoming')
    setSortBy('date_asc')
    setMyEventsScope('all')
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[720px] border-x border-border bg-background">
      <PageHeader
        title="Eventos"
        subtitle="Transmissões, meetups e encontros da comunidade Ctlabs"
        action={
          <Button
            onClick={() => {
              if (!user) {
                openAuth('login')
                return
              }
              setEditingEvent(null)
              setDialogOpen(true)
            }}
            className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
            size="sm"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Criar Evento
          </Button>
        }
      />

      {/* Painel de Ingressos e Receita para o Criador (quando logado) */}
      {user && ticketsRevenue.totalCents > 0 && (
        <div className="mx-4 my-3 rounded-2xl border border-amber-300/60 bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent p-4 flex items-center justify-between gap-3 dark:border-amber-900/50">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
              <Ticket className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Painel de Ingressos • Seus Eventos
              </p>
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">{ticketsRevenue.paidCount}</strong> ingressos
                vendidos • Total acumulado:{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {formatBRL(ticketsRevenue.totalCents)}
                </strong>{' '}
                (simulado)
              </p>
            </div>
          </div>
          <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shrink-0">
            <TrendingUp className="mr-1 h-3.5 w-3.5" /> Monetização Ativa
          </Badge>
        </div>
      )}

      {/* Destaque "AO VIVO AGORA" no topo da página de eventos */}
      {enriched.some((ev) => (ev.isLive || ev.is_live_stream) && !ev.is_cancelled) && (
        <div className="mx-4 my-3 rounded-2xl border border-red-300 dark:border-red-900 bg-gradient-to-br from-red-500/10 via-red-500/5 to-transparent p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
              </span>
              <h3 className="text-xs font-black uppercase tracking-wider text-red-600 dark:text-red-400">
                Ao Vivo Agora
              </h3>
            </div>
            <span className="text-[11px] text-muted-foreground font-semibold">
              Transmissões em andamento
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {enriched
              .filter((ev) => (ev.isLive || ev.is_live_stream) && !ev.is_cancelled)
              .map((liveEv) => {
                const isAttending = Boolean(attendingMap[liveEv.id])
                // Espectadores estimados: calculado por participantes + seed decorativa
                const estimatedViewers = Math.max(12, (liveEv.attendees_count || 0) * 8 + 15)

                return (
                  <div
                    key={liveEv.id}
                    className="rounded-xl border border-red-200/80 dark:border-red-900/60 bg-card p-3 shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <Badge className="bg-red-600 text-white text-[10px] font-black px-2 py-0.5 animate-pulse">
                          <Radio className="mr-1 h-3 w-3 inline" /> AO VIVO
                        </Badge>
                        <span className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground">
                          <Eye className="h-3 w-3 text-red-500" />
                          {estimatedViewers} assistindo (est.)
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-foreground line-clamp-1">
                        {liveEv.title}
                      </h4>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1">
                        {liveEv.description || 'Sem descrição'}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-border">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => setWatchingEvent(liveEv)}
                          className="h-7 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] px-3"
                        >
                          <Play className="mr-1 h-3 w-3 fill-white" /> Assistir
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setChatEvent(liveEv)}
                          className="h-7 rounded-full text-[11px] font-bold px-2.5 gap-1"
                        >
                          <MessageSquare className="h-3 w-3 text-[#4d0cff]" /> Chat
                        </Button>
                      </div>

                      {!isAttending && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleAttendance(liveEv)}
                          className="h-7 text-[11px] font-bold text-[#4d0cff] hover:bg-violet-50 px-2"
                        >
                          Participar
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
      )}

      {/* Barra de Filtros por Escopo (Todos vs Meus Eventos) se logado */}
      {user && (
        <div className="flex border-b border-border bg-card/60 px-4 py-2 gap-2 overflow-x-auto no-scrollbar text-xs font-bold">
          <span className="text-muted-foreground flex items-center pr-1 text-[11px] uppercase tracking-wider">
            Escopo:
          </span>
          <button
            onClick={() => setMyEventsScope('all')}
            className={cn(
              'rounded-lg px-3 py-1 transition border',
              myEventsScope === 'all'
                ? 'border-[#4d0cff] bg-[#4d0cff]/10 text-[#4d0cff]'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            Todos os eventos
          </button>
          <button
            onClick={() => setMyEventsScope('attending')}
            className={cn(
              'rounded-lg px-3 py-1 transition border',
              myEventsScope === 'attending'
                ? 'border-[#4d0cff] bg-[#4d0cff]/10 text-[#4d0cff]'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            Inscrito por mim
          </button>
          <button
            onClick={() => setMyEventsScope('created')}
            className={cn(
              'rounded-lg px-3 py-1 transition border',
              myEventsScope === 'created'
                ? 'border-[#4d0cff] bg-[#4d0cff]/10 text-[#4d0cff]'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            Criados por mim
          </button>
        </div>
      )}

      {/* Barra de Filtros por Período */}
      <div className="flex border-b border-border bg-card px-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'upcoming' as DateFilter, label: 'Próximos / Futuros' },
          { id: 'today' as DateFilter, label: 'Hoje' },
          { id: 'this_week' as DateFilter, label: 'Esta Semana' },
          { id: 'all' as DateFilter, label: 'Todos os períodos' },
          { id: 'past' as DateFilter, label: 'Encerrados' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setDateFilter(tab.id)}
            className={cn(
              'relative whitespace-nowrap px-4 py-3 text-center text-xs font-bold transition sm:text-sm',
              dateFilter === tab.id
                ? 'text-[#4d0cff]'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
            {dateFilter === tab.id && (
              <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#4d0cff]" />
            )}
          </button>
        ))}
      </div>

      {/* Barra de Filtros por Categoria com chips e Ordenação */}
      <div className="border-b border-border bg-muted/30 px-4 py-3 space-y-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <Filter className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          {CATEGORY_OPTIONS.map((cat) => {
            const active = selectedCategory === cat.id
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap transition border',
                  active
                    ? 'border-[#4d0cff] bg-[#4d0cff] text-white shadow-xs'
                    : 'border-border bg-card text-muted-foreground hover:border-zinc-300 dark:hover:border-zinc-700',
                )}
              >
                {cat.label}
              </button>
            )
          })}
        </div>

        {/* Linha de Ordenação + Resumo de contagem */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground font-medium">Ordenar:</span>
            <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
              <button
                onClick={() => setSortBy('date_asc')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-bold transition',
                  sortBy === 'date_asc'
                    ? 'bg-[#4d0cff] text-white'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Mais próximos
              </button>
              <button
                onClick={() => setSortBy('popularity')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-bold transition',
                  sortBy === 'popularity'
                    ? 'bg-[#4d0cff] text-white'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Popularidade (Inscritos)
              </button>
              <button
                onClick={() => setSortBy('date_desc')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-bold transition',
                  sortBy === 'date_desc'
                    ? 'bg-[#4d0cff] text-white'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Mais distantes
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 text-muted-foreground">
            <span>
              {loading ? (
                'Carregando eventos...'
              ) : (
                <>
                  <strong>{filteredEvents.length}</strong>{' '}
                  {filteredEvents.length === 1 ? 'evento' : 'eventos'}
                </>
              )}
            </span>
            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-bold text-[#4d0cff] hover:underline"
              >
                <X className="h-3 w-3" /> Limpar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {loading ? (
          <div className="grid h-48 place-items-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
          </div>
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title={
              hasActiveFilters
                ? 'Nenhum evento com os filtros selecionados'
                : 'Nenhum evento agendado'
            }
            description={
              hasActiveFilters
                ? 'Tente mudar a categoria ou o período da data para ver outros eventos.'
                : 'Seja o primeiro a marcar uma transmissão ou encontro para a comunidade!'
            }
            action={
              hasActiveFilters ? (
                <Button
                  onClick={resetFilters}
                  variant="outline"
                  className="rounded-full font-bold"
                  size="sm"
                >
                  Ver todos os eventos
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    if (!user) openAuth('login')
                    else {
                      setEditingEvent(null)
                      setDialogOpen(true)
                    }
                  }}
                  className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
                  size="sm"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Criar Primeiro Evento
                </Button>
              )
            }
          />
        ) : (
          filteredEvents.map((ev) => {
            const isAttending = Boolean(attendingMap[ev.id])
            const isOwner = user?.id === ev.creator
            const isCancelled = Boolean(ev.is_cancelled)

            return (
              <article
                key={ev.id}
                className={cn(
                  'overflow-hidden rounded-2xl border transition',
                  isCancelled
                    ? 'border-border bg-muted/40 opacity-75'
                    : ev.isLive
                      ? 'border-red-300 dark:border-red-900 bg-red-50/30 dark:bg-red-950/20'
                      : 'border-border bg-card hover:border-[#4d0cff]/40 shadow-sm',
                )}
              >
                {ev.image && (
                  <div className="relative h-44 w-full bg-muted sm:h-52">
                    <img
                      src={eventImageUrl(ev)}
                      alt={ev.title}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute top-3 left-3 flex gap-2">
                      <Badge
                        variant="secondary"
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[11px] font-black',
                          ev.isLive
                            ? 'bg-red-600 text-white animate-pulse'
                            : 'bg-background/90 text-foreground backdrop-blur border border-border',
                        )}
                      >
                        {ev.isLive ? (
                          <>
                            <Radio className="mr-1 h-3 w-3 inline" /> Ao vivo agora
                          </>
                        ) : (
                          CATEGORY_LABELS[ev.category] || 'Evento'
                        )}
                      </Badge>
                      {ev.is_paid && (
                        <Badge className="bg-amber-500 text-white rounded-full px-2.5 py-1 text-[11px] font-black">
                          <Ticket className="mr-1 h-3 w-3 inline" />
                          {formatBRL(ev.price_cents || 0)}
                        </Badge>
                      )}
                      {isCancelled && (
                        <Badge
                          variant="destructive"
                          className="rounded-full text-[11px] font-black"
                        >
                          Cancelado
                        </Badge>
                      )}
                    </div>
                  </div>
                )}

                <div className="p-4 space-y-3">
                  {!ev.image && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant="secondary"
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase',
                          ev.isLive
                            ? 'bg-red-500 text-white animate-pulse'
                            : 'bg-violet-100 dark:bg-violet-950 text-[#4d0cff] dark:text-violet-300',
                        )}
                      >
                        {ev.isLive ? 'Ao vivo agora' : CATEGORY_LABELS[ev.category]}
                      </Badge>
                      {ev.is_paid && (
                        <Badge className="bg-amber-500 text-white rounded-full px-2 py-0.5 text-[10px] font-black">
                          <Ticket className="mr-1 h-3 w-3 inline" />
                          Ingresso: {formatBRL(ev.price_cents || 0)}
                        </Badge>
                      )}
                      {isCancelled && (
                        <Badge variant="destructive" className="rounded-full text-[10px]">
                          Cancelado
                        </Badge>
                      )}
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="text-lg font-black text-foreground leading-snug">
                        {ev.title}
                      </h3>
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#4d0cff]">
                        <Clock className="h-3.5 w-3.5" />
                        {formatEventDate(ev.dateObj)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-bold text-foreground">
                      <Users2 className="h-3.5 w-3.5 text-[#4d0cff]" />
                      <span>{ev.attendees_count || 0}</span>
                    </div>
                  </div>

                  {ev.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                      {ev.description}
                    </p>
                  )}

                  {/* Criador & Comunidade */}
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                    <button
                      onClick={() => navigate(`/perfil/${ev.creator}`)}
                      className="flex items-center gap-2 text-left hover:underline"
                    >
                      <ProfileAvatar user={ev.expand?.creator} size="sm" />
                      <div>
                        <p className="font-bold text-foreground leading-tight">
                          {ev.expand?.creator?.name || 'Criador'}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          @{ev.expand?.creator?.username}
                        </p>
                      </div>
                    </button>

                    {ev.expand?.community && (
                      <button
                        onClick={() => navigate(`/comunidade/${ev.expand?.community?.slug}`)}
                        className="rounded-full bg-violet-50 dark:bg-violet-950 px-2.5 py-1 text-[11px] font-bold text-[#4d0cff] dark:text-violet-300 hover:bg-violet-100"
                      >
                        {ev.expand.community.name}
                      </button>
                    )}
                  </div>

                  {/* Ações */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <div className="flex gap-2">
                      {!isCancelled && (
                        <Button
                          size="sm"
                          variant={isAttending ? 'outline' : 'default'}
                          onClick={() => handleToggleAttendance(ev)}
                          className={cn(
                            'rounded-full font-bold text-xs',
                            isAttending
                              ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                              : ev.is_paid
                                ? 'bg-amber-500 text-white hover:bg-amber-600'
                                : 'bg-[#4d0cff] text-white hover:bg-[#3d00dc]',
                          )}
                        >
                          {isAttending ? (
                            <>
                              <Check className="mr-1.5 h-3.5 w-3.5" />
                              Presença Confirmada
                            </>
                          ) : ev.is_paid ? (
                            <>
                              <Ticket className="mr-1.5 h-3.5 w-3.5" />
                              Comprar Ingresso ({formatBRL(ev.price_cents || 0)})
                            </>
                          ) : (
                            <>
                              <Plus className="mr-1.5 h-3.5 w-3.5" />
                              Participar Grátis
                            </>
                          )}
                        </Button>
                      )}

                      {/* Botão Assistir Live se o evento tiver stream e estiver ao vivo */}
                      {(ev.isLive || ev.is_live_stream) && ev.stream_channel && (
                        <Button
                          size="sm"
                          onClick={() => setWatchingEvent(ev)}
                          className="rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
                        >
                          <Play className="mr-1.5 h-3.5 w-3.5 fill-white" />
                          Assistir Live
                        </Button>
                      )}

                      {/* Botão Chat do Evento */}
                      {!isCancelled && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setChatEvent(ev)}
                          className="rounded-full font-bold text-xs gap-1.5"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-[#4d0cff]" />
                          Chat
                        </Button>
                      )}

                      {/* Botão Avise-me para eventos futuros */}
                      {!isCancelled && !ev.isLive && !ev.isPast && (
                        <Button
                          size="sm"
                          variant={remindersMap[ev.id] ? 'secondary' : 'outline'}
                          onClick={() => handleToggleReminder(ev)}
                          className={cn(
                            'rounded-full font-bold text-xs gap-1.5 transition',
                            remindersMap[ev.id]
                              ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border-amber-300'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {remindersMap[ev.id] ? (
                            <>
                              <BellOff className="h-3.5 w-3.5 text-amber-600" />
                              Lembrete Ativo
                            </>
                          ) : (
                            <>
                              <Bell className="h-3.5 w-3.5 text-amber-500" />
                              Avise-me
                            </>
                          )}
                        </Button>
                      )}

                      {ev.link && (
                        <a
                          href={ev.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-bold text-foreground transition hover:bg-muted"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#4d0cff]" />
                          Acessar Link
                        </a>
                      )}
                    </div>

                    {isOwner && !isCancelled && (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingEvent(ev)
                            setDialogOpen(true)
                          }}
                          className="rounded-full text-xs font-bold text-muted-foreground hover:text-foreground"
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCancel(ev.id)}
                          className="rounded-full text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-950 hover:text-red-700"
                        >
                          <XCircle className="mr-1 h-3.5 w-3.5" />
                          Cancelar
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            )
          })
        )}
      </div>

      <EventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialEvent={editingEvent}
        onSaved={load}
      />

      <EventCheckoutDialog
        open={!!checkoutEvent}
        onOpenChange={(op) => !op && setCheckoutEvent(null)}
        event={checkoutEvent}
        onSuccess={() => {
          load()
        }}
      />

      <LiveStreamPlayerDialog
        open={!!watchingEvent}
        onOpenChange={(op) => !op && setWatchingEvent(null)}
        event={watchingEvent}
      />

      <EventChatDialog
        open={!!chatEvent}
        onOpenChange={(op) => !op && setChatEvent(null)}
        event={chatEvent}
        isAttending={Boolean(chatEvent && attendingMap[chatEvent.id])}
        onJoinEvent={() => {
          if (chatEvent) {
            handleToggleAttendance(chatEvent)
          }
        }}
      />
    </div>
  )
}
