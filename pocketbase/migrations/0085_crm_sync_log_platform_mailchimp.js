/// <reference path="../pb_data/types.d.ts" />
/**
 * 0085 — crm_sync_log.platform passa a aceitar "mailchimp".
 * Padrão que persiste no live (mutar fields.find(...).values NÃO persiste —
 * ver 0062/0066 no-op): fields.getByName → removeByName → fields.add(new
 * SelectField(...)), mesmo padrão da 0069.
 */
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('crm_sync_log')
    const platformField = collection.fields.getByName('platform')
    if (!platformField) {
      throw new Error('crm_sync_log.platform não encontrado')
    }
    const values = platformField.values ? platformField.values.slice() : []
    if (!values.includes('mailchimp')) {
      values.push('mailchimp')
    }
    collection.fields.removeByName('platform')
    collection.fields.add(
      new SelectField({
        name: 'platform',
        required: platformField.required || false,
        maxSelect: platformField.maxSelect || 1,
        values,
      }),
    )
    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('crm_sync_log')
    const platformField = collection.fields.getByName('platform')
    if (!platformField) return
    const values = platformField.values ? platformField.values.slice() : []
    if (values.includes('mailchimp')) {
      values.splice(values.indexOf('mailchimp'), 1)
      collection.fields.removeByName('platform')
      collection.fields.add(
        new SelectField({
          name: 'platform',
          required: platformField.required || false,
          maxSelect: platformField.maxSelect || 1,
          values,
        }),
      )
      app.save(collection)
    }
  },
)
