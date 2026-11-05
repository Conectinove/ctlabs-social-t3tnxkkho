import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { User } from '@/types'
import { updateProfile } from '@/services/users'
import { Plus, Trash2, Settings2, Loader2 } from 'lucide-react'

interface EditSubscriptionSettingsDialogProps {
  user: User
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (updated: User) => void
}

export default function EditSubscriptionSettingsDialog({
  user,
  open,
  onOpenChange,
  onUpdated,
}: EditSubscriptionSettingsDialogProps) {
  const { toast } = useToast()
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState(user.subscription_title || 'The West Side 🤠💕')
  const [priceReais, setPriceReais] = useState(
    ((user.subscription_price_cents || 1990) / 100).toFixed(2).replace('.', ','),
  )

  let initialBenefits = [
    'All my subscriber-only posts and media',
    'Send me a direct message anytime',
    'Subscriber feed in my community',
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

  const [benefits, setBenefits] = useState<string[]>(initialBenefits)
  const [newBenefit, setNewBenefit] = useState('')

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
        subscription_title: title.trim() || 'Assinatura VIP',
        subscription_price_cents: priceCents,
        subscription_benefits: benefits.length > 0 ? benefits : initialBenefits,
      })

      toast({
        title: 'Assinatura atualizada!',
        description: 'Os dados do seu plano de assinatura foram salvos.',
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
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <Settings2 className="h-5 w-5 text-[#4d0cff]" />
            Configurar Plano de Assinatura
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div>
            <label className="text-xs font-bold text-zinc-700">Título da Assinatura</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: The West Side 🤠💕"
              className="mt-1"
              required
            />
          </div>

          <div>
            <label className="text-xs font-bold text-zinc-700">Preço Mensal (R$)</label>
            <Input
              value={priceReais}
              onChange={(e) => setPriceReais(e.target.value)}
              placeholder="19,90"
              className="mt-1 font-mono"
              required
            />
          </div>

          <div>
            <label className="text-xs font-bold text-zinc-700">
              Benefícios Incluídos (além do badge de Fundador)
            </label>
            <div className="space-y-2 mt-1.5 max-h-48 overflow-y-auto">
              {benefits.map((b, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs"
                >
                  <span className="truncate flex-1">{b}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBenefit(idx)}
                    className="text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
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

          <div className="flex justify-end gap-2 pt-2">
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
