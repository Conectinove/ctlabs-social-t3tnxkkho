import { useEffect, useMemo, useState } from 'react'
import { Loader2, Mic, Search, UsersRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import PageHeader from '@/components/PageHeader'
import ProfileAvatar from '@/components/ProfileAvatar'
import PostCard from '@/components/PostCard'
import { Community, Post, User } from '@/types'
import { getUsers, toggleFollow } from '@/services/users'
import { getCommunities } from '@/services/communities'
import { getPosts, withPollData } from '@/services/posts'
import { communityImageUrl } from '@/lib/media'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'all' | 'users' | 'communities' | 'posts' | 'audio'>('all')
  const [users, setUsers] = useState<User[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([getUsers({ limit: 50 }), getCommunities(50), getPosts({ perPage: 50 })])
      .then(([u, c, p]) => {
        setUsers(u)
        setCommunities(c)
        setPosts(p)
      })
      .finally(() => setLoading(false))
  }, [])
  const normalized = query.trim().toLowerCase()
  const matchedUsers = useMemo(
    () =>
      users.filter(
        (u) => !normalized || `${u.name} ${u.username} ${u.bio}`.toLowerCase().includes(normalized),
      ),
    [users, normalized],
  )
  const matchedCommunities = useMemo(
    () =>
      communities.filter(
        (c) => !normalized || `${c.name} ${c.description}`.toLowerCase().includes(normalized),
      ),
    [communities, normalized],
  )
  const matchedPosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          !normalized ||
          p.content?.toLowerCase().includes(normalized) ||
          p.expand?.author?.name?.toLowerCase().includes(normalized) ||
          p.expand?.author?.username?.toLowerCase().includes(normalized),
      ),
    [posts, normalized],
  )
  const matchedAudioPosts = useMemo(
    () => matchedPosts.filter((p) => Boolean(p.audio)),
    [matchedPosts],
  )

  const follow = async (person: User) => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      const r = await toggleFollow(person.id)
      toast({
        title: r.following
          ? `Agora você segue @${person.username}`
          : 'Você deixou de seguir este perfil.',
      })
    } catch {
      toast({ title: 'Não foi possível seguir', variant: 'destructive' })
    }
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
            placeholder="O que você está procurando?"
            className="h-12 rounded-full bg-zinc-100 pl-12 text-sm"
          />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
          {(
            [
              ['all', 'Tudo', null],
              ['audio', 'Áudios', Mic],
              ['posts', 'Publicações', null],
              ['users', 'Pessoas', null],
              ['communities', 'Comunidades', null],
            ] as const
          ).map(([id, label, Icon]) => (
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
              {label}
              {id === 'audio' && (
                <span
                  className={cn(
                    'ml-1 rounded-full px-1.5 py-0.2 text-[10px]',
                    tab === 'audio' ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600',
                  )}
                >
                  {matchedAudioPosts.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : (
        <div>
          {(tab === 'all' || tab === 'users') && (
            <section className="border-b p-4 sm:p-6">
              <h2 className="mb-4 text-sm font-black">Pessoas</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {matchedUsers.slice(0, tab === 'users' ? 50 : 4).map((person) => (
                  <div key={person.id} className="flex items-center gap-3 rounded-2xl border p-3">
                    <button onClick={() => navigate(`/perfil/${person.id}`)}>
                      <ProfileAvatar user={person} size="md" />
                    </button>
                    <button
                      onClick={() => navigate(`/perfil/${person.id}`)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-black">{person.name}</p>
                      <p className="truncate text-xs text-zinc-500">@{person.username}</p>
                    </button>
                    {person.id !== user?.id && (
                      <Button
                        onClick={() => follow(person)}
                        size="sm"
                        variant="outline"
                        className="rounded-full text-xs font-bold text-[#4d0cff]"
                      >
                        Seguir
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {!matchedUsers.length && (
                <p className="py-8 text-center text-sm text-zinc-400">Nenhuma pessoa encontrada.</p>
              )}
            </section>
          )}
          {(tab === 'all' || tab === 'communities') && (
            <section className="border-b p-4 sm:p-6">
              <h2 className="mb-4 text-sm font-black">Comunidades</h2>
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
              {!matchedCommunities.length && (
                <p className="py-8 text-center text-sm text-zinc-400">
                  Nenhuma comunidade encontrada.
                </p>
              )}
            </section>
          )}
          {(tab === 'all' || tab === 'audio') && (
            <section className={cn(tab === 'all' && 'border-b')}>
              <div className="flex items-center justify-between px-4 pt-5 sm:px-6">
                <h2 className="flex items-center gap-2 text-sm font-black">
                  <Mic className="h-4 w-4 text-[#4d0cff]" />
                  Posts de áudio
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
              {matchedAudioPosts.slice(0, tab === 'audio' ? 50 : 3).map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
              {!matchedAudioPosts.length && (
                <p className="py-12 text-center text-sm text-zinc-400">
                  Nenhum post de áudio encontrado.
                </p>
              )}
            </section>
          )}
          {(tab === 'all' || tab === 'posts') && (
            <section>
              <h2 className="px-4 pt-5 text-sm font-black sm:px-6">Publicações</h2>
              {(tab === 'all' ? matchedPosts.slice(0, 5) : matchedPosts).map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
              {!matchedPosts.length && (
                <p className="py-12 text-center text-sm text-zinc-400">
                  Nenhuma publicação encontrada.
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
