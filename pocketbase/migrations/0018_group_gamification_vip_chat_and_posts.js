migrate(
  (app) => {
    const usersId = '_pb_users_auth_'
    const groupsColl = app.findCollectionByNameOrId('groups')
    const groupMessagesColl = app.findCollectionByNameOrId('group_messages')
    const postsColl = app.findCollectionByNameOrId('posts')

    // 1. Campo group em posts para suporte a publicações específicas do grupo
    if (!postsColl.fields.getByName('group')) {
      postsColl.fields.add(
        new RelationField({
          name: 'group',
          required: false,
          collectionId: groupsColl.id,
          cascadeDelete: false,
          maxSelect: 1,
        }),
      )
      postsColl.indexes.push('CREATE INDEX idx_posts_group ON posts (group)')
      app.save(postsColl)
    }

    // 2. Campo is_vip em group_messages para chat exclusivo VIP
    if (!groupMessagesColl.fields.getByName('is_vip')) {
      groupMessagesColl.fields.add(
        new BoolField({
          name: 'is_vip',
          required: false,
        }),
      )
      groupMessagesColl.indexes.push(
        'CREATE INDEX idx_group_messages_vip ON group_messages (group, is_vip, created)',
      )
      app.save(groupMessagesColl)
    }

    // 3. Coleção group_member_points para gamificação e ranking de membros
    if (!app.hasTable('group_member_points')) {
      const pointsColl = new Collection({
        name: 'group_member_points',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule:
          "@request.auth.id != '' && (user = @request.auth.id || group.owner = @request.auth.id)",
        fields: [
          {
            name: 'group',
            type: 'relation',
            required: true,
            collectionId: groupsColl.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'points',
            type: 'number',
            required: false,
            onlyInt: true,
            min: 0,
          },
          {
            name: 'level',
            type: 'text',
            required: false,
          },
          {
            name: 'reason',
            type: 'text',
            required: false,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_group_member_points_gu ON group_member_points (group, user)',
          'CREATE INDEX idx_group_member_points_group ON group_member_points (group, points)',
        ],
      })
      app.save(pointsColl)
    }
  },
  (app) => {
    try {
      const pointsColl = app.findCollectionByNameOrId('group_member_points')
      app.delete(pointsColl)
    } catch (_) {}

    try {
      const postsColl = app.findCollectionByNameOrId('posts')
      const groupField = postsColl.fields.getByName('group')
      if (groupField) {
        postsColl.fields.remove(groupField)
        app.save(postsColl)
      }
    } catch (_) {}

    try {
      const groupMessagesColl = app.findCollectionByNameOrId('group_messages')
      const isVipField = groupMessagesColl.fields.getByName('is_vip')
      if (isVipField) {
        groupMessagesColl.fields.remove(isVipField)
        app.save(groupMessagesColl)
      }
    } catch (_) {}
  },
)
