import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Loader2, ArrowLeft } from 'lucide-react'
import { User, UserSocialLinks } from '@/types'
import { updateProfile } from '@/services/users'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'

interface SocialLinksDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user?: User | null
  onUpdated?: (updated: User) => void
}

// Ícones SVG fiéis e leves para cada rede social
const SnapchatIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12.21 2.25c-4.08 0-6.17 2.72-6.17 5.25 0 1.25.4 2.19.8 2.87.1.18.15.35.15.54 0 .42-.31.81-.78.96-.4.13-.9.2-1.39.26-.35.04-.57.34-.48.68.12.44.57.77 1.05.77.2 0 .41-.05.6-.14.38-.18.84-.23 1.25-.13.38.09.7.32.89.65.34.6.14 1.48-.48 2.05-.33.31-.76.54-1.22.68-.42.13-.67.57-.56.99.11.41.5.7.92.7.1 0 .21-.02.32-.05.51-.17 1.08-.18 1.62-.03.7.2 1.29.67 1.63 1.32.22.42.66.69 1.14.69h.1c.36-.02.7-.18.96-.44.4-.41.97-.65 1.57-.65s1.17.24 1.57.65c.26.26.6.42.96.44h.1c.48 0 .92-.27 1.14-.69.34-.65.93-1.12 1.63-1.32.54-.15 1.11-.14 1.62.03.11.03.22.05.32.05.42 0 .81-.29.92-.7.11-.42-.14-.86-.56-.99-.46-.14-.89-.37-1.22-.68-.62-.57-.82-1.45-.48-2.05.19-.33.51-.56.89-.65.41-.1.87-.05 1.25.13.19.09.4.14.6.14.48 0 .93-.33 1.05-.77.09-.34-.13-.64-.48-.68-.49-.06-.99-.13-1.39-.26-.47-.15-.78-.54-.78-.96 0-.19.05-.36.15-.54.4-.68.8-1.62.8-2.87 0-2.53-2.09-5.25-6.17-5.25z" />
  </svg>
)

const XTwitterIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
)

const InstagramIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
)

const TikTokIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.89 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.3 0 .59.04.86.12V9.38a6.38 6.38 0 0 0-.86-.06A6.34 6.34 0 0 0 3 15.66 6.34 6.34 0 0 0 9.34 22a6.34 6.34 0 0 0 6.34-6.34V9.22c1.47 1.05 3.27 1.68 5.22 1.72V7.49a4.85 4.85 0 0 1-1.31-.8z" />
  </svg>
)

const KickIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M4 3h5v6.5l4.5-6.5h5.5l-6 8 6.5 10h-5.5l-5-7.5V21H4V3z" />
  </svg>
)

const TwitchIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
  </svg>
)

const FacebookIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
)

const YouTubeIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
)

interface PlatformConfig {
  key: keyof UserSocialLinks
  label: string
  prefix: string
  placeholder: string
  icon: React.ComponentType<{ className?: string }>
}

// Configuração com rótulos corretos e sem traduções automáticas (Kick e Twitch)
export const SOCIAL_PLATFORMS: PlatformConfig[] = [
  {
    key: 'snapchat',
    label: 'Snapchat',
    prefix: 'snapchat.com/adicionar/',
    placeholder: 'nome de usuário',
    icon: SnapchatIcon,
  },
  {
    key: 'twitter',
    label: 'X / Twitter',
    prefix: 'x.com/',
    placeholder: 'nome de usuário',
    icon: XTwitterIcon,
  },
  {
    key: 'instagram',
    label: 'Instagram',
    prefix: 'instagram.com/',
    placeholder: 'nome de usuário',
    icon: InstagramIcon,
  },
  {
    key: 'tiktok',
    label: 'TikTok',
    prefix: 'tiktok.com/@',
    placeholder: 'nome de usuário',
    icon: TikTokIcon,
  },
  {
    key: 'kick',
    label: 'Kick',
    prefix: 'kick.com/',
    placeholder: 'nome de usuário',
    icon: KickIcon,
  },
  {
    key: 'twitch',
    label: 'Twitch',
    prefix: 'twitch.com/',
    placeholder: 'nome de usuário',
    icon: TwitchIcon,
  },
  {
    key: 'facebook',
    label: 'Facebook',
    prefix: 'facebook.com/',
    placeholder: 'nome de usuário',
    icon: FacebookIcon,
  },
  {
    key: 'youtube',
    label: 'YouTube',
    prefix: 'youtube.com/',
    placeholder: 'nome de usuário ou link do canal',
    icon: YouTubeIcon,
  },
]

export const buildSocialUrl = (platform: keyof UserSocialLinks, value?: string): string | null => {
  if (!value || !value.trim()) return null
  const cleaned = value.trim()
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    return cleaned
  }

  // Remove arrobas ou prefixos repetidos se o usuário colou
  const handle = cleaned.replace(/^@/, '')

  switch (platform) {
    case 'snapchat':
      return `https://www.snapchat.com/add/${handle}`
    case 'twitter':
      return `https://x.com/${handle}`
    case 'instagram':
      return `https://instagram.com/${handle}`
    case 'tiktok':
      return `https://tiktok.com/@${handle}`
    case 'kick':
      return `https://kick.com/${handle}`
    case 'twitch':
      return `https://twitch.tv/${handle}`
    case 'facebook':
      return `https://facebook.com/${handle}`
    case 'youtube':
      if (handle.startsWith('channel/') || handle.startsWith('c/') || handle.startsWith('@')) {
        return `https://youtube.com/${handle}`
      }
      return `https://youtube.com/@${handle}`
    default:
      return null
  }
}

