import { useEffect, useState, useMemo } from 'react'
import {
  Ban,
  Calendar,
  Check,
  Clock,
  Crown,
  Edit3,
  ExternalLink,
  Flame,
  Globe,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Lock,
  MessageCircle,
  Plus,
  Settings,
  ShieldAlert,
  Sparkles,
  Flag,
  MoreHorizontal,
  Star,
  Tv,
  HeartHandshake,
  UserCheck,
  UserPlus,
  UserX,
  Users2,
  Video,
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
import { Post, User, Community } from '@/types'
import {
  checkIsFollowing,
  getFollowersCount,
  getFollowingCount,
  getUserById,
  toggleFollow,
} from '@/services/users'
import { getPosts } from '@/services/posts'
import { checkIsBlocked, blockUser, unblockUser } from '@/services/blocks'
import { checkIsCreatorSubscriber, getSubscribersCount } from '@/services/subscriptions'
import { getCommunities } from '@/services/communities'
import CreatorStats from '@/components/CreatorStats'
import { avatarUrl, bannerUrl, communityImageUrl } from '@/lib/media'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import PostCard from '@/components/PostCard'
import CreatePostDialog from '@/components/CreatePostDialog'
import { ScheduledPostShareBlock } from '@/components/ScheduledPostShareBlock'
import CreatorSubscriptionCard from '@/components/CreatorSubscriptionCard'
import CreatorSubscriptionDialog from '@/components/CreatorSubscriptionDialog'
import EditSubscriptionSettingsDialog from '@/components/EditSubscriptionSettingsDialog'
import ProfileMediaGrid from '@/components/ProfileMediaGrid'
import ReportDialog from '@/components/ReportDialog'
import { CreatorDonationDialog } from '@/components/CreatorDonationDialog'
import SocialLinksDialog, { buildSocialUrl, SOCIAL_PLATFORMS } from '@/components/SocialLinksDialog'
import { CreatorBadgesCard, CreatorBadgesCompact } from '@/components/CreatorBadges'
import { FeaturedBadgesShowcase } from '@/components/FeaturedBadgesShowcase'
import { calculateCreatorBadges } from '@/services/creatorBadges'
import { CreatorBadgeStatus } from '@/types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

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
  const [reportProfileOpen, setReportProfileOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [composeOpen, setComposeOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<Post | null>(null)

  // Assinatura de criador
  const [isSubscribedToCreator, setIsSubscribedToCreator] = useState(false)
  const [subscribersCount, setSubscribersCount] = useState(0)
  const [subscribeModalOpen, setSubscribeModalOpen] = useState(false)
  const [donationModalOpen, setDonationModalOpen] = useState(false)
  const [editSubscriptionOpen, setEditSubscriptionOpen] = useState(false)
  const [socialLinksModalOpen, setSocialLinksModalOpen] = useState(false)

  // Comunidade/grupo do criador
  const [creatorCommunity, setCreatorCommunity] = useState<Community | null>(null)
  const [creatorBadges, setCreatorBadges] = useState<CreatorBadgeStatus[]>([])

  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'feed'

  const own = user?.id === profile?.id
  const isMutualBlocked = blockedByMe || blockedByThem

  const loadProfileData = async () => {
    if (!id) return
    const isOther = user && user.id !== id

    try {
      const [p, list, f, fg, isf, blockStatus, subStatus, subCount, commList] = await Promise.all([
        getUserById(id),
        getPosts({ filter: `author='${id}'`, perPage: 100, currentUserId: user?.id }),
        getFollowersCount(id),
        getFollowingCount(id),
        isOther ? checkIsFollowing(id) : Promise.resolve(false),
        isOther
          ? checkIsBlocked(id)
          : Promise.resolve({ blockedByMe: false, blockedByThem: false, isBlocked: false }),
        user ? checkIsCreatorSubscriber(user.id, id) : Promise.resolve(false),
        getSubscribersCount(id),
        getCommunities().catch(() => [] as Community[]),
      ])

      setProfile(p)
      setPosts(list)
      setFollowers(f)
      setFollowingCount(fg)
      setIsFollowing(isf)
      setBlockedByMe(blockStatus.blockedByMe)
      setBlockedByThem(blockStatus.blockedByThem)
      setIsSubscribedToCreator(subStatus)
      setSubscribersCount(subCount)

      // Identificar comunidade onde este criador é dono ou criador
      if (commList && commList.length > 0) {
        const found = commList.find((c) => c.owner === id) || null
        setCreatorCommunity(found)
      }

      // Calcular badges de conquistas do criador
      const badgesRes = await calculateCreatorBadges(id, p)
      setCreatorBadges(badgesRes.statuses)
    } catch (err) {
      console.error('Erro ao carregar perfil:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setLoading(true)
    loadProfileData()
  }, [id, user?.id])

  useEffect(() => {
    const handleGlobalFollow = (e: Event) => {
      const customEvent = e as CustomEvent<{ userId: string; following: boolean }>
      if (customEvent.detail && customEvent.detail.userId === id) {
        setIsFollowing(customEvent.detail.following)
      }
    }
    window.addEventListener('ctlabs:follow-change', handleGlobalFollow)
    return () => window.removeEventListener('ctlabs:follow-change', handleGlobalFollow)
  }, [id])

  // Posts agendados do próprio autor (ainda não publicados)
  const scheduledPosts = useMemo(() => {
    if (!own) return []
    const nowTime = Date.now()
    return posts
      .filter((p) => {
        if (!p.scheduled_at) return false
        const time = new Date(p.scheduled_at).getTime()
        return !isNaN(time) && time > nowTime
      })
      .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())
  }, [posts, own])

  // Posts ordenados: fixado primeiro, depois pela ordem de criação (exclui agendados futuros no feed geral)
  const sortedPosts = useMemo(() => {
    const nowTime = Date.now()
    const feedEligible = posts.filter((p) => {
      if (!p.scheduled_at) return true
      const time = new Date(p.scheduled_at).getTime()
      return isNaN(time) || time <= nowTime
    })
    return [...feedEligible].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1
      if (!a.pinned && b.pinned) return 1
      return new Date(b.created).getTime() - new Date(a.created).getTime()
    })
  }, [posts])

  // Contagem de mídias bloqueadas (fotos/vídeos exclusivos para não-assinantes)
  const lockedMediaCount = useMemo(() => {
    if (own || isSubscribedToCreator) return 0
    return posts.filter((p) => p.is_exclusive && (p.image || p.video)).length
  }, [posts, own, isSubscribedToCreator])

  const totalMediaCount = useMemo(() => {
    return posts.filter((p) => Boolean(p.image || p.video)).length
  }, [posts])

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
      window.dispatchEvent(
        new CustomEvent('ctlabs:follow-change', {
          detail: { userId: id, following: r.following },
        }),
      )
      toast({
        title: r.following
          ? `Você começou a seguir @${profile?.username || 'usuário'}!`
          : `Você deixou de seguir @${profile?.username || 'usuário'}.`,
      })
    } catch {
      toast({ title: 'Não foi possível atualizar', variant: 'destructive' })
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

  const handlePostMetricsChange = (postId: string, patch: Partial<Post>) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === postId) {
          return { ...p, ...patch }
        }
        // Se um post foi fixado, desfixar os demais do mesmo perfil
        if (patch.pinned && p.id !== postId) {
          return { ...p, pinned: false }
        }
        return p
      }),
    )
  }

  const handleEditPost = (post: Post) => {
    setEditingPost(post)
    setComposeOpen(true)
  }

  if (loading)
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#4d0cff]" />
      </div>
    )

  if (!profile)
    return (
      <div className="mx-auto max-w-[1080px] border-x">
        <PageHeader title="Perfil não encontrado" back />
      </div>
    )

  // Links do criador (plataforma de streaming + outros links)
  const streamPlatform = profile.stream_platform || 'kick'
  const streamUrl = profile.stream_url || null
  const displayChannelName = streamUrl
    ? streamUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')
    : `${streamPlatform}.com/${profile.username}`

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1140px] px-2 sm:px-4 py-3">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUNA PRINCIPAL (ESQUERDA / CENTRO) */}
        <div className="lg:col-span-8 space-y-4">
          {/* 0. VITRINE DE BADGES DESTACADOS NO TOPO DO PERFIL */}
          <FeaturedBadgesShowcase
            user={profile}
            badges={creatorBadges}
            isOwner={Boolean(own)}
            onUpdated={(newFeatured) => {
              setProfile((prev) => (prev ? { ...prev, featured_badges: newFeatured } : prev))
            }}
          />

          <div className="rounded-3xl border border-zinc-200 bg-white overflow-hidden shadow-xs">
            {/* 1. BANNER GRANDE NO TOPO */}
            <div className="relative h-48 sm:h-64 md:h-72 w-full bg-zinc-900 overflow-hidden">
              <img src={bannerUrl(profile)} alt="Banner" className="h-full w-full object-cover" />

              {/* Botão de voltar transparente no banner */}
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="absolute top-4 left-4 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white backdrop-blur-xs hover:bg-black/60 transition"
                aria-label="Voltar"
              >
                ‹
              </button>
            </div>

            {/* AVATAR SOBREPOSTO + BOTÕES DE AÇÃO À DIREITA */}
            <div className="px-5 sm:px-6 relative pb-4">
              <div className="flex justify-between items-end -mt-14 sm:-mt-16 mb-3">
                {/* Avatar circular sobreposto ao banner com badge Ctlabs OG se premium */}
                <div className="relative">
                  <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-full border-4 border-white bg-white shadow-md overflow-hidden">
                    <img
                      src={avatarUrl(profile)}
                      alt={profile.username}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  {/* Badge "VIP ⭐" sobreposto no avatar para usuários premium */}
                  {profile.is_premium && (
                    <span
                      className="absolute -top-1 -right-1 flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 font-black text-[9px] px-2 py-0.5 shadow-md border-2 border-white uppercase tracking-wider"
                      title="Membro VIP Ctlabs ⭐"
                    >
                      <Star className="h-2.5 w-2.5 fill-zinc-950 stroke-zinc-950" />
                      VIP ⭐
                    </span>
                  )}
                </div>

                {/* BOTÕES DE AÇÃO: Botão verde Inscrever-se + Mensagem */}
                <div className="flex items-center gap-2">
                  {own ? (
                    <div className="flex items-center gap-2">
                      <Button
                        onClick={() => setEditSubscriptionOpen(true)}
                        variant="outline"
                        size="sm"
                        className="rounded-full font-bold border-zinc-300 text-zinc-700 hover:border-emerald-500 hover:text-emerald-700"
                      >
                        <Settings className="mr-1.5 h-3.5 w-3.5" />
                        Gerenciar Assinatura
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-full font-bold text-zinc-700 hover:text-zinc-900 border-zinc-200"
                          >
                            <Edit3 className="mr-1.5 h-3.5 w-3.5" />
                            Editar perfil
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onSelect={() => setSocialLinksModalOpen(true)}
                          >
                            <Globe className="mr-2 h-4 w-4 text-[#4d0cff]" />
                            Redes Sociais
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onSelect={() => navigate('/configuracoes')}
                          >
                            <Settings className="mr-2 h-4 w-4 text-zinc-500" />
                            Editar Perfil &amp; Dados
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ) : (
                    <>
                      {/* Botão verde Inscrever-se estilo prints do Club */}
                      {isSubscribedToCreator ? (
                        <button
                          type="button"
                          onClick={() => setSubscribeModalOpen(true)}
                          className="h-9 px-4 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 font-black text-xs transition hover:bg-emerald-100 flex items-center gap-1.5"
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          <span>Inscrito</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSubscribeModalOpen(true)}
                          className="h-9 px-4 rounded-full bg-[#00ba51] hover:bg-[#009e44] text-white font-black text-xs shadow-sm transition transform active:scale-95 flex items-center gap-1.5"
                        >
                          <Star className="h-3.5 w-3.5 fill-white" />
                          <span>Inscrever-se</span>
                        </button>
                      )}

                      {/* Botão de Doação Avulsa */}
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            openAuth('login')
                            return
                          }
                          setDonationModalOpen(true)
                        }}
                        className="h-9 px-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 font-bold text-xs border border-rose-200 dark:border-rose-900/50 transition flex items-center gap-1.5 shadow-2xs"
                        title="Fazer uma doação avulsa para este criador"
                      >
                        <HeartHandshake className="h-4 w-4 text-rose-500" />
                        <span>Doar</span>
                      </button>

                      {/* Botão de Mensagem */}
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            openAuth('login')
                            return
                          }
                          navigate(`/conversas?user=${profile.id}`)
                        }}
                        aria-label="Enviar mensagem"
                        className="grid h-9 w-9 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-[#4d0cff] transition shadow-2xs"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>

                      {/* Botão seguir padrão secundário */}
                      <Button
                        onClick={follow}
                        variant={isFollowing ? 'outline' : 'secondary'}
                        size="sm"
                        className={cn(
                          'rounded-full font-bold text-xs h-9 px-3',
                          isFollowing
                            ? 'text-zinc-500'
                            : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800',
                        )}
                      >
                        {isFollowing ? 'Seguindo' : 'Seguir'}
                      </Button>

                      {/* Menu de moderação rápida do perfil (Denunciar / Bloquear) */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label="Opções de segurança e moderação do perfil"
                            className="grid h-9 w-9 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 transition shadow-2xs"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem
                            className="cursor-pointer text-red-600 focus:text-red-600"
                            onSelect={() => {
                              if (!user) {
                                openAuth('login')
                                return
                              }
                              setReportProfileOpen(true)
                            }}
                          >
                            <Flag className="mr-2 h-4 w-4 text-red-500" />
                            Denunciar perfil
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer text-red-600 focus:text-red-600"
                            onSelect={() => {
                              if (!user) {
                                openAuth('login')
                                return
                              }
                              setBlockConfirmOpen(true)
                            }}
                          >
                            <Ban className="mr-2 h-4 w-4 text-red-500" />
                            Bloquear @{profile.username}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </>
                  )}
                </div>
              </div>

              {/* NOME EM NEGRITO COM SELO DE VERIFICADO AZUL E BADGES DECORATIVOS */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h1
                    className={cn(
                      'text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2',
                      profile.is_premium
                        ? 'text-amber-600 dark:text-amber-400 drop-shadow-xs'
                        : 'text-zinc-900',
                    )}
                  >
                    <span>{profile.name || profile.username}</span>
                  </h1>

                  {profile.is_premium && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-xs font-black text-amber-800 shadow-2xs"
                      title="Assinante VIP Oficial do Ctlabs"
                    >
                      <Star className="h-3 w-3 fill-amber-500 text-amber-600" />
                      VIP ⭐
                    </span>
                  )}

                  {/* Selo azul de verificado com check branco como no print */}
                  {profile.verified && (
                    <span
                      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#1da1f2] text-white shadow-xs"
                      title="Verificado"
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                    </span>
                  )}

                  {/* Badges de conquistas compactos com tooltip */}
                  <CreatorBadgesCompact badges={creatorBadges} />

                  {/* Badge de Embaixador Oficial */}
                  {profile.is_ambassador && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 px-2.5 py-0.5 text-[11px] font-black text-white shadow-xs"
                      title={`Embaixador Oficial Ctlabs (${profile.ambassador_tier ? profile.ambassador_tier.toUpperCase() : 'BRONZE'})`}
                    >
                      <Sparkles className="h-3 w-3 text-amber-300" />
                      Embaixador{' '}
                      {profile.ambassador_tier ? profile.ambassador_tier.toUpperCase() : ''}
                    </span>
                  )}
                </div>

                {/* LINHA: "username · N Seguidores" */}
                <p className="text-xs font-semibold text-zinc-500">
                  {profile.username} · {followers} Seguidores
                </p>

                {/* LINHA DE LINKS SOCIAIS CLICÁVEIS DO PERFIL */}
                {(() => {
                  const savedLinks = (profile.social_links || {}) as Record<string, string>
                  const activePlatforms = SOCIAL_PLATFORMS.filter((p) => {
                    const val = savedLinks[p.key]
                    return Boolean(val && val.trim())
                  })

                  // Se houver links sociais salvos, renderiza pills/links com ícones e suporte a nova aba
                  if (activePlatforms.length > 0) {
                    const primary = activePlatforms[0]
                    const primaryUrl = buildSocialUrl(primary.key, savedLinks[primary.key])
                    const PrimaryIcon = primary.icon
                    const remainingCount = activePlatforms.length - 1

                    return (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 font-semibold pt-1.5">
                        <LinkIcon className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        {primaryUrl && (
                          <a
                            href={primaryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-zinc-800 hover:text-[#4d0cff] hover:underline transition font-bold"
                          >
                            <PrimaryIcon className="h-3.5 w-3.5 text-zinc-700" />
                            <span>
                              {primary.prefix}
                              {savedLinks[primary.key]}
                            </span>
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </a>
                        )}

                        {/* Demais links ou popover/chips clicáveis */}
                        {remainingCount > 0 && (
                          <div className="flex items-center gap-1.5">
                            {activePlatforms.slice(1).map((plat) => {
                              const url = buildSocialUrl(plat.key, savedLinks[plat.key])
                              const Icon = plat.icon
                              if (!url) return null
                              return (
                                <a
                                  key={plat.key}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`${plat.label}: ${savedLinks[plat.key]}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition"
                                >
                                  <Icon className="h-3 w-3 text-zinc-800" />
                                  <span className="text-[11px] font-bold">{plat.label}</span>
                                </a>
                              )
                            })}
                          </div>
                        )}

                        {/* Botão de atalho para o dono editar seus links */}
                        {own && (
                          <button
                            type="button"
                            onClick={() => setSocialLinksModalOpen(true)}
                            className="text-[11px] text-[#4d0cff] hover:underline font-bold ml-1"
                          >
                            Editar links
                          </button>
                        )}
                      </div>
                    )
                  }

                  // Fallback: se não tiver social_links cadastrados, exibe o link do canal de stream se existir ou prompt para adicionar se for o dono
                  return (
                    <div className="flex items-center gap-1.5 text-xs text-zinc-600 font-semibold pt-1">
                      <LinkIcon className="h-3.5 w-3.5 text-zinc-400" />
                      <a
                        href={streamUrl || `https://${streamPlatform}.com/${profile.username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-700 hover:text-[#4d0cff] hover:underline"
                      >
                        {displayChannelName}
                      </a>
                      {own ? (
                        <button
                          type="button"
                          onClick={() => setSocialLinksModalOpen(true)}
                          className="text-[11px] text-[#4d0cff] hover:underline font-bold ml-1"
                        >
                          + Adicionar redes sociais
                        </button>
                      ) : null}
                    </div>
                  )
                })()}

                {/* BIO ABAIXO */}
                <p className="pt-2 text-xs sm:text-sm text-zinc-800 whitespace-pre-wrap leading-relaxed max-w-xl">
                  {profile.bio ||
                    'Country style & a little trouble 🤠 The only place I answer y’all 💚 Say hi!'}
                </p>

                {/* BADGE DE TRANSMISSÃO AO VIVO (SE TIVER) */}
                {profile.is_live && profile.stream_url && (
                  <div className="pt-2">
                    <a
                      href={profile.stream_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-[#ff2449] px-4 py-1.5 text-xs font-black text-white hover:bg-rose-600 transition shadow-xs"
                    >
                      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                      LIVE · Assistir transmissão
                    </a>
                  </div>
                )}
              </div>

              {/* CARD DA COMUNIDADE/GRUPO DO CRIADOR (como no print) */}
              {creatorCommunity && (
                <div className="mt-4 rounded-2xl bg-zinc-50 border border-zinc-200 p-3 sm:p-4 flex items-center justify-between gap-3 hover:bg-zinc-100/70 transition">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={communityImageUrl(creatorCommunity)}
                      alt={creatorCommunity.name}
                      className="h-12 w-12 rounded-xl object-cover border border-zinc-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-black text-zinc-900 truncate">
                        💕{creatorCommunity.name}💕{' '}
                        <span className="text-[11px] font-normal text-zinc-500">
                          · {creatorCommunity.members_count || 19} Membros
                        </span>
                      </p>
                      <p className="text-[11px] text-zinc-500 line-clamp-1 mt-0.5">
                        {creatorCommunity.description ||
                          "You're here for the fun, my mid gaming skills, and witty sarcasm 🌸"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/comunidade/${creatorCommunity.slug}`)}
                    className="shrink-0 text-xs font-bold text-zinc-700 hover:text-[#4d0cff] flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-white transition"
                  >
                    <span>Explorar</span>
                    <span className="font-bold text-sm">›</span>
                  </button>
                </div>
              )}
            </div>

            {/* ABAS DO PERFIL: Feed e Mídia 🔒 N (estilo Club) */}
            <div className="flex items-center border-t border-zinc-200 text-sm font-black px-4">
              <button
                type="button"
                onClick={() => setSearchParams({ tab: 'feed' })}
                className={cn(
                  'flex items-center gap-2 py-3 px-6 border-b-2 transition -mb-[1px]',
                  activeTab === 'feed'
                    ? 'border-[#4d0cff] text-[#4d0cff]'
                    : 'border-transparent text-zinc-500 hover:text-zinc-900',
                )}
              >
                <span>Feed</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchParams({ tab: 'midia' })}
                className={cn(
                  'flex items-center gap-2 py-3 px-6 border-b-2 transition -mb-[1px]',
                  activeTab === 'midia'
                    ? 'border-[#4d0cff] text-[#4d0cff]'
                    : 'border-transparent text-zinc-500 hover:text-zinc-900',
                )}
              >
                <span>Mídia</span>
                {lockedMediaCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 text-zinc-700 px-2 py-0.5 text-xs font-bold">
                    <Lock className="h-3 w-3 text-zinc-500" />
                    {lockedMediaCount}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-zinc-400">({totalMediaCount})</span>
                )}
              </button>

              {own && (
                <>
                  <button
                    type="button"
                    onClick={() => setSearchParams({ tab: 'agendados' })}
                    className={cn(
                      'flex items-center gap-2 py-3 px-6 border-b-2 transition -mb-[1px]',
                      activeTab === 'agendados'
                        ? 'border-[#4d0cff] text-[#4d0cff]'
                        : 'border-transparent text-zinc-500 hover:text-zinc-900',
                    )}
                  >
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    <span>Agendados</span>
                    {scheduledPosts.length > 0 && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-xs font-black">
                        {scheduledPosts.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSearchParams({ tab: 'criador' })}
                    className={cn(
                      'flex items-center gap-2 py-3 px-6 border-b-2 transition -mb-[1px]',
                      activeTab === 'criador'
                        ? 'border-[#4d0cff] text-[#4d0cff]'
                        : 'border-transparent text-zinc-500 hover:text-zinc-900',
                    )}
                  >
                    <Crown className="h-3.5 w-3.5 text-amber-500" />
                    <span>Painel do Criador</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* CONTEÚDO DAS ABAS */}
          {activeTab === 'criador' && own ? (
            <div className="p-4 bg-white rounded-3xl border border-zinc-200 shadow-xs">
              <CreatorDashboard userId={profile.id} isOwnProfile={true} />
            </div>
          ) : activeTab === 'agendados' && own ? (
            scheduledPosts.length > 0 ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900">
                  <p className="font-bold flex items-center gap-1.5 mb-1">
                    <Clock className="h-4 w-4 text-amber-600" />
                    Suas publicações programadas
                  </p>
                  <p className="text-amber-800">
                    Estes posts são visíveis apenas para você e serão publicados automaticamente no
                    feed quando o horário marcado for atingido. Você pode publicar agora ou cancelar
                    pelo menu do post.
                  </p>
                </div>
                {scheduledPosts.map((post) => (
                  <div
                    key={post.id}
                    className="rounded-3xl border border-zinc-200 bg-white overflow-hidden shadow-xs"
                  >
                    <PostCard
                      post={post}
                      onMetricsChange={handlePostMetricsChange}
                      onEdit={handleEditPost}
                    />
                    <div className="border-t border-zinc-100 p-3 dark:border-zinc-800">
                      <ScheduledPostShareBlock post={post} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-20 text-center text-sm text-zinc-400 bg-white rounded-3xl border border-zinc-200 p-6">
                <Calendar className="h-8 w-8 text-zinc-300 mx-auto mb-2" />
                <p className="font-bold text-zinc-700">Nenhum post agendado no momento</p>
                <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                  Ao criar uma publicação, você pode ativar a opção "Agendar publicação" para
                  programar o envio para qualquer data e hora futura.
                </p>
              </div>
            )
          ) : activeTab === 'midia' ? (
            <ProfileMediaGrid
              posts={posts}
              isSubscribed={isSubscribedToCreator}
              isOwner={own}
              creatorName={profile.username}
              onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
            />
          ) : isMutualBlocked ? (
            <div className="py-20 text-center text-sm text-zinc-400 bg-white rounded-3xl border border-zinc-200">
              Publicações ocultas devido a bloqueio ativo.
            </div>
          ) : sortedPosts.length ? (
            <div className="space-y-3">
              {sortedPosts.map((post) => (
                <div
                  key={post.id}
                  className="rounded-3xl border border-zinc-200 bg-white overflow-hidden shadow-xs"
                >
                  <PostCard
                    post={post}
                    onMetricsChange={handlePostMetricsChange}
                    onEdit={handleEditPost}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="py-20 text-center text-sm text-zinc-400 bg-white rounded-3xl border border-zinc-200">
              Nenhuma publicação ainda.
            </div>
          )}
        </div>

        {/* COLUNA DIREITA NO DESKTOP: CARD DE ASSINATURA (estilo print) + BADGES */}
        <div className="lg:col-span-4 space-y-4">
          <CreatorSubscriptionCard
            creator={profile}
            subscribersCount={subscribersCount}
            isSubscribed={isSubscribedToCreator}
            onOpenSubscribeModal={() => setSubscribeModalOpen(true)}
          />

          {/* Card com grade de badges de conquistas do criador */}
          <CreatorBadgesCard badges={creatorBadges} userName={profile.name || profile.username} />

          {/* Stats adicionais do criador no perfil */}
          {own && <CreatorStats userId={profile.id} />}
        </div>
      </div>

      {own && (
        <CreatePostDialog
          open={composeOpen}
          onOpenChange={(next) => {
            setComposeOpen(next)
            if (!next) setEditingPost(null)
          }}
          initialData={editingPost ? { editPost: editingPost } : undefined}
          onCreated={(updated) =>
            setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
          }
        />
      )}

      {/* MODAL DE ASSINATURA (estilo do primeiro print com fotos borradas e checkout simulado) */}
      <CreatorSubscriptionDialog
        creator={profile}
        open={subscribeModalOpen}
        onOpenChange={setSubscribeModalOpen}
        isSubscribed={isSubscribedToCreator}
        subscribersCount={subscribersCount}
        creatorPosts={posts}
        onSuccess={() => {
          setIsSubscribedToCreator(true)
          setSubscribersCount((c) => c + 1)
          loadProfileData()
        }}
      />

      {/* DIÁLOGO DE DOAÇÃO AVULSA AO CRIADOR (Fluxo de 3 passos com simulação explícita) */}
      {profile && (
        <CreatorDonationDialog
          creator={profile}
          open={donationModalOpen}
          onOpenChange={setDonationModalOpen}
          onDonated={() => {
            loadProfileData()
          }}
        />
      )}

      {/* MODAL DE CONFIGURAÇÃO DE ASSINATURA DO CRIADOR */}
      {own && (
        <EditSubscriptionSettingsDialog
          user={profile}
          open={editSubscriptionOpen}
          onOpenChange={setEditSubscriptionOpen}
          onUpdated={(updated) => {
            setProfile(updated)
            loadProfileData()
          }}
        />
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

      {/* Denúncia de perfil */}
      <ReportDialog
        postId={posts[0]?.id || 'profile_report'}
        open={reportProfileOpen}
        onOpenChange={setReportProfileOpen}
      />

      {/* Modal de Redes Sociais do Perfil */}
      {own && profile && (
        <SocialLinksDialog
          user={profile}
          open={socialLinksModalOpen}
          onOpenChange={setSocialLinksModalOpen}
          onUpdated={(updated) => {
            setProfile(updated)
            loadProfileData()
          }}
        />
      )}
    </div>
  )
}
