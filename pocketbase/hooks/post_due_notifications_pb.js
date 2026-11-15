/// <reference path="../pb_data/types.d.ts" />

/**
 * Alerta de post agendado chegando à hora (type='post_due').
 *
 * Mecânica honesta, sem cron novo: a cada update em posts (o criador salva,
 * publica, edita — ou o job de publicação automática toca o registro), este
 * hook verifica se o registro é um post agendado cuja hora chegou/agora passou
 * e cria UMA notificação para o autor, sem duplicar (consulta notifications
 * por user+type+post antes de gravar).
 *
 * Regras do projeto:
 * - e.next() PRIMEIRO (runtime pula o write sem isso — ver lead_notifications_pb.js).
 * - Campos reais de posts: author, content, scheduled_at, created (NÃO existem
 *   views_count/published_at).
 * - Sem cron de varredura: só posts cujo registro for tocado (update) geram o
 *   alerta imediato; os demais aparecem quando tocados. console.log só dentro
 *   do callback (fora dele quebra o boot do hook).
 * - Coleção notifications: campos user, actor, type, read, post.
 */

onRecordUpdate((e) => {
  e.next()

  const post = e.record
  const scheduledAtRaw = post.getString('scheduled_at')
  if (!scheduledAtRaw) {
    // Não é um post agendado — nada a fazer.
    return
  }

  const authorId = post.getString('author')
  if (!authorId) {
    return
  }

  const scheduledMs = new Date(scheduledAtRaw).getTime()
  if (Number.isNaN(scheduledMs) || scheduledMs > Date.now()) {
    // Ainda no futuro: a hora não chegou.
    return
  }

  try {
    // Antiduplicação: já existe post_due para este post deste usuário?
    const existing = $app.findRecordsByFilter(
      'notifications',
      "user = {:uid} && type = 'post_due' && post = {:pid}",
      '-created',
      1,
      0,
      { uid: authorId, pid: post.id },
    )
    if (existing.length > 0) {
      return
    }

    const col = $app.findCollectionByNameOrId('notifications')
    const notification = new Record(col)
    notification.set('user', authorId)
    notification.set('actor', authorId)
    notification.set('type', 'post_due')
    notification.set('post', post.id)
    notification.set('read', false)
    $app.save(notification)
    console.log('[post_due] notificação criada para autor=' + authorId + ' post=' + post.id)
  } catch (err) {
    console.log('[post_due] falha ao criar notificação: ' + err)
  }
}, 'posts')
