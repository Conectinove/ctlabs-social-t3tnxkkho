import { pb } from '@/lib/pocketbase/client'
import {
  getCtlabsCashBalance,
  debitCtlabsCashBalance,
  addCtlabsCashBalance,
} from '@/services/payments'
import { formatBRL } from '@/lib/monetization'
import { getUserAvailableBundleCredits, type UserBundleCreditsInfo } from '@/services/bundles'

/**
 * Impulsionamento de publicações (SIMULADO — sem gateway real).
 * O criador paga com Ctlabs Cash (créditos internos), crédito de pacote
 * adquirido ou um método externo SIMULADO (PIX/cartão/boleto/PayPal) para
 * destacar o post por N dias. Cada cobrança registra uma transação em
 * boost_transactions, que entra como fonte de receita dos relatórios de vendas.
 */

/** Métodos de pagamento aceitos no impulsionamento (todos simulados). */
export type BoostPaymentMethod =
  | 'ctlabs_cash'
  | 'bundle_credit'
  | 'pix'
  | 'credit_card'
  | 'boleto'
  | 'paypal'

export type BoostPackageId = 'starter' | 'alcance' | 'dominio'

export interface BoostPackage {
  id: BoostPackageId
  label: string
  days: number
  costCents: number
  /** Alcance estimado (SIMULADO — não há entrega real de anúncios) */
  estimatedReach: string
  description: string
  accent: string
}

export const BOOST_PACKAGES: BoostPackage[] = [
  {
    id: 'starter',
    label: 'Iniciante',
    days: 3,
    costCents: 490,
    estimatedReach: '~ 500 pessoas',
    description: 'Selo de destaque por 3 dias no feed.',
    accent: 'border-blue-200 bg-blue-50/50',
  },
  {
    id: 'alcance',
    label: 'Alcance',
    days: 7,
    costCents: 1490,
    estimatedReach: '~ 2.000 pessoas',
    description: 'Selo por 7 dias — o equilíbrio entre custo e visibilidade.',
    accent: 'border-violet-200 bg-violet-50/50',
  },
  {
    id: 'dominio',
    label: 'Domínio',
    days: 15,
    costCents: 3990,
    estimatedReach: '~ 6.000 pessoas',
    description: 'Selo por 15 dias — máxima duração disponível.',
    accent: 'border-amber-200 bg-amber-50/50',
  },
]

export function getBoostPackage(id: string | null | undefined): BoostPackage | null {
  if (!id) return null
  return BOOST_PACKAGES.find((p) => p.id === id) || null
}

export interface PostBoostInfo {
  packageId: BoostPackageId
  expiresAt: string | null
  costCents: number
}

/** Lê o estado de impulsionamento de um post (campos boost_* adicionados via migração). */
export async function getPostBoostInfo(postId: string): Promise<PostBoostInfo | null> {
  try {
    const post = await pb.collection('posts').getOne(postId, {
      fields: 'id,boost_package,boost_expires,boost_cost_cents',
    })
    if (!post.boost_package) return null
    return {
      packageId: post.boost_package as BoostPackageId,
      expiresAt: post.boost_expires || null,
      costCents: post.boost_cost_cents || 0,
    }
  } catch {
    return null
  }
}

/** O impulsionamento está vigente (não expirou)? */
export function isBoostActive(info: PostBoostInfo | null | undefined): boolean {
  if (!info || !info.expiresAt) return false
  return new Date(info.expiresAt).getTime() > Date.now()
}

export interface BoostPurchaseResult {
  newCashBalance: number
  package: BoostPackage
  expiresAt: string
  /** Como o boost foi pago nesta compra (carteira, crédito de pacote ou método externo simulado). */
  paymentMethod: BoostPaymentMethod
  /** Informações do crédito de pacote consumido, quando pago com bundle credit. */
  bundleCredit: UserBundleCreditsInfo | null
}

/**
 * Impulsiona um post pagando com Ctlabs Cash ou, na falta de saldo,
 * consumindo 1 crédito de pacote adquirido (SIMULADO — sem gateway).
 * 1. Valida saldo/crédito; 2. Debita a carteira OU consome o crédito de pacote;
 * 3. Marca o post (boost_package/expires/cost);
 * 4. Registra boost_transactions (fonte de receita dos relatórios de vendas).
 * Falha ATÔMICA em validar/pagar: nada é marcado no post sem pagamento.
 *
 * `paymentMethod`: quando informado como 'pix' | 'credit_card' | 'boleto' |
 * 'paypal', a cobrança externa é apenas SIMULADA (nenhum gateway é chamado;
 * nada é debitado do Ctlabs Cash). 'ctlabs_cash' e 'bundle_credit' mantêm o
 * comportamento original.
 */
