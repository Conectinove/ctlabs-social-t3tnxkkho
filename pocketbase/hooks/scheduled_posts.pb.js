/// <reference path="../pb_data/types.d.ts" />

/**
 * Automação: Publicação automática de posts agendados
 *
 * Executa a cada 5 minutos:
 * 1. Busca todos os posts com scheduled_at != '' e scheduled_at <= agora (UTC)
 * 2. Para cada post encontrado:
 *    - Limpa o campo scheduled_at (tornando o post imediatamente público no feed)
 *    - Salva o registro
 *    - Cria notificação na coleção 'notifications' para o autor informando que o post foi publicado
 * 3. Idempotente: se scheduled_at estiver limpo, o post não é reprocessado
 * 4. Tratamento de erro individual: a falha em um post não interrompe o processamento dos demais
 */

cronAdd('Publicar posts agendados vencidos', '*/5 * * * *', () => {
  const jobId = 'Publicar posts agendados vencidos'
  const logger = $app.logger()

  try {
    const nowIso = new Date().toISOString()
    logger.info(`[${jobId}] Verificando posts agendados vencidos`, 'now', nowIso)

    // Busca registros onde scheduled_at não está vazio e já venceu
    const records = $app.findRecordsByFilter(
      'posts',
      `scheduled_at != '' && scheduled_at <= '${nowIso}'`,
      'created',
      200,
      0,
    )

    if (!records || records.length === 0) {
      logger.info(`[${jobId}] Nenhum post agendado para publicar neste ciclo.`)
      return
    }

    logger.info(`[${jobId}] Encontrados ${records.length} posts para publicação.`)

    let publishedCount = 0
    let failedCount = 0

    for (let i = 0; i < records.length; i++) {
      const post = records[i]
      const postId = post.id
      const authorId = post.getString('author')
      const scheduledAt = post.getString('scheduled_at')

      try {
        // Limpar scheduled_at
        post.set('scheduled_at', '')
        $app.save(post)
        publishedCount++

        // Enviar notificação para o autor
        if (authorId) {
          try {
            const notificationsCol = $app.findCollectionByNameOrId('notifications')
            const notif = new Record(notificationsCol)
            notif.set('user', authorId)
            notif.set('actor', authorId)
            notif.set('type', 'scheduled_published')
            notif.set('post', postId)
            notif.set('read', false)
            $app.save(notif)
          } catch (notifErr) {
            logger.warn(
              `[${jobId}] Post ${postId} publicado, mas falha ao criar notificação: ${notifErr?.message || String(notifErr)}`,
            )
          }
        }

        logger.info(
          `[${jobId}] Post publicado com sucesso`,
          'postId',
          postId,
          'author',
          authorId,
          'scheduled_at_original',
          scheduledAt,
        )
      } catch (postErr) {
        failedCount++
        logger.error(
          `[${jobId}] Falha ao publicar post ${postId}: ${postErr?.message || String(postErr)}`,
        )
      }
    }

    logger.info(
      `[${jobId}] Ciclo concluído`,
      'published',
      publishedCount,
      'failed',
      failedCount,
      'total',
      records.length,
    )
  } catch (err) {
    logger.error(`[${jobId}] Erro geral na execução: ${err?.message || String(err)}`)
  }
})

// Endpoint opcional para trigger manual ou testes pelo admin/desenvolvedor
routerAdd('POST', '/backend/v1/scheduled-posts/run', (e) => {
  const logger = $app.logger()
  try {
    const nowIso = new Date().toISOString()
    const records = $app.findRecordsByFilter(
      'posts',
      `scheduled_at != '' && scheduled_at <= '${nowIso}'`,
      'created',
      200,
      0,
    )

    let publishedCount = 0
    const publishedIds = []

    for (let i = 0; i < records.length; i++) {
      const post = records[i]
      const postId = post.id
      const authorId = post.getString('author')
      post.set('scheduled_at', '')
      $app.save(post)
      publishedCount++
      publishedIds.push(postId)

      if (authorId) {
        try {
          const notificationsCol = $app.findCollectionByNameOrId('notifications')
          const notif = new Record(notificationsCol)
          notif.set('user', authorId)
          notif.set('actor', authorId)
          notif.set('type', 'scheduled_published')
          notif.set('post', postId)
          notif.set('read', false)
          $app.save(notif)
        } catch (_) {}
      }
    }

    return e.json(200, {
      success: true,
      published_count: publishedCount,
      published_ids: publishedIds,
      executed_at: nowIso,
    })
  } catch (err) {
    logger.error(`[Manual Scheduled Posts] Erro: ${err?.message || String(err)}`)
    return e.json(500, { success: false, error: err?.message || String(err) })
  }
})
