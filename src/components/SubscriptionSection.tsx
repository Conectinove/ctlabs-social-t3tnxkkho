import { useState } from 'react'
import { Crown, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { subscribe, unsubscribe } from '@/services/subscriptions'
import { PREMIUM_PLAN, formatBRL } from '@/lib/monetization'
import { cn } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'

const BENEFITS = [
  'Posts exclusivos de criadores que você segue',
  'Selo de assinante no seu perfil',
  'Apoio direto aos criadores da comunidade',
]

export default function SubscriptionSection() {
  const { user, refreshUser } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const active = Boolean(user?.is_premium)

  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })

  const handleAction = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (active) {
      try {
        setLoading(true)
        await unsubscribe(user.id)
        toast({ title: 'Assinatura cancelada', description: 'Você voltou ao plano gratuito.' })
        await refreshUser()
      } catch {
        toast({ title: 'Não foi possível cancelar a assinatura', variant: 'destructive' })
      } finally {
        setLoading(false)
      }
    } else {
      setCheckoutOpen(true)
    }
  }

  const handleConfirmSubscribe = async () => {
    if (!user) return
    if (!paymentDetails.isReady) {
      toast({
        title: 'Atenção',
        description: 'Verifique os dados do pagamento antes de prosseguir.',
        variant: 'destructive',
      })
      return
    }
    setLoading(true)
    try {
      if (paymentMethod === 'ctlabs_cash') {
        await debitCtlabsCashBalance(PREMIUM_PLAN.priceCents, user.id)
      }
      await subscribe(user.id, undefined, {
        paymentMethod,
      })
      toast({
        title: `Bem-vindo ao ${PREMIUM_PLAN.name}!`,
        description: 'Agora você tem acesso aos posts exclusivos.',
      })
      await refreshUser()
      setCheckoutOpen(false)
    } catch (err: any) {
      toast({
        title: 'Não foi possível ativar a assinatura',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <section id="assinatura" className="border-b p-6">
      <h2 className="flex items-center gap-2 text-base font-black">
        <Crown className="h-4 w-4 text-[#4d0cff]" />
        Assinatura
      </h2>

      <div
        className={cn(
          'mt-4 rounded-2xl border p-5',
          active ? 'border-[#4d0cff] bg-violet-50/60' : 'border-zinc-200',
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-black">
              {PREMIUM_PLAN.name}
              <span className="rounded-full bg-[#4d0cff] px-2 py-0.5 text-[9px] font-black uppercase text-white">
                {active ? 'Ativo' : 'Plano'}
              </span>
            </p>
            <p className="mt-1 text-2xl font-black tracking-tight">
              {formatBRL(PREMIUM_PLAN.priceCents)}
              <span className="text-sm font-semibold text-zinc-400">/mês</span>
            </p>
          </div>
          <Sparkles className="h-8 w-8 text-[#4d0cff]" />
        </div>

        <p className="mt-3 text-xs leading-5 text-zinc-500">{PREMIUM_PLAN.description}</p>
        <ul className="mt-3 space-y-1.5">
          {BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2 text-xs text-zinc-600">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4d0cff]" />
              {benefit}
            </li>
          ))}
        </ul>

        <Button
          type="button"
          onClick={handleAction}
          disabled={loading}
          className={cn(
            'mt-4 w-full rounded-full font-bold',
            active
              ? 'border border-[#4d0cff] bg-white text-[#4d0cff] hover:bg-violet-50 dark:bg-zinc-900'
              : 'bg-[#4d0cff] hover:bg-[#3d00dc] text-white',
          )}
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {active ? 'Cancelar assinatura' : `Assinar por ${PREMIUM_PLAN.label}`}
        </Button>
        <p className="mt-2 text-center text-[10px] text-zinc-400">
          Valor ilustrativo — nenhum pagamento real é processado nesta versão.
        </p>
      </div>

      {/* Dialog de Checkout Premium com seleção de método */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Crown className="h-5 w-5 text-[#4d0cff]" />
              Assinar {PREMIUM_PLAN.name}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Acesso total a conteúdos exclusivos, selo de assinante e benefícios VIP.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex items-baseline justify-between rounded-xl bg-muted/50 border p-3.5">
              <span className="font-bold text-sm">{PREMIUM_PLAN.name}</span>
              <span className="text-xl font-black text-foreground">
                {formatBRL(PREMIUM_PLAN.priceCents)}
                <span className="text-xs font-normal text-muted-foreground">/mês</span>
              </span>
            </div>

            <PaymentMethodSelector
              amountCents={PREMIUM_PLAN.priceCents}
              selectedMethod={paymentMethod}
              onSelectMethod={setPaymentMethod}
              onDetailsChange={setPaymentDetails}
              disabled={loading}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCheckoutOpen(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSubscribe}
              disabled={loading || !paymentDetails.isReady}
              className="bg-[#4d0cff] hover:bg-[#3d00dc] text-white font-bold"
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar Assinatura ({formatBRL(PREMIUM_PLAN.priceCents)})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
