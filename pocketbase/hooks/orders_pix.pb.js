/// <reference path="../pb_data/types.d.ts" />

/**
 * Marketplace Pix (decisão do usuário: SEM gateway real — o comprador paga
 * fora e o vendedor confirma):
 * - onRecordCreate em "orders": preenche status = "aguardando" quando o
 *   comprador não envia um (o select foi criado sem default; o JSVM não
 *   grava default no fields.add da migração) e notifica o VENDEDOR da
 *   compra pendente na coleção notifications do portal (tipo "new_order").
 *   e.next() PRIMEIRO — sem ele o PocketBase pula a gravação do registro
 *   silenciosamente (padrão já validado em lead_notifications_pb.js).
 * - console.log só dentro de callbacks (fora quebra o boot do hook).
 */

onRecordCreate((e) => {
  e.next()

  const order = e.record
  try {
    if (!order.getString('status')) {
      order.set('status', 'aguardando')
      $app.save(order)
    }
  } catch (err) {
    console.log('[orders] falha ao definir status inicial: ' + err)
    return
  }

  // Auto-compra / teste: comprador é o próprio vendedor — sem notificação.
  const buyerId = order.getString('buyer')
  const sellerId = order.getString('seller')
  if (!sellerId || buyerId === sellerId) return

  try {
    const col = $app.findCollectionByNameOrId('notifications')
    const notification = new Record(col)
    // Campos reais da coleção notifications: user, actor, type, read.
    notification.set('user', sellerId)
    notification.set('actor', buyerId)
    notification.set('type', 'new_order')
    notification.set('read', false)
    $app.save(notification)
    console.log('[orders] notificação new_order criada para seller=' + sellerId)
  } catch (err) {
    console.log('[orders] falha ao criar notificação de venda pendente: ' + err)
  }
}, 'orders')
