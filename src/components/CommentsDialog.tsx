import { useEffect, useState } from 'react'
import { Loader2, Send, Trash2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { addComment, deleteComment, getComments } from '@/services/posts'
import { Comment, Post } from '@/types'
import { timeAgo } from '@/lib/media'
import ProfileAvatar from '@/components/ProfileAvatar'
import { useToast } from '@/hooks/use-toast'

export default function CommentsDialog({
  post,
  open,
  onOpenChange,
  onAdded,
  onRemoved,
}: {
  post: Post | null
  open: boolean
  onOpenChange: (value: boolean) => void
  onAdded: () => void
  onRemoved?: () => void
}) {
  const [comments, setComments] = useState<Comment[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  useEffect(() => {
    if (!open || !post) return
    setLoading(true)
    getComments(post.id)
      .then(setComments)
      .catch(() => setComments([]))
      .finally(() => setLoading(false))
  }, [open, post])

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user) {
      onOpenChange(false)
      openAuth('login')
      return
    }
    if (!post || !text.trim()) return
    setSending(true)
    try {
      const item = await addComment(post.id, text.trim())
      setComments((prev) => [...prev, { ...item, expand: { author: user } }])
      setText('')
      onAdded()
    } catch (error) {
      toast({
        title: 'Não foi possível comentar',
        description: error instanceof Error ? error.message : '',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[82vh] flex-col sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="font-black">Comentários</DialogTitle>
          <DialogDescription>Participe da conversa nesta publicação.</DialogDescription>
        </DialogHeader>
        {post && (
          <div className="rounded-xl bg-zinc-50 p-3 text-sm text-zinc-700">
            <span className="font-bold">@{post.expand?.author?.username}</span> {post.content}
          </div>
        )}
        <div className="min-h-[180px] flex-1 space-y-5 overflow-y-auto py-3">
          {loading && (
            <div className="grid h-32 place-items-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#4d0cff]" />
            </div>
          )}
          {!loading && !comments.length && (
            <p className="py-12 text-center text-sm text-zinc-400">
              Seja a primeira pessoa a comentar.
            </p>
          )}
          {comments.map((comment) => {
            const isOwner = user && comment.author === user.id
            const busy = deletingId === comment.id
            return (
              <div key={comment.id} className="group flex gap-3">
                <ProfileAvatar user={comment.expand?.author} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="relative rounded-2xl bg-zinc-100 px-3.5 py-2 pr-8">
                    <p className="text-xs font-bold">{comment.expand?.author?.name || 'Usuário'}</p>
                    <p className="mt-0.5 break-words text-sm">{comment.content}</p>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          if (!post) return
                          setDeletingId(comment.id)
                          try {
                            await deleteComment(comment.id, post.id)
                            setComments((prev) => prev.filter((c) => c.id !== comment.id))
                            onRemoved?.()
                            toast({ title: 'Comentário excluído.' })
                          } catch (err) {
                            toast({
                              title: 'Não foi possível excluir o comentário',
                              description: err instanceof Error ? err.message : '',
                              variant: 'destructive',
                            })
                          } finally {
                            setDeletingId('')
                          }
                        }}
                        className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full text-zinc-400 opacity-80 hover:bg-white hover:text-red-500 group-hover:opacity-100"
                        title="Excluir comentário"
                      >
                        {busy ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                  <p className="ml-3 mt-1 text-[10px] text-zinc-400">{timeAgo(comment.created)}</p>
                </div>
              </div>
            )
          })}
        </div>
        <form onSubmit={send} className="flex gap-2 border-t pt-4">
          <ProfileAvatar user={user} size="sm" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={user ? 'Escreva um comentário...' : 'Entre para comentar'}
            disabled={!user || sending}
            className="rounded-full"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!text.trim() || sending}
            className="shrink-0 rounded-full bg-[#4d0cff]"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
