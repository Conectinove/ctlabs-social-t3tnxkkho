// Módulo de cálculo do comparativo (extraído do diálogo para manter arquivos pequenos).
// Sem chamadas de rede: tudo deriva dos dois posts e da lista completa do período.
import { CreatorPostPerformanceItem, postEngagementScoreOf } from '@/services/salesReports'

export const SCORE_FORMULA = 'curtidas + comentários×2 + reposts×3 + salvamentos×2'

/** Delta entre dois valores positivos (b relativo a a), em % — null sem base. */
export function relativeDelta(a: number, b: number): number | null {
  if (a <= 0) return null
  return Math.round(((b - a) / a) * 100)
}

export type CompareSide = 'a' | 'b'

export interface CompareMetricSpec {
  key: string
  label: string
  /** Texto curto para a view de impressão (sem SVG). */
  glyph: string
  valueOf: (post: CreatorPostPerformanceItem) => number | null
  format: (v: number) => string
}

const fmtInt = (v: number) => v.toLocaleString('pt-BR')

export const METRICS: CompareMetricSpec[] = [
  {
    key: 'score',
    label: 'Score de engajamento',
    glyph: 'Score',
    valueOf: (p) => postEngagementScoreOf(p),
    format: fmtInt,
  },
  {
    key: 'likes',
    label: 'Curtidas',
    glyph: 'Curtidas',
    valueOf: (p) => p.likes,
    format: fmtInt,
  },
  {
    key: 'comments',
    label: 'Comentários',
    glyph: 'Coment.',
    valueOf: (o) => o.comments,
    format: fmtInt,
  },
  {
    key: 'reposts',
    label: 'Reposts',
    glyph: 'Reposts',
    valueOf: (p) => p.reposts ?? null,
    format: fmtInt,
  },
  {
    key: 'bookmarks',
    label: 'Salvamentos',
    glyph: 'Salvam.',
    valueOf: (p) => p.bookmarks ?? null,
    format: fmtInt,
  },
  {
    key: 'revenue',
    label: 'Receita vinculada',
    glyph: 'R$',
    valueOf: (p) => {
      const total = (p.revenueCents || 0) + (p.tipsCents || 0)
      return total > 0 ? total : null
    },
    format: (v) => formatBRL(v),
  },
]

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Linha de métrica computada para os dois lados. */
export interface CompareRow {
  spec: CompareMetricSpec
  va: number | null
  vb: number | null
  winner: 'a' | 'b' | 'tie' | null
  /** Delta B vs A em % (null sem base). */
  delta: number | null
  /** true quando o vencedor tem vantagem >= 50% (delta >= threshold). */
  bigAdvantage: boolean
}

export const BIG_ADVANTAGE_THRESHOLD = 50

/**
 * Vantagem do vencedor sobre o perdedor, em % relativa ao PERDEDOR (o menor
 * valor é a base): ex. 150 vs 100 = 50% de vantagem — em ambas as direções.
 * null sem base (valor ausente ou menor <= 0).
 */
export function winnerAdvantagePercent(va: number | null, vb: number | null): number | null {
  if (va === null || vb === null) return null
  const min = Math.min(va, vb)
  if (min <= 0) return null
  return Math.round(((Math.max(va, vb) - min) / min) * 100)
}

/** Computa as linhas do comparativo (winner, delta, vantagem grande). */
export function buildCompareRows(
  postA: CreatorPostPerformanceItem | null,
  postB: CreatorPostPerformanceItem | null,
): CompareRow[] {
  if (!postA || !postB) return []
  return METRICS.map((spec) => {
    const va = spec.valueOf(postA)
    const vb = spec.valueOf(postB)
    let winner: 'a' | 'b' | 'tie' | null = null
    if (va !== null && vb !== null) {
      if (va > vb) winner = 'a'
      else if (vb > va) winner = 'b'
      else winner = 'tie'
    }
    const delta = va !== null && vb !== null ? relativeDelta(va, vb) : null
    const advantage = winnerAdvantagePercent(va, vb)
    return {
      spec,
      va,
      vb,
      winner,
      delta,
      bigAdvantage: advantage !== null && advantage >= BIG_ADVANTAGE_THRESHOLD,
    }
  })
}

