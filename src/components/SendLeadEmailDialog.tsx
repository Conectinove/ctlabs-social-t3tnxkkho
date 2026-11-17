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
import { useToast } from '@/hooks/use-toast'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, execute } from '@/lib/skipConnectors'
import { markLeadContacted, recordFollowupTouch } from '@/services/crm'
import { recordEmailSend } from '@/services/engagementTracking'
import { CrmLead } from '@/types'
import {
  Mail,
  MessageCircle,
  Send,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { AiMessageGenerator } from '@/components/crm/AiMessageGenerator'

type SendChannel = 'gmail' | 'outlook' | 'whatsapp'

/** Canal ativo: pode ser um dos três. "none" quando nada conectado. */
const CONNECTOR_OPTIONS: Array<{ toolkit: SendChannel; name: string }> = [
  { toolkit: 'gmail', name: 'Gmail' },
  { toolkit: 'outlook', name: 'Outlook' },
  { toolkit: 'whatsapp', name: 'WhatsApp' },
]

const CHANNEL_LABEL: Record<SendChannel, string> = {
  gmail: 'Gmail',
  outlook: 'Outlook',
  whatsapp: 'WhatsApp',
}

/** Normaliza telefone para o formato internacional exigido pela Cloud API:
 *  só dígitos, com DDI. " (11) 91234-5678" → "5511912345678" quando faltar DDI. */
function normalizePhone(raw: string): string | null {
  let digits = (raw || '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('55') && digits.length > 11) return digits
  if (digits.length <= 11) return `55${digits}` // DDI Brasil padrão
  return digits
}

/** Lista de phone numbers da conta WhatsApp (formato real da tool). */
interface WhatsAppPhoneNumber {
  id?: string
  phone_number_id?: string
  display_phone_number?: string
  display_phone_number_id?: string
  verified_name?: string
  phone_number?: string
}

export function SendLeadEmailDialog({
  lead,
  open,
  onOpenChange,
  onEmailSent,
}: {
  lead: CrmLead | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEmailSent?: () => void
}) {
  const { toast } = useToast()
  const [recipient, setRecipient] = useState<string>('')
  const [subject, setSubject] = useState<string>('')
  const [body, setBody] = useState<string>('')
  const [connected, setConnected] = useState<Record<SendChannel, boolean>>({
    gmail: false,
    outlook: false,
    whatsapp: false,
  })
  const [channel, setChannel] = useState<SendChannel>('gmail')
  const [checkingConnector, setCheckingConnector] = useState<boolean>(true)
  const [sending, setSending] = useState<boolean>(false)
  const [waPhoneId, setWaPhoneId] = useState<string>('')
  const [waPhoneLabel, setWaPhoneLabel] = useState<string>('')
  const [aiOpen, setAiOpen] = useState<boolean>(false)

  // Checa quais canais o usuário tem conectados (Gmail, Outlook e WhatsApp).
  const checkConnectorStatus = async () => {
    setCheckingConnector(true)
    try {
      const list = await listConnectors()
      const isOn = (toolkit: string) =>
        list.find((c) => c.toolkit === toolkit)?.status === 'connected'
      const next: Record<SendChannel, boolean> = {
        gmail: isOn('gmail'),
        outlook: isOn('outlook'),
        whatsapp: isOn('whatsapp'),
      }
      setConnected(next)
      // Canal ativo: o já escolhido (se ainda conectado) ou o primeiro disponível.
      setChannel((prev) =>
        next[prev] ? prev : next.gmail ? 'gmail' : next.whatsapp ? 'whatsapp' : 'outlook',
      )
      if (next.whatsapp) void loadWhatsAppPhoneId()
    } catch {
      setConnected({ gmail: false, outlook: false, whatsapp: false })
    } finally {
      setCheckingConnector(false)
    }
  }

  // Descobre o phone_number_id real da conta WhatsApp conectada
  // (obrigatório na tool WHATSAPP_SEND_MESSAGE). Sem ele, convite honesto.
  const loadWhatsAppPhoneId = async (): Promise<string> => {
    try {
      const res = await execute('WHATSAPP_GET_PHONE_NUMBERS', {})
      if (res.successful && res.data) {
        const data = res.data as { data?: WhatsAppPhoneNumber[] }
        const raw = Array.isArray(data.data)
          ? data.data
          : (res.data as unknown as WhatsAppPhoneNumber[])
        const first = raw?.[0]
        const id = first?.phone_number_id || first?.id || first?.display_phone_number_id || ''
        const label =
          first?.display_phone_number || first?.phone_number || first?.verified_name || ''
        setWaPhoneId(id)
        setWaPhoneLabel(label)
        return id
      }
    } catch {
      // tratado como "sem número" abaixo
    }
    setWaPhoneId('')
    setWaPhoneLabel('')
    return ''
  }

  useEffect(() => {
    if (open) {
      checkConnectorStatus()
      if (lead) {
        setRecipient(lead.email || '')
        setSubject(`Contato Ctlabs Social — Olá ${lead.name}`)
        setBody(
          `Olá ${lead.name},\n\nTudo bem?\n\nEntrei em contato para conversarmos sobre suas necessidades e como nossa comunidade e conteúdos exclusivos no Ctlabs Social podem ajudar você a alcançar seus objetivos.\n\nFico à total disposição para alinharmos os detalhes!\n\nAbraços,\nEquipe Ctlabs`,
        )
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lead])

  const isEmailChannel = channel === 'gmail' || channel === 'outlook'
  const anyEmailConnected = connected.gmail || connected.outlook
  const anyConnected = anyEmailConnected || connected.whatsapp

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!body.trim()) {
      toast({
        title: 'Mensagem vazia',
        description: 'Escreva uma mensagem antes de enviar.',
        variant: 'destructive',
      })
      return
    }

    if (!connected[channel]) {
      toast({
        title: `Conta ${CHANNEL_LABEL[channel]} não conectada`,
        description: `Conecte sua conta antes de enviar mensagens reais.`,
        variant: 'destructive',
      })
      return
    }

    // --- WhatsApp: envio real via WHATSAPP_SEND_MESSAGE ---
    if (channel === 'whatsapp') {
      if (!lead?.phone) {
        toast({
          title: 'Lead sem telefone',
          description: 'Cadastre um telefone neste lead antes de enviar WhatsApp.',
          variant: 'destructive',
        })
        return
      }
      const to = normalizePhone(lead.phone)
      if (!to) {
        toast({
          title: 'Telefone inválido',
          description: 'Não foi possível interpretar o telefone do lead.',
          variant: 'destructive',
        })
        return
      }
      if (!waPhoneId) {
        const id = await loadWhatsAppPhoneId()
        if (!id) {
          toast({
            title: 'Número WhatsApp não encontrado',
            description:
              'Sua conta WhatsApp está conectada, mas não encontramos um número de envio. Reconecte a conta e tente novamente.',
            variant: 'destructive',
          })
          return
        }
      }

      setSending(true)
      try {
        const res = await execute('WHATSAPP_SEND_MESSAGE', {
          text: body.trim(),
          to_number: to,
          phone_number_id: waPhoneId,
        })
        if (!res.successful) {
          throw new Error(res.error || 'A API do WhatsApp retornou uma falha no envio.')
        }

        if (lead) {
          await markLeadContacted(lead.id)
          await recordFollowupTouch(lead)
        }
        recordEmailSend({
          leadId: lead.id,
          channel: 'whatsapp',
          recipient: to,
          subject: 'Mensagem WhatsApp',
        })

        toast({
          title: 'Mensagem enviada com sucesso!',
          description: `WhatsApp entregue para o lead via sua conta conectada.`,
        })
        onOpenChange(false)
        onEmailSent?.()
      } catch (err: any) {
        console.error('Erro ao enviar WhatsApp:', err)
        toast({
          title: 'Falha no envio do WhatsApp',
          description:
            err?.message ||
            'Não foi possível enviar a mensagem pela sua conta WhatsApp. Verifique a conexão.',
          variant: 'destructive',
        })
      } finally {
        setSending(false)
      }
      return
    }

    // --- E-mail (Gmail / Outlook): formato exato de cada conector ---
    if (!recipient.trim() || !recipient.includes('@')) {
      toast({
        title: 'E-mail inválido',
        description: 'Por favor, informe um endereço de e-mail válido para o lead.',
        variant: 'destructive',
      })
      return
    }

    if (!subject.trim()) {
      toast({
        title: 'Assunto obrigatório',
        description: 'Digite o assunto do e-mail antes de enviar.',
        variant: 'destructive',
      })
      return
    }

    setSending(true)
    try {
      const res = await execute(
        channel === 'outlook' ? 'OUTLOOK_SEND_EMAIL' : 'GMAIL_SEND_EMAIL',
        channel === 'outlook'
          ? { to: recipient.trim(), subject: subject.trim(), body: body.trim() }
          : {
              recipient_email: recipient.trim(),
              subject: subject.trim(),
              body: body.trim(),
            },
      )

      if (!res.successful) {
        throw new Error(
          res.error || `A API do ${CHANNEL_LABEL[channel]} retornou uma falha no envio.`,
        )
      }

      // Atualiza data do último contato no lead
      if (lead) {
        await markLeadContacted(lead.id)
        // Conta o toque da sequência de follow-up (se o lead tiver uma ativa).
        await recordFollowupTouch(lead)
      }

      // Registra o envio real no log (não bloqueia o fluxo se falhar).
      recordEmailSend({
        leadId: lead?.id,
        channel,
        recipient: recipient.trim(),
        subject: subject.trim(),
      })

      toast({
        title: 'E-mail enviado com sucesso!',
        description: `E-mail entregue para ${recipient} via sua conta ${CHANNEL_LABEL[channel]} conectada.`,
      })

      onOpenChange(false)
      onEmailSent?.()
    } catch (err: any) {
      console.error(`Erro ao enviar e-mail via ${CHANNEL_LABEL[channel]}:`, err)
      toast({
        title: 'Falha no envio do e-mail',
        description:
          err?.message ||
          `Não foi possível disparar o e-mail pela sua conta do ${CHANNEL_LABEL[channel]}. Verifique a conexão.`,
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  const handleDisconnected = (toolkit: SendChannel) => {
    setConnected((prev) => ({ ...prev, [toolkit]: false }))
    if (toolkit === 'whatsapp') {
      setWaPhoneId('')
      setWaPhoneLabel('')
    }
    // Se desconectou o canal ativo, cai para outro (quando conectado).
    setChannel((prev) => {
      if (prev !== toolkit) return prev
      const other = CONNECTOR_OPTIONS.find((o) => o.toolkit !== toolkit && connected[o.toolkit])
      return other?.toolkit ?? prev
    })
  }

  const renderChannelRow = (opt: { toolkit: SendChannel; name: string }) => {
    const isConnected = connected[opt.toolkit]
    const selected = channel === opt.toolkit
    const isWhatsApp = opt.toolkit === 'whatsapp'
    return (
      <div
        key={opt.toolkit}
        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors ${
          isConnected
            ? selected
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-white border-emerald-200/70'
            : 'bg-zinc-50 border-zinc-200'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-medium min-w-0">
          {isConnected ? (
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${selected ? 'text-emerald-600' : 'text-zinc-400'}`}
            />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-zinc-400" />
          )}
          <span className={isConnected ? 'text-emerald-800' : 'text-zinc-500'}>
            {isConnected
              ? `Conta ${opt.name} conectada e pronta para envio`
              : `${opt.name} não conectado`}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isConnected && (
            <button
              type="button"
              onClick={() => setChannel(opt.toolkit)}
              className={`text-xs font-bold rounded-md px-2 py-1 border transition-colors ${
                selected
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-zinc-700 border-zinc-300 hover:border-[#4d0cff]'
              }`}
            >
              {selected ? 'Selecionado' : 'Usar este'}
            </button>
          )}
          <ConnectorButton
            toolkit={opt.toolkit}
            name={opt.name}
            className="text-xs"
            onConnected={() => {
              setConnected((prev) => ({ ...prev, [opt.toolkit]: true }))
              setChannel(opt.toolkit)
              if (isWhatsApp) void loadWhatsAppPhoneId()
            }}
            onDisconnected={() => handleDisconnected(opt.toolkit)}
          />
        </div>
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-red-50 text-red-600">
              {channel === 'whatsapp' ? (
                <MessageCircle className="h-5 w-5" />
              ) : (
                <Mail className="h-5 w-5" />
              )}
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-zinc-900">
                {channel === 'whatsapp' ? 'Enviar WhatsApp ao Lead' : 'Enviar E-mail ao Lead'}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                {channel === 'whatsapp'
                  ? 'A mensagem será enviada pela sua conta WhatsApp conectada para o telefone do lead.'
                  : 'A mensagem será enviada diretamente da sua conta conectada (Gmail ou Outlook) para o lead.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {checkingConnector ? (
          <div className="py-8 flex flex-col items-center justify-center text-zinc-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
            <p className="text-xs">Verificando contas conectadas...</p>
          </div>
        ) : !anyConnected ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-amber-900">
                  Nenhuma conta de contato conectada
                </h4>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Para enviar mensagens reais diretamente para seus leads, conecte sua conta do
                  Gmail, Outlook ou WhatsApp. Não simulamos envios: as mensagens saem de verdade
                  pelas suas contas.
                </p>
              </div>
            </div>

            <div className="pt-3 space-y-2 border-t border-amber-200/80">
              <span className="text-xs font-semibold text-amber-900">Conectar com 1 clique:</span>
              <div className="flex flex-wrap items-center gap-2">
                {CONNECTOR_OPTIONS.map((opt) => (
                  <ConnectorButton
                    key={opt.toolkit}
                    toolkit={opt.toolkit}
                    name={opt.name}
                    onConnected={() => {
                      setConnected((prev) => ({ ...prev, [opt.toolkit]: true }))
                      setChannel(opt.toolkit)
                      if (opt.toolkit === 'whatsapp') void loadWhatsAppPhoneId()
                      toast({
                        title: `${opt.name} conectado!`,
                        description:
                          'Sua conta foi conectada com sucesso para envio de mensagens aos leads.',
                      })
                    }}
                    onDisconnected={() => handleDisconnected(opt.toolkit)}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-4 pt-1">
            <div className="space-y-2">{CONNECTOR_OPTIONS.map(renderChannelRow)}</div>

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
                  leadName={lead?.name || 'o lead'}
                  channelLabel={channel === 'whatsapp' ? 'WhatsApp' : 'e-mail'}
                  onUse={(text) => setBody(text)}
                />
              )}
            </div>

            {channel === 'whatsapp' && connected.whatsapp ? (
              <>
                {!lead?.phone && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    Este lead não tem telefone cadastrado. Edite o lead no CRM e informe um número
                    com DDD para receber mensagens de WhatsApp.
                  </div>
                )}
                {lead?.phone && !waPhoneId && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    Não encontramos um número de envio na sua conta WhatsApp ainda — tentando
                    novamente ao enviar. Se persistir, reconecte a conta do WhatsApp.
                  </div>
                )}
                {lead?.phone && waPhoneId && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                    Número de envio: {waPhoneLabel || waPhoneId}
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="lead-wa-phone" className="text-xs font-bold text-zinc-700">
                    Telefone do lead
                  </Label>
                  <Input
                    id="lead-wa-phone"
                    value={lead?.phone || ''}
                    disabled
                    className="h-10 text-sm bg-zinc-50"
                    placeholder="Cadastre um telefone no lead"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lead-wa-body" className="text-xs font-bold text-zinc-700">
                    Mensagem
                  </Label>
                  <Textarea
                    id="lead-wa-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Escreva a mensagem de WhatsApp para o lead..."
                    rows={5}
                    required
                    className="text-sm leading-relaxed"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="lead-recipient" className="text-xs font-bold text-zinc-700">
                    Destinatário
                  </Label>
                  <Input
                    id="lead-recipient"
                    type="email"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="email@exemplo.com"
                    required
                    className="h-10 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="lead-subject" className="text-xs font-bold text-zinc-700">
                    Assunto do E-mail
                  </Label>
                  <Input
                    id="lead-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Ex: Proposta de Parceria - Ctlabs"
                    required
                    className="h-10 text-sm font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="lead-body" className="text-xs font-bold text-zinc-700">
                      Mensagem
                    </Label>
                    <span className="text-[11px] text-zinc-400">
                      Enviado via {CHANNEL_LABEL[channel]}
                    </span>
                  </div>
                  <Textarea
                    id="lead-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Escreva a mensagem personalizada para o lead..."
                    rows={7}
                    required
                    className="text-sm leading-relaxed"
                  />
                </div>
              </>
            )}

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={sending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={sending || !connected[channel]}
                className="bg-[#4d0cff] hover:bg-[#3d0ce0] text-white font-bold gap-2"
              >
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando via {CHANNEL_LABEL[channel]}...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Enviar via {CHANNEL_LABEL[channel]}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
