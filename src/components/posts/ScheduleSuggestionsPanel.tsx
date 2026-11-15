import { useEffect, useState } from 'react'
import { CalendarClock, Lightbulb, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getPostScheduleSuggestions,
  templateContentOf,
  type PostScheduleSuggestion,
} from '@/services/postSuggestions'
import { MIN_POSTS_FOR_SUGGESTION } from '@/hooks/useBestTimes'
import type { LabsTemplate } from '@/types'

/**
 * Painel "Sugestões para agendar" — módulo separado do CreatePostDialog
 * (regra do projeto: não embutir lógica no diálogo de 1.6k linhas).
 *
 * Mostra sugestões de post = template REAL da galeria Labs + horário REAL do
 * histórico do usuário. Com menos de MIN_POSTS_FOR_SUGGESTION posts publicados,
 * o horário aparece como "—" com aviso honesto — nunca um horário inventado.
 */
export default function ScheduleSuggestionsPanel({
  userId,
  onUse,
}: {
  userId?: string
  onUse: (template: LabsTemplate, dateLocalInput: string | null) => void
}) {
  const [loading, setLoading] = useState(true)
  const [suggestions, setSuggestions] = useState<PostScheduleSuggestion[]>([])
  const [insufficient, setInsufficient] = useState(false)
  const [missingCount, setMissingCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getPostScheduleSuggestions({ userId, limit: 4 })
      .then((result) => {
        if (cancelled) return
        setSuggestions(result.suggestions)
        const enough = result.analysis?.hasEnoughHistory ?? false
        setInsufficient(!enough)
        setMissingCount(Math.max(0, MIN_POSTS_FOR_SUGGESTION - (result.analysis?.totalPosts ?? 0)))
      })
      .catch(() => {
        if (!cancelled) setSuggestions([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  /** Converte o slot (dia da semana + hora) na próxima data futura, formato datetime-local. */
  const nextDateOf = (dayOfWeek: number, hour: number): string => {
    const d = new Date()
    d.setHours(hour, 0, 0, 0)
    let diff = (dayOfWeek - d.getDay() + 7) % 7
    if (diff === 0 && d.getTime() <= Date.now()) diff = 7
    d.setDate(d.getDate() + diff)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  if (loading) {
    return (
      <div className="space-y-2 rounded-2xl border bg-violet-50/60 p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-violet-800">
          <Lightbulb className="h-3.5 w-3.5" aria-hidden />
          Sugestões para agendar
        </div>
        <div className="flex items-center gap-2 text-xs text-violet-700">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          Carregando sugestões…
        </div>
        <Skeleton className="h-10 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-2 rounded-2xl border border-violet-200 bg-violet-50/60 p-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-violet-800">
        <Lightbulb className="h-3.5 w-3.5" aria-hidden />
        Sugestões para agendar
      </div>

      {insufficient && (
        <p className="text-[11px] text-amber-700">
          📊 Histórico insuficiente: publique mais {missingCount} post(s) para receber horários
          baseados no seu engajamento real. Enquanto isso, o horário fica em “—” — sem número
          inventado.
        </p>
      )}

      {suggestions.length === 0 ? (
        <p className="text-[11px] text-zinc-500">
          Nenhum template disponível na galeria Labs no momento.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {suggestions.map(({ template, slot, reason }) => (
            <li
              key={template.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-violet-100 bg-white px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-zinc-800">{template.title}</p>
                <p className="flex items-center gap-1 text-[11px] text-zinc-500">
                  <CalendarClock className="h-3 w-3 shrink-0" aria-hidden />
                  <span className={slot ? 'text-emerald-700 font-medium' : 'text-zinc-400'}>
                    {reason}
                  </span>
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 shrink-0 gap-1 rounded-full text-[11px] font-bold text-violet-700 hover:border-violet-400 hover:text-violet-800"
                onClick={() => onUse(template, slot ? nextDateOf(slot.dayOfWeek, slot.hour) : null)}
              >
                <Sparkles className="h-3 w-3" aria-hidden />
                Usar
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[10px] text-violet-700">
        Templates da galeria Labs combinados com seus melhores horários reais. “Usar” preenche o
        texto do post; com horário sugerido, ativa o agendamento na próxima ocorrência.
      </p>
    </div>
  )
}
