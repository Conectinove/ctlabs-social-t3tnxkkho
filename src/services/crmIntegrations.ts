import pb from '@/lib/pocketbase/client'
import { execute, listConnectors } from '@/lib/skipConnectors'
import { CRM_SOURCE_LABELS, CRM_STATUS_LABELS } from '@/services/crm'
import { CrmLead } from '@/types'

/** Plataformas de CRM com exportação direta via conector */
export type CrmPlatformId = 'hubspot' | 'pipedrive' | 'zoho'

/**
 * Destinos de CRM/base de contatos SEM toolkit de conector no plano atual:
 * a exportação é um CSV pronto para importação manual (caminho honesto —
 * nenhuma integração automática é simulada).
 */
export type CrmImportTargetId = 'notion' | 'airtable' | 'monday' | 'zendesk'
/** Mailchimp sincroniza via conector dedicado (serviço mailchimpSync) e registra no mesmo log. */
export type CrmLogPlatformId = CrmPlatformId | CrmImportTargetId | 'mailchimp'

export interface CrmImportTargetMeta {
  id: CrmImportTargetId
  name: string
  hint: string
}

export const CRM_IMPORT_TARGETS: CrmImportTargetMeta[] = [
  { id: 'notion', name: 'Notion', hint: 'Importe o CSV como banco de dados (Merge with CSV).' },
  { id: 'airtable', name: 'Airtable', hint: 'Crie uma base e importe o CSV como tabela.' },
  { id: 'monday', name: 'Monday.com', hint: 'Importe o CSV como novo board (Import data > CSV).' },
  { id: 'zendesk', name: 'Zendesk', hint: 'Importe o CSV em Customers (importação em massa).' },
]

export const CRM_PLATFORM_LABELS: Record<CrmLogPlatformId, string> = {
  hubspot: 'HubSpot',
  pipedrive: 'Pipedrive',
  zoho: 'Zoho CRM',
  notion: 'Notion (CSV)',
  airtable: 'Airtable (CSV)',
  monday: 'Monday.com (CSV)',
  zendesk: 'Zendesk (CSV)',
  mailchimp: 'Mailchimp',
}

export interface CrmPlatformMeta {
  id: CrmPlatformId
  name: string
  /** Tool real do conector usada na exportação */
  tool: string
}

export const CRM_PLATFORMS: CrmPlatformMeta[] = [
  { id: 'hubspot', name: 'HubSpot', tool: 'HUBSPOT_CREATE_CONTACTS' },
  { id: 'pipedrive', name: 'Pipedrive', tool: 'PIPEDRIVE_ADD_A_PERSON' },
  { id: 'zoho', name: 'Zoho CRM', tool: 'ZOHO_CREATE_LEAD' },
]

const BOM = '\uFEFF'

function csvCell(value: string | number | undefined | null): string {
  const s = String(value ?? '')
  return `"${s.replace(/"/g, '""').replace(/(\r\n|\n|\r)/gm, ' ')}"`
}

/** Linha CSV (mesma ordem do exportLeadsToCSV de crm.ts) */
function leadCsvRow(lead: CrmLead): string {
  const sourceLabel = lead.source
    ? (CRM_SOURCE_LABELS as Record<string, string>)[lead.source] || lead.source
    : 'Outro'
  const statusLabel =
    (CRM_STATUS_LABELS as Record<string, { label: string }>)[lead.status]?.label || lead.status
  return [
    csvCell(lead.name),
    csvCell(lead.email || '-'),
    csvCell(lead.phone || '-'),
    csvCell(sourceLabel),
    csvCell(statusLabel),
    csvCell(
      lead.last_contact_date ? new Date(lead.last_contact_date).toLocaleDateString('pt-BR') : '-',
    ),
    csvCell(new Date(lead.created).toLocaleDateString('pt-BR')),
    csvCell(lead.notes || ''),
  ].join(',')
}

/** Constrói o CSV com BOM a partir dos leads exportados */
export function buildLeadsCsv(leads: CrmLead[]): string {
  const lines = [
    '"CRM CTLABS SOCIAL - EXPORTAÇÃO DE LEADS"',
    `"Gerado em: ${new Date().toLocaleString('pt-BR')}"`,
    `"Total de Leads: ${leads.length}"`,
    '',
    '"NOME DO LEAD","E-MAIL","TELEFONE","ORIGEM","STATUS","ULTIMO CONTATO","CRIADO EM","NOTAS"',
  ]
  leads.forEach((l) => lines.push(leadCsvRow(l)))
  return BOM + lines.join('\r\n')
}

/** Registra a exportação na coleção crm_sync_log.
 * Campos REAIS da coleção (0061): owner, platform, status, leads_total,
 * leads_exported, leads_failed, detail — "creator"/"error_message" não
 * existem e faziam TODA gravação de log falhar em silêncio.
 */
export async function logCrmSync(entry: {
  platform: CrmLogPlatformId
  status: 'sucesso' | 'erro'
  leads_exported: number
  leads_total: number
  error_message?: string
}): Promise<void> {
  const currentUserId = pb.authStore.model?.id
  if (!currentUserId) throw new Error('Usuário não autenticado')
  await pb.collection('crm_sync_log').create({
    owner: currentUserId,
    platform: entry.platform,
    status: entry.status,
    leads_exported: entry.leads_exported,
    leads_total: entry.leads_total,
    detail: entry.error_message?.slice(0, 500) || '',
  })
}

