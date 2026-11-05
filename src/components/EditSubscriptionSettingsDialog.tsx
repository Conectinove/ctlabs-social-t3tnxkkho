import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { User, CreatorSubscriptionTier } from '@/types'
import { updateProfile } from '@/services/users'
import { Plus, Trash2, Settings2, Loader2, Layers, AlertCircle } from 'lucide-react'
import { formatBRL } from '@/lib/monetization'

interface EditSubscriptionSettingsDialogProps {
  user: User
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (updated: User) => void
}

const DEFAULT_TIERS: CreatorSubscriptionTier[] = [
  {
    id: 'bronze',
    name: 'Apoiador Bronze',
    price_cents: 990,
    benefits: [
      'Badge de Apoiador no perfil',
      'Acesso ao chat da comunidade',
      'Feed exclusivo de posts',
    ],
    color: '#cd7f32',
  },
  {
    id: 'prata',
    name: 'Membro Prata',
    price_cents: 1990,
    benefits: [
      'Todos os benefícios do Bronze',
      'Mensagens diretas liberadas',
      'Voto nas enquetes de conteúdo',
    ],
    color: '#a0a0a0',
  },
  {
    id: 'ouro',
    name: 'VIP Ouro',
    price_cents: 3990,
    benefits: [
      'Todos os benefícios do Prata',
      'Entrada gratuita em eventos ao vivo',
      'Destaque nos comentários e lives',
    ],
    color: '#eab308',
  },
]

