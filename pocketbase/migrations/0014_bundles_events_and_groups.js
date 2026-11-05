migrate(
  (app) => {
    const usersId = '_pb_users_auth_'
    const postsId = app.findCollectionByNameOrId('posts').id
    const communitiesId = app.findCollectionByNameOrId('communities').id

    // 1. post_bundles: pacotes de 2+ posts pagos criados pelo autor
    if (!app.hasTable('post_bundles')) {
      const postBundles = new Collection({
        name: 'post_bundles',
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
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'title', type: 'text', required: true },
          { name: 'description', type: 'text' },
          {
            name: 'posts',
            type: 'relation',
            required: true,
            collectionId: postsId,
            minSelect: 2,
            maxSelect: 20,
          },
          { name: 'price_cents', type: 'number', required: true, onlyInt: true, min: 100 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_post_bundles_author ON post_bundles (author)'],
      })
      app.save(postBundles)
    }

    // 2. bundle_purchases: compras simuladas de pacotes
    if (!app.hasTable('bundle_purchases')) {
      const bundlesId = app.findCollectionByNameOrId('post_bundles').id
      const bundlePurchases = new Collection({
        name: 'bundle_purchases',
        type: 'base',
        listRule: "@request.auth.id != '' && buyer = @request.auth.id",
        viewRule: "@request.auth.id != '' && buyer = @request.auth.id",
        createRule: "@request.auth.id != '' && buyer = @request.auth.id",
        updateRule: '',
        deleteRule: "@request.auth.id != '' && buyer = @request.auth.id",
        fields: [
          {
            name: 'bundle',
            type: 'relation',
            required: true,
            collectionId: bundlesId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'buyer',
            type: 'relation',
            required: true,
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'price_cents', type: 'number', onlyInt: true, min: 0 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_bundle_purchases_bundle_buyer ON bundle_purchases (bundle, buyer)',
          'CREATE INDEX idx_bundle_purchases_buyer ON bundle_purchases (buyer)',
        ],
      })
      app.save(bundlePurchases)
    }

    // 3. events: sistema de eventos
    if (!app.hasTable('events')) {
      const events = new Collection({
        name: 'events',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != '' && creator = @request.auth.id",
        updateRule: "@request.auth.id != '' && creator = @request.auth.id",
        deleteRule: "@request.auth.id != '' && creator = @request.auth.id",
        fields: [
          {
            name: 'creator',
            type: 'relation',
            required: true,
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'title', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'event_date', type: 'date', required: true },
          {
            name: 'category',
            type: 'select',
            required: true,
            values: ['live', 'meetup', 'gaming', 'podcast', 'outro'],
            maxSelect: 1,
          },
          { name: 'image', type: 'file', maxSelect: 1, maxSize: 5242880 },
          { name: 'link', type: 'url' },
          {
            name: 'community',
            type: 'relation',
            required: false,
            collectionId: communitiesId,
            cascadeDelete: false,
            maxSelect: 1,
          },
          { name: 'is_cancelled', type: 'bool' },
          { name: 'attendees_count', type: 'number', onlyInt: true, min: 0 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_events_creator ON events (creator)',
          'CREATE INDEX idx_events_date ON events (event_date)',
        ],
      })
      app.save(events)
    }

    // 4. event_attendees: participantes de eventos
    if (!app.hasTable('event_attendees')) {
      const eventsId = app.findCollectionByNameOrId('events').id
      const eventAttendees = new Collection({
        name: 'event_attendees',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: "@request.auth.id != '' && user = @request.auth.id",
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'event',
            type: 'relation',
            required: true,
            collectionId: eventsId,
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
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_event_attendees_event_user ON event_attendees (event, user)',
          'CREATE INDEX idx_event_attendees_event ON event_attendees (event)',
        ],
      })
      app.save(eventAttendees)
    }

    // 5. groups: grupos com chat
    if (!app.hasTable('groups')) {
      const groups = new Collection({
        name: 'groups',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != '' && owner = @request.auth.id",
        updateRule: "@request.auth.id != '' && owner = @request.auth.id",
        deleteRule: "@request.auth.id != '' && owner = @request.auth.id",
        fields: [
          {
            name: 'owner',
            type: 'relation',
            required: true,
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'image', type: 'file', maxSelect: 1, maxSize: 5242880 },
          {
            name: 'members',
            type: 'relation',
            required: false,
            collectionId: usersId,
            maxSelect: 200,
          },
          { name: 'last_message_text', type: 'text' },
          { name: 'last_message_time', type: 'date' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_groups_owner ON groups (owner)'],
      })
      app.save(groups)
    }

    // 6. group_messages: mensagens dentro de um grupo
    if (!app.hasTable('group_messages')) {
      const groupsId = app.findCollectionByNameOrId('groups').id
      const groupMessages = new Collection({
        name: 'group_messages',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && sender = @request.auth.id",
        updateRule: "@request.auth.id != '' && sender = @request.auth.id",
        deleteRule: "@request.auth.id != '' && sender = @request.auth.id",
        fields: [
          {
            name: 'group',
            type: 'relation',
            required: true,
            collectionId: groupsId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'sender',
            type: 'relation',
            required: true,
            collectionId: usersId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'text', type: 'text', required: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_group_messages_group ON group_messages (group, created)'],
      })
      app.save(groupMessages)
    }
  },
  (app) => {
    for (const name of [
      'group_messages',
      'groups',
      'event_attendees',
      'events',
      'bundle_purchases',
      'post_bundles',
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(name))
      } catch (_) {}
    }
  },
)
