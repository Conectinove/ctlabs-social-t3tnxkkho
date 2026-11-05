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
  Percent,
  BarChart3,
  ShieldCheck,
  Calendar,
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
    // Membros gratuitos são aqueles no grupo que não possuem registro de pagamento (ex.: dono, convidados ou membros anteriores)
    const freeMembersCount = Math.max(0, totalMembers - payingMembersCount)
    const totalRevenueCents = payments.reduce((acc, p) => acc + (p.amount_cents || 0), 0)
    const avgRevenuePerPayerCents =
      payingMembersCount > 0 ? Math.round(totalRevenueCents / payingMembersCount) : 0

    // Taxa de conversão: proporção de pagantes sobre total de membros
    const conversionRate =
      totalMembers > 0 ? Math.min(100, Math.round((payingMembersCount / totalMembers) * 100)) : 0

    // Agrupamento temporal para gráfico (últimos 7 dias)
    const dayBuckets: { dateLabel: string; dayKey: string; amountCents: number; count: number }[] =
      []
    const today = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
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

    return {
      totalMembers,
      payingMembersCount,
      freeMembersCount,
      totalRevenueCents,
      avgRevenuePerPayerCents,
      conversionRate,
      dayBuckets,
      maxDayAmount,
    }
  }, [group, payments])

  if (!group) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <Receipt className="h-5 w-5 text-[#4d0cff]" />
            Métricas &amp; Pagantes • {group.name}
          </DialogTitle>
          <DialogDescription>
            Painel exclusivo do dono com métricas de conversão e receita de membros pagantes.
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
            <div className="rounded-2xl border border-border bg-gradient-to-br from-[#4d0cff]/10 to-violet-500/10 p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <DollarSign className="h-3 w-3 text-[#4d0cff]" /> Receita Total
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground truncate">
                {formatBRL(metrics.totalRevenueCents)}
              </h4>
              <p className="text-[10px] text-muted-foreground">Acumulado</p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <Users2 className="h-3 w-3 text-[#4d0cff]" /> Pagantes vs Grátis
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground">
                <span className="text-[#4d0cff]">{metrics.payingMembersCount}</span>
                <span className="text-muted-foreground text-xs font-normal"> / </span>
                <span className="text-zinc-500">{metrics.freeMembersCount}</span>
              </h4>
              <p className="text-[10px] text-muted-foreground">
                {metrics.totalMembers} membros no total
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <TrendingUp className="h-3 w-3 text-emerald-600" /> Média / Pagante
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground truncate">
                {formatBRL(metrics.avgRevenuePerPayerCents)}
              </h4>
              <p className="text-[10px] text-muted-foreground">Ticket médio</p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                <Percent className="h-3 w-3 text-violet-600" /> Conversão
              </p>
              <h4 className="mt-1 text-base sm:text-lg font-black text-foreground">
                {metrics.conversionRate}%
              </h4>
              <p className="text-[10px] text-muted-foreground">Pagantes / total</p>
            </div>
          </div>
        )}

        {/* Gráfico de Receita ao longo do tempo (últimos 7 dias em SVG/CSS) */}
        {metrics && (
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-1.5 text-xs font-black text-foreground">
                <BarChart3 className="h-4 w-4 text-[#4d0cff]" />
                Receita Recente (Últimos 7 dias)
              </div>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Histórico diário
              </span>
            </div>

            <div className="pt-4">
              <div className="flex h-28 items-end gap-2 sm:gap-3 px-1">
                {metrics.dayBuckets.map((bucket) => {
                  const heightPercent =
                    bucket.amountCents > 0
                      ? Math.max(12, Math.round((bucket.amountCents / metrics.maxDayAmount) * 100))
                      : 4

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

        {/* Lista de Membros Pagantes */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wide text-foreground">
              Extrato de Pagantes ({payments.length})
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
                Quando novos membros pagarem a taxa de entrada, eles aparecerão com data e valor.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-2xl border border-border bg-card px-3">
              {payments.map((p) => {
                const u = p.expand?.user
                return (
                  <div key={p.id} className="flex items-center justify-between py-2.5 gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProfileAvatar user={u} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">
                          {u?.name || 'Membro'}
                        </p>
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
                        Acesso Liberado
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
