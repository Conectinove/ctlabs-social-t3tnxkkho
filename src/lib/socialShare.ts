import {
  Facebook,
  Instagram,
  Linkedin,
  Link2,
  MessageCircle,
  Twitter,
  Send,
  Video,
  Mail,
  Smartphone,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { sharePost } from '@/services/posts'

export type ShareTargetId =
  | 'whatsapp'
  | 'twitter'
  | 'telegram'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'reddit'
  | 'threads'
  | 'pinterest'
  | 'snapchat'
  | 'email'
  | 'sms'
  | 'copy'

export interface ShareTarget {
  id: ShareTargetId
  label: string
  icon: typeof Facebook
}

export const SHARE_TARGETS: ShareTarget[] = [
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'twitter', label: 'X (Twitter)', icon: Twitter },
  { id: 'telegram', label: 'Telegram', icon: Send },
  { id: 'reddit', label: 'Reddit', icon: MessageCircle },
  { id: 'threads', label: 'Threads', icon: MessageCircle },
  { id: 'pinterest', label: 'Pinterest', icon: Link2 },
  { id: 'snapchat', label: 'Snapchat', icon: Send },
  { id: 'email', label: 'E-mail', icon: Mail },
  { id: 'sms', label: 'SMS', icon: Smartphone },
  { id: 'tiktok', label: 'TikTok', icon: Video },
  { id: 'instagram', label: 'Instagram', icon: Instagram },
  { id: 'facebook', label: 'Facebook', icon: Facebook },
  { id: 'linkedin', label: 'LinkedIn', icon: Linkedin },
  { id: 'copy', label: 'Copiar link', icon: Link2 },
]

export const postUrl = (postId: string) => `${window.location.origin}/post/${postId}`

export const shareToWhatsApp = (url: string, text: string) => {
  const message = text ? `${text}\n\n${url}` : url
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
}

export const shareToTwitter = (url: string, text: string) => {
  window.open(
    `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text || 'Confira esta publicação no Ctlabs Social')}`,
    '_blank',
    'noopener,noreferrer,width=600,height=480',
  )
}

/**
 * X (Twitter): abre o intent de tweet com a mensagem completa (legenda + link).
 * Segue o mesmo padrão de shareToWhatsApp/shareToTelegram.
 */
export const shareToX = (url: string, text: string) => {
  const message = text ? `${text}\n\n${url}` : url
  window.open(
    `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}`,
    '_blank',
    'noopener,noreferrer,width=600,height=480',
  )
}

export const shareToTelegram = (url: string, text: string) => {
  window.open(
    `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text || '')}`,
    '_blank',
    'noopener,noreferrer,width=600,height=520',
  )
}

export const copyToClipboard = async (text: string) => {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text)
  } else {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
}

/**
 * TikTok não tem web share URL aberta: copia o link com aviso amigável
 */
export const shareToTikTok = async (url: string) => {
  try {
    await copyToClipboard(url)
    return 'Link copiado com sucesso! Cole na legenda ou biografia do TikTok.'
  } catch {
    return 'Copie o link: ' + url
  }
}

export const shareToFacebook = (url: string, text: string) => {
  window.open(
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`,
    '_blank',
    'noopener,noreferrer,width=600,height=560',
  )
}

export const shareToLinkedIn = (url: string) => {
  window.open(
    `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    '_blank',
    'noopener,noreferrer,width=600,height=560',
  )
}

export const shareToReddit = (url: string, text: string) => {
  window.open(
    `https://reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text || 'Confira no Ctlabs Social')}`,
    '_blank',
    'noopener,noreferrer,width=650,height=600',
  )
}

export const shareToThreads = (url: string, text: string) => {
  const content = text ? `${text}\n${url}` : url
  window.open(
    `https://threads.net/intent/post?text=${encodeURIComponent(content)}`,
    '_blank',
    'noopener,noreferrer,width=600,height=560',
  )
}

