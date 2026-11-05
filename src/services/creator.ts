import pb from '@/lib/pocketbase/client'

export interface CreatorPostMetricItem {
  id: string
  title: string
  content?: string
  image?: string
  created: string
  likes: number
  comments: number
  shares: number
  views: number
  engagement: number
  isPaid?: boolean
  priceCents?: number
}

export interface CreatorDailyActivity {
  dayLabel: string // ex: "01/Nov" ou "Seg"
  fullDate: string
  likes: number
  comments: number
  posts: number
  totalActivity: number
}

export interface CreatorPostStats {
  totalPosts: number
  totalViews: number
  totalLikes: number
  totalComments: number
  totalShares: number
  topPost: CreatorPostMetricItem | null
  topThreePosts: CreatorPostMetricItem[]
  dailyActivity: CreatorDailyActivity[]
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
    paymentMethod?: string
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
  const postMetricsList: CreatorPostMetricItem[] = []

  // Mapa para os últimos 7 dias de atividade
  const now = new Date()
  const last7Days: CreatorDailyActivity[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    const dayLabel = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
    const fullDate = d.toISOString().slice(0, 10)
    last7Days.push({
      dayLabel,
      fullDate,
      likes: 0,
      comments: 0,
      posts: 0,
      totalActivity: 0,
    })
  }

  try {
    const myAllPosts = await pb.collection('posts').getFullList({
      filter: `author='${creatorId}'`,
      fields:
        'id,title,content,image,likes_count,comments_count,shares_count,price_cents,is_paid,created',
      sort: '-created',
    })
    totalPosts = myAllPosts.length
    for (const p of myAllPosts) {
      const l = p.likes_count || 0
      const c = p.comments_count || 0
      const s = p.shares_count || 0
      totalLikes += l
      totalComments += c
      totalShares += s
      const views = Math.max(1, l * 8 + c * 12 + s * 15 + 20)
      totalViews += views
      const engagement = l + c * 2 + s * 3

      postMetricsList.push({
        id: p.id,
        title: p.title || p.content?.slice(0, 60) || 'Publicação',
        content: p.content,
        image: p.image,
        created: p.created,
        likes: l,
        comments: c,
        shares: s,
        views,
        engagement,
        isPaid: Boolean(p.is_paid),
        priceCents: p.price_cents,
      })

      // Mapear atividade por dia se estiver dentro dos últimos 7 dias
      if (p.created) {
        const postDate = p.created.slice(0, 10)
        const dayEntry = last7Days.find((day) => day.fullDate === postDate)
        if (dayEntry) {
          dayEntry.posts += 1
          dayEntry.likes += l
          dayEntry.comments += c
          dayEntry.totalActivity += 1 + l + c
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar estatísticas de posts do criador:', err)
  }

  // Ordenar por engajamento (likes + comentários*2 + shares*3)
  postMetricsList.sort((a, b) => b.engagement - a.engagement)
  const topPost = postMetricsList.length > 0 ? postMetricsList[0] : null
  const topThreePosts = postMetricsList.slice(0, 3)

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
        paymentMethod: (t as any).payment_method || 'pix',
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
            paymentMethod: (p as any).payment_method || 'pix',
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
            paymentMethod: (bp as any).payment_method || 'pix',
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
      topPost,
      topThreePosts,
      dailyActivity: last7Days,
    },
    transactions,
  }
}
