import { useState, useEffect } from 'react'
import {
  Ban,
  Bookmark,
  EyeOff,
  Flag,
  HandCoins,
  MoreVertical,
  PencilLine,
  Pin,
  Repeat2,
  ShieldAlert,
  SendHorizontal,
  Clock,
  Trash2,
  ThumbsDown,
} from 'lucide-react'
import { muteTopicFor7Days } from '@/services/recommendation'
import { togglePinPost, publishScheduledPostNow, deletePost } from '@/services/posts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { checkIsPostSaved, savePost, unsavePost, hidePost } from '@/services/preferences'
import TipDialog from '@/components/TipDialog'
import ReportDialog from '@/components/ReportDialog'
import RepostDialog from '@/components/RepostDialog'
import { blockUser } from '@/services/blocks'
import { cn } from '@/lib/utils'
import { Post } from '@/types'

/** Botão "Gorjeta" do post — abre checkout simulado para o criador. */
export function TipButton({ post, compact }: { post: Post; compact?: boolean }) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const [open, setOpen] = useState(false)
  const [tipsSentCount, setTipsSentCount] = useState<number>(0)
  const author = post.expand?.author
  const isOwnPost = user?.id === author?.id

  const click = () => {
    if (!user) {
      openAuth('login')
      return
    }
    setOpen(true)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next && open) {
      // Quando fechar o dialog após gorjeta
    }
    setOpen(next)
  }

  if (isOwnPost || !author) return null

  return (
    <>
      <button
        onClick={click}
        title="Enviar gorjeta ao criador"
        className={cn(
          'flex items-center gap-1.5 rounded-full px-1 py-1 text-xs transition hover:text-amber-600',
          compact && 'px-2',
          tipsSentCount > 0 && 'text-amber-600 font-bold',
        )}
      >
        <HandCoins className="h-5 w-5" />
        <span>Gorjeta</span>
        {tipsSentCount > 0 && (
          <span className="rounded-full bg-amber-100 px-1.5 py-0.2 text-[10px] font-black text-amber-800">
            +{tipsSentCount}
          </span>
        )}
      </button>
      <TipDialog
        creator={author}
        postId={post.id}
        open={open}
        onOpenChange={handleOpenChange}
        onTipSent={() => setTipsSentCount((prev) => prev + 1)}
      />
    </>
  )
}

