/// <reference path="../pb_data/types.d.ts" />

/**
 * 0082 — crm_sync_log.platform: adiciona 'mailchimp' ao select existente
 * (0061 criou hubspot|pipedrive|zoho; 0066/0067 tentaram notion/airtable/
 * monday/zendesk mutando via fields.find(...).values — NÃO persistiu no live).
 * Padrão que persiste (referência 0069): fields.getByName → removeByName →
 * fields.add(new SelectField(...)).
 * Idempotente: se 'mailchimp' já está no select, não faz nada.
 */
migrate(
  (app) => {
    let collection
    try {
      collection = app.findCollectionByNameOrId('crm_sync_log')
    } catch (_) {
      return // coleção não existe neste ambiente — 0061 cuidará dela
    }
    const platformField = collection.fields.getByName('platform')
    if (!platformField || platformField.type() !== 'select') return
    const values = platformField.values || []
    if (values.includes('mailchimp')) return
    collection.fields.removeByName('platform')
    collection.fields.add(
      new SelectField({
        name: 'platform',
        required: true,
        maxSelect: 1,
        values: values.concat(['mailchimp']),
      }),
    )
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('crm_sync_log')
      const platformField = collection.fields.getByName('platform')
      if (!platformField || platformField.type() !== 'select') return
      const values = platformField.values || []
      if (!values.includes('mailchimp')) return
      collection.fields.removeByName('platform')
      collection.fields.add(
        new SelectField({
          name: 'platform',
          required: true,
          maxSelect: 1,
          values: values.filter((v) => v !== 'mailchimp'),
        }),
      )
      app.save(collection)
    } catch (_) {}
  },
)
