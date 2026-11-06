import pb from '@/lib/pocketbase/client'
import {
  AffiliateReferral,
  AffiliateEarning,
  AffiliateActionType,
  AmbassadorApplication,
  AmbassadorTier,
  AmbassadorLevelInfo,
  User,
} from '@/types'

export const AFFILIATE_REF_STORAGE_KEY = 'ctlabs_affiliate_ref_code'

export const DEFAULT_AFFILIATE_COMMISSION_RATE = 10 // 10%

export const AMBASSADOR_TIERS: Record<AmbassadorTier, AmbassadorLevelInfo> = {
  bronze: {
    tier: 'bronze',
    label: 'Bronze',
    minReferrals: 0,
    commissionRate: 10,
    color: '#cd7f32',
    icon: '🥉',
    rewards: [
      'Badge Embaixador Bronze no perfil',
      '10% de comissão simulada em conversões',
      'Link de indicação oficial personalizado',
    ],
  },
  prata: {
    tier: 'prata',
    label: 'Prata',
    minReferrals: 3,
    commissionRate: 15,
    color: '#a0a0a0',
    icon: '🥈',
    rewards: [
      'Badge Embaixador Prata com brilho especial',
      '15% de comissão simulada em conversões',
      'Destaque no ranking oficial de criadores',
      'Prioridade no suporte da comunidade',
    ],
  },
  ouro: {
    tier: 'ouro',
    label: 'Ouro',
    minReferrals: 10,
    commissionRate: 20,
    color: '#eab308',
    icon: '🥇',
    rewards: [
      'Badge Embaixador Ouro exclusivo',
      '20% de comissão simulada em todas as conversões',
      'Acesso antecipado a novos recursos beta',
      'Status VIP honorário em todas as transmissões',
    ],
  },
}

/**
 * Salva o código de afiliado capturado de link (/afiliado/:code)
 */
export function savePendingAffiliateCode(code: string): void {
  try {
    if (code) {
      localStorage.setItem(AFFILIATE_REF_STORAGE_KEY, code.trim().toUpperCase())
    }
  } catch {
    /* ignore */
  }
}

/**
 * Retorna o código de afiliado pendente (se houver)
 */
