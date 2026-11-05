migrate(
  (app) => {
    const usersId = '_pb_users_auth_'
    const groupsColl = app.findCollectionByNameOrId('groups')

    // 1. Campos extras em groups: is_paid (bool), price_cents (number), vips (relation users), collaborators (relation users)
    if (!groupsColl.fields.getByName('is_paid')) {
      groupsColl.fields.add(
        new BoolField({
          name: 'is_paid',
          required: false,
        }),
      )
    }

    if (!groupsColl.fields.getByName('price_cents')) {
      groupsColl.fields.add(
        new NumberField({
          name: 'price_cents',
          required: false,
          onlyInt: true,
          min: 0,
        }),
      )
    }

    if (!groupsColl.fields.getByName('vips')) {
      groupsColl.fields.add(
        new RelationField({
          name: 'vips',
          required: false,
          collectionId: usersId,
          cascadeDelete: false,
          maxSelect: 100,
        }),
      )
    }

    if (!groupsColl.fields.getByName('collaborators')) {
      groupsColl.fields.add(
        new RelationField({
          name: 'collaborators',
          required: false,
          collectionId: usersId,
          cascadeDelete: false,
          maxSelect: 100,
        }),
      )
    }

    app.save(groupsColl)

    // 2. group_payments: pagamentos simulados de entrada em grupos pagos
    if (!app.hasTable('group_payments')) {
      const groupPayments = new Collection({
        name: 'group_payments',
        type: 'base',
        listRule:
          "@request.auth.id != '' && (user = @request.auth.id || group.owner = @request.auth.id)",
        viewRule:
          "@request.auth.id != '' && (user = @request.auth.id || group.owner = @request.auth.id)",
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'group',
            type: 'relation',
            required: true,
            collectionId: groupsColl.id,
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
          {
            name: 'amount_cents',
            type: 'number',
            required: false,
            onlyInt: true,
            min: 0,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_group_payments_group_user ON group_payments (group, user)',
          'CREATE INDEX idx_group_payments_group ON group_payments (group)',
          'CREATE INDEX idx_group_payments_user ON group_payments (user)',
        ],
      })
      app.save(groupPayments)
    }
  },
  (app) => {
    try {
      const groupPayments = app.findCollectionByNameOrId('group_payments')
      app.delete(groupPayments)
    } catch (_) {}

    try {
      const groupsColl = app.findCollectionByNameOrId('groups')
      const fieldsToRemove = ['is_paid', 'price_cents', 'vips', 'collaborators']
      for (const f of fieldsToRemove) {
        const field = groupsColl.fields.getByName(f)
        if (field) {
          groupsColl.fields.remove(field)
        }
      }
      app.save(groupsColl)
    } catch (_) {}
  },
)
