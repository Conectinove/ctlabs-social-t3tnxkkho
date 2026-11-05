import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Radio, ExternalLink, X } from 'lucide-react'
import { playerEmbedUrl, channelUrl } from '@/lib/streaming'
import { EventItem } from '@/types'

interface LiveStreamPlayerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: EventItem | null
}

export default function LiveStreamPlayerDialog({
  open,
  onOpenChange,
  event,
}: LiveStreamPlayerDialogProps) {
  if (!event) return null

  const platform = event.stream_platform || 'twitch'
  const channel = event.stream_channel || ''
  const embed = channel ? playerEmbedUrl(platform, channel) : null
  const external = channel ? channelUrl(platform, channel) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black text-white border-zinc-800">
        <DialogHeader className="p-4 bg-zinc-950 flex flex-row items-center justify-between border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-rose-500 animate-ping" />
            <Badge className="bg-rose-600 text-white font-black text-xs uppercase tracking-wider">
              <Radio className="mr-1 h-3.5 w-3.5 inline" /> Ao Vivo
            </Badge>
            <DialogTitle className="text-base font-black truncate max-w-md ml-2 text-white">
              {event.title}
            </DialogTitle>
          </div>

          {external && (
            <a
              href={external}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition mr-6 font-bold"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir no {platform.toUpperCase()}
            </a>
          )}
        </DialogHeader>

        {/* Player Container */}
        <div className="relative aspect-video w-full bg-black flex items-center justify-center">
          {embed ? (
            <iframe
              src={embed}
              title={event.title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <div className="p-8 text-center space-y-3">
              <p className="text-zinc-400 text-sm">
                Transmissão configurada via {platform.toUpperCase()}.
              </p>
              {external ? (
                <Button
                  asChild
                  className="rounded-full bg-[#4d0cff] hover:bg-[#3d00dc] text-white font-bold"
                >
                  <a href={external} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Assistir no {platform.toUpperCase()}
                  </a>
                </Button>
              ) : (
                <p className="text-xs text-zinc-500">Canal não informado pelo organizador.</p>
              )}
            </div>
          )}
        </div>

        {/* Rodapé descritivo */}
        <div className="p-4 bg-zinc-950/90 text-xs text-zinc-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400">Organizador:</span>
            <span className="font-bold text-white">{event.expand?.creator?.name || 'Criador'}</span>
          </div>
          <span className="text-zinc-500">
            {event.attendees_count || 0} espectadores confirmados
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
