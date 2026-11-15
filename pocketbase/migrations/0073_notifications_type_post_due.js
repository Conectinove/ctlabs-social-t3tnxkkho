/// <reference path="../pb_data/types.d.ts" />

/**
 * 0073 — Adiciona 'post_due' às opções do select notifications.type
 * (alerta de post agendado chegando à hora — hook post_due_notifications_pb.js).
 *
 * Padrão OBRIGATÓRIO do projeto para mutar select no JSVM (migrations
 * fields.find(...).mutate NÃO persistem — ver 0062/0066 no-op):
 * fields.getByName + removeByName + fields.add(new SelectField(...)).
 * No JSVM a migração recebe o app como parâmetro (não existe $app no escopo
 * de migrations — foi a causa do "$app is not defined" da primeira versão)
 * e o tipo do field lê-se como método type(), ver 0069.
 * Idempotente: se 'post_due' já estiver presente, a migração é no-op.
 */
migrate(
  (app) => {
    let collection
    try {
      collection = app.findCollectionByNameOrId('notifications')
    } catch (_) {
      return // coleção não existe neste ambiente — nada a fazer
    }
    const typeField = collection.fields.getByName('type')
    if (!typeField || typeField.type() !== 'select') return
    const values = typeField.values || []
    if (values.includes('post_due')) return

    const originalRequired = typeField.required
    const originalMaxSelect = typeField.maxSelect
    collection.fields.removeByName('type')
    collection.fields.add(
      new SelectField({
        name: 'type',
        required: originalRequired,
        maxSelect: originalMaxSelect,
        values: values.concat(['post_due']),
      }),
    )
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('notifications')
      const typeField = collection.fields.getByName('type')
      if (!typeField || typeField.type() !== 'select') return
      const values = typeField.values || []
      if (!values.includes('post_due')) return

      const originalRequired = typeField.required
      const originalMaxSelect = typeField.maxSelect
      collection.fields.removeByName('type')
      collection.fields.add(
        new SelectField({
          name: 'type',
          required: originalRequired,
          maxSelect: originalMaxSelect,
          values: values.filter((v) => v !== 'post_due'),
        }),
      )
      app.save(collection)
    } catch (_) {}
  },
)
