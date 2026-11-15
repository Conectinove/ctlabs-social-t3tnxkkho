/// <reference path="../pb_data/types.d.ts" />

/**
 * 0062 — Canal WhatsApp no log de envio a leads.
 * Estende o campo channel da coleção email_send_log (criada na 0058) com
 * o valor 'whatsapp', usado pelo diálogo de contato de lead quando a
 * mensagem sai via conector WhatsApp real (tool WHATSAPP_SEND_MESSAGE).
 *
 * Idempotente: só adiciona o valor se ainda não existir na lista.
 */
migrate(
  (app) => {
    let collection
    try {
      collection = app.findCollectionByNameOrId('email_send_log')
    } catch (_) {
      return // coleção não existe neste ambiente — nada a fazer
    }
    const channelField = collection.fields.find((f) => f.name === 'channel')
    if (!channelField || channelField.type !== 'select') return
    if (!channelField.values.includes('whatsapp')) {
      channelField.values.push('whatsapp')
      app.save(collection)
    }
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('email_send_log')
      const channelField = collection.fields.find((f) => f.name === 'channel')
      if (channelField && channelField.type === 'select') {
        channelField.values = channelField.values.filter((v) => v !== 'whatsapp')
        app.save(collection)
      }
    } catch (_) {}
  },
)
