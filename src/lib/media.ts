import { Community, Post, User } from '@/types'
import pb from '@/lib/pocketbase/client'

const hashSeed = (value: string) => {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) % 997
  return Math.abs(hash) + 1
}

export const fileUrl = (collection: string, id: string, filename?: string) => {
  if (!filename) return ''
  return `${pb.baseURL}/api/files/${encodeURIComponent(collection)}/${encodeURIComponent(id)}/${encodeURIComponent(filename)}`
}

export const avatarUrl = (user?: User | null) => {
  if (user?.avatar) return fileUrl('users', user.id, user.avatar)
  return `https://img.usecurling.com/ppl/thumbnail?seed=${hashSeed(user?.id || user?.username || 'ctlabs')}`
}

export const bannerUrl = (user?: User | null) => {
  if (user?.banner) return fileUrl('users', user.id, user.banner)
  return 'https://img.usecurling.com/p/1400/420?q=neon+streaming&color=purple'
}

export const communityImageUrl = (community?: Community | null) => {
  if (community?.image) return fileUrl('communities', community.id, community.image)
  const queries: Record<string, string> = {
    angels: 'angel esports',
    'lost-city-family': 'neon city',
    'mtz-family': 'gaming team',
  }
  return `https://img.usecurling.com/p/160/160?q=${queries[community?.slug || ''] || 'stream community'}&color=purple`
}

export const communityBannerUrl = (community?: Community | null) => {
  if (community?.banner) return fileUrl('communities', community.id, community.banner)
  return `https://img.usecurling.com/p/1200/360?q=${community?.slug === 'angels' ? 'angel sky' : 'gaming community'}&color=purple`
}

export const eventImageUrl = (
  event?: { collectionId?: string; id?: string; image?: string } | null,
) => {
  if (!event?.image) return 'https://img.usecurling.com/p/800/400?q=event%20meetup&color=purple'
  return fileUrl(event.collectionId || 'events', event.id || '', event.image)
}

export const groupImageUrl = (
  group?: { collectionId?: string; id?: string; image?: string } | null,
) => {
  if (!group?.image) return 'https://img.usecurling.com/p/200/200?q=chat%20group&color=blue'
  return fileUrl(group.collectionId || 'groups', group.id || '', group.image)
}

export const postImageUrl = (post: Post) => {
  if (post.image) return fileUrl('posts', post.id, post.image)
  if (!post.is_live_post) return ''
  const username = post.expand?.author?.username || ''
  if (username === 'thejiggyjoe')
    return 'https://img.usecurling.com/p/1200/720?q=retro+fantasy+game&color=yellow'
  return 'https://img.usecurling.com/p/1200/720?q=cyberpunk+gaming+stream&color=yellow'
}

/** Carrossel (novo formato): URLs dos arquivos do campo multi-file posts.images. */
export const postImageCarouselUrls = (post: Post): string[] => {
  const filenames = Array.isArray(post.images) ? post.images : []
  return filenames
    .filter((name): name is string => typeof name === 'string' && name.length > 0)
    .map((name) => (name.startsWith('http') ? name : fileUrl('posts', post.id, name)))
}

export const postVideoUrl = (post: Post) =>
  post.video ? fileUrl('posts', post.id, post.video) : ''

export const postAudioUrl = (post: Post) =>
  post.audio ? fileUrl('posts', post.id, post.audio) : ''

export const messageAudioUrl = (messageId: string, filename?: string) =>
  filename ? fileUrl('messages', messageId, filename) : ''

export const groupMessageAudioUrl = (messageId: string, filename?: string) =>
  filename ? fileUrl('group_messages', messageId, filename) : ''

export const pollOptionImageUrl = (post: Post, optionIndex: number) => {
  // 1. Array poll_option_images (URLs ou nomes de arquivo)
  const list = post.poll_option_images
  if (Array.isArray(list) && list[optionIndex]) {
    const item = list[optionIndex]
    if (typeof item === 'string' && item.startsWith('http')) return item
    if (typeof item === 'string' && item) return fileUrl('posts', post.id, item)
  }
  // 2. Arquivos em poll_images (campo file multi-upload do PocketBase)
  if (Array.isArray(post.poll_images) && post.poll_images[optionIndex]) {
    return fileUrl('posts', post.id, post.poll_images[optionIndex])
  }
  return ''
}

export const timeAgo = (date?: string) => {
  if (!date) return 'agora'
  const diff = Math.max(0, Date.now() - new Date(date).getTime())
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} d`
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(new Date(date))
}
