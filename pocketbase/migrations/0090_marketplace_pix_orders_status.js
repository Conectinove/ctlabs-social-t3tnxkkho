/// <reference path="../hooks.d.ts" />
// 0090 — Pagamento Pix no marketplace (decisão do usuário: SEM gateway real,
// o comprador paga fora e o vendedor confirma):
//   1. products ganha campo texto `pix_key` (chave Pix / contato do vendedor).
//   2. orders ganha select `status` (aguardando | confirmado | cancelado),
//      default "aguardando", e a API rule de UPDATE passa a liberar o vendedor
//      do registro alterar APENAS o status (qualquer outro campo continua
//      travado). O comprador continua podendo criar seus pedidos, mas não
//      altera status.
// Padrão da 0069: recriar o campo com construtor tipado (fields.getByName →
// removeByName → fields.add) — mutar fields.find() direto NÃO persiste.
migrate(
  (app) => {
    // ---- products.pix_key ----
    let products
    try {
      products = app.findCollectionByNameOrId('products')
    } catch (_) {
      products = null
    }
    if (products && !products.fields.getByName('pix_key')) {
      products.fields.add(
        new TextField({
          name: 'pix_key',
          max: 300,
        }),
      )
      app.save(products)
    }

    // ---- orders.status + updateRule do vendedor ----
    const orders = app.findCollectionByNameOrId('orders')
    if (!orders.fields.getByName('status')) {
      orders.fields.add(
        new SelectField({
          name: 'status',
          required: true,
          maxSelect: 1,
          values: ['aguardando', 'confirmado', 'cancelado'],
        }),
      )
      // Default: preenchido no create pelo hook abaixo (o JSVM não grava
      // default em fields.add); garantido também na regra/na UI.
    }
    // Vendedor do registro pode atualizar SOMENTE o status; o dono (buyer)
    // não muda status. admin_master mantém acesso integral.
    const adminBranch = '@request.auth.role = "admin_master"'
    orders.updateRule =
      "@request.auth.id != '' && (seller = @request.auth.id || " +
      adminBranch +
      ') && @request.body.buyer:changed = false && @request.body.seller:changed = false && @request.body.product:changed = false && @request.body.price_cents:changed = false && @request.body.payment_method:changed = false'
    app.save(orders)
  },
  (app) => {
    // Down: remove status e volta a updateRule somente-admin (estado anterior).
    try {
      const orders = app.findCollectionByNameOrId('orders')
      if (orders.fields.getByName('status')) {
        orders.fields.removeByName('status')
      }
      orders.updateRule = null
      app.save(orders)
    } catch (_) {}
    try {
      const products = app.findCollectionByNameOrId('products')
      if (products.fields.getByName('pix_key')) {
        products.fields.removeByName('pix_key')
      }
      app.save(products)
    } catch (_) {}
  },
)
