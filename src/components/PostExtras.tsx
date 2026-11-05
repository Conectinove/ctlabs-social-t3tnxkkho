import { useState, useEffect } from 'react'
import {
  Ban,
  Bookmark,
  EyeOff,
  Flag,
  HandCoins,
  MoreVertical,
  Repeat2,
  ShieldAlert,
} from 'lucide-react'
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
  const author = post.expand?.author
  const isOwnPost = user?.id === author?.id

  const click = () => {
    if (!user) {
      openAuth('login')
      return
    }
    setOpen(true)
  }

  if (isOwnPost || !author) return null

  return (
    <>
      <button
        onClick={click}
        title="Enviar gorjeta"
        className={cn(
          'flex items-center gap-1.5 rounded-full px-1 py-1 text-xs transition hover:text-amber-600',
          compact && 'px-2',
        )}
      >
        <HandCoins className="h-5 w-5" />
        Gorjeta
      </button>
      <TipDialog creator={author} postId={post.id} open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Menu de ações do post (⋯) — contém Repostar, Denunciar e Bloquear usuário. */
export function PostMenu({
  post,
  onBlocked,
  onReposted,
}: {
  post: Post
  onBlocked?: (userId: string) => void
  onReposted?: (repost: Post) => void
}) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [reportOpen, setReportOpen] = useState(false)
  const [repostOpen, setRepostOpen] = useState(false)
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const [isSaved, setIsSaved] = useState(false)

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
  const author = post.expand?.author
  const isOwnPost = user?.id === author?.id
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

          <DropdownMenuItem className="cursor-pointer text-zinc-700" onSelect={handleHide}>
            <EyeOff className="mr-2 h-4 w-4 text-zinc-500" />
            Ocultar do perfil/feed
          </DropdownMenuItem>

          {!isOwnPost && (
            <>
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
