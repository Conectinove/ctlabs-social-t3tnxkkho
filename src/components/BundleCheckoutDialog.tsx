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
import { CheckCircle2, Layers, Loader2, ShieldCheck, Sparkles } from 'lucide-react'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'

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

  useEffect(() => {
    if (!open || !bundle) {
      setStep('resumo')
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
        await debitCtlabsCashBalance(details.finalPriceCents, user.id)
      }
      await purchaseBundle(bundle.id, user.id, details.finalPriceCents, {
        paymentMethod,
      })
      setStep('concluido')
      toast({
        title: 'Pacote desbloqueado!',
        description: `Você agora tem acesso aos ${bundle.posts.length} posts do combo.`,
      })
      onSuccess?.()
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

            <div className="flex items-center justify-between rounded-xl bg-zinc-100 p-3.5 text-sm">
              <span className="font-bold text-zinc-700">
                {hasDeduction ? 'Você paga apenas a diferença:' : 'Valor total do combo:'}
              </span>
              <span className="text-lg font-black text-[#4d0cff]">
                {formatBRL(details.finalPriceCents)}
              </span>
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
              <span className="text-zinc-500 font-medium">Valor total do combo:</span>
              <span className="font-black text-[#4d0cff] text-sm">
                {formatBRL(details.finalPriceCents)}
              </span>
            </div>

            <PaymentMethodSelector
              amountCents={details.finalPriceCents}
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
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar Compra'}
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
