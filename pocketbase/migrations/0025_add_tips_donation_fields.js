/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // Adicionar campo is_donation e message na coleção tips se não existirem
    const tips = app.findCollectionByNameOrId('tips')
    if (tips) {
      if (!tips.fields.getByName('is_donation')) {
        tips.fields.add(
          new BoolField({
            name: 'is_donation',
            required: false,
          }),
        )
      }
      if (!tips.fields.getByName('message')) {
        tips.fields.add(
          new TextField({
            name: 'message',
            required: false,
            max: 500,
          }),
        )
      }
      app.save(tips)
    }
  },
  (app) => {
    const tips = app.findCollectionByNameOrId('tips')
    if (tips) {
      if (tips.fields.getByName('is_donation')) {
        tips.fields.removeByName('is_donation')
      }
      if (tips.fields.getByName('message')) {
        tips.fields.removeByName('message')
      }
      app.save(tips)
    }
  },
)
