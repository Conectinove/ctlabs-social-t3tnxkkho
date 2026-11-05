migrate(
  (app) => {
    const postsColl = app.findCollectionByNameOrId('posts')
    const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')

    // 1. Campo pinned booleano em posts para permitir fixar post no perfil do autor
    if (!postsColl.fields.getByName('pinned')) {
      postsColl.fields.add(
        new BoolField({
          name: 'pinned',
          required: false,
        }),
      )
      postsColl.indexes.push('CREATE INDEX idx_posts_author_pinned ON posts (author, pinned)')
      app.save(postsColl)
    }

    // 2. Campos de configuração de assinatura do criador no perfil do usuário
    let usersChanged = false
    if (!usersColl.fields.getByName('subscription_title')) {
      usersColl.fields.add(
        new TextField({
          name: 'subscription_title',
          required: false,
        }),
      )
      usersChanged = true
    }

    if (!usersColl.fields.getByName('subscription_price_cents')) {
      usersColl.fields.add(
        new NumberField({
          name: 'subscription_price_cents',
          required: false,
          onlyInt: true,
          min: 0,
        }),
      )
      usersChanged = true
    }

    if (!usersColl.fields.getByName('subscription_benefits')) {
      usersColl.fields.add(
        new JSONField({
          name: 'subscription_benefits',
          required: false,
        }),
      )
      usersChanged = true
    }

    if (!usersColl.fields.getByName('subscription_cover')) {
      usersColl.fields.add(
        new FileField({
          name: 'subscription_cover',
          required: false,
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        }),
      )
      usersChanged = true
    }

    if (!usersColl.fields.getByName('creator_community')) {
      const commColl = app.findCollectionByNameOrId('communities')
      usersColl.fields.add(
        new RelationField({
          name: 'creator_community',
          required: false,
          collectionId: commColl.id,
          cascadeDelete: false,
          maxSelect: 1,
        }),
      )
      usersChanged = true
    }

    if (usersChanged) {
      app.save(usersColl)
    }

    // 3. Atualizar collection subscriptions para suportar relação com creator caso útil
    const subsColl = app.findCollectionByNameOrId('subscriptions')
    if (!subsColl.fields.getByName('creator')) {
      subsColl.fields.add(
        new RelationField({
          name: 'creator',
          required: false,
          collectionId: usersColl.id,
          cascadeDelete: false,
          maxSelect: 1,
        }),
      )
      app.save(subsColl)
    }
  },
  (app) => {
    try {
      const postsColl = app.findCollectionByNameOrId('posts')
      const pField = postsColl.fields.getByName('pinned')
      if (pField) {
        postsColl.fields.remove(pField)
        app.save(postsColl)
      }
    } catch (_) {}

    try {
      const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')
      const fieldsToRemove = [
        'subscription_title',
        'subscription_price_cents',
        'subscription_benefits',
        'subscription_cover',
        'creator_community',
      ]
      let changed = false
      for (const fn of fieldsToRemove) {
        const f = usersColl.fields.getByName(fn)
        if (f) {
          usersColl.fields.remove(f)
          changed = true
        }
      }
      if (changed) app.save(usersColl)
    } catch (_) {}
  },
)
