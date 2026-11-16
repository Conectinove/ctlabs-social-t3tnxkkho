import { useEffect, useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import type { CreatorPostPerformanceItem } from '@/services/salesReports'
import {
  buildCompareRows,
  findPreviousPeriodReference,
  previousPeriodFromLabel,
  BIG_ADVANTAGE_THRESHOLD,
  type CompareRow,
} from './comparePostsMetrics'
import ComparePostsPrintView from './ComparePostsPrintView'

interface ComparePostsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  postA: CreatorPostPerformanceItem
  postB: CreatorPostPerformanceItem
  periodLabel: string
}

const GLYPHS: Record<string, string> = {
  score: '⚡',
  likes: '♥',
  comments: '💬',
  reposts: '🔁',
  bookmarks: '🔖',
  revenue: '💰',
}

// ===== Helpers do recurso 3 (período anterior) =====

function previousOfPost(
  post: CreatorPostPerformanceItem | null,
  ref: CreatorPostPerformanceItem | null,
): {
  metric: string
  value: number | null
  arrow: '▲' | '▼' | '=' | null
  pct: number | null
} | null {
  if (!ref) return null
  return {
    metric: ref.title || 'Post de referência',
    value: null,
    arrow: null,
    pct: null,
  }
}

// ===== Helpers do recurso 2 (copiar link) =====

function buildShareUrl(ids: [string, string], periodLabel: string): string {
  const url = new URL(window.location.href)
  url.searchParams.set('aba', 'posts')
  url.searchParams.set('comparar', `${ids[0]},${ids[1]}`)
  // período já está na URL da aba via periodLabel do pai — não duplicar
  void periodLabel
  return url.toString()
}

// ===== Componente principal =====

export function ComparePostsDialog({
  open,
  onOpenChange,
  postA,
  postB,
  periodLabel,
}: ComparePostsDialogProps) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)

  const rows: CompareRow[] = useMemo(() => buildCompareRows(postA, postB), [postA, postB])

  const previous = useMemo(() => {
    const info = previousPeriodFromLabel(periodLabel)
    if (info.days === null) return { days: null, refs: null as [unknown, unknown] | null }
    return { days: info.days, refs: null }
  }, [periodLabel])

  const generatedAt = useMemo(() => {
    const now = new Date()
    return `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`
  }, [open, rows])

  useEffect(() => {
    setCopied(false)
  }, [open])

  const handleCopyLink = async () => {
    const url = buildShareUrl([postA.id, postB.id], periodLabel)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast({ title: 'Link copiado', description: 'Abra em nova aba para rever o comparativo.' })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Não foi possível copiar',
        description: 'Copie manualmente: ' + url,
      })
    }
  }

  const [shareRefs, setShareRefs] = useState<[string, string] | null>(null)
  useEffect(() => {
    if (open) setShareRefs([postA.id, postB.id])
  }, [open, postA.id, postB.id])
  void shareRefs
  void previousOfPost

  const scoreRow = rows.find((r) => r.spec.key === 'score')
  const scoreSummary =
    scoreRow && scoreRow.bigAdvantage && scoreRow.winner && scoreRow.winner !== 'tie'
      ? `O post ${scoreRow.winner.toUpperCase()} supera o ${
          scoreRow.winner === 'a' ? 'B' : 'A'
        } em ${Math.abs(scoreRow.delta ?? 0)}% no score geral.`
      : null

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Comparativo de posts</DialogTitle>
            <DialogDescription>
              Post A: {postA.title || postA.content?.slice(0, 40) || 'Publicação'} · Post B:{' '}
              {postB.title || postB.content?.slice(0, 40) || 'Publicação'} · {periodLabel}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-2 py-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-2">
              🖨️ Exportar PDF
            </Button>
            <Button variant="outline" size="sm" onClick={handleCopyLink} className="gap-2">
              🔗 Copiar link
            </Button>
            {copied ? (
              <Badge variant="outline" className="text-emerald-600 border-emerald-300">
                Copiado!
              </Badge>
            ) : null}
          </div>

          <ScrollArea className="flex-1 min-h-0 pr-2">
            <div className="space-y-3">
              {rows.map((row) => (
                <CompareMetricRow key={row.spec.key} row={row} />
              ))}
            </div>
          </ScrollArea>

          {scoreSummary ? (
            <div className="rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-medium text-violet-700 shrink-0">
              {scoreSummary}
            </div>
          ) : null}

          <DialogFooter className="text-xs text-zinc-500">
            Receita vinculada é simulada — distribuição determinística, sem vínculo real venda↔post.
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Versão dedicada de impressão (Exportar PDF) — visível apenas no print */}
      <ComparePostsPrintView
        postA={postA}
        postB={postB}
        rows={rows}
        periodLabel={periodLabel}
        generatedAt={generatedAt}
      />
    </>
  )
}

// ===== Linha de métrica (troféu + vantagem + delta) =====

function CompareMetricRow({ row }: { row: CompareRow }) {
  const { spec, va, vb, winner, delta, bigAdvantage } = row
  const winnerSide = winner === 'a' || winner === 'b' ? winner : null
  const advantage = delta ?? 0

  return (
    <div
      className={cn(
        'rounded-lg border p-3',
        winnerSide ? 'border-violet-300 bg-violet-50/40' : 'border-zinc-200',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-zinc-800">
          {GLYPHS[spec.key] ?? '•'} {spec.label}
        </p>
        {delta !== null ? (
          <span
            className={cn(
              'text-xs font-semibold',
              delta > 0 ? 'text-emerald-600' : delta < 0 ? 'text-red-500' : 'text-zinc-500',
            )}
          >
            {delta > 0 ? '↑' : delta < 0 ? '↓' : '='} {delta > 0 ? '+' : ''}
            {delta}% <span className="font-normal text-zinc-400">(B vs A)</span>
          </span>
        ) : (
          <span className="text-xs text-zinc-400">— sem base</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 mt-2">
        {(['a', 'b'] as const).map((side) => {
          const value = side === 'a' ? va : vb
          const isWinner = winnerSide === side
          return (
            <div
              key={side}
              className={cn(
                'rounded-md px-2 py-1.5 text-sm',
                isWinner ? 'bg-violet-100/70' : 'bg-zinc-50',
              )}
            >
              <p className="text-[11px] uppercase tracking-wide text-zinc-400">
                Post {side.toUpperCase()}
              </p>
              <p className="font-bold text-zinc-900">
                {value === null ? '—' : spec.format(value)}
                {isWinner ? ' 🏆' : ''}
              </p>
              {isWinner && bigAdvantage ? (
                <Badge className="mt-1 bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100">
                  grande vantagem ≥{BIG_ADVANTAGE_THRESHOLD}%
                </Badge>
              ) : null}
            </div>
          )
        })}
      </div>
      <p className="mt-1 text-[11px] text-zinc-400">Vantagem do vencedor: {advantage}%</p>
    </div>
  )
}

export default ComparePostsDialog
