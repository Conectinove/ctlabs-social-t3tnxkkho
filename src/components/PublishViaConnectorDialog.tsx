// Diálogo "Publicar via conta conectada": escolhe a rede, publica de verdade
// via connectors e registra o share_event. Sem conta conectada, convite
// honesto com ConnectorButton — nunca simulação de sucesso.
import { useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, Loader2, Send } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, type ConnectorState } from '@/lib/skipConnectors'
import {
  CHANNEL_LABEL,
  publishPostViaConnector,
  type PublishViaConnectorInput,
  type SocialPublishChannel,
} from '@/services/socialPublish'
import { useToast } from '@/hooks/use-toast'

const TOOLKIT_BY_CHANNEL: Record<SocialPublishChannel, string> = {
  linkedin: 'linkedin',
  telegram: 'telegram',
  facebook: 'facebook',
}

const CHANNEL_HINT: Record<SocialPublishChannel, string> = {
  linkedin: 'Publica na sua conta LinkedIn como post pessoal.',
  telegram: 'Envia o post como mensagem para um chat/canal em que o bot participa.',
  facebook: 'Publica como texto na Página do Facebook conectada (a API exige uma Página).',
}

const CHANNELS: SocialPublishChannel[] = ['linkedin', 'telegram', 'facebook']

export function PublishViaConnectorDialog({
  post,
  open,
  onOpenChange,
}: {
  post: PublishViaConnectorInput['post']
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { toast } = useToast()
  const [connectors, setConnectors] = useState<ConnectorState[]>([])
  const [loading, setLoading] = useState(false)
  const [channel, setChannel] = useState<SocialPublishChannel | null>(null)
  const [telegramChat, setTelegramChat] = useState('')
  const [publishing, setPublishing] = useState(false)
  const [publishedChannel, setPublishedChannel] = useState<SocialPublishChannel | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    listConnectors()
      .then((all) => {
        if (!cancelled) setConnectors(all)
      })
      .catch(() => {
        if (!cancelled) setConnectors([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const statusOf = (ch: SocialPublishChannel) =>
    connectors.find((c) => c.toolkit === TOOLKIT_BY_CHANNEL[ch])?.status ?? null

  const start = (ch: SocialPublishChannel) => {
    setChannel(ch)
    setPublishedChannel(null)
    setTelegramChat('')
  }

  const confirm = async () => {
    if (!channel || publishing) return
    if (channel === 'telegram' && !telegramChat.trim()) {
      toast({
        title: 'Informe o destino',
        description: 'Digite o @usuário ou o ID do chat/canal do Telegram.',
        variant: 'destructive',
      })
      return
    }
    setPublishing(true)
    try {
      await publishPostViaConnector({ post, channel, telegramChat })
      setPublishedChannel(channel)
      setChannel(null)
      toast({
        title: `Publicado no ${CHANNEL_LABEL[channel]}!`,
        description: 'O compartilhamento foi registrado no log do post.',
      })
    } catch (err: unknown) {
      toast({
        title: `Não foi possível publicar no ${CHANNEL_LABEL[channel]}`,
        description:
          (err instanceof Error ? err.message : String(err)) ||
          'A rede social recusou a publicação.',
        variant: 'destructive',
      })
    } finally {
      setPublishing(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!publishing) {
          setChannel(null)
          onOpenChange(next)
        }
      }}
    >
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <Send className="h-5 w-5 text-[#4d0cff]" />
            Publicar via conta conectada
          </DialogTitle>
          <DialogDescription>
            Escolha em qual rede o conteúdo é publicado pela SUA conta conectada. Falhas reais são
            reportadas — nada é simulado.
          </DialogDescription>
        </DialogHeader>

        {publishedChannel ? (
          <div className="space-y-3 py-2 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <p className="text-sm font-black">Publicado no {CHANNEL_LABEL[publishedChannel]}!</p>
            <p className="text-xs text-zinc-500">
              O envio foi feito pela sua conta conectada e registrado no log de compartilhamentos.
            </p>
            <Button
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              onClick={() => {
                setPublishedChannel(null)
                onOpenChange(false)
              }}
            >
              Fechar
            </Button>
          </div>
        ) : channel ? (
          <div className="space-y-4 pt-1">
            <div className="rounded-xl border border-violet-100 bg-violet-50/70 p-3 text-xs text-zinc-700">
              <p className="font-black text-zinc-900">{CHANNEL_LABEL[channel]}</p>
              <p className="mt-0.5">{CHANNEL_HINT[channel]}</p>
            </div>
            {channel === 'telegram' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-700" htmlFor="telegram-destino">
                  Chat ou canal de destino (@usuário ou -100…)
                </label>
                <Input
                  id="telegram-destino"
                  value={telegramChat}
                  onChange={(e) => setTelegramChat(e.target.value)}
                  placeholder="@meucanal"
                  autoFocus
                />
              </div>
            )}
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 rounded-full text-xs font-bold"
                disabled={publishing}
                onClick={() => setChannel(null)}
              >
                Voltar
              </Button>
              <Button
                className="flex-1 rounded-full bg-[#4d0cff] text-xs font-black text-white hover:bg-[#3d00dc]"
                onClick={confirm}
                disabled={publishing}
              >
                {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Publicar agora'}
              </Button>
            </div>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Verificando suas contas conectadas…
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            {CHANNELS.map((ch) => {
              const status = statusOf(ch)
              return (
                <div
                  key={ch}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-black text-zinc-900">{CHANNEL_LABEL[ch]}</p>
                    <p className="truncate text-[11px] text-zinc-500">
                      {status === 'connected'
                        ? 'Conta conectada — publicação real disponível'
                        : 'Não conectada'}
                    </p>
                  </div>
                  {status === 'connected' ? (
                    <Button
                      size="sm"
                      className="rounded-full bg-[#4d0cff] text-xs font-black text-white hover:bg-[#3d00dc]"
                      onClick={() => start(ch)}
                    >
                      Publicar
                    </Button>
                  ) : (
                    <ConnectorButton
                      toolkit={TOOLKIT_BY_CHANNEL[ch]}
                      name={CHANNEL_LABEL[ch]}
                      onConnected={() => setChannel(ch)}
                    />
                  )}
                </div>
              )
            })}
            <p className="flex items-center gap-1 pt-1 text-[11px] text-zinc-400">
              <ExternalLink className="h-3 w-3" />
              TikTok e Google Analytics não estão disponíveis nesta plataforma.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default PublishViaConnectorDialog
