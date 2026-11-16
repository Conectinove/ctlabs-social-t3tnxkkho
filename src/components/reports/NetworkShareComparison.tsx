import { useEffect, useMemo, useState } from 'react'
import { ShareChannelCount, ShareEventRecord } from '@/services/engagementTracking'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Share2,
  Linkedin,
  Send,
  Facebook,
  Link2,
  Trophy,
  TrendingUp,
  TrendingDown,
} from 'lucide-react'
import { ReactNode } from 'react'

/**
 * Frente 2: comparativo de engajamento POR REDE de publicação, a partir dos
 * compartilhamentos reais registrados (coleção share_event, via conector).
 * Só redes que o portal de fato integra: LinkedIn, Telegram, Facebook.
 * Novidades: taxa por rede (compartilhamentos ÷ posts publicados na janela),
 * melhor rede do período e variação ▲/▼ dos últimos 30 dias vs. os 30
 * anteriores. Onde não há base, "—" — nada inventado.
 */

const NETWORK_META: Record<
  string,
  { label: string; icon: ReactNode; match: (channel: string) => boolean }
> = {
  linkedin: {
    label: 'LinkedIn',
    icon: <Linkedin className="h-4 w-4 text-sky-700" aria-hidden />,
    match: (c) => c.toLowerCase().includes('linkedin'),
  },
  telegram: {
    label: 'Telegram',
    icon: <Send className="h-4 w-4 text-sky-500" aria-hidden />,
    match: (c) => c.toLowerCase().includes('telegram'),
  },
  facebook: {
    label: 'Facebook',
    icon: <Facebook className="h-4 w-4 text-blue-600" aria-hidden />,
    match: (c) => c.toLowerCase().includes('facebook') || c.toLowerCase() === 'fb',
  },
}

const NETWORK_ORDER = ['linkedin', 'telegram', 'facebook'] as const

const isoDay = (d: Date) => d.toISOString().slice(0, 10)

/** Janelas de comparação: últimos 30 dias vs. os 30 anteriores. */
const COMPARE_WINDOWS = {
  current: () => {
    const to = new Date()
    const from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    return { from: isoDay(from), to: isoDay(to) }
  },
  previous: () => {
    const to = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000)
    const from = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000)
    return { from: isoDay(from), to: isoDay(to) }
  },
}

export interface NetworkShareComparisonProps {
  counts: ShareChannelCount[]
  loading?: boolean
  /** Eventos crus — base da variação 30d vs 30d anteriores. */
  events?: ShareEventRecord[]
  /** Total de posts publicados na janela do relatório (base da taxa por rede). */
  publishedPostsInPeriod?: number
}

