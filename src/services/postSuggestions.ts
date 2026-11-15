import { getLabsTemplates } from '@/services/labs'
import {
  analyzeBestTimes,
  formatHour,
  WEEKDAY_LABELS,
  type BestTimeSlot,
  type BestTimesAnalysis,
} from '@/hooks/useBestTimes'
import type { LabsTemplate, Post } from '@/types'
import pb from '@/lib/pocketbase/client'

/**
 * Sugestões de posts para agendar — combina templates REAIS da galeria Labs
 * (coleção labs_templates via getLabsTemplates) com os melhores horários
 * REAIS do histórico do usuário (analyzeBestTimes, useBestTimes).
 *
 * Regra honesta: com menos de MIN_POSTS_FOR_SUGGESTION posts publicados
 * nenhuma horário é sugerido (slot = null) — a UI exibe o aviso e "—",
 * nunca um horário inventado.
 */

export interface PostScheduleSuggestion {
  template: LabsTemplate
  /** Melhor horário real do histórico; null quando o histórico é insuficiente. */
  slot: BestTimeSlot | null
  /** Texto curto com o motivo/horário (ou aviso honesto). */
  reason: string
}

export interface PostScheduleSuggestionsResult {
  templates: LabsTemplate[]
  analysis: BestTimesAnalysis | null
  suggestions: PostScheduleSuggestion[]
}

/** Texto do post derivado do template (prompt_template > description > title). */
export function templateContentOf(template: LabsTemplate): string {
  return (
    (template.prompt_template && template.prompt_template.trim()) ||
    (template.description && template.description.trim()) ||
    template.title
  )
}

/**
 * Emparelha cada template com um slot real do histórico (rodízio entre os
 * melhores slots). Sem histórico suficiente, devolve os templates com slot
 * null e motivo honesto.
 */
export function buildScheduleSuggestions(
  templates: LabsTemplate[],
  analysis: BestTimesAnalysis | null,
): PostScheduleSuggestion[] {
  if (templates.length === 0) return []

  const slots: BestTimeSlot[] = []
  if (analysis && analysis.hasEnoughHistory) {
    slots.push(...analysis.bestSlots)
    if (analysis.bestDay && analysis.bestHour && slots.length === 0) {
      slots.push({
        dayOfWeek: analysis.bestDay.dayOfWeek,
        hour: analysis.bestHour.hour,
        score: analysis.bestDay.score,
        sampleCount: analysis.totalPosts,
      })
    }
  }

  return templates.map((template, i) => {
    if (slots.length === 0) {
      return {
        template,
        slot: null,
        reason: 'Histórico insuficiente — publique ao menos 5 posts para receber horários.',
      }
    }
    const slot = slots[i % slots.length]
    return {
      template,
      slot,
      reason: `${WEEKDAY_LABELS[slot.dayOfWeek]} às ${formatHour(slot.hour)} · engajamento médio de ${Math.round(slot.score)} por post`,
    }
  })
}

/**
 * Carrega templates + histórico do usuário e monta as sugestões.
 * Posts publicados: agendados são excluídos (scheduled_at vazio), igual ao
 * corte de useBestTimes.
 */
export async function getPostScheduleSuggestions(options?: {
  userId?: string
  limit?: number
}): Promise<PostScheduleSuggestionsResult> {
  const userId = options?.userId
  const limit = options?.limit || 4

  const [templates, posts] = await Promise.all([
    getLabsTemplates({ limit }),
    loadPublishedPosts(userId),
  ])

  const analysis = posts.length > 0 ? analyzeBestTimes(posts) : analyzeBestTimes([])
  return {
    templates,
    analysis,
    suggestions: buildScheduleSuggestions(templates, analysis),
  }
}

/** Histórico publicado do usuário (sem posts agendados) para analyzeBestTimes. */
async function loadPublishedPosts(userId?: string): Promise<Post[]> {
  if (!userId) return []
  try {
    return await pb.collection('posts').getFullList<Post>({
      filter: `author='${userId}' && scheduled_at=''`,
      sort: '-created',
      fields: 'id,created,likes_count,comments_count,shares_count,bookmarks_count,scheduled_at',
      requestKey: null,
    })
  } catch (err) {
    console.warn('Erro ao carregar histórico de posts para sugestões:', err)
    return []
  }
}
