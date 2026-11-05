migrate(
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')

    if (!posts.fields.getByName('title')) {
      posts.fields.add(new TextField({ name: 'title' }))
    }
    if (!posts.fields.getByName('reposts_count')) {
      posts.fields.add(new NumberField({ name: 'reposts_count', min: 0, onlyInt: true }))
    }
    if (!posts.fields.getByName('repost_of')) {
      posts.fields.add(
        new RelationField({
          name: 'repost_of',
          collectionId: posts.id,
          maxSelect: 1,
        }),
      )
    }

    // Permitir que outros usuários incrementem reposts_count no post original
    posts.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || (@request.body.author:changed = false && @request.body.community:changed = false && @request.body.content:changed = false && @request.body.image:changed = false && @request.body.video:changed = false && @request.body.audio:changed = false && @request.body.gif_url:changed = false && @request.body.poll_question:changed = false && @request.body.poll_options:changed = false && @request.body.is_exclusive:changed = false && @request.body.is_paid:changed = false && @request.body.price_cents:changed = false && @request.body.is_live_post:changed = false && @request.body.stream_title:changed = false && @request.body.stream_url:changed = false && @request.body.stream_platform:changed = false && @request.body.title:changed = false && @request.body.repost_of:changed = false))"

    app.save(posts)

    // Notificações: campo opcional amount_cents para gorjetas e compras
    const notifications = app.findCollectionByNameOrId('notifications')
    if (!notifications.fields.getByName('amount_cents')) {
      notifications.fields.add(new NumberField({ name: 'amount_cents', min: 0, onlyInt: true }))
    }
    app.save(notifications)
  },
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    for (const name of ['title', 'reposts_count', 'repost_of']) {
      if (posts.fields.getByName(name)) posts.fields.removeByName(name)
    }
    app.save(posts)

    const notifications = app.findCollectionByNameOrId('notifications')
    if (notifications.fields.getByName('amount_cents')) {
      notifications.fields.removeByName('amount_cents')
    }
    app.save(notifications)
  },
)
