migrate(
  (app) => {
    // 1. Atualizar campos da coleção 'users' para incluir username, bio, banner, is_live, stream_title, stream_url, stream_started, followers_count, following_count
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    // Regras de users: permitir listagem e visualização públicas para perfis funcionarem
    users.listRule = ''
    users.viewRule = ''
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    users.deleteRule = 'id = @request.auth.id'

    if (!users.fields.getByName('username')) {
      users.fields.add(new TextField({ name: 'username', required: false }))
    }
    if (!users.fields.getByName('bio')) {
      users.fields.add(new TextField({ name: 'bio', required: false }))
    }
    if (!users.fields.getByName('banner')) {
      users.fields.add(
        new FileField({
          name: 'banner',
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        }),
      )
    }
    if (!users.fields.getByName('is_live')) {
      users.fields.add(new BoolField({ name: 'is_live' }))
    }
    if (!users.fields.getByName('stream_title')) {
      users.fields.add(new TextField({ name: 'stream_title', required: false }))
    }
    if (!users.fields.getByName('stream_url')) {
      users.fields.add(new TextField({ name: 'stream_url', required: false }))
    }
    if (!users.fields.getByName('stream_started')) {
      users.fields.add(new DateField({ name: 'stream_started', required: false }))
    }
    if (!users.fields.getByName('verified')) {
      users.fields.add(new BoolField({ name: 'verified' }))
    }
    app.save(users)

    // 2. Coleção de Comunidades
    const communities = new Collection({
      name: 'communities',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != '' && owner = @request.auth.id",
      deleteRule: "@request.auth.id != '' && owner = @request.auth.id",
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'slug', type: 'text', required: true },
        { name: 'description', type: 'text', required: false },
        {
          name: 'image',
          type: 'file',
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        },
        {
          name: 'banner',
          type: 'file',
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        },
        {
          name: 'owner',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'members_count', type: 'number', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_communities_slug ON communities (slug)'],
    })
    app.save(communities)

    const commId = app.findCollectionByNameOrId('communities').id

    // 3. Coleção de Membros de Comunidades
    const communityMembers = new Collection({
      name: 'community_members',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != '' && user = @request.auth.id",
      updateRule: "@request.auth.id != '' && user = @request.auth.id",
      deleteRule: "@request.auth.id != '' && user = @request.auth.id",
      fields: [
        {
          name: 'community',
          type: 'relation',
          required: true,
          collectionId: commId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'role', type: 'text', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_comm_user ON community_members (community, user)'],
    })
    app.save(communityMembers)

    // 4. Coleção de Posts / Publicações
    const posts = new Collection({
      name: 'posts',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != '' && author = @request.auth.id",
      updateRule: "@request.auth.id != '' && author = @request.auth.id",
      deleteRule: "@request.auth.id != '' && author = @request.auth.id",
      fields: [
        {
          name: 'author',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'community',
          type: 'relation',
          required: false,
          collectionId: commId,
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'content', type: 'text', required: false },
        {
          name: 'image',
          type: 'file',
          maxSelect: 1,
          maxSize: 10485760,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        },
        { name: 'is_live_post', type: 'bool' },
        { name: 'stream_title', type: 'text', required: false },
        { name: 'stream_url', type: 'text', required: false },
        { name: 'stream_platform', type: 'text', required: false },
        { name: 'likes_count', type: 'number', required: false },
        { name: 'comments_count', type: 'number', required: false },
        { name: 'shares_count', type: 'number', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_posts_author ON posts (author)',
        'CREATE INDEX idx_posts_community ON posts (community)',
      ],
    })
    app.save(posts)

    const postsId = app.findCollectionByNameOrId('posts').id

    // 5. Coleção de Curtidas (Likes)
    const likes = new Collection({
      name: 'likes',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != '' && user = @request.auth.id",
      updateRule: "@request.auth.id != '' && user = @request.auth.id",
      deleteRule: "@request.auth.id != '' && user = @request.auth.id",
      fields: [
        {
          name: 'post',
          type: 'relation',
          required: true,
          collectionId: postsId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_likes_post_user ON likes (post, user)'],
    })
    app.save(likes)

    // 6. Coleção de Comentários
    const comments = new Collection({
      name: 'comments',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != '' && author = @request.auth.id",
      updateRule: "@request.auth.id != '' && author = @request.auth.id",
      deleteRule: "@request.auth.id != '' && author = @request.auth.id",
      fields: [
        {
          name: 'post',
          type: 'relation',
          required: true,
          collectionId: postsId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'author',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'content', type: 'text', required: true },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_comments_post ON comments (post)'],
    })
    app.save(comments)

    // 7. Coleção de Seguidores (Follows)
    const follows = new Collection({
      name: 'follows',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != '' && follower = @request.auth.id",
      updateRule: "@request.auth.id != '' && follower = @request.auth.id",
      deleteRule: "@request.auth.id != '' && follower = @request.auth.id",
      fields: [
        {
          name: 'follower',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'following',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_follows_pair ON follows (follower, following)'],
    })
    app.save(follows)

    // 8. Coleção de Mensagens
    const messages = new Collection({
      name: 'messages',
      type: 'base',
      listRule:
        "@request.auth.id != '' && (sender = @request.auth.id || recipient = @request.auth.id)",
      viewRule:
        "@request.auth.id != '' && (sender = @request.auth.id || recipient = @request.auth.id)",
      createRule: "@request.auth.id != '' && sender = @request.auth.id",
      updateRule:
        "@request.auth.id != '' && (sender = @request.auth.id || recipient = @request.auth.id)",
      deleteRule: "@request.auth.id != '' && sender = @request.auth.id",
      fields: [
        {
          name: 'sender',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'recipient',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'text', type: 'text', required: true },
        { name: 'read', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_messages_pair ON messages (sender, recipient)'],
    })
    app.save(messages)

    // 9. Coleção de Notificações
    const notifications = new Collection({
      name: 'notifications',
      type: 'base',
      listRule: "@request.auth.id != '' && user = @request.auth.id",
      viewRule: "@request.auth.id != '' && user = @request.auth.id",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != '' && user = @request.auth.id",
      deleteRule: "@request.auth.id != '' && user = @request.auth.id",
      fields: [
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'actor',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'type', type: 'text', required: true }, // 'like', 'comment', 'follow'
        {
          name: 'post',
          type: 'relation',
          required: false,
          collectionId: postsId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'read', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_notifications_user ON notifications (user)'],
    })
    app.save(notifications)
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('notifications'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('messages'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('follows'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('comments'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('likes'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('posts'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('community_members'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('communities'))
    } catch (_) {}
  },
)
