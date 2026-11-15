import { TONE_OPTIONS, GOAL_OPTIONS } from '@/components/labs/creativesShared'
import type { LabsCreativeResultRecord } from '@/services/labsCreatives'

export interface CreativeReportSummary {
  totalBatches: number
  totalVariations: number
  usedVariations: number
  usageRate: number
  byTone: Array<{ label: string; value: string; count: number; share: number }>
  byGoal: Array<{ label: string; value: string; count: number; share: number }>
  topBriefings: Array<{ briefing: string; count: number }>
}

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** Agrega os lotes persistidos em métricas de relatório. */
export function buildCreativeReport(records: LabsCreativeResultRecord[]): CreativeReportSummary {
  let totalVariations = 0
  let usedVariations = 0
  const toneCounts = new Map<string, number>()
  const goalCounts = new Map<string, number>()
  const briefingCounts = new Map<string, number>()

  for (const rec of records) {
    toneCounts.set(rec.tone, (toneCounts.get(rec.tone) || 0) + 1)
    goalCounts.set(rec.goal, (goalCounts.get(rec.goal) || 0) + 1)
    const key = normalize(rec.briefing || '')
    if (key)
      briefingCounts.set(rec.briefing.trim(), (briefingCounts.get(rec.briefing.trim()) || 0) + 1)
    for (const v of rec.variations || []) {
      totalVariations += 1
      if (v.used) usedVariations += 1
    }
  }

  const countByTone = records.length || 1
  const countByGoal = records.length || 1

  return {
    totalBatches: records.length,
    totalVariations,
    usedVariations,
    usageRate: totalVariations > 0 ? Math.round((usedVariations / totalVariations) * 100) : 0,
    byTone: TONE_OPTIONS.map((t) => ({
      label: t.label,
      value: t.value,
      count: toneCounts.get(t.value) || 0,
      share: (toneCounts.get(t.value) || 0) / countByTone,
    })).sort((a, b) => b.count - a.count),
    byGoal: GOAL_OPTIONS.map((g) => ({
      label: g.label,
      value: g.value,
      count: goalCounts.get(g.value) || 0,
      share: (goalCounts.get(g.value) || 0) / countByGoal,
    })).sort((a, b) => b.count - a.count),
    topBriefings: [...briefingCounts.entries()]
      .map(([briefing, count]) => ({ briefing, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  }
}

/** CSV no padrão dos relatórios: BOM para Excel, ponto e vírgula, aspas duplas. */
export function exportCreativeReportToCSV(records: LabsCreativeResultRecord[]): void {
  const rows: string[][] = []
  const summary = buildCreativeReport(records)
  rows.push(['Relatório de desempenho dos criativos (Labs)'])
  rows.push([])
  rows.push(['Métrica', 'Valor'])
  rows.push(['Lotes gerados', String(summary.totalBatches)])
  rows.push(['Criativos (variações) gerados', String(summary.totalVariations)])
  rows.push(['Variações usadas', String(summary.usedVariations)])
  rows.push(['Taxa de uso (%)', String(summary.usageRate)])
  rows.push([])
  rows.push(['Distribuição por tom de voz', 'Lotes'])
  for (const t of summary.byTone) rows.push([t.label, String(t.count)])
  rows.push([])
  rows.push(['Distribuição por objetivo', 'Lotes'])
  for (const g of summary.byGoal) rows.push([g.label, String(g.count)])
  rows.push([])
  rows.push(['Briefings mais frequentes', 'Repetições'])
  for (const b of summary.topBriefings) rows.push([b.briefing, String(b.count)])
  rows.push([])
  rows.push(['Detalhe dos criativos'])
  rows.push([
    'Data',
    'Briefing',
    'Tom',
    'Objetivo',
    'Variação',
    'Headline',
    'Corpo',
    'CTA',
    'Usada',
  ])
  for (const rec of records) {
    for (const v of rec.variations || []) {
      rows.push([
        new Date(rec.created).toLocaleString('pt-BR'),
        rec.briefing,
        rec.tone,
        rec.goal,
        v.letter,
        v.headline,
        v.body,
        v.cta,
        v.used ? 'Sim' : 'Não',
      ])
    }
  }

  const esc = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`
  const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(';')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `criativos-labs-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
