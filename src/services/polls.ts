import { PollVote } from '@/types'
import pb from '@/lib/pocketbase/client'

/** Votos de uma lista de posts, agrupados por post → opção → contagem. */
export const getPollResults = async (
  postIds: string[],
): Promise<Record<string, Record<number, number>>> => {
  const results: Record<string, Record<number, number>> = {}
  if (!postIds.length) return results
  const filter = postIds.map((id) => `post='${id}'`).join(' || ')
  try {
    const all: PollVote[] = []
    for (let page = 1; ; page += 1) {
      const result = await pb.collection('poll_votes').getList<PollVote>(page, 200, { filter })
      all.push(...result.items)
      if (result.items.length < 200) break
    }
    for (const vote of all) {
      results[vote.post] = results[vote.post] || {}
      results[vote.post][vote.option] = (results[vote.post][vote.option] || 0) + 1
    }
  } catch {
    /* sem votos ainda */
  }
  return results
}

/** O voto do usuário em uma enquete (ou null se ainda não votou). */
export const getMyVote = async (postId: string, userId?: string | null) => {
  if (!userId) return null
  try {
    return await pb
      .collection('poll_votes')
      .getFirstListItem<PollVote>(`post='${postId}' && user='${userId}'`)
  } catch {
    return null
  }
}

/** Registra o voto do usuário (um por enquete) e devolve a contagem atualizada do post. */
export const votePoll = async (postId: string, option: number) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  try {
    const existing = await pb
      .collection('poll_votes')
      .getFirstListItem<PollVote>(`post='${postId}' && user='${currentUserId}'`)
    if (existing.option === option) return { changed: false }
    await pb.collection('poll_votes').update<PollVote>(existing.id, { option })
    return { changed: true }
  } catch (_) {
    await pb.collection('poll_votes').create<PollVote>({
      post: postId,
      user: currentUserId,
      option,
    })

    // Notificar o autor do post da enquete sobre o voto (sem revelar a opção escolhida)
    try {
      const post = await pb.collection('posts').getOne(postId, { fields: 'id,author' })
      if (post.author && post.author !== currentUserId) {
        await pb.collection('notifications').create({
          user: post.author,
          actor: currentUserId,
          type: 'poll_vote',
          post: postId,
          read: false,
        })
      }
    } catch {
      /* ignore */
    }

    return { changed: true }
  }
}
