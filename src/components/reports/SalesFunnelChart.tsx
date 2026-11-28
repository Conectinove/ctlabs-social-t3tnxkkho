import { useMemo, useState } from 'react'
import { Filter, ChevronRight, X, EyeOff, Eye } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CRM_STATUS_LABELS } from '@/services/crm'
import { CrmLeadStatus } from '@/types'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { buildSalesFunnelAiPayload } from './salesFunnelAi'

/**
 * Funil de vendas VISUAL — degrau (largura decrescente) com as etapas reais
 * do select de status de crm_leads, na ordem do pipeline. Volume por etapa e
 * % de conversão de uma etapa para a próxima (e até "ganho", descontando
 * "perdido"). "—" quando não há leads — nunca zero disfarçado.
 *
 * Foco por etapa: chips clicáveis (≥40px) ocultam etapas do funil; os steps,
 * a conversão e o payload da IA são recalculados sobre os leads VISÍVEIS.
 * O LeadsTab já filtra por período/origem/status — este filtro é só de etapa.
 */

/** Ordem real do pipeline (mesma de CRM_STATUS_LABELS em services/crm.ts). */
const FUNNEL_ORDER: CrmLeadStatus[] = [
  'novo',
  'contato_feito',
  'qualificado',
  'proposta',
  'proposta_enviada',
  'negociacao',
  'ganho',
]

const PERDIDO: CrmLeadStatus = 'perdido'

/** Todas as etapas filtráveis: pipeline + perdidos. */
const ALL_STAGES: CrmLeadStatus[] = [...FUNNEL_ORDER, PERDIDO]

interface SalesFunnelChartProps {
  leads: { status: string; created?: string }[]
  /** Rótulo do recorte (ex.: "últimos 30 dias") para o subtítulo. */
  periodLabel?: string
}

interface Step {
  status: CrmLeadStatus
  label: string
  color: string
  count: number
  /** % de conversão da etapa anterior para esta (null = sem base). */
  stepConversionPct: number | null
  /** % de conversão acumulada até esta etapa (null = sem base). */
  cumulativePct: number | null
  widthPct: number
}

