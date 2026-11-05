import pb from '@/lib/pocketbase/client'

export interface UserTransaction {
  id: string
  type:
    | 'tip_received'
    | 'tip_sent'
    | 'post_purchase'
    | 'post_sale'
    | 'bundle_purchase'
    | 'bundle_sale'
    | 'order'
  title: string
  description: string
  amountCents: number
  isPositive: boolean
  created: string
}

/**
 * Agrega histórico de transações simuladas do usuário:
 * - Gorjetas recebidas / enviadas
 * - Compras de posts e pacotes
 * - Vendas (se criador)
 * - Pedidos de marketplace
 */
export async function getUserTransactions(userId: string): Promise<UserTransaction[]> {
  const transactions: UserTransaction[] = []

  try {
    // 1. Gorjetas enviadas
    const sentTips = await pb.collection('tips').getFullList({
      filter: `sender='${userId}'`,
      sort: '-created',
      expand: 'creator,post',
    })
    for (const t of sentTips) {
      const creatorName =
        (t.expand as any)?.creator?.username || (t.expand as any)?.creator?.name || 'criador'
      transactions.push({
        id: `tip-sent-${t.id}`,
        type: 'tip_sent',
        title: `Gorjeta enviada`,
        description: `Para @${creatorName}`,
        amountCents: t.amount_cents || 0,
        isPositive: false,
        created: t.created,
      })
    }

    // 2. Gorjetas recebidas
    const receivedTips = await pb.collection('tips').getFullList({
      filter: `creator='${userId}'`,
      sort: '-created',
      expand: 'sender,post',
    })
    for (const t of receivedTips) {
      const senderName =
        (t.expand as any)?.sender?.username || (t.expand as any)?.sender?.name || 'usuário'
      transactions.push({
        id: `tip-received-${t.id}`,
        type: 'tip_received',
        title: `Gorjeta recebida`,
        description: `De @${senderName}`,
        amountCents: t.amount_cents || 0,
        isPositive: true,
        created: t.created,
      })
    }

    // 3. Compras de posts (tabela purchases)
    try {
      const purchases = await pb.collection('purchases').getFullList({
        filter: `buyer='${userId}'`,
        sort: '-created',
        expand: 'post,post.author',
      })
      for (const p of purchases) {
        const postTitle = (p.expand as any)?.post?.title || 'Post exclusivo'
        transactions.push({
          id: `purchase-${p.id}`,
          type: 'post_purchase',
          title: `Desbloqueio de post`,
          description: postTitle,
          amountCents: (p as any).price_cents || (p.expand as any)?.post?.price_cents || 0,
          isPositive: false,
          created: p.created,
        })
      }
    } catch {
      // ignore
    }

    // 4. Compras de pacotes (bundle_purchases)
    try {
      const bundlePurchases = await pb.collection('bundle_purchases').getFullList({
        filter: `buyer='${userId}'`,
        sort: '-created',
        expand: 'bundle',
      })
      for (const b of bundlePurchases) {
        const title = (b.expand as any)?.bundle?.title || 'Pacote de posts'
        transactions.push({
          id: `bundle-buy-${b.id}`,
          type: 'bundle_purchase',
          title: `Pacote adquirido`,
          description: title,
          amountCents: (b as any).price_cents || 0,
          isPositive: false,
          created: b.created,
        })
      }
    } catch {
      // ignore
    }

    // 5. Pedidos marketplace (orders)
    try {
      const orders = await pb.collection('orders').getFullList({
        filter: `buyer='${userId}'`,
        sort: '-created',
        expand: 'product',
      })
      for (const o of orders) {
        const prod = (o.expand as any)?.product?.title || 'Produto Marketplace'
        transactions.push({
          id: `order-${o.id}`,
          type: 'order',
          title: `Compra Marketplace`,
          description: prod,
          amountCents: (o as any).total_cents || 0,
          isPositive: false,
          created: o.created,
        })
      }
    } catch {
      // ignore
    }
  } catch (err) {
    console.warn('Erro ao carregar transações:', err)
  }

  // Ordenar por data decrescente
  return transactions.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime())
}

/** Calcula saldo ClubCash simulado: gorjetas recebidas + bônus de boas-vindas inicial de 50 ClubCash */
export async function getClubCashBalance(userId: string): Promise<number> {
  try {
    const received = await pb.collection('tips').getFullList({
      filter: `creator='${userId}'`,
      fields: 'amount_cents',
    })
    const tipCents = received.reduce((acc, curr) => acc + (curr.amount_cents || 0), 0)
    // 1 ClubCash a cada R$ 1,00 recebido (100 centavos) + 25 de bônus de boas-vindas
    const balance = Math.floor(tipCents / 100) + 25
    return balance
  } catch {
    return 25
  }
}
