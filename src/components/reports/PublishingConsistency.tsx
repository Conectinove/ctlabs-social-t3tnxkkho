import { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CalendarCheck, CalendarX, Flame, TrendingUp } from 'lucide-react'
import { CreatorPostPerformanceItem } from '@/services/salesReports'

interface WeeklyConsistency {
  weeksWithPosts: number
  weeksWithoutPosts: number
  totalWeeks: number
  currentStreak: number
  avgPostsPerWeek: number | null
  hasBase: boolean
  lastPostedWeek: number | null
  currentWeekIndex: number
}

/** Segunda-feira 00:00 (UTC) da semana da data. */
function weekStartKey(iso: string): string {
  const d = new Date(iso)
  const day = (d.getUTCDay() + 6) % 7 // seg=0 … dom=6
  d.setUTCDate(d.getUTCDate() - day)
  d.setUTCHours(0, 0, 0, 0)
  return d.toISOString().slice(0, 10)
}

/**
 * Consistência de publicação — dado real dos posts do período:
 * semanas com/sem posts, streak atual (semanas seguidas terminando na semana
 * atual ou na última com post), média de posts/semana.
 * Menos de 2 semanas de base: "—" honesto (hasBase=false).
 */
export function computeWeeklyConsistency(
  posts: CreatorPostPerformanceItem[],
): WeeklyConsistency | null {
  const dated = posts.filter((p) => p.created).map((p) => weekStartKey(p.created as string))
  if (dated.length === 0) return null

  const counts = new Map<string, number>()
  for (const key of dated) counts.set(key, (counts.get(key) ?? 0) + 1)

  const keys = [...counts.keys()].sort()
  const first = new Date(keys[0] + 'T00:00:00.000Z')
  const now = new Date()
  const last = new Date(`${weekStartKey(now.toISOString())}T00:00:00.000Z`)

  // máximo de 52 semanas para não multiplicar por posts muito antigos
  const totalWeeks = Math.min(52, Math.floor((last.getTime() - first.getTime()) / 604800000) + 1)
  const weeksWithPosts = keys.filter((k) => k >= keys[0]).length

  // streak atual: semanas seguidas contadas da semana atual para trás;
  // se a semana atual ainda não tem post, começa a contar da semana anterior
  // (a publicação "desta semana" não foi feita ainda — não quebra o streak).
  const weekIndexOf = (k: string) =>
    Math.floor((new Date(`${k}T00:00:00.000Z`).getTime() - first.getTime()) / 604800000)
  const currentWeekIndex = weekIndexOf(weekStartKey(now.toISOString()))
  const lastPostedWeek = weekIndexOf(keys[keys.length - 1])

  let streak = 0
  if (lastPostedWeek !== null) {
    let cursor = lastPostedWeek === currentWeekIndex ? currentWeekIndex : lastPostedWeek
    // semana atual sem post ainda não quebra: recua para a última com post
    if (lastPostedWeek < currentWeekIndex) cursor = lastPostedWeek
    for (let w = cursor; w >= 0; w--) {
      const k = new Date(first.getTime() + w * 604800000).toISOString().slice(0, 10)
      if (counts.has(k)) streak++
      else break
    }
  }

  const spanWeeks = lastPostedWeek !== null ? lastPostedWeek + 1 : 0
  const avg = spanWeeks > 0 ? dated.length / spanWeeks : null
  const hasBase = spanWeeks >= 2

  return {
    weeksWithPosts,
    weeksWithoutPosts: Math.max(0, totalWeeks - weeksWithPosts),
    totalWeeks,
    currentStreak: streak,
    avgPostsPerWeek: avg,
    hasBase,
    lastPostedWeek,
    currentWeekIndex,
  }
}

/**
 * Bloco "Consistência de publicação": semanas com posts vs. sem posts,
 * streak atual e média de posts/semana — tudo do dado real; "—" sem base.
 */
export function PublishingConsistency({ posts }: { posts: CreatorPostPerformanceItem[] }) {
  const data = useMemo(() => computeWeeklyConsistency(posts), [posts])

  const dash = <span className="text-zinc-400">—</span>

  return (
    <Card className="shadow-xs">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-emerald-600" />
              Consistência de publicação
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Semanas com e sem publicações desde o primeiro post do período (máx. 52 semanas)
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-[11px] shrink-0">
            {data ? `${data.totalWeeks} semana${data.totalWeeks === 1 ? '' : 's'}` : '—'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-2">
        {!data ? (
          <p className="text-xs text-zinc-500 py-6 text-center">
            Sem publicações com data no período — não há base para consistência.
          </p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CalendarCheck className="w-3.5 h-3.5" aria-hidden /> Semanas com posts
              </div>
              <div className="text-xl font-black text-emerald-900 mt-1">{data.weeksWithPosts}</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">
                de {data.totalWeeks} semana{data.totalWeeks === 1 ? '' : 's'} na base
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600">
                <CalendarX className="w-3.5 h-3.5" aria-hidden /> Semanas sem posts
              </div>
              <div className="text-xl font-black text-zinc-800 mt-1">{data.weeksWithoutPosts}</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Vazios desde o 1º post</div>
            </div>

            <div className="rounded-xl border border-orange-200 bg-orange-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-orange-700">
                <Flame className="w-3.5 h-3.5" aria-hidden /> Streak atual
              </div>
              <div className="text-xl font-black text-orange-900 mt-1">
                {data.currentStreak > 0 ? `${data.currentStreak} sem.` : '—'}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">
                {data.currentStreak > 0 ? 'Semanas seguidas publicando' : 'Nenhuma sequência ativa'}
              </div>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-700">
                <TrendingUp className="w-3.5 h-3.5" aria-hidden /> Média por semana
              </div>
              <div className="text-xl font-black text-indigo-900 mt-1">
                {data.avgPostsPerWeek !== null ? data.avgPostsPerWeek.toFixed(1) : dash}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Posts por semana ativa</div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default PublishingConsistency
