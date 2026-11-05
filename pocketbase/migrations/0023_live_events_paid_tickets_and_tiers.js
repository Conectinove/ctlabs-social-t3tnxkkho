/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Atualizar a coleção 'events' com campos para eventos ao vivo e ingressos pagos
    const events = app.findCollectionByNameOrId('events')
    if (events) {
      if (!events.fields.getByName('is_paid')) {
        events.fields.add(
          new BoolField({
            name: 'is_paid',
          }),
        )
      }
      if (!events.fields.getByName('price_cents')) {
        events.fields.add(
          new NumberField({
            name: 'price_cents',
            min: 0,
          }),
        )
      }
      if (!events.fields.getByName('is_live')) {
        events.fields.add(
          new BoolField({
            name: 'is_live',
          }),
        )
      }
      if (!events.fields.getByName('stream_platform')) {
        events.fields.add(
          new SelectField({
            name: 'stream_platform',
            maxSelect: 1,
            values: ['twitch', 'kick', 'youtube'],
          }),
        )
      }
      if (!events.fields.getByName('stream_channel')) {
        events.fields.add(
          new TextField({
            name: 'stream_channel',
          }),
        )
      }
      app.save(events)
    }

    // 2. Atualizar 'event_attendees' com campos de compra/pagamento
    const attendees = app.findCollectionByNameOrId('event_attendees')
    if (attendees) {
      if (!attendees.fields.getByName('price_cents')) {
        attendees.fields.add(
          new NumberField({
            name: 'price_cents',
            min: 0,
          }),
        )
      }
      if (!attendees.fields.getByName('payment_method')) {
        attendees.fields.add(
          new TextField({
            name: 'payment_method',
          }),
        )
      }
      if (!attendees.fields.getByName('is_paid_ticket')) {
        attendees.fields.add(
          new BoolField({
            name: 'is_paid_ticket',
          }),
        )
      }
      // Permitir listagem para criadores verem os participantes de seus eventos
      attendees.listRule = "@request.auth.id != ''"
      attendees.viewRule = "@request.auth.id != ''"
      app.save(attendees)
    }

    // 3. Atualizar 'users' com subscription_tiers (JSON com array de tiers: Bronze, Prata, Ouro)
    const users = app.findCollectionByNameOrId('users')
    if (users) {
      if (!users.fields.getByName('subscription_tiers')) {
        users.fields.add(
          new JSONField({
            name: 'subscription_tiers',
          }),
        )
      }
      app.save(users)
    }

    // 4. Atualizar 'subscriptions' com tier_id e tier_name
    const subs = app.findCollectionByNameOrId('subscriptions')
    if (subs) {
      if (!subs.fields.getByName('tier_id')) {
        subs.fields.add(
          new TextField({
            name: 'tier_id',
          }),
        )
      }
      if (!subs.fields.getByName('tier_name')) {
        subs.fields.add(
          new TextField({
            name: 'tier_name',
          }),
        )
      }
      app.save(subs)
    }
  },
  (app) => {
    // Reversão
    const events = app.findCollectionByNameOrId('events')
    if (events) {
      try {
        events.fields.removeByName('is_paid')
      } catch {}
      try {
        events.fields.removeByName('price_cents')
      } catch {}
      try {
        events.fields.removeByName('is_live')
      } catch {}
      try {
        events.fields.removeByName('stream_platform')
      } catch {}
      try {
        events.fields.removeByName('stream_channel')
      } catch {}
      app.save(events)
    }
    const attendees = app.findCollectionByNameOrId('event_attendees')
    if (attendees) {
      try {
        attendees.fields.removeByName('price_cents')
      } catch {}
      try {
        attendees.fields.removeByName('payment_method')
      } catch {}
      try {
        attendees.fields.removeByName('is_paid_ticket')
      } catch {}
      app.save(attendees)
    }
    const users = app.findCollectionByNameOrId('users')
    if (users) {
      try {
        users.fields.removeByName('subscription_tiers')
      } catch {}
      app.save(users)
    }
    const subs = app.findCollectionByNameOrId('subscriptions')
    if (subs) {
      try {
        subs.fields.removeByName('tier_id')
      } catch {}
      try {
        subs.fields.removeByName('tier_name')
      } catch {}
      app.save(subs)
    }
  },
)
