import pb from '@/lib/pocketbase/client'
import { Post, Like, Comment } from '@/types'
import { getMyVote, getPollResults } from '@/services/polls'

export const getPosts = async (options?: {
  filter?: string
  sort?: string
  page?: number
  perPage?: number
  currentUserId?: string
  includeScheduledForUser?: string
}) => {
  const nowIso = new Date().toISOString()
  const uid = options?.currentUserId || pb.authStore.record?.id
  const authorWhoCanSeeScheduled = options?.includeScheduledForUser || uid

  // Filtro de agendamento: não exibir posts agendados para o futuro,
  // exceto se o autor for o próprio usuário autenticado que está visualizando seus próprios posts (ex: no perfil do autor)
  let filterWithSchedule = options?.filter || ''
  if (!filterWithSchedule) {
    filterWithSchedule = authorWhoCanSeeScheduled
      ? `(scheduled_at='' || scheduled_at<='${nowIso}' || author='${authorWhoCanSeeScheduled}')`
      : `(scheduled_at='' || scheduled_at<='${nowIso}')`
  }

  const result = await pb
    .collection('posts')
    .getList<Post>(options?.page || 1, options?.perPage || 30, {
      sort: options?.sort || '-pinned,-created',
      filter: filterWithSchedule,
      expand: 'author,community,repost_of,repost_of.author,repost_of.community',
    })

  let items = result.items

  // Filtro adicional no cliente para garantir que agendados para o futuro de outros autores nunca vazem
  const nowTime = Date.now()
  items = items.filter((p) => {
    if (!p.scheduled_at) return true
    const scheduledTime = new Date(p.scheduled_at).getTime()
    if (isNaN(scheduledTime) || scheduledTime <= nowTime) return true
    // Se ainda está no futuro, somente o autor do post pode ver
    return Boolean(uid && p.author === uid)
  })

  if (uid) {
    try {
      const { getMyBlockRelationshipIds } = await import('@/services/blocks')
      const { getHiddenAuthorIds } = await import('@/services/preferences')
      const [{ allHiddenUserIds }, hiddenAuthors] = await Promise.all([
        getMyBlockRelationshipIds(uid),
        getHiddenAuthorIds().catch(() => []),
      ])

      const excludedUserIds = new Set([...allHiddenUserIds, ...hiddenAuthors])

      if (excludedUserIds.size > 0) {
        items = items.filter((p) => {
          const authorId = p.author
          const repostAuthor = p.expand?.repost_of?.author
          return (
            !excludedUserIds.has(authorId) && (!repostAuthor || !excludedUserIds.has(repostAuthor))
          )
        })
      }
    } catch {
      // continua com items originais em caso de falha transitória
    }
  }

  return items
}

export interface CreatePostData {
  content: string
  title?: string
  repost_of?: string
  image?: File | null
  video?: File | null
  audio?: File | null
  gifUrl?: string
  pollQuestion?: string
  pollOptions?: string[]
  pollOptionImages?: (File | null)[]
  isExclusive?: boolean
  isPaid?: boolean
  priceCents?: number
  isSponsored?: boolean
  sponsorName?: string
  sponsorFeeCents?: number
  community?: string
  group?: string
  is_live_post?: boolean
  stream_title?: string
  stream_url?: string
  stream_platform?: string
  scheduledAt?: string | null
  /** Embed importado (URL nativa / HTML / JSON) — string JSON salva em posts.embed. */
  embed?: string | null
  /** Carrossel de imagens (até 5) — arquivos salvos no campo file posts.images */
  images?: File[]
  /** Remove o carrossel salvo (edição) */
  removeImages?: boolean
}

