/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0036: Cria a coleção 'monthly_sales_reports' para persistência
 * dos relatórios mensais de vendas simuladas e adiciona campo 'shared_to_instagram' em posts.
 */
migrate(
  (app) => {
    // 1. Coleção monthly_sales_reports
    if (!app.hasTable('monthly_sales_reports')) {
      const collection = new Collection({
        name: 'monthly_sales_reports',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'report_month',
            type: 'date',
            required: true,
          },
          {
            name: 'month_key',
            type: 'text',
          },
          {
            name: 'total_cents',
            type: 'number',
            min: 0,
            onlyInt: true,
          },
          {
            name: 'transactions_count',
            type: 'number',
            min: 0,
            onlyInt: true,
          },
          {
            name: 'breakdown',
            type: 'json',
          },
          {
            name: 'top_creators',
            type: 'json',
          },
          {
            name: 'previous_month_comparison',
            type: 'json',
          },
          {
            name: 'summary',
            type: 'text',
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
          'CREATE UNIQUE INDEX idx_monthly_sales_reports_month ON monthly_sales_reports (report_month)',
        ],
      })

      app.save(collection)
    }

    // 2. Campo shared_to_instagram na coleção posts
    try {
      const posts = app.findCollectionByNameOrId('posts')
      if (posts && !posts.fields.getByName('shared_to_instagram')) {
        posts.fields.add(new BoolField({ name: 'shared_to_instagram' }))
        app.save(posts)
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('monthly_sales_reports')
      if (col) {
        app.delete(col)
      }
    } catch (_) {}
  },
)
