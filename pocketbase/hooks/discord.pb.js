/**
 * Hooks para integração com Discord via Webhook e envio de anúncios de grupos
 */

// 1. Endpoint HTTP para testar webhook do Discord
routerAdd('POST', '/backend/v1/discord/test', (e) => {
  const auth = e.auth
  if (!auth) {
    return e.json(401, { message: 'Não autenticado' })
  }

  const reqInfo = e.requestInfo()
  const body = reqInfo.body || {}

  const webhookUrl = (body.webhookUrl || '').toString().trim()
  if (!webhookUrl) {
    return e.json(400, { message: 'URL do webhook do Discord não informada.' })
  }

  // Validação básica da URL do Discord
  if (
    !webhookUrl.startsWith('https://discord.com/api/webhooks/') &&
    !webhookUrl.startsWith('https://discordapp.com/api/webhooks/') &&
    !webhookUrl.startsWith('https://ptb.discord.com/api/webhooks/') &&
    !webhookUrl.startsWith('https://canary.discord.com/api/webhooks/')
  ) {
    return e.json(400, {
      message: 'URL de webhook inválida. Deve começar com https://discord.com/api/webhooks/...',
    })
  }

  const userName = auth.get('name') || auth.get('username') || 'Usuário Ctlabs'

  try {
    const res = $http.send({
      url: webhookUrl,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      data: JSON.stringify({
        username: 'Ctlabs Social',
        avatar_url: 'https://img.usecurling.com/i?q=stream&shape=fill',
        embeds: [
          {
            title: '🚀 Conexão Ctlabs Social ativada com sucesso!',
            description: `Este canal do Discord foi conectado com sucesso pelo usuário **${userName}**.\n\nNovas publicações e anúncios importantes do seu canal aparecerão aqui automaticamente!`,
            color: 0x4d0cff, // Roxo Ctlabs
            timestamp: new Date().toISOString(),
            footer: {
              text: 'Ctlabs Social • Integração Discord',
            },
          },
        ],
      }),
      timeout: 10,
    })

    if (res.statusCode < 200 || res.statusCode >= 300) {
      return e.json(400, {
        message: `O Discord recusou a mensagem de teste (status ${res.statusCode}). Verifique se o webhook ainda está ativo nas configurações do seu canal do Discord.`,
      })
    }

    return e.json(200, {
      success: true,
      message: 'Mensagem de teste enviada com sucesso para o seu canal do Discord!',
    })
  } catch (err) {
    return e.json(500, {
      message:
        'Falha de rede ao conectar com o Discord: ' + (err?.message || 'verifique a URL informada'),
    })
  }
})

// 2. Quando um post é criado vinculado a um grupo que possui discord_webhook_url
onRecordAfterCreateSuccess((e) => {
  try {
    const post = e.record
    const groupId = post.get('group')
    if (!groupId) {
      return e.next()
    }

    // Se o post estiver agendado para o futuro, não dispara webhook agora
    const scheduledAt = post.get('scheduled_at')
    if (scheduledAt) {
      const scheduledTime = new Date(scheduledAt).getTime()
      if (scheduledTime > Date.now()) {
        return e.next()
      }
    }

    let group = null
    try {
      group = $app.findRecordById('groups', groupId)
    } catch (_) {
      return e.next()
    }

    if (!group) return e.next()

    const webhookUrl = (group.get('discord_webhook_url') || '').toString().trim()
    if (!webhookUrl) return e.next()

    // Buscar dados do autor
    const authorId = post.get('author')
    let authorName = 'Criador Ctlabs'
    try {
      const author = $app.findRecordById('users', authorId)
      if (author) {
        authorName = author.get('name') || author.get('username') || authorName
      }
    } catch (_) {}

    const groupName = group.get('name') || 'Grupo Ctlabs'
    const postTitle = post.get('title') || 'Nova Publicação no Grupo'
    const postContent = (post.get('content') || '').toString()
    const snippet = postContent.length > 300 ? postContent.substring(0, 297) + '...' : postContent

    try {
      $http.send({
        url: webhookUrl,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        data: JSON.stringify({
          username: `Ctlabs • ${groupName}`,
          avatar_url: 'https://img.usecurling.com/i?q=stream&shape=fill',
          embeds: [
            {
              title: `📢 ${postTitle}`,
              description:
                snippet || 'Confira o novo post exclusivo no canal do grupo no Ctlabs Social!',
              color: 0x5b1cff,
              fields: [
                {
                  name: 'Autor',
                  value: authorName,
                  inline: true,
                },
                {
                  name: 'Grupo',
                  value: groupName,
                  inline: true,
                },
              ],
              timestamp: new Date().toISOString(),
              footer: {
                text: 'Ctlabs Social • Notificação Automática',
              },
            },
          ],
        }),
        timeout: 10,
      })
    } catch (httpErr) {
      console.log('[Discord Webhook Dispatch Error]', httpErr)
    }
  } catch (err) {
    console.log('[Discord Hook Error]', err)
  } finally {
    return e.next()
  }
}, 'posts')
