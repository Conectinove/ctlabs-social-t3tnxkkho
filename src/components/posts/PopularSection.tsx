import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Flame } from 'lucide-react'
import { getPopularPosts, popularScoreLabel, PopularPost } from '@/services/popularPosts'
import { cn } from '@/lib/utils'

/**
 * Seção "Populares" do feed: top 5 posts mais engajados da quinzena
 * (serviço popularPosts). Carrega só quando a aba Para Você está ativa
 * (montada condicionalmente pelo Index). Estado vazio: não renderiza nada.
 */
export default function PopularSection({ className }: { className?: string }) {
  const navigate = useNavigate()
  const [popular, setPopular] = useState<PopularPost[] | null>(null)

  useEffect(() => {
    let cancelled = false
    getPopularPosts(5)
      .then((items) => {
        if (!cancelled) setPopular(items)
      })
      .catch(() => {
        // falha silenciosa e honesta: sem a seção
        if (!cancelled) setPopular([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Estado vazio ou ainda carregando: não renderiza a seção.
  if (!popular || popular.length === 0) return null

  return (
    <section
      aria-label="Publicações populares da quinzena"
      className={cn(
        'border-b border-zinc-200/80 bg-gradient-to-br from-orange-50/60 via-white to-violet-50/40 px-4 py-4 sm:px-6',
        className,
      )}
    >
      <h2 className="mb-3 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#4d0cff]">
        <Flame className="h-3.5 w-3.5 text-[#ff8a00]" />
        Populares
      </h2>
      <p className="mb-3 text-[11px] text-zinc-500">
        Posts com mais engajamento dos últimos 14 dias
      </p>
      <ol className="space-y-1.5">
        {popular.map((entry, index) => {
          const post = entry.post
          const authorName = post.expand?.author?.name || 'Autor desconhecido'
          const excerpt = (post.content || post.title || '').trim().slice(0, 90)
          return (
            <li key={post.id}>
              <button
                type="button"
                onClick={() => navigate(`/post/${post.id}`)}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-transparent bg-white/80 px-3 py-2 text-left transition hover:border-[#4d0cff]/30 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff] focus-visible:ring-offset-1"
              >
                <span
                  className={cn(
                    'grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-black',
                    index === 0 ? 'bg-[#ff8a00] text-white' : 'bg-zinc-100 text-zinc-500',
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-zinc-900">
                    {authorName}
                    {excerpt ? (
                      <span className="font-normal text-zinc-600"> — {excerpt}</span>
                    ) : null}
                  </span>
                  <span className="block text-[10px] font-semibold text-[#ff8a00]">
                    {popularScoreLabel(entry.score)}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
