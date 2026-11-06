import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { User, Post, CreatorSubscriptionTier, Subscription } from '@/types'
import { subscribe, unsubscribe } from '@/services/subscriptions'
import { formatBRL, PREMIUM_PLAN, DEFAULT_LIFETIME_PRICE_CENTS } from '@/lib/monetization'
import { avatarUrl, bannerUrl, postImageUrl, postVideoUrl } from '@/lib/media'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'
import { validateCoupon, calculateDiscount, recordCouponUsage } from '@/services/couponsAndGoals'
import { pb } from '@/lib/pocketbase/client'
import { Gift, Tag, UserCheck } from 'lucide-react'
import {
  Check,
  CheckCircle2,
  Crown,
  Film,
  Image as ImageIcon,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
  Layers,
  AlertCircle,
} from 'lucide-react'

interface CreatorSubscriptionDialogProps {
  creator: User | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isSubscribed?: boolean
  subscribersCount?: number
  creatorPosts?: Post[]
  onSuccess?: () => void
}

export default function CreatorSubscriptionDialog({
  creator,
  open,
  onOpenChange,
  isSubscribed = false,
  subscribersCount = 0,
  creatorPosts = [],
  onSuccess,
}: CreatorSubscriptionDialogProps) {
  const { user, refreshUser } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  const [step, setStep] = useState<'info' | 'checkout' | 'concluido'>('info')
  const [submitting, setSubmitting] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })

  // Cupons & Presente de Assinatura
  const [couponCodeInput, setCouponCodeInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null)
  const [couponError, setCouponError] = useState('')
  const [validatingCoupon, setValidatingCoupon] = useState(false)

  const [isGift, setIsGift] = useState(false)
  const [isLifetime, setIsLifetime] = useState(false)
  const [giftRecipientUsername, setGiftRecipientUsername] = useState('')
  const [giftRecipientUser, setGiftRecipientUser] = useState<User | null>(null)
  const [checkingRecipient, setCheckingRecipient] = useState(false)
  const [giftMessage, setGiftMessage] = useState('')

  // Suporte a múltiplos Tiers
  let parsedTiers: CreatorSubscriptionTier[] = []
  if (Array.isArray(creator?.subscription_tiers) && creator?.subscription_tiers.length > 0) {
    parsedTiers = creator.subscription_tiers
  } else if (typeof creator?.subscription_tiers === 'string') {
    try {
      const p = JSON.parse(creator.subscription_tiers)
      if (Array.isArray(p) && p.length > 0) parsedTiers = p
    } catch {
      /* ignore */
    }
  }

  // Se o criador tem tiers cadastrados, inicializa no tier do meio ou primeiro
  const [selectedTierId, setSelectedTierId] = useState<string>(
    parsedTiers.length > 0 ? (parsedTiers[1] ? parsedTiers[1].id : parsedTiers[0].id) : '',
  )

  // Assinatura ativa do usuário com este criador (para upgrade/downgrade e renovação)
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null)
  const [loadingSubscription, setLoadingSubscription] = useState(false)

  React.useEffect(() => {
    if (!open || !user || !creator) return
    let active = true
    setLoadingSubscription(true)
    pb.collection('subscriptions')
      .getList<Subscription>(1, 1, {
        filter: `user='${user.id}' && active=true && (creator='${creator.id}' || plan ~ '${creator.username}')`,
      })
      .then((res) => {
        if (active && res.items.length > 0) {
          const sub = res.items[0]
          setCurrentSubscription(sub)
          if (sub.tier_id) {
            setSelectedTierId(sub.tier_id)
          }
        } else if (active) {
          setCurrentSubscription(null)
        }
      })
      .catch(() => {
        if (active) setCurrentSubscription(null)
      })
      .finally(() => {
        if (active) setLoadingSubscription(false)
      })
    return () => {
      active = false
    }
  }, [open, user, creator])

  if (!creator) return null

  const selectedTier = parsedTiers.find((t) => t.id === selectedTierId) || parsedTiers[0]
  const title = isLifetime
    ? `Acesso Vitalício de ${creator.name || creator.username}`
    : selectedTier
      ? selectedTier.name
      : creator.subscription_title || `Assinatura VIP de ${creator.name || creator.username}`
  const basePriceCents = selectedTier
    ? selectedTier.price_cents
    : creator.subscription_price_cents || PREMIUM_PLAN.priceCents
  // Preço vitalício padrão ou centralizado
  const lifetimePriceCents =
    (creator as any).subscription_lifetime_price_cents ||
    (selectedTier ? Math.round(selectedTier.price_cents * 4.5) : DEFAULT_LIFETIME_PRICE_CENTS)

  const priceCents = isLifetime ? lifetimePriceCents : basePriceCents
  const priceFormatted = formatBRL(priceCents)

  // Extrair benefícios
  let rawBenefits: string[] = []
  if (Array.isArray(creator.subscription_benefits)) {
    rawBenefits = creator.subscription_benefits
  } else if (typeof creator.subscription_benefits === 'string') {
    try {
      const parsed = JSON.parse(creator.subscription_benefits)
      if (Array.isArray(parsed)) rawBenefits = parsed
    } catch {
      rawBenefits = [creator.subscription_benefits]
    }
  }

  const defaultBenefits = [
    'Acesso a todas as publicações e mídias exclusivas',
    'Envie mensagens diretas a qualquer momento',
    'Feed exclusivo de assinantes na comunidade',
  ]

  const benefitsList = rawBenefits.length > 0 ? rawBenefits : defaultBenefits

  // Mídias do criador (fotos e vídeos) para o preview
  const mediaPosts = creatorPosts.filter((p) => p.image || p.video)
  const photosCount = creatorPosts.filter((p) => Boolean(p.image)).length
  const videosCount = creatorPosts.filter((p) => Boolean(p.video)).length

  // Amostras para a galeria de miniaturas com cadeado
  const previewThumbnails = mediaPosts.slice(0, 3)

  const handleStartCheckout = () => {
    if (!user) {
      openAuth('login')
      return
    }
    setStep('checkout')
  }

  // Validar cupom
  const handleApplyCoupon = async () => {
    if (!couponCodeInput.trim()) return
    setValidatingCoupon(true)
    setCouponError('')
    try {
      const res = await validateCoupon(creator.id, couponCodeInput, 'tier')
      if (res.valid && res.coupon) {
        setAppliedCoupon(res.coupon)
        toast({
          title: 'Cupom aplicado!',
          description: `Desconto de ${
            res.coupon.discount_type === 'percent'
              ? `${res.coupon.discount_value}%`
              : formatBRL(res.coupon.discount_value)
          } ativado.`,
        })
      } else {
        setAppliedCoupon(null)
        setCouponError(res.message || 'Cupom inválido')
      }
    } finally {
      setValidatingCoupon(false)
    }
  }

  // Buscar usuário presenteado
  const handleCheckRecipient = async () => {
    const clean = giftRecipientUsername.replace('@', '').trim().toLowerCase()
    if (!clean) return
    setCheckingRecipient(true)
    try {
      const records = await pb.collection('users').getList<User>(1, 1, {
        filter: `username="${clean}"`,
      })
      if (records.items.length) {
        if (records.items[0].id === user?.id) {
          toast({
            title: 'Você não pode presentear a si mesmo',
            variant: 'destructive',
          })
          setGiftRecipientUser(null)
          return
        }
        setGiftRecipientUser(records.items[0])
      } else {
        setGiftRecipientUser(null)
        toast({
          title: 'Usuário não encontrado',
          description: `@${clean} não existe no Ctlabs Social.`,
          variant: 'destructive',
        })
      }
    } finally {
      setCheckingRecipient(false)
    }
  }

  const discountCalc = calculateDiscount(priceCents, appliedCoupon)
  const finalPriceCents = discountCalc.finalCents

  const handleConfirmSubscribe = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (isGift && !giftRecipientUser) {
      toast({
        title: 'Selecione quem receberá o presente',
        description: 'Digite o @ do usuário destinatário e clique em verificar.',
        variant: 'destructive',
      })
      return
    }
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
      const subscriberTargetId = isGift && giftRecipientUser ? giftRecipientUser.id : user.id

      if (paymentMethod === 'ctlabs_cash') {
        await debitCtlabsCashBalance(finalPriceCents, user.id)
      }
      await subscribe(subscriberTargetId, creator.id, {
        title,
        priceCents: finalPriceCents,
        paymentMethod,
        tierId: selectedTier?.id,
        tierName: selectedTier?.name,
        isLifetime,
      })

      if (appliedCoupon) {
        await recordCouponUsage(appliedCoupon.id)
      }

      // Se for presente, criar notificação para o presenteado
      if (isGift && giftRecipientUser) {
        try {
          await pb.collection('notifications').create({
            user: giftRecipientUser.id,
            actor: user.id,
            type: 'gift',
            message: `@${user.username} presenteou você com uma assinatura de @${creator.username}!${
              giftMessage ? ` Mensagem: "${giftMessage}"` : ''
            }`,
            read: false,
          })
        } catch {
          /* intentionally ignored */
        }
      }

      await refreshUser()
      setStep('concluido')
      toast({
        title: isGift ? 'Presente enviado com sucesso!' : 'Assinatura confirmada!',
        description: isGift
          ? `@${giftRecipientUser?.username} agora tem a assinatura ativa!`
          : `Você agora é assinante oficial de @${creator.username}. Todos os conteúdos exclusivos foram liberados.`,
      })
      onSuccess?.()
    } catch (err: any) {
      toast({
        title: 'Não foi possível concluir',
        description: err?.message || '',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelSubscription = async () => {
    if (!user) return
    setSubmitting(true)
    try {
      await unsubscribe(user.id)
      await refreshUser()
      toast({
        title: 'Assinatura cancelada',
        description: 'Você retornou ao plano padrão.',
      })
      onOpenChange(false)
      onSuccess?.()
    } catch {
      toast({
        title: 'Erro ao cancelar',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    setStep('info')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(v) : handleClose())}>
      <DialogContent className="max-w-[440px] p-0 overflow-hidden rounded-3xl border-0 shadow-2xl bg-white max-h-[92vh] flex flex-col">
        {/* Topo com Banner e Botão X flutuante */}
        <div className="relative h-44 sm:h-48 w-full bg-zinc-900 shrink-0">
          <img src={bannerUrl(creator)} alt="" className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar"
            className="absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow-md transition hover:bg-white hover:scale-105 active:scale-95"
          >
            <X className="h-4 w-4 stroke-[2.5]" />
          </button>

          {/* Avatar sobreposto ao banner no estilo do print */}
          <div className="absolute -bottom-8 left-6 z-10">
            <div className="relative h-20 w-20 rounded-full p-1 bg-white shadow-lg">
              <img
                src={avatarUrl(creator)}
                alt={creator.username}
                className="h-full w-full rounded-full object-cover bg-violet-100"
              />
            </div>
          </div>
        </div>

        {/* Corpo com scroll suave */}
        <div className="overflow-y-auto px-6 pt-10 pb-6 space-y-4 flex-1">
          {step === 'info' && (
            <>
              {/* Nome do Criador e contadores de mídia */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-lg font-black text-zinc-900">
                      {creator.username || creator.name}
                    </span>
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1da1f2] text-white shadow-xs"
                      title="Verificado"
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                    </span>
                  </div>

                  {/* Contadores Fotos / Vídeos */}
                  <div className="flex items-center gap-4 text-xs font-semibold text-zinc-500 mt-1">
                    <span className="flex items-center gap-1">
                      <ImageIcon className="h-3.5 w-3.5 text-zinc-400" />
                      {photosCount || 12}
                    </span>
                    <span className="flex items-center gap-1">
                      <Film className="h-3.5 w-3.5 text-zinc-400" />
                      {videosCount || 4}
                    </span>
                  </div>
                </div>

                {isSubscribed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Inscrito
                  </span>
                )}
              </div>

              {/* Notificação de Assinatura Ativa e Renovação */}
              {isSubscribed && currentSubscription && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Seu plano atual: {currentSubscription.tier_name || currentSubscription.plan}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-emerald-300 bg-emerald-100 text-emerald-800 text-[10px]"
                    >
                      Ativo
                    </Badge>
                  </div>
                  <p className="text-[11px] text-emerald-700">
                    Valor pago: {formatBRL(currentSubscription.price_cents || 1990)}/mês • Renovação
                    simulada:{' '}
                    <span className="font-bold">
                      {currentSubscription.renewal_date
                        ? new Date(currentSubscription.renewal_date).toLocaleDateString('pt-BR')
                        : 'em 30 dias'}
                    </span>
                  </p>
                </div>
              )}

              {/* Seleção de Tiers se existirem */}
              {parsedTiers.length > 0 ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-black uppercase tracking-wider text-zinc-900 flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-[#4d0cff]" />
                      {isSubscribed
                        ? 'Alterar nível (Upgrade / Downgrade):'
                        : 'Escolha seu nível de apoio:'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {parsedTiers.map((tier) => {
                      const isSelected = (selectedTier?.id || parsedTiers[0].id) === tier.id
                      const isCurrentTier = currentSubscription?.tier_id === tier.id
                      const currentPrice = currentSubscription?.price_cents || 0
                      const priceDiff = tier.price_cents - currentPrice
                      const isUpgrade = isSubscribed && !isCurrentTier && priceDiff > 0
                      const isDowngrade = isSubscribed && !isCurrentTier && priceDiff < 0

                      return (
                        <div
                          key={tier.id}
                          onClick={() => setSelectedTierId(tier.id)}
                          className={`rounded-2xl p-3 border-2 transition cursor-pointer text-left ${
                            isSelected
                              ? 'border-[#4d0cff] bg-violet-50/60 shadow-xs'
                              : 'border-zinc-200 bg-white hover:border-zinc-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: tier.color || '#4d0cff' }}
                              />
                              <span className="font-bold text-xs text-zinc-900">{tier.name}</span>
                              {isCurrentTier && (
                                <span className="rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5">
                                  Atual
                                </span>
                              )}
                              {isUpgrade && (
                                <span className="rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5">
                                  Upgrade (+{formatBRL(priceDiff)})
                                </span>
                              )}
                              {isDowngrade && (
                                <span className="rounded-full bg-zinc-100 text-zinc-700 text-[10px] font-bold px-2 py-0.5">
                                  Downgrade
                                </span>
                              )}
                            </div>
                            <span className="font-black text-xs text-[#4d0cff]">
                              {formatBRL(tier.price_cents)}
                              <span className="text-[10px] text-zinc-500 font-normal">/mês</span>
                            </span>
                          </div>
                          {tier.benefits && tier.benefits.length > 0 && (
                            <div className="mt-2 pl-5 space-y-1">
                              {tier.benefits.map((b, bi) => (
                                <p
                                  key={bi}
                                  className="text-[11px] text-zinc-600 flex items-center gap-1.5"
                                >
                                  <span className="text-emerald-600 font-bold">✓</span>
                                  <span>{b}</span>
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                /* Título e Preço da Assinatura Tradicional */
                <div className="pt-1">
                  <h3 className="text-xl font-black text-zinc-900 leading-tight">{title}</h3>
                  <p className="text-lg font-black text-zinc-900 mt-0.5">
                    {priceFormatted}
                    <span className="text-xs font-normal text-zinc-500 ml-1">/mês</span>
                  </p>
                </div>
              )}

              {/* Galeria horizontal de miniaturas com cadeado 🔒 (estilo do print) */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                {previewThumbnails.length > 0 ? (
                  previewThumbnails.map((post, idx) => (
                    <div
                      key={post.id || idx}
                      className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200"
                    >
                      <img
                        src={
                          post.image
                            ? postImageUrl(post)
                            : post.video
                              ? postVideoUrl(post)
                              : 'https://img.usecurling.com/p/200/200?q=portrait'
                        }
                        alt=""
                        className="h-full w-full object-cover blur-[5px] scale-110"
                      />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-black/40 text-white backdrop-blur-xs">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-violet-100 border border-violet-200">
                      <img
                        src="https://img.usecurling.com/p/200/200?q=glamour"
                        alt=""
                        className="h-full w-full object-cover blur-[5px] scale-110"
                      />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-black/40 text-white">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-pink-100 border border-pink-200">
                      <img
                        src="https://img.usecurling.com/p/200/200?q=fashion"
                        alt=""
                        className="h-full w-full object-cover blur-[5px] scale-110"
                      />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-black/40 text-white">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-amber-100 border border-amber-200">
                      <img
                        src="https://img.usecurling.com/p/200/200?q=lifestyle"
                        alt=""
                        className="h-full w-full object-cover blur-[5px] scale-110"
                      />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-black/40 text-white">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {/* Célula 'Mais' */}
                <div className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-800 text-white flex items-center justify-center font-bold text-sm shadow-inner">
                  <div className="absolute inset-0 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center">
                    <span>Mais</span>
                  </div>
                </div>
              </div>

              {/* Seção de benefícios (estilo do print) */}
              {parsedTiers.length === 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-[11px] font-black uppercase tracking-wider text-zinc-900">
                    ASSINE E OBTENHA ESTES BENEFÍCIOS:
                  </p>

                  {/* Caixa cinza com destaque para os primeiros 100 assinantes */}
                  <div className="rounded-2xl bg-zinc-100/90 p-3.5 text-zinc-900 flex items-start gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-rose-500 text-white text-xs font-black shadow-xs">
                      ★
                    </span>
                    <div className="text-xs font-semibold leading-relaxed">
                      <p className="font-bold text-zinc-900">
                        Os primeiros 100 assinantes ganham um badge de Fundador
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {subscribersCount < 100
                          ? `Restam ${100 - subscribersCount} vagas para se tornar Fundador!`
                          : '100 Fundadores já cadastrados.'}
                      </p>
                    </div>
                  </div>

                  {/* Bullets adicionais */}
                  <div className="rounded-2xl bg-zinc-50 border border-zinc-100 p-3.5 space-y-2">
                    {benefitsList.map((benefit, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-zinc-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-zinc-900 mt-1.5 shrink-0" />
                        <span className="leading-snug">{benefit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Ações e Rodapé */}
              <div className="pt-2 space-y-2">
                {isSubscribed ? (
                  <div className="space-y-2">
                    {/* Botão para mudar de tier se selecionou outro diferente */}
                    {parsedTiers.length > 0 &&
                      selectedTier?.id !== currentSubscription?.tier_id && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsGift(false)
                            handleStartCheckout()
                          }}
                          className="w-full h-12 rounded-full bg-[#4d0cff] hover:bg-[#3d00dc] text-white font-black text-sm shadow-md transition flex items-center justify-center gap-2"
                        >
                          <Layers className="h-4 w-4" />
                          <span>
                            {(selectedTier?.price_cents || 0) >
                            (currentSubscription?.price_cents || 0)
                              ? `Fazer Upgrade para ${selectedTier?.name}`
                              : `Alterar para ${selectedTier?.name}`}
                          </span>
                        </button>
                      )}

                    <Button
                      type="button"
                      onClick={handleCancelSubscription}
                      disabled={submitting}
                      variant="outline"
                      className="w-full h-11 rounded-full border-zinc-300 font-bold text-zinc-700 hover:bg-zinc-100"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      Cancelar assinatura
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsGift(false)
                        setIsLifetime(false)
                        handleStartCheckout()
                      }}
                      className="w-full h-12 rounded-full bg-[#00ba51] hover:bg-[#009e44] text-white font-black text-base shadow-md transition transform active:scale-98 flex items-center justify-center gap-2"
                    >
                      <span>Assinar mensal para mim ({formatBRL(basePriceCents)}/mês)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsGift(false)
                        setIsLifetime(true)
                        handleStartCheckout()
                      }}
                      className="w-full h-11 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-zinc-950 font-black text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-1.5 border border-amber-300"
                    >
                      <Crown className="h-4 w-4 text-zinc-950" />
                      <span>
                        Acesso vitalício ({formatBRL(lifetimePriceCents)} pagamento único)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsGift(true)
                        setIsLifetime(false)
                        handleStartCheckout()
                      }}
                      className="w-full h-9 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-1.5"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      <span>Presentear assinatura para um amigo</span>
                    </button>
                  </div>
                )}

                <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-2 text-[10px] text-amber-800 flex items-center justify-center gap-1.5">
                  <AlertCircle className="h-3 w-3 shrink-0 text-amber-600" />
                  <span>
                    Cobrança simulada para testes. Nenhum débito bancário real será feito.
                  </span>
                </div>
                <p className="text-center text-[10px] text-zinc-400 leading-tight">
                  {isLifetime
                    ? 'Acesso permanente vitalício sem mensalidades futuras. Cobrança única simulada.'
                    : 'Assinatura mensal recorrente. Cancele quando quiser.'}
                </p>
              </div>
            </>
          )}

          {step === 'checkout' && (
            <div className="space-y-4 pt-1">
              {/* Opção de Presente */}
              <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                    <Gift className="h-3.5 w-3.5 text-violet-600" />
                    Tipo da Assinatura:
                  </span>
                  <div className="flex gap-1 bg-white/80 p-0.5 rounded-lg border border-violet-200">
                    <button
                      type="button"
                      onClick={() => setIsGift(false)}
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md transition ${
                        !isGift ? 'bg-violet-600 text-white' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Para mim
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsGift(true)}
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md transition ${
                        isGift ? 'bg-violet-600 text-white' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Presentear
                    </button>
                  </div>
                </div>

                {isGift && (
                  <div className="space-y-2 pt-1 border-t border-violet-200/60">
                    <p className="text-[11px] text-violet-800">
                      Quem receberá o acesso exclusivo de @{creator.username}?
                    </p>
                    <div className="flex gap-1.5">
                      <Input
                        value={giftRecipientUsername}
                        onChange={(e) => {
                          setGiftRecipientUsername(e.target.value)
                          setGiftRecipientUser(null)
                        }}
                        placeholder="@username do amigo"
                        className="h-9 text-xs bg-white"
                      />
                      <Button
                        type="button"
                        onClick={handleCheckRecipient}
                        disabled={checkingRecipient || !giftRecipientUsername.trim()}
                        className="h-9 text-xs bg-violet-600 hover:bg-violet-700 text-white shrink-0"
                      >
                        {checkingRecipient ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          'Verificar'
                        )}
                      </Button>
                    </div>

                    {giftRecipientUser && (
                      <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                        <span className="flex items-center gap-1.5 font-bold">
                          <UserCheck className="h-3.5 w-3.5 text-emerald-600" />@
                          {giftRecipientUser.username} ({giftRecipientUser.name || 'Sem nome'})
                        </span>
                        <span className="text-[10px] text-emerald-600 font-semibold">
                          Confirmado ✓
                        </span>
                      </div>
                    )}

                    <Input
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      placeholder="Mensagem de carinho (opcional)"
                      className="h-8 text-[11px] bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Resumo da Assinatura e Cupom */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                  Resumo da assinatura
                </p>
                <div className="flex justify-between items-baseline">
                  <span className="font-black text-sm text-zinc-900">{title}</span>
                  <div className="text-right">
                    {appliedCoupon ? (
                      <div>
                        <span className="text-xs text-zinc-400 line-through mr-1.5">
                          {priceFormatted}
                        </span>
                        <span className="font-black text-emerald-700">
                          {formatBRL(finalPriceCents)}
                          {isLifetime ? ' (único)' : '/mês'}
                        </span>
                      </div>
                    ) : (
                      <span className="font-black text-emerald-700">
                        {priceFormatted}
                        {isLifetime ? ' (único)' : '/mês'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Campo de Cupom de Desconto */}
                <div className="pt-1 border-t border-emerald-200/60">
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Tag className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                      <Input
                        value={couponCodeInput}
                        onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                        placeholder="Cupom de desconto"
                        className="h-8 pl-8 text-xs bg-white uppercase font-mono"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={validatingCoupon || !couponCodeInput.trim()}
                      variant="outline"
                      className="h-8 text-xs font-bold border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                    >
                      {validatingCoupon ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Aplicar'}
                    </Button>
                  </div>
                  {couponError && (
                    <p className="text-[10px] text-red-600 mt-1 font-medium">{couponError}</p>
                  )}
                  {appliedCoupon && (
                    <p className="text-[10px] text-emerald-700 mt-1 font-bold flex items-center gap-1">
                      <Check className="h-3 w-3" />
                      Cupom {appliedCoupon.code} aplicado: -
                      {appliedCoupon.discount_type === 'percent'
                        ? `${appliedCoupon.discount_value}%`
                        : formatBRL(appliedCoupon.discount_value)}
                    </p>
                  )}
                </div>
              </div>

              <PaymentMethodSelector
                amountCents={finalPriceCents}
                selectedMethod={paymentMethod}
                onSelectMethod={setPaymentMethod}
                onDetailsChange={setPaymentDetails}
                disabled={submitting}
              />

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep('info')}
                  disabled={submitting}
                  className="rounded-full flex-1"
                >
                  Voltar
                </Button>
                <button
                  type="button"
                  onClick={handleConfirmSubscribe}
                  disabled={submitting || !paymentDetails.isReady || (isGift && !giftRecipientUser)}
                  className="flex-1 h-10 rounded-full bg-[#00ba51] hover:bg-[#009e44] text-white font-black text-sm shadow-md transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>
                      {isGift ? 'Presentear' : 'Confirmar'} {formatBRL(finalPriceCents)}
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}

          {step === 'concluido' && (
            <div className="py-8 text-center space-y-4">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <div>
                <h4 className="text-xl font-black text-zinc-900">Assinatura Ativada!</h4>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto mt-1">
                  Você agora tem acesso prioritário a todas as fotos, vídeos e publicações
                  exclusivas de @{creator.username}.
                </p>
              </div>

              <div className="rounded-2xl bg-zinc-50 border border-zinc-100 p-3 text-left space-y-1.5 text-xs text-zinc-600">
                <div className="flex justify-between">
                  <span>Criador:</span>
                  <span className="font-bold text-zinc-800">@{creator.username}</span>
                </div>
                <div className="flex justify-between">
                  <span>Plano:</span>
                  <span className="font-bold text-zinc-800">{title}</span>
                </div>
                <div className="flex justify-between">
                  <span>Status:</span>
                  <span className="font-bold text-emerald-600">Ativo ✓</span>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleClose}
                className="w-full rounded-full bg-[#00ba51] hover:bg-[#009e44] text-white font-bold h-11"
              >
                Concluir
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
