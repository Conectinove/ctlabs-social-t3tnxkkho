import { useState, useEffect } from 'react'
import {
  Sparkles,
  Coins,
  FileText,
  Package,
  Users,
  TrendingUp,
  Receipt,
  Info,
  Loader2,
  Eye,
  Heart,
  MessageCircle,
  Crown,
  Share2,
  Trophy,
  HandCoins,
  Ticket,
  CreditCard,
  ShoppingBag,
  Layers,
  Gift,
  CheckCircle2,
  Lock,
  HeartHandshake,
  Flame,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { getCreatorRevenueSummary, CreatorRevenueSummary } from '@/services/creator'
import { getSupportersLeaderboard, SupporterLeaderboardItem } from '@/services/tips'
import { calculateCreatorBadges } from '@/services/creatorBadges'
import { CreatorBadgeStatus } from '@/types'
import CreatorGoalsAndCouponsSection from '@/components/CreatorGoalsAndCouponsSection'
import CreatorAudienceSection from '@/components/CreatorAudienceSection'
import CreatorAffiliateSection from '@/components/CreatorAffiliateSection'
import { CreatorSuggestionsSection } from '@/components/CreatorSuggestionsSection'
import CreatePostDialog, { CreatePostInitialData } from '@/components/CreatePostDialog'
import CreateBundleDialog from '@/components/CreateBundleDialog'
import EditSubscriptionSettingsDialog from '@/components/EditSubscriptionSettingsDialog'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { useAuth } from '@/contexts/AuthContext'
import { useNavigate } from 'react-router-dom'

interface CreatorDashboardProps {
  userId: string
  isOwnProfile?: boolean
}

export default function CreatorDashboard({ userId, isOwnProfile = false }: CreatorDashboardProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [summary, setSummary] = useState<CreatorRevenueSummary | null>(null)
  const [supporters, setSupporters] = useState<SupporterLeaderboardItem[]>([])
  const [badges, setBadges] = useState<CreatorBadgeStatus[]>([])
  const [loading, setLoading] = useState(true)

  // Estados dos modais acionados pelas sugestões
  const [createPostOpen, setCreatePostOpen] = useState(false)
  const [createPostInitialData, setCreatePostInitialData] = useState<CreatePostInitialData | null>(
    null,
  )
  const [bundleDialogOpen, setBundleDialogOpen] = useState(false)
  const [tiersDialogOpen, setTiersDialogOpen] = useState(false)

  useEffect(() => {
    if (userId) {
      setLoading(true)
      Promise.all([
        getCreatorRevenueSummary(userId),
        getSupportersLeaderboard(userId).catch(() => []),
        calculateCreatorBadges(userId),
      ])
        .then(([s, sup, bRes]) => {
          setSummary(s)
          setSupporters(sup)
          setBadges(bRes.statuses)
        })
        .catch((err) => console.error('Erro ao carregar resumo do criador:', err))
        .finally(() => setLoading(false))
    }
  }, [userId])

  if (loading) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#4d0cff]" />
        <p className="mt-2 text-xs text-muted-foreground">Carregando métricas do criador...</p>
      </div>
    )
  }

  if (!summary) {
    return null
  }

  return (
    <div className="space-y-6">
      {/* Banner de ambiente simulado */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-300/40 bg-amber-500/10 p-4 text-xs text-foreground dark:border-amber-500/20">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-black text-amber-800 dark:text-amber-300">
            Painel do Criador • Monetização e Cobranças Simuladas
          </p>
          <p className="text-muted-foreground">
            Todas as métricas de receita, vendas de posts pagos, pacotes, gorjetas e assinaturas
            Premium são geradas dentro do ambiente do Ctlabs Social. Nenhuma cobrança financeira
            real é realizada (modo demonstração).
          </p>
        </div>
      </div>

      {/* Destaque de Receita Total Acumulada */}
      <div className="rounded-3xl border border-violet-200/60 bg-gradient-to-br from-violet-600 to-[#3d00dc] p-6 text-white shadow-lg dark:border-violet-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-violet-200">
              Receita Consolidada do Criador (Simulada)
            </p>
            <h2 className="mt-1 text-3xl sm:text-4xl font-black tracking-tight">
              {formatBRL(summary.totalRevenueCents)}
            </h2>
            <p className="mt-1.5 text-xs text-violet-200/90">
              Consolidação de assinaturas ativas, posts pagos, pacotes, gorjetas e ingressos de
              eventos.
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0">
            <Badge className="bg-white/20 hover:bg-white/30 text-white font-bold backdrop-blur">
              <Sparkles className="mr-1 h-3.5 w-3.5 text-amber-300" /> Modo Criador Ativo
            </Badge>
            <span className="text-[11px] text-violet-200">
              {summary.transactions.length} transações registradas
            </span>
          </div>
        </div>

        {/* Cards de Desdobramento por Fonte com aviso de simulação */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Assinaturas */}
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs p-3 border border-white/15">
            <div className="flex items-center justify-between text-violet-200 text-xs">
              <span className="font-bold">Assinaturas</span>
              <CreditCard className="h-3.5 w-3.5" />
            </div>
            <p className="text-base font-black text-white mt-1">
              {formatBRL(summary.subscriptionsCents || 0)}
            </p>
            <p className="text-[10px] text-violet-200/80 mt-0.5">
              {summary.activeSubscribersCount || 0} assinantes
            </p>
          </div>

          {/* Posts Pagos */}
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs p-3 border border-white/15">
            <div className="flex items-center justify-between text-violet-200 text-xs">
              <span className="font-bold">Posts Pagos</span>
              <ShoppingBag className="h-3.5 w-3.5" />
            </div>
            <p className="text-base font-black text-white mt-1">
              {formatBRL(summary.paidPostsCents || 0)}
            </p>
            <p className="text-[10px] text-violet-200/80 mt-0.5">
              {summary.paidPostsSoldCount || 0} compras • {summary.subscriptionUnlocksCount || 0}{' '}
              por assinatura
            </p>
          </div>
          {/* Pacotes */}
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs p-3 border border-white/15">
            <div className="flex items-center justify-between text-violet-200 text-xs">
              <span className="font-bold">Pacotes</span>
              <Layers className="h-3.5 w-3.5" />
            </div>
            <p className="text-base font-black text-white mt-1">
              {formatBRL(summary.bundlesCents || 0)}
            </p>
            <p className="text-[10px] text-violet-200/80 mt-0.5">
              {summary.bundlesSoldCount || 0} vendidos
            </p>
          </div>

          {/* Gorjetas */}
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs p-3 border border-white/15">
            <div className="flex items-center justify-between text-violet-200 text-xs">
              <span className="font-bold">Gorjetas</span>
              <Gift className="h-3.5 w-3.5" />
            </div>
            <p className="text-base font-black text-white mt-1">
              {formatBRL(summary.tipsCents || 0)}
            </p>
            <p className="text-[10px] text-violet-200/80 mt-0.5">
              {summary.tipsCount || 0} em posts
            </p>
          </div>

          {/* Doações Avulsas */}
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs p-3 border border-white/15">
            <div className="flex items-center justify-between text-violet-200 text-xs">
              <span className="font-bold">Doações</span>
              <HeartHandshake className="h-3.5 w-3.5 text-rose-300" />
            </div>
            <p className="text-base font-black text-white mt-1">
              {formatBRL(summary.donationsCents || 0)}
            </p>
            <p className="text-[10px] text-violet-200/80 mt-0.5">
              {summary.donationsCount || 0} no perfil
            </p>
          </div>

          {/* Ingressos de Eventos */}
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/10 backdrop-blur-xs p-3 border border-white/15">
            <div className="flex items-center justify-between text-violet-200 text-xs">
              <span className="font-bold">Ingressos</span>
              <Ticket className="h-3.5 w-3.5 text-amber-300" />
            </div>
            <p className="text-base font-black text-white mt-1">
              {formatBRL(summary.eventTicketsCents || 0)}
            </p>
            <p className="text-[10px] text-violet-200/80 mt-0.5">
              {summary.paidAttendeesCount || 0} pagantes
            </p>
          </div>
        </div>
      </div>

      {/* Sugestões de Conteúdo e Monetização para o Criador */}
      <div id="creator-suggestions-anchor">
        <CreatorSuggestionsSection
          creatorId={userId}
          onOpenCreatePost={(initial) => {
            setCreatePostInitialData(initial || null)
            setCreatePostOpen(true)
          }}
          onOpenBundleDialog={() => setBundleDialogOpen(true)}
          onOpenTiersDialog={() => setTiersDialogOpen(true)}
          onOpenCouponDialog={() => {
            const el = document.getElementById('creator-goals-coupons-section')
            if (el) {
              el.scrollIntoView({ behavior: 'smooth' })
            }
          }}
          onNavigate={(path) => navigate(path)}
        />
      </div>

      {/* Metas Mensais e Cupons Promocionais */}
      <div id="creator-goals-coupons-section">
        <CreatorGoalsAndCouponsSection
          creatorId={userId}
          monthlyTotalCents={summary.totalRevenueCents}
        />
      </div>

      {/* Conquistas e Badges de Criador com Progresso */}
      <div className="rounded-3xl border border-border bg-card p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 font-bold">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-foreground flex items-center gap-2">
                Conquistas de Criador
                <Badge
                  variant="outline"
                  className="border-amber-200 text-amber-700 bg-amber-50 dark:bg-amber-950/20 font-bold"
                >
                  {badges.filter((b) => b.unlocked).length}/{badges.length} desbloqueados
                </Badge>
              </h3>
              <p className="text-xs text-muted-foreground">
                Acompanhe o progresso rumo aos próximos marcos oficiais da sua jornada
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-4">
          {badges.map((badge) => {
            const isUnlocked = badge.unlocked

            return (
              <div
                key={badge.key}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  isUnlocked
                    ? 'border-amber-300 bg-amber-50/40 text-foreground dark:border-amber-800/40 dark:bg-amber-950/20 shadow-2xs'
                    : 'border-border/80 bg-muted/20 opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xl select-none" role="img" aria-label={badge.title}>
                      {badge.icon}
                    </span>
                    {isUnlocked ? (
                      <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white font-bold text-[10px]">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Conquistado
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-muted-foreground/30 text-muted-foreground text-[10px] font-bold"
                      >
                        <Lock className="mr-1 h-2.5 w-2.5" /> Bloqueado
                      </Badge>
                    )}
                  </div>

                  <h4 className="mt-2 text-xs font-black text-foreground">{badge.title}</h4>
                  <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                    {badge.description}
                  </p>
                </div>

                <div className="mt-4 pt-2 border-t border-border/60 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-muted-foreground">Progresso:</span>
                    <span className="font-black text-foreground">
                      {badge.current} / {badge.target} {badge.unit}
                    </span>
                  </div>
                  <Progress value={badge.progressPercent} className="h-2" />
                  <div className="text-[10px] text-right font-bold text-muted-foreground">
                    {badge.progressPercent}%
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Painel de Apoiadores (Quem mais gorjetou, Top 3 e Total Acumulado) */}
      <div className="rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/50 via-white to-violet-50/20 p-5 shadow-xs dark:border-violet-900/60 dark:from-violet-950/20 dark:via-card dark:to-transparent">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#4d0cff]/10 text-[#4d0cff]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground">
                Painel de Apoiadores • Ranking de Gorjetas
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Membros que mais enviaram gorjetas para apoiar seu conteúdo
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="border-violet-200 text-[#4d0cff] font-bold">
              <Users className="mr-1 h-3.5 w-3.5" />
              {supporters.length} {supporters.length === 1 ? 'apoiador' : 'apoiadores'}
            </Badge>
            <Badge className="bg-[#4d0cff] text-white font-bold">
              Total Gorjetas: {formatBRL(summary.tipsCents)}
            </Badge>
          </div>
        </div>

        {supporters.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground space-y-1">
            <HandCoins className="mx-auto h-7 w-7 text-muted-foreground/60" />
            <p className="font-bold text-foreground">Nenhuma gorjeta recebida ainda</p>
            <p>
              Seus maiores apoiadores serão destacados aqui conforme você receber gorjetas nos
              posts.
            </p>
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            {/* Top 3 Destacados */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {supporters.slice(0, 3).map((sup, idx) => {
                const styles =
                  idx === 0
                    ? 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/20 dark:text-amber-200 shadow-xs'
                    : idx === 1
                      ? 'border-zinc-300 bg-zinc-50/80 text-zinc-900 dark:border-zinc-700/50 dark:bg-zinc-800/20 dark:text-zinc-200'
                      : 'border-amber-800/30 bg-amber-900/5 text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/10 dark:text-amber-300'

                return (
                  <div
                    key={sup.userId}
                    className={`relative flex items-center gap-3 rounded-2xl border p-3.5 transition ${styles}`}
                  >
                    <div className="relative shrink-0">
                      <ProfileAvatar
                        user={{
                          id: sup.userId,
                          name: sup.name,
                          username: '',
                          email: '',
                          avatar: sup.avatar,
                          created: '',
                          updated: '',
                        }}
                        size="md"
                      />
                      <span
                        className={`absolute -top-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black shadow-xs ${
                          idx === 0
                            ? 'bg-amber-500 text-white'
                            : idx === 1
                              ? 'bg-zinc-400 text-white'
                              : 'bg-amber-800 text-white'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-black leading-tight">{sup.name}</p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {sup.username ? `@${sup.username} • ` : ''}
                        {sup.tipsCount} {sup.tipsCount === 1 ? 'gorjeta' : 'gorjetas'}
                      </p>
                      <p className="mt-0.5 text-xs font-black text-[#4d0cff] dark:text-violet-400">
                        {formatBRL(sup.totalAmountCents)}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Demais apoiadores */}
            {supporters.length > 3 && (
              <div className="divide-y divide-border/60 border-t border-border/60 pt-2">
                {supporters.slice(3, 10).map((sup, idx) => (
                  <div key={sup.userId} className="flex items-center justify-between py-2 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 text-center text-[10px] font-bold text-muted-foreground">
                        #{idx + 4}
                      </span>
                      <ProfileAvatar
                        user={{
                          id: sup.userId,
                          name: sup.name,
                          username: '',
                          email: '',
                          avatar: sup.avatar,
                          created: '',
                          updated: '',
                        }}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-foreground">{sup.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {sup.tipsCount}{' '}
                          {sup.tipsCount === 1 ? 'gorjeta enviada' : 'gorjetas enviadas'}
                        </p>
                      </div>
                    </div>
                    <span className="font-black text-[#4d0cff]">
                      {formatBRL(sup.totalAmountCents)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Seção 1: Métricas dos Próprios Posts */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-foreground uppercase tracking-wide">
              Desempenho &amp; Métricas de Posts
            </h3>
            <p className="text-xs text-muted-foreground">
              Análise de atividade dos últimos 7 dias, post com melhor desempenho e ranking de
              engajamento
            </p>
          </div>
          <Badge variant="outline" className="text-xs font-bold">
            {summary.postStats?.totalPosts || 0} posts publicados
          </Badge>
        </div>

        {/* Cards principais de números com nova métrica de alcance recente */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {/* Alcance Recente (7 dias) - NOVA MÉTRICA */}
          <Card className="rounded-2xl border-violet-200/80 bg-violet-50/40 dark:border-violet-900/40 dark:bg-violet-950/20 shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-violet-700 dark:text-violet-300 uppercase">
                <span>Alcance (7d)</span>
                <TrendingUp className="h-4 w-4 text-violet-600" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-violet-900 dark:text-violet-100">
                {(summary.postStats?.recentReach || 0).toLocaleString('pt-BR')}
              </div>
              <p className="mt-1 text-[11px] text-violet-700/80 dark:text-violet-300/80 font-medium">
                Últimos 7 dias
              </p>
            </CardContent>
          </Card>

          {/* Visualizações acumuladas */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Total Views</span>
                <Eye className="h-4 w-4 text-[#4d0cff]" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {(summary.postStats?.totalViews || 0).toLocaleString('pt-BR')}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Alcance acumulado</p>
            </CardContent>
          </Card>

          {/* Curtidas recebidas */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Curtidas</span>
                <Heart className="h-4 w-4 text-rose-500 fill-rose-500/20" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {(summary.postStats?.totalLikes || 0).toLocaleString('pt-BR')}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Engajamento positivo</p>
            </CardContent>
          </Card>

          {/* Comentários */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Comentários</span>
                <MessageCircle className="h-4 w-4 text-blue-500" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {(summary.postStats?.totalComments || 0).toLocaleString('pt-BR')}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Interações no feed</p>
            </CardContent>
          </Card>

          {/* Taxa de Resposta / Interação - MÉTRICA COMPLEMENTAR */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Taxa Resposta</span>
                <Sparkles className="h-4 w-4 text-amber-500" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {summary.postStats?.commentReplyRate || 0}%
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Conversas / post</p>
            </CardContent>
          </Card>

          {/* Compartilhados */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Compartilhados</span>
                <Share2 className="h-4 w-4 text-emerald-500" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {(summary.postStats?.totalShares || 0).toLocaleString('pt-BR')}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Reposts e envios</p>
            </CardContent>
          </Card>
        </div>

        {/* Linha de Métricas Inéditas de Engajamento e Audiência */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Média de Engajamento por Post */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Engajamento / Post</span>
                <Sparkles className="h-4 w-4 text-amber-500" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {(summary.postStats?.averageInteractionsPerPost || 0).toLocaleString('pt-BR')}
                <span className="text-xs font-semibold text-muted-foreground ml-1">ações</span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {(summary.postStats?.totalPosts || 0) > 0
                  ? 'Média de curtidas e respostas por post'
                  : 'Aguardando primeiros posts do criador'}
              </p>
            </CardContent>
          </Card>

          {/* Frequência de Publicação por Semana */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Frequência Semanal</span>
                <TrendingUp className="h-4 w-4 text-indigo-500" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {summary.postStats?.weeklyPostFrequency || 0}
                <span className="text-xs font-semibold text-muted-foreground ml-1">posts/sem</span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {(summary.postStats?.totalPosts || 0) >= 3
                  ? 'Ritmo de publicação consistente'
                  : 'Conta inicial (recomendado: 2 a 4/sem)'}
              </p>
            </CardContent>
          </Card>

          {/* Horário de Maior Engajamento */}
          <Card className="rounded-2xl border-border bg-card shadow-xs">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
                <span>Pico de Engajamento</span>
                <Flame className="h-4 w-4 text-rose-500" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="text-2xl font-black text-foreground">
                {summary.postStats?.peakEngagementHourLabel || '19:00'}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {(summary.postStats?.totalPosts || 0) >= 2
                  ? 'Melhor taxa de resposta da sua audiência'
                  : 'Estimativa inicial baseada no feed geral'}
              </p>
            </CardContent>
          </Card>
        </div>
        {/* Gráfico de Barras CSS/SVG dos últimos 7 dias */}
        <Card className="rounded-2xl border-border bg-card shadow-xs p-5">
          <div className="flex items-center justify-between pb-4 border-b border-border">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#4d0cff]" />
              <div>
                <h4 className="text-sm font-black text-foreground">Atividade nos Últimos 7 Dias</h4>
                <p className="text-[11px] text-muted-foreground">
                  Curtidas e comentários registrados em publicações recentes
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-[#4d0cff]" /> Curtidas
              </span>
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-400" /> Comentários
              </span>
            </div>
          </div>

          {/* Container do gráfico em SVG/CSS */}
          <div className="pt-6">
            {(() => {
              const days = summary.postStats?.dailyActivity || []
              const maxVal = Math.max(
                5,
                ...days.map((d) => Math.max(d.likes, d.comments, d.totalActivity)),
              )

              return (
                <div className="space-y-2">
                  <div className="grid grid-cols-7 gap-2 sm:gap-4 h-36 items-end border-b border-border pb-2 px-1">
                    {days.map((day, idx) => {
                      const likesHeight = Math.max(
                        day.likes > 0 ? 8 : 4,
                        Math.round((day.likes / maxVal) * 100),
                      )
                      const commentsHeight = Math.max(
                        day.comments > 0 ? 8 : 4,
                        Math.round((day.comments / maxVal) * 100),
                      )
                      const hasData = day.likes > 0 || day.comments > 0 || day.posts > 0

                      return (
                        <div
                          key={idx}
                          className="group relative flex flex-col items-center justify-end h-full gap-1"
                        >
                          {/* Tooltip no hover */}
                          <div className="pointer-events-none absolute -top-12 z-20 hidden group-hover:flex flex-col items-center rounded-lg bg-zinc-900 px-2.5 py-1 text-[10px] text-white shadow-md">
                            <span className="font-bold">{day.dayLabel}</span>
                            <span>
                              {day.likes} curtidas • {day.comments} coments
                            </span>
                          </div>

                          <div className="flex items-end justify-center gap-1 w-full max-w-[36px] h-full">
                            {/* Barra de curtidas */}
                            <div
                              style={{ height: `${likesHeight}%` }}
                              className={`w-full rounded-t-md transition-all duration-300 ${
                                day.likes > 0
                                  ? 'bg-[#4d0cff] group-hover:bg-[#3d00dc]'
                                  : 'bg-muted/60'
                              }`}
                            />
                            {/* Barra de comentários */}
                            <div
                              style={{ height: `${commentsHeight}%` }}
                              className={`w-full rounded-t-md transition-all duration-300 ${
                                day.comments > 0
                                  ? 'bg-blue-400 group-hover:bg-blue-500'
                                  : 'bg-muted/40'
                              }`}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Rótulos dos dias abaixo */}
                  <div className="grid grid-cols-7 gap-2 sm:gap-4 px-1 pt-1">
                    {days.map((day, idx) => (
                      <div key={idx} className="text-center">
                        <span className="text-[10px] sm:text-xs font-bold text-muted-foreground block">
                          {day.dayLabel}
                        </span>
                        {day.posts > 0 && (
                          <span className="text-[9px] text-[#4d0cff] font-bold block">
                            {day.posts} {day.posts === 1 ? 'post' : 'posts'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })()}
          </div>
        </Card>

        {/* Destaque do Melhor Post & Top 3 Posts Comparativos */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Post Destaque (melhor desempenho) */}
          <Card className="rounded-2xl border-border bg-card shadow-xs p-5 lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <h4 className="text-xs font-black uppercase text-foreground tracking-wide">
                    Post em Destaque (Top 1)
                  </h4>
                </div>
                <Badge className="bg-amber-500 hover:bg-amber-500 text-white font-bold text-[10px] px-2 py-0">
                  Melhor Desempenho
                </Badge>
              </div>

              {summary.postStats?.topPost ? (
                <div className="pt-4 space-y-3">
                  <div className="flex gap-3 items-start">
                    {summary.postStats.topPost.image ? (
                      <img
                        src={
                          summary.postStats.topPost.image.startsWith('http')
                            ? summary.postStats.topPost.image
                            : `${import.meta.env.VITE_POCKETBASE_URL || ''}/api/files/posts/${summary.postStats.topPost.id}/${summary.postStats.topPost.image}`
                        }
                        alt={summary.postStats.topPost.title}
                        className="h-16 w-16 rounded-xl object-cover border border-border shrink-0 bg-muted"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-xl bg-violet-100 dark:bg-violet-950 flex items-center justify-center shrink-0 border border-violet-200 dark:border-violet-800">
                        <FileText className="h-7 w-7 text-[#4d0cff]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black text-foreground line-clamp-2 leading-snug">
                        {summary.postStats.topPost.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Publicado em{' '}
                        {new Date(summary.postStats.topPost.created).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                        })}
                        {summary.postStats.topPost.isPaid && (
                          <span className="ml-1.5 text-emerald-600 font-bold">
                            • Post Pago ({formatBRL(summary.postStats.topPost.priceCents || 0)})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Números do post destaque */}
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div className="rounded-xl bg-muted/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-rose-500">
                        <Heart className="h-3.5 w-3.5 fill-rose-500/20" />
                        <span>Curtidas</span>
                      </div>
                      <p className="mt-1 text-base font-black text-foreground">
                        {summary.postStats.topPost.likes}
                      </p>
                    </div>
                    <div className="rounded-xl bg-muted/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-blue-500">
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Comentários</span>
                      </div>
                      <p className="mt-1 text-base font-black text-foreground">
                        {summary.postStats.topPost.comments}
                      </p>
                    </div>
                    <div className="rounded-xl bg-muted/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-emerald-500">
                        <Eye className="h-3.5 w-3.5" />
                        <span>Views</span>
                      </div>
                      <p className="mt-1 text-base font-black text-foreground">
                        {summary.postStats.topPost.views}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Nenhum post publicado com métricas até o momento.
                </div>
              )}
            </div>
          </Card>

          {/* Top 3 posts por engajamento com mini-barras comparativas */}
          <Card className="rounded-2xl border-border bg-card shadow-xs p-5 lg:col-span-7">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-[#4d0cff]" />
                <h4 className="text-xs font-black uppercase text-foreground tracking-wide">
                  Top 3 Posts por Engajamento
                </h4>
              </div>
              <span className="text-[11px] font-bold text-muted-foreground">
                Comparativo de performance
              </span>
            </div>

            {!summary.postStats?.topThreePosts || summary.postStats.topThreePosts.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Nenhum post disponível para ranking.
              </div>
            ) : (
              <div className="divide-y divide-border pt-2 space-y-3">
                {(() => {
                  const maxEngagement = Math.max(
                    1,
                    summary.postStats.topThreePosts[0]?.totalInteractions || 1,
                  )
                  return summary.postStats.topThreePosts.map((post, idx) => {
                    const percent = Math.max(
                      8,
                      Math.round((post.totalInteractions / maxEngagement) * 100),
                    )
                    return (
                      <div key={post.id} className="pt-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                                idx === 0
                                  ? 'bg-amber-500 text-white'
                                  : idx === 1
                                    ? 'bg-zinc-300 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200'
                                    : 'bg-amber-800/20 text-amber-800 dark:text-amber-400'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span className="text-xs font-bold text-foreground truncate max-w-[260px] sm:max-w-xs">
                              {post.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground shrink-0 font-medium">
                            <span>❤️ {post.likes}</span>
                            <span>💬 {post.comments}</span>
                            <span className="font-bold text-foreground">
                              Score: {post.totalInteractions}
                            </span>
                          </div>
                        </div>

                        {/* Mini-barra comparativa */}
                        <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              idx === 0
                                ? 'bg-gradient-to-r from-[#4d0cff] to-violet-400'
                                : idx === 1
                                  ? 'bg-blue-500'
                                  : 'bg-emerald-500'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    )
                  })
                })()}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Seção 2: Desmembramento de Receita & Assinantes */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {/* Gorjetas */}{' '}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
              <span>Gorjetas</span>
              <Coins className="h-4 w-4 text-emerald-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-black text-foreground">{formatBRL(summary.tipsCents)}</div>
            <p className="mt-1 text-[11px] text-muted-foreground">Em posts ({summary.tipsCount})</p>
          </CardContent>
        </Card>
        {/* Doações Avulsas */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
              <span>Doações</span>
              <HeartHandshake className="h-4 w-4 text-rose-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-black text-foreground">
              {formatBRL(summary.donationsCents || 0)}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              No perfil ({summary.donationsCount || 0})
            </p>
          </CardContent>
        </Card>
        {/* Vendas de Posts */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
              <span>Posts Pagos</span>
              <FileText className="h-4 w-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-black text-foreground">
              {formatBRL(summary.postSalesCents)}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Desbloqueios unitários</p>
          </CardContent>
        </Card>
        {/* Vendas de Pacotes */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
              <span>Pacotes</span>
              <Package className="h-4 w-4 text-violet-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-black text-foreground">
              {formatBRL(summary.bundleSalesCents)}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Combos vendidos</p>
          </CardContent>
        </Card>
        {/* Assinantes Premium */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
              <span>Assinantes</span>
              <Crown className="h-4 w-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-black text-foreground">
              {summary.subscribersCount ?? summary.activeSubscribers}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Membros VIP Premium</p>
          </CardContent>
        </Card>
      </div>

      {/* Detalhamento de Planos e Assinantes por Tier */}
      {summary.tierStats && summary.tierStats.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-[#4d0cff]" />
              <div>
                <h3 className="text-sm font-black text-foreground">
                  Assinantes e Receita por Tier
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Desdobramento de assinaturas ativas por nível de apoio configurado
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className="text-xs font-bold text-[#4d0cff] border-[#4d0cff]/30"
            >
              Total: {formatBRL(summary.subscriptionsCents)}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {summary.tierStats.map((tier) => (
              <div
                key={tier.tierId}
                className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-foreground">{tier.tierName}</span>
                  <Badge variant="secondary" className="text-[10px] font-bold">
                    {tier.subscribersCount}{' '}
                    {tier.subscribersCount === 1 ? 'assinante' : 'assinantes'}
                  </Badge>
                </div>
                <div className="pt-1">
                  <p className="text-lg font-black text-emerald-600">
                    {formatBRL(tier.revenueCents)}
                    <span className="text-[10px] text-muted-foreground font-normal">/mês</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Seção 1: Métricas de Audiência */}
      <CreatorAudienceSection creatorId={userId} />

      {/* Seção 2: Programa de Afiliados do Criador */}
      <CreatorAffiliateSection creatorId={userId} isOwnProfile={isOwnProfile} />

      {/* Métricas de Apoiadores Únicos */}
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#4d0cff]/10 text-[#4d0cff]">
          <Users className="h-6 w-6" />
        </div>
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground">
            Apoiadores Únicos ({summary.totalSupporters})
          </p>
          <p className="text-sm font-bold text-foreground">
            Usuários que já adquiriram conteúdos seus ou enviaram gorjetas
          </p>
          <p className="text-xs text-muted-foreground">
            Comunidade engajada e disposta a apoiar sua criação no Ctlabs.
          </p>
        </div>
      </div>

      {/* Histórico detalhado: Lista de compras e gorjetas recebidas */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-[#4d0cff]" />
            <div>
              <h3 className="text-sm font-black text-foreground">
                Compradores &amp; Extrato de Conteúdos Pagos
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Lista de quem comprou seus posts pagos, pacotes ou enviou gorjetas
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-xs font-bold">
            {summary.transactions.length} registros
          </Badge>
        </div>

        {summary.transactions.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground space-y-1">
            <p className="font-bold text-foreground">Nenhuma compra ou gorjeta registrada ainda</p>
            <p>
              Publique um post pago ou pacote exclusivo para começar a receber apoio de outros
              membros.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border pt-2">
            {summary.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3 gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-foreground truncate max-w-[280px] sm:max-w-md">
                      {tx.description}
                    </span>
                    <Badge
                      variant="secondary"
                      className={
                        tx.type === 'tip'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px]'
                          : tx.type === 'post_sale'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-[10px]'
                            : 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300 text-[10px]'
                      }
                    >
                      {tx.type === 'tip'
                        ? 'Gorjeta'
                        : tx.type === 'post_sale'
                          ? 'Post Pago'
                          : 'Pacote'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Comprador: <span className="font-bold text-foreground">{tx.buyerName}</span> ·{' '}
                    {new Date(tx.created).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <span className="text-sm font-black text-emerald-600 shrink-0">
                  +{formatBRL(tx.amountCents)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Diálogos integrados para ações das sugestões do criador */}
      <CreatePostDialog
        open={createPostOpen}
        onOpenChange={setCreatePostOpen}
        initialData={createPostInitialData}
        onSuccess={() => {
          // Recarregar dados do criador
          if (userId) {
            getCreatorRevenueSummary(userId).then(setSummary).catch(console.error)
          }
        }}
      />

      <CreateBundleDialog
        open={bundleDialogOpen}
        onOpenChange={setBundleDialogOpen}
        onCreated={() => {
          if (userId) {
            getCreatorRevenueSummary(userId).then(setSummary).catch(console.error)
          }
        }}
      />

      {user && (
        <EditSubscriptionSettingsDialog
          user={user}
          open={tiersDialogOpen}
          onOpenChange={setTiersDialogOpen}
          onUpdated={() => {
            if (userId) {
              getCreatorRevenueSummary(userId).then(setSummary).catch(console.error)
            }
          }}
        />
      )}
    </div>
  )
}