// ===== Período anterior (recurso 3) =====

const DAY_MS = 24 * 60 * 60 * 1000

export interface PreviousPeriodInfo {
  /** Dias da janela (7/14/30); null quando o período não tem janela anterior determinística. */
  days: number | null
  /** Rótulo da janela anterior, ex.: "7 dias anteriores". */
  previousLabel: string | null
}

/**
 * Deriva a janela anterior equivalente a partir do rótulo do período da aba.
 * Só janelas determinísticas (7/14/30 dias) têm período anterior bem definido —
 * para "Tudo" (label vazio)/"Último Dia"/personalizado devolvemos days=null
 * (a UI esconde a seção com nota honesta).
 */
export function previousPeriodFromLabel(periodLabel?: string): PreviousPeriodInfo {
  const label = periodLabel || ''
  if (label.includes('7 dias')) {
    return { days: 7, previousLabel: '7 dias anteriores' }
  }
  if (label.includes('14 dias')) {
    return { days: 14, previousLabel: '14 dias anteriores' }
  }
  if (label.includes('30 dias')) {
    return { days: 30, previousLabel: '30 dias anteriores' }
  }
  return { days: null, previousLabel: null }
}

/**
 * Delta de UM post vs. o período anterior (recurso 3). Referência = post mais
 * recente publicado na janela anterior equivalente (mesma duração, deslocada),
 * excluindo os dois posts do comparativo. Métrica: score de engajamento
 * (cumulativa por post — não existe série temporal no banco). Sem post de
 * referência na janela anterior devolve null — a UI exibe "—", nunca inventa.
 */
export interface PreviousPeriodDelta {
  /** Título do post de referência da janela anterior. */
  refTitle: string
  /** % do post vs. a referência (positivo = post melhor). null sem base. */
  pct: number | null
}

export function previousPeriodDeltaOf(
  post: CreatorPostPerformanceItem,
  allPosts: CreatorPostPerformanceItem[],
  days: number,
  windowEndMs: number,
  excludeIds: string[] = [],
): PreviousPeriodDelta | null {
  const skip = new Set([post.id, ...excludeIds])
  const candidates = allPosts.filter((p) => !skip.has(p.id))
  const ref = findPreviousPeriodReference(candidates, days, windowEndMs)
  if (!ref) return null
  return {
    refTitle: ref.title,
    pct: relativeDelta(postEngagementScoreOf(ref), postEngagementScoreOf(post)),
  }
}

/** true quando o post foi publicado dentro da janela [start, end) — datas em ms. */
export function inWindow(post: CreatorPostPerformanceItem, start: number, end: number): boolean {
  if (!post.created) return false
  const t = new Date(post.created).getTime()
  return t >= start && t < end
}

/**
 * Encontra, na lista completa de posts, o post publicado mais RECENTE dentro da
 * janela anterior (referência do que o criador publicava antes). Sem post na
 * janela anterior, devolve null — a UI exibe "—" com nota, nunca inventa.
 */
export function findPreviousPeriodReference(
  allPosts: CreatorPostPerformanceItem[],
  days: number,
  periodStart: number,
): CreatorPostPerformanceItem | null {
  const end = periodStart
  const start = periodStart - days * DAY_MS
  let best: CreatorPostPerformanceItem | null = null
  let bestTime = -Infinity
  for (const p of allPosts) {
    if (!inWindow(p, start, end)) continue
    const t = new Date(p.created).getTime()
    if (t > bestTime) {
      best = p
      bestTime = t
    }
  }
  return best
}

// ===== Deep-link ?comparar=<id1>,<id2> (recurso 2) =====

/**
 * Lê o parâmetro ?comparar= da URL. Devolve os ids quando há exatamente 2 ids
 * distintos e válidos; qualquer coisa inválida → null (chamador ignora em silêncio).
 */
export function parseCompareParam(searchParams: URLSearchParams): [string, string] | null {
  const raw = searchParams.get('comparar')
  if (!raw) return null
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length !== 2 || parts[0] === parts[1]) return null
  return [parts[0], parts[1]]
}
