import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Users,
  TrendingUp,
  Eye,
  Activity,
  BarChart3,
  Info,
  Sparkles,
  HelpCircle,
  FileText,
  Image,
  Video,
  Mic,
  PieChart,
  Instagram,
  Facebook,
  Linkedin,
  ArrowRight,
  CheckCircle2,
  Heart,
  MessageCircle,
  AlertCircle,
  ExternalLink,
} from 'lucide-react'
import {
  getCreatorAudienceMetrics,
  AudienceMetrics,
  WeeklyFollowerGrowth,
  PostTypeInteraction,
} from '@/services/audienceMetrics'
import {
  getCreatorInstagramInfo,
  getCreatorFacebookInfo,
  getCreatorLinkedInInfo,
  CreatorInstagramInfo,
  CreatorFacebookInfo,
  CreatorLinkedInInfo,
} from '@/services/creator'

interface CreatorAudienceSectionProps {
  creatorId: string
}

export const CreatorAudienceSection: React.FC<CreatorAudienceSectionProps> = ({ creatorId }) => {
  const [metrics, setMetrics] = useState<AudienceMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [igInfo, setIgInfo] = useState<CreatorInstagramInfo>({ connected: false })
  const [loadingIg, setLoadingIg] = useState(true)
  const [fbInfo, setFbInfo] = useState<CreatorFacebookInfo>({ connected: false })
  const [loadingFb, setLoadingFb] = useState(true)
  const [liInfo, setLiInfo] = useState<CreatorLinkedInInfo>({ connected: false })
  const [loadingLi, setLoadingLi] = useState(true)

  useEffect(() => {
    let isMounted = true
    setLoading(true)
    getCreatorAudienceMetrics(creatorId)
      .then((data) => {
        if (isMounted) setMetrics(data)
      })
      .catch((err) => console.error('Erro ao carregar métricas de audiência:', err))
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    setLoadingIg(true)
    getCreatorInstagramInfo()
      .then((info) => {
        if (isMounted) setIgInfo(info)
      })
      .catch((err) => console.warn('Erro ao carregar status do Instagram:', err))
      .finally(() => {
        if (isMounted) setLoadingIg(false)
      })

    setLoadingFb(true)
    getCreatorFacebookInfo()
      .then((info) => {
        if (isMounted) setFbInfo(info)
      })
      .catch((err) => console.warn('Erro ao carregar status do Facebook:', err))
      .finally(() => {
        if (isMounted) setLoadingFb(false)
      })

    setLoadingLi(true)
    getCreatorLinkedInInfo()
      .then((info) => {
        if (isMounted) setLiInfo(info)
      })
      .catch((err) => console.warn('Erro ao carregar status do LinkedIn:', err))
      .finally(() => {
        if (isMounted) setLoadingLi(false)
      })

    return () => {
      isMounted = false
    }
  }, [creatorId])

  if (loading) {
    return (
      <Card className="border-zinc-200">
        <CardContent className="p-8 text-center text-xs text-zinc-400">
          Carregando métricas de audiência...
        </CardContent>
      </Card>
    )
  }

  if (!metrics) return null

  // Calcular o maior valor semanal para escala do gráfico de barras
  const maxWeeklyFollowers = Math.max(
    1,
    ...metrics.weeklyGrowth.map((w) => Math.max(w.newFollowers, w.accumulatedFollowers)),
  )

  return (
    <div className="space-y-6">
      {/* Header com aviso de estimativa */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-black text-zinc-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-[#4d0cff]" />
            Métricas de Audiência & Crescimento
          </h3>
          <p className="text-xs text-zinc-500">
            Acompanhe a retenção, o alcance e a composição dos seguidores que interagem com o seu
            conteúdo.
          </p>
        </div>
        <Badge
          variant="outline"
          className="border-zinc-200 text-[11px] text-zinc-600 gap-1.5 self-start sm:self-auto"
        >
          <Info className="h-3 w-3 text-[#4d0cff]" />
          Alcance Estimado com base em interações reais
        </Badge>
      </div>

      {/* Card do Instagram: Conectado com seguidores reais ou convite amigável */}
      <div className="rounded-2xl border border-pink-200 bg-gradient-to-r from-pink-500/5 via-purple-500/5 to-rose-500/5 p-4 sm:p-5 shadow-2xs">
        {igInfo.connected ? (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 text-white shadow-sm">
                  <Instagram className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-black text-zinc-900">Instagram Conectado</h4>
                    <Badge
                      variant="outline"
                      className="border-pink-300 text-pink-700 bg-pink-50 text-[10px] gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3 text-pink-600" />
                      Ativo
                    </Badge>
                    {igInfo.username && (
                      <span className="text-xs font-semibold text-zinc-500">
                        @{igInfo.username}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Sua conta está integrada para compartilhamento direto e atribuição de vendas no
                    Ctlabs.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-6 self-start sm:self-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-pink-200/60">
                <div className="text-left sm:text-right">
                  <span className="text-xs font-semibold text-zinc-500 block">
                    Seguidores no Instagram
                  </span>
                  <p className="text-2xl font-black text-pink-600">
                    {typeof igInfo.followersCount === 'number'
                      ? igInfo.followersCount.toLocaleString('pt-BR')
                      : 'Conectado'}
                  </p>
                  {typeof igInfo.mediaCount === 'number' && (
                    <span className="text-[10px] text-zinc-400">
                      {igInfo.mediaCount} publicações
                    </span>
                  )}
                </div>
                <Link to="/configuracoes">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs border-pink-200 text-pink-700 hover:bg-pink-50"
                  >
                    Gerenciar
                  </Button>
                </Link>
              </div>
            </div>

            {/* Sub-painel de engajamento e alcance do Instagram */}
            <div className="mt-4 pt-4 border-t border-pink-200/60 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white/80 rounded-xl p-3 border border-pink-100 shadow-2xs">
                <span className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                  <Heart className="w-3 h-3 text-rose-500" />
                  Curtidas recentes
                </span>
                <p className="text-base font-black text-zinc-800 mt-1">
                  {typeof igInfo.likesCount === 'number'
                    ? igInfo.likesCount.toLocaleString('pt-BR')
                    : 'Indisponível'}
                </p>
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  {typeof igInfo.likesCount === 'number'
                    ? 'Mídia conectada'
                    : 'Aguardando dados da API'}
                </p>
              </div>

              <div className="bg-white/80 rounded-xl p-3 border border-pink-100 shadow-2xs">
                <span className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                  <MessageCircle className="w-3 h-3 text-purple-500" />
                  Comentários
                </span>
                <p className="text-base font-black text-zinc-800 mt-1">
                  {typeof igInfo.commentsCount === 'number'
                    ? igInfo.commentsCount.toLocaleString('pt-BR')
                    : 'Indisponível'}
                </p>
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  {typeof igInfo.commentsCount === 'number'
                    ? 'Mídia conectada'
                    : 'Aguardando dados da API'}
                </p>
              </div>

              <div className="bg-white/80 rounded-xl p-3 border border-pink-100 shadow-2xs">
                <span className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                  <Eye className="w-3 h-3 text-amber-500" />
                  Alcance (Insights)
                </span>
                <p className="text-base font-black text-zinc-800 mt-1">
                  {typeof igInfo.reachCount === 'number'
                    ? igInfo.reachCount.toLocaleString('pt-BR')
                    : 'Indisponível'}
                </p>
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  {typeof igInfo.reachCount === 'number'
                    ? 'Métrica real da conta/posts'
                    : 'Alcance indisponível para esta conta'}
                </p>
              </div>

              <div className="bg-white/80 rounded-xl p-3 border border-pink-100 shadow-2xs">
                <span className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                  <Activity className="w-3 h-3 text-emerald-500" />
                  Impressões
                </span>
                <p className="text-base font-black text-zinc-800 mt-1">
                  {typeof igInfo.impressionsCount === 'number'
                    ? igInfo.impressionsCount.toLocaleString('pt-BR')
                    : 'Indisponível'}
                </p>
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  {typeof igInfo.impressionsCount === 'number'
                    ? 'Métrica real de visualizações'
                    : 'Alcance indisponível para esta conta'}
                </p>
              </div>
            </div>

            {/* Aviso honesto quando alcance não estiver disponível */}
            {!igInfo.hasReachData && (
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50/70 border border-amber-200/80 p-2.5 text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="flex-1 text-[11px] leading-relaxed">
                  <strong className="font-semibold text-amber-900">
                    Alcance indisponível para esta conta:{' '}
                  </strong>
                  {igInfo.reachUnavailableReason ||
                    'A Meta Graph API exige conta Profissional (Criador de Conteúdo ou Comercial) vinculada para fornecer métricas oficiais de alcance e impressões. Seus seguidores e engajamento acima usam dados reais retornados.'}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-pink-600 border border-pink-200 shadow-2xs">
                <Instagram className="h-6 w-6" />
              </div>
              <div>
                <h4 className="text-sm font-black text-zinc-900 flex items-center gap-2">
                  Conecte seu Instagram
                  <Badge variant="secondary" className="text-[10px]">
                    Recomendado
                  </Badge>
                </h4>
                <p className="text-xs text-zinc-500 mt-0.5 max-w-xl">
                  Conecte sua conta do Instagram para acompanhar seus seguidores, métricas de
                  alcance reais e rastrear vendas atribuídas com relatórios em tempo real.
                </p>
              </div>
            </div>
            <Link to="/configuracoes" className="self-start sm:self-auto shrink-0">
              <Button
                size="sm"
                className="bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 text-white gap-2 text-xs shadow-sm"
              >
                <span>Conectar Instagram</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/* Cards de Redes Sociais Integradas: Facebook & LinkedIn */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card Facebook */}
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-500/5 via-indigo-500/5 to-cyan-500/5 p-4 sm:p-5 shadow-2xs">
          {fbInfo.connected ? (
            <div className="space-y-3">
              <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <Facebook className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black text-zinc-900">Facebook Conectado</h4>
                      <Badge
                        variant="outline"
                        className="border-blue-300 text-blue-700 bg-blue-50 text-[10px] gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3 text-blue-600" />
                        Ativo
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-600 mt-0.5 font-medium">
                      {fbInfo.name || fbInfo.pageName || 'Perfil integrado'}
                    </p>
                  </div>
                </div>
                <Link to="/configuracoes">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs border-blue-200 text-blue-700 hover:bg-blue-50"
                  >
                    Gerenciar
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-blue-100">
                <div className="bg-white/80 rounded-xl p-2.5 border border-blue-100">
                  <span className="text-[10px] font-semibold text-zinc-500 block">
                    Seguidores / Fãs
                  </span>
                  <p className="text-lg font-black text-blue-700 mt-0.5">
                    {typeof fbInfo.followersCount === 'number'
                      ? fbInfo.followersCount.toLocaleString('pt-BR')
                      : typeof fbInfo.likesCount === 'number'
                        ? fbInfo.likesCount.toLocaleString('pt-BR')
                        : 'Conectado'}
                  </p>
                  <p className="text-[9px] text-zinc-400">
                    {typeof fbInfo.followersCount === 'number' ||
                    typeof fbInfo.likesCount === 'number'
                      ? 'Página associada'
                      : 'Perfil pessoal'}
                  </p>
                </div>

                <div className="bg-white/80 rounded-xl p-2.5 border border-blue-100">
                  <span className="text-[10px] font-semibold text-zinc-500 block">
                    Alcance da Página
                  </span>
                  <p className="text-lg font-black text-indigo-700 mt-0.5">
                    {typeof fbInfo.reachCount === 'number'
                      ? fbInfo.reachCount.toLocaleString('pt-BR')
                      : typeof fbInfo.impressionsCount === 'number'
                        ? fbInfo.impressionsCount.toLocaleString('pt-BR')
                        : 'Indisponível'}
                  </p>
                  <p className="text-[9px] text-zinc-400">
                    {typeof fbInfo.reachCount === 'number'
                      ? 'Contas únicas atingidas'
                      : typeof fbInfo.impressionsCount === 'number'
                        ? 'Impressões'
                        : 'Insights restritos'}
                  </p>
                </div>

                <div className="bg-white/80 rounded-xl p-2.5 border border-blue-100">
                  <span className="text-[10px] font-semibold text-zinc-500 block">
                    Páginas Conectadas
                  </span>
                  <p className="text-lg font-black text-zinc-800 mt-0.5">
                    {typeof fbInfo.pagesCount === 'number' ? fbInfo.pagesCount : '0'}
                  </p>
                  <p className="text-[9px] text-zinc-400 truncate">
                    {fbInfo.pageName ? fbInfo.pageName : 'Páginas públicas'}
                  </p>
                </div>

                <div className="bg-white/80 rounded-xl p-2.5 border border-blue-100">
                  <span className="text-[10px] font-semibold text-zinc-500 block">
                    Status da API
                  </span>
                  <p className="text-sm font-bold text-emerald-600 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sincronizado
                  </p>
                  <p className="text-[9px] text-zinc-400">Meta Graph API</p>
                </div>
              </div>

              {fbInfo.hasReachData ? (
                <div className="flex items-center gap-1.5 rounded-lg bg-blue-50/70 border border-blue-200/60 p-2 text-[11px] text-blue-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>
                    Dados reais de alcance sincronizados da Meta Graph API para a página{' '}
                    <strong>{fbInfo.pageName || 'conectada'}</strong>.
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-1.5 rounded-lg bg-amber-50/70 border border-amber-200/80 p-2 text-[11px] text-amber-800">
                  <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {fbInfo.reachUnavailableReason ||
                      'Alcance indisponível para esta conta (a API do Facebook exige Página com permissões de insights habilitadas).'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-zinc-100 dark:bg-zinc-800 text-blue-600 border border-blue-200">
                  <Facebook className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-zinc-900 flex items-center gap-1.5">
                    Conectar Facebook
                    <Badge variant="outline" className="text-[9px] border-blue-200 text-blue-700">
                      Disponível
                    </Badge>
                  </h4>
                  <p className="text-xs text-zinc-500 mt-0.5 max-w-sm">
                    Integre sua conta ou Página do Facebook para sincronizar audiência e
                    compartilhar posts com um clique.
                  </p>
                </div>
              </div>
              <Link to="/configuracoes" className="self-start sm:self-auto shrink-0">
                <Button
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 text-xs h-8"
                >
                  <span>Conectar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Card LinkedIn */}
        <div className="rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-500/5 via-blue-500/5 to-cyan-500/5 p-4 sm:p-5 shadow-2xs">
          {liInfo.connected ? (
            <div className="space-y-3">
              <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0077b5] text-white shadow-sm">
                    <Linkedin className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black text-zinc-900">LinkedIn Conectado</h4>
                      <Badge
                        variant="outline"
                        className="border-sky-300 text-sky-700 bg-sky-50 text-[10px] gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3 text-sky-600" />
                        Ativo
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-600 mt-0.5 font-medium truncate max-w-[200px]">
                      {liInfo.name || liInfo.vanityName || 'Perfil profissional'}
                    </p>
                  </div>
                </div>
                <Link to="/configuracoes">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs border-sky-200 text-sky-700 hover:bg-sky-50"
                  >
                    Gerenciar
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-sky-100">
                <div className="bg-white/80 rounded-xl p-2.5 border border-sky-100">
                  <span className="text-[10px] font-semibold text-zinc-500 block">
                    Conexões / Rede
                  </span>
                  <p className="text-lg font-black text-[#0077b5] mt-0.5">
                    {typeof liInfo.connectionsCount === 'number'
                      ? liInfo.connectionsCount.toLocaleString('pt-BR')
                      : typeof liInfo.followersCount === 'number'
                        ? liInfo.followersCount.toLocaleString('pt-BR')
                        : 'Conectado'}
                  </p>
                  <p className="text-[9px] text-zinc-400">
                    {typeof liInfo.connectionsCount === 'number'
                      ? 'Conexões de 1º grau'
                      : 'Rede ativa'}
                  </p>
                </div>

                <div className="bg-white/80 rounded-xl p-2.5 border border-sky-100">
                  <span className="text-[10px] font-semibold text-zinc-500 block">
                    Título / Headline
                  </span>
                  <p
                    className="text-xs font-bold text-zinc-800 mt-1 truncate"
                    title={liInfo.headline || 'Perfil profissional'}
                  >
                    {liInfo.headline || 'Membro do LinkedIn'}
                  </p>
                  <p className="text-[9px] text-zinc-400">Perfil público</p>
                </div>

                <div className="bg-white/80 rounded-xl p-2.5 border border-sky-100 col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-semibold text-zinc-500 block">
                    Status da API
                  </span>
                  <p className="text-sm font-bold text-emerald-600 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sincronizado
                  </p>
                  <p className="text-[9px] text-zinc-400">Skip Connectors</p>
                </div>
              </div>

              {!liInfo.hasMetricsData && (
                <div className="flex items-start gap-1.5 rounded-lg bg-zinc-50 border border-zinc-200 p-2 text-[11px] text-zinc-600">
                  <Info className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                  <span>
                    {liInfo.metricsUnavailableReason ||
                      'Métricas numéricas restritas pelo LinkedIn para perfis individuais com escopo básico de API.'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[#0077b5] border border-sky-200">
                  <Linkedin className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-zinc-900 flex items-center gap-1.5">
                    Conectar LinkedIn
                    <Badge variant="outline" className="text-[9px] border-sky-200 text-sky-700">
                      Disponível
                    </Badge>
                  </h4>
                  <p className="text-xs text-zinc-500 mt-0.5 max-w-sm">
                    Integre sua conta do LinkedIn para compartilhar artigos e postagens
                    profissionais diretamente pelo Ctlabs.
                  </p>
                </div>
              </div>
              <Link to="/configuracoes" className="self-start sm:self-auto shrink-0">
                <Button
                  size="sm"
                  className="bg-[#0077b5] hover:bg-[#005f93] text-white gap-1.5 text-xs h-8"
                >
                  <span>Conectar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Cards Resumo de Audiência */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* Total de Seguidores */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-semibold">Total de Seguidores</span>
            <Users className="h-4 w-4 text-[#4d0cff]" />
          </div>
          <p className="mt-2 text-2xl font-black text-zinc-900">{metrics.totalFollowers}</p>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600 font-bold">
            <TrendingUp className="h-3 w-3" />
            <span>+{metrics.newFollowersLastWeek} esta semana</span>
          </div>
        </div>

        {/* Novos na Última Semana */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-semibold">Novos Seguidores (7d)</span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-black text-zinc-900">{metrics.newFollowersLastWeek}</p>
          <p className="mt-1 text-[11px] text-zinc-400">
            {metrics.followerGrowthRate >= 0
              ? `+${metrics.followerGrowthRate}%`
              : `${metrics.followerGrowthRate}%`}{' '}
            vs semana anterior
          </p>
        </div>

        {/* Taxa de Seguidores que Interagem */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-semibold">Taxa de Interação</span>
            <Activity className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-600">{metrics.interactionRate}%</p>
          <p className="mt-1 text-[11px] text-zinc-400">
            {metrics.activeEngagersCount} seguidores ativos recentes
          </p>
        </div>

        {/* Alcance Estimado */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-semibold">Alcance Estimado</span>
            <Eye className="h-4 w-4 text-violet-500" />
          </div>
          <p className="mt-2 text-2xl font-black text-zinc-900">
            ~{metrics.estimatedReach.toLocaleString('pt-BR')}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            ~{metrics.reachPerPostAvg} visualizações/post
          </p>
        </div>
      </div>

      {/* Gráfico 1: Crescimento de Seguidores ao Longo do Tempo (por semana) */}
      <Card className="border-zinc-200 shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
                Crescimento de Seguidores por Semana
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 mt-0.5">
                Evolução do número acumulado e novas adesões nas últimas 4 semanas.
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-500 font-medium">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#4d0cff]" />
                Total Acumulado
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400" />
                Novos na Semana
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-3 pt-4 pb-2">
            {metrics.weeklyGrowth.map((week, idx) => {
              const accumHeight = Math.max(
                12,
                Math.round((week.accumulatedFollowers / maxWeeklyFollowers) * 120),
              )
              const newHeight = Math.max(
                week.newFollowers > 0 ? 8 : 2,
                Math.round((week.newFollowers / maxWeeklyFollowers) * 120),
              )

              return (
                <div key={idx} className="flex flex-col items-center">
                  <div className="flex h-[130px] w-full items-end justify-center gap-1.5 px-2">
                    {/* Barra de novos seguidores na semana */}
                    <div
                      style={{ height: `${newHeight}px` }}
                      className="w-4 rounded-t bg-emerald-400 transition-all hover:bg-emerald-500"
                      title={`Novos: +${week.newFollowers}`}
                    />
                    {/* Barra de total acumulado */}
                    <div
                      style={{ height: `${accumHeight}px` }}
                      className="w-4 rounded-t bg-[#4d0cff] transition-all hover:bg-[#3d00dc]"
                      title={`Acumulado: ${week.accumulatedFollowers}`}
                    />
                  </div>
                  <div className="mt-2 text-center">
                    <p className="text-[11px] font-bold text-zinc-800">
                      {week.accumulatedFollowers}
                    </p>
                    <p className="text-[10px] text-zinc-400 truncate max-w-[80px]">
                      {week.weekLabel}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Gráfico 2: Distribuição de Interações por Tipo de Post */}
      <Card className="border-zinc-200 shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
                <PieChart className="h-4 w-4 text-[#4d0cff]" />
                Distribuição de Interações por Tipo de Post
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 mt-0.5">
                Quais formatos geram mais curtidas, comentários e compartilhamentos para o seu
                perfil.
              </CardDescription>
            </div>
            <span className="text-xs font-bold text-zinc-400">
              {metrics.totalAudienceInteractions} interações totais
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            {metrics.postTypeDistribution.map((item) => (
              <div key={item.type} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-bold text-zinc-800">{item.label}</span>
                    <span className="text-[11px] text-zinc-400">
                      ({item.count} {item.count === 1 ? 'publicação' : 'publicações'})
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-zinc-500 font-medium">
                      {item.interactions} interações (~{item.avgInteractions}/post)
                    </span>
                    <span className="w-10 text-right font-mono font-bold text-zinc-900">
                      {item.percentage}%
                    </span>
                  </div>
                </div>

                {/* Barra de progresso visual */}
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: item.color,
                    }}
                    className="h-full rounded-full transition-all duration-500"
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-zinc-400 pt-1 border-t border-zinc-100">
            * As interações incluem curtidas, comentários, compartilhamentos, reposts e votos em
            enquetes.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

export default CreatorAudienceSection
