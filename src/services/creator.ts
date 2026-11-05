import pb from '@/lib/pocketbase/client'

export interface CreatorRevenueSummary {
  tipsCents: number
  postSalesCents: number
  bundleSalesCents: number
  totalRevenueCents: number
  totalSupporters: number
  activeSubscribers: number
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
  const transactions: CreatorRevenueSummary['transactions'] = []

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

  // 2. Vendas de posts próprios
  try {
    // Buscar posts do criador que são pagos
    const myPaidPosts = await pb.collection('posts').getFullList({
      filter: `author='${creatorId}' && is_paid=true`,
      fields: 'id,title,price_cents',
    })
    const myPostIds = myPaidPosts.map((p) => p.id)
    if (myPostIds.length > 0) {
      // Buscar compras desses posts
      const purchases = await pb.collection('purchases').getFullList({
        sort: '-created',
        expand: 'buyer,post',
      })
      for (const p of purchases) {
        if (myPostIds.includes(p.post)) {
          const amt = p.price_cents || 0
          postSalesCents += amt
          if (p.buyer) supportersSet.add(p.buyer)
          const buyerName = (p.expand as any)?.buyer?.username || 'comprador'
          const postTitle = (p.expand as any)?.post?.title || 'Post exclusivo'
          transactions.push({
            id: `post-sale-${p.id}`,
            type: 'post_sale',
            description: `Venda: ${postTitle}`,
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

  // 3. Vendas de pacotes próprios
  try {
    const myBundles = await pb.collection('bundles').getFullList({
      filter: `creator='${creatorId}'`,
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
          const buyerName = (bp.expand as any)?.buyer?.username || 'comprador'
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

  // Ordenar transações
  transactions.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime())

  // Assinantes simulados (ex.: apoiadores que deram mais de R$ 15 ou 2 fixos)
  const activeSubscribers = Math.max(1, Math.floor(supportersSet.size * 0.4))

  return {
    tipsCents,
    postSalesCents,
    bundleSalesCents,
    totalRevenueCents: tipsCents + postSalesCents + bundleSalesCents,
    totalSupporters: supportersSet.size,
    activeSubscribers,
    transactions,
  }
}
