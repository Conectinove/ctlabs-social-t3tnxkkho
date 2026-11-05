import pb from '@/lib/pocketbase/client'
import { SavedPost, HiddenPost, SupportTicket, Post } from '@/types'

/** Salva/favorita um post */
export async function savePost(postId: string): Promise<SavedPost> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')
  return await pb.collection('saved_posts').create<SavedPost>({
    user: userId,
    post: postId,
  })
}

/** Remove dos salvos */
export async function unsavePost(postId: string): Promise<void> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')
  const record = await pb
    .collection('saved_posts')
    .getFirstListItem<SavedPost>(`user='${userId}' && post='${postId}'`)
  if (record) {
    await pb.collection('saved_posts').delete(record.id)
  }
}

/** Verifica se um post está salvo */
export async function checkIsPostSaved(postId: string): Promise<boolean> {
  const userId = pb.authStore.record?.id
  if (!userId) return false
  try {
    await pb.collection('saved_posts').getFirstListItem(`user='${userId}' && post='${postId}'`)
    return true
  } catch {
    return false
  }
}

/** Lista todos os posts salvos pelo usuário logado */
export async function getSavedPosts(): Promise<Post[]> {
  const userId = pb.authStore.record?.id
  if (!userId) return []
  try {
    const list = await pb.collection('saved_posts').getFullList<SavedPost>({
      filter: `user='${userId}'`,
      sort: '-created',
      expand: 'post,post.author,post.community',
    })
    return list.map((item) => item.expand?.post).filter((post): post is Post => Boolean(post))
  } catch {
    return []
  }
}

/** Oculta um post do feed/perfil do usuário */
export async function hidePost(postId: string): Promise<HiddenPost> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')
  return await pb.collection('hidden_posts').create<HiddenPost>({
    user: userId,
    post: postId,
  })
}

/** Desoculta um post */
export async function unhidePost(postId: string): Promise<void> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')
  const record = await pb
    .collection('hidden_posts')
    .getFirstListItem<HiddenPost>(`user='${userId}' && post='${postId}'`)
  if (record) {
    await pb.collection('hidden_posts').delete(record.id)
  }
}

/** Lista ids de posts ocultados pelo usuário logado */
export async function getHiddenPostIds(): Promise<string[]> {
  const userId = pb.authStore.record?.id
  if (!userId) return []
  try {
    const list = await pb.collection('hidden_posts').getFullList<HiddenPost>({
      filter: `user='${userId}'`,
      fields: 'post',
    })
    return list.map((item) => item.post)
  } catch {
    return []
  }
}

/** Lista todos os posts ocultados com dados do post */
export async function getHiddenPosts(): Promise<Post[]> {
  const userId = pb.authStore.record?.id
  if (!userId) return []
  try {
    const list = await pb.collection('hidden_posts').getFullList<HiddenPost>({
      filter: `user='${userId}'`,
      sort: '-created',
      expand: 'post,post.author',
    })
    return list.map((item) => item.expand?.post).filter((post): post is Post => Boolean(post))
  } catch {
    return []
  }
}

/** Registra ticket de suporte simples no banco */
export async function createSupportTicket(
  subject: string,
  message: string,
): Promise<SupportTicket> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Não autenticado')
  return await pb.collection('support_tickets').create<SupportTicket>({
    user: userId,
    subject,
    message,
    status: 'aberto',
  })
}

/** Lista tickets do usuário */
export async function getMySupportTickets(): Promise<SupportTicket[]> {
  const userId = pb.authStore.record?.id
  if (!userId) return []
  try {
    return await pb.collection('support_tickets').getFullList<SupportTicket>({
      filter: `user='${userId}'`,
      sort: '-created',
    })
  } catch {
    return []
  }
}
