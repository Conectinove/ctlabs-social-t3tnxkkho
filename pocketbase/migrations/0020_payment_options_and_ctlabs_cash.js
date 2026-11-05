migrate(
  (app) => {
    const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')
    const subsColl = app.findCollectionByNameOrId('subscriptions')
    const tipsColl = app.findCollectionByNameOrId('tips')
    const postPurchasesColl = app.findCollectionByNameOrId('post_purchases')
    const bundlePurchasesColl = app.findCollectionByNameOrId('bundle_purchases')
    const ordersColl = app.findCollectionByNameOrId('orders')
    const groupPaymentsColl = app.findCollectionByNameOrId('group_payments')

    // 1. Campo ctlabs_cash (número em centavos de saldo simulado) na coleção de usuários
    if (!usersColl.fields.getByName('ctlabs_cash')) {
      usersColl.fields.add(
        new NumberField({
          name: 'ctlabs_cash',
          required: false,
          onlyInt: true,
          min: 0,
        }),
      )
      app.save(usersColl)
    }

    // 2. Campo payment_method (pix | credit_card | boleto | paypal | ctlabs_cash) nas coleções de transações
    const collectionsWithPaymentMethod = [
      subsColl,
      tipsColl,
      postPurchasesColl,
      bundlePurchasesColl,
      ordersColl,
      groupPaymentsColl,
    ]

    for (const coll of collectionsWithPaymentMethod) {
      if (!coll.fields.getByName('payment_method')) {
        coll.fields.add(
          new TextField({
            name: 'payment_method',
            required: false,
          }),
        )
        app.save(coll)
      }
    }
  },
  (app) => {
    try {
      const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')
      const cashField = usersColl.fields.getByName('ctlabs_cash')
      if (cashField) {
        usersColl.fields.remove(cashField)
        app.save(usersColl)
      }
    } catch (_) {}

    const collNames = [
      'subscriptions',
      'tips',
      'post_purchases',
      'bundle_purchases',
      'orders',
      'group_payments',
    ]

    for (const name of collNames) {
      try {
        const coll = app.findCollectionByNameOrId(name)
        const pmField = coll.fields.getByName('payment_method')
        if (pmField) {
          coll.fields.remove(pmField)
          app.save(coll)
        }
      } catch (_) {}
    }
  },
)