/** Últimos registros de sincronização do criador (para o painel "última exportação") */
export async function listCrmSyncLog(): Promise<
  Array<{
    id: string
    platform: string
    status: string
    leads_exported: number
    leads_total: number
    detail: string
    created: string
  }>
> {
  try {
    const records = await pb.collection('crm_sync_log').getFullList({
      sort: '-created',
      requestKey: null,
    })
    return records as unknown as Array<{
      id: string
      platform: string
      status: string
      leads_exported: number
      leads_total: number
      detail: string
      created: string
    }>
  } catch {
    return []
  }
}

/** Verifica se um toolkit está conectado */
export async function isPlatformConnected(platform: CrmPlatformId): Promise<boolean> {
  try {
    const statuses = await listConnectors()
    const st = statuses.find((s) => s.toolkit === platform)
    return st?.status === 'connected'
  } catch {
    return false
  }
}

/**
 * Envia um lead para a plataforma de CRM conectada, usando a tool real do
 * conector. O tipo CrmLead não tem empresa/valor de deal — exportamos apenas
 * os campos que existem: nome, e-mail, telefone, origem, status e notas.
 */
export async function exportLeadToPlatform(
  platform: CrmPlatformId,
  lead: CrmLead,
): Promise<{ ok: boolean; error?: string }> {
  const sourceLabel = lead.source
    ? (CRM_SOURCE_LABELS as Record<string, string>)[lead.source] || lead.source
    : 'Outro'
  const statusLabel =
    (CRM_STATUS_LABELS as Record<string, { label: string }>)[lead.status]?.label || lead.status

  let args: Record<string, unknown>
  switch (platform) {
    case 'hubspot':
      // HUBSPOT_CREATE_CONTACTS: batch com inputs[{ properties }]
      args = {
        inputs: [
          {
            properties: {
              firstname: lead.name,
              email: lead.email || undefined,
              phone: lead.phone || undefined,
              hs_lead_status: statusLabel,
              notes_last_updated: lead.notes || undefined,
            },
          },
        ],
      }
      break
    case 'pipedrive':
      // PIPEDRIVE_ADD_A_PERSON: name + email[]/phone[] (arrays)
      args = {
        name: lead.name,
        email: lead.email ? [lead.email] : undefined,
        phone: lead.phone ? [lead.phone] : undefined,
      }
      break
    case 'zoho':
      // ZOHO_CREATE_LEAD: Last_Name obrigatório
      args = {
        Last_Name: lead.name,
        First_Name: undefined,
        Email: lead.email || undefined,
        Phone: lead.phone || undefined,
        Lead_Source: sourceLabel,
        Lead_Status: statusLabel,
        Description: lead.notes || undefined,
      }
      break
  }

  try {
    const tool = CRM_PLATFORMS.find((p) => p.id === platform)?.tool
    if (!tool) return { ok: false, error: 'Plataforma não suportada' }
    const result = await execute(tool, args)
    if (!result.successful) {
      return { ok: false, error: result.error || 'Falha na exportação' }
    }
    return { ok: true, error: undefined }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Falha na exportação' }
  }
}

/**
 * Exporta todos os leads para a plataforma conectada, um por um, e registra
 * o resultado em crm_sync_log. Retorna o resumo para a UI.
 */
export async function exportLeadsToPlatform(
  platform: CrmPlatformId,
  leads: CrmLead[],
): Promise<{ exported: number; failed: number; error?: string }> {
  let exported = 0
  let failed = 0
  let firstError: string | undefined

  for (const lead of leads) {
    const res = await exportLeadToPlatform(platform, lead)
    if (res.ok) {
      exported += 1
    } else {
      failed += 1
      if (!firstError) firstError = res.error || 'Falha na exportação'
    }
  }

  try {
    await logCrmSync({
      platform,
      status: failed === 0 ? 'sucesso' : exported > 0 ? 'sucesso' : 'erro',
      leads_exported: exported,
      leads_total: leads.length,
      error_message: firstError,
    })
  } catch (err) {
    console.warn('Falha ao registrar crm_sync_log:', err)
  }
  return { exported, failed, error: firstError }
}

/**
 * Baixa o CSV de leads formatado para importação manual no destino
 * (Notion/Airtable/Monday/Zendesk) e registra o evento no crm_sync_log.
 * Não há chamada de API ao destino — o rótulo na UI é honesto sobre isso.
 */
export async function downloadLeadsForImport(
  target: CrmImportTargetId,
  leads: CrmLead[],
): Promise<number> {
  const csv = buildLeadsCsv(leads)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `ctlabs-leads-${target}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  try {
    await logCrmSync({
      platform: target,
      status: 'sucesso',
      leads_exported: leads.length,
      leads_total: leads.length,
    })
  } catch (err) {
    console.warn('Falha ao registrar crm_sync_log:', err)
  }
  return leads.length
}
