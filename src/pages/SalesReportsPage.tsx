import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  TrendingUp,
  Download,
  Calendar,
  Filter,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  Layers,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Share2,
  Trophy,
  BarChart3,
  FileText,
  FlaskConical,
  CalendarClock,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeader } from '@/components/PageHeader'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import {
  ALL_SALES_SOURCES,
  DEFAULT_SOURCE_KEYS,
  SalesSourceKey,
  DailySalesReport,
  MonthlySalesReport,
  SalesReportCreator,
  CreatorPostPerformanceItem,
  getLatestDailySalesReport,
  getLatestMonthlySalesReport,
  listDailySalesReports,
  listMonthlySalesReports,
  triggerDailySalesReportRun,
  triggerMonthlySalesReportRun,
  calculateFilteredTotals,
  exportReportToCSV,
  getConsolidatedCreatorsRanking,
  getCreatorPostsPerformance,
  SalesSourcesBreakdown,
} from '@/services/salesReports'
import { formatBRL } from '@/lib/monetization'
import { CreatorsRankingSection } from '@/components/CreatorsRankingSection'
import { SalesDashboardTab } from '@/components/SalesDashboardTab'
import { PostsPerformanceTab } from '@/components/PostsPerformanceTab'
import { PostsEngagementTab } from '@/components/PostsEngagementTab'
import { VideosEngagementTab } from '@/components/VideosEngagementTab'
import { SalesFunnelTab } from '@/components/SalesFunnelTab'
import { ViewsReportsTab } from '@/components/ViewsReportsTab'
import { AbTestTab, exportAbTestToCSV } from '@/components/AbTestTab'
import { SubscribersReportTab } from '@/components/SubscribersReportTab'
import { ScheduledReportsTab } from '@/components/reports/ScheduledReportsTab'
import { ClicksEmailsTab } from '@/components/reports/ClicksEmailsTab'
import AbPostsTab from '@/components/reports/AbPostsTab'
import LeadsTab from '@/components/reports/LeadsTab'
import CreatePostDialog from '@/components/CreatePostDialog'
import { Subscription } from '@/types'
import pb from '@/lib/pocketbase/client'
import {
  Eye,
  Filter as FunnelIcon,
  Users,
  Crown,
  Video,
  MousePointerClick,
  Wallet,
} from 'lucide-react'
import { LeadRevenueTab } from '@/components/reports/LeadRevenueTab'

