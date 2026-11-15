/// <reference path="../pb_data/types.d.ts" />

// 0039 — Expansões de CRM/Ads:
// 1) Novos status de lead (qualificado e proposta já existiam; adiciona
//    proposta_enviada e negociacao ao select de crm_leads.status)
// 2) Coleção ad_campaign_reports (relatórios personalizados de campanha)

migrate(
  (app) => {
    // --- 1. crm_leads.status: adiciona os novos valores mantendo os existentes
    const leads = app.findCollectionByNameOrId('crm_leads')
    const statusField = leads.fields.getByName('status')
    const values = statusField.values
    const additions = ['proposta_enviada', 'negociacao']
    for (const v of additions) {
      if (!values.includes(v)) {
        values.push(v)
      }
    }
    statusField.values = values
    app.save(leads)

    // --- 1b. ad_campaigns.platform: adiciona meta_ads (Meta / Facebook Ads)
    const campaigns = app.findCollectionByNameOrId('ad_campaigns')
    const platformField = campaigns.fields.getByName('platform')
    const platformValues = platformField.values
    if (!platformValues.includes('meta_ads')) {
      platformValues.push('meta_ads')
    }
    platformField.values = platformValues
    app.save(campaigns)

    // --- 2. Coleção ad_campaign_reports
    // (idempotente: se já existir, apenas preserva)
    let reports = null
    try {
      reports = app.findCollectionByNameOrId('ad_campaign_reports')
    } catch (_) {
      reports = null
    }

    if (!reports) {
      reports = new Collection({
        name: 'ad_campaign_reports',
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
          { name: 'date_from', type: 'date', required: false },
          { name: 'date_to', type: 'date', required: false },
          {
            name: 'metrics',
            type: 'json',
            required: false,
          },
          {
            name: 'campaign_ids',
            type: 'json',
            required: false,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_ad_campaign_reports_creator ON ad_campaign_reports (creator)'],
      })
      app.save(reports)
    }
  },
  (app) => {
    try {
      const leads = app.findCollectionByNameOrId('crm_leads')
      const statusField = leads.fields.getByName('status')
      const values = statusField.values.filter(
        (v) => v !== 'proposta_enviada' && v !== 'negociacao',
      )
      statusField.values = values
      app.save(leads)
    } catch (_) {}

    try {
      const reports = app.findCollectionByNameOrId('ad_campaign_reports')
      if (reports) app.delete(reports)
    } catch (_) {}
  },
)