export const SocialLinksDialog: React.FC<SocialLinksDialogProps> = ({
  open,
  onOpenChange,
  user: passedUser,
  onUpdated,
}) => {
  const { user: authUser } = useAuth()
  const targetUser = passedUser || authUser
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [links, setLinks] = useState<UserSocialLinks>({})

  useEffect(() => {
    if (open && targetUser) {
      const existing = (targetUser.social_links as UserSocialLinks) || {}
      setLinks({
        snapchat: existing.snapchat || '',
        twitter: existing.twitter || '',
        instagram: existing.instagram || '',
        tiktok: existing.tiktok || '',
        kick:
          existing.kick ||
          (targetUser.stream_platform === 'kick' && targetUser.stream_url
            ? targetUser.stream_url.replace(/^https?:\/\/kick\.com\/?/, '')
            : ''),
        twitch:
          existing.twitch ||
          (targetUser.stream_platform === 'twitch' && targetUser.stream_url
            ? targetUser.stream_url.replace(/^https?:\/\/twitch\.tv\/?/, '')
            : ''),
        facebook: existing.facebook || '',
        youtube: existing.youtube || '',
      })
    }
  }, [open, targetUser])

  const handleChange = (key: keyof UserSocialLinks, value: string) => {
    // Limpar prefixos caso o usuário cole a URL inteira
    let clean = value.trim()
    clean = clean.replace(/^https?:\/\/(www\.)?/, '')

    if (key === 'snapchat') {
      clean = clean.replace(/^snapchat\.com\/(adicionar|add)\//, '')
    } else if (key === 'twitter') {
      clean = clean.replace(/^(x|twitter)\.com\//, '')
    } else if (key === 'instagram') {
      clean = clean.replace(/^instagram\.com\//, '')
    } else if (key === 'tiktok') {
      clean = clean.replace(/^tiktok\.com\/@?/, '')
    } else if (key === 'kick') {
      clean = clean.replace(/^kick\.com\//, '')
    } else if (key === 'twitch') {
      clean = clean.replace(/^twitch\.tv\//, '')
    } else if (key === 'facebook') {
      clean = clean.replace(/^facebook\.com\//, '')
    } else if (key === 'youtube') {
      clean = clean.replace(/^youtube\.com\//, '')
    }

    setLinks((prev) => ({ ...prev, [key]: clean }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // Monta objeto higienizado
      const payload: UserSocialLinks = {}
      for (const [k, v] of Object.entries(links)) {
        if (v && v.trim()) {
          payload[k as keyof UserSocialLinks] = v.trim()
        }
      }

      const updated = await updateProfile({
        social_links: payload,
      })

      toast({
        title: 'Redes sociais atualizadas',
        description: 'Seus links de redes sociais foram salvos no perfil com sucesso.',
      })

      if (onUpdated) {
        onUpdated(updated)
      }
      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Erro ao salvar',
        description: err instanceof Error ? err.message : 'Não foi possível salvar os links.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px] p-0 overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-2xl">
        {/* Cabeçalho alinhado com o print: botão voltar cinza circular + título centralizado */}
        <div className="relative flex items-center justify-center px-6 pt-6 pb-2 border-b border-zinc-100">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Voltar"
            className="absolute left-6 inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200 transition"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <DialogTitle className="text-base sm:text-lg font-bold text-zinc-900">
            Redes Sociais
          </DialogTitle>
          <DialogDescription className="sr-only">
            Configure os links das suas redes sociais para exibir no seu perfil do Ctlabs Social.
          </DialogDescription>
        </div>

        {/* Lista de campos com ícones e prefixos exatos do print */}
        <div className="px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {SOCIAL_PLATFORMS.map((platform) => {
            const Icon = platform.icon
            const value = links[platform.key] || ''
            return (
              <div key={platform.key} className="space-y-1.5">
                <label className="text-xs sm:text-sm font-semibold text-zinc-700 block">
                  {platform.label}
                </label>
                <div className="flex items-center rounded-2xl border border-zinc-200 bg-white px-3 py-2.5 shadow-2xs focus-within:border-[#4d0cff] focus-within:ring-2 focus-within:ring-[#4d0cff]/10 transition">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-zinc-500 font-medium select-none shrink-0 pr-1">
                    <Icon className="h-4 w-4 text-zinc-800 shrink-0" />
                    <span>{platform.prefix}</span>
                  </span>
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => handleChange(platform.key, e.target.value)}
                    placeholder={platform.placeholder}
                    className="w-full bg-transparent text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-hidden min-w-0"
                  />
                </div>
              </div>
            )
          })}
        </div>

        {/* Botão Salvar alterações estilo pill roxo claro / lilás como no print */}
        <div className="p-6 pt-2 bg-white">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full h-11 rounded-full bg-[#c2b2ff] hover:bg-[#b09eff] text-white font-bold text-sm shadow-xs transition"
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando...
              </span>
            ) : (
              'Salvar alterações'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default SocialLinksDialog
