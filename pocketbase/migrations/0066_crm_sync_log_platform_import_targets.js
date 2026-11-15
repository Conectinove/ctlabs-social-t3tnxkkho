/// <reference path="../pb_data/types.d.ts" />

/**
 * 0066 — crm_sync_log.platform: adiciona os destinos de importação manual
 * (Notion, Airtable, Monday.com, Zendesk) ao select existente (0061 criou
 * apenas hubspot|pipedrive|zoho; migrações antigas são imutáveis).
 * Idempotente: só grava quando algum valor está ausente.
 */
migrate(
  (app) => {
    let collection
    try {
      collection = app.findCollectionByNameOrId('crm_sync_log')
    } catch (_) {
      return // coleção ainda não existe (instância nova): 0061 cuidará dela
    }
    const field = collection.fields.find((f) => f.name === 'platform')
    if (!field || field.type !== 'select') return
    const values = field.values || []
    const wanted = ['notion', 'airtable', 'monday', 'zendesk']
    const missing = wanted.filter((v) => !values.includes(v))
    if (missing.length === 0) return
    field.values = values.concat(missing)
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('crm_sync_log')
      const field = collection.fields.find((f) => f.name === 'platform')
      if (!field || field.type !== 'select') return
      field.values = (field.values || []).filter(
        (v) => !['notion', 'airtable', 'monday', 'zendesk'].includes(v),
      )
      app.save(collection)
    } catch (_) {}
  },
)
