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
import { ScrollArea } from '@/components/ui/scroll-area'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import type { CreatorPostPerformanceItem } from '@/services/salesReports'
import {
  buildCompareRows,
  previousPeriodDeltaOf,
  previousPeriodFromLabel,
  BIG_ADVANTAGE_THRESHOLD,
  type CompareRow,
  type PreviousPeriodDelta,
} from './comparePostsMetrics'
import ComparePostsPrintView from './ComparePostsPrintView'
import {
  captureComparePostsPng,
  comparePostsFileName,
  triggerDownload,
} from './comparePostsImageExport'

interface ComparePostsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Posts selecionados (podem ainda não existir — o diálogo guarda os ids p/ deep-link). */
  postA: CreatorPostPerformanceItem | null
  postB: CreatorPostPerformanceItem | null
  /** Rótulo do período do relatório (ex.: "Últimos 30 dias") — alimenta o delta anterior. */
  periodLabel?: string
  /** Total de posts comparáveis do período (usado pela faixa de seleção da aba). */
  availablePosts?: number
  /** Trocar um lado: volta ao modo seleção pré-selecionando o lado oposto. */
  onSelectAnother?: (side: 'a' | 'b') => void
}

const GLYPHS: Record<string, string> = {
  score: '⚡',
  likes: '♥',
  comments: '💬',
  reposts: '🔁',
  bookmarks: '🔖',
  revenue: '💰',
}

function titleOf(post: CreatorPostPerformanceItem | null): string {
  return post?.title || post?.content?.slice(0, 40) || 'Publicação'
}

// ===== Helpers do recurso 2 (copiar link) =====

function buildShareUrl(ids: [string, string]): string {
  const url = new URL(window.location.href)
  url.searchParams.set('aba', 'posts')
  url.searchParams.set('comparar', `${ids[0]},${ids[1]}`)
  return url.toString()
}

// ===== Componente principal =====

