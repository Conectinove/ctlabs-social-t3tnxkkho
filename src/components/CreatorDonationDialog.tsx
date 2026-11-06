import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { HeartHandshake, Loader2, CheckCircle2, Sparkles, Info, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'
import { sendDonation, DONATION_PRESETS_CENTS } from '@/services/tips'
import { formatBRL } from '@/lib/monetization'
import { ProfileAvatar } from '@/components/ProfileAvatar'
import { User } from '@/types'

interface CreatorDonationDialogProps {
  creator: User
  open: boolean
  onOpenChange: (open: boolean) => void
  onDonated?: (amountCents: number) => void
}

export function CreatorDonationDialog({
  creator,
  open,
  onOpenChange,
  onDonated,
}: CreatorDonationDialogProps) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  // Fluxo de 3 passos: valor -> pagamento -> concluido
  const [step, setStep] = useState<'valor' | 'pagamento' | 'concluido'>('valor')
  const [selectedCents, setSelectedCents] = useState<number>(1000)
  const [customValueInput, setCustomValueInput] = useState<string>('')
  const [isCustom, setIsCustom] = useState<boolean>(false)
  const [message, setMessage] = useState<string>('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })
  const [loading, setLoading] = useState<boolean>(false)

  // Cálculo do valor final
  const effectiveCents = isCustom
    ? Math.max(100, Math.round((parseFloat(customValueInput.replace(',', '.')) || 0) * 100))
    : selectedCents

  const handleSelectPreset = (cents: number) => {
    setSelectedCents(cents)
    setIsCustom(false)
    setCustomValueInput('')
  }

  const handleCustomChange = (val: string) => {
    setCustomValueInput(val)
    setIsCustom(true)
  }

  const handleContinueToPayment = () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (user.id === creator.id) {
      toast({
        title: 'Ação não permitida',
        description: 'Você não pode doar para seu próprio perfil.',
        variant: 'destructive',
      })
      return
    }
    if (effectiveCents < 100) {
      toast({
        title: 'Valor mínimo',
        description: 'O valor mínimo para doação é R$ 1,00.',
        variant: 'destructive',
      })
      return
    }
    setStep('pagamento')
  }

  const handleConfirmDonation = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!paymentDetails.isReady) {
      toast({
        title: 'Dados incompletos',
        description: 'Verifique as informações do método de pagamento.',
        variant: 'destructive',
      })
      return
    }

    setLoading(true)
    try {
      if (paymentMethod === 'ctlabs_cash') {
        await debitCtlabsCashBalance(effectiveCents, user.id)
      }

      await sendDonation({
        creatorId: creator.id,
        amountCents: effectiveCents,
        paymentMethod,
        message: message.trim() || undefined,
      })

      setStep('concluido')
      toast({
        title: 'Doação enviada com sucesso!',
        description: `Você doou ${formatBRL(effectiveCents)} para @${creator.username || creator.name}.`,
      })
      onDonated?.(effectiveCents)
    } catch (err: any) {
      toast({
        title: 'Falha ao enviar doação',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    onOpenChange(false)
    // Pequeno reset suave após fechar
    setTimeout(() => {
      setStep('valor')
      setIsCustom(false)
      setCustomValueInput('')
      setMessage('')
    }, 200)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-rose-500/10 text-rose-500">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-black text-foreground">
                {step === 'concluido'
                  ? 'Doação Concluída!'
                  : `Apoiar @${creator.username || creator.name}`}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {step === 'valor' && 'Passo 1 de 3: Escolha o valor da sua contribuição'}
                {step === 'pagamento' && 'Passo 2 de 3: Selecione a forma de pagamento'}
                {step === 'concluido' && 'Passo 3 de 3: Recibo da transação simulada'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* AVISO DE COBRANÇA SIMULADA EXPLÍCITO */}
        <Alert className="border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-200 py-2.5">
          <Info className="h-4 w-4 text-amber-600 shrink-0" />
          <AlertDescription className="text-xs leading-relaxed font-medium">
            <strong>Cobrança 100% Simulada:</strong> ambiente de demonstração. Nenhum valor real
            será debitado do seu cartão, Pix ou conta bancária.
          </AlertDescription>
        </Alert>

        {step === 'valor' && (
          <div className="space-y-4 pt-1">
            {/* Informações resumidas do criador */}
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-3">
              <ProfileAvatar user={creator} className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground truncate">
                  {creator.name || creator.username}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  @{creator.username || 'criador'}
                </p>
              </div>
              <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
            </div>

            {/* Valores pré-definidos */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">
                Escolha um valor sugerido:
              </Label>
              <div className="grid grid-cols-4 gap-2">
                {DONATION_PRESETS_CENTS.map((cents) => {
                  const isSelected = !isCustom && selectedCents === cents
                  return (
                    <button
                      key={cents}
                      type="button"
                      onClick={() => handleSelectPreset(cents)}
                      className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all ${
                        isSelected
                          ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-black shadow-xs ring-2 ring-rose-500/30'
                          : 'border-border bg-background hover:bg-muted text-foreground'
                      }`}
                    >
                      <span className="text-xs font-medium text-muted-foreground">Doar</span>
                      <span className="text-sm font-black mt-0.5">{formatBRL(cents)}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Ou valor livre */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">
                Ou digite outro valor livre (mínimo R$ 1,00):
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                  R$
                </span>
                <Input
                  type="number"
                  min="1"
                  step="0.5"
                  placeholder="Ex: 15,00"
                  value={customValueInput}
                  onChange={(e) => handleCustomChange(e.target.value)}
                  className={`pl-9 rounded-xl ${isCustom ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
                />
              </div>
            </div>

            {/* Mensagem de incentivo opcional */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">
                Mensagem para o criador (opcional):
              </Label>
              <Textarea
                placeholder="Escreva uma mensagem de apoio que o criador poderá ver..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
                rows={2}
                className="rounded-xl resize-none text-xs"
              />
            </div>

            {/* Total selecionado */}
            <div className="flex items-center justify-between rounded-2xl bg-muted/60 p-3.5 border border-border">
              <span className="text-xs font-bold text-muted-foreground">Total da doação:</span>
              <span className="text-xl font-black text-rose-600 dark:text-rose-400">
                {formatBRL(effectiveCents)}
              </span>
            </div>

            <Button
              onClick={handleContinueToPayment}
              disabled={effectiveCents < 100}
              className="w-full rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold h-11"
            >
              Continuar para Pagamento
            </Button>
          </div>
        )}

        {step === 'pagamento' && (
          <div className="space-y-4 pt-1">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3 text-xs">
              <div>
                <p className="text-muted-foreground">Doando para:</p>
                <p className="font-bold text-foreground">@{creator.username || creator.name}</p>
              </div>
              <div className="text-right">
                <p className="text-muted-foreground">Valor:</p>
                <p className="font-black text-base text-rose-600 dark:text-rose-400">
                  {formatBRL(effectiveCents)}
                </p>
              </div>
            </div>

            <PaymentMethodSelector
              amountCents={effectiveCents}
              selectedMethod={paymentMethod}
              onSelectMethod={setPaymentMethod}
              onDetailsChange={setPaymentDetails}
              disabled={loading}
            />

            <div className="flex gap-2 pt-1">
              <Button
                variant="outline"
                onClick={() => setStep('valor')}
                disabled={loading}
                className="flex-1 rounded-full font-bold"
              >
                Voltar
              </Button>
              <Button
                onClick={handleConfirmDonation}
                disabled={loading || !paymentDetails.isReady}
                className="flex-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  `Confirmar ${formatBRL(effectiveCents)}`
                )}
              </Button>
            </div>
          </div>
        )}

        {step === 'concluido' && (
          <div className="space-y-4 py-4 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="h-10 w-10" />
            </div>

            <div>
              <p className="text-lg font-black text-foreground">Doação Enviada com Sucesso!</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                O criador <strong>@{creator.username || creator.name}</strong> recebeu uma
                notificação em tempo real sobre a sua doação simulada de{' '}
                <strong className="text-foreground">{formatBRL(effectiveCents)}</strong>.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-muted/40 p-3 text-xs text-left space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Destinatário:</span>
                <span className="font-bold text-foreground">
                  @{creator.username || creator.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Valor doado:</span>
                <span className="font-bold text-emerald-600">{formatBRL(effectiveCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Forma de pagamento:</span>
                <span className="font-bold text-foreground capitalize">{paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Aprovado (Simulado)
                </span>
              </div>
            </div>

            <Button
              onClick={handleClose}
              className="w-full rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold h-11"
            >
              Fechar
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
