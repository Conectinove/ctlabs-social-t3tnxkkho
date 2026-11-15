import { useCallback, useEffect, useState } from 'react'
import { BrainCircuit, Loader2, MessageSquare, Trash2, RefreshCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import {
  clearAssistantMemory,
  listAssistantConversations,
  type AssistantConversation,
} from '@/services/assistantAgent'

/**
 * Seção "Memória" da aba Assistente: mostra as conversas que o agente
 * lembra (memória persistente real, do backend) e permite apagá-las com
 * confirmação — nada é fingido: sem conversas, o painel diz que não há
 * nada memorizado; se a limpeza falha, o erro é mostrado.
 */
export function AssistantMemoryPanel({ onCleared }: { onCleared?: () => void }) {
  const { toast } = useToast()
  const [conversations, setConversations] = useState<AssistantConversation[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setConversations(await listAssistantConversations(50))
    } catch {
      setConversations([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleClear = async () => {
    setClearing(true)
    try {
      const result = await clearAssistantMemory()
      setConfirmOpen(false)
      if (result.deletedConversations === 0) {
        toast({
          title: 'Nada para apagar',
          description: 'O assistente ainda não guarda nenhuma conversa sua.',
        })
      } else {
        toast({
          title: 'Memória apagada',
          description: `${result.deletedConversations} conversa(s) e ${result.deletedMessages} mensagem(ns) removidas do assistente.`,
        })
      }
      setConversations([])
      onCleared?.()
    } catch (err) {
      toast({
        title: 'Não foi possível apagar a memória',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-500/10">
            <BrainCircuit className="h-5 w-5 text-violet-600" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-zinc-900 dark:text-white">Memória do agente</h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              O que o Ctlabs Manager lembra das suas conversas anteriores.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Recarregar memória"
            className="h-8 rounded-full px-2 text-xs font-bold"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <RefreshCcw className="h-3.5 w-3.5" aria-hidden />
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmOpen(true)}
            disabled={clearing}
            className="h-8 rounded-full px-3 text-xs font-bold text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            {clearing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            )}
            Limpar memória
          </Button>
        </div>
      </div>

      <div className="mt-3">
        {conversations === null ? (
          <div className="space-y-2">
            <Skeleton className="h-9 rounded-lg" />
            <Skeleton className="h-9 rounded-lg" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-200 px-3 py-4 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            O assistente ainda não lembra de nada — comece uma conversa e ela aparecerá aqui.
          </p>
        ) : (
          <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
            {conversations.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/60 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0 text-violet-500" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-bold text-zinc-800 dark:text-zinc-200">
                  {c.title}
                </span>
                <span className="shrink-0 text-[10px] text-zinc-400">
                  {c.updated_at ? new Date(c.updated_at).toLocaleDateString('pt-BR') : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Confirmação antes de apagar */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Limpar memória do agente?</DialogTitle>
            <DialogDescription>
              Todas as suas conversas com o Ctlabs Manager serão apagadas de verdade — ele deixará
              de lembrar delas e não dá para desfazer. As conversas continuam no histórico desta
              tela até você recarregar.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={clearing}>
              Cancelar
            </Button>
            <Button
              onClick={() => void handleClear()}
              disabled={clearing}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {clearing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden />
              )}
              Apagar tudo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default AssistantMemoryPanel
