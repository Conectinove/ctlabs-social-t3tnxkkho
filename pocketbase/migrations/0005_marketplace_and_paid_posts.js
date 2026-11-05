migrate(
  (app) => {
    // --- posts: post pago avulso (preço em centavos, escolhido pelo criador) ---
    const posts = app.findCollectionByNameOrId('posts')
    if (!posts.fields.getByName('is_paid')) {
      posts.fields.add(new BoolField({ name: 'is_paid' }))
    }
    if (!posts.fields.getByName('price_cents')) {
      posts.fields.add(new NumberField({ name: 'price_cents', onlyInt: true, min: 0 }))
    }
    // estende a trava de campos do updateRule: só o autor muda monetização
    posts.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || (@request.body.author:changed = false && @request.body.community:changed = false && @request.body.content:changed = false && @request.body.image:changed = false && @request.body.video:changed = false && @request.body.gif_url:changed = false && @request.body.poll_question:changed = false && @request.body.poll_options:changed = false && @request.body.is_exclusive:changed = false && @request.body.is_paid:changed = false && @request.body.price_cents:changed = false && @request.body.is_live_post:changed = false && @request.body.stream_title:changed = false && @request.body.stream_url:changed = false && @request.body.stream_platform:changed = false))"
    app.save(posts)

    // --- users: plataforma onde o usuário transmite (twitch/kick/youtube) ---
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!users.fields.getByName('stream_platform')) {
      users.fields.add(
        new SelectField({
          name: 'stream_platform',
          values: ['twitch', 'kick', 'youtube'],
          maxSelect: 1,
        }),
      )
    }
    app.save(users)

    // --- products: anúncios do marketplace ---
    if (!app.hasTable('products')) {
      const usersId = '_pb_users_auth_'
      const communitiesId = app.findCollectionByNameOrId('communities').id
      const products = new Collection({
        name: 'products',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != '' && seller = @request.auth.id",
        updateRule: "@request.auth.id != '' && seller = @request.auth.id",
        deleteRule: "@request.auth.id != '' && seller = @request.auth.id",
        fields: [
          {
            name: 'seller',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          { name: 'title', type: 'text', required: true, max: 120 },
          { name: 'description', type: 'text', max: 2000 },
          { name: 'price_cents', type: 'number', required: false, onlyInt: true, min: 0 },
          {
            name: 'image',
            type: 'file',
            maxSelect: 1,
            maxSize: 5242880,
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
          },
          {
            name: 'community',
            type: 'relation',
            required: false,
            collectionId: communitiesId,
            maxSelect: 1,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_products_seller ON products (seller)'],
      })
      app.save(products)
    }

    // --- orders: pedidos simulados do marketplace ---
    if (!app.hasTable('orders')) {
      const usersId = '_pb_users_auth_'
      const productsId = app.findCollectionByNameOrId('products').id
      const orders = new Collection({
        name: 'orders',
        type: 'base',
        listRule:
          "@request.auth.id != '' && (buyer = @request.auth.id || seller = @request.auth.id)",
        viewRule:
          "@request.auth.id != '' && (buyer = @request.auth.id || seller = @request.auth.id)",
        createRule: "@request.auth.id != '' && buyer = @request.auth.id",
        updateRule: '',
        deleteRule: '',
        fields: [
          {
            name: 'buyer',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          {
            name: 'product',
            type: 'relation',
            required: true,
            collectionId: productsId,
            maxSelect: 1,
            cascadeDelete: true,
          },
          {
            name: 'seller',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          { name: 'price_cents', type: 'number', onlyInt: true, min: 0 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_orders_buyer ON orders (buyer)'],
      })
      app.save(orders)
    }

    // --- post_purchases: desbloqueios simulados de posts pagos ---
    if (!app.hasTable('post_purchases')) {
      const usersId = '_pb_users_auth_'
      const postsId = app.findCollectionByNameOrId('posts').id
      const postPurchases = new Collection({
        name: 'post_purchases',
        type: 'base',
        listRule: "@request.auth.id != '' && buyer = @request.auth.id",
        viewRule: "@request.auth.id != '' && buyer = @request.auth.id",
        createRule: "@request.auth.id != '' && buyer = @request.auth.id",
        updateRule: '',
        deleteRule: "@request.auth.id != '' && buyer = @request.auth.id",
        fields: [
          {
            name: 'post',
            type: 'relation',
            required: true,
            collectionId: postsId,
            maxSelect: 1,
          },
          {
            name: 'buyer',
            type: 'relation',
            required: true,
            collectionId: usersId,
            maxSelect: 1,
          },
          { name: 'price_cents', type: 'number', onlyInt: true, min: 0 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_post_purchases_post_buyer ON post_purchases (post, buyer)',
          'CREATE INDEX idx_post_purchases_buyer ON post_purchases (buyer)',
        ],
      })
      app.save(postPurchases)
    }
  },
  (app) => {
    for (const name of ['post_purchases', 'orders', 'products']) {
      try {
        app.delete(app.findCollectionByNameOrId(name))
      } catch (_) {}
    }

    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('stream_platform')) users.fields.removeByName('stream_platform')
    app.save(users)

    const posts = app.findCollectionByNameOrId('posts')
    for (const name of ['is_paid', 'price_cents']) {
      if (posts.fields.getByName(name)) posts.fields.removeByName(name)
    }
    app.save(posts)
  },
)
