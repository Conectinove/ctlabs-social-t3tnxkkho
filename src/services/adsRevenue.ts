import { pb } from '@/lib/pocketbase/client'
import type { AdCampaign } from '@/types'

/**
 * Receita "simulada" por campanha: soma dos post_purchases do post vinculado.
 * Não existe campaign_id/UTM no schema — a atribuição é sempre via post vinculado
 * e deve ser rotulada como "simulada" na interface.
 */
export async function fetchRevenueByPost(campaigns: AdCampaign[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  const campaignsWithPost = campaigns.filter((c) => !!c.post)
  if (campaignsWithPost.length === 0) return map

  const postIds = Array.from(new Set(campaignsWithPost.map((c) => c.post as string)))
  const filters = postIds.map((id) => `post = '${id}'`).join(' || ')

  try {
    const purchases = await pb.collection('post_purchases').getFullList({
      filter: filters,
      fields: 'id,post,price_cents',
      requestKey: null,
    })
    for (const pp of purchases) {
      const postId = (pp as { post?: string }).post
      if (!postId) continue
      map.set(postId, (map.get(postId) || 0) + (pp.price_cents || 0))
    }
  } catch {
    /* Sem vendas atribuídas: mantém o mapa vazio (estado honesto) */
  }
  return map
}
