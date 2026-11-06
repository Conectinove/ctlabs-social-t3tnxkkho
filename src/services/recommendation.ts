import pb from '@/lib/pocketbase/client'
import { Follow } from '@/types'

/**
 * Sistema de recomendação da aba "Para Você".
 *
 * A pontuação combina:
 *  - engajamento do post (curtidas + comentários × peso) — sempre aplicado;
 *  - afinidade do usuário, quando há histórico: posts de quem ele segue e de
 *    comunidades de que participa ganham prioridade, com leve bônus para
 *    autores com quem o usuário interagiu (curtiu/comentou) recentemente.
 *
 * Sem histórico (usuário novo), a ordenação cai para engajamento, com um
 * empurrão de recência para que conteúdo novo não fique para trás.
 */

export interface RecommendationContext {
  /** ids de quem o usuário segue (vazio ⇒ sem histórico de seguidos) */
  followingIds: string[]
  /** ids das comunidades de que o usuário participa (vazio ⇒ sem histórico) */
  joinedCommunityIds: string[]
  /** ids das autores com quem o usuário interagiu (curtiu/comentou) */
  interactedAuthorIds: string[]
  /** tags/hashtags com que o usuário interagiu */
  interactedTags: string[]
  /** tags/temas silenciados pelo usuário ("Menos disso") */
  mutedTopics?: string[]
}

/** Chave de armazenamento local para preferências de "Menos disso" (tópicos/hashtags silenciados) */
export const MUTED_TOPICS_STORAGE_KEY = 'ctlabs_feed_muted_topics'

export interface MutedTopicEntry {
  topic: string
  expiresAt: number // timestamp
}

export const getMutedTopics = (): string[] => {
  try {
    const raw = localStorage.getItem(MUTED_TOPICS_STORAGE_KEY)
    if (!raw) return []
    const parsed: MutedTopicEntry[] = JSON.parse(raw)
    const now = Date.now()
    const valid = parsed.filter((entry) => entry.expiresAt > now)
    if (valid.length !== parsed.length) {
      localStorage.setItem(MUTED_TOPICS_STORAGE_KEY, JSON.stringify(valid))
    }
    return valid.map((v) => v.topic.toLowerCase())
  } catch {
    return []
  }
}

export const muteTopicFor7Days = (topic: string): void => {
  try {
    const normalized = topic.trim().toLowerCase()
    if (!normalized) return
    const current = getMutedTopics()
    const raw = localStorage.getItem(MUTED_TOPICS_STORAGE_KEY)
    const entries: MutedTopicEntry[] = raw ? JSON.parse(raw) : []
    const filtered = entries.filter((e) => e.topic.toLowerCase() !== normalized)
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 dias
    filtered.push({ topic: normalized, expiresAt })
    localStorage.setItem(MUTED_TOPICS_STORAGE_KEY, JSON.stringify(filtered))
  } catch {
    /* ignore */
  }
}
/** Peso do engajamento: cada comentário vale 2 curtidas. */
export const COMMENT_WEIGHT = 2
/** Bônus dominante por seguir o autor (posts de quem você segue aparecem antes dos de estranhos). */
const FOLLOW_BOOST = 1000
/** Bônus por o post estar em uma comunidade do usuário. */
const COMMUNITY_BOOST = 45
/** Bônus por já ter interagido com o autor antes. */
const INTERACTION_BOOST = 25
/** Bônus por hashtag/tema afim */
const HASHTAG_BOOST = 30
/** Empurrão de recência (apenas no modo só-engajamento). */
const RECENCY_BOOST = 12

/**
 * Cálculo de recência e decaimento:
 * - Últimas 24h ganham boost forte (+40 a +20)
 * - Até 7 dias ganham pontuação moderada
 * - Mais de 7 dias decaem acentuadamente (-50)
 */
