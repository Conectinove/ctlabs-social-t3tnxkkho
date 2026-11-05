migrate(
  (app) => {
    // 1. Grupos: adicionar discord_webhook_url
    const groupsColl = app.findCollectionByNameOrId('groups')
    if (!groupsColl.fields.getByName('discord_webhook_url')) {
      groupsColl.fields.add(
        new TextField({
          name: 'discord_webhook_url',
          required: false,
        }),
      )
      app.save(groupsColl)
    }

    // 2. Posts: adicionar scheduled_at para publicações agendadas
    const postsColl = app.findCollectionByNameOrId('posts')
    let postsChanged = false
    if (!postsColl.fields.getByName('scheduled_at')) {
      postsColl.fields.add(
        new TextField({
          name: 'scheduled_at',
          required: false,
        }),
      )
      postsChanged = true
    }
    if (postsChanged) {
      try {
        postsColl.indexes.push('CREATE INDEX idx_posts_scheduled_at ON posts (scheduled_at)')
      } catch (_) {}
      app.save(postsColl)
    }

    // 3. Messages (conversa direta): adicionar campo audio (arquivo de voz)
    const messagesColl = app.findCollectionByNameOrId('messages')
    if (!messagesColl.fields.getByName('audio')) {
      messagesColl.fields.add(
        new FileField({
          name: 'audio',
          required: false,
          maxSelect: 1,
          maxSize: 15728640, // 15MB
          mimeTypes: [
            'audio/webm',
            'audio/ogg',
            'audio/mp3',
            'audio/mpeg',
            'audio/wav',
            'audio/aac',
            'audio/m4a',
            'audio/x-m4a',
          ],
        }),
      )
      app.save(messagesColl)
    }

    // 4. Group Messages: adicionar campo audio (arquivo de voz)
    const groupMessagesColl = app.findCollectionByNameOrId('group_messages')
    if (!groupMessagesColl.fields.getByName('audio')) {
      groupMessagesColl.fields.add(
        new FileField({
          name: 'audio',
          required: false,
          maxSelect: 1,
          maxSize: 15728640, // 15MB
          mimeTypes: [
            'audio/webm',
            'audio/ogg',
            'audio/mp3',
            'audio/mpeg',
            'audio/wav',
            'audio/aac',
            'audio/m4a',
            'audio/x-m4a',
          ],
        }),
      )
      app.save(groupMessagesColl)
    }
  },
  (app) => {
    try {
      const groupsColl = app.findCollectionByNameOrId('groups')
      groupsColl.fields.removeByName('discord_webhook_url')
      app.save(groupsColl)
    } catch (_) {}

    try {
      const postsColl = app.findCollectionByNameOrId('posts')
      postsColl.fields.removeByName('scheduled_at')
      app.save(postsColl)
    } catch (_) {}

    try {
      const messagesColl = app.findCollectionByNameOrId('messages')
      messagesColl.fields.removeByName('audio')
      app.save(messagesColl)
    } catch (_) {}

    try {
      const groupMessagesColl = app.findCollectionByNameOrId('group_messages')
      groupMessagesColl.fields.removeByName('audio')
      app.save(groupMessagesColl)
    } catch (_) {}
  },
)