export const shareToPinterest = (url: string, text: string) => {
  window.open(
    `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(url)}&description=${encodeURIComponent(text || 'Ctlabs Social')}`,
    '_blank',
    'noopener,noreferrer,width=750,height=580',
  )
}

/**
 * E-mail: abre o cliente de e-mail do dispositivo (mailto:) com assunto,
 * legenda e link do post já preenchidos.
 */
export const shareToEmail = (url: string, text: string) => {
  const subject = text ? text.slice(0, 120) : 'Confira esta publicação no Ctlabs Social'
  const body = text ? `${text}\n\n${url}` : url
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/**
 * SMS: abre o app de mensagens do dispositivo (sms:) com legenda e link.
 */
export const shareToSMS = (url: string, text: string) => {
  const body = text ? `${text}\n\n${url}` : url
  window.location.href = `sms:?&body=${encodeURIComponent(body)}`
}

/**
 * Snapchat não tem intent web com legenda: abre o Snapchat com o link anexado
 * e copia legenda + link para a área de transferência (padrão shareToInstagram).
 */
export const shareToSnapchat = async (url: string, text?: string) => {
  const fullText = text ? `${text}\n\n${url}` : url
  try {
    await copyToClipboard(fullText)
  } catch {
    /* segue com o link anexado mesmo sem cópia */
  }
  window.open(
    `https://www.snapchat.com/scan?attachmentUrl=${encodeURIComponent(url)}`,
    '_blank',
    'noopener,noreferrer',
  )
  return 'Snapchat aberto com o link anexado — legenda e link também estão na área de transferência.'
}

/**
 * Instagram não tem share URL web aberta: copia o link e avisa que o
 * compartilhamento final acontece dentro do app do Instagram.
 */
export const shareToInstagram = async (url: string, text?: string) => {
  const fullText = text ? `${text}\n\n${url}` : url
  try {
    await copyToClipboard(fullText)
    return 'Legenda e link copiados com sucesso! Cole diretamente no seu post ou story do Instagram.'
  } catch {
    return 'Copie o link: ' + url
  }
}

export const useSocialShare = () => {
  const { toast } = useToast()

  const trackShare = async (postId: string) => {
    try {
      return await sharePost(postId)
    } catch {
      return undefined
    }
  }

  const share = async (target: ShareTarget['id'], postId: string, text: string) => {
    const url = postUrl(postId)
    try {
      if (target === 'whatsapp') {
        shareToWhatsApp(url, text)
      } else if (target === 'twitter') {
        shareToTwitter(url, text)
      } else if (target === 'telegram') {
        shareToTelegram(url, text)
      } else if (target === 'tiktok') {
        const message = await shareToTikTok(url)
        toast({ title: message })
      } else if (target === 'facebook') {
        shareToFacebook(url, text)
      } else if (target === 'linkedin') {
        shareToLinkedIn(url)
      } else if (target === 'reddit') {
        shareToReddit(url, text)
      } else if (target === 'threads') {
        shareToThreads(url, text)
      } else if (target === 'pinterest') {
        shareToPinterest(url, text)
      } else if (target === 'email') {
        shareToEmail(url, text)
        toast({
          title: 'Abrindo seu app de e-mail...',
          description: 'Assunto, legenda e link do post já preenchidos.',
        })
      } else if (target === 'sms') {
        shareToSMS(url, text)
        toast({
          title: 'Abrindo seu app de mensagens (SMS)...',
          description: 'Legenda e link do post já preenchidos.',
        })
      } else if (target === 'snapchat') {
        const message = await shareToSnapchat(url, text)
        toast({ title: message })
      } else if (target === 'instagram') {
        const message = await shareToInstagram(url, text)
        toast({ title: message })
      } else {
        await copyToClipboard(url)
        toast({
          title: 'Link copiado!',
          description: 'Pronto para colar em qualquer aplicativo.',
        })
      }
      const count = await trackShare(postId)
      return count
    } catch {
      toast({ title: 'Não foi possível compartilhar', variant: 'destructive' })
      return undefined
    }
  }

  return { share, SHARE_TARGETS }
}
