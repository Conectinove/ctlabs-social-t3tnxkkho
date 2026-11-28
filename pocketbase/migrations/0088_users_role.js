/// <reference path="../../src/lib/pocketbase/schema.d.ts" />
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')

    // 1) Campo role (select) — padrão 'user', promoção a admin_master só via painel/superuser
    if (!col.fields.getByName('role')) {
      col.fields.add(
        new SelectField({
          name: 'role',
          values: ['user', 'admin_master'],
          maxSelect: 1,
          presentable: false,
        }),
      )
    }

    // 2) Regras: o usuário pode editar a si mesmo desde que NÃO altere o papel.
    //    @request.body.role:changed = false cobre ausência e reenvio do mesmo valor.
    col.updateRule =
      "@request.auth.id != '' && id = @request.auth.id && @request.body.role:changed = false"
    col.deleteRule = "@request.auth.id != '' && id = @request.auth.id"

    app.save(colDC(col))
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    const f = col.fields.getByName('role')
    if (f) {
      col.fields.removeByName('role')
    }
    app.save(col)
  },
)

// helper local: mantém referência original (goja não permite reatribuir param)
function colDC(col) {
  return col
}
