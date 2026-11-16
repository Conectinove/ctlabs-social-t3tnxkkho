import pb from '@/lib/pocketbase/client'
import { execute, listConnectors } from '@/lib/skipConnectors'
import { CRM_SOURCE_LABELS, CRM_STATUS_LABELS } from '@/services/crm'
import { CrmLead } from '@/types'

/**
 * Sincronização REAL de leads com Mailchimp — cada usuário usa a PRÓPRIA
 * conta conectada (toolkit "mailchimp", tools MAILCHIMP_GET_LISTS_INFO e
 * MAILCHIMP_ADD_OR_UPDATE_LIST_MEMBER via execute). Nada é simulado: sem
 * Mailchimp conectado, o painel mostra o convite honesto para conectar.
 */

export interface MailchimpAudience {
  id: string
  name: string
  memberCount?: number
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** Extrai a lista de audiências da resposta (formatos tolerados da Composio). */
function parseAudiences(data: unknown): MailchimpAudience[] {
  if (!isRecord(data)) return []
  let raw: unknown[] | null = null
  for (const key of ['lists', 'audiences', 'data', 'result']) {
    if (Array.isArray(data[key])) {
      raw = data[key] as unknown[]
      break
    }
  }
  if (!raw) return []
  const out: MailchimpAudience[] = []
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== 'string') continue
    const stats = isRecord(item.stats) ? item.stats : null
    out.push({
      id: item.id,
      name: typeof item.name === 'string' && item.name.trim() ? item.name : 'Audiência sem nome',
      memberCount: stats && typeof stats.member_count === 'number' ? stats.member_count : undefined,
    })
  }
  return out
}

/** Verifica se o toolkit mailchimp está conectado para o usuário logado. */
export async function isMailchimpConnected(): Promise<boolean> {
  try {
    const states = await listConnectors()
    return states.some((s) => s.toolkit === 'mailchimp' && s.status === 'connected')
  } catch {
    return false
  }
}

/** Lista as audiências (lists) reais da conta Mailchimp do usuário. */
export async function listMailchimpAudiences(): Promise<MailchimpAudience[]> {
  const result = await execute('MAILCHIMP_GET_LISTS_INFO', {
    count: 50,
    fields: ['lists.id', 'lists.name', 'lists.stats.member_count'],
  })
  if (!result.successful) {
    throw new Error(result.error || 'Falha ao listar audiências do Mailchimp.')
  }
  const audiences = parseAudiences(result.data)
  if (!audiences.length) {
    throw new Error('Nenhuma audiência encontrada na sua conta Mailchimp.')
  }
  return audiences
}

/** Monta os merge_fields com os dados reais que o CrmLead tem. */
function mergeFieldsOf(lead: CrmLead): Record<string, string> {
  const sourceLabel = lead.source
    ? (CRM_SOURCE_LABELS as Record<string, string>)[lead.source] || lead.source
    : 'Outro'
  const statusLabel =
    (CRM_STATUS_LABELS as Record<string, { label: string }>)[lead.status]?.label || lead.status
  const mf: Record<string, string> = { FNAME: lead.name || '' }
  if (lead.phone) mf.PHONE = lead.phone
  if (lead.notes) mf.NOTES = lead.notes.slice(0, 1000)
  if (sourceLabel) mf.SOURCE = sourceLabel
  if (statusLabel) mf.STATUS = statusLabel
  return mf
}

/**
 * Envia UM lead de verdade à audiência (upsert: atualiza se o e-mail já
 * existe). subscriber_hash é o MD5 do e-mail em minúsculas — exigido pela API
 * do Mailchimp; calculado no browser (crypto.subtle).
 */
export async function addLeadToMailchimpAudience(
  listId: string,
  lead: CrmLead,
): Promise<{ ok: boolean; error?: string }> {
  const email = (lead.email || '').trim().toLowerCase()
  if (!email) return { ok: false, error: 'Lead sem e-mail' }
  try {
    const data = new TextEncoder().encode(email)
    const digest = await crypto.subtle.digest('MD5', data)
    const hash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
    const result = await execute('MAILCHIMP_ADD_OR_UPDATE_LIST_MEMBER', {
      list_id: listId,
      email_address: lead.email!.trim(),
      status_if_new: 'subscribed',
      subscriber_hash: hash,
      merge_fields: mergeFieldsOf(lead),
    })
    if (!result.successful) {
      return { ok: false, error: result.error || 'Falha no envio ao Mailchimp' }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Falha no envio ao Mailchimp' }
  }
}

/** Envia todos os leads à audiência escolhida e devolve o resumo real. */
export async function syncLeadsToMailchimp(
  listId: string,
  leads: CrmLead[],
): Promise<{ exported: number; failed: number; error?: string; noEmail: number }> {
  let exported = 0
  let failed = 0
  let noEmail = 0
  let firstError: string | undefined

  for (const lead of leads) {
    if (!lead.email?.trim()) {
      noEmail += 1
      continue
    }
    const res = await addLeadToMailchimpAudience(listId, lead)
    if (res.ok) {
      exported += 1
    } else {
      failed += 1
      if (!firstError) firstError = res.error
    }
  }

  return { exported, failed, noEmail, error: firstError }
}
