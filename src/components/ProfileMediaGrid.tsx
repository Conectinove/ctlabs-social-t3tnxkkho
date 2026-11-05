import { useState } from 'react'
import { Post } from '@/types'
import { postImageUrl, postVideoUrl } from '@/lib/media'
import { Lock, Play, Image as ImageIcon, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ProfileMediaGridProps {
  posts: Post[]
  isSubscribed?: boolean
  isOwner?: boolean
  creatorName?: string
  onOpenSubscribeModal: () => void
}

export default function ProfileMediaGrid({
  posts,
  isSubscribed = false,
  isOwner = false,
  creatorName,
  onOpenSubscribeModal,
}: ProfileMediaGridProps) {
  const [selectedPost, setSelectedPost] = useState<Post | null>(null)

  // Apenas posts com imagem ou vídeo
  const mediaPosts = posts.filter((p) => p.image || p.video)

  if (mediaPosts.length === 0) {
    return (
      <div className="py-16 text-center text-zinc-400 bg-white rounded-3xl border border-zinc-200 p-8">
        <ImageIcon className="h-10 w-10 mx-auto text-zinc-300 mb-2" />
        <p className="font-semibold text-zinc-600">Nenhuma mídia encontrada</p>
        <p className="text-xs text-zinc-400 mt-1">
          Este criador ainda não publicou fotos ou vídeos.
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {mediaPosts.map((post) => {
        // Se o post é exclusivo e o usuário não é assinante nem dono -> bloqueado
        const isLocked = post.is_exclusive && !isSubscribed && !isOwner

        const isVideo = Boolean(post.video)
        const imgSrc = post.image
          ? postImageUrl(post)
          : post.video
            ? postVideoUrl(post)
            : 'https://img.usecurling.com/p/400/400?q=portrait'

        return (
          <div
            key={post.id}
            onClick={() => {
              if (isLocked) {
                onOpenSubscribeModal()
              } else {
                setSelectedPost(post)
              }
            }}
            className={cn(
              'group relative aspect-square rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200 cursor-pointer shadow-2xs transition hover:shadow-md',
              isLocked && 'cursor-pointer',
            )}
          >
            {isVideo && !isLocked ? (
              <video
                src={postVideoUrl(post)}
                className="h-full w-full object-cover"
                preload="metadata"
              />
            ) : (
              <img
                src={imgSrc}
                alt=""
                className={cn(
                  'h-full w-full object-cover transition duration-300 group-hover:scale-105',
                  isLocked && 'blur-[7px] scale-110 select-none pointer-events-none',
                )}
              />
            )}

            {/* Badge de tipo de mídia (Vídeo) */}
            {isVideo && (
              <span className="absolute top-2.5 right-2.5 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white backdrop-blur-xs">
                <Play className="h-3 w-3 fill-white ml-0.5" />
              </span>
            )}

            {/* Overlay com cadeado e chamada para assinar */}
            {isLocked && (
              <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center p-3 text-center transition group-hover:bg-black/50">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white shadow-md mb-2 backdrop-blur-xs group-hover:scale-110 transition">
                  <Lock className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-amber-400 text-zinc-950 font-black text-[10px] px-2.5 py-0.5 uppercase tracking-wide">
                  Exclusivo
                </span>
                <p className="text-[11px] font-bold text-white mt-1 drop-shadow-xs">
                  Assine para ver
                </p>
              </div>
            )}

            {/* Hover overlay para fotos liberadas */}
            {!isLocked && (
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3">
                <p className="text-white text-xs font-bold truncate">
                  {post.title || post.content?.slice(0, 40) || 'Ver mídia'}
                </p>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
