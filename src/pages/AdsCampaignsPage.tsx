import { useCallback, useEffect, useState } from 'react'
import {
  getCreatorFacebookInfo,
  getCreatorInstagramInfo,
  getCreatorLinkedInInfo,
  type CreatorFacebookInfo,
  type CreatorInstagramInfo,
  type CreatorLinkedInInfo,
} from '@/services/creator'
import {
  CAMPAIGN_PLATFORM_LABELS,
  CAMPAIGN_STATUS_LABELS,
  fetchGoogleAdsCampaigns,
  fetchMetaAdsCampaigns,
  getCampaigns,
  deleteCampaign,
  type CampaignReportSocialColumn,
} from '@/services/ads'
import type { GoogleAdsRemoteCampaign, MetaAdsRemoteCampaign } from '@/services/ads'
import type { AdCampaign } from '@/types'
import { CampaignReportsSection } from '@/components/ads/CampaignReportsSection'
import { DataSourceSection } from '@/components/ads/DataSourceSection'
import { PlatformComparison } from '@/components/ads/PlatformComparison'
import { PerformanceReport } from '@/components/ads/PerformanceReport'
import { CampaignsRoiDashboard } from '@/components/ads/CampaignsRoiDashboard'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { CampaignsDashboardMetrics } from '@/components/CampaignsDashboardMetrics'
import { CreateEditCampaignDialog } from '@/components/CreateEditCampaignDialog'
import { PageHeader } from '@/components/PageHeader'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Facebook,
  Instagram,
  Linkedin,
  BarChart3,
  AlertCircle,
  Loader2,
  Edit2,
  Trash2,
  Plus,
  Link2,
  Eye,
  Heart,
  MessageCircle,
  Megaphone,
} from 'lucide-react'

type AdsPlatform = 'google' | 'meta'

