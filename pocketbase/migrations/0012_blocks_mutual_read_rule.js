migrate(
  (app) => {
    const blocks = app.findCollectionByNameOrId('blocks')
    blocks.listRule =
      "@request.auth.id != '' && (blocker = @request.auth.id || blocked = @request.auth.id)"
    blocks.viewRule =
      "@request.auth.id != '' && (blocker = @request.auth.id || blocked = @request.auth.id)"
    app.save(blocks)
  },
  (app) => {
    const blocks = app.findCollectionByNameOrId('blocks')
    blocks.listRule = "@request.auth.id != '' && blocker = @request.auth.id"
    blocks.viewRule = "@request.auth.id != '' && blocker = @request.auth.id"
    app.save(blocks)
  },
)
