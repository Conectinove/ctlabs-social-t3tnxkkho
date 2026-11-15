import pb from '@/lib/pocketbase/client'

/**
 * Telemetria de engajamento REAL: registra somente eventos que de fato
 * aconteceram no app (clique em botão de compartilhamento, e-mail enviado).
 * Nada aqui inventa números — onde não há registro, o relatório mostra "—".
 */

export type EmailChannel = 'gmail' | 'outlook' | 'whatsapp'

export interface EmailSendLogRecord {
  id: string
  lead: string
  channel: EmailChannel
  recipient: string
  subject: string
  created: string
  expand?: { lead?: { id: string; name?: string; email?: string } }
}

export interface ShareEventRecord {
  id: string
  post: string
  channel: string
  created: string
}

/** Grava um envio real a lead (e-mail Gmail/Outlook ou WhatsApp via conector). */
export async function recordEmailSend(input: {
  leadId?: string
  channel: EmailChannel
  recipient: string
  subject: string
}): Promise<void> {
  try {
    await pb.collection('email_send_log').create({
      owner: pb.authStore.record?.id,
      lead: input.leadId || '',
      channel: input.channel,
      recipient: input.recipient,
      subject: input.subject,
    })
  } catch (err) {
    // Log não deve quebrar o fluxo de envio (a mensagem já saiu de verdade).
    console.warn('Falha ao registrar envio no log:', err)
  }
}

/** Lista o log de e-mails enviados pelo usuário logado. */
export async function listEmailSendLogs(limit = 200): Promise<EmailSendLogRecord[]> {
  try {
    return await pb
      .collection('email_send_log')
      .getList<EmailSendLogRecord>(1, limit, {
        filter: `owner='${pb.authStore.record?.id}'`,
        sort: '-created',
        expand: 'lead',
      })
      .then((r) => r.items)
  } catch (err) {
    console.warn('Falha ao listar log de e-mails:', err)
    return []
  }
}

/** Registra um clique em botão de compartilhamento (12 canais). */
export async function recordShareEvent(input: { postId?: string; channel: string }): Promise<void> {
  try {
    await pb.collection('share_event').create({
      author: pb.authStore.record?.id,
      post: input.postId || '',
      channel: input.channel,
    })
  } catch (err) {
    // Telemetria não deve quebrar o compartilhamento do usuário.
    console.warn('Falha ao registrar compartilhamento:', err)
  }
}

/** Lista os eventos de compartilhamento do usuário logado. */
export async function listShareEvents(limit = 500): Promise<ShareEventRecord[]> {
  try {
    return await pb
      .collection('share_event')
      .getList<ShareEventRecord>(1, limit, {
        filter: `author='${pb.authStore.record?.id}'`,
        sort: '-created',
      })
      .then((r) => r.items)
  } catch (err) {
    console.warn('Falha ao listar compartilhamentos:', err)
    return []
  }
}

export interface ShareChannelCount {
  channel: string
  count: number
}

/** Agrupa os eventos por canal, do maior para o menor. */
export function countSharesByChannel(events: ShareEventRecord[]): ShareChannelCount[] {
  const map = new Map<string, number>()
  for (const ev of events) {
    const key = ev.channel || '—'
    map.set(key, (map.get(key) || 0) + 1)
  }
  return Array.from(map.entries())
    .map(([channel, count]) => ({ channel, count }))
    .sort((a, b) => b.count - a.count)
}
