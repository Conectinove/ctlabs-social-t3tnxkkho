migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!users.fields.getByName('email_notifications')) {
      users.fields.add(new BoolField({ name: 'email_notifications' }))
    }
    if (!users.fields.getByName('show_online_status')) {
      users.fields.add(new BoolField({ name: 'show_online_status' }))
    }
    if (!users.fields.getByName('private_profile')) {
      users.fields.add(new BoolField({ name: 'private_profile' }))
    }
    app.save(users)

    const posts = app.findCollectionByNameOrId('posts')
    posts.updateRule =
      "@request.auth.id != '' && (author = @request.auth.id || (@request.body.author:changed = false && @request.body.community:changed = false && @request.body.content:changed = false && @request.body.image:changed = false && @request.body.is_live_post:changed = false && @request.body.stream_title:changed = false && @request.body.stream_url:changed = false && @request.body.stream_platform:changed = false))"
    app.save(posts)

    const communities = app.findCollectionByNameOrId('communities')
    communities.updateRule =
      "@request.auth.id != '' && (owner = @request.auth.id || (@request.body.name:changed = false && @request.body.slug:changed = false && @request.body.description:changed = false && @request.body.image:changed = false && @request.body.banner:changed = false && @request.body.owner:changed = false))"
    app.save(communities)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('email_notifications'))
      users.fields.removeByName('email_notifications')
    if (users.fields.getByName('show_online_status'))
      users.fields.removeByName('show_online_status')
    if (users.fields.getByName('private_profile')) users.fields.removeByName('private_profile')
    app.save(users)
  },
)
