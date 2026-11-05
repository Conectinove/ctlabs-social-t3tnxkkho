import pb from '@/lib/pocketbase/client'
import { Post, Like, Comment } from '@/types'

export const getPosts = async (options?: {
  filter?: string
  sort?: string
  page?: number
  perPage?: number
}) => {
  const result = await pb
    .collection('posts')
    .getList<Post>(options?.page || 1, options?.perPage || 30, {
      sort: options?.sort || '-created',
      filter: options?.filter || '',
      expand: 'author,community',
    })
  return result.items
}

export const createPost = async (data: {
  content: string
  image?: File | null
  community?: string
  is_live_post?: boolean
  stream_title?: string
  stream_url?: string
  stream_platform?: string
}) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  formData.append('author', currentUserId)
  formData.append('content', data.content)
  if (data.community) formData.append('community', data.community)
  if (data.is_live_post) formData.append('is_live_post', 'true')
  if (data.stream_title) formData.append('stream_title', data.stream_title)
  if (data.stream_url) formData.append('stream_url', data.stream_url)
  if (data.stream_platform) formData.append('stream_platform', data.stream_platform)
  if (data.image) formData.append('image', data.image)

  return await pb.collection('posts').create<Post>(formData, {
    expand: 'author,community',
  })
}

export const toggleLike = async (postId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  try {
    const existing = await pb
      .collection('likes')
      .getFirstListItem<Like>(`post='${postId}' && user='${currentUserId}'`)
    await pb.collection('likes').delete(existing.id)

    // Decrementar likes_count no post
    try {
      const p = await pb.collection('posts').getOne<Post>(postId)
      const count = Math.max(0, (p.likes_count || 1) - 1)
      await pb.collection('posts').update(postId, { likes_count: count })
    } catch {
      /* intentionally ignored */
    }

    return { liked: false }
  } catch (_) {
    // Criar like
    await pb.collection('likes').create({
      post: postId,
      user: currentUserId,
    })

    // Incrementar likes_count no post e gerar notificação
    try {
      const p = await pb.collection('posts').getOne<Post>(postId)
      const count = (p.likes_count || 0) + 1
      await pb.collection('posts').update(postId, { likes_count: count })

      if (p.author !== currentUserId) {
        await pb.collection('notifications').create({
          user: p.author,
          actor: currentUserId,
          type: 'like',
          post: postId,
          read: false,
        })
      }
    } catch {
      /* intentionally ignored */
    }

    return { liked: true }
  }
}

export const checkIsLiked = async (postId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb.collection('likes').getFirstListItem(`post='${postId}' && user='${currentUserId}'`)
    return true
  } catch (_) {
    return false
  }
}

export const getComments = async (postId: string) => {
  const result = await pb.collection('comments').getList<Comment>(1, 50, {
    filter: `post='${postId}'`,
    sort: 'created',
    expand: 'author',
  })
  return result.items
}

export const addComment = async (postId: string, content: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const comment = await pb.collection('comments').create<Comment>(
    {
      post: postId,
      author: currentUserId,
      content,
    },
    {
      expand: 'author',
    },
  )

  try {
    const p = await pb.collection('posts').getOne<Post>(postId)
    const count = (p.comments_count || 0) + 1
    await pb.collection('posts').update(postId, { comments_count: count })

    if (p.author !== currentUserId) {
      await pb.collection('notifications').create({
        user: p.author,
        actor: currentUserId,
        type: 'comment',
        post: postId,
        read: false,
      })
    }
  } catch {
    /* intentionally ignored */
  }

  return comment
}

export const sharePost = async (postId: string) => {
  try {
    const p = await pb.collection('posts').getOne<Post>(postId)
    const count = (p.shares_count || 0) + 1
    await pb.collection('posts').update(postId, { shares_count: count })
    return count
  } catch (_) {
    return 0
  }
}
