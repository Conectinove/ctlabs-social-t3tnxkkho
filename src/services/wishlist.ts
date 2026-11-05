import pb from '@/lib/pocketbase/client'
import { Product, WishItem } from '@/types'

/** Lista de desejos do usuário logado (produtos expandidos, mais recentes primeiro). */
export const getWishlist = async (limit = 60) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  const result = await pb.collection('wishlist').getList<WishItem>(1, limit, {
    filter: `user='${currentUserId}'`,
    sort: '-created',
    expand: 'product,product.seller,product.community',
  })
  return result.items
}

/** Verifica se um produto está salvo na lista de desejos do usuário logado. */
export const isInWishlist = async (productId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb
      .collection('wishlist')
      .getFirstListItem(`user='${currentUserId}' && product='${productId}'`)
    return true
  } catch {
    return false
  }
}

/** Salva um produto na lista de desejos (ignora duplicado com segurança). */
export const addToWishlist = async (productId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  const saved = await isInWishlist(productId)
  if (saved) return null
  return await pb.collection('wishlist').create<WishItem>({
    user: currentUserId,
    product: productId,
  })
}

/** Remove um produto da lista de desejos (pelo par usuário+produto). */
export const removeFromWishlist = async (productId: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  try {
    const item = await pb
      .collection('wishlist')
      .getFirstListItem(`user='${currentUserId}' && product='${productId}'`)
    await pb.collection('wishlist').delete(item.id)
    return true
  } catch {
    return false
  }
}

export type WishlistProduct = Product