/** Menu de ações do post (⋯) — contém Repostar, Denunciar e Bloquear usuário. */
export function PostMenu({
  post,
  onBlocked,
  onReposted,
  onPinToggled,
  onPostUpdated,
  onPostDeleted,
  onMutedTopic,
  onHideAuthor,
  onEdit,
}: {
  post: Post
  onBlocked?: (userId: string) => void
  onReposted?: (repost: Post) => void
  onPinToggled?: (postId: string, pinned: boolean) => void
  onPostUpdated?: (updated: Post) => void
  onPostDeleted?: (postId: string) => void
  onMutedTopic?: (topic: string) => void
  onHideAuthor?: (authorId: string) => void
  onEdit?: (post: Post) => void
}) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [reportOpen, setReportOpen] = useState(false)
  const [repostOpen, setRepostOpen] = useState(false)
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [hidingAuthor, setHidingAuthor] = useState(false)

  useEffect(() => {
    if (user?.id && post.id) {
      checkIsPostSaved(post.id)
        .then(setIsSaved)
        .catch(() => {})
    }
  }, [user?.id, post.id])

  const handleToggleSave = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      if (isSaved) {
        await unsavePost(post.id)
        setIsSaved(false)
        toast({ title: 'Post removido dos salvos' })
      } else {
        await savePost(post.id)
        setIsSaved(true)
        toast({ title: 'Post salvo!', description: 'Acesse em Configurações > Posts Salvos' })
      }
    } catch {
      toast({ title: 'Não foi possível salvar o post', variant: 'destructive' })
    }
  }

  const handleHide = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      await hidePost(post.id)
      toast({
        title: 'Post ocultado',
        description: 'Você pode reverter em Configurações > Oculto do Perfil',
      })
      onBlocked?.(post.id)
    } catch {
      toast({ title: 'Erro ao ocultar post', variant: 'destructive' })
    }
  }

  // Identificar tópicos/hashtags do post para "Menos disso"
  const postTags = (post.content?.match(/#([\w\u00C0-\u017F]+)/g) || []).map((t) => t.toLowerCase())
  const postCategory = (post as any).category
  if (postCategory && !postTags.includes(`#${postCategory.toLowerCase()}`)) {
    postTags.push(`#${postCategory.toLowerCase()}`)
  }
  const primaryTopic = postTags[0] || (postCategory ? `#${postCategory.toLowerCase()}` : null)

  const handleMuteTopic = () => {
    if (!primaryTopic) {
      handleHide()
      return
    }
    muteTopicFor7Days(primaryTopic)
    toast({
      title: 'Menos disso por 7 dias',
      description: `Ocultamos conteúdos relacionados a ${primaryTopic} do seu feed Para Você pelos próximos 7 dias.`,
    })
    onMutedTopic?.(primaryTopic)
    onPostDeleted?.(post.id)
  }
  const author = post.expand?.author
  const isOwnPost = user?.id === author?.id
  // Edição avançada de admin master: editar/excluir QUALQUER conteúdo (decisão do
  // usuário — papel no banco users.role). Usuário comum não vê estes controles.
  const isAdminMaster = user?.role === 'admin_master'
  const isScheduledFuture =
    Boolean(post.scheduled_at) && new Date(post.scheduled_at).getTime() > Date.now()

  const handlePublishNow = async () => {
    try {
      const updated = await publishScheduledPostNow(post.id)
      toast({
        title: 'Post publicado agora!',
        description: 'O agendamento foi cancelado e o conteúdo já está visível para todos no feed.',
      })
      onPostUpdated?.(updated)
    } catch (err) {
      toast({
        title: 'Erro ao publicar agora',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    }
  }

  const handleDeletePost = async () => {
    try {
      await deletePost(post.id)
      toast({
        title: isScheduledFuture ? 'Post agendado cancelado' : 'Publicação removida',
      })
      onPostDeleted?.(post.id)
    } catch (err) {
      toast({
        title: 'Erro ao remover publicação',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    }
  }

  const handleBlock = async () => {
    if (!author?.id) return
    setBlocking(true)
    try {
      await blockUser(author.id)
      toast({
        title: 'Usuário bloqueado',
        description: `@${author.username || 'usuário'} foi bloqueado com sucesso. Suas publicações e interações foram ocultadas.`,
      })
      setBlockConfirmOpen(false)
      onBlocked?.(author.id)
    } catch (err) {
      toast({
        title: 'Não foi possível bloquear',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setBlocking(false)
    }
  }

  const handleSeeLessAuthor = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!author?.id) return
    setHidingAuthor(true)
    try {
      const { hideAuthor } = await import('@/services/preferences')
      await hideAuthor(author.id)
      toast({
        title: `Ver menos de @${author.username || 'autor'}`,
        description:
          'Posts deste autor não aparecerão mais no seu feed. Você pode reverter isso nas Configurações.',
      })
      window.dispatchEvent(
        new CustomEvent('ctlabs:author-hidden', {
          detail: { authorId: author.id },
        }),
      )
      onHideAuthor?.(author.id)
      onBlocked?.(author.id)
    } catch (err) {
      toast({
        title: 'Não foi possível salvar preferência',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setHidingAuthor(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            aria-label="Opções da publicação"
            className="rounded-full p-1 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800"
          >
            <MoreVertical className="h-5 w-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem
            className="cursor-pointer text-zinc-700"
            onSelect={() => {
              if (!user) {
                openAuth('login')
                return
              }
              setRepostOpen(true)
            }}
          >
            <Repeat2 className="mr-2 h-4 w-4 text-[#4d0cff]" />
            Repostar
          </DropdownMenuItem>

          <DropdownMenuItem className="cursor-pointer text-zinc-700" onSelect={handleToggleSave}>
            <Bookmark className="mr-2 h-4 w-4 text-[#4d0cff]" />
            {isSaved ? 'Remover dos salvos' : 'Salvar post'}
          </DropdownMenuItem>

          {isOwnPost && isScheduledFuture && (
            <>
              <DropdownMenuItem
                className="cursor-pointer text-emerald-600 focus:text-emerald-600 font-semibold"
                onSelect={handlePublishNow}
              >
                <SendHorizontal className="mr-2 h-4 w-4 text-emerald-600" />
                Publicar agora
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer text-red-600 focus:text-red-600"
                onSelect={handleDeletePost}
              >
                <Trash2 className="mr-2 h-4 w-4 text-red-600" />
                Cancelar agendamento
              </DropdownMenuItem>
            </>
          )}

          {(isOwnPost || isAdminMaster) && onEdit && (
            <DropdownMenuItem
              className="cursor-pointer font-semibold text-[#4d0cff] focus:text-[#4d0cff]"
              onSelect={() => onEdit(post)}
            >
              <PencilLine className="mr-2 h-4 w-4 text-[#4d0cff]" />
              Editar
              {isAdminMaster && !isOwnPost && (
                <span className="ml-1 rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-violet-700">
                  admin
                </span>
              )}
            </DropdownMenuItem>
          )}

          {isOwnPost && (
            <DropdownMenuItem
              className="cursor-pointer text-zinc-700"
              onSelect={async () => {
                try {
                  const nextPinned = !post.pinned
                  await togglePinPost(post.id, nextPinned)
                  toast({
                    title: nextPinned ? 'Post fixado no topo' : 'Post desafixado',
                    description: nextPinned
                      ? 'Esta publicação agora aparece em destaque no topo do seu feed de perfil.'
                      : 'A publicação não está mais fixada no topo.',
                  })
                  onPinToggled?.(post.id, nextPinned)
                } catch {
                  toast({ title: 'Não foi possível alterar fixação', variant: 'destructive' })
                }
              }}
            >
              <Pin className="mr-2 h-4 w-4 text-amber-500" />
              {post.pinned ? 'Desafixar do perfil' : 'Fixar no topo do perfil'}
            </DropdownMenuItem>
          )}

          {(isOwnPost || isAdminMaster) && !isScheduledFuture && (
            <DropdownMenuItem
              className="cursor-pointer text-red-600 focus:text-red-600"
              onSelect={handleDeletePost}
            >
              <Trash2 className="mr-2 h-4 w-4 text-red-600" />
              {isAdminMaster && !isOwnPost ? 'Excluir como admin master' : 'Excluir publicação'}
            </DropdownMenuItem>
          )}

          <DropdownMenuItem className="cursor-pointer text-zinc-700" onSelect={handleHide}>
            <EyeOff className="mr-2 h-4 w-4 text-zinc-500" />
            Ocultar do perfil/feed
          </DropdownMenuItem>

          {primaryTopic && (
            <DropdownMenuItem className="cursor-pointer text-zinc-700" onSelect={handleMuteTopic}>
              <ThumbsDown className="mr-2 h-4 w-4 text-amber-500" />
              Menos de {primaryTopic} (7 dias)
            </DropdownMenuItem>
          )}

          {!isOwnPost && (
            <>
              <DropdownMenuItem
                className="cursor-pointer text-zinc-700 hover:text-amber-600 focus:text-amber-600"
                disabled={hidingAuthor}
                onSelect={handleSeeLessAuthor}
              >
                <EyeOff className="mr-2 h-4 w-4 text-amber-500" />
                Ver menos de @{author?.username || 'autor'}
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer text-red-600 focus:text-red-600"
                onSelect={() => {
                  if (!user) {
                    openAuth('login')
                    return
                  }
                  setReportOpen(true)
                }}
              >
                <Flag className="mr-2 h-4 w-4" />
                Denunciar post
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer text-zinc-700 hover:text-red-600 focus:text-red-600"
                onSelect={() => {
                  if (!user) {
                    openAuth('login')
                    return
                  }
                  setBlockConfirmOpen(true)
                }}
              >
                <Ban className="mr-2 h-4 w-4 text-red-500" />
                Bloquear @{author?.username || 'usuário'}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <RepostDialog
        post={post}
        open={repostOpen}
        onOpenChange={setRepostOpen}
        onReposted={onReposted}
      />

      {!isOwnPost && (
        <ReportDialog postId={post.id} open={reportOpen} onOpenChange={setReportOpen} />
      )}

      <AlertDialog open={blockConfirmOpen} onOpenChange={setBlockConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-zinc-900">
              <ShieldAlert className="h-5 w-5 text-red-500" />
              Bloquear @{author?.username || 'usuário'}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-600">
              Ao bloquear este usuário, vocês não poderão ver as publicações um do outro, nem
              curtir, comentar, seguir ou trocar mensagens.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={blocking}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBlock}
              disabled={blocking}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {blocking ? 'Bloqueando...' : 'Confirmar Bloqueio'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
