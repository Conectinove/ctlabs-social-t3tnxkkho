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
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { getCreatorRevenueSummary, CreatorRevenueSummary } from '@/services/creator'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface CreatorDashboardProps {
  userId: string
  isOwnProfile?: boolean
}

export default function CreatorDashboard({ userId, isOwnProfile = false }: CreatorDashboardProps) {
  const [summary, setSummary] = useState<CreatorRevenueSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (userId) {
      setLoading(true)
      getCreatorRevenueSummary(userId)
        .then(setSummary)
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
              Receita Total Acumulada (Simulada)
            </p>
            <h2 className="mt-1 text-3xl sm:text-4xl font-black tracking-tight">
              {formatBRL(summary.totalRevenueCents)}
            </h2>
            <p className="mt-1.5 text-xs text-violet-200/90">
              Somatório de gorjetas, desbloqueios de posts pagos e pacotes do seu catálogo.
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
      </div>

      {/* Seção 1: Métricas dos Próprios Posts */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-foreground uppercase tracking-wide">
            Desempenho dos Meus Posts
          </h3>
          <Badge variant="outline" className="text-xs font-bold">
            {summary.postStats?.totalPosts || 0} posts publicados
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {/* Visualizações estimadas */}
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

          {/* Compartilhamentos */}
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
      </div>

      {/* Seção 2: Desmembramento de Receita & Assinantes */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* Gorjetas */}
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase">
              <span>Gorjetas</span>
              <Coins className="h-4 w-4 text-emerald-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-black text-foreground">{formatBRL(summary.tipsCents)}</div>
            <p className="mt-1 text-[11px] text-muted-foreground">Doações diretas</p>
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
    </div>
  )
}