export async function boostPost(
  postId: string,
  packageId: BoostPackageId,
  paymentMethod: BoostPaymentMethod = 'ctlabs_cash',
): Promise<BoostPurchaseResult> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')

  const pack = getBoostPackage(packageId)
  if (!pack) throw new Error('Pacote de impulsionamento inválido.')

  // Caminho dos métodos externos SIMULADOS: autorização instantânea fictícia,
  // nada é debitado da carteira nem consome crédito de pacote.
  if (
    paymentMethod === 'pix' ||
    paymentMethod === 'credit_card' ||
    paymentMethod === 'boleto' ||
    paymentMethod === 'paypal'
  ) {
    return boostPostWithSimulatedExternalMethod(postId, pack, paymentMethod)
  }

  // 1. Saldo suficiente em Ctlabs Cash? (mensagem honesta antes de qualquer débito)
  const balance = await getCtlabsCashBalance(userId)
  if (balance < pack.costCents) {
    // Fallback: paga com 1 crédito de pacote adquirido (mesmo padrão do desbloqueio de post pago)
    const credits = await getUserAvailableBundleCredits()
    if (credits.length === 0) {
      throw new Error(
        `Saldo insuficiente: ${formatBRL(pack.costCents)} necessários e você tem ${formatBRL(
          balance,
        )} em Ctlabs Cash (e nenhum crédito de pacote disponível).`,
      )
    }
    return boostPostWithBundleCredit(postId, pack, credits)
  }

  // 2. Débito da carteira (lança erro se concorrência consumir o saldo)
  const newCashBalance = await debitCtlabsCashBalance(pack.costCents, userId)

  const expiresAt = new Date(Date.now() + pack.days * 24 * 60 * 60 * 1000).toISOString()

  try {
    // 3. Marca o post como impulsionado
    await pb.collection('posts').update(postId, {
      boost_package: pack.id,
      boost_expires: expiresAt,
      boost_cost_cents: pack.costCents,
    })

    // 4. Registra a transação (fonte "boosts" nos relatórios de vendas)
    await pb.collection('boost_transactions').create({
      creator: userId,
      post: postId,
      package: pack.id,
      cost_cents: pack.costCents,
      payment_method: 'ctlabs_cash',
    })
  } catch (err) {
    // Rollback simulado do débito para não cobrar sem entrega
    try {
      await addCtlabsCashBalance(pack.costCents, userId)
    } catch {
      /* melhor esforço */
    }
    throw err instanceof Error ? err : new Error('Falha ao registrar o impulsionamento.')
  }

  return {
    newCashBalance,
    package: pack,
    expiresAt,
    paymentMethod: 'ctlabs_cash',
    bundleCredit: null,
  }
}

/**
 * Consome 1 crédito de pacote adquirido para pagar o impulsionamento.
 * O crédito é contado a partir dos posts desbloqueados via post_purchases:
 * marcamos o post como comprado com payment_method 'bundle_credit', o que
 * reduz remainingCredits na próxima leitura de getUserAvailableBundleCredits.
 */
async function boostPostWithBundleCredit(
  postId: string,
  pack: BoostPackage,
  credits: UserBundleCreditsInfo[],
): Promise<BoostPurchaseResult> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')

  const chosen = credits[0]

  try {
    // 1. Marca o post como impulsionado
    const expiresAt = new Date(Date.now() + pack.days * 24 * 60 * 60 * 1000).toISOString()
    await pb.collection('posts').update(postId, {
      boost_package: pack.id,
      boost_expires: expiresAt,
      boost_cost_cents: pack.costCents,
    })

    // 2. Consome o crédito de pacote: registra post_purchases com payment_method 'bundle_credit'
    //    (mesmo padrão do desbloqueio de post pago — o crédito vira "usado" nos cálculos)
    await pb.collection('post_purchases').create({
      post: postId,
      buyer: userId,
      price_cents: 0,
      payment_method: 'bundle_credit',
    })

    // 3. Registra a transação do boost (fonte "boosts" nos relatórios, com método bundle_credit)
    await pb.collection('boost_transactions').create({
      creator: userId,
      post: postId,
      package: pack.id,
      cost_cents: pack.costCents,
      payment_method: 'bundle_credit',
    })

    return {
      newCashBalance: await getCtlabsCashBalance(userId),
      package: pack,
      expiresAt,
      paymentMethod: 'bundle_credit',
      bundleCredit: chosen,
    }
  } catch (err) {
    throw err instanceof Error ? err : new Error('Falha ao consumir o crédito de pacote.')
  }
}

/**
 * Impulsiona o post pagando com método externo SIMULADO (PIX/cartão/boleto/
 * PayPal): nenhuma cobrança real é feita, nada é debitado do Ctlabs Cash e
 * nenhum crédito de pacote é consumido. A autorização é instantânea e fictícia.
 */
async function boostPostWithSimulatedExternalMethod(
  postId: string,
  pack: BoostPackage,
  method: Exclude<BoostPaymentMethod, 'ctlabs_cash' | 'bundle_credit'>,
): Promise<BoostPurchaseResult> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')

  const expiresAt = new Date(Date.now() + pack.days * 24 * 60 * 60 * 1000).toISOString()

  try {
    // 1. Marca o post como impulsionado
    await pb.collection('posts').update(postId, {
      boost_package: pack.id,
      boost_expires: expiresAt,
      boost_cost_cents: pack.costCents,
    })

    // 2. Registra a transação do boost (fonte "boosts" nos relatórios de vendas)
    await pb.collection('boost_transactions').create({
      creator: userId,
      post: postId,
      package: pack.id,
      cost_cents: pack.costCents,
      payment_method: method,
    })

    return {
      newCashBalance: await getCtlabsCashBalance(userId),
      package: pack,
      expiresAt,
      paymentMethod: method,
      bundleCredit: null,
    }
  } catch (err) {
    throw err instanceof Error ? err : new Error('Falha ao registrar o impulsionamento.')
  }
}
