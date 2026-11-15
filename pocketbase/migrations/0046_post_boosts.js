/// <reference path="../pb_data/types.d.ts" />

/**
 * Impulsionamento de publicações (SIMULADO — sem gateway real):
 * 1. Campos em posts: boost_package, boost_expires e boost_cost_cents.
 * 2. Coleção boost_transactions: cada impulsionamento pago com Ctlabs Cash
 *    vira uma transação própria de receita da plataforma, consumida pelo
 *    relatório diário de vendas como a 9ª fonte ("boosts").
 */
migrate(
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    posts.fields.add(
      new Field({
        name: 'boost_package',
        type: 'select',
        required: false,
        values: ['starter', 'alcance', 'dominio'],
        maxSelect: 1,
      }),
    )
    posts.fields.add(
      new Field({
        name: 'boost_expires',
        type: 'date',
        required: false,
      }),
    )
    posts.fields.add(
      new Field({
        name: 'boost_cost_cents',
        type: 'number',
        required: false,
      }),
    )
    app.save(posts)

    const boosts = new Collection({
      name: 'boost_transactions',
      type: 'base',
      listRule: "@request.auth.id != '' && creator = @request.auth.id",
      viewRule: "@request.auth.id != '' && creator = @request.auth.id",
      createRule: "@request.auth.id != '' && @request.body.creator = @request.auth.id",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'creator',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'post',
          type: 'relation',
          required: true,
          collectionId: app.findCollectionByNameOrId('posts').id,
          cascadeDelete: false,
          maxSelect: 1,
        },
        {
          name: 'package',
          type: 'select',
          required: true,
          values: ['starter', 'alcance', 'dominio'],
          maxSelect: 1,
        },
        { name: 'cost_cents', type: 'number', required: true },
        {
          name: 'payment_method',
          type: 'select',
          required: true,
          values: ['ctlabs_cash'],
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_boost_tx_creator ON boost_transactions (creator)',
        'CREATE INDEX idx_boost_tx_post ON boost_transactions (post)',
        'CREATE INDEX idx_boost_tx_created ON boost_transactions (created)',
      ],
    })
    app.save(boosts)
  },
  (app) => {
    try {
      const boosts = app.findCollectionByNameOrId('boost_transactions')
      if (boosts) app.delete(boosts)
    } catch (_) {}
    try {
      const posts = app.findCollectionByNameOrId('posts')
      posts.fields.removeByName('boost_package')
      posts.fields.removeByName('boost_expires')
      posts.fields.removeByName('boost_cost_cents')
      app.save(posts)
    } catch (_) {}
  },
)
