import React, { useState, useEffect, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Download,
  RefreshCw,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Heart,
  MessageCircle,
  Repeat,
  Bookmark,
  Vote,
  Sparkles,
  TrendingUp,
  Eye,
  Percent,
  Share2,
  Loader2,
  Zap,
} from 'lucide-react'
import {
  CreatorPostPerformanceItem,
  exportPostsEngagementToCSV,
  postEngagementScoreOf,
} from '@/services/salesReports'
import {
  DEFAULT_WINDOW_DAYS,
  buildPeriodPerformanceSummary,
  formatVariationPercent,
} from '@/lib/performanceComparison'
import {
  listShareEvents,
  countSharesByChannel,
  ShareChannelCount,
} from '@/services/engagementTracking'
import EngagementEvolutionChart from '@/components/reports/EngagementEvolutionChart'
import TopScoreRanking from '@/components/reports/TopScoreRanking'
import PublishingConsistency from '@/components/reports/PublishingConsistency'
import CommentSentimentSection from '@/components/reports/CommentSentimentSection'

interface PostsEngagementTabProps {
  posts: CreatorPostPerformanceItem[]
  loading?: boolean
  periodLabel?: string
  onRefresh?: () => void
  fromDate?: string
  toDate?: string
  userId?: string
}

/** Rótulos amigáveis por canal de compartilhamento (fallback: valor cru). */
const SHARE_CHANNEL_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  x: 'X',
  pinterest: 'Pinterest',
  reddit: 'Reddit',
  snapchat: 'Snapchat',
  email: 'E-mail',
  sms: 'SMS',
}

type SortField =
  | 'totalInteractions'
  | 'likes'
  | 'comments'
  | 'reposts'
  | 'bookmarks'
  | 'pollVotes'
  | 'replyRatePercent'
  | 'engagementRatePercent'
  | 'views'
  | 'created'

