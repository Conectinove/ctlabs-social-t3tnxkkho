import { User } from '@/types'

export const STREAM_PLATFORMS = [
  { id: 'twitch', label: 'Twitch' },
  { id: 'kick', label: 'Kick' },
  { id: 'youtube', label: 'YouTube' },
] as const

export type StreamPlatform = (typeof STREAM_PLATFORMS)[number]['id']

export interface LiveChannel {
  user: User
  /** Nome do canal na plataforma (canal/URL informado nas configurações). */
  channel: string
  platform: StreamPlatform
  title: string
  startedAt?: string
}

/**
 * Extrai o identificador de canal de um stream URL de Twitch, Kick ou YouTube.
 * Aceita URLs completas ou apenas o nome do canal.
 */
export const extractChannel = (url: string, platform: StreamPlatform): string => {
  const value = (url || '').trim()
  if (!value) return ''
  try {
    const parsed = new URL(value.startsWith('http') ? value : `https://${value}`)
    const parts = parsed.pathname.split('/').filter(Boolean)
    if (platform === 'youtube') {
      if (parsed.hostname.includes('youtu.be')) return parts[0] || ''
      const v = parsed.searchParams.get('v')
      if (v) return v
      if (parts[0] === 'channel' && parts[1]) return parts[1]
      if (parts[0] === 'live' && parts[1]) return parts[1]
      return parts[0] || ''
    }
    return parts[0] || ''
  } catch {
    return value
  }
}

/** URL pública do canal — usada pelo botão "Assistir no canal". */
export const channelUrl = (platform: StreamPlatform, channel: string) => {
  switch (platform) {
    case 'twitch':
      return `https://twitch.tv/${channel}`
    case 'kick':
      return `https://kick.com/${channel}`
    case 'youtube':
      return channel && channel.length > 12
        ? `https://www.youtube.com/watch?v=${channel}`
        : `https://www.youtube.com/@${channel}/live`
  }
}

/**
 * Player embutido confiável por plataforma.
 * Twitch e YouTube têm embed oficial e estável; Kick não expõe um embed
 * público estável, então voltamos para a página da live no Ctlabs com o botão
 * "Assistir no canal".
 */
export const playerEmbedUrl = (platform: StreamPlatform, channel: string) => {
  switch (platform) {
    case 'twitch':
      return `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${window.location.hostname}&autoplay=false`
    case 'youtube':
      return `https://www.youtube.com/embed/${encodeURIComponent(channel)}?autoplay=0`
    case 'kick':
      return ''
  }
}
