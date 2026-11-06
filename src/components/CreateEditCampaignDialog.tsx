import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  createCampaign,
  updateCampaign,
  getMyPostsForCampaign,
  CreateCampaignInput,
  CAMPAIGN_PLATFORM_LABELS,
  CAMPAIGN_STATUS_LABELS,
} from '@/services/ads'
import { AdCampaign, AdCampaignPlatform, AdCampaignStatus, Post } from '@/types'
import { Megaphone, Link2, Loader2, Sparkles } from 'lucide-react'

interface CreateEditCampaignDialogProps {
  campaign: AdCampaign | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function CreateEditCampaignDialog({
  campaign,
  open,
  onOpenChange,
  onSuccess,
}: CreateEditCampaignDialogProps) {
  const { toast } = useToast()
  const isEditing = !!campaign

  const [name, setName] = useState<string>('')
  const [platform, setPlatform] = useState<AdCampaignPlatform>('google_ads')
  const [status, setStatus] = useState<AdCampaignStatus>('ativo')
  const [selectedPostId, setSelectedPostId] = useState<string>('')
  const [budgetReais, setBudgetReais] = useState<string>('0')
  const [spentReais, setSpentReais] = useState<string>('0')
  const [impressions, setImpressions] = useState<string>('0')
  const [clicks, setClicks] = useState<string>('0')
  const [conversions, setConversions] = useState<string>('0')
  const [notes, setNotes] = useState<string>('')

  const [posts, setPosts] = useState<Post[]>([])
  const [loadingPosts, setLoadingPosts] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)

  useEffect(() => {
    if (open) {
      loadPosts()
      if (campaign) {
        setName(campaign.name || '')
        setPlatform(campaign.platform || 'google_ads')
        setStatus(campaign.status || 'ativo')
        setSelectedPostId(campaign.post || '')
        setBudgetReais(campaign.budget_cents ? (campaign.budget_cents / 100).toFixed(2) : '0')
        setSpentReais(campaign.spent_cents ? (campaign.spent_cents / 100).toFixed(2) : '0')
        setImpressions(String(campaign.impressions || 0))
        setClicks(String(campaign.clicks || 0))
        setConversions(String(campaign.conversions || 0))
        setNotes(campaign.notes || '')
      } else {
        setName('')
        setPlatform('google_ads')
        setStatus('ativo')
        setSelectedPostId('')
        setBudgetReais('0')
        setSpentReais('0')
        setImpressions('0')
        setClicks('0')
        setConversions('0')
        setNotes('')
      }
    }
  }, [open, campaign])

  const loadPosts = async () => {
    setLoadingPosts(true)
    try {
      const myPosts = await getMyPostsForCampaign()
      setPosts(myPosts)
    } finally {
      setLoadingPosts(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Dê um nome para identificar sua campanha.',
        variant: 'destructive',
      })
      return
    }

    const budgetCents = Math.round(parseFloat(budgetReais.replace(',', '.')) * 100) || 0
    const spentCents = Math.round(parseFloat(spentReais.replace(',', '.')) * 100) || 0

