import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Eye, ArrowUpDown, Download, Search, TrendingUp, BarChart2 } from 'lucide-react'
import { CreatorPostPerformanceItem, SalesSourceKey } from '@/services/salesReports'
import { formatBRL } from '@/lib/monetization'

interface ViewsReportsTabProps {
  postsPerformance: CreatorPostPerformanceItem[]
  periodLabel: string
  selectedSources: SalesSourceKey[]
}

type SortField = 'views' | 'likes' | 'comments' | 'revenue' | 'created'
type SortOrder = 'asc' | 'desc'

export function exportViewsReportToCSV(options: {
  posts: CreatorPostPerformanceItem[]
  periodLabel: string
  filename?: string
}): void {
  const { posts, periodLabel, filename = 'relatorio-de-visualizacoes-ctlabs' } = options
  const lines: string[] = []

  lines.push('"RELATÓRIO DE VISUALIZAÇÕES DE POSTS - CTLABS SOCIAL (VALORES SIMULADOS)"')
  lines.push(`"Período / Referência: ${periodLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    `"Aviso: Todos os valores financeiros e métricas apresentadas seguem a política de monetização simulada do Ctlabs"`,
  )
  lines.push('')
  lines.push(
    '"ID DO POST","TÍTULO / TRECHO","DATA DE CRIAÇÃO","É PAGO?","PREÇO (R$)","VISUALIZAÇÕES","CURTIDAS","COMENTÁRIOS","COMPRAS / DESBLOQUEIOS","RECEITA SIMULADA (R$)"',
  )

  posts.forEach((p) => {
    const cleanTitle = (p.title || 'Sem título').replace(/"/g, '""')
    const price = (p.priceCents / 100).toFixed(2).replace('.', ',')
    const revenue = (p.revenueCents / 100).toFixed(2).replace('.', ',')
    const isPaid = p.isPaid ? 'Sim' : 'Não'
    const createdDate = p.created ? new Date(p.created).toLocaleDateString('pt-BR') : '-'

    lines.push(
      `"${p.id}","${cleanTitle}","${createdDate}","${isPaid}","${price}",${p.views || 0},${p.likes || 0},${p.comments || 0},${p.purchasesCount || 0},"${revenue}"`,
    )
  })

  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const ViewsReportsTab: React.FC<ViewsReportsTabProps> = ({
  postsPerformance,
  periodLabel,
}) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [sortField, setSortField] = useState<SortField>('views')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')

  // Totais e métricas consolidadas
  const totalViews = useMemo(() => {
    return postsPerformance.reduce((acc, p) => acc + (p.views || 0), 0)
  }, [postsPerformance])

  const averageViewsPerPost = useMemo(() => {
    if (postsPerformance.length === 0) return 0
    return Math.round(totalViews / postsPerformance.length)
  }, [postsPerformance, totalViews])

  const topViewedPost = useMemo(() => {
    if (postsPerformance.length === 0) return null
    return [...postsPerformance].sort((a, b) => (b.views || 0) - (a.views || 0))[0]
  }, [postsPerformance])

  // Filtragem e ordenação
  const filteredAndSortedPosts = useMemo(() => {
    let result = [...postsPerformance]

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim()
      result = result.filter(
        (p) => p.title?.toLowerCase().includes(q) || p.id.toLowerCase().includes(q),
      )
    }

    result.sort((a, b) => {
      let valA = 0
      let valB = 0

      switch (sortField) {
        case 'views':
          valA = a.views || 0
          valB = b.views || 0
          break
        case 'likes':
          valA = a.likes || 0
          valB = b.likes || 0
          break
        case 'comments':
          valA = a.comments || 0
          valB = b.comments || 0
          break
        case 'revenue':
          valA = a.revenueCents || 0
          valB = b.revenueCents || 0
          break
        case 'created':
          valA = new Date(a.created).getTime()
          valB = new Date(b.created).getTime()
          break
      }

      return sortOrder === 'asc' ? valA - valB : valB - valA
    })

    return result
  }, [postsPerformance, searchTerm, sortField, sortOrder])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortOrder('desc')
    }
  }

  const handleExportCSV = () => {
    exportViewsReportToCSV({
      posts: filteredAndSortedPosts,
      periodLabel,
    })
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Relatório de Views */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-blue-500/10 via-sky-500/5 to-indigo-500/10 p-5 rounded-2xl border border-blue-200">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-black text-zinc-900 flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              Relatório de Visualizações
            </h3>
            <Badge
              variant="outline"
              className="border-blue-300 text-blue-600 bg-blue-50 text-[11px]"
            >
              Alcance e Audiência
            </Badge>
          </div>
          <p className="text-xs text-zinc-600 mt-1 max-w-2xl">
            Acompanhe o desempenho de visualizações de cada post no período ({periodLabel}),
            identifique os conteúdos com maior tração e exporte os dados para planilhas.
          </p>
        </div>

        <Button
          onClick={handleExportCSV}
          variant="outline"
          size="sm"
          className="gap-2 text-xs shrink-0 bg-white shadow-2xs hover:bg-zinc-50"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar CSV de Visualizações
        </Button>
      </div>

      {/* Cartões de Indicadores Gerais de Visualizações */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500 font-semibold">Total de Visualizações</span>
              <Eye className="w-4 h-4 text-blue-500" />
            </div>
            <p className="text-2xl font-black text-zinc-900 mt-1">
              {totalViews.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Somatório de views no período filtrado
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500 font-semibold">Média por Publicação</span>
              <BarChart2 className="w-4 h-4 text-violet-500" />
            </div>
            <p className="text-2xl font-black text-violet-600 mt-1">
              {averageViewsPerPost.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Baseado em {postsPerformance.length} posts analisados
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500 font-semibold">Post Mais Visualizado</span>
              <TrendingUp className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-black text-emerald-600 mt-1 truncate">
              {topViewedPost ? (topViewedPost.views || 0).toLocaleString('pt-BR') : '0'}{' '}
              <span className="text-xs font-normal text-zinc-500">views</span>
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
              {topViewedPost ? topViewedPost.title : 'Nenhum post no período'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabela de Posts com Views e Ordenação Clicável */}
      <Card className="border-zinc-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-sm font-black text-zinc-800 flex items-center gap-2">
            <span>Visualizações por Post</span>
            <Badge variant="secondary" className="text-[11px]">
              {filteredAndSortedPosts.length} posts
            </Badge>
          </CardTitle>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <Input
              type="text"
              placeholder="Buscar por título..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 text-xs h-8"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Post / Conteúdo</th>
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-zinc-100 transition select-none"
                    onClick={() => handleSort('created')}
                  >
                    <div className="flex items-center gap-1">
                      <span>Data</span>
                      <ArrowUpDown className="w-3 h-3 text-zinc-400" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-zinc-100 transition select-none text-right"
                    onClick={() => handleSort('views')}
                  >
                    <div className="flex items-center justify-end gap-1 text-blue-600">
                      <span>Visualizações</span>
                      <ArrowUpDown className="w-3 h-3 text-blue-500" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-zinc-100 transition select-none text-right"
                    onClick={() => handleSort('likes')}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Curtidas</span>
                      <ArrowUpDown className="w-3 h-3 text-zinc-400" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-zinc-100 transition select-none text-right"
                    onClick={() => handleSort('comments')}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Comentários</span>
                      <ArrowUpDown className="w-3 h-3 text-zinc-400" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-zinc-100 transition select-none text-right"
                    onClick={() => handleSort('revenue')}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Receita Simulada</span>
                      <ArrowUpDown className="w-3 h-3 text-zinc-400" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredAndSortedPosts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-400 text-xs">
                      Nenhum post encontrado com visualizações no período filtrado.
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedPosts.map((post) => {
                    const createdStr = post.created
                      ? new Date(post.created).toLocaleDateString('pt-BR')
                      : '-'

                    return (
                      <tr key={post.id} className="hover:bg-zinc-50/80 transition">
                        <td className="py-3 px-4">
                          <div className="space-y-0.5 max-w-xs sm:max-w-md">
                            <p className="font-bold text-zinc-900 line-clamp-1">{post.title}</p>
                            <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                              {post.isPaid && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] text-amber-600 border-amber-200 bg-amber-50"
                                >
                                  Pago {formatBRL(post.priceCents)}
                                </Badge>
                              )}
                              {post.sharedToInstagram && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] text-pink-600 border-pink-200 bg-pink-50"
                                >
                                  Instagram
                                </Badge>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-zinc-600 whitespace-nowrap">{createdStr}</td>
                        <td className="py-3 px-4 text-right font-black text-blue-600 whitespace-nowrap">
                          {(post.views || 0).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3 px-4 text-right text-zinc-700 whitespace-nowrap">
                          {(post.likes || 0).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3 px-4 text-right text-zinc-700 whitespace-nowrap">
                          {(post.comments || 0).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-600 whitespace-nowrap">
                          {formatBRL(post.revenueCents || 0)}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default ViewsReportsTab
