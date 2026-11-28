/// <reference path="../pb_data/types.d.ts" />
// 0091 — campo `images` (JSON, array de URLs/arquivos) na coleção posts:
// carrossel de até 5 imagens por publicação (novo formato de post).
// Retrocompatível: o campo `image` (string única) continua funcionando.
// Idempotente: só adiciona se o campo ainda não existir.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('posts')
    if (collection.fields.getByName('images')) return
    collection.fields.add(
      new JSONField({
        name: 'images',
        required: false,
        maxSize: 200000,
      }),
    )
    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('posts')
    if (!collection.fields.getByName('images')) return
    collection.fields.removeByName('images')
    app.save(collection)
  },
)
