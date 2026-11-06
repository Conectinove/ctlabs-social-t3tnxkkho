import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Loader2, Search, UserCheck, UserPlus, Users } from 'lucide-react'
import VipBadge from '@/components/VipBadge'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import {
  checkIsFollowing,
  getFollowersList,
  getFollowingList,
  getUserById,
  toggleFollow,
} from '@/services/users'
import { User } from '@/types'

export default function FollowsListPage({ mode }: { mode: 'followers' | 'following' }) {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  const [profileUser, setProfileUser] = useState<User | null>(null)
  const [list, setList] = useState<User[]>([])
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const isFollowers = mode === 'followers'
  const title = isFollowers ? 'Seguidores' : 'Seguindo'

  useEffect(() => {
    if (!id) return
    setLoading(true)

    Promise.all([getUserById(id), isFollowers ? getFollowersList(id) : getFollowingList(id)])
      .then(async ([userRes, listRes]) => {
        setProfileUser(userRes)
        setList(listRes)

        // Se há usuário logado, mapeia quem da lista o usuário logado segue
        if (currentUser && listRes.length > 0) {
          const checks = await Promise.all(
            listRes.map(async (u) => {
              if (u.id === currentUser.id) return [u.id, false] as const
              const isF = await checkIsFollowing(u.id)
              return [u.id, isF] as const
            }),
          )
          const map: Record<string, boolean> = {}
          checks.forEach(([uid, isF]) => {
            map[uid] = isF
          })
          setFollowingMap(map)
        }
      })
      .catch((err) => {
        console.error(err)
        toast({
          title: 'Erro ao carregar lista',
          description: 'Não foi possível carregar os usuários.',
          variant: 'destructive',
        })
      })
      .finally(() => setLoading(false))
  }, [id, isFollowers, currentUser?.id])

  useEffect(() => {
    const handleGlobalFollow = (e: Event) => {
      const customEvent = e as CustomEvent<{ userId: string; following: boolean }>
      if (customEvent.detail) {
        setFollowingMap((m) => ({
          ...m,
          [customEvent.detail.userId]: customEvent.detail.following,
        }))
      }
    }
    window.addEventListener('ctlabs:follow-change', handleGlobalFollow)
    return () => window.removeEventListener('ctlabs:follow-change', handleGlobalFollow)
  }, [])

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.bio?.toLowerCase().includes(q),
    )
  }, [list, searchQuery])

  const handleToggleFollow = async (targetUser: User) => {
    if (!currentUser) {
      openAuth('login')
      return
    }
    if (targetUser.id === currentUser.id) return

    setTogglingId(targetUser.id)
    const prev = Boolean(followingMap[targetUser.id])
    // Atualização otimista
    setFollowingMap((m) => ({ ...m, [targetUser.id]: !prev }))

    try {
      const res = await toggleFollow(targetUser.id)
      setFollowingMap((m) => ({ ...m, [targetUser.id]: res.following }))
      window.dispatchEvent(
        new CustomEvent('ctlabs:follow-change', {
          detail: { userId: targetUser.id, following: res.following },
        }),
      )
    } catch {
      setFollowingMap((m) => ({ ...m, [targetUser.id]: prev }))
      toast({
        title: 'Não foi possível atualizar',
        variant: 'destructive',
      })
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[720px] border-x border-zinc-200">
      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <button
          onClick={() => (id ? navigate(`/perfil/${id}`) : navigate(-1))}
          className="rounded-full p-2 text-zinc-600 transition hover:bg-zinc-100"
          aria-label="Voltar"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-black text-zinc-900">
            {profileUser?.name || profileUser?.username || 'Perfil'}
          </h1>
          <p className="text-xs text-zinc-500">
            {list.length} {isFollowers ? 'seguidores' : 'seguindo'}
          </p>
        </div>
      </div>

      <PageHeader
        title={title}
        subtitle={
          profileUser
            ? `${isFollowers ? 'Pessoas que seguem' : 'Pessoas seguidas por'} @${profileUser.username}`
            : ''
        }
      />

      {/* Barra de busca interna na lista */}
      <div className="border-b border-zinc-200 bg-white p-4 sm:px-6">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Buscar em ${title.toLowerCase()} por nome, @username ou bio...`}
            className="rounded-full border-zinc-200 bg-zinc-50 pl-10 text-sm focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : filteredList.length > 0 ? (
        <div className="divide-y divide-zinc-100">
          {filteredList.map((target) => {
            const isSelf = currentUser?.id === target.id
            const isFollowing = Boolean(followingMap[target.id])
            const isBusy = togglingId === target.id

            return (
              <div
                key={target.id}
                className="flex items-center justify-between gap-3 p-4 transition hover:bg-zinc-50 sm:px-6"
              >
                <div
                  onClick={() => navigate(`/perfil/${target.id}`)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
                >
                  <ProfileAvatar user={target} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="truncate font-black text-sm text-zinc-900 hover:underline">
                        {target.name || target.username}
                      </span>
                      {target.is_premium && <VipBadge size="xs" />}
                      {target.verified && (
                        <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-[#5b1cff] text-[9px] text-white">
                          ✓
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-zinc-500">@{target.username}</p>
                    {target.bio && (
                      <p className="mt-1 line-clamp-2 text-xs text-zinc-600">{target.bio}</p>
                    )}
                  </div>
                </div>

                {!isSelf && (
                  <Button
                    variant={isFollowing ? 'outline' : 'default'}
                    size="sm"
                    onClick={() => handleToggleFollow(target)}
                    disabled={isBusy}
                    className={
                      isFollowing
                        ? 'rounded-full border-zinc-300 text-xs font-bold text-zinc-700 hover:border-red-300 hover:bg-red-50 hover:text-red-600'
                        : 'rounded-full bg-[#4d0cff] text-xs font-bold text-white hover:bg-[#3d09cb]'
                    }
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isFollowing ? (
                      <>
                        <UserCheck className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                        Seguindo
                      </>
                    ) : (
                      <>
                        <UserPlus className="mr-1 h-3.5 w-3.5" />
                        Seguir
                      </>
                    )}
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title={
            searchQuery
              ? 'Nenhum usuário encontrado'
              : isFollowers
                ? 'Nenhum seguidor ainda'
                : 'Nenhum perfil sendo seguido'
          }
          description={
            searchQuery
              ? `Nenhum resultado corresponde a "${searchQuery}".`
              : isFollowers
                ? 'Quando novos usuários seguirem este perfil, eles serão listados aqui.'
                : 'Quando este perfil começar a seguir criadores, eles serão listados aqui.'
          }
        />
      )}
    </div>
  )
}
