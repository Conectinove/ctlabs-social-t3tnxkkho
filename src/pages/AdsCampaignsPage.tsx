import React, { useState, useEffect } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import {
  getCampaigns,
  deleteCampaign,
  exportCampaignsToCSV,
  getGoogleAdsAccountStatus,
  fetchGoogleAdsCampaigns,
  CAMPAIGN_PLATFORM_LABELS,
  CAMPAIGN_STATUS_LABELS,
  GoogleAdsRemoteCampaign,
} from '@/services/ads'
import { AdCampaign } from '@/types'
import { CampaignsDashboardMetrics } from '@/components/CampaignsDashboardMetrics'
import { CreateEditCampaignDialog } from '@/components/CreateEditCampaignDialog'
import {
  Megaphone,
  Plus,
  Download,
  Link2,
  Trash2,
  Edit2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Heart,
  MessageCircle,
  Sparkles,
  TrendingUp,
  RefreshCw,
  Search,
} from 'lucide-react'

export function AdsCampaignsPage() {
  const { toast } = useToast()

  const [campaigns, setCampaigns] = useState<AdCampaign[]>([])
  const [remoteGoogleAds, setRemoteGoogleAds] = useState<GoogleAdsRemoteCampaign[]>([])
  const [isGoogleAdsConnected, setIsGoogleAdsConnected] = useState<boolean>(false)
  const [googleAdsError, setGoogleAdsError] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshingRemote, setRefreshingRemote] = useState<boolean>(false)

  // Dialogs
  const [createEditDialogOpen, setCreateEditDialogOpen] = useState<boolean>(false)
  const [editingCampaign, setEditingCampaign] = useState<AdCampaign | null>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const [localList, adsStatus] = await Promise.all([
        getCampaigns(),
        getGoogleAdsAccountStatus(),
      ])

      setCampaigns(localList)
      setIsGoogleAdsConnected(adsStatus.connected)
      setGoogleAdsError(adsStatus.errorMessage || null)

      if (adsStatus.connected) {
        const remoteRes = await fetchGoogleAdsCampaigns(adsStatus.primaryCustomerId)
        setRemoteGoogleAds(remoteRes.campaigns)
        if (remoteRes.error) {
          setGoogleAdsError(remoteRes.error)
        }
      } else {
        setRemoteGoogleAds([])
      }
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar dados de campanhas',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleRefreshGoogleAds = async () => {
    setRefreshingRemote(true)
    try {
      const adsStatus = await getGoogleAdsAccountStatus()
      setIsGoogleAdsConnected(adsStatus.connected)
      if (adsStatus.connected) {
        const remoteRes = await fetchGoogleAdsCampaigns(adsStatus.primaryCustomerId)
        setRemoteGoogleAds(remoteRes.campaigns)
        toast({
          title: 'Google Ads sincronizado!',
          description: `${remoteRes.campaigns.length} campanhas reais atualizadas.`,
        })
      } else {
        setRemoteGoogleAds([])
      }
    } finally {
      setRefreshingRemote(false)
    }
  }

  const handleDeleteCampaign = async (campaignId: string, campaignName: string) => {
    if (!window.confirm(`Tem certeza que deseja excluir a campanha "${campaignName}"?`)) return
    try {
      await deleteCampaign(campaignId)
      toast({
        title: 'Campanha excluída',
        description: `"${campaignName}" foi removida com sucesso.`,
      })
      loadData()
    } catch {
      toast({
        title: 'Erro ao excluir campanha',
        variant: 'destructive',
      })
    }
  }

  const handleExportCSV = () => {
    exportCampaignsToCSV(campaigns)
    toast({
      title: 'Exportação iniciada',
      description: `${campaigns.length} campanhas exportadas para arquivo CSV.`,
    })
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      <PageHeader
        title="Campanhas de Anúncios & Tráfego"
        subtitle="Monitore métricas reais do Google Ads conectado e cruze desempenho com posts da comunidade"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={campaigns.length === 0}
              className="text-xs font-semibold gap-1.5 h-9"
              aria-label="Exportar campanhas em CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar CSV</span>
            </Button>

            <Button
              size="sm"
              onClick={() => {
                setEditingCampaign(null)
                setCreateEditDialogOpen(true)
              }}
              className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white text-xs font-bold gap-1.5 h-9"
              aria-label="Cadastrar nova campanha"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova Campanha</span>
            </Button>
          </div>
        }
      />

      {/* Banner de Conexão com Google Ads (Conector Oficial) */}
      <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-violet-50/40 p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#4285F4] text-white shrink-0 mt-0.5">
            <Megaphone className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-zinc-900">Integração Oficial com Google Ads</h3>
              {isGoogleAdsConnected ? (
                <Badge className="bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-200">
                  Conectado
                </Badge>
              ) : (
                <Badge variant="outline" className="text-zinc-600 border-zinc-300 text-[10px]">
                  Não conectado
                </Badge>
              )}
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed max-w-2xl">
              {isGoogleAdsConnected
                ? 'Sua conta Google Ads está conectada. As métricas de investimento, impressões, cliques e conversões abaixo são extraídas em tempo real da sua conta oficial.'
                : 'Conecte sua conta do Google Ads para puxar campanhas, investimento e conversões reais sem números simulados ou falsos.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isGoogleAdsConnected && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshGoogleAds}
              disabled={refreshingRemote}
              className="h-9 text-xs font-bold gap-1 text-zinc-700"
              aria-label="Atualizar métricas do Google Ads"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingRemote ? 'animate-spin' : ''}`} />
              <span>Sincronizar</span>
            </Button>
          )}

          <ConnectorButton
            toolkit="googleads"
            name="Google Ads"
            onConnected={() => {
              toast({
                title: 'Google Ads conectado com sucesso!',
                description: 'Buscando campanhas e métricas reais da conta.',
              })
              loadData()
            }}
            onDisconnected={() => {
              setIsGoogleAdsConnected(false)
              setRemoteGoogleAds([])
            }}
          />
        </div>
      </div>

      {googleAdsError && isGoogleAdsConnected && (
        <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            <strong>Aviso Google Ads:</strong> {googleAdsError} (Certifique-se de que a conta possui
            campanhas ativas e permissões de leitura no Google Ads API).
          </p>
        </div>
      )}

      {/* Métricas e Dashboard Consolidado */}
      <CampaignsDashboardMetrics
        campaigns={campaigns}
        remoteGoogleAds={remoteGoogleAds}
        isGoogleAdsConnected={isGoogleAdsConnected}
      />

      {/* Campanhas Reais do Google Ads (quando conectado) */}
      {isGoogleAdsConnected && (
        <Card className="border-blue-200 shadow-2xs">
          <CardHeader className="pb-3 border-b border-zinc-100 flex flex-row items-center justify-between">
            <div className="space-y-0.5">
              <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
                <span>Campanhas Reais do Google Ads Conectado</span>
                <Badge className="bg-blue-100 text-blue-800 text-[10px] font-bold border-blue-200">
                  {remoteGoogleAds.length} encontrada(s)
                </Badge>
              </CardTitle>
              <p className="text-xs text-zinc-500">
                Puxadas diretamente via Google Ads API (métricas não inventadas)
              </p>
            </div>
          </CardHeader>

          <CardContent className="p-4">
            {remoteGoogleAds.length === 0 ? (
              <div className="py-6 text-center text-zinc-400 space-y-1">
                <p className="text-xs font-medium">
                  Nenhuma campanha retornada pela conta Google Ads.
                </p>
                <p className="text-[11px] text-zinc-400">
                  Verifique se suas campanhas no Google Ads estão publicadas ou têm impressões
                  recentes.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {remoteGoogleAds.map((rc) => (
                  <div
                    key={rc.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900">{rc.name}</span>
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-blue-50 text-blue-700 border-blue-200"
                        >
                          {rc.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-500">ID da campanha: {rc.id}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Gasto</span>
                        <span className="font-bold text-zinc-900">
                          R$ {(rc.spentCents / 100).toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Impressões</span>
                        <span className="font-bold text-zinc-900">{rc.impressions}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Cliques</span>
                        <span className="font-bold text-zinc-900">{rc.clicks}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[10px]">CTR</span>
                        <span className="font-bold text-purple-700">
                          {(rc.ctr * 100).toFixed(2)}%
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Conversões</span>
                        <span className="font-bold text-emerald-600">{rc.conversions}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Campanhas do Ctlabs (Vinculadas a Posts e Redes) */}
      <Card className="border-zinc-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-zinc-100 flex flex-row items-center justify-between">
          <div className="space-y-0.5">
            <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#4d0cff]" />
              <span>Campanhas Cadastradas & Vínculos com Posts</span>
              <Badge variant="outline" className="text-xs border-zinc-200">
                {campaigns.length}
              </Badge>
            </CardTitle>
            <p className="text-xs text-zinc-500">
              Cruze investimento de campanhas pagas com o engajamento orgânico de posts do Ctlabs
              Social
            </p>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="p-4 border rounded-xl flex justify-between">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-5 w-24" />
                </div>
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <div className="py-10 text-center text-zinc-400 space-y-3">
              <Megaphone className="h-8 w-8 mx-auto text-zinc-300" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-zinc-800">Nenhuma campanha cadastrada</h4>
                <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                  Cadastre suas campanhas de anúncios (Google Ads, Instagram, Facebook ou TikTok) e
                  vincule a um post para acompanhar o impacto.
                </p>
              </div>
              <Button
                onClick={() => {
                  setEditingCampaign(null)
                  setCreateEditDialogOpen(true)
                }}
                className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white text-xs font-bold gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Cadastrar Primeira Campanha
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c) => {
                const platMeta = CAMPAIGN_PLATFORM_LABELS[c.platform] || {
                  label: c.platform,
                  color: '#6b7280',
                  badgeClass: 'bg-zinc-100 text-zinc-700',
                }
                const statusMeta = CAMPAIGN_STATUS_LABELS[c.status] || {
                  label: c.status,
                  badgeClass: 'bg-zinc-100 text-zinc-700',
                }
                const linkedPost = c.expand?.post

                return (
                  <Card
                    key={c.id}
                    className="border-zinc-200 hover:border-zinc-300 transition shadow-2xs"
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-zinc-900">{c.name}</h4>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold ${platMeta.badgeClass}`}
                          >
                            {platMeta.label}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingCampaign(c)
                              setCreateEditDialogOpen(true)
                            }}
                            className="h-8 w-8 p-0 text-zinc-500 hover:text-zinc-900"
                            aria-label={`Editar ${c.name}`}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteCampaign(c.id, c.name)}
                            className="h-8 w-8 p-0 text-zinc-400 hover:text-rose-600"
                            aria-label={`Excluir ${c.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* Métricas da campanha */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 border-t border-zinc-100 text-xs">
                        <div className="p-2 rounded-lg bg-zinc-50/70 border border-zinc-100">
                          <span className="text-[10px] text-zinc-400 block font-medium">
                            Orçamento
                          </span>
                          <span className="font-bold text-zinc-900">
                            R$ {((c.budget_cents || 0) / 100).toFixed(2).replace('.', ',')}
                          </span>
                        </div>

                        <div className="p-2 rounded-lg bg-zinc-50/70 border border-zinc-100">
                          <span className="text-[10px] text-zinc-400 block font-medium">
                            Investido
                          </span>
                          <span className="font-bold text-zinc-900">
                            R$ {((c.spent_cents || 0) / 100).toFixed(2).replace('.', ',')}
                          </span>
                        </div>

                        <div className="p-2 rounded-lg bg-zinc-50/70 border border-zinc-100">
                          <span className="text-[10px] text-zinc-400 block font-medium">
                            Impressões
                          </span>
                          <span className="font-bold text-zinc-900">{c.impressions || 0}</span>
                        </div>

                        <div className="p-2 rounded-lg bg-zinc-50/70 border border-zinc-100">
                          <span className="text-[10px] text-zinc-400 block font-medium">
                            Cliques
                          </span>
                          <span className="font-bold text-zinc-900">{c.clicks || 0}</span>
                        </div>

                        <div className="p-2 rounded-lg bg-emerald-50/60 border border-emerald-100">
                          <span className="text-[10px] text-emerald-800 block font-bold">
                            Conversões
                          </span>
                          <span className="font-bold text-emerald-700">{c.conversions || 0}</span>
                        </div>
                      </div>

                      {/* Vínculo com Post Nativo do Ctlabs */}
                      {linkedPost ? (
                        <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <div className="p-1.5 rounded-lg bg-[#4d0cff] text-white shrink-0 mt-0.5">
                              <Link2 className="h-3.5 w-3.5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-violet-950">
                                <span>Post do Ctlabs Vinculado:</span>
                                <span className="text-zinc-600 font-normal">
                                  {linkedPost.title || linkedPost.content.slice(0, 40) + '...'}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500">
                                Engajamento orgânico gerado pelo tráfego pago
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-zinc-700 pl-6 sm:pl-0">
                            <span className="flex items-center gap-1" title="Visualizações">
                              <Eye className="h-3.5 w-3.5 text-blue-500" />
                              <strong className="font-bold">
                                {(linkedPost as any).views_count ?? 0}
                              </strong>
                            </span>
                            <span className="flex items-center gap-1" title="Curtidas">
                              <Heart className="h-3.5 w-3.5 text-rose-500" />
                              <strong className="font-bold">{linkedPost.likes_count || 0}</strong>
                            </span>
                            <span className="flex items-center gap-1" title="Comentários">
                              <MessageCircle className="h-3.5 w-3.5 text-purple-500" />
                              <strong className="font-bold">
                                {linkedPost.comments_count || 0}
                              </strong>
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                          <Link2 className="h-3 w-3" />
                          <span>Nenhum post do Ctlabs vinculado a esta campanha.</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Criar/Editar Campanha */}
      <CreateEditCampaignDialog
        campaign={editingCampaign}
        open={createEditDialogOpen}
        onOpenChange={setCreateEditDialogOpen}
        onSuccess={() => loadData()}
      />
    </div>
  )
}
export default AdsCampaignsPage
