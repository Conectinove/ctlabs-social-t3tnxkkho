import { useEffect, useMemo, useState } from 'react'
import { ImagePlus, Loader2, Radio, Sparkles, UsersRound, Video } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Post } from '@/types'
import { getPosts, withPollData } from '@/services/posts'
import { getRecommendedPosts } from '@/services/recommendationPosts'
import { getFollowingIds } from '@/services/users'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import ProfileAvatar from '@/components/ProfileAvatar'
import PostCard from '@/components/PostCard'
import CreatePostDialog from '@/components/CreatePostDialog'
import EmptyState from '@/components/EmptyState'

const tabs = [
  { id: 'for-you', label: 'Para Você' },
  { id: 'following', label: 'Seguindo' },
  { id: 'communities', label: 'Comunidades' },
] as const

type Tab = (typeof tabs)[number]['id']

const Index = () => {
  const [activeTab, setActiveTab] = useState<Tab>('for-you')
  const [posts, setPosts] = useState<Post[]>([])
  const [followingIds, setFollowingIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [composeOpen, setComposeOpen] = useState(false)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()

  const load = async () => {
    setLoading(true)
    try {
      const [items, following] = await Promise.all([
        getRecommendedPosts(),
        user ? getFollowingIds(user.id) : Promise.resolve([]),
      ])
      const pollMap = await withPollData(items, user?.id)
      setPosts(
        items.map((post) => {
          const data = pollMap.get(post.id)
          if (!data) return post
          return { ...post, pollResults: data.results, myVote: data.myVote }
        }),
      )
      setFollowingIds(following)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [user?.id])
  useEffect(() => {
    const open = () => (user ? setComposeOpen(true) : openAuth('login'))
    window.addEventListener('ctlabs:compose', open)
    return () => window.removeEventListener('ctlabs:compose', open)
  }, [user, openAuth])

  const visiblePosts = useMemo(() => {
    if (activeTab === 'following') return posts.filter((post) => followingIds.includes(post.author))
    if (activeTab === 'communities') return posts.filter((post) => Boolean(post.community))
    return posts
  }, [activeTab, posts, followingIds])

  const openComposer = () => (user ? setComposeOpen(true) : openAuth('login'))
  const updatePost = (id: string, patch: Partial<Post> & { is_hidden_by_block?: boolean }) => {
    if (patch.is_hidden_by_block) {
      setPosts((prev) => prev.filter((p) => p.id !== id))
      return
    }
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  return (
    <div className="mx-auto w-full max-w-[660px] border-x border-zinc-200/80 bg-white">
      <nav className="sticky top-0 z-20 grid h-[64px] sm:h-[68px] grid-cols-3 border-b border-zinc-200 bg-white/95 px-2 backdrop-blur max-lg:top-14">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'relative flex items-center justify-center text-[15px] sm:text-[17px] font-bold tracking-tight transition-colors',
              activeTab === tab.id
                ? 'font-black text-[#4d0cff]'
                : 'text-zinc-600 hover:text-zinc-900',
            )}
          >
            <span className="py-2">{tab.label}</span>
            {activeTab === tab.id && (
              <span className="absolute inset-x-4 sm:inset-x-8 bottom-0 h-[3.5px] rounded-full bg-[#4d0cff]" />
            )}
          </button>
        ))}
      </nav>

      <button
        onClick={openComposer}
        className="flex w-full items-center gap-3 border-b border-zinc-200 px-4 py-4 text-left sm:px-6"
      >
        <ProfileAvatar user={user} size="md" />
        <span className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-zinc-200 px-4 text-sm text-zinc-400 transition hover:border-violet-300 hover:bg-violet-50">
          {user ? 'O que está acontecendo?' : 'Entre para criar uma publicação'}
        </span>
        <span className="hidden items-center gap-2 text-[#4d0cff] sm:flex">
          <ImagePlus className="h-5 w-5" />
          <Video className="h-5 w-5" />
          <Radio className="h-5 w-5" />
        </span>
      </button>

      {loading && (
        <div className="grid min-h-[420px] place-items-center">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#4d0cff]" />
            <p className="mt-3 text-xs text-zinc-400">Carregando seu feed...</p>
          </div>
        </div>
      )}
      {!loading &&
        visiblePosts.map((post) => (
          <PostCard key={post.id} post={post} onMetricsChange={updatePost} />
        ))}
      {!loading && !visiblePosts.length && (
        <EmptyState
          icon={activeTab === 'following' ? UsersRound : Sparkles}
          title={activeTab === 'following' ? 'Seu feed está esperando' : 'Nada por aqui ainda'}
          description={
            activeTab === 'following'
              ? 'Siga criadores para ver as publicações deles neste espaço.'
              : 'Quando houver novas publicações, elas aparecerão aqui.'
          }
        />
      )}

      <CreatePostDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        onCreated={(post) => setPosts((prev) => [post, ...prev])}
      />
    </div>
  )
}

export default Index
