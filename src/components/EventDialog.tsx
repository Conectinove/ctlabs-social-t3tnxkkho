import { useEffect, useState } from 'react'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { EventCategory, EventItem, Community } from '@/types'
import { createEvent, updateEvent } from '@/services/events'
import { getUserCommunities } from '@/services/communities'
import { Calendar, ImagePlus, Loader2 } from 'lucide-react'

interface EventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialEvent?: EventItem | null
  onSaved?: (event: EventItem) => void
}

const CATEGORIES: { id: EventCategory; label: string }[] = [
  { id: 'live', label: 'Transmissão ao vivo' },
  { id: 'meetup', label: 'Encontro / Meetup' },
  { id: 'gaming', label: 'Jogatina / Torneio' },
  { id: 'podcast', label: 'Podcast / Bate-papo' },
  { id: 'outro', label: 'Outro' },
]

export default function EventDialog({
  open,
  onOpenChange,
  initialEvent,
  onSaved,
}: EventDialogProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dateStr, setDateStr] = useState('')
  const [category, setCategory] = useState<EventCategory>('live')
  const [link, setLink] = useState('')
  const [communityId, setCommunityId] = useState<string>('none')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string>('')
  const [communities, setCommunities] = useState<Community[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (user) {
      getUserCommunities(user.id)
        .then(setCommunities)
        .catch(() => setCommunities([]))
    }

    if (initialEvent) {
      setTitle(initialEvent.title)
      setDescription(initialEvent.description || '')
      // Converter para formato input datetime-local: YYYY-MM-DDTHH:mm
      const d = new Date(initialEvent.event_date)
      if (!isNaN(d.getTime())) {
        const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
        setDateStr(localIso)
      } else {
        setDateStr('')
      }
      setCategory(initialEvent.category || 'live')
      setLink(initialEvent.link || '')
      setCommunityId(initialEvent.community || 'none')
      setImagePreview('')
      setImageFile(null)
    } else {
      setTitle('')
      setDescription('')
      // Default: amanhã no mesmo horário
      const tomorrow = new Date(Date.now() + 24 * 3600 * 1000)
      const defaultIso = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
      setDateStr(defaultIso)
      setCategory('live')
      setLink('')
      setCommunityId('none')
      setImagePreview('')
      setImageFile(null)
    }
  }, [open, initialEvent, user])

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'Imagem muito grande',
        description: 'Tamanho máximo de 5MB.',
        variant: 'destructive',
      })
      return
    }
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!title.trim() || !dateStr) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Preencha o título e a data do evento.',
        variant: 'destructive',
      })
      return
    }

    const isoDate = new Date(dateStr).toISOString()
    setSaving(true)
    try {
      let saved: EventItem
      if (initialEvent) {
        saved = await updateEvent(initialEvent.id, {
          title: title.trim(),
          description: description.trim(),
          event_date: isoDate,
          category,
          link: link.trim() || undefined,
          community: communityId !== 'none' ? communityId : undefined,
          image: imageFile,
        })
        toast({ title: 'Evento atualizado!' })
      } else {
        saved = await createEvent({
          title: title.trim(),
          description: description.trim(),
          event_date: isoDate,
          category,
          link: link.trim() || undefined,
          community: communityId !== 'none' ? communityId : undefined,
          image: imageFile || undefined,
        })
        toast({ title: 'Evento criado com sucesso!' })
      }
      onSaved?.(saved)
      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Erro ao salvar evento',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <Calendar className="h-5 w-5 text-[#4d0cff]" />
            {initialEvent ? 'Editar Evento' : 'Criar Novo Evento'}
          </DialogTitle>
          <DialogDescription>
            Divulgue uma transmissão, meetup ou encontro para seus seguidores.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 pt-2">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700">Título do evento</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Live Especial: Perguntas e Respostas"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700">Descrição</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes sobre a programação, o que vai rolar e como participar..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">Data e Horário</label>
              <Input
                type="datetime-local"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">Categoria</label>
              <Select value={category} onValueChange={(v) => setCategory(v as EventCategory)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700">Link externo (opcional)</label>
            <Input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://youtube.com/live/... ou twitch.tv/..."
            />
          </div>

          {communities.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">
                Vincular a uma comunidade (opcional)
              </label>
              <Select value={communityId} onValueChange={setCommunityId}>
                <SelectTrigger>
                  <SelectValue placeholder="Nenhuma" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhuma comunidade</SelectItem>
                  {communities.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-700">Capa do evento (opcional)</label>
            {imagePreview && (
              <img
                src={imagePreview}
                alt="Prévia"
                className="h-32 w-full rounded-xl object-cover"
              />
            )}
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 p-3 text-xs font-bold text-zinc-600 transition hover:bg-zinc-50">
              <ImagePlus className="h-4 w-4 text-[#4d0cff]" />
              {imageFile ? 'Trocar imagem' : 'Escolher foto de capa'}
              <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-full font-bold"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving || !title.trim() || !dateStr}
              className="rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {initialEvent ? 'Salvar Alterações' : 'Publicar Evento'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
