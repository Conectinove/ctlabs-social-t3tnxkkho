import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Users, Wallet, CalendarClock, ChevronRight, type LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { pb } from '@/lib/pocketbase/client'
import PageHeader from '@/components/PageHeader'
import { useAuth } from '@/contexts/AuthContext'
import { getLeadRevenueSummary } from '@/services/leadRevenue'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { AiPersonalAnalysis } from '@/components/dashboard/AiPersonalAnalysis'
import PeriodFilter, {
  periodWindow,
  inPeriod,
  DAY_MS,
  type PeriodDays,
  type PeriodWindow,
} from '@/components/reports/PeriodFilter'

type PostRow = {
  id: string
  likes_count?: number
  comments_count?: number
  reposts_count?: number
  scheduled_at?: string
  created: string
}

type DashboardData = {
  posts: PostRow[]
  leads: { id: string; status: string; created: string }[]
  /** Vendas reais das 7 coleções: {valor, data} por linha de venda. */
  sales: { cents: number; created: string }[]
}

const EMPTY: DashboardData = { posts: [], leads: [], sales: [] }

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateTime(value: string): string {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Carrega UMA VEZ as linhas cruas (posts, leads e vendas reais das 7
 * coleções) — o recorte por período é feito no cliente, sem refetch:
 * trocar 7/30/90/Tudo é instantâneo e usa as datas reais das coleções.
 */
async function loadDashboard(userId: string): Promise<DashboardData> {
  const [postsRes, leads, revenue] = await Promise.all([
    pb.collection('posts').getList<PostRow>(1, 200, {
      filter: `author='${userId}'`,
      sort: '-created',
      fields: 'id,likes_count,comments_count,reposts_count,scheduled_at,created',
    }),
    pb.collection('crm_leads').getFullList<{ id: string; status: string; created: string }>({
      filter: `creator='${userId}'`,
      fields: 'id,status,created',
    }),
    getLeadRevenueSummary().catch(() => null),
  ])

  // Receita real por janela: usa exatamente as vendas que o getLeadRevenueSummary
  // já carrega (subscriptions, post_purchases, bundle_purchases, tips, orders,
  // event_attendees, group_payments) com as datas de criação de cada venda.
  const sales = (revenue?.rows ?? [])
    .filter((r) => r.revenueCents !== null && r.revenueCents > 0)
    .map((r) => ({ cents: r.revenueCents as number, created: r.conversionDate || '' }))

  return { posts: postsRes.items, leads, sales }
}

/** Métricas recalculadas para a janela escolhida — "—" quando sem dado. */
function computeMetrics(raw: DashboardData, w: PeriodWindow) {
  const now = Date.now()
  const scheduled = raw.posts.filter(
    (p) => p.scheduled_at && new Date(p.scheduled_at).getTime() > now,
  )
  const published = raw.posts.filter((p) => !scheduled.includes(p))

  // Posts: publicados no período (data de criação do registro).
  const publishedInPeriod = published.filter((p) => inPeriod(p.created, w))
  const engagements = publishedInPeriod.map(
    (p) => (p.likes_count || 0) + (p.comments_count || 0) + (p.reposts_count || 0),
  )
  const avgEngagement =
    engagements.length > 0
      ? Math.round(engagements.reduce((a, b) => a + b, 0) / engagements.length)
      : null

  // Leads: criados no período (data de criação do registro).
  const leadsInPeriod = raw.leads.filter((l) => inPeriod(l.created, w))
  const leadsWon = leadsInPeriod.filter((l) => l.status === 'ganho').length
  const leadsConversion =
    leadsInPeriod.length > 0 ? Math.round((leadsWon / leadsInPeriod.length) * 1000) / 10 : null

  // Receita: vendas com data dentro da janela (fonte: 7 coleções reais).
  const salesInPeriod = raw.sales.filter((s) => s.created && inPeriod(s.created, w))
  const revenueCents =
    salesInPeriod.length > 0 ? salesInPeriod.reduce((sum, s) => sum + s.cents, 0) : null

  // Agendados: publicações futuras marcadas para o período da janela.
  const scheduledInPeriod = scheduled.filter((p) => inPeriod(p.scheduled_at, w))
  const nextScheduled = [...scheduled]
    .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())
    .slice(0, 5)

  return {
    publishedCount: publishedInPeriod.length,
    avgEngagement,
    leadsTotal: leadsInPeriod.length,
    leadsNew: leadsInPeriod.length,
    leadsConversion,
    revenueCents,
    scheduled: scheduledInPeriod
      .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())
      .slice(0, 5)
      .map((p) => ({ id: p.id, when: p.scheduled_at! })),
    nextScheduled,
  }
}

interface DashCardProps {
  to: string
  icon: LucideIcon
  title: string
  value: string
  detail: string
  hint?: string
}

