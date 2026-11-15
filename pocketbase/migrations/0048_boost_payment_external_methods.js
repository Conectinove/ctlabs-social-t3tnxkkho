/**
 * 0048 — Fase 2D: impulsionar post com PIX, cartão ou boleto (simulados).
 * Amplia o select `payment_method` de boost_transactions para aceitar os
 * mesmos métodos simulados do PaymentMethodSelector (pix/credit_card/boleto/
 * paypal), além dos existentes (ctlabs_cash/bundle_credit).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('boost_transactions')
    const field = col.fields.getByName('payment_method')
    if (field) {
      field.values = ['ctlabs_cash', 'bundle_credit', 'pix', 'credit_card', 'boleto', 'paypal']
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('boost_transactions')
    const field = col.fields.getByName('payment_method')
    if (field) {
      field.values = ['ctlabs_cash', 'bundle_credit']
      app.save(col)
    }
  },
)
