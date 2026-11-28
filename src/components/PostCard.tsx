import React, { useEffect, useState } from 'react'
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Heart,
  Languages,
  Lock,
  Mic,
  MessageCircle,
  Loader2,
  Repeat2,
  Send,
  ShieldCheck,
  ShoppingBag,
  Plus,
  Check,
  Star,
  Sparkles,
  Rocket,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Post, PostBundle } from '@/types'
import {
  avatarUrl,
  postAudioUrl,
  postImageCarouselUrls,
  postImageUrl,
  postVideoUrl,
  timeAgo,
} from '@/lib/media'
import { renderMarkdownContent } from '@/lib/markdown'
import { PREMIUM_PLAN, formatBRL } from '@/lib/monetization'
import { checkIsLiked, toggleLike } from '@/services/posts'
import {
  hasPurchasedPost,
  purchasePost,
  unlockPostWithSubscription,
} from '@/services/recommendationPosts'
import { checkIsCreatorSubscriber } from '@/services/subscriptions'
import {
  getBundlesForPost,
  getUserAvailableBundleCredits,
  unlockPostWithBundleCredit,
  UserBundleCreditsInfo,
} from '@/services/bundles'
import { Globe2, Layers } from 'lucide-react'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'
import { checkIsPostSaved, savePost, unsavePost } from '@/services/preferences'
import BundleCheckoutDialog from '@/components/BundleCheckoutDialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { checkIsFollowing, toggleFollow } from '@/services/users'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { BoostPostDialog } from '@/components/ads/BoostPostDialog'
import {
  getBoostPackage,
  getPostBoostInfo,
  isBoostActive,
  type PostBoostInfo,
} from '@/services/boost'
import CommentsDialog from '@/components/CommentsDialog'
import PollCard from '@/components/PollCard'
import ShareDialog from '@/components/ShareDialog'
import PublishViaConnectorDialog from '@/components/PublishViaConnectorDialog'
import ProfileAvatar from '@/components/ProfileAvatar'
import { PostMenu } from '@/components/PostExtras'
import AudioPlayer from '@/components/AudioPlayer'
import VipBadge from '@/components/VipBadge'
import { extractFirstUrl, parseLinkMetadata, LinkPreviewCard } from '@/components/LinkPreviewCard'
import EmbedRenderer from '@/components/EmbedRenderer'
import PostImageCarousel from '@/components/posts/PostImageCarousel'