export const createPost = async (data: CreatePostData) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  formData.append('author', currentUserId)
  formData.append('content', data.content)
  if (data.title) formData.append('title', data.title)
  if (data.repost_of) formData.append('repost_of', data.repost_of)
  if (data.community) formData.append('community', data.community)
  if (data.group) formData.append('group', data.group)
  if (data.is_live_post) formData.append('is_live_post', 'true')
  if (data.stream_title) formData.append('stream_title', data.stream_title)
  if (data.stream_url) formData.append('stream_url', data.stream_url)
  if (data.stream_platform) formData.append('stream_platform', data.stream_platform)
  if (data.image) formData.append('image', data.image)
  // Carrossel: posts.images é campo file multi-select (até 5). Retrofit:
  // se o carrossel tem 1 imagem e não há image único, também vira `image`
  // para nada antigo (Perfil/Mídia, feeds antigos) quebrar.
  const carousel = [...(data.images || [])].slice(0, 5)
  if (carousel.length) {
    if (!data.image && carousel.length === 1) formData.append('image', carousel[0])
    carousel.forEach((img) => formData.append('images', img))
  }
  if (data.removeImages) formData.append('images-', '')
  if (data.video) formData.append('video', data.video)
  if (data.audio) {
    formData.append('audio', data.audio)
    formData.append('type', 'audio')
  }
  if (data.gifUrl) formData.append('gif_url', data.gifUrl)
  if (data.pollQuestion) formData.append('poll_question', data.pollQuestion)
  if (data.pollOptions?.length) {
    formData.append('poll_options', JSON.stringify(data.pollOptions))
  }
  if (data.pollOptionImages?.length) {
    // Anexa arquivos de imagem das opções na coleção (campo multi-file `poll_images`)
    data.pollOptionImages.forEach((img) => {
      if (img) formData.append('poll_images', img)
    })
  }
  if (data.isExclusive) formData.append('is_exclusive', 'true')
  if (data.isPaid) formData.append('is_paid', 'true')
  if (data.isPaid && data.priceCents) formData.append('price_cents', String(data.priceCents))
  if (data.isSponsored) formData.append('is_sponsored', 'true')
  if (data.sponsorName) formData.append('sponsor_name', data.sponsorName)
  if (data.sponsorFeeCents) {
    formData.append('sponsor_amount_cents', String(data.sponsorFeeCents))
  }
  if (data.scheduledAt) formData.append('scheduled_at', data.scheduledAt)
  if (data.embed !== undefined) formData.append('embed', data.embed ?? '')

  const created = await pb.collection('posts').create<Post>(formData, {
    expand: 'author,community,repost_of,repost_of.author,repost_of.community',
  })

  // Se foram anexadas imagens de opções e o PocketBase salvou em poll_images,
  // alinha o mapeamento optionIndex -> filename no JSON poll_option_images
  // para garantir correspondência exata mesmo se alguma opção não teve imagem
  if (data.pollOptionImages?.some(Boolean)) {
    try {
      const savedFiles: string[] = Array.isArray(created.poll_images)
        ? created.poll_images
        : created.poll_images
          ? [created.poll_images]
          : []
      let fileCursor = 0
      const mapping = data.pollOptionImages.map((img) => {
        if (img && fileCursor < savedFiles.length) {
          const fn = savedFiles[fileCursor]
          fileCursor += 1
          return fn
        }
        return ''
      })
      if (mapping.some(Boolean)) {
        return await pb
          .collection('posts')
          .update<Post>(created.id, { poll_option_images: mapping }, { expand: 'author,community' })
      }
    } catch {
      /* intentionally ignored */
    }
  }

  // Notificação para membros da comunidade quando um post é publicado nela
  const communityTargetId = data.community
  if (communityTargetId) {
    try {
      const membersResult = await pb.collection('community_members').getList(1, 100, {
        filter: `community='${communityTargetId}' && user!='${currentUserId}'`,
      })
      if (membersResult.items.length > 0) {
        const { getMyBlockRelationshipIds } = await import('@/services/blocks')
        const { allHiddenUserIds } = await getMyBlockRelationshipIds(currentUserId)
        for (const member of membersResult.items) {
          const memberUserId = member.user as string
          if (!allHiddenUserIds.includes(memberUserId)) {
            pb.collection('notifications')
              .create({
                user: memberUserId,
                actor: currentUserId,
                type: 'community_post',
                post: created.id,
                community: communityTargetId,
                read: false,
              })
              .catch(() => {})
          }
        }
      }
    } catch {
      /* falha não-bloqueante */
    }
  }

  // Notificação de @menções (best-effort): a falha NUNCA falha a criação do post.
  // Apenas na criação — ao editar, notifyMentions é chamada com alreadyNotified
  // pelo fluxo de edição (sem duplicar notificações).
  try {
    const { notifyMentions } = await import('@/services/shares')
    await notifyMentions(data.content, created.id, currentUserId)
  } catch {
    /* melhor esforço — não bloqueia */
  }

  return created
}

