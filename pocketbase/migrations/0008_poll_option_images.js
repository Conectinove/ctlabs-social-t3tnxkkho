// Enquetes com imagem: campo de arquivos poll_images (até 4 imagens) e o
// espelho JSON poll_option_images (nomes de arquivo alinhados às opções).
migrate(
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    if (!posts.fields.getByName('poll_images')) {
      posts.fields.add(
        new FileField({
          name: 'poll_images',
          maxSelect: 4,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        }),
      )
    }
    if (!posts.fields.getByName('poll_option_images')) {
      posts.fields.add(new JSONField({ name: 'poll_option_images', maxSize: 2000 }))
    }
    app.save(posts)
  },
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    for (const name of ['poll_images', 'poll_option_images']) {
      if (posts.fields.getByName(name)) posts.fields.removeByName(name)
    }
    app.save(posts)
  },
)
