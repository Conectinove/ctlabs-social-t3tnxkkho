import { useEffect, useState } from 'react'
import { Ban, Loader2, ShieldCheck, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Block } from '@/types'
import { getMyBlockedUsers, unblockUser } from '@/services/blocks'
import { useToast } from '@/hooks/use-toast'

export default function BlockedUsersSection() {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [loading, setLoading] = useState(true)
  const [unblockingId, setUnblockingId] = useState('')
  const { toast } = useToast()

  const load = () => {
    setLoading(true)
    getMyBlockedUsers()
      .then(setBlocks)
      .catch(() => setBlocks([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const handleUnblock = async (blockedUserId: string) => {
    setUnblockingId(blockedUserId)
    try {
      await unblockUser(blockedUserId)
      setBlocks((prev) => prev.filter((b) => b.blocked !== blockedUserId))
      toast({ title: 'Usuário desbloqueado com sucesso' })
    } catch (err) {
      toast({
        title: 'Não foi possível desbloquear',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setUnblockingId('')
    }
  }

  return (
    <section className="border-b p-6" id="bloqueios">
      <div className="flex items-center gap-2">
        <Ban className="h-5 w-5 text-red-500" />
        <h2 className="text-base font-black">Usuários bloqueados</h2>
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        Usuários bloqueados não conseguem ver suas publicações nem interagir com você (comentários,
        mensagens, curtidas e gorjetas). O bloqueio é mútuo na exibição.
      </p>

      {loading ? (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-[#4d0cff]" />
        </div>
      ) : !blocks.length ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-500">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Você não possui nenhum usuário bloqueado no momento.</span>
        </div>
      ) : (
        <div className="mt-4 divide-y rounded-2xl border border-zinc-200 bg-white">
          {blocks.map((block) => {
            const user = block.expand?.blocked
            const busy = unblockingId === block.blocked
            return (
              <div key={block.id} className="flex items-center justify-between gap-3 p-3.5 sm:px-4">
                <div className="flex min-w-0 items-center gap-3">
                  <ProfileAvatar user={user} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-zinc-900">
                      {user?.name || 'Usuário'}
                    </p>
                    <p className="truncate text-xs text-zinc-500">@{user?.username || 'usuario'}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => handleUnblock(block.blocked)}
                  className="rounded-full border-zinc-200 text-xs font-bold text-zinc-700 hover:border-red-200 hover:text-red-600"
                >
                  {busy ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Desbloquear
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
