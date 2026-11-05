import { useEffect, useState } from 'react'
import { Crown, Loader2, Heart, HandCoins } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { formatBRL } from '@/lib/monetization'
import { getTotalReceivedCents } from '@/services/tips'

/** Estatísticas simples do criador: curtidas recebidas nos posts dele. */
export default function CreatorStats({ userId }: { userId: string }) {
  const [likes, setLikes] = useState<number | null>(null)
  const [tipsCents, setTipsCents] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [posts, tips] = await Promise.all([
          pb.collection('posts').getFullList({
            filter: `author = '${userId}'`,
            fields: 'id,likes_count',
            perPage: 200,
          }),
          getTotalReceivedCents(userId).catch(() => 0),
        ])
        if (!cancelled) {
          setLikes(posts.reduce((sum, post) => sum + (post.likes_count || 0), 0))
          setTipsCents(tips)
        }
      } catch {
        if (!cancelled) {
          setLikes(0)
          setTipsCents(0)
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

  return (
    <div className="mt-5 grid grid-cols-3 gap-3">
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
  )
}
