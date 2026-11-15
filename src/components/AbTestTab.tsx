import React, { useMemo, useState } from 'react'
import {
  FlaskConical,
  Download,
  Trophy,
  Eye,
  Heart,
  MessageSquare,
  Zap,
  Info,
  Image as ImageIcon,
  Video,
  Coins,
  Loader2,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import EmptyState from '@/components/EmptyState'
import { CreatorPostPerformanceItem } from '@/services/salesReports'

type AbDimension = 'formato' | 'pagamento'

interface AbGroup {
  label: string
  posts: CreatorPostPerformanceItem[]
  avgViews: number
  avgLikes: number
  avgComments: number
  avgEngagement: number
}

interface AbTestTabProps {
  posts: CreatorPostPerformanceItem[]
  loading: boolean
  periodLabel: string
}

function summarize(label: string, posts: CreatorPostPerformanceItem[]): AbGroup {
  const n = posts.length || 1
  const sum = (fn: (p: CreatorPostPerformanceItem) => number) =>
    posts.reduce((acc, p) => acc + (fn(p) || 0), 0)
  return {
    label,
    posts,
    avgViews: Math.round(sum((p) => p.views) / n),
    avgLikes: Math.round(sum((p) => p.likes) / n),
    avgComments: Math.round(sum((p) => p.comments) / n),
    avgEngagement: Number((sum((p) => p.engagementRatePercent) / n).toFixed(1)),
  }
}

function splitGroups(
  posts: CreatorPostPerformanceItem[],
  dimension: AbDimension,
): { a: CreatorPostPerformanceItem[]; b: CreatorPostPerformanceItem[]; ignored: number } {
  if (dimension === 'pagamento') {
    return {
      a: posts.filter((p) => p.isPaid),
      b: posts.filter((p) => !p.isPaid),
      ignored: 0,
    }
  }
  const withImage = posts.filter((p) => !!p.image && !p.video)
  const withVideo = posts.filter((p) => !!p.video)
  return { a: withImage, b: withVideo, ignored: posts.length - withImage.length - withVideo.length }
}

/**
 * Exporta o comparativo A/B para CSV com BOM (mesmo padrão de exportViewsReportToCSV).
 */
export function exportAbTestToCSV(options: {
  dimension: AbDimension
  groups: [AbGroup, AbGroup]
  periodLabel: string
  filename?: string
}): void {
  const { dimension, groups, periodLabel, filename = 'relatorio-ab-test-ctlabs' } = options
  const [a, b] = groups
  const dimensionLabel =
    dimension === 'formato' ? 'Post com imagem vs Post com vídeo' : 'Post pago vs Post gratuito'
  const winners = {
    views: a.avgViews >= b.avgViews ? 'A' : 'B',
    likes: a.avgLikes >= b.avgLikes ? 'A' : 'B',
    comments: a.avgComments >= b.avgComments ? 'A' : 'B',
    engagement: a.avgEngagement >= b.avgEngagement ? 'A' : 'B',
  }

  const lines: string[] = []
  lines.push('"RELATORIO A/B TEST DE POSTS - CTLABS SOCIAL (METRICAS SIMULADAS)"')
  lines.push(`"Comparacao: ${dimensionLabel}"`)
  lines.push(`"Periodo / Referencia: ${periodLabel}"`)
  lines.push(`"Gerado em: ${new Date().toISOString()}"`)
  lines.push(
    '"Aviso: Todas as metricas apresentadas seguem a politica de monetizacao simulada do Ctlabs"',
  )
  lines.push('')
  lines.push(
    '"GRUPO","POSTS","MEDIA DE VIEWS","MEDIA DE CURTIDAS","MEDIA DE COMENTARIOS","TAXA DE ENGANJAMENTO MED (%)","VENCEDOR EM VIEWS","VENCEDOR EM CURTIDAS","VENCEDOR EM COMENTARIOS","VENCEDOR EM ENGANJAMENTO"',
  )

  const row = (g: AbGroup) =>
    lines.push(
      `"${g.label}",${g.posts.length},${g.avgViews},${g.avgLikes},${g.avgComments},"${g.avgEngagement}%","${winners.views === 'A' && g === a ? 'SIM' : winners.views === 'B' && g === b ? 'SIM' : ''}","${winners.likes === 'A' && g === a ? 'SIM' : winners.likes === 'B' && g === b ? 'SIM' : ''}","${winners.comments === 'A' && g === a ? 'SIM' : winners.comments === 'B' && g === b ? 'SIM' : ''}","${winners.engagement === 'A' && g === a ? 'SIM' : winners.engagement === 'B' && g === b ? 'SIM' : ''}"`,
    )
  row(a)
  row(b)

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

const METRICS = [
  { key: 'avgViews', label: 'Visualizações', icon: Eye },
  { key: 'avgLikes', label: 'Curtidas', icon: Heart },
  { key: 'avgComments', label: 'Comentários', icon: MessageSquare },
  { key: 'avgEngagement', label: 'Engajamento', icon: Zap, suffix: '%' },
] as const

export const AbTestTab: React.FC<AbTestTabProps> = ({ posts, loading, periodLabel }) => {
  const [dimension, setDimension] = useState<AbDimension>('formato')

  const groups = useMemo(() => {
    const { a, b } = splitGroups(posts, dimension)
    return [summarize('Variante A', a), summarize('Variante B', b)] as [AbGroup, AbGroup]
  }, [posts, dimension])

  const split = useMemo(() => splitGroups(posts, dimension), [posts, dimension])
  const hasBothGroups = groups[0].posts.length > 0 && groups[1].posts.length > 0

  const winners = useMemo(
    () => ({
      avgViews: groups[0].avgViews >= groups[1].avgViews ? 0 : 1,
      avgLikes: groups[0].avgLikes >= groups[1].avgLikes ? 0 : 1,
      avgComments: groups[0].avgComments >= groups[1].avgComments ? 0 : 1,
      avgEngagement: groups[0].avgEngagement >= groups[1].avgEngagement ? 0 : 1,
    }),
    [groups],
  )

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-16 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Carregando comparativo A/B…
        </CardContent>
      </Card>
    )
  }

  if (posts.length === 0) {
    return (
      <EmptyState
        icon={FlaskConical}
        title="Nenhum post no período"
        description="Publique posts para comparar duas variantes aqui — formato (imagem × vídeo) ou gratuidade (pago × gratuito)."
      />
    )
  }

  return (
    <div className="space-y-4">
      {/* Seletor de dimensão do teste */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4 text-violet-600" />
            Teste A/B de posts
          </CardTitle>
          <CardDescription>
            Compare duas variantes dos seus posts e veja o vencedor por métrica (médias por post no
            período: {periodLabel}).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Button
            variant={dimension === 'formato' ? 'default' : 'outline'}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setDimension('formato')}
          >
            <span className="flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5" />
              Imagem
              <Video className="ml-1 h-3.5 w-3.5" />
              Vídeo
            </span>
          </Button>
          <Button
            variant={dimension === 'pagamento' ? 'default' : 'outline'}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setDimension('pagamento')}
          >
            <span className="flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5" />
              Pago × Gratuito
            </span>
          </Button>
          {split.ignored > 0 && (
            <span className="text-[11px] text-muted-foreground">
              ({split.ignored} post(s) fora do comparativo por não terem imagem nem vídeo)
            </span>
          )}
        </CardContent>
      </Card>

      {!hasBothGroups ? (
        <EmptyState
          icon={FlaskConical}
          title="Posts insuficientes para o teste"
          description={
            dimension === 'formato'
              ? 'Precisamos de pelo menos 1 post com imagem e 1 post com vídeo para comparar. Publique posts nos dois formatos e volte aqui.'
              : 'Precisamos de pelo menos 1 post pago e 1 post gratuito para comparar. Publique posts nos dois modelos e volte aqui.'
          }
        />
      ) : (
        <>
          {/* Cabeçalho dos grupos */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {groups.map((g, idx) => (
              <Card
                key={g.label}
                className={idx === 0 ? 'border-blue-300/60' : 'border-amber-300/60'}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span>
                      {g.label} —{' '}
                      {dimension === 'formato'
                        ? idx === 0
                          ? 'posts com imagem'
                          : 'posts com vídeo'
                        : idx === 0
                          ? 'posts pagos'
                          : 'posts gratuitos'}
                    </span>
                    <Badge variant="outline">{g.posts.length} post(s)</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {METRICS.map((m) => {
                      const isWinner = winners[m.key] === idx
                      const Icon = m.icon
                      return (
                        <div
                          key={m.key}
                          className={`rounded-xl border p-2.5 ${
                            isWinner
                              ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40'
                              : 'border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            <Icon className="h-3 w-3" />
                            {m.label}
                            {isWinner && (
                              <Trophy className="ml-auto h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            )}
                          </p>
                          <p className="mt-0.5 text-lg font-black text-zinc-900 dark:text-zinc-50">
                            {m.key === 'avgEngagement' ? `${g.avgEngagement}%` : g[m.key]}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Vencedores por métrica */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="h-4 w-4 text-amber-500" />
                Vencedor por métrica
              </CardTitle>
              <CardDescription>
                Médias por post dentro do período selecionado. Empates favorecem a variante A.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {METRICS.map((m) => {
                const winner = groups[winners[m.key]]
                return (
                  <div
                    key={m.key}
                    className="flex items-center justify-between rounded-xl border border-zinc-200 px-3 py-2 text-xs dark:border-zinc-800"
                  >
                    <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                      {m.label}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-muted-foreground">
                        {m.key === 'avgEngagement' ? `${winner.avgEngagement}%` : winner[m.key]} de
                        média
                      </span>
                      <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">
                        {winner.label}
                      </Badge>
                    </span>
                  </div>
                )
              })}
              <div className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-[11px] text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Métricas de visualizações, curtidas, comentários e engajamento seguem a política
                  de monetização simulada do Ctlabs. Receita não entra neste comparativo.
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Exportação CSV */}
          <div className="flex justify-end">
            <Button
              size="sm"
              className="gap-2 text-xs"
              onClick={() => exportAbTestToCSV({ dimension, groups, periodLabel })}
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV A/B
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export default AbTestTab
