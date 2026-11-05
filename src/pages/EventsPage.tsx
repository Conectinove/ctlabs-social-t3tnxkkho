import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import EventDialog from '@/components/EventDialog'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { EventItem } from '@/types'
import { getEvents, toggleEventAttendance, cancelEvent, checkIsAttending } from '@/services/events'
import { eventImageUrl } from '@/lib/media'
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

  const load = async () => {
    setLoading(true)
    try {
      const items = await getEvents()
      setEvents(items)
      if (user) {
        const map: Record<string, boolean> = {}
        await Promise.all(
          items.map(async (ev) => {
            const isAtt = await checkIsAttending(ev.id)
            map[ev.id] = isAtt
          }),
        )
        setAttendingMap(map)
      }
    } catch {
      setEvents([])
    } finally {
      setLoading(false)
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

  const handleToggleAttendance = async (eventId: string) => {
    if (!user) {
      openAuth('login')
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
                    <div className="flex items-center gap-2">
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
                          onClick={() => handleToggleAttendance(ev.id)}
                          className={cn(
                            'rounded-full font-bold text-xs',
                            isAttending
                              ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                              : 'bg-[#4d0cff] text-white hover:bg-[#3d00dc]',
                          )}
                        >
                          {isAttending ? (
                            <>
                              <Check className="mr-1.5 h-3.5 w-3.5" />
                              Presença Confirmada
                            </>
                          ) : (
                            <>
                              <Plus className="mr-1.5 h-3.5 w-3.5" />
                              Participar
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
    </div>
  )
}
