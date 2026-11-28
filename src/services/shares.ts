import { pb } from '@/lib/pocketbase/client'
import type { Post } from '@/types'

/**
 * Registra um compartilhamento de post:
 * 1. cria um registro em share_event (coleção usada pelos relatórios de engajamento)
 * 2. incrementa shares_count no post
 * 3. notifica o autor do post original (tipo 'share')
 * Retorna o novo total de compartilhamentos.
 */
export async function registerShare(
  post: Pick<Post, 'id' | 'author' | 'shares_count'>,
  channel: string,
): Promise<number> {
  const userId = pb.authStore.model?.id
  if (!userId) throw new Error('Usuário não autenticado')

  // 1. Evento de compartilhamento (analytics — falha não bloqueia a ação)
  try {
    await pb.collection('share_event').create({
      author: userId,
      post: post.id,
      channel,
    })
  } catch {
    // segue sem o evento
  }

  // 2. Contador no post
  const newCount = (post.shares_count || 0) + 1
  try {
    await pb.collection('posts').update(post.id, { shares_count: newCount })
  } catch {
    // segue com a contagem otimista
  }

  // 3. Notificação para o autor (nunca para si mesmo)
  if (post.author && post.author !== userId) {
    try {
      await pb.collection('notifications').create({
        user: post.author,
        actor: userId,
        type: 'share',
        post: post.id,
        read: false,
      })
    } catch {
      // notificação é best-effort
    }
  }

  return newCount
}

/** Extrai @menções válidas (usernames) do conteúdo de um post. */
export function extractMentions(content: string): string[] {
  const matches = content.match(/(?:^|\s)@([a-zA-Z0-9_.]+)/g) || []
  const names = matches.map((m) => m.trim().slice(1).toLowerCase())
  return Array.from(new Set(names))
}

/**
 * Notifica usuários mencionados (tipo 'mention').
 * `alreadyNotified` evita notificar de novo ao editar um post.
 */
export async function notifyMentions(
  content: string,
  postId: string,
  authorId: string,
  alreadyNotified: string[] = [],
): Promise<void> {
  const names = extractMentions(content)
  if (names.length === 0) return

  const notified = new Set(alreadyNotified.map((n) => n.toLowerCase()))
  for (const name of names) {
    if (notified.has(name)) continue
    try {
      const found = await pb.collection('users').getList(1, 1, {
        filter: `username = "${name}"`,
      })
      const target = found.items[0]
      if (!target || target.id === authorId) continue
      await pb.collection('notifications').create({
        user: target.id,
        actor: authorId,
        type: 'mention',
        post: postId,
        read: false,
      })
    } catch {
      // best-effort por menção
    }
  }
}