export function PostsEngagementTab({
  posts,
  loading = false,
  periodLabel = 'Período Atual',
  onRefresh,
  fromDate,
  toDate,
  userId,
}: PostsEngagementTabProps) {
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('totalInteractions')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [shareCounts, setShareCounts] = useState<ShareChannelCount[]>([])
  const [loadingShares, setLoadingShares] = useState(true)

  // Contagem real de compartilhamentos por canal (coleção share_event).
  useEffect(() => {
    let cancelled = false
    listShareEvents()
      .then((events) => {
        if (!cancelled) setShareCounts(countSharesByChannel(events))
      })
      .catch((err) => {
        console.warn('Erro ao carregar compartilhamentos por rede:', err)
      })
      .finally(() => {
        if (!cancelled) setLoadingShares(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Filtra por busca e período
  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      // Filtro de data se fornecido
      if (fromDate && p.created) {
        const postDate = p.created.slice(0, 10)
        if (postDate < fromDate) return false
      }
      if (toDate && p.created) {
        const postDate = p.created.slice(0, 10)
        if (postDate > toDate) return false
      }

      // Filtro de texto
      if (!search.trim()) return true
      const term = search.toLowerCase()
      return (p.title && p.title.toLowerCase().includes(term)) || p.id.toLowerCase().includes(term)
    })
  }, [posts, search, fromDate, toDate])

  // Ordenação
  const sortedPosts = useMemo(() => {
    const list = [...filteredPosts]
    list.sort((a, b) => {
      let aVal = 0
      let bVal = 0

      switch (sortField) {
        case 'totalInteractions':
          aVal =
            a.totalInteractions ??
            a.likes + a.comments + (a.reposts || 0) + (a.bookmarks || 0) + (a.pollVotes || 0)
          bVal =
            b.totalInteractions ??
            b.likes + b.comments + (b.reposts || 0) + (b.bookmarks || 0) + (b.pollVotes || 0)
          break
        case 'likes':
          aVal = a.likes
          bVal = b.likes
          break
        case 'comments':
          aVal = a.comments
          bVal = b.comments
          break
        case 'reposts':
          aVal = a.reposts || 0
          bVal = b.reposts || 0
          break
        case 'bookmarks':
          aVal = a.bookmarks || 0
          bVal = b.bookmarks || 0
          break
        case 'pollVotes':
          aVal = a.pollVotes || 0
          bVal = b.pollVotes || 0
          break
        case 'replyRatePercent':
          aVal = a.replyRatePercent ?? 0
          bVal = b.replyRatePercent ?? 0
          break
        case 'engagementRatePercent':
          aVal = a.engagementRatePercent
          bVal = b.engagementRatePercent
          break
        case 'views':
          aVal = a.views
          bVal = b.views
          break
        case 'created':
          return sortDirection === 'desc'
            ? (b.created || '').localeCompare(a.created || '')
            : (a.created || '').localeCompare(b.created || '')
      }

      return sortDirection === 'desc' ? bVal - aVal : aVal - bVal
    })
    return list
  }, [filteredPosts, sortField, sortDirection])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('desc')
    }
  }

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-zinc-400 ml-1 inline opacity-60" />
    }
    return sortDirection === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-emerald-600 ml-1 inline font-bold" />
    ) : (
      <ArrowUp className="w-3 h-3 text-emerald-600 ml-1 inline font-bold" />
    )
  }

  // Totais consolidados
  const totals = useMemo(() => {
    return filteredPosts.reduce(
      (acc, p) => {
        acc.likes += p.likes
        acc.comments += p.comments
        acc.reposts += p.reposts || 0
        acc.bookmarks += p.bookmarks || 0
        acc.pollVotes += p.pollVotes || 0
        acc.views += p.views
        const interactions =
          p.totalInteractions ??
          p.likes + p.comments + (p.reposts || 0) + (p.bookmarks || 0) + (p.pollVotes || 0)
        acc.totalInteractions += interactions
        return acc
      },
      {
        likes: 0,
        comments: 0,
        reposts: 0,
        bookmarks: 0,
        pollVotes: 0,
        views: 0,
        totalInteractions: 0,
      },
    )
  }, [filteredPosts])

  // Destaques: Top 5 posts com mais interações (medalhas 🥇🥈🥉🥉🥉, padrão da aba Vídeos)
  const topPosts = useMemo(() => {
    const list = [...filteredPosts]
    list.sort((a, b) => {
      const bInt =
        b.totalInteractions ??
        b.likes + b.comments + (b.reposts || 0) + (b.bookmarks || 0) + (b.pollVotes || 0)
      const aInt =
        a.totalInteractions ??
        a.likes + a.comments + (a.reposts || 0) + (a.bookmarks || 0) + (a.pollVotes || 0)
      return bInt - aInt
    })
    return list.slice(0, 5)
  }, [filteredPosts])

  // Medalha por posição: 1º ouro, 2º prata, 3º ao 5º bronze (fora do hook para
  // não recriar o array a cada render)
  const TOP_MEDALS = ['🥇', '🥈', '🥉', '🥉', '🥉']

  // Comparativo de período: destaca a TAXA DE ENGAJAMENTO (key 'engagement' de
  // performanceComparison — mesma fórmula do painel consolidado da aba de desempenho).
  const engagementVariation = useMemo(() => {
    const summary = buildPeriodPerformanceSummary(filteredPosts, DEFAULT_WINDOW_DAYS)
    return summary.variations.find((v) => v.key === 'engagement') ?? null
  }, [filteredPosts])

  // Distribuição de score de engajamento (curtidas + comentários×2 + reposts×3 +
  // salvamentos×2) em tercis dos posts do usuário: baixo / médio / alto.
  // Menos de 3 posts não tem tercil — estado honesto "—".
  const scoreDistribution = useMemo(() => {
    const withScores = filteredPosts.map((p) => ({ post: p, score: postEngagementScoreOf(p) }))
    if (withScores.length < 3) return null
    const sorted = [...withScores].sort((a, b) => a.score - b.score)
    const cut = (t: number) =>
      sorted[Math.min(sorted.length - 1, Math.floor(t * sorted.length))].score
    const t1 = cut(1 / 3)
    const t2 = cut(2 / 3)
    return {
      total: withScores.length,
      t1,
      t2,
      baixo: withScores.filter((x) => x.score <= t1),
      medio: withScores.filter((x) => x.score > t1 && x.score <= t2),
      alto: withScores.filter((x) => x.score > t2),
    }
  }, [filteredPosts])

  const handleExportCSV = () => {
    exportPostsEngagementToCSV({
      posts: sortedPosts,
      periodLabel,
      filename: `engajamento-posts-${new Date().toISOString().slice(0, 10)}`,
    })
  }

  const handleExportSharesCSV = () => {
    const lines: string[] = []
    lines.push('Rede;Compartilhamentos')
    if (shareCounts.length === 0) {
      lines.push('(sem registros);—')
    } else {
      for (const s of shareCounts) {
        lines.push(`${SHARE_CHANNEL_LABELS[s.channel] ?? s.channel};${s.count}`)
      }
    }
    const csv = '\uFEFF' + lines.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `compartilhamentos-por-rede-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Cards de Resumo de Engajamento */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-3 bg-gradient-to-br from-rose-500/5 via-rose-500/10 to-transparent border-rose-200/60 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs text-rose-700 font-medium">
            <Heart className="w-3.5 h-3.5" /> Curtidas
          </div>
          <div className="text-xl font-black text-rose-900 mt-1">
            {totals.likes.toLocaleString('pt-BR')}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Nos posts filtrados</div>
        </Card>

        <Card className="p-3 bg-gradient-to-br from-blue-500/5 via-blue-500/10 to-transparent border-blue-200/60 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs text-blue-700 font-medium">
            <MessageCircle className="w-3.5 h-3.5" /> Comentários
          </div>
          <div className="text-xl font-black text-blue-900 mt-1">
            {totals.comments.toLocaleString('pt-BR')}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Respostas e opiniões</div>
        </Card>

        <Card className="p-3 bg-gradient-to-br from-emerald-500/5 via-emerald-500/10 to-transparent border-emerald-200/60 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
            <Repeat className="w-3.5 h-3.5" /> Reposts
          </div>
          <div className="text-xl font-black text-emerald-900 mt-1">
            {totals.reposts.toLocaleString('pt-BR')}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Compartilhamentos</div>
        </Card>

        <Card className="p-3 bg-gradient-to-br from-amber-500/5 via-amber-500/10 to-transparent border-amber-200/60 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs text-amber-700 font-medium">
            <Bookmark className="w-3.5 h-3.5" /> Salvos
          </div>
          <div className="text-xl font-black text-amber-900 mt-1">
            {totals.bookmarks.toLocaleString('pt-BR')}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Guardados na lista</div>
        </Card>

        <Card className="p-3 bg-gradient-to-br from-purple-500/5 via-purple-500/10 to-transparent border-purple-200/60 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs text-purple-700 font-medium">
            <Vote className="w-3.5 h-3.5" /> Enquetes
          </div>
          <div className="text-xl font-black text-purple-900 mt-1">
            {totals.pollVotes.toLocaleString('pt-BR')}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Votos computados</div>
        </Card>

        <Card className="p-3 bg-gradient-to-br from-indigo-500/5 via-indigo-500/10 to-transparent border-indigo-200/60 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs text-indigo-700 font-medium">
            <Sparkles className="w-3.5 h-3.5" /> Total Interações
          </div>
          <div className="text-xl font-black text-indigo-900 mt-1">
            {totals.totalInteractions.toLocaleString('pt-BR')}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Soma de engajamento</div>
        </Card>
      </div>

      {/* ===== Evolução semanal + comparação por tipo de post (SVG, dado real) ===== */}
      <EngagementEvolutionChart posts={filteredPosts} />

      {/* ===== Ranking por score de engajamento (top 5, clicável → /post/:id) ===== */}
      <TopScoreRanking posts={filteredPosts} />

      {/* ===== Consistência de publicação (semanas com/sem, streak, média) ===== */}
      <PublishingConsistency posts={filteredPosts} />

      {/* ===== Sentimento dos comentários reais do período (via OpenAI conectada) ===== */}
      <CommentSentimentSection
        userId={userId}
        fromDate={fromDate}
        toDate={toDate}
        periodLabel={periodLabel}
      />

      {/* ===== Taxa de engajamento destacada (comparativo de período) ===== */}
      {engagementVariation && (
        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent shadow-xs">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500 text-white shadow-2xs">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-900">
                  Taxa de engajamento ({engagementVariation.current ?? '—'}%)
                </p>
                <p className="text-[11px] text-zinc-500">
                  Últimos {DEFAULT_WINDOW_DAYS} dias vs. {DEFAULT_WINDOW_DAYS} dias anteriores
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black ${
                  engagementVariation.variationPercent === null
                    ? 'bg-zinc-100 text-zinc-500'
                    : engagementVariation.variationPercent > 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : engagementVariation.variationPercent < 0
                        ? 'bg-red-100 text-red-700'
                        : 'bg-zinc-100 text-zinc-500'
                }`}
              >
                {formatVariationPercent(engagementVariation.variationPercent)}
              </span>
              <span className="text-[10px] text-zinc-400">vs. período anterior</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ===== Distribuição de score de engajamento (tercis) ===== */}
      <Card className="shadow-xs">
        <CardHeader className="p-4 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Zap className="w-4 h-4 text-violet-600" />
                Distribuição de score de engajamento
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500">
                Score = curtidas + comentários×2 + reposts×3 + salvamentos×2, dividido em tercis dos
                seus posts
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-[11px] shrink-0">
              {scoreDistribution ? `${scoreDistribution.total} posts` : '—'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-2">
          {!scoreDistribution ? (
            <p className="text-xs text-zinc-500 py-6 text-center">
              Posts insuficientes para calcular a distribuição (mínimo de 3).
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full bg-zinc-400"
                  style={{
                    width: `${(scoreDistribution.baixo.length / scoreDistribution.total) * 100}%`,
                  }}
                />
                <div
                  className="h-full bg-amber-400"
                  style={{
                    width: `${(scoreDistribution.medio.length / scoreDistribution.total) * 100}%`,
                  }}
                />
                <div
                  className="h-full bg-emerald-500"
                  style={{
                    width: `${(scoreDistribution.alto.length / scoreDistribution.total) * 100}%`,
                  }}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    key: 'baixo',
                    label: 'Baixo',
                    list: scoreDistribution.baixo,
                    color: 'text-zinc-700',
                    bar: 'bg-zinc-400',
                  },
                  {
                    key: 'medio',
                    label: 'Médio',
                    list: scoreDistribution.medio,
                    color: 'text-amber-700',
                    bar: 'bg-amber-400',
                  },
                  {
                    key: 'alto',
                    label: 'Alto',
                    list: scoreDistribution.alto,
                    color: 'text-emerald-700',
                    bar: 'bg-emerald-500',
                  },
                ].map((bucket) => (
                  <div
                    key={bucket.key}
                    className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold ${bucket.color}`}>{bucket.label}</span>
                      <span className="text-[10px] text-zinc-400">
                        {bucket.list.length} post{bucket.list.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {bucket.list.length === 0
                        ? '—'
                        : `Score ${Math.min(...bucket.list.map((x) => x.score))}–${Math.max(...bucket.list.map((x) => x.score))}`}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-zinc-400">
                Cortes por tercil: baixo ≤ {scoreDistribution.t1} · médio ≤ {scoreDistribution.t2} ·
                acima disso, alto
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Destaque para os posts com maior engajamento */}
      {topPosts.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40 shadow-xs">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="grid h-7 w-7 place-items-center rounded-lg bg-amber-500 text-white shadow-2xs">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold text-amber-950">
                    Destaques de Maior Engajamento
                  </CardTitle>
                  <CardDescription className="text-xs text-amber-800">
                    Publicações do período que mais geraram interações dos usuários
                  </CardDescription>
                </div>
              </div>
              <Badge
                variant="outline"
                className="border-amber-300 text-amber-800 bg-amber-100/70 text-[11px]"
              >
                Top {topPosts.length} do Período
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {topPosts.map((p, idx) => {
                const totalInt =
                  p.totalInteractions ??
                  p.likes + p.comments + (p.reposts || 0) + (p.bookmarks || 0) + (p.pollVotes || 0)
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-amber-200/80 bg-white p-3 shadow-2xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          <span aria-hidden="true">{TOP_MEDALS[idx]}</span> #{idx + 1} Mais Engajado
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {p.created ? new Date(p.created).toLocaleDateString('pt-BR') : ''}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-zinc-900 line-clamp-2 leading-snug">
                        {p.title || 'Publicação sem título'}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2 text-zinc-600 font-medium">
                        <span className="flex items-center gap-0.5 text-rose-600">
                          <Heart className="w-3 h-3" /> {p.likes}
                        </span>
                        <span className="flex items-center gap-0.5 text-blue-600">
                          <MessageCircle className="w-3 h-3" /> {p.comments}
                        </span>
                        {(p.reposts || 0) > 0 && (
                          <span className="flex items-center gap-0.5 text-emerald-600">
                            <Repeat className="w-3 h-3" /> {p.reposts}
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                        {totalInt} int.
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ===== Compartilhamentos por rede (share_event real) ===== */}
      <Card className="border-violet-200 bg-violet-50/30 shadow-xs">
        <CardHeader className="p-4 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-violet-950 flex items-center gap-2">
                <Share2 className="w-4 h-4 text-violet-600" />
                Compartilhamentos por rede
              </CardTitle>
              <CardDescription className="text-xs text-violet-800">
                Cada compartilhamento de post agendado registrado no clique do botão (dados reais)
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportSharesCSV}
              disabled={loadingShares}
              aria-label="Exportar compartilhamentos por rede em CSV"
              className="h-8 text-xs gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-2">
          {loadingShares ? (
            <div className="flex items-center justify-center py-6 text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : shareCounts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">—</p>
          ) : (
            <div className="space-y-3">
              <div
                className="max-h-56 overflow-y-auto pr-1"
                role="img"
                aria-label="Gráfico de barras de compartilhamentos por rede"
              >
                <div className="space-y-2">
                  {shareCounts.map((s) => {
                    const max = shareCounts[0]?.count || 1
                    const pct = Math.round((s.count / max) * 100)
                    const label = SHARE_CHANNEL_LABELS[s.channel] ?? s.channel
                    return (
                      <div key={s.channel} className="flex items-center gap-2">
                        <span className="w-20 shrink-0 text-[11px] font-medium text-zinc-700 text-right truncate">
                          {label}
                        </span>
                        <div className="flex-1 h-4 bg-zinc-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-violet-500 rounded-full transition-all"
                            style={{ width: `${Math.max(pct, 4)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-[11px] font-bold text-violet-700">
                          {s.count.toLocaleString('pt-BR')}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabela de Engajamento por Post com Ordenação e Filtro */}
      <Card className="shadow-xs">
        <CardHeader className="p-4 sm:p-5 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-zinc-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                Engajamento Detalhado por Post
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 mt-0.5">
                Curtidas, comentários, reposts, salvamentos, votos de enquete e taxa de resposta por
                post
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-zinc-400" />
                <Input
                  placeholder="Filtrar por título..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-8 text-xs bg-zinc-50/50"
                />
              </div>

              {onRefresh && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRefresh}
                  disabled={loading}
                  className="h-8 text-xs gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Atualizar
                </Button>
              )}

              <Button
                variant="default"
                size="sm"
                onClick={handleExportCSV}
                disabled={sortedPosts.length === 0}
                className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-zinc-50/80 hover:bg-zinc-50/80 text-[11px] font-semibold text-zinc-600 border-y">
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead className="min-w-[200px]">Publicação</TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('created')}
                  >
                    Data {renderSortIndicator('created')}
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('likes')}
                  >
                    <span className="flex items-center justify-center gap-1">
                      <Heart className="w-3 h-3 text-rose-500" />
                      Likes {renderSortIndicator('likes')}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('comments')}
                  >
                    <span className="flex items-center justify-center gap-1">
                      <MessageCircle className="w-3 h-3 text-blue-500" />
                      Coment. {renderSortIndicator('comments')}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('reposts')}
                  >
                    <span className="flex items-center justify-center gap-1">
                      <Repeat className="w-3 h-3 text-emerald-500" />
                      Reposts {renderSortIndicator('reposts')}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('bookmarks')}
                  >
                    <span className="flex items-center justify-center gap-1">
                      <Bookmark className="w-3 h-3 text-amber-500" />
                      Salvos {renderSortIndicator('bookmarks')}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('pollVotes')}
                  >
                    <span className="flex items-center justify-center gap-1">
                      <Vote className="w-3 h-3 text-purple-500" />
                      Enquete {renderSortIndicator('pollVotes')}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('totalInteractions')}
                  >
                    <span className="flex items-center justify-center gap-1 font-bold text-zinc-900">
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      Total {renderSortIndicator('totalInteractions')}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('replyRatePercent')}
                  >
                    <span className="flex items-center justify-center gap-1">
                      <Percent className="w-3 h-3 text-cyan-600" />
                      Tx. Resposta {renderSortIndicator('replyRatePercent')}
                    </span>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('engagementRatePercent')}
                  >
                    Engajamento {renderSortIndicator('engagementRatePercent')}
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none text-center"
                    onClick={() => handleSort('views')}
                  >
                    <span className="flex items-center justify-center gap-1">
                      <Eye className="w-3 h-3 text-zinc-500" />
                      Views {renderSortIndicator('views')}
                    </span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={12} className="h-32 text-center text-xs text-zinc-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-zinc-400" />
                      Carregando métricas de engajamento...
                    </TableCell>
                  </TableRow>
                ) : sortedPosts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="h-32 text-center text-xs text-zinc-500">
                      Nenhum post encontrado para os filtros selecionados.
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedPosts.map((p, idx) => {
                    const totalInt =
                      p.totalInteractions ??
                      p.likes +
                        p.comments +
                        (p.reposts || 0) +
                        (p.bookmarks || 0) +
                        (p.pollVotes || 0)
                    // Taxa de resposta REAL (comentários do autor ÷ comentários recebidos).
                    // null quando o post não tem comentários — exibe "—", nunca número inventado.
                    const replyRate = p.realReplyRatePercent
                    const isTopThree = idx < 3 && sortField === 'totalInteractions'

                    return (
                      <TableRow
                        key={p.id}
                        className={`text-xs hover:bg-zinc-50/70 transition-colors ${
                          isTopThree ? 'bg-amber-50/30' : ''
                        }`}
                      >
                        <TableCell className="text-center font-mono text-[11px] text-zinc-400 font-bold">
                          {isTopThree ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                              {idx + 1}
                            </span>
                          ) : (
                            idx + 1
                          )}
                        </TableCell>

                        <TableCell className="py-2.5">
                          <div className="font-semibold text-zinc-900 line-clamp-1 max-w-[280px]">
                            {p.title || 'Publicação'}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-zinc-400">
                            <span>ID: {p.id.slice(0, 8)}</span>
                            {p.isPaid && (
                              <Badge
                                variant="outline"
                                className="h-4 px-1 text-[9px] border-amber-300 text-amber-700 bg-amber-50"
                              >
                                Pago
                              </Badge>
                            )}
                            {p.sharedToInstagram && (
                              <Badge
                                variant="outline"
                                className="h-4 px-1 text-[9px] border-pink-300 text-pink-700 bg-pink-50"
                              >
                                Instagram
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="text-center text-zinc-500 text-[11px]">
                          {p.created ? new Date(p.created).toLocaleDateString('pt-BR') : '—'}
                        </TableCell>

                        <TableCell className="text-center font-medium text-rose-700">
                          {p.likes}
                        </TableCell>

                        <TableCell className="text-center font-medium text-blue-700">
                          {p.comments}
                        </TableCell>

                        <TableCell className="text-center text-emerald-700 font-medium">
                          {p.reposts || 0}
                        </TableCell>

                        <TableCell className="text-center text-amber-700 font-medium">
                          {p.bookmarks || 0}
                        </TableCell>

                        <TableCell className="text-center text-purple-700 font-medium">
                          {p.pollVotes || 0}
                        </TableCell>

                        <TableCell className="text-center font-black text-zinc-900 bg-zinc-50/50">
                          <span className="inline-flex items-center gap-1 font-mono">
                            {totalInt}
                          </span>
                        </TableCell>

                        <TableCell className="text-center">
                          {replyRate == null ? (
                            <span className="text-zinc-400">—</span>
                          ) : (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                replyRate >= 60
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : replyRate >= 20
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-zinc-100 text-zinc-600'
                              }`}
                            >
                              {replyRate}%
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-center font-semibold text-emerald-700">
                          {p.engagementRatePercent}%
                        </TableCell>

                        <TableCell className="text-center text-zinc-600">
                          {p.views.toLocaleString('pt-BR')}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default PostsEngagementTab
