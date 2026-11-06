import { useState, useEffect } from 'react'
import {
  Sparkles,
  TrendingUp,
  Clock,
  HelpCircle,
  Video,
  Music,
  Users,
  DollarSign,
  Package,
  Layers,
  Tag,
  ArrowRight,
  Lightbulb,
  CheckCircle2,
  Lock,
  ExternalLink,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  getCreatorIntelligence,
  CreatorIntelligenceData,
  ContentPublishSuggestion,
  MonetizationSuggestion,
} from '@/services/creatorIntelligence'

interface Props {
  creatorId: string
  onOpenCreatePost?: (initialData?: any) => void
  onOpenBundleDialog?: () => void
  onOpenTiersDialog?: () => void
  onOpenCouponDialog?: () => void
  onOpenTipSettings?: () => void
  onSwitchTab?: (tabKey: string) => void
  onNavigate?: (path: string) => void
}

export function CreatorSuggestionsSection({
  creatorId,
  onOpenCreatePost,
  onOpenBundleDialog,
  onOpenTiersDialog,
  onOpenCouponDialog,
  onOpenTipSettings,
  onSwitchTab,
  onNavigate,
}: Props) {
  const [data, setData] = useState<CreatorIntelligenceData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!creatorId) return
    let isMounted = true

    getCreatorIntelligence(creatorId)
      .then((res) => {
        if (isMounted) {
          setData(res)
          setLoading(false)
        }
      })
      .catch(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [creatorId])

  const handleContentAction = (sug: ContentPublishSuggestion) => {
    if (onOpenCreatePost) {
      onOpenCreatePost(sug.initialData)
    }
  }

  const handleMonetizeAction = (sug: MonetizationSuggestion) => {
    if (sug.category === 'bundle' && onOpenBundleDialog) {
      onOpenBundleDialog()
      return
    }
    if (sug.category === 'subscription_tier' && onOpenTiersDialog) {
      onOpenTiersDialog()
      return
    }
    if (sug.category === 'coupon' && onOpenCouponDialog) {
      onOpenCouponDialog()
      return
    }
    if (sug.category === 'sponsored' && onOpenCreatePost) {
      onOpenCreatePost({
        isSponsored: true,
        sponsorName: 'Parceiro Oficial',
        suggestedText: 'Parceria oficial com [Nome da Marca]. Confira as novidades!',
      })
      return
    }
    if (sug.actionPath && onNavigate) {
      onNavigate(sug.actionPath)
      return
    }
    if (sug.actionTab && onSwitchTab) {
      onSwitchTab(sug.actionTab)
      return
    }
    if (onOpenCreatePost) {
      onOpenCreatePost()
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-48 rounded-2xl bg-muted/40 animate-pulse border border-border" />
        <div className="h-48 rounded-2xl bg-muted/40 animate-pulse border border-border" />
      </div>
    )
  }

  const contentSuggestions = data?.contentSuggestions || []
  const monetizationSuggestions = data?.monetizationSuggestions || []

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Bloco 1: Sugestões para Você Publicar */}
      {/* ------------------------------------------------------------------ */}
      <Card className="rounded-3xl border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="p-5 pb-3 border-b border-border bg-gradient-to-r from-blue-50/50 via-transparent to-transparent dark:from-blue-950/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Lightbulb className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-black tracking-tight text-foreground flex items-center gap-2">
                  Sugestões para você publicar
                  <Badge className="bg-blue-600 hover:bg-blue-600 text-white text-[10px] font-bold">
                    IA &amp; Dados Reais
                  </Badge>
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Ideias calculadas a partir do engajamento dos seus posts, tendências e formatos
                </p>
              </div>
            </div>

            {data?.statsSummary && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 rounded-full px-3 py-1 self-start sm:self-auto">
                <Clock className="h-3.5 w-3.5 text-blue-500" />
                <span>
                  Melhor horário:{' '}
                  <b className="text-foreground">
                    {data.statsSummary.bestDayOfWeekLabel} às {data.statsSummary.bestHourLabel}
                  </b>
                </span>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5 pt-4">
          {contentSuggestions.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground rounded-2xl bg-muted/20 border border-border/60 p-6 space-y-2">
              <Sparkles className="mx-auto h-8 w-8 text-blue-500 opacity-60" />
              <p className="font-bold text-foreground text-sm">Pronto para começar!</p>
              <p className="max-w-md mx-auto">
                Publique seu primeiro conteúdo para desbloquear sugestões inteligentes de horário,
                tendências e formatos adaptados ao seu público.
              </p>
              <div className="pt-2">
                <Button
                  size="sm"
                  onClick={() => onOpenCreatePost?.()}
                  className="rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  Criar Primeiro Post
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {contentSuggestions.map((sug) => {
                const getIcon = () => {
                  switch (sug.category) {
                    case 'trending_hashtag':
                      return <TrendingUp className="h-4 w-4 text-emerald-500" />
                    case 'best_schedule':
                      return <Clock className="h-4 w-4 text-blue-500" />
                    case 'missing_format':
                      return <Sparkles className="h-4 w-4 text-amber-500" />
                    case 'community_trend':
                      return <Users className="h-4 w-4 text-purple-500" />
                    default:
                      return <Sparkles className="h-4 w-4 text-[#4d0cff]" />
                  }
                }

                return (
                  <div
                    key={sug.id}
                    className="flex flex-col justify-between rounded-2xl border border-border/80 bg-muted/20 p-4 transition hover:border-blue-400/50 hover:bg-muted/40"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="grid h-7 w-7 place-items-center rounded-lg bg-background border border-border/60">
                            {getIcon()}
                          </div>
                          <h4 className="text-xs font-black text-foreground line-clamp-1">
                            {sug.title}
                          </h4>
                        </div>
                      </div>

                      <p className="text-xs text-foreground/90 font-medium leading-relaxed">
                        {sug.description}
                      </p>

                      <div className="rounded-xl bg-background/80 border border-border/60 p-2 text-[11px] text-muted-foreground">
                        <span className="font-bold text-foreground">Motivo: </span>
                        {sug.reason}
                      </div>
                    </div>

                    <div className="pt-3 mt-2 border-t border-border/40 flex justify-end">
                      <Button
                        size="sm"
                        onClick={() => handleContentAction(sug)}
                        className="rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 h-8 px-3"
                      >
                        {sug.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ------------------------------------------------------------------ */}
      {/* Bloco 2: Sugestões de Monetização */}
      {/* ------------------------------------------------------------------ */}
      <Card className="rounded-3xl border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="p-5 pb-3 border-b border-border bg-gradient-to-r from-emerald-50/50 via-transparent to-transparent dark:from-emerald-950/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <DollarSign className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-black tracking-tight text-foreground flex items-center gap-2">
                  Sugestões de monetização
                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px] font-bold">
                    Receita Extra
                  </Badge>
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Recomendações acionáveis para transformar engajamento em apoio financeiro
                  recorrente
                </p>
              </div>
            </div>

            <span className="text-[11px] text-muted-foreground italic">
              * Cobranças e assinaturas continuam simuladas no ambiente Ctlabs
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-5 pt-4">
          {monetizationSuggestions.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground rounded-2xl bg-muted/20 border border-border/60 p-6 space-y-2">
              <DollarSign className="mx-auto h-8 w-8 text-emerald-500 opacity-60" />
              <p className="font-bold text-foreground text-sm">Tudo configurado com sucesso</p>
              <p className="max-w-md mx-auto">
                Seus canais de monetização e planos já estão ativos. Novas oportunidades serão
                sugeridas conforme sua comunidade interage.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {monetizationSuggestions.map((sug) => {
                const getIcon = () => {
                  switch (sug.category) {
                    case 'bundle':
                      return <Package className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    case 'subscription_tier':
                      return <Layers className="h-4 w-4 text-[#4d0cff]" />
                    case 'paid_group':
                      return <Users className="h-4 w-4 text-amber-500" />
                    case 'coupon':
                      return <Tag className="h-4 w-4 text-rose-500" />
                    default:
                      return <Sparkles className="h-4 w-4 text-emerald-500" />
                  }
                }

                return (
                  <div
                    key={sug.id}
                    className="flex flex-col justify-between rounded-2xl border border-border/80 bg-muted/20 p-4 transition hover:border-emerald-400/50 hover:bg-muted/40"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="grid h-7 w-7 place-items-center rounded-lg bg-background border border-border/60">
                            {getIcon()}
                          </div>
                          <h4 className="text-xs font-black text-foreground line-clamp-1">
                            {sug.title}
                          </h4>
                        </div>
                        {sug.badgeText && (
                          <Badge
                            variant="secondary"
                            className="text-[9px] font-bold uppercase tracking-wider shrink-0 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            {sug.badgeText}
                          </Badge>
                        )}
                      </div>

                      <p className="text-xs text-foreground/90 font-medium leading-relaxed">
                        {sug.description}
                      </p>

                      <div className="rounded-xl bg-background/80 border border-border/60 p-2 text-[11px] text-muted-foreground">
                        <span className="font-bold text-foreground">Motivo: </span>
                        {sug.reason}
                      </div>
                    </div>

                    <div className="pt-3 mt-2 border-t border-border/40 flex justify-end">
                      <Button
                        size="sm"
                        onClick={() => handleMonetizeAction(sug)}
                        className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 h-8 px-3"
                      >
                        {sug.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
