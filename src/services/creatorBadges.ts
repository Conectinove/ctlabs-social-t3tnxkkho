import pb from '@/lib/pocketbase/client'
import {
  CreatorBadgeDefinition,
  CreatorBadgeKey,
  CreatorBadgeRecord,
  CreatorBadgeStatus,
  User,
} from '@/types'

export const CREATOR_BADGE_DEFINITIONS: CreatorBadgeDefinition[] = [
  {
    key: 'first_post',
    title: 'Primeira Publicação',
    description: 'Publicou pelo menos 1 post no Ctlabs Social',
    icon: '🌱',
    category: 'posts',
    target: 1,
    unit: 'post',
    tier: 'bronze',
  },
  {
    key: 'active_creator',
    title: 'Criador Ativo',
    description: 'Publicou 10 ou mais conteúdos na comunidade',
    icon: '🔥',
    category: 'posts',
    target: 10,
    unit: 'posts',
    tier: 'prata',
  },
  {
    key: 'veteran_creator',
    title: 'Veterano',
    description: 'Alcançou a marca de 50 publicações no perfil',
    icon: '👑',
    category: 'posts',
    target: 50,
    unit: 'posts',
    tier: 'ouro',
  },
  {
    key: 'rising_star',
    title: 'Estrela em Ascensão',
    description: 'Conquistou 100 seguidores no Ctlabs Social',
    icon: '⭐',
    category: 'followers',
    target: 100,
    unit: 'seguidores',
    tier: 'prata',
  },
  {
    key: 'community_icon',
    title: 'Ícone da Comunidade',
    description: 'Alcançou a marca épica de 1.000 seguidores',
    icon: '🏆',
    category: 'followers',
    target: 1000,
    unit: 'seguidores',
    tier: 'ouro',
  },
  {
    key: 'streak_master',
    title: 'Sequência em Chamas',
    description: 'Manteve sequência de 3 ou mais dias consecutivos com postagens',
    icon: '⚡',
    category: 'engagement',
    target: 3,
    unit: 'dias seguidos',
    tier: 'prata',
  },
  {
    key: 'commentator',
    title: 'Comentador Fiel',
    description: 'Fez 10 ou mais comentários em publicações de outros criadores',
    icon: '💬',
    category: 'engagement',
    target: 10,
    unit: 'comentários',
    tier: 'bronze',
  },
  {
    key: 'collector',
    title: 'Colecionador de Formatos',
    description:
      'Publicou posts em pelo menos 4 formatos diferentes (texto, imagem, áudio, artigo, vídeo ou enquete)',
    icon: '🎯',
    category: 'posts',
    target: 4,
    unit: 'formatos distintos',
    tier: 'prata',
  },
  {
    key: 'faithful_community',
    title: 'Comunidade Fiel',
    description: 'É membro ativo de 3 ou mais comunidades no Ctlabs Social',
    icon: '🤝',
    category: 'community',
    target: 3,
    unit: 'comunidades',
    tier: 'bronze',
  },
  {
    key: 'reposter',
    title: 'Reposteiro',
    description: 'Fez pelo menos 3 reposts enriquecendo o debate comunitário',
    icon: '🔁',
    category: 'engagement',
    target: 3,
    unit: 'reposts',
    tier: 'bronze',
  },
  {
    key: 'influencer',
    title: 'Influenciador',
    description: 'Acumulou 100 ou mais interações totais (curtidas, comentários e reposts)',
    icon: '🌟',
    category: 'engagement',
    target: 100,
    unit: 'interações no feed',
    tier: 'ouro',
  },
  {
    key: 'popular_social',
    title: 'Popular',
    description: 'Publicou um post de grande alcance com 100 ou mais curtidas',
    icon: '🚀',
    category: 'posts',
    target: 100,
    unit: 'curtidas em 1 post',
    tier: 'ouro',
  },
  {
    key: 'loyal_converser',
    title: 'Conversa Fiel',
    description: 'Participou ativamente com 50 ou mais comentários em publicações',
    icon: '💬',
    category: 'engagement',
    target: 50,
    unit: 'comentários feitos',
    tier: 'ouro',
  },
  {
    key: 'warm_welcome',
    title: 'Bem-vindo',
    description: 'Recebeu 10 ou mais seguidores na fase inicial da sua jornada',
    icon: '👋',
    category: 'followers',
    target: 10,
    unit: 'seguidores iniciais',
    tier: 'bronze',
  },
  {
    key: 'community_heart',
    title: 'Coração da Comunidade',
    description: 'Alcançou a marca de 100 ou mais curtidas recebidas no total em seus posts',
    icon: '❤️',
    category: 'engagement',
    target: 100,
    unit: 'curtidas recebidas',
    tier: 'ouro',
  },
  {
    key: 'curator',
    title: 'Curador',
    description: 'Repostou 10 ou mais publicações inspiradoras para seu público',
    icon: '🔄',
    category: 'posts',
    target: 10,
    unit: 'reposts feitos',
    tier: 'prata',
  },
  {
    key: 'gold_supporter',
    title: 'Apoiador Ouro',
    description: 'Apoiou a rede doando ou enviando gorjetas 10 ou mais vezes',
    icon: '🥇',
    category: 'monetization',
    target: 10,
    unit: 'apoios/gorjetas enviadas',
    tier: 'ouro',
  },
  {
    key: 'live_streamer',
    title: 'Ao Vivo',
    description: 'Configurou canal de transmissão oficial (Twitch, Kick ou YouTube)',
    icon: '📡',
    category: 'stream',
    target: 1,
    unit: 'canal',
    tier: 'prata',
  },
  {
    key: 'community_founder',
    title: 'Fundador de Comunidade',
    description: 'Fundou e lidera uma comunidade no Ctlabs Social',
    icon: '🏰',
    category: 'community',
    target: 1,
    unit: 'comunidade',
    tier: 'ouro',
  },
  {
    key: 'mentor',
    title: 'Mentor',
    description: 'Escreveu e publicou pelo menos um artigo detalhado com título',
    icon: '📖',
    category: 'media',
    target: 1,
    unit: 'artigo',
    tier: 'bronze',
  },
  {
    key: 'official_voice',
    title: 'Voz Oficial',
    description: 'Publicou pelo menos uma postagem com áudio gravado ou carregado',
    icon: '🎙️',
    category: 'media',
    target: 1,
    unit: 'áudio',
    tier: 'bronze',
  },
  {
    key: 'first_tip',
    title: 'Primeira Gorjeta',
    description: 'Recebeu pelo menos 1 apoio/gorjeta financeira na plataforma',
    icon: '☕',
    category: 'monetization',
    target: 1,
    unit: 'gorjeta',
    tier: 'bronze',
  },
  {
    key: 'first_subscriber',
    title: 'Primeiro Assinante',
    description: 'Conquistou o primeiro assinante do seu plano no perfil',
    icon: '💎',
    category: 'monetization',
    target: 1,
    unit: 'assinante',
    tier: 'prata',
  },
  {
    key: 'seller',
    title: 'Primeira Venda',
    description: 'Vendeu pelo menos 1 post pago ou pacote de publicações',
    icon: '🛍️',
    category: 'monetization',
    target: 1,
    unit: 'venda',
    tier: 'prata',
  },
  {
    key: 'organizer',
    title: 'Organizador',
    description: 'Criou pelo menos 1 evento ou transmissão agendada na comunidade',
    icon: '📅',
    category: 'community',
    target: 1,
    unit: 'evento',
    tier: 'prata',
  },
  {
    key: 'group_host',
    title: 'Host de Grupo',
    description: 'É o líder ou criador de pelo menos um grupo de chat na rede',
    icon: '💬',
    category: 'community',
    target: 1,
    unit: 'grupo',
    tier: 'bronze',
  },
  {
    key: 'multiformat',
    title: 'Multiformato',
    description:
      'Publicou conteúdos em 3 ou mais formatos diferentes (texto, imagem, áudio ou artigo)',
    icon: '🎨',
    category: 'posts',
    target: 3,
    unit: 'formatos',
    tier: 'bronze',
  },
  {
    key: 'popular_post',
    title: 'Populares',
    description: 'Teve pelo menos 1 publicação de alto impacto com 50 ou mais curtidas',
    icon: '🚀',
    category: 'posts',
    target: 50,
    unit: 'curtidas no topo',
    tier: 'ouro',
  },
  {
    key: 'patron',
    title: 'Apoiador & Padrinho',
    description: 'Apoiou criadores ou construiu uma base com 5 ou mais apoiadores/gorjetas',
    icon: '💖',
    category: 'monetization',
    target: 5,
    unit: 'apoiadores ou gorjetas',
    tier: 'ouro',
  },
]

