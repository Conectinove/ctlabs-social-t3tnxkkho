/// <reference path="../pb_data/types.d.ts" />
// 0087 — campo `embed` (JSON) na coleção posts: dados do embed importado
// (URL nativa de provedor, HTML sanitizado ou JSON) das publicações.
// Idempotente: só adiciona se o campo ainda não existir.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('posts')
    if (collection.fields.getByName('embed')) return
    collection.fields.add(
      new JSONField({
        name: 'embed',
        required: false,
        maxSize: 200000,
      }),
    )
    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('posts')
    if (!collection.fields.getByName('embed')) return
    collection.fields.removeByName('embed')
    app.save(collection)
  },
)
