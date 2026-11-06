import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { PostBundle } from '@/types'
import { getBundleCheckoutDetails, purchaseBundle } from '@/services/bundles'
import { formatBRL } from '@/lib/monetization'
import { CheckCircle2, Layers, Loader2, ShieldCheck, Sparkles, Tag, Check } from 'lucide-react'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'
import { validateCoupon, recordCouponUsage, calculateDiscount } from '@/services/couponsAndGoals'
import { CreatorCoupon } from '@/types'

interface BundleCheckoutDialogProps {
  bundle: PostBundle | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onPurchased?: () => void
}

export default function BundleCheckoutDialog({
  bundle,
  open,
  onOpenChange,
  onPurchased,
}: BundleCheckoutDialogProps) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [step, setStep] = useState<'resumo' | 'confirmar' | 'concluido'>('resumo')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })
  const [card, setCard] = useState('4242 4242 4242 4242')
  const [details, setDetails] = useState<{
    alreadyPurchasedPostIds: string[]
    finalPriceCents: number
    discountCents: number
  }>({
    alreadyPurchasedPostIds: [],
    finalPriceCents: 0,
    discountCents: 0,
  })

  // Cupons promocionais de criador
  const [couponCodeInput, setCouponCodeInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<CreatorCoupon | null>(null)
  const [validatingCoupon, setValidatingCoupon] = useState(false)
  const [couponError, setCouponError] = useState('')

  useEffect(() => {
    if (!open || !bundle) {
      setStep('resumo')
      setCouponCodeInput('')
      setAppliedCoupon(null)
      setCouponError('')
      return
    }
    setLoadingDetails(true)
    getBundleCheckoutDetails(bundle)
      .then(setDetails)
      .finally(() => setLoadingDetails(false))
  }, [open, bundle])

  if (!bundle) return null

  const handleConfirm = async () => {
    if (!user) {
      openAuth('login')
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
      if (paymentMethod === 'ctlabs_cash') {
        await debitCtlabsCashBalance(payableCents, user.id)
      }
      await purchaseBundle(bundle.id, payableCents, paymentMethod)

      if (appliedCoupon) {
        await recordCouponUsage(appliedCoupon.id)
      }

      setStep('concluido')
      toast({
        title: 'Pacote desbloqueado!',
        description: `Você agora tem acesso aos ${bundle.posts.length} posts do combo.`,
      })
      onPurchased?.()
    } catch (err: any) {
      toast({
        title: 'Não foi possível concluir a compra',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }
  // Validar cupom no checkout
  const handleApplyCoupon = async () => {
    if (!couponCodeInput.trim() || !bundle) return
    setValidatingCoupon(true)
    setCouponError('')
    try {
      const authorId =
        typeof bundle.author === 'string'
          ? bundle.author
          : (bundle.author as any)?.id || bundle.expand?.author?.id
      if (!authorId) {
        setCouponError('Autor do pacote não identificado')
        return
      }

      const res = await validateCoupon(authorId, couponCodeInput, 'bundle')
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
    } catch {
      setAppliedCoupon(null)
      setCouponError('Erro ao validar cupom')
    } finally {
      setValidatingCoupon(false)
    }
  }

  // Desconto e preço final com cupom sobre o valor residual (details.finalPriceCents)
  const couponDiscountCalc = calculateDiscount(details.finalPriceCents, appliedCoupon)
  const payableCents = couponDiscountCalc.finalCents
  const hasDeduction = details.discountCents > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[430px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <Layers className="h-5 w-5 text-[#4d0cff]" />
            {step === 'concluido' ? 'Combo Desbloqueado!' : 'Desbloquear Pacote'}
          </DialogTitle>
          <DialogDescription>
            Simulação — nenhuma cobrança real é processada nesta versão.
          </DialogDescription>
        </DialogHeader>

        {loadingDetails ? (
          <div className="grid h-40 place-items-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
          </div>
        ) : step === 'resumo' ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-4">
              <p className="text-sm font-black text-zinc-800">{bundle.title}</p>
              {bundle.description && (
                <p className="mt-1 text-xs text-zinc-600">{bundle.description}</p>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-violet-100 pt-3 text-xs">
                <span className="text-zinc-500">{bundle.posts.length} posts inclusos</span>
                <span className="font-bold text-zinc-700">
                  Preço padrão: {formatBRL(bundle.price_cents)}
                </span>
              </div>
            </div>

            {hasDeduction && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-800">
                <p className="flex items-center gap-1.5 font-black">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  Completar Pacote Ativado!
                </p>
                <p className="mt-0.5 text-emerald-700">
                  Você já comprou {details.alreadyPurchasedPostIds.length} post(s) deste combo
                  individualmente. O valor de {formatBRL(details.discountCents)} foi deduzido!
                </p>
              </div>
            )}

            {/* Seção de cupom promocional */}
            <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-violet-600" />
                  Tem um cupom de desconto?
                </span>
              </div>
              <div className="flex gap-1.5">
                <Input
                  value={couponCodeInput}
                  onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                  placeholder="Código do cupom"
                  className="h-8 text-xs bg-white uppercase font-mono tracking-wider"
                />
                <Button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={validatingCoupon || !couponCodeInput.trim()}
                  variant="outline"
                  className="h-8 text-xs font-bold border-violet-300 text-violet-800 hover:bg-violet-100 shrink-0"
                >
                  {validatingCoupon ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Aplicar'}
                </Button>
              </div>
              {couponError && <p className="text-[10px] text-red-600 font-medium">{couponError}</p>}
              {appliedCoupon && (
                <div className="flex items-center justify-between text-[11px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                  <span className="flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Cupom {appliedCoupon.code}: -
                    {appliedCoupon.discount_type === 'percent'
                      ? `${appliedCoupon.discount_value}%`
                      : formatBRL(appliedCoupon.discount_value)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null)
                      setCouponCodeInput('')
                    }}
                    className="text-[10px] text-zinc-500 hover:text-red-600 font-normal underline"
                  >
                    Remover
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-zinc-100 p-3.5 text-sm">
              <span className="font-bold text-zinc-700">
                {hasDeduction ? 'Você paga apenas a diferença:' : 'Valor total do combo:'}
              </span>
              <div className="text-right">
                {appliedCoupon ? (
                  <div>
                    <span className="text-xs text-zinc-400 line-through mr-1.5">
                      {formatBRL(details.finalPriceCents)}
                    </span>
                    <span className="text-lg font-black text-[#4d0cff]">
                      {formatBRL(payableCents)}
                    </span>
                  </div>
                ) : (
                  <span className="text-lg font-black text-[#4d0cff]">
                    {formatBRL(payableCents)}
                  </span>
                )}
              </div>
            </div>

            <Button
              onClick={() => {
                if (!user) {
                  openAuth('login')
                  return
                }
                setStep('confirmar')
              }}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              Continuar para Checkout
            </Button>
          </div>
        ) : step === 'confirmar' ? (
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between rounded-xl border p-3 text-xs">
              <span className="text-zinc-500 font-medium">Valor a pagar:</span>
              <div className="text-right">
                {appliedCoupon ? (
                  <div>
                    <span className="text-xs text-zinc-400 line-through mr-1.5">
                      {formatBRL(details.finalPriceCents)}
                    </span>
                    <span className="font-black text-[#4d0cff] text-sm">
                      {formatBRL(payableCents)}
                    </span>
                  </div>
                ) : (
                  <span className="font-black text-[#4d0cff] text-sm">
                    {formatBRL(payableCents)}
                  </span>
                )}
              </div>
            </div>

            <PaymentMethodSelector
              amountCents={payableCents}
              selectedMethod={paymentMethod}
              onSelectMethod={setPaymentMethod}
              onDetailsChange={setPaymentDetails}
              disabled={submitting}
            />

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep('resumo')}
                className="flex-1 rounded-full font-bold"
              >
                Voltar
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={submitting || !paymentDetails.isReady}
                className="flex-1 rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  `Confirmar ${formatBRL(payableCents)}`
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-3 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <p className="text-base font-black">Pacote Desbloqueado com Sucesso!</p>
            <p className="text-xs leading-5 text-zinc-500">
              Todos os {bundle.posts.length} posts deste combo agora estão liberados para o seu
              usuário.
            </p>
            <Button
              onClick={() => onOpenChange(false)}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              Acessar Conteúdo
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
