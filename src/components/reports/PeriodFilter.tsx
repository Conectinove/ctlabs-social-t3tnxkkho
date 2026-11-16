/**
 * Filtro de período (7/30/90/Tudo) reutilizando o padrão da aba Leads de
 * /relatorios (ToggleGroup). Janela [start, end] relativa a "agora", sem
 * limite quando "tudo".
 */
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SlidersHorizontal } from 'lucide-react'

export const PERIOD_OPTIONS = [7, 30, 90] as const
export type PeriodDays = (typeof PERIOD_OPTIONS)[number] | 'all'

export const DAY_MS = 24 * 60 * 60 * 1000

export interface PeriodWindow {
  startMs: number
  endMs: number
  hasBounds: boolean
  label: string
}

/** Janela [startMs, endMs] relativa a "agora". Sem limite quando "tudo". */
export function periodWindow(days: PeriodDays): PeriodWindow {
  if (days === 'all') {
    return { startMs: 0, endMs: Number.MAX_SAFE_INTEGER, hasBounds: false, label: 'todo o período' }
  }
  const endMs = Date.now()
  const startMs = endMs - days * DAY_MS
  return { startMs, endMs, hasBounds: true, label: `últimos ${days} dias` }
}

/** Data (ISO) cai na janela? Sem janela, sempre sim; ISO inválida, nunca. */
export function inPeriod(iso: string | undefined, w: PeriodWindow): boolean {
  if (!w.hasBounds) return true
  if (!iso) return false
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return false
  return t >= w.startMs && t <= w.endMs
}

interface PeriodFilterProps {
  value: PeriodDays
  onChange: (v: PeriodDays) => void
  className?: string
}

export function PeriodFilter({ value, onChange, className }: PeriodFilterProps) {
  return (
    <div className={`flex items-center gap-2 ${className || ''}`}>
      <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
        <SlidersHorizontal className="h-3.5 w-3.5" /> Período:
      </span>
      <ToggleGroup
        type="single"
        value={String(value)}
        onValueChange={(v) => {
          if (!v) return
          onChange(v === 'all' ? 'all' : (Number(v) as PeriodDays))
        }}
        className="gap-1"
      >
        {PERIOD_OPTIONS.map((d) => (
          <ToggleGroupItem key={d} value={String(d)} className="h-7 px-2.5 text-xs">
            {d}d
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value="all" className="h-7 px-2.5 text-xs">
          Tudo
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}

export default PeriodFilter
