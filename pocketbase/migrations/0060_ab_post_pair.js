/// <reference path="../pb_data/types.d.ts" />

/**
 * 0060 — Teste A/B de posts/templates (padrão da aba A/B de campanhas).
 * Coleção ab_post_pair: um par A vs B escolhido pelo criador, com as métricas
 * REAIS congeladas no momento da análise (nunca números inventados) e o
 * vencedor por métrica calculado no frontend a partir delas.
 * Idempotente: cria a coleção só se ela ainda não existir.
 */
migrate(
  (app) => {
    let exists = true
    try {
      app.findCollectionByNameOrId('ab_post_pair')
    } catch (_) {
      exists = false
    }
    if (!exists) {
      const coll = new Collection({
        name: 'ab_post_pair',
        type: 'base',
        listRule: "@request.auth.id != '' && owner = @request.auth.id",
        viewRule: "@request.auth.id != '' && owner = @request.auth.id",
        createRule: "@request.auth.id != '' && @request.body.owner = @request.auth.id",
        updateRule: "@request.auth.id != '' && owner = @request.auth.id",
        deleteRule: "@request.auth.id != '' && owner = @request.auth.id",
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
            name: 'post_a',
            type: 'relation',
            required: true,
            collectionId: app.findCollectionByNameOrId('posts').id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          {
            name: 'post_b',
            type: 'relation',
            required: true,
            collectionId: app.findCollectionByNameOrId('posts').id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          { name: 'label', type: 'text', required: false },
          // Métricas reais do post A no momento da comparação
          { name: 'a_likes', type: 'number', onlyInt: true, min: 0 },
          { name: 'a_comments', type: 'number', onlyInt: true, min: 0 },
          { name: 'a_saves', type: 'number', onlyInt: true, min: 0 },
          { name: 'a_shares', type: 'number', onlyInt: true, min: 0 },
          // Métricas reais do post B no momento da comparação
          { name: 'b_likes', type: 'number', onlyInt: true, min: 0 },
          { name: 'b_comments', type: 'number', onlyInt: true, min: 0 },
          { name: 'b_saves', type: 'number', onlyInt: true, min: 0 },
          { name: 'b_shares', type: 'number', onlyInt: true, min: 0 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        ],
        indexes: [
          'CREATE INDEX idx_ab_post_pair_owner ON ab_post_pair (owner)',
          'CREATE INDEX idx_ab_post_pair_post_a ON ab_post_pair (post_a)',
          'CREATE INDEX idx_ab_post_pair_post_b ON ab_post_pair (post_b)',
        ],
      })
      app.save(coll)
    }
  },
  (app) => {
    try {
      const coll = app.findCollectionByNameOrId('ab_post_pair')
      if (coll) app.delete(coll)
    } catch (_) {}
  },
)
