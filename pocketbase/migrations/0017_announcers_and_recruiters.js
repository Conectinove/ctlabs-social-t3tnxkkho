migrate(
  (app) => {
    const usersId = '_pb_users_auth_'
    const groupsColl = app.findCollectionByNameOrId('groups')

    // 1. Campos extras em groups: announcers (locutores) e recruiters (recrutadores)
    if (!groupsColl.fields.getByName('announcers')) {
      groupsColl.fields.add(
        new RelationField({
          name: 'announcers',
          required: false,
          collectionId: usersId,
          cascadeDelete: false,
          maxSelect: 100,
        }),
      )
    }

    if (!groupsColl.fields.getByName('recruiters')) {
      groupsColl.fields.add(
        new RelationField({
          name: 'recruiters',
          required: false,
          collectionId: usersId,
          cascadeDelete: false,
          maxSelect: 100,
        }),
      )
    }

    app.save(groupsColl)
  },
  (app) => {
    try {
      const groupsColl = app.findCollectionByNameOrId('groups')
      const fieldsToRemove = ['announcers', 'recruiters']
      for (const f of fieldsToRemove) {
        const field = groupsColl.fields.getByName(f)
        if (field) {
          groupsColl.fields.remove(field)
        }
      }
      app.save(groupsColl)
    } catch (_) {}
  },
)
