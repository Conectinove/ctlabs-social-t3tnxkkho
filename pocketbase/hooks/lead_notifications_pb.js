/// <reference path="../pb_data/types.d.ts" />

/**
 * Notificação de novo lead (CRM): toda criação em crm_leads (qualquer origem —
 * formulário, importação, Kanban, IA) gera uma notificação "new_lead" para o
 * dono do lead (campo owner), usando a mesma coleção notifications do portal
 * (curtidas/comentários/seguidores). O sininho e a página de notificações já
 * leem essa coleção; o tipo novo ganha ícone/texto próprios no front.
 *
 * Regras do projeto:
 * - "qualquer origem": o listener roda no onRecordCreate da coleção, não na
 *   rota de um diálogo (importações e IA também disparam).
 * - e.next() PRIMEIRO: sem ele o PocketBase pula a gravação do lead (o runtime
 *   avisou nos logs — handler sem next() cancela o write silenciosamente).
 * - actor = owner (o lead não tem "autor" externo); a página de notificações
 *   navega para o CRM quando não há post/community no item.
 * - auto-criação (o dono criou o próprio lead) NÃO notifica.
 * - console.log só dentro de callbacks (fora de routerAdd/registro quebra o
 *   boot do hook — padrão já documentado no assistant_pb.js).
 */

onRecordCreate((e) => {
  e.next()

  const lead = e.record
  const ownerId = lead.getString('owner')
  if (!ownerId) {
    // Sem dono não há a quem notificar.
    return
  }
  // O criador é o próprio dono (auto-cadastro, testes): sem notificação.
  const authId = e.auth ? e.auth.id : ''
  if (authId && authId === ownerId) {
    return
  }

  try {
    const col = $app.findCollectionByNameOrId('notifications')
    const notification = new Record(col)
    // Campos reais da coleção notifications: user, actor, type, read
    // (post/community/amount_cents não se aplicam a lead).
    notification.set('user', ownerId)
    notification.set('actor', ownerId)
    notification.set('type', 'new_lead')
    notification.set('read', false)
    $app.save(notification)
    const leadName = lead.getString('name') || 'um novo lead'
    console.log(
      '[crm_leads] notificação new_lead criada para owner=' + ownerId + ' (lead: ' + leadName + ')',
    )
  } catch (err) {
    console.log('[crm_leads] falha ao criar notificação: ' + err)
  }
}, 'crm_leads')
