/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Coleção crm_leads
    const leads = new Collection({
      name: 'crm_leads',
      type: 'base',
      listRule: "@request.auth.id != '' && creator = @request.auth.id",
      viewRule: "@request.auth.id != '' && creator = @request.auth.id",
      createRule: "@request.auth.id != '' && @request.body.creator = @request.auth.id",
      updateRule: "@request.auth.id != '' && creator = @request.auth.id",
      deleteRule: "@request.auth.id != '' && creator = @request.auth.id",
      fields: [
        {
          name: 'creator',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'name', type: 'text', required: true },
        { name: 'email', type: 'email', required: false },
        { name: 'phone', type: 'text', required: false },
        {
          name: 'source',
          type: 'select',
          required: false,
          values: ['instagram', 'google_ads', 'indicacao', 'comunidade', 'evento', 'site', 'outro'],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['novo', 'contato_feito', 'qualificado', 'proposta', 'ganho', 'perdido'],
          maxSelect: 1,
        },
        { name: 'notes', type: 'text', required: false },
        { name: 'last_contact_date', type: 'date', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_crm_leads_creator ON crm_leads (creator)',
        'CREATE INDEX idx_crm_leads_creator_status ON crm_leads (creator, status)',
      ],
    })
    app.save(leads)

    // 2. Coleção crm_tasks (Tarefas / Datas Próximas geradas automaticamente ou criadas manualmente)
    const tasks = new Collection({
      name: 'crm_tasks',
      type: 'base',
      listRule: "@request.auth.id != '' && creator = @request.auth.id",
      viewRule: "@request.auth.id != '' && creator = @request.auth.id",
      createRule: "@request.auth.id != '' && @request.body.creator = @request.auth.id",
      updateRule: "@request.auth.id != '' && creator = @request.auth.id",
      deleteRule: "@request.auth.id != '' && creator = @request.auth.id",
      fields: [
        {
          name: 'creator',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'lead',
          type: 'relation',
          required: false,
          collectionId: leads.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'title', type: 'text', required: true },
        { name: 'description', type: 'text', required: false },
        { name: 'due_date', type: 'date', required: true },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['pendente', 'concluida', 'cancelada'],
          maxSelect: 1,
        },
        {
          name: 'trigger_status',
          type: 'text',
          required: false,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_crm_tasks_creator ON crm_tasks (creator)',
        'CREATE INDEX idx_crm_tasks_lead ON crm_tasks (lead)',
        'CREATE INDEX idx_crm_tasks_due ON crm_tasks (creator, due_date)',
      ],
    })
    app.save(tasks)

    // 3. Coleção ad_campaigns (para guardar campanhas, post vinculado do Ctlabs e dados sincronizados)
    const campaigns = new Collection({
      name: 'ad_campaigns',
      type: 'base',
      listRule: "@request.auth.id != '' && creator = @request.auth.id",
      viewRule: "@request.auth.id != '' && creator = @request.auth.id",
      createRule: "@request.auth.id != '' && @request.body.creator = @request.auth.id",
      updateRule: "@request.auth.id != '' && creator = @request.auth.id",
      deleteRule: "@request.auth.id != '' && creator = @request.auth.id",
      fields: [
        {
          name: 'creator',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'post',
          type: 'relation',
          required: false,
          collectionId: app.findCollectionByNameOrId('posts').id,
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'external_id', type: 'text', required: false },
        { name: 'name', type: 'text', required: true },
        {
          name: 'platform',
          type: 'select',
          required: true,
          values: ['google_ads', 'instagram', 'facebook', 'tiktok', 'ctlabs_interno', 'outro'],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['ativo', 'pausado', 'concluido', 'rascunho'],
          maxSelect: 1,
        },
        { name: 'budget_cents', type: 'number', required: false },
        { name: 'spent_cents', type: 'number', required: false },
        { name: 'impressions', type: 'number', required: false },
        { name: 'clicks', type: 'number', required: false },
        { name: 'conversions', type: 'number', required: false },
        { name: 'notes', type: 'text', required: false },
        { name: 'start_date', type: 'date', required: false },
        { name: 'end_date', type: 'date', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_ad_campaigns_creator ON ad_campaigns (creator)',
        'CREATE INDEX idx_ad_campaigns_post ON ad_campaigns (post)',
      ],
    })
    app.save(campaigns)
  },
  (app) => {
    try {
      const campaigns = app.findCollectionByNameOrId('ad_campaigns')
      if (campaigns) app.delete(campaigns)
    } catch (_) {}
    try {
      const tasks = app.findCollectionByNameOrId('crm_tasks')
      if (tasks) app.delete(tasks)
    } catch (_) {}
    try {
      const leads = app.findCollectionByNameOrId('crm_leads')
      if (leads) app.delete(leads)
    } catch (_) {}
  },
)
