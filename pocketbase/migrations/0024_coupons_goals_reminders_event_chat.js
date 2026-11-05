/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const events = app.findCollectionByNameOrId('events')

    // 1. Campos extras em 'users': monthly_revenue_goal_cents
    if (users) {
      if (!users.fields.getByName('monthly_revenue_goal_cents')) {
        users.fields.add(
          new NumberField({
            name: 'monthly_revenue_goal_cents',
            min: 0,
          }),
        )
      }
      app.save(users)
    }

    // 2. Campos extras em 'subscriptions': gifted_by e is_gift
    const subs = app.findCollectionByNameOrId('subscriptions')
    if (subs) {
      if (!subs.fields.getByName('gifted_by')) {
        subs.fields.add(
          new RelationField({
            name: 'gifted_by',
            collectionId: users.id,
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
      }
      if (!subs.fields.getByName('is_gift')) {
        subs.fields.add(
          new BoolField({
            name: 'is_gift',
          }),
        )
      }
      app.save(subs)
    }

    // 3. Coleção 'creator_coupons' para cupons de desconto
    let coupons = null
    try {
      coupons = app.findCollectionByNameOrId('creator_coupons')
    } catch (_) {}

    if (!coupons) {
      const collection = new Collection({
        name: 'creator_coupons',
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
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'code',
            type: 'text',
            required: true,
          },
          {
            name: 'discount_type',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: ['percent', 'fixed_cents'],
          },
          {
            name: 'discount_value',
            type: 'number',
            required: true,
            min: 1,
          },
          {
            name: 'active',
            type: 'bool',
          },
          {
            name: 'usage_count',
            type: 'number',
            min: 0,
          },
          {
            name: 'max_uses',
            type: 'number',
            min: 0,
          },
          {
            name: 'expires_at',
            type: 'date',
          },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
          {
            name: 'updated',
            type: 'autodate',
            onCreate: true,
            onUpdate: true,
          },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_creator_coupons_creator_code ON creator_coupons (creator, code)',
          'CREATE INDEX idx_creator_coupons_code ON creator_coupons (code)',
        ],
      })
      app.save(collection)
    }

    // 4. Coleção 'event_reminders' para lembrete "Avise-me"
    let reminders = null
    try {
      reminders = app.findCollectionByNameOrId('event_reminders')
    } catch (_) {}

    if (!reminders && events) {
      const collection = new Collection({
        name: 'event_reminders',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: "@request.auth.id != '' && user = @request.auth.id",
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'event',
            type: 'relation',
            required: true,
            collectionId: events.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'notified',
            type: 'bool',
          },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
          {
            name: 'updated',
            type: 'autodate',
            onCreate: true,
            onUpdate: true,
          },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_event_reminders_user_event ON event_reminders (user, event)',
        ],
      })
      app.save(collection)
    }

    // 5. Coleção 'event_messages' para Chat do Evento (confirmados)
    let eventMessages = null
    try {
      eventMessages = app.findCollectionByNameOrId('event_messages')
    } catch (_) {}

    if (!eventMessages && events) {
      const collection = new Collection({
        name: 'event_messages',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: "@request.auth.id != '' && user = @request.auth.id",
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'event',
            type: 'relation',
            required: true,
            collectionId: events.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'content',
            type: 'text',
            required: true,
          },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
          {
            name: 'updated',
            type: 'autodate',
            onCreate: true,
            onUpdate: true,
          },
        ],
        indexes: ['CREATE INDEX idx_event_messages_event ON event_messages (event)'],
      })
      app.save(collection)
    }
  },
  (app) => {
    try {
      const m = app.findCollectionByNameOrId('event_messages')
      if (m) app.delete(m)
    } catch (_) {}
    try {
      const r = app.findCollectionByNameOrId('event_reminders')
      if (r) app.delete(r)
    } catch (_) {}
    try {
      const c = app.findCollectionByNameOrId('creator_coupons')
      if (c) app.delete(c)
    } catch (_) {}
  },
)
