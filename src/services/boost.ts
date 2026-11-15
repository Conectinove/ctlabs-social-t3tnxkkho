import { pb } from '@/lib/pocketbase/client'
import {
  getCtlabsCashBalance,
  debitCtlabsCashBalance,
  addCtlabsCashBalance,
} from '@/services/payments'
import { formatBRL } from '@/lib/monetization'

/**
 * Impulsionamento de publicações (SIMULADO — sem gateway real).
 * O criador paga com Ctlabs Cash (créditos internos) para destacar o post
 * por N dias. Cada cobrança registra uma transação em boost_transactions,
 * que entra como a 9ª fonte de receita dos relatórios de vendas.
 */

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
}

/**
 * Impulsiona um post pagando com Ctlabs Cash (SIMULADO).
 * 1. Valida saldo; 2. Debita a carteira; 3. Marca o post (boost_package/expires/cost);
 * 4. Registra boost_transactions (fonte de receita dos relatórios de vendas).
 * Falha ATÔMICA em validar/debitar: nada é marcado no post sem pagamento.
 */
export async function boostPost(
  postId: string,
  packageId: BoostPackageId,
): Promise<BoostPurchaseResult> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')

  const pack = getBoostPackage(packageId)
  if (!pack) throw new Error('Pacote de impulsionamento inválido.')

  // 1. Saldo suficiente? (mensagem honesta antes de qualquer débito)
  const balance = await getCtlabsCashBalance(userId)
  if (balance < pack.costCents) {
    throw new Error(
      `Saldo insuficiente: ${formatBRL(pack.costCents)} necessários e você tem ${formatBRL(
        balance,
      )} em Ctlabs Cash.`,
    )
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

  return { newCashBalance, package: pack, expiresAt }
}