export const calculateRecencyModifier = (post: { created?: string }) => {
  const ageMs = Date.now() - new Date(post.created || 0).getTime()
  const hours = Math.max(0, ageMs / 3600000)

  if (hours <= 24) {
    // Boost de recência de últimas 24h: de +40 decaindo até +20
    return 20 + 20 * (1 - hours / 24)
  }

  const days = hours / 24
  if (days <= 7) {
    // Decaimento suave entre 1 e 7 dias
    return Math.max(0, 15 - (days - 1) * 2.5)
  }

  // Mais de 7 dias: penalidade de decaimento para dar espaço a conteúdo fresco
  return -30
}

/** Página de interações do usuário: autor → quantas vezes interagiu. */
export const getInteractedAuthors = async (userId: string) => {
  const counts = new Map<string, number>()
  const bump = (authorId?: string) => {
    if (!authorId) return
    counts.set(authorId, (counts.get(authorId) || 0) + 1)
  }
  try {
    const likes = await pb.collection('likes').getList<{ user: string; post?: string }>(1, 100, {
      filter: `user='${userId}'`,
      expand: 'post.author',
    })
    for (const like of likes.items) {
      bump((like as unknown as { expand?: { post?: { author?: string } } }).expand?.post?.author)
    }
  } catch {
    /* sem likes, segue sem essa parte do histórico */
  }
  try {
    const comments = await pb
      .collection('comments')
      .getList<{ author: string; expand?: { post?: { author?: string } } }>(1, 100, {
        filter: `author='${userId}'`,
        expand: 'post.author',
      })
    for (const comment of comments.items) bump(comment.expand?.post?.author)
  } catch {
    /* sem comentários, segue sem essa parte do histórico */
  }
  return counts
}

/**
 * Monta o contexto de recomendação do usuário: seguidos, comunidades e autores
 * com quem já interagiu. Tudo tolerante a falha — qualquer erro devolve vazio,
 * e o ranking cai para engajamento.
 */
