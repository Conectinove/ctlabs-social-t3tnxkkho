import pb from '@/lib/pocketbase/client'
import {
  CrmLead,
  CrmLeadStatus,
  CrmLeadSource,
  CrmLeadFollowupStatus,
  CrmTask,
  CrmTaskStatus,
} from '@/types'

export interface CreateLeadInput {
  name: string
  email?: string
  phone?: string
  source?: CrmLeadSource
  status?: CrmLeadStatus
  notes?: string
  followup_interval_days?: number
  followup_max_touches?: number
  followup_status?: CrmLeadFollowupStatus
}

export interface UpdateLeadInput {
  name?: string
  email?: string
  phone?: string
  source?: CrmLeadSource
  status?: CrmLeadStatus
  notes?: string
  last_contact_date?: string
  followup_interval_days?: number
  followup_max_touches?: number
  followup_status?: CrmLeadFollowupStatus
  followup_touches_sent?: number
  followup_last_sent?: string
}

/** Rótulos da sequência de follow-up (seletor no diálogo do lead) */
export const CRM_FOLLOWUP_STATUS_LABELS: Record<CrmLeadFollowupStatus, string> = {
  inativa: 'Inativa',
  ativa: 'Ativa',
  pausada: 'Pausada',
  concluida: 'Concluída',
}

/** Opções do seletor de status da sequência (mesmos valores do enum) */
export const FOLLOWUP_STATUS_OPTIONS: Array<{ value: CrmLeadFollowupStatus; label: string }> = (
  Object.entries(CRM_FOLLOWUP_STATUS_LABELS) as Array<[CrmLeadFollowupStatus, string]>
).map(([value, label]) => ({ value, label }))

export interface CreateTaskInput {
  lead?: string
  title: string
  description?: string
  due_date: string
  status?: CrmTaskStatus
  trigger_status?: string
}

export const CRM_STATUS_LABELS: Record<
  CrmLeadStatus,
  { label: string; color: string; badgeClass: string }
