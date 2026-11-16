/// <reference path="../pb_data/types.d.ts" />
// 0081 — Histórico de imagens geradas no Estúdio de canvas do /labs.
// Cada registro = uma versão de imagem real gerada via OpenAI (OPENAI_CREATE_IMAGE)
// pelo próprio usuário. Nada simulado: só é gravado após resposta real da OpenAI.
migrate(
  (app) => {
    if (app.hasTable('labs_image_versions')) return

    const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')
    let canvasesColl = null
    try {
      canvasesColl = app.findCollectionByNameOrId('labs_canvases')
    } catch (_) {}

    const fields = [
      {
        name: 'user',
        type: 'relation',
        required: true,
        collectionId: usersColl.id,
        cascadeDelete: true,
        maxSelect: 1,
      },
    ]
    if (canvasesColl) {
      fields.push({
        name: 'canvas',
        type: 'relation',
        required: false,
        collectionId: canvasesColl.id,
        cascadeDelete: true,
        maxSelect: 1,
      })
    }
    fields.push(
      { name: 'url', type: 'text', required: true },
      { name: 'prompt', type: 'text' },
      {
        name: 'size',
        type: 'select',
        required: true,
        values: ['1024x1024', '1024x1792', '1792x1024'],
        maxSelect: 1,
      },
      {
        name: 'quality',
        type: 'select',
        required: true,
        values: ['standard', 'hd'],
        maxSelect: 1,
      },
      {
        name: 'origin',
        type: 'select',
        required: true,
        values: ['original', 'regenerada', 'variacao', 'refinada'],
        maxSelect: 1,
      },
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
    )

    const coll = new Collection({
      name: 'labs_image_versions',
      type: 'base',
      listRule: "@request.auth.id != '' && user = @request.auth.id",
      viewRule: "@request.auth.id != '' && user = @request.auth.id",
      createRule: "@request.auth.id != '' && user = @request.auth.id",
      updateRule: null,
      deleteRule: "@request.auth.id != '' && user = @request.auth.id",
      fields,
      indexes: [],
    })
    app.save(coll)
  },
  (app) => {
    try {
      const c = app.findCollectionByNameOrId('labs_image_versions')
      app.delete(c)
    } catch (_) {}
  },
)