/** Página de Anúncios: campanhas cadastradas, alternância Google/Meta Ads e relatórios personalizados. */
export function AdsCampaignsPage() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [campaigns, setCampaigns] = useState<AdCampaign[]>([])

  const [platform, setPlatform] = useState<AdsPlatform>('google')
  const [googleAdsConnected, setGoogleAdsConnected] = useState(false)
  const [facebookConnected, setFacebookConnected] = useState(false)

  const [remoteGoogleAds, setRemoteGoogleAds] = useState<GoogleAdsRemoteCampaign[]>([])
  const [remoteMetaAds, setRemoteMetaAds] = useState<MetaAdsRemoteCampaign[]>([])
  const [remoteError, setRemoteError] = useState<string | null>(null)
  const [remoteLoading, setRemoteLoading] = useState(false)

  const [createEditDialogOpen, setCreateEditDialogOpen] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState<AdCampaign | null>(null)
  const [deletingCampaign, setDeletingCampaign] = useState<AdCampaign | null>(null)

  // Seguidores reais das redes sociais conectadas (colunas do relatório)
  const [socialColumns, setSocialColumns] = useState<CampaignReportSocialColumn[]>([])
  const [socialConnectedTick, setSocialConnectedTick] = useState(0)

  const loadSocialColumns = useCallback(async () => {
    const [fb, ig, li] = await Promise.all([
      getCreatorFacebookInfo().catch<CreatorFacebookInfo>(() => ({ connected: false })),
      getCreatorInstagramInfo().catch<CreatorInstagramInfo>(() => ({ connected: false })),
      getCreatorLinkedInInfo().catch<CreatorLinkedInInfo>(() => ({ connected: false })),
    ])
    setSocialColumns([
      {
        key: 'facebook',
        label: 'Facebook',
        connected: Boolean(fb?.connected),
        detail: fb?.connected && fb.pageName ? fb.pageName : undefined,
        followersCount: fb?.followersCount ?? null,
      },
      {
        key: 'instagram',
        label: 'Instagram',
        connected: Boolean(ig?.connected),
        detail: ig?.connected && ig.username ? `@${ig.username}` : undefined,
        followersCount: ig?.followersCount ?? null,
      },
      {
        key: 'linkedin',
        label: 'LinkedIn',
        connected: Boolean(li?.connected),
        detail: li?.connected && li.vanityName ? `@${li.vanityName}` : undefined,
        followersCount: li?.followersCount ?? null,
      },
    ])
  }, [])

  useEffect(() => {
    loadSocialColumns()
    // Recarrega seguidores quando qualquer rede social é (des)conectada
  }, [loadSocialColumns, socialConnectedTick])

  const loadData = useCallback(async () => {
    setLoading(true)
    const list = await getCampaigns()
    setCampaigns(list)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  /** Carrega as campanhas reais do Google Ads, apenas quando a conta está conectada. */
  const loadGoogleCampaigns = useCallback(async () => {
    if (!googleAdsConnected) {
      setRemoteGoogleAds([])
      return
    }
    setRemoteLoading(true)
    try {
      const { campaigns, error } = await fetchGoogleAdsCampaigns()
      setRemoteGoogleAds(campaigns)
      if (error) setRemoteError(error)
    } catch (err) {
      setRemoteError(
        err instanceof Error ? err.message : 'Não foi possível carregar as campanhas do Google.',
      )
    } finally {
      setRemoteLoading(false)
    }
  }, [googleAdsConnected])

  /** Carrega as campanhas reais da Meta Ads, apenas quando a conta está conectada. */
  const loadMetaCampaigns = useCallback(async () => {
    if (!facebookConnected) {
      setRemoteMetaAds([])
      return
    }
    setRemoteLoading(true)
    try {
      const { campaigns, error } = await fetchMetaAdsCampaigns()
      setRemoteMetaAds(campaigns)
      if (error) setRemoteError(error)
    } catch (err) {
      setRemoteError(
        err instanceof Error ? err.message : 'Não foi possível carregar as campanhas da Meta.',
      )
    } finally {
      setRemoteLoading(false)
    }
  }, [facebookConnected])

  useEffect(() => {
    loadGoogleCampaigns()
  }, [loadGoogleCampaigns])

  useEffect(() => {
    loadMetaCampaigns()
  }, [loadMetaCampaigns])

  const handleDeleteCampaign = async () => {
    if (!deletingCampaign) return
    const ok = await deleteCampaign(deletingCampaign.id)
    if (ok) {
      toast({ title: 'Campanha excluída', description: `"${deletingCampaign.name}" removida.` })
      loadData()
    } else {
      toast({ title: 'Erro ao excluir campanha', variant: 'destructive' })
    }
    setDeletingCampaign(null)
  }

  const connected = platform === 'google' ? googleAdsConnected : facebookConnected
  const remoteCampaigns = platform === 'google' ? remoteGoogleAds : remoteMetaAds
  const platformName = platform === 'google' ? 'Google Ads' : 'Meta Ads'
  const toolkit = platform === 'google' ? 'googleads' : 'facebook'

  return (
    <div className="space-y-4">
      <PageHeader
        title="Anúncios"
        description="Campanhas pagas de Google Ads, Meta (Facebook/Instagram) e outras plataformas, com relatórios personalizados"
      />

      {/* Alternância de plataforma + botões de conexão */}
      <Card className="border-zinc-200 shadow-2xs">
        <CardContent className="p-4 space-y-3">
          <div
            role="tablist"
            aria-label="Plataforma de anúncios"
            className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1"
          >
            {(
              [
                { key: 'google', label: 'Google Ads', icon: BarChart3 },
                { key: 'meta', label: 'Meta Ads', icon: Facebook },
              ] as const
            ).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                role="tab"
                aria-selected={platform === key}
                onClick={() => setPlatform(key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  platform === key
                    ? 'bg-[#4d0cff] text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ConnectorButton
              key={toolkit}
              toolkit={toolkit}
              name={platformName}
              onConnected={() => {
                if (platform === 'google') setGoogleAdsConnected(true)
                else setFacebookConnected(true)
              }}
              onDisconnected={() => {
                if (platform === 'google') {
                  setGoogleAdsConnected(false)
                  setRemoteGoogleAds([])
                } else {
                  setFacebookConnected(false)
                  setRemoteMetaAds([])
                }
              }}
            />
            <span className="text-[11px] text-zinc-500">
              {connected
                ? `Conta conectada — exibindo campanhas reais do ${platformName}.`
                : `Conecte sua conta do ${platformName} para puxar campanhas e métricas reais (nenhum número é simulado).`}
            </span>
          </div>

          {/* Redes sociais (colunas dos relatórios) */}
          <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
            <span className="text-[11px] font-bold text-zinc-600">Redes sociais:</span>
            {(
              [
                { key: 'facebook', label: 'Facebook', icon: Facebook },
                { key: 'instagram', label: 'Instagram', icon: Instagram },
                { key: 'linkedin', label: 'LinkedIn', icon: Linkedin },
              ] as const
            ).map(({ key, label, icon: Icon }) => (
              <div key={key} className="inline-flex items-center gap-1.5">
                <ConnectorButton
                  toolkit={key}
                  name={label}
                  onConnected={() => setSocialConnectedTick((t) => t + 1)}
                  onDisconnected={() => setSocialConnectedTick((t) => t + 1)}
                />
              </div>
            ))}
          </div>

          {remoteError && (
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                <strong>Aviso {platformName}:</strong> {remoteError}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Campanhas remotas da plataforma conectada */}
      {connected && (
        <Card className="border-zinc-200 shadow-2xs">
          <CardHeader className="pb-3 border-b border-zinc-100 flex flex-row items-center justify-between">
            <div className="space-y-0.5">
              <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    platform === 'google' ? 'bg-[#4285F4]' : 'bg-[#1877F2]'
                  }`}
                />
                <span>Campanhas Reais do {platformName} Conectado</span>
                <Badge variant="outline" className="text-[10px] border-zinc-200">
                  {remoteCampaigns.length} encontrada(s)
                </Badge>
              </CardTitle>
              <p className="text-xs text-zinc-500">
                Puxadas diretamente da API da plataforma (métricas não inventadas)
              </p>
            </div>
          </CardHeader>

          <CardContent className="p-4">
            {remoteLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-xl" />
                ))}
              </div>
            ) : remoteCampaigns.length === 0 ? (
              <div className="py-6 text-center text-zinc-400 space-y-1">
                <p className="text-xs font-medium">
                  Nenhuma campanha retornada pela conta {platformName}.
                </p>
                <p className="text-[11px] text-zinc-400">
                  Verifique se suas campanhas estão ativas ou tiveram impressões recentes.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {remoteCampaigns.map((rc) => (
                  <div
                    key={rc.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900">{rc.name}</span>
                        <Badge variant="outline" className="text-[10px] border-zinc-200">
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

      <PlatformComparison
        remoteGoogleAds={remoteGoogleAds}
        remoteMetaAds={remoteMetaAds}
        isGoogleConnected={googleAdsConnected}
        isMetaConnected={facebookConnected}
        campaigns={campaigns}
      />

      <PerformanceReport campaigns={campaigns} loading={loading} />

      <CampaignsRoiDashboard campaigns={campaigns} loading={loading} />

      <CampaignsDashboardMetrics
        campaigns={campaigns}
        remoteGoogleAds={remoteGoogleAds}
        isGoogleAdsConnected={googleAdsConnected}
        remoteMetaAds={remoteMetaAds}
        isMetaAdsConnected={facebookConnected}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DataSourceSection
          toolkit="google_analytics"
          title="Google Analytics"
          description="Sessões, usuários e visualizações de página dos últimos 28 dias, direto da propriedade da sua conta."
        />
        <DataSourceSection
          toolkit="mailchimp"
          title="Mailchimp"
          description="Listas de contatos, membros e campanhas recentes da sua conta Mailchimp."
        />
      </div>

      <CampaignReportsSection
        campaigns={campaigns}
        socialColumns={socialColumns}
        dataSourceSection={
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 pb-1">
            <DataSourceSection
              toolkit="google_analytics"
              title="Google Analytics"
              description="Sessões, usuários e visualizações de página dos últimos 28 dias, direto da propriedade da sua conta."
            />
            <DataSourceSection
              toolkit="mailchimp"
              title="Mailchimp"
              description="Listas de contatos, membros e campanhas recentes da sua conta Mailchimp."
            />
          </div>
        }
      />

      {/* Campanhas cadastradas no Ctlabs Social */}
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
                const platMeta = CAMPAIGN_PLATFORM_LABELS[
                  c.platform as keyof typeof CAMPAIGN_PLATFORM_LABELS
                ] || {
                  label: c.platform,
                  color: '#6b7280',
                  badgeClass: 'bg-zinc-100 text-zinc-700',
                }
                const statusMeta = CAMPAIGN_STATUS_LABELS[
                  c.status as keyof typeof CAMPAIGN_STATUS_LABELS
                ] || {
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
                            onClick={() => setDeletingCampaign(c)}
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

      {/* Confirmação de exclusão */}
      <AlertDialog
        open={Boolean(deletingCampaign)}
        onOpenChange={(open) => !open && setDeletingCampaign(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir campanha?</AlertDialogTitle>
            <AlertDialogDescription>
              A campanha "{deletingCampaign?.name}" será removida permanentemente. Esta ação não
              pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 hover:bg-rose-700 text-white"
              onClick={handleDeleteCampaign}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
export default AdsCampaignsPage