> = {
  novo: {
    label: 'Novo Lead',
    color: '#3b82f6',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  contato_feito: {
    label: 'Contato Feito',
    color: '#8b5cf6',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  qualificado: {
    label: 'Qualificado',
    color: '#06b6d4',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  proposta: {
    label: 'Proposta em Elaboração',
    color: '#d97706',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  proposta_enviada: {
    label: 'Proposta Enviada',
    color: '#f59e0b',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  negociacao: {
    label: 'Negociação',
    color: '#a855f7',
    badgeClass: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  },
  ganho: {
    label: 'Ganho (Fechado)',
    color: '#10b981',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  perdido: {
    label: 'Perdido',
    color: '#ef4444',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
}

export const CRM_SOURCE_LABELS: Record<CrmLeadSource, string> = {
  instagram: 'Instagram',
  google_ads: 'Google Ads',
  indicacao: 'Indicação',
  comunidade: 'Comunidade Ctlabs',
  evento: 'Evento',
  site: 'Site / Landing Page',
  outro: 'Outro Canal',
}

/**
 * Filtros combináveis da busca avançada de leads (texto + etapa + origem +
 * período de criação). Usados na página do CRM, tanto na visão de lista
 * quanto no kanban — a mesma lógica alimenta as duas.
 */
export interface CrmLeadFilters {
  query?: string
  status?: CrmLeadStatus | null
  /** null/'all' = qualquer origem */
  source?: string | null
  /** data de criação inicial (YYYY-MM-DD, inclusiva) */
  dateFrom?: string
  /** data de criação final (YYYY-MM-DD, inclusiva) */
  dateTo?: string
}

/** O lead satisfaz TODOS os filtros ativos ao mesmo tempo (combináveis). */
export function crmLeadMatchesFilters(lead: CrmLead, f: CrmLeadFilters): boolean {
  if (f.status && lead.status !== f.status) return false
  if (f.source && f.source !== 'all' && lead.source !== f.source) return false
  const q = (f.query || '').trim().toLowerCase()
  if (q) {
    const matchesName = lead.name.toLowerCase().includes(q)
    const matchesEmail = lead.email ? lead.email.toLowerCase().includes(q) : false
    const matchesPhone = lead.phone ? lead.phone.toLowerCase().includes(q) : false
    const matchesNotes = lead.notes ? lead.notes.toLowerCase().includes(q) : false
    if (!matchesName && !matchesEmail && !matchesPhone && !matchesNotes) return false
  }
  const created = lead.created ? new Date(lead.created) : null
  if (f.dateFrom) {
    const from = new Date(`${f.dateFrom}T00:00:00`)
    if (!created || created < from) return false
  }
  if (f.dateTo) {
    const to = new Date(`${f.dateTo}T23:59:59.999`)
    if (!created || created > to) return false
  }
  return true
}

/** Quantos filtros estão ativos (para chips removíveis e estado vazio). */
export function crmActiveFilterCount(f: CrmLeadFilters): number {
  let n = 0
  if ((f.query || '').trim()) n++
  if (f.status) n++
  if (f.source && f.source !== 'all') n++
  if (f.dateFrom) n++
  if (f.dateTo) n++
  return n
}

/** Há algum valor de filtro preenchido (mesmo sem lead carregado ainda). */
export function crmHasFilterValues(f: CrmLeadFilters): boolean {
  return crmActiveFilterCount(f) > 0
}

export const CRM_TASK_TYPE_LABELS: Record<string, { label: string; icon: string }> = {
  follow_up: { label: 'Follow-up', icon: 'Phone' },
  email: { label: 'E-mail', icon: 'Mail' },
  meeting: { label: 'Reunião', icon: 'Calendar' },
  proposal: { label: 'Proposta', icon: 'FileText' },
  other: { label: 'Outro', icon: 'CheckCircle' },
  novo: { label: 'Novo Contato', icon: 'Sparkles' },
  contato_feito: { label: 'Contato Realizado', icon: 'Send' },
  qualificado: { label: 'Qualificação', icon: 'Target' },
  proposta: { label: 'Elaborar Proposta', icon: 'FileEdit' },
  proposta_enviada: { label: 'Acompanhar Proposta', icon: 'Clock' },
  negociacao: { label: 'Negociação Final', icon: 'Handshake' },
  ganho: { label: 'Boas-vindas', icon: 'Award' },
  perdido: { label: 'Nutrição Futura', icon: 'HelpCircle' },
}

/**
 * Retorna sugestão automática de tarefa para a lista de "Datas Próximas"
 * acionada ao mudar o status de um lead no funil.
 */
export function getAutoTaskSuggestionForStatus(
  status: CrmLeadStatus,
  leadName: string,
): { title: string; description: string; daysOffset: number } {
  switch (status) {
    case 'novo':
      return {
        title: `Primeiro contato com ${leadName}`,
        description: `Entrar em contato via e-mail ou WhatsApp para apresentar as soluções do Ctlabs.`,
        daysOffset: 1, // amanhã
      }
    case 'contato_feito':
      return {
        title: `Follow-up e diagnóstico de necessidades com ${leadName}`,
        description: `Confirmar recebimento do primeiro contato e coletar detalhes sobre objetivos do lead.`,
        daysOffset: 2,
      }
    case 'qualificado':
      return {
        title: `Elaborar e enviar proposta para ${leadName}`,
        description: `Estruturar proposta comercial ou pacote de conteúdos customizado.`,
        daysOffset: 3,
      }
    case 'proposta':
    case 'proposta_enviada':
      return {
        title: `Cobrar feedback sobre a proposta com ${leadName}`,
        description: `Verificar se restou alguma dúvida contratual, prazo ou forma de pagamento.`,
        daysOffset: 4,
      }
    case 'negociacao':
      return {
        title: `Negociação final com ${leadName}`,
        description: `Alinhar condições finais (valores, prazos e forma de pagamento) e preparar o fechamento.`,
        daysOffset: 2,
      }
    case 'ganho':
      return {
        title: `Onboarding e boas-vindas para ${leadName}`,
        description: `Liberar acessos exclusivos de comunidade/assinatura e alinhar próximos passos.`,
        daysOffset: 1,
      }
    case 'perdido':
      return {
        title: `Pesquisa de motivos de perda / Nutrição futura: ${leadName}`,
        description: `Registrar objeções apresentadas e agendar recontato em 60 dias.`,
        daysOffset: 30,
      }
  }
}

/**
 * Lista todos os leads pertencentes ao criador atual
 */
export async function getLeads(): Promise<CrmLead[]> {
  try {
    const records = await pb.collection('crm_leads').getFullList({
      sort: '-created',
      requestKey: null,
    })
    return records as unknown as CrmLead[]
  } catch (err) {
    console.warn('Erro ao carregar leads:', err)
    return []
  }
}

/**
 * Cria um novo lead e gera automaticamente a primeira tarefa de próximo contato
 */
export async function createLead(input: CreateLeadInput): Promise<CrmLead> {
  const currentUserId = pb.authStore.model?.id
  if (!currentUserId) throw new Error('Usuário não autenticado')

  const initialStatus: CrmLeadStatus = input.status || 'novo'
  const record = await pb.collection('crm_leads').create({
    creator: currentUserId,
    name: input.name.trim(),
    email: input.email?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    source: input.source || 'outro',
    status: initialStatus,
    notes: input.notes?.trim() || undefined,
  })

  const newLead = record as unknown as CrmLead

  // Automação de Funil: gera automaticamente uma tarefa na lista de "Datas Próximas"
  try {
    const autoTask = getAutoTaskSuggestionForStatus(initialStatus, newLead.name)
    const dueDate = new Date()
    dueDate.setDate(dueDate.getDate() + autoTask.daysOffset)

    await createTask({
      lead: newLead.id,
      title: autoTask.title,
      description: autoTask.description,
      due_date: dueDate.toISOString(),
      trigger_status: initialStatus,
    })
  } catch (taskErr) {
    console.warn('Erro ao gerar tarefa automática de criação do lead:', taskErr)
  }

  return newLead
}

/**
 * Atualiza um lead existente.
 * Se o status foi alterado, gera AUTOMATICAMENTE uma tarefa na lista de "Datas Próximas"
 */
export async function updateLeadStatus(
  leadId: string,
  newStatus: CrmLeadStatus,
  previousStatus?: CrmLeadStatus,
): Promise<CrmLead> {
  return updateLead(leadId, { status: newStatus }, previousStatus)
}

export async function updateLead(
  leadId: string,
  input: UpdateLeadInput,
  previousStatus?: CrmLeadStatus,
): Promise<CrmLead> {
  const record = await pb.collection('crm_leads').update(leadId, input)
  const updatedLead = record as unknown as CrmLead

  // Automação: se o status mudou, gera tarefa com data sugerida na lista de Datas Próximas
  if (input.status && previousStatus && input.status !== previousStatus) {
    try {
      const autoTask = getAutoTaskSuggestionForStatus(input.status, updatedLead.name)
      const dueDate = new Date()
      dueDate.setDate(dueDate.getDate() + autoTask.daysOffset)

      await createTask({
        lead: updatedLead.id,
        title: autoTask.title,
        description: autoTask.description,
        due_date: dueDate.toISOString(),
        trigger_status: input.status,
      })
    } catch (taskErr) {
      console.warn('Erro ao criar tarefa automática de mudança de status:', taskErr)
    }
  }

  return updatedLead
}

/**
 * Exclui um lead
 */
export async function deleteLead(leadId: string): Promise<boolean> {
  try {
    await pb.collection('crm_leads').delete(leadId)
    return true
  } catch (err) {
    console.error('Erro ao deletar lead:', err)
    return false
  }
}

/**
 * Atualiza a data do último e-mail/contato enviado ao lead
 */
export async function markLeadContacted(leadId: string): Promise<void> {
  try {
    await pb.collection('crm_leads').update(leadId, {
      last_contact_date: new Date().toISOString(),
    })
  } catch (err) {
    console.warn('Erro ao atualizar last_contact_date do lead:', err)
  }
}

/**
 * Registra um toque REAL de follow-up: incrementa followup_touches_sent e
 * atualiza followup_last_sent. Quando os toques enviados chegam ao máximo
 * configurado, a sequência é marcada como concluída. Toques nunca inventados —
 * só é chamado depois de um envio de e-mail de verdade (email_send_log).
 */
export async function recordFollowupTouch(lead: CrmLead): Promise<CrmLead> {
  const touchesSent = (lead.followup_touches_sent || 0) + 1
  const maxTouches = lead.followup_max_touches || 3
  const finished = touchesSent >= maxTouches

  try {
    const record = await pb.collection('crm_leads').update(lead.id, {
      followup_touches_sent: touchesSent,
      followup_last_sent: new Date().toISOString(),
      ...(finished ? { followup_status: 'concluida' as CrmLeadFollowupStatus } : {}),
    })
    return record as unknown as CrmLead
  } catch (err) {
    console.warn('Erro ao registrar toque de follow-up:', err)
    return lead
  }
}

/** Próximo toque pendente da sequência (ou null quando a sequência terminou) */
export function nextFollowupTouchNumber(lead: CrmLead): number | null {
  if (lead.followup_status === 'concluida' || lead.followup_status === 'pausada') return null
  const sent = lead.followup_touches_sent || 0
  const max = lead.followup_max_touches || 0
  if (max > 0 && sent >= max) return null
  return sent + 1
}

/** Próxima data sugerida de toque, com base no intervalo e no último envio real */
export function nextFollowupDate(lead: CrmLead): string | null {
  if (nextFollowupTouchNumber(lead) === null) return null
  const interval = lead.followup_interval_days || 3
  const base = lead.followup_last_sent ? new Date(lead.followup_last_sent) : new Date()
  base.setDate(base.getDate() + interval)
  return base.toISOString()
}

/**
 * Lista as tarefas / datas próximas do CRM
 */
export async function getCrmTasks(options?: { leadId?: string }): Promise<CrmTask[]> {
  try {
    let filter = ''
    if (options?.leadId) {
      filter = `lead = '${options.leadId}'`
    }
    const records = await pb.collection('crm_tasks').getFullList({
      filter: filter || undefined,
      sort: 'due_date',
      expand: 'lead',
      requestKey: null,
    })
    return records as unknown as CrmTask[]
  } catch (err) {
    console.warn('Erro ao carregar tarefas do CRM:', err)
    return []
  }
}

/**
 * Cria uma tarefa do CRM
 */
export async function createTask(input: CreateTaskInput): Promise<CrmTask> {
  const currentUserId = pb.authStore.model?.id
  if (!currentUserId) throw new Error('Usuário não autenticado')

  const record = await pb.collection('crm_tasks').create({
    creator: currentUserId,
    lead: input.lead || undefined,
    title: input.title.trim(),
    description: input.description?.trim() || undefined,
    due_date: input.due_date,
    status: input.status || 'pendente',
    trigger_status: input.trigger_status || undefined,
  })

  return record as unknown as CrmTask
}

/**
 * Atualiza status da tarefa
 */
export async function updateTaskStatus(taskId: string, status: CrmTaskStatus): Promise<CrmTask> {
  const record = await pb.collection('crm_tasks').update(taskId, { status })
  return record as unknown as CrmTask
}

/**
 * Marca tarefa como concluída
 */
export async function completeCrmTask(taskId: string): Promise<CrmTask> {
  return updateTaskStatus(taskId, 'concluida')
}

/**
 * Deleta uma tarefa
 */
export async function deleteTask(taskId: string): Promise<boolean> {
  try {
    await pb.collection('crm_tasks').delete(taskId)
    return true
  } catch (err) {
    console.error('Erro ao excluir tarefa:', err)
    return false
  }
}

/**
 * Alias para deleção de tarefa
 */
export async function deleteCrmTask(taskId: string): Promise<boolean> {
  return deleteTask(taskId)
}

/**
 * Criação manual de tarefa
 */
export async function createManualTask(input: CreateTaskInput): Promise<CrmTask> {
  return createTask(input)
}

/**
 * Formata data de vencimento relativa
 */
export function formatRelativeDueDate(dateString: string): string {
  try {
    const due = new Date(dateString)
    const now = new Date()
    const diffTime = due.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    if (diffDays < 0) {
      return `Atrasada (${Math.abs(diffDays)}d)`
    }
    if (diffDays === 0) {
      return 'Vence hoje'
    }
    if (diffDays === 1) {
      return 'Vence amanhã'
    }
    return `Vence em ${diffDays} dias`
  } catch {
    return dateString
  }
}

/**
 * Exporta lista de leads para formato CSV com BOM UTF-8
 */
export function exportLeadsToCSV(leads: CrmLead[], filename = 'leads-crm-ctlabs'): void {
  const lines: string[] = []
  lines.push('"CRM CTLABS SOCIAL - EXPORTAÇÃO DE LEADS"')
  lines.push(`"Gerado em: ${new Date().toLocaleString('pt-BR')}"`)
  lines.push(`"Total de Leads: ${leads.length}"`)
  lines.push('')
  lines.push(
    '"NOME DO LEAD","E-MAIL","TELEFONE","ORIGEM","STATUS","ULTIMO CONTATO","CRIADO EM","NOTAS"',
  )

  leads.forEach((l) => {
    const email = l.email || '-'
    const phone = l.phone || '-'
    const sourceLabel = l.source ? CRM_SOURCE_LABELS[l.source] || l.source : 'Outro'
    const statusLabel = CRM_STATUS_LABELS[l.status]?.label || l.status
    const lastContact = l.last_contact_date
      ? new Date(l.last_contact_date).toLocaleDateString('pt-BR')
      : '-'
    const created = new Date(l.created).toLocaleDateString('pt-BR')
    const cleanNotes = (l.notes || '').replace(/"/g, '""').replace(/(\r\n|\n|\r)/gm, ' ')

    lines.push(
      `"${l.name}","${email}","${phone}","${sourceLabel}","${statusLabel}","${lastContact}","${created}","${cleanNotes}"`,
    )
  })

  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
