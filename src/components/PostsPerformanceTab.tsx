import React, { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  FileText,
  Download,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  DollarSign,
  ArrowUpDown,
  Lock,
  Sparkles,
  Bookmark,
  MousePointerClick,
  Percent,
  Reply,
  Zap,
  Scale,
  CheckSquare,
  X,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import {
  CreatorPostPerformanceItem,
  exportPostsPerformanceToCSV,
  postEngagementScoreOf,
} from '@/services/salesReports'
import { DEFAULT_WINDOW_DAYS } from '@/lib/performanceComparison'
import PerformanceSummaryPanel from '@/components/reports/PerformanceSummaryPanel'
import PostPerformanceDetailDialog from '@/components/reports/PostPerformanceDetailDialog'
import ComparePostsDialog from '@/components/reports/ComparePostsDialog'
import {
  listShareEvents,
  countSharesByChannel,
  countPublishedPostsByNetwork,
  ShareChannelCount,
  ShareEventRecord,
} from '@/services/engagementTracking'
import ExecutivePerformanceBlock from '@/components/reports/ExecutivePerformanceBlock'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { buildPostsPerformanceAiPayload } from '@/components/reports/postsPerformanceAi'
import EngagementHeatmap from '@/components/reports/EngagementHeatmap'
import NetworkShareComparison from '@/components/reports/NetworkShareComparison'
import { buildPeriodPerformanceSummary } from '@/lib/performanceComparison'
import { parseCompareParam } from '@/components/reports/comparePostsMetrics'

interface PostsPerformanceTabProps {
  posts: CreatorPostPerformanceItem[]
  loading?: boolean
  userName?: string
  onRefresh?: () => Promise<void> | void
  userId?: string
  fromDate?: string
  toDate?: string
  /** Rótulo do período (ex.: "Últimos 30 dias") — exibido no ranking do detalhe. */
  periodLabel?: string
}

type SortField =
  | 'revenue'
  | 'views'
  | 'likes'
  | 'comments'
  | 'engagement'
  | 'date'
  | 'bookmarks'
  | 'ctr'
  | 'commentRate'
  | 'replyRate'
  | 'score'

export const PostsPerformanceTab: React.FC<PostsPerformanceTabProps> = ({
  posts,
  loading,
  userName,
  onRefresh,
  userId,
  fromDate,
  toDate,
  periodLabel,
}) => {
  const [sortField, setSortField] = useState<SortField>('revenue')
  const [sortAsc, setSortAsc] = useState<boolean>(false)
  // Frente 4: engajamento por rede de publicação (compartilhamentos reais)
  const [shareCounts, setShareCounts] = useState<ShareChannelCount[]>([])
  const [loadingShares, setLoadingShares] = useState(true)
  const [shareEvents, setShareEvents] = useState<ShareEventRecord[]>([])
  const [publishedInPeriod, setPublishedInPeriod] = useState<number | undefined>(undefined)
  // Frente 3: post selecionado para o detalhe
  const [detailPost, setDetailPost] = useState<CreatorPostPerformanceItem | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  // Comparação de dois posts: modo "Comparar" com seleção de exatamente 2 posts
  const [compareMode, setCompareMode] = useState(false)
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [compareOpen, setCompareOpen] = useState(false)
  const [swappingSide, setSwappingSide] = useState<'a' | 'b' | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  // Frente 2: payload do card ✨ "Desempenho dos posts" — derivado de dados REAIS
  // já carregados pela aba (posts + share_events). useMemo ANTES dos early-returns
  // de loading/vazio (mesmo padrão hooks-safe de ModerationPage).
  const aiPayload = useMemo(
    () => buildPostsPerformanceAiPayload(posts, shareEvents),
    [posts, shareEvents],
  )

  useEffect(() => {
    let cancelled = false
    listShareEvents()
      .then((events) => {
        if (cancelled) return
        setShareEvents(events)
        setShareCounts(countSharesByChannel(events))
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

  // Frente 2: base real de posts publicados na janela do relatório (taxa por rede).
  useEffect(() => {
    let cancelled = false
    if (!userId) {
      setPublishedInPeriod(undefined)
      return
    }
    countPublishedPostsByNetwork(userId, fromDate, toDate)
      .then((n) => {
        if (!cancelled) setPublishedInPeriod(n)
      })
      .catch(() => {
        if (!cancelled) setPublishedInPeriod(undefined)
      })
    return () => {
      cancelled = true
    }
  }, [userId, fromDate, toDate])

  // Visão executiva no topo: reusa o mecanismo de período existente.
  const executiveSummary = useMemo(
    () => buildPeriodPerformanceSummary(posts, DEFAULT_WINDOW_DAYS, 5),
    [posts],
  )

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(false)
    }
  }

  const sortedPosts = useMemo(() => {
    const list = [...posts]
    list.sort((a, b) => {
      let valA = 0
      let valB = 0

      switch (sortField) {
        case 'revenue':
          valA = a.revenueCents
          valB = b.revenueCents
          break
        case 'views':
          valA = a.views
          valB = b.views
          break
        case 'likes':
          valA = a.likes
          valB = b.likes
          break
        case 'comments':
          valA = a.comments
          valB = b.comments
          break
        case 'engagement':
          valA = a.engagementRatePercent
          valB = b.engagementRatePercent
          break
        case 'bookmarks':
          valA = a.bookmarks || 0
          valB = b.bookmarks || 0
          break
        case 'commentRate':
          valA = a.commentRatePercent ?? -1
          valB = b.commentRatePercent ?? -1
          break
        case 'replyRate':
          valA = a.realReplyRatePercent ?? -1
          valB = b.realReplyRatePercent ?? -1
          break
        case 'score':
          valA = postEngagementScoreOf(a)
          valB = postEngagementScoreOf(b)
          break
        case 'ctr':
          // CTR não é computável (sem impressões na coleção posts) — sempre 0.
          valA = 0
          valB = 0
          break
        case 'date':
          return sortAsc
            ? new Date(a.created).getTime() - new Date(b.created).getTime()
            : new Date(b.created).getTime() - new Date(a.created).getTime()
      }

      if (valA === valB) {
        return b.likes - a.likes
      }
      return sortAsc ? valA - valB : valB - valA
    })
    return list
  }, [posts, sortField, sortAsc])

  // Top 3 posts por desempenho geral (receita + engajamento)
  const top3Posts = useMemo(() => {
    return sortedPosts.slice(0, 3)
  }, [sortedPosts])

  const handleExportCSV = () => {
    exportPostsPerformanceToCSV({
      posts: sortedPosts,
      filename: `desempenho-posts-${userName || 'meus-posts'}`,
    })
  }

  // Marca/desmarca um post para comparação — máximo de 2 (o mais antigo sai).
  const toggleCompareSelection = (postId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(postId)) return prev.filter((id) => id !== postId)
      const next = [...prev, postId]
      return next.length > 2 ? next.slice(next.length - 2) : next
    })
  }

  const comparePostA = useMemo(
    () => posts.find((p) => p.id === compareIds[0]) ?? null,
    [posts, compareIds],
  )
  const comparePostB = useMemo(
    () => posts.find((p) => p.id === compareIds[1]) ?? null,
    [posts, compareIds],
  )
  // Recurso 2 (deep-link): abre o comparativo de ?comparar=<idA>,<idB> quando
  // os dois posts existem na lista carregada; remove o parâmetro depois de
  // abrir (reabrir manualmente não precisa da URL suja).
  const deepLinkHandledRef = React.useRef(false)
  useEffect(() => {
    if (loading || posts.length === 0 || deepLinkHandledRef.current) return
    const ids = parseCompareParam(searchParams)
    if (!ids) return
    const [a, b] = posts.filter((p) => ids.includes(p.id))
    if (!a || !b) return
    deepLinkHandledRef.current = true
    setCompareIds([a.id, b.id])
    setCompareMode(true)
    setCompareOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('comparar')
    setSearchParams(next, { replace: true })
  }, [loading, posts, searchParams, setSearchParams])

  const exitCompareMode = () => {
    setCompareMode(false)
    setCompareIds([])
    setSwappingSide(null)
  }
  const openComparison = () => {
    setSwappingSide(null)
    setCompareOpen(true)
  }
  // Troca de lado no diálogo: fecha, entra em modo seleção e pré-seleciona o
  // outro lado para a escolha do substituto.
  const handleSwapSide = (side: 'a' | 'b') => {
    setCompareOpen(false)
    setSwappingSide(side)
    setCompareMode(true)
    setCompareIds(side === 'a' ? (compareIds[1] ? [compareIds[1]] : []) : compareIds.slice(0, 1))
  }
  // No modo troca, ao marcar o substituto a comparação reabre sozinha.
  const handleRowClickInCompareMode = (post: CreatorPostPerformanceItem) => {
    if (compareMode) {
      const wasSelected = compareIds.includes(post.id)
      toggleCompareSelection(post.id)
      if (swappingSide && !wasSelected) {
        setSwappingSide(null)
        setCompareOpen(true)
      }
      return
    }
    setDetailPost(post)
    setDetailOpen(true)
  }

  if (loading) {
    return (
      <Card className="border shadow-sm">
        <CardContent className="py-12 text-center text-xs text-muted-foreground animate-pulse">
          Carregando desempenho detalhado dos seus posts...
        </CardContent>
      </Card>
    )
  }

  if (posts.length === 0) {
    return (
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Relatório de Desempenho de Posts
          </CardTitle>
          <CardDescription className="text-xs">
            Nenhuma publicação encontrada no seu perfil.
          </CardDescription>
        </CardHeader>
        <CardContent className="py-8 text-center text-xs text-muted-foreground">
          Crie seu primeiro post ou post pago para acompanhar o retorno financeiro simulado e as
          taxas de engajamento aqui.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Card ✨ Resumo com IA — "Desempenho dos posts" */}
      <AiSummaryCard payload={{ titulo: 'Desempenho dos posts', dados: aiPayload }} />

      {/* Comparativo de engajamento por rede de publicação (LinkedIn/Telegram/Facebook) */}
      <NetworkShareComparison
        counts={shareCounts}
        loading={loadingShares}
        events={shareEvents}
        publishedPostsInPeriod={publishedInPeriod}
      />

      {/* Visão executiva: total, média, melhor post e comparação 30d vs 30 anteriores */}
      <ExecutivePerformanceBlock summary={executiveSummary} allPosts={posts} />

      {/* Resumo consolidado: comparativo de período + melhores/piores + CSV */}
      <PerformanceSummaryPanel posts={posts} />

      {/* Mapa de calor dia × hora do engajamento */}
      <EngagementHeatmap posts={posts} />

      {/* Top 3 Destaques */}
      {top3Posts.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-foreground">Top 3 Posts em Destaque</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {top3Posts.map((post, idx) => {
              const pos = idx + 1
              return (
                <Card
                  key={post.id}
                  className="border shadow-sm bg-gradient-to-br from-primary/5 via-card to-card flex flex-col justify-between"
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xl">{pos === 1 ? '🥇' : pos === 2 ? '🥈' : '🥉'}</span>
                      <div className="flex items-center gap-1">
                        {post.isPaid && (
                          <Badge variant="secondary" className="text-[10px] gap-1">
                            <Lock className="w-3 h-3 text-amber-500" />
                            Pago
                          </Badge>
                        )}
                        {post.sharedToInstagram && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-pink-500/40 text-pink-600"
                          >
                            Instagram
                          </Badge>
                        )}
                      </div>
                    </div>
                    <CardTitle className="text-sm font-semibold line-clamp-2 mt-2">
                      {post.title}
                    </CardTitle>
                    <CardDescription className="text-[11px]">
                      {post.created ? new Date(post.created).toLocaleDateString('pt-BR') : ''}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-2 text-xs">
                    <div className="flex items-center justify-between border-t border-border/60 pt-2">
                      <span className="text-muted-foreground">Receita Gerada:</span>
                      <span className="font-bold text-foreground">
                        {formatBRL(post.revenueCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                      <span>{post.views} views</span>
                      <span>{post.likes} likes</span>
                      <span>{post.comments} coments</span>
                      <span className="font-semibold text-primary">
                        {post.engagementRatePercent}% eng.
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Tabela de Posts com Ordenação e CSV */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                Desempenho Consolidado de Posts ({posts.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Classifique por receita simulada, visualizações, curtidas, comentários ou taxa de
                engajamento
              </CardDescription>
            </div>
            <Button
              variant={compareMode ? 'default' : 'outline'}
              size="sm"
              onClick={compareMode ? exitCompareMode : () => setCompareMode(true)}
              className="gap-2 text-xs h-8 shadow-sm self-start sm:self-auto"
              title="Selecione 2 posts na tabela para comparar"
            >
              {compareMode ? <X className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
              {compareMode ? 'Sair do modo Comparar' : 'Comparar posts'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="gap-2 text-xs h-8 shadow-sm self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV de Posts
            </Button>
          </div>
        </CardHeader>

        {/* Faixa do modo Comparar: seleção de exatamente 2 posts do período */}
        {compareMode && (
          <div className="px-6 pt-3">
            <div className="rounded-xl border border-violet-200 bg-violet-50/50 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs text-zinc-700 flex items-center gap-1.5 flex-wrap">
                <CheckSquare className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden />
                <span>
                  Clique nos posts da tabela para marcar —{' '}
                  <span className="font-bold text-violet-700">
                    {compareIds.length}/2 selecionado{compareIds.length === 1 ? '' : 's'}
                  </span>
                  . Posts comparáveis: os do período
                  {periodLabel ? ` (${periodLabel})` : ''}.
                </span>
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {compareIds.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setCompareIds([])}
                  >
                    Limpar
                  </Button>
                )}
                <Button
                  size="sm"
                  className="h-7 text-xs gap-1.5 bg-[#4d0cff] text-white hover:bg-[#3d00e0]"
                  disabled={compareIds.length !== 2}
                  onClick={openComparison}
                >
                  <Scale className="w-3.5 h-3.5" aria-hidden />
                  Comparar selecionados
                </Button>
              </div>
            </div>
          </div>
        )}

        <CardContent>
          {/* Botões de Ordenação Rápida */}
          <div className="flex flex-wrap items-center gap-2 pb-4 border-b text-xs">
            <span className="text-muted-foreground font-medium flex items-center gap-1">
              <ArrowUpDown className="w-3.5 h-3.5" /> Ordenar por:
            </span>
            <Button
              variant={sortField === 'revenue' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('revenue')}
            >
              Receita Gerada {sortField === 'revenue' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'views' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('views')}
            >
              Visualizações {sortField === 'views' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'likes' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('likes')}
            >
              Curtidas {sortField === 'likes' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'comments' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('comments')}
            >
              Comentários {sortField === 'comments' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'engagement' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('engagement')}
            >
              Engajamento (%) {sortField === 'engagement' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'bookmarks' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('bookmarks')}
            >
              Salvamentos {sortField === 'bookmarks' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'score' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('score')}
              title="Score = curtidas + comentários×2 + reposts×3 + salvamentos×2"
            >
              <Zap className="w-3 h-3 mr-0.5 inline" />
              Score {sortField === 'score' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'ctr' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('ctr')}
              title="Sem impressões na coleção de posts — indisponível"
            >
              CTR —
            </Button>
            <Button
              variant={sortField === 'commentRate' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('commentRate')}
              title="Comentários por curtida × 100 — sem curtidas exibe '—'"
            >
              Taxa de comentários {sortField === 'commentRate' && (sortAsc ? '↑' : '↓')}
            </Button>
            <Button
              variant={sortField === 'replyRate' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSort('replyRate')}
              title="Posts com comentários que o criador respondeu — sem comentários exibe '—'"
            >
              Taxa de resposta {sortField === 'replyRate' && (sortAsc ? '↑' : '↓')}
            </Button>
          </div>

          {/* Tabela de Posts */}
          <div className="divide-y text-xs pt-2">
            {sortedPosts.map((post, idx) => {
              const pos = idx + 1
              const selectedForCompare = compareIds.includes(post.id)
              const selectIndex = compareIds.indexOf(post.id)
              return (
                <div
                  key={post.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Ver detalhe do post ${post.title}`}
                  onClick={() => handleRowClickInCompareMode(post)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleRowClickInCompareMode(post)
                    }
                  }}
                  className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-muted/30 px-2 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {compareMode && (
                      <span
                        aria-hidden
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          selectedForCompare
                            ? 'border-[#4d0cff] bg-[#4d0cff] text-white text-[10px] font-black'
                            : 'border-zinc-300 bg-white'
                        }`}
                      >
                        {selectedForCompare ? selectIndex + 1 : ''}
                      </span>
                    )}
                    <span className="w-6 text-center font-bold text-muted-foreground mt-0.5">
                      {pos}º
                    </span>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground truncate max-w-md">
                          {post.title}
                        </span>
                        {post.isPaid && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0 h-4 gap-1 bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
                          >
                            <Lock className="w-2.5 h-2.5" />
                            Pago ({formatBRL(post.priceCents)})
                          </Badge>
                        )}
                        {post.sharedToInstagram && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0 h-4 border-pink-500/40 text-pink-600"
                          >
                            Instagram
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Postado em{' '}
                        {post.created
                          ? new Date(post.created).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'recente'}
                      </p>
                    </div>
                  </div>

                  {/* Estatísticas de Engajamento e Receita */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-4 justify-between md:justify-end shrink-0 pl-9 md:pl-0 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-muted-foreground text-[11px] min-w-0">
                      <span className="flex items-center gap-1" title="Visualizações">
                        <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                        {post.views}
                      </span>
                      <span className="flex items-center gap-1" title="Curtidas">
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        {post.likes}
                      </span>
                      <span className="flex items-center gap-1" title="Comentários">
                        <MessageCircle className="w-3.5 h-3.5 text-blue-500" />
                        {post.comments}
                      </span>
                      <span
                        className="font-medium text-primary px-1.5 py-0.5 rounded bg-primary/10"
                        title="Taxa de Engajamento"
                      >
                        {post.engagementRatePercent}% eng.
                      </span>
                      <span
                        className="flex items-center gap-1"
                        title="Salvamentos (dado real de saved_posts)"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                        {post.bookmarks || 0}
                      </span>
                      <span
                        className="flex items-center gap-1"
                        title="Taxa de comentários (comentários/curtidas × 100)"
                      >
                        <Percent className="w-3.5 h-3.5 text-sky-500" />
                        {post.commentRatePercent != null ? `${post.commentRatePercent}% com.` : '—'}
                      </span>
                      <span
                        className="flex items-center gap-1"
                        title="Taxa de resposta (comentários respondidos pelo criador)"
                      >
                        <Reply className="w-3.5 h-3.5 text-emerald-500" />
                        {post.realReplyRatePercent != null
                          ? `${post.realReplyRatePercent}% resp.`
                          : '—'}
                      </span>
                      <span
                        className="flex items-center gap-1"
                        title="CTR (sem dado de impressões)"
                      >
                        <MousePointerClick className="w-3.5 h-3.5 text-muted-foreground" />—
                      </span>
                      <span
                        className="flex items-center gap-1 font-semibold text-violet-600 dark:text-violet-400"
                        title="Score de engajamento = curtidas + comentários×2 + reposts×3 + salvamentos×2"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        {postEngagementScoreOf(post)}
                      </span>
                    </div>

                    <div className="text-right min-w-[100px]">
                      <span className="font-bold text-foreground block">
                        {formatBRL(post.revenueCents)}
                      </span>
                      <span className="text-[10px] text-muted-foreground block">
                        {post.purchasesCount} vendas • {formatBRL(post.tipsCents)} tips
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Detalhe completo do post (frente 3) — período alimenta ranking e faixas */}
      <PostPerformanceDetailDialog
        post={detailPost}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        periodPosts={posts}
        periodLabel={periodLabel}
      />

      {/* Comparação lado a lado de dois posts do período */}
      <ComparePostsDialog
        postA={comparePostA}
        postB={comparePostB}
        open={compareOpen}
        onOpenChange={setCompareOpen}
        periodLabel={periodLabel}
        availablePosts={posts.length}
        onSelectAnother={handleSwapSide}
      />
    </div>
  )
}
export default PostsPerformanceTab
