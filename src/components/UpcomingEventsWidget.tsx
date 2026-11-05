import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, Users2, Clock, ChevronRight } from 'lucide-react'
import { getEvents } from '@/services/events'
import { EventItem } from '@/types'
import { eventImageUrl } from '@/lib/media'

export default function UpcomingEventsWidget() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getEvents()
      .then((items) => {
        const now = new Date()
        // Filtrar eventos futuros ou de hoje
        const upcoming = items.filter(
          (ev) => new Date(ev.event_date).getTime() >= now.getTime() - 2 * 3600 * 1000,
        )
        setEvents(upcoming.slice(0, 3))
      })
      .catch(() => setEvents([]))
      .finally(() => setLoading(false))
  }, [])

  if (loading || events.length === 0) return null

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-xs">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-4 w-4 text-[#4d0cff]" />
          <h3 className="text-xs font-black text-zinc-900 uppercase tracking-wider">
            Próximos Eventos
          </h3>
        </div>
        <button
          onClick={() => navigate('/eventos')}
          className="text-[11px] font-bold text-[#4d0cff] hover:underline"
        >
          Ver todos
        </button>
      </div>

      <div className="space-y-2">
        {events.map((ev) => {
          const d = new Date(ev.event_date)
          const dateLabel = d.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })

          return (
            <button
              key={ev.id}
              onClick={() => navigate('/eventos')}
              className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-zinc-50"
            >
              <img
                src={eventImageUrl(ev)}
                alt={ev.title}
                className="h-10 w-10 rounded-lg object-cover border border-zinc-200 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-zinc-800 leading-snug">{ev.title}</p>
                <p className="flex items-center gap-1 text-[10px] font-semibold text-zinc-400">
                  <Clock className="h-3 w-3 text-[#4d0cff]" />
                  {dateLabel}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-300 shrink-0" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
