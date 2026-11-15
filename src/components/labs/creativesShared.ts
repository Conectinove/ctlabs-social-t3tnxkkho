export type ToneValue = 'profissional' | 'descontraido' | 'urgente' | 'inspirador'
export type GoalValue = 'vendas' | 'alcance' | 'trafego'

export interface AdCreativeVariation {
  headline: string
  body: string
  cta: string
}

export interface CreativeHistoryEntry {
  id: number
  variations: AdCreativeVariation[]
  toneLabel: string
  goalLabel: string
  timeLabel: string
}

export const TONE_OPTIONS: { value: ToneValue; label: string; prompt: string }[] = [
  { value: 'profissional', label: 'Profissional', prompt: 'profissional e confiável' },
  {
    value: 'descontraido',
    label: 'Descontraído',
    prompt: 'descontraído e leve, com linguagem cotidiana',
  },
  { value: 'urgente', label: 'Urgente', prompt: 'urgente, com senso de escassez e ação imediata' },
  { value: 'inspirador', label: 'Inspirador', prompt: 'inspirador e aspiracional' },
]

export const GOAL_OPTIONS: { value: GoalValue; label: string; prompt: string }[] = [
  { value: 'vendas', label: 'Vendas', prompt: 'gerar vendas e conversões' },
  { value: 'alcance', label: 'Alcance', prompt: 'maximizar o alcance e o reconhecimento da marca' },
  {
    value: 'trafego',
    label: 'Tráfego',
    prompt: 'gerar cliques e tráfego para a página de destino',
  },
]

export const toneLabelOf = (tone: ToneValue) =>
  TONE_OPTIONS.find((t) => t.value === tone)?.label ?? tone

export const goalLabelOf = (goal: GoalValue) =>
  GOAL_OPTIONS.find((g) => g.value === goal)?.label ?? goal

export const VARIATION_LETTERS = ['A', 'B', 'C']
export const MAX_HISTORY_ENTRIES = 10

export const buildGenerationPrompt = (briefing: string, tone: ToneValue, goal: GoalValue) => {
  const tonePrompt = TONE_OPTIONS.find((t) => t.value === tone)?.prompt ?? 'profissional'
  const goalPrompt = GOAL_OPTIONS.find((g) => g.value === goal)?.prompt ?? 'gerar vendas'
  return `Você é um copywriter sênior de anúncios digitais em português do Brasil.
Com base no briefing abaixo, gere EXATAMENTE 3 variações de criativo de anúncio (só texto), com ângulos diferentes entre si (ex.: benefício direto, prova social, urgência/oferta).
Tom de voz: ${tonePrompt}.
Objetivo da campanha: ${goalPrompt}.

BRIEFING:
${briefing}

Responda SOMENTE no formato abaixo, sem introdução e sem conclusão:

VARIAÇÃO 1
HEADLINE: (máx. 40 caracteres)
CORPO: (máx. 125 caracteres)
CTA: (máx. 20 caracteres, imperativo)

VARIAÇÃO 2
HEADLINE: ...
CORPO: ...
CTA: ...

VARIAÇÃO 3
HEADLINE: ...
CORPO: ...
CTA: ...`
}

function matchField(block: string, labels: string[]): string {
  for (const label of labels) {
    const re = new RegExp(`(?:^|\\n)\\s*(?:\\*\\*)?${label}(?:\\*\\*)?\\s*[:：\\-—]\\s*(.+)`, 'i')
    const m = block.match(re)
    if (m?.[1]) return m[1].replace(/\*\*/g, '').trim()
  }
  return ''
}

/**
 * Interpreta a resposta textual da IA em até 3 variações estruturadas.
 * Não inventa dados: se o texto não tiver campos reconhecíveis, retorna lista vazia.
 */
export function parseCreativeVariations(raw: string): AdCreativeVariation[] {
  if (!raw) return []
  const text = raw.replace(/\r/g, '')
  const blocks = text
    .split(/(?:^|\n)\s*-{0,3}\s*(?:\*\*)?(?:varia[çc][ãa]o|op[çc][ãa]o|vers[ãa]o)\s*\d/i)
    .map((b) => b.trim())
    .filter(Boolean)

  const sources = blocks.length >= 2 ? blocks.slice(0, 3) : [text]
  const variations: AdCreativeVariation[] = []

  for (const block of sources) {
    const headline = matchField(block, ['headline', 'headlines', 't[íi]tulo'])
    const body = matchField(block, ['corpo', 'texto do an[úu]ncio', 'body', 'descri[çc][ãa]o'])
    const cta = matchField(block, ['cta', 'chamada para a[çc][ãa]o', 'call to action', 'bot[ãa]o'])
    if (headline || body || cta) {
      variations.push({ headline, body, cta })
    }
  }

  // Fallback de interpretação: 3 primeiras linhas não vazias como headline/corpo/CTA
  if (variations.length === 0) {
    const lines = text
      .split('\n')
      .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
      .filter((l) => l.length > 0 && !/^(varia[çc][ãa]o|op[çc][ãa]o|vers[ãa]o)\s*\d/i.test(l))
    if (lines.length >= 3) {
      variations.push({ headline: lines[0], body: lines[1], cta: lines[2] })
    }
  }

  return variations.slice(0, 3)
}

export const variationUsableText = (v: AdCreativeVariation, letter: string) =>
  `Criativo de anúncio (variação ${letter}):\nHEADLINE: ${v.headline}\nCORPO: ${v.body}\nCTA: ${v.cta}`

export const variationCopyText = (v: AdCreativeVariation) =>
  `HEADLINE: ${v.headline}\nCORPO: ${v.body}\nCTA: ${v.cta}`

export const chipClass = (selected: boolean) =>
  `rounded-full border px-3 py-1.5 text-xs font-bold transition ${
    selected
      ? 'border-[#4d0cff] bg-[#4d0cff] text-white'
      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
  }`
