import { useState, useEffect, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Group, GroupPayment } from '@/types'
import { getGroupPayments } from '@/services/groups'
import { formatBRL } from '@/lib/monetization'
import {
  DollarSign,
  Loader2,
  Receipt,
  Users2,
  TrendingUp,
  TrendingDown,
  Percent,
  BarChart3,
  ShieldCheck,
  Calendar,
  Award,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react'

interface GroupPaymentsDialogProps {
  group: Group | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function GroupPaymentsDialog({
  group,
  open,
  onOpenChange,
}: GroupPaymentsDialogProps) {
  const [payments, setPayments] = useState<GroupPayment[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !group) return
    setLoading(true)
    getGroupPayments(group.id)
      .then((data) => setPayments(data as GroupPayment[]))
      .catch((err) => console.error('Erro ao carregar pagamentos do grupo:', err))
      .finally(() => setLoading(false))
  }, [open, group])

  const metrics = useMemo(() => {
    if (!group) return null

    const totalMembers = Array.isArray(group.members) ? group.members.length : 0
    const payingUserIds = new Set(payments.map((p) => p.user))
    const payingMembersCount = payingUserIds.size
    const freeMembersCount = Math.max(0, totalMembers - payingMembersCount)
    const totalRevenueCents = payments.reduce((acc, p) => acc + (p.amount_cents || 0), 0)
    const avgRevenuePerPayerCents =
      payingMembersCount > 0 ? Math.round(totalRevenueCents / payingMembersCount) : 0

    // Taxa de conversão: proporção de pagantes sobre total de membros
    const conversionRate =
      totalMembers > 0 ? Math.min(100, Math.round((payingMembersCount / totalMembers) * 100)) : 0

    // Maior pagamento individual
    let maxPaymentCents = 0
    let maxPaymentUser: GroupPayment | null = null
    payments.forEach((p) => {
      const amt = p.amount_cents || 0
      if (amt > maxPaymentCents) {
        maxPaymentCents = amt
        maxPaymentUser = p
      }
    })

    // Períodos de 30 dias:
    // Atual: [hoje - 30 dias até hoje]
    // Anterior: [hoje - 60 dias até hoje - 30 dias]
    const now = new Date()
    const thirtyDaysAgo = new Date(now)
    thirtyDaysAgo.setDate(now.getDate() - 30)
    const sixtyDaysAgo = new Date(now)
    sixtyDaysAgo.setDate(now.getDate() - 60)

    let revenueLast30DaysCents = 0
    let revenuePrevious30DaysCents = 0
    let payersLast30Days = 0

    payments.forEach((p) => {
      if (!p.created) return
      const pDate = new Date(p.created)
      const amt = p.amount_cents || 0
      if (pDate >= thirtyDaysAgo && pDate <= now) {
        revenueLast30DaysCents += amt
        payersLast30Days += 1
      } else if (pDate >= sixtyDaysAgo && pDate < thirtyDaysAgo) {
        revenuePrevious30DaysCents += amt
      }
    })

    // Crescimento % em relação ao período anterior
    let growthRatePercent: number | null = null
    if (revenuePrevious30DaysCents > 0) {
      growthRatePercent = Math.round(
        ((revenueLast30DaysCents - revenuePrevious30DaysCents) / revenuePrevious30DaysCents) * 100,
      )
    } else if (revenueLast30DaysCents > 0) {
      growthRatePercent = 100
    } else {
      growthRatePercent = 0
    }

    // Agrupamento temporal para gráfico (últimos 7 dias de receita)
    const dayBuckets: { dateLabel: string; dayKey: string; amountCents: number; count: number }[] =
      []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(now.getDate() - i)
      const dayKey = d.toISOString().split('T')[0]
      const dateLabel = d.toLocaleDateString('pt-BR', { weekday: 'narrow', day: 'numeric' })
      dayBuckets.push({ dateLabel, dayKey, amountCents: 0, count: 0 })
    }

    payments.forEach((p) => {
      if (!p.created) return
      const pDay = p.created.split('T')[0]
      const bucket = dayBuckets.find((b) => b.dayKey === pDay)
      if (bucket) {
        bucket.amountCents += p.amount_cents || 0
        bucket.count += 1
      }
    })
    const maxDayAmount = Math.max(...dayBuckets.map((b) => b.amountCents), 1)

    // Gráfico de linha/área do número acumulado de assinantes pagantes ao longo do tempo (últimos 14 dias)
    // Ordenamos pagamentos por data de criação para calcular evolução cumulativa
    const sortedPayments = [...payments].sort((a, b) => {
      const tA = new Date(a.created || '').getTime()
      const tB = new Date(b.created || '').getTime()
      return tA - tB
    })

    const subscriberTimeline: { dateLabel: string; dayKey: string; subscribers: number }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(now.getDate() - i)
      const dayKey = d.toISOString().split('T')[0]
      const endOfDay = new Date(d)
      endOfDay.setHours(23, 59, 59, 999)

      // Quantos assinantes únicos pagaram até essa data
      const uniqueSubscribersUntilNow = new Set(
        sortedPayments
          .filter((p) => p.created && new Date(p.created) <= endOfDay)
          .map((p) => p.user),
      ).size

      subscriberTimeline.push({
        dateLabel: d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        dayKey,
        subscribers: uniqueSubscribersUntilNow,
      })
    }
    const maxSubscribers = Math.max(...subscriberTimeline.map((s) => s.subscribers), 1)

    // Pagamentos mais recentes ordenados descrescente
    const recentPayments = [...payments].sort((a, b) => {
      const tA = new Date(a.created || '').getTime()
      const tB = new Date(b.created || '').getTime()
      return tB - tA
    })

    return {
      totalMembers,
      payingMembersCount,
      freeMembersCount,
      totalRevenueCents,
      avgRevenuePerPayerCents,
      conversionRate,
      maxPaymentCents,
      maxPaymentUser,
      revenueLast30DaysCents,
      revenuePrevious30DaysCents,
      growthRatePercent,
      payersLast30Days,
      dayBuckets,
      maxDayAmount,
      subscriberTimeline,
      maxSubscribers,
      recentPayments,
    }
  }, [group, payments])

  if (!group) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[620px] max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <Receipt className="h-5 w-5 text-[#4d0cff]" />
            Métricas &amp; Pagantes • {group.name}
          </DialogTitle>
          <DialogDescription>
            Painel exclusivo do dono com métricas financeiras completas, evolução e extrato de
            pagantes.
          </DialogDescription>
        </DialogHeader>

        {/* Banner de cobrança simulada */}
        <div className="flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/20 dark:text-amber-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Cobrança simulada • Valores fictícios demonstrativos do modelo de grupo pago.</span>
        </div>

        {/* Métricas principais em Grid */}
        {metrics && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {/* Receita Total */}
            <div className="rounded-2xl border border-border bg-gradient-to-br from-[#4d0cff]/10 to-violet-500/10 p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <DollarSign className="h-3 w-3 text-[#4d0cff]" /> Receita Total
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground truncate">
                {formatBRL(metrics.totalRevenueCents)}
              </h4>
              <p className="text-[10px] text-muted-foreground">Acumulado</p>
            </div>

            {/* Receita Últimos 30 Dias + Crescimento */}
            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3 text-[#4d0cff]" /> Últimos 30 dias
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground truncate">
                {formatBRL(metrics.revenueLast30DaysCents)}
              </h4>
              <div className="mt-0.5 flex items-center gap-1">
                {metrics.growthRatePercent >= 0 ? (
                  <span className="flex items-center text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    <ArrowUpRight className="h-3 w-3" />+{metrics.growthRatePercent}%
                  </span>
                ) : (
                  <span className="flex items-center text-[10px] font-bold text-rose-600 dark:text-rose-400">
                    <ArrowDownRight className="h-3 w-3" />
                    {metrics.growthRatePercent}%
                  </span>
                )}
                <span className="text-[9px] text-muted-foreground">vs anterior</span>
              </div>
            </div>

            {/* Maior Pagamento */}
            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <Award className="h-3 w-3 text-amber-500" /> Maior Pagamento
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground truncate">
                {formatBRL(metrics.maxPaymentCents)}
              </h4>
              <p className="text-[10px] text-muted-foreground truncate">
                {metrics.maxPaymentUser?.expand?.user?.name || 'Nenhum ainda'}
              </p>
            </div>

            {/* Taxa de Conversão */}
            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <Percent className="h-3 w-3 text-violet-600" /> Conversão
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground">
                {metrics.conversionRate}%
              </h4>
              <p className="text-[10px] text-muted-foreground">
                {metrics.payingMembersCount} de {metrics.totalMembers}
              </p>
            </div>
          </div>
        )}

        {/* Métricas secundárias: Pagantes vs Grátis e Ticket Médio */}
        {metrics && (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-2.5 px-3">
              <div className="flex items-center gap-2">
                <Users2 className="h-4 w-4 text-[#4d0cff]" />
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground">
                    Pagantes vs Gratuitos
                  </p>
                  <p className="text-xs font-black text-foreground">
                    <span className="text-[#4d0cff]">{metrics.payingMembersCount} pagantes</span>
                    <span className="text-muted-foreground"> • </span>
                    <span>{metrics.freeMembersCount} gratuitos</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-2.5 px-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground">
                    Ticket Médio por Pagante
                  </p>
                  <p className="text-xs font-black text-foreground">
                    {formatBRL(metrics.avgRevenuePerPayerCents)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Gráfico 1: Evolução do Número de Assinantes / Pagantes ao longo do tempo (SVG Linha/Área) */}
        {metrics && (
          <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-1.5 text-xs font-black text-foreground">
                <Activity className="h-4 w-4 text-[#4d0cff]" />
                Evolução de Assinantes Ativos (Últimos 14 dias)
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-bold border-violet-300 text-violet-700 dark:text-violet-300"
              >
                {metrics.payingMembersCount} ativos
              </Badge>
            </div>

            {/* SVG Área/Linha */}
            <div className="pt-2">
              {(() => {
                const data = metrics.subscriberTimeline
                const width = 500
                const height = 120
                const paddingLeft = 30
                const paddingRight = 15
                const paddingTop = 15
                const paddingBottom = 25
                const graphWidth = width - paddingLeft - paddingRight
                const graphHeight = height - paddingTop - paddingBottom
                const maxVal = Math.max(metrics.maxSubscribers, 3)

                const points = data.map((d, index) => {
                  const x = paddingLeft + (index / (data.length - 1)) * graphWidth
                  const y = height - paddingBottom - (d.subscribers / maxVal) * graphHeight
                  return { x, y, ...d }
                })

                const pathD = points.reduce(
                  (acc, p, idx) => (idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
                  '',
                )

                const areaD = `${pathD} L ${points[points.length - 1].x} ${
                  height - paddingBottom
                } L ${points[0].x} ${height - paddingBottom} Z`

                return (
                  <div className="w-full overflow-x-auto">
                    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 select-none">
                      <defs>
                        <linearGradient id="subscriberGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#4d0cff" stopOpacity="0.35" />
                          <stop offset="100%" stopColor="#4d0cff" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>

                      {/* Linhas de grid horizontal */}
                      {[0, 0.5, 1].map((pct, idx) => {
                        const y = height - paddingBottom - pct * graphHeight
                        const val = Math.round(pct * maxVal)
                        return (
                          <g key={idx}>
                            <line
                              x1={paddingLeft}
                              y1={y}
                              x2={width - paddingRight}
                              y2={y}
                              stroke="currentColor"
                              strokeDasharray="2 3"
                              className="text-border opacity-60"
                            />
                            <text
                              x={paddingLeft - 6}
                              y={y + 3}
                              textAnchor="end"
                              className="text-[9px] fill-muted-foreground font-mono"
                            >
                              {val}
                            </text>
                          </g>
                        )
                      })}

                      {/* Área preenchida */}
                      <path d={areaD} fill="url(#subscriberGrad)" />

                      {/* Linha principal */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#4d0cff"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {/* Pontos */}
                      {points.map((p, idx) => (
                        <circle
                          key={idx}
                          cx={p.x}
                          cy={p.y}
                          r="3"
                          fill="#ffffff"
                          stroke="#4d0cff"
                          strokeWidth="2"
                        />
                      ))}

                      {/* Rótulos do eixo X (primeiro, meio e último) */}
                      <text
                        x={points[0].x}
                        y={height - 8}
                        textAnchor="start"
                        className="text-[9px] fill-muted-foreground font-semibold"
                      >
                        {points[0].dateLabel}
                      </text>
                      <text
                        x={points[Math.floor(points.length / 2)].x}
                        y={height - 8}
                        textAnchor="middle"
                        className="text-[9px] fill-muted-foreground font-semibold"
                      >
                        {points[Math.floor(points.length / 2)].dateLabel}
                      </text>
                      <text
                        x={points[points.length - 1].x}
                        y={height - 8}
                        textAnchor="end"
                        className="text-[9px] fill-muted-foreground font-semibold"
                      >
                        {points[points.length - 1].dateLabel}
                      </text>
                    </svg>
                  </div>
                )
              })()}
            </div>
          </div>
        )}

        {/* Gráfico 2: Receita Recente (Barras nos últimos 7 dias) */}
        {metrics && (
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-1.5 text-xs font-black text-foreground">
                <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
                Receita Recente por Dia (Últimos 7 dias)
              </div>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Histórico diário
              </span>
            </div>

            <div className="pt-4">
              <div className="flex h-24 items-end gap-2 sm:gap-3 px-1">
                {metrics.dayBuckets.map((bucket) => {
                  const heightPercent =
                    bucket.amountCents > 0
                      ? Math.max(14, Math.round((bucket.amountCents / metrics.maxDayAmount) * 100))
                      : 6

                  return (
                    <div
                      key={bucket.dayKey}
                      className="group relative flex flex-1 flex-col items-center justify-end h-full"
                    >
                      {/* Tooltip no hover */}
                      <div className="pointer-events-none absolute -top-8 hidden rounded-md bg-zinc-900 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs group-hover:block whitespace-nowrap z-10">
                        {formatBRL(bucket.amountCents)} ({bucket.count})
                      </div>

                      {/* Barra */}
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-md transition-all ${
                          bucket.amountCents > 0
                            ? 'bg-gradient-to-t from-[#4d0cff] to-violet-400 group-hover:brightness-110'
                            : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}
                      />

                      {/* Label do dia */}
                      <span className="mt-1 text-[9px] font-bold text-muted-foreground truncate">
                        {bucket.dateLabel}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Lista de Membros Pagantes com Extrato Detalhado */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wide text-foreground">
              Pagamentos Recentes ({payments.length})
            </h4>
            {group.price_cents ? (
              <Badge variant="outline" className="text-[10px]">
                Preço do grupo: {formatBRL(group.price_cents)}
              </Badge>
            ) : null}
          </div>

          {loading ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
              <p className="mt-2 text-xs text-muted-foreground">Carregando pagantes...</p>
            </div>
          ) : payments.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground space-y-1 rounded-2xl border border-dashed border-border p-4">
              <DollarSign className="mx-auto h-7 w-7 text-muted-foreground/60" />
              <p className="font-bold text-foreground">Nenhum pagamento registrado ainda</p>
              <p>
                Quando novos membros pagarem a taxa de entrada, eles aparecerão com data, valor e
                identificação.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-2xl border border-border bg-card px-3 max-h-64 overflow-y-auto">
              {metrics?.recentPayments.map((p) => {
                const u = p.expand?.user
                const isTop =
                  metrics.maxPaymentCents > 0 && p.amount_cents === metrics.maxPaymentCents
                return (
                  <div key={p.id} className="flex items-center justify-between py-2.5 gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProfileAvatar user={u} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold text-foreground truncate">
                            {u?.name || 'Membro'}
                          </p>
                          {isTop && (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[9px] font-bold px-1.5 py-0 h-3.5">
                              ⭐ Maior pagamento
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {u?.username ? `@${u.username}` : ''} •{' '}
                          {new Date(p.created).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                        +{formatBRL(p.amount_cents)}
                      </span>
                      <span className="block text-[9px] text-muted-foreground">
                        Acesso Concedido
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
