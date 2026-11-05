import pb from '@/lib/pocketbase/client'
import { Order, Product } from '@/types'

export interface CreateProductData {
  title: string
  description?: string
  priceCents: number
  image?: File | null
  communityId?: string
}

/** Publica um anúncio no marketplace (o vendedor é o usuário autenticado). */
export const createProduct = async (data: CreateProductData) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  formData.append('seller', currentUserId)
  formData.append('title', data.title)
  if (data.description) formData.append('description', data.description)
  formData.append('price_cents', String(Math.max(0, Math.round(data.priceCents))))
  if (data.image) formData.append('image', data.image)
  if (data.communityId) formData.append('community', data.communityId)
  return await pb.collection('products').create<Product>(formData, {
    expand: 'seller,community',
  })
}

/** Lista de produtos do marketplace (mais recentes primeiro). */
export const getProducts = async (limit = 60) => {
  const result = await pb.collection('products').getList<Product>(1, limit, {
    sort: '-created',
    expand: 'seller,community',
  })
  return result.items
}

/** Detalhe de um produto. */
export const getProduct = async (id: string) => {
  return await pb.collection('products').getOne<Product>(id, {
    expand: 'seller,community',
  })
}

/** Produtos do próprio usuário (Meus anúncios). */
export const getMyProducts = async (userId: string) => {
  const result = await pb.collection('products').getList<Product>(1, 60, {
    filter: `seller='${userId}'`,
    sort: '-created',
    expand: 'seller,community',
  })
  return result.items
}

/** Remove um anúncio do usuário. */
export const deleteProduct = async (productId: string) => {
  await pb.collection('products').delete(productId)
}

/** Registra um pedido simulado (sem cobrança real). */
export const createOrder = async (
  productId: string,
  sellerId: string,
  priceCents: number,
  paymentMethod: string = 'pix',
) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  return await pb.collection('orders').create<Order>({
    buyer: currentUserId,
    product: productId,
    seller: sellerId,
    price_cents: priceCents,
    payment_method: paymentMethod,
  })
}
