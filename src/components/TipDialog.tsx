import { useState } from 'react'
import { CheckCircle2, HandCoins, Loader2, ShieldCheck } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import { sendTip } from '@/services/tips'
import { formatBRL, getCustomTipPresetsCents } from '@/lib/monetization'
import { cn } from '@/lib/utils'
import { User } from '@/types'

type Step = 'valor' | 'confirmar' | 'concluido'

/** Diálogo de gorjeta simulada para um criador (sem cobrança real). */
export default function TipDialog({
  creator,
  postId,
  open,
  onOpenChange,
  onTipSent,
}: {
  creator?: User | null
  postId?: string
  open: boolean
  onOpenChange: (value: boolean) => void
  onTipSent?: (amountCents: number) => void
}) {
  const { toast } = useToast()
  const [step, setStep] = useState<Step>('valor')
  const [amountCents, setAmountCents] = useState<number | null>(null)
  const [custom, setCustom] = useState('')
  const [card, setCard] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const username = creator?.username || creator?.name || 'criador'
  const effectiveCents =
    amountCents !== null
      ? amountCents
      : Math.round((parseFloat(custom.replace(',', '.')) || 0) * 100)

  const openDialog = (next: boolean) => {
    if (next) {
      setStep('valor')
      setAmountCents(null)
      setCustom('')
      setCard('')
    }
    onOpenChange(next)
  }

  const confirm = async () => {
    if (!creator) return
    setSubmitting(true)
    try {
      await sendTip({ creatorId: creator.id, postId, amountCents: effectiveCents })
      setStep('concluido')
      onTipSent?.(effectiveCents)
    } catch {
      toast({
        title: 'Não foi possível enviar a gorjeta',
        description: 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={openDialog}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <HandCoins className="h-4 w-4 text-[#4d0cff]" />
            {step === 'concluido' ? 'Gorjeta enviada' : 'Enviar gorjeta'}
          </DialogTitle>
          <DialogDescription>
            Simulação — nenhuma cobrança real é processada nesta versão.
          </DialogDescription>
        </DialogHeader>

        {step === 'valor' && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-600">
              Apoie <span className="font-bold">@{username}</span> com uma gorjeta:
            </p>
            <div className="grid grid-cols-3 gap-2">
              {getCustomTipPresetsCents().map((cents) => (
                <button
                  key={cents}
                  type="button"
                  onClick={() => {
                    setAmountCents(cents)
                    setCustom('')
                  }}
                  className={cn(
                    'rounded-2xl border py-3 text-sm font-black transition',
                    amountCents === cents
                      ? 'border-[#4d0cff] bg-violet-50 text-[#4d0cff]'
                      : 'border-zinc-200 text-zinc-600 hover:border-[#4d0cff]/40',
                  )}
                >
                  {formatBRL(cents)}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-600">Outro valor (R$)</label>
              <Input
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value.replace(/[^\d,.]/g, ''))
                  setAmountCents(null)
                }}
                placeholder="Ex.: 7,50"
                inputMode="decimal"
              />
            </div>
            <Button
              onClick={() => setStep('confirmar')}
              disabled={effectiveCents < 1}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              Continuar com {formatBRL(effectiveCents || 0)}
            </Button>
          </div>
        )}

        {step === 'confirmar' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl border border-zinc-200 p-3 text-sm">
              <span className="font-bold text-zinc-600">Gorjeta para @{username}</span>
              <span className="font-black text-[#4d0cff]">{formatBRL(effectiveCents || 0)}</span>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-600">
                Número do cartão (apenas demonstração)
              </label>
              <Input
                value={card}
                onChange={(e) => setCard(e.target.value.replace(/[^\d ]/g, '').slice(0, 19))}
                placeholder="0000 0000 0000 0000"
                inputMode="numeric"
              />
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Gorjeta simulada — nenhum pagamento real é feito.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep('valor')}
                className="flex-1 rounded-full font-bold"
              >
                Voltar
              </Button>
              <Button
                onClick={confirm}
                disabled={submitting || card.replace(/\D/g, '').length < 12}
                className="flex-1 rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar'}
              </Button>
            </div>
          </div>
        )}

        {step === 'concluido' && (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <p className="text-sm font-black">
              Gorjeta de {formatBRL(effectiveCents || 0)} registrada!
            </p>
            <p className="text-xs leading-5 text-zinc-500">
              Simulação — sua gorjeta para @{username} foi registrada, mas nada foi cobrado.
            </p>
            <Button
              onClick={() => openDialog(false)}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              Concluir
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
