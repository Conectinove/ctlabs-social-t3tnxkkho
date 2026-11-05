migrate(
  (app) => {
    // --- posts: vídeo, GIF, enquete e post exclusivo para assinantes ---
    const posts = app.findCollectionByNameOrId('posts')
    if (!posts.fields.getByName('video')) {
      posts.fields.add(
        new FileField({
          name: 'video',
          maxSelect: 1,
          maxSize: 52428800, // 50 MB
          mimeTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
        }),
      )
    }
    if (!posts.fields.getByName('gif_url')) {
      posts.fields.add(new URLField({ name: 'gif_url' }))
    }
    if (!posts.fields.getByName('poll_question')) {
      posts.fields.add(new TextField({ name: 'poll_question', max: 300 }))
    }
    if (!posts.fields.getByName('poll_options')) {
      posts.fields.add(new JSONField({ name: 'poll_options', maxSize: 8192 }))
    }
    if (!posts.fields.getByName('is_exclusive')) {
      posts.fields.add(new BoolField({ name: 'is_exclusive' }))
    }
    // estende a trava de campos do updateRule para os novos campos de conteúdo
    posts.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || (@request.body.author:changed = false && @request.body.community:changed = false && @request.body.content:changed = false && @request.body.image:changed = false && @request.body.video:changed = false && @request.body.gif_url:changed = false && @request.body.poll_question:changed = false && @request.body.poll_options:changed = false && @request.body.is_exclusive:changed = false && @request.body.is_live_post:changed = false && @request.body.stream_title:changed = false && @request.body.stream_url:changed = false && @request.body.stream_platform:changed = false))"
    app.save(posts)

    // --- users: flag de assinante (Ctlabs Premium) ---
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!users.fields.getByName('is_premium')) {
      users.fields.add(new BoolField({ name: 'is_premium' }))
    }
    app.save(users)

    // --- poll_votes: um voto por usuário em cada enquete ---
    if (!app.hasTable('poll_votes')) {
      const postsId = app.findCollectionByNameOrId('posts').id
      const usersId = '_pb_users_auth_'
      const pollVotes = new Collection({
        name: 'poll_votes',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: '',
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'post',
            type: 'relation',
            required: true,
            collectionId: postsId,
            maxSelect: 1,
          },
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          { name: 'option', type: 'number', required: false, min: 0, max: 3, onlyInt: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_poll_votes_post_user ON poll_votes (post, user)',
          'CREATE INDEX idx_poll_votes_post ON poll_votes (post)',
        ],
      })
      app.save(pollVotes)
    }

    // --- subscriptions: registro da assinatura Ctlabs Premium ---
    if (!app.hasTable('subscriptions')) {
      const usersId = '_pb_users_auth_'
      const subscriptions = new Collection({
        name: 'subscriptions',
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
            maxSelect: 1,
          },
          { name: 'plan', type: 'text', required: true },
          { name: 'price_cents', type: 'number', onlyInt: true, min: 0 },
          { name: 'active', type: 'bool' },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_subscriptions_user ON subscriptions (user)'],
      })
      app.save(subscriptions)
    }
  },
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    for (const name of ['video', 'gif_url', 'poll_question', 'poll_options', 'is_exclusive']) {
      if (posts.fields.getByName(name)) posts.fields.removeByName(name)
    }
    app.save(posts)

    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('is_premium')) users.fields.removeByName('is_premium')
    app.save(users)

    try {
      app.delete(app.findCollectionByNameOrId('poll_votes'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('subscriptions'))
    } catch (_) {}
  },
)
