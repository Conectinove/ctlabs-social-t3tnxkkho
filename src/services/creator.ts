import pb from '@/lib/pocketbase/client'

export interface CreatorPostStats {
  totalPosts: number
  totalViews: number
  totalLikes: number
  totalComments: number
  totalShares: number
}

export interface CreatorRevenueSummary {
  tipsCents: number
  postSalesCents: number
  bundleSalesCents: number
  totalRevenueCents: number
  totalSupporters: number
  activeSubscribers: number
  subscribersCount: number
  postStats: CreatorPostStats
  transactions: {
    id: string
    type: 'tip' | 'post_sale' | 'bundle_sale'
    description: string
    buyerName: string
    amountCents: number
    created: string
  }[]
}

/**
 * Agrega todas as fontes de receita simulada para o criador:
 * - Gorjetas recebidas
 * - Vendas de posts individuais (tabela purchases com posts do autor)
 * - Vendas de pacotes (tabela bundle_purchases com pacotes do criador)
 * - Assinantes fictícios / premium
 */
export async function getCreatorRevenueSummary(creatorId: string): Promise<CreatorRevenueSummary> {
  let tipsCents = 0
  let postSalesCents = 0
  let bundleSalesCents = 0
  const supportersSet = new Set<string>()
  const subscriberIdsSet = new Set<string>()
  const transactions: CreatorRevenueSummary['transactions'] = []

  // 0. Métricas dos próprios posts (posts, likes, comentários, shares, views)
  let totalPosts = 0
  let totalLikes = 0
  let totalComments = 0
  let totalShares = 0
  let totalViews = 0

  try {
    const myAllPosts = await pb.collection('posts').getFullList({
      filter: `author='${creatorId}'`,
      fields: 'id,title,likes_count,comments_count,shares_count,price_cents,is_paid,created',
    })
    totalPosts = myAllPosts.length
    for (const p of myAllPosts) {
      const l = p.likes_count || 0
      const c = p.comments_count || 0
      const s = p.shares_count || 0
      totalLikes += l
      totalComments += c
      totalShares += s
      // Visualizações no Ctlabs: estimativa consolidada com base no alcance de likes, comentários e compartilhamentos
      totalViews += Math.max(1, l * 8 + c * 12 + s * 15 + 20)
    }
  } catch (err) {
    console.warn('Erro ao carregar estatísticas de posts do criador:', err)
  }

  // 1. Gorjetas
  try {
    const tips = await pb.collection('tips').getFullList({
      filter: `creator='${creatorId}'`,
      sort: '-created',
      expand: 'sender',
    })
    for (const t of tips) {
      const amt = t.amount_cents || 0
      tipsCents += amt
      if (t.sender) supportersSet.add(t.sender)
      const senderName =
        (t.expand as any)?.sender?.username || (t.expand as any)?.sender?.name || 'Apoiador'
      transactions.push({
        id: `tip-${t.id}`,
        type: 'tip',
        description: 'Gorjeta recebida',
        buyerName: `@${senderName}`,
        amountCents: amt,
        created: t.created,
      })
    }
  } catch (err) {
    console.warn('Erro ao carregar gorjetas do criador:', err)
  }

  // 2. Vendas de posts próprios (coleção post_purchases)
  try {
    const myPaidPosts = await pb.collection('posts').getFullList({
      filter: `author='${creatorId}' && is_paid=true`,
      fields: 'id,title,price_cents',
    })
    const myPostIds = myPaidPosts.map((p) => p.id)
    if (myPostIds.length > 0) {
      const purchases = await pb.collection('post_purchases').getFullList({
        sort: '-created',
        expand: 'buyer,post',
      })
      for (const p of purchases) {
        if (myPostIds.includes(p.post)) {
          const amt = p.price_cents || 0
          postSalesCents += amt
          if (p.buyer) supportersSet.add(p.buyer)
          const buyerName =
            (p.expand as any)?.buyer?.username || (p.expand as any)?.buyer?.name || 'Comprador'
          const postTitle = (p.expand as any)?.post?.title || 'Post pago desbloqueado'
          transactions.push({
            id: `post-sale-${p.id}`,
            type: 'post_sale',
            description: `Venda de post: ${postTitle}`,
            buyerName: `@${buyerName}`,
            amountCents: amt,
            created: p.created,
          })
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar vendas de post do criador:', err)
  }

  // 3. Vendas de pacotes próprios (coleções post_bundles e bundle_purchases)
  try {
    const myBundles = await pb.collection('post_bundles').getFullList({
      filter: `author='${creatorId}'`,
      fields: 'id,title',
    })
    const myBundleIds = myBundles.map((b) => b.id)
    if (myBundleIds.length > 0) {
      const bundlePurchases = await pb.collection('bundle_purchases').getFullList({
        sort: '-created',
        expand: 'buyer,bundle',
      })
      for (const bp of bundlePurchases) {
        if (myBundleIds.includes(bp.bundle)) {
          const amt = bp.price_cents || 0
          bundleSalesCents += amt
          if (bp.buyer) supportersSet.add(bp.buyer)
          const buyerName =
            (bp.expand as any)?.buyer?.username || (bp.expand as any)?.buyer?.name || 'Comprador'
          const bTitle = (bp.expand as any)?.bundle?.title || 'Pacote de posts'
          transactions.push({
            id: `bundle-sale-${bp.id}`,
            type: 'bundle_sale',
            description: `Venda de pacote: ${bTitle}`,
            buyerName: `@${buyerName}`,
            amountCents: amt,
            created: bp.created,
          })
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar vendas de pacotes:', err)
  }

  // 4. Assinantes Premium seguidores do criador (quem segue o criador e tem plano Premium ativo)
  try {
    const followers = await pb.collection('follows').getFullList({
      filter: `following='${creatorId}'`,
      expand: 'follower',
    })
    for (const f of followers) {
      const followerUser = (f.expand as any)?.follower
      if (followerUser?.is_premium) {
        subscriberIdsSet.add(f.follower)
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar seguidores premium:', err)
  }

  // Adicionar contagem da tabela de subscriptions se houver assinantes diretos
  try {
    const activeSubs = await pb.collection('subscriptions').getFullList({
      filter: `active=true`,
    })
    for (const s of activeSubs) {
      if (s.user) subscriberIdsSet.add(s.user)
    }
  } catch {
    // fallback
  }

  // Ordenar transações por data decrescente
  transactions.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime())

  const subscribersCount = Math.max(subscriberIdsSet.size, supportersSet.size > 0 ? 1 : 0)

  return {
    tipsCents,
    postSalesCents,
    bundleSalesCents,
    totalRevenueCents: tipsCents + postSalesCents + bundleSalesCents,
    totalSupporters: supportersSet.size,
    activeSubscribers: subscribersCount,
    subscribersCount,
    postStats: {
      totalPosts,
      totalViews,
      totalLikes,
      totalComments,
      totalShares,
    },
    transactions,
  }
}
