// Metadados de provedor para o embed estilo Club (captura de referência):
// fonte nomeada com ícone e cor de marca no card abaixo da thumbnail, thumbnail
// real quando o serviço expõe uma e título real via oEmbed — nada fabricado.
import {
  Youtube,
  Instagram,
  Twitter,
  Music2,
  Video as VideoIcon,
  Link2,
  Radio,
  Twitch,
} from 'lucide-react'
import type { ReactNode } from 'react'

export interface EmbedProviderMeta {
  /** Nome da fonte exibido no card (ex.: "YouTube"). */
  name: string
  /** Cor de marca usada no nome e no ícone. */
  color: string
  /** Cor de fundo do chip circular do ícone. */
  bg: string
  /** Ícone da fonte; null em provedor genérico (link). */
  icon: ReactNode
  /** true quando a URL não é de um serviço conhecido. */
  generic: boolean
}

const YOUTUBE: EmbedProviderMeta = {
  name: 'YouTube',
  color: '#FF0000',
  bg: '#FF0000',
  icon: <Youtube className="h-4 w-4 fill-white text-white" aria-hidden="true" />,
  generic: false,
}

const VIMEO: EmbedProviderMeta = {
  name: 'Vimeo',
  color: '#19B7EA',
  bg: 'rgba(25,183,234,0.12)',
  icon: <VideoIcon className="h-4 w-4" aria-hidden="true" />,
  generic: false,
}

const TIKTOK: EmbedProviderMeta = {
  name: 'TikTok',
  color: '#111111',
  bg: 'rgba(17,17,17,0.08)',
  icon: <Music2 className="h-4 w-4" aria-hidden="true" />,
  generic: false,
}

const INSTAGRAM: EmbedProviderMeta = {
  name: 'Instagram',
  color: '#E1306C',
  bg: 'rgba(225,48,108,0.12)',
  icon: <Instagram className="h-4 w-4" aria-hidden="true" />,
  generic: false,
}

const X: EmbedProviderMeta = {
  name: 'X (Twitter)',
  color: '#111111',
  bg: 'rgba(17,17,17,0.08)',
  icon: <Twitter className="h-4 w-4" aria-hidden="true" />,
  generic: false,
}

const SPOTIFY: EmbedProviderMeta = {
  name: 'Spotify',
  color: '#1DB954',
  bg: 'rgba(29,185,84,0.12)',
  icon: <Music2 className="h-4 w-4" aria-hidden="true" />,
  generic: false,
}

const SOUNDCLOUD: EmbedProviderMeta = {
  name: 'SoundCloud',
  color: '#FF5500',
  bg: 'rgba(255,85,0,0.12)',
  icon: <Radio className="h-4 w-4" aria-hidden="true" />,
  generic: false,
}

const TWITCH: EmbedProviderMeta = {
  name: 'Twitch',
  color: '#9146FF',
  bg: 'rgba(145,70,255,0.12)',
  icon: <Twitch className="h-4 w-4" aria-hidden="true" />,
  generic: false,
}

const GENERIC: EmbedProviderMeta = {
  name: 'Link',
  color: '#4d0cff',
  bg: 'rgba(77,12,255,0.10)',
  icon: <Link2 className="h-4 w-4" aria-hidden="true" />,
  generic: true,
}

const PROVIDERS: { host: RegExp; meta: EmbedProviderMeta }[] = [
  { host: /youtube\.com|youtu\.be/i, meta: YOUTUBE },
  { host: /vimeo\.com/i, meta: VIMEO },
  { host: /tiktok\.com/i, meta: TIKTOK },
  { host: /instagram\.com/i, meta: INSTAGRAM },
  { host: /(?:twitter\.com|x\.com)/i, meta: X },
  { host: /open\.spotify\.com/i, meta: SPOTIFY },
  { host: /soundcloud\.com/i, meta: SOUNDCLOUD },
  { host: /twitch\.tv/i, meta: TWITCH },
]

/** Metadados visuais do provedor da URL; genérico quando não reconhecido. */
export const embedProviderMeta = (url: string): EmbedProviderMeta => {
  for (const p of PROVIDERS) if (p.host.test(url)) return p.meta
  return GENERIC
}

/**
 * Fontes de mídia reais da URL: thumbnail (quando o serviço a serve publicamente
 * — hoje só o YouTube) e endpoint oEmbed público (YouTube/Vimeo, com CORS) para
 * o título. Nada é fabricado: quem não expõe devolve null.
 */
export const embedMediaSources = (
  url: string,
): { thumbnail: string | null; oembed: string | null } => {
  const trimmed = url.trim()
  let id: string | null = null
  try {
    const parsed = new URL(trimmed)
    const bare = parsed.hostname.replace(/^www\./i, '')
    if (bare === 'youtu.be') id = parsed.pathname.slice(1) || null
    else if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/embed/'))
      id = parsed.pathname.split('/')[2] || null
    else if (bare === 'youtube.com' || bare === 'm.youtube.com') id = parsed.searchParams.get('v')
  } catch {
    return { thumbnail: null, oembed: null }
  }

  if (id) {
    return {
      thumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`,
      oembed: `https://www.youtube.com/oembed?url=${encodeURIComponent(trimmed)}&format=json`,
    }
  }
  if (/vimeo\.com\/\d+/i.test(trimmed)) {
    return {
      thumbnail: null,
      oembed: `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(trimmed)}`,
    }
  }
  // Spotify e SoundCloud: oEmbed via proxy no pb_hooks (CORS bloqueia o
  // navegador; Twitch não expõe oEmbed público — sem título real, honesto).
  if (/open\.spotify\.com\//i.test(trimmed) || /soundcloud\.com\//i.test(trimmed)) {
    return {
      thumbnail: null,
      oembed: `${import.meta.env.VITE_POCKETBASE_URL}/backend/v1/oembed?url=${encodeURIComponent(trimmed)}`,
    }
  }
  return { thumbnail: null, oembed: null }
}
