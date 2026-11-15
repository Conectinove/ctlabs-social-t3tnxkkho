import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { Post } from '@/types'

/**
 * Previsão de melhores horários — analisa o engajamento REAL do histórico
 * do usuário (posts publicados) por dia da semana e hora do dia.
 *
 * Regra honesta: com menos de MIN_POSTS_FOR_SUGGESTION posts no histórico,
 * a sugestão é recusada (hasEnoughHistory=false) e a UI mostra o aviso.
 * Nenhum horário é inventado.
 */

export const MIN_POSTS_FOR_SUGGESTION = 5

export interface BestTimeSlot {
  dayOfWeek: number // 0 = domingo ... 6 = sábado
  hour: number // 0–23
  score: number // engajamento médio por post nesse bucket
  sampleCount: number
}

export interface BestTimesAnalysis {
  hasEnoughHistory: boolean
  totalPosts: number
  bestSlots: BestTimeSlot[]
  bestDay: { dayOfWeek: number; score: number } | null
  bestHour: { hour: number; score: number } | null
}

export const WEEKDAY_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/** Engajamento real do post = curtidas + comentários + compartilhamentos + salvamentos. */
function engagementOf(post: Post): number {
  return (
    (post.likes_count || 0) +
    (post.comments_count || 0) +
    (post.shares_count || 0) +
    (post.bookmarks_count || 0)
  )
}

/** Agrega o histórico por dia da semana e por hora (dois cortes independentes). */
export function analyzeBestTimes(posts: Post[]): BestTimesAnalysis {
  const published = posts.filter((p) => !p.scheduled_at && p.created)
  const totalPosts = published.length

  if (totalPosts < MIN_POSTS_FOR_SUGGESTION) {
    return {
      hasEnoughHistory: false,
      totalPosts,
      bestSlots: [],
      bestDay: null,
      bestHour: null,
    }
  }

  const byDay = new Map<number, { total: number; count: number }>()
  const byHour = new Map<number, { total: number; count: number }>()

  for (const post of published) {
    const date = new Date(post.created as string)
    const engagement = engagementOf(post)
    const day = date.getDay()
    const hour = date.getHours()

    const d = byDay.get(day) || { total: 0, count: 0 }
    d.total += engagement
    d.count += 1
    byDay.set(day, d)

    const h = byHour.get(hour) || { total: 0, count: 0 }
    h.total += engagement
    h.count += 1
    byHour.set(hour, h)
  }

  const dayScores = [...byDay.entries()]
    .map(([dayOfWeek, v]) => ({ dayOfWeek, score: v.total / v.count }))
    .sort((x, y) => y.score - x.score)

  const hourScores = [...byHour.entries()]
    .map(([hour, v]) => ({ hour, score: v.total / v.count }))
    .sort((x, y) => y.score - x.score)

  // Slots combinados dia+hora: só mantém buckets com pelo menos 2 posts
  // (com 1 post o dado é anecdótico demais para ranquear).
  const bySlot = new Map<string, { total: number; count: number; day: number; hour: number }>()
  for (const post of published) {
    const date = new Date(post.created as string)
    const key = `${date.getDay()}-${date.getHours()}`
    const s = bySlot.get(key) || { total: 0, count: 0, day: date.getDay(), hour: date.getHours() }
    s.total += engagementOf(post)
    s.count += 1
    bySlot.set(key, s)
  }
  const bestSlots: BestTimeSlot[] = [...bySlot.values()]
    .filter((s) => s.count >= 2)
    .map((s) => ({
      dayOfWeek: s.day,
      hour: s.hour,
      score: s.total / s.count,
      sampleCount: s.count,
    }))
    .sort((x, y) => y.score - x.score)
    .slice(0, 3)

  return {
    hasEnoughHistory: true,
    totalPosts,
    bestSlots,
    bestDay: dayScores[0] || null,
    bestHour: hourScores[0] || null,
  }
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}

/**
 * Hook: carrega os posts do usuário logado e calcula a previsão.
 */
export function useBestTimes(userId?: string) {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState<boolean>(Boolean(userId))
  const [analysis, setAnalysis] = useState<BestTimesAnalysis | null>(null)

  const reload = useCallback(async () => {
    if (!userId) {
      setPosts([])
      setAnalysis(null)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const records = await pb.collection('posts').getFullList<Post>({
        filter: `author='${userId}' && scheduled_at=''`,
        sort: '-created',
        fields: 'id,created,likes_count,comments_count,shares_count,bookmarks_count,scheduled_at',
        requestKey: null,
      })
      setPosts(records)
      setAnalysis(analyzeBestTimes(records))
    } catch (err) {
      console.warn('Erro ao carregar histórico para previsão de horários:', err)
      setPosts([])
      setAnalysis(null)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    reload()
  }, [reload])

  return { posts, loading, analysis, reload }
}