export function ComparePostsDialog({
  open,
  onOpenChange,
  postA,
  postB,
  periodLabel,
  availablePosts,
  onSelectAnother,
}: ComparePostsDialogProps) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)
  const [exportingImage, setExportingImage] = useState(false)
  const shareUrl = useMemo(
    () => (postA && postB ? buildShareUrl([postA.id, postB.id]) : null),
    [postA, postB],
  )

  const rows: CompareRow[] = useMemo(() => buildCompareRows(postA, postB), [postA, postB])

  // Recurso 3: janela anterior determinística (7/14/30 dias) e delta de cada post
  // vs. a referência publicada na janela anterior equivalente.
  const prev = useMemo(() => {
    const info = previousPeriodFromLabel(periodLabel)
    if (info.days === null || !postA || !postB) {
      return { days: null as number | null, label: info.previousLabel, refs: null }
    }
    // Janela anterior termina onde a janela atual começa: usamos o post mais
    // antigo dos dois como aproximador do início da janela atual.
    const tA = postA.created ? new Date(postA.created).getTime() : 0
    const tB = postB.created ? new Date(postB.created).getTime() : 0
    const windowEndMs = Math.min(tA, tB)
    const excludeIds = [postA.id, postB.id]
    return {
      days: info.days,
      label: info.previousLabel,
      refs: [
        previousPeriodDeltaOf(postA, [postA, postB], info.days, windowEndMs, excludeIds),
        previousPeriodDeltaOf(postB, [postA, postB], info.days, windowEndMs, excludeIds),
      ] as [PreviousPeriodDelta | null, PreviousPeriodDelta | null],
    }
  }, [periodLabel, postA, postB])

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
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast({ title: 'Link copiado', description: 'Abra em nova aba para rever o comparativo.' })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Não foi possível copiar',
        description: 'Copie manualmente: ' + shareUrl,
      })
    }
  }

  // Recurso: exportar o comparativo como imagem PNG (captura da visão
  // dedicada, fora da tela — não depende do ScrollArea do diálogo).
  const handleExportImage = async () => {
    if (!postA || !postB || rows.length === 0) return
    setExportingImage(true)
    try {
      const dataUrl = await captureComparePostsPng({
        postA,
        postB,
        rows,
        periodLabel: periodLabel || 'Período atual',
        generatedAt,
      })
      triggerDownload(dataUrl, comparePostsFileName(postA, postB))
      toast({
        title: 'Imagem exportada',
        description: 'O PNG do comparativo foi baixado.',
      })
    } catch (e: unknown) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível gerar a imagem',
        description:
          'Tente novamente ou use "Exportar PDF". ' + (e instanceof Error ? e.message : String(e)),
      })
    } finally {
      setExportingImage(false)
    }
  }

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
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col print:hidden">
          <DialogHeader>
            <DialogTitle>Comparativo de posts</DialogTitle>
            <DialogDescription>
              Post A: {titleOf(postA)} · Post B: {titleOf(postB)} · {periodLabel || 'Período atual'}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-2 py-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportImage}
              disabled={exportingImage || !postA || !postB}
              className="gap-2"
            >
              {exportingImage ? '⏳ Gerando…' : '🖼️ Exportar como imagem'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-2">
              🖨️ Exportar PDF
            </Button>
            {shareUrl ? (
              <Button variant="outline" size="sm" onClick={handleCopyLink} className="gap-2">
                🔗 Copiar link
              </Button>
            ) : null}
            {copied ? (
              <Badge variant="outline" className="text-emerald-600 border-emerald-300">
                Copiado!
              </Badge>
            ) : null}
            {onSelectAnother ? (
              <div className="flex items-center gap-1 ml-auto">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onSelectAnother('a')}
                  className="h-8 text-xs"
                  title="Escolher outro post para o lado A"
                >
                  Trocar A
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onSelectAnother('b')}
                  className="h-8 text-xs"
                  title="Escolher outro post para o lado B"
                >
                  Trocar B
                </Button>
              </div>
            ) : null}
          </div>

          <ScrollArea className="flex-1 min-h-0 pr-2">
            <div className="space-y-3">
              {rows.map((row) => (
                <CompareMetricRow
                  key={row.spec.key}
                  row={row}
                  prevDeltas={prev.days !== null ? prev.refs : null}
                />
              ))}
            </div>
          </ScrollArea>

          {/* Recurso 3: nota do período anterior — só aparece com janela determinística */}
          {prev.days !== null ? (
            <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 shrink-0">
              Δ vs. {prev.label}: comparado com a publicação mais recente da janela anterior
              equivalente ({prev.refs?.[0]?.refTitle ?? '—'}).
            </div>
          ) : (
            <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500 shrink-0">
              Δ vs. período anterior: indisponível para o período "{periodLabel || 'atual'}" (sem
              janela anterior determinística de 7/14/30 dias).
            </div>
          )}

          {scoreSummary ? (
            <div className="rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-medium text-violet-700 shrink-0">
              {scoreSummary}
              {scoreRow?.bigAdvantage ? (
                <Badge className="ml-2 bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100">
                  grande vantagem ≥{BIG_ADVANTAGE_THRESHOLD}%
                </Badge>
              ) : null}
            </div>
          ) : null}

          <DialogFooter className="text-xs text-zinc-500">
            Receita vinculada é simulada — distribuição determinística, sem vínculo real venda↔post.
            {typeof availablePosts === 'number'
              ? ` Comparáveis no período: ${availablePosts}.`
              : ''}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Versão dedicada de impressão (Exportar PDF) — visível apenas no print */}
      {postA && postB ? (
        <ComparePostsPrintView
          postA={postA}
          postB={postB}
          rows={rows}
          periodLabel={periodLabel || 'Período atual'}
          generatedAt={generatedAt}
        />
      ) : null}
    </>
  )
}

// ===== Linha de métrica (troféu + vantagem + delta + Δ período anterior) =====

function CompareMetricRow({
  row,
  prevDeltas,
}: {
  row: CompareRow
  /** [deltaA, deltaB] vs. o período anterior (null quando não há janela determinística). */
  prevDeltas?: [PreviousPeriodDelta | null, PreviousPeriodDelta | null] | null
}) {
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
          const prev = side === 'a' ? prevDeltas?.[0] : prevDeltas?.[1]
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
              {/* Recurso 3: delta de CADA post vs. o período anterior (— sem base) */}
              <p className="mt-1 text-[11px] text-zinc-500">
                Δ vs. anterior:{' '}
                {prev === undefined || prev === null || prev.pct === null ? (
                  <span className="text-zinc-400">—</span>
                ) : (
                  <span
                    className={cn(
                      'font-semibold',
                      prev.pct > 0
                        ? 'text-emerald-600'
                        : prev.pct < 0
                          ? 'text-red-500'
                          : 'text-zinc-500',
                    )}
                  >
                    {prev.pct > 0 ? '+' : ''}
                    {prev.pct}%
                  </span>
                )}
              </p>
            </div>
          )
        })}
      </div>
      <p className="mt-1 text-[11px] text-zinc-400">
        Vantagem do vencedor: {advantage}%
        {prevDeltas?.[0] ? ` · Referência do período anterior: ${prevDeltas[0]!.refTitle}` : ''}
      </p>
    </div>
  )
}

export default ComparePostsDialog
