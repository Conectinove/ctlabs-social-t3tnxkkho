import { useEffect, useState } from 'react'
import { Crown, Heart, HandCoins, Users, Trophy, Sparkles, Loader2 } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { formatBRL } from '@/lib/monetization'
import {
  getTotalReceivedCents,
  getSupportersLeaderboard,
  SupporterLeaderboardItem,
} from '@/services/tips'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Badge } from '@/components/ui/badge'

interface CreatorStatsProps {
  userId: string
  showSupportersPanel?: boolean
}

export default function CreatorStats({ userId, showSupportersPanel = true }: CreatorStatsProps) {
  const [likes, setLikes] = useState<number | null>(null)
  const [tipsCents, setTipsCents] = useState<number | null>(null)
  const [supporters, setSupporters] = useState<SupporterLeaderboardItem[]>([])
  const [loadingSupporters, setLoadingSupporters] = useState(true)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [posts, tips, leaderboard] = await Promise.all([
          pb.collection('posts').getFullList({
            filter: `author = '${userId}'`,
            fields: 'id,likes_count',
            perPage: 200,
          }),
          getTotalReceivedCents(userId).catch(() => 0),
          getSupportersLeaderboard(userId).catch(() => []),
        ])
        if (!cancelled) {
          setLikes(posts.reduce((sum, post) => sum + (post.likes_count || 0), 0))
          setTipsCents(tips)
          setSupporters(leaderboard)
          setLoadingSupporters(false)
        }
      } catch {
        if (!cancelled) {
          setLikes(0)
          setTipsCents(0)
          setSupporters([])
          setLoadingSupporters(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [userId])

  if (likes === null || tipsCents === null) {
    return (
      <div className="grid place-items-center py-4">
        <Loader2 className="h-5 w-5 animate-spin text-[#4d0cff]" />
      </div>
    )
  }

  const top3 = supporters.slice(0, 3)

  return (
    <div className="mt-5 space-y-4">
      {/* Cards de Métricas Principais */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-500">
            <Crown className="h-3.5 w-3.5 text-[#4d0cff]" />
            Plano
          </p>
          <p className="mt-1 text-sm font-black">{formatBRL(1990)}/mês</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-500">
            <Heart className="h-3.5 w-3.5 text-[#4d0cff]" />
            Curtidas recebidas
          </p>
          <p className="mt-1 text-xl font-black">{likes}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-zinc-500">
            <HandCoins className="h-3.5 w-3.5 text-[#4d0cff]" />
            Gorjetas recebidas
          </p>
          <p className="mt-1 text-sm font-black">
            {formatBRL(tipsCents)}
            <span className="ml-1 text-[10px] font-semibold text-zinc-400">(simulado)</span>
          </p>
        </div>
      </div>

      {/* Painel de Apoiadores (Top Apoiadores & Total Acumulado) */}
      {showSupportersPanel && (
        <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/60 to-white p-4 shadow-xs dark:border-violet-950 dark:from-violet-950/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/70 pb-3">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#4d0cff]/10 text-[#4d0cff]">
                <Trophy className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs font-black uppercase tracking-wide text-foreground">
                  Apoiadores em Destaque
                </h4>
                <p className="text-[11px] text-muted-foreground">
                  Quem mais enviou gorjetas para apoiar seu conteúdo
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Badge
                variant="outline"
                className="border-violet-200 text-[#4d0cff] font-bold text-[11px]"
              >
                <Users className="mr-1 h-3 w-3" />
                {supporters.length} {supporters.length === 1 ? 'apoiador' : 'apoiadores'}
              </Badge>
              <Badge className="bg-[#4d0cff] text-white font-bold text-[11px]">
                Total: {formatBRL(tipsCents)}
              </Badge>
            </div>
          </div>

          {loadingSupporters ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              <Loader2 className="mx-auto h-4 w-4 animate-spin text-[#4d0cff]" />
              <p className="mt-1">Carregando ranking de apoiadores...</p>
            </div>
          ) : supporters.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground space-y-1">
              <Sparkles className="mx-auto h-5 w-5 text-amber-400" />
              <p className="font-bold text-foreground">Nenhuma gorjeta recebida ainda</p>
              <p>
                Quando membros enviarem gorjetas para seus posts, seus maiores apoiadores aparecerão
                aqui.
              </p>
            </div>
          ) : (
            <div className="pt-3 space-y-3">
              {/* Destaque Top 3 */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {top3.map((sup, idx) => {
                  const medalColors =
                    idx === 0
                      ? 'border-amber-300 bg-amber-50/70 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200'
                      : idx === 1
                        ? 'border-zinc-300 bg-zinc-50/70 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800/30 dark:text-zinc-200'
                        : 'border-amber-700/30 bg-amber-900/5 text-amber-950 dark:border-amber-900 dark:bg-amber-950/10 dark:text-amber-300'

                  return (
                    <div
                      key={sup.userId}
                      className={`relative flex items-center gap-2.5 rounded-xl border p-2.5 transition ${medalColors}`}
                    >
                      <div className="relative shrink-0">
                        <ProfileAvatar
                          user={{
                            id: sup.userId,
                            name: sup.name,
                            username: '',
                            email: '',
                            avatar: sup.avatar,
                            created: '',
                            updated: '',
                          }}
                          size="sm"
                        />
                        <span
                          className={`absolute -top-1.5 -left-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black shadow-xs ${
                            idx === 0
                              ? 'bg-amber-500 text-white'
                              : idx === 1
                                ? 'bg-zinc-400 text-white'
                                : 'bg-amber-800 text-white'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-black leading-tight">{sup.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {sup.tipsCount} {sup.tipsCount === 1 ? 'gorjeta' : 'gorjetas'}
                        </p>
                        <p className="text-[11px] font-black text-[#4d0cff] dark:text-violet-400">
                          {formatBRL(sup.totalAmountCents)}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Lista dos demais apoiadores se houver mais de 3 */}
              {supporters.length > 3 && (
                <div className="divide-y divide-border/60 pt-2 border-t border-border/60">
                  {supporters.slice(3, 10).map((sup, idx) => (
                    <div
                      key={sup.userId}
                      className="flex items-center justify-between py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-bold text-muted-foreground w-4 text-center">
                          #{idx + 4}
                        </span>
                        <ProfileAvatar
                          user={{
                            id: sup.userId,
                            name: sup.name,
                            username: '',
                            email: '',
                            avatar: sup.avatar,
                            created: '',
                            updated: '',
                          }}
                          size="sm"
                        />
                        <span className="font-bold truncate max-w-[150px]">{sup.name}</span>
                        <span className="text-[10px] text-muted-foreground">
                          ({sup.tipsCount} {sup.tipsCount === 1 ? 'gorjeta' : 'gorjetas'})
                        </span>
                      </div>
                      <span className="font-bold text-[#4d0cff]">
                        {formatBRL(sup.totalAmountCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
