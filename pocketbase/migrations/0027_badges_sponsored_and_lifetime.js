/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const posts = app.findCollectionByNameOrId('posts')
    const subscriptions = app.findCollectionByNameOrId('subscriptions')

    // 1. Campos extras em 'users' para vitrine de badges destacados (JSON array de strings com ids dos badges)
    if (users) {
      if (!users.fields.getByName('featured_badges')) {
        users.fields.add(
          new JSONField({
            name: 'featured_badges',
            required: false,
          }),
        )
      }
      app.save(users)
    }

    // 2. Campos extras em 'posts' para posts patrocinados
    if (posts) {
      if (!posts.fields.getByName('is_sponsored')) {
        posts.fields.add(
          new BoolField({
            name: 'is_sponsored',
          }),
        )
      }
      if (!posts.fields.getByName('sponsor_name')) {
        posts.fields.add(
          new TextField({
            name: 'sponsor_name',
            required: false,
          }),
        )
      }
      if (!posts.fields.getByName('sponsor_amount_cents')) {
        posts.fields.add(
          new NumberField({
            name: 'sponsor_amount_cents',
            required: false,
          }),
        )
      }
      app.save(posts)
    }

    // 3. Campos extras em 'subscriptions' para assinatura vitalícia (lifetime)
    if (subscriptions) {
      if (!subscriptions.fields.getByName('is_lifetime')) {
        subscriptions.fields.add(
          new BoolField({
            name: 'is_lifetime',
          }),
        )
      }
      app.save(subscriptions)
    }
  },
  (app) => {
    // Reversão segura
    const users = app.findCollectionByNameOrId('users')
    if (users && users.fields.getByName('featured_badges')) {
      users.fields.removeByName('featured_badges')
      app.save(users)
    }
    const posts = app.findCollectionByNameOrId('posts')
    if (posts) {
      if (posts.fields.getByName('is_sponsored')) posts.fields.removeByName('is_sponsored')
      if (posts.fields.getByName('sponsor_name')) posts.fields.removeByName('sponsor_name')
      if (posts.fields.getByName('sponsor_amount_cents'))
        posts.fields.removeByName('sponsor_amount_cents')
      app.save(posts)
    }
    const subscriptions = app.findCollectionByNameOrId('subscriptions')
    if (subscriptions && subscriptions.fields.getByName('is_lifetime')) {
      subscriptions.fields.removeByName('is_lifetime')
      app.save(subscriptions)
    }
  },
)
