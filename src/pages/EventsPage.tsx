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
  Loader2,
  Plus,
  Radio,
  Users2,
  XCircle,
} from 'lucide-react'

type EventFilter = 'upcoming' | 'live' | 'past'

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
  const [filter, setFilter] = useState<EventFilter>('upcoming')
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

  // Separar em acontecendo agora (janela de -2h até +1h), futuros e passados
  const classified = events.map((ev) => {
    const d = new Date(ev.event_date)
    const diffHours = (d.getTime() - now.getTime()) / (1000 * 3600)
    let status: EventFilter = 'upcoming'
    if (diffHours >= -2 && diffHours <= 1) {
      status = 'live'
    } else if (diffHours < -2) {
      status = 'past'
    }
    return { ...ev, status, dateObj: d }
  })

  const filteredEvents = classified.filter((e) => {
    if (filter === 'live') return e.status === 'live'
    if (filter === 'past') return e.status === 'past'
    return e.status === 'upcoming' || e.status === 'live'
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

  return (
    <div className="mx-auto min-h-screen w-full max-w-[720px] border-x border-zinc-200 bg-white">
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

      {/* Abas de filtro */}
      <div className="flex border-b border-zinc-200 bg-white px-2">
        {[
          { id: 'upcoming' as EventFilter, label: 'Próximos' },
          { id: 'live' as EventFilter, label: 'Acontecendo Agora' },
          { id: 'past' as EventFilter, label: 'Encerrados' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={cn(
              'relative flex-1 py-3 text-center text-xs font-bold transition sm:text-sm',
              filter === tab.id ? 'text-[#4d0cff]' : 'text-zinc-500 hover:text-zinc-800',
            )}
          >
            {tab.label}
            {tab.id === 'live' && (
              <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-red-500" />
            )}
            {filter === tab.id && (
              <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-[#4d0cff]" />
            )}
          </button>
        ))}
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
              filter === 'live'
                ? 'Nenhum evento acontecendo agora'
                : filter === 'past'
                  ? 'Nenhum evento encerrado'
                  : 'Nenhum evento agendado'
            }
            description={
              filter === 'upcoming'
                ? 'Seja o primeiro a marcar uma transmissão ou encontro para a comunidade!'
                : 'Acompanhe a programação para participar dos próximos eventos.'
            }
            action={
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
                    ? 'border-zinc-200 bg-zinc-50 opacity-75'
                    : ev.status === 'live'
                      ? 'border-red-200 bg-red-50/30'
                      : 'border-zinc-200 bg-white hover:border-[#4d0cff]/40 shadow-sm',
                )}
              >
                {ev.image && (
                  <div className="relative h-44 w-full bg-zinc-100 sm:h-52">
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
                          ev.status === 'live'
                            ? 'bg-red-600 text-white animate-pulse'
                            : 'bg-white/90 text-zinc-800 backdrop-blur',
                        )}
                      >
                        {ev.status === 'live' ? (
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
                          ev.status === 'live'
                            ? 'bg-red-500 text-white animate-pulse'
                            : 'bg-violet-100 text-[#4d0cff]',
                        )}
                      >
                        {ev.status === 'live' ? 'Ao vivo agora' : CATEGORY_LABELS[ev.category]}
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
                      <h3 className="text-lg font-black text-zinc-900 leading-snug">{ev.title}</h3>
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#4d0cff]">
                        <Clock className="h-3.5 w-3.5" />
                        {formatEventDate(ev.dateObj)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-600">
                      <Users2 className="h-3.5 w-3.5 text-[#4d0cff]" />
                      <span>{ev.attendees_count || 0}</span>
                    </div>
                  </div>

                  {ev.description && (
                    <p className="text-xs text-zinc-600 leading-relaxed whitespace-pre-wrap">
                      {ev.description}
                    </p>
                  )}

                  {/* Criador & Comunidade */}
                  <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-xs">
                    <button
                      onClick={() => navigate(`/perfil/${ev.creator}`)}
                      className="flex items-center gap-2 text-left hover:underline"
                    >
                      <ProfileAvatar user={ev.expand?.creator} size="sm" />
                      <div>
                        <p className="font-bold text-zinc-800 leading-tight">
                          {ev.expand?.creator?.name || 'Criador'}
                        </p>
                        <p className="text-[11px] text-zinc-400">@{ev.expand?.creator?.username}</p>
                      </div>
                    </button>

                    {ev.expand?.community && (
                      <button
                        onClick={() => navigate(`/comunidade/${ev.expand?.community?.slug}`)}
                        className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-[#4d0cff] hover:bg-violet-100"
                      >
                        {ev.expand.community.name}
                      </button>
                    )}
                  </div>

                  {/* Ações */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                    <div className="flex gap-2">
                      {!isCancelled && (
                        <Button
                          size="sm"
                          variant={isAttending ? 'outline' : 'default'}
                          onClick={() => handleToggleAttendance(ev.id)}
                          className={cn(
                            'rounded-full font-bold text-xs',
                            isAttending
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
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
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-bold text-zinc-700 transition hover:bg-zinc-100"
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
                          className="rounded-full text-xs font-bold text-zinc-600 hover:text-zinc-900"
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCancel(ev.id)}
                          className="rounded-full text-xs font-bold text-red-500 hover:bg-red-50 hover:text-red-700"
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
