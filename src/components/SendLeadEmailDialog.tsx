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
import { markLeadContacted } from '@/services/crm'
import { CrmLead } from '@/types'
import { Mail, Send, AlertCircle, CheckCircle2, Loader2, Sparkles } from 'lucide-react'

interface SendLeadEmailDialogProps {
  lead: CrmLead | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEmailSent?: () => void
}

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
  const [isGmailConnected, setIsGmailConnected] = useState<boolean>(false)
  const [checkingConnector, setCheckingConnector] = useState<boolean>(true)
  const [sending, setSending] = useState<boolean>(false)

  // Checa status do connector Gmail
  const checkGmailStatus = async () => {
    setCheckingConnector(true)
    try {
      const list = await listConnectors()
      const found = list.find((c) => c.toolkit === 'gmail')
      setIsGmailConnected(found?.status === 'connected')
    } catch {
      setIsGmailConnected(false)
    } finally {
      setCheckingConnector(false)
    }
  }

  useEffect(() => {
    if (open) {
      checkGmailStatus()
      if (lead) {
        setRecipient(lead.email || '')
        setSubject(`Contato Ctlabs Social — Olá ${lead.name}`)
        setBody(
          `Olá ${lead.name},\n\nTudo bem?\n\nEntrei em contato para conversarmos sobre suas necessidades e como nossa comunidade e conteúdos exclusivos no Ctlabs Social podem ajudar você a alcançar seus objetivos.\n\nFico à total disposição para alinharmos os detalhes!\n\nAbraços,\nEquipe Ctlabs`,
        )
      }
    }
  }, [open, lead])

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

    if (!isGmailConnected) {
      toast({
        title: 'Conta Gmail não conectada',
        description: 'Conecte sua conta do Gmail antes de enviar e-mails reais.',
        variant: 'destructive',
      })
      return
    }

    setSending(true)
    try {
      // Chamada real ao Gmail via Skip Connectors
      const res = await execute('GMAIL_SEND_EMAIL', {
        recipient_email: recipient.trim(),
        subject: subject.trim(),
        body: body.trim(),
      })

      if (!res.successful) {
        throw new Error(res.error || 'A API do Gmail retornou uma falha no envio.')
      }

      // Atualiza data do último contato no lead
      if (lead) {
        await markLeadContacted(lead.id)
      }

      toast({
        title: 'E-mail enviado com sucesso!',
        description: `E-mail entregue para ${recipient} via sua conta Gmail conectada.`,
      })

      onOpenChange(false)
      onEmailSent?.()
    } catch (err: any) {
      console.error('Erro ao enviar e-mail via Gmail:', err)
      toast({
        title: 'Falha no envio do e-mail',
        description:
          err?.message ||
          'Não foi possível disparar o e-mail pela sua conta do Gmail. Verifique a conexão.',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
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
                Enviar E-mail via Gmail
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                O e-mail será enviado diretamente da sua conta Google conectada para o lead.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {checkingConnector ? (
          <div className="py-8 flex flex-col items-center justify-center text-zinc-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
            <p className="text-xs">Verificando conexão com o Gmail...</p>
          </div>
        ) : !isGmailConnected ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-amber-900">Conta Gmail não conectada</h4>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Para enviar mensagens reais diretamente para seus leads, conecte sua conta
                  Google/Gmail. Não simulamos envios: os e-mails saem de verdade pela sua caixa de
                  saída.
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-amber-200/80">
              <span className="text-xs font-semibold text-amber-900">Conectar com 1 clique:</span>
              <ConnectorButton
                toolkit="gmail"
                name="Gmail"
                onConnected={() => {
                  setIsGmailConnected(true)
                  toast({
                    title: 'Gmail conectado!',
                    description:
                      'Sua conta foi conectada com sucesso para envio de e-mails aos leads.',
                  })
                }}
                onDisconnected={() => setIsGmailConnected(false)}
              />
            </div>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-4 pt-1">
            <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Conta Gmail conectada e pronta para envio</span>
              </div>
              <ConnectorButton
                toolkit="gmail"
                name="Gmail"
                className="text-xs"
                onDisconnected={() => setIsGmailConnected(false)}
              />
            </div>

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
                <span className="text-[11px] text-zinc-400">Texto formatado enviado via Gmail</span>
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
                disabled={sending || !isGmailConnected}
                className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white font-bold gap-2"
              >
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando via Gmail...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Enviar E-mail Real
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
