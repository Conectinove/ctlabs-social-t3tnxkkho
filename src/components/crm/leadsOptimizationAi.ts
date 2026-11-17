import type { CrmLead, CrmTask } from '@/types'
import { CRM_SOURCE_LABELS, CRM_STATUS_LABELS } from '@/services/crm'
import { LEADS_OPTIMIZATION_PROMPT } from './leadsOptimizationPrompt'

/**
 * Monta o payload REAL (somente leads/tarefas já carregados na página) para o
 * painel "⚡ Otimizar leads com IA" do CRM — nenhum dado simulado e nenhum
 * refetch: tudo deriva de CrmLead[] e CrmTask[] recebidos do chamador.
 * Mesmo padrão de salesFunnelAi.ts / postsPerformanceAi.ts.
 */

const DAY_MS = 86400000

export interface LeadOptimizationPayload {
  /** Texto estruturado com todos os leads e o contexto de pipeline deles. */
  dados: string
  /** Quantidade de leads enviados (para estados honestos na UI). */
  leadCount: number
}

const statusLabel = (lead: CrmLead): string =>
  (CRM_STATUS_LABELS as Record<string, { label: string }>)[lead.status]?.label || lead.status

const sourceLabel = (lead: CrmLead): string =>
  lead.source
    ? (CRM_SOURCE_LABELS as Record<string, string>)[lead.source] || lead.source
    : 'não informada'

const daysSince = (iso?: string): number | null => {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return null
  return Math.floor((Date.now() - t) / DAY_MS)
}

export function buildLeadsOptimizationAiPayload(
  leads: CrmLead[],
  tasks: CrmTask[],
): LeadOptimizationPayload {
  const openTasksByLead = new Map<string, number>()
  for (const t of tasks) {
    if (t.status !== 'pendente' || !t.lead) continue
    openTasksByLead.set(t.lead, (openTasksByLead.get(t.lead) || 0) + 1)
  }

  const lines: string[] = [`Total de leads no CRM: ${leads.length}`]
  lines.push('LEADS (todos, um bloco por lead):')

  for (const lead of leads) {
    const daysInStage = daysSince(lead.updated) // lead "parado" = nunca mudou de etapa
    const daysSinceContact = daysSince(lead.last_contact_date)
    const openTasks = openTasksByLead.get(lead.id) || 0
    const parts = [`nome: "${lead.name}"`, `etapa: ${statusLabel(lead)}`]
    if (lead.source) parts.push(`origem: ${sourceLabel(lead)}`)
    if (lead.email) parts.push(`e-mail: ${lead.email}`)
    parts.push(`criado há ${daysSince(lead.created) ?? '?'} dia(s)`)
    parts.push(
      daysSinceContact === null
        ? 'nunca contatado'
        : `último contato há ${daysSinceContact} dia(s)`,
    )
    parts.push(`sem mudança de etapa há ${daysInStage ?? '?'} dia(s)`)
    if (openTasks > 0) parts.push(`tarefas abertas: ${openTasks}`)
    if (lead.notes) parts.push(`notas: ${lead.notes.slice(0, 160)}`)
    lines.push(`- ${parts.join('; ')}`)
  }

  const pendingTasks = tasks.filter((t) => t.status === 'pendente').length
  lines.push(`Tarefas abertas no CRM (total): ${pendingTasks}`)

  return { dados: lines.join('\n'), leadCount: leads.length }
}

export interface LeadRecommendation {
  lead: CrmLead
  reason: string
}

/**
 * Extrai as linhas "- \"Nome\" — motivo" da resposta e casa cada nome com os
 * leads REAIS carregados — só vira chip clicável o nome que existe no CRM.
 */
export function extractLeadRecommendations(answer: string, leads: CrmLead[]): LeadRecommendation[] {
  const byName = new Map<string, CrmLead>()
  for (const lead of leads) byName.set(lead.name.toLowerCase(), lead)

  const out: LeadRecommendation[] = []
  const seen = new Set<string>()
  for (const line of answer.split('\n')) {
    const m = line.match(/^\s*[-•*]\s*["“'](.+?)["”']\s*[—–\-:]\s*(.+)$/)
    if (!m) continue
    const lead = byName.get(m[1].trim().toLowerCase())
    if (!lead || seen.has(lead.id)) continue
    seen.add(lead.id)
    out.push({ lead, reason: m[2].trim().slice(0, 140) })
  }
  return out
}
