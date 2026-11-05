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
  Lock,
} from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { getCreatorRevenueSummary, CreatorRevenueSummary } from '@/services/creator'
import { Button } from '@/components/ui/button'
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
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-amber-500/10 p-4 text-xs text-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-bold">Painel de Monetização Demonstrativo (Simulado)</p>
          <p className="text-muted-foreground">
            Todas as métricas, vendas de posts exclusivos, pacotes e gorjetas nesta tela são geradas
            dentro da plataforma do Ctlabs Social sem cobrança bancária real.
          </p>
        </div>
      </div>

      {/* Grid de Cards de Receita */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* Total Geral */}
        <Card className="rounded-2xl border-border bg-card">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase">
              <span>Receita Total</span>
              <TrendingUp className="h-4 w-4 text-[#4d0cff]" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-black text-foreground">
              {formatBRL(summary.totalRevenueCents)}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Ganhos acumulados</p>
          </CardContent>
        </Card>

        {/* Gorjetas */}
        <Card className="rounded-2xl border-border bg-card">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase">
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
        <Card className="rounded-2xl border-border bg-card">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase">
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
        <Card className="rounded-2xl border-border bg-card">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase">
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
      </div>

      {/* Métricas secundárias: Apoiadores e Assinantes */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#4d0cff]/10 text-[#4d0cff]">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-muted-foreground">Apoiadores Únicos</p>
            <p className="text-2xl font-black text-foreground">{summary.totalSupporters}</p>
            <p className="text-xs text-muted-foreground">
              Pessoas que já compraram ou enviaram gorjeta
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-500/10 text-amber-500">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Assinantes Estimados
            </p>
            <p className="text-2xl font-black text-foreground">{summary.activeSubscribers}</p>
            <p className="text-xs text-muted-foreground">Membros VIP com recorrência simulada</p>
          </div>
        </div>
      </div>

      {/* Histórico detalhado de vendas do criador */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-[#4d0cff]" />
            <h3 className="text-sm font-bold text-foreground">Extrato de Vendas &amp; Gorjetas</h3>
          </div>
          <Badge variant="outline" className="text-xs">
            {summary.transactions.length} transações
          </Badge>
        </div>

        {summary.transactions.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            Você ainda não recebeu gorjetas nem vendeu posts/pacotes.
          </div>
        ) : (
          <div className="divide-y divide-border pt-2">
            {summary.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">{tx.description}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {tx.type === 'tip'
                        ? 'Gorjeta'
                        : tx.type === 'post_sale'
                          ? 'Post Pago'
                          : 'Pacote'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Comprador: <span className="font-semibold text-foreground">{tx.buyerName}</span>{' '}
                    ·{' '}
                    {new Date(tx.created).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <span className="text-sm font-black text-emerald-600">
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
