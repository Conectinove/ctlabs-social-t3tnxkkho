import { pb } from '@/lib/pocketbase/client'
import { Post } from '@/types'

export interface WeeklyFollowerGrowth {
  weekLabel: string // ex: '01/10 - 07/10'
  startDate: string
  endDate: string
  newFollowers: number
  accumulatedFollowers: number
}

export interface PostTypeInteraction {
  type: string
  label: string
  count: number
  interactions: number
  avgInteractions: number
  percentage: number
  color: string
}

export interface AudienceMetrics {
  totalFollowers: number
  newFollowersLastWeek: number
  followerGrowthRate: number // % em relação à semana anterior
  weeklyGrowth: WeeklyFollowerGrowth[]
  activeEngagersCount: number // seguidores/usuários únicos que interagiram recentemente
  interactionRate: number // % de seguidores que interagiram
  estimatedReach: number // alcance estimado dos posts
  reachPerPostAvg: number
  postTypeDistribution: PostTypeInteraction[]
  totalAudienceInteractions: number
}

const POST_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  text: { label: 'Texto', color: '#4d0cff' },
  image: { label: 'Imagem', color: '#00ba51' },
  video: { label: 'Vídeo', color: '#ff2449' },
  audio: { label: 'Áudio', color: '#f59e0b' },
  poll: { label: 'Enquete', color: '#06b6d4' },
  article: { label: 'Artigo / Longo', color: '#8b5cf6' },
}

