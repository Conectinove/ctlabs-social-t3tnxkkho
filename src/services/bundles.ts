import pb from '@/lib/pocketbase/client'
import type { PostBundle, BundlePurchase } from '@/types'

export interface CreateBundleData {
  title: string
  description?: string
  posts: string[]
  price_cents: number
}

/** Cria um pacote de 2+ posts pagos */
export const createBundle = async (data: CreateBundleData): Promise<PostBundle> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  if (!data.posts || data.posts.length < 2) {
    throw new Error('O pacote deve conter pelo menos 2 posts.')
  }
  return await pb.collection('post_bundles').create<PostBundle>({
    author: currentUserId,
    title: data.title,
    description: data.description || '',
    posts: data.posts,
    price_cents: data.price_cents,
  })
}

/** Lista pacotes criados por um autor ou todos */
export const getBundles = async (options?: { authorId?: string }): Promise<PostBundle[]> => {
  const filter = options?.authorId ? `author='${options.authorId}'` : ''
  const res = await pb.collection('post_bundles').getList<PostBundle>(1, 50, {
    filter,
    sort: '-created',
    expand: 'author,posts,posts.author',
  })
  return res.items
}

/** Busca os pacotes que contêm determinado post */
export const getBundlesForPost = async (postId: string): Promise<PostBundle[]> => {
  try {
    const res = await pb.collection('post_bundles').getList<PostBundle>(1, 10, {
      filter: `posts ~ '${postId}'`,
      expand: 'author,posts',
    })
    return res.items
  } catch {
    return []
  }
}

/** Verifica se o usuário atual comprou o pacote */
export const hasPurchasedBundle = async (bundleId: string): Promise<boolean> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb
      .collection('bundle_purchases')
      .getFirstListItem<BundlePurchase>(`bundle='${bundleId}' && buyer='${currentUserId}'`)
    return true
  } catch {
    return false
  }
}

/**
 * Calcula o preço proporcional/completar pacote:
 * Se o comprador já comprou individualmente N posts inclusos no pacote,
 * deduz o valor que ele já pagou daquele pacote (ou calcula proporcionalmente).
 */
export const getBundleCheckoutDetails = async (bundle: PostBundle) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) {
    return {
      alreadyPurchasedPostIds: [] as string[],
      finalPriceCents: bundle.price_cents,
      discountCents: 0,
    }
  }

  // Verificar quais posts do pacote o usuário já comprou
  let alreadyPurchasedPostIds: string[] = []
  let alreadyPaidCents = 0
  try {
    const purchases = await pb.collection('post_purchases').getFullList({
      filter: `buyer='${currentUserId}'`,
    })
    const purchasedMap = new Map<string, number>()
    for (const p of purchases) {
      purchasedMap.set(p.post, p.price_cents || 0)
    }

    for (const postId of bundle.posts) {
      if (purchasedMap.has(postId)) {
        alreadyPurchasedPostIds.push(postId)
        alreadyPaidCents += purchasedMap.get(postId) || 0
      }
    }
  } catch {
    // fallback
  }

  // Preço a pagar é o preço do pacote menos o que já pagou nesses posts, mínimo 0
  const finalPriceCents = Math.max(0, bundle.price_cents - alreadyPaidCents)
  const discountCents = alreadyPaidCents

  return {
    alreadyPurchasedPostIds,
    finalPriceCents,
    discountCents,
  }
}

/**
 * Compra simulada do pacote:
 * 1. Registra compra em bundle_purchases
 * 2. Desbloqueia automaticamente TODOS os posts do pacote criando registros em post_purchases
 * 3. Envia notificação ao autor do pacote com o valor pago
 */
export const purchaseBundle = async (
  bundleId: string,
  paidPriceCents: number,
  paymentMethod: string = 'pix',
) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const bundle = await pb.collection('post_bundles').getOne<PostBundle>(bundleId, {
    expand: 'author',
  })

  // 1. Criar compra do pacote
  const bp = await pb.collection('bundle_purchases').create<BundlePurchase>({
    bundle: bundleId,
    buyer: currentUserId,
    price_cents: paidPriceCents,
    payment_method: paymentMethod,
  })

  // 2. Desbloquear todos os posts para o comprador em lote
  await Promise.all(
    bundle.posts.map(async (postId) => {
      try {
        // Verificar se já tem compra para não violar unique index
        await pb
          .collection('post_purchases')
          .getFirstListItem(`post='${postId}' && buyer='${currentUserId}'`)
      } catch {
        // Não comprou ainda, criar compra associada (pago via pacote)
        await pb
          .collection('post_purchases')
          .create({
            post: postId,
            buyer: currentUserId,
            price_cents: 0,
          })
          .catch(() => {})
      }
    }),
  )

  // 3. Notificar o autor do pacote
  if (bundle.author && bundle.author !== currentUserId) {
    try {
      await pb.collection('notifications').create({
        user: bundle.author,
        actor: currentUserId,
        type: 'bundle_purchase',
        amount_cents: paidPriceCents,
        read: false,
      })
    } catch {
      // ignore
    }
  }

  // 4. Conversão simulada para afiliado (se o comprador foi indicado)
  if (paidPriceCents > 0) {
    try {
      const { processAffiliateConversion } = await import('@/services/affiliates')
      await processAffiliateConversion({
        buyerId: currentUserId,
        actionType: 'bundle_sale',
        amountCents: paidPriceCents,
        description: `Compra de pacote de posts (${bundle.title || 'Pacote'})`,
      })
    } catch {
      /* ignore */
    }
  }

  return bp
}

