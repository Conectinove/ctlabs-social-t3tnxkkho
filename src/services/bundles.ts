import pb from '@/lib/pocketbase/client'
import { PostBundle, BundlePurchase } from '@/types'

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
