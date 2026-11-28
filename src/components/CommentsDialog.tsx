import { useEffect, useMemo, useState } from 'react'
import { CornerDownRight, Loader2, MessageSquare, Send, Trash2, X, ShieldAlert } from 'lucide-react'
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
import { checkIsBlocked } from '@/services/blocks'
import { Comment, Post } from '@/types'
import { timeAgo } from '@/lib/media'
import ProfileAvatar from '@/components/ProfileAvatar'
import { useToast } from '@/hooks/use-toast'

interface CommentNode {
  comment: Comment
  replies: CommentNode[]
}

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
  const [replyingTo, setReplyingTo] = useState<Comment | null>(null)
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [blockedWithAuthor, setBlockedWithAuthor] = useState(false)
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  useEffect(() => {
    if (!open || !post) return
    setLoading(true)
    setReplyingTo(null)
    setText('')

    // Verificar bloqueio com autor do post
    if (user && post.author && user.id !== post.author) {
      checkIsBlocked(post.author).then((res) => {
        setBlockedWithAuthor(res.isBlocked)
      })
    } else {
      setBlockedWithAuthor(false)
    }

    getComments(post.id)
      .then(setComments)
      .catch(() => setComments([]))
      .finally(() => setLoading(false))
  }, [open, post, user])

  // Organizar comentários em árvore (comentários raiz e respostas aninhadas)
  const tree = useMemo(() => {
    const nodesMap = new Map<string, CommentNode>()
    comments.forEach((c) => {
      nodesMap.set(c.id, { comment: c, replies: [] })
    })

    const roots: CommentNode[] = []
    comments.forEach((c) => {
      const node = nodesMap.get(c.id)!
      if (c.parent_id && nodesMap.has(c.parent_id)) {
        nodesMap.get(c.parent_id)!.replies.push(node)
      } else {
        roots.push(node)
      }
    })
    return roots
  }, [comments])

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user) {
      onOpenChange(false)
      openAuth('login')
      return
    }
    if (blockedWithAuthor) {
      toast({
        title: 'Ação não permitida',
        description:
          'Você não pode comentar em publicações deste usuário devido a um bloqueio ativo.',
        variant: 'destructive',
      })
      return
    }
    if (!post || !text.trim()) return

    // Se estiver respondendo e o autor do comentário estiver bloqueado
    if (replyingTo && replyingTo.author && replyingTo.author !== user.id) {
      const b = await checkIsBlocked(replyingTo.author)
      if (b.isBlocked) {
        toast({
          title: 'Ação não permitida',
          description: 'Existe um bloqueio ativo entre você e o autor deste comentário.',
          variant: 'destructive',
        })
        return
      }
    }

    setSending(true)
    try {
      const item = await addComment(post.id, text.trim(), replyingTo?.id)
      setComments((prev) => [
        ...prev,
        { ...item, expand: { author: user, parent_id: replyingTo || undefined } },
      ])
      setText('')
      setReplyingTo(null)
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

  const handleDelete = async (commentId: string) => {
    if (!post) return
    setDeletingId(commentId)
    try {
      await deleteComment(commentId, post.id)
      // Exclui o comentário e suas respostas da lista local
      setComments((prev) => prev.filter((c) => c.id !== commentId && c.parent_id !== commentId))
      if (replyingTo?.id === commentId) {
        setReplyingTo(null)
      }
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
  }

  const renderComment = (node: CommentNode, depth = 0) => {
    const { comment, replies } = node
    const isOwner = user && comment.author === user.id
    // Admin master pode excluir qualquer comentário (papel no banco users.role)
    const isAdminMaster = user?.role === 'admin_master'
    const canDelete = Boolean(isOwner || isAdminMaster)
    const busy = deletingId === comment.id
    const isTarget = replyingTo?.id === comment.id

    return (
      <div
        key={comment.id}
        className={`group space-y-2.5 ${depth > 0 ? 'ml-6 border-l-2 border-violet-100 pl-3 sm:ml-8' : ''}`}
      >
        <div className="flex items-start gap-2.5">
          <ProfileAvatar user={comment.expand?.author} size={depth > 0 ? 'xs' : 'sm'} />
          <div className="min-w-0 flex-1">
            <div
              className={`relative rounded-2xl px-3.5 py-2 pr-8 transition ${
                isTarget ? 'border border-[#4d0cff]/40 bg-violet-50/80 shadow-sm' : 'bg-zinc-100/90'
              }`}
            >
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-zinc-900">
                  {comment.expand?.author?.name || 'Usuário'}
                </p>
                {comment.expand?.parent_id?.expand?.author && (
                  <span className="text-[10px] text-zinc-400">
                    em resposta a @{comment.expand.parent_id.expand.author.username}
                  </span>
                )}
              </div>
              <p className="mt-0.5 break-words text-sm text-zinc-800">{comment.content}</p>
              {canDelete && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(comment.id)}
                  className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full text-zinc-400 opacity-80 hover:bg-white hover:text-red-500 group-hover:opacity-100"
                  title={
                    isAdminMaster && !isOwner
                      ? 'Excluir comentário como admin master'
                      : 'Excluir comentário'
                  }
                >
                  {busy ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            <div className="ml-2 mt-1 flex items-center gap-3 text-[11px] text-zinc-400">
              <span>{timeAgo(comment.created)}</span>
              {!blockedWithAuthor && user && (
                <button
                  type="button"
                  onClick={() => setReplyingTo(comment)}
                  className="inline-flex items-center gap-1 font-bold text-[#4d0cff] hover:underline"
                >
                  <CornerDownRight className="h-3 w-3" />
                  Responder
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Respostas aninhadas */}
        {replies.length > 0 && (
          <div className="space-y-2.5">
            {replies.map((replyNode) => renderComment(replyNode, depth + 1))}
          </div>
        )}
      </div>
    )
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

        <div className="min-h-[180px] flex-1 space-y-4 overflow-y-auto py-3">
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
          {!loading && tree.map((node) => renderComment(node, 0))}
        </div>

        {/* Aviso de bloqueio ou barra de resposta */}
        {blockedWithAuthor ? (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-500" />
            <span>
              Existe um bloqueio ativo entre você e o autor desta publicação. Comentários
              desativados.
            </span>
          </div>
        ) : (
          <div className="space-y-2 border-t pt-3">
            {replyingTo && (
              <div className="flex items-center justify-between rounded-xl bg-violet-50 px-3 py-1.5 text-xs text-[#4d0cff]">
                <span className="flex items-center gap-1.5 truncate">
                  <CornerDownRight className="h-3.5 w-3.5" />
                  Respondendo a{' '}
                  <strong className="font-bold">
                    @{replyingTo.expand?.author?.username || 'usuário'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  className="rounded p-1 hover:bg-violet-100 text-zinc-500"
                  title="Cancelar resposta"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <form onSubmit={send} className="flex gap-2">
              <ProfileAvatar user={user} size="sm" />
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  user
                    ? replyingTo
                      ? `Responder a @${replyingTo.expand?.author?.username || 'usuário'}...`
                      : 'Escreva um comentário...'
                    : 'Entre para comentar'
                }
                disabled={!user || sending}
                className="rounded-full"
              />
              <Button
                type="submit"
                size="icon"
                disabled={!text.trim() || sending}
                className="shrink-0 rounded-full bg-[#4d0cff]"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
