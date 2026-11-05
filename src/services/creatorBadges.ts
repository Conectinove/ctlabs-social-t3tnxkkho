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
]

export interface CreatorRawMetrics {
  postsCount: number
  followersCount: number
  hasLiveConfigured: boolean
  communityOwnerCount: number
  articlesCount: number
  audioPostsCount: number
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
      },
    }
  }

  try {
    // 1. Carregar dados reais em paralelo
    const [userRecord, postsList, followersRes, communitiesList, existingSavedBadges] =
      await Promise.all([
        providedUser ? Promise.resolve(providedUser) : pb.collection('users').getOne<User>(userId),
        pb.collection('posts').getList(1, 100, {
          filter: `author='${userId}'`,
          fields: 'id,title,audio,created',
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
      ])

    const postsCount = postsList.totalItems
    const followersCount = followersRes.totalItems
    const hasLiveConfigured = Boolean(
      userRecord.stream_url || (userRecord.stream_platform && userRecord.username),
    )
    const communityOwnerCount = communitiesList.totalItems
    const articlesCount = postsList.items.filter((p) => Boolean(p.title && p.title.trim())).length
    const audioPostsCount = postsList.items.filter((p) => Boolean(p.audio)).length

    const metrics: CreatorRawMetrics = {
      postsCount,
      followersCount,
      hasLiveConfigured,
      communityOwnerCount,
      articlesCount,
      audioPostsCount,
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
      },
    }
  }
}