export function SalesFunnelChart({ leads, periodLabel }: SalesFunnelChartProps) {
  const total = leads.length

  // Etapas ocultadas pelos chips — o funil mostra apenas o restante.
  const [hiddenStages, setHiddenStages] = useState<Set<CrmLeadStatus>>(() => new Set())

  const toggleStage = (status: CrmLeadStatus) => {
    setHiddenStages((prev) => {
      const next = new Set(prev)
      if (next.has(status)) {
        next.delete(status)
      } else {
        next.add(status)
      }
      return next
    })
  }

  const clearHidden = () => setHiddenStages(new Set())

  const visibleLeads = useMemo(
    () =>
      hiddenStages.size === 0
        ? leads
        : leads.filter((l) => !hiddenStages.has(l.status as CrmLeadStatus)),
    [leads, hiddenStages],
  )

  const totalVisible = visibleLeads.length

  const steps: Step[] = useMemo(() => {
    const byStatus = new Map<CrmLeadStatus, number>()
    for (const lead of visibleLeads) {
      const s = lead.status as CrmLeadStatus
      byStatus.set(s, (byStatus.get(s) || 0) + 1)
    }

    const max = Math.max(1, ...FUNNEL_ORDER.map((s) => byStatus.get(s) || 0))

    // Só mostra as etapas que têm leads antes (existe etapa anterior com volume
    // na janela OU já há volume em alguma etapa posterior) — evita etapas
    // fantasmas sem dado, mas mantém a ordem do pipeline.
    let lastActive = 0
    FUNNEL_ORDER.forEach((s, i) => {
      if ((byStatus.get(s) || 0) > 0) lastActive = i
    })

    return FUNNEL_ORDER.filter((s, i) => i <= lastActive || (byStatus.get(s) || 0) > 0).map(
      (status) => {
        const meta = (CRM_STATUS_LABELS as Record<string, { label: string; color: string }>)[status]
        const idx = FUNNEL_ORDER.indexOf(status)
        const count = byStatus.get(status) || 0
        const prev = idx > 0 ? byStatus.get(FUNNEL_ORDER[idx - 1]) || 0 : 0
        return {
          status,
          label: meta?.label || status,
          color: meta?.color || '#71717a',
          count,
          stepConversionPct: idx === 0 || prev === 0 ? null : (count / prev) * 100,
          cumulativePct: null,
          widthPct: 30 + 70 * (count / max),
        }
      },
    )
  }, [visibleLeads])

  const won = visibleLeads.filter((l) => l.status === 'ganho').length
  const lost = visibleLeads.filter((l) => l.status === PERDIDO).length

  // Card ✨ da IA do funil: payload REAL derivado dos leads VISÍVEIS (após
  // ocultar etapas) — nenhum número de etapa oculta entra na análise.
  const aiPayload = useMemo(
    () =>
      buildSalesFunnelAiPayload(
        visibleLeads.map((l) => ({
          id: '',
          creator: '',
          name: '',
          status: l.status as CrmLeadStatus,
          created: l.created,
          updated: l.created,
        })),
        periodLabel || 'todo o período',
      ),
    [visibleLeads, periodLabel],
  )

  if (total === 0) {
    return (
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Filter className="w-4 h-4 text-violet-600" />
            Funil de vendas visual
          </CardTitle>
          <CardDescription className="text-[11px]">
            Etapas reais do status dos leads no CRM
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="py-8 text-center text-sm text-muted-foreground">—</p>
          <p className="text-center text-xs text-muted-foreground -mt-6 pb-6">
            Nenhum lead no período — a análise com IA fica disponível quando houver leads nos
            filtros.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Filter className="w-4 h-4 text-violet-600" />
          Funil de vendas visual
          {periodLabel && (
            <span className="text-[10px] font-normal text-muted-foreground">({periodLabel})</span>
          )}
        </CardTitle>
        <CardDescription className="text-[11px]">
          Volume por etapa do pipeline e conversão entre etapas — dado real do CRM. Clique em uma
          etapa abaixo para focar/ocultar.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0 space-y-2">
        {/* Chips de etapa: clicar oculta/mostra a etapa no funil (≥40px). */}
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          {ALL_STAGES.map((status) => {
            const meta = (CRM_STATUS_LABELS as Record<string, { label: string; color: string }>)[
              status
            ]
            const isHidden = hiddenStages.has(status)
            const count = leads.filter((l) => (l.status as CrmLeadStatus) === status).length
            return (
              <button
                key={status}
                type="button"
                onClick={() => toggleStage(status)}
                aria-pressed={!isHidden}
                title={
                  isHidden
                    ? `Mostrar etapa ${meta?.label || status}`
                    : `Ocultar etapa ${meta?.label || status}`
                }
                className={cn(
                  'inline-flex h-10 min-w-10 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition',
                  isHidden
                    ? 'border-dashed border-zinc-300 bg-transparent text-zinc-400 hover:text-zinc-600'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300',
                )}
                style={isHidden ? undefined : { borderColor: `${meta?.color || '#71717a'}55` }}
              >
                {isHidden ? (
                  <EyeOff className="h-3 w-3" aria-hidden />
                ) : (
                  <Eye className="h-3 w-3" aria-hidden />
                )}
                {meta?.label || status}
                <span className="tabular-nums opacity-70">({count})</span>
              </button>
            )
          })}
          {hiddenStages.size > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearHidden}
              className="h-10 gap-1 px-3 text-xs text-zinc-500 hover:text-zinc-800"
            >
              <X className="h-3.5 w-3.5" />
              Limpar
            </Button>
          )}
          <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
            {totalVisible} de {total} lead(s) visíveis
          </span>
        </div>

        {totalVisible === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8">
            <p className="text-sm font-medium text-muted-foreground">
              Nenhum lead com esses filtros
            </p>
            <p className="text-xs text-muted-foreground">
              Todas as etapas estão ocultas — mostre ao menos uma para ver o funil.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={clearHidden}
              className="min-h-10 gap-1.5 rounded-full text-xs font-bold"
            >
              <X className="h-3.5 w-3.5" />
              Limpar
            </Button>
          </div>
        ) : (
          <>
            <AiSummaryCard payload={{ titulo: 'Funil de vendas', dados: aiPayload }} />
            {steps.map((step, i) => (
              <div key={step.status} className="flex items-center gap-2">
                <div
                  className="flex h-9 items-center justify-between gap-2 rounded-md px-3 min-w-[150px] transition-all"
                  style={{
                    width: `${step.widthPct}%`,
                    backgroundColor: `${step.color}22`,
                    borderLeft: `3px solid ${step.color}`,
                  }}
                >
                  <span className="truncate text-xs font-semibold text-foreground">
                    {step.label}
                  </span>
                  <span className="text-xs font-black tabular-nums text-foreground shrink-0">
                    {step.count}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <span
                    className="hidden sm:flex items-center gap-0.5 text-[10px] text-muted-foreground shrink-0"
                    title={`Conversão de "${steps[i].label}" para "${steps[i + 1].label}"`}
                  >
                    <ChevronRight className="w-3 h-3" />
                    {steps[i + 1].stepConversionPct === null
                      ? '—'
                      : `${steps[i + 1].stepConversionPct.toFixed(0)}%`}
                  </span>
                )}
              </div>
            ))}
            <p className="pt-2 text-[11px] text-muted-foreground">
              {won > 0 ? (
                <>
                  Conversão total até "Ganho":{' '}
                  <span className="font-bold text-emerald-600 tabular-nums">
                    {((won / totalVisible) * 100).toFixed(1)}%
                  </span>{' '}
                  ({won} de {totalVisible} leads visíveis)
                </>
              ) : (
                <>Conversão total até "Ganho": — (nenhum lead marcado como ganho ainda)</>
              )}
              <span className="block text-[10px] mt-0.5">
                {hiddenStages.size > 0
                  ? `${totalVisible} leads visíveis de ${total} no período${
                      lost > 0 ? `, ${lost} perdidos entre os visíveis` : ''
                    }.`
                  : won > 0
                    ? `${total} leads no período, ${lost} perdidos até agora.`
                    : `${total} leads no período.`}
              </span>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}

export default SalesFunnelChart
