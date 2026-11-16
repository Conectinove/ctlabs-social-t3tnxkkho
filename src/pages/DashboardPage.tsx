import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Users, Wallet, CalendarClock, ChevronRight, type LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { pb } from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import { getLeadRevenueSummary } from '@/services/leadRevenue'

const DAY_MS = 24 * 60 * 60 * 1000

type PostRow = {
  id: string
  likes_count?: number
  comments_count?: number
  reposts_count?: number
  scheduled_at?: string
  created: string
}

type DashboardData = {
  published: number
  avgEngagement: number | null
  leadsTotal: number
  leadsNew: number
  leadsConversion: number | null
  revenueCents: number | null
  scheduled: { id: string; when: string }[]
}

const EMPTY: DashboardData = {
  published: 0,
  avgEngagement: null,
  leadsTotal: 0,
  leadsNew: 0,
  leadsConversion: null,
  revenueCents: null,
  scheduled: [],
}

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

async function loadDashboard(userId: string): Promise<DashboardData> {
  const now = Date.now()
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

  const posts = postsRes.items
  const scheduledPosts = posts.filter(
    (p) => p.scheduled_at && new Date(p.scheduled_at).getTime() > now,
  )
  const published = posts.filter((p) => !scheduledPosts.includes(p))
  const engagements = published.map(
    (p) => (p.likes_count || 0) + (p.comments_count || 0) + (p.reposts_count || 0),
  )
  const avgEngagement =
    engagements.length > 0
      ? Math.round(engagements.reduce((a, b) => a + b, 0) / engagements.length)
      : null

  const leadsNew = leads.filter((l) => {
    const ms = new Date(l.created).getTime()
    return !Number.isNaN(ms) && now - ms <= 30 * DAY_MS
  }).length

  // Taxa de conversão real do CRM: leads que chegaram em "ganho" (status do schema)
  const leadsWon = leads.filter((l) => l.status === 'ganho').length
  const leadsConversion =
    leads.length > 0 ? Math.round((leadsWon / leads.length) * 1000) / 10 : null

  return {
    published: published.length,
    avgEngagement,
    leadsTotal: leads.length,
    leadsNew,
    leadsConversion,
    revenueCents: revenue ? revenue.totalRevenueCents : null,
    scheduled: scheduledPosts
      .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())
      .slice(0, 5)
      .map((p) => ({ id: p.id, when: p.scheduled_at! })),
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

  const d = data ?? EMPTY
  const dash = (v: string | number | null) => (v === null || v === '' ? '—' : String(v))

  return (
    <div className="container mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-6 space-y-5">
      <header className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold">Meu painel</h1>
        <p className="text-sm text-muted-foreground">
          Resumo do seu desempenho. Toque em um card para ver o detalhe.
        </p>
        {error && (
          <p className="text-xs text-destructive">Não foi possível carregar alguns dados agora.</p>
        )}
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DashCard
          to="/relatorios"
          icon={FileText}
          title="Posts"
          value={dash(d.published)}
          detail={`Engajamento médio: ${dash(d.avgEngagement)}`}
          hint="Curtidas + comentários + reposts por post publicado"
        />
        <DashCard
          to="/crm"
          icon={Users}
          title="Leads"
          value={dash(d.leadsTotal)}
          detail={
            d.leadsConversion === null
              ? `Novos nos últimos 30 dias: ${d.leadsNew}`
              : `Taxa de conversão: ${d.leadsConversion}% · Novos (30d): ${d.leadsNew}`
          }
          hint={d.leadsConversion === null ? undefined : 'Leads marcados como ganho no CRM'}
        />
        <DashCard
          to="/relatorios?aba=receita"
          icon={Wallet}
          title="Receita"
          value={d.revenueCents === null ? '—' : formatBRL(d.revenueCents)}
          detail="Somada de assinaturas, dicas, pedidos e vendas reais"
          hint="Fonte: 7 coleções de vendas do banco"
        />
        <DashCard
          to="/relatorios?aba=schedules"
          icon={CalendarClock}
          title="Agendados"
          value={dash(d.scheduled.length)}
          detail={
            d.scheduled.length > 0
              ? `Próximo: ${formatDateTime(d.scheduled[0].when)}`
              : 'Nenhum post agendado'
          }
        />
      </div>
    </div>
  )
}

export default DashboardPage
