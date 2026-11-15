/// <reference path="../pb_data/types.d.ts" />

/**
 * 0068 — Garante o canal WhatsApp no log de envio a leads.
 * A 0062 está marcada como aplicada no backend, mas o campo `channel` da
 * coleção email_send_log ao vivo só aceita gmail|outlook — todo log de
 * envio de WhatsApp do BulkWhatsAppDialog falha. Esta migração é idempotente:
 * garante que o select aceite gmail, outlook e whatsapp.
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
    let changed = false
    for (const value of ['gmail', 'outlook', 'whatsapp']) {
      if (!channelField.values.includes(value)) {
        channelField.values.push(value)
        changed = true
      }
    }
    if (changed) {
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
