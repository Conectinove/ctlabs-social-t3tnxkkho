import { TONE_OPTIONS, GOAL_OPTIONS } from '@/components/labs/creativesShared'
import type { LabsCreativeResultRecord } from '@/services/labsCreatives'

export interface CreativeReportSummary {
  totalBatches: number
  totalVariations: number
  usedVariations: number
  usageRate: number
  byTone: Array<{ label: string; value: string; count: number; share: number; used: number }>
  byGoal: Array<{ label: string; value: string; count: number; share: number; used: number }>
  topBriefings: Array<{ briefing: string; count: number }>
  /** Melhor tom por taxa de uso (lotes com o tom; null se sem dados). */
  bestTone: { value: string; label: string; usageRate: number; batches: number } | null
  /** Melhor objetivo por taxa de uso. */
  bestGoal: { value: string; label: string; usageRate: number; batches: number } | null
  /** Uso médio por tom (mesma estrutura do byTone, para comparação direta). */
  toneComparison: Array<{ label: string; batches: number; usageRate: number }>
  goalComparison: Array<{ label: string; batches: number; usageRate: number }>
  /** Gerações por período para o gráfico de evolução. */
  timeline: Array<{ label: string; batches: number; variations: number; used: number }>
}

export interface CreativeReportFilters {
  tone: string
  goal: string
}

export const EMPTY_FILTERS: CreativeReportFilters = { tone: 'all', goal: 'all' }

export const filterRecords = (
  records: LabsCreativeResultRecord[],
  filters: CreativeReportFilters,
): LabsCreativeResultRecord[] =>
  records.filter(
    (r) =>
      (filters.tone === 'all' || r.tone === filters.tone) &&
      (filters.goal === 'all' || r.goal === filters.goal),
  )

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

const rate = (used: number, total: number) => (total > 0 ? Math.round((used / total) * 100) : 0)

/** Agrega os lotes persistidos em métricas de relatório. */
export function buildCreativeReport(
  records: LabsCreativeResultRecord[],
  filters: CreativeReportFilters = EMPTY_FILTERS,
): CreativeReportSummary {
  // Comparativos entre lotes usam SEMPRE a base completa, independente dos
  // filtros (senão "melhor tom" com filtro de tom ativo seria tautológico).
  const base = buildBaseSummary(records)
  // O resumo com as métricas principais respeita os filtros.
  const filtered =
    filters.tone === 'all' && filters.goal === 'all'
      ? base
      : buildBaseSummary(filterRecords(records, filters))

  return {
    ...filtered,
    bestTone: base.bestTone,
    bestGoal: base.bestGoal,
    toneComparison: base.toneComparison,
    goalComparison: base.goalComparison,
    timeline: base.timeline,
  }
}

