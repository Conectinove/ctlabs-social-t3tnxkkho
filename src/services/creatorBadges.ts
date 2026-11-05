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
  },
  {
    key: 'active_creator',
    title: 'Criador Ativo',
    description: 'Publicou 10 ou mais conteúdos na comunidade',
    icon: '🔥',
    category: 'posts',
    target: 10,
    unit: 'posts',
  },
  {
    key: 'veteran_creator',
    title: 'Veterano',
    description: 'Alcançou a marca de 50 publicações no perfil',
    icon: '👑',
    category: 'posts',
    target: 50,
    unit: 'posts',
  },
  {
    key: 'rising_star',
    title: 'Estrela em Ascensão',
    description: 'Conquistou 100 seguidores no Ctlabs Social',
    icon: '⭐',
    category: 'followers',
    target: 100,
    unit: 'seguidores',
  },
  {
    key: 'community_icon',
    title: 'Ícone da Comunidade',
    description: 'Alcançou a marca épica de 1.000 seguidores',
    icon: '🏆',
    category: 'followers',
    target: 1000,
    unit: 'seguidores',
  },
  {
    key: 'live_streamer',
    title: 'Ao Vivo',
    description: 'Configurou canal de transmissão oficial (Twitch, Kick ou YouTube)',
    icon: '📡',
    category: 'stream',
    target: 1,
    unit: 'canal',
  },
  {
    key: 'community_founder',
    title: 'Fundador de Comunidade',
    description: 'Fundou e lidera uma comunidade no Ctlabs Social',
    icon: '🏰',
    category: 'community',
    target: 1,
    unit: 'comunidade',
  },
  {
    key: 'mentor',
    title: 'Mentor',
    description: 'Escreveu e publicou pelo menos um artigo detalhado com título',
    icon: '📖',
    category: 'media',
    target: 1,
    unit: 'artigo',
  },
  {
    key: 'official_voice',
    title: 'Voz Oficial',
    description: 'Publicou pelo menos uma postagem com áudio gravado ou carregado',
    icon: '🎙️',
    category: 'media',
    target: 1,
    unit: 'áudio',
  },
  {
    key: 'first_tip',
    title: 'Primeira Gorjeta',
    description: 'Recebeu pelo menos 1 apoio/gorjeta financeira na plataforma',
    icon: '☕',
    category: 'monetization',
    target: 1,
    unit: 'gorjeta',
  },
  {
    key: 'first_subscriber',
    title: 'Primeiro Assinante',
    description: 'Conquistou o primeiro assinante do seu plano no perfil',
    icon: '💎',
    category: 'monetization',
    target: 1,
    unit: 'assinante',
  },
  {
    key: 'seller',
    title: 'Vendedor',
    description: 'Vendeu pelo menos 1 post pago ou pacote de publicações',
    icon: '🛍️',
    category: 'monetization',
    target: 1,
    unit: 'venda',
  },
  {
    key: 'organizer',
    title: 'Organizador',
    description: 'Criou pelo menos 1 evento ou transmissão agendada na comunidade',
    icon: '📅',
    category: 'community',
    target: 1,
    unit: 'evento',
  },
  {
    key: 'group_host',
    title: 'Host de Grupo',
    description: 'É o líder ou criador de pelo menos um grupo de chat na rede',
    icon: '💬',
    category: 'community',
    target: 1,
    unit: 'grupo',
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
  },
  {
    key: 'popular_post',
    title: 'Populares',
    description: 'Teve pelo menos 1 publicação de alto impacto com 50 ou mais curtidas',
    icon: '🚀',
    category: 'posts',
    target: 50,
    unit: 'curtidas no topo',
  },
  {
    key: 'patron',
    title: 'Madrinha / Padrinho',
    description: 'Construiu uma base com 10 ou mais apoiadores e assinantes ativos',
    icon: '💖',
    category: 'monetization',
    target: 10,
    unit: 'apoiadores',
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
    ] = await Promise.all([
      providedUser ? Promise.resolve(providedUser) : pb.collection('users').getOne<User>(userId),
      pb.collection('posts').getList(1, 100, {
        filter: `author='${userId}'`,
        fields: 'id,title,content,image,audio,likes_count,is_paid,created',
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

    // Formatos diferentes identificados
    const detectedFormats = new Set<string>()
    let maxLikes = 0
    let paidPostsCount = 0

    for (const p of postsList.items) {
      if (p.audio) detectedFormats.add('audio')
      if (p.image) detectedFormats.add('image')
      if (p.title && p.title.trim()) detectedFormats.add('article')
      if (p.content && !p.audio && !p.image) detectedFormats.add('text')
      if (p.likes_count && p.likes_count > maxLikes) {
        maxLikes = p.likes_count
      }
      if (p.is_paid) {
        paidPostsCount++
      }
    }
    const formatsCount = detectedFormats.size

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
      supportersCount,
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
          current = supportersCount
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
      },
    }
  }
}
