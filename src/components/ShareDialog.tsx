import { useState, useEffect } from 'react'
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Facebook,
  Instagram,
  Linkedin,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react'
import { Post } from '@/types'
import { SHARE_TARGETS, useSocialShare, postUrl } from '@/lib/socialShare'
import { postImageUrl, postVideoUrl } from '@/lib/media'
import { Button } from '@/components/ui/button'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, execute, ConnectorStatus } from '@/lib/skipConnectors'
import { useToast } from '@/hooks/use-toast'
import PublishViaConnectorDialog from '@/components/PublishViaConnectorDialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export default function ShareDialog({
  post,
  open,
  onOpenChange,
  onShared,
}: {
  post: Post
  open: boolean
  onOpenChange: (value: boolean) => void
  onShared?: (count: number) => void
}) {
  const { share } = useSocialShare()
  const { toast } = useToast()
  const [loading, setLoading] = useState<string | null>(null)
  const [igConnected, setIgConnected] = useState(false)
  const [fbConnected, setFbConnected] = useState(false)
  const [liConnected, setLiConnected] = useState(false)
  const [publishingIg, setPublishingIg] = useState(false)
  const [publishViaOpen, setPublishViaOpen] = useState(false)

  const checkSocialConnections = async () => {
    try {
      const list = await listConnectors()
      const foundIg = list.find((c) => c.toolkit === 'instagram')
      const foundFb = list.find((c) => c.toolkit === 'facebook')
      const foundLi = list.find((c) => c.toolkit === 'linkedin')
      setIgConnected(foundIg?.status === 'connected')
      setFbConnected(foundFb?.status === 'connected')
      setLiConnected(foundLi?.status === 'connected')
    } catch {
      setIgConnected(false)
      setFbConnected(false)
      setLiConnected(false)
    }
  }

  const checkInstagramConnection = checkSocialConnections

  useEffect(() => {
    if (open) {
      checkSocialConnections()
    }
  }, [open])
  const handlePublishToInstagramConnected = async () => {
    setPublishingIg(true)
    const directUrl = postUrl(post.id)
    const caption = post.content ? `${post.content}\n\n${directUrl}` : directUrl
    const mediaImage = postImageUrl(post)
    const mediaVideo = postVideoUrl(post)

    try {
      // 1. Obter informações da conta conectada (Business ou Creator)
      const userRes = await execute('INSTAGRAM_GET_USER_INFO', {
        ig_user_id: 'me',
        fields: 'id,username',
      })

      const igUserId =
        userRes.successful && userRes.data && typeof userRes.data === 'object'
          ? ((userRes.data as Record<string, unknown>).id as string | undefined) ||
            (((userRes.data as Record<string, unknown>).data as Record<string, unknown>)?.id as
              | string
              | undefined)
          : null

      // Se temos o ID do usuário e uma mídia com URL pública acessível, tentamos criar o container
      if (igUserId && (mediaImage || mediaVideo)) {
        const containerRes = await execute('INSTAGRAM_POST_IG_USER_MEDIA', {
          ig_user_id: String(igUserId),
          caption,
          image_url: mediaImage || undefined,
          video_url: mediaVideo || undefined,
          media_type: mediaVideo ? 'REELS' : undefined,
        })

        const creationId =
          containerRes.successful && containerRes.data && typeof containerRes.data === 'object'
            ? ((containerRes.data as Record<string, unknown>).id as string | undefined) ||
              ((containerRes.data as Record<string, unknown>).creation_id as string | undefined)
            : null

        if (creationId) {
          const pubRes = await execute('INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH', {
            ig_user_id: String(igUserId),
            creation_id: String(creationId),
          })

          if (pubRes.successful) {
            try {
              const { markPostSharedToInstagram } = await import('@/services/salesReports')
              await markPostSharedToInstagram(post.id)
            } catch {
              /* intentionally ignored */
            }
            toast({
              title: 'Publicado no Instagram!',
              description:
                'O post foi enviado com sucesso para a sua conta conectada do Instagram e vinculado para atribuição de vendas.',
            })
            setPublishingIg(false)
            return
          }
        }
      }

      // Se a conta for pessoal, ou se a Graph API do Instagram exigir confirmação de mídia/container
      // fornecemos degradação amigável copiando a legenda + link e direcionando o criador
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(caption)
      }
      try {
        const { markPostSharedToInstagram } = await import('@/services/salesReports')
        await markPostSharedToInstagram(post.id)
      } catch {
        /* intentionally ignored */
      }
      toast({
        title: 'Legenda e link copiados!',
        description:
          'Sua conta Instagram está conectada. A API do Instagram requer imagem pública ou aprovação direta no app para contas pessoais: cole a legenda no app do Instagram.',
      })
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer')
    } catch {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(caption)
      }
      toast({
        title: 'Legenda copiada!',
        description:
          'Não foi possível concluir o envio automático direto via API do Instagram. A legenda com link foi copiada para você colar no app.',
      })
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer')
    } finally {
      setPublishingIg(false)
    }
  }

  const pick = async (target: (typeof SHARE_TARGETS)[number]['id']) => {
    setLoading(target)
    if (target === 'instagram') {
      try {
        const { markPostSharedToInstagram } = await import('@/services/salesReports')
        await markPostSharedToInstagram(post.id)
      } catch {
        /* intentionally ignored */
      }
    }
    const count = await share(target, post.id, post.content || '')
    if (typeof count === 'number') onShared?.(count)
    setLoading(null)
  }

  const targets = SHARE_TARGETS.filter((t) => t.id !== 'copy')
  const author = post.expand?.author?.username || 'usuario'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-black">Compartilhar publicação</DialogTitle>
          <DialogDescription>
            Escolha a rede para compartilhar o post de @{author}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2 py-2">
          {targets.map((target) => (
            <Button
              key={target.id}
              type="button"
              variant="outline"
              disabled={loading !== null}
              onClick={() => pick(target.id)}
              className="flex h-auto flex-col items-center gap-1.5 rounded-2xl py-3 px-1 hover:border-[#4d0cff]/40 hover:bg-[#4d0cff]/5"
            >
              {loading === target.id ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <target.icon className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
              )}
              <span className="text-[11px] font-bold text-center leading-tight truncate w-full">
                {target.label}
              </span>
            </Button>
          ))}
        </div>
        {/* Seção de contas conectadas do usuário */}
        <div className="space-y-2">
          {/* Instagram */}
          <div className="rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50/60 to-purple-50/40 p-3 space-y-2 dark:border-pink-900/40 dark:from-pink-950/20 dark:to-purple-950/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-xl bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white shadow-xs">
                  <Instagram className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    Instagram
                    {igConnected && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Conectado
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {igConnected
                      ? 'Publique ou copie legenda direto para o perfil.'
                      : 'Conecte sua conta do Instagram.'}
                  </p>
                </div>
              </div>
              <div onClick={checkSocialConnections}>
                <ConnectorButton toolkit="instagram" name="Instagram" className="text-xs" />
              </div>
            </div>

            {igConnected && (
              <Button
                type="button"
                disabled={publishingIg}
                onClick={handlePublishToInstagramConnected}
                className="w-full rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white font-bold hover:opacity-95 shadow-xs"
              >
                {publishingIg ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Compartilhando com Instagram...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Compartilhar via Instagram conectado
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Facebook & LinkedIn rápidas */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-2.5 flex items-center justify-between gap-1.5 dark:border-blue-900/40 dark:bg-blue-950/20">
              <div className="flex items-center gap-1.5 min-w-0">
                <Facebook className="h-4 w-4 text-blue-600 shrink-0" />
                <span className="truncate font-bold text-foreground">
                  {fbConnected ? 'Facebook ✓' : 'Facebook'}
                </span>
              </div>
              <div onClick={checkSocialConnections} className="shrink-0">
                <ConnectorButton
                  toolkit="facebook"
                  name="FB"
                  className="text-[10px] py-1 px-2 h-7"
                />
              </div>
            </div>

            <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-2.5 flex items-center justify-between gap-1.5 dark:border-sky-900/40 dark:bg-sky-950/20">
              <div className="flex items-center gap-1.5 min-w-0">
                <Linkedin className="h-4 w-4 text-[#0077b5] shrink-0" />
                <span className="truncate font-bold text-foreground">
                  {liConnected ? 'LinkedIn ✓' : 'LinkedIn'}
                </span>
              </div>
              <div onClick={checkSocialConnections} className="shrink-0">
                <ConnectorButton
                  toolkit="linkedin"
                  name="In"
                  className="text-[10px] py-1 px-2 h-7"
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => pick('copy')}
          className="flex items-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-left text-xs font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-[#4d0cff]/40 hover:text-[#4d0cff]"
        >
          {loading === 'copy' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          Copiar link direto da publicação
        </button>

        {/* Publicação real pela conta conectada (LinkedIn, Telegram, Facebook) */}
        <button
          type="button"
          onClick={() => setPublishViaOpen(true)}
          className="flex items-center gap-2 rounded-xl border border-[#4d0cff]/30 bg-violet-50/60 px-3 py-2.5 text-left text-xs font-bold text-[#4d0cff] transition hover:bg-violet-100/70 dark:bg-violet-950/20"
        >
          <Send className="h-4 w-4" />
          Publicar via conta conectada (LinkedIn · Telegram · Facebook)
        </button>

        <p className="pb-1 text-[11px] leading-relaxed text-zinc-400">
          WhatsApp, X, Reddit, Threads, Pinterest e Telegram abrem telas de compartilhamento direto.
          Instagram e TikTok copiam o link e a legenda prontos para colar no app.
        </p>

        <PublishViaConnectorDialog
          post={{
            id: post.id,
            title: post.title,
            content: post.content,
            url: postUrl(post.id),
          }}
          open={publishViaOpen}
          onOpenChange={setPublishViaOpen}
        />
      </DialogContent>
    </Dialog>
  )
}
