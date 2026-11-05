import pb from '@/lib/pocketbase/client'
import { PaymentMethodType } from '@/types'

export type { PaymentMethodType }

export interface PaymentOptionMeta {
  id: PaymentMethodType
  label: string
  description: string
  badge?: string
}

export const PAYMENT_METHODS: PaymentOptionMeta[] = [
  {
    id: 'pix',
    label: 'Pix',
    description: 'Aprovação instantânea com QR Code simulado',
    badge: 'Mais rápido',
  },
  {
    id: 'credit_card',
    label: 'Cartão de crédito',
    description: 'Até 12x • Visa, Mastercard, Elo, Amex',
  },
  {
    id: 'boleto',
    label: 'Boleto bancário',
    description: 'Linha digitável com compensação simulada',
  },
  {
    id: 'paypal',
    label: 'PayPal',
    description: 'Checkout rápido com conta PayPal',
  },
  {
    id: 'ctlabs_cash',
    label: 'Ctlabs Cash',
    description: 'Carteira de saldo pré-pago da rede',
    badge: 'Saldo interno',
  },
]

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  boleto: 'Boleto bancário',
  paypal: 'PayPal',
  ctlabs_cash: 'Ctlabs Cash',
}

/**
 * Retorna o rótulo amigável para exibição do método de pagamento.
 */
export function getPaymentMethodLabel(method?: string | null): string {
  if (!method) return 'Pix'
  return PAYMENT_METHOD_LABELS[method] || method
}

/**
 * Consulta o saldo atual da carteira Ctlabs Cash (em centavos).
 * Se o campo não existir ainda no registro do usuário, retorna 0.
 */
export async function getCtlabsCashBalance(userId?: string): Promise<number> {
  const uid = userId || pb.authStore.record?.id
  if (!uid) return 0
  try {
    const user = await pb.collection('users').getOne(uid, { fields: 'id,ctlabs_cash' })
    return typeof (user as any).ctlabs_cash === 'number' ? (user as any).ctlabs_cash : 0
  } catch {
    return 0
  }
}

/**
 * Adiciona saldo à carteira Ctlabs Cash (recarga simulada).
 */
export async function addCtlabsCashBalance(
  amountCents: number,
  arg2?: string | PaymentMethodType,
  arg3?: string,
): Promise<number> {
  // Suporte flexível para as duas assinaturas comuns:
  // (amountCents, userId, paymentMethod) OU (amountCents, paymentMethod, userId)
  let uid: string | undefined
  if (
    typeof arg2 === 'string' &&
    (arg2 === 'pix' ||
      arg2 === 'credit_card' ||
      arg2 === 'boleto' ||
      arg2 === 'paypal' ||
      arg2 === 'ctlabs_cash')
  ) {
    uid = arg3 || pb.authStore.record?.id
  } else {
    uid = (arg2 as string) || pb.authStore.record?.id
  }

  if (!uid) throw new Error('Não autenticado')

  const current = await getCtlabsCashBalance(uid)
  const nextBalance = current + Math.max(0, Math.round(amountCents))

  await pb.collection('users').update(uid, {
    ctlabs_cash: nextBalance,
  })

  return nextBalance
}

/**
 * Alias para addCtlabsCashBalance (usado nas configurações de recarga).
 */
export const creditCtlabsCashBalance = addCtlabsCashBalance

/**
 * Debita valor da carteira Ctlabs Cash para pagamento.
 * Lança erro se saldo insuficiente.
 */
export async function debitCtlabsCashBalance(
  amountCents: number,
  userId?: string,
): Promise<number> {
  const uid = userId || pb.authStore.record?.id
  if (!uid) throw new Error('Não autenticado')

  const current = await getCtlabsCashBalance(uid)
  if (current < amountCents) {
    throw new Error('Saldo insuficiente na carteira Ctlabs Cash.')
  }

  const nextBalance = Math.max(0, current - Math.round(amountCents))
  await pb.collection('users').update(uid, {
    ctlabs_cash: nextBalance,
  })

  return nextBalance
}

/**
 * Validação / Detecção de bandeira de cartão de crédito simulada
 */
export type CardBrand = 'visa' | 'mastercard' | 'elo' | 'amex' | 'generic'

export function detectCardBrand(digitsOnly: string): CardBrand {
  if (/^4/.test(digitsOnly)) return 'visa'
  if (/^(5[1-5]|2[2-7])/.test(digitsOnly)) return 'mastercard'
  if (/^3[47]/.test(digitsOnly)) return 'amex'
  if (/^(4011|4389|4514|4576|5041|5066|5090|6277|6362|6363)/.test(digitsOnly)) return 'elo'
  return 'generic'
}

export const CARD_BRAND_NAMES: Record<CardBrand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  elo: 'Elo',
  amex: 'American Express',
  generic: 'Cartão',
}
