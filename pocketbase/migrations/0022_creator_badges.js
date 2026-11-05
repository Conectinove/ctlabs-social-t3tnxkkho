migrate(
  (app) => {
    // Coleção creator_badges para sincronizar e persistir conquistas desbloqueadas de criadores
    const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')

    const collection = new Collection({
      name: 'creator_badges',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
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
          name: 'badge_key',
          type: 'text',
          required: true,
        },
        {
          name: 'unlocked_at',
          type: 'date',
          required: false,
        },
        {
          name: 'created',
          type: 'autodate',
          onCreate: true,
          onUpdate: false,
        },
        {
          name: 'updated',
          type: 'autodate',
          onCreate: true,
          onUpdate: true,
        },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_creator_badges_user_key ON creator_badges (user, badge_key)',
        'CREATE INDEX idx_creator_badges_user ON creator_badges (user)',
      ],
    })

    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('creator_badges')
      app.delete(collection)
    } catch (_) {}
  },
)