function DashCard({ to, icon: Icon, title, value, detail, hint }: DashCardProps) {
  return (
    <Link to={to} className="block group">
      <Card className="h-full transition-colors hover:border-primary/50">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Icon className="h-4 w-4" />
              {title}
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
          </div>
          <p className="text-2xl font-bold tabular-nums">{value}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
          {hint && <p className="text-[11px] text-muted-foreground/80">{hint}</p>}
        </CardContent>
      </Card>
    </Link>
  )
}

const DashboardPage = () => {
  const { user } = useAuth()
  const userId = user?.id as string | undefined
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState(false)
  const [period, setPeriod] = useState<PeriodDays>(30)

  useEffect(() => {
    if (!userId) {
      setData(EMPTY)
      return
    }
    let cancelled = false
    loadDashboard(userId)
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && (setError(true), setData(EMPTY)))
    return () => {
      cancelled = true
    }
  }, [userId])

  const w = periodWindow(period)
  const m = computeMetrics(data ?? EMPTY, w)
  const dash = (v: string | number | null) => (v === null || v === '' ? '—' : String(v))

  return (
    <div className="container mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-6 space-y-5">
      <PageHeader
        title="Meu painel"
        subtitle="Resumo do seu desempenho — toque em um card para ver o detalhe"
      />
      {error && (
        <p className="text-xs text-destructive">Não foi possível carregar alguns dados agora.</p>
      )}

      {/* Filtro de período — mesmo padrão ToggleGroup da aba Leads de /relatorios */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Exibindo dados dos <span className="font-semibold">{w.label}</span>.
        </p>
        <PeriodFilter value={period} onChange={setPeriod} />
      </div>

      {/* Resumo com IA (canal real: OpenAI conectada) sobre os 4 cards do painel */}
      <AiSummaryCard
        payload={{
          titulo: 'Meu painel',
          dados: [
            `Período: ${w.label}`,
            `Posts publicados no período: ${m.publishedCount}`,
            `Engajamento médio por post: ${m.avgEngagement ?? '—'} (curtidas + comentários + reposts)`,
            `Leads novos no período: ${m.leadsTotal}`,
            `Conversão de leads: ${m.leadsConversion === null ? '—' : `${m.leadsConversion}%`}`,
            `Receita no período: ${m.revenueCents === null ? '—' : formatBRL(m.revenueCents)} (7 coleções de vendas)`,
            `Posts agendados no período: ${m.scheduled.length}`,
          ].join('\n'),
        }}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DashCard
          to="/relatorios"
          icon={FileText}
          title="Posts"
          value={dash(m.publishedCount)}
          detail={`Engajamento médio: ${dash(m.avgEngagement)}`}
          hint="Curtidas + comentários + reposts por post publicado no período"
        />
        <DashCard
          to="/crm"
          icon={Users}
          title="Leads"
          value={dash(m.leadsTotal)}
          detail={
            m.leadsConversion === null
              ? `Taxa de conversão: —`
              : `Taxa de conversão: ${m.leadsConversion}%`
          }
          hint={m.leadsConversion === null ? undefined : 'Leads marcados como ganho no CRM'}
        />
        <DashCard
          to="/relatorios?aba=receita"
          icon={Wallet}
          title="Receita (simulada)"
          value={m.revenueCents === null ? '—' : formatBRL(m.revenueCents)}
          detail={
            m.revenueCents === null ? `Nenhuma venda registrada ${w.label}` : `Vendas ${w.label}`
          }
          hint="Fonte: 7 coleções de vendas do banco"
        />
        <DashCard
          to="/relatorios?aba=schedules"
          icon={CalendarClock}
          title="Agendados"
          value={dash(m.scheduled.length)}
          detail={
            m.scheduled.length > 0
              ? `Próximo no período: ${formatDateTime(m.scheduled[0].when)}`
              : 'Nenhum post agendado no período'
          }
        />
      </div>

      {/* Diagnóstico personalizado em streaming sobre os dados REAIS do
          período (mesmas métricas dos 4 cards acima), via canal real da IA */}
      <AiPersonalAnalysis
        periodLabel={w.label}
        payload={[
          `Posts publicados no período: ${m.publishedCount}`,
          `Engajamento médio por post: ${m.avgEngagement ?? 'sem engajamento registrado'} (curtidas + comentários + reposts)`,
          `Leads novos no período: ${m.leadsTotal}`,
          `Leads ganhos no período: ${leadsWonCount(m)}`,
          `Conversão de leads: ${m.leadsConversion === null ? 'sem conversão registrada' : `${m.leadsConversion}%`}`,
          `Receita no período: ${m.revenueCents === null ? 'sem vendas registradas' : formatBRL(m.revenueCents)}`,
          `Posts agendados no período: ${m.scheduled.length}`,
        ].join('\n')}
      />
    </div>
  )
}

/** Leads ganhos no período — deriva da conversão (leadsTotal × taxa). */
function leadsWonCount(m: ReturnType<typeof computeMetrics>): number {
  if (m.leadsConversion === null) return 0
  return Math.round((m.leadsTotal * m.leadsConversion) / 100)
}

export default DashboardPage
