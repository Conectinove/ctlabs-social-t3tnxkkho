import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ImagePlus,
  Loader2,
  Radio,
  Sparkles,
  UsersRound,
  Video,
  Hash,
  Flame,
  Compass,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Post, User as UserType, Community } from '@/types'
import { getPosts, withPollData } from '@/services/posts'
import { getRecommendedPosts } from '@/services/recommendationPosts'
import { withNetworkRetry } from '@/lib/networkRetry'
import { Button } from '@/components/ui/button'
import { WifiOff, RotateCcw, Plus } from 'lucide-react'
import {
  getRecommendationContext,
  getRecommendationReason,
  RecommendationContext,
} from '@/services/recommendation'
import { getSmartCreatorSuggestions, CreatorSuggestion } from '@/services/creatorSuggestions'
import { getCommunities } from '@/services/communities'
import CommunityOnboardingCard from '@/components/CommunityOnboardingCard'
import { getUsers, toggleFollow, getFollowingIds } from '@/services/users'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import ProfileAvatar from '@/components/ProfileAvatar'
import PostCard from '@/components/PostCard'
import CreatePostDialog from '@/components/CreatePostDialog'
import PostSuggestionsPanel from '@/components/posts/PostSuggestionsPanel'
import PopularSection from '@/components/posts/PopularSection'
import EmptyState from '@/components/EmptyState'
import { Badge } from '@/components/ui/badge'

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
  const [trendingCommunities, setTrendingCommunities] = useState<Community[]>([])
  const [trendingTags, setTrendingTags] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [composeOpen, setComposeOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<Post | null>(null)
  // Pré-preenchimento vindo do painel ✨ "Usar ideia" (dashboard): texto pronto
  const [prefillText, setPrefillText] = useState<string | null>(null)
  // Feed incremental: começa com 10 cards e cresce de 8 em 8 via "Carregar mais"
  const [visibleCount, setVisibleCount] = useState(10)
  const [recContext, setRecContext] = useState<RecommendationContext>({
    followingIds: [],
    joinedCommunityIds: [],
    interactedAuthorIds: [],
    interactedTags: [],
  })
  const [similarCreators, setSimilarCreators] = useState<CreatorSuggestion[]>([])
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const navigate = useNavigate()

  // Feed "Para Você": recomendação por afinidade com fallback explícito —
  // se getRecommendedPosts falhar ou voltar vazio, cai no feed cronológico
  // getPosts em vez de deixar a aba vazia.
  const loadFeedWithFallback = async (): Promise<Post[]> => {
    try {
      const recommended = await getRecommendedPosts()
      if (recommended.length > 0) return recommended
    } catch {
      // recomendação indisponível — segue para o cronológico
    }
    return getPosts({ perPage: 30 }).catch(() => [] as Post[])
  }

  const load = async () => {
    setLoading(true)
    setNetworkError(null)
    try {
      // Carregamento com resiliência: retry automático em falhas transitórias de rede
      const [items, following, suggested, comms, rContext, smartSuggs] = await withNetworkRetry(
        async () => {
          return await Promise.all([
            loadFeedWithFallback(),
            user ? getFollowingIds(user.id).catch(() => [] as string[]) : Promise.resolve([]),
            getUsers({ limit: 6 }).catch(() => [] as UserType[]),
            getCommunities(4).catch(() => [] as Community[]),
            getRecommendationContext(user?.id).catch(() => ({
              followingIds: [],
              joinedCommunityIds: [],
              interactedAuthorIds: [],
              interactedTags: [],
            })),
            getSmartCreatorSuggestions(user?.id, 3).catch(() => [] as CreatorSuggestion[]),
          ])
        },
        {
          retries: 2,
          delayMs: 400,
          onRetry: () => {
            setRetrying(true)
          },
        },
      )
      setRecContext(rContext)
      setSimilarCreators(smartSuggs)
      const pollMap = await withPollData(items, user?.id)
      setPosts(
        items.map((post) => {
          const data = pollMap.get(post.id)
          if (!data) return post
          return { ...post, pollResults: data.results, myVote: data.myVote }
        }),
      )
      setFollowingIds(following)
      setVisibleCount(10)
      setSuggestedUsers(
        suggested.filter((u) => u.id !== user?.id && !following.includes(u.id)).slice(0, 4),
      )
      setTrendingCommunities(comms)

      // Extrair hashtags em alta das postagens carregadas ou padrões do portal
      const tagSet = new Set<string>()
      items.forEach((p: { content?: string }) => {
        const contentStr: string = p.content || ''
        const matches: RegExpMatchArray | null = contentStr.match(/#[\w\u00C0-\u017F]+/g)
        if (matches) {
          matches.forEach((t: string) => tagSet.add(t.replace('#', '')))
        }
      })
      const defaultTags = [
        'streaming',
        'games',
        'comunidade',
        'design',
        'vip',
        'lives',
        'criadores',
      ]
      defaultTags.forEach((t) => tagSet.add(t))
      setTrendingTags(Array.from(tagSet).slice(0, 8))
    } catch (err: unknown) {
      setNetworkError('Instabilidade ao conectar com o Ctlabs. Verifique sua conexão à internet.')
    } finally {
      setLoading(false)
      setRetrying(false)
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

  // Lote atual do feed — render incremental só do recorte visível.
  const feedBatch = useMemo(() => visiblePosts.slice(0, visibleCount), [visiblePosts, visibleCount])

  // Contexto REAL para a IA de ideias: só os posts do próprio usuário logado,
  // com tema e engajamento (memoizado — não recalcula a cada render).
  const userPostsForIdeas = useMemo(
    () =>
      user
        ? visiblePosts
            .filter((p) => p.author === user.id)
            .slice(0, 20)
            .map((p) => ({
              content: p.content,
              likes_count: p.likes_count,
              comments_count: p.comments_count,
            }))
        : [],
    [visiblePosts, user],
  )
  const hasMorePosts = visibleCount < visiblePosts.length
  const loadMorePosts = useCallback(() => {
    setVisibleCount((c) => c + 8)
  }, [])

  const openComposer = () => (user ? setComposeOpen(true) : openAuth('login'))
  // Callbacks estáveis: junto do React.memo no PostCard, evitam que o feed
  // inteiro re-renderize a cada interação em um único card.
  const openEditPost = useCallback(
    (post: Post) => {
      if (!user) {
        openAuth('login')
        return
      }
      setEditingPost(post)
      setComposeOpen(true)
    },
    [user, openAuth],
  )
  const updatePost = useCallback(
    (id: string, patch: Partial<Post> & { is_hidden_by_block?: boolean }) => {
      if (patch.is_hidden_by_block) {
        setPosts((prev) => prev.filter((p) => p.id !== id))
        return
      }
      setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
    },
    [],
  )

  const handleFollowChange = useCallback((authorId: string, isFollowing: boolean) => {
    setFollowingIds((prev) =>
      isFollowing
        ? prev.includes(authorId)
          ? prev
          : [...prev, authorId]
        : prev.filter((id) => id !== authorId),
    )
  }, [])

  // Razão de recomendação por post — memoizada para não recalcular a cada render.
  const recommendationReasons = useMemo(
    () =>
      activeTab === 'for-you'
        ? new Map(visiblePosts.map((post) => [post.id, getRecommendationReason(post, recContext)]))
        : null,
    [activeTab, visiblePosts, recContext],
  )

  const onMutedTopic = useCallback(() => load(), [])

  useEffect(() => {
    const handleGlobalFollow = (e: Event) => {
      const customEvent = e as CustomEvent<{ userId: string; following: boolean }>
      if (customEvent.detail) {
        handleFollowChange(customEvent.detail.userId, customEvent.detail.following)
      }
    }
    window.addEventListener('ctlabs:follow-change', handleGlobalFollow)
    return () => window.removeEventListener('ctlabs:follow-change', handleGlobalFollow)
  }, [])

  useEffect(() => {
    const handleGlobalAuthorHidden = (e: Event) => {
      const customEvent = e as CustomEvent<{ authorId: string }>
      if (customEvent.detail?.authorId) {
        const aId = customEvent.detail.authorId
        setPosts((prev) =>
          prev.filter((p) => p.author !== aId && p.expand?.repost_of?.author !== aId),
        )
      }
    }
    const handleGlobalAuthorUnhidden = () => {
      load()
    }
    window.addEventListener('ctlabs:author-hidden', handleGlobalAuthorHidden)
    window.addEventListener('ctlabs:author-unhidden', handleGlobalAuthorUnhidden)
    return () => {
      window.removeEventListener('ctlabs:author-hidden', handleGlobalAuthorHidden)
      window.removeEventListener('ctlabs:author-unhidden', handleGlobalAuthorUnhidden)
    }
  }, [])

  return (
    <div className="relative mx-auto w-full max-w-[660px] border-x border-zinc-200/80 bg-white">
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

      {/* ✨ Sugerir posts com IA — canal real (OpenAI conectada), com "Usar
          ideia" que abre o criador pré-preenchido. Só quando logado. */}
      {activeTab === 'for-you' && user && (
        <PostSuggestionsPanel
          recentPosts={userPostsForIdeas}
          onUseIdea={(text) => {
            setPrefillText(text)
            setEditingPost(null)
            setComposeOpen(true)
          }}
        />
      )}

      {/* Seção Populares: top 5 da quinzena (lazy — só monta na aba Para Você).
          Estado vazio/sem engajamento suficiente: o componente não renderiza. */}
      {activeTab === 'for-you' && !loading && <PopularSection />}

      {/* Carrossel de Temas & Hashtags em Alta */}
      {activeTab === 'for-you' && trendingTags.length > 0 && (
        <div className="border-b border-zinc-200/80 bg-zinc-50/50 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            <span className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-[#4d0cff] shrink-0">
              <Flame className="h-3.5 w-3.5 text-[#ff8a00]" />
              Em alta:
            </span>
            {trendingTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => navigate(`/busca?q=${encodeURIComponent('#' + tag)}`)}
                className="inline-flex items-center gap-1 shrink-0 rounded-full bg-white border border-zinc-200/80 px-2.5 py-1 text-xs font-bold text-zinc-700 shadow-2xs hover:border-[#4d0cff] hover:text-[#4d0cff] hover:bg-violet-50 transition"
              >
                <Hash className="h-3 w-3 text-muted-foreground" />
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="grid min-h-[420px] place-items-center">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#4d0cff]" />
            <p className="mt-3 text-xs text-zinc-400">
              {retrying
                ? 'Reconectando ao Ctlabs Social (tentativa de rede)...'
                : 'Carregando seu feed...'}
            </p>
          </div>
        </div>
      )}
      {!loading && networkError && (
        <div className="m-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center dark:border-rose-900/50 dark:bg-rose-950/20">
          <WifiOff className="mx-auto h-8 w-8 text-rose-500 mb-2" />
          <h3 className="text-sm font-bold text-rose-950 dark:text-rose-200">
            Falha de Conexão com o Feed
          </h3>
          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{networkError}</p>
          <Button
            onClick={() => load()}
            variant="outline"
            size="sm"
            className="mt-4 rounded-full border-rose-300 text-rose-900 hover:bg-rose-100 dark:border-rose-800 dark:text-rose-100 gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Tentar novamente
          </Button>
        </div>
      )}
      {!loading &&
        !networkError &&
        feedBatch.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onMetricsChange={updatePost}
            isAuthorFollowed={followingIds.includes(post.author)}
            onFollowToggleChange={handleFollowChange}
            recommendationReason={recommendationReasons?.get(post.id) ?? null}
            onMutedTopic={onMutedTopic}
            onEdit={openEditPost}
          />
        ))}

      {/* Carregar mais — paginação incremental client-side do lote já carregado */}
      {!loading && !networkError && hasMorePosts && (
        <div className="flex justify-center border-b border-zinc-100 py-4">
          <Button
            variant="outline"
            size="sm"
            className="h-10 min-w-[44px] rounded-full font-bold gap-1.5"
            onClick={loadMorePosts}
          >
            Carregar mais posts
            <span className="text-xs font-normal text-zinc-500">
              (restam {visiblePosts.length - visibleCount})
            </span>
          </Button>
        </div>
      )}

      {/* Sugestões de "Criadores parecidos": Se você curte @X, talvez curta @Y */}
      {!loading &&
        activeTab === 'for-you' &&
        visiblePosts.length > 0 &&
        similarCreators.length > 0 && (
          <div className="border-b border-zinc-100 bg-gradient-to-br from-violet-50/40 via-white to-violet-50/20 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#4d0cff] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Criadores parecidos para você
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Perfis com temas e comunidades em comum que você ainda não segue
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {similarCreators.map((item) => {
                const isFollowing = followingIds.includes(item.user.id)
                return (
                  <div
                    key={item.user.id}
                    className="rounded-2xl border border-zinc-200/80 bg-white p-3 flex flex-col justify-between shadow-2xs hover:border-[#4d0cff]/40 transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ProfileAvatar user={item.user} size="sm" />
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/perfil/${item.user.id}`)}
                          className="truncate text-xs font-bold text-zinc-900 hover:underline block text-left w-full"
                        >
                          {item.user.name}
                        </button>
                        <p className="truncate text-[10px] text-zinc-500">@{item.user.username}</p>
                      </div>
                    </div>

                    <p className="text-[10px] text-zinc-500 mt-2 line-clamp-1 italic">
                      {item.reason}
                    </p>

                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) {
                          openAuth('login')
                          return
                        }
                        const res = await toggleFollow(item.user.id)
                        handleFollowChange(item.user.id, res.following)
                      }}
                      className={cn(
                        'mt-2.5 w-full rounded-full py-1 text-xs font-bold transition text-center',
                        isFollowing
                          ? 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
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
      {!loading && !visiblePosts.length && (
        <div className="p-4 sm:p-6 space-y-6">
          <EmptyState
            icon={activeTab === 'following' ? UsersRound : Sparkles}
            title={
              activeTab === 'following'
                ? 'Seu feed de seguidos está vazio'
                : 'Nenhuma publicação neste feed'
            }
            description={
              activeTab === 'following'
                ? 'Siga criadores para acompanhar suas postagens exclusivas e transmissões.'
                : 'Explore comunidades em alta e temas recomendados para personalizar seu feed.'
            }
          />

          {/* Seção Sugestões Para Você com comunidades em alta */}
          {trendingCommunities.length > 0 && (
            <div className="rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/50 via-white to-violet-50/30 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#4d0cff] flex items-center gap-1.5">
                  <Compass className="h-4 w-4" />
                  Sugestões para você: Comunidades em Alta
                </h3>
                <button
                  onClick={() => navigate('/comunidades')}
                  className="text-xs font-bold text-[#4d0cff] hover:underline"
                >
                  Ver todas
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {trendingCommunities.map((comm) => (
                  <button
                    key={comm.id}
                    onClick={() => navigate(`/comunidade/${comm.slug}`)}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-zinc-200 bg-white hover:border-[#4d0cff] transition text-left shadow-2xs"
                  >
                    <div className="h-10 w-10 shrink-0 rounded-lg bg-violet-100 flex items-center justify-center font-black text-[#4d0cff]">
                      {comm.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-zinc-900">{comm.name}</p>
                      <p className="truncate text-[11px] text-zinc-500">
                        {comm.members_count || 0} membros
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {suggestedUsers.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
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

      {/* FAB de nova publicação — só no mobile (≥sm já tem a barra de compor
          no topo do feed, como na referência do Club). Alvo ≥48px. */}
      <button
        type="button"
        onClick={openComposer}
        aria-label="Nova publicação"
        className="fixed bottom-20 right-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-[#4d0cff] text-white shadow-[0_6px_24px_rgba(77,12,255,.45)] transition hover:bg-[#3d00dc] active:scale-95 motion-reduce:transition-none lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff] focus-visible:ring-offset-2"
      >
        <Plus className="h-7 w-7" />
      </button>

      <CreatePostDialog
        open={composeOpen}
        initialData={
          editingPost
            ? { editPost: editingPost }
            : prefillText
              ? { content: prefillText }
              : undefined
        }
        key={prefillText ?? 'blank'}
        onOpenChange={(next) => {
          setComposeOpen(next)
          if (!next) {
            setEditingPost(null)
            setPrefillText(null)
          }
        }}
        onCreated={(post) =>
          setPosts((prev) => {
            const exists = prev.some((p) => p.id === post.id)
            return exists ? prev.map((p) => (p.id === post.id ? post : p)) : [post, ...prev]
          })
        }
      />
    </div>
  )
}

export default Index
