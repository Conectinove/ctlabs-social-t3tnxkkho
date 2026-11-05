import { useEffect, useState } from 'react'
import { BarChart3, Check } from 'lucide-react'
import { Post } from '@/types'
import { votePoll } from '@/services/polls'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { pollOptionImageUrl } from '@/lib/media'
import { cn } from '@/lib/utils'

interface PollData {
  results: Record<number, number>
  myVote: number | null
}

const COLORS = ['bg-[#4d0cff]', 'bg-[#ff2449]', 'bg-emerald-500', 'bg-amber-500']

export default function PollCard({
  post,
  poll,
  onVoted,
}: {
  post: Post
  poll: PollData
  onVoted?: (id: string, data: PollData) => void
}) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [results, setResults] = useState<Record<number, number>>(poll.results)
  const [myVote, setMyVote] = useState<number | null>(poll.myVote)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setResults(poll.results)
    setMyVote(poll.myVote)
  }, [poll.results, poll.myVote])

  const options = (post.poll_options || []).filter(Boolean).slice(0, 4)
  const total = options.reduce((sum, _, i) => sum + (results[i] || 0), 0)

  const vote = async (option: number) => {
    if (myVote !== null || loading) return
    if (!user) {
      openAuth('login')
      return
    }
    setLoading(true)
    try {
      const next = { ...results, [option]: (results[option] || 0) + 1 }
      setResults(next)
      setMyVote(option)
      await votePoll(post.id, option)
      onVoted?.(post.id, { results: next, myVote: option })
      toast({ title: 'Voto registrado!' })
    } catch {
      setResults(results)
      setMyVote(myVote)
      toast({ title: 'Não foi possível votar', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
      <p className="flex items-center gap-2 text-[13px] font-black text-zinc-700">
        <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
        {post.poll_question}
      </p>
      <div className="mt-3 space-y-2">
        {options.map((option, index) => {
          const count = results[index] || 0
          const percent = total ? Math.round((count / total) * 100) : 0
          const voted = myVote === index
          const imageUrl = pollOptionImageUrl(post, index)
          return (
            <button
              key={index}
              type="button"
              disabled={myVote !== null || loading}
              onClick={() => vote(index)}
              className={cn(
                'relative block w-full overflow-hidden rounded-xl border p-2.5 text-left text-sm font-semibold transition',
                myVote === null
                  ? 'border-zinc-200 bg-white hover:border-[#4d0cff]/50 hover:bg-violet-50'
                  : 'cursor-default border-zinc-200 bg-white',
                voted && 'border-[#4d0cff] ring-1 ring-[#4d0cff]',
              )}
            >
              {myVote !== null && (
                <span
                  className={cn('absolute inset-y-0 left-0 transition-all', COLORS[index % 4])}
                  style={{ width: `${percent}%`, opacity: 0.14 }}
                />
              )}
              <span className="relative flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2.5">
                  {imageUrl && (
                    <img
                      src={imageUrl}
                      alt={option}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover shadow-sm"
                    />
                  )}
                  <span className="flex items-center gap-1.5 truncate">
                    {voted && <Check className="h-3.5 w-3.5 shrink-0 text-[#4d0cff]" />}
                    <span className="truncate">{option}</span>
                  </span>
                </span>
                {myVote !== null && (
                  <span className="shrink-0 text-xs font-black text-zinc-500">
                    {percent}% · {count}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] text-zinc-400">
        {total} {total === 1 ? 'voto' : 'votos'}
        {myVote === null ? ' · toque em uma opção para votar' : ' · você já votou'}
      </p>
    </div>
  )
}
