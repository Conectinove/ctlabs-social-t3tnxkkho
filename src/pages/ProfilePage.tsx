import { useEffect, useState } from 'react'
import { Edit3, Grid3X3, Loader2, UserPlus } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Post, User } from '@/types'
import {
  checkIsFollowing,
  getFollowersCount,
  getFollowingCount,
  getUserById,
  toggleFollow,
} from '@/services/users'
import { getPosts } from '@/services/posts'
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
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()
  useEffect(() => {
    setLoading(true)
    Promise.all([
      getUserById(id),
      getPosts({ filter: `author='${id}'`, perPage: 50 }),
      getFollowersCount(id),
      getFollowingCount(id),
      user && user.id !== id ? checkIsFollowing(id) : false,
    ])
      .then(([p, list, f, fg, isf]) => {
        setProfile(p)
        setPosts(list)
        setFollowers(f)
        setFollowingCount(fg)
        setIsFollowing(isf)
      })
      .finally(() => setLoading(false))
  }, [id, user?.id])
  const follow = async () => {
    if (!user) {
      openAuth('login')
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
        <div className="flex justify-end">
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
            <Button
              onClick={follow}
              variant={isFollowing ? 'outline' : 'default'}
              className={isFollowing ? 'rounded-full' : 'rounded-full bg-[#4d0cff]'}
            >
              <UserPlus className="mr-2 h-4 w-4" />
              {isFollowing ? 'Seguindo' : 'Seguir'}
            </Button>
          )}
        </div>
        <h1 className="mt-3 text-2xl font-black">{profile.name}</h1>
        <p className="text-sm text-zinc-500">@{profile.username}</p>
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
      </div>
      <div className="flex h-12 items-center justify-center gap-2 border-y text-sm font-black text-[#4d0cff]">
        <Grid3X3 className="h-4 w-4" />
        Publicações
      </div>
      {posts.length ? (
        posts.map((post) => <PostCard key={post.id} post={post} />)
      ) : (
        <div className="py-20 text-center text-sm text-zinc-400">Nenhuma publicação ainda.</div>
      )}
    </div>
  )
}
