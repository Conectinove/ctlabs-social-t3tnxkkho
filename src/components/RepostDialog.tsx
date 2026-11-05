import { useState } from 'react'
import { Loader2, Repeat2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import ProfileAvatar from '@/components/ProfileAvatar'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { repostPost } from '@/services/posts'
import { Post } from '@/types'

export default function RepostDialog({
  post,
  open,
  onOpenChange,
  onReposted,
}: {
  post: Post
  open: boolean
  onOpenChange: (open: boolean) => void
  onReposted?: (newPost: Post) => void
}) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [commentary, setCommentary] = useState('')
  const [loading, setLoading] = useState(false)

  // O alvo pode ser o post referenciado se já for um repost
  const targetPost = post.expand?.repost_of || post
  const author = targetPost.expand?.author

  const handleRepost = async () => {
    if (!user) return
    setLoading(true)
    try {
      const created = await repostPost(post.id, commentary)
      toast({
        title: 'Publicação repostada!',
        description: 'Seu repost já está visível no feed.',
      })
      setCommentary('')
      onOpenChange(false)
      onReposted?.(created)
    } catch (error) {
      toast({
        title: 'Não foi possível repostar',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <Repeat2 className="h-5 w-5 text-[#4d0cff]" />
            Repostar publicação
          </DialogTitle>
          <DialogDescription>
            Compartilhe esta publicação com seus seguidores no Ctlabs com crédito ao autor original.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex gap-3">
            <ProfileAvatar user={user} size="sm" />
            <Textarea
              value={commentary}
              onChange={(e) => setCommentary(e.target.value)}
              placeholder="Adicionar um comentário (opcional)..."
              className="min-h-[70px] resize-none text-sm"
              maxLength={500}
            />
          </div>

          {/* Card prévia do post original citado */}
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 text-xs">
            <div className="flex items-center gap-2">
              <ProfileAvatar user={author} size="xs" />
              <div className="min-w-0">
                <p className="truncate font-bold text-zinc-900">{author?.name || 'Usuário'}</p>
                <p className="truncate text-[11px] text-zinc-500">@{author?.username}</p>
              </div>
            </div>
            {targetPost.title && (
              <p className="mt-2 font-black text-zinc-900 line-clamp-1">{targetPost.title}</p>
            )}
            {targetPost.content && (
              <p className="mt-1 text-zinc-700 line-clamp-3 whitespace-pre-line">
                {targetPost.content}
              </p>
            )}
            {targetPost.image && (
              <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500">
                📷 Imagem anexada
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="mt-2 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleRepost}
            disabled={loading}
            className="rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d09cb]"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Repostando...
              </>
            ) : (
              <>
                <Repeat2 className="mr-2 h-4 w-4" />
                Repostar agora
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
