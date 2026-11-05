import { useEffect, useState } from 'react'
import { ExternalLink, Loader2, Radio } from 'lucide-react'
import { useParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { getUserById } from '@/services/users'
import { channelUrl, extractChannel, playerEmbedUrl, StreamPlatform } from '@/lib/streaming'
import { cn } from '@/lib/utils'
import { User } from '@/types'

const PLATFORM_LABEL: Record<string, string> = {
  twitch: 'Twitch',
  kick: 'Kick',
  youtube: 'YouTube',
}

/** Há quanto tempo a live começou (diferença entre agora e stream_started). */
export const liveElapsed = (startedAt?: string) => {
  if (!startedAt) return ''
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 60000))
  if (minutes < 1) return 'começou agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  return `há ${Math.floor(hours / 24)} d`
}

export default function LivePage() {
  const { id = '' } = useParams()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getUserById(id)
      .then(setUser)
      .catch(() => setError('Live não encontrada ou o usuário não está mais ao vivo.'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="mx-auto grid min-h-screen w-full max-w-[900px] place-items-center border-x border-zinc-200">
        <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
      </div>
    )
  }
  if (error || !user?.is_live) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-[900px] border-x border-zinc-200">
        <PageHeader title="Ao vivo" back />
        <p className="py-20 text-center text-sm text-zinc-400">
          {error || 'Esta live não está mais no ar.'}
        </p>
      </div>
    )
  }

  const platform = (user.stream_platform || 'twitch') as StreamPlatform
  const channel = extractChannel(user.stream_url || user.stream_title || '', platform)
  const embed = playerEmbedUrl(platform, channel)
  const external = channelUrl(platform, channel)

  return (
    <div className="mx-auto min-h-screen w-full max-w-[900px] border-x border-zinc-200">
      <PageHeader title="Ao vivo" back />
      <div className="bg-black">
        {embed ? (
          <div className="aspect-video w-full">
            <iframe
              src={embed}
              title={`Live de ${user.name || user.username}`}
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 px-6 text-center">
            <Radio className="h-10 w-10 text-[#53fc18]" />
            <p className="text-sm font-black text-white">
              {user.name || user.username} está ao vivo na {PLATFORM_LABEL[platform] || platform}
            </p>
            <p className="max-w-sm text-xs leading-5 text-zinc-400">
              A plataforma não oferece um player embutido confiável para incorporar aqui — assista
              direto no canal oficial.
            </p>
          </div>
        )}
      </div>
      <div className="flex items-center gap-3 border-b bg-white p-4 sm:px-6">
        <ProfileAvatar user={user} size="md" live />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-black">{user.stream_title || 'Live sem título'}</p>
          <p className="truncate text-xs text-zinc-500">
            {user.name || user.username} · {PLATFORM_LABEL[platform] || platform} ·{' '}
            {liveElapsed(user.stream_started)}
          </p>
        </div>
        <Button
          onClick={() => window.open(external, '_blank', 'noreferrer')}
          className={cn('rounded-full bg-[#ff2449] font-bold text-white hover:bg-[#e01e3f]')}
        >
          <ExternalLink className="mr-1.5 h-4 w-4" />
          Assistir no canal
        </Button>
      </div>
      {user.bio && (
        <p className="border-b bg-white px-4 py-3 text-xs leading-5 text-zinc-500 sm:px-6">
          {user.bio}
        </p>
      )}
    </div>
  )
}
