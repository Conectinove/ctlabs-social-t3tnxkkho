import { useEffect, useMemo, useState } from 'react'
import { CreditCard, FileText, QrCode } from 'lucide-react'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { PaymentMethodSelector, type PaymentDetails } from '@/components/PaymentMethodSelector'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Wallet, Loader2, Rocket, AlertCircle, ExternalLink, Layers } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import { formatBRL } from '@/lib/monetization'
import { getCtlabsCashBalance } from '@/services/payments'
import {
  BOOST_PACKAGES,
  boostPost,
  getBoostPackage,
  isBoostActive,
  getPostBoostInfo,
  type BoostPackageId,
  type BoostPaymentMethod,
  type PostBoostInfo,
} from '@/services/boost'
import { getUserAvailableBundleCredits, type UserBundleCreditsInfo } from '@/services/bundles'
import type { PaymentMethodType } from '@/types'

interface BoostPostDialogProps {
  postId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Avisa o feed que o post mudou de estado (selo Impulsionado). */
  onBoosted?: (postId: string) => void
}

/**
 * Fluxo de "Impulsionar publicação" — pagamento SIMULADO com Ctlabs Cash
 * (créditos internos da rede; nenhum gateway real é chamado).
 * Sem saldo suficiente, tenta pagar com 1 crédito de pacote adquirido.
 */
