import React, { useState, useEffect } from 'react'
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
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  createLead,
  updateLead,
  CreateLeadInput,
  CRM_STATUS_LABELS,
  CRM_SOURCE_LABELS,
} from '@/services/crm'
import { CrmLead, CrmLeadStatus, CrmLeadSource, CrmLeadFollowupStatus } from '@/types'
import { FOLLOWUP_STATUS_OPTIONS } from '@/services/crm'
import { UserPlus, UserCheck, Loader2, Sparkles } from 'lucide-react'

interface CreateEditLeadDialogProps {
  lead: CrmLead | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (savedLead: CrmLead) => void
}

export function CreateEditLeadDialog({
  lead,
  open,
  onOpenChange,
  onSuccess,
}: CreateEditLeadDialogProps) {
  const { toast } = useToast()
  const isEditing = !!lead

  const [name, setName] = useState<string>('')
  const [email, setEmail] = useState<string>('')
  const [phone, setPhone] = useState<string>('')
  const [source, setSource] = useState<CrmLeadSource>('instagram')
  const [status, setStatus] = useState<CrmLeadStatus>('novo')
  const [notes, setNotes] = useState<string>('')
  const [followupEnabled, setFollowupEnabled] = useState<boolean>(false)
  const [followupIntervalDays, setFollowupIntervalDays] = useState<number>(3)
  const [followupMaxTouches, setFollowupMaxTouches] = useState<number>(3)
  const [followupStatus, setFollowupStatus] = useState<CrmLeadFollowupStatus>('ativa')
  const [saving, setSaving] = useState<boolean>(false)

  useEffect(() => {
    if (open) {
      if (lead) {
        setName(lead.name || '')
        setEmail(lead.email || '')
        setPhone(lead.phone || '')
        setSource(lead.source || 'instagram')
        setStatus(lead.status || 'novo')
        setNotes(lead.notes || '')
        setFollowupEnabled(lead.followup_enabled || false)
        setFollowupIntervalDays(lead.followup_interval_days ?? 3)
        setFollowupMaxTouches(lead.followup_max_touches ?? 3)
        setFollowupStatus(lead.followup_status || 'ativa')
      } else {
        setName('')
        setEmail('')
        setPhone('')
        setSource('instagram')
        setStatus('novo')
        setNotes('')
        setFollowupEnabled(false)
        setFollowupIntervalDays(3)
        setFollowupMaxTouches(3)
        setFollowupStatus('ativa')
      }
    }
  }, [open, lead])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Por favor, insira o nome do lead.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      if (isEditing && lead) {
        const previousStatus = lead.status
        const updated = await updateLead(
          lead.id,
          {
            name: name.trim(),
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
            source,
            status,
            notes: notes.trim() || undefined,
            followup_enabled: followupEnabled,
            followup_interval_days: followupIntervalDays,
            followup_max_touches: followupMaxTouches,
            followup_status: followupEnabled ? followupStatus : 'pausada',
          },
          previousStatus,
        )

        toast({
          title: 'Lead atualizado',
          description:
            status !== previousStatus
              ? `Status alterado para "${CRM_STATUS_LABELS[status]?.label ?? status}". Tarefa de acompanhamento adicionada em Datas Próximas!`
              : `Dados de ${updated.name} atualizados com sucesso.`,
        })

        onSuccess?.(updated)
      } else {
        const payload: CreateLeadInput = {
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          source,
          status,
          notes: notes.trim() || undefined,
          followup_enabled: followupEnabled,
          followup_interval_days: followupIntervalDays,
          followup_max_touches: followupMaxTouches,
          followup_status: followupEnabled ? followupStatus : 'pausada',
        }
        const created = await createLead(payload)

        toast({
          title: 'Lead cadastrado com sucesso!',
          description: `${created.name} foi adicionado ao funil e uma primeira tarefa foi programada em Datas Próximas.`,
        })

        onSuccess?.(created)
      }

      onOpenChange(false)
    } catch (err: any) {
      console.error('Erro ao salvar lead:', err)
      toast({
        title: 'Erro ao salvar lead',
        description: err?.message || 'Ocorreu uma falha ao salvar as informações no CRM.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-violet-100 text-[#4d0cff]">
              {isEditing ? <UserCheck className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-zinc-900">
                {isEditing ? 'Editar Lead do CRM' : 'Novo Lead'}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                {isEditing
                  ? 'Atualize as informações do contato e avance o status no funil.'
                  : 'Cadastre um novo contato ou cliente potencial para acompanhar conversões.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="lead-name" className="text-xs font-bold text-zinc-700">
              Nome Completo *
            </Label>
            <Input
              id="lead-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Beatriz Lima"
              required
              className="h-10 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="lead-email" className="text-xs font-bold text-zinc-700">
                E-mail
              </Label>
              <Input
                id="lead-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="beatriz@exemplo.com"
                className="h-10 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-phone" className="text-xs font-bold text-zinc-700">
                Telefone / WhatsApp
              </Label>
              <Input
                id="lead-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(11) 99999-9999"
                className="h-10 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-zinc-700">Origem do Lead</Label>
              <Select value={source} onValueChange={(val: CrmLeadSource) => setSource(val)}>
                <SelectTrigger className="h-10 text-sm">
                  <SelectValue placeholder="Selecione o canal" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CRM_SOURCE_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-zinc-700">Status no Funil</Label>
              <Select value={status} onValueChange={(val: CrmLeadStatus) => setStatus(val)}>
                <SelectTrigger className="h-10 text-sm">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CRM_STATUS_LABELS).map(([key, meta]) => (
                    <SelectItem key={key} value={key}>
                      {meta.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="lead-notes" className="text-xs font-bold text-zinc-700">
              Notas & Histórico
            </Label>
            <Textarea
              id="lead-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes sobre a conversa, interesses em produtos ou comunidade..."
              rows={3}
              className="text-sm"
            />
          </div>

          {/* Sequência de Follow-up */}
          <div className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={followupEnabled}
                onChange={(e) => setFollowupEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#4d0cff]"
              />
              <span className="text-xs font-bold text-zinc-800">
                Sequência de follow-up por e-mail
              </span>
            </label>
            {followupEnabled && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-zinc-600">Dias entre toques</Label>
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    value={followupIntervalDays}
                    onChange={(e) =>
                      setFollowupIntervalDays(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-zinc-600">Número de toques</Label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={followupMaxTouches}
                    onChange={(e) =>
                      setFollowupMaxTouches(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="h-9 text-sm"
                  />
                </div>
              </div>
            )}
            {followupEnabled && (
              <div className="space-y-1">
                <Label className="text-[11px] font-bold text-zinc-600">Status da sequência</Label>
                <Select value={followupStatus} onValueChange={(v: string) => setFollowupStatus(v)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FOLLOWUP_STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="rounded-lg bg-violet-50/70 border border-violet-200/80 p-3 text-xs text-violet-900 flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-[#4d0cff] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Automação de Funil ativa:</span> Cada alteração de etapa
              gera automaticamente uma tarefa com data sugerida na lista de "Datas Próximas".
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
              ) : isEditing ? (
                'Salvar Alterações'
              ) : (
                'Criar Lead'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
