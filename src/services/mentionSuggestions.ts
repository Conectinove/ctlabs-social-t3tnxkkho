import pb from '@/lib/pocketbase/client'
import type { User } from '@/types'

type FollowRecord = { follower: string; following: string }

/**
 * Sugestões de menções @: usuários que o usuário atual segue + usuários que o
 * seguem (amigos mútuos primeiro). Fallback para busca por handle/nome quando
 * não há amigos. Retorna no máximo `limit` sugestões.
 */
export async function getMentionSuggestions(
  currentUserId: string,
  query: string,
  limit = 5,
): Promise<User[]> {
  const filterable = (query || '').trim().toLowerCase().replace(/^@/, '')

  let following: FollowRecord[] = []
  let followers: FollowRecord[] = []
  try {
    const [followingRes, followersRes] = await Promise.all([
      pb.collection('follows').getFullList({
        filter: `follower='${currentUserId}'`,
        batch: 1,
        requestKey: null,
      }),
      pb.collection('follows').getFullList({
        filter: `following='${currentUserId}'`,
        batch: 1,
        requestKey: null,
      }),
    ])
    following = followingRes.map((f) => ({
      follower: f.follower as string,
      following: f.following as string,
    }))
    followers = followersRes.map((f) => ({
      follower: f.follower as string,
      following: f.following as string,
    }))
  } catch {
    // sem grafo social — cai direto no fallback de busca
  }

  const followingIds = new Set(following.map((f) => f.following))
  const followerIds = new Set(followers.map((f) => f.follower))
  const friendIds = new Set<string>([...followingIds, ...followerIds])
  friendIds.delete(currentUserId)

  const candidates: User[] = []
  const seen = new Set<string>([currentUserId])

  const matchesQuery = (u: User) =>
    !filterable ||
    (u.username || '').toLowerCase().includes(filterable) ||
    (u.name || '').toLowerCase().includes(filterable)

  // 1. Amigos (seguidos + seguidores), mútuos primeiro
  if (friendIds.size > 0) {
    try {
      const filter = Array.from(friendIds)
        .map((id) => `id='${id}'`)
        .join(' || ')
      const result = await pb.collection('users').getList<User>(1, Math.min(50, friendIds.size), {
        filter,
        sort: 'username',
        requestKey: null,
      })
      const sorted = [...result.items].sort((a, b) => {
        const aMutual = followingIds.has(a.id) && followerIds.has(a.id) ? 1 : 0
        const bMutual = followingIds.has(b.id) && followerIds.has(b.id) ? 1 : 0
        return bMutual - aMutual
      })
      for (const user of sorted) {
        if (seen.has(user.id) || !matchesQuery(user)) continue
        candidates.push(user)
        seen.add(user.id)
        if (candidates.length >= limit) return candidates
      }
    } catch {
      // segue para o fallback
    }
  }

  // 2. Fallback: busca por handle/nome
  try {
    const fallbackFilter = filterable
      ? `username~"${filterable}" || name~"${filterable}"`
      : `id!='${currentUserId}'`
    const result = await pb.collection('users').getList<User>(1, limit * 3, {
      filter: fallbackFilter,
      sort: 'username',
      requestKey: null,
    })
    for (const user of result.items) {
      if (seen.has(user.id) || !matchesQuery(user)) continue
      candidates.push(user)
      seen.add(user.id)
      if (candidates.length >= limit) return candidates
    }
  } catch {
    // silencioso — popover simplesmente não abre
  }

  return candidates
}
