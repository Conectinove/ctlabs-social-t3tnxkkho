import React, { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Trophy, Download, Sparkles, TrendingUp, DollarSign } from 'lucide-react'
import { formatBRL } from '@/lib/monetization'
import { avatarUrl, fileUrl } from '@/lib/media'
import { SalesReportCreator, exportCreatorsRankingToCSV } from '@/services/salesReports'

interface CreatorsRankingSectionProps {
  creators: SalesReportCreator[]
  loading?: boolean
  referenceLabel?: string
  periodLabel?: string
  limit?: number
  showHeaderExport?: boolean
  onRefresh?: () => Promise<void> | void
}

export const CreatorsRankingSection: React.FC<CreatorsRankingSectionProps> = ({
  creators,
  loading,
  referenceLabel = 'Período Atual',
  periodLabel,
  limit,
  showHeaderExport = false,
  onRefresh,
}) => {
  const activeLabel = periodLabel || referenceLabel
  const displayedCreators = useMemo(() => {
    if (!limit) return creators
    return creators.slice(0, limit)
  }, [creators, limit])

  const top3 = useMemo(() => {
    return displayedCreators.slice(0, 3)
  }, [displayedCreators])

  const handleExportCSV = () => {
    exportCreatorsRankingToCSV({
      creators: displayedCreators,
      referenceLabel: activeLabel,
      filename: `ranking-criadores-${activeLabel.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    })
  }

  const getPositionBadge = (pos: number) => {
    if (pos === 1) return <span className="text-xl">🥇</span>
    if (pos === 2) return <span className="text-xl">🥈</span>
    if (pos === 3) return <span className="text-xl">🥉</span>
    return <span className="text-xs font-bold text-muted-foreground w-6 text-center">{pos}º</span>
  }

  if (loading) {
    return (
      <Card className="border shadow-sm">
        <CardContent className="py-12 text-center text-xs text-muted-foreground animate-pulse">
          Calculando ranking consolidado dos criadores...
        </CardContent>
      </Card>
    )
  }

  if (displayedCreators.length === 0) {
    return (
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            Ranking de Criadores por Receita
          </CardTitle>
          <CardDescription className="text-xs">
            Nenhuma receita simulada gerada para os filtros e período ativos.
          </CardDescription>
        </CardHeader>
        <CardContent className="py-8 text-center text-xs text-muted-foreground">
          Assim que ocorrerem vendas simuladas ou desbloqueios de posts, os criadores mais rentáveis
          aparecerão aqui.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              Ranking de Criadores por Receita (Simulado)
            </CardTitle>
            <CardDescription className="text-xs">
              Consolidado somando todas as fontes: assinaturas, posts, combos, gorjetas,
              marketplace, eventos, grupos e Instagram
            </CardDescription>
          </div>
          {showHeaderExport && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="gap-2 text-xs h-8 shadow-sm self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Ranking CSV
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Pódio visual do Top 3 */}
        {top3.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {top3.map((c, idx) => {
              const pos = idx + 1
              const bgGradient =
                pos === 1
                  ? 'from-amber-500/10 via-amber-500/5 to-transparent border-amber-500/30'
                  : pos === 2
                    ? 'from-slate-400/10 via-slate-400/5 to-transparent border-slate-400/30'
                    : 'from-amber-700/10 via-amber-700/5 to-transparent border-amber-700/30'

              return (
                <div
                  key={c.userId || idx}
                  className={`relative p-4 rounded-xl border bg-gradient-to-b ${bgGradient} flex flex-col justify-between`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{pos === 1 ? '🥇' : pos === 2 ? '🥈' : '🥉'}</span>
                      <Badge variant="secondary" className="text-[10px] font-semibold">
                        {pos}º Lugar
                      </Badge>
                    </div>
                    <Badge variant="outline" className="text-[9px]">
                      {c.transactions_count} transações
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3 my-3">
                    <Avatar className="w-10 h-10 border shadow-sm">
                      <AvatarImage
                        src={
                          c.avatar && c.userId
                            ? fileUrl('users', c.userId, c.avatar)
                            : avatarUrl(
                                c.userId
                                  ? ({
                                      id: c.userId,
                                      avatar: c.avatar,
                                      username: c.username,
                                    } as any)
                                  : null,
                              )
                        }
                        alt={c.name || c.username}
                      />
                      <AvatarFallback className="text-xs font-bold">
                        {(c.name || c.username || 'CR').slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm truncate text-foreground">
                        {c.name || 'Criador'}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        @{c.username || 'usuario'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border/50 flex items-baseline justify-between">
                    <span className="text-[11px] text-muted-foreground">Total Faturado</span>
                    <div className="text-right">
                      <span className="font-bold text-base text-foreground">
                        {formatBRL(c.total_cents)}
                      </span>
                      <span className="block text-[9px] text-muted-foreground">simulado</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Tabela detalhada completa */}
        <div className="divide-y text-xs">
          <div className="py-2 flex items-center justify-between text-muted-foreground font-semibold px-2">
            <span className="w-12 text-center">Posição</span>
            <span className="flex-1 px-3">Criador</span>
            <span className="w-24 text-right">Transações</span>
            <span className="w-32 text-right">Receita Total</span>
          </div>

          {displayedCreators.map((c, idx) => {
            const pos = idx + 1
            const isPodium = pos <= 3
            return (
              <div
                key={c.userId || idx}
                className={`py-3 px-2 flex items-center justify-between transition-colors hover:bg-muted/40 rounded-lg ${
                  isPodium ? 'bg-muted/10' : ''
                }`}
              >
                <div className="w-12 flex justify-center items-center">{getPositionBadge(pos)}</div>

                <div className="flex-1 px-3 flex items-center gap-2.5 min-w-0">
                  <Avatar className="w-8 h-8 shrink-0 border">
                    <AvatarImage
                      src={
                        c.avatar && c.userId
                          ? fileUrl('users', c.userId, c.avatar)
                          : avatarUrl(
                              c.userId
                                ? ({ id: c.userId, avatar: c.avatar, username: c.username } as any)
                                : null,
                            )
                      }
                      alt={c.name || c.username}
                    />
                    <AvatarFallback className="text-[10px] font-bold">
                      {(c.name || c.username || 'CR').slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{c.name || 'Criador'}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      @{c.username || 'usuario'}
                    </p>
                  </div>
                </div>

                <div className="w-24 text-right">
                  <span className="font-medium text-foreground">{c.transactions_count}</span>
                  <span className="block text-[10px] text-muted-foreground">vendas</span>
                </div>

                <div className="w-32 text-right">
                  <span className="font-bold text-foreground">{formatBRL(c.total_cents)}</span>
                  <span className="block text-[10px] text-muted-foreground">simulado</span>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
export default CreatorsRankingSection
