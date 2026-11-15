import pb from '@/lib/pocketbase/client'
import { Post } from '@/types'

/**
 * Teste A/B de posts/templates — dados REAIS da coleção ab_post_pair
 * (migração 0060). Nada é inventado: as métricas de cada lado vêm dos
 * contadores gravados no par (a_likes, b_likes, ...) complementados,
 * quando o registro do post está disponível, pelos contadores reais do post.
 */

export interface AbPostPairRecord {
  id: string
  owner: string
  post_a: string
  post_b: string
  label?: string
  a_likes?: number
  a_comments?: number
  a_saves?: number
  a_shares?: number
  b_likes?: number
  b_comments?: number
  b_saves?: number
  b_shares?: number
  created: string
  expand?: {
    post_a?: Post
    post_b?: Post
  }
}

export type AbMetricKey = 'likes' | 'comments' | 'saves' | 'shares'

export const AB_METRIC_LABELS: Record<AbMetricKey, string> = {
  likes: 'Curtidas',
  comments: 'Comentários',
  saves: 'Salvamentos',
  shares: 'Compartilhamentos',
}

export interface AbSideMetrics {
  likes: number | null
  comments: number | null
  saves: number | null
  shares: number | null
}

export interface AbPairMetrics {
  id: string
  label: string
  created: string
  a: AbSideMetrics
  b: AbSideMetrics
  /** título/preview de cada lado (quando o post ainda existe) */
  aPreview?: string
  bPreview?: string
  winners: Partial<Record<AbMetricKey, 'a' | 'b' | 'empate'>>
}

const num = (v?: number | null): number | null => (typeof v === 'number' && !isNaN(v) ? v : null)

function sideMetrics(prefix: 'a' | 'b', record: AbPostPairRecord, post?: Post): AbSideMetrics {
  const pick = (key: Exclude<AbMetricKey, never>): number | null => {
    const fromPair = num(record[`${prefix}_${key}` as keyof AbPostPairRecord] as number | undefined)
    if (fromPair !== null) return fromPair
    if (!post) return null
    const fromPost =
      key === 'likes'
        ? post.likes_count
        : key === 'comments'
          ? post.comments_count
          : key === 'saves'
            ? post.bookmarks_count
            : post.shares_count
    return num(fromPost)
  }
  return {
    likes: pick('likes'),
    comments: pick('comments'),
    saves: pick('saves'),
    shares: pick('shares'),
  }
}

function previewOf(post?: Post): string | undefined {
  if (!post) return undefined
  return post.title || (post.content ? post.content.slice(0, 60) : undefined)
}

/** Determina o vencedor de cada métrica (empate quando os dois lados têm o mesmo valor). */
export function computeWinners(a: AbSideMetrics, b: AbSideMetrics): AbPairMetrics['winners'] {
  const winners: AbPairMetrics['winners'] = {}
  for (const key of Object.keys(AB_METRIC_LABELS) as AbMetricKey[]) {
    const va = a[key]
    const vb = b[key]
    if (va === null && vb === null) continue
    if (va === null) {
      winners[key] = 'b'
      continue
    }
    if (vb === null) {
      winners[key] = 'a'
      continue
    }
    winners[key] = va > vb ? 'a' : vb > va ? 'b' : 'empate'
  }
  return winners
}

function toPairMetrics(record: AbPostPairRecord): AbPairMetrics {
  const a = sideMetrics('a', record, record.expand?.post_a)
  const b = sideMetrics('b', record, record.expand?.post_b)
  return {
    id: record.id,
    label: record.label || 'Par sem nome',
    created: record.created,
    a,
    b,
    aPreview: previewOf(record.expand?.post_a),
    bPreview: previewOf(record.expand?.post_b),
    winners: computeWinners(a, b),
  }
}

/** Lista os pares A/B do usuário logado, mais recentes primeiro. */
export async function listAbPostPairs(limit = 100): Promise<AbPairMetrics[]> {
  try {
    const records = await pb.collection('ab_post_pair').getList<AbPostPairRecord>(1, limit, {
      filter: `owner='${pb.authStore.record?.id}'`,
      sort: '-created',
      expand: 'post_a,post_b',
      requestKey: null,
    })
    return records.items.map(toPairMetrics)
  } catch (err) {
    console.warn('Erro ao listar pares A/B de posts:', err)
    return []
  }
}

/** Cria um par A/B para o usuário logado (usado na criação pela UI). */
export async function createAbPostPair(input: {
  post_a: string
  post_b: string
  label?: string
}): Promise<AbPostPairRecord> {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Usuário não autenticado')
  const record = await pb.collection('ab_post_pair').create({
    owner: currentUserId,
    post_a: input.post_a,
    post_b: input.post_b,
    label: input.label?.trim() || undefined,
  })
  return record as unknown as AbPostPairRecord
}

/** Remove um par A/B do usuário logado. */
export async function deleteAbPostPair(id: string): Promise<void> {
  await pb.collection('ab_post_pair').delete(id)
}