export function NetworkShareComparison({
  counts,
  loading,
  events,
  publishedPostsInPeriod,
}: NetworkShareComparisonProps) {
  const total = counts.reduce((acc, c) => acc + c.count, 0)
  const byNetwork = NETWORK_ORDER.map((key) => {
    const meta = NETWORK_META[key]
    const found = counts.find((c) => meta.match(c.channel))
    return {
      key,
      ...meta,
      count: found?.count ?? 0,
    }
  })
  const knownTotal = byNetwork.reduce((acc, n) => acc + n.count, 0)
  const other = Math.max(0, total - knownTotal)

  // ----- Taxa por rede: compartilhamentos ÷ posts publicados na janela -----
  const hasPublishedBase = typeof publishedPostsInPeriod === 'number' && publishedPostsInPeriod > 0

  // ----- Melhor rede do período (maior contagem; empate → sem destaque) -----
  const bestNetwork = useMemo(() => {
    const withCount = byNetwork.filter((n) => n.count > 0)
    if (withCount.length === 0) return null
    const top = withCount[0]
    const ties = withCount.filter((n) => n.count === top.count)
    return ties.length === 1 ? top : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts])

  // ----- Variação 30d vs 30d anteriores (eventos crus, por rede) -----
  const [variation, setVariation] = useState<Record<string, number | null>>({
    linkedin: null,
    telegram: null,
    facebook: null,
  })
  const [variationBase, setVariationBase] = useState(false)

  useEffect(() => {
    if (!events || events.length === 0) {
      setVariationBase(false)
      setVariation({ linkedin: null, telegram: null, facebook: null })
      return
    }
    const cur = COMPARE_WINDOWS.current()
    const prev = COMPARE_WINDOWS.previous()
    const perWindow = (w: { from: string; to: string }) =>
      events.filter((ev) => {
        if (!ev.created) return false
        const day = ev.created.slice(0, 10)
        return day >= w.from && day <= w.to
      })
    const curEvents = perWindow(cur)
    const prevEvents = perWindow(prev)
    setVariationBase(prevEvents.length > 0)
    const next: Record<string, number | null> = {
      linkedin: null,
      telegram: null,
      facebook: null,
    }
    for (const key of NETWORK_ORDER) {
      const meta = NETWORK_META[key]
      const c = curEvents.filter((ev) => meta.match(ev.channel)).length
      const p = prevEvents.filter((ev) => meta.match(ev.channel)).length
      next[key] = p > 0 ? Math.round(((c - p) / p) * 100) : null
    }
    setVariation(next)
  }, [events])

  const fmtVar = (v: number | null) => {
    if (v === null) return '—'
    if (v > 0) return `▲ ${v}%`
    if (v < 0) return `▼ ${Math.abs(v)}%`
    return '= 0%'
  }

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Share2 className="h-4 w-4 text-primary" aria-hidden />
              Engajamento por rede de publicação
            </CardTitle>
            <CardDescription className="text-xs">
              Compartilhamentos reais registrados via conta conectada (LinkedIn, Telegram e Facebook
              — as redes integradas no Ctlabs).
            </CardDescription>
          </div>
          {bestNetwork && (
            <Badge
              variant="outline"
              className="shrink-0 gap-1 border-amber-300 bg-amber-50 text-[10px] text-amber-700"
            >
              <Trophy className="h-3 w-3" aria-hidden />
              Melhor rede: {bestNetwork.label}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="py-4 text-center text-xs text-muted-foreground animate-pulse">
            Carregando compartilhamentos...
          </p>
        ) : total === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Nenhum compartilhamento registrado ainda. Publique via conta conectada para ver o
            comparativo por rede aqui.
          </p>
        ) : (
          <div className="space-y-3">
            {byNetwork.map((n) => {
              const rate = hasPublishedBase ? (n.count / publishedPostsInPeriod!) * 100 : null
              return (
                <div key={n.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium">
                      {n.icon}
                      {n.label}
                      {bestNetwork?.key === n.key && (
                        <Trophy className="h-3 w-3 text-amber-500" aria-label="melhor rede" />
                      )}
                    </span>
                    <span className="text-muted-foreground flex items-center gap-2">
                      <span>
                        {n.count > 0 ? n.count : '—'}
                        {n.count > 0 && total > 0 && (
                          <span className="ml-1 text-[10px]">
                            ({Math.round((n.count / total) * 100)}%)
                          </span>
                        )}
                      </span>
                      <span
                        className="text-[10px] hidden sm:inline"
                        title="Taxa: compartilhamentos ÷ posts publicados no período"
                      >
                        taxa {hasPublishedBase && n.count > 0 ? `${rate!.toFixed(1)}%` : '—'}
                      </span>
                      <span
                        className="text-[10px] inline-flex items-center gap-0.5"
                        title="Últimos 30 dias vs. 30 anteriores"
                      >
                        {variation[n.key] !== null && variation[n.key]! > 0 && (
                          <TrendingUp className="h-3 w-3 text-emerald-600" aria-hidden />
                        )}
                        {variation[n.key] !== null && variation[n.key]! < 0 && (
                          <TrendingDown className="h-3 w-3 text-red-500" aria-hidden />
                        )}
                        {fmtVar(variation[n.key])}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#4d0cff] transition-all"
                      style={{ width: `${total > 0 ? (n.count / total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )
            })}
            {other > 0 && (
              <div className="flex items-center justify-between border-t border-border/60 pt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" aria-hidden />
                  Outros canais
                </span>
                <span>{other}</span>
              </div>
            )}
            {!variationBase && (
              <p className="pt-1 text-[10px] text-muted-foreground">
                Variação 30d vs 30d anteriores: sem registros no período anterior para comparar.
              </p>
            )}
            {!hasPublishedBase && (
              <p className="text-[10px] text-muted-foreground">
                Taxa por rede: sem posts publicados na janela do relatório para dividir.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default NetworkShareComparison
