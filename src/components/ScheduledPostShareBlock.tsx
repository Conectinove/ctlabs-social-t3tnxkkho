import { useEffect, useState } from 'react'
import {
  Facebook,
  Instagram,
  Linkedin,
  Link2,
  Share2,
  MessageCircle,
  Send,
  Twitter,
  Ghost,
  Mail,
  Smartphone,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { listConnectors, type ConnectorStatus } from '@/lib/skipConnectors'
import {
  copyToClipboard,
  shareToFacebook,
  shareToInstagram,
  shareToLinkedIn,
  shareToWhatsApp,
  shareToTelegram,
  shareToX,
  shareToPinterest,
  shareToReddit,
  shareToSnapchat,
  shareToEmail,
  shareToSMS,
} from '@/lib/socialShare'
import { recordShareEvent } from '@/services/engagementTracking'
import type { Post } from '@/types'

const NETWORK_META = [
  { toolkit: 'facebook', label: 'Facebook', icon: Facebook },
  { toolkit: 'instagram', label: 'Instagram', icon: Instagram },
  { toolkit: 'linkedin', label: 'LinkedIn', icon: Linkedin },
] as const

/** Redes sem conector de conta: compartilhamento direto por link (wa.me / t.me / intents). */
const DIRECT_SHARE_META = [
  { kind: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { kind: 'telegram', label: 'Telegram', icon: Send },
  { kind: 'x', label: 'X (Twitter)', icon: Twitter },
  { kind: 'pinterest', label: 'Pinterest', icon: Link2 },
  { kind: 'reddit', label: 'Reddit', icon: MessageCircle },
  { kind: 'snapchat', label: 'Snapchat', icon: Ghost },
  { kind: 'email', label: 'E-mail', icon: Mail },
  { kind: 'sms', label: 'SMS', icon: Smartphone },
] as const

interface ScheduledPostShareBlockProps {
  post: Post
  /** Atualiza o selo/compartilhado no post pai, se necessário. */
  className?: string
}

/**
 * Bloco "Compartilhar nas redes" para posts agendados já publicados: mostra
 * legenda pronta (texto + link) e botões por rede. Redes com conector (Facebook,
 * Instagram, LinkedIn) respeitam o estado de conexão; WhatsApp e Telegram usam
 * compartilhamento direto por link, sempre disponível.
 */
export function ScheduledPostShareBlock({ post, className }: ScheduledPostShareBlockProps) {
  const { toast } = useToast()
  const [states, setStates] = useState<Record<string, ConnectorStatus | 'loading'>>({})
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listConnectors()
      .then((list) => {
        if (cancelled) return
        const next: Record<string, ConnectorStatus | 'loading'> = {}
        for (const meta of NETWORK_META) {
          const found = list.find((c) => c.toolkit === meta.toolkit)
          next[meta.toolkit] = found?.status || 'not_connected'
        }
        setStates(next)
      })
      .catch(() => {
        if (!cancelled) {
          const next: Record<string, ConnectorStatus | 'loading'> = {}
          for (const meta of NETWORK_META) next[meta.toolkit] = 'not_connected'
          setStates(next)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const caption = buildCaption(post)
  const url = `${window.location.origin}/post/${post.id}`

  const shareTo = async (network: string, kind: string) => {
    // Telemetria fire-and-forget: registra o compartilhamento no share_event
    // (relatório "Compartilhamentos por rede") sem nunca bloquear a ação.
    recordShareEvent({ postId: post.id, channel: kind })

    if (kind === 'instagram') {
      try {
        await copyToClipboard(`${caption}\n\n${url}`)
        setCopiedKey(kind)
        setTimeout(() => setCopiedKey(null), 2000)
        toast({
          title: 'Legenda e link copiados!',
          description: 'Cole diretamente no seu post ou story do Instagram.',
        })
      } catch {
        toast({ title: 'Copie o link: ' + url, variant: 'destructive' })
      }
      return
    }
    try {
      if (kind === 'facebook') shareToFacebook(url, caption)
      else if (kind === 'linkedin') shareToLinkedIn(url)
      else if (kind === 'whatsapp') shareToWhatsApp(url, caption)
      else if (kind === 'telegram') shareToTelegram(url, caption)
      else if (kind === 'x') shareToX(url, caption)
      else if (kind === 'pinterest') shareToPinterest(url, caption)
      else if (kind === 'reddit') shareToReddit(url, caption)
      else if (kind === 'snapchat') {
        const message = await shareToSnapchat(url, caption)
        toast({
          title: `${network} aberto em nova aba`,
          description: message,
        })
        setCopiedKey(kind)
        setTimeout(() => setCopiedKey(null), 2000)
        return
      } else if (kind === 'email') {
        shareToEmail(url, caption)
        toast({
          title: 'Abrindo seu app de e-mail...',
          description: 'Assunto, legenda e link do post já preenchidos.',
        })
        setCopiedKey(kind)
        setTimeout(() => setCopiedKey(null), 2000)
        return
      } else if (kind === 'sms') {
        shareToSMS(url, caption)
        toast({
          title: 'Abrindo seu app de mensagens (SMS)...',
          description: 'Legenda e link do post já preenchidos.',
        })
        setCopiedKey(kind)
        setTimeout(() => setCopiedKey(null), 2000)
        return
      }
      setCopiedKey(kind)
      setTimeout(() => setCopiedKey(null), 2000)
      if (
        kind === 'whatsapp' ||
        kind === 'telegram' ||
        kind === 'x' ||
        kind === 'pinterest' ||
        kind === 'reddit'
      ) {
        toast({
          title: `${network} aberto em nova aba`,
          description: 'A mensagem já vai com a legenda e o link preenchidos.',
        })
      }
    } catch {
      toast({ title: 'Não foi possível compartilhar', variant: 'destructive' })
    }
  }

  const copyAll = async () => {
    try {
      await copyToClipboard(`${caption}\n\n${url}`)
      setCopiedKey('copy')
      setTimeout(() => setCopiedKey(null), 2000)
      toast({
        title: 'Legenda e link copiados!',
        description: 'Prontos para colar em qualquer rede social.',
      })
    } catch {
      toast({ title: 'Copie manualmente: ' + url, variant: 'destructive' })
    }
  }

  return (
    <div className={className}>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/40">
        <div className="mb-2 flex items-center gap-2">
          <Share2 className="h-4 w-4 text-amber-600" aria-hidden />
          <p className="text-xs font-black uppercase tracking-wide text-amber-700 dark:text-amber-300">
            Compartilhar nas redes
          </p>
        </div>
        <div className="whitespace-pre-wrap rounded-xl border border-amber-200/70 bg-white p-2 text-xs leading-relaxed text-zinc-700 dark:border-amber-900/60 dark:bg-zinc-900 dark:text-zinc-200">
          {caption}
          {'\n'}
          {url}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {NETWORK_META.map(({ toolkit, label, icon: Icon }) => {
            const state = states[toolkit]
            const connected = state === 'connected'
            if (state === 'loading' || !state) {
              return (
                <span
                  key={toolkit}
                  className="rounded-full border border-zinc-200 px-3 py-1 text-[11px] font-bold text-zinc-400 dark:border-zinc-700"
                >
                  Verificando {label}…
                </span>
              )
            }
            if (!connected) {
              return (
                <span
                  key={toolkit}
                  className="rounded-full border border-dashed border-zinc-300 px-3 py-1 text-[11px] font-medium text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
                  title="Conecte esta rede nas Configurações para compartilhar aqui"
                >
                  {label}: conecte nas Configurações
                </span>
              )
            }
            return (
              <Button
                key={toolkit}
                size="sm"
                variant="outline"
                onClick={() => shareTo(label, toolkit)}
                className="h-7 rounded-full px-3 text-[11px] font-bold"
              >
                <Icon className="mr-1 h-3 w-3" aria-hidden />
                {copiedKey === toolkit ? 'Copiado!' : `Compartilhar no ${label}`}
              </Button>
            )
          })}
          {DIRECT_SHARE_META.map(({ kind, label, icon: Icon }) => (
            <Button
              key={kind}
              size="sm"
              variant="outline"
              onClick={() => shareTo(label, kind)}
              className="h-7 rounded-full px-3 text-[11px] font-bold"
            >
              <Icon className="mr-1 h-3 w-3" aria-hidden />
              {copiedKey === kind ? 'Aberto!' : `Compartilhar no ${label}`}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            onClick={copyAll}
            className="h-7 rounded-full px-2.5 text-[11px] font-bold text-zinc-500"
          >
            <Link2 className="mr-1 h-3 w-3" aria-hidden />
            {copiedKey === 'copy' ? 'Copiado!' : 'Copiar legenda e link'}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Legenda pronta: primeiras linhas do texto do post (sem mídia). */
function buildCaption(post: Post): string {
  const text = (post.content || '').trim()
  if (!text) return 'Confira minha nova publicação no Ctlabs Social!'
  return text.length > 280 ? text.slice(0, 277).trimEnd() + '…' : text
}
