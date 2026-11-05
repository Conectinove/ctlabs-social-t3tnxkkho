import { useEffect, useMemo, useState } from 'react'
import { ImagePlus, Loader2, Radio, Sparkles, UsersRound, Video } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Post, User as UserType } from '@/types'
import { getPosts, withPollData } from '@/services/posts'
import { getRecommendedPosts } from '@/services/recommendationPosts'
import CommunityOnboardingCard from '@/components/CommunityOnboardingCard'
import { getUsers, toggleFollow, getFollowingIds } from '@/services/users'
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
  const [suggestedUsers, setSuggestedUsers] = useState<UserType[]>([])
  const [loading, setLoading] = useState(true)
  const [composeOpen, setComposeOpen] = useState(false)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()

  const load = async () => {
    setLoading(true)
    try {
      const [items, following, suggested] = await Promise.all([
        getRecommendedPosts(),
        user ? getFollowingIds(user.id) : Promise.resolve([]),
        getUsers({ limit: 6 }).catch(() => [] as UserType[]),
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
      setSuggestedUsers(
        suggested.filter((u) => u.id !== user?.id && !following.includes(u.id)).slice(0, 4),
      )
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

  const handleFollowChange = (authorId: string, isFollowing: boolean) => {
    setFollowingIds((prev) =>
      isFollowing
        ? prev.includes(authorId)
          ? prev
          : [...prev, authorId]
        : prev.filter((id) => id !== authorId),
    )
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

      {/* Onboarding interativo para novos membros e orientação de engajamento */}
      {activeTab === 'for-you' && (
        <CommunityOnboardingCard followingCount={followingIds.length} onStartPost={openComposer} />
      )}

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
          <PostCard
            key={post.id}
            post={post}
            onMetricsChange={updatePost}
            isAuthorFollowed={followingIds.includes(post.author)}
            onFollowToggleChange={handleFollowChange}
          />
        ))}
      {!loading && !visiblePosts.length && (
        <div className="p-4 sm:p-6">
          <EmptyState
            icon={activeTab === 'following' ? UsersRound : Sparkles}
            title={
              activeTab === 'following' ? 'Seu feed de seguidos está vazio' : 'Nada por aqui ainda'
            }
            description={
              activeTab === 'following'
                ? 'Siga criadores para acompanhar suas postagens exclusivas e transmissões.'
                : 'Quando houver novas publicações, elas aparecerão aqui.'
            }
          />
          {suggestedUsers.length > 0 && (
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">
                Sugestões de quem seguir na comunidade
              </h3>
              <div className="mt-3 divide-y divide-zinc-200/70">
                {suggestedUsers.map((person) => {
                  const isFollowing = followingIds.includes(person.id)
                  return (
                    <div key={person.id} className="flex items-center justify-between py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProfileAvatar user={person} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-zinc-900">{person.name}</p>
                          <p className="truncate text-[11px] text-zinc-500">@{person.username}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) {
                            openAuth('login')
                            return
                          }
                          const res = await toggleFollow(person.id)
                          handleFollowChange(person.id, res.following)
                        }}
                        className={cn(
                          'rounded-full px-3 py-1 text-xs font-bold transition',
                          isFollowing
                            ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
                            : 'bg-[#4d0cff] text-white hover:bg-[#3d00dc]',
                        )}
                      >
                        {isFollowing ? 'Seguindo' : 'Seguir'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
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
