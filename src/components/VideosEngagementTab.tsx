import React, { useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Video,
  Play,
  Eye,
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  TrendingUp,
  Download,
  ArrowUpDown,
  Search,
  PlusCircle,
  Trophy,
  Medal,
  Sparkles,
  HelpCircle,
  ExternalLink,
  Coins,
} from 'lucide-react'
import { CreatorPostPerformanceItem, exportVideosEngagementToCSV } from '@/services/salesReports'
import { formatBRL } from '@/lib/monetization'
import { fileUrl } from '@/lib/media'
import { Link } from 'react-router-dom'

interface VideosEngagementTabProps {
  posts: CreatorPostPerformanceItem[]
  loading?: boolean
  periodLabel?: string
  fromDate?: string
  toDate?: string
  onCreateVideoPost?: () => void
}

type SortField =
  | 'views'
  | 'likes'
  | 'comments'
  | 'reposts'
  | 'bookmarks'
  | 'interactions'
  | 'engagementRate'
  | 'created'
  | 'revenue'

type SortDirection = 'asc' | 'desc'

export function VideosEngagementTab({
  posts,
  loading = false,
  periodLabel = 'Período Atual',
  fromDate,
  toDate,
  onCreateVideoPost,
}: VideosEngagementTabProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'paid'>('all')
  const [sortField, setSortField] = useState<SortField>('engagementRate')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')

  // Filtrar apenas posts que possuem vídeo
  const allVideoPosts = useMemo(() => {
    return posts.filter((p) => {
      // Tem arquivo de vídeo no campo video
      if (p.video && String(p.video).trim() !== '') return true
      return false
    })
  }, [posts])

  // Aplicar filtro de período compartilhado
  const periodFilteredVideos = useMemo(() => {
    if (!fromDate && !toDate) return allVideoPosts

    return allVideoPosts.filter((item) => {
      if (!item.created) return true
      const itemDate = item.created.slice(0, 10)
      if (fromDate && itemDate < fromDate) return false
      if (toDate && itemDate > toDate) return false
      return true
    })
  }, [allVideoPosts, fromDate, toDate])

  // Aplicar busca e filtro de tipo de acesso (gratuito vs pago)
  const filteredVideos = useMemo(() => {
    return periodFilteredVideos.filter((v) => {
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase()
        const titleMatch = (v.title || '').toLowerCase().includes(query)
        const contentMatch = (v.content || '').toLowerCase().includes(query)
        if (!titleMatch && !contentMatch) return false
      }
      if (accessFilter === 'free' && v.isPaid) return false
      if (accessFilter === 'paid' && !v.isPaid) return false
      return true
    })
  }, [periodFilteredVideos, searchTerm, accessFilter])

  // Métricas de engajamento enriquecidas por vídeo
  const enrichedVideos = useMemo(() => {
    return filteredVideos.map((v) => {
      const views = Math.max(1, v.views || 1)
      const likes = v.likes || 0
      const comments = v.comments || 0
      const reposts = v.reposts || 0
      const bookmarks = v.bookmarks || 0
      const shares = v.shares || 0
      const pollVotes = v.pollVotes || 0

      // Soma de todas as interações do vídeo
      const totalInteractions =
        v.totalInteractions ?? likes + comments + reposts + bookmarks + shares + pollVotes

      // Taxa de engajamento por vídeo: interações ÷ visualizações
      const videoEngagementRate = Number(((totalInteractions / views) * 100).toFixed(1))

      return {
        ...v,
        views,
        likes,
        comments,
        reposts,
        bookmarks,
        totalInteractions,
        videoEngagementRate,
        revenueCents: v.revenueCents || 0,
      }
    })
  }, [filteredVideos])

  // Ordenação configurável
  const sortedVideos = useMemo(() => {
    const list = [...enrichedVideos]
    list.sort((a, b) => {
      let valA = 0
      let valB = 0

      switch (sortField) {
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
        case 'reposts':
          valA = a.reposts
          valB = b.reposts
          break
        case 'bookmarks':
          valA = a.bookmarks
          valB = b.bookmarks
          break
        case 'interactions':
          valA = a.totalInteractions
          valB = b.totalInteractions
          break
        case 'engagementRate':
          valA = a.videoEngagementRate
          valB = b.videoEngagementRate
          break
        case 'revenue':
          valA = a.revenueCents
          valB = b.revenueCents
          break
        case 'created':
          valA = a.created ? new Date(a.created).getTime() : 0
          valB = b.created ? new Date(b.created).getTime() : 0
          break
      }

      if (sortDirection === 'asc') {
        return valA > valB ? 1 : valA < valB ? -1 : 0
      }
      return valA < valB ? 1 : valA > valB ? -1 : 0
    })
    return list
  }, [enrichedVideos, sortField, sortDirection])

  // Top 3 vídeos em destaque por engajamento
  const topThreeVideos = useMemo(() => {
    const byRate = [...enrichedVideos]
    byRate.sort((a, b) => {
      if (b.videoEngagementRate !== a.videoEngagementRate) {
        return b.videoEngagementRate - a.videoEngagementRate
      }
      return b.views - a.views
    })
    return byRate.slice(0, 3)
  }, [enrichedVideos])

  // Totais agregados do período
  const totals = useMemo(() => {
    const totalVideos = enrichedVideos.length
    const totalViews = enrichedVideos.reduce((acc, v) => acc + v.views, 0)
    const totalInteractions = enrichedVideos.reduce((acc, v) => acc + v.totalInteractions, 0)
    const totalLikes = enrichedVideos.reduce((acc, v) => acc + v.likes, 0)
    const totalComments = enrichedVideos.reduce((acc, v) => acc + v.comments, 0)
    const totalRevenueCents = enrichedVideos.reduce((acc, v) => acc + v.revenueCents, 0)
    const avgEngagementRate =
      totalViews > 0 ? Number(((totalInteractions / totalViews) * 100).toFixed(1)) : 0

    return {
      totalVideos,
      totalViews,
      totalInteractions,
      totalLikes,
      totalComments,
      totalRevenueCents,
      avgEngagementRate,
    }
  }, [enrichedVideos])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('desc')
    }
  }

  const handleExportCSV = () => {
    exportVideosEngagementToCSV({
      filename: `engajamento-videos-${periodLabel.toLowerCase().replace(/\s+/g, '-')}`,
      videos: sortedVideos,
      periodLabel,
    })
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-4">
              <Skeleton className="h-4 w-24 mb-2" />
              <Skeleton className="h-8 w-32" />
            </Card>
          ))}
        </div>
        <Card className="p-6">
          <Skeleton className="h-6 w-48 mb-4" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      </div>
    )
  }

  // Estado vazio: nenhum vídeo publicado pelo usuário
  if (allVideoPosts.length === 0) {
    return (
      <Card className="border-dashed border-2 text-center py-12 px-4 shadow-sm bg-muted/10">
        <CardContent className="space-y-4 max-w-md mx-auto">
          <div className="mx-auto w-14 h-14 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center">
            <Video className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Nenhum vídeo publicado ainda</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Vídeos geram até 3x mais engajamento e retenção no Ctlabs Social. Envie arquivos de
              vídeo (MP4, WebM ou MOV até 100 MB) para começar a acompanhar o desempenho detalhado
              aqui.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            {onCreateVideoPost ? (
              <Button onClick={onCreateVideoPost} className="gap-2 w-full sm:w-auto shadow-sm">
                <PlusCircle className="w-4 h-4" />
                Criar Primeiro Vídeo
              </Button>
            ) : (
              <Button asChild className="gap-2 w-full sm:w-auto shadow-sm">
                <Link to="/feed">
                  <PlusCircle className="w-4 h-4" />
                  Ir ao Feed Publicar
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Cards de Resumo Consolidado de Vídeos */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 bg-card shadow-sm border">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium uppercase tracking-wider">Total de Vídeos</span>
            <Video className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-bold text-foreground">{totals.totalVideos}</p>
          <p className="text-xs text-muted-foreground mt-0.5">no filtro: {periodLabel}</p>
        </Card>

        <Card className="p-4 bg-card shadow-sm border">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium uppercase tracking-wider">Visualizações</span>
            <Eye className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-bold text-foreground">
            {totals.totalViews.toLocaleString('pt-BR')}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">total de reproduções estimadas</p>
        </Card>

        <Card className="p-4 bg-card shadow-sm border">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium uppercase tracking-wider">Interações Totais</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-foreground">
            {totals.totalInteractions.toLocaleString('pt-BR')}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">curtidas, comentários e reposts</p>
        </Card>

        <Card className="p-4 bg-card shadow-sm border">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium uppercase tracking-wider">Taxa Média</span>
            <Sparkles className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
            {totals.avgEngagementRate}%
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">interações ÷ visualizações</p>
        </Card>
      </div>

      {/* Top 3 Vídeos em Destaque */}
      {topThreeVideos.length > 0 && (
        <Card className="border shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/30 pb-3 border-b">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <CardTitle className="text-base font-semibold">Top 3 Vídeos em Destaque</CardTitle>
              </div>
              <Badge variant="outline" className="text-xs font-normal">
                Ordenado por Maior Taxa de Engajamento
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Vídeos com melhor proporção de interações (curtidas, comentários, reposts e
              salvamentos) em relação ao público alcançado
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {topThreeVideos.map((video, idx) => {
                const medalColors = [
                  'bg-amber-500/10 text-amber-600 border-amber-500/30',
                  'bg-slate-300/20 text-slate-700 dark:text-slate-300 border-slate-400/30',
                  'bg-amber-700/10 text-amber-800 dark:text-amber-500 border-amber-700/30',
                ]
                const medalLabels = ['1º Lugar', '2º Lugar', '3º Lugar']

                const videoDirectUrl = video.video ? fileUrl('posts', video.id, video.video) : ''

                return (
                  <div
                    key={video.id}
                    className="relative flex flex-col justify-between p-4 rounded-xl border bg-card hover:border-primary/40 transition-colors shadow-xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Badge
                          variant="outline"
                          className={`text-xs font-semibold px-2 py-0.5 border ${medalColors[idx]}`}
                        >
                          <Medal className="w-3.5 h-3.5 mr-1" />
                          {medalLabels[idx]}
                        </Badge>
                        <Badge
                          variant={video.isPaid ? 'default' : 'secondary'}
                          className="text-[10px] uppercase font-semibold"
                        >
                          {video.isPaid ? 'Pago' : 'Gratuito'}
                        </Badge>
                      </div>

                      {/* Mini preview do vídeo ou thumbnail */}
                      <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-black flex items-center justify-center border">
                        {videoDirectUrl ? (
                          <video
                            src={videoDirectUrl}
                            className="w-full h-full object-cover"
                            muted
                            playsInline
                            preload="metadata"
                          />
                        ) : (
                          <Play className="w-8 h-8 text-white/50" />
                        )}
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                          <div className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-xs flex items-center justify-center text-white">
                            <Play className="w-4 h-4 fill-white ml-0.5" />
                          </div>
                        </div>
                      </div>

                      <div>
                        <h4 className="font-semibold text-sm line-clamp-2 text-foreground">
                          {video.title || video.content?.slice(0, 50) || 'Vídeo sem título'}
                        </h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {video.created ? video.created.slice(0, 10) : 'Data indisponível'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t text-xs">
                        <div>
                          <span className="text-muted-foreground block text-[11px]">
                            Visualizações
                          </span>
                          <span className="font-semibold text-foreground">
                            {video.views.toLocaleString('pt-BR')}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">
                            Taxa Engaj.
                          </span>
                          <span className="font-bold text-purple-600 dark:text-purple-400">
                            {video.videoEngagementRate}%
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Curtidas</span>
                          <span className="font-medium text-foreground">{video.likes}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">
                            Comentários
                          </span>
                          <span className="font-medium text-foreground">{video.comments}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 flex items-center justify-between text-xs">
                      {video.revenueCents > 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium text-[11px]">
                          <Coins className="w-3.5 h-3.5" />
                          {formatBRL(video.revenueCents)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-[11px]">Acesso Livre</span>
                      )}

                      <Button variant="ghost" size="sm" asChild className="h-7 text-xs px-2 gap-1">
                        <Link to={`/post/${video.id}`} target="_blank">
                          Ver Post
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabela Detalhada com Todas as Colunas Ordenáveis */}
      <Card className="border shadow-sm">
        <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4 border-b space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base sm:text-lg font-semibold flex items-center gap-2">
                <Video className="w-5 h-5 text-rose-500" />
                Relatório de Vídeos ({filteredVideos.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Clique nas colunas para ordenar por visualizações, curtidas, comentários, reposts,
                salvamentos, taxa de engajamento ou receita
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {onCreateVideoPost && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onCreateVideoPost}
                  className="gap-1.5 text-xs h-9"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Novo Vídeo
                </Button>
              )}
              <Button
                variant="default"
                size="sm"
                onClick={handleExportCSV}
                disabled={sortedVideos.length === 0}
                className="gap-2 text-xs h-9 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV de Vídeos
              </Button>
            </div>
          </div>

          {/* Filtros e Busca */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por título ou descrição do vídeo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium">Acesso:</span>
              <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
                <Button
                  variant={accessFilter === 'all' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setAccessFilter('all')}
                  className="h-7 text-xs px-2.5 rounded-md"
                >
                  Todos
                </Button>
                <Button
                  variant={accessFilter === 'free' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setAccessFilter('free')}
                  className="h-7 text-xs px-2.5 rounded-md"
                >
                  Gratuitos
                </Button>
                <Button
                  variant={accessFilter === 'paid' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setAccessFilter('paid')}
                  className="h-7 text-xs px-2.5 rounded-md"
                >
                  Pagos
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="w-12 text-center text-xs">#</TableHead>
                  <TableHead className="min-w-[200px] text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('created')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground text-left"
                    >
                      Vídeo / Título
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('views')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground justify-end w-full"
                    >
                      <Eye className="w-3 h-3 text-blue-500" />
                      Visualizações
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('likes')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground justify-end w-full"
                    >
                      <Heart className="w-3 h-3 text-rose-500" />
                      Curtidas
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('comments')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground justify-end w-full"
                    >
                      <MessageCircle className="w-3 h-3 text-emerald-500" />
                      Comentários
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('reposts')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground justify-end w-full"
                    >
                      <Repeat2 className="w-3 h-3 text-cyan-500" />
                      Reposts
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('bookmarks')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground justify-end w-full"
                    >
                      <Bookmark className="w-3 h-3 text-amber-500" />
                      Salvamentos
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('interactions')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground justify-end w-full"
                    >
                      Total Interações
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('engagementRate')}
                      className="inline-flex items-center gap-1 font-bold text-purple-600 dark:text-purple-400 hover:text-purple-700 justify-end w-full"
                    >
                      Tx. Engajamento
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    <button
                      type="button"
                      onClick={() => handleSort('revenue')}
                      className="inline-flex items-center gap-1 font-semibold hover:text-foreground justify-end w-full"
                    >
                      Receita (Sim.)
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHead>
                  <TableHead className="w-16 text-center text-xs">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedVideos.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={11}
                      className="h-32 text-center text-muted-foreground text-xs"
                    >
                      Nenhum vídeo corresponde aos filtros selecionados.
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedVideos.map((video, index) => {
                    const videoDirectUrl = video.video
                      ? fileUrl('posts', video.id, video.video)
                      : ''

                    return (
                      <TableRow key={video.id} className="hover:bg-muted/20">
                        <TableCell className="text-center text-xs font-mono text-muted-foreground">
                          {index + 1}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="relative w-12 h-10 rounded-md bg-black shrink-0 overflow-hidden border flex items-center justify-center">
                              {videoDirectUrl ? (
                                <video
                                  src={videoDirectUrl}
                                  className="w-full h-full object-cover"
                                  muted
                                  preload="metadata"
                                />
                              ) : (
                                <Play className="w-4 h-4 text-white/70" />
                              )}
                              <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                                <Play className="w-3 h-3 fill-white text-white" />
                              </div>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-foreground truncate max-w-[220px] sm:max-w-[320px]">
                                {video.title || video.content?.slice(0, 45) || 'Vídeo sem título'}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-muted-foreground">
                                  {video.created ? video.created.slice(0, 10) : ''}
                                </span>
                                {video.isPaid ? (
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1 py-0 h-4 border-amber-500/40 text-amber-600 dark:text-amber-400"
                                  >
                                    Pago ({formatBRL(video.priceCents)})
                                  </Badge>
                                ) : (
                                  <Badge variant="secondary" className="text-[9px] px-1 py-0 h-4">
                                    Gratuito
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold">
                          {video.views.toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {video.likes}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {video.comments}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {video.reposts}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {video.bookmarks}
                        </TableCell>
                        <TableCell className="text-right text-xs font-medium text-foreground">
                          {video.totalInteractions.toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold text-purple-600 dark:text-purple-400">
                          {video.videoEngagementRate}%
                        </TableCell>
                        <TableCell className="text-right text-xs">
                          {video.revenueCents > 0 ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatBRL(video.revenueCents)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-[11px]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant="ghost"
                            size="icon"
                            asChild
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            title="Abrir post em nova aba"
                          >
                            <Link to={`/post/${video.id}`} target="_blank">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>

        <div className="p-3 sm:p-4 border-t bg-muted/10 text-xs text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span>
              Fórmula: <strong>Taxa de Engajamento</strong> = (Curtidas + Comentários + Reposts +
              Salvamentos + Compartilhamentos) ÷ Visualizações × 100
            </span>
          </div>
          <span>
            Mostrando {sortedVideos.length} de {allVideoPosts.length} vídeos
          </span>
        </div>
      </Card>
    </div>
  )
}
