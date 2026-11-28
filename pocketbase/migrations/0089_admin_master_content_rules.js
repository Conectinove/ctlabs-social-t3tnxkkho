/// <reference path="../hooks.d.ts" />
// 0089: admin master pode editar/excluir QUALQUER conteúdo (decisão do usuário:
// papel no banco users.role + edição avançada de posts, comentários e comunidades
// de outros usuários). users.role em si foi criado na 0088 — aqui só as regras.
// No PB v0.36 as regras são propriedades diretas da collection (updateRule etc.).
migrate(
  (app) => {
    const adminBranch = '@request.auth.role = "admin_master"'

    const posts = app.findCollectionByNameOrId('posts')
    posts.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || " +
      adminBranch +
      ' || (@request.body.author:changed = false && @request.body.community:changed = false && @request.body.content:changed = false && @request.body.image:changed = false && @request.body.video:changed = false && @request.body.audio:changed = false && @request.body.gif_url:changed = false && @request.body.poll_question:changed = false && @request.body.poll_options:changed = false && @request.body.is_exclusive:changed = false && @request.body.is_paid:changed = false && @request.body.price_cents:changed = false && @request.body.is_live_post:changed = false && @request.body.stream_title:changed = false && @request.body.stream_url:changed = false && @request.body.stream_platform:changed = false && @request.body.title:changed = false && @request.body.repost_of:changed = false))'
    posts.deleteRule =
      "@request.auth.id != '' && (author = @request.auth.id || @request.auth.is_moderator = true || " +
      adminBranch +
      ')'
    app.save(posts)

    const comments = app.findCollectionByNameOrId('comments')
    comments.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || " + adminBranch + ')'
    comments.deleteRule =
      "@request.auth.id != '' && (author = @request.auth.id || " + adminBranch + ')'
    app.save(comments)

    const communities = app.findCollectionByNameOrId('communities')
    communities.updateRule =
      "@request.auth.id != '' && (owner = @request.auth.id || " +
      adminBranch +
      ' || (@request.body.name:changed = false && @request.body.slug:changed = false && @request.body.description:changed = false && @request.body.image:changed = false && @request.body.banner:changed = false && @request.body.owner:changed = false))'
    // exclusão de comunidade continua só do dono (a frente pediu EDIÇÃO, não exclusão)
    app.save(communities)
  },
  (app) => {
    const posts = app.findCollectionByNameOrId('posts')
    posts.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || (@request.body.author:changed = false && @request.body.community:changed = false && @request.body.content:changed = false && @request.body.image:changed = false && @request.body.video:changed = false && @request.body.audio:changed = false && @request.body.gif_url:changed = false && @request.body.poll_question:changed = false && @request.body.poll_options:changed = false && @request.body.is_exclusive:changed = false && @request.body.is_paid:changed = false && @request.body.price_cents:changed = false && @request.body.is_live_post:changed = false && @request.body.stream_title:changed = false && @request.body.stream_url:changed = false && @request.body.stream_platform:changed = false && @request.body.title:changed = false && @request.body.repost_of:changed = false))"
    posts.deleteRule =
      "@request.auth.id != '' && (author = @request.auth.id || @request.auth.is_moderator = true)"
    app.save(posts)

    const comments = app.findCollectionByNameOrId('comments')
    comments.updateRule = "@request.auth.id != '' && author = @request.auth.id"
    comments.deleteRule = "@request.auth.id != '' && author = @request.auth.id"
    app.save(comments)

    const communities = app.findCollectionByNameOrId('communities')
    communities.updateRule =
      "@request.auth.id != '' && (owner = @request.auth.id || (@request.body.name:changed = false && @request.body.slug:changed = false && @request.body.description:changed = false && @request.body.image:changed = false && @request.body.banner:changed = false && @request.body.owner:changed = false))"
    app.save(communities)
  },
)
