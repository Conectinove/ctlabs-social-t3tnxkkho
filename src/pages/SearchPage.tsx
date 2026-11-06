import { useEffect, useMemo, useState } from 'react'
import {
  FileText,
  Filter,
  Image as ImageIcon,
  Loader2,
  Mic,
  Repeat2,
  Search,
  UsersRound,
  Video,
  Vote,
  X,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import PageHeader from '@/components/PageHeader'
import ProfileAvatar from '@/components/ProfileAvatar'
import PostCard from '@/components/PostCard'
import EmptyState from '@/components/EmptyState'
import VipBadge from '@/components/VipBadge'
import { Community, Post, User } from '@/types'
import { getUsers, toggleFollow } from '@/services/users'
import { getCommunities } from '@/services/communities'
import { getPosts, withPollData } from '@/services/posts'
import { communityImageUrl } from '@/lib/media'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

export type PostFilterType =
  | 'all'
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'poll'
  | 'article'
  | 'repost'

const TYPE_FILTERS: {
  id: PostFilterType
  label: string
  icon?: React.ComponentType<{ className?: string }>
}[] = [
  { id: 'all', label: 'Todos tipos' },
  { id: 'text', label: 'Texto', icon: FileText },
  { id: 'article', label: 'Artigos', icon: FileText },
  { id: 'image', label: 'Imagens', icon: ImageIcon },
  { id: 'video', label: 'Vídeos', icon: Video },
  { id: 'audio', label: 'Áudios', icon: Mic },
  { id: 'poll', label: 'Enquetes', icon: Vote },
  { id: 'repost', label: 'Reposts', icon: Repeat2 },
]

function getPostEffectiveType(post: Post): PostFilterType {
  if (post.repost_of) return 'repost'
  if (post.title) return 'article'
  if (post.audio) return 'audio'
  if (post.video) return 'video'
  if (post.poll_question) return 'poll'
  if (post.image || post.gif_url) return 'image'
  return 'text'
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const authorParam = searchParams.get('autor') || ''

  const [query, setQuery] = useState('')
  const [authorQuery, setAuthorQuery] = useState(authorParam)
  const [tab, setTab] = useState<'all' | 'posts' | 'audio' | 'users' | 'communities'>(
    authorParam ? 'posts' : 'all',
  )
  const [typeFilter, setTypeFilter] = useState<PostFilterType>('all')
  const [communityFilter, setCommunityFilter] = useState<string>('all')
  const [users, setUsers] = useState<User[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([])
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const handleGlobalFollow = (e: Event) => {
      const customEvent = e as CustomEvent<{ userId: string; following: boolean }>
      if (customEvent.detail) {
        setFollowingMap((prev) => ({
          ...prev,
          [customEvent.detail.userId]: customEvent.detail.following,
        }))
      }
    }
    window.addEventListener('ctlabs:follow-change', handleGlobalFollow)
    return () => window.removeEventListener('ctlabs:follow-change', handleGlobalFollow)
  }, [])
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()

  // Sincronizar parâmetro de URL autor se mudar
  useEffect(() => {
    if (authorParam && authorParam !== authorQuery) {
      setAuthorQuery(authorParam)
      setTab('posts')
    }
  }, [authorParam])

  useEffect(() => {
    Promise.all([
      getUsers({ limit: 50 }),
      getCommunities(50),
      getPosts({ perPage: 100, currentUserId: user?.id }),
    ])
      .then(async ([u, c, p]) => {
        let visibleUsers = u
        let hiddenUserIds: string[] = []
        if (user) {
          try {
            const { getMyBlockRelationshipIds } = await import('@/services/blocks')
            const { allHiddenUserIds } = await getMyBlockRelationshipIds(user.id)
            hiddenUserIds = allHiddenUserIds
            if (allHiddenUserIds.length > 0) {
              visibleUsers = u.filter((person) => !allHiddenUserIds.includes(person.id))
            }
          } catch {
            // fallback
          }
        }
        setBlockedUserIds(hiddenUserIds)
        setUsers(visibleUsers)
        setCommunities(c)
        try {
          const pollMap = await withPollData(p, user?.id)
          const enriched = p.map((item) => {
            const data = pollMap.get(item.id)
            return data ? { ...item, pollResults: data.results, myVote: data.myVote } : item
          })
          setPosts(enriched)
        } catch {
          setPosts(p)
        }
      })
      .finally(() => setLoading(false))
  }, [user?.id])

  const normalized = query.trim().toLowerCase()

  const matchedUsers = useMemo(
    () =>
      users.filter((u) => {
        if (!normalized) return true
        const text = `${u.name || ''} ${u.username || ''} ${u.bio || ''}`.toLowerCase()
        return text.includes(normalized)
      }),
    [users, normalized],
  )

  const matchedCommunities = useMemo(
    () =>
      communities.filter((c) => {
        if (!normalized) return true
        const text = `${c.name || ''} ${c.slug || ''} ${c.description || ''}`.toLowerCase()
        return text.includes(normalized)
      }),
    [communities, normalized],
  )

  const normalizedAuthor = authorQuery.trim().toLowerCase().replace(/^@/, '')

  // Posts filtrados por busca textual parcial e respeitando bloqueios
  const queryMatchedPosts = useMemo(
    () =>
      posts.filter((p) => {
        // Respeitar bloqueios existentes (autor bloqueado ou que bloqueou o usuário)
        const authorId = p.author || p.expand?.author?.id
        if (authorId && blockedUserIds.includes(authorId)) {
          return false
        }

        // Filtro por autor específico (nome ou @username)
        if (normalizedAuthor) {
          const authorName = p.expand?.author?.name?.toLowerCase() || ''
          const authorUsername = p.expand?.author?.username?.toLowerCase() || ''
          const matchAuthor =
            authorName.includes(normalizedAuthor) || authorUsername.includes(normalizedAuthor)
          if (!matchAuthor) return false
        }

        if (!normalized) return true
        const authorName = p.expand?.author?.name?.toLowerCase() || ''
        const authorUsername = p.expand?.author?.username?.toLowerCase() || ''
        const postText = (p.content || '').toLowerCase()
        const postTitle = (p.title || '').toLowerCase()
        const origAuthorName = p.expand?.repost_of?.expand?.author?.name?.toLowerCase() || ''
        const origAuthorUsername =
          p.expand?.repost_of?.expand?.author?.username?.toLowerCase() || ''
        const origText = (p.expand?.repost_of?.content || '').toLowerCase()
        const origTitle = (p.expand?.repost_of?.title || '').toLowerCase()

        return (
          postText.includes(normalized) ||
          postTitle.includes(normalized) ||
          authorName.includes(normalized) ||
          authorUsername.includes(normalized) ||
          origAuthorName.includes(normalized) ||
          origAuthorUsername.includes(normalized) ||
          origText.includes(normalized) ||
          origTitle.includes(normalized)
        )
      }),
    [posts, normalized, normalizedAuthor, blockedUserIds],
  )

  // Posts com filtros adicionais aplicados (tipo e comunidade)
  const filteredPosts = useMemo(
    () =>
      queryMatchedPosts.filter((p) => {
        if (communityFilter !== 'all' && p.community !== communityFilter) {
          return false
        }
        if (typeFilter !== 'all') {
          const eff = getPostEffectiveType(p)
          if (eff !== typeFilter) return false
        }
        return true
      }),
    [queryMatchedPosts, typeFilter, communityFilter],
  )

  // Posts de áudio dentro do escopo de filtros atuais
  const matchedAudioPosts = useMemo(
    () =>
      queryMatchedPosts.filter((p) => {
        if (communityFilter !== 'all' && p.community !== communityFilter) return false
        return Boolean(p.audio)
      }),
    [queryMatchedPosts, communityFilter],
  )

  const follow = async (person: User) => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      const r = await toggleFollow(person.id)
      setFollowingMap((prev) => ({ ...prev, [person.id]: r.following }))
      window.dispatchEvent(
        new CustomEvent('ctlabs:follow-change', {
          detail: { userId: person.id, following: r.following },
        }),
      )
      toast({
        title: r.following
          ? `Agora você segue @${person.username}`
          : 'Você deixou de seguir este perfil.',
      })
    } catch {
      toast({ title: 'Não foi possível seguir', variant: 'destructive' })
    }
  }

  const hasActiveFilters =
    typeFilter !== 'all' || communityFilter !== 'all' || Boolean(normalizedAuthor)

  const clearFilters = () => {
    setTypeFilter('all')
    setCommunityFilter('all')
    setAuthorQuery('')
    if (searchParams.has('autor')) {
      const sp = new URLSearchParams(searchParams)
      sp.delete('autor')
      setSearchParams(sp)
    }
  }

  const handleAuthorFilterChange = (val: string) => {
    setAuthorQuery(val)
    const sp = new URLSearchParams(searchParams)
    if (val.trim()) {
      sp.set('autor', val.trim())
    } else {
      sp.delete('autor')
    }
    setSearchParams(sp, { replace: true })
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200">
      <PageHeader title="Buscar" subtitle="Descubra pessoas, publicações e comunidades" />
      <div className="sticky top-[68px] z-10 border-b bg-white px-4 py-4 max-lg:top-[122px] sm:px-6">
        <div className="relative">
          <Search className="absolute left-4 top-3.5 h-5 w-5 text-zinc-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por palavras em publicações, artigos, autores ou @username..."
            className="h-12 rounded-full bg-zinc-100 pl-12 pr-10 text-sm"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-3.5 top-3.5 rounded-full p-1 text-zinc-400 hover:text-zinc-600"
              title="Limpar busca"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Abas com contadores de resultado */}
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none pb-1">
          {(
            [
              [
                'all',
                'Tudo',
                null,
                filteredPosts.length + matchedUsers.length + matchedCommunities.length,
              ],
              ['posts', 'Publicações', FileText, filteredPosts.length],
              ['audio', 'Áudios', Mic, matchedAudioPosts.length],
              ['users', 'Pessoas', null, matchedUsers.length],
              ['communities', 'Comunidades', UsersRound, matchedCommunities.length],
            ] as const
          ).map(([id, label, Icon, count]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={cn(
                'flex items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold transition',
                tab === id
                  ? 'border-[#4d0cff] bg-[#4d0cff] text-white shadow-sm'
                  : 'border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900',
              )}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
              <span>{label}</span>
              <span
                className={cn(
                  'ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-semibold',
                  tab === id ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600',
                )}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        {/* Barra de filtros contextuais de publicações (tipo e comunidade) */}
        {(tab === 'all' || tab === 'posts') && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
            <span className="flex items-center gap-1 font-bold text-zinc-500">
              <Filter className="h-3.5 w-3.5" /> Filtros:
            </span>

            {/* Filtro por tipo */}
            <select
              aria-label="Filtrar por tipo"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as PostFilterType)}
              className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none hover:bg-zinc-100 focus:border-[#4d0cff]"
            >
              {TYPE_FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  Tipo: {f.label}
                </option>
              ))}
            </select>

            {/* Filtro por comunidade */}
            <select
              aria-label="Filtrar por comunidade"
              value={communityFilter}
              onChange={(e) => setCommunityFilter(e.target.value)}
              className="max-w-[200px] truncate rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none hover:bg-zinc-100 focus:border-[#4d0cff]"
            >
              <option value="all">Todas as comunidades</option>
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Filtro por membro/autor */}
            <div className="relative flex items-center">
              <Input
                value={authorQuery}
                onChange={(e) => handleAuthorFilterChange(e.target.value)}
                placeholder="Por membro (nome/@user)..."
                className="h-7.5 w-44 sm:w-52 rounded-full bg-zinc-50 px-3 pr-7 text-xs font-semibold border-zinc-200 focus:border-[#4d0cff]"
              />
              {authorQuery && (
                <button
                  onClick={() => handleAuthorFilterChange('')}
                  className="absolute right-2 text-zinc-400 hover:text-zinc-600"
                  title="Limpar filtro de membro"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-7 rounded-full px-2 text-[11px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600"
              >
                <X className="mr-1 h-3 w-3" />
                Limpar filtros
              </Button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : (
        <div>
          {/* Pessoas */}
          {(tab === 'all' || tab === 'users') && (
            <section className="border-b p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-black">
                  Pessoas{' '}
                  <span className="text-xs font-normal text-zinc-400">({matchedUsers.length})</span>
                </h2>
                {tab === 'all' && matchedUsers.length > 4 && (
                  <button
                    onClick={() => setTab('users')}
                    className="text-xs font-bold text-[#4d0cff] hover:underline"
                  >
                    Ver todas ({matchedUsers.length})
                  </button>
                )}
              </div>
              {matchedUsers.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {matchedUsers.slice(0, tab === 'users' ? 50 : 4).map((person) => (
                    <div key={person.id} className="flex items-center gap-3 rounded-2xl border p-3">
                      <button onClick={() => navigate(`/perfil/${person.id}`)}>
                        <ProfileAvatar user={person} size="md" />
                      </button>
                      <div className="min-w-0 flex-1 text-left">
                        <button
                          onClick={() => navigate(`/perfil/${person.id}`)}
                          className="block w-full truncate text-left"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="truncate text-sm font-black">{person.name}</span>
                            {person.is_premium && <VipBadge size="xs" />}
                          </div>
                          <p className="truncate text-xs text-zinc-500">@{person.username}</p>
                        </button>
                        <button
                          onClick={() => {
                            setAuthorQuery(person.username || person.name || '')
                            setTab('posts')
                            const sp = new URLSearchParams(searchParams)
                            sp.set('autor', person.username || person.name || '')
                            setSearchParams(sp)
                          }}
                          className="mt-1 text-[11px] font-bold text-[#4d0cff] hover:underline"
                        >
                          Ver posts deste autor
                        </button>
                      </div>
                      {person.id !== user?.id && (
                        <Button
                          onClick={() => follow(person)}
                          size="sm"
                          variant={followingMap[person.id] ? 'secondary' : 'outline'}
                          className={cn(
                            'rounded-full text-xs font-bold',
                            followingMap[person.id]
                              ? 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                              : 'text-[#4d0cff] hover:bg-violet-50',
                          )}
                        >
                          {followingMap[person.id] ? 'Seguindo' : 'Seguir'}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                tab === 'users' && (
                  <EmptyState
                    icon={Search}
                    title="Nenhuma pessoa encontrada"
                    description={`Não encontramos nenhum perfil para "${query}". Tente buscar por outro nome ou username.`}
                  />
                )
              )}
            </section>
          )}

          {/* Comunidades */}
          {(tab === 'all' || tab === 'communities') && (
            <section className="border-b p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-black">
                  Comunidades{' '}
                  <span className="text-xs font-normal text-zinc-400">
                    ({matchedCommunities.length})
                  </span>
                </h2>
                {tab === 'all' && matchedCommunities.length > 4 && (
                  <button
                    onClick={() => setTab('communities')}
                    className="text-xs font-bold text-[#4d0cff] hover:underline"
                  >
                    Ver todas ({matchedCommunities.length})
                  </button>
                )}
              </div>
              {matchedCommunities.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {matchedCommunities.slice(0, tab === 'communities' ? 50 : 4).map((community) => (
                    <button
                      key={community.id}
                      onClick={() => navigate(`/comunidade/${community.slug}`)}
                      className="flex items-center gap-3 rounded-2xl border p-3 text-left hover:border-violet-200"
                    >
                      <img
                        src={communityImageUrl(community)}
                        alt=""
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-black">{community.name}</span>
                        <span className="flex items-center gap-1 text-xs text-zinc-500">
                          <UsersRound className="h-3 w-3" />
                          {community.members_count || 0} membros
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                tab === 'communities' && (
                  <EmptyState
                    icon={UsersRound}
                    title="Nenhuma comunidade encontrada"
                    description={`Não encontramos comunidades correspondentes a "${query}".`}
                  />
                )
              )}
            </section>
          )}

          {/* Posts de áudio */}
          {(tab === 'all' || tab === 'audio') && (
            <section className={cn(tab === 'all' && 'border-b')}>
              <div className="flex items-center justify-between px-4 pt-5 sm:px-6">
                <h2 className="flex items-center gap-2 text-sm font-black">
                  <Mic className="h-4 w-4 text-[#4d0cff]" />
                  Posts de áudio{' '}
                  <span className="text-xs font-normal text-zinc-400">
                    ({matchedAudioPosts.length})
                  </span>
                </h2>
                {tab === 'all' && matchedAudioPosts.length > 3 && (
                  <button
                    onClick={() => setTab('audio')}
                    className="text-xs font-bold text-[#4d0cff] hover:underline"
                  >
                    Ver todos ({matchedAudioPosts.length})
                  </button>
                )}
              </div>
              {matchedAudioPosts.length
                ? matchedAudioPosts
                    .slice(0, tab === 'audio' ? 50 : 3)
                    .map((post) => <PostCard key={post.id} post={post} />)
                : tab === 'audio' && (
                    <EmptyState
                      icon={Mic}
                      title="Nenhum áudio encontrado"
                      description="Não encontramos publicações com áudio para esta pesquisa ou filtro."
                    />
                  )}
            </section>
          )}

          {/* Publicações em geral */}
          {(tab === 'all' || tab === 'posts') && (
            <section>
              <div className="flex items-center justify-between px-4 pt-5 sm:px-6">
                <h2 className="text-sm font-black">
                  Publicações{' '}
                  <span className="text-xs font-normal text-zinc-400">
                    ({filteredPosts.length})
                  </span>
                </h2>
              </div>
              {filteredPosts.length ? (
                (tab === 'all' ? filteredPosts.slice(0, 5) : filteredPosts).map((post) => (
                  <PostCard key={post.id} post={post} />
                ))
              ) : (
                <EmptyState
                  icon={Search}
                  title="Nenhuma publicação encontrada"
                  description={
                    hasActiveFilters
                      ? 'Nenhum post correspondeu aos filtros aplicados. Tente limpar os filtros ou buscar outro termo.'
                      : query
                        ? `Não encontramos publicações com "${query}". Experimente palavras-chave mais curtas.`
                        : 'Nenhuma publicação disponível no momento.'
                  }
                  action={
                    hasActiveFilters ? (
                      <Button
                        onClick={clearFilters}
                        variant="outline"
                        className="rounded-full font-bold"
                      >
                        Limpar filtros
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
