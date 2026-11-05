import { useState } from 'react'
import { CheckCircle2, Flag, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { REPORT_REASONS, ReportReason, reportPost } from '@/services/reports'
import { cn } from '@/lib/utils'

/** Diálogo de denúncia de post — apenas registra; nenhuma ação automática. */
export default function ReportDialog({
  postId,
  open,
  onOpenChange,
}: {
  postId: string
  open: boolean
  onOpenChange: (value: boolean) => void
}) {
  const { toast } = useToast()
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  const openDialog = (next: boolean) => {
    if (next) {
      setReason(null)
      setDetails('')
      setSent(false)
    }
    onOpenChange(next)
  }

  const submit = async () => {
    if (!reason) return
    setSubmitting(true)
    try {
      await reportPost(postId, reason, details)
      setSent(true)
    } catch {
      toast({
        title: 'Não foi possível enviar a denúncia',
        description: 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={openDialog}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <Flag className="h-4 w-4 text-red-500" />
            {sent ? 'Denúncia enviada' : 'Denunciar publicação'}
          </DialogTitle>
          <DialogDescription>
            Só você vê esta denúncia — o autor não é notificado. Todas as denúncias são avaliadas de
            acordo com as{' '}
            <a
              href="/diretrizes"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#4d0cff] hover:underline"
            >
              Diretrizes da Comunidade
            </a>
            .
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <p className="text-sm font-black">Denúncia registrada</p>
            <p className="text-xs leading-5 text-zinc-500">
              Obrigado por ajudar a manter a comunidade segura. A publicação foi encaminhada para a
              fila de moderação e será avaliada conforme as Diretrizes da Comunidade.
            </p>
            <Button
              onClick={() => openDialog(false)}
              className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              Fechar
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-zinc-600">Motivo da denúncia</p>
              {REPORT_REASONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setReason(item.value)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold transition',
                    reason === item.value
                      ? 'border-[#4d0cff] bg-violet-50 text-[#4d0cff]'
                      : 'border-zinc-200 text-zinc-600 hover:border-[#4d0cff]/40',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-4 w-4 shrink-0 place-items-center rounded-full border-2',
                      reason === item.value ? 'border-[#4d0cff]' : 'border-zinc-300',
                    )}
                  >
                    {reason === item.value && (
                      <span className="h-2 w-2 rounded-full bg-[#4d0cff]" />
                    )}
                  </span>
                  {item.label}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-600">Detalhes (opcional)</label>
              <Textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Descreva o que aconteceu (opcional)"
                maxLength={1000}
                className="min-h-[80px] resize-none"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => openDialog(false)}
                className="flex-1 rounded-full font-bold"
              >
                Cancelar
              </Button>
              <Button
                onClick={submit}
                disabled={!reason || submitting}
                className="flex-1 rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Enviar denúncia'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
