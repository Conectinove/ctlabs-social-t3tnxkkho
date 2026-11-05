import React from 'react'
import { ExternalLink, Globe, Play, Tv } from 'lucide-react'

export interface LinkMetadata {
  url: string
  platform: 'kick' | 'twitch' | 'youtube' | 'generic'
  platformName: string
  title: string
  description?: string
  iconColor: string
}

// Regex para capturar URLs http(s)
const URL_REGEX = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/i

// Regex para capturar @menções e #hashtags
const MENTION_OR_HASHTAG_REGEX = /(@[\w.-]+|#[\w\d_]+)/g

/**
 * Extrai a primeira URL encontrada no texto ou nos campos do post
 */
export function extractFirstUrl(text?: string, fallbackUrl?: string): string | null {
  if (fallbackUrl && /^https?:\/\//i.test(fallbackUrl)) return fallbackUrl
  if (!text) return null
  const match = text.match(URL_REGEX)
  return match ? match[0] : null
}

/**
 * Determina metadados da plataforma e título descritivo a partir de uma URL ou campos do post
 */
export function parseLinkMetadata(url: string, postTitle?: string): LinkMetadata {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase()
    const pathname = parsed.pathname

    if (hostname.includes('kick.com')) {
      const channel = pathname.replace(/^\/+/, '').split('/')[0]
      const cleanChannel = channel ? channel : 'Stream'
      return {
        url,
        platform: 'kick',
        platformName: 'Kick',
        title: postTitle || `${cleanChannel} Stream - Watch Live on Kick`,
        description: 'Transmissão ao vivo na Kick',
        iconColor: '#53fc18', // verde Kick
      }
    }

    if (hostname.includes('twitch.tv')) {
      const channel = pathname.replace(/^\/+/, '').split('/')[0]
      const cleanChannel = channel ? channel : 'Stream'
      return {
        url,
        platform: 'twitch',
        platformName: 'Twitch',
        title: postTitle || `${cleanChannel} - Transmissão ao vivo na Twitch`,
        description: 'Transmissão e clipes na Twitch',
        iconColor: '#9146FF', // roxo Twitch
      }
    }

    if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) {
      return {
        url,
        platform: 'youtube',
        platformName: 'YouTube',
        title: postTitle || 'Vídeo ou Transmissão no YouTube',
        description: 'Assista no YouTube',
        iconColor: '#FF0000', // vermelho YouTube
      }
    }

    // Genérico
    const cleanHost = hostname.replace(/^www\./, '')
    return {
      url,
      platform: 'generic',
      platformName: cleanHost,
      title: postTitle || `${cleanHost}${pathname.length > 1 ? pathname.slice(0, 40) : ''}`,
      description: 'Acessar link externo',
      iconColor: '#4d0cff',
    }
  } catch {
    return {
      url,
      platform: 'generic',
      platformName: 'Link',
      title: postTitle || url,
      iconColor: '#4d0cff',
    }
  }
}

/**
 * Renderiza o texto com @menções e #hashtags estilizados
 */
export function renderFormattedContent(
  text?: string,
  onMentionClick?: (handle: string) => void,
): React.ReactNode {
  if (!text) return null

  // Divide pelas menções e hashtags mantendo delimitadores
  const parts = text.split(MENTION_OR_HASHTAG_REGEX)

  return parts.map((part, index) => {
    if (part.startsWith('@')) {
      const handle = part.slice(1)
      return (
        <button
          key={index}
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onMentionClick?.(handle)
          }}
          className="font-bold text-[#4d0cff] hover:underline hover:text-[#3d00dc] transition inline-block"
        >
          {part}
        </button>
      )
    }

    if (part.startsWith('#')) {
      return (
        <span key={index} className="font-semibold text-zinc-600 dark:text-zinc-400">
          {part}
        </span>
      )
    }

    return <React.Fragment key={index}>{part}</React.Fragment>
  })
}

/**
 * Card de prévia de link estilo Club / redes modernas:
 * Card branco com borda sutil arredondada, ícone quadrado da marca,
 * nome da plataforma em azul/marca e título em preto grande.
 */
export function LinkPreviewCard({ metadata }: { metadata: LinkMetadata }) {
  const { url, platform, platformName, title } = metadata

  const renderIcon = () => {
    if (platform === 'kick') {
      return (
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-black text-[#53fc18] font-black text-xs shadow-sm">
          <span className="font-mono text-sm leading-none font-black">K</span>
        </div>
      )
    }
    if (platform === 'twitch') {
      return (
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#9146FF] text-white shadow-sm">
          <Tv className="h-4 w-4" />
        </div>
      )
    }
    if (platform === 'youtube') {
      return (
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#FF0000] text-white shadow-sm">
          <Play className="h-3.5 w-3.5 fill-current" />
        </div>
      )
    }
    return (
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
        <Globe className="h-4 w-4" />
      </div>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="group mt-2.5 block overflow-hidden rounded-2xl border border-zinc-200/90 bg-white p-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition hover:border-[#4d0cff]/40 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex items-center gap-2">
        {renderIcon()}
        <span
          className="text-xs font-black tracking-wide"
          style={{
            color:
              platform === 'kick'
                ? '#059669'
                : platform === 'twitch'
                  ? '#9146FF'
                  : platform === 'youtube'
                    ? '#DC2626'
                    : '#4d0cff',
          }}
        >
          {platformName}
        </span>
        <ExternalLink className="ml-auto h-3.5 w-3.5 text-zinc-400 opacity-0 transition group-hover:opacity-100" />
      </div>

      <h4 className="mt-2 text-[15px] font-black leading-snug tracking-tight text-zinc-900 group-hover:text-[#4d0cff] dark:text-zinc-100">
        {title}
      </h4>
    </a>
  )
}
