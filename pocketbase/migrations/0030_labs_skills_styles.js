migrate(
  (app) => {
    const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')

    const makeUserOwned = (name, extraFields, hasName) => {
      if (app.hasTable(name)) return
      const fields = [
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: usersColl.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
      ]
      if (hasName) {
        fields.push({ name: 'name', type: 'text', required: true })
      }
      fields.push(...extraFields)
      fields.push(
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      )
      const coll = new Collection({
        name,
        type: 'base',
        listRule: "@request.auth.id != '' && user = @request.auth.id",
        viewRule: "@request.auth.id != '' && user = @request.auth.id",
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: "@request.auth.id != '' && user = @request.auth.id",
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields,
        indexes: [],
      })
      app.save(coll)
    }

    // Skills: comandos rápidos que o usuário clica para preencher o prompt
    makeUserOwned('labs_skills', [{ name: 'command', type: 'text', required: true }], true)

    // Estilos: predefinições de diretriz de estilo anexadas ao prompt
    makeUserOwned(
      'labs_styles',
      [
        { name: 'description', type: 'text', required: true },
        {
          name: 'kind',
          type: 'select',
          required: true,
          values: ['visual', 'escrito'],
          maxSelect: 1,
        },
      ],
      true,
    )
  },
  (app) => {
    // Reversão: remove as coleções se existirem
    for (const name of ['labs_skills', 'labs_styles']) {
      try {
        const coll = app.findCollectionByNameOrId(name)
        app.delete(coll)
      } catch {
        // já não existe
      }
    }
  },
)
