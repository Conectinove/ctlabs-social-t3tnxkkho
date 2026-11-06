migrate(
  (app) => {
    const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')
    const postsColl = app.findCollectionByNameOrId('posts')

    // hidden_authors: relação de autores que o usuário escolheu "Ver menos de @autor"
    if (!app.hasTable('hidden_authors')) {
      const hiddenAuthors = new Collection({
        name: 'hidden_authors',
        type: 'base',
        listRule: "@request.auth.id != '' && user = @request.auth.id",
        viewRule: "@request.auth.id != '' && user = @request.auth.id",
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: "@request.auth.id != '' && user = @request.auth.id",
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: usersColl.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'author',
            type: 'relation',
            required: true,
            collectionId: usersColl.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_hidden_authors_user_author ON hidden_authors (user, author)',
          'CREATE INDEX idx_hidden_authors_user ON hidden_authors (user)',
        ],
      })
      app.save(hiddenAuthors)
    }
  },
  (app) => {
    try {
      const hiddenAuthors = app.findCollectionByNameOrId('hidden_authors')
      app.delete(hiddenAuthors)
    } catch (_) {}
  },
)
