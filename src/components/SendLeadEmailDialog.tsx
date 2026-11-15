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
import { markLeadContacted, recordFollowupTouchSent } from '@/services/crm'
import { recordEmailSend } from '@/services/engagementTracking'
import { CrmLead } from '@/types'
import { Mail, Send, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'

type EmailPlatform = 'gmail' | 'outlook'

interface SendLeadEmailDialogProps {
  lead: CrmLead | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEmailSent?: () => void
}

// Ferramentas de envio por plataforma (mesmo padrão de chamada do Gmail já usado).
const SEND_TOOL: Record<EmailPlatform, string> = {
  gmail: 'GMAIL_SEND_EMAIL',
  outlook: 'OUTLOOK_SEND_EMAIL',
}

const PLATFORM_LABEL: Record<EmailPlatform, string> = {
  gmail: 'Gmail',
  outlook: 'Outlook',
}

const CONNECTOR_OPTIONS: Array<{ toolkit: EmailPlatform; name: string }> = [
  { toolkit: 'gmail', name: 'Gmail' },
  { toolkit: 'outlook', name: 'Outlook' },
]

export function SendLeadEmailDialog({
  lead,
  open,
  onOpenChange,
  onEmailSent,
}: SendLeadEmailDialogProps) {
  const { toast } = useToast()
  const [recipient, setRecipient] = useState<string>('')
  const [subject, setSubject] = useState<string>('')
  const [body, setBody] = useState<string>('')
  const [connected, setConnected] = useState<Record<EmailPlatform, boolean>>({
    gmail: false,
    outlook: false,
  })
  const [platform, setPlatform] = useState<EmailPlatform>('gmail')
  const [checkingConnector, setCheckingConnector] = useState<boolean>(true)
  const [sending, setSending] = useState<boolean>(false)

  // Checa quais plataformas de e-mail o usuário tem conectadas.
  const checkConnectorStatus = async () => {
    setCheckingConnector(true)
    try {
      const list = await listConnectors()
      const isOn = (toolkit: string) =>
        list.find((c) => c.toolkit === toolkit)?.status === 'connected'
      const next: Record<EmailPlatform, boolean> = {
        gmail: isOn('gmail'),
        outlook: isOn('outlook'),
      }
      setConnected(next)
      // Plataforma ativa: a já escolhida (se ainda conectada) ou a primeira disponível.
      setPlatform((prev) => (next[prev] ? prev : next.gmail ? 'gmail' : 'outlook'))
    } catch {
      setConnected({ gmail: false, outlook: false })
    } finally {
      setCheckingConnector(false)
    }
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
  }, [open, lead])

  const bothConnected = connected.gmail && connected.outlook
  const anyConnected = connected.gmail || connected.outlook

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()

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

    if (!body.trim()) {
      toast({
        title: 'Mensagem vazia',
        description: 'Escreva uma mensagem antes de enviar.',
        variant: 'destructive',
      })
      return
    }

    if (!connected[platform]) {
      toast({
        title: `Conta ${PLATFORM_LABEL[platform]} não conectada`,
        description: `Conecte sua conta do ${PLATFORM_LABEL[platform]} antes de enviar e-mails reais.`,
        variant: 'destructive',
      })
      return
    }

    setSending(true)
    try {
      // Chamada real via Skip Connectors (conta do próprio usuário conectada).
      const res = await execute(
        SEND_TOOL[platform],
        platform === 'outlook'
          ? { to: recipient.trim(), subject: subject.trim(), body: body.trim() }
          : {
              recipient_email: recipient.trim(),
              subject: subject.trim(),
              body: body.trim(),
            },
      )

      if (!res.successful) {
        throw new Error(
          res.error || `A API do ${PLATFORM_LABEL[platform]} retornou uma falha no envio.`,
        )
      }

      // Atualiza data do último contato no lead
      if (lead) {
        await markLeadContacted(lead.id)
        // Conta o toque da sequência de follow-up (se o lead tiver uma ativa).
        await recordFollowupTouchSent(lead)
      }

      // Registra o envio real no log de e-mails (não bloqueia o fluxo se falhar).
      recordEmailSend({
        leadId: lead?.id,
        channel: platform,
        recipient: recipient.trim(),
        subject: subject.trim(),
      })

      toast({
        title: 'E-mail enviado com sucesso!',
        description: `E-mail entregue para ${recipient} via sua conta ${PLATFORM_LABEL[platform]} conectada.`,
      })

      onOpenChange(false)
      onEmailSent?.()
    } catch (err: any) {
      console.error(`Erro ao enviar e-mail via ${PLATFORM_LABEL[platform]}:`, err)
      toast({
        title: 'Falha no envio do e-mail',
        description:
          err?.message ||
          `Não foi possível disparar o e-mail pela sua conta do ${PLATFORM_LABEL[platform]}. Verifique a conexão.`,
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  const handleDisconnected = (toolkit: EmailPlatform) => {
    setConnected((prev) => ({ ...prev, [toolkit]: false }))
    // Se desconectou a plataforma ativa, cai para a outra (quando conectada).
    setPlatform((prev) => {
      if (prev !== toolkit) return prev
      const other: EmailPlatform = toolkit === 'gmail' ? 'outlook' : 'gmail'
      return connected[other] ? other : prev
    })
  }

  const renderPlatformRow = (opt: { toolkit: EmailPlatform; name: string }) => {
    const isConnected = connected[opt.toolkit]
    const selected = platform === opt.toolkit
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
          {isConnected && bothConnected && (
            <button
              type="button"
              onClick={() => setPlatform(opt.toolkit)}
              className={`text-xs font-bold rounded-md px-2 py-1 border transition-colors ${
                selected
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-zinc-700 border-zinc-300 hover:border-[#4d0cff]'
              }`}
            >
              {selected ? 'Selecionado' : 'Usar esta'}
            </button>
          )}
          <ConnectorButton
            toolkit={opt.toolkit}
            name={opt.name}
            className="text-xs"
            onConnected={() => {
              setConnected((prev) => ({ ...prev, [opt.toolkit]: true }))
              setPlatform(opt.toolkit)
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
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-zinc-900">
                Enviar E-mail ao Lead
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                O e-mail será enviado diretamente da sua conta conectada (Gmail ou Outlook) para o
                lead.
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
                  Nenhuma conta de e-mail conectada
                </h4>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Para enviar mensagens reais diretamente para seus leads, conecte sua conta do
                  Gmail ou do Outlook. Não simulamos envios: os e-mails saem de verdade pela sua
                  caixa de saída.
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
                      setPlatform(opt.toolkit)
                      toast({
                        title: `${opt.name} conectado!`,
                        description:
                          'Sua conta foi conectada com sucesso para envio de e-mails aos leads.',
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
            <div className="space-y-2">{CONNECTOR_OPTIONS.map(renderPlatformRow)}</div>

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
                  Enviado via {PLATFORM_LABEL[platform]}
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
                disabled={sending || !connected[platform]}
                className="bg-[#4d0cff] hover:bg-[#3d0ce0] text-white font-bold gap-2"
              >
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando via {PLATFORM_LABEL[platform]}...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Enviar via {PLATFORM_LABEL[platform]}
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
