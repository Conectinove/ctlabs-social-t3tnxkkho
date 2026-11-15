import pb from '@/lib/pocketbase/client'
import { withNetworkRetry } from '@/lib/networkRetry'
import type { ToneValue, GoalValue } from '@/components/labs/creativesShared'

export interface LabsCreativeVariationRecord {
  letter: string
  headline: string
  body: string
  cta: string
  used: boolean
}

export interface LabsCreativeResultRecord {
  id: string
  user: string
  briefing: string
  tone: string
  goal: string
  variations: LabsCreativeVariationRecord[]
  created: string
}

/**
 * Persiste um lote de criativos gerados na aba Criativos do Labs (coleção
 * labs_creatives_results). Falha de gravação nunca derruba a geração: quem
 * chama decide como avisar. Tolerante a coleção ausente (retorna null).
 */
export async function saveCreativeResult(input: {
  briefing: string
  tone: ToneValue
  goal: GoalValue
  variations: AdCreativeInputVariation[]
}): Promise<LabsCreativeResultRecord | null> {
  const user = pb.authStore.record
  if (!user) return null
  return await withNetworkRetry(async () => {
    try {
      return await pb.collection('labs_creatives_results').create<LabsCreativeResultRecord>({
        user: user.id,
        briefing: input.briefing,
        tone: input.tone,
        goal: input.goal,
        variations: JSON.stringify(
          input.variations.map((v) => ({
            letter: v.letter,
            headline: v.headline,
            body: v.body,
            cta: v.cta,
            used: !!v.used,
          })),
        ),
      })
    } catch {
      return null
    }
  })
}

export interface AdCreativeInputVariation {
  letter: string
  headline: string
  body: string
  cta: string
  used?: boolean
}

/** Lista os lotes de criativos do usuário autenticado (mais recentes primeiro). */
export async function getMyCreativeResults(limit = 200): Promise<LabsCreativeResultRecord[]> {
  const user = pb.authStore.record
  if (!user) return []
  return await withNetworkRetry(async () => {
    try {
      const res = await pb
        .collection('labs_creatives_results')
        .getList<LabsCreativeResultRecord>(1, limit, {
          filter: `user = "${user.id}"`,
          sort: '-created',
        })
      return res.items.map((r) => ({ ...r, variations: parseVariations(r.variations) }))
    } catch {
      return []
    }
  })
}

/** Marca uma variação como usada (ou deixa de usar) e devolve o registro atualizado. */
export async function markCreativeVariationUsed(
  recordId: string,
  letter: string,
  used: boolean,
): Promise<boolean> {
  return await withNetworkRetry(async () => {
    try {
      const record = await pb.collection('labs_creatives_results').getOne<{
        id: string
        variations: string
      }>(recordId)
      const list: LabsCreativeVariationRecord[] = parseVariations(record.variations)
      const next = list.map((v) => (v.letter === letter ? { ...v, used } : v))
      await pb.collection('labs_creatives_results').update(recordId, {
        variations: JSON.stringify(next),
      })
      return true
    } catch {
      return false
    }
  })
}

function parseVariations(raw: unknown): LabsCreativeVariationRecord[] {
  let list: unknown = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  return list
    .filter((v): v is Record<string, unknown> => !!v && typeof v === 'object')
    .map((v, idx) => ({
      letter: typeof v.letter === 'string' ? v.letter : VARIATION_LETTERS_FALLBACK[idx] || '?',
      headline: typeof v.headline === 'string' ? v.headline : '',
      body: typeof v.body === 'string' ? v.body : '',
      cta: typeof v.cta === 'string' ? v.cta : '',
      used: v.used === true,
    }))
}

const VARIATION_LETTERS_FALLBACK = ['A', 'B', 'C']
