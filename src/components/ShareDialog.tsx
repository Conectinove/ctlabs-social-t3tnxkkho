import { useState } from 'react'
import { Copy, Facebook, Instagram, Linkedin, Loader2 } from 'lucide-react'
import { Post } from '@/types'
import { SHARE_TARGETS, useSocialShare } from '@/lib/socialShare'
import { Button } from '@/components/ui/button'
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
  const [loading, setLoading] = useState<string | null>(null)

  const pick = async (target: (typeof SHARE_TARGETS)[number]['id']) => {
    setLoading(target)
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
        <p className="pb-1 text-[11px] leading-relaxed text-zinc-400">
          WhatsApp, X, Reddit, Threads, Pinterest e Telegram abrem telas de compartilhamento direto.
          Instagram e TikTok copiam o link pronto para você colar no app.
        </p>
      </DialogContent>
    </Dialog>
  )
}
