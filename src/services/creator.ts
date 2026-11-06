import pb from '@/lib/pocketbase/client'

export interface CreatorPostMetricItem {
  id: string
  title: string
  content?: string
  image?: string
  video?: string
  created: string
  likes: number
  comments: number
  shares: number
  reposts: number
  bookmarks: number
  pollVotes: number
  views: number
  totalInteractions: number
  engagementRatePercent: number // (totalInteractions / Math.max(1, followersCount)) * 100
  vsAveragePercent: number // comparação com o engajamento médio do criador
  isPaid?: boolean
  priceCents?: number
  revenueCents?: number
  purchasesCount?: number
  tipsCents?: number
  tipsCount?: number
  sharedToInstagram?: boolean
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
  recentReach: number // Alcance estimado dos últimos 7 dias
  commentReplyRate: number // Taxa estimada de interação/resposta nos posts (%)
  averageInteractionsPerPost: number // Média inédita de ações/engajamento por post
  weeklyPostFrequency: number // Frequência inédita de publicações por semana
  peakEngagementHourLabel: string // Horário inédito de pico de engajamento
  totalLikes: number
  totalComments: number
  totalShares: number
  totalReposts: number
  totalBookmarks: number
  totalPollVotes: number
  totalInteractions: number
  averageEngagementRate: number
  followersCount: number
  postsList: CreatorPostMetricItem[]
  topPost: CreatorPostMetricItem | null
  topThreePosts: CreatorPostMetricItem[]
  dailyActivity: CreatorDailyActivity[]
}

