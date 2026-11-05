migrate(
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    posts.deleteRule =
      "@request.auth.id != '' && (author = @request.auth.id || @request.auth.is_moderator = true)"
    app.save(posts)
  },
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    posts.deleteRule = "@request.auth.id != '' && author = @request.auth.id"
    app.save(posts)
  },
)
