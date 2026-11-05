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
import { STREAM_PLATFORMS, StreamPlatform } from '@/lib/streaming'
import { formatBRL } from '@/lib/monetization'
import { Calendar, ImagePlus, Loader2, Radio, Ticket, DollarSign, Info } from 'lucide-react'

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

  // Novos campos: Live Stream e Ingresso Pago
  const [isLiveStream, setIsLiveStream] = useState(false)
  const [streamPlatform, setStreamPlatform] = useState<StreamPlatform>('twitch')
  const [streamChannel, setStreamChannel] = useState('')
  const [isPaid, setIsPaid] = useState(false)
  const [priceCents, setPriceCents] = useState<number>(1000) // Default R$ 10,00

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
      setIsLiveStream(!!(initialEvent.is_live || initialEvent.is_live_stream))
      setStreamPlatform(initialEvent.stream_platform || 'twitch')
      setStreamChannel(initialEvent.stream_channel || '')
      setIsPaid(!!initialEvent.is_paid)
      setPriceCents(initialEvent.price_cents || 1000)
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
      setIsLiveStream(false)
      setStreamPlatform('twitch')
      setStreamChannel('')
      setIsPaid(false)
      setPriceCents(1000)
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
          is_live_stream: isLiveStream,
          stream_platform: isLiveStream ? streamPlatform : undefined,
          stream_channel: isLiveStream ? streamChannel.trim() : undefined,
          is_paid: isPaid,
          price_cents: isPaid ? priceCents : 0,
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
          is_live_stream: isLiveStream,
          stream_platform: isLiveStream ? streamPlatform : undefined,
          stream_channel: isLiveStream ? streamChannel.trim() : undefined,
          is_paid: isPaid,
          price_cents: isPaid ? priceCents : 0,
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

          {/* Configuração de Transmissão ao Vivo */}
          <div className="rounded-2xl border border-violet-200/80 bg-violet-50/40 p-3.5 space-y-3 dark:border-violet-900/40 dark:bg-violet-950/20">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isLiveStream}
                  onChange={(e) => setIsLiveStream(e.target.checked)}
                  className="rounded border-zinc-300 text-[#4d0cff] focus:ring-[#4d0cff]"
                />
                <Radio className="h-4 w-4 text-rose-500" />
                Transmitir ao vivo durante o evento
              </label>
              {isLiveStream && (
                <span className="text-[10px] font-black uppercase text-rose-600 bg-rose-500/10 px-2 py-0.5 rounded-full">
                  Live Ativa
                </span>
              )}
            </div>

            {isLiveStream && (
              <div className="space-y-2 pt-1 border-t border-violet-200/50 dark:border-violet-900/40">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-muted-foreground">
                      Plataforma
                    </label>
                    <Select
                      value={streamPlatform}
                      onValueChange={(v) => setStreamPlatform(v as StreamPlatform)}
                    >
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STREAM_PLATFORMS.map((plat) => (
                          <SelectItem key={plat.id} value={plat.id}>
                            {plat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-muted-foreground">
                      Canal / ID do Vídeo
                    </label>
                    <Input
                      value={streamChannel}
                      onChange={(e) => setStreamChannel(e.target.value)}
                      placeholder="Ex.: gaules ou videoId"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Quando ativo, os participantes poderão assistir diretamente pelo player embutido
                  no evento.
                </p>
              </div>
            )}
          </div>

          {/* Configuração de Ingresso Pago (Monetização) */}
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5 space-y-3 dark:border-amber-900/40 dark:bg-amber-950/20">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                  className="rounded border-zinc-300 text-[#4d0cff] focus:ring-[#4d0cff]"
                />
                <Ticket className="h-4 w-4 text-amber-600" />
                Evento com ingresso pago
              </label>
              {isPaid && (
                <span className="text-[10px] font-black text-amber-700 bg-amber-500/10 px-2 py-0.5 rounded-full">
                  {formatBRL(priceCents)}
                </span>
              )}
            </div>

            {isPaid && (
              <div className="space-y-2.5 pt-1 border-t border-amber-200/50 dark:border-amber-900/40">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    Preço sugerido do ingresso:
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[500, 1000, 2000, 5000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPriceCents(preset)}
                        className={`rounded-xl py-1.5 text-xs font-bold transition border ${
                          priceCents === preset
                            ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                            : 'bg-background hover:bg-muted border-border text-foreground'
                        }`}
                      >
                        {formatBRL(preset)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground">
                    Ou valor personalizado:
                  </span>
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-2 text-xs text-muted-foreground font-bold">
                      R$
                    </span>
                    <Input
                      type="number"
                      min={1}
                      step={0.5}
                      value={(priceCents / 100).toFixed(2)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0
                        setPriceCents(Math.round(val * 100))
                      }}
                      className="h-8 pl-8 text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Cobranças simuladas (modo demonstração). Participantes compram sem custo real.
                  </span>
                </div>
              </div>
            )}
          </div>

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
