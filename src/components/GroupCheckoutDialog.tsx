import { useState } from 'react'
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
import { Group } from '@/types'
import { purchaseGroupAccess } from '@/services/groups'
import { formatBRL } from '@/lib/monetization'
import { groupImageUrl } from '@/lib/media'
import { CheckCircle2, DollarSign, Loader2, ShieldCheck, Users2 } from 'lucide-react'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'

interface GroupCheckoutDialogProps {
  group: Group | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (updatedGroup: Group) => void
}

export default function GroupCheckoutDialog({
  group,
  open,
  onOpenChange,
  onSuccess,
}: GroupCheckoutDialogProps) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [submitting, setSubmitting] = useState(false)
  const [step, setStep] = useState<'resumo' | 'confirmar' | 'concluido'>('resumo')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })

  if (!group) return null

  const priceCents = group.price_cents || 0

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
        await debitCtlabsCashBalance(priceCents, user.id)
      }
      const updated = await purchaseGroupAccess(group.id, {
        paymentMethod,
      })
      setStep('concluido')
      toast({
        title: 'Acesso liberado!',
        description: `Você agora faz parte do grupo "${group.name}".`,
      })
      onSuccess?.(updated)
    } catch (err: any) {
      toast({
        title: 'Erro no checkout do grupo',
        description: err?.message || '',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    setStep('resumo')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(v) : handleClose())}>
      <DialogContent className="sm:max-w-[430px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <DollarSign className="h-5 w-5 text-[#4d0cff]" />
            {step === 'concluido' ? 'Acesso ao Grupo Confirmado!' : 'Entrar em Grupo Pago'}
          </DialogTitle>
          <DialogDescription>
            Simulação — nenhuma cobrança real é realizada na sua conta (modo de testes).
          </DialogDescription>
        </DialogHeader>

        {step === 'resumo' ? (
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-3.5 rounded-2xl border border-violet-100 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/30 p-4">
              <img
                src={groupImageUrl(group)}
                alt={group.name}
                className="h-14 w-14 rounded-full object-cover border border-border shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-[10px] px-2 py-0.5 mb-1">
                  Grupo Exclusivo
                </span>
                <p className="text-sm font-black text-foreground truncate">{group.name}</p>
                {group.description && (
                  <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                    {group.description}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Users2 className="h-4 w-4" /> Membros ativos
                </span>
                <span className="font-bold text-foreground">
                  {Array.isArray(group.members) ? group.members.length : 0} participantes
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
                <span className="font-bold text-foreground">Valor de acesso único:</span>
                <span className="text-xl font-black text-[#4d0cff]">{formatBRL(priceCents)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
              💡 Ao confirmar, você obtém acesso permanente ao bate-papo em tempo real com todos os
              membros do grupo.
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
            <div className="flex items-center justify-between rounded-xl border border-border p-3 text-xs">
              <span className="text-muted-foreground">Valor de acesso único:</span>
              <span className="text-base font-black text-[#4d0cff]">{formatBRL(priceCents)}</span>
            </div>

            <PaymentMethodSelector
              amountCents={priceCents}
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
                className="flex-1 rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar e Entrar'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-3 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <p className="text-base font-black text-foreground">Acesso ao Grupo Liberado!</p>
            <p className="text-xs leading-5 text-muted-foreground">
              Seu pagamento simulado de {formatBRL(priceCents)} foi processado com sucesso. Você já
              pode interagir e enviar mensagens neste canal.
            </p>
            <Button
              onClick={handleClose}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              Abrir Bate-Papo
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