export function getPendingAffiliateCode(): string | null {
  try {
    return localStorage.getItem(AFFILIATE_REF_STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Limpa o código de afiliado pendente
 */
export function clearPendingAffiliateCode(): void {
  try {
    localStorage.removeItem(AFFILIATE_REF_STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

/**
 * Gera ou recupera o código de afiliado único do usuário
 */
export async function getOrCreateAffiliateCode(user: User): Promise<string> {
  if (user.affiliate_code) {
    return user.affiliate_code
  }

  // Se não tem, gerar baseado no username ou id
  const base = (user.username || user.name || 'USER')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8)
  const randomSuffix = Math.floor(100 + Math.random() * 900)
  const newCode = `${base || 'CTL'}${randomSuffix}`

  try {
    await pb.collection('users').update(user.id, {
      affiliate_code: newCode,
    })
    return newCode
  } catch {
    return newCode
  }
}

/**
 * Monta o link completo de indicação
 */
export function getAffiliateLink(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ctlabs.app'
  return `${origin}/afiliado/${code}`
}

/**
 * Registra a indicação quando um novo usuário se cadastra com um código de afiliado
 */
export async function recordAffiliateReferral(
  newUserId: string,
  refCodeInput?: string,
): Promise<AffiliateReferral | null> {
  const code = (refCodeInput || getPendingAffiliateCode() || '').trim().toUpperCase()
  if (!code || !newUserId) return null

  try {
    // Achar o criador dono do código
    const affiliateUsers = await pb.collection('users').getList<User>(1, 1, {
      filter: `affiliate_code='${code}'`,
    })

    if (!affiliateUsers.items.length) {
      return null
    }

    const affiliate = affiliateUsers.items[0]
    // Não pode indicar a si mesmo
    if (affiliate.id === newUserId) {
      return null
    }

    // Atualizar o referred_by do novo usuário
    await pb.collection('users').update(newUserId, {
      referred_by: affiliate.id,
    })

    // Criar o registro de indicação
    const referral = await pb.collection('affiliate_referrals').create<AffiliateReferral>({
      affiliate: affiliate.id,
      referred_user: newUserId,
      ref_code: code,
    })

    // Notificar o afiliado
    try {
      await pb.collection('notifications').create({
        user: affiliate.id,
        actor: newUserId,
        type: 'follow', // tipo aceito na coleção de notificações
        message: `Novo membro cadastrado pelo seu link de afiliado (${code})!`,
        read: false,
      })
    } catch {
      /* ignore */
    }

    clearPendingAffiliateCode()
    return referral
  } catch (err) {
    console.error('Erro ao registrar indicação de afiliado:', err)
    return null
  }
}

/**
 * Processa uma conversão paga e credita comissão simulada se o comprador foi indicado por alguém
 */
export async function processAffiliateConversion(params: {
  buyerId: string
  actionType: AffiliateActionType
  amountCents: number
  description?: string
}): Promise<AffiliateEarning | null> {
  const { buyerId, actionType, amountCents, description } = params
  if (!buyerId || amountCents <= 0) return null

  try {
    // Checar se o comprador possui referred_by
    const buyer = await pb.collection('users').getOne<User>(buyerId)
    if (!buyer || !buyer.referred_by) {
      return null
    }

    const affiliateId = buyer.referred_by
    // Buscar perfil do afiliado para saber se é embaixador e qual taxa
    let commissionRate = DEFAULT_AFFILIATE_COMMISSION_RATE
    try {
      const affiliate = await pb.collection('users').getOne<User>(affiliateId)
      if (affiliate?.is_ambassador && affiliate.ambassador_tier) {
        commissionRate = AMBASSADOR_TIERS[affiliate.ambassador_tier]?.commissionRate || 10
      }
    } catch {
      /* ignore */
    }

    const commissionCents = Math.round((amountCents * commissionRate) / 100)
    if (commissionCents <= 0) return null

    const earning = await pb.collection('affiliate_earnings').create<AffiliateEarning>({
      affiliate: affiliateId,
      buyer: buyerId,
      action_type: actionType,
      original_amount_cents: amountCents,
      commission_rate: commissionRate,
      commission_cents: commissionCents,
      description: description || `Comissão de ${commissionRate}% por ${actionType}`,
    })

    // Opcional: creditar no saldo ctlabs_cash simulado do afiliado
    try {
      const affUser = await pb.collection('users').getOne<User>(affiliateId)
      const currentCash = affUser.ctlabs_cash || 0
      await pb.collection('users').update(affiliateId, {
        ctlabs_cash: currentCash + commissionCents,
      })
    } catch {
      /* ignore */
    }

    // Notificar afiliado sobre comissão
    try {
      await pb.collection('notifications').create({
        user: affiliateId,
        actor: buyerId,
        type: 'tip',
        amount_cents: commissionCents,
        message: `Você ganhou R$ ${(commissionCents / 100).toFixed(2)} de comissão de afiliado!`,
        read: false,
      })
    } catch {
      /* ignore */
    }

    return earning
  } catch (err) {
    console.error('Erro ao processar conversão de afiliado:', err)
    return null
  }
}

export interface AffiliateSummary {
  affiliateCode: string
  affiliateLink: string
  totalReferrals: number
  totalEarningsCents: number
  referrals: AffiliateReferral[]
  earnings: AffiliateEarning[]
}

/**
 * Busca o resumo completo de afiliados para um criador/usuário
 */
export async function getAffiliateSummary(userId: string): Promise<AffiliateSummary> {
  const user = await pb.collection('users').getOne<User>(userId)
  const affiliateCode = await getOrCreateAffiliateCode(user)
  const affiliateLink = getAffiliateLink(affiliateCode)

  const [referralsRes, earningsRes] = await Promise.all([
    pb
      .collection('affiliate_referrals')
      .getFullList<AffiliateReferral>({
        filter: `affiliate='${userId}'`,
        sort: '-created',
        expand: 'referred_user',
      })
      .catch(() => [] as AffiliateReferral[]),
    pb
      .collection('affiliate_earnings')
      .getFullList<AffiliateEarning>({
        filter: `affiliate='${userId}'`,
        sort: '-created',
        expand: 'buyer',
      })
      .catch(() => [] as AffiliateEarning[]),
  ])

  const totalReferrals = referralsRes.length
  const totalEarningsCents = earningsRes.reduce(
    (acc, curr) => acc + (curr.commission_cents || 0),
    0,
  )

  return {
    affiliateCode,
    affiliateLink,
    totalReferrals,
    totalEarningsCents,
    referrals: referralsRes,
    earnings: earningsRes,
  }
}

/**
 * Busca candidatura de embaixador do usuário
 */
export async function getMyAmbassadorApplication(
  userId: string,
): Promise<AmbassadorApplication | null> {
  try {
    const res = await pb
      .collection('ambassador_applications')
      .getList<AmbassadorApplication>(1, 1, {
        filter: `user='${userId}'`,
        sort: '-created',
      })
    return res.items[0] || null
  } catch {
    return null
  }
}

/**
 * Cria ou atualiza candidatura a embaixador.
 * Aprovação automática simples: ativa is_ambassador no usuário imediatamente com nível calculado por indicações.
 */
export async function applyForAmbassador(params: {
  userId: string
  motivation: string
  socialLinks?: string
}): Promise<AmbassadorApplication> {
  const { userId, motivation, socialLinks } = params

  // Calcular contagem de indicações atuais para definir o tier inicial
  let referralsCount = 0
  try {
    const refs = await pb.collection('affiliate_referrals').getList(1, 1, {
      filter: `affiliate='${userId}'`,
    })
    referralsCount = refs.totalItems || 0
  } catch {
    /* ignore */
  }

  let tier: AmbassadorTier = 'bronze'
  if (referralsCount >= 10) tier = 'ouro'
  else if (referralsCount >= 3) tier = 'prata'

  // Criar registro de candidatura aprovada automaticamente (modo simples e funcional)
  const application = await pb.collection('ambassador_applications').create<AmbassadorApplication>({
    user: userId,
    motivation,
    social_links: socialLinks || '',
    status: 'aprovado',
    tier,
    reviewed_at: new Date().toISOString(),
  })

  // Ativar no perfil do usuário
  await pb.collection('users').update(userId, {
    is_ambassador: true,
    ambassador_tier: tier,
  })

  return application
}

/**
 * Atualiza o nível de embaixador de acordo com a quantidade de indicações
 */
export async function syncAmbassadorTier(userId: string): Promise<AmbassadorTier> {
  try {
    const refs = await pb.collection('affiliate_referrals').getList(1, 1, {
      filter: `affiliate='${userId}'`,
    })
    const count = refs.totalItems || 0

    let tier: AmbassadorTier = 'bronze'
    if (count >= 10) tier = 'ouro'
    else if (count >= 3) tier = 'prata'

    await pb.collection('users').update(userId, {
      is_ambassador: true,
      ambassador_tier: tier,
    })

    return tier
  } catch {
    return 'bronze'
  }
}
