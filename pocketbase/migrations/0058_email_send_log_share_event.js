/// <reference path="../pb_data/types.d.ts" />

/**
 * 0058 — Telemetria de engajamento REAL (contagens, não números inventados):
 * 1. email_send_log: um registro por e-mail REALMENTE enviado a um lead do CRM
 *    via conector Gmail/Outlook (SendLeadEmailDialog), para a aba
 *    "Cliques & E-mails" de /relatorios.
 * 2. share_event: um registro por clique em botão de compartilhamento
 *    (ScheduledPostShareBlock, 12 canais), para "Compartilhamentos por rede"
 *    na aba Engajamento.
 *
 * Idempotente: cria as coleções só se ainda não existirem.
 */
migrate(
  (app) => {
    // ---------- email_send_log ----------
    let emailLogExists = true
    try {
      app.findCollectionByNameOrId('email_send_log')
    } catch (_) {
      emailLogExists = false
    }
    if (!emailLogExists) {
      const emailLog = new Collection({
        name: 'email_send_log',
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
            name: 'lead',
            type: 'relation',
            required: false,
            collectionId: app.findCollectionByNameOrId('crm_leads').id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          {
            name: 'channel',
            type: 'select',
            required: true,
            values: ['gmail', 'outlook'],
            maxSelect: 1,
          },
          { name: 'recipient', type: 'text', required: true },
          { name: 'subject', type: 'text', required: false },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        ],
        indexes: [
          'CREATE INDEX idx_email_log_owner ON email_send_log (owner)',
          'CREATE INDEX idx_email_log_lead ON email_send_log (lead)',
          'CREATE INDEX idx_email_log_created ON email_send_log (created)',
        ],
      })
      app.save(emailLog)
    }

    // ---------- share_event ----------
    let shareEventExists = true
    try {
      app.findCollectionByNameOrId('share_event')
    } catch (_) {
      shareEventExists = false
    }
    if (!shareEventExists) {
      const shareEvent = new Collection({
        name: 'share_event',
        type: 'base',
        listRule: "@request.auth.id != '' && author = @request.auth.id",
        viewRule: "@request.auth.id != '' && author = @request.auth.id",
        createRule: "@request.auth.id != '' && @request.body.author = @request.auth.id",
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'author',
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
          { name: 'channel', type: 'text', required: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        ],
        indexes: [
          'CREATE INDEX idx_share_event_author ON share_event (author)',
          'CREATE INDEX idx_share_event_post ON share_event (post)',
          'CREATE INDEX idx_share_event_created ON share_event (created)',
        ],
      })
      app.save(shareEvent)
    }
  },
  (app) => {
    try {
      const shareEvent = app.findCollectionByNameOrId('share_event')
      if (shareEvent) app.delete(shareEvent)
    } catch (_) {}
    try {
      const emailLog = app.findCollectionByNameOrId('email_send_log')
      if (emailLog) app.delete(emailLog)
    } catch (_) {}
  },
)
