// Adiciona campo "edited" (bool) à coleção posts — marca posts editados
// pelo autor após a publicação (rótulo discreto "editado" no feed).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('posts')
    if (!col.fields.getByName('edited')) {
      col.fields.add(new BoolField({ name: 'edited' }))
    }
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('posts')
    const field = col.fields.getByName('edited')
    if (field) {
      col.fields.removeByName('edited')
      app.save(col)
    }
  },
)
