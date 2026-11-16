import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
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
  ExternalLink,
  Pencil,
  Lock,
  Percent,
  Reply,
  CalendarDays,
  MousePointerClick,
  Trophy,
  BarChart3,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'
import { ScoreDistribution, buildScoreDistribution, postRankInPeriod } from './scoreDistribution'

/**
 * Detalhe completo de um post da aba Desempenho: métricas individuais com a
 * fórmula do score, taxas (— onde não há dado), distribuição por faixa de
 * score do período e posição no ranking — e links "ver publicação"
 * (/post/:id) e "editar" (/post/:id?editar=1). Só dado real.
 */
export function PostPerformanceDetailDialog({
  post,
  open,
  onOpenChange,
  periodPosts,
  periodLabel,
}: {
  post: CreatorPostPerformanceItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Posts do período do relatório — base da distribuição e do ranking. */
  periodPosts?: CreatorPostPerformanceItem[]
  /** Rótulo do período exibido no ranking (ex.: "Últimos 30 dias"). */
  periodLabel?: string
}) {
  const navigate = useNavigate()

  // Distribuição por faixa de score do CONJUNTO de posts do período e posição
  // do post no ranking — mesma fonte de cálculo da aba Engajamento
  // (scoreDistribution.ts, reutilizada; nada duplicado). Sem base, "—".
  const distribution: ScoreDistribution | null = useMemo(
    () => (periodPosts && periodPosts.length > 0 ? buildScoreDistribution(periodPosts) : null),
    [periodPosts],
  )
  const rank = useMemo(
    () =>
      post && periodPosts && periodPosts.length > 0 ? postRankInPeriod(post, periodPosts) : null,
    [post, periodPosts],
  )
  const postBand = useMemo(() => {
    if (!post || !distribution) return null
    const s = postEngagementScoreOf(post)
    if (s <= distribution.t1) return 'baixo' as const
    if (s <= distribution.t2) return 'medio' as const
    return 'alto' as const
  }, [post, distribution])
  const bandLabel = { baixo: 'Baixo', medio: 'Médio', alto: 'Alto' } as const
  const bandStyle = {
    baixo: 'bg-zinc-400',
    medio: 'bg-amber-400',
    alto: 'bg-emerald-500',
  } as const

  const temporal = useMemo(() => {
    // Evolução temporal só existe com created + views (a coleção posts não
    // guarda série histórica — mostramos o dado real disponível e "—" no resto).
    if (!post?.created) return null
    return {
      date: new Date(post.created),
      label: new Date(post.created).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    }
  }, [post])

  const score = post ? postEngagementScoreOf(post) : 0

  const stats = post
    ? [
        {
          key: 'views',
          label: 'Visualizações',
          value: post.views > 0 ? post.views.toLocaleString('pt-BR') : '—',
          icon: <Eye className="w-4 h-4 text-zinc-500" aria-hidden />,
        },
        {
          key: 'likes',
          label: 'Curtidas',
          value: post.likes > 0 ? post.likes.toLocaleString('pt-BR') : '—',
          icon: <Heart className="w-4 h-4 text-rose-500" aria-hidden />,
        },
        {
          key: 'comments',
          label: 'Comentários',
          value: post.comments > 0 ? post.comments.toLocaleString('pt-BR') : '—',
          icon: <MessageCircle className="w-4 h-4 text-blue-500" aria-hidden />,
        },
        {
          key: 'reposts',
          label: 'Reposts',
          value: (post.reposts || 0) > 0 ? (post.reposts as number).toLocaleString('pt-BR') : '—',
          icon: <Repeat className="w-4 h-4 text-emerald-500" aria-hidden />,
        },
        {
          key: 'bookmarks',
          label: 'Salvamentos',
          value:
            (post.bookmarks || 0) > 0 ? (post.bookmarks as number).toLocaleString('pt-BR') : '—',
          icon: <Bookmark className="w-4 h-4 text-amber-500" aria-hidden />,
        },
        {
          key: 'engagement',
          label: 'Taxa de engajamento',
          value: `${post.engagementRatePercent}%`,
          icon: <Zap className="w-4 h-4 text-violet-600" aria-hidden />,
        },
        {
          key: 'commentRate',
          label: 'Taxa de comentários',
          value: post.commentRatePercent != null ? `${post.commentRatePercent}%` : '—',
          icon: <Percent className="w-4 h-4 text-sky-500" aria-hidden />,
        },
        {
          key: 'replyRate',
          label: 'Taxa de resposta',
          value: post.realReplyRatePercent != null ? `${post.realReplyRatePercent}%` : '—',
          icon: <Reply className="w-4 h-4 text-emerald-600" aria-hidden />,
        },
        {
          key: 'revenue',
          label: 'Receita do post',
          value:
            post.revenueCents > 0 || post.tipsCents > 0
              ? formatBRL(post.revenueCents + (post.tipsCents || 0))
              : '—',
          icon: <span className="text-sm font-black text-emerald-600">R$</span>,
        },
        {
          key: 'ctr',
          label: 'CTR',
          value: '—',
          hint: 'Sem impressões registradas na coleção de posts',
          icon: <MousePointerClick className="w-4 h-4 text-zinc-400" aria-hidden />,
        },
      ]
    : []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="text-base font-black flex items-center gap-2 pr-6">
            {post?.isPaid && <Lock className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />}
            <span className="line-clamp-2">{post?.title || 'Publicação'}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {temporal ? (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                Publicado em {temporal.label}
              </span>
            ) : (
              'Data de publicação não registrada'
            )}
            {post && (
              <span className="mt-1 block">
                Score de engajamento: <span className="font-black text-violet-700">{score}</span>{' '}
                <span className="text-zinc-400">
                  (curtidas + comentários×2 + reposts×3 + salvamentos×2)
                </span>
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        {/* Posição no ranking geral do período (só com base real) */}
        {post && rank && (
          <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 flex items-center gap-2.5">
            <Trophy className="h-4 w-4 shrink-0 text-violet-600" aria-hidden />
            <p className="text-xs text-zinc-700">
              <span className="font-black text-violet-700">
                {rank.position}º de {rank.total} post{rank.total === 1 ? '' : 's'} no período
              </span>
              {periodLabel ? ` (${periodLabel})` : ''} — ranking por score de engajamento.
            </p>
          </div>
        )}
        {post && !rank && <p className="text-xs text-zinc-400">Posição no ranking do período: —</p>}

        {post && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {stats.map((s) => (
                <div
                  key={s.key}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-2.5"
                  title={'hint' in s ? s.hint : undefined}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                    {s.icon}
                    {s.label}
                  </div>
                  <div className="mt-0.5 text-base font-black text-zinc-900">{s.value}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {post.isPaid && (
                <Badge
                  variant="secondary"
                  className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-500/20"
                >
                  Post pago ({formatBRL(post.priceCents)}) · {post.purchasesCount} venda
                  {post.purchasesCount === 1 ? '' : 's'}
                </Badge>
              )}
              {post.sharedToInstagram && (
                <Badge variant="outline" className="text-[10px] border-pink-500/40 text-pink-600">
                  Instagram
                </Badge>
              )}
            </div>

            {/* Distribuição por faixa de score do conjunto de posts do período —
                mesmo cálculo de tercis da aba Engajamento (scoreDistribution.ts). */}
            <div className="rounded-xl border border-zinc-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                  <BarChart3 className="h-3.5 w-3.5 text-violet-600" aria-hidden />
                  Distribuição por faixa de score
                </p>
                <Badge variant="outline" className="text-[10px] shrink-0">
                  {distribution ? `${distribution.total} posts` : '—'}
                </Badge>
              </div>
              {!distribution ? (
                <p className="text-[11px] text-zinc-500 py-2 text-center">
                  Posts insuficientes para calcular a distribuição (mínimo de 3 no período).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(
                    [
                      {
                        key: 'baixo',
                        label: 'Baixo',
                        list: distribution.baixo,
                        bar: 'bg-zinc-400',
                      },
                      {
                        key: 'medio',
                        label: 'Médio',
                        list: distribution.medio,
                        bar: 'bg-amber-400',
                      },
                      {
                        key: 'alto',
                        label: 'Alto',
                        list: distribution.alto,
                        bar: 'bg-emerald-500',
                      },
                    ] as const
                  ).map((bucket) => {
                    const pct = (bucket.list.length / distribution.total) * 100
                    const isThisPost = postBand === bucket.key
                    return (
                      <div key={bucket.key} className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-medium w-12 shrink-0 ${
                            isThisPost ? 'text-zinc-900 font-bold' : 'text-zinc-500'
                          }`}
                        >
                          {bucket.label}
                        </span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                          <div
                            className={`h-full rounded-full ${bucket.bar}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-zinc-400 w-14 text-right shrink-0">
                          {bucket.list.length} post{bucket.list.length === 1 ? '' : 's'}
                        </span>
                        {isThisPost && (
                          <Badge
                            variant="outline"
                            className="text-[9px] shrink-0 border-violet-400 text-violet-700"
                          >
                            este post
                          </Badge>
                        )}
                      </div>
                    )
                  })}
                  <p className="text-[10px] text-zinc-400">
                    Cortes por tercil: baixo ≤ {distribution.t1} · médio ≤ {distribution.t2} · acima
                    disso, alto
                  </p>
                </div>
              )}
            </div>
          </>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {post && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  onOpenChange(false)
                  navigate(`/post/${post.id}`)
                }}
                className="gap-1.5"
              >
                <ExternalLink className="h-4 w-4" aria-hidden />
                Ver publicação
              </Button>
              <Button
                onClick={() => {
                  onOpenChange(false)
                  // Edição real do portal: a página do post abre o criador em
                  // modo edição quando o visitante é o autor (?editar=1).
                  navigate(`/post/${post.id}?editar=1`)
                }}
                className="gap-1.5 bg-[#4d0cff] text-white hover:bg-[#3d00e0]"
              >
                <Pencil className="h-4 w-4" aria-hidden />
                Editar
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default PostPerformanceDetailDialog