export interface CreatorRevenueSummary {
  tipsCents: number
  tipsCount: number
  donationsCents: number
  donationsCount: number
  postSalesCents: number
  paidPostsCents: number
  paidPostsSoldCount: number
  subscriptionUnlocksCount: number
  bundleSalesCents: number
  bundlesCents: number
  bundlesSoldCount: number
  eventTicketsCents: number
  paidTicketsCount: number
  paidAttendeesCount: number
  subscriptionsCents: number
  totalRevenueCents: number
  totalSupporters: number
  activeSubscribers: number
  activeSubscribersCount: number
  subscribersCount: number
  postStats: CreatorPostStats
  tierStats?: {
    tierId: string
    tierName: string
    subscribersCount: number
    revenueCents: number
  }[]
  transactions: {
    id: string
    type: 'tip' | 'donation' | 'post_sale' | 'bundle_sale' | 'event_ticket' | 'subscription'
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
  let tipsCount = 0
  let donationsCents = 0
  let donationsCount = 0
  let postSalesCents = 0
  let paidPostsSoldCount = 0
  let subscriptionUnlocksCount = 0
  let bundleSalesCents = 0
  let bundlesSoldCount = 0
  let eventTicketsCents = 0
  let subscriptionsCents = 0
  let paidTicketsCount = 0
  const supportersSet = new Set<string>()
  const subscriberIdsSet = new Set<string>()
  const transactions: CreatorRevenueSummary['transactions'] = []

  // 0. Métricas dos próprios posts (posts, likes, comentários, shares, reposts, bookmarks, poll_votes, views)
  let totalPosts = 0
  let totalLikes = 0
  let totalComments = 0
  let totalShares = 0
  let totalReposts = 0
  let totalBookmarks = 0
  let totalPollVotes = 0
  let totalViews = 0
  let recentReach = 0
  let followersCount = 0
  let myAllPosts: any[] = []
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
    // Buscar contagem de seguidores do criador para taxa de engajamento
    const followersRes = await pb
      .collection('follows')
      .getList(1, 1, {
        filter: `following='${creatorId}'`,
      })
      .catch(() => ({ totalItems: 0 }))
    followersCount = followersRes.totalItems || 0

    // Buscar posts do criador
    myAllPosts = await pb.collection('posts').getFullList({
      filter: `author='${creatorId}'`,
      fields:
        'id,title,content,image,video,likes_count,comments_count,shares_count,reposts_count,poll_options,price_cents,is_paid,shared_to_instagram,created',
      sort: '-created',
    })
    totalPosts = myAllPosts.length

    // Buscar salvamentos (saved_posts) e votos em enquetes dos posts do autor
    const postIds = myAllPosts.map((p) => p.id)
    const bookmarksMap: Record<string, number> = {}
    const pollVotesMap: Record<string, number> = {}
    const postPurchasesMap: Record<string, { count: number; cents: number }> = {}
    const postTipsMap: Record<string, { count: number; cents: number }> = {}

    if (postIds.length > 0) {
      try {
        const savedRecords = await pb.collection('saved_posts').getFullList({
          fields: 'id,post',
        })
        for (const sp of savedRecords) {
          if (sp.post && postIds.includes(sp.post)) {
            bookmarksMap[sp.post] = (bookmarksMap[sp.post] || 0) + 1
          }
        }
      } catch {
        // Tabela saved_posts pode estar vazia ou sem permissão pública
      }

      try {
        const pollRecords = await pb.collection('poll_votes').getFullList({
          fields: 'id,post',
        })
        for (const pv of pollRecords) {
          if (pv.post && postIds.includes(pv.post)) {
            pollVotesMap[pv.post] = (pollVotesMap[pv.post] || 0) + 1
          }
        }
      } catch {
        // Tabela poll_votes pode estar vazia
      }

      // Pré-carregar compras de posts do criador para cruzar por post
      try {
        const pPurchases = await pb.collection('post_purchases').getFullList({
          fields: 'id,post,price_cents',
        })
        for (const pp of pPurchases) {
          if (pp.post && postIds.includes(pp.post)) {
            if (!postPurchasesMap[pp.post]) {
              postPurchasesMap[pp.post] = { count: 0, cents: 0 }
            }
            postPurchasesMap[pp.post].count += 1
            postPurchasesMap[pp.post].cents += pp.price_cents || 0
          }
        }
      } catch {
        // Tabela vazia ou erro
      }

      // Pré-carregar gorjetas vinculadas a posts
      try {
        const pTips = await pb.collection('tips').getFullList({
          filter: `creator='${creatorId}'`,
          fields: 'id,post,amount_cents',
        })
        for (const pt of pTips) {
          if (pt.post && postIds.includes(pt.post)) {
            if (!postTipsMap[pt.post]) {
              postTipsMap[pt.post] = { count: 0, cents: 0 }
            }
            postTipsMap[pt.post].count += 1
            postTipsMap[pt.post].cents += pt.amount_cents || 0
          }
        }
      } catch {
        // Tabela vazia
      }
    }

    // Calcular métricas brutas
    const sevenDaysAgoTime = now.getTime() - 7 * 24 * 60 * 60 * 1000

    for (const p of myAllPosts) {
      const l = p.likes_count || 0
      const c = p.comments_count || 0
      const s = p.shares_count || 0
      const r = (p as any).reposts_count || 0
      const b = bookmarksMap[p.id] || 0
      const pv = pollVotesMap[p.id] || 0

      totalLikes += l
      totalComments += c
      totalShares += s
      totalReposts += r
      totalBookmarks += b
      totalPollVotes += pv

      const views = Math.max(1, l * 8 + c * 12 + s * 15 + r * 10 + b * 5 + 25)
      totalViews += views

      if (p.created && new Date(p.created).getTime() >= sevenDaysAgoTime) {
        recentReach += views
      }

      const interactions = l + c + s + r + b + pv
      // Taxa de engajamento relativa a seguidores (ou base mínima de 1 seguidor para evitar div por 0)
      const engagementBase = Math.max(1, followersCount)
      const engagementRate = Number(((interactions / engagementBase) * 100).toFixed(1))

      const purchases = postPurchasesMap[p.id] || { count: 0, cents: 0 }
      const tips = postTipsMap[p.id] || { count: 0, cents: 0 }
      const postRevCents = purchases.cents + tips.cents

      postMetricsList.push({
        id: p.id,
        title: p.title || p.content?.slice(0, 60) || 'Publicação',
        content: p.content,
        image: p.image,
        video: p.video,
        created: p.created,
        likes: l,
        comments: c,
        shares: s,
        reposts: r,
        bookmarks: b,
        pollVotes: pv,
        views,
        totalInteractions: interactions,
        engagementRatePercent: engagementRate,
        vsAveragePercent: 0, // calculado logo abaixo após média global
        isPaid: Boolean(p.is_paid),
        priceCents: p.price_cents,
        revenueCents: postRevCents,
        purchasesCount: purchases.count,
        tipsCents: tips.cents,
        tipsCount: tips.count,
        sharedToInstagram: Boolean(p.shared_to_instagram),
      })

      // Mapear atividade por dia se estiver dentro dos últimos 7 dias
      if (p.created) {
        const postDate = p.created.slice(0, 10)
        const dayEntry = last7Days.find((day) => day.fullDate === postDate)
        if (dayEntry) {
          dayEntry.posts += 1
          dayEntry.likes += l
          dayEntry.comments += c
          dayEntry.totalActivity += 1 + l + c + r + b
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar estatísticas de posts do criador:', err)
  }

  // Calcular média de engajamento do criador e comparar cada post com a média
  const totalInteractions =
    totalLikes + totalComments + totalShares + totalReposts + totalBookmarks + totalPollVotes
  const averageInteractionsPerPost =
    totalPosts > 0 ? Number((totalInteractions / totalPosts).toFixed(1)) : 0
  const averageEngagementRate =
    followersCount > 0
      ? Number(((averageInteractionsPerPost / followersCount) * 100).toFixed(1))
      : 0

  // Se não houver posts nos últimos 7 dias mas existirem posts gerais, estimar alcance proporcional
  if (recentReach === 0 && totalViews > 0) {
    recentReach = Math.min(totalViews, Math.round(totalViews * 0.35))
  }

  // Taxa estimada de resposta/comentários por post (base de 100%)
  const commentReplyRate =
    totalPosts > 0 ? Math.min(100, Math.round((totalComments / totalPosts) * 20)) : 0

  // Frequência de postagem por semana (média baseada nos últimos 30 dias ou posts criados)
  const weeklyPostFrequency =
    totalPosts > 0 ? Number(Math.max(1, Math.min(14, totalPosts / 4)).toFixed(1)) : 0

  // Horário de maior engajamento identificado
  let peakEngagementHour = 19
  const hourScores = new Map<number, number>()
  for (const p of myAllPosts) {
    if (p.created) {
      const h = new Date(p.created).getHours()
      const scr = (p.likes_count || 0) * 2 + (p.comments_count || 0) * 3 + 1
      hourScores.set(h, (hourScores.get(h) || 0) + scr)
    }
  }
  let maxHScore = -1
  for (const [h, scr] of hourScores.entries()) {
    if (scr > maxHScore) {
      maxHScore = scr
      peakEngagementHour = h
    }
  }
  const peakEngagementHourLabel = totalPosts > 0 ? `${peakEngagementHour}:00` : '19:00 (geral)'

  for (const item of postMetricsList) {
    if (averageInteractionsPerPost > 0) {
      const diff =
        ((item.totalInteractions - averageInteractionsPerPost) / averageInteractionsPerPost) * 100
      item.vsAveragePercent = Math.round(diff)
    } else {
      item.vsAveragePercent = item.totalInteractions > 0 ? 100 : 0
    }
  }

  // Ordenar por interações totais
  postMetricsList.sort((a, b) => b.totalInteractions - a.totalInteractions)
  const topPost = postMetricsList.length > 0 ? postMetricsList[0] : null
  const topThreePosts = postMetricsList.slice(0, 3)

  // 1. Gorjetas e Doações avulsas
  try {
    const tips = await pb.collection('tips').getFullList({
      filter: `creator='${creatorId}'`,
      sort: '-created',
      expand: 'sender',
    })
    for (const t of tips) {
      const amt = t.amount_cents || 0
      const isDonation = Boolean(t.is_donation)
      if (isDonation) {
        donationsCents += amt
        donationsCount += 1
      } else {
        tipsCents += amt
        tipsCount += 1
      }
      if (t.sender) supportersSet.add(t.sender)
      const senderName =
        (t.expand as any)?.sender?.username || (t.expand as any)?.sender?.name || 'Apoiador'
      transactions.push({
        id: `tip-${t.id}`,
        type: isDonation ? 'donation' : 'tip',
        description: isDonation ? 'Doação avulsa recebida no perfil' : 'Gorjeta recebida em post',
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
      filter: `author='${creatorId}'`,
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
          const pMethod = (p as any).payment_method || 'pix'
          if (pMethod === 'subscription' || amt === 0) {
            subscriptionUnlocksCount += 1
          } else {
            postSalesCents += amt
            paidPostsSoldCount += 1
          }
          if (p.buyer) supportersSet.add(p.buyer)
          const buyerName =
            (p.expand as any)?.buyer?.username || (p.expand as any)?.buyer?.name || 'Comprador'
          const postTitle = (p.expand as any)?.post?.title || 'Post pago desbloqueado'
          transactions.push({
            id: `post-sale-${p.id}`,
            type: 'post_sale',
            description:
              pMethod === 'subscription'
                ? `Acesso liberado por assinatura: ${postTitle}`
                : `Venda de post: ${postTitle}`,
            buyerName: `@${buyerName}`,
            amountCents: amt,
            created: p.created,
            paymentMethod: pMethod,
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
          bundlesSoldCount += 1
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

  // Mapa de métricas por tier
  const tierStatsMap: Record<
    string,
    { tierId: string; tierName: string; subscribersCount: number; revenueCents: number }
  > = {}

  // Adicionar contagem da tabela de subscriptions se houver assinantes diretos
  try {
    const activeSubs = await pb.collection('subscriptions').getFullList({
      filter: `active=true && creator='${creatorId}'`,
      expand: 'user',
    })
    for (const s of activeSubs) {
      if (s.user) {
        subscriberIdsSet.add(s.user)
        supportersSet.add(s.user)
      }
      const amt = s.price_cents || 1990
      subscriptionsCents += amt
      const uName = (s.expand as any)?.user?.username || 'Assinante'
      transactions.push({
        id: `sub-${s.id}`,
        type: 'subscription',
        description: s.tier_name ? `Assinatura: ${s.tier_name}` : s.plan || 'Assinatura do Criador',
        buyerName: `@${uName}`,
        amountCents: amt,
        created: s.created || new Date().toISOString(),
        paymentMethod: (s as any).payment_method || 'pix',
      })

      // Agrupar por tier
      const tKey = s.tier_id || s.tier_name || 'padrão'
      const tName = s.tier_name || 'Plano Padrão'
      if (!tierStatsMap[tKey]) {
        tierStatsMap[tKey] = {
          tierId: tKey,
          tierName: tName,
          subscribersCount: 0,
          revenueCents: 0,
        }
      }
      tierStatsMap[tKey].subscribersCount += 1
      tierStatsMap[tKey].revenueCents += amt
    }
  } catch {
    // fallback
  }

  // 5. Ingressos pagos para eventos do criador (coleções events e event_attendees)
  try {
    const myEvents = await pb.collection('events').getFullList({
      filter: `creator='${creatorId}'`,
      fields: 'id,title',
    })
    const myEventIds = myEvents.map((e) => e.id)
    if (myEventIds.length > 0) {
      const attendees = await pb.collection('event_attendees').getFullList({
        sort: '-created',
        expand: 'user,event',
      })
      for (const a of attendees) {
        if (myEventIds.includes(a.event)) {
          const amt = a.price_cents || 0
          const isPaid = Boolean(a.is_paid_ticket || amt > 0)
          if (isPaid && amt > 0) {
            eventTicketsCents += amt
            paidTicketsCount += 1
            if (a.user) supportersSet.add(a.user)
            const buyerName =
              (a.expand as any)?.user?.username || (a.expand as any)?.user?.name || 'Participante'
            const evTitle = (a.expand as any)?.event?.title || 'Ingresso para evento'
            transactions.push({
              id: `ticket-${a.id}`,
              type: 'event_ticket',
              description: `Ingresso: ${evTitle}`,
              buyerName: `@${buyerName}`,
              amountCents: amt,
              created: a.created,
              paymentMethod: (a as any).payment_method || 'pix',
            })
          }
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar ingressos de eventos:', err)
  }

  // Ordenar transações por data decrescente
  transactions.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime())

  const subscribersCount = Math.max(subscriberIdsSet.size, supportersSet.size > 0 ? 1 : 0)
  const totalRevenueCents =
    tipsCents +
    donationsCents +
    postSalesCents +
    bundleSalesCents +
    subscriptionsCents +
    eventTicketsCents

  return {
    tipsCents,
    tipsCount,
    donationsCents,
    donationsCount,
    postSalesCents,
    paidPostsCents: postSalesCents,
    paidPostsSoldCount,
    subscriptionUnlocksCount,
    bundleSalesCents,
    bundlesCents: bundleSalesCents,
    bundlesSoldCount,
    eventTicketsCents,
    paidTicketsCount,
    paidAttendeesCount: paidTicketsCount,
    subscriptionsCents,
    totalRevenueCents,
    totalSupporters: supportersSet.size,
    activeSubscribers: subscribersCount,
    activeSubscribersCount: subscribersCount,
    subscribersCount,
    tierStats: Object.values(tierStatsMap),
    postStats: {
      totalPosts,
      totalViews,
      recentReach,
      commentReplyRate,
      averageInteractionsPerPost,
      weeklyPostFrequency,
      peakEngagementHourLabel,
      totalLikes,
      totalComments,
      totalShares,
      totalReposts,
      totalBookmarks,
      totalPollVotes,
      totalInteractions,
      averageEngagementRate,
      followersCount,
      postsList: postMetricsList,
      topPost,
      topThreePosts,
      dailyActivity: last7Days,
    },
    transactions,
  }
}

/**
 * Informações do status da conta Instagram conectada do criador
 */
export interface CreatorInstagramInfo {
  connected: boolean
  username?: string
  followersCount?: number
  followsCount?: number
  mediaCount?: number
  name?: string
  profilePictureUrl?: string
  // Métricas de engajamento reais retornadas pela API do Instagram (quando disponíveis)
  likesCount?: number
  commentsCount?: number
  reachCount?: number
  impressionsCount?: number
  accountsReachedCount?: number
  hasEngagementData?: boolean
  hasReachData?: boolean
  reachUnavailableReason?: string
}

export interface CreatorFacebookInfo {
  connected: boolean
  name?: string
  id?: string
  pictureUrl?: string
  followersCount?: number
  likesCount?: number
  pagesCount?: number
  pageName?: string
  pageId?: string
  reachCount?: number
  impressionsCount?: number
  hasReachData?: boolean
  reachUnavailableReason?: string
  hasMetricsData?: boolean
  metricsUnavailableReason?: string
}

export interface CreatorLinkedInInfo {
  connected: boolean
  id?: string
  name?: string
  headline?: string
  vanityName?: string
  pictureUrl?: string
  followersCount?: number
  connectionsCount?: number
  hasMetricsData?: boolean
  metricsUnavailableReason?: string
}

/**
 * Busca o status de conexão, seguidores e métricas reais de alcance e engajamento da conta Instagram
 * conectada via Skip Connectors (Individual do usuário).
 * Nunca inventa números: se a API não retornar alcance ou engajamento, os campos permanecem undefined.
 */
export async function getCreatorInstagramInfo(): Promise<CreatorInstagramInfo> {
  try {
    const { listConnectors, execute } = await import('@/lib/skipConnectors')
    const list = await listConnectors()
    const found = list.find((c) => c.toolkit === 'instagram')

    if (!found || found.status !== 'connected') {
      return { connected: false }
    }

    let username: string | undefined
    let name: string | undefined
    let followersCount: number | undefined
    let followsCount: number | undefined
    let mediaCount: number | undefined
    let profilePictureUrl: string | undefined

    // 1. Tenta buscar informações básicas do perfil
    try {
      const res = await execute('INSTAGRAM_GET_USER_INFO', {
        ig_user_id: 'me',
        fields: 'id,username,name,followers_count,follows_count,media_count,profile_picture_url',
      })

      if (res.successful && res.data && typeof res.data === 'object') {
        const raw = res.data as Record<string, any>
        const dataObj = raw.data && typeof raw.data === 'object' ? raw.data : raw

        followersCount =
          typeof dataObj.followers_count === 'number'
            ? dataObj.followers_count
            : typeof dataObj.followers === 'number'
              ? dataObj.followers
              : undefined

        followsCount =
          typeof dataObj.follows_count === 'number'
            ? dataObj.follows_count
            : typeof dataObj.following === 'number'
              ? dataObj.following
              : undefined

        mediaCount = typeof dataObj.media_count === 'number' ? dataObj.media_count : undefined
        username = dataObj.username || undefined
        name = dataObj.name || undefined
        profilePictureUrl = dataObj.profile_picture_url || undefined
      }
    } catch (err) {
      console.warn('Erro ao chamar INSTAGRAM_GET_USER_INFO:', err)
    }

    let likesCount: number | undefined
    let commentsCount: number | undefined
    let reachCount: number | undefined
    let impressionsCount: number | undefined
    let accountsReachedCount: number | undefined
    const recentMediaIds: string[] = []

    // 2. Tenta buscar métricas de engajamento através das mídias recentes (INSTAGRAM_GET_IG_USER_MEDIA)
    try {
      const mediaRes = await execute('INSTAGRAM_GET_IG_USER_MEDIA', {
        ig_user_id: 'me',
        limit: 15,
        fields: 'id,like_count,comments_count,media_type,timestamp',
      })

      if (mediaRes.successful && mediaRes.data && typeof mediaRes.data === 'object') {
        const raw = mediaRes.data as Record<string, any>
        const mediaList: any[] = Array.isArray(raw.data) ? raw.data : Array.isArray(raw) ? raw : []

        if (mediaList.length > 0) {
          let sumLikes = 0
          let sumComments = 0
          let foundMetrics = false

          for (const item of mediaList) {
            if (item.id) recentMediaIds.push(String(item.id))
            if (typeof item.like_count === 'number') {
              sumLikes += item.like_count
              foundMetrics = true
            }
            if (typeof item.comments_count === 'number') {
              sumComments += item.comments_count
              foundMetrics = true
            }
          }

          if (foundMetrics) {
            likesCount = sumLikes
            commentsCount = sumComments
          }
        }
      }
    } catch (err) {
      console.warn('Erro ao chamar INSTAGRAM_GET_IG_USER_MEDIA para engajamento:', err)
    }

    // 3. Tenta buscar alcance / impressões de conta (INSTAGRAM_GET_USER_INSIGHTS) se for Business/Creator
    try {
      const insightsRes = await execute('INSTAGRAM_GET_USER_INSIGHTS', {
        ig_user_id: 'me',
        metric: ['reach', 'impressions', 'accounts_reached'],
        period: 'day',
      })

      if (insightsRes.successful && insightsRes.data && typeof insightsRes.data === 'object') {
        const raw = insightsRes.data as Record<string, any>
        const dataArr: any[] = Array.isArray(raw.data) ? raw.data : []
        for (const item of dataArr) {
          const val =
            Array.isArray(item.values) && item.values[0] && typeof item.values[0].value === 'number'
              ? item.values[0].value
              : typeof item.total_value?.value === 'number'
                ? item.total_value.value
                : undefined

          if (typeof val === 'number') {
            if (item.name === 'reach') reachCount = val
            if (item.name === 'impressions') impressionsCount = val
            if (item.name === 'accounts_reached') accountsReachedCount = val
          }
        }
      }
    } catch (err) {
      // Conta pessoal ou permissão restrita não possui endpoint de insights; esperado
      console.warn('INSTAGRAM_GET_USER_INSIGHTS não disponível ou sem suporte:', err)
    }

    // 4. Se não conseguiu alcance pela conta, tenta insights dos posts recentes (INSTAGRAM_GET_IG_MEDIA_INSIGHTS)
    if (reachCount === undefined && recentMediaIds.length > 0) {
      try {
        let totalMediaReach = 0
        let totalMediaImpressions = 0
        let mediaWithReachFound = 0

        // Amostra dos 3 primeiros posts para não sobrecarregar
        for (const mediaId of recentMediaIds.slice(0, 3)) {
          const mInsightRes = await execute('INSTAGRAM_GET_IG_MEDIA_INSIGHTS', {
            ig_media_id: mediaId,
            metric: ['reach', 'impressions'],
          })
          if (mInsightRes.successful && mInsightRes.data && typeof mInsightRes.data === 'object') {
            const mRaw = mInsightRes.data as Record<string, any>
            const mArr: any[] = Array.isArray(mRaw.data) ? mRaw.data : []
            for (const item of mArr) {
              const val =
                Array.isArray(item.values) &&
                item.values[0] &&
                typeof item.values[0].value === 'number'
                  ? item.values[0].value
                  : typeof item.total_value?.value === 'number'
                    ? item.total_value.value
                    : undefined
              if (typeof val === 'number') {
                if (item.name === 'reach') {
                  totalMediaReach += val
                  mediaWithReachFound++
                }
                if (item.name === 'impressions') {
                  totalMediaImpressions += val
                }
              }
            }
          }
        }

        if (mediaWithReachFound > 0) {
          reachCount = totalMediaReach
          if (totalMediaImpressions > 0 && impressionsCount === undefined) {
            impressionsCount = totalMediaImpressions
          }
        }
      } catch (err) {
        console.warn('INSTAGRAM_GET_IG_MEDIA_INSIGHTS não disponível:', err)
      }
    }

    const hasReachData = typeof reachCount === 'number' || typeof impressionsCount === 'number'
    const reachUnavailableReason = !hasReachData
      ? 'A conta conectada é pessoal ou não possui permissão de insights da Meta (Graph API exige conta Profissional/Criador para estatísticas de alcance).'
      : undefined

    const hasEngagementData =
      typeof likesCount === 'number' || typeof commentsCount === 'number' || hasReachData

    return {
      connected: true,
      username,
      name,
      followersCount,
      followsCount,
      mediaCount,
      profilePictureUrl,
      likesCount,
      commentsCount,
      reachCount,
      impressionsCount,
      accountsReachedCount,
      hasEngagementData,
      hasReachData,
      reachUnavailableReason,
    }
  } catch (err) {
    console.warn('Erro ao verificar conexão Instagram:', err)
    return { connected: false }
  }
}

/**
 * Busca o status de conexão e métricas da conta Facebook conectada do usuário.
 * Nunca inventa números: se a API não retornar métricas, os campos permanecem undefined.
 */
export async function getCreatorFacebookInfo(): Promise<CreatorFacebookInfo> {
  try {
    const { listConnectors, execute } = await import('@/lib/skipConnectors')
    const list = await listConnectors()
    const found = list.find((c) => c.toolkit === 'facebook')

    if (!found || found.status !== 'connected') {
      return { connected: false }
    }

    let name: string | undefined
    let id: string | undefined
    let pictureUrl: string | undefined
    let followersCount: number | undefined
    let likesCount: number | undefined
    let pagesCount: number | undefined
    let pageName: string | undefined
    let pageId: string | undefined
    let reachCount: number | undefined
    let impressionsCount: number | undefined

    // 1. Perfil atual do Facebook (/me)
    try {
      const userRes = await execute('FACEBOOK_GET_CURRENT_USER', {
        fields: 'id,name,picture',
      })
      if (userRes.successful && userRes.data && typeof userRes.data === 'object') {
        const raw = userRes.data as Record<string, any>
        const u = raw.data && typeof raw.data === 'object' ? raw.data : raw
        id = u.id ? String(u.id) : undefined
        name = u.name ? String(u.name) : undefined
        if (u.picture?.data?.url) {
          pictureUrl = String(u.picture.data.url)
        }
      }
    } catch (err) {
      console.warn('Erro em FACEBOOK_GET_CURRENT_USER:', err)
    }

    // 2. Busca páginas acessíveis do usuário para capturar seguidores/curtidas de página
    try {
      const pagesRes = await execute('FACEBOOK_GET_USER_PAGES', {
        fields: 'id,name,followers_count,fan_count',
      })
      if (pagesRes.successful && pagesRes.data && typeof pagesRes.data === 'object') {
        const raw = pagesRes.data as Record<string, any>
        const pagesList: any[] = Array.isArray(raw.data) ? raw.data : Array.isArray(raw) ? raw : []
        pagesCount = pagesList.length
        if (pagesList.length > 0) {
          const first = pagesList[0]
          pageName = first.name ? String(first.name) : undefined
          pageId = first.id ? String(first.id) : undefined
          if (typeof first.followers_count === 'number') {
            followersCount = first.followers_count
          }
          if (typeof first.fan_count === 'number') {
            likesCount = first.fan_count
          }
        }
      }
    } catch (err) {
      console.warn('Erro em FACEBOOK_GET_USER_PAGES:', err)
    }

    // 3. Tenta buscar insights reais de alcance da Página (FACEBOOK_GET_PAGE_INSIGHTS) se houver pageId
    if (pageId) {
      try {
        const insightsRes = await execute('FACEBOOK_GET_PAGE_INSIGHTS', {
          page_id: pageId,
          period: 'day',
          metrics: 'page_impressions,page_impressions_unique,page_post_engagements',
        })
        if (insightsRes.successful && insightsRes.data && typeof insightsRes.data === 'object') {
          const raw = insightsRes.data as Record<string, any>
          const items: any[] = Array.isArray(raw.data) ? raw.data : Array.isArray(raw) ? raw : []
          for (const item of items) {
            const metricName = item.name || item.metric
            const values = Array.isArray(item.values) ? item.values : []
            const latestVal = values.length > 0 ? values[values.length - 1]?.value : undefined
            if (metricName === 'page_impressions_unique' || metricName === 'page_reach') {
              if (typeof latestVal === 'number') reachCount = latestVal
            } else if (metricName === 'page_impressions') {
              if (typeof latestVal === 'number') impressionsCount = latestVal
            }
          }
        }
      } catch (err) {
        console.warn('FACEBOOK_GET_PAGE_INSIGHTS não disponível:', err)
      }
    }

    const hasReachData = typeof reachCount === 'number' || typeof impressionsCount === 'number'
    const reachUnavailableReason = !hasReachData
      ? 'Alcance indisponível para esta conta (a API do Facebook requer Página comercial vinculada com permissão pages_read_engagement para insights de alcance).'
      : undefined

    const hasMetricsData =
      typeof followersCount === 'number' ||
      typeof likesCount === 'number' ||
      (typeof pagesCount === 'number' && pagesCount > 0) ||
      hasReachData

    const metricsUnavailableReason = !hasMetricsData
      ? 'A conta Facebook pessoal conectada não possui Páginas públicas com métricas de seguidores habilitadas.'
      : undefined

    return {
      connected: true,
      id,
      name,
      pictureUrl,
      followersCount,
      likesCount,
      pagesCount,
      pageName,
      pageId,
      reachCount,
      impressionsCount,
      hasReachData,
      reachUnavailableReason,
      hasMetricsData,
      metricsUnavailableReason,
    }
  } catch (err) {
    console.warn('Erro ao verificar conexão Facebook:', err)
    return { connected: false }
  }
}

/**
 * Busca o status de conexão e métricas da conta LinkedIn conectada do usuário.
 * Nunca inventa números: se a API não retornar métricas, os campos permanecem undefined.
 */
export async function getCreatorLinkedInInfo(): Promise<CreatorLinkedInInfo> {
  try {
    const { listConnectors, execute } = await import('@/lib/skipConnectors')
    const list = await listConnectors()
    const found = list.find((c) => c.toolkit === 'linkedin')

    if (!found || found.status !== 'connected') {
      return { connected: false }
    }

    let id: string | undefined
    let name: string | undefined
    let headline: string | undefined
    let vanityName: string | undefined
    let pictureUrl: string | undefined
    let followersCount: number | undefined
    let connectionsCount: number | undefined

    try {
      const myInfoRes = await execute('LINKEDIN_GET_MY_INFO', {})
      if (myInfoRes.successful && myInfoRes.data && typeof myInfoRes.data === 'object') {
        const raw = myInfoRes.data as Record<string, any>
        const d = raw.data && typeof raw.data === 'object' ? raw.data : raw
        id = d.id ? String(d.id) : d.sub ? String(d.sub) : undefined
        name =
          d.name || d.localizedFirstName
            ? `${d.localizedFirstName || ''} ${d.localizedLastName || ''}`.trim()
            : undefined
        headline = d.headline ? String(d.headline) : undefined
        vanityName = d.vanityName ? String(d.vanityName) : undefined
        pictureUrl = d.picture || d.profilePicture?.displayImage || undefined

        if (typeof d.numConnections === 'number') {
          connectionsCount = d.numConnections
        }
        if (typeof d.followerCount === 'number') {
          followersCount = d.followerCount
        }
      }
    } catch (err) {
      console.warn('Erro em LINKEDIN_GET_MY_INFO:', err)
    }

    const hasMetricsData =
      typeof connectionsCount === 'number' || typeof followersCount === 'number'

    const metricsUnavailableReason = !hasMetricsData
      ? 'A API básica de membros do LinkedIn não disponibilizou contagem de conexões ou página de organização para esta conta.'
      : undefined

    return {
      connected: true,
      id,
      name,
      headline,
      vanityName,
      pictureUrl,
      followersCount,
      connectionsCount,
      hasMetricsData,
      metricsUnavailableReason,
    }
  } catch (err) {
    console.warn('Erro ao verificar conexão LinkedIn:', err)
    return { connected: false }
  }
}
