import { useState, useMemo } from 'react'
import { Post } from '@/types'
import { postImageUrl, postVideoUrl, postAudioUrl } from '@/lib/media'
import {
  Lock,
  Play,
  Image as ImageIcon,
  Video as VideoIcon,
  Mic,
  Volume2,
  Layers,
  ExternalLink,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { AudioPlayer } from '@/components/AudioPlayer'

export type MediaFilterType = 'all' | 'image' | 'video' | 'audio'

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
  const [filter, setFilter] = useState<MediaFilterType>('all')
  const [selectedPost, setSelectedPost] = useState<Post | null>(null)

  // Filtra posts que possuem qualquer mídia (imagem, vídeo ou áudio)
  const allMediaPosts = useMemo(() => {
    return posts.filter((p) => Boolean(p.image || p.video || p.audio))
  }, [posts])

  // Contagens para os chips
  const counts = useMemo(() => {
    let images = 0
    let videos = 0
    let audios = 0
    for (const p of posts) {
      if (p.image) images++
      if (p.video) videos++
      if (p.audio) audios++
    }
    return {
      all: allMediaPosts.length,
      image: images,
      video: videos,
      audio: audios,
    }
  }, [posts, allMediaPosts])

  // Posts filtrados de acordo com o chip selecionado
  const filteredPosts = useMemo(() => {
    return allMediaPosts.filter((p) => {
      if (filter === 'all') return true
      if (filter === 'image') return Boolean(p.image)
      if (filter === 'video') return Boolean(p.video)
      if (filter === 'audio') return Boolean(p.audio)
      return true
    })
  }, [allMediaPosts, filter])

  const emptyMessages: Record<MediaFilterType, { title: string; subtitle: string }> = {
    all: {
      title: 'Nenhum Conteúdo',
      subtitle: creatorName
        ? `@${creatorName} ainda não publicou fotos, vídeos ou áudios.`
        : 'Ainda não há mídias publicadas neste perfil.',
    },
    image: {
      title: 'Nenhuma foto encontrada',
      subtitle: creatorName
        ? `@${creatorName} ainda não publicou nenhuma imagem.`
        : 'Nenhuma foto publicada nesta conta.',
    },
    video: {
      title: 'Nenhum vídeo encontrado',
      subtitle: creatorName
        ? `@${creatorName} ainda não publicou vídeos.`
        : 'Nenhum vídeo publicado nesta conta.',
    },
    audio: {
      title: 'Nenhum áudio encontrado',
      subtitle: creatorName
        ? `@${creatorName} ainda não publicou notas de voz ou faixas de áudio.`
        : 'Nenhum áudio publicado nesta conta.',
    },
  }

  return (
    <div className="space-y-4">
      {/* BARRA DE FILTROS COM OS CHIPS EXATOS DO PRINT */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {/* Chip Todos */}
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={cn(
            'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition shadow-2xs shrink-0',
            filter === 'all'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50',
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Todos</span>
          <span className="text-[11px] opacity-70">({counts.all})</span>
        </button>

        {/* Chip Imagem */}
        <button
          type="button"
          onClick={() => setFilter('image')}
          className={cn(
            'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition shadow-2xs shrink-0',
            filter === 'image'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50',
          )}
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span>Imagem</span>
          <span className="text-[11px] opacity-70">({counts.image})</span>
        </button>

        {/* Chip Vídeo */}
        <button
          type="button"
          onClick={() => setFilter('video')}
          className={cn(
            'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition shadow-2xs shrink-0',
            filter === 'video'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50',
          )}
        >
          <VideoIcon className="h-3.5 w-3.5" />
          <span>Vídeo</span>
          <span className="text-[11px] opacity-70">({counts.video})</span>
        </button>

        {/* Chip Áudio */}
        <button
          type="button"
          onClick={() => setFilter('audio')}
          className={cn(
            'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition shadow-2xs shrink-0',
            filter === 'audio'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50',
          )}
        >
          <Mic className="h-3.5 w-3.5" />
          <span>Áudio</span>
          <span className="text-[11px] opacity-70">({counts.audio})</span>
        </button>
      </div>

      {/* ESTADO VAZIO AMIGÁVEL */}
      {filteredPosts.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-zinc-200 p-8 shadow-xs">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-zinc-100 text-zinc-400">
            {filter === 'image' ? (
              <ImageIcon className="h-6 w-6" />
            ) : filter === 'video' ? (
              <VideoIcon className="h-6 w-6" />
            ) : filter === 'audio' ? (
              <Volume2 className="h-6 w-6" />
            ) : (
              <Layers className="h-6 w-6" />
            )}
          </div>
          <p className="font-bold text-base text-zinc-800">{emptyMessages[filter].title}</p>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1 max-w-sm mx-auto">
            {emptyMessages[filter].subtitle}
          </p>
        </div>
      ) : (
        /* GRADE DE MÍDIA */
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredPosts.map((post) => {
            const isLocked = post.is_exclusive && !isSubscribed && !isOwner
            const isVideo = Boolean(post.video)
            const isAudio = Boolean(post.audio && !post.image && !post.video)
            const isImage = Boolean(post.image)

            const imgSrc = post.image ? postImageUrl(post) : post.video ? postVideoUrl(post) : ''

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
                  'group relative aspect-square rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200 cursor-pointer shadow-2xs transition hover:shadow-md select-none',
                )}
              >
                {/* Caso 1: Apenas Áudio */}
                {isAudio ? (
                  <div className="h-full w-full bg-gradient-to-br from-[#4d0cff]/10 via-zinc-100 to-indigo-100 flex flex-col items-center justify-center p-3 text-center">
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-[#4d0cff] text-white shadow-md mb-2 group-hover:scale-105 transition">
                      <Volume2 className="h-6 w-6" />
                    </span>
                    <p className="text-xs font-bold text-zinc-800 line-clamp-2 px-1">
                      {post.title || post.content || 'Mensagem de voz'}
                    </p>
                    <span className="text-[10px] font-semibold text-[#4d0cff] mt-1 bg-white/80 rounded-full px-2 py-0.5 border border-[#4d0cff]/20">
                      Áudio
                    </span>
                  </div>
                ) : isVideo && !isLocked ? (
                  /* Caso 2: Vídeo liberado */
                  <div className="relative h-full w-full bg-black">
                    <video
                      src={postVideoUrl(post)}
                      className="h-full w-full object-cover"
                      preload="metadata"
                      muted
                      playsInline
                    />
                    <span className="absolute top-2.5 right-2.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white backdrop-blur-xs shadow-xs">
                      <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
                    </span>
                  </div>
                ) : (
                  /* Caso 3: Imagem ou preview com poster */
                  <img
                    src={imgSrc || 'https://img.usecurling.com/p/400/400?q=portrait'}
                    alt=""
                    className={cn(
                      'h-full w-full object-cover transition duration-300 group-hover:scale-105',
                      isLocked && 'blur-[8px] scale-110 pointer-events-none',
                    )}
                  />
                )}

                {/* Badge de vídeo sobre imagem ou preview bloqueado */}
                {isVideo && isLocked && (
                  <span className="absolute top-2.5 right-2.5 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white backdrop-blur-xs">
                    <Play className="h-3 w-3 fill-white ml-0.5" />
                  </span>
                )}

                {/* Badge de áudio com imagem */}
                {post.audio && (post.image || post.video) && (
                  <span className="absolute top-2.5 left-2.5 grid h-6 w-6 place-items-center rounded-full bg-[#4d0cff] text-white shadow-xs">
                    <Mic className="h-3 w-3" />
                  </span>
                )}

                {/* Overlay Bloqueado (conteúdo exclusivo) */}
                {isLocked && (
                  <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center p-3 text-center transition group-hover:bg-black/55">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/70 text-white shadow-md mb-2 backdrop-blur-xs group-hover:scale-110 transition">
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

                {/* Hover overlay para fotos e vídeos liberados */}
                {!isLocked && (
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 pointer-events-none">
                    <p className="text-white text-xs font-bold truncate">
                      {post.title || post.content?.slice(0, 40) || 'Abrir publicação'}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* MODAL DE VISUALIZAÇÃO AMPLIADA DA MÍDIA */}
      <Dialog open={Boolean(selectedPost)} onOpenChange={(o) => !o && setSelectedPost(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden rounded-3xl bg-zinc-950 border border-zinc-800 text-white">
          {selectedPost && (
            <div>
              <div className="relative flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/50">
                <DialogTitle className="text-sm font-bold text-zinc-200 truncate pr-6">
                  {selectedPost.title || selectedPost.content || 'Mídia da publicação'}
                </DialogTitle>
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  className="rounded-full p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[70vh] flex items-center justify-center bg-black overflow-hidden">
                {selectedPost.video ? (
                  <video
                    src={postVideoUrl(selectedPost)}
                    controls
                    autoPlay
                    className="max-h-[70vh] w-full object-contain"
                  />
                ) : selectedPost.image ? (
                  <img
                    src={postImageUrl(selectedPost)}
                    alt=""
                    className="max-h-[70vh] w-full object-contain"
                  />
                ) : selectedPost.audio ? (
                  <div className="p-8 w-full max-w-md">
                    <AudioPlayer src={postAudioUrl(selectedPost)} title="Áudio da publicação" />
                  </div>
                ) : null}
              </div>

              {selectedPost.audio && (selectedPost.image || selectedPost.video) && (
                <div className="p-4 bg-zinc-900 border-t border-zinc-800">
                  <p className="text-xs font-bold text-zinc-400 mb-2">Áudio anexado:</p>
                  <AudioPlayer src={postAudioUrl(selectedPost)} />
                </div>
              )}

              {selectedPost.content && (
                <div className="p-4 bg-zinc-900/70 border-t border-zinc-800 text-xs text-zinc-300">
                  <p className="whitespace-pre-wrap">{selectedPost.content}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
