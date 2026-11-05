// Moderação: papel de moderador (users.is_moderator), status da denúncia
// (reports.status) e backfill do primeiro usuário cadastrado como moderador.
migrate(
  (app) => {
    // 1. users.is_moderator (bool opcional; ausente = falso)
    const users = app.findCollectionByNameOrId('users')
    if (!users.fields.getByName('is_moderator')) {
      users.fields.add(new BoolField({ name: 'is_moderator' }))
    }
    // Somente o próprio perfil pode editar, e nunca o campo is_moderator.
    users.updateRule = 'id = @request.auth.id && @request.body.is_moderator:changed = false'
    users.createRule = '@request.auth.id = @request.body.id'
    app.save(users)

    // 2. reports.status (pendente | resolvida | removida)
    const reports = app.findCollectionByNameOrId('reports')
    if (!reports.fields.getByName('status')) {
      reports.fields.add(
        new SelectField({
          name: 'status',
          values: ['pendente', 'resolvida', 'removida'],
          maxSelect: 1,
        }),
      )
    }
    // Exposição: o denunciante mantém acesso próprio; o moderador vê tudo.
    reports.listRule =
      "@request.auth.id != '' && (reporter = @request.auth.id || @request.auth.is_moderator = true)"
    reports.viewRule =
      "@request.auth.id != '' && (reporter = @request.auth.id || @request.auth.is_moderator = true)"
    reports.updateRule =
      "@request.auth.id != '' && @request.auth.is_moderator = true && @request.body.reporter:changed = false && @request.body.post:changed = false && @request.body.reason:changed = false && @request.body.details:changed = false"
    app.save(reports)

    // 3. Backfill: o primeiro usuário cadastrado (menor created) é moderador.
    const firstBatch = app.findRecordsByFilter('users', '', 'created', 1, 0)
    if (firstBatch.length > 0) {
      const first = app.findRecordById('users', firstBatch[0].id)
      first.set('is_moderator', true)
      app.save(first)
    }
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.updateRule = 'id = @request.auth.id'
    users.createRule = ''
    if (users.fields.getByName('is_moderator')) {
      users.fields.removeByName('is_moderator')
    }
    app.save(users)

    const reports = app.findCollectionByNameOrId('reports')
    reports.updateRule = null
    reports.listRule = "@request.auth.id != '' && reporter = @request.auth.id"
    reports.viewRule = "@request.auth.id != '' && reporter = @request.auth.id"
    app.save(reports)
  },
)
