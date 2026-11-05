migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const comments = app.findCollectionByNameOrId('comments')
    const notifications = app.findCollectionByNameOrId('notifications')
    const communities = app.findCollectionByNameOrId('communities')

    // 1. Campo parent_id em comments (auto-referência para respostas aninhadas)
    if (!comments.fields.getByName('parent_id')) {
      comments.fields.add(
        new RelationField({
          name: 'parent_id',
          collectionId: comments.id,
          maxSelect: 1,
          cascadeDelete: true,
        }),
      )
      app.save(comments)
    }

    // 2. Campo community opcional em notifications para notificações de comunidade
    if (!notifications.fields.getByName('community')) {
      notifications.fields.add(
        new RelationField({
          name: 'community',
          collectionId: communities.id,
          maxSelect: 1,
          cascadeDelete: true,
        }),
      )
      app.save(notifications)
    }

    // 3. Coleção blocks (bloqueio de usuários)
    let blocks
    try {
      blocks = app.findCollectionByNameOrId('blocks')
    } catch (_) {
      blocks = null
    }

    if (!blocks) {
      const newBlocks = new Collection({
        name: 'blocks',
        type: 'base',
        // Cada usuário autenticado pode consultar se há bloqueio ativo envolvendo ele
        listRule:
          "@request.auth.id != '' && (blocker = @request.auth.id || blocked = @request.auth.id)",
        viewRule:
          "@request.auth.id != '' && (blocker = @request.auth.id || blocked = @request.auth.id)",
        createRule: "@request.auth.id != '' && @request.body.blocker = @request.auth.id",
        updateRule: null,
        deleteRule: "@request.auth.id != '' && blocker = @request.auth.id",
        fields: [
          {
            name: 'blocker',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'blocked',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_blocks_blocker_blocked ON blocks (blocker, blocked)',
          'CREATE INDEX idx_blocks_blocker ON blocks (blocker)',
          'CREATE INDEX idx_blocks_blocked ON blocks (blocked)',
        ],
      })
      app.save(newBlocks)
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('blocks'))
    } catch (_) {}

    try {
      const notifications = app.findCollectionByNameOrId('notifications')
      if (notifications.fields.getByName('community')) {
        notifications.fields.removeByName('community')
        app.save(notifications)
      }
    } catch (_) {}

    try {
      const comments = app.findCollectionByNameOrId('comments')
      if (comments.fields.getByName('parent_id')) {
        comments.fields.removeByName('parent_id')
        app.save(comments)
      }
    } catch (_) {}
  },
)
