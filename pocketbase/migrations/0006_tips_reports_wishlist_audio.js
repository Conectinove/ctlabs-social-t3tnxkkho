migrate(
  (app) => {
    // --- posts: campo de áudio (gravado no navegador via MediaRecorder ou anexado) ---
    const posts = app.findCollectionByNameOrId('posts')
    if (!posts.fields.getByName('audio')) {
      posts.fields.add(
        new FileField({
          name: 'audio',
          maxSelect: 1,
          maxSize: 26214400, // 25 MB
          mimeTypes: [
            'audio/mpeg',
            'audio/ogg',
            'audio/mp4',
            'audio/x-m4a',
            'audio/aac',
            'audio/wav',
            'audio/webm',
          ],
        }),
      )
    }
    // estende a trava de campos do updateRule: só o autor muda mídia/monetização
    posts.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || (@request.body.author:changed = false && @request.body.community:changed = false && @request.body.content:changed = false && @request.body.image:changed = false && @request.body.video:changed = false && @request.body.audio:changed = false && @request.body.gif_url:changed = false && @request.body.poll_question:changed = false && @request.body.poll_options:changed = false && @request.body.is_exclusive:changed = false && @request.body.is_paid:changed = false && @request.body.price_cents:changed = false && @request.body.is_live_post:changed = false && @request.body.stream_title:changed = false && @request.body.stream_url:changed = false && @request.body.stream_platform:changed = false))"
    app.save(posts)

    const usersId = '_pb_users_auth_'
    const postsId = app.findCollectionByNameOrId('posts').id
    const productsId = app.findCollectionByNameOrId('products').id

    // --- tips: gorjetas simuladas para criadores (valor em centavos) ---
    if (!app.hasTable('tips')) {
      const tips = new Collection({
        name: 'tips',
        type: 'base',
        listRule:
          "@request.auth.id != '' && (sender = @request.auth.id || creator = @request.auth.id)",
        viewRule:
          "@request.auth.id != '' && (sender = @request.auth.id || creator = @request.auth.id)",
        createRule:
          "@request.auth.id != '' && sender = @request.auth.id && creator != @request.auth.id",
        updateRule: null,
        deleteRule: "@request.auth.id != '' && sender = @request.auth.id",
        fields: [
          {
            name: 'sender',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          {
            name: 'creator',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          {
            name: 'post',
            type: 'relation',
            required: false,
            collectionId: postsId,
            maxSelect: 1,
          },
          { name: 'amount_cents', type: 'number', required: true, onlyInt: true, min: 1 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_tips_sender ON tips (sender)',
          'CREATE INDEX idx_tips_creator ON tips (creator)',
        ],
      })
      app.save(tips)
    }

    // --- reports: denúncias de posts (apenas registro, sem moderação automática) ---
    if (!app.hasTable('reports')) {
      const reports = new Collection({
        name: 'reports',
        type: 'base',
        listRule: "@request.auth.id != '' && reporter = @request.auth.id",
        viewRule: "@request.auth.id != '' && reporter = @request.auth.id",
        createRule: "@request.auth.id != '' && reporter = @request.auth.id",
        updateRule: null,
        deleteRule: "@request.auth.id != '' && reporter = @request.auth.id",
        fields: [
          {
            name: 'post',
            type: 'relation',
            required: true,
            collectionId: postsId,
            maxSelect: 1,
            cascadeDelete: true,
          },
          {
            name: 'reporter',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          {
            name: 'reason',
            type: 'select',
            required: true,
            values: ['spam', 'assedio', 'inadequado', 'fake', 'outro'],
            maxSelect: 1,
          },
          { name: 'details', type: 'text', max: 1000 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_reports_reporter ON reports (reporter)',
          'CREATE INDEX idx_reports_post ON reports (post)',
        ],
      })
      app.save(reports)
    }

    // --- wishlist: produtos salvos pelo usuário (chave única user+product) ---
    if (!app.hasTable('wishlist')) {
      const wishlist = new Collection({
        name: 'wishlist',
        type: 'base',
        listRule: "@request.auth.id != '' && user = @request.auth.id",
        viewRule: "@request.auth.id != '' && user = @request.auth.id",
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: null,
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
            cascadeDelete: true,
          },
          {
            name: 'product',
            type: 'relation',
            required: true,
            collectionId: productsId,
            maxSelect: 1,
            cascadeDelete: true,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_wishlist_user_product ON wishlist (user, product)',
          'CREATE INDEX idx_wishlist_user ON wishlist (user)',
        ],
      })
      app.save(wishlist)
    }
  },
  (app) => {
    for (const name of ['wishlist', 'reports', 'tips']) {
      try {
        app.delete(app.findCollectionByNameOrId(name))
      } catch (_) {}
    }

    const posts = app.findCollectionByNameOrId('posts')
    if (posts.fields.getByName('audio')) posts.fields.removeByName('audio')
    app.save(posts)
  },
)
