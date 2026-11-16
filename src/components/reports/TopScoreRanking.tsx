import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Trophy, Heart, MessageCircle, Repeat, Bookmark } from 'lucide-react'
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'

/**
 * Ranking dos 5 posts com melhor score de engajamento
 * (curtidas + comentários×2 + reposts×3 + salvamentos×2 — fórmula do portal).
 * Clicável: leva à publicação (/post/:id). Menos de 1 post: estado honesto "—".
 */
export function TopScoreRanking({ posts }: { posts: CreatorPostPerformanceItem[] }) {
  const navigate = useNavigate()

  const top = useMemo(() => {
    return posts
      .map((p) => ({ post: p, score: postEngagementScoreOf(p) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
  }, [posts])

  const MEDALS = ['🥇', '🥈', '🥉', '4º', '5º']

  return (
    <Card className="border-amber-200 bg-gradient-to-br from-amber-500/5 via-amber-500/10 to-transparent shadow-xs">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-600" />
              Ranking por score de engajamento
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Top 5 posts pelo score do portal (curtidas + comentários×2 + reposts×3 +
              salvamentos×2) — clique para abrir a publicação
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-[11px] shrink-0 border-amber-300 text-amber-800">
            {posts.length > 0 ? `Top ${top.length}` : '—'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-2">
        {top.length === 0 ? (
          <p className="text-xs text-zinc-500 py-6 text-center">—</p>
        ) : (
          <ol className="space-y-2">
            {top.map(({ post, score }, idx) => (
              <li key={post.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/post/${post.id}`)}
                  className="w-full flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-2.5 text-left transition-colors hover:border-amber-400 hover:bg-amber-50/60"
                  aria-label={`Abrir publicação: ${post.title || 'sem título'}`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-black ${
                      idx === 0
                        ? 'bg-amber-400 text-amber-950'
                        : idx === 1
                          ? 'bg-zinc-300 text-zinc-800'
                          : idx === 2
                            ? 'bg-orange-200 text-orange-900'
                            : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    {MEDALS[idx]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-zinc-900 line-clamp-1">
                      {post.title || 'Publicação sem título'}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2.5 text-[10px] text-zinc-500">
                      <span className="flex items-center gap-0.5 text-rose-600">
                        <Heart className="w-3 h-3" aria-hidden /> {post.likes}
                      </span>
                      <span className="flex items-center gap-0.5 text-blue-600">
                        <MessageCircle className="w-3 h-3" aria-hidden /> {post.comments}
                      </span>
                      <span className="flex items-center gap-0.5 text-emerald-600">
                        <Repeat className="w-3 h-3" aria-hidden /> {post.reposts || 0}
                      </span>
                      <span className="flex items-center gap-0.5 text-amber-600">
                        <Bookmark className="w-3 h-3" aria-hidden /> {post.bookmarks || 0}
                      </span>
                      <span className="text-zinc-400">
                        {post.created ? new Date(post.created).toLocaleDateString('pt-BR') : '—'}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-violet-50 px-2 py-1 text-[11px] font-black text-violet-700 border border-violet-200">
                    score {score}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

export default TopScoreRanking
