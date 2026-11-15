/// <reference path="../pb_data/types.d.ts" />

/**
 * 0061 — Log de sincronização com CRMs externos (HubSpot, Pipedrive, Zoho).
 * Um registro por exportação REAL de leads disparada da página /crm
 * (botão "Exportar leads" da seção Integrações de CRM), para auditoria
 * e para exibir o histórico de sincronização.
 *
 * Idempotente: cria a coleção só se ainda não existir.
 */
migrate(
  (app) => {
    let exists = true
    try {
      app.findCollectionByNameOrId('crm_sync_log')
    } catch (_) {
      exists = false
    }
    if (!exists) {
      const syncLog = new Collection({
        name: 'crm_sync_log',
        type: 'base',
        listRule: "@request.auth.id != '' && owner = @request.auth.id",
        viewRule: "@request.auth.id != '' && owner = @request.auth.id",
        createRule: "@request.auth.id != '' && @request.body.owner = @request.auth.id",
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'owner',
            type: 'relation',
            required: true,
            collectionId: '_pb_users_auth_',
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'platform',
            type: 'select',
            required: true,
            values: ['hubspot', 'pipedrive', 'zoho'],
            maxSelect: 1,
          },
          { name: 'leads_total', type: 'number', required: false, onlyInt: true, min: 0 },
          { name: 'leads_exported', type: 'number', required: false, onlyInt: true, min: 0 },
          { name: 'leads_failed', type: 'number', required: false, onlyInt: true, min: 0 },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['sucesso', 'parcial', 'erro'],
            maxSelect: 1,
          },
          { name: 'detail', type: 'text', required: false },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        ],
        indexes: [
          'CREATE INDEX idx_crm_sync_log_owner ON crm_sync_log (owner)',
          'CREATE INDEX idx_crm_sync_log_created ON crm_sync_log (created DESC)',
        ],
      })
      app.save(syncLog)
    }
  },
  (app) => {
    try {
      const syncLog = app.findCollectionByNameOrId('crm_sync_log')
      if (syncLog) app.delete(syncLog)
    } catch (_) {}
  },
)