export interface CreatorRawMetrics {
  postsCount: number
  followersCount: number
  hasLiveConfigured: boolean
  communityOwnerCount: number
  articlesCount: number
  audioPostsCount: number
  tipsReceivedCount: number
  subscribersCount: number
  salesCount: number
  eventsCreatedCount: number
  groupsOwnedCount: number
  formatsCount: number
  maxLikesOnSinglePost: number
  supportersCount: number
  streakDays: number
  commentsMadeCount: number
  tipsSentCount: number
  communityMembershipsCount: number
  repostsMadeCount: number
  feedEngagementTotal: number
  totalLikesReceived: number
}

/**
 * Coleta métricas reais do usuário e calcula o progresso e status de cada badge de criador.
 * Sincroniza opcionalmente com a coleção creator_badges se for o usuário logado ou público.
 */
export const calculateCreatorBadges = async (
  userId: string,
  providedUser?: User | null,
): Promise<{
  statuses: CreatorBadgeStatus[]
  unlockedCount: number
  totalCount: number
  metrics: CreatorRawMetrics
}> => {
  if (!userId) {
    return {
      statuses: CREATOR_BADGE_DEFINITIONS.map((def) => ({
        ...def,
        unlocked: false,
        current: 0,
        progressPercent: 0,
      })),
      unlockedCount: 0,
      totalCount: CREATOR_BADGE_DEFINITIONS.length,
      metrics: {
        postsCount: 0,
        followersCount: 0,
        hasLiveConfigured: false,
        communityOwnerCount: 0,
        articlesCount: 0,
        audioPostsCount: 0,
        tipsReceivedCount: 0,
        subscribersCount: 0,
        salesCount: 0,
        eventsCreatedCount: 0,
        groupsOwnedCount: 0,
        formatsCount: 0,
        maxLikesOnSinglePost: 0,
        supportersCount: 0,
        streakDays: 0,
        commentsMadeCount: 0,
        tipsSentCount: 0,
        communityMembershipsCount: 0,
        repostsMadeCount: 0,
        feedEngagementTotal: 0,
        totalLikesReceived: 0,
      },
    }
  }

  try {
    // 1. Carregar dados reais em paralelo
    const [
      userRecord,
      postsList,
      followersRes,
      communitiesList,
      existingSavedBadges,
      tipsList,
      subsList,
      eventsList,
      groupsList,
      commentsList,
      tipsSentList,
      commMembershipsList,
    ] = await Promise.all([
      providedUser ? Promise.resolve(providedUser) : pb.collection('users').getOne<User>(userId),
      pb.collection('posts').getList(1, 100, {
        filter: `author='${userId}'`,
        fields:
          'id,title,content,image,video,gif_url,audio,poll_question,repost_of,likes_count,comments_count,reposts_count,is_paid,created',
      }),
      pb.collection('follows').getList(1, 1, {
        filter: `following='${userId}'`,
      }),
      pb.collection('communities').getList(1, 10, {
        filter: `owner='${userId}'`,
        fields: 'id,name',
      }),
      pb
        .collection('creator_badges')
        .getFullList<CreatorBadgeRecord>({
          filter: `user='${userId}'`,
        })
        .catch(() => [] as CreatorBadgeRecord[]),
      pb
        .collection('tips')
        .getFullList({
          filter: `creator='${userId}'`,
          fields: 'id,sender,amount_cents',
        })
        .catch(() => []),
      pb
        .collection('subscriptions')
        .getFullList({
          filter: `creator='${userId}' && active=true`,
          fields: 'id,user',
        })
        .catch(() => []),
      pb
        .collection('events')
        .getList(1, 1, {
          filter: `creator='${userId}'`,
        })
        .catch(() => ({ totalItems: 0 })),
      pb
        .collection('groups')
        .getList(1, 1, {
          filter: `owner='${userId}'`,
        })
        .catch(() => ({ totalItems: 0 })),
      pb
        .collection('comments')
        .getList(1, 100, {
          filter: `author='${userId}'`,
          fields: 'id',
        })
        .catch(() => ({ totalItems: 0 })),
      pb
        .collection('tips')
        .getList(1, 100, {
          filter: `sender='${userId}'`,
          fields: 'id,creator',
        })
        .catch(() => ({ totalItems: 0 })),
      pb
        .collection('community_members')
        .getList(1, 100, {
          filter: `user='${userId}'`,
          fields: 'id,community',
        })
        .catch(() => ({ totalItems: 0 })),
    ])

    const postsCount = postsList.totalItems
    const followersCount = followersRes.totalItems
    const hasLiveConfigured = Boolean(
      userRecord.stream_url || (userRecord.stream_platform && userRecord.username),
    )
    const communityOwnerCount = communitiesList.totalItems
    const articlesCount = postsList.items.filter((p) => Boolean(p.title && p.title.trim())).length
    const audioPostsCount = postsList.items.filter((p) => Boolean(p.audio)).length
    const tipsReceivedCount = tipsList.length
    const subscribersCount = subsList.length
    const eventsCreatedCount = eventsList.totalItems || 0
    const groupsOwnedCount = groupsList.totalItems || 0

    // Formatos diferentes identificados, reposts e engajamento total
    const detectedFormats = new Set<string>()
    let maxLikes = 0
    let paidPostsCount = 0
    let repostsMadeCount = 0
    let feedEngagementTotal = 0
    let totalLikesReceived = 0

    // Cálculo do streak de publicação diária
    const postDaysSet = new Set<string>()

    for (const p of postsList.items) {
      if (p.audio) detectedFormats.add('audio')
      if (p.image) detectedFormats.add('image')
      if (p.video) detectedFormats.add('video')
      if (p.gif_url) detectedFormats.add('gif')
      if (p.poll_question) detectedFormats.add('poll')
      if (p.title && p.title.trim()) detectedFormats.add('article')
      if (p.content && !p.audio && !p.image && !p.video && !p.poll_question)
        detectedFormats.add('text')
      const likes = p.likes_count || 0
      totalLikesReceived += likes
      if (likes > maxLikes) {
        maxLikes = likes
      }
      if (p.is_paid) {
        paidPostsCount++
      }
      if (p.repost_of) {
        repostsMadeCount++
      }
      feedEngagementTotal += (p.likes_count || 0) + (p.comments_count || 0) + (p.reposts_count || 0)

      if (p.created) {
        const dayStr = p.created.slice(0, 10)
        postDaysSet.add(dayStr)
      }
    }
    const formatsCount = detectedFormats.size

    // Calcular dias consecutivos no streak
    let streakDays = 0
    if (postDaysSet.size > 0) {
      const sortedDays = Array.from(postDaysSet).sort().reverse()
      // Se postou hoje ou ontem, conta a cadeia
      const today = new Date().toISOString().slice(0, 10)
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)

      if (sortedDays.includes(today) || sortedDays.includes(yesterday)) {
        let currentRef = sortedDays.includes(today) ? new Date() : new Date(Date.now() - 86400000)
        streakDays = 0
        while (true) {
          const checkStr = currentRef.toISOString().slice(0, 10)
          if (postDaysSet.has(checkStr)) {
            streakDays++
            currentRef = new Date(currentRef.getTime() - 86400000)
          } else {
            break
          }
        }
      } else {
        streakDays = 0
      }
    }

    const commentsMadeCount = commentsList.totalItems || 0
    const tipsSentCount = tipsSentList.totalItems || 0
    const communityMembershipsCount = commMembershipsList.totalItems || 0

    // Vendas e apoiadores
    const supportersSet = new Set<string>()
    for (const t of tipsList) {
      if (t.sender) supportersSet.add(t.sender)
    }
    for (const s of subsList) {
      if (s.user) supportersSet.add(s.user)
    }

    // Carregar vendas de posts do autor se houver posts pagos
    let salesCount = 0
    if (paidPostsCount > 0) {
      try {
        const postIds = postsList.items.filter((p) => p.is_paid).map((p) => p.id)
        if (postIds.length > 0) {
          const purchases = await pb.collection('post_purchases').getFullList({
            fields: 'id,post,buyer',
          })
          const mySales = purchases.filter((pc) => postIds.includes(pc.post))
          salesCount += mySales.length
          for (const s of mySales) {
            if (s.buyer) supportersSet.add(s.buyer)
          }
        }
      } catch {
        /* ignore */
      }
    }

    const supportersCount = supportersSet.size

    const metrics: CreatorRawMetrics = {
      postsCount,
      followersCount,
      hasLiveConfigured,
      communityOwnerCount,
      articlesCount,
      audioPostsCount,
      tipsReceivedCount,
      subscribersCount,
      salesCount,
      eventsCreatedCount,
      groupsOwnedCount,
      formatsCount,
      maxLikesOnSinglePost: maxLikes,
      supportersCount: supportersCount + tipsSentCount,
      streakDays,
      commentsMadeCount,
      tipsSentCount,
      communityMembershipsCount,
      repostsMadeCount,
      feedEngagementTotal,
      totalLikesReceived,
    }

    const savedMap = new Map<CreatorBadgeKey, CreatorBadgeRecord>()
    for (const rec of existingSavedBadges) {
      savedMap.set(rec.badge_key, rec)
    }

    // 2. Determinar status de cada badge
    const statuses: CreatorBadgeStatus[] = CREATOR_BADGE_DEFINITIONS.map((def) => {
      let current = 0
      switch (def.key) {
        case 'first_post':
        case 'active_creator':
        case 'veteran_creator':
          current = postsCount
          break
        case 'rising_star':
        case 'community_icon':
          current = followersCount
          break
        case 'live_streamer':
          current = hasLiveConfigured ? 1 : 0
          break
        case 'community_founder':
          current = communityOwnerCount
          break
        case 'mentor':
          current = articlesCount
          break
        case 'official_voice':
          current = audioPostsCount
          break
        case 'first_tip':
          current = tipsReceivedCount
          break
        case 'first_subscriber':
          current = subscribersCount
          break
        case 'seller':
          current = salesCount
          break
        case 'organizer':
          current = eventsCreatedCount
          break
        case 'group_host':
          current = groupsOwnedCount
          break
        case 'multiformat':
          current = formatsCount
          break
        case 'popular_post':
          current = maxLikes
          break
        case 'patron':
          current = supportersCount + tipsSentCount
          break
        case 'streak_master':
          current = streakDays
          break
        case 'commentator':
          current = commentsMadeCount
          break
        case 'collector':
          current = formatsCount
          break
        case 'faithful_community':
          current = communityMembershipsCount
          break
        case 'reposter':
          current = repostsMadeCount
          break
        case 'influencer':
          current = feedEngagementTotal
          break
        case 'popular_social':
          current = maxLikes
          break
        case 'loyal_converser':
          current = commentsMadeCount
          break
        case 'warm_welcome':
          current = followersCount
          break
        case 'community_heart':
          current = totalLikesReceived
          break
        case 'curator':
          current = repostsMadeCount
          break
        case 'gold_supporter':
          current = tipsSentCount
          break
      }

      const unlocked = current >= def.target
      const progressPercent = Math.min(100, Math.round((current / def.target) * 100))
      const saved = savedMap.get(def.key)

      return {
        ...def,
        unlocked,
        current,
        progressPercent,
        unlockedAt: saved?.unlocked_at || (unlocked ? saved?.created : undefined),
      }
    })

    // 3. Sincronizar no banco para persistência quando logado
    const currentAuthId = pb.authStore.record?.id
    if (currentAuthId && currentAuthId === userId) {
      for (const st of statuses) {
        if (st.unlocked && !savedMap.has(st.key)) {
          try {
            await pb.collection('creator_badges').create({
              user: userId,
              badge_key: st.key,
              unlocked_at: new Date().toISOString(),
            })
          } catch {
            // Ignora se já existir por constraint única
          }
        }
      }
    }

    const unlockedCount = statuses.filter((s) => s.unlocked).length

    return {
      statuses,
      unlockedCount,
      totalCount: statuses.length,
      metrics,
    }
  } catch (err) {
    console.error('Erro ao calcular badges de criador:', err)
    return {
      statuses: CREATOR_BADGE_DEFINITIONS.map((def) => ({
        ...def,
        unlocked: false,
        current: 0,
        progressPercent: 0,
      })),
      unlockedCount: 0,
      totalCount: CREATOR_BADGE_DEFINITIONS.length,
      metrics: {
        postsCount: 0,
        followersCount: 0,
        hasLiveConfigured: false,
        communityOwnerCount: 0,
        articlesCount: 0,
        audioPostsCount: 0,
        tipsReceivedCount: 0,
        subscribersCount: 0,
        salesCount: 0,
        eventsCreatedCount: 0,
        groupsOwnedCount: 0,
        formatsCount: 0,
        maxLikesOnSinglePost: 0,
        supportersCount: 0,
        streakDays: 0,
        commentsMadeCount: 0,
        tipsSentCount: 0,
        communityMembershipsCount: 0,
        repostsMadeCount: 0,
        totalLikesReceived: 0,
        feedEngagementTotal: 0,
      },
    }
  }
}