function PostCard({
  post,
  onMetricsChange,
  isAuthorFollowed,
  onFollowToggleChange,
  recommendationReason,
  onMutedTopic,
  onEdit,
}: {
  post: Post
  onMetricsChange?: (id: string, patch: Partial<Post>) => void
  isAuthorFollowed?: boolean
  onFollowToggleChange?: (authorId: string, isFollowing: boolean) => void
  recommendationReason?: string | null
  onMutedTopic?: (topic: string) => void
  onEdit?: (post: Post) => void
}) {
  const author = post.expand?.author
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [liked, setLiked] = useState(false)
  const [likesCount, setLikesCount] = useState(post.likes_count || 0)
  const [following, setFollowing] = useState(Boolean(isAuthorFollowed))
  const [followLoading, setFollowLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveLoading, setSaveLoading] = useState(false)
  const [savesCount, setSavesCount] = useState(0)

  const [commentsOpen, setCommentsOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [publishViaOpen, setPublishViaOpen] = useState(false)
  const [translated, setTranslated] = useState(false)
  const [purchased, setPurchased] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [checkoutStep, setCheckoutStep] = useState<'resumo' | 'confirmar' | 'concluido'>('resumo')
  const [card, setCard] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })
  const [submitting, setSubmitting] = useState(false)
  const [articleExpanded, setArticleExpanded] = useState(false)
  const [postBundles, setPostBundles] = useState<PostBundle[]>([])
  const [selectedBundle, setSelectedBundle] = useState<PostBundle | null>(null)
  const [bundleCheckoutOpen, setBundleCheckoutOpen] = useState(false)

  // Desbloqueio via créditos de pacote adquirido
  const [availableBundleCredits, setAvailableBundleCredits] = useState<UserBundleCreditsInfo[]>([])
  const [checkingBundleCredits, setCheckingBundleCredits] = useState(false)
  const [bundleCreditDialogOpen, setBundleCreditDialogOpen] = useState(false)
  const [selectedBundleCredit, setSelectedBundleCredit] = useState<UserBundleCreditsInfo | null>(
    null,
  )
  const [unlockingWithCredit, setUnlockingWithCredit] = useState(false)

  // Desbloqueio direto por assinatura ativa do criador
  const [isCreatorSubscriber, setIsCreatorSubscriber] = useState(false)
  const [unlockingWithSubscription, setUnlockingWithSubscription] = useState(false)

  // Impulsionamento (SIMULADO — Ctlabs Cash)
  const [boostOpen, setBoostOpen] = useState(false)
  const [boostInfo, setBoostInfo] = useState<PostBoostInfo | null>(
    post.boost_package
      ? {
          packageId: post.boost_package as PostBoostInfo['packageId'],
          expiresAt: post.boost_expires || null,
          costCents: post.boost_cost_cents || 0,
        }
      : null,
  )
  const boostActive = isBoostActive(boostInfo)
  const boostPack = getBoostPackage(boostInfo?.packageId)

  const carouselImages = postImageCarouselUrls(post)
  const image = carouselImages.length > 0 ? '' : postImageUrl(post)
  const isOwnPost = user?.id === author?.id
  const isExclusive = Boolean(post.is_exclusive) && !isOwnPost && !user?.is_premium
  const isPaidPost = Boolean(post.is_paid) && !isOwnPost && !purchased

  // Extração de link embutido (Kick, Twitch, YouTube, ou URL no conteúdo/stream_url)
  const detectedUrl = extractFirstUrl(post.content, post.stream_url)
  const linkMetadata = detectedUrl ? parseLinkMetadata(detectedUrl, post.stream_title) : null

  // Atualiza estados locais se as props mudarem
  useEffect(() => {
    setLikesCount(post.likes_count || 0)
  }, [post.likes_count])

  useEffect(() => {
    if (isAuthorFollowed !== undefined) {
      setFollowing(isAuthorFollowed)
    }
  }, [isAuthorFollowed])

  useEffect(() => {
    if (!user) return
    checkIsLiked(post.id)
      .then(setLiked)
      .catch(() => {})
    checkIsPostSaved(post.id)
      .then(setSaved)
      .catch(() => {})

    if (author && author.id !== user.id && isAuthorFollowed === undefined) {
      checkIsFollowing(author.id)
        .then(setFollowing)
        .catch(() => {})
    }
    if (isOwnPost) {
      getPostBoostInfo(post.id)
        .then(setBoostInfo)
        .catch(() => {})
    }
    if (post.is_paid) {
      hasPurchasedPost(post.id)
        .then(setPurchased)
        .catch(() => {})
      getBundlesForPost(post.id)
        .then(setPostBundles)
        .catch(() => {})
      if (user?.id) {
        getUserAvailableBundleCredits(post.id)
          .then(setAvailableBundleCredits)
          .catch(() => {})
        if (author?.id) {
          checkIsCreatorSubscriber(author.id)
            .then(setIsCreatorSubscriber)
            .catch(() => {})
        }
      }
    }
  }, [post.id, author?.id, user?.id, post.is_paid, isAuthorFollowed, isOwnPost])

  // Escuta eventos globais para sincronizar em tempo real entre cards
  useEffect(() => {
    const handleGlobalFollow = (e: Event) => {
      const customEvent = e as CustomEvent<{ userId: string; following: boolean }>
      if (customEvent.detail && customEvent.detail.userId === author?.id) {
        setFollowing(customEvent.detail.following)
      }
    }
    const handleGlobalSave = (e: Event) => {
      const customEvent = e as CustomEvent<{ postId: string; saved: boolean }>
      if (customEvent.detail && customEvent.detail.postId === post.id) {
        setSaved(customEvent.detail.saved)
      }
    }

    window.addEventListener('ctlabs:follow-change', handleGlobalFollow)
    window.addEventListener('ctlabs:save-change', handleGlobalSave)
    return () => {
      window.removeEventListener('ctlabs:follow-change', handleGlobalFollow)
      window.removeEventListener('ctlabs:save-change', handleGlobalSave)
    }
  }, [author?.id, post.id])

  const requireAuth = () => {
    if (!user) {
      openAuth('login')
      return false
    }
    return true
  }

  const like = async () => {
    if (!requireAuth()) return
    if (author?.id) {
      try {
        const { checkIsBlocked } = await import('@/services/blocks')
        const blockStatus = await checkIsBlocked(author.id)
        if (blockStatus.isBlocked) {
          toast({
            title: 'Ação não permitida',
            description: 'Não é possível curtir publicações de usuários bloqueados.',
            variant: 'destructive',
          })
          return
        }
      } catch {
        // fallback
      }
    }
    const previous = liked
    const newLiked = !previous
    const newCount = Math.max(0, likesCount + (newLiked ? 1 : -1))
    setLiked(newLiked)
    setLikesCount(newCount)
    onMetricsChange?.(post.id, { likes_count: newCount })

    try {
      const result = await toggleLike(post.id)
      setLiked(result.liked)
    } catch {
      setLiked(previous)
      setLikesCount(likesCount)
      toast({ title: 'Não foi possível curtir', variant: 'destructive' })
    }
  }

  const handleFollowToggle = async () => {
    if (!requireAuth() || !author || followLoading) return
    setFollowLoading(true)
    const previous = following
    setFollowing(!previous)
    try {
      const result = await toggleFollow(author.id)
      setFollowing(result.following)
      window.dispatchEvent(
        new CustomEvent('ctlabs:follow-change', {
          detail: { userId: author.id, following: result.following },
        }),
      )
      onFollowToggleChange?.(author.id, result.following)
      toast({
        title: result.following
          ? `Agora você segue @${author.username || 'criador'}`
          : `Você deixou de seguir @${author.username || 'criador'}.`,
      })
    } catch {
      setFollowing(previous)
      toast({ title: 'Não foi possível atualizar seguidor', variant: 'destructive' })
    } finally {
      setFollowLoading(false)
    }
  }

  const handleToggleSave = async () => {
    if (!requireAuth() || saveLoading) return
    setSaveLoading(true)
    const previous = saved
    const nextSaved = !previous
    setSaved(nextSaved)
    setSavesCount((prev) => Math.max(0, prev + (nextSaved ? 1 : -1)))

    try {
      if (nextSaved) {
        await savePost(post.id)
        window.dispatchEvent(
          new CustomEvent('ctlabs:save-change', {
            detail: { postId: post.id, saved: true },
          }),
        )
        toast({
          title: 'Post salvo!',
          description: 'Acesse em Salvos no menu lateral.',
        })
      } else {
        await unsavePost(post.id)
        window.dispatchEvent(
          new CustomEvent('ctlabs:save-change', {
            detail: { postId: post.id, saved: false },
          }),
        )
        toast({ title: 'Post removido dos salvos' })
      }
    } catch {
      setSaved(previous)
      setSavesCount((prev) => Math.max(0, prev + (previous ? 1 : -1)))
      toast({ title: 'Não foi possível atualizar salvamento', variant: 'destructive' })
    } finally {
      setSaveLoading(false)
    }
  }

  const share = () => {
    if (!requireAuth()) return
    setShareOpen(true)
  }

  const openBoostDialog = () => {
    if (!requireAuth()) return
    setBoostOpen(true)
  }

  const handleUnlockWithSubscription = async () => {
    if (!requireAuth()) return
    setUnlockingWithSubscription(true)
    try {
      await unlockPostWithSubscription(post.id)
      setPurchased(true)
      toast({
        title: 'Post desbloqueado com sucesso!',
        description: 'Você tem acesso liberado com o seu plano de assinante deste criador.',
      })
    } catch (err: any) {
      toast({
        title: 'Não foi possível desbloquear',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setUnlockingWithSubscription(false)
    }
  }

  const openUnlock = async () => {
    if (!requireAuth()) return

    // 1. Se for assinante ativo do criador, desbloqueia direto sem passar pelo checkout!
    if (isCreatorSubscriber) {
      await handleUnlockWithSubscription()
      return
    }

    // 2. Se não for assinante, verificar se é assinante no banco caso ainda não tenha verificado
    if (author?.id) {
      setCheckingBundleCredits(true)
      try {
        const sub = await checkIsCreatorSubscriber(author.id)
        if (sub) {
          setIsCreatorSubscriber(true)
          await handleUnlockWithSubscription()
          setCheckingBundleCredits(false)
          return
        }
      } catch {
        // segue para créditos de pacotes
      }
    }

    // 3. ANTES de abrir o checkout de compra avulsa: verificar se há créditos disponíveis em pacotes
    setCheckingBundleCredits(true)
    try {
      const credits = await getUserAvailableBundleCredits(post.id)
      setAvailableBundleCredits(credits)

      if (credits.length > 0) {
        // Possui crédito disponível! Oferece desbloquear consumindo 1 crédito do pacote
        setSelectedBundleCredit(credits[0])
        setBundleCreditDialogOpen(true)
        return
      }
    } catch {
      // fallback para checkout avulso se falhar
    } finally {
      setCheckingBundleCredits(false)
    }

    // Se não tiver pacote com créditos nem assinatura, abre checkout de compra avulsa normal
    setCheckoutStep('resumo')
    setCard('')
    setCheckoutOpen(true)
  }

  const confirmUnlockWithBundleCredit = async () => {
    if (!selectedBundleCredit) return
    setUnlockingWithCredit(true)
    try {
      await unlockPostWithBundleCredit(post.id, selectedBundleCredit)
      setPurchased(true)
      // Atualiza o saldo restante do pacote localmente
      setAvailableBundleCredits((prev) =>
        prev
          .map((c) =>
            c.bundlePurchaseId === selectedBundleCredit.bundlePurchaseId
              ? {
                  ...c,
                  usedCredits: c.usedCredits + 1,
                  remainingCredits: Math.max(0, c.remainingCredits - 1),
                }
              : c,
          )
          .filter((c) => c.remainingCredits > 0),
      )
      setBundleCreditDialogOpen(false)
      toast({
        title: 'Post desbloqueado com sucesso!',
        description: `1 crédito foi consumido do combo "${selectedBundleCredit.bundleTitle}". Saldo restante: ${Math.max(0, selectedBundleCredit.remainingCredits - 1)} créditos.`,
      })
    } catch (err: any) {
      toast({
        title: 'Não foi possível desbloquear com créditos',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setUnlockingWithCredit(false)
    }
  }

  const confirmUnlock = async () => {
    if (!paymentDetails.isReady) {
      toast({
        title: 'Atenção',
        description: 'Verifique os dados do pagamento antes de prosseguir.',
        variant: 'destructive',
      })
      return
    }
    setSubmitting(true)
    try {
      const price = post.price_cents || 0
      if (paymentMethod === 'ctlabs_cash' && user?.id) {
        await debitCtlabsCashBalance(price, user.id)
      }
      await purchasePost(post.id, price, paymentMethod)
      setPurchased(true)
      setCheckoutStep('concluido')
    } catch (err: any) {
      toast({
        title: 'Não foi possível concluir o desbloqueio',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  // Valor do ClubCash / Gorjetas do post para o badge flutuante
  const postRewardValue = (post.reposts_count || 0) + (post.shares_count || 0)

  return (
    <article className="border-b border-zinc-100 bg-white px-3 py-2.5 sm:px-6 sm:py-3.5 transition hover:bg-zinc-50/20">
      {/* Seção discreta "Porque você está vendo isso" */}
      {recommendationReason && (
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-violet-600 dark:text-violet-400 bg-violet-50/70 dark:bg-violet-950/20 rounded-lg px-2.5 py-1 w-fit">
          <Sparkles className="h-3 w-3 text-violet-500" />
          <span>{recommendationReason}</span>
        </div>
      )}

      {/* 1. CABEÇALHO DO CARD (estilo prints do Club) */}
      <header className="flex items-center gap-2 sm:gap-3">
        {/* Avatar circular com badge "+" de seguir no canto inferior direito/esquerdo */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => author && navigate(`/perfil/${author.id}`)}
            className={cn(
              'relative block h-9 w-9 sm:h-11 sm:w-11 rounded-full',
              author?.is_live && 'ring-2 ring-[#ff2449] ring-offset-2',
            )}
            aria-label={`Ver perfil de ${author?.username || 'usuário'}`}
          >
            <img
              src={avatarUrl(author)}
              alt=""
              className="h-full w-full rounded-full object-cover bg-violet-100"
            />
            {author?.is_live && (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-sm bg-[#ff2449] px-1 py-0.5 text-[7px] font-black leading-none text-white">
                LIVE
              </span>
            )}
          </button>

          {/* Badge "+" estilo Club sobreposto no canto inferior do avatar (apenas se não for o próprio usuário e não estiver seguindo) */}
          {user?.id !== author?.id && author && !following && (
            <button
              type="button"
              onClick={handleFollowToggle}
              title="Seguir autor"
              disabled={followLoading}
              className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black text-white shadow-sm ring-2 ring-white transition hover:scale-110 active:scale-95"
            >
              <Plus className="h-2.5 w-2.5 stroke-[3]" />
            </button>
          )}
        </div>

        {/* Nome do autor em negrito, selo de verificado e tempo relativo */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => author && navigate(`/perfil/${author.id}`)}
              className={cn(
                'truncate text-[15px] font-bold hover:underline flex items-center gap-1',
                author?.is_premium
                  ? 'text-amber-600 dark:text-amber-400 font-extrabold'
                  : 'text-zinc-900',
              )}
            >
              <span>{author?.username || author?.name || 'usuário'}</span>
            </button>

            {/* Selo VIP ⭐ para autores premium em todos os posts */}
            {author?.is_premium && <VipBadge />}

            {/* Selo verificado circular azul/roxo com check branco */}
            {author?.verified && (
              <span
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#5b1cff] text-white shadow-xs"
                title="Perfil verificado"
              >
                <Check className="h-2.5 w-2.5 stroke-[3.5]" />
              </span>
            )}

            {post.pinned && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 border border-amber-200"
                title="Publicação fixada no topo"
              >
                Fixado 📌
              </span>
            )}

            {post.scheduled_at && new Date(post.scheduled_at).getTime() > Date.now() && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200"
                title={`Agendado para ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(post.scheduled_at))}`}
              >
                🕒 Agendado (
                {new Intl.DateTimeFormat('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }).format(new Date(post.scheduled_at))}
                )
              </span>
            )}

            <span className="text-zinc-400 text-xs">·</span>
            <span className="text-xs font-medium text-zinc-500">{timeAgo(post.created)}</span>
            {post.edited && (
              <span
                className="text-[11px] italic text-zinc-400"
                title="Esta publicação foi editada pelo autor"
              >
                · editado
              </span>
            )}
          </div>

          {post.expand?.community && (
            <button
              type="button"
              onClick={() => navigate(`/comunidade/${post.expand?.community?.slug}`)}
              className="block truncate text-[11px] font-bold text-[#4d0cff] hover:underline"
            >
              em {post.expand.community.name}
            </button>
          )}
        </div>

        {/* À direita: botão "Seguir" em texto roxo/negrito e menu ⋯ */}
        <div className="flex items-center gap-1.5 shrink-0">
          {user?.id !== author?.id && author && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleFollowToggle()
              }}
              disabled={followLoading}
              aria-label={
                following ? `Deixar de seguir @${author.username}` : `Seguir @${author.username}`
              }
              className={cn(
                'rounded-full px-3 py-1 text-[12px] font-black transition disabled:opacity-50',
                following
                  ? 'border border-zinc-200 bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900'
                  : 'bg-[#4d0cff] text-white hover:bg-[#3d00dc] shadow-2xs',
              )}
            >
              {following ? 'Seguindo' : 'Seguir'}
            </button>
          )}

          <PostMenu
            post={post}
            onReposted={() => {
              onMetricsChange?.(post.id, {
                reposts_count: (post.reposts_count || 0) + 1,
              })
            }}
            onBlocked={() => {
              onMetricsChange?.(post.id, { is_hidden_by_block: true } as any)
            }}
            onPinToggled={(pId, isPinned) => {
              onMetricsChange?.(pId, { pinned: isPinned })
            }}
            onEdit={onEdit}
            onPostUpdated={(updated) => {
              onMetricsChange?.(updated.id, updated)
            }}
            onPostDeleted={(pId) => {
              onMetricsChange?.(pId, { is_hidden_by_block: true } as any)
            }}
            onMutedTopic={onMutedTopic}
            onHideAuthor={(authorId) => {
              onMetricsChange?.(post.id, { is_hidden_by_block: true } as any)
            }}
          />
        </div>
      </header>

      {/* 2. CONTEÚDO: Texto do post acima da mídia com marcações @ estilizadas */}
      <div className="mt-2 text-zinc-900">
        {post.is_exclusive && (
          <span
            className={cn(
              'mb-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide',
              isExclusive ? 'bg-amber-100 text-amber-700' : 'bg-violet-100 text-[#4d0cff]',
            )}
          >
            <Crown className="h-3 w-3" />
            {isExclusive ? 'Exclusivo · Assinantes' : 'Exclusivo'}
          </span>
        )}

        {post.is_paid && !post.is_exclusive && (
          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-[#4d0cff]">
            <ShoppingBag className="h-3 w-3" />
            {isPaidPost ? `Post pago · ${formatBRL(post.price_cents || 0)}` : 'Adquirido'}
          </span>
        )}

        {boostActive && (
          <span
            className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-800 shadow-2xs"
            title={
              boostPack
                ? `Impulsionado — pacote ${boostPack.label} até ${boostInfo?.expiresAt ? new Date(boostInfo.expiresAt).toLocaleDateString('pt-BR') : '—'} (simulado)`
                : 'Publicação impulsionada (simulado)'
            }
          >
            <Rocket className="h-3 w-3 text-amber-600" />
            <span>Impulsionado</span>
            {boostPack && (
              <span className="font-bold normal-case text-amber-700">· {boostPack.label}</span>
            )}
          </span>
        )}

        {post.is_sponsored && (
          <span
            className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-emerald-800 shadow-2xs"
            title={post.sponsor_name ? `Patrocinado por ${post.sponsor_name}` : 'Post Patrocinado'}
          >
            <Sparkles className="h-3 w-3 text-emerald-600" />
            <span>Patrocinado</span>
            {post.sponsor_name && (
              <>
                <span className="text-emerald-400">·</span>
                <span className="normal-case font-bold text-emerald-900">{post.sponsor_name}</span>
              </>
            )}
          </span>
        )}

        {isExclusive ? (
          <div className="relative mt-2 overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
            <div className="pointer-events-none absolute inset-0 select-none backdrop-blur-[6px]">
              <p className="whitespace-pre-wrap px-3 text-[15px] leading-6 text-zinc-500">
                {post.content?.slice(0, 180) || 'Conteúdo exclusivo para assinantes.'}
              </p>
            </div>
            <div className="relative flex flex-col items-center gap-3 py-4 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#4d0cff] text-white">
                <Lock className="h-5 w-5" />
              </span>
              <p className="text-sm font-black text-zinc-800">Post exclusivo para assinantes</p>
              <p className="max-w-xs text-xs leading-5 text-zinc-500">
                Assine o {PREMIUM_PLAN.name} por {PREMIUM_PLAN.label} e desbloqueie conteúdo
                exclusivo de criadores como @{author?.username || 'criador'}.
              </p>
              <button
                type="button"
                onClick={() => (user ? navigate('/configuracoes#assinatura') : openAuth('login'))}
                className="rounded-full bg-[#4d0cff] px-5 py-2 text-xs font-black text-white transition hover:bg-[#3d00dc]"
              >
                Assinar {formatBRL(PREMIUM_PLAN.priceCents)}/mês
              </button>
            </div>
          </div>
        ) : isPaidPost && post.price_cents ? (
          <div className="relative mt-2 overflow-hidden rounded-2xl border border-[#4d0cff]/30 bg-violet-50/70 p-5">
            <div className="pointer-events-none absolute inset-0 select-none blur-[7px]">
              {post.title && (
                <p className="px-3 text-base font-black text-zinc-800">{post.title}</p>
              )}
              <p className="whitespace-pre-wrap px-3 text-[15px] leading-6 text-zinc-600">
                {post.content?.slice(0, 180) || 'Conteúdo pago bloqueado.'}
              </p>
            </div>
            <div className="relative flex flex-col items-center gap-3 py-4 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#4d0cff] text-white">
                <Lock className="h-5 w-5" />
              </span>
              <p className="text-sm font-black text-zinc-800">Post pago</p>
              <p className="max-w-xs text-xs leading-5 text-zinc-500">
                Conteúdo publicado por @{author?.username || 'criador'} por{' '}
                {formatBRL(post.price_cents)}. Desbloqueie para visualizar.
              </p>
              <button
                type="button"
                onClick={openUnlock}
                disabled={checkingBundleCredits || unlockingWithSubscription}
                className="rounded-full bg-[#4d0cff] px-5 py-2 text-xs font-black text-white transition hover:bg-[#3d00dc] flex items-center gap-1.5 shadow-sm"
              >
                {checkingBundleCredits || unlockingWithSubscription ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>
                      {unlockingWithSubscription ? 'Liberando acesso...' : 'Verificando...'}
                    </span>
                  </>
                ) : isCreatorSubscriber ? (
                  <>
                    <Crown className="h-3.5 w-3.5 text-amber-300" />
                    <span>Desbloquear com sua assinatura (Grátis)</span>
                  </>
                ) : availableBundleCredits.length > 0 ? (
                  <>
                    <Layers className="h-3.5 w-3.5" />
                    <span>
                      Desbloquear com Crédito ({availableBundleCredits[0].remainingCredits}{' '}
                      disponíveis)
                    </span>
                  </>
                ) : (
                  <span>Desbloquear por {formatBRL(post.price_cents)}</span>
                )}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Texto do post com marcações @ destacadas em azul/roxo */}
            {post.title ? (
              <div className="space-y-3 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/40 via-white to-zinc-50/50 p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#4d0cff] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                    <BookOpen className="h-3 w-3" />
                    Artigo
                  </span>
                </div>
                <h3 className="text-xl font-black leading-snug tracking-tight text-zinc-900 sm:text-2xl">
                  {post.title}
                </h3>
                <div className="whitespace-pre-wrap text-[15px] leading-7 text-zinc-700">
                  <p>
                    {renderMarkdownContent(
                      articleExpanded
                        ? post.content
                        : (post.content?.length || 0) > 300
                          ? `${post.content?.slice(0, 300)}...`
                          : post.content,
                      (handle) => navigate(`/perfil/${handle}`),
                    )}
                  </p>
                </div>
                {(post.content?.length || 0) > 300 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setArticleExpanded(!articleExpanded)}
                    className="rounded-full border-violet-200 text-xs font-black text-[#4d0cff] hover:bg-violet-50"
                  >
                    {articleExpanded ? (
                      <>
                        <ChevronUp className="mr-1 h-3.5 w-3.5" /> Ler menos
                      </>
                    ) : (
                      <>
                        <ChevronDown className="mr-1 h-3.5 w-3.5" /> Ler mais
                      </>
                    )}
                  </Button>
                )}
              </div>
            ) : post.content ? (
              <div className="whitespace-pre-wrap text-[15px] leading-6 text-zinc-900">
                <p>
                  {renderMarkdownContent(post.content, (handle) => navigate(`/perfil/${handle}`))}
                </p>
                {translated && <p className="mt-1 text-xs text-zinc-500 italic">Tradução ativa</p>}
              </div>
            ) : null}

            {/* Card do post original quando este post é um REPOST */}
            {post.expand?.repost_of && (
              <div
                onClick={() => navigate(`/post/${post.expand?.repost_of?.id}`)}
                className="mt-3 cursor-pointer overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 transition hover:border-[#4d0cff]/40 hover:bg-violet-50/20"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ProfileAvatar user={post.expand.repost_of.expand?.author} size="sm" />
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-black text-zinc-900">
                        {post.expand.repost_of.expand?.author?.name || 'Autor original'}
                      </span>
                      <span className="block truncate text-[11px] text-zinc-500">
                        @{post.expand.repost_of.expand?.author?.username || 'usuario'} ·{' '}
                        {timeAgo(post.expand.repost_of.created)}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-[#4d0cff]">
                    <Repeat2 className="h-3 w-3" />
                    Post original
                  </span>
                </div>
                {post.expand.repost_of.title && (
                  <h4 className="mb-1 text-sm font-black text-zinc-900">
                    {post.expand.repost_of.title}
                  </h4>
                )}
                {post.expand.repost_of.content && (
                  <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-zinc-700">
                    {post.expand.repost_of.content}
                  </p>
                )}
                {postImageUrl(post.expand.repost_of) && (
                  <img
                    src={postImageUrl(post.expand.repost_of)}
                    alt=""
                    className="mt-2 max-h-48 w-full rounded-xl object-cover"
                  />
                )}
              </div>
            )}

            {/* 5. PRÉVIA DE LINK EMBUTIDA (quando post possui link, ex: Kick, Twitch, YouTube) */}
            {linkMetadata && !image && !postVideoUrl(post) && (
              <LinkPreviewCard metadata={linkMetadata} />
            )}

            {/* MÍDIA: Carrossel (novo formato) ou Imagem/Vídeo com cantos arredondados */}
            <div className="relative mt-2.5">
              {carouselImages.length > 1 && <PostImageCarousel images={carouselImages} />}
              {image && (
                <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-100">
                  <img
                    src={image}
                    alt="Imagem da publicação"
                    className="max-h-[340px] sm:max-h-[560px] w-full object-cover"
                  />
                  {post.is_live_post && (
                    <span className="absolute right-3 top-3 rounded-full bg-[#ff2449] px-2.5 py-0.5 text-[10px] font-black text-white shadow-sm">
                      LIVE
                    </span>
                  )}
                </div>
              )}

              {postVideoUrl(post) && (
                <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-black">
                  <video
                    src={postVideoUrl(post)}
                    controls
                    preload="metadata"
                    className="max-h-[340px] sm:max-h-[560px] w-full rounded-2xl"
                  />
                </div>
              )}

              {post.gif_url && (
                <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
                  <img
                    src={post.gif_url}
                    alt="GIF da publicação"
                    className="max-h-[300px] sm:max-h-[480px] w-full object-cover"
                  />
                </div>
              )}

              {/* 3. BADGE FLUTUANTE DE RECOMPENSA/CLUBCASH:
                  Posicionado half-fora da borda direita da mídia, como nos prints do Club */}
              {(carouselImages.length > 0 || image || postVideoUrl(post) || post.gif_url) && (
                <div
                  className="absolute -right-3 bottom-6 sm:-right-4 z-20 flex flex-col items-center justify-center rounded-2xl border border-zinc-200/90 bg-white/95 px-2.5 py-2 shadow-lg backdrop-blur-sm transition hover:scale-105"
                  title="Ctlabs Cash / Recompensas da publicação"
                >
                  <span className="text-xs font-black text-zinc-900 leading-none">
                    {postRewardValue}
                  </span>
                  <div className="mt-1 flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[#4d0cff] to-[#7928ca] text-white shadow-xs">
                    <span className="text-[10px] font-black font-mono">C</span>
                  </div>
                </div>
              )}
            </div>

            {/* Áudio */}
            {postAudioUrl(post) && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-zinc-200 bg-violet-50/60 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#4d0cff] text-white">
                  <Mic className="h-5 w-5" />
                </span>
                <AudioPlayer
                  src={postAudioUrl(post)}
                  className="min-w-0 flex-1 border-0 bg-transparent px-0 py-0"
                />
              </div>
            )}

            {/* Enquete */}
            {post.poll_question && post.poll_options?.length ? (
              <PollCard
                post={post}
                poll={{
                  results: post.pollResults || {},
                  myVote: post.myVote ?? null,
                }}
                onVoted={(_, data) =>
                  onMetricsChange?.(post.id, { pollResults: data.results, myVote: data.myVote })
                }
              />
            ) : null}

            {/* Caso haja link e também mídia, exibe a prévia de link abaixo da mídia */}
            {linkMetadata && (image || postVideoUrl(post)) && (
              <LinkPreviewCard metadata={linkMetadata} />
            )}

            {/* Embed importado (URL nativa / HTML sanitizado / JSON) */}
            {post.embed && <EmbedRenderer embed={post.embed} className="mt-3" />}
          </>
        )}

        {/* 4. LINHA DE AÇÕES ABAIXO DO POST (estilo prints):
            Coração com contagem, Balão de comentário com contagem,
            Ícone de salvar/bookmark com contagem (salvar real),
            e Seta de compartilhar (abre modal de compartilhamento) */}
        <footer className="mt-2 sm:mt-3 flex max-w-sm items-center justify-between text-zinc-700">
          {/* Curtir / Coração */}
          <button
            type="button"
            onClick={like}
            className={cn(
              'group flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-[#ff2449]',
              liked && 'text-[#ff2449] font-bold',
            )}
            title="Curtir"
          >
            <Heart
              className={cn(
                'h-5 w-5 stroke-[1.8] transition group-hover:scale-110',
                liked ? 'fill-[#ff2449] stroke-[#ff2449]' : 'stroke-zinc-700',
              )}
            />
            <span className="tabular-nums">{likesCount}</span>
          </button>

          {/* Comentar / Balão */}
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="group flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-[#4d0cff]"
            title="Comentários"
          >
            <MessageCircle className="h-5 w-5 stroke-[1.8] stroke-zinc-700 transition group-hover:scale-110 group-hover:stroke-[#4d0cff]" />
            <span className="tabular-nums">{post.comments_count || 0}</span>
          </button>

          {/* Salvar / Bookmark com contagem real */}
          <button
            type="button"
            onClick={handleToggleSave}
            disabled={saveLoading}
            className={cn(
              'group flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-[#4d0cff]',
              saved && 'text-[#4d0cff] font-bold',
            )}
            title={saved ? 'Remover dos salvos' : 'Salvar post'}
          >
            <Bookmark
              className={cn(
                'h-5 w-5 stroke-[1.8] transition group-hover:scale-110',
                saved ? 'fill-[#4d0cff] stroke-[#4d0cff]' : 'stroke-zinc-700',
              )}
            />
            <span className="tabular-nums">{savesCount}</span>
          </button>

          {/* Compartilhar / Seta para fora (Send / Arrow-up estilo Club) */}
          <button
            type="button"
            onClick={share}
            className="group flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-[#4d0cff]"
            title="Compartilhar publicação"
          >
            <Send className="h-5 w-5 -rotate-45 stroke-[1.8] stroke-zinc-700 transition group-hover:scale-110 group-hover:stroke-[#4d0cff]" />
          </button>

          {/* Publicar via conta conectada (LinkedIn / Telegram / Facebook) */}
          {isOwnPost && (
            <button
              type="button"
              onClick={() => setPublishViaOpen(true)}
              className="group flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-[#4d0cff]"
              title="Publicar via conta conectada"
              aria-label="Publicar via conta conectada"
            >
              <Globe2 className="h-5 w-5 stroke-[1.8] stroke-zinc-700 transition group-hover:scale-110 group-hover:stroke-[#4d0cff]" />
            </button>
          )}

          {/* Impulsionar — apenas o autor do post (pagamento SIMULADO com Ctlabs Cash) */}
          {isOwnPost && (
            <button
              type="button"
              onClick={openBoostDialog}
              className="group flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-amber-600"
              title="Impulsionar publicação (simulado)"
              aria-label="Impulsionar publicação com Ctlabs Cash (simulado)"
            >
              <Rocket
                className={cn(
                  'h-5 w-5 stroke-[1.8] transition group-hover:scale-110',
                  boostActive
                    ? 'fill-amber-400 stroke-amber-600'
                    : 'stroke-zinc-700 group-hover:stroke-amber-600',
                )}
              />
            </button>
          )}
        </footer>
      </div>

      <CommentsDialog
        post={post}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
        onAdded={() =>
          onMetricsChange?.(post.id, { comments_count: (post.comments_count || 0) + 1 })
        }
        onRemoved={() =>
          onMetricsChange?.(post.id, {
            comments_count: Math.max(0, (post.comments_count || 1) - 1),
          })
        }
      />

      <ShareDialog
        post={post}
        open={shareOpen}
        onOpenChange={setShareOpen}
        onShared={(count) => onMetricsChange?.(post.id, { shares_count: count })}
      />

      {/* Publicar via conta conectada (LinkedIn / Telegram / Facebook) */}
      <PublishViaConnectorDialog
        post={{
          id: post.id,
          title: post.title,
          content: post.content,
          url: undefined,
        }}
        open={publishViaOpen}
        onOpenChange={setPublishViaOpen}
      />

      {/* Impulsionar publicação (pagamento SIMULADO com Ctlabs Cash) */}
      <BoostPostDialog
        postId={post.id}
        open={boostOpen}
        onOpenChange={setBoostOpen}
        onBoosted={() => {
          // Re-reads the boost fields so the "Impulsionado" badge shows immediately
          getPostBoostInfo(post.id)
            .then((info) => {
              setBoostInfo(info)
              if (info && isBoostActive(info)) {
                toast({
                  title: 'Selo Impulsionado aplicado (simulado)',
                  description: 'Sua publicação aparece em destaque no feed até o fim do pacote.',
                })
              }
            })
            .catch(() => undefined)
        }}
      />

      <BundleCheckoutDialog
        bundle={selectedBundle}
        open={bundleCheckoutOpen}
        onOpenChange={setBundleCheckoutOpen}
        onPurchased={() => {
          setPurchased(true)
          if (user?.id) {
            getUserAvailableBundleCredits(post.id)
              .then(setAvailableBundleCredits)
              .catch(() => {})
          }
        }}
      />

      {/* Diálogo de Desbloqueio via Créditos de Pacote Adquirido */}
      <Dialog open={bundleCreditDialogOpen} onOpenChange={setBundleCreditDialogOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Layers className="h-5 w-5 text-[#4d0cff]" />
              Usar Crédito de Pacote
            </DialogTitle>
            <DialogDescription>
              Você possui créditos de combos adquiridos anteriormente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="rounded-2xl border border-violet-100 bg-violet-50/70 p-4 space-y-2">
              <p className="text-xs font-semibold text-zinc-500">Conteúdo a desbloquear:</p>
              <p className="text-sm font-black text-zinc-900">
                {post.title || `Post exclusivo de @${author?.username || 'criador'}`}
              </p>
              <p className="text-xs text-zinc-600">
                Valor avulso original:{' '}
                <span className="font-bold text-zinc-800">{formatBRL(post.price_cents || 0)}</span>
              </p>
            </div>

            {availableBundleCredits.length > 1 ? (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-700">
                  Selecione o pacote para debitar:
                </label>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {availableBundleCredits.map((b) => (
                    <button
                      key={b.bundlePurchaseId}
                      type="button"
                      onClick={() => setSelectedBundleCredit(b)}
                      className={cn(
                        'w-full flex items-center justify-between p-2.5 rounded-xl border text-left text-xs transition',
                        selectedBundleCredit?.bundlePurchaseId === b.bundlePurchaseId
                          ? 'border-[#4d0cff] bg-violet-50/80 font-bold text-violet-950 ring-1 ring-[#4d0cff]'
                          : 'border-zinc-200 hover:bg-zinc-50 text-zinc-800',
                      )}
                    >
                      <span className="truncate pr-2">{b.bundleTitle}</span>
                      <span className="shrink-0 text-[11px] font-black text-[#4d0cff]">
                        {b.remainingCredits} crédito{b.remainingCredits > 1 ? 's' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : selectedBundleCredit ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  {selectedBundleCredit.bundleTitle}
                </p>
                <p className="text-emerald-700">
                  Saldo restante: <b>{selectedBundleCredit.remainingCredits}</b> de{' '}
                  {selectedBundleCredit.totalCredits} créditos.
                </p>
              </div>
            ) : null}

            <div className="rounded-xl bg-zinc-100 p-3 text-xs text-zinc-600 flex items-center justify-between">
              <span>Custo desta ação:</span>
              <span className="font-black text-[#4d0cff] text-sm">1 Crédito (R$ 0,00)</span>
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setBundleCreditDialogOpen(false)
                  setCheckoutStep('resumo')
                  setCard('')
                  setCheckoutOpen(true)
                }}
                className="flex-1 rounded-full text-xs font-bold"
              >
                Comprar avulso
              </Button>
              <Button
                type="button"
                onClick={confirmUnlockWithBundleCredit}
                disabled={unlockingWithCredit || !selectedBundleCredit}
                className="flex-1 rounded-full bg-[#4d0cff] text-xs font-black text-white hover:bg-[#3d00dc]"
              >
                {unlockingWithCredit ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  'Confirmar Desbloqueio'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <ShoppingBag className="h-4 w-4 text-[#4d0cff]" />
              {checkoutStep === 'concluido' ? 'Post desbloqueado' : 'Desbloquear post'}
            </DialogTitle>
            <DialogDescription>
              Simulação — nenhuma cobrança real é processada nesta versão.
            </DialogDescription>
          </DialogHeader>
          {checkoutStep === 'resumo' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-zinc-200 p-3 text-sm">
                <span className="font-bold text-zinc-600">Post de @{author?.username}</span>
                <span className="font-black text-[#4d0cff]">
                  {formatBRL(post.price_cents || 0)}
                </span>
              </div>
              <Button
                onClick={() => setCheckoutStep('confirmar')}
                className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                Continuar
              </Button>
            </div>
          )}
          {checkoutStep === 'confirmar' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-zinc-200 p-3 text-xs">
                <span className="text-zinc-500">Valor do post:</span>
                <span className="font-black text-[#4d0cff] text-sm">
                  {formatBRL(post.price_cents || 0)}
                </span>
              </div>

              <PaymentMethodSelector
                amountCents={post.price_cents || 0}
                selectedMethod={paymentMethod}
                onSelectMethod={setPaymentMethod}
                onDetailsChange={setPaymentDetails}
                disabled={submitting}
              />

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCheckoutStep('resumo')}
                  className="flex-1 rounded-full font-bold"
                >
                  Voltar
                </Button>
                <Button
                  onClick={confirmUnlock}
                  disabled={submitting || !paymentDetails.isReady}
                  className="flex-1 rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar'}
                </Button>
              </div>
            </div>
          )}
          {checkoutStep === 'concluido' && (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <p className="text-sm font-black">Post desbloqueado!</p>
              <p className="text-xs leading-5 text-zinc-500">
                Compra simulada registrada — agora você pode ver o conteúdo completo.
              </p>
              <Button
                onClick={() => setCheckoutOpen(false)}
                className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                Ler o post
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </article>
  )
}

// Memoizado: o feed (Index.tsx) renderiza dezenas de cards e re-renderiza a
// cada mudança de estado do pai; props estáveis pulam o re-render inteiro.
export default React.memo(PostCard)
