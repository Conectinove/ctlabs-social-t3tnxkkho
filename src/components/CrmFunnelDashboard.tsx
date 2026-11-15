import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CrmLead, CrmLeadStatus } from '@/types'
import { CRM_STATUS_LABELS } from '@/services/crm'
import { Filter, Users, TrendingUp, CheckCircle, ArrowRight, Sparkles } from 'lucide-react'

interface CrmFunnelDashboardProps {
  leads: CrmLead[]
  onFilterStatus?: (status: CrmLeadStatus | null) => void
  selectedStatus?: CrmLeadStatus | null
}

export function CrmFunnelDashboard({
  leads,
  onFilterStatus,
  selectedStatus,
}: CrmFunnelDashboardProps) {
  const totalLeads = leads.length

  const stages: {
    status: CrmLeadStatus
    label: string
    color: string
    gradId: string
    startColor: string
    endColor: string
  }[] = [
    {
      status: 'novo',
      label: '1. Novos Leads',
      color: '#3b82f6',
      gradId: 'crmFunnel1',
      startColor: '#3b82f6',
      endColor: '#60a5fa',
    },
    {
      status: 'contato_feito',
      label: '2. Contato Feito',
      color: '#8b5cf6',
      gradId: 'crmFunnel2',
      startColor: '#8b5cf6',
      endColor: '#a78bfa',
    },
    {
      status: 'qualificado',
      label: '3. Qualificados',
      color: '#06b6d4',
      gradId: 'crmFunnel3',
      startColor: '#06b6d4',
      endColor: '#22d3ee',
    },
    {
      status: 'proposta',
      label: '4. Proposta',
      color: '#f59e0b',
      gradId: 'crmFunnel4',
      startColor: '#f59e0b',
      endColor: '#fbbf24',
    },
    {
      status: 'proposta_enviada',
      label: '5. Proposta Enviada',
      color: '#f97316',
      gradId: 'crmFunnel6',
      startColor: '#f97316',
      endColor: '#fb923c',
    },
    {
      status: 'negociacao',
      label: '6. Negociação',
      color: '#a855f7',
      gradId: 'crmFunnel7',
      startColor: '#a855f7',
      endColor: '#c084fc',
    },
    {
      status: 'ganho',
      label: '7. Ganhos / Fechados',
      color: '#10b981',
      gradId: 'crmFunnel5',
      startColor: '#10b981',
      endColor: '#34d399',
    },
  ]

  // Contagem por status
  const countsByStatus: Record<string, number> = {}
  leads.forEach((l) => {
    countsByStatus[l.status] = (countsByStatus[l.status] || 0) + 1
  })

  const wonCount = countsByStatus['ganho'] || 0
  const lostCount = countsByStatus['perdido'] || 0

  // Taxa de conversão total (Ganhos / Total de Leads)
  const conversionRate = totalLeads > 0 ? (wonCount / totalLeads) * 100 : 0
  const contactRate =
    totalLeads > 0 ? ((totalLeads - (countsByStatus['novo'] || 0)) / totalLeads) * 100 : 0

  return (
    <div className="space-y-4">
      {/* 4 Cards de Resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Total de Leads</span>
              <Users className="h-4 w-4 text-[#4d0cff]" />
            </div>
            <p className="text-2xl font-black text-zinc-900">{totalLeads}</p>
            <p className="text-[11px] text-zinc-400">Contatos cadastrados no CRM</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Taxa de Resposta</span>
              <TrendingUp className="h-4 w-4 text-purple-600" />
            </div>
            <p className="text-2xl font-black text-zinc-900">{contactRate.toFixed(1)}%</p>
            <p className="text-[11px] text-zinc-400">Leads contatados ou em avanço</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Ganhos / Fechados</span>
              <CheckCircle className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-emerald-600">{wonCount}</p>
            <p className="text-[11px] text-emerald-700 font-semibold">
              Taxa de conversão: {conversionRate.toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-2xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-semibold">Leads Perdidos</span>
              <Badge variant="outline" className="text-[10px] text-rose-600 border-rose-200">
                Nutrição
              </Badge>
            </div>
            <p className="text-2xl font-black text-rose-600">{lostCount}</p>
            <p className="text-[11px] text-zinc-400">Oportunidades arquivadas</p>
          </CardContent>
        </Card>
      </div>

      {/* Gráfico do Funil de Leads em SVG Puro */}
      <Card className="border-zinc-200 shadow-2xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-zinc-100 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-black text-zinc-800 flex items-center gap-2">
              <Filter className="h-4 w-4 text-[#4d0cff]" />
              <span>Funil Visual de Conversão de Leads</span>
            </CardTitle>
            <p className="text-xs text-zinc-500 mt-0.5">
              Acompanhamento de conversão entre etapas e taxa de passagem
            </p>
          </div>
          {selectedStatus && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onFilterStatus?.(null)}
              className="text-xs text-zinc-500 hover:text-zinc-900"
            >
              Limpar filtro de etapa
            </Button>
          )}
        </CardHeader>

        <CardContent className="p-4 sm:p-6 space-y-6">
          <div className="relative w-full max-w-xl mx-auto py-2">
            <svg
              viewBox="0 0 500 310"
              className="w-full h-auto drop-shadow-xs overflow-visible"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <linearGradient id="leadGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#60a5fa" />
                </linearGradient>
                <linearGradient id="leadGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#a78bfa" />
                </linearGradient>
                <linearGradient id="leadGrad3" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
                <linearGradient id="leadGrad4" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#fbbf24" />
                </linearGradient>
                <linearGradient id="leadGrad6" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#fb923c" />
                </linearGradient>
                <linearGradient id="leadGrad7" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#c084fc" />
                </linearGradient>
                <linearGradient id="leadGrad5" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>

              {/* Etapa 1: Novos */}
              <polygon
                points="20,10 480,10 420,55 80,55"
                fill="url(#leadGrad1)"
                className="cursor-pointer transition hover:opacity-90"
                onClick={() => onFilterStatus?.('novo')}
              />
              <text
                x="250"
                y="36"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="13"
              >
                1. Novos Leads ({countsByStatus['novo'] || 0})
              </text>

              {/* Etapa 2: Contato Feito */}
              <polygon
                points="85,62 415,62 365,105 135,105"
                fill="url(#leadGrad2)"
                className="cursor-pointer transition hover:opacity-90"
                onClick={() => onFilterStatus?.('contato_feito')}
              />
              <text
                x="250"
                y="87"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="13"
              >
                2. Contato Feito ({countsByStatus['contato_feito'] || 0})
              </text>

              {/* Etapa 3: Qualificados */}
              <polygon
                points="140,112 360,112 315,152 185,152"
                fill="url(#leadGrad3)"
                className="cursor-pointer transition hover:opacity-90"
                onClick={() => onFilterStatus?.('qualificado')}
              />
              <text
                x="250"
                y="135"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="13"
              >
                3. Qualificados ({countsByStatus['qualificado'] || 0})
              </text>

              {/* Etapa 4: Proposta */}
              <polygon
                points="190,159 310,159 275,197 225,197"
                fill="url(#leadGrad4)"
                className="cursor-pointer transition hover:opacity-90"
                onClick={() => onFilterStatus?.('proposta')}
              />
              <text
                x="250"
                y="181"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="12"
              >
                4. Proposta ({countsByStatus['proposta'] || 0})
              </text>

              {/* Etapa 5: Proposta Enviada */}
              <polygon
                points="205,204 295,204 268,238 232,238"
                fill="url(#leadGrad6)"
                className="cursor-pointer transition hover:opacity-90"
                onClick={() => onFilterStatus?.('proposta_enviada')}
              />
              <text
                x="250"
                y="224"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="10"
              >
                5. Prop. Enviada ({countsByStatus['proposta_enviada'] || 0})
              </text>

              {/* Etapa 6: Negociação */}
              <polygon
                points="215,243 285,243 272,270 228,270"
                fill="url(#leadGrad7)"
                className="cursor-pointer transition hover:opacity-90"
                onClick={() => onFilterStatus?.('negociacao')}
              />
              <text
                x="250"
                y="260"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="9"
              >
                6. Negociação ({countsByStatus['negociacao'] || 0})
              </text>

              {/* Etapa 7: Ganhos */}
              <polygon
                points="222,275 278,275 270,296 230,296"
                fill="url(#leadGrad5)"
                className="cursor-pointer transition hover:opacity-90"
                onClick={() => onFilterStatus?.('ganho')}
              />
              <text
                x="250"
                y="289"
                textAnchor="middle"
                fill="#ffffff"
                fontWeight="bold"
                fontSize="9"
              >
                Ganhos ({wonCount})
              </text>
            </svg>
          </div>

          {/* Barras e Detalhamento das Etapas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
            {stages.map((stage) => {
              const count = countsByStatus[stage.status] || 0
              const percent = totalLeads > 0 ? (count / totalLeads) * 100 : 0
              const isSelected = selectedStatus === stage.status

              return (
                <button
                  key={stage.status}
                  onClick={() => onFilterStatus?.(isSelected ? null : stage.status)}
                  className={`text-left p-3 rounded-xl border transition ${
                    isSelected
                      ? 'border-[#4d0cff] bg-violet-50/50 shadow-xs ring-2 ring-[#4d0cff]'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/50'
                  }`}
                  aria-label={`Filtrar etapa ${stage.label}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-900">{stage.label}</span>
                    <span
                      className="text-xs font-black px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: `${stage.color}15`, color: stage.color }}
                    >
                      {count}
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 rounded-full h-1.5 mt-2 overflow-hidden">
                    <div
                      className="h-1.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(percent, count > 0 ? 5 : 0))}%`,
                        backgroundColor: stage.color,
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {percent.toFixed(1)}% do total de contatos
                  </p>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
