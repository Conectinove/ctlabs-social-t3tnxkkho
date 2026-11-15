/// <reference path="../pb_data/types.d.ts" />

/**
 * 0059 — Sequência de follow-up automatizado de leads no CRM.
 * Campos na coleção crm_leads:
 *  - followup_interval_days: dias entre cada toque da sequência (padrão 3)
 *  - followup_max_touches:  quantos toques a sequência tem (padrão 3)
 *  - followup_status:       inativa | ativa | concluida | pausada
 *  - followup_touches_sent: toques já enviados de verdade (contagem real)
 *  - followup_last_sent:    data do último toque enviado
 * Idempotente: adiciona cada campo só se ele ainda não existir.
 */
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('crm_leads')

    const fieldNames = (col) => col.fields.map((f) => f.name)
    let names = fieldNames(collection)

    const ensureField = (field) => {
      if (!names.includes(field.name)) {
        collection.fields.add(field)
        names = fieldNames(collection)
      }
    }

    ensureField(
      new NumberField({
        name: 'followup_interval_days',
        onlyInt: true,
        min: 1,
        max: 180,
      }),
    )
    ensureField(
      new NumberField({
        name: 'followup_max_touches',
        onlyInt: true,
        min: 1,
        max: 20,
      }),
    )
    ensureField(
      new SelectField({
        name: 'followup_status',
        maxSelect: 1,
        values: ['inativa', 'ativa', 'pausada', 'concluida'],
      }),
    )
    ensureField(
      new NumberField({
        name: 'followup_touches_sent',
        onlyInt: true,
        min: 0,
        max: 20,
      }),
    )
    ensureField(new DateField({ name: 'followup_last_sent' }))

    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('crm_leads')
    const names = collection.fields.map((f) => f.name)
    const drop = (name) => {
      if (names.includes(name)) {
        collection.fields.removeByName(name)
      }
    }
    drop('followup_interval_days')
    drop('followup_max_touches')
    drop('followup_status')
    drop('followup_touches_sent')
    drop('followup_last_sent')
    app.save(collection)
  },
)
