migrate(
  (app) => {
    const usersId = '_pb_users_auth_'
    const postsId = app.findCollectionByNameOrId('posts').id

    // 1. saved_posts: posts favoritados/salvos pelo usuário
    if (!app.hasTable('saved_posts')) {
      const savedPosts = new Collection({
        name: 'saved_posts',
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
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'post',
            type: 'relation',
            required: true,
            collectionId: postsId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_saved_posts_user_post ON saved_posts (user, post)',
          'CREATE INDEX idx_saved_posts_user ON saved_posts (user)',
        ],
      })
      app.save(savedPosts)
    }

    // 2. hidden_posts: posts ocultados pelo usuário do seu feed/perfil
    if (!app.hasTable('hidden_posts')) {
      const hiddenPosts = new Collection({
        name: 'hidden_posts',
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
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'post',
            type: 'relation',
            required: true,
            collectionId: postsId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_hidden_posts_user_post ON hidden_posts (user, post)',
          'CREATE INDEX idx_hidden_posts_user ON hidden_posts (user)',
        ],
      })
      app.save(hiddenPosts)
    }

    // 3. suporte_tickets: formulário de suporte simples registrado no banco
    if (!app.hasTable('support_tickets')) {
      const supportTickets = new Collection({
        name: 'support_tickets',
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
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'subject', type: 'text', required: true },
          { name: 'message', type: 'text', required: true },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['aberto', 'em_analise', 'respondido', 'fechado'],
            maxSelect: 1,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_support_tickets_user ON support_tickets (user)'],
      })
      app.save(supportTickets)
    }

    // 4. Campos adicionais em groups: pinned_message (relation para group_messages) e moderators (relation para users)
    const groupsColl = app.findCollectionByNameOrId('groups')
    const groupMessagesColl = app.findCollectionByNameOrId('group_messages')
    let groupsDirty = false

    const hasPinned = groupsColl.fields.find((f) => f.name === 'pinned_message')
    if (!hasPinned) {
      groupsColl.fields.push(
        new Field({
          name: 'pinned_message',
          type: 'relation',
          required: false,
          collectionId: groupMessagesColl.id,
          cascadeDelete: false,
          maxSelect: 1,
        }),
      )
      groupsDirty = true
    }

    const hasModerators = groupsColl.fields.find((f) => f.name === 'moderators')
    if (!hasModerators) {
      groupsColl.fields.push(
        new Field({
          name: 'moderators',
          type: 'relation',
          required: false,
          collectionId: usersId,
          cascadeDelete: false,
          maxSelect: 50,
        }),
      )
      groupsDirty = true
    }

    // Ajustar updateRule de groups para permitir que o dono ou moderador do grupo atualize (por ex: fixar msg ou nome)
    groupsColl.updateRule =
      "@request.auth.id != '' && (owner = @request.auth.id || moderators ?= @request.auth.id)"
    groupsDirty = true

    if (groupsDirty) {
      app.save(groupsColl)
    }

    // 5. Ajustar group_messages deleteRule para permitir que:
    // - O autor da msg delete (@request.auth.id = sender)
    // - O dono do grupo delete (group.owner = @request.auth.id)
    // - Um moderador do grupo delete (group.moderators ?= @request.auth.id)
    groupMessagesColl.deleteRule =
      "@request.auth.id != '' && (sender = @request.auth.id || group.owner = @request.auth.id || group.moderators ?= @request.auth.id)"
    app.save(groupMessagesColl)
  },
  (app) => {
    for (const name of ['support_tickets', 'hidden_posts', 'saved_posts']) {
      try {
        app.delete(app.findCollectionByNameOrId(name))
      } catch (_) {}
    }
  },
)
