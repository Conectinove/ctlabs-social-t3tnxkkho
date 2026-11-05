import { useEffect, useState } from 'react'
import { Crown, Loader2, Heart } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { formatBRL } from '@/lib/monetization'

/** Estatísticas simples do criador: curtidas recebidas nos posts dele. */
export default function CreatorStats({ userId }: { userId: string }) {
  const [likes, setLikes] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const posts = await pb.collection('posts').getFullList({
          filter: `author = '${userId}'`,
          fields: 'id,likes_count',
          perPage: 200,
        })
        if (!cancelled) {
          setLikes(posts.reduce((sum, post) => sum + (post.likes_count || 0), 0))
        }
      } catch {
        if (!cancelled) setLikes(0)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [userId])

  if (likes === null) {
    return (
      <div className="grid place-items-center py-4">
        <Loader2 className="h-5 w-5 animate-spin text-[#4d0cff]" />
      </div>
    )
  }

  return (
    <div className="mt-5 grid grid-cols-2 gap-3">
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
    </div>
  )
}
