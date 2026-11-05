import { useState } from 'react'
import { Flag, HandCoins, MoreVertical, Repeat2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import TipDialog from '@/components/TipDialog'
import ReportDialog from '@/components/ReportDialog'
import RepostDialog from '@/components/RepostDialog'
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

/** Menu de ações do post (⋯) — contém a opção "Denunciar". */
export function PostMenu({
  post,
  onReposted,
}: {
  post: Post
  onReposted?: (newPost: Post) => void
}) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const [reportOpen, setReportOpen] = useState(false)
  const [repostOpen, setRepostOpen] = useState(false)
  const isOwnPost = user?.id === post.expand?.author?.id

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
        <DropdownMenuContent align="end" className="w-48">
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
            Denunciar
          </DropdownMenuItem>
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
    </>
  )
}
