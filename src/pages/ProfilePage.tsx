import { useEffect, useState } from 'react'
import {
  Ban,
  Edit3,
  Grid3X3,
  Loader2,
  MessageCircle,
  ShieldAlert,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import CreatorDashboard from '@/components/CreatorDashboard'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Post, User } from '@/types'
import {
  checkIsFollowing,
  getFollowersCount,
  getFollowingCount,
  getUserById,
  toggleFollow,
} from '@/services/users'
import { getPosts } from '@/services/posts'
import { checkIsBlocked, blockUser, unblockUser } from '@/services/blocks'
import CreatorStats from '@/components/CreatorStats'
import { Crown } from 'lucide-react'
import { avatarUrl, bannerUrl } from '@/lib/media'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import PostCard from '@/components/PostCard'

export default function ProfilePage() {
  const { id = '' } = useParams()
  const [profile, setProfile] = useState<User | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [followers, setFollowers] = useState(0)
  const [followingCount, setFollowingCount] = useState(0)
  const [isFollowing, setIsFollowing] = useState(false)
  const [blockedByMe, setBlockedByMe] = useState(false)
  const [blockedByThem, setBlockedByThem] = useState(false)
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false)
  const [blockActionLoading, setBlockActionLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'posts'

  useEffect(() => {
    setLoading(true)
    const isOther = user && user.id !== id

    Promise.all([
      getUserById(id),
      getPosts({ filter: `author='${id}'`, perPage: 50 }),
      getFollowersCount(id),
      getFollowingCount(id),
      isOther ? checkIsFollowing(id) : Promise.resolve(false),
      isOther
        ? checkIsBlocked(id)
        : Promise.resolve({ blockedByMe: false, blockedByThem: false, isBlocked: false }),
    ])
      .then(([p, list, f, fg, isf, blockStatus]) => {
        setProfile(p)
        setPosts(list)
        setFollowers(f)
        setFollowingCount(fg)
        setIsFollowing(isf)
        setBlockedByMe(blockStatus.blockedByMe)
        setBlockedByThem(blockStatus.blockedByThem)
      })
      .finally(() => setLoading(false))
  }, [id, user?.id])

  const follow = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (blockedByMe || blockedByThem) {
      toast({
        title: 'Ação não permitida',
        description: 'Não é possível seguir um usuário bloqueado.',
        variant: 'destructive',
      })
      return
    }
    try {
      const r = await toggleFollow(id)
      setIsFollowing(r.following)
      setFollowers((c) => Math.max(0, c + (r.following ? 1 : -1)))
    } catch {
      toast({ title: 'Não foi possível seguir', variant: 'destructive' })
    }
  }

  const handleToggleBlock = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    setBlockActionLoading(true)
    try {
      if (blockedByMe) {
        await unblockUser(id)
        setBlockedByMe(false)
        toast({ title: 'Usuário desbloqueado com sucesso' })
      } else {
        await blockUser(id)
        setBlockedByMe(true)
        setIsFollowing(false)
        setBlockConfirmOpen(false)
        toast({ title: 'Usuário bloqueado com sucesso' })
      }
    } catch (err) {
      toast({
        title: 'Erro ao alterar bloqueio',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setBlockActionLoading(false)
    }
  }

  if (loading)
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#4d0cff]" />
      </div>
    )

  if (!profile)
    return (
      <div className="mx-auto max-w-[760px] border-x">
        <PageHeader title="Perfil não encontrado" back />
      </div>
    )

  const own = user?.id === profile.id
  const isMutualBlocked = blockedByMe || blockedByThem

  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200">
      <PageHeader
        title={profile.name || profile.username || 'Perfil'}
        subtitle={`@${profile.username || 'usuario'}`}
        back
      />
      <div className="relative">
        <img src={bannerUrl(profile)} alt="Banner" className="h-40 w-full object-cover sm:h-52" />
        <img
          src={avatarUrl(profile)}
          alt="Foto de perfil"
          className="absolute -bottom-14 left-5 h-28 w-28 rounded-full border-4 border-white object-cover"
        />
      </div>
      <div className="px-5 pb-5 pt-16">
        <div className="flex flex-wrap items-center justify-end gap-2">
          {own ? (
            <Button
              onClick={() => navigate('/configuracoes')}
              variant="outline"
              className="rounded-full font-bold"
            >
              <Edit3 className="mr-2 h-4 w-4" />
              Editar perfil
            </Button>
          ) : (
            <>
              {blockedByMe ? (
                <Button
                  onClick={handleToggleBlock}
                  disabled={blockActionLoading}
                  variant="outline"
                  className="rounded-full border-red-200 text-red-600 hover:bg-red-50"
                >
                  <UserCheck className="mr-2 h-4 w-4" />
                  Desbloquear
                </Button>
              ) : (
                <>
                  {!blockedByThem && (
                    <>
                      <Button
                        onClick={follow}
                        variant={isFollowing ? 'outline' : 'default'}
                        className={
                          isFollowing
                            ? 'rounded-full font-bold'
                            : 'rounded-full bg-[#4d0cff] font-bold'
                        }
                      >
                        <UserPlus className="mr-2 h-4 w-4" />
                        {isFollowing ? 'Seguindo' : 'Seguir'}
                      </Button>

                      <Button
                        onClick={() => {
                          if (!user) {
                            openAuth('login')
                            return
                          }
                          navigate(`/conversas?user=${profile.id}`)
                        }}
                        variant="outline"
                        className="rounded-full font-bold border-zinc-300 text-zinc-700 hover:border-[#4d0cff] hover:text-[#4d0cff]"
                      >
                        <MessageCircle className="mr-2 h-4 w-4" />
                        Mensagem
                      </Button>
                    </>
                  )}
                  <Button
                    onClick={() => setBlockConfirmOpen(true)}
                    variant="ghost"
                    size="sm"
                    className="rounded-full text-zinc-500 hover:text-red-600"
                    title="Bloquear usuário"
                  >
                    <Ban className="h-4 w-4" />
                  </Button>
                </>
              )}
            </>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-black">{profile.name}</h1>
        <p className="text-sm text-zinc-500">@{profile.username}</p>

        {isMutualBlocked ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-500" />
            <div>
              <p className="font-bold">
                {blockedByMe ? 'Você bloqueou este usuário.' : 'Este usuário não está disponível.'}
              </p>
              <p className="text-xs text-red-600">
                {blockedByMe
                  ? 'Você não verá as publicações dele e ele não poderá interagir com você.'
                  : 'As publicações e interações deste perfil foram ocultadas.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-4 max-w-xl whitespace-pre-wrap text-sm leading-6">
              {profile.bio || 'Este perfil ainda não adicionou uma bio.'}
            </p>
            {profile.is_live && profile.stream_url && (
              <a
                href={profile.stream_url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex rounded-full bg-[#ff2449] px-4 py-2 text-xs font-black text-white"
              >
                LIVE · Assistir agora
              </a>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-5 text-sm">
              <button
                onClick={() => navigate(`/perfil/${profile.id}/seguindo`)}
                className="group inline-flex items-center gap-1 text-left transition hover:text-[#4d0cff]"
              >
                <b className="text-zinc-900 group-hover:text-[#4d0cff]">{followingCount}</b>{' '}
                <span className="text-zinc-500 group-hover:text-[#4d0cff]">seguindo</span>
              </button>
              <button
                onClick={() => navigate(`/perfil/${profile.id}/seguidores`)}
                className="group inline-flex items-center gap-1 text-left transition hover:text-[#4d0cff]"
              >
                <b className="text-zinc-900 group-hover:text-[#4d0cff]">{followers}</b>{' '}
                <span className="text-zinc-500 group-hover:text-[#4d0cff]">seguidores</span>
              </button>
              {profile.is_premium && (
                <span className="flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-black text-[#4d0cff]">
                  <Crown className="h-3 w-3" />
                  Premium
                </span>
              )}
            </div>
            {own && <CreatorStats userId={profile.id} />}
          </>
        )}
      </div>

      {/* Abas do Perfil: Publicações e Painel do Criador (quando próprio ou criador) */}
      <div className="flex h-12 items-center justify-center gap-6 border-y text-sm font-black">
        <button
          onClick={() => setSearchParams({})}
          className={`flex h-full items-center gap-2 border-b-2 px-3 transition ${
            activeTab === 'posts'
              ? 'border-[#4d0cff] text-[#4d0cff]'
              : 'border-transparent text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Grid3X3 className="h-4 w-4" />
          Publicações ({posts.length})
        </button>
        {own && (
          <button
            onClick={() => setSearchParams({ tab: 'criador' })}
            className={`flex h-full items-center gap-2 border-b-2 px-3 transition ${
              activeTab === 'criador'
                ? 'border-[#4d0cff] text-[#4d0cff]'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Crown className="h-4 w-4 text-amber-500" />
            Painel do Criador
          </button>
        )}
      </div>

      {activeTab === 'criador' && own ? (
        <div className="p-4">
          <CreatorDashboard userId={profile.id} isOwnProfile={true} />
        </div>
      ) : isMutualBlocked ? (
        <div className="py-20 text-center text-sm text-zinc-400">
          Publicações ocultas devido a bloqueio ativo.
        </div>
      ) : posts.length ? (
        posts.map((post) => <PostCard key={post.id} post={post} />)
      ) : (
        <div className="py-20 text-center text-sm text-zinc-400">Nenhuma publicação ainda.</div>
      )}

      {/* Confirmação de bloqueio */}
      <AlertDialog open={blockConfirmOpen} onOpenChange={setBlockConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-zinc-900">
              <ShieldAlert className="h-5 w-5 text-red-500" />
              Bloquear @{profile.username || 'usuário'}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-600">
              Ao bloquear este usuário, vocês não poderão ver as publicações um do outro, nem
              curtir, comentar, seguir ou trocar mensagens.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={blockActionLoading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleToggleBlock}
              disabled={blockActionLoading}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {blockActionLoading ? 'Bloqueando...' : 'Confirmar Bloqueio'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
