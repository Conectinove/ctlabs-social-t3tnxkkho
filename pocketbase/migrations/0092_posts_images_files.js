// 0092 — o carrossel de imagens precisa de ARQUIVOS, não de JSON de URLs:
// troca o campo JSON `images` da 0091 por um campo file multi-select (até 5).
// Retrocompatível: campo `image` único continua; `images` guarda os arquivos.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('posts')
    const existing = collection.fields.getByName('images')
    if (existing && existing instanceof FileField) return
    if (existing) collection.fields.removeByName('images')
    collection.fields.add(
      new FileField({
        name: 'images',
        maxSelect: 5,
        maxSize: 10485760,
        mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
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