export interface UpdatePostData {
  content?: string
  title?: string
  image?: File | null
  removeImage?: boolean
  video?: File | null
  removeVideo?: boolean
  gifUrl?: string
  pollQuestion?: string
  pollOptions?: string[]
  /** Reagenda (ou cancela com null) um post — só o autor. */
  scheduledAt?: string | null
  isExclusive?: boolean
  isPaid?: boolean
  priceCents?: number
  isSponsored?: boolean
  sponsorName?: string
  /** Substitui (ou limpa com '' / null) o embed importado do post. */
  embed?: string | null
  /** Carrossel de imagens (até 5) — substitui os arquivos do campo file posts.images */
  images?: File[]
  /** Remove todas as imagens do carrossel do post */
  removeImages?: boolean
}

/**
 * Edita um post já publicado pelo próprio autor. Seta `edited=true`
 * para o rótulo discreto no card, mantendo o banco como está.
 */
export const updatePost = async (postId: string, data: UpdatePostData): Promise<Post> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const existing = await pb.collection('posts').getOne<Post>(postId)
  const isAdminMaster =
    (pb.authStore.record as { role?: string } | undefined)?.role === 'admin_master'
  if (existing.author !== currentUserId && !isAdminMaster) {
    throw new Error('Apenas o autor pode editar este post.')
  }

  const formData = new FormData()
  if (data.content !== undefined) formData.append('content', data.content)
  if (data.title !== undefined) formData.append('title', data.title)
  if (data.image) formData.append('image', data.image)
  if (data.removeImage) formData.append('image-', '')
  if (data.video) formData.append('video', data.video)
  if (data.removeVideo) formData.append('video-', '')
  if (data.gifUrl !== undefined) formData.append('gif_url', data.gifUrl)
  if (data.pollQuestion !== undefined) formData.append('poll_question', data.pollQuestion)
  if (data.pollOptions) formData.append('poll_options', JSON.stringify(data.pollOptions))
  if (data.scheduledAt !== undefined) {
    if (data.scheduledAt) formData.append('scheduled_at', data.scheduledAt)
    else formData.append('scheduled_at', '')
  }
  if (data.isExclusive !== undefined) formData.append('is_exclusive', String(data.isExclusive))
  if (data.isPaid !== undefined) formData.append('is_paid', String(data.isPaid))
  if (data.isPaid && data.priceCents !== undefined)
    formData.append('price_cents', String(data.priceCents))
  if (data.isSponsored !== undefined) formData.append('is_sponsored', String(data.isSponsored))
  if (data.sponsorName !== undefined) formData.append('sponsor_name', data.sponsorName)
  if (data.images?.length) {
    // Carrossel na edição: substitui os arquivos do campo file posts.images
    ;[...data.images].slice(0, 5).forEach((img) => formData.append('images', img))
  }
  if (data.removeImages) formData.append('images-', '')
  if (data.embed !== undefined) formData.append('embed', data.embed ?? '')
  formData.append('edited', 'true')

  return await pb.collection('posts').update<Post>(postId, formData, {
    expand: 'author,community,repost_of,repost_of.author,repost_of.community',
  })
}

/** Publica agora um post agendado, limpando scheduled_at */
export const publishScheduledPostNow = async (postId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  return await pb
    .collection('posts')
    .update<Post>(
      postId,
      { scheduled_at: '' },
      { expand: 'author,community,repost_of,repost_of.author,repost_of.community' },
    )
}

/** Cancela/exclui um post agendado */
export const deletePost = async (postId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  return await pb.collection('posts').delete(postId)
}

/** Fixa ou desafixa um post no perfil do autor */
export const togglePinPost = async (postId: string, pinned: boolean) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  // Se estiver fixando, primeiro desafixa qualquer outro post do mesmo autor
  if (pinned) {
    try {
      const existingPinned = await pb.collection('posts').getFullList<Post>({
        filter: `author='${currentUserId}' && pinned=true && id!='${postId}'`,
      })
      for (const p of existingPinned) {
        await pb.collection('posts').update(p.id, { pinned: false })
      }
    } catch {
      /* ignore */
    }
  }

  return await pb.collection('posts').update<Post>(postId, { pinned })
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

/**
 * Enriquece posts com dados de enquete: resultados por opção e o voto do
 * usuário atual (quando autenticado).
 */