    setSaving(true)
    try {
      if (isEditing && campaign) {
        await updateCampaign(campaign.id, {
          name: name.trim(),
          platform,
          status,
          post: selectedPostId || null,
          budget_cents: budgetCents,
          spent_cents: spentCents,
          impressions: parseInt(impressions, 10) || 0,
          clicks: parseInt(clicks, 10) || 0,
          conversions: parseInt(conversions, 10) || 0,
          notes: notes.trim() || undefined,
        })

        toast({
          title: 'Campanha atualizada',
          description: `Os dados da campanha "${name}" foram salvos com sucesso.`,
        })
      } else {
        const payload: CreateCampaignInput = {
          name: name.trim(),
          platform,
          status,
          post: selectedPostId || undefined,
          budget_cents: budgetCents,
          spent_cents: spentCents,
          impressions: parseInt(impressions, 10) || 0,
          clicks: parseInt(clicks, 10) || 0,
          conversions: parseInt(conversions, 10) || 0,
          notes: notes.trim() || undefined,
        }
        await createCampaign(payload)

        toast({
          title: 'Campanha cadastrada',
          description: `A campanha "${name}" foi vinculada com sucesso.`,
        })
      }

      onOpenChange(false)
      onSuccess?.()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar campanha',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-zinc-900">
                {isEditing ? 'Editar Campanha de Anúncios' : 'Cadastrar Campanha'}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                Acompanhe o tráfego pago e vincule a posts da comunidade para cruzar métricas.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-zinc-700">Nome da Campanha *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Lançamento Comunidade VIP - Google Ads"
              required
              className="h-10 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-zinc-700">Plataforma</Label>
              <Select
                value={platform}
                onValueChange={(val: AdCampaignPlatform) => setPlatform(val)}
              >
                <SelectTrigger className="h-10 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CAMPAIGN_PLATFORM_LABELS).map(([k, meta]) => (
                    <SelectItem key={k} value={k}>
                      {meta.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-zinc-700">Status</Label>
              <Select value={status} onValueChange={(val: AdCampaignStatus) => setStatus(val)}>
                <SelectTrigger className="h-10 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CAMPAIGN_STATUS_LABELS).map(([k, meta]) => (
                    <SelectItem key={k} value={k}>
                      {meta.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Vincular Post da Comunidade Ctlabs */}
          <div className="space-y-1.5 rounded-xl border border-violet-100 bg-violet-50/40 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-900">
              <Link2 className="h-4 w-4 text-[#4d0cff]" />
              <span>Vincular Post do Ctlabs Social (Cruzamento de Dados)</span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Associe a campanha a um post do seu perfil para cruzar visualizações, curtidas e
              engajamento orgânico com o tráfego pago.
            </p>

            <select
              value={selectedPostId}
              onChange={(e) => setSelectedPostId(e.target.value)}
              className="mt-2 w-full h-10 rounded-md border border-violet-200 bg-white px-3 text-xs text-zinc-900 focus:outline-hidden focus:ring-2 focus:ring-[#4d0cff]"
            >
              <option value="">Nenhum post vinculado (Apenas métricas externas)</option>
              {posts.map((p) => {
                const label = p.title || p.content.slice(0, 45) || `Post #${p.id}`
                return (
                  <option key={p.id} value={p.id}>
                    {label} ({p.likes_count || 0} curtidas, {(p as any).views_count ?? 0} views)
                  </option>
                )
              })}
            </select>
          </div>

          {/* Orçamento & Gasto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-zinc-700">Orçamento Previsto (R$)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={budgetReais}
                onChange={(e) => setBudgetReais(e.target.value)}
                placeholder="0.00"
                className="h-10 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-zinc-700">Gasto Atual (R$)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={spentReais}
                onChange={(e) => setSpentReais(e.target.value)}
                placeholder="0.00"
                className="h-10 text-sm"
              />
            </div>
          </div>

          {/* Impressões, Cliques, Conversões */}
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-zinc-700">Impressões</Label>
              <Input
                type="number"
                min="0"
                value={impressions}
                onChange={(e) => setImpressions(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-zinc-700">Cliques</Label>
              <Input
                type="number"
                min="0"
                value={clicks}
                onChange={(e) => setClicks(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-zinc-700">Conversões</Label>
              <Input
                type="number"
                min="0"
                value={conversions}
                onChange={(e) => setConversions(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-zinc-700">Notas & Observações</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Focado em público de tecnologia e criadores de conteúdo..."
              rows={2}
              className="text-xs"
            />
          </div>

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white font-bold"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Salvando...
                </>
              ) : isEditing ? (
                'Salvar Alterações'
              ) : (
                'Cadastrar Campanha'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
