import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Post } from '@/types'
import { ChevronLeft, ChevronRight, CalendarDays, Clock } from 'lucide-react'

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function parseScheduled(iso: string): Date | null {
  const t = new Date(iso).getTime()
  return Number.isFinite(t) ? new Date(t) : null
}

interface ScheduleCalendarViewProps {
  posts: Post[]
}

export function ScheduleCalendarView({ posts }: ScheduleCalendarViewProps) {
  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])
  const [monthAnchor, setMonthAnchor] = useState<Date>(
    new Date(today.getFullYear(), today.getMonth(), 1),
  )
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  const byDay = useMemo(() => {
    const map = new Map<string, Post[]>()
    for (const p of posts) {
      if (!p.scheduled_at) continue
      const d = parseScheduled(p.scheduled_at)
      if (!d) continue
      const key = dateKey(d)
      const list = map.get(key)
      if (list) list.push(p)
      else map.set(key, [p])
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())
    }
    return map
  }, [posts])

  const grid = useMemo(() => {
    const first = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth(), 1)
    const daysInMonth = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth() + 1, 0).getDate()
    const cells: (Date | null)[] = []
    for (let i = 0; i < first.getDay(); i++) cells.push(null)
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(monthAnchor.getFullYear(), monthAnchor.getMonth(), day))
    }
    while (cells.length % 7 !== 0) cells.push(null)
    return cells
  }, [monthAnchor])

  const monthLabel = monthAnchor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const prevMonth = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth() - 1, 1)
  const nextMonth = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth() + 1, 1)

  const selectedPosts = selectedDay ? byDay.get(selectedDay) || [] : []

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="text-sm capitalize flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-primary" />
              Calendário de {monthLabel}
            </CardTitle>
            <CardDescription className="text-[11px]">
              Clique em um dia com marcações para ver os posts daquela data
            </CardDescription>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => setMonthAnchor(prevMonth)}
              aria-label="Mês anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setMonthAnchor(new Date(today.getFullYear(), today.getMonth(), 1))}
            >
              Hoje
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => setMonthAnchor(nextMonth)}
              aria-label="Próximo mês"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted-foreground">
          {WEEKDAY_LABELS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {grid.map((cell, idx) => {
            if (!cell)
              return <div key={`empty-${idx}`} className="min-h-[64px] rounded-md bg-muted/30" />
            const key = dateKey(cell)
            const dayPosts = byDay.get(key) || []
            const isToday = key === dateKey(today)
            const isSelected = key === selectedDay
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDay(isSelected ? null : key)}
                className={`min-h-[64px] rounded-md border p-1 text-left align-top transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary/10'
                    : dayPosts.length > 0
                      ? 'border-border bg-accent/40 hover:bg-accent/70'
                      : 'border-border/60 hover:bg-muted/50'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center text-[10px] font-bold rounded-full w-5 h-5 ${
                    isToday ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {cell.getDate()}
                </span>
                <div className="mt-1 flex flex-wrap gap-0.5">
                  {dayPosts.slice(0, 6).map((p) => (
                    <span
                      key={p.id}
                      title={p.title || p.content?.slice(0, 60) || '(sem título)'}
                      className="w-1.5 h-1.5 rounded-full bg-primary/80"
                    />
                  ))}
                  {dayPosts.length > 6 && (
                    <span className="text-[9px] text-muted-foreground">+{dayPosts.length - 6}</span>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {selectedDay && (
          <div className="rounded-md border bg-muted/20 p-3">
            <p className="text-xs font-semibold text-foreground mb-2">
              {new Date(selectedDay + 'T00:00:00').toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              })}
              {' — '}
              {selectedPosts.length}{' '}
              {selectedPosts.length === 1 ? 'post agendado' : 'posts agendados'}
            </p>
            {selectedPosts.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">Nenhum post agendado neste dia.</p>
            ) : (
              <div className="divide-y">
                {selectedPosts.map((p) => (
                  <Link
                    key={p.id}
                    to={`/post/${p.id}`}
                    title="Abrir publicação"
                    className="py-2 flex items-center justify-between gap-2 text-xs hover:bg-muted/40 rounded px-1 -mx-1 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate max-w-xs hover:text-primary">
                        {p.title || p.content?.slice(0, 50) || '(sem título)'}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{p.type || 'post'}</p>
                    </div>
                    <Badge variant="secondary" className="text-[10px] shrink-0 gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      {new Date(p.scheduled_at!).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default ScheduleCalendarView