export function BoostPostDialog({ postId, open, onOpenChange, onBoosted }: BoostPostDialogProps) {
  const { toast } = useToast()
  const { user } = useAuth()
  const [balance, setBalance] = useState<number | null>(null)
  const [selected, setSelected] = useState<BoostPackageId>('alcance')
  const [submitting, setSubmitting] = useState(false)
  const [existing, setExisting] = useState<PostBoostInfo | null>(null)
  const [loadingExisting, setLoadingExisting] = useState(false)
  const [bundleCredits, setBundleCredits] = useState<UserBundleCreditsInfo[]>([])
  const [loadingCredits, setLoadingCredits] = useState(false)
  // Modo de pagamento: interno (Ctlabs Cash / crédito de pacote) ou método externo simulado
  const [paymentChannel, setPaymentChannel] = useState<'internal' | BoostPaymentMethod>('internal')
  /** Valor que o serviço boostPost espera para o canal interno (saldo/creditos). */
  const INTERNAL_CHANNEL_VALUE = 'ctlabs_cash' as const
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setSubmitting(false)
    setBalance(null)
    setExisting(null)
    setBundleCredits([])
    setPaymentChannel('internal')
    setPaymentDetails(null)
    if (user) {
      getCtlabsCashBalance(user.id)
        .then((b) => {
          if (!cancelled) setBalance(b)
        })
        .catch(() => {
          if (!cancelled) setBalance(0)
        })
      setLoadingCredits(true)
      getUserAvailableBundleCredits()
        .then((credits) => {
          if (!cancelled) setBundleCredits(credits)
        })
        .catch(() => {
          if (!cancelled) setBundleCredits([])
        })
        .finally(() => {
          if (!cancelled) setLoadingCredits(false)
        })
    } else {
      setBalance(0)
    }
    if (postId) {
      setLoadingExisting(true)
      getPostBoostInfo(postId)
        .then((info) => {
          if (!cancelled) setExisting(info)
        })
        .catch(() => undefined)
        .finally(() => {
          if (!cancelled) setLoadingExisting(false)
        })
    }
    return () => {
      cancelled = true
    }
  }, [open, postId, user])

  const chosen = useMemo(() => getBoostPackage(selected), [selected])
  const hasBundleCredit = bundleCredits.length > 0
  const totalRemainingCredits = bundleCredits.reduce((sum, c) => sum + c.remainingCredits, 0)
  const isExternalMethod = paymentChannel !== 'internal'
  const insufficient =
    !isExternalMethod && balance !== null && chosen ? balance < chosen.costCents : false
  // Cartão precisa de dados válidos; PIX/boleto/PayPal e os métodos internos estão sempre prontos
  const externalNotReady = isExternalMethod && paymentDetails !== null && !paymentDetails.isReady
  const cannotConfirm = (!isExternalMethod && insufficient && !hasBundleCredit) || externalNotReady

  const handleBoost = async () => {
    if (!postId || !chosen) return
    setSubmitting(true)
    try {
      // Canal "interno" do RadioGroup é mapeado para o valor que o serviço espera
      const method: BoostPaymentMethod =
        paymentChannel === 'internal' ? INTERNAL_CHANNEL_VALUE : paymentChannel
      const result = await boostPost(postId, chosen.id, method)
      const methodLabels: Record<string, string> = {
        pix: 'PIX',
        credit_card: 'cartão de crédito',
        boleto: 'boleto',
        paypal: 'PayPal',
        bundle_credit: 'crédito de pacote',
      }
      const paidWith =
        result.paymentMethod === 'bundle_credit'
          ? `pago com 1 crédito do pacote "${result.bundleCredit?.bundleTitle}" (nada debitado do Ctlabs Cash)`
          : result.paymentMethod === 'ctlabs_cash'
            ? `debitamos ${formatBRL(result.package.costCents)} do seu Ctlabs Cash`
            : `pagamento ${methodLabels[result.paymentMethod] || result.paymentMethod} SIMULADO aprovado (nada foi cobrado de verdade)`
      toast({
        title: 'Publicação impulsionada (simulado)',
        description: `Pacote ${result.package.label} por ${result.package.days} dias — ${paidWith}.`,
      })
      onBoosted?.(postId)
      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Não foi possível impulsionar',
        description: err instanceof Error ? err.message : 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const activeBoost = existing && isBoostActive(existing) ? existing : null

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black text-zinc-900">
            <Rocket className="h-4 w-4 text-[#4d0cff]" aria-hidden />
            Impulsionar publicação
          </DialogTitle>
          <DialogDescription>
            Pagamento <strong>simulado</strong> com saldo interno — nenhum valor real é cobrado.
          </DialogDescription>
        </DialogHeader>

        {loadingExisting ? (
          <div className="space-y-2 py-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <>
            {activeBoost && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-800 flex items-start gap-2">
                <Rocket className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden />
                <span>
                  Este post já está impulsionado ({getBoostPackage(activeBoost.packageId)?.label})
                  até{' '}
                  {activeBoost.expiresAt
                    ? new Date(activeBoost.expiresAt).toLocaleDateString('pt-BR')
                    : '—'}
                  . Um novo impulsionamento substitui o atual.
                </span>
              </div>
            )}

            {/* Saldo disponível */}
            <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50/60 px-3 py-2">
              <span className="flex items-center gap-2 text-xs font-bold text-zinc-700">
                <Wallet className="h-3.5 w-3.5 text-amber-600" aria-hidden /> Ctlabs Cash
              </span>
              {balance === null ? (
                <Skeleton className="h-4 w-20" />
              ) : (
                <span className="text-xs font-black text-zinc-900">{formatBRL(balance)}</span>
              )}
            </div>

            {/* Créditos de pacote adquirido (fallback de pagamento) */}
            <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50/60 px-3 py-2">
              <span className="flex items-center gap-2 text-xs font-bold text-zinc-700">
                <Layers className="h-3.5 w-3.5 text-[#4d0cff]" aria-hidden /> Créditos de pacote
              </span>
              {loadingCredits ? (
                <Skeleton className="h-4 w-20" />
              ) : hasBundleCredit ? (
                <span className="text-xs font-black text-zinc-900">
                  {totalRemainingCredits} disponível{totalRemainingCredits === 1 ? '' : 'eis'}
                  {bundleCredits[0]?.bundleTitle ? ` · ${bundleCredits[0].bundleTitle}` : ''}
                </span>
              ) : (
                <span className="text-xs text-zinc-500">nenhum</span>
              )}
            </div>

            {/* Escolha do canal de pagamento: métodos internos ou PIX/cartão/boleto/PayPal simulados */}
            <div className="space-y-2">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Canal de pagamento
              </Label>
              <RadioGroup
                value={paymentChannel}
                onValueChange={(val) => setPaymentChannel(val as 'internal' | BoostPaymentMethod)}
                disabled={submitting}
                className="grid grid-cols-2 gap-2"
              >
                <label
                  htmlFor="boost-channel-internal"
                  className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 transition-all ${
                    paymentChannel === 'internal'
                      ? 'border-[#4d0cff] bg-[#4d0cff]/5 ring-1 ring-[#4d0cff]'
                      : 'border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <RadioGroupItem value="internal" id="boost-channel-internal" className="mt-0.5" />
                  <div className="min-w-0">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                      <Wallet className="h-3.5 w-3.5 text-amber-600" aria-hidden /> Interno
                    </span>
                    <p className="mt-0.5 text-[10px] text-zinc-500 leading-tight">
                      Ctlabs Cash ou crédito de pacote
                    </p>
                  </div>
                </label>
                {(
                  [
                    { id: 'pix', label: 'PIX', icon: QrCode, iconCls: 'text-emerald-600' },
                    {
                      id: 'credit_card',
                      label: 'Cartão',
                      icon: CreditCard,
                      iconCls: 'text-blue-600',
                    },
                    { id: 'boleto', label: 'Boleto', icon: FileText, iconCls: 'text-amber-600' },
                  ] as const
                ).map(({ id, label, icon: Icon, iconCls }) => (
                  <label
                    key={id}
                    htmlFor={`boost-channel-${id}`}
                    className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 transition-all ${
                      paymentChannel === id
                        ? 'border-[#4d0cff] bg-[#4d0cff]/5 ring-1 ring-[#4d0cff]'
                        : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <RadioGroupItem value={id} id={`boost-channel-${id}`} className="mt-0.5" />
                    <div className="min-w-0">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                        <Icon className={`h-3.5 w-3.5 ${iconCls}`} aria-hidden /> {label}
                      </span>
                      <p className="mt-0.5 text-[10px] text-zinc-500 leading-tight">simulado</p>
                    </div>
                  </label>
                ))}
              </RadioGroup>
            </div>

            {isExternalMethod && (
              <PaymentMethodSelector
                amountCents={chosen?.costCents || 0}
                selectedMethod={paymentChannel as PaymentMethodType}
                onSelectMethod={(m: PaymentMethodType) =>
                  setPaymentChannel(m as BoostPaymentMethod)
                }
                onDetailsChange={setPaymentDetails}
                disabled={submitting}
                showSimulatedBanner={false}
              />
            )}

            {/* Pacotes (apenas no canal interno — no externo o pacote fica acima) */}
            <div className="space-y-2" role="radiogroup" aria-label="Pacote de impulsionamento">
              {BOOST_PACKAGES.map((pack) => {
                const isSelected = selected === pack.id
                const notEnough = balance !== null && balance < pack.costCents
                const canFallbackToCredit = notEnough && hasBundleCredit
                return (
                  <button
                    key={pack.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={submitting}
                    onClick={() => setSelected(pack.id)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d0cff] ${
                      isSelected
                        ? 'border-[#4d0cff] bg-[#4d0cff]/5 ring-1 ring-[#4d0cff]'
                        : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-zinc-900">{pack.label}</span>
                      <span className="text-sm font-black text-[#4d0cff]">
                        {formatBRL(pack.costCents)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{pack.description}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className="text-[10px] border-zinc-200 text-zinc-500"
                      >
                        {pack.days} dias
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[10px] border-zinc-200 text-zinc-500"
                      >
                        alcance estimado {pack.estimatedReach} (simulado)
                      </Badge>
                      {isExternalMethod ? (
                        <Badge className="text-[10px] border-emerald-200 bg-emerald-50 text-emerald-700">
                          cobrança{' '}
                          {paymentChannel === 'pix'
                            ? 'PIX'
                            : paymentChannel === 'boleto'
                              ? 'boleto'
                              : 'cartão'}{' '}
                          simulada
                        </Badge>
                      ) : (
                        notEnough &&
                        hasBundleCredit && (
                          <Badge className="text-[10px] border-[#4d0cff]/30 bg-[#4d0cff]/5 text-[#4d0cff]">
                            pago com crédito de pacote
                          </Badge>
                        )
                      )}
                      {notEnough && !hasBundleCredit && (
                        <Badge className="text-[10px] border-rose-200 bg-rose-50 text-rose-700">
                          saldo e créditos insuficientes
                        </Badge>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {insufficient && (
              <div
                className={`rounded-lg px-3 py-2 text-xs flex items-start gap-2 ${
                  hasBundleCredit
                    ? 'border border-[#4d0cff]/30 bg-[#4d0cff]/5 text-[#4d0cff]'
                    : 'border border-amber-200 bg-amber-50/60 text-amber-800'
                }`}
              >
                <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden />
                {hasBundleCredit ? (
                  <span>
                    Sem saldo suficiente em Ctlabs Cash — ao confirmar, consumimos{' '}
                    <strong>1 crédito do pacote "{bundleCredits[0]?.bundleTitle}"</strong> para
                    pagar o impulsionamento (simulado). Restarão {totalRemainingCredits - 1} crédito
                    {totalRemainingCredits - 1 === 1 ? '' : 's'}.
                  </span>
                ) : (
                  <span>
                    Saldo insuficiente em Ctlabs Cash e nenhum crédito de pacote disponível.
                    Recarregue na aba da carteira nas configurações (simulado).
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <p className="text-[10px] leading-tight text-zinc-400">
                {isExternalMethod
                  ? 'Cobrança externa SIMULADA (PIX/cartão/boleto) — nenhum gateway é chamado. A transação entra nos relatórios de vendas como fonte "Boosts".'
                  : 'A cobrança é em créditos internos (simulada) e a transação entra nos relatórios de vendas como fonte "Boosts".'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  disabled={submitting}
                >
                  Cancelar
                </Button>
                <Button
                  size="sm"
                  className="bg-[#4d0cff] hover:bg-[#4d0cff]/90 text-white"
                  disabled={submitting || cannotConfirm || !postId}
                  onClick={handleBoost}
                  aria-label={`Impulsionar publicação com o pacote ${chosen?.label} por ${formatBRL(chosen?.costCents || 0)} (simulado)`}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Processando…
                    </>
                  ) : (
                    <>
                      <Rocket className="h-3.5 w-3.5" aria-hidden /> Impulsionar
                    </>
                  )}
                </Button>
              </div>
            </div>

            <p className="flex items-center gap-1 text-[10px] text-zinc-400">
              <ExternalLink className="h-3 w-3" aria-hidden /> Nenhum gateway externo é chamado — o
              débito é no saldo interno, em crédito de pacote adquirido ou um método externo apenas
              simulado (PIX/cartão/boleto).
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default BoostPostDialog
