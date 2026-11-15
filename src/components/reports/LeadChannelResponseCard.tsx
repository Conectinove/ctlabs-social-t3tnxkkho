import { useEffect, useState } from 'react'
import { MessageSquare, Inbox } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { pb } from '@/lib/pocketbase/client'

/**
 * Painel de contato por canal: a base real é o email_send_log (0058/0062),
 * onde o SendLeadEmailDialog registra envios por e-mail (gmail/outlook) e o
 * BulkWhatsAppDialog registra disparos de WhatsApp (canal 'whatsapp').
 *
 * HONESTIDADE: o banco não registra RESPOSTAS do lead em nenhuma coleção —
 * a "taxa de resposta" real não é calculável hoje. O painel mostra a
 * contagem de envios por canal nos últimos 30 dias (dado real do log) e
 * "—" na taxa, com nota explicando o que falta para o número existir.
 * Nada inventado.
 */

interface ChannelRow {
  key: 'email' | 'whatsapp'
  label: string
  icon: typeof Inbox
  /** null = sem base (erro ou nada registrado). */
  sent: number | null
}

const DAY_MS = 24 * 60 * 60 * 1000

export default function LeadChannelResponseCard() {
  const [rows, setRows] = useState<ChannelRow[]>([
    { key: 'email', label: 'E-mail (Gmail/Outlook)', icon: Inbox, sent: null },
    { key: 'whatsapp', label: 'WhatsApp', icon: MessageSquare, sent: null },
  ])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const ownerId = pb.authStore.model?.id ?? ''
    const since = new Date(Date.now() - 30 * DAY_MS).toISOString().replace('T', ' ')

    const count = async (filter: string): Promise<number | null> => {
      try {
        const list = await pb.collection('email_send_log').getFullList({
          filter,
          fields: 'id',
        })
        return list.length
      } catch {
        return null
      }
    }

    void (async () => {
      const results = await Promise.all([
        count(
          `owner = "${ownerId}" && created >= "${since}" && (channel = "gmail" || channel = "outlook")`,
        ),
        count(`owner = "${ownerId}" && created >= "${since}" && channel = "whatsapp"`),
      ])
      if (cancelled) return
      setRows((prev) =>
        prev.map((r, i) => ({ ...r, sent: results[i] === null ? null : results[i] })),
      )
      if (results.every((r) => r === null)) setFailed(true)
    })()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Contato por canal (últimos 30 dias)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((r) => {
          const Icon = r.icon
          return (
            <div key={r.key} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Icon className="h-4 w-4 text-zinc-400" aria-hidden />
                <span className="font-medium">{r.label}</span>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="text-right">
                  <div className="font-mono font-bold text-zinc-700 dark:text-zinc-200">
                    {r.sent === null ? '—' : r.sent}
                  </div>
                  <div className="text-[10px] text-zinc-400">envios</div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-zinc-400">—</div>
                  <div className="text-[10px] text-zinc-400">taxa de resposta</div>
                </div>
              </div>
            </div>
          )
        })}
        <p className="border-t pt-2 text-[10px] leading-relaxed text-zinc-400">
          {failed
            ? 'Não foi possível ler o log de envios agora — os números aparecem quando o log responder.'
            : 'A taxa de resposta fica em "—" porque o portal ainda não registra as respostas dos leads — apenas os envios (log real). Quando o rastreio de respostas existir, o número entra aqui.'}
        </p>
      </CardContent>
    </Card>
  )
}
