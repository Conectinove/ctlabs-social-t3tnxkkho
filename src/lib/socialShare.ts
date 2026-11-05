import { Facebook, Instagram, Linkedin, Link2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { sharePost } from '@/services/posts'

export interface ShareTarget {
  id: 'instagram' | 'facebook' | 'linkedin' | 'copy'
  label: string
  icon: typeof Facebook
}

export const SHARE_TARGETS: ShareTarget[] = [
  { id: 'instagram', label: 'Instagram', icon: Instagram },
  { id: 'facebook', label: 'Facebook', icon: Facebook },
  { id: 'linkedin', label: 'LinkedIn', icon: Linkedin },
  { id: 'copy', label: 'Copiar link', icon: Link2 },
]

export const postUrl = (postId: string) => `${window.location.origin}/post/${postId}`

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

/**
 * Instagram não tem share URL web aberta: copia o link e avisa que o
 * compartilhamento final acontece dentro do app do Instagram.
 */
export const shareToInstagram = async (url: string) => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url)
    } else {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    return 'Link copiado com sucesso! Cole na legenda ou story do Instagram.'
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
      if (target === 'facebook') {
        shareToFacebook(url, text)
      } else if (target === 'linkedin') {
        shareToLinkedIn(url)
      } else if (target === 'instagram') {
        const message = await shareToInstagram(url)
        toast({ title: message })
      } else {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url)
        } else {
          const ta = document.createElement('textarea')
          ta.value = url
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          document.body.removeChild(ta)
        }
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
