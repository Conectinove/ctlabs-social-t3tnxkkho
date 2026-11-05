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
  /** ids dos autores com quem o usuário interagiu (curtiu/comentou) */
  interactedAuthorIds: string[]
}

/** Peso do engajamento: cada comentário vale 2 curtidas. */
export const COMMENT_WEIGHT = 2
/** Bônus dominante por seguir o autor (posts de quem você segue aparecem antes dos de estranhos). */
const FOLLOW_BOOST = 1000
/** Bônus por o post estar em uma comunidade do usuário. */
const COMMUNITY_BOOST = 35
/** Bônus por já ter interagido com o autor antes. */
const INTERACTION_BOOST = 20
/** Empurrão de recência (apenas no modo só-engajamento). */
const RECENCY_BOOST = 12

const recencyBonus = (post: { created?: string }) => {
  const age = Date.now() - new Date(post.created || 0).getTime()
  const hours = Math.max(0, age / 3600000)
  return RECENCY_BOOST / (1 + hours / 24)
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
  if (!userId) return { followingIds: [], joinedCommunityIds: [], interactedAuthorIds: [] }
  const [follows, memberships, interactions] = await Promise.all([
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
  ])
  return {
    followingIds: follows,
    joinedCommunityIds: memberships,
    interactedAuthorIds: interactions,
  }
}

/** Pontuação bruta de um post dado o contexto. */
export const scorePost = (
  post: {
    author?: string
    community?: string
    likes_count?: number
    comments_count?: number
    created?: string
  },
  context: RecommendationContext,
) => {
  const engagement = (post.likes_count || 0) + (post.comments_count || 0) * COMMENT_WEIGHT
  const hasHistory =
    context.followingIds.length > 0 ||
    context.joinedCommunityIds.length > 0 ||
    context.interactedAuthorIds.length > 0
  if (!hasHistory) return engagement + recencyBonus(post)

  let affinity = 0
  if (post.author && context.followingIds.includes(post.author)) affinity += FOLLOW_BOOST
  if (post.community && context.joinedCommunityIds.includes(post.community))
    affinity += COMMUNITY_BOOST
  if (post.author && context.interactedAuthorIds.includes(post.author))
    affinity += INTERACTION_BOOST
  return engagement + affinity
}

/**
 * Reordena posts pela pontuação de recomendação (empate ⇒ mais recente primeiro,
 * para que a lista nunca perca a referência de novidade).
 */
export const rankPosts = <T extends { author?: string; community?: string; created?: string }>(
  posts: T[],
  context: RecommendationContext,
) => {
  const scored = posts.map((post) => ({
    post,
    score: scorePost(post, context),
    created: new Date(post.created || 0).getTime(),
  }))
  scored.sort((a, b) => b.score - a.score || b.created - a.created)
  return scored.map((s) => s.post)
}
