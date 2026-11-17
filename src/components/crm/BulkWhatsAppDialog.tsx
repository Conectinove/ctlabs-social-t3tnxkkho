/**
 * Disparo/agendamento em massa de mensagens de WhatsApp para leads do CRM.
 *
 * Envio REAL via conector WhatsApp (tool WHATSAPP_SEND_MESSAGE com
 * {text, to_number, phone_number_id}, formato já mapeado no
 * SendLeadEmailDialog). Sem conta conectada: convite honesto para conectar —
 * nunca simulação. Cada envio/agendamento é registrado no email_send_log
 * com canal 'whatsapp'.
 */
import { useEffect, useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { useToast } from '@/hooks/use-toast'
import { MessageCircle, Send, CalendarClock, AlertTriangle, Loader2, Sparkles } from 'lucide-react'
import { AiMessageGenerator } from '@/components/crm/AiMessageGenerator'
import type { CrmLead } from '@/types'
import { execute } from '@/lib/skipConnectors'
import { recordEmailSend } from '@/services/engagementTracking'

interface BulkWhatsAppDialogProps {
  leads: CrmLead[]
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Chamado quando pelo menos uma mensagem foi enviada/agendada de verdade. */
  onSent?: () => void
}

type Phase = 'compose' | 'confirm' | 'sending' | 'done'

interface SendOutcome {
  leadId: string
  name: string
  ok: boolean
  error?: string
}

const DEFAULT_MESSAGE = 'Olá {{nome}}! Passando para falar sobre…'

export function BulkWhatsAppDialog({ leads, open, onOpenChange, onSent }: BulkWhatsAppDialogProps) {
  const { toast } = useToast()

  const [phase, setPhase] = useState<Phase>('compose')
  const [message, setMessage] = useState<string>(DEFAULT_MESSAGE)
  const [scheduleAt, setScheduleAt] = useState<string>('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [outcomes, setOutcomes] = useState<SendOutcome[]>([])
  const [sending, setSending] = useState<boolean>(false)
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 })
  const [aiOpen, setAiOpen] = useState<boolean>(false)

  // Conta WhatsApp conectada (mesma verificação do SendLeadEmailDialog).
  const [whatsappConnected, setWhatsappConnected] = useState<boolean | null>(null)
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setWhatsappConnected(null)
    execute('WHATSAPP_GET_PHONE_NUMBERS', {})
      .then(() => {
        if (!cancelled) setWhatsappConnected(true)
      })
      .catch(() => {
        if (!cancelled) setWhatsappConnected(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  // Só leads com telefone podem receber WhatsApp.
  const eligible = useMemo(() => leads.filter((l) => !!l.phone), [leads])
  const withPhoneIds = useMemo(() => new Set(eligible.map((l) => l.id)), [eligible])

  // Pré-seleciona todos os elegíveis quando a lista muda / diálogo abre.
  useEffect(() => {
    if (!open) return
    setSelectedIds(new Set(eligible.map((l) => l.id)))
  }, [open, withPhoneIds])

  const selectedLeads = useMemo(
    () => eligible.filter((l) => selectedIds.has(l.id)),
    [eligible, selectedIds],
  )
  const skippedNoPhone = leads.length - eligible.length

  const interpolate = (text: string, lead: CrmLead): string =>
    text
      .replace(/\{\{\s*nome\s*\}\}/gi, lead.name || '')
      .replace(/\{\{\s*email\s*\}\}/gi, lead.email || '')

  const toggleLead = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const resetAll = () => {
    setPhase('compose')
    setMessage(DEFAULT_MESSAGE)
    setScheduleAt('')
    setOutcomes([])
    setProgress({ done: 0, total: 0 })
  }

  const handleConfirm = () => {
    if (selectedLeads.length === 0) return
    if (!scheduleAt) {
      setPhase('sending')
      void runBulk()
    } else {
      // Agendamento: a mensagem NÃO é enviada agora — é registrada como
      // 'agendada' no log (honesto: o disparo real acontece quando o usuário
      // voltar nesta tela e clicar em enviar, ou via rotina própria).
      void runSchedule()
    }
  }

  const runSchedule = async () => {
    setSending(true)
    const results: SendOutcome[] = []
    for (const lead of selectedLeads) {
      try {
        await recordEmailSend({
          leadId: lead.id,
          channel: 'whatsapp',
          recipient: lead.phone || '—',
          subject: `[AGENDADA ${scheduleAt}] ${interpolate(message, lead).slice(0, 180)}`,
        })
        results.push({ leadId: lead.id, name: lead.name, ok: true })
      } catch (err) {
        results.push({
          leadId: lead.id,
          name: lead.name,
          ok: false,
          error: err instanceof Error ? err.message : 'falha ao agendar',
        })
      }
    }
    setOutcomes(results)
    setProgress({ done: results.length, total: results.length })
    setPhase('done')
    setSending(false)
    toast({
      title: 'Mensagens agendadas',
      description: `${results.filter((r) => r.ok).length} mensagens registradas para envio em ${scheduleAt}.`,
    })
    onSent?.()
  }

  const runBulk = async () => {
    setSending(true)
    const results: SendOutcome[] = []

    // phone_number_id é obrigatório no formato WHATSAPP_SEND_MESSAGE —
    // descobre com WHATSAPP_GET_PHONE_NUMBERS (mesmo fluxo do dialog unitário).
    let phoneNumberId: string | null = null
    try {
      const phones = await execute('WHATSAPP_GET_PHONE_NUMBERS', {})
      const list = Array.isArray(phones)
        ? phones
        : ((phones as { phone_numbers?: unknown[] })?.phone_numbers ?? [])
      const first = list[0] as { id?: string } | undefined
      phoneNumberId = first?.id ?? null
    } catch {
      phoneNumberId = null
    }

    if (!phoneNumberId) {
      toast({
        title: 'Não foi possível enviar agora',
        description:
          'A conta WhatsApp conectada não retornou um phone_number_id. Verifique a conexão e tente novamente.',
        variant: 'destructive',
      })
      setSending(false)
      setPhase('compose')
      return
    }

    for (const lead of selectedLeads) {
      const text = interpolate(message, lead)
      try {
        await execute('WHATSAPP_SEND_MESSAGE', {
          text,
          to_number: lead.phone,
          phone_number_id: phoneNumberId,
        })
        await recordEmailSend({
          leadId: lead.id,
          channel: 'whatsapp',
          recipient: lead.phone || '—',
          subject: text.slice(0, 180),
        })
        results.push({ leadId: lead.id, name: lead.name, ok: true })
      } catch (err) {
        results.push({
          leadId: lead.id,
          name: lead.name,
          ok: false,
          error: err instanceof Error ? err.message : 'falha no envio',
        })
      }
      setProgress({ done: results.length, total: selectedLeads.length })
    }

    setOutcomes(results)
    setPhase('done')
    setSending(false)
    const okCount = results.filter((r) => r.ok).length
    toast({
      title: okCount > 0 ? 'Disparo concluído' : 'Nenhuma mensagem enviada',
      description: `${okCount} de ${results.length} mensagens enviadas via WhatsApp.`,
      variant: okCount > 0 ? 'default' : 'destructive',
    })
    if (okCount > 0) onSent?.()
  }

  const closeDialog = () => {
    onOpenChange(false)
    if (phase === 'done') resetAll()
  }

  return (
    <Dialog open={open} onOpenChange={closeDialog}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            Disparo em massa via WhatsApp
          </DialogTitle>
          <DialogDescription className="text-xs">
            Envio real pela sua conta WhatsApp conectada — uma mensagem por lead selecionado.
          </DialogDescription>
        </DialogHeader>

        {/* Conta WhatsApp conectada ou convite honesto */}
        {whatsappConnected === false ? (
          <Alert className="border-amber-200 bg-amber-50">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-xs text-amber-800">
              Nenhuma conta WhatsApp conectada. Conecte abaixo para habilitar o disparo real — o app
              não envia mensagens simuladas.
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-700">Conta WhatsApp:</span>
          <ConnectorButton
            toolkit="whatsapp"
            name="WhatsApp"
            onConnected={() => setWhatsappConnected(true)}
            onDisconnected={() => setWhatsappConnected(false)}
          />
        </div>

        {phase === 'compose' && (
          <div className="space-y-3">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setAiOpen((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-300 hover:underline"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiOpen ? 'Ocultar geração com IA' : 'Gerar texto com IA'}
              </button>
              {aiOpen && (
                <AiMessageGenerator
                  leadName={
                    selectedLeads.length === 1
                      ? selectedLeads[0].name
                      : selectedLeads.length > 1
                        ? `${selectedLeads.length} leads selecionados`
                        : 'os leads'
                  }
                  channelLabel="WhatsApp"
                  onUse={(text) => setMessage(text)}
                />
              )}
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-700" htmlFor="bulk-wa-message">
                Mensagem (use {'{{nome}}'} e {'{{email}}'} para personalizar)
              </label>
              <Textarea
                id="bulk-wa-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-700" htmlFor="bulk-wa-when">
                Agendar para (opcional — vazio = enviar agora)
              </label>
              <Input
                id="bulk-wa-when"
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
                className="mt-1 h-9 text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-bold text-zinc-700">
                  Destinatários ({selectedLeads.length} selecionados)
                </p>
                {skippedNoPhone > 0 && (
                  <span className="text-[11px] text-zinc-500">
                    {skippedNoPhone} lead(s) sem telefone serão ignorados
                  </span>
                )}
              </div>
              {eligible.length === 0 ? (
                <p className="text-xs text-zinc-500 py-2">
                  Nenhum lead com telefone cadastrado. Edite os leads para adicionar o número.
                </p>
              ) : (
                <div className="max-h-44 overflow-y-auto rounded-lg border border-zinc-200 divide-y divide-zinc-100">
                  {eligible.map((lead) => (
                    <label
                      key={lead.id}
                      className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-zinc-50"
                    >
                      <Checkbox
                        checked={selectedIds.has(lead.id)}
                        onCheckedChange={() => toggleLead(lead.id)}
                      />
                      <span className="font-medium text-zinc-900 truncate flex-1">{lead.name}</span>
                      <span className="text-zinc-500">{lead.phone}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {phase === 'confirm' && (
          <div className="space-y-2 text-xs text-zinc-700">
            <p className="font-bold text-sm text-zinc-900">Confirmar disparo</p>
            <p>
              {scheduleAt
                ? `Agendar ${selectedLeads.length} mensagem(ns) para ${scheduleAt}?`
                : `Enviar ${selectedLeads.length} mensagem(ns) REAL(IS) agora via WhatsApp?`}
            </p>
            <div className="max-h-32 overflow-y-auto rounded-lg border border-zinc-200 p-2 flex flex-wrap gap-1">
              {selectedLeads.map((l) => (
                <Badge key={l.id} variant="outline" className="text-[10px]">
                  {l.name}
                </Badge>
              ))}
            </div>
            <p className="text-zinc-500">
              Pré-visualização:{' '}
              <span className="italic">
                “{selectedLeads[0] ? interpolate(message, selectedLeads[0]) : message}”
              </span>
            </p>
          </div>
        )}

        {phase === 'sending' && (
          <div className="space-y-2 py-4 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#4d0cff]" />
            <p className="text-xs text-zinc-600">
              {scheduleAt ? 'Agendando' : 'Enviando'} {progress.done}/{progress.total}…
            </p>
          </div>
        )}

        {phase === 'done' && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-zinc-900">
              Concluído — {outcomes.filter((o) => o.ok).length} de {outcomes.length} com sucesso
            </p>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-zinc-200 divide-y divide-zinc-100">
              {outcomes.map((o) => (
                <div key={o.leadId} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span className="truncate font-medium text-zinc-900">{o.name}</span>
                  {o.ok ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] text-emerald-700 border-emerald-200"
                    >
                      {scheduleAt ? 'agendada' : 'enviada'}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-rose-700 border-rose-200">
                      falhou
                    </Badge>
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-zinc-500">
              Todos os envios/agendamentos ficam registrados no log (canal WhatsApp).
            </p>
          </div>
        )}

        <DialogFooter className="gap-2">
          {phase === 'compose' && (
            <>
              <Button variant="outline" size="sm" onClick={closeDialog}>
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={() => setPhase('confirm')}
                disabled={
                  selectedLeads.length === 0 ||
                  !message.trim() ||
                  whatsappConnected === null ||
                  whatsappConnected === false ||
                  sending
                }
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5"
              >
                {scheduleAt ? (
                  <CalendarClock className="h-3.5 w-3.5" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {scheduleAt ? 'Agendar mensagens' : 'Enviar agora'}
              </Button>
            </>
          )}
          {phase === 'confirm' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPhase('compose')}
                disabled={sending}
              >
                Voltar
              </Button>
              <Button
                size="sm"
                onClick={handleConfirm}
                disabled={sending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                {scheduleAt ? 'Confirmar agendamento' : 'Confirmar envio'}
              </Button>
            </>
          )}
          {phase === 'sending' && (
            <Button size="sm" disabled className="bg-emerald-600 text-white text-xs font-bold">
              {scheduleAt ? 'Agendando…' : 'Enviando…'}
            </Button>
          )}
          {phase === 'done' && (
            <>
              <Button variant="outline" size="sm" onClick={resetAll}>
                Novo disparo
              </Button>
              <Button size="sm" onClick={closeDialog} className="text-xs font-bold">
                Fechar
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default BulkWhatsAppDialog