export interface UserBundleCreditsInfo {
  bundlePurchaseId: string
  bundleId: string
  bundleTitle: string
  authorId: string
  totalCredits: number
  usedCredits: number
  remainingCredits: number
  isPostInBundle: boolean
}

/**
 * Busca pacotes comprados pelo usuário atual que possuem créditos disponíveis.
 * Se postId for informado, prioriza pacotes cujo autor coincide ou cujo pacote contém o post.
 */
export const getUserAvailableBundleCredits = async (
  postId?: string,
): Promise<UserBundleCreditsInfo[]> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return []

  try {
    // 1. Buscar todas as compras de pacote do usuário com o pacote expandido
    const purchases = await pb.collection('bundle_purchases').getFullList<BundlePurchase>({
      filter: `buyer='${currentUserId}'`,
      expand: 'bundle,bundle.author',
      sort: '-created',
    })

    if (!purchases || purchases.length === 0) return []

    // 2. Buscar compras de posts individuais feitas por este comprador (para contar quantos posts já foram desbloqueados de cada pacote)
    const userPostPurchases = await pb.collection('post_purchases').getFullList({
      filter: `buyer='${currentUserId}'`,
    })
    const unlockedPostIds = new Set(userPostPurchases.map((p) => p.post))

    // Se postId foi passado, verificar autor do post se possível
    let postAuthorId: string | null = null
    if (postId) {
      try {
        const post = await pb.collection('posts').getOne(postId, { fields: 'id,author' })
        postAuthorId = post.author || null
      } catch {
        // ignore
      }
    }

    const result: UserBundleCreditsInfo[] = []

    for (const purchase of purchases) {
      const bundle = purchase.expand?.bundle
      if (!bundle || !bundle.posts || bundle.posts.length === 0) continue

      const bundlePostIds: string[] = Array.isArray(bundle.posts) ? bundle.posts : []
      const totalCredits = bundlePostIds.length

      // Quantos posts deste pacote já constam desbloqueados pelo usuário
      const usedCount = bundlePostIds.filter((id) => unlockedPostIds.has(id)).length
      const remainingCredits = Math.max(0, totalCredits - usedCount)

      const isPostInBundle = Boolean(postId && bundlePostIds.includes(postId))
      const isSameAuthor = Boolean(postAuthorId && bundle.author === postAuthorId)

      // Se ainda há créditos no pacote (ou se o post está incluso e não foi desbloqueado)
      if (remainingCredits > 0) {
        result.push({
          bundlePurchaseId: purchase.id,
          bundleId: bundle.id,
          bundleTitle: bundle.title || 'Pacote de Posts',
          authorId: bundle.author,
          totalCredits,
          usedCredits: usedCount,
          remainingCredits,
          isPostInBundle,
        })
      }
    }

    // Ordena: primeiro pacotes que contenham o post ou sejam do mesmo autor
    result.sort((a, b) => {
      if (a.isPostInBundle && !b.isPostInBundle) return -1
      if (!a.isPostInBundle && b.isPostInBundle) return 1
      return b.remainingCredits - a.remainingCredits
    })

    return result
  } catch (err) {
    console.warn('Erro ao verificar créditos de pacote:', err)
    return []
  }
}

/**
 * Desbloqueia um post pago consumindo 1 crédito de um pacote adquirido.
 * Registra o post em post_purchases com price_cents: 0 e payment_method: 'bundle_credit'
 * e envia notificação ao autor do post.
 */
export const unlockPostWithBundleCredit = async (
  postId: string,
  bundleCreditInfo: UserBundleCreditsInfo,
) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  // 1. Criar registro em post_purchases
  const purchase = await pb.collection('post_purchases').create({
    post: postId,
    buyer: currentUserId,
    price_cents: 0,
    payment_method: 'bundle_credit',
  })

  // 2. Se o post não constava no array do pacote original, podemos vincular o post ao pacote se necessário,
  // ou apenas registrar o consumo do crédito.
  try {
    const post = await pb.collection('posts').getOne(postId, { fields: 'id,author,title' })
    if (post.author && post.author !== currentUserId) {
      await pb.collection('notifications').create({
        user: post.author,
        actor: currentUserId,
        type: 'purchase',
        post: postId,
        amount_cents: 0,
        read: false,
      })
    }
  } catch {
    // falha não-bloqueante
  }

  return purchase
}
