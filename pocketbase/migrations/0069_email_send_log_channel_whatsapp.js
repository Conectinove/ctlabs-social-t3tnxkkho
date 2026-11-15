/// <reference path="../pb_data/types.d.ts" />

/**
 * 0069 — Garante o canal WhatsApp no select `channel` de email_send_log.
 * A 0062 foi marcada como aplicada, mas o campo ao vivo continuou só com
 * gmail|outlook: mutar o campo obtido via `collection.fields.find(...)` no
 * JSVM não persiste. Aqui o campo é recriado com construtor tipado
 * (SelectField) já com os três valores — mesmo mecanismo testado da 0063 —
 * preservando os logs existentes (gmail/outlook continuam válidos).
 * Idempotente: se `whatsapp` já está no select, não faz nada.
 */
migrate(
  (app) => {
    let collection
    try {
      collection = app.findCollectionByNameOrId('email_send_log')
    } catch (_) {
      return // coleção não existe neste ambiente — nada a fazer
    }
    const channelField = collection.fields.getByName('channel')
    if (!channelField || channelField.type() !== 'select') return
    const values = channelField.values || []
    if (values.includes('whatsapp')) return
    collection.fields.removeByName('channel')
    collection.fields.add(
      new SelectField({
        name: 'channel',
        required: true,
        maxSelect: 1,
        values: values.concat(['whatsapp']),
      }),
    )
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('email_send_log')
      const channelField = collection.fields.getByName('channel')
      if (!channelField || channelField.type() !== 'select') return
      const values = channelField.values || []
      if (!values.includes('whatsapp')) return
      collection.fields.removeByName('channel')
      collection.fields.add(
        new SelectField({
          name: 'channel',
          required: true,
          maxSelect: 1,
          values: values.filter((v) => v !== 'whatsapp'),
        }),
      )
      app.save(collection)
    } catch (_) {}
  },
)
