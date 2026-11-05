import pb from '@/lib/pocketbase/client'
import { User, Community, Post } from '@/types'
import { getMyBlockRelationshipIds } from '@/services/blocks'
import { getFollowingIds } from '@/services/users'

export interface CreatorSuggestion {
  user: User
  reason: string
  score: number
  hasLive: boolean
  hasCommunity: boolean
  hasRecentPosts: boolean
}

/**
 * Retorna sugestões inteligentes de criadores para o RightRail ("Quem Seguir"):
 * - Exclui o próprio usuário
 * - Exclui usuários que o usuário atual já segue
 * - Exclui usuários bloqueados por ele ou que o bloquearam (bloqueio mútuo)
 * - Prioriza:
 *   1. Canal de live configurado (Twitch, Kick, YouTube) ou transmissões ativas
 *   2. Dono de comunidade ou grupo
 *   3. Posts recentes (atividade recente na plataforma)
 *   4. Contagem de seguidores e engajamento geral
 * - Fornece um motivo amigável em pt-BR (ex.: "Canal de live configurado", "Lidera comunidade", "Ativo esta semana")
 */
export const getSmartCreatorSuggestions = async (
  currentUserId?: string,
  limit: number = 4,
): Promise<CreatorSuggestion[]> => {
  try {
    // 1. Coletar IDs a ignorar (seguidos e bloqueados)
    let followingSet = new Set<string>()
    let blockedSet = new Set<string>()

    if (currentUserId) {
      const [followingIds, blockRelations] = await Promise.all([
        getFollowingIds(currentUserId),
        getMyBlockRelationshipIds(currentUserId),
      ])
      followingSet = new Set(followingIds)
      blockedSet = new Set(blockRelations.allHiddenUserIds)
    }

    // 2. Buscar candidatos (usuários não privados ou ativos)
    const baseFilter = currentUserId ? `id!='${currentUserId}'` : ''
    const candidateUsers = await pb.collection('users').getList<User>(1, 40, {
      filter: baseFilter,
      sort: '-created',
    })

    // Filtrar quem já segue ou quem está bloqueado
    const eligibleUsers = candidateUsers.items.filter((u) => {
      if (currentUserId && u.id === currentUserId) return false
      if (followingSet.has(u.id)) return false
      if (blockedSet.has(u.id)) return false
      return true
    })

    if (!eligibleUsers.length) return []

    // 3. Buscar comunidades e posts recentes em lote para enriquecer o score
    const eligibleIds = eligibleUsers.map((u) => u.id)
    const [communitiesRes, recentPostsRes, followsCountsRes] = await Promise.all([
      pb
        .collection('communities')
        .getList<Community>(1, 50, {
          fields: 'id,owner,name',
        })
        .catch(() => ({ items: [] as Community[], totalItems: 0 })),
      pb
        .collection('posts')
        .getList<Post>(1, 100, {
          sort: '-created',
          fields: 'id,author,created',
        })
        .catch(() => ({ items: [] as Post[], totalItems: 0 })),
      pb
        .collection('follows')
        .getList(1, 200, {
          fields: 'following',
        })
        .catch(() => ({ items: [] as { following: string }[], totalItems: 0 })),
    ])

    // Mapa de comunidades por criador
    const creatorCommunitiesMap = new Map<string, string>()
    for (const comm of communitiesRes.items) {
      if (comm.owner) {
        creatorCommunitiesMap.set(comm.owner, comm.name)
      }
    }

    // Mapa de posts recentes por autor (últimos 14 dias)
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
    const authorRecentPostsCount = new Map<string, number>()
    for (const p of recentPostsRes.items) {
      if (p.created >= twoWeeksAgo) {
        authorRecentPostsCount.set(p.author, (authorRecentPostsCount.get(p.author) || 0) + 1)
      }
    }

    // Mapa de seguidores acumulados
    const followerCountMap = new Map<string, number>()
    for (const f of followsCountsRes.items) {
      if (f.following) {
        followerCountMap.set(f.following, (followerCountMap.get(f.following) || 0) + 1)
      }
    }

    // 4. Calcular pontuação e razão de sugestão
    const scoredSuggestions: CreatorSuggestion[] = eligibleUsers.map((u) => {
      let score = 0
      const reasons: string[] = []

      // A) Canal de live configurado / status de live (+60 pts)
      const hasLiveConfig = Boolean(u.stream_url || (u.stream_platform && u.username))
      if (u.is_live) {
        score += 80
        reasons.push('Ao vivo agora')
      } else if (hasLiveConfig) {
        score += 50
        const platformLabel = u.stream_platform ? u.stream_platform.toUpperCase() : 'Live'
        reasons.push(`Canal ${platformLabel} configurado`)
      }

      // B) Dono de comunidade (+40 pts)
      const commName = creatorCommunitiesMap.get(u.id)
      const hasCommunity = Boolean(commName)
      if (hasCommunity) {
        score += 40
        reasons.push(`Criador de ${commName}`)
      }

      // C) Ativo com posts recentes (+30 pts)
      const recentCount = authorRecentPostsCount.get(u.id) || 0
      const hasRecentPosts = recentCount > 0
      if (hasRecentPosts) {
        score += 30 + Math.min(recentCount * 5, 20)
        reasons.push('Ativo nesta semana')
      }

      // D) Assinante VIP / Premium (+15 pts)
      if (u.is_premium) {
        score += 15
        if (!reasons.length) reasons.push('Criador VIP')
      }

      // E) Número de seguidores (+2 pts por seguidor até 30 pts)
      const followers = followerCountMap.get(u.id) || 0
      score += Math.min(followers * 3, 30)
      if (followers >= 3 && !reasons.length) {
        reasons.push(`${followers} seguidores`)
      }

      // Fallback de motivo
      const reason = reasons[0] || 'Novo no Ctlabs Social'

      return {
        user: u,
        reason,
        score,
        hasLive: hasLiveConfig || Boolean(u.is_live),
        hasCommunity,
        hasRecentPosts,
      }
    })

    // Ordenar decrescente pelo score
    scoredSuggestions.sort((a, b) => b.score - a.score)

    return scoredSuggestions.slice(0, limit)
  } catch (err) {
    console.error('Erro ao gerar sugestões inteligentes:', err)
    return []
  }
}