export default function EditSubscriptionSettingsDialog({
  user,
  open,
  onOpenChange,
  onUpdated,
}: EditSubscriptionSettingsDialogProps) {
  const { toast } = useToast()
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState(user.subscription_title || 'Clube de Apoiadores')
  const [priceReais, setPriceReais] = useState(
    ((user.subscription_price_cents || 1990) / 100).toFixed(2).replace('.', ','),
  )

  let initialBenefits = [
    'Todos os posts e mídias exclusivos para assinantes',
    'Mensagens diretas no chat a qualquer hora',
    'Selo de apoiador VIP nos comentários',
  ]

  if (Array.isArray(user.subscription_benefits)) {
    initialBenefits = user.subscription_benefits
  } else if (typeof user.subscription_benefits === 'string') {
    try {
      const parsed = JSON.parse(user.subscription_benefits)
      if (Array.isArray(parsed) && parsed.length > 0) initialBenefits = parsed
    } catch {
      /* ignore */
    }
  }

  // Tiers parse
  let initialTiers: CreatorSubscriptionTier[] = DEFAULT_TIERS
  if (Array.isArray(user.subscription_tiers) && user.subscription_tiers.length > 0) {
    initialTiers = user.subscription_tiers
  } else if (typeof user.subscription_tiers === 'string') {
    try {
      const parsed = JSON.parse(user.subscription_tiers)
      if (Array.isArray(parsed) && parsed.length > 0) initialTiers = parsed
    } catch {
      /* ignore */
    }
  }

  const [tiers, setTiers] = useState<CreatorSubscriptionTier[]>(initialTiers)
  const [activeTab, setActiveTab] = useState<'tiers' | 'single'>('tiers')
  const [benefits, setBenefits] = useState<string[]>(initialBenefits)
  const [newBenefit, setNewBenefit] = useState('')

  const handleUpdateTierPrice = (tierIndex: number, priceStr: string) => {
    const updated = [...tiers]
    const parsed = parseFloat(priceStr.replace(/\./g, '').replace(',', '.'))
    const priceCents = Math.max(100, Math.round((isNaN(parsed) ? 10 : parsed) * 100))
    updated[tierIndex] = { ...updated[tierIndex], price_cents: priceCents }
    setTiers(updated)
  }

  const handleUpdateTierName = (tierIndex: number, name: string) => {
    const updated = [...tiers]
    updated[tierIndex] = { ...updated[tierIndex], name }
    setTiers(updated)
  }

  const handleAddTierBenefit = (tierIndex: number, benefitText: string) => {
    if (!benefitText.trim()) return
    const updated = [...tiers]
    updated[tierIndex] = {
      ...updated[tierIndex],
      benefits: [...(updated[tierIndex].benefits || []), benefitText.trim()],
    }
    setTiers(updated)
  }

  const handleRemoveTierBenefit = (tierIndex: number, bIdx: number) => {
    const updated = [...tiers]
    updated[tierIndex] = {
      ...updated[tierIndex],
      benefits: updated[tierIndex].benefits.filter((_, i) => i !== bIdx),
    }
    setTiers(updated)
  }

  const handleAddBenefit = () => {
    if (!newBenefit.trim()) return
    setBenefits([...benefits, newBenefit.trim()])
    setNewBenefit('')
  }

  const handleRemoveBenefit = (idx: number) => {
    setBenefits(benefits.filter((_, i) => i !== idx))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const parsedPrice = parseFloat(priceReais.replace(/\./g, '').replace(',', '.'))
      const priceCents = Math.max(100, Math.round((isNaN(parsedPrice) ? 19.9 : parsedPrice) * 100))

      const updated = await updateProfile({
        subscription_title: title.trim() || 'Clube de Apoiadores',
        subscription_price_cents: priceCents,
        subscription_benefits: benefits.length > 0 ? benefits : initialBenefits,
        subscription_tiers: tiers,
      })

      toast({
        title: 'Assinatura atualizada!',
        description: 'Os dados dos seus tiers de assinatura foram salvos com sucesso.',
      })
      onUpdated(updated)
      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Erro ao salvar',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black text-zinc-900">
            <Settings2 className="h-5 w-5 text-[#4d0cff]" />
            Configurar Tiers de Assinatura
          </DialogTitle>
        </DialogHeader>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-2.5 text-xs text-amber-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Todas as cobranças e assinaturas na plataforma são 100% simuladas para testes.
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4 pt-1">
          <div>
            <label className="text-xs font-bold text-zinc-700">Título do Clube / Comunidade</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Clube VIP Oficial"
              className="mt-1"
              required
            />
          </div>

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="tiers" className="text-xs font-bold flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                Tiers por Nível (Bronze / Prata / Ouro)
              </TabsTrigger>
              <TabsTrigger value="single" className="text-xs font-bold">
                Plano Básico Geral
              </TabsTrigger>
            </TabsList>

            <TabsContent value="tiers" className="space-y-3 pt-2">
              <p className="text-xs text-zinc-500">
                Personalize os 3 níveis de assinatura para seus apoiadores:
              </p>

              {tiers.map((tier, tIdx) => (
                <div
                  key={tier.id}
                  className="rounded-2xl border border-zinc-200 p-3 bg-zinc-50/70 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: tier.color || '#4d0cff' }}
                      />
                      <Input
                        value={tier.name}
                        onChange={(e) => handleUpdateTierName(tIdx, e.target.value)}
                        placeholder="Nome do tier"
                        className="h-8 text-xs font-bold"
                      />
                    </div>
                    <div className="w-28 shrink-0 flex items-center gap-1">
                      <span className="text-xs text-zinc-500 font-semibold">R$</span>
                      <Input
                        defaultValue={(tier.price_cents / 100).toFixed(2).replace('.', ',')}
                        onBlur={(e) => handleUpdateTierPrice(tIdx, e.target.value)}
                        placeholder="0,00"
                        className="h-8 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-zinc-600">Benefícios:</label>
                    <div className="space-y-1 mt-1">
                      {tier.benefits?.map((b, bIdx) => (
                        <div
                          key={bIdx}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white border border-zinc-200 px-2 py-1 text-[11px]"
                        >
                          <span className="truncate flex-1 text-zinc-700">{b}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTierBenefit(tIdx, bIdx)}
                            className="text-zinc-400 hover:text-red-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 mt-1.5">
                      <Input
                        id={`new-benefit-${tier.id}`}
                        placeholder="Novo benefício neste tier..."
                        className="h-7 text-[11px]"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            const input = e.currentTarget
                            handleAddTierBenefit(tIdx, input.value)
                            input.value = ''
                          }
                        }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px] px-2"
                        onClick={() => {
                          const input = document.getElementById(
                            `new-benefit-${tier.id}`,
                          ) as HTMLInputElement | null
                          if (input && input.value) {
                            handleAddTierBenefit(tIdx, input.value)
                            input.value = ''
                          }
                        }}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="single" className="space-y-3 pt-2">
              <div>
                <label className="text-xs font-bold text-zinc-700">Preço Padrão (R$)</label>
                <Input
                  value={priceReais}
                  onChange={(e) => setPriceReais(e.target.value)}
                  placeholder="19,90"
                  className="mt-1 font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-700">Benefícios Gerais</label>
                <div className="space-y-1.5 mt-1.5 max-h-40 overflow-y-auto">
                  {benefits.map((b, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-1.5 text-xs"
                    >
                      <span className="truncate flex-1">{b}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBenefit(idx)}
                        className="text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-2">
                  <Input
                    value={newBenefit}
                    onChange={(e) => setNewBenefit(e.target.value)}
                    placeholder="Adicionar novo benefício..."
                    className="text-xs"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddBenefit()
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddBenefit}
                    className="shrink-0"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Adicionar
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#00ba51] hover:bg-[#009e44] text-white font-bold"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Salvar Alterações
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
