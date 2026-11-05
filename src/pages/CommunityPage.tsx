import { useEffect, useState } from 'react'
import { Loader2, Plus, UsersRound } from 'lucide-react'
import { useParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Community, CommunityMember, Post } from '@/types'
import {
  checkIsMember,
  getCommunityBySlug,
  getCommunityMembers,
  toggleJoinCommunity,
} from '@/services/communities'
import { getPosts } from '@/services/posts'
import { communityBannerUrl, communityImageUrl } from '@/lib/media'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import ProfileAvatar from '@/components/ProfileAvatar'
import PostCard from '@/components/PostCard'
import CreatePostDialog from '@/components/CreatePostDialog'

export default function CommunityPage() {
  const { slug = '' } = useParams()
  const [community, setCommunity] = useState<Community | null>(null)
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [joined, setJoined] = useState(false)
  const [loading, setLoading] = useState(true)
  const [compose, setCompose] = useState(false)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  useEffect(() => {
    setLoading(true)
    getCommunityBySlug(slug)
      .then(async (item) => {
        setCommunity(item)
        const [m, p, j] = await Promise.all([
          getCommunityMembers(item.id),
          getPosts({ filter: `community='${item.id}'`, perPage: 50 }),
          user ? checkIsMember(item.id) : false,
        ])
        setMembers(m)
        setPosts(p)
        setJoined(j)
      })
      .finally(() => setLoading(false))
  }, [slug, user?.id])
  const join = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!community) return
    try {
      const result = await toggleJoinCommunity(community.id)
      setJoined(result.joined)
      setCommunity((c) =>
        c
          ? { ...c, members_count: Math.max(0, (c.members_count || 0) + (result.joined ? 1 : -1)) }
          : c,
      )
      toast({ title: result.joined ? 'Você entrou na comunidade!' : 'Você saiu da comunidade.' })
    } catch {
      toast({ title: 'Não foi possível continuar', variant: 'destructive' })
    }
  }
  if (loading)
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#4d0cff]" />
      </div>
    )
  if (!community)
    return (
      <div className="mx-auto max-w-[760px] border-x">
        <PageHeader title="Comunidade não encontrada" back />
      </div>
    )
  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200">
      <PageHeader title={community.name} back />
      <div className="relative">
        <img
          src={communityBannerUrl(community)}
          alt=""
          className="h-40 w-full object-cover sm:h-52"
        />
        <div className="absolute -bottom-11 left-5 h-24 w-24 overflow-hidden rounded-2xl border-4 border-white bg-white">
          <img src={communityImageUrl(community)} alt="" className="h-full w-full object-cover" />
        </div>
      </div>
      <div className="px-5 pb-5 pt-14">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black">{community.name}</h1>
            <p className="text-xs text-zinc-500">
              Criada por @{community.expand?.owner?.username || 'criador'}
            </p>
          </div>
          <Button
            onClick={join}
            variant={joined ? 'outline' : 'default'}
            className={joined ? 'rounded-full' : 'rounded-full bg-[#4d0cff]'}
          >
            {joined ? 'Participando' : 'Entrar'}
          </Button>
        </div>
        <p className="mt-4 text-sm leading-6 text-zinc-600">{community.description}</p>
        <p className="mt-3 flex items-center gap-1.5 text-xs font-bold">
          <UsersRound className="h-4 w-4 text-[#4d0cff]" />
          {community.members_count || 0} membros
        </p>
        <div className="mt-4 flex -space-x-2">
          {members.slice(0, 8).map((m) => (
            <ProfileAvatar
              key={m.id}
              user={m.expand?.user}
              size="xs"
              className="border-2 border-white"
            />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-y px-5 py-3">
        <h2 className="text-sm font-black">Publicações</h2>
        <Button
          onClick={() => (user ? setCompose(true) : openAuth('login'))}
          size="sm"
          variant="ghost"
          className="rounded-full text-[#4d0cff]"
        >
          <Plus className="mr-1 h-4 w-4" />
          Publicar
        </Button>
      </div>
      {posts.length ? (
        posts.map((post) => <PostCard key={post.id} post={post} />)
      ) : (
        <div className="py-16 text-center">
          <p className="text-sm font-bold">Ainda não há publicações</p>
          <p className="mt-1 text-xs text-zinc-400">Seja a primeira pessoa a compartilhar algo.</p>
        </div>
      )}
      <CreatePostDialog
        open={compose}
        onOpenChange={setCompose}
        communityId={community.id}
        onCreated={(post) =>
          setPosts((p) => [
            { ...post, community: community.id, expand: { ...post.expand, community } },
            ...p,
          ])
        }
      />
    </div>
  )
}
