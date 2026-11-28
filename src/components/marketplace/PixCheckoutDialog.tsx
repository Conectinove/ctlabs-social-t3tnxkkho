import { useEffect, useState } from 'react'
import { Check, Clock, Copy, KeyRound, Loader2, MessageCircle, QrCode, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { formatBRL } from '@/lib/monetization'
import { Product } from '@/types'

export type PixStep = 'resumo' | 'pix' | 'concluido'

/**
 * Checkout Pix do marketplace — decisão do usuário: SEM gateway real, sem
 * dinheiro processado pela plataforma. O comprador vê a chave Pix/contato do
 * vendedor, copia e paga fora; o pedido fica registrado em `orders` com
 * status "aguardando" até o vendedor confirmar.
 */

interface PixCheckoutDialogProps {
  product: Product
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Registra o pedido em `orders` (status "aguardando"); chamado ao concluir. */
  onRegisterOrder: () => Promise<void>
  onGoToMarketplace: () => void
}

export default function PixCheckoutDialog({
  product,
  open,
  onOpenChange,
  onRegisterOrder,
  onGoToMarketplace,
}: PixCheckoutDialogProps) {
  const { toast } = useToast()
  const [step, setStep] = useState<PixStep>('resumo')
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (open) {
      setStep('resumo')
      setCopied(false)
    }
  }, [open])

  const pixKey = (product.pix_key || '').trim()
  const seller = product.expand?.seller
  const sellerName = seller?.name || seller?.username || 'o vendedor'
  const sellerContact = seller?.username ? `@${seller.username}` : sellerName

  const handleRegister = async () => {
    setSubmitting(true)
    try {
      await onRegisterOrder()
      setStep('concluido')
    } catch {
      toast({
        title: 'Não foi possível registrar o pedido',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pixKey)
      setCopied(true)
      toast({ title: 'Chave Pix copiada!', description: 'Cole no app do seu banco para pagar.' })
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast({
        title: 'Não foi possível copiar',
        description: 'Selecione a chave e copie manualmente.',
        variant: 'destructive',
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <QrCode className="h-4 w-4 text-[#4d0cff]" />
            {step === 'concluido' ? 'Pedido registrado' : 'Pagamento com Pix'}
          </DialogTitle>
          <DialogDescription>
            {step === 'concluido'
              ? `Aguardando ${sellerName} confirmar o recebimento.`
              : `Pague ${formatBRL(product.price_cents)} direto para ${sellerContact} — nada é processado pela plataforma.`}
          </DialogDescription>
        </DialogHeader>

        {step === 'resumo' && (
          <div className="space-y-4">
            <div className="flex gap-3 rounded-2xl border border-zinc-200 p-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#4d0cff]/10 text-[#4d0cff]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-black">{product.title}</p>
                <p className="truncate text-xs text-zinc-500">Vendedor: {sellerContact}</p>
                <p className="mt-1 text-base font-black text-[#4d0cff]">
                  {formatBRL(product.price_cents)}
                </p>
              </div>
            </div>
            {pixKey ? (
              <Button
                onClick={() => setStep('pix')}
                className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                Ver chave Pix
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-700">
                  {sellerName} ainda não cadastrou uma chave Pix neste anúncio. Fale com{' '}
                  {sellerContact} pelo chat ou no perfil para combinar o pagamento.
                </p>
                <Button
                  onClick={handleRegister}
                  disabled={submitting}
                  className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Registrar pedido mesmo assim'
                  )}
                </Button>
              </div>
            )}
          </div>
        )}

        {step === 'pix' && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl border border-zinc-200 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Chave Pix de {sellerContact}
              </p>
              <p className="break-all rounded-xl bg-zinc-50 p-3 font-mono text-sm font-bold text-zinc-900">
                {pixKey}
              </p>
              <Button
                variant={copied ? 'secondary' : 'outline'}
                onClick={handleCopy}
                aria-label="Copiar chave Pix"
                className="w-full rounded-full font-bold"
              >
                {copied ? (
                  <>
                    <Check className="mr-1.5 h-4 w-4 text-emerald-600" /> Copiada!
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-4 w-4" /> Copiar chave Pix
                  </>
                )}
              </Button>
            </div>
            <ol className="list-inside list-decimal space-y-1 rounded-2xl bg-zinc-50 p-3 text-xs leading-5 text-zinc-600">
              <li>Copie a chave Pix acima.</li>
              <li>Pague {formatBRL(product.price_cents)} no app do seu banco.</li>
              <li>Avise {sellerContact} pelo chat — o pedido já está registrado.</li>
            </ol>
            <Button
              onClick={handleRegister}
              disabled={submitting}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <MessageCircle className="mr-1.5 h-4 w-4" /> Já paguei — registrar pedido
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setStep('resumo')}
              className="w-full rounded-full text-xs text-zinc-500"
            >
              Voltar
            </Button>
          </div>
        )}

        {step === 'concluido' && (
          <div className="space-y-4 text-center">
            <div className="grid h-12 w-12 mx-auto place-items-center rounded-full bg-amber-50">
              <span className="text-xl" aria-hidden>
                ⏳
              </span>
            </div>
            <p className="text-sm font-black">Compra aguardando confirmação</p>
            <p className="text-xs leading-5 text-zinc-500">
              Seu pedido de {formatBRL(product.price_cents)} em “{product.title}” foi registrado.
              Depois de pagar o Pix, avise {sellerContact} — quando o vendedor confirmar, o status
              muda para “Confirmado”.
            </p>
            <Button
              onClick={() => {
                onOpenChange(false)
                onGoToMarketplace()
              }}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              Voltar ao marketplace
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Etiqueta pequena do status do pedido (comprador e vendedor reusam). */
export function OrderStatusBadge({ status }: { status?: string }) {
  const map: Record<string, { label: string; className: string; Icon: typeof Check }> = {
    aguardando: {
      label: 'Aguardando confirmação',
      className: 'bg-amber-50 text-amber-700',
      Icon: Clock,
    },
    confirmado: { label: 'Confirmado', className: 'bg-emerald-50 text-emerald-700', Icon: Check },
    cancelado: { label: 'Cancelado', className: 'bg-rose-50 text-rose-600', Icon: XCircle },
  }
  const entry = (status && map[status]) || {
    label: 'Aguardando confirmação',
    className: 'bg-amber-50 text-amber-700',
    Icon: XCircle,
  }
  const Icon = entry.Icon
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${entry.className}`}
    >
      <Icon className="h-3 w-3" />
      {entry.label}
    </span>
  )
}
