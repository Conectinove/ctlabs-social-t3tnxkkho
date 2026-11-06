/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    if (users) {
      if (!users.fields.getByName('social_links')) {
        users.fields.add(
          new JSONField({
            name: 'social_links',
            required: false,
          }),
        )
      }
      app.save(users)
    }
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    if (users && users.fields.getByName('social_links')) {
      users.fields.removeByName('social_links')
      app.save(users)
    }
  },
)
