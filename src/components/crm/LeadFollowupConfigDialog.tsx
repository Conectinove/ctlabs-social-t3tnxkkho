import { useState, useEffect } from 'react'
import { Loader2, RefreshCcw, CalendarClock, Send, CheckCircle2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { CrmLead, CrmLeadFollowupStatus } from '@/types'
import { CRM_FOLLOWUP_STATUS_LABELS, updateLead } from '@/services/crm'

interface LeadFollowupConfigDialogProps {
  lead: CrmLead | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (savedLead: CrmLead) => void
}

/**
 * Configuração da sequência de follow-up de um lead do CRM (migração 0059):
 * dias entre toques, quantidade de toques e status da sequência.
 */
export function LeadFollowupConfigDialog({
  lead,
  open,
  onOpenChange,
  onSuccess,
}: LeadFollowupConfigDialogProps) {
  const { toast } = useToast()
  const [intervalDays, setIntervalDays] = useState<string>('3')
  const [maxTouches, setMaxTouches] = useState<string>('3')
  const [followupStatus, setFollowupStatus] = useState<CrmLeadFollowupStatus>('inativa')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && lead) {
      setIntervalDays(String(lead.followup_interval_days || 3))
      setMaxTouches(String(lead.followup_max_touches || 3))
      setFollowupStatus(lead.followup_status || 'inativa')
    }
  }, [open, lead])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!lead) return

    const interval = Math.max(1, Math.min(180, parseInt(intervalDays, 10) || 3))
    const touches = Math.max(1, Math.min(20, parseInt(maxTouches, 10) || 3))

    setSaving(true)
    try {
      const updated = await updateLead(lead.id, {
        followup_interval_days: interval,
        followup_max_touches: touches,
        followup_status: followupStatus,
      })

      toast({
        title: 'Sequência de follow-up salva',
        description:
          followupStatus === 'ativa'
            ? `Sequência ativa para ${updated.name}: até ${touches} toques a cada ${interval} dia(s).`
            : `Sequência de ${updated.name}: ${touches} toques a cada ${interval} dia(s) (${CRM_FOLLOWUP_STATUS_LABELS[followupStatus]}).`,
      })

      onSuccess?.(updated)
      onOpenChange(false)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar a sequência',
        description: err?.message || 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (!lead) return null

  const touchesSent = lead.followup_touches_sent || 0
  const finished = followupStatus === 'concluida' || touchesSent >= (Number(maxTouches) || 3)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-zinc-900">
            <RefreshCcw className="h-5 w-5 text-[#4d0cff]" />
            Sequência de follow-up
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            Configure os toques automáticos de recontato para <strong>{lead.name}</strong>. Cada
            toque enviado pelo botão “Enviar follow-up” é registrado de verdade no histórico.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="followup-interval" className="text-xs font-bold text-zinc-700">
                Dias entre toques
              </Label>
              <Input
                id="followup-interval"
                type="number"
                min={1}
                max={180}
                value={intervalDays}
                onChange={(e) => setIntervalDays(e.target.value)}
                className="h-10 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="followup-touches" className="text-xs font-bold text-zinc-700">
                Número de toques
              </Label>
              <Input
                id="followup-touches"
                type="number"
                min={1}
                max={20}
                value={maxTouches}
                onChange={(e) => setMaxTouches(e.target.value)}
                className="h-10 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-zinc-700">Status da sequência</Label>
            <Select
              value={followupStatus}
              onValueChange={(val: CrmLeadFollowupStatus) => setFollowupStatus(val)}
            >
              <SelectTrigger className="h-10 text-sm">
                <SelectValue placeholder="Selecione o status" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CRM_FOLLOWUP_STATUS_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg bg-violet-50/70 border border-violet-200/80 p-3 text-xs text-violet-900 flex items-start gap-2">
            {finished ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <CalendarClock className="h-4 w-4 text-[#4d0cff] shrink-0 mt-0.5" />
            )}
            <div className="flex flex-col gap-1">
              <span>
                <span className="font-bold">Progresso real:</span> {touchesSent} de{' '}
                {Number(maxTouches) || 3} toque(s) enviado(s).
              </span>
              {followupStatus === 'ativa' && !finished && (
                <span className="text-violet-700">
                  Próximo toque: nº {touchesSent + 1}, a cada {Number(intervalDays) || 3} dia(s)
                  após o último envio.
                </span>
              )}
              {finished && (
                <Badge variant="outline" className="w-fit border-emerald-300 text-emerald-700">
                  Sequência concluída
                </Badge>
              )}
            </div>
          </div>

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white font-bold"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Salvando...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Salvar sequência
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
