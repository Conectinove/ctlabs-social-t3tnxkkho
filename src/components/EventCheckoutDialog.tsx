import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Ticket, Sparkles, CheckCircle2, ShieldCheck, Calendar, Clock } from 'lucide-react'
import { EventItem } from '@/types'
import { formatBRL } from '@/lib/monetization'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType } from '@/services/payments'
import { purchaseEventTicket } from '@/services/events'
import { useToast } from '@/hooks/use-toast'

interface EventCheckoutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: EventItem | null
  onSuccess?: () => void
}

export default function EventCheckoutDialog({
  open,
  onOpenChange,
  event,
  onSuccess,
}: EventCheckoutDialogProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })

  if (!event) return null

  const priceCents = event.price_cents || 0

  const handleConfirmPurchase = async () => {
    setLoading(true)
    try {
      await purchaseEventTicket(event.id, paymentDetails.method || paymentMethod)
      setSuccess(true)
      toast({
        title: 'Ingresso adquirido com sucesso!',
        description: 'Sua presença foi confirmada neste evento.',
      })
      setTimeout(() => {
        setSuccess(false)
        onOpenChange(false)
        onSuccess?.()
      }, 1500)
    } catch (err) {
      toast({
        title: 'Erro na compra do ingresso',
        description: err instanceof Error ? err.message : 'Não foi possível concluir o pedido.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md sm:max-w-lg overflow-y-auto max-h-[92vh]">
        <DialogHeader>
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <Ticket className="h-5 w-5" />
            <span className="text-xs font-black uppercase tracking-wider">Ingresso Oficial</span>
          </div>
          <DialogTitle className="text-lg font-black text-foreground">
            Confirmar Presença no Evento
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Adquira seu ingresso para ter acesso garantido ao evento.
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="py-8 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8 animate-bounce" />
            </div>
            <h3 className="text-base font-black text-foreground">Ingresso Garantido!</h3>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              Sua presença já está confirmada no evento{' '}
              <strong className="text-foreground">{event.title}</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            {/* Resumo do Evento */}
            <div className="rounded-2xl border border-border bg-muted/40 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-black text-foreground truncate">{event.title}</h4>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                    <Calendar className="h-3.5 w-3.5 text-[#4d0cff]" />
                    {new Date(event.event_date).toLocaleDateString('pt-BR', {
                      weekday: 'short',
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-bold text-muted-foreground block">Valor</span>
                  <span className="text-base font-black text-[#4d0cff]">
                    {formatBRL(priceCents)}
                  </span>
                </div>
              </div>
            </div>

            {/* Seletor de Pagamento com simulação explícita */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-foreground">Forma de pagamento:</label>
              <PaymentMethodSelector
                amountCents={priceCents}
                selectedMethod={paymentMethod}
                onSelectMethod={setPaymentMethod}
                onDetailsChange={setPaymentDetails}
                disabled={loading}
              />
            </div>

            {/* Aviso de Simulação */}
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 p-2.5 text-[11px] text-amber-800 dark:text-amber-300">
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Ambiente 100% simulado: nenhuma cobrança real será efetuada no seu cartão ou Pix.
              </span>
            </div>

            {/* Botão de Ação */}
            <Button
              onClick={handleConfirmPurchase}
              disabled={loading}
              className="w-full rounded-full bg-[#4d0cff] hover:bg-[#3d00dc] text-white font-black py-2.5 shadow-md"
            >
              {loading ? (
                'Processando pagamento simulado...'
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4 text-amber-300" />
                  Confirmar Inscrição por {formatBRL(priceCents)}
                </>
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