function buildBaseSummary(records: LabsCreativeResultRecord[]): CreativeReportSummary {
  let totalVariations = 0
  let usedVariations = 0
  const toneCounts = new Map<string, number>()
  const goalCounts = new Map<string, number>()
  const briefingCounts = new Map<string, number>()

  // métricas comparativas: por tom e objetivo, lotes x variações usadas
  const toneBatches = new Map<string, { batches: number; variations: number; used: number }>()
  const goalBatches = new Map<string, { batches: number; variations: number; used: number }>()

  // evolução: gerações por período (últimas 8 semanas, label "dd/MM")
  const weekBuckets = new Map<
    string,
    { batches: number; variations: number; used: number; ts: number }
  >()

  for (const rec of records) {
    toneCounts.set(rec.tone, (toneCounts.get(rec.tone) || 0) + 1)
    goalCounts.set(rec.goal, (goalCounts.get(rec.goal) || 0) + 1)
    const key = normalize(rec.briefing || '')
    if (key)
      briefingCounts.set(rec.briefing.trim(), (briefingCounts.get(rec.briefing.trim()) || 0) + 1)

    let vs = 0
    let us = 0
    for (const v of rec.variations || []) {
      totalVariations += 1
      if (v.used) usedVariations += 1
      if (v.used) us += 1
      vs += 1
    }

    if (!toneBatches.has(rec.tone))
      toneBatches.set(rec.tone, { batches: 0, variations: 0, used: 0 })
    const tb = toneBatches.get(rec.tone)!
    tb.batches += 1
    tb.variations += vs
    tb.used += us

    if (!goalBatches.has(rec.goal))
      goalBatches.set(rec.goal, { batches: 0, variations: 0, used: 0 })
    const gb = goalBatches.get(rec.goal)!
    gb.batches += 1
    gb.variations += vs
    gb.used += us

    const ts = new Date(rec.created).getTime()
    const bucketLabel = weekLabel(ts)
    if (!weekBuckets.has(bucketLabel))
      weekBuckets.set(bucketLabel, { batches: 0, variations: 0, used: 0, ts })
    const wb = weekBuckets.get(bucketLabel)!
    wb.batches += 1
    wb.variations += vs
    wb.used += us
  }

  const countByTone = records.length || 1
  const countByGoal = records.length || 1

  const toneComparison = [...toneBatches.entries()]
    .map(([value, v]) => ({
      value,
      label: TONE_OPTIONS.find((t) => t.value === value)?.label ?? value,
      batches: v.batches,
      usageRate: rate(v.used, v.variations),
    }))
    .sort((a, b) => b.usageRate - a.usageRate)

  const goalComparison = [...goalBatches.entries()]
    .map(([value, v]) => ({
      value,
      label: GOAL_OPTIONS.find((g) => g.value === value)?.label ?? value,
      batches: v.batches,
      usageRate: rate(v.used, v.variations),
    }))
    .sort((a, b) => b.usageRate - a.usageRate)

  const bestTone = toneComparison[0] ?? null
  const bestGoal = goalComparison[0] ?? null

  const timeline = [...weekBuckets.entries()]
    .sort((a, b) => a[1].ts - b[1].ts)
    .slice(-8)
    .map(([label, v]) => ({ label, batches: v.batches, variations: v.variations, used: v.used }))

  return {
    totalBatches: records.length,
    totalVariations,
    usedVariations,
    usageRate: rate(usedVariations, totalVariations),
    byTone: TONE_OPTIONS.map((t) => {
      const tb = toneBatches.get(t.value)
      return {
        label: t.label,
        value: t.value,
        count: toneCounts.get(t.value) || 0,
        share: (toneCounts.get(t.value) || 0) / countByTone,
        used: tb?.used ?? 0,
      }
    }).sort((a, b) => b.count - a.count),
    byGoal: GOAL_OPTIONS.map((g) => {
      const gb = goalBatches.get(g.value)
      return {
        label: g.label,
        value: g.value,
        count: goalCounts.get(g.value) || 0,
        share: (goalCounts.get(g.value) || 0) / countByGoal,
        used: gb?.used ?? 0,
      }
    }).sort((a, b) => b.count - a.count),
    topBriefings: [...briefingCounts.entries()]
      .map(([briefing, count]) => ({ briefing, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    bestTone: bestTone
      ? {
          value: bestTone.value,
          label: bestTone.label,
          usageRate: bestTone.usageRate,
          batches: bestTone.batches,
        }
      : null,
    bestGoal: bestGoal
      ? {
          value: bestGoal.value,
          label: bestGoal.label,
          usageRate: bestGoal.usageRate,
          batches: bestGoal.batches,
        }
      : null,
    toneComparison,
    goalComparison,
    timeline,
  }
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** Agrupa as gerações por semana (segunda-feira), no padrão pt-BR dd/MM. */
function weekLabel(ts: number): string {
  const d = new Date(ts)
  const day = d.getDay()
  // Segunda-feira como início da semana
  const monday = new Date(ts - ((day + 6) % 7) * 24 * 60 * 60 * 1000)
  monday.setHours(0, 0, 0, 0)
  return `${String(monday.getDate()).padStart(2, '0')}/${String(monday.getMonth() + 1).padStart(2, '0')}`
}

// weekLabel: agrupamento por semana é determinístico a partir do timestamp —
// WEEK_MS fica aqui caso a granularidade mude no futuro.
void WEEK_MS

/** CSV no padrão dos relatórios: BOM para Excel, ponto e vírgula, aspas duplas. */
export function exportCreativeReportToCSV(
  records: LabsCreativeResultRecord[],
  filters: CreativeReportFilters = EMPTY_FILTERS,
): void {
  const rows: string[][] = []
  const effective = filterRecords(records, filters)
  const summary = buildCreativeReport(effective)
  rows.push(['Relatório de desempenho dos criativos (Labs)'])
  rows.push([
    'Filtros aplicados',
    `tom: ${filters.tone === 'all' ? 'todos' : filters.tone}; objetivo: ${filters.goal === 'all' ? 'todos' : filters.goal}`,
  ])
  rows.push([])
  rows.push(['Métrica', 'Valor'])
  rows.push(['Lotes gerados', String(summary.totalBatches)])
  rows.push(['Criativos (variações) gerados', String(summary.totalVariations)])
  rows.push(['Variações usadas', String(summary.usedVariations)])
  rows.push(['Taxa de uso (%)', String(summary.usageRate)])
  if (summary.bestTone)
    rows.push([
      'Melhor tom (taxa de uso)',
      `${summary.bestTone.label} — ${summary.bestTone.usageRate}%`,
    ])
  if (summary.bestGoal)
    rows.push([
      'Melhor objetivo (taxa de uso)',
      `${summary.bestGoal.label} — ${summary.bestGoal.usageRate}%`,
    ])
  rows.push([])
  rows.push(['Comparativo por tom de voz', 'Lotes', 'Taxa de uso (%)'])
  for (const t of summary.toneComparison)
    rows.push([t.label, String(t.batches), String(t.usageRate)])
  rows.push([])
  rows.push(['Comparativo por objetivo', 'Lotes', 'Taxa de uso (%)'])
  for (const g of summary.goalComparison)
    rows.push([g.label, String(g.batches), String(g.usageRate)])
  rows.push([])
  rows.push(['Evolução (semana)', 'Lotes', 'Criativos', 'Usados'])
  for (const p of summary.timeline)
    rows.push([p.label, String(p.batches), String(p.variations), String(p.used)])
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
  for (const rec of effective) {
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