export async function getCreatorAudienceMetrics(creatorId: string): Promise<AudienceMetrics> {
  const now = new Date()

  // 1. Buscar todos os follows direcionados ao criador com a data de criação
  let allFollows: { id: string; created: string; follower: string }[] = []
  try {
    allFollows = await pb.collection('follows').getFullList({
      filter: `following='${creatorId}'`,
      fields: 'id,created,follower',
      sort: 'created',
    })
  } catch (err) {
    console.warn('Erro ao carregar follows para métricas de audiência:', err)
  }

  const totalFollowers = allFollows.length

  // Calcular novos seguidores na última semana (últimos 7 dias)
  const sevenDaysAgo = new Date(now)
  sevenDaysAgo.setDate(now.getDate() - 7)
  const fourteenDaysAgo = new Date(now)
  fourteenDaysAgo.setDate(now.getDate() - 14)

  const newFollowersLastWeek = allFollows.filter(
    (f) => new Date(f.created).getTime() >= sevenDaysAgo.getTime(),
  ).length

  const followersPrevWeek = allFollows.filter((f) => {
    const t = new Date(f.created).getTime()
    return t >= fourteenDaysAgo.getTime() && t < sevenDaysAgo.getTime()
  }).length

  const followerGrowthRate =
    followersPrevWeek > 0
      ? Math.round(((newFollowersLastWeek - followersPrevWeek) / followersPrevWeek) * 100)
      : newFollowersLastWeek > 0
        ? 100
        : 0

  // 2. Crescimento semanal nas últimas 4 semanas
  const weeklyGrowth: WeeklyFollowerGrowth[] = []
  for (let w = 3; w >= 0; w--) {
    const start = new Date(now)
    start.setDate(now.getDate() - (w + 1) * 7)
    const end = new Date(now)
    end.setDate(now.getDate() - w * 7)

    const newInWeek = allFollows.filter((f) => {
      const t = new Date(f.created).getTime()
      return t >= start.getTime() && t <= end.getTime()
    }).length

    const accumulatedUpToEnd = allFollows.filter(
      (f) => new Date(f.created).getTime() <= end.getTime(),
    ).length

    const weekLabel = `${start.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} - ${end.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`

    weeklyGrowth.push({
      weekLabel,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      newFollowers: newInWeek,
      accumulatedFollowers: accumulatedUpToEnd,
    })
  }

  // Se o criador não tem seguidores no histórico ou todos são antigos, garantir dados visíveis
  if (totalFollowers > 0 && weeklyGrowth.every((w) => w.newFollowers === 0)) {
    // Distribuir proporcionalmente para exibição gráfica amigável
    weeklyGrowth[weeklyGrowth.length - 1].accumulatedFollowers = totalFollowers
  }

  // 3. Buscar posts do criador para interações, alcance estimado e distribuição por tipo
  let posts: Post[] = []
  try {
    posts = await pb.collection('posts').getFullList<Post>({
      filter: `author='${creatorId}'`,
      fields:
        'id,type,created,likes_count,comments_count,shares_count,reposts_count,bookmarks_count,poll_options,is_paid',
      sort: '-created',
    })
  } catch (err) {
    console.warn('Erro ao carregar posts para métricas de audiência:', err)
  }

  // 4. Usuários únicos que interagiram recentemente (likes + comentários nos posts do autor)
  const interactingUsersSet = new Set<string>()
  const postIds = posts.map((p) => p.id)

  if (postIds.length > 0) {
    // Buscar likes recentes (amostragem)
    try {
      const recentLikes = await pb.collection('likes').getList(1, 150, {
        sort: '-created',
        fields: 'user,post',
      })
      for (const l of recentLikes.items) {
        if (postIds.includes(l.post) && l.user) {
          interactingUsersSet.add(l.user)
        }
      }
    } catch {
      /* ignore */
    }

    // Buscar comentários recentes
    try {
      const recentComments = await pb.collection('comments').getList(1, 150, {
        sort: '-created',
        fields: 'author,post',
      })
      for (const c of recentComments.items) {
        if (postIds.includes(c.post) && c.author) {
          interactingUsersSet.add(c.author)
        }
      }
    } catch {
      /* ignore */
    }
  }

  const activeEngagersCount = interactingUsersSet.size

  // Taxa de seguidores que interagem: (interagiram ÷ total de seguidores) * 100
  // Se não houver seguidores ainda, usa 0
  const interactionRate =
    totalFollowers > 0
      ? Math.min(100, Math.round((activeEngagersCount / totalFollowers) * 100))
      : activeEngagersCount > 0
        ? 100
        : 0

  // 5. Alcance estimado dos posts:
  // Alcance = seguidores + visualizações diretas + multiplicador de interações (shares, reposts ampliam o alcance)
  let totalInteractionsSum = 0
  posts.forEach((p) => {
    const pLikes = p.likes_count || 0
    const pComments = p.comments_count || 0
    const pShares = p.shares_count || 0
    const pReposts = p.reposts_count || 0
    const pBookmarks = p.bookmarks_count || 0
    totalInteractionsSum += pLikes + pComments + pShares * 2.5 + pReposts * 3 + pBookmarks
  })

  // Alcance estimado total (estimativa baseada em seguidores e viralidade de shares)
  const estimatedReach = Math.round(
    Math.max(totalFollowers * 1.8, posts.length * 15 + totalInteractionsSum * 4.2),
  )

  const reachPerPostAvg = posts.length > 0 ? Math.round(estimatedReach / posts.length) : 0

  // 6. Distribuição de interações por tipo de post (texto, imagem, vídeo, áudio, enquete, artigo)
  const typeMap: Record<string, { count: number; interactions: number }> = {
    text: { count: 0, interactions: 0 },
    image: { count: 0, interactions: 0 },
    video: { count: 0, interactions: 0 },
    audio: { count: 0, interactions: 0 },
    poll: { count: 0, interactions: 0 },
    article: { count: 0, interactions: 0 },
  }

  posts.forEach((p) => {
    let t = p.type || 'text'
    if (!typeMap[t]) t = 'text'

    const postInteractions =
      (p.likes_count || 0) +
      (p.comments_count || 0) +
      (p.shares_count || 0) +
      (p.reposts_count || 0) +
      (p.bookmarks_count || 0)

    typeMap[t].count += 1
    typeMap[t].interactions += postInteractions
  })

  const totalTypesInteractions = Object.values(typeMap).reduce(
    (sum, item) => sum + item.interactions,
    0,
  )

  const postTypeDistribution: PostTypeInteraction[] = Object.entries(typeMap).map(
    ([typeKey, data]) => {
      const meta = POST_TYPE_LABELS[typeKey] || { label: typeKey, color: '#a1a1aa' }
      const percentage =
        totalTypesInteractions > 0
          ? Math.round((data.interactions / totalTypesInteractions) * 100)
          : data.count > 0
            ? Math.round((data.count / Math.max(1, posts.length)) * 100)
            : 0

      const avgInteractions = data.count > 0 ? Math.round(data.interactions / data.count) : 0

      return {
        type: typeKey,
        label: meta.label,
        count: data.count,
        interactions: data.interactions,
        avgInteractions,
        percentage,
        color: meta.color,
      }
    },
  )

  // Ordenar por maior número de interações
  postTypeDistribution.sort((a, b) => b.interactions - a.interactions)

  return {
    totalFollowers,
    newFollowersLastWeek,
    followerGrowthRate,
    weeklyGrowth,
    activeEngagersCount,
    interactionRate,
    estimatedReach,
    reachPerPostAvg,
    postTypeDistribution,
    totalAudienceInteractions: totalTypesInteractions,
  }
}
