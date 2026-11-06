/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0033: Cria a coleção 'daily_sales_reports' para persistência
 * dos relatórios diários de vendas simuladas gerados pela automação (cron).
 */
migrate(
  (app) => {
    if (app.hasTable('daily_sales_reports')) {
      return
    }

    const collection = new Collection({
      name: 'daily_sales_reports',
      type: 'base',
      // Permitir consulta por usuários autenticados (ou moderadores/admins)
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: null, // Apenas o backend / admin cria
      updateRule: null, // Apenas o backend / admin atualiza
      deleteRule: null, // Apenas o backend / admin remove
      fields: [
        {
          name: 'report_date',
          type: 'date',
          required: true,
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
        'CREATE UNIQUE INDEX idx_daily_sales_reports_date ON daily_sales_reports (report_date)',
      ],
    })

    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('daily_sales_reports')
      if (col) {
        app.delete(col)
      }
    } catch (_) {}
  },
)