export const withPollData = async (
  posts: Post[],
  currentUserId?: string | null,
): Promise<Map<string, { results: Record<number, number>; myVote: number | null }>> => {
  const map = new Map<string, { results: Record<number, number>; myVote: number | null }>()
  const pollIds = posts.filter((p) => p.poll_question).map((p) => p.id)
  if (!pollIds.length) return map

  const results = await getPollResults(pollIds)
  await Promise.all(
    pollIds.map(async (postId) => {
      const myVote = await getMyVote(postId, currentUserId)
      map.set(postId, { results: results[postId] || {}, myVote: myVote?.option ?? null })
    }),
  )
  return map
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
  const result = await pb.collection('comments').getList<Comment>(1, 100, {
    filter: `post='${postId}'`,
    sort: 'created',
    expand: 'author,parent_id,parent_id.author',
  })
  return result.items
}

export const addComment = async (postId: string, content: string, parentId?: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const payload: Record<string, unknown> = {
    post: postId,
    author: currentUserId,
    content,
  }
  if (parentId) {
    payload.parent_id = parentId
  }

  const comment = await pb.collection('comments').create<Comment>(payload, {
    expand: 'author,parent_id,parent_id.author',
  })

  try {
    const p = await pb.collection('posts').getOne<Post>(postId)
    const count = (p.comments_count || 0) + 1
    await pb.collection('posts').update(postId, { comments_count: count })

    // Se for uma resposta (reply), notificar o autor do comentário respondido (se diferente)
    if (parentId) {
      try {
        const parentComment = await pb.collection('comments').getOne<Comment>(parentId)
        if (parentComment.author && parentComment.author !== currentUserId) {
          await pb.collection('notifications').create({
            user: parentComment.author,
            actor: currentUserId,
            type: 'comment',
            post: postId,
            read: false,
          })
        }
      } catch {
        /* intentionally ignored */
      }
    } else if (p.author !== currentUserId) {
      // Comentário raiz: notificar autor do post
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

export const deleteComment = async (commentId: string, postId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  // Buscar respostas diretas para excluir em cascata e descontar na contagem
  let deletedCount = 1
  try {
    const replies = await pb.collection('comments').getFullList<Comment>({
      filter: `parent_id='${commentId}'`,
    })
    for (const reply of replies) {
      try {
        await pb.collection('comments').delete(reply.id)
        deletedCount += 1
      } catch {
        /* intentionally ignored */
      }
    }
  } catch {
    /* intentionally ignored */
  }

  await pb.collection('comments').delete(commentId)

  try {
    const p = await pb.collection('posts').getOne<Post>(postId)
    const count = Math.max(0, (p.comments_count || 1) - deletedCount)
    await pb.collection('posts').update(postId, { comments_count: count })
  } catch {
    /* intentionally ignored */
  }
}

export const sharePost = async (postId: string) => {
  try {
    const { registerShare } = await import('@/services/shares')
    const post = await pb.collection('posts').getOne<Post>(postId)
    return await registerShare(post, 'app')
  } catch (_) {
    // Fallback: incrementa o contador mesmo sem conseguir registrar o evento
    try {
      const p = await pb.collection('posts').getOne<Post>(postId)
      const count = (p.shares_count || 0) + 1
      await pb.collection('posts').update(postId, { shares_count: count })
      return count
    } catch {
      return 0
    }
  }
}

/**
 * Cria um repost: publicação referenciando o post original,
 * incrementa `reposts_count` no post original e gera notificação de 'repost'.
 */
export const repostPost = async (originalPostId: string, commentary?: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const original = await pb.collection('posts').getOne<Post>(originalPostId, {
    expand: 'author',
  })

  // Se repostar um post que já é repost, referenciar o conteúdo principal ou o original direto
  const targetId = original.repost_of || original.id
  const targetAuthorId = original.expand?.author?.id || original.author

  const created = await pb.collection('posts').create<Post>(
    {
      author: currentUserId,
      content: commentary?.trim() || '',
      repost_of: targetId,
    },
    {
      expand: 'author,community,repost_of,repost_of.author,repost_of.community',
    },
  )

  // Incrementar contagem no post original
  try {
    const target = await pb.collection('posts').getOne<Post>(targetId)
    const nextCount = (target.reposts_count || 0) + 1
    await pb.collection('posts').update(targetId, { reposts_count: nextCount })
  } catch {
    /* falha não-bloqueante */
  }

  // Notificação para o autor do post original (se não for o próprio autor)
  if (targetAuthorId && targetAuthorId !== currentUserId) {
    try {
      await pb.collection('notifications').create({
        user: targetAuthorId,
        actor: currentUserId,
        type: 'repost',
        post: created.id,
        read: false,
      })
    } catch {
      /* ignore */
    }
  }

  return created
}