export function SalesReportsPage() {
  const { toast } = useToast()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  // Deep-link ?aba= (o Dashboard navega para /relatorios?aba=...): estado inicial
  // válido cai na aba; inválido abre no padrão. Trocar de aba atualiza a URL.
  const INITIAL_TABS = [
    'daily',
    'monthly',
    'dashboard',
    'subscribers',
    'funnel',
    'views',
    'ranking',
    'posts',
    'engagement',
    'videos',
    'ab',
    'ab-posts',
    'schedules',
    'cliques-emails',
    'leads',
    'receita',
  ] as const
  type Tab = (typeof INITIAL_TABS)[number]

  const [activeTab, setActiveTabState] = useState<Tab>(() => {
    const fromUrl = searchParams.get('aba')
    return (INITIAL_TABS as readonly string[]).includes(fromUrl ?? '') ? (fromUrl as Tab) : 'daily'
  })

  const setActiveTab = useCallback(
    (tab: Tab) => {
      setActiveTabState(tab)
      setSearchParams({ aba: tab }, { replace: true })
    },
    [setSearchParams],
  )

  // Controle do modal de criação de post focado em vídeo
  const [createVideoDialogOpen, setCreateVideoDialogOpen] = useState<boolean>(false)

  // Filtros de fontes selecionadas
  const [selectedSources, setSelectedSources] = useState<SalesSourceKey[]>(DEFAULT_SOURCE_KEYS)

  // Filtro de período para o relatório diário
  const [periodPreset, setPeriodPreset] = useState<'latest' | '7d' | '14d' | '30d' | 'custom'>(
    'latest',
  )
  const [customFrom, setCustomFrom] = useState<string>('')
  const [customTo, setCustomTo] = useState<string>('')

  // Estados de dados
  const [loadingDaily, setLoadingDaily] = useState<boolean>(true)
  const [loadingMonthly, setLoadingMonthly] = useState<boolean>(true)
  const [runningAction, setRunningAction] = useState<boolean>(false)

  // Relatório diário ativo ou lista de dias
  const [dailyReportsList, setDailyReportsList] = useState<DailySalesReport[]>([])
  const [activeDailyReport, setActiveDailyReport] = useState<DailySalesReport | null>(null)

  // Relatórios mensais
  const [monthlyReportsList, setMonthlyReportsList] = useState<MonthlySalesReport[]>([])
  const [activeMonthlyReport, setActiveMonthlyReport] = useState<MonthlySalesReport | null>(null)

  // Ranking de criadores e Posts Performance
  const [rankingCreators, setRankingCreators] = useState<SalesReportCreator[]>([])
  const [loadingRanking, setLoadingRanking] = useState<boolean>(false)
  const [postsPerformance, setPostsPerformance] = useState<CreatorPostPerformanceItem[]>([])
  const [loadingPosts, setLoadingPosts] = useState<boolean>(false)

  // Assinantes do criador
  const [subscriptionsList, setSubscriptionsList] = useState<Subscription[]>([])
  const [loadingSubscriptions, setLoadingSubscriptions] = useState<boolean>(false)

  // Carregar ranking consolidado de criadores
  const loadRankingData = useCallback(async () => {
    setLoadingRanking(true)
    try {
      const now = new Date()
      let fromDate: string | undefined
      let toDate: string | undefined

      if (periodPreset === '7d') {
        fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      } else if (periodPreset === '14d') {
        fromDate = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      } else if (periodPreset === '30d') {
        fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      } else if (periodPreset === 'custom') {
        if (customFrom) fromDate = customFrom
        if (customTo) toDate = customTo
      }

      const list = await getConsolidatedCreatorsRanking({
        selectedSources,
        fromDate,
        toDate,
      })
      setRankingCreators(list)
    } catch (err) {
      console.warn('Erro ao carregar ranking de criadores:', err)
    } finally {
      setLoadingRanking(false)
    }
  }, [selectedSources, periodPreset, customFrom, customTo])

  // Carregar desempenho de posts do usuário logado
  const loadPostsPerformance = useCallback(async () => {
    if (!user?.id) return
    setLoadingPosts(true)
    try {
      const items = await getCreatorPostsPerformance(user.id)
      setPostsPerformance(items)
    } catch (err) {
      console.warn('Erro ao carregar posts performance:', err)
    } finally {
      setLoadingPosts(false)
    }
  }, [user?.id])

  // Carregar dados diários
  const loadDailyData = useCallback(async () => {
    setLoadingDaily(true)
    try {
      if (periodPreset === 'latest') {
        const latest = await getLatestDailySalesReport()
        if (latest) {
          setActiveDailyReport(latest)
          setDailyReportsList([latest])
        } else {
          setActiveDailyReport(null)
          setDailyReportsList([])
        }
      } else {
        const now = new Date()
        let fromDate = new Date()
        let toDate = now

        if (periodPreset === '7d') {
          fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        } else if (periodPreset === '14d') {
          fromDate = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)
        } else if (periodPreset === '30d') {
          fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        } else if (periodPreset === 'custom' && customFrom) {
          fromDate = new Date(customFrom)
          if (customTo) toDate = new Date(customTo)
        }

        const fromStr = fromDate.toISOString().slice(0, 10)
        const toStr = toDate.toISOString().slice(0, 10)

        const list = await listDailySalesReports({ from: fromStr, to: toStr, limit: 60 })
        setDailyReportsList(list)
        if (list.length > 0) {
          setActiveDailyReport(list[0])
        } else {
          // Tenta latest se o período estiver vazio
          const latest = await getLatestDailySalesReport()
          setActiveDailyReport(latest)
        }
      }
    } catch {
      toast({
        title: 'Erro ao carregar dados diários',
        description: 'Não foi possível buscar os relatórios diários de vendas.',
        variant: 'destructive',
      })
    } finally {
      setLoadingDaily(false)
    }
  }, [periodPreset, customFrom, customTo, toast])

  // Carregar dados mensais
  const loadMonthlyData = useCallback(async () => {
    setLoadingMonthly(true)
    try {
      const list = await listMonthlySalesReports()
      setMonthlyReportsList(list)
      if (list.length > 0) {
        setActiveMonthlyReport(list[0])
      } else {
        const latest = await getLatestMonthlySalesReport()
        setActiveMonthlyReport(latest)
        if (latest) setMonthlyReportsList([latest])
      }
    } catch {
      toast({
        title: 'Erro ao carregar dados mensais',
        description: 'Não foi possível buscar os relatórios mensais.',
        variant: 'destructive',
      })
    } finally {
      setLoadingMonthly(false)
    }
  }, [toast])

  useEffect(() => {
    loadDailyData()
  }, [loadDailyData])

  useEffect(() => {
    loadMonthlyData()
  }, [loadMonthlyData])

  useEffect(() => {
    loadRankingData()
  }, [loadRankingData])

  // Carregar lista de assinantes do criador logado
  const loadSubscriptionsData = useCallback(async () => {
    if (!user?.id) return
    setLoadingSubscriptions(true)
    try {
      // Busca assinaturas onde creator é o usuário atual ou onde é assinante global se for o próprio criador
      const filter = `creator='${user.id}' || user='${user.id}'`
      const records = await pb.collection('subscriptions').getFullList<Subscription>({
        filter,
        sort: '-created',
        expand: 'user,creator',
      })
      setSubscriptionsList(records)
    } catch {
      // Fallback em caso de erro de filtro
      try {
        const fallbackRecords = await pb.collection('subscriptions').getFullList<Subscription>({
          sort: '-created',
          expand: 'user',
        })
        setSubscriptionsList(fallbackRecords)
      } catch {
        setSubscriptionsList([])
      }
    } finally {
      setLoadingSubscriptions(false)
    }
  }, [user?.id])

  useEffect(() => {
    loadPostsPerformance()
  }, [loadPostsPerformance])

  useEffect(() => {
    loadSubscriptionsData()
  }, [loadSubscriptionsData])

  // Toggle de fonte
  const handleToggleSource = (sourceKey: SalesSourceKey) => {
    setSelectedSources((prev) => {
      if (prev.includes(sourceKey)) {
        // Não deixa desmarcar todos para não ficar vazio
        if (prev.length === 1) return prev
        return prev.filter((k) => k !== sourceKey)
      } else {
        return [...prev, sourceKey]
      }
    })
  }

  const handleSelectAllSources = () => {
    setSelectedSources(DEFAULT_SOURCE_KEYS)
  }

  // Agregação diária com base no período (se houver múltiplos dias na lista e preset != 'latest')
  const aggregatedDailyData = useMemo(() => {
    if (!dailyReportsList || dailyReportsList.length === 0) {
      if (!activeDailyReport) return null
      return calculateFilteredTotals(activeDailyReport.breakdown, selectedSources)
    }

    if (periodPreset === 'latest' && activeDailyReport) {
      return calculateFilteredTotals(activeDailyReport.breakdown, selectedSources)
    }

    // Soma múltiplos dias do período
    const consolidatedBreakdown = {
      subscriptions: {
        count: 0,
        total_cents: 0,
        label: 'Assinaturas de Criador e Premium (simuladas)',
      },
      post_purchases: { count: 0, total_cents: 0, label: 'Desbloqueio de Posts Pagos (simuladas)' },
      bundle_purchases: {
        count: 0,
        total_cents: 0,
        label: 'Pacotes / Bundles de Posts (simuladas)',
      },
      tips: { count: 0, total_cents: 0, label: 'Tips e Doações a Criadores (simuladas)' },
      orders: { count: 0, total_cents: 0, label: 'Marketplace de Produtos (simuladas)' },
      event_attendees: {
        count: 0,
        total_cents: 0,
        label: 'Ingressos de Eventos / Lives (simuladas)',
      },
      group_payments: { count: 0, total_cents: 0, label: 'Acesso a Grupos Pagos (simuladas)' },
      instagram: { count: 0, total_cents: 0, label: 'Vendas Atribuídas ao Instagram (simuladas)' },
      boosts: {
        count: 0,
        total_cents: 0,
        label: 'Impulsionamento de Publicações (simuladas)',
      },
    }

    for (const r of dailyReportsList) {
      for (const s of ALL_SALES_SOURCES) {
        const item = r.breakdown[s.key]
        if (item) {
          consolidatedBreakdown[s.key].count += item.count
          consolidatedBreakdown[s.key].total_cents += item.total_cents
        }
      }
    }

    return calculateFilteredTotals(consolidatedBreakdown, selectedSources)
  }, [dailyReportsList, activeDailyReport, periodPreset, selectedSources])

  // Agregação mensal
  const filteredMonthlyData = useMemo(() => {
    if (!activeMonthlyReport) return null
    return calculateFilteredTotals(activeMonthlyReport.breakdown, selectedSources)
  }, [activeMonthlyReport, selectedSources])

  // Payload REAL (numeros da tela) para o Resumo com IA, conforme a aba ativa.
  const TAB_LABELS: Record<Tab, string> = {
    daily: 'Relatório Diário',
    monthly: 'Relatório Mensal',
    dashboard: 'Dashboard de Vendas',
    subscribers: 'Assinantes',
    funnel: 'Funil de Vendas',
    views: 'Visualizações',
    ranking: 'Ranking de Criadores',
    posts: 'Desempenho de Posts',
    engagement: 'Engajamento',
    videos: 'Engajamento por Vídeo',
    ab: 'Teste A/B',
    'ab-posts': 'A/B Posts',
    schedules: 'Agendamentos',
    'cliques-emails': 'Cliques & E-mails',
    leads: 'Leads',
    receita: 'Receita por Lead',
  }
  const activeTabLabel = TAB_LABELS[activeTab] ?? 'Relatórios'
  const aiSummaryDados = useMemo(() => {
    const periodLabel =
      periodPreset === 'latest'
        ? activeDailyReport?.report_date || 'Último Dia'
        : periodPreset === '7d'
          ? 'Últimos 7 dias'
          : periodPreset === '14d'
            ? 'Últimos 14 dias'
            : periodPreset === '30d'
              ? 'Últimos 30 dias'
              : 'Período Personalizado'
    const base = [
      `Aba ativa: ${activeTabLabel}`,
      `Período: ${periodLabel}`,
      `Fontes de venda selecionadas: ${selectedSources.join(', ')}`,
    ]
    if (aggregatedDailyData) {
      base.push(
        `Receita total do diário: ${formatBRL(aggregatedDailyData.totalCents)} (simulada)`,
        `Transações do diário: ${aggregatedDailyData.transactionsCount}`,
      )
    }
    if (filteredMonthlyData) {
      base.push(
        `Receita total do mensal: ${formatBRL(filteredMonthlyData.totalCents)} (simulada)`,
        `Transações do mensal: ${filteredMonthlyData.transactionsCount}`,
      )
    }
    if (
      activeTab === 'posts' ||
      activeTab === 'engagement' ||
      activeTab === 'views' ||
      activeTab === 'videos' ||
      activeTab === 'funnel'
    ) {
      base.push(`Posts analisados: ${postsPerformance.length}`)
      const best = [...postsPerformance].sort(
        (a, b) => (b.engagementScore ?? 0) - (a.engagementScore ?? 0),
      )[0]
      if (best)
        base.push(
          `Post com melhor engajamento: "${best.title}" (score ${best.engagementScore ?? '—'})`,
        )
    }
    if (activeTab === 'ranking') base.push(`Criadores no ranking: ${rankingCreators.length}`)
    if (activeTab === 'subscribers') base.push(`Assinaturas listadas: ${subscriptionsList.length}`)
    return base.join('\n')
  }, [
    activeTab,
    activeTabLabel,
    periodPreset,
    activeDailyReport,
    aggregatedDailyData,
    filteredMonthlyData,
    selectedSources,
    postsPerformance,
    rankingCreators,
    subscriptionsList,
  ])

  // Geração sob demanda do diário
  const handleRunDailyNow = async () => {
    setRunningAction(true)
    try {
      const res = await triggerDailySalesReportRun()
      if (res.success) {
        toast({
          title: 'Relatório diário gerado!',
          description: res.message || 'Dados das últimas 24h consolidados com sucesso.',
        })
        await loadDailyData()
      } else {
        toast({
          title: 'Falha ao consolidar',
          description: res.message,
          variant: 'destructive',
        })
      }
    } finally {
      setRunningAction(false)
    }
  }

  // Geração sob demanda do mensal
  const handleRunMonthlyNow = async () => {
    setRunningAction(true)
    try {
      const res = await triggerMonthlySalesReportRun()
      if (res.success) {
        toast({
          title: 'Relatório mensal gerado!',
          description: res.message || 'Mês consolidado com sucesso.',
        })
        await loadMonthlyData()
      } else {
        toast({
          title: 'Falha ao consolidar mês',
          description: res.message,
          variant: 'destructive',
        })
      }
    } finally {
      setRunningAction(false)
    }
  }

  // Exportação CSV do Diário
  const handleExportDailyCSV = () => {
    if (!activeDailyReport && (!dailyReportsList || dailyReportsList.length === 0)) {
      toast({
        title: 'Sem dados para exportar',
        description: 'Gere ou aguarde a consolidação de um relatório diário.',
        variant: 'destructive',
      })
      return
    }

    const refDate = activeDailyReport?.report_date
      ? activeDailyReport.report_date.slice(0, 10)
      : 'recente'
    const filename = `relatorio-diario-vendas-${refDate}`

    // Usar o breakdown do dia ativo ou consolidado do período
    const baseBreakdown = activeDailyReport
      ? activeDailyReport.breakdown
      : dailyReportsList[0].breakdown

    exportReportToCSV({
      title: 'Relatório Diário de Vendas',
      referenceLabel: periodPreset === 'latest' ? refDate : `Período (${periodPreset})`,
      filename,
      breakdown: baseBreakdown,
      selectedSources,
      topCreators: activeDailyReport?.top_creators || [],
      summary: activeDailyReport?.summary,
    })

    toast({
      title: 'CSV baixado com sucesso!',
      description: `Arquivo ${filename}.csv pronto.`,
    })
  }

  // Exportação CSV do Mensal
  const handleExportMonthlyCSV = () => {
    if (!activeMonthlyReport) {
      toast({
        title: 'Sem relatório mensal disponível',
        description: 'Gere ou aguarde a consolidação de um relatório mensal.',
        variant: 'destructive',
      })
      return
    }

    const refMonth =
      activeMonthlyReport.month_key || activeMonthlyReport.report_month.slice(0, 7) || 'mes-atual'
    const filename = `relatorio-mensal-vendas-${refMonth}`

    exportReportToCSV({
      title: 'Relatório Mensal de Vendas',
      referenceLabel: `Mês de Referência ${refMonth}`,
      filename,
      breakdown: activeMonthlyReport.breakdown,
      selectedSources,
      topCreators: activeMonthlyReport.top_creators || [],
      summary: activeMonthlyReport.summary,
    })

    toast({
      title: 'CSV mensal baixado com sucesso!',
      description: `Arquivo ${filename}.csv pronto.`,
    })
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1140px] px-3 sm:px-6 py-4 space-y-6">
      <PageHeader
        title="Relatórios e Métricas"
        subtitle="Acompanhe receita simulada consolidada, conversão, visualizações, assinantes, engajamento e vídeos"
        back
      />

      {/* Resumo com IA (canal real: OpenAI conectada) da aba ativa */}
      <AiSummaryCard
        payload={{ titulo: `Relatórios · ${activeTabLabel}`, dados: aiSummaryDados }}
      />

      {/* Aviso de valores simulados */}
      <div className="flex items-start gap-3 p-4 rounded-xl border bg-amber-500/10 border-amber-500/20 text-amber-900 dark:text-amber-200">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <div className="text-sm space-y-1">
          <p className="font-semibold">Ambiente com Cobranças e Vendas Simuladas</p>
          <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
            Todas as métricas, transações e valores em R$ apresentados são simulados para fins de
            demonstração da plataforma Ctlabs Social. A fonte <strong>Instagram</strong> contabiliza
            compras simuladas geradas a partir de posts que foram compartilhados na rede social.
          </p>
        </div>
      </div>

      {/* Filtro transversal por Fontes de Venda */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Filter className="w-4 h-4 text-primary" />
                Filtro por Fonte de Venda
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Selecione quais fontes de receita simulada devem ser consideradas nos cálculos e na
                exportação CSV
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={handleSelectAllSources}
                disabled={selectedSources.length === ALL_SALES_SOURCES.length}
              >
                Selecionar Todas ({ALL_SALES_SOURCES.length})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 pt-1">
            {ALL_SALES_SOURCES.map((source) => {
              const isSelected = selectedSources.includes(source.key)
              return (
                <button
                  key={source.key}
                  type="button"
                  onClick={() => handleToggleSource(source.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    isSelected
                      ? `${source.badgeColor} shadow-sm ring-1 ring-primary/30`
                      : 'bg-muted/50 text-muted-foreground border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${isSelected ? 'opacity-100' : 'opacity-20'}`}
                  />
                  <span>{source.label}</span>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Abas: Diário, Mensal, Dashboard, Funil de Vendas, Visualizações, Ranking e Posts */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as Tab)} className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3">
          <TabsList className="grid grid-cols-2 sm:grid-cols-5 lg:flex lg:flex-wrap w-full lg:w-auto h-auto p-1 gap-1 bg-zinc-100 rounded-xl">
            <TabsTrigger
              value="daily"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>Diário</span>
            </TabsTrigger>
            <TabsTrigger
              value="monthly"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5"
            >
              <TrendingUp className="w-4 h-4 shrink-0" />
              <span>Mensal</span>
            </TabsTrigger>
            <TabsTrigger
              value="dashboard"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5"
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Dashboard</span>
            </TabsTrigger>
            <TabsTrigger
              value="subscribers"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-amber-600 data-[state=active]:text-amber-700"
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>Assinantes</span>
            </TabsTrigger>
            <TabsTrigger
              value="funnel"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5"
            >
              <FunnelIcon className="w-4 h-4 shrink-0 text-violet-600" />
              <span>Funil</span>
            </TabsTrigger>
            <TabsTrigger
              value="views"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5"
            >
              <Eye className="w-4 h-4 shrink-0 text-blue-600" />
              <span>Visualizações</span>
            </TabsTrigger>
            <TabsTrigger
              value="ranking"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5"
            >
              <Trophy className="w-4 h-4 shrink-0" />
              <span>Ranking</span>
            </TabsTrigger>
            <TabsTrigger
              value="posts"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Posts</span>
            </TabsTrigger>
            <TabsTrigger
              value="engagement"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-indigo-600 data-[state=active]:text-indigo-700"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Engajamento</span>
            </TabsTrigger>
            <TabsTrigger
              value="videos"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-rose-600 data-[state=active]:text-rose-700"
            >
              <Video className="w-4 h-4 shrink-0" />
              <span>Vídeos</span>
            </TabsTrigger>
            <TabsTrigger
              value="ab"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-emerald-600 data-[state=active]:text-emerald-700"
            >
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span>A/B</span>
            </TabsTrigger>
            <TabsTrigger
              value="ab-posts"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-purple-600 data-[state=active]:text-purple-700"
            >
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span>A/B Posts</span>
            </TabsTrigger>
            <TabsTrigger
              value="leads"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-[#4d0cff] data-[state=active]:text-[#4d0cff]"
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Leads</span>
            </TabsTrigger>
            <TabsTrigger
              value="receita"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-emerald-600 data-[state=active]:text-emerald-700"
            >
              <Wallet className="w-4 h-4 shrink-0" />
              <span>Receita por Lead</span>
            </TabsTrigger>
            <TabsTrigger
              value="schedules"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-amber-600 data-[state=active]:text-amber-700"
            >
              <CalendarClock className="w-4 h-4 shrink-0" />
              <span>Agendamentos</span>
            </TabsTrigger>
            <TabsTrigger
              value="cliques-emails"
              className="text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 py-2 px-2.5 text-teal-600 data-[state=active]:text-teal-700"
            >
              <MousePointerClick className="w-4 h-4 shrink-0" />
              <span>Cliques &amp; E-mails</span>
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2 self-end lg:self-auto">
            {activeTab === 'daily' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRunDailyNow}
                  disabled={runningAction || loadingDaily}
                  className="gap-2 text-xs h-9"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${runningAction ? 'animate-spin' : ''}`} />
                  Consolidar Agora
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleExportDailyCSV}
                  className="gap-2 text-xs h-9 shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar CSV Diário
                </Button>
              </>
            )}
            {activeTab === 'monthly' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRunMonthlyNow}
                  disabled={runningAction || loadingMonthly}
                  className="gap-2 text-xs h-9"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${runningAction ? 'animate-spin' : ''}`} />
                  Consolidar Mês
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleExportMonthlyCSV}
                  className="gap-2 text-xs h-9 shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar CSV Mensal
                </Button>
              </>
            )}
          </div>
        </div>

        {/* ===================== CONTEÚDO: RELATÓRIO DIÁRIO ===================== */}
        <TabsContent value="daily" className="space-y-6 mt-0">
          {/* Barra de Filtro de Período Diário */}
          <Card className="border shadow-sm bg-muted/20">
            <CardContent className="pt-4 pb-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Período dos Dados:
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant={periodPreset === 'latest' ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setPeriodPreset('latest')}
                  >
                    Mais Recente (Último dia)
                  </Button>
                  <Button
                    variant={periodPreset === '7d' ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setPeriodPreset('7d')}
                  >
                    Últimos 7 dias
                  </Button>
                  <Button
                    variant={periodPreset === '14d' ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setPeriodPreset('14d')}
                  >
                    Últimos 14 dias
                  </Button>
                  <Button
                    variant={periodPreset === '30d' ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setPeriodPreset('30d')}
                  >
                    Últimos 30 dias
                  </Button>
                  <Button
                    variant={periodPreset === 'custom' ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setPeriodPreset('custom')}
                  >
                    Personalizado
                  </Button>
                </div>
              </div>

              {periodPreset === 'custom' && (
                <div className="flex flex-wrap items-center gap-3 pt-4 border-t mt-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span>De:</span>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="px-2 py-1 text-xs border rounded-md bg-background"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span>Até:</span>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="px-2 py-1 text-xs border rounded-md bg-background"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs"
                    onClick={() => loadDailyData()}
                  >
                    Aplicar Intervalo
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cards de Métricas Consolidadas do Período/Filtro */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border shadow-sm bg-gradient-to-br from-primary/5 via-card to-card">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs font-medium">
                  Receita Filtrada (Simulada)
                </CardDescription>
                <CardTitle className="text-2xl font-bold flex items-baseline gap-2">
                  <span>{formatBRL(aggregatedDailyData?.totalCents || 0)}</span>
                  <Badge variant="secondary" className="text-[10px] font-normal">
                    simulado
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Consolidando {selectedSources.length} fonte(s) selecionada(s)
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs font-medium">
                  Total de Transações
                </CardDescription>
                <CardTitle className="text-2xl font-bold">
                  {aggregatedDailyData?.transactionsCount || 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Vendas simuladas registradas no período
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs font-medium">
                  Atribuição Instagram
                </CardDescription>
                <CardTitle className="text-2xl font-bold text-pink-600 dark:text-pink-400 flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-pink-500" />
                  <span>
                    {formatBRL(
                      activeDailyReport?.breakdown.instagram?.total_cents ||
                        aggregatedDailyData?.filteredBreakdown.instagram?.total_cents ||
                        0,
                    )}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {activeDailyReport?.breakdown.instagram?.count ||
                  aggregatedDailyData?.filteredBreakdown.instagram?.count ||
                  0}{' '}
                conversão(ões) de posts compartilhados
              </CardContent>
            </Card>
          </div>

          {/* Tabela de Detalhamento por Fonte */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Layers className="w-4 h-4 text-primary" />
                    Detalhamento por Fonte ({selectedSources.length} ativas)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Distribuição da receita simulada por cada canal de monetização
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loadingDaily ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Carregando dados do relatório diário...
                </div>
              ) : !aggregatedDailyData ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Nenhum relatório diário gerado ainda. Clique em &quot;Consolidar Agora&quot; acima
                  para gerar o primeiro.
                </div>
              ) : (
                <div className="divide-y text-xs">
                  {ALL_SALES_SOURCES.map((source) => {
                    const isSelected = selectedSources.includes(source.key)
                    const item = activeDailyReport?.breakdown[source.key] || {
                      count: 0,
                      total_cents: 0,
                      label: source.label,
                    }

                    if (!isSelected) {
                      return (
                        <div
                          key={source.key}
                          className="py-2.5 flex items-center justify-between opacity-40"
                        >
                          <span className="text-muted-foreground line-through">
                            {source.label} (Filtrado fora)
                          </span>
                          <span className="text-muted-foreground">Oculto</span>
                        </div>
                      )
                    }

                    const pct =
                      aggregatedDailyData.totalCents > 0
                        ? Math.round((item.total_cents / aggregatedDailyData.totalCents) * 100)
                        : 0

                    return (
                      <div
                        key={source.key}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">{source.label}</span>
                            {source.key === 'instagram' && (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-pink-500/40 text-pink-600"
                              >
                                Atribuição
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">{item.label}</p>
                        </div>

                        <div className="flex items-center gap-6 self-end sm:self-auto">
                          <div className="text-right">
                            <p className="font-medium text-foreground">
                              {item.count} transação(ões)
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {pct}% do total filtrado
                            </p>
                          </div>
                          <div className="text-right min-w-[100px]">
                            <p className="font-bold text-foreground">
                              {formatBRL(item.total_cents)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">simulado</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Criadores / Vendedores do Período */}
          {activeDailyReport &&
            activeDailyReport.top_creators &&
            activeDailyReport.top_creators.length > 0 && (
              <Card className="border shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Top Criadores / Vendedores
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Criadores com maior receita gerada no relatório ativo
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="divide-y text-xs">
                    {activeDailyReport.top_creators.map((c, idx) => (
                      <div
                        key={c.userId || idx}
                        className="py-2.5 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 text-center font-bold text-muted-foreground">
                            {idx + 1}.
                          </span>
                          <div>
                            <p className="font-medium text-foreground">
                              @{c.username || 'usuario'}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {c.name || 'Criador'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-foreground">
                            {formatBRL(c.total_cents)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {c.transactions_count} transações
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

          {/* Resumo textual oficial da automação diária */}
          {activeDailyReport?.summary && (
            <Card className="border shadow-sm bg-muted/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Resumo Textual Oficial da Automação
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="text-xs font-mono whitespace-pre-wrap text-muted-foreground bg-background p-3 rounded-lg border leading-relaxed">
                  {activeDailyReport.summary}
                </pre>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ===================== CONTEÚDO: RELATÓRIO MENSAL ===================== */}
        <TabsContent value="monthly" className="space-y-6 mt-0">
          {/* Seletor de Mês se houver histórico */}
          {monthlyReportsList.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs text-muted-foreground font-medium shrink-0">
                Mês de Referência:
              </span>
              {monthlyReportsList.map((m) => {
                const isSelected = activeMonthlyReport?.id === m.id
                return (
                  <Button
                    key={m.id}
                    variant={isSelected ? 'default' : 'outline'}
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setActiveMonthlyReport(m)}
                  >
                    {m.month_key || m.report_month.slice(0, 7)}
                  </Button>
                )
              })}
            </div>
          )}

          {/* Cards de Métricas Consolidadas do Mês com Comparação */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border shadow-sm bg-gradient-to-br from-primary/5 via-card to-card">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardDescription className="text-xs font-medium">
                    Receita do Mês (Simulada)
                  </CardDescription>
                  {activeMonthlyReport?.previous_month_comparison?.has_previous_data && (
                    <Badge
                      variant="outline"
                      className={`text-[10px] gap-1 ${
                        activeMonthlyReport.previous_month_comparison.growth_revenue_percent >= 0
                          ? 'border-emerald-500/40 text-emerald-600'
                          : 'border-rose-500/40 text-rose-600'
                      }`}
                    >
                      {activeMonthlyReport.previous_month_comparison.growth_revenue_percent >= 0 ? (
                        <ArrowUpRight className="w-3 h-3" />
                      ) : (
                        <ArrowDownRight className="w-3 h-3" />
                      )}
                      {activeMonthlyReport.previous_month_comparison.growth_revenue_percent >= 0
                        ? '+'
                        : ''}
                      {activeMonthlyReport.previous_month_comparison.growth_revenue_percent}% vs mês
                      anterior
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-2xl font-bold flex items-baseline gap-2">
                  <span>{formatBRL(filteredMonthlyData?.totalCents || 0)}</span>
                  <Badge variant="secondary" className="text-[10px] font-normal">
                    simulado
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Mês: {activeMonthlyReport?.month_key || 'Corrente'} ({selectedSources.length} fontes
                ativas)
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardDescription className="text-xs font-medium">
                    Transações do Mês
                  </CardDescription>
                  {activeMonthlyReport?.previous_month_comparison?.has_previous_data && (
                    <Badge
                      variant="outline"
                      className={`text-[10px] gap-1 ${
                        activeMonthlyReport.previous_month_comparison.growth_transactions_percent >=
                        0
                          ? 'border-emerald-500/40 text-emerald-600'
                          : 'border-rose-500/40 text-rose-600'
                      }`}
                    >
                      {activeMonthlyReport.previous_month_comparison.growth_transactions_percent >=
                      0
                        ? '+'
                        : ''}
                      {activeMonthlyReport.previous_month_comparison.growth_transactions_percent}%
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-2xl font-bold">
                  {filteredMonthlyData?.transactionsCount || 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Consolidado de todas as fontes no mês
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs font-medium">
                  Atribuição Instagram no Mês
                </CardDescription>
                <CardTitle className="text-2xl font-bold text-pink-600 dark:text-pink-400 flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-pink-500" />
                  <span>
                    {formatBRL(activeMonthlyReport?.breakdown.instagram?.total_cents || 0)}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {activeMonthlyReport?.breakdown.instagram?.count || 0} conversão(ões) atribuídas no
                mês
              </CardContent>
            </Card>
          </div>

          {/* Tabela do Mês por Fonte */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-primary" />
                Detalhamento Mensal por Fonte ({selectedSources.length} ativas)
              </CardTitle>
              <CardDescription className="text-xs">
                Mês de referência: {activeMonthlyReport?.month_key || 'Carregando...'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingMonthly ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Carregando relatório mensal...
                </div>
              ) : !activeMonthlyReport ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Nenhum relatório mensal gerado até o momento. Clique em &quot;Consolidar Mês&quot;
                  para gerar.
                </div>
              ) : (
                <div className="divide-y text-xs">
                  {ALL_SALES_SOURCES.map((source) => {
                    const isSelected = selectedSources.includes(source.key)
                    const item = activeMonthlyReport.breakdown[source.key] || {
                      count: 0,
                      total_cents: 0,
                      label: source.label,
                    }

                    if (!isSelected) {
                      return (
                        <div
                          key={source.key}
                          className="py-2.5 flex items-center justify-between opacity-40"
                        >
                          <span className="text-muted-foreground line-through">
                            {source.label} (Filtrado fora)
                          </span>
                          <span className="text-muted-foreground">Oculto</span>
                        </div>
                      )
                    }

                    const pct =
                      filteredMonthlyData && filteredMonthlyData.totalCents > 0
                        ? Math.round((item.total_cents / filteredMonthlyData.totalCents) * 100)
                        : 0

                    return (
                      <div
                        key={source.key}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">{source.label}</span>
                            {source.key === 'instagram' && (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-pink-500/40 text-pink-600"
                              >
                                Atribuição
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">{item.label}</p>
                        </div>

                        <div className="flex items-center gap-6 self-end sm:self-auto">
                          <div className="text-right">
                            <p className="font-medium text-foreground">
                              {item.count} transação(ões)
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {pct}% do total filtrado
                            </p>
                          </div>
                          <div className="text-right min-w-[100px]">
                            <p className="font-bold text-foreground">
                              {formatBRL(item.total_cents)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">simulado</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Criadores do Mês */}
          {activeMonthlyReport &&
            activeMonthlyReport.top_creators &&
            activeMonthlyReport.top_creators.length > 0 && (
              <Card className="border shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Top Criadores / Vendedores do Mês
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Criadores com maior faturamento consolidado no mês
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="divide-y text-xs">
                    {activeMonthlyReport.top_creators.map((c, idx) => (
                      <div
                        key={c.userId || idx}
                        className="py-2.5 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 text-center font-bold text-muted-foreground">
                            {idx + 1}.
                          </span>
                          <div>
                            <p className="font-medium text-foreground">
                              @{c.username || 'usuario'}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {c.name || 'Criador'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-foreground">
                            {formatBRL(c.total_cents)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {c.transactions_count} transações
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

          {/* Resumo textual oficial do mensal */}
          {activeMonthlyReport?.summary && (
            <Card className="border shadow-sm bg-muted/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Resumo Textual do Mês (Automação &quot;Relatorio mensal de vendas&quot;)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="text-xs font-mono whitespace-pre-wrap text-muted-foreground bg-background p-3 rounded-lg border leading-relaxed">
                  {activeMonthlyReport.summary}
                </pre>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ===================== CONTEÚDO: DASHBOARD VISUAL ===================== */}
        <TabsContent value="dashboard" className="space-y-6 mt-0">
          <SalesDashboardTab
            dailyReportsList={dailyReportsList}
            activeDailyReport={activeDailyReport}
            activeMonthlyReport={activeMonthlyReport}
            selectedSources={selectedSources}
            onSelectSources={setSelectedSources}
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: RELATÓRIO DE ASSINANTES ===================== */}
        <TabsContent value="subscribers" className="space-y-6 mt-0">
          <SubscribersReportTab
            subscriptions={subscriptionsList}
            loading={loadingSubscriptions}
            periodLabel={
              periodPreset === 'latest'
                ? activeDailyReport?.report_date || 'Base Atual'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
            onRefresh={loadSubscriptionsData}
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: RANKING DE CRIADORES ===================== */}
        <TabsContent value="ranking" className="space-y-6 mt-0">
          <CreatorsRankingSection
            creators={rankingCreators}
            loading={loadingRanking}
            periodLabel={
              periodPreset === 'latest'
                ? 'Último Dia'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
            onRefresh={loadRankingData}
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: DESEMPENHO DE POSTS ===================== */}
        <TabsContent value="posts" className="space-y-6 mt-0">
          <PostsPerformanceTab
            posts={postsPerformance}
            loading={loadingPosts}
            userId={user?.id}
            fromDate={
              periodPreset === '7d'
                ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                : periodPreset === '14d'
                  ? new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                  : periodPreset === '30d'
                    ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                    : periodPreset === 'custom'
                      ? customFrom
                      : undefined
            }
            toDate={periodPreset === 'custom' ? customTo : undefined}
            onRefresh={loadPostsPerformance}
            periodLabel={
              periodPreset === 'latest'
                ? activeDailyReport?.report_date || 'Último Dia'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: FUNIL DE VENDAS VISUAL ===================== */}
        <TabsContent value="funnel" className="space-y-6 mt-0">
          <SalesFunnelTab
            postsPerformance={postsPerformance}
            breakdown={
              (activeDailyReport?.breakdown || {
                subscriptions: { count: 0, total_cents: 0, label: 'Assinaturas' },
                post_purchases: { count: 0, total_cents: 0, label: 'Posts Pagos' },
                bundle_purchases: { count: 0, total_cents: 0, label: 'Pacotes' },
                tips: { count: 0, total_cents: 0, label: 'Tips' },
                orders: { count: 0, total_cents: 0, label: 'Marketplace' },
                event_attendees: { count: 0, total_cents: 0, label: 'Eventos' },
                group_payments: { count: 0, total_cents: 0, label: 'Grupos' },
                instagram: { count: 0, total_cents: 0, label: 'Instagram' },
              }) as SalesSourcesBreakdown
            }
            selectedSources={selectedSources}
            periodLabel={
              periodPreset === 'latest'
                ? activeDailyReport?.report_date || 'Último Dia'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: RELATÓRIO DE VISUALIZAÇÕES ===================== */}
        <TabsContent value="views" className="space-y-6 mt-0">
          <ViewsReportsTab
            postsPerformance={postsPerformance}
            periodLabel={
              periodPreset === 'latest'
                ? activeDailyReport?.report_date || 'Último Dia'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
            selectedSources={selectedSources}
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: ENGAJAMENTO DETALHADO POR POST ===================== */}
        <TabsContent value="engagement" className="space-y-6 mt-0">
          <PostsEngagementTab
            posts={postsPerformance}
            loading={loadingPosts}
            userId={user?.id}
            periodLabel={
              periodPreset === 'latest'
                ? activeDailyReport?.report_date || 'Último Dia'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
            fromDate={
              periodPreset === '7d'
                ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                : periodPreset === '14d'
                  ? new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                  : periodPreset === '30d'
                    ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                    : periodPreset === 'custom'
                      ? customFrom
                      : undefined
            }
            toDate={periodPreset === 'custom' ? customTo : undefined}
            onRefresh={loadPostsPerformance}
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: RELATÓRIO DE ENGAJAMENTO POR VÍDEO ===================== */}
        <TabsContent value="videos" className="space-y-6 mt-0">
          <VideosEngagementTab
            posts={postsPerformance}
            loading={loadingPosts}
            periodLabel={
              periodPreset === 'latest'
                ? activeDailyReport?.report_date || 'Último Dia'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
            fromDate={
              periodPreset === '7d'
                ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                : periodPreset === '14d'
                  ? new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                  : periodPreset === '30d'
                    ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
                    : periodPreset === 'custom'
                      ? customFrom
                      : undefined
            }
            toDate={periodPreset === 'custom' ? customTo : undefined}
            onCreateVideoPost={() => setCreateVideoDialogOpen(true)}
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: TESTE A/B ===================== */}
        <TabsContent value="ab" className="space-y-6 mt-0">
          <AbTestTab
            posts={postsPerformance}
            loading={loadingPosts}
            periodLabel={
              periodPreset === 'latest'
                ? activeDailyReport?.report_date || 'Último Dia'
                : periodPreset === '7d'
                  ? 'Últimos 7 dias'
                  : periodPreset === '14d'
                    ? 'Últimos 14 dias'
                    : periodPreset === '30d'
                      ? 'Últimos 30 dias'
                      : 'Período Personalizado'
            }
          />
        </TabsContent>

        {/* ===================== CONTEÚDO: TESTE A/B DE POSTS ===================== */}
        <TabsContent value="ab-posts" className="space-y-6 mt-0">
          <AbPostsTab />
        </TabsContent>

        {/* ===================== CONTEÚDO: PERFORMANCE DE LEADS ===================== */}
        <TabsContent value="leads" className="space-y-6 mt-0">
          <LeadsTab />
        </TabsContent>

        {/* ===================== CONTEÚDO: RECEITA POR LEAD ===================== */}
        <TabsContent value="receita" className="space-y-6 mt-0">
          <LeadRevenueTab />
        </TabsContent>

        {/* ===================== CONTEÚDO: AGENDAMENTOS ===================== */}
        <TabsContent value="schedules" className="space-y-6 mt-0">
          <ScheduledReportsTab />
        </TabsContent>

        {/* ===================== CONTEÚDO: CLIQUES & E-MAILS ===================== */}
        <TabsContent value="cliques-emails" className="space-y-6 mt-0">
          <ClicksEmailsTab />
        </TabsContent>
      </Tabs>

      {/* Modal de Criação de Post com Vídeo */}
      <CreatePostDialog
        open={createVideoDialogOpen}
        onOpenChange={setCreateVideoDialogOpen}
        onSuccess={() => {
          loadPostsPerformance()
          toast({
            title: 'Vídeo publicado!',
            description: 'Seu vídeo foi postado com sucesso e suas métricas serão calculadas aqui.',
          })
        }}
        initialData={{
          format: 'video',
        }}
      />
    </div>
  )
}
export default SalesReportsPage
