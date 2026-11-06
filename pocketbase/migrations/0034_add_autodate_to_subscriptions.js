/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0034: Adiciona created e updated autodate em 'subscriptions'
 * para permitir filtros temporais padronizados em relatórios e auditoria.
 */
migrate(
  (app) => {
    const subs = app.findCollectionByNameOrId('subscriptions')
    if (!subs) return

    let changed = false
    if (!subs.fields.getByName('created')) {
      subs.fields.add(
        new AutodateField({
          name: 'created',
          onCreate: true,
          onUpdate: false,
        }),
      )
      changed = true
    }

    if (!subs.fields.getByName('updated')) {
      subs.fields.add(
        new AutodateField({
          name: 'updated',
          onCreate: true,
          onUpdate: true,
        }),
      )
      changed = true
    }

    if (changed) {
      app.save(subs)
    }
  },
  (app) => {
    const subs = app.findCollectionByNameOrId('subscriptions')
    if (!subs) return

    let changed = false
    if (subs.fields.getByName('created')) {
      subs.fields.removeByName('created')
      changed = true
    }
    if (subs.fields.getByName('updated')) {
      subs.fields.removeByName('updated')
      changed = true
    }
    if (changed) {
      app.save(subs)
    }
  },
)
