import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Users,
  CreditCard,
  TrendingUp,
  Download,
  Search,
  CheckCircle2,
  XCircle,
  Crown,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react'
import { Subscription } from '@/types'
import { formatBRL } from '@/lib/monetization'
import ProfileAvatar from '@/components/ProfileAvatar'

interface SubscribersReportTabProps {
  subscriptions: Subscription[]
  loading?: boolean
  periodLabel: string
  onRefresh?: () => void
}

export function exportSubscribersToCSV(options: {
  subscriptions: Subscription[]
  periodLabel: string
  filename?: string
}): void {
  const { subscriptions, periodLabel, filename = 'relatorio-assinantes-ctlabs' } = options
  const lines: string[] = []

  lines.push('"RELATÓRIO DE ASSINANTES - CTLABS SOCIAL (VALORES SIMULADOS)"')
  lines.push(`"Referência: ${periodLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push('"Aviso: Cobranças e assinaturas simuladas para fins de demonstração"')
  lines.push('')
  lines.push(
    '"ID","ASSINANTE","NOME","TIER / PLANO","VALOR MENSAL (R$)","STATUS","TIPO","DATA INICIO / CRIACAO","RENOVACAO"',
  )

  subscriptions.forEach((sub) => {
    const subscriberName =
      sub.expand?.user?.name || sub.expand?.user?.username || sub.user || 'Anônimo'
    const subscriberUser = sub.expand?.user?.username ? `@${sub.expand.user.username}` : ''
    const planName = sub.tier_name || sub.plan || 'Plano Padrão'
    const price = sub.price_cents ? (sub.price_cents / 100).toFixed(2).replace('.', ',') : '0,00'
    const status = sub.active ? 'Ativo' : 'Cancelado'
    const type = sub.is_lifetime ? 'Vitalício' : 'Mensal'
    const createdDate = sub.created ? new Date(sub.created).toLocaleDateString('pt-BR') : '-'
    const renewalDate = sub.renewal_date
      ? new Date(sub.renewal_date).toLocaleDateString('pt-BR')
      : '-'

    lines.push(
      `"${sub.id}","${subscriberUser}","${subscriberName}","${planName}","${price}","${status}","${type}","${createdDate}","${renewalDate}"`,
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

export const SubscribersReportTab: React.FC<SubscribersReportTabProps> = ({
  subscriptions,
  loading = false,
  periodLabel,
}) => {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cancelled'>('all')
  const [tierFilter, setTierFilter] = useState<string>('all')

  // Identificar tiers únicos existentes na lista
  const availableTiers = useMemo(() => {
    const tiers = new Set<string>()
    subscriptions.forEach((s) => {
      const name = s.tier_name || s.plan || 'Plano Padrão'
      tiers.add(name)
    })
    return Array.from(tiers)
  }, [subscriptions])

  // Filtragem
  const filteredSubscribers = useMemo(() => {
    return subscriptions.filter((sub) => {
      // Filtro de status
      if (statusFilter === 'active' && !sub.active) return false
      if (statusFilter === 'cancelled' && sub.active) return false

      // Filtro de tier
      const planName = sub.tier_name || sub.plan || 'Plano Padrão'
      if (tierFilter !== 'all' && planName !== tierFilter) return false

      // Busca por texto
      if (search.trim()) {
        const query = search.toLowerCase()
        const name = (sub.expand?.user?.name || '').toLowerCase()
        const username = (sub.expand?.user?.username || '').toLowerCase()
        const plan = planName.toLowerCase()
        if (!name.includes(query) && !username.includes(query) && !plan.includes(query)) {
          return false
        }
      }

      return true
    })
  }, [subscriptions, statusFilter, tierFilter, search])

  // Cálculos Consolidados
  const totalSubscribersCount = subscriptions.length
  const activeSubscribers = subscriptions.filter((s) => s.active)
  const cancelledSubscribers = subscriptions.filter((s) => !s.active)

  // MRR Simulado Total (Receita Mensal Recorrente considerando assinaturas ativas)
  const simulatedMRRCents = activeSubscribers.reduce((acc, s) => {
    // Se for vitalício, não contabiliza no MRR mensal estrito ou pondera
    if (s.is_lifetime) return acc
    return acc + (s.price_cents || 0)
  }, 0)

  // Receita e contagem por Tier
  const tierBreakdown = useMemo(() => {
    const map: Record<
      string,
      { count: number; activeCount: number; mrrCents: number; priceCents: number }
    > = {}

    subscriptions.forEach((sub) => {
      const name = sub.tier_name || sub.plan || 'Plano Padrão'
      if (!map[name]) {
        map[name] = { count: 0, activeCount: 0, mrrCents: 0, priceCents: sub.price_cents || 0 }
      }
      map[name].count += 1
      if (sub.active) {
        map[name].activeCount += 1
        if (!sub.is_lifetime) {
          map[name].mrrCents += sub.price_cents || 0
        }
      }
    })

    return Object.entries(map).map(([tierName, data]) => ({
      tierName,
      ...data,
    }))
  }, [subscriptions])

  const handleExport = () => {
    exportSubscribersToCSV({
      subscriptions: filteredSubscribers,
      periodLabel,
    })
  }

  return (
    <div className="space-y-6">
      {/* Banner de Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-purple-500/10 p-5 rounded-2xl border border-amber-200">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-black text-zinc-900 flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              Relatório de Assinantes & MRR
            </h3>
            <Badge
              variant="outline"
              className="border-amber-300 text-amber-700 bg-amber-50 text-[11px]"
            >
              Receita Recorrente Simulada
            </Badge>
          </div>
          <p className="text-xs text-zinc-600 mt-1 max-w-2xl">
            Acompanhe a sua base de membros ativos e cancelados, o MRR simulado mensal e a
            distribuição de receita recorrente por tier. Cobranças fictícias para demonstração.
          </p>
        </div>

        <Button
          onClick={handleExport}
          variant="outline"
          size="sm"
          className="gap-2 text-xs shrink-0 bg-white shadow-2xs hover:bg-zinc-50"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar Assinantes (CSV)
        </Button>
      </div>

      {/* Cartões de Indicadores Rápidos */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-xs text-zinc-500 font-semibold block">MRR Simulado (Mensal)</span>
            <p className="text-2xl font-black text-emerald-600 mt-1">
              {formatBRL(simulatedMRRCents)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Receita recorrente das ativas</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-xs text-zinc-500 font-semibold block">Assinantes Ativos</span>
            <p className="text-2xl font-black text-zinc-900 mt-1">
              {activeSubscribers.length.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
              {totalSubscribersCount > 0
                ? `${((activeSubscribers.length / totalSubscribersCount) * 100).toFixed(0)}% da base total`
                : 'Nenhum membro ainda'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-xs text-zinc-500 font-semibold block">Cancelados / Inativos</span>
            <p className="text-2xl font-black text-rose-600 mt-1">
              {cancelledSubscribers.length.toLocaleString('pt-BR')}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Churn histórico simulado</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4">
            <span className="text-xs text-zinc-500 font-semibold block">
              Planos / Tiers Oferecidos
            </span>
            <p className="text-2xl font-black text-purple-600 mt-1">{availableTiers.length || 1}</p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Níveis de assinatura ativos</p>
          </CardContent>
        </Card>
      </div>

      {/* Distribuição por Tier */}
      {tierBreakdown.length > 0 && (
        <Card className="border-zinc-200 shadow-2xs">
          <CardHeader className="pb-3 border-b border-zinc-100">
            <CardTitle className="text-sm font-black text-zinc-800 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-500" />
                Receita Recorrente & Contagem por Tier
              </span>
              <span className="text-xs font-normal text-zinc-500">Período: {periodLabel}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {tierBreakdown.map((tb) => (
                <div
                  key={tb.tierName}
                  className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2 hover:border-amber-300 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-zinc-900 truncate">{tb.tierName}</span>
                    <Badge variant="secondary" className="text-[10px] font-bold">
                      {tb.activeCount} ativos
                    </Badge>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <span className="text-xs text-zinc-500">MRR do Tier:</span>
                    <span className="text-sm font-black text-emerald-600">
                      {formatBRL(tb.mrrCents)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-[11px] text-zinc-400">
                    <span>Preço individual:</span>
                    <span>{formatBRL(tb.priceCents)}/mês</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lista de Assinantes com Filtros */}
      <Card className="border-zinc-200 shadow-2xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-zinc-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-sm font-black text-zinc-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#4d0cff]" />
              Lista de Assinantes ({filteredSubscribers.length})
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filtro de Status */}
              <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 rounded-md transition ${statusFilter === 'all' ? 'bg-white shadow-2xs font-bold text-zinc-900' : 'text-zinc-500 hover:text-zinc-800'}`}
                >
                  Todos ({subscriptions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('active')}
                  className={`px-2.5 py-1 rounded-md transition ${statusFilter === 'active' ? 'bg-white shadow-2xs font-bold text-emerald-600' : 'text-zinc-500 hover:text-zinc-800'}`}
                >
                  Ativos ({activeSubscribers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('cancelled')}
                  className={`px-2.5 py-1 rounded-md transition ${statusFilter === 'cancelled' ? 'bg-white shadow-2xs font-bold text-rose-600' : 'text-zinc-500 hover:text-zinc-800'}`}
                >
                  Cancelados ({cancelledSubscribers.length})
                </button>
              </div>

              {/* Busca */}
              <div className="relative w-44">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar membro..."
                  className="pl-8 h-8 text-xs bg-white"
                />
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Carregando dados dos assinantes...
            </div>
          ) : filteredSubscribers.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Users className="w-8 h-8 text-zinc-300 mx-auto" />
              <p className="text-xs font-bold text-zinc-700">Nenhum assinante encontrado</p>
              <p className="text-[11px] text-zinc-400 max-w-xs mx-auto">
                Não há membros correspondentes aos filtros aplicados para este período.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-4">Membro</th>
                    <th className="py-2.5 px-3">Tier / Plano</th>
                    <th className="py-2.5 px-3">Valor</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Tipo</th>
                    <th className="py-2.5 px-3">Início</th>
                    <th className="py-2.5 px-4 text-right">Renovação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700">
                  {filteredSubscribers.map((sub) => {
                    const userObj = sub.expand?.user
                    const name = userObj?.name || userObj?.username || 'Assinante'
                    const username = userObj?.username ? `@${userObj.username}` : ''
                    const tier = sub.tier_name || sub.plan || 'Plano Padrão'
                    const price = sub.price_cents || 1990
                    const createdDate = sub.created
                      ? new Date(sub.created).toLocaleDateString('pt-BR')
                      : '-'
                    const renewalDate = sub.renewal_date
                      ? new Date(sub.renewal_date).toLocaleDateString('pt-BR')
                      : '-'

                    return (
                      <tr key={sub.id} className="hover:bg-zinc-50/70 transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <ProfileAvatar
                              user={
                                userObj || {
                                  id: sub.user || sub.id,
                                  email: '',
                                  name,
                                  username: userObj?.username || sub.user,
                                }
                              }
                              className="w-7 h-7 text-[10px]"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-zinc-900 truncate">{name}</p>
                              {username && (
                                <p className="text-[11px] text-zinc-400 truncate">{username}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant="outline" className="font-bold text-[10px] bg-zinc-50">
                            {tier}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 font-bold text-zinc-900">
                          {formatBRL(price)}
                          <span className="text-[10px] font-normal text-zinc-400">/mês</span>
                        </td>
                        <td className="py-3 px-3">
                          {sub.active ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3" />
                              Ativo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                              <XCircle className="w-3 h-3" />
                              Cancelado
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-[11px] text-zinc-500">
                            {sub.is_lifetime ? 'Vitalício' : 'Recorrente'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-zinc-500 text-[11px]">{createdDate}</td>
                        <td className="py-3 px-4 text-right text-zinc-500 text-[11px]">
                          {sub.is_lifetime ? 'Vitalício' : renewalDate}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default SubscribersReportTab
