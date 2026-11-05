import { useState, useEffect } from 'react'
import {
  CreditCard,
  QrCode,
  FileText,
  Wallet,
  CheckCircle2,
  Copy,
  Check,
  AlertCircle,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  PaymentMethodType,
  PAYMENT_METHODS,
  detectCardBrand,
  CARD_BRAND_NAMES,
  getCtlabsCashBalance,
  addCtlabsCashBalance,
} from '@/services/payments'
import { formatBRL } from '@/lib/monetization'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'

export interface PaymentDetails {
  method: PaymentMethodType
  cardBrand?: string
  installments?: number
  isReady: boolean
}

interface PaymentMethodSelectorProps {
  amountCents: number
  selectedMethod: PaymentMethodType
  onSelectMethod: (method: PaymentMethodType) => void
  onDetailsChange?: (details: PaymentDetails) => void
  disabled?: boolean
  className?: string
  /** Texto personalizado para o botão de confirmação dentro de métodos que têm etapa interna */
  confirmLabel?: string
  showSimulatedBanner?: boolean
  /** Oculta a opção Ctlabs Cash (ex: na própria recarga da carteira) */
  hideCtlabsCashOption?: boolean
}

export function PaymentMethodSelector({
  amountCents,
  selectedMethod,
  onSelectMethod,
  onDetailsChange,
  disabled = false,
  className = '',
  showSimulatedBanner = true,
  hideCtlabsCashOption = false,
}: PaymentMethodSelectorProps) {
  const { user } = useAuth()
  const { toast } = useToast()

  // Pix state
  const [copiedPix, setCopiedPix] = useState(false)
  const fakePixCode = `00020126580014br.gov.bcb.pix0136ctlabs-${Math.random().toString(36).substring(2, 10)}-fake520400005303986540${(amountCents / 100).toFixed(2)}5802BR5913CtlabsSocial6009SaoPaulo62070503***6304`

  // Cartão state
  const [cardNumber, setCardNumber] = useState('')
  const [cardHolder, setCardHolder] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvv, setCardCvv] = useState('')
  const [installments, setInstallments] = useState<number>(1)

  // Boleto state
  const [copiedBoleto, setCopiedBoleto] = useState(false)
  const fakeBoletoLine =
    '34191.79001 01043.510047 91020.150008 8 98760000' + String(amountCents).padStart(6, '0')

  // Ctlabs Cash state
  const [cashBalance, setCashBalance] = useState<number>(0)
  const [loadingCash, setLoadingCash] = useState<boolean>(true)
  const [isRecharging, setIsRecharging] = useState<boolean>(false)
  const [rechargeMethod, setRechargeMethod] = useState<'pix' | 'credit_card'>('pix')
  const [rechargingInProgress, setRechargingInProgress] = useState<boolean>(false)

  // Carregar saldo atual
  const refreshBalance = async () => {
    if (!user?.id) return
    setLoadingCash(true)
    try {
      const bal = await getCtlabsCashBalance(user.id)
      setCashBalance(bal)
    } finally {
      setLoadingCash(false)
    }
  }

  useEffect(() => {
    refreshBalance()
  }, [user?.id])

  // Máscaras de cartão
  const handleCardNumberChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 16)
    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ')
    setCardNumber(formatted)
  }

  const handleExpiryChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 4)
    if (raw.length >= 3) {
      setCardExpiry(`${raw.slice(0, 2)}/${raw.slice(2)}`)
    } else {
      setCardExpiry(raw)
    }
  }

  const handleCvvChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 4)
    setCardCvv(raw)
  }

  const cleanDigits = cardNumber.replace(/\D/g, '')
  const detectedBrand = detectCardBrand(cleanDigits)

  // Validação do cartão
  const isCardValid =
    cleanDigits.length >= 13 &&
    cardHolder.trim().length >= 3 &&
    cardExpiry.length === 5 &&
    cardCvv.length >= 3

  const isCashSufficient = cashBalance >= amountCents

  // Notificar pai sobre detalhes do pagamento
  useEffect(() => {
    let ready = false
    if (selectedMethod === 'pix') ready = true
    else if (selectedMethod === 'credit_card') ready = isCardValid
    else if (selectedMethod === 'boleto') ready = true
    else if (selectedMethod === 'paypal') ready = true
    else if (selectedMethod === 'ctlabs_cash') ready = isCashSufficient

    onDetailsChange?.({
      method: selectedMethod,
      cardBrand: detectedBrand,
      installments,
      isReady: ready,
    })
  }, [selectedMethod, isCardValid, detectedBrand, installments, isCashSufficient, onDetailsChange])

  // Copiar código Pix
  const handleCopyPix = () => {
    navigator.clipboard.writeText(fakePixCode)
    setCopiedPix(true)
    toast({
      title: 'Código Pix copiado!',
      description: 'Chave copia-e-cola simulada copiada para sua área de transferência.',
    })
    setTimeout(() => setCopiedPix(false), 3000)
  }

  // Copiar linha digitável do Boleto
  const handleCopyBoleto = () => {
    navigator.clipboard.writeText(fakeBoletoLine)
    setCopiedBoleto(true)
    toast({
      title: 'Código do boleto copiado!',
      description: 'Linha digitável simulada copiada com sucesso.',
    })
    setTimeout(() => setCopiedBoleto(false), 3000)
  }

  // Recarga de saldo simulada
  const handleRecharge = async (rechargeAmountCents: number) => {
    if (!user?.id) return
    setRechargingInProgress(true)
    try {
      const next = await addCtlabsCashBalance(rechargeAmountCents, rechargeMethod, user.id)
      setCashBalance(next)
      setIsRecharging(false)
      toast({
        title: 'Saldo adicionado com sucesso!',
        description: `Recarga simulada de ${formatBRL(rechargeAmountCents)} creditada no Ctlabs Cash via ${rechargeMethod === 'pix' ? 'Pix' : 'Cartão'}.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro na recarga',
        description: err.message || 'Não foi possível recarregar o saldo.',
        variant: 'destructive',
      })
    } finally {
      setRechargingInProgress(false)
    }
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Banner de aviso obrigatório de cobrança simulada */}
      {showSimulatedBanner && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-0.5">
            <p className="font-semibold">Ambiente 100% simulado (sem cobrança real)</p>
            <p className="text-[11px] opacity-90">
              Nenhum dado bancário real é processado ou transmitido. Escolha qualquer método para
              testar o fluxo.
            </p>
          </div>
        </div>
      )}

      {/* Lista de Métodos de Pagamento */}
      <div className="space-y-2">
        <Label className="text-xs font-bold text-foreground uppercase tracking-wider">
          Método de pagamento
        </Label>
        <RadioGroup
          value={selectedMethod}
          onValueChange={(val) => onSelectMethod(val as PaymentMethodType)}
          disabled={disabled}
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          {PAYMENT_METHODS.filter((m) => !(hideCtlabsCashOption && m.id === 'ctlabs_cash')).map(
            (method) => {
              const isSelected = selectedMethod === method.id
              return (
                <label
                  key={method.id}
                  htmlFor={`payment-method-${method.id}`}
                  className={`relative flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all ${
                    isSelected
                      ? 'border-[#4d0cff] bg-[#4d0cff]/5 shadow-xs dark:bg-[#4d0cff]/10'
                      : 'border-border bg-card hover:border-border/80 hover:bg-accent/40'
                  }`}
                >
                  <RadioGroupItem
                    value={method.id}
                    id={`payment-method-${method.id}`}
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {method.id === 'pix' && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <QrCode className="h-3 w-3" />
                        </span>
                      )}
                      {method.id === 'credit_card' && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400">
                          <CreditCard className="h-3 w-3" />
                        </span>
                      )}
                      {method.id === 'boleto' && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          <FileText className="h-3 w-3" />
                        </span>
                      )}
                      {method.id === 'paypal' && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 font-black text-[10px]">
                          P
                        </span>
                      )}
                      {method.id === 'ctlabs_cash' && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-purple-500/15 text-purple-600 dark:text-purple-400">
                          <Wallet className="h-3 w-3" />
                        </span>
                      )}

                      <span className="text-xs font-bold text-foreground">{method.label}</span>

                      {method.badge && (
                        <Badge
                          variant="secondary"
                          className="h-4 px-1.5 text-[9px] font-semibold bg-muted text-muted-foreground"
                        >
                          {method.badge}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground leading-tight">
                      {method.id === 'ctlabs_cash'
                        ? `Saldo: ${formatBRL(cashBalance)}`
                        : method.description}
                    </p>
                  </div>
                </label>
              )
            },
          )}
        </RadioGroup>
      </div>

      {/* Conteúdo Dinâmico do Método Selecionado */}
      <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
        {/* 1. PIX */}
        {selectedMethod === 'pix' && (
          <div className="space-y-3 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* QR Code Simulado estilizado */}
              <div className="relative flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-dashed border-emerald-500/40 bg-card p-2 shadow-xs">
                <div className="grid grid-cols-5 gap-1 w-full h-full p-1 opacity-90">
                  {Array.from({ length: 25 }).map((_, i) => (
                    <div
                      key={i}
                      className={`rounded-xs ${
                        i % 2 === 0 || i % 7 === 0 || i === 0 || i === 4 || i === 20 || i === 24
                          ? 'bg-emerald-600 dark:bg-emerald-400'
                          : 'bg-muted'
                      }`}
                    />
                  ))}
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="rounded-md bg-background px-1.5 py-0.5 text-[9px] font-black text-emerald-600 shadow-xs border border-emerald-500/30">
                    PIX
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
                <div className="flex items-center gap-1.5 text-foreground font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Pagamento Instantâneo via Pix</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Escaneie o QR Code simulado no app do seu banco ou use a chave Copia e Cola
                  abaixo. A aprovação é imediata no Ctlabs.
                </p>
                <div className="text-[11px] font-bold text-foreground">
                  Valor:{' '}
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {formatBRL(amountCents)}
                  </span>
                </div>
              </div>
            </div>

            {/* Chave copia e cola */}
            <div className="space-y-1.5">
              <Label className="text-[11px] text-muted-foreground font-medium">
                Código Pix Copia e Cola
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={fakePixCode}
                  className="h-8 font-mono text-[10px] text-muted-foreground bg-background"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPix}
                  className="h-8 shrink-0 gap-1.5 text-xs font-semibold"
                >
                  {copiedPix ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 2. CARTÃO DE CRÉDITO */}
        {selectedMethod === 'credit_card' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">Dados do Cartão</span>
              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <span>Bandeira:</span>
                <Badge variant="outline" className="font-bold text-[10px] uppercase">
                  {CARD_BRAND_NAMES[detectedBrand]}
                </Badge>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <Label htmlFor="card-number" className="text-[11px]">
                  Número do cartão
                </Label>
                <Input
                  id="card-number"
                  placeholder="0000 0000 0000 0000"
                  value={cardNumber}
                  onChange={(e) => handleCardNumberChange(e.target.value)}
                  maxLength={19}
                  className="mt-1 h-9 bg-background font-mono text-xs"
                />
              </div>

              <div>
                <Label htmlFor="card-holder" className="text-[11px]">
                  Nome impresso no cartão
                </Label>
                <Input
                  id="card-holder"
                  placeholder="NOME COMO NO CARTÃO"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                  className="mt-1 h-9 bg-background uppercase text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="card-expiry" className="text-[11px]">
                    Validade (MM/AA)
                  </Label>
                  <Input
                    id="card-expiry"
                    placeholder="12/28"
                    value={cardExpiry}
                    onChange={(e) => handleExpiryChange(e.target.value)}
                    maxLength={5}
                    className="mt-1 h-9 bg-background font-mono text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="card-cvv" className="text-[11px]">
                    CVV
                  </Label>
                  <Input
                    id="card-cvv"
                    placeholder="123"
                    value={cardCvv}
                    onChange={(e) => handleCvvChange(e.target.value)}
                    maxLength={4}
                    className="mt-1 h-9 bg-background font-mono text-xs"
                  />
                </div>
              </div>

              {/* Parcelamento de 1x a 12x */}
              <div>
                <Label htmlFor="card-installments" className="text-[11px]">
                  Parcelamento
                </Label>
                <Select
                  value={String(installments)}
                  onValueChange={(val) => setInstallments(Number(val))}
                >
                  <SelectTrigger id="card-installments" className="mt-1 h-9 bg-background text-xs">
                    <SelectValue placeholder="Selecione as parcelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }).map((_, i) => {
                      const n = i + 1
                      const interestRate = n === 1 ? 0 : 0.015 * (n - 1)
                      const totalWithInterest = Math.round(amountCents * (1 + interestRate))
                      const partCents = Math.round(totalWithInterest / n)
                      const label =
                        n === 1
                          ? `1x de ${formatBRL(amountCents)} (sem juros)`
                          : `${n}x de ${formatBRL(partCents)} (total ${formatBRL(totalWithInterest)})`
                      return (
                        <SelectItem key={n} value={String(n)} className="text-xs">
                          {label}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!isCardValid && (
              <p className="text-[11px] text-muted-foreground italic">
                * Preencha os campos para simular a autorização do cartão.
              </p>
            )}
          </div>
        )}

        {/* 3. BOLETO */}
        {selectedMethod === 'boleto' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-foreground">Boleto Bancário Simulado</p>
              <p className="text-[11px] text-muted-foreground">
                Geração instantânea da linha digitável e código de barras. A confirmação é simulada
                imediatamente ao finalizar.
              </p>
            </div>

            {/* Código de barras ilustrativo */}
            <div className="flex h-12 w-full items-center justify-center gap-1 rounded-lg border bg-card px-4 py-2">
              {Array.from({ length: 36 }).map((_, i) => (
                <div
                  key={i}
                  className="h-full bg-foreground"
                  style={{
                    width: i % 4 === 0 ? '3px' : i % 2 === 0 ? '2px' : '1px',
                    opacity: i % 3 === 0 ? 0.9 : 0.7,
                  }}
                />
              ))}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] text-muted-foreground font-medium">
                Linha digitável
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={fakeBoletoLine}
                  className="h-8 font-mono text-[10px] text-muted-foreground bg-background"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyBoleto}
                  className="h-8 shrink-0 gap-1.5 text-xs font-semibold"
                >
                  {copiedBoleto ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 4. PAYPAL */}
        {selectedMethod === 'paypal' && (
          <div className="space-y-3 text-center sm:text-left">
            <div className="space-y-1">
              <p className="text-xs font-bold text-foreground flex items-center gap-1.5 justify-center sm:justify-start">
                <span className="font-black text-sky-600">PayPal</span>
                <span>Checkout Simulado</span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                Você será autenticado no ambiente simulado do PayPal para confirmar o pagamento de{' '}
                <strong className="text-foreground">{formatBRL(amountCents)}</strong>.
              </p>
            </div>

            <div className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-sky-800 dark:text-sky-300">
              <p className="font-semibold">Autorização instantânea</p>
              <p className="text-[11px] opacity-90 mt-0.5">
                Clique no botão de finalizar para simular a autorização rápida com a sua conta
                PayPal.
              </p>
            </div>
          </div>
        )}

        {/* 5. CTLABS CASH */}
        {selectedMethod === 'ctlabs_cash' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div>
                <p className="text-xs font-bold text-foreground">Carteira Ctlabs Cash</p>
                <p className="text-[11px] text-muted-foreground">Saldo pré-pago da sua conta</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Saldo Atual</p>
                <p className="text-sm font-black text-foreground">
                  {loadingCash ? '...' : formatBRL(cashBalance)}
                </p>
              </div>
            </div>

            {/* Status do saldo vs valor da compra */}
            {isCashSufficient ? (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Saldo suficiente para esta cobrança</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] block opacity-80">Saldo restante:</span>
                  <span className="font-black">
                    {formatBRL(Math.max(0, cashBalance - amountCents))}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div className="flex-1">
                    <p className="font-bold">Saldo insuficiente</p>
                    <p className="text-[11px] opacity-90">
                      Você precisa de mais {formatBRL(amountCents - cashBalance)} para concluir este
                      pagamento.
                    </p>
                  </div>
                </div>

                {/* Botão para abrir recarga inline */}
                {!isRecharging ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsRecharging(true)}
                    className="w-full h-8 gap-1.5 text-xs font-semibold border-purple-500/30 text-purple-600 hover:bg-purple-500/10"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Adicionar Saldo ao Ctlabs Cash</span>
                  </Button>
                ) : (
                  <div className="rounded-lg border border-border bg-card p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">
                        Recarga Simulada de Saldo
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsRecharging(false)}
                        className="h-6 text-[11px] px-2 text-muted-foreground"
                      >
                        Cancelar
                      </Button>
                    </div>

                    {/* Forma de pagamento da recarga */}
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={rechargeMethod === 'pix' ? 'default' : 'outline'}
                        onClick={() => setRechargeMethod('pix')}
                        className={`h-7 text-xs flex-1 ${
                          rechargeMethod === 'pix' ? 'bg-[#4d0cff] text-white' : ''
                        }`}
                      >
                        Via Pix
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={rechargeMethod === 'credit_card' ? 'default' : 'outline'}
                        onClick={() => setRechargeMethod('credit_card')}
                        className={`h-7 text-xs flex-1 ${
                          rechargeMethod === 'credit_card' ? 'bg-[#4d0cff] text-white' : ''
                        }`}
                      >
                        Via Cartão
                      </Button>
                    </div>

                    {/* Opções pré-definidas de recarga */}
                    <div className="grid grid-cols-3 gap-2">
                      {[2000, 5000, 10000].map((amt) => (
                        <Button
                          key={amt}
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={rechargingInProgress}
                          onClick={() => handleRecharge(amt)}
                          className="h-8 text-xs font-bold hover:border-[#4d0cff] hover:text-[#4d0cff]"
                        >
                          +{formatBRL(amt)}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
