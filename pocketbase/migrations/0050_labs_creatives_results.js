/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0050: coleção labs_creatives_results — persiste os lotes de criativos
 * gerados na aba Criativos do Labs (relatório de desempenho).
 * Idempotente: só cria se a coleção ainda não existir.
 */
migrate(
  (app) => {
    if (app.hasTable('labs_creatives_results')) return

    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    const coll = new Collection({
      name: 'labs_creatives_results',
      type: 'base',
      listRule: "@request.auth.id != '' && user = @request.auth.id",
      viewRule: "@request.auth.id != '' && user = @request.auth.id",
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
          name: 'briefing',
          type: 'text',
          required: true,
          max: 3000,
        },
        {
          name: 'tone',
          type: 'text',
          max: 40,
        },
        {
          name: 'goal',
          type: 'text',
          max: 40,
        },
        {
          name: 'variations',
          type: 'json',
          maxSize: 2000000,
        },
        {
          name: 'variations_total',
          type: 'number',
          onlyInt: true,
          min: 0,
        },
        {
          name: 'variations_used',
          type: 'number',
          onlyInt: true,
          min: 0,
        },
        {
          name: 'last_used_at',
          type: 'date',
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_labs_creatives_results_user_created ON labs_creatives_results (user, created)',
      ],
    })

    app.save(coll)
  },
  (app) => {
    try {
      const coll = app.findCollectionByNameOrId('labs_creatives_results')
      if (coll) app.delete(coll)
    } catch {
      // já removida
    }
  },
)
