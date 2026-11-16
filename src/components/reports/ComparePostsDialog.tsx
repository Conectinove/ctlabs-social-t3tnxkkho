import { useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Eye,
  Heart,
  MessageCircle,
  Repeat,
  Bookmark,
  Zap,
  Lock,
  Trophy,
  Scale,
  CalendarDays,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Minus,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'

/**
 * Comparação lado a lado de dois posts do período da aba Desempenho:
 * score (curtidas + comentários×2 + reposts×3 + salvamentos×2), curtidas,
 * comentários, reposts, salvamentos e receita vinculada — com delta entre os
 * dois e o vencedor de cada métrica destacado. Dado faltante em um dos posts
 * exibe "—" (nunca número inventado); sem base comparável, delta "—".
 */

interface MetricSpec {
  key: string
  label: string
  icon: React.ReactNode
  /** Valor numérico bruto (null = dado faltante → "—"). */
  valueOf: (post: CreatorPostPerformanceItem) => number | null
  /** Formatação do valor para exibição ("—" quando null). */
  format: (v: number) => string
  /** true quando o maior valor vence (todas as métricas aqui). */
  higherIsBetter?: true
}

const fmtInt = (v: number) => v.toLocaleString('pt-BR')

const METRICS: MetricSpec[] = [
  {
    key: 'score',
    label: 'Score de engajamento',
    icon: <Zap className="w-3.5 h-3.5 text-violet-600" aria-hidden />,
    valueOf: (p) => postEngagementScoreOf(p),
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'likes',
    label: 'Curtidas',
    icon: <Heart className="w-3.5 h-3.5 text-rose-500" aria-hidden />,
    valueOf: (p) => p.likes,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'comments',
    label: 'Comentários',
    icon: <MessageCircle className="w-3.5 h-3.5 text-blue-500" aria-hidden />,
    valueOf: (p) => p.comments,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'reposts',
    label: 'Reposts',
    icon: <Repeat className="w-3.5 h-3.5 text-emerald-500" aria-hidden />,
    valueOf: (p) => p.reposts ?? null,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'bookmarks',
    label: 'Salvamentos',
    icon: <Bookmark className="w-3.5 h-3.5 text-amber-500" aria-hidden />,
    valueOf: (p) => p.bookmarks ?? null,
    format: fmtInt,
    higherIsBetter: true,
  },
  {
    key: 'revenue',
    label: 'Receita vinculada',
    icon: <span className="text-xs font-black text-emerald-600">R$</span>,
    valueOf: (p) => {
      // Receita = vendas do post + tips (mesma conta do detalhe e da tabela).
      const total = (p.revenueCents || 0) + (p.tipsCents || 0)
      return total > 0 ? total : null
    },
    format: (v) => formatBRL(v),
    higherIsBetter: true,
  },
]

const SCORE_FORMULA = 'curtidas + comentários×2 + reposts×3 + salvamentos×2'

/** Delta entre dois valores positivos (b relativo a a), em % — null sem base. */
function relativeDelta(a: number, b: number): number | null {
  if (a <= 0) return null
  return Math.round(((b - a) / a) * 100)
}

export function ComparePostsDialog({
  postA,
  postB,
  open,
  onOpenChange,
  periodLabel,
  onSelectAnother,
  availablePosts,
}: {
  postA: CreatorPostPerformanceItem | null
  postB: CreatorPostPerformanceItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Rótulo do período do relatório (ex.: "Últimos 30 dias"). */
  periodLabel?: string
  /** Troca um dos lados da comparação por outro post do período. */
  onSelectAnother?: (side: 'a' | 'b') => void
  /** Total de posts comparáveis no período (para o estado vazio). */
  availablePosts?: number
}) {
  const rows = useMemo(
    () =>
      postA && postB
        ? METRICS.map((m) => {
            const va = m.valueOf(postA)
            const vb = m.valueOf(postB)
            let winner: 'a' | 'b' | 'tie' | null = null
            if (va !== null && vb !== null) {
              if (va > vb) winner = 'a'
              else if (vb > va) winner = 'b'
              else winner = 'tie'
            }
            const delta = va !== null && vb !== null ? relativeDelta(va, vb) : null
            return { spec: m, va, vb, winner, delta }
          })
        : [],
    [postA, postB],
  )

  const scoreA = postA ? postEngagementScoreOf(postA) : null
  const scoreB = postB ? postEngagementScoreOf(postB) : null
  const overall =
    scoreA !== null && scoreB !== null
      ? scoreA > scoreB
        ? 'a'
        : scoreB > scoreA
          ? 'b'
          : 'tie'
      : null
  const ready = Boolean(postA && postB)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle className="text-base font-black flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#4d0cff]" aria-hidden />
            Comparar posts
          </DialogTitle>
          <DialogDescription className="text-xs">
            Comparação lado a lado no período{periodLabel ? ` (${periodLabel})` : ''} — o vencedor
            de cada métrica fica destacado. Score = {SCORE_FORMULA}.
          </DialogDescription>
        </DialogHeader>

        {!ready ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 py-10 text-center px-4">
            <Scale className="h-6 w-6 mx-auto text-zinc-400 mb-2" aria-hidden />
            <p className="text-sm font-semibold text-zinc-700">Escolha dois posts para comparar</p>
            <p className="text-xs text-zinc-500 mt-1">
              {typeof availablePosts === 'number'
                ? availablePosts >= 2
                  ? 'Use o modo "Comparar" na tabela e marque 2 posts.'
                  : `Só ${availablePosts} post${availablePosts === 1 ? '' : 's'} neste período — a comparação precisa de 2.`
                : 'Use o modo "Comparar" na tabela e marque 2 posts deste período.'}
            </p>
          </div>
        ) : (
          <>
            {/* Cabeçalho: os dois posts lado a lado */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
              {[postA, postB].map((p, i) => {
                const side = i === 0 ? 'a' : 'b'
                const isWinner = overall === side
                return (
                  <div
                    key={`${side}-${p.id}`}
                    className={`rounded-xl border p-3 min-w-0 ${
                      isWinner
                        ? 'border-violet-300 bg-violet-50/60'
                        : 'border-zinc-200 bg-zinc-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {side === 'a' ? 'Post A' : 'Post B'}
                      </Badge>
                      {isWinner && (
                        <Badge className="text-[9px] bg-violet-600 hover:bg-violet-600 gap-1">
                          <Trophy className="h-2.5 w-2.5" aria-hidden /> maior score
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs font-bold text-zinc-900 line-clamp-2" title={p.title}>
                      {p.isPaid && (
                        <Lock className="inline h-3 w-3 mr-1 text-amber-500" aria-hidden />
                      )}
                      {p.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-1 flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" aria-hidden />
                      {p.created
                        ? new Date(p.created).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'data não registrada'}
                    </p>
                    <div className="mt-2 flex items-center gap-1.5 text-violet-700">
                      <Zap className="h-3.5 w-3.5" aria-hidden />
                      <span className="text-sm font-black">
                        {fmtInt(side === 'a' ? (scoreA ?? 0) : (scoreB ?? 0))}
                      </span>
                      <span className="text-[10px] text-zinc-400">score</span>
                    </div>
                    {onSelectAnother && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 h-6 text-[10px] text-zinc-500"
                        onClick={() => onSelectAnother(side)}
                      >
                        Trocar
                      </Button>
                    )}
                  </div>
                )
              })}
              <div className="flex items-center justify-center">
                <span className="rounded-full border border-zinc-200 bg-white px-2 py-1 text-[10px] font-bold text-zinc-500">
                  VS
                </span>
              </div>
            </div>

            {/* Métricas lado a lado, com delta e vencedor */}
            <div className="rounded-xl border border-zinc-200 divide-y divide-zinc-100">
              {rows.map(({ spec, va, vb, winner, delta }) => (
                <div
                  key={spec.key}
                  className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2"
                  title={
                    spec.key === 'revenue'
                      ? 'Receita do post (vendas + tips). "—" quando o post não gerou receita.'
                      : 'Score = curtidas + comentários×2 + reposts×3 + salvamentos×2'
                  }
                >
                  {/* Valor do post A */}
                  <div
                    className={`text-sm font-black flex items-center gap-1 min-w-0 ${
                      winner === 'a'
                        ? 'text-violet-700'
                        : winner === 'b'
                          ? 'text-zinc-400'
                          : 'text-zinc-900'
                    }`}
                  >
                    {winner === 'a' && (
                      <Trophy className="h-3 w-3 shrink-0 text-violet-500" aria-hidden />
                    )}
                    <span className="truncate">{va !== null ? spec.format(va) : '—'}</span>
                  </div>

                  {/* Rótulo + delta */}
                  <div className="text-center min-w-[110px]">
                    <div className="flex items-center justify-center gap-1 text-[10px] font-medium text-zinc-500">
                      {spec.icon}
                      {spec.label}
                    </div>
                    {delta !== null ? (
                      <div
                        className={`text-[10px] font-bold flex items-center justify-center gap-0.5 ${
                          delta > 0
                            ? 'text-emerald-600'
                            : delta < 0
                              ? 'text-rose-600'
                              : 'text-zinc-400'
                        }`}
                      >
                        {delta > 0 ? (
                          <ArrowUp className="h-2.5 w-2.5" aria-hidden />
                        ) : delta < 0 ? (
                          <ArrowDown className="h-2.5 w-2.5" aria-hidden />
                        ) : (
                          <Minus className="h-2.5 w-2.5" aria-hidden />
                        )}
                        B vs A: {delta > 0 ? '+' : ''}
                        {delta}%
                      </div>
                    ) : (
                      <div className="text-[10px] text-zinc-400">B vs A: —</div>
                    )}
                  </div>

                  {/* Valor do post B */}
                  <div
                    className={`text-sm font-black flex items-center justify-end gap-1 min-w-0 ${
                      winner === 'b'
                        ? 'text-violet-700'
                        : winner === 'a'
                          ? 'text-zinc-400'
                          : 'text-zinc-900'
                    }`}
                  >
                    <span className="truncate text-right">
                      {vb !== null ? spec.format(vb) : '—'}
                    </span>
                    {winner === 'b' && (
                      <Trophy className="h-3 w-3 shrink-0 text-violet-500" aria-hidden />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {rows.some((r) => r.va === null || r.vb === null) && (
              <p className="text-[10px] text-zinc-400 flex items-center gap-1">
                <ArrowRight className="h-3 w-3" aria-hidden />
                "—" = o post não tem esse dado registrado (nada inventado).
              </p>
            )}
          </>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ComparePostsDialog
