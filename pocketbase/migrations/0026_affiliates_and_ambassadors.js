/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')

    // 1. Campos extras em 'users' para afiliados e embaixador
    if (users) {
      if (!users.fields.getByName('affiliate_code')) {
        users.fields.add(
          new TextField({
            name: 'affiliate_code',
          }),
        )
      }
      if (!users.fields.getByName('referred_by')) {
        users.fields.add(
          new RelationField({
            name: 'referred_by',
            collectionId: users.id,
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
      }
      if (!users.fields.getByName('is_ambassador')) {
        users.fields.add(
          new BoolField({
            name: 'is_ambassador',
          }),
        )
      }
      if (!users.fields.getByName('ambassador_tier')) {
        users.fields.add(
          new SelectField({
            name: 'ambassador_tier',
            values: ['bronze', 'prata', 'ouro'],
            maxSelect: 1,
          }),
        )
      }
      app.save(users)
    }

    // 2. Coleção 'affiliate_referrals' para registrar novos membros indicados
    let referrals = null
    try {
      referrals = app.findCollectionByNameOrId('affiliate_referrals')
    } catch (_) {}

    if (!referrals) {
      const collection = new Collection({
        name: 'affiliate_referrals',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != '' && affiliate = @request.auth.id",
        deleteRule: "@request.auth.id != '' && affiliate = @request.auth.id",
        fields: [
          {
            name: 'affiliate',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'referred_user',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'ref_code',
            type: 'text',
            required: true,
          },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
          {
            name: 'updated',
            type: 'autodate',
            onCreate: true,
            onUpdate: true,
          },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_affiliate_referrals_pair ON affiliate_referrals (affiliate, referred_user)',
          'CREATE INDEX idx_affiliate_referrals_affiliate ON affiliate_referrals (affiliate)',
          'CREATE INDEX idx_affiliate_referrals_ref_code ON affiliate_referrals (ref_code)',
        ],
      })
      app.save(collection)
    }

    // 3. Coleção 'affiliate_earnings' para comissões simuladas
    let earnings = null
    try {
      earnings = app.findCollectionByNameOrId('affiliate_earnings')
    } catch (_) {}

    if (!earnings) {
      const collection = new Collection({
        name: 'affiliate_earnings',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != '' && affiliate = @request.auth.id",
        deleteRule: "@request.auth.id != '' && affiliate = @request.auth.id",
        fields: [
          {
            name: 'affiliate',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'buyer',
            type: 'relation',
            collectionId: users.id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          {
            name: 'action_type',
            type: 'select',
            required: true,
            values: [
              'subscription',
              'post_sale',
              'bundle_sale',
              'tip',
              'donation',
              'event_ticket',
              'outro',
            ],
            maxSelect: 1,
          },
          {
            name: 'original_amount_cents',
            type: 'number',
            required: false,
            min: 0,
          },
          {
            name: 'commission_rate',
            type: 'number',
            required: false,
            min: 0,
            max: 100,
          },
          {
            name: 'commission_cents',
            type: 'number',
            required: false,
            min: 0,
          },
          {
            name: 'description',
            type: 'text',
          },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
          {
            name: 'updated',
            type: 'autodate',
            onCreate: true,
            onUpdate: true,
          },
        ],
        indexes: [
          'CREATE INDEX idx_affiliate_earnings_affiliate ON affiliate_earnings (affiliate)',
          'CREATE INDEX idx_affiliate_earnings_created ON affiliate_earnings (created)',
        ],
      })
      app.save(collection)
    }

    // 4. Coleção 'ambassador_applications' para candidaturas ao programa de embaixadores
    let applications = null
    try {
      applications = app.findCollectionByNameOrId('ambassador_applications')
    } catch (_) {}

    if (!applications) {
      const collection = new Collection({
        name: 'ambassador_applications',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: users.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'motivation',
            type: 'text',
            required: true,
          },
          {
            name: 'social_links',
            type: 'text',
          },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['pendente', 'aprovado', 'rejeitado'],
            maxSelect: 1,
          },
          {
            name: 'tier',
            type: 'select',
            values: ['bronze', 'prata', 'ouro'],
            maxSelect: 1,
          },
          {
            name: 'reviewed_at',
            type: 'date',
          },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
          {
            name: 'updated',
            type: 'autodate',
            onCreate: true,
            onUpdate: true,
          },
        ],
        indexes: [
          'CREATE INDEX idx_ambassador_app_user ON ambassador_applications (user)',
          'CREATE INDEX idx_ambassador_app_status ON ambassador_applications (status)',
        ],
      })
      app.save(collection)
    }
  },
  (app) => {
    try {
      const colApp = app.findCollectionByNameOrId('ambassador_applications')
      if (colApp) app.delete(colApp)
    } catch (_) {}

    try {
      const colEarn = app.findCollectionByNameOrId('affiliate_earnings')
      if (colEarn) app.delete(colEarn)
    } catch (_) {}

    try {
      const colRef = app.findCollectionByNameOrId('affiliate_referrals')
      if (colRef) app.delete(colRef)
    } catch (_) {}

    try {
      const users = app.findCollectionByNameOrId('users')
      if (users) {
        if (users.fields.getByName('affiliate_code')) users.fields.removeByName('affiliate_code')
        if (users.fields.getByName('referred_by')) users.fields.removeByName('referred_by')
        if (users.fields.getByName('is_ambassador')) users.fields.removeByName('is_ambassador')
        if (users.fields.getByName('ambassador_tier')) users.fields.removeByName('ambassador_tier')
        app.save(users)
      }
    } catch (_) {}
  },
)
