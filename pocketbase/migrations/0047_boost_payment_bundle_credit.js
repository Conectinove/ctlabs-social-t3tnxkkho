/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0047 (idempotente): aceita 'bundle_credit' em boost_transactions.payment_method
 * — o impulsionamento pode ser pago com 1 crédito de pacote adquirido quando não há
 * Ctlabs Cash suficiente, seguindo o mesmo padrão do desbloqueio de post pago.
 */
migrate(
  (app) => {
    const boosts = app.findCollectionByNameOrId('boost_transactions')
    const field = boosts.fields.getByName('payment_method')
    if (field && !field.values.includes('bundle_credit')) {
      field.values.push('bundle_credit')
      app.save(boosts)
    }
  },
  (app) => {
    try {
      const boosts = app.findCollectionByNameOrId('boost_transactions')
      const field = boosts.fields.getByName('payment_method')
      if (field && field.values.includes('bundle_credit')) {
        field.values = field.values.filter((v) => v !== 'bundle_credit')
        app.save(boosts)
      }
    } catch (_) {}
  },
)