export const getRecommendationContext = async (
  userId?: string | null,
): Promise<RecommendationContext> => {
  if (!userId) {
    return {
      followingIds: [],
      joinedCommunityIds: [],
      interactedAuthorIds: [],
      interactedTags: [],
    }
  }

  const [follows, memberships, interactions, likedPostsList] = await Promise.all([
    pb
      .collection('follows')
      .getFullList<Follow>({ filter: `follower='${userId}'`, fields: 'following' })
      .then((rows) => rows.map((r) => r.following))
      .catch(() => [] as string[]),
    pb
      .collection('community_members')
      .getFullList<{ user: string; community: string }>({
        filter: `user='${userId}'`,
        fields: 'community',
      })
      .then((rows) => rows.map((r) => r.community))
      .catch(() => [] as string[]),
    getInteractedAuthors(userId).then((counts) => Array.from(counts.keys())),
    pb
      .collection('likes')
      .getList<{ post: string }>(1, 25, {
        filter: `user='${userId}'`,
        fields: 'post',
        sort: '-created',
      })
      .catch(() => ({ items: [] })),
  ])

  // Extrair hashtags/temas com que o usuário interagiu via curtidas
  const interactedTagsSet = new Set<string>()
  const likedPostIds = likedPostsList.items.map((l) => l.post).filter(Boolean)
  if (likedPostIds.length > 0) {
    try {
      const posts = await pb.collection('posts').getList(1, 25, {
        filter: likedPostIds.map((id) => `id='${id}'`).join(' || '),
        fields: 'content,category',
      })
      for (const p of posts.items) {
        if (p.content) {
          const tags = p.content.match(/#([\w\u00C0-\u017F]+)/g) || []
          for (const t of tags) interactedTagsSet.add(t.toLowerCase())
        }
        if (p.category) interactedTagsSet.add(`#${p.category.toLowerCase()}`)
      }
    } catch {
      /* ignore */
    }
  }

  return {
    followingIds: follows,
    joinedCommunityIds: memberships,
    interactedAuthorIds: interactions,
    interactedTags: Array.from(interactedTagsSet),
    mutedTopics: getMutedTopics(),
  }
}

/**
 * Identifica a justificativa de recomendação para o card ("Porque você está vendo isso").
 */
export const getRecommendationReason = (
  post: {
    author?: string
    community?: string
    content?: string
    category?: string
    expand?: { community?: { name?: string }; author?: { name?: string; username?: string } }
  },
  context: RecommendationContext,
): string | null => {
  if (post.author && context.followingIds.includes(post.author)) {
    return 'Porque você segue este criador'
  }
  if (post.community && context.joinedCommunityIds.includes(post.community)) {
    const commName = post.expand?.community?.name
    return commName
      ? `Porque você é membro de ${commName}`
      : 'Porque você participa desta comunidade'
  }
  if (context.interactedTags && context.interactedTags.length > 0 && post.content) {
    const postTags = (post.content.match(/#([\w\u00C0-\u017F]+)/g) || []).map((t) =>
      t.toLowerCase(),
    )
    for (const tag of postTags) {
      if (context.interactedTags.includes(tag)) {
        return `Porque você interage com ${tag}`
      }
    }
  }
  if (post.author && context.interactedAuthorIds.includes(post.author)) {
    return 'Porque você já interagiu com publicações deste autor'
  }
  return null
}

/** Pontuação bruta de um post dado o contexto. */
export const scorePost = (
  post: {
    author?: string
    community?: string
    content?: string
    category?: string
    likes_count?: number
    comments_count?: number
    created?: string
  },
  context: RecommendationContext,
) => {
  // Verificar se o post possui hashtag/tópico silenciado ("Menos disso")
  const muted = context.mutedTopics || []
  if (muted.length > 0) {
    const postTags = (post.content?.match(/#([\w\u00C0-\u017F]+)/g) || []).map((t) =>
      t.toLowerCase(),
    )
    if (post.category) postTags.push(`#${post.category.toLowerCase()}`)
    const isMuted = postTags.some((t) => muted.includes(t))
    if (isMuted) {
      return -999999 // Escondido da recomendação
    }
  }

  const engagement = (post.likes_count || 0) + (post.comments_count || 0) * COMMENT_WEIGHT
  const recency = calculateRecencyModifier(post)

  const hasHistory =
    context.followingIds.length > 0 ||
    context.joinedCommunityIds.length > 0 ||
    context.interactedAuthorIds.length > 0 ||
    context.interactedTags.length > 0

  if (!hasHistory) return engagement + recency

  let affinity = 0
  if (post.author && context.followingIds.includes(post.author)) affinity += FOLLOW_BOOST
  if (post.community && context.joinedCommunityIds.includes(post.community))
    affinity += COMMUNITY_BOOST
  if (post.author && context.interactedAuthorIds.includes(post.author))
    affinity += INTERACTION_BOOST

  // Bônus de correspondência de hashtag
  if (context.interactedTags.length > 0 && post.content) {
    const postTags = (post.content.match(/#([\w\u00C0-\u017F]+)/g) || []).map((t) =>
      t.toLowerCase(),
    )
    if (post.category) {
      postTags.push(`#${post.category.toLowerCase()}`)
    }
    let tagMatches = 0
    for (const tag of postTags) {
      if (context.interactedTags.includes(tag)) {
        tagMatches++
      }
    }
    if (tagMatches > 0) {
      affinity += Math.min(90, tagMatches * HASHTAG_BOOST)
    }
  }

  return engagement + affinity + recency
}

/**
 * Reordena posts pela pontuação de recomendação E aplica alternância de autores:
 * Não permite 3 posts consecutivos do mesmo autor para garantir diversidade.
 */
export const rankPosts = <
  T extends { author?: string; community?: string; created?: string; content?: string },
>(
  posts: T[],
  context: RecommendationContext,
) => {
  const scored = posts
    .map((post) => ({
      post,
      score: scorePost(post, context),
      created: new Date(post.created || 0).getTime(),
    }))
    // Filtra os silenciados
    .filter((s) => s.score > -900000)

  scored.sort((a, b) => b.score - a.score || b.created - a.created)

  // Aplicar alternância de autores (não ter 3 posts consecutivos do mesmo autor)
  const remaining = scored.map((s) => s.post)
  const interleaved: T[] = []

  while (remaining.length > 0) {
    const len = interleaved.length
    const lastAuthor = len >= 1 ? interleaved[len - 1].author : null
    const secondLastAuthor = len >= 2 ? interleaved[len - 2].author : null

    // Se os últimos dois posts foram do mesmo autor, procuramos o próximo com autor diferente
    if (lastAuthor && secondLastAuthor && lastAuthor === secondLastAuthor) {
      const diffIdx = remaining.findIndex((p) => p.author !== lastAuthor)
      if (diffIdx !== -1) {
        interleaved.push(remaining.splice(diffIdx, 1)[0])
      } else {
        // Não há outro autor restante, adiciona o que sobrou
        interleaved.push(remaining.shift()!)
      }
    } else {
      interleaved.push(remaining.shift()!)
    }
  }

  return interleaved
}

export interface WeeklyTrendingHashtag {
  tag: string
  count: number
  isWeekly: boolean
}

export interface ContentForYouSuggestion {
  id: string
  postId?: string
  title: string
  snippet: string
  reason: string
  type: 'type_discovery' | 'topic_trend'
  tag?: string
  postType?: string
  authorName?: string
  authorUsername?: string
}

/**
 * Calcula hashtags em alta com contagem semanal (posts criados nos últimos 7 dias)
 */
export const getWeeklyTrendingHashtags = async (): Promise<WeeklyTrendingHashtag[]> => {
  try {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const posts = await pb.collection('posts').getList(1, 100, {
      filter: `created >= "${oneWeekAgo}"`,
      sort: '-created',
      fields: 'id,content,category,created',
    })

    const tagCounts = new Map<string, number>()

    posts.items.forEach((p) => {
      const content = p.content || ''
      const matches = content.match(/#([\w\u00C0-\u017F]+)/g)
      if (matches) {
        matches.forEach((raw) => {
          const clean = raw.replace('#', '').toLowerCase()
          if (clean.length >= 2) {
            tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1)
          }
        })
      }
      if (p.category) {
        const cat = p.category.toLowerCase()
        tagCounts.set(cat, (tagCounts.get(cat) || 0) + 1)
      }
    })

    const result: WeeklyTrendingHashtag[] = Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count, isWeekly: true }))
      .sort((a, b) => b.count - a.count)

    // Se houver poucas tags na última semana, complementa com temas populares padrão
    if (result.length < 5) {
      const defaults = ['streaming', 'games', 'comunidade', 'design', 'vip', 'lives', 'criadores']
      defaults.forEach((def) => {
        if (!tagCounts.has(def)) {
          result.push({ tag: def, count: 1, isWeekly: false })
        }
      })
    }

    return result.slice(0, 10)
  } catch {
    return [
      { tag: 'streaming', count: 5, isWeekly: true },
      { tag: 'games', count: 4, isWeekly: true },
      { tag: 'comunidade', count: 3, isWeekly: true },
      { tag: 'lives', count: 2, isWeekly: true },
      { tag: 'criadores', count: 2, isWeekly: true },
    ]
  }
}

/**
 * Busca sugestões de "Conteúdo para você" com posts de tipos e temas
 * que o usuário ainda NÃO consome ativamente, exibindo o motivo claro.
 */
export const getContentForYouSuggestions = async (
  userId?: string,
): Promise<ContentForYouSuggestion[]> => {
  try {
    const [recentPostsRes, context, trending] = await Promise.all([
      pb.collection('posts').getList(1, 50, {
        sort: '-created',
        expand: 'author,community',
        fields:
          'id,title,content,type,category,author,expand.author.name,expand.author.username,poll_options,created',
      }),
      getRecommendationContext(userId),
      getWeeklyTrendingHashtags(),
    ])

    const posts = recentPostsRes.items
    const userInteractedTags = new Set((context.interactedTags || []).map((t) => t.toLowerCase()))
    const userFollowed = new Set(context.followingIds || [])
    const userInteractedAuthors = new Set(context.interactedAuthorIds || [])

    let consumedTypes = new Set<string>()
    if (userId) {
      try {
        const likes = await pb.collection('likes').getList(1, 30, {
          filter: `user = "${userId}"`,
          expand: 'post',
        })
        likes.items.forEach((l) => {
          if (l.expand?.post?.type) {
            consumedTypes.add(l.expand.post.type)
          }
        })
      } catch {
        // fallback
      }
    }

    const suggestions: ContentForYouSuggestion[] = []

    // 1. Sugestão baseada em tipos que o usuário AINDA NÃO consome
    const candidateTypes: { type: string; label: string; reason: string }[] = [
      {
        type: 'poll',
        label: 'Enquetes',
        reason: 'Você ainda não participou de enquetes interativas',
      },
      {
        type: 'audio',
        label: 'Áudios & Podcasts',
        reason: 'Você ainda não ouviu posts em áudio da comunidade',
      },
      {
        type: 'video',
        label: 'Vídeos',
        reason: 'Descubra clipes e vídeos dos criadores',
      },
    ]

    for (const candidate of candidateTypes) {
      if (!consumedTypes.has(candidate.type)) {
        const match = posts.find((p) => p.type === candidate.type && p.author !== userId)
        if (match) {
          suggestions.push({
            id: `type-${candidate.type}-${match.id}`,
            postId: match.id,
            title:
              match.title ||
              (candidate.type === 'poll' ? 'Enquete da Comunidade' : 'Publicação em destaque'),
            snippet: match.content
              ? match.content.slice(0, 90)
              : 'Participe e interaja com a comunidade!',
            reason: candidate.reason,
            type: 'type_discovery',
            postType: candidate.type,
            authorName: match.expand?.author?.name,
            authorUsername: match.expand?.author?.username,
          })
          break
        }
      }
    }

    // 2. Sugestão baseada em temas/hashtags em alta que o usuário NÃO consome
    const trendingNonConsumed = trending.filter(
      (item) =>
        !userInteractedTags.has(item.tag.toLowerCase()) &&
        !userInteractedTags.has(`#${item.tag.toLowerCase()}`),
    )

    for (const trend of trendingNonConsumed.slice(0, 3)) {
      const postWithTag = posts.find((p) => {
        const text = (p.content || '').toLowerCase()
        const cat = (p.category || '').toLowerCase()
        return text.includes(`#${trend.tag.toLowerCase()}`) || cat === trend.tag.toLowerCase()
      })

      const reasonText = trend.isWeekly
        ? `Em alta nesta semana (${trend.count} ${trend.count === 1 ? 'post' : 'posts'}) em #${trend.tag}`
        : `Novidade em #${trend.tag} para você explorar`

      suggestions.push({
        id: `trend-${trend.tag}-${postWithTag?.id || 'search'}`,
        postId: postWithTag?.id,
        title: postWithTag?.title || `#${trend.tag}`,
        snippet: postWithTag?.content
          ? postWithTag.content.slice(0, 85)
          : `Explore os conteúdos mais recentes sobre #${trend.tag}`,
        reason: reasonText,
        type: 'topic_trend',
        tag: trend.tag,
        authorName: postWithTag?.expand?.author?.name,
        authorUsername: postWithTag?.expand?.author?.username,
      })

      if (suggestions.length >= 4) break
    }

    if (suggestions.length < 2 && posts.length > 0) {
      const popularPost = posts.find(
        (p) =>
          p.author !== userId &&
          !userFollowed.has(p.author) &&
          !userInteractedAuthors.has(p.author),
      )
      if (popularPost) {
        suggestions.push({
          id: `explore-${popularPost.id}`,
          postId: popularPost.id,
          title: popularPost.title || 'Destaque no Ctlabs',
          snippet: popularPost.content
            ? popularPost.content.slice(0, 85)
            : 'Veja o que a comunidade está criando',
          reason: 'Criador em ascensão que você ainda não acompanha',
          type: 'topic_trend',
          authorName: popularPost.expand?.author?.name,
          authorUsername: popularPost.expand?.author?.username,
        })
      }
    }

    return suggestions
  } catch {
    return []
  }
}
