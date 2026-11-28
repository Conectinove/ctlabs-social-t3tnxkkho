import { useEffect, useState } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { updateCommunity } from '@/services/communities'
import { Community } from '@/types'

/**
 * Diálogo de edição de comunidade (nome e descrição). Quando o usuário logado
 * é admin_master e NÃO é o dono, o componente pai marca `editingAsAdmin` —
 * o diálogo então exibe o aviso visual de edição como admin master.
 */
export default function EditCommunityDialog({
  community,
  open,
  onOpenChange,
  editingAsAdmin = false,
  onSaved,
}: {
  community: Community | null
  open: boolean
  onOpenChange: (open: boolean) => void
  editingAsAdmin?: boolean
  onSaved?: (updated: Community) => void
}) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && community) {
      setName(community.name)
      setDescription(community.description || '')
    }
  }, [open, community])

  if (!community) return null

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      toast({ title: 'Informe o nome da comunidade', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      const updated = await updateCommunity(community.id, {
        name: name.trim(),
        description: description.trim(),
      })
      onSaved?.(updated)
      onOpenChange(false)
      toast({
        title: editingAsAdmin
          ? 'Comunidade atualizada — edição como admin master.'
          : 'Comunidade atualizada!',
      })
    } catch (error) {
      toast({
        title: 'Não foi possível salvar as alterações',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Editar comunidade</DialogTitle>
          <DialogDescription>
            Ajuste o nome e a descrição visíveis na página da comunidade.
          </DialogDescription>
        </DialogHeader>

        {editingAsAdmin && (
          <div className="flex items-start gap-2 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            Editando como admin master — comunidade de outro usuário.
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-community-name">Nome</Label>
            <Input
              id="edit-community-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
              placeholder="Nome da comunidade"
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-community-description">Descrição</Label>
            <Textarea
              id="edit-community-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={600}
              placeholder="Conte o propósito da comunidade"
              autoComplete="off"
              className="min-h-[90px] resize-none"
            />
          </div>
          <Button
            type="submit"
            disabled={saving}
            className={
              editingAsAdmin
                ? 'w-full rounded-full bg-violet-600 font-bold hover:bg-violet-700'
                : 'w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]'
            }
          >
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
            Salvar alterações
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
