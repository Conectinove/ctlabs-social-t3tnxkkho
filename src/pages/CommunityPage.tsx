import { useEffect, useState } from 'react'
import { Check, Loader2, Pencil, Plus, Share2, ShieldCheck, UsersRound } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import VipBadge from '@/components/VipBadge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import EditCommunityDialog from '@/components/EditCommunityDialog'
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
import { cn } from '@/lib/utils'

export default function CommunityPage() {
  const { slug = '' } = useParams()
  const [community, setCommunity] = useState<Community | null>(null)
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [joined, setJoined] = useState(false)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [compose, setCompose] = useState(false)
  const [membersModalOpen, setMembersModalOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()

  const isOwner = Boolean(user && community && community.expand?.owner?.id === user.id)
  const isAdminMaster = user?.role === 'admin_master'
  const canEdit = isOwner || isAdminMaster
  const editingAsAdmin = isAdminMaster && !isOwner

  useEffect(() => {
    const handleCommunityChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ communityId: string; joined: boolean }>
      if (customEvent.detail && community && customEvent.detail.communityId === community.id) {
        setJoined(customEvent.detail.joined)
      }
    }
    window.addEventListener('ctlabs:community-change', handleCommunityChange)
    return () => window.removeEventListener('ctlabs:community-change', handleCommunityChange)
  }, [community])

  useEffect(() => {
    setLoading(true)
    getCommunityBySlug(slug)
      .then(async (item) => {
        setCommunity(item)
        const [m, p, j] = await Promise.all([
          getCommunityMembers(item.id),
          getPosts({ filter: `community='${item.id}'`, perPage: 50, currentUserId: user?.id }),
          user ? checkIsMember(item.id) : false,
        ])
        setMembers(m)
        setPosts(p)
        setJoined(j)
      })
      .catch(() => setCommunity(null))
      .finally(() => setLoading(false))
  }, [slug, user?.id])

  const join = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!community) return
    setJoining(true)
    try {
      const result = await toggleJoinCommunity(community.id)
      setJoined(result.joined)
      setCommunity((c) =>
        c
          ? { ...c, members_count: Math.max(0, (c.members_count || 0) + (result.joined ? 1 : -1)) }
          : c,
      )
      window.dispatchEvent(
        new CustomEvent('ctlabs:community-change', {
          detail: { communityId: community.id, joined: result.joined },
        }),
      )
      // Atualizar lista local de membros
      const m = await getCommunityMembers(community.id)
      setMembers(m)
      toast({
        title: result.joined
          ? `Você agora faz parte de ${community.name}!`
          : `Você saiu de ${community.name}.`,
      })
    } catch {
      toast({ title: 'Não foi possível continuar', variant: 'destructive' })
    } finally {
      setJoining(false)
    }
  }

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href)
      toast({
        title: 'Link copiado!',
        description: 'Compartilhe o link da comunidade com seus amigos.',
      })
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-black">{community.name}</h1>
            <p className="text-xs text-zinc-500">
              Criada por @{community.expand?.owner?.username || 'criador'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
                aria-label={
                  editingAsAdmin
                    ? `Editar comunidade ${community.name} como admin master`
                    : `Editar comunidade ${community.name}`
                }
                title={editingAsAdmin ? 'Editar comunidade (admin master)' : 'Editar comunidade'}
                className="rounded-full text-xs font-bold text-zinc-600 hover:text-zinc-900"
              >
                {editingAsAdmin ? (
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5 text-violet-600" aria-hidden />
                ) : (
                  <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                )}
                {editingAsAdmin ? 'Editar (admin)' : 'Editar'}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleShare}
              className="rounded-full text-xs font-bold text-zinc-600 hover:text-zinc-900"
            >
              <Share2 className="mr-1.5 h-3.5 w-3.5" />
              Compartilhar
            </Button>
            <Button
              onClick={join}
              disabled={joining}
              variant={joined ? 'outline' : 'default'}
              size="sm"
              className={cn(
                'rounded-full text-xs font-bold transition',
                joined
                  ? 'border-zinc-300 text-zinc-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                  : 'bg-[#4d0cff] text-white hover:bg-[#3d00dc]',
              )}
            >
              {joining ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : joined ? (
                <>
                  <Check className="mr-1 h-3.5 w-3.5 stroke-[3]" />
                  Participando
                </>
              ) : (
                'Entrar'
              )}
            </Button>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-zinc-600">
          {community.description || 'Comunidade sem descrição ainda.'}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
          <button
            type="button"
            onClick={() => setMembersModalOpen(true)}
            className="group flex items-center gap-2 text-xs font-bold text-zinc-600 hover:text-[#4d0cff] transition"
          >
            <UsersRound className="h-4 w-4 text-[#4d0cff]" />
            <span>{community.members_count || members.length || 0} membros</span>
            <span className="text-[11px] font-normal text-zinc-400 group-hover:underline">
              (ver todos)
            </span>
          </button>

          {members.length > 0 && (
            <button
              type="button"
              onClick={() => setMembersModalOpen(true)}
              className="flex -space-x-2 transition hover:opacity-80"
              title="Ver membros"
            >
              {members.slice(0, 8).map((m) => (
                <ProfileAvatar
                  key={m.id}
                  user={m.expand?.user}
                  size="xs"
                  className="border-2 border-white ring-1 ring-zinc-100"
                />
              ))}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between border-y border-zinc-200 bg-zinc-50/70 px-5 py-3">
        <h2 className="text-sm font-black">Publicações da comunidade</h2>
        <Button
          onClick={() => (user ? setCompose(true) : openAuth('login'))}
          size="sm"
          className="rounded-full bg-[#4d0cff] text-xs font-bold text-white hover:bg-[#3d00dc]"
        >
          <Plus className="mr-1 h-3.5 w-3.5" />
          Publicar
        </Button>
      </div>

      {posts.length ? (
        posts.map((post) => <PostCard key={post.id} post={post} />)
      ) : (
        <EmptyState
          icon={UsersRound}
          title="Ainda não há publicações nesta comunidade"
          description="Compartilhe uma ideia, clipe ou foto para dar o pontapé inicial na conversa!"
          action={
            <Button
              onClick={() => (user ? setCompose(true) : openAuth('login'))}
              className="rounded-full bg-[#4d0cff] font-bold text-xs"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Publicar agora
            </Button>
          }
        />
      )}

      {/* Modal de Membros */}
      <Dialog open={membersModalOpen} onOpenChange={setMembersModalOpen}>
        <DialogContent className="max-w-md max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="p-4 sm:p-6 pb-2 border-b">
            <DialogTitle className="flex items-center gap-2">
              <UsersRound className="h-5 w-5 text-[#4d0cff]" />
              Membros de {community.name}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {members.length > 0 ? (
              members.map((m) => {
                const u = m.expand?.user
                if (!u) return null
                return (
                  <div
                    key={m.id}
                    onClick={() => {
                      setMembersModalOpen(false)
                      navigate(`/perfil/${u.id}`)
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-zinc-50 cursor-pointer transition border border-transparent hover:border-zinc-200"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ProfileAvatar user={u} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold truncate text-zinc-900">
                            {u.name || u.username}
                          </p>
                          {u.is_premium && <VipBadge size="xs" />}
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate">@{u.username}</p>
                      </div>
                    </div>
                    {m.role === 'owner' || m.role === 'admin' ? (
                      <span className="rounded-full bg-violet-100 text-[#4d0cff] text-[10px] font-bold px-2 py-0.5">
                        {m.role === 'owner' ? 'Criador' : 'Admin'}
                      </span>
                    ) : null}
                  </div>
                )
              })
            ) : (
              <p className="text-center text-xs text-zinc-400 py-8">Nenhum membro listado ainda.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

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

      <EditCommunityDialog
        community={community}
        open={editOpen}
        onOpenChange={setEditOpen}
        editingAsAdmin={editingAsAdmin}
        onSaved={(updated) =>
          setCommunity((c) =>
            c ? { ...c, name: updated.name, description: updated.description } : c,
          )
        }
      />
    </div>
  )
}
