import { useMemo } from 'react'
import { Filter, ChevronRight } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CRM_STATUS_LABELS } from '@/services/crm'
import { CrmLeadStatus } from '@/types'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { buildSalesFunnelAiPayload } from './salesFunnelAi'

/**
 * Funil de vendas VISUAL — degrau (largura decrescente) com as etapas reais
 * do select de status de crm_leads, na ordem do pipeline. Volume por etapa e
 * % de conversão de uma etapa para a próxima (e até "ganho", descontando
 * "perdido"). "—" quando não há leads — nunca zero disfarçado.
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

  const steps: Step[] = useMemo(() => {
    const byStatus = new Map<CrmLeadStatus, number>()
    for (const lead of leads) {
      const s = lead.status as CrmLeadStatus
      byStatus.set(s, (byStatus.get(s) || 0) + 1)
    }

    const lost = byStatus.get(PERDIDO) || 0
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
  }, [leads])

  const won = leads.filter((l) => l.status === 'ganho').length
  const lost = leads.filter((l) => l.status === PERDIDO).length

  // Card ✨ da IA do funil: payload REAL derivado dos MESMOS leads carregados
  // e filtrados pela aba — nenhuma consulta duplicada, nenhum número inventado.
  // useMemo antes dos early-returns (padrão hooks-safe de ModerationPage).
  const aiPayload = useMemo(
    () =>
      buildSalesFunnelAiPayload(
        leads.map((l) => ({
          id: '',
          creator: '',
          name: '',
          status: l.status as CrmLeadStatus,
          created: l.created,
          updated: l.created,
        })),
        periodLabel || 'todo o período',
      ),
    [leads, periodLabel],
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
          Volume por etapa do pipeline e conversão entre etapas — dado real do CRM
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0 space-y-2">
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
              <span className="truncate text-xs font-semibold text-foreground">{step.label}</span>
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
                {((won / total) * 100).toFixed(1)}%
              </span>{' '}
              ({won} de {total} leads)
            </>
          ) : (
            <>Conversão total até "Ganho": — (nenhum lead marcado como ganho ainda)</>
          )}
          <span className="block text-[10px] mt-0.5">
            {won > 0
              ? `${total} leads no período, ${lost} perdidos até agora.`
              : `${total} leads no período.`}
          </span>
        </p>
      </CardContent>
    </Card>
  )
}

export default SalesFunnelChart
