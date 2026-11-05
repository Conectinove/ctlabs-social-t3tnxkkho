import { pb } from '@/lib/pocketbase/client'
import { CreatorCoupon, CreatorMonthlyGoal } from '@/types'

export interface CreateCouponInput {
  code: string
  discount_type: 'percent' | 'fixed'
  discount_value: number
  max_uses?: number
  expires_at?: string
  applicable_to?: 'all' | 'post' | 'bundle' | 'tier'
}

export async function getCreatorCoupons(creatorId: string): Promise<CreatorCoupon[]> {
  try {
    const records = await pb.collection('creator_coupons').getFullList<CreatorCoupon>({
      filter: `creator="${creatorId}"`,
      sort: '-created',
    })
    return records
  } catch (err) {
    console.error('getCreatorCoupons error', err)
    return []
  }
}

export async function createCreatorCoupon(
  creatorId: string,
  input: CreateCouponInput,
): Promise<CreatorCoupon> {
  const codeFormatted = input.code.trim().toUpperCase()
  const payload = {
    creator: creatorId,
    code: codeFormatted,
    discount_type: input.discount_type,
    discount_value: Number(input.discount_value),
    max_uses: input.max_uses ? Number(input.max_uses) : 0,
    times_used: 0,
    is_active: true,
    expires_at: input.expires_at || null,
    applicable_to: input.applicable_to || 'all',
  }

  const record = await pb.collection('creator_coupons').create<CreatorCoupon>(payload)
  return record
}

export async function toggleCouponActive(
  couponId: string,
  isActive: boolean,
): Promise<CreatorCoupon> {
  const updated = await pb
    .collection('creator_coupons')
    .update<CreatorCoupon>(couponId, { is_active: isActive })
  return updated
}

export async function validateCoupon(
  creatorId: string,
  code: string,
  applicableTo: 'all' | 'post' | 'bundle' | 'tier' = 'all',
): Promise<{ valid: boolean; coupon?: CreatorCoupon; message?: string }> {
  try {
    const clean = code.trim().toUpperCase()
    const records = await pb.collection('creator_coupons').getList<CreatorCoupon>(1, 1, {
      filter: `creator="${creatorId}" && code="${clean}" && is_active=true`,
    })

    if (!records.items.length) {
      return { valid: false, message: 'Cupom inválido ou inativo para este criador' }
    }

    const coupon = records.items[0]

    // Validação de limite de uso
    if (coupon.max_uses && coupon.max_uses > 0 && coupon.times_used >= coupon.max_uses) {
      return { valid: false, message: 'Este cupom atingiu o limite de utilizações' }
    }

    // Validação de expiração
    if (coupon.expires_at) {
      const exp = new Date(coupon.expires_at).getTime()
      if (Date.now() > exp) {
        return { valid: false, message: 'Este cupom já expirou' }
      }
    }

    // Validação de aplicabilidade
    if (
      coupon.applicable_to &&
      coupon.applicable_to !== 'all' &&
      applicableTo !== 'all' &&
      coupon.applicable_to !== applicableTo
    ) {
      return {
        valid: false,
        message: `Este cupom só é válido para ${coupon.applicable_to}`,
      }
    }

    return { valid: true, coupon }
  } catch (err) {
    return { valid: false, message: 'Não foi possível validar o cupom' }
  }
}

export async function recordCouponUsage(couponId: string): Promise<void> {
  try {
    const current = await pb.collection('creator_coupons').getOne<CreatorCoupon>(couponId)
    await pb.collection('creator_coupons').update(couponId, {
      times_used: (current.times_used || 0) + 1,
    })
  } catch (err) {
    console.warn('recordCouponUsage error', err)
  }
}

export function calculateDiscount(
  originalCents: number,
  coupon?: CreatorCoupon | null,
): { discountCents: number; finalCents: number } {
  if (!coupon) {
    return { discountCents: 0, finalCents: originalCents }
  }

  let discountCents = 0
  if (coupon.discount_type === 'percent') {
    const pct = Math.min(100, Math.max(0, coupon.discount_value))
    discountCents = Math.round((originalCents * pct) / 100)
  } else {
    // Fixo em centavos ou reais? Por convenção do app, discount_value em percent ou fixo em centavos (ou BRL)
    // Se discount_value < 1000 e original > 1000, tratamos se for em BRL ou centavos:
    const fixCents =
      coupon.discount_value < 100 && originalCents >= 100
        ? coupon.discount_value * 100
        : coupon.discount_value
    discountCents = Math.min(originalCents, Math.round(fixCents))
  }

  const finalCents = Math.max(0, originalCents - discountCents)
  return { discountCents, finalCents }
}

export async function getCreatorMonthlyGoal(
  creatorId: string,
  yearMonth?: string,
): Promise<CreatorMonthlyGoal | null> {
  try {
    const ym = yearMonth || new Date().toISOString().slice(0, 7) // "YYYY-MM"
    const list = await pb.collection('creator_monthly_goals').getList<CreatorMonthlyGoal>(1, 1, {
      filter: `creator="${creatorId}" && year_month="${ym}"`,
    })
    return list.items[0] || null
  } catch {
    return null
  }
}

export async function saveCreatorMonthlyGoal(
  creatorId: string,
  targetCents: number,
  title?: string,
  description?: string,
): Promise<CreatorMonthlyGoal> {
  const ym = new Date().toISOString().slice(0, 7)
  const existing = await getCreatorMonthlyGoal(creatorId, ym)

  const payload = {
    creator: creatorId,
    year_month: ym,
    target_cents: Math.max(100, Math.round(targetCents)),
    title: title || 'Meta de Arrecadação Mensal',
    description: description || '',
  }

  if (existing) {
    return await pb
      .collection('creator_monthly_goals')
      .update<CreatorMonthlyGoal>(existing.id, payload)
  }

  return await pb.collection('creator_monthly_goals').create<CreatorMonthlyGoal>(payload)
}
