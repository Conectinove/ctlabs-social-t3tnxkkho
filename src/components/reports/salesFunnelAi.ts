import type { CrmLead } from '@/types'

/**
 * Monta o payload REAL (somente números da aba) para o card ✨ do
 * "Funil de vendas visual" — nenhum dado simulado: tudo deriva dos
 * CrmLead[] já carregados e filtrados pela aba Leads de /relatorios.
 */

/** Ordem real do pipeline (mesma de services/crm.ts / SalesFunnelChart). */
const FUNNEL_ORDER = [
  'novo',
  'contato_feito',
  'qualificado',
  'proposta',
  'proposta_enviada',
  'negociacao',
  'ganho',
] as const

const PIPELINE_STATUSES = [...FUNNEL_ORDER, 'perdido'] as const

const STAGE_LABELS: Record<string, string> = {
  novo: 'Novo',
  contato_feito: 'Contato feito',
  qualificado: 'Qualificado',
  proposta: 'Proposta',
  proposta_enviada: 'Proposta enviada',
  negociacao: 'Negociação',
  ganho: 'Ganho',
  perdido: 'Perdido',
}

export function buildSalesFunnelAiPayload(leads: CrmLead[], periodLabel: string): string {
  const total = leads.length
  const byStatus = new Map<string, number>()
  for (const lead of leads) byStatus.set(lead.status, (byStatus.get(lead.status) || 0) + 1)

  const lines: string[] = [`Período filtrado: ${periodLabel}`]
  lines.push(`Total de leads no período: ${total}`)

  // Volume por etapa (as 7 etapas do pipeline + perdidos, à parte).
  for (const status of PIPELINE_STATUSES) {
    lines.push(`  - ${STAGE_LABELS[status] || status}: ${byStatus.get(status) || 0} lead(s)`)
  }

  // Conversão etapa a etapa (só faz sentido quando a etapa anterior tem volume).
  const stepConversions: string[] = []
  for (let i = 1; i < FUNNEL_ORDER.length; i++) {
    const prev = byStatus.get(FUNNEL_ORDER[i - 1]) || 0
    const cur = byStatus.get(FUNNEL_ORDER[i]) || 0
    if (prev > 0) {
      stepConversions.push(
        `  - ${STAGE_LABELS[FUNNEL_ORDER[i - 1]]} → ${STAGE_LABELS[FUNNEL_ORDER[i]]}: ${(
          (cur / prev) *
          100
        ).toFixed(0)}%`,
      )
    }
  }
  lines.push('Conversão etapa a etapa (somente etapas com leads):')
  lines.push(stepConversions.length > 0 ? stepConversions.join('\n') : '  (sem base para calcular)')

  // Conversão total até "Ganho" (ganho ÷ total do período).
  const won = byStatus.get('ganho') || 0
  lines.push(
    `Conversão total até "Ganho": ${
      total > 0 ? `${((won / total) * 100).toFixed(1)}% (${won} de ${total})` : '—'
    }`,
  )

  // Lead mais antigo sem avanço: lead ativo (fora de ganho/perdido) cujo status
  // nunca mudou desde a criação (updated === created) — o mais velho primeiro.
  const active = leads.filter((l) => l.status !== 'ganho' && l.status !== 'perdido')
  const stalled = active
    .filter((l) => l.updated && l.created && l.updated === l.created)
    .sort((a, b) => new Date(a.created).getTime() - new Date(b.created).getTime())
  if (stalled.length > 0) {
    const oldest = stalled[0]
    const days = Math.floor((Date.now() - new Date(oldest.created).getTime()) / 86400000)
    lines.push(
      `Lead mais antigo sem avanço: "${oldest.name}" — na etapa "${
        STAGE_LABELS[oldest.status] || oldest.status
      }" há ${days} dia(s) desde a criação, sem mudança de status`,
    )
  } else {
    lines.push('Lead mais antigo sem avanço: (nenhum lead parado desde a criação no período)')
  }

  return lines.join('\n')
}
