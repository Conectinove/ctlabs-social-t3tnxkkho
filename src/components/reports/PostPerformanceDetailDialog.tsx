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
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'

/**
 * Detalhe completo de um post da aba Desempenho: métricas individuais com a
 * fórmula do score, taxas (— onde não há dado), e links "ver publicação"
 * (/post/:id) e "editar" (/compositor?edit=:id). Só dado real.
 */
export function PostPerformanceDetailDialog({
  post,
  open,
  onOpenChange,
}: {
  post: CreatorPostPerformanceItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()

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
