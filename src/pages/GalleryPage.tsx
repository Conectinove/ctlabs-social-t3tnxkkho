import { useEffect, useState } from 'react'
import { ImageIcon, Loader2, Plus, Video } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { Post } from '@/types'
import { getPosts } from '@/services/posts'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { postImageUrl } from '@/lib/media'

export default function GalleryPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      setPosts([])
      setLoading(false)
      return
    }
    getPosts({ filter: `author='${user.id}' && image!=''`, perPage: 100 })
      .then(setPosts)
      .finally(() => setLoading(false))
  }, [user])

  const compose = () => {
    if (!user) openAuth('login')
    else {
      window.location.href = '/'
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('ctlabs:compose')), 50)
    }
  }
  return (
    <div className="mx-auto min-h-screen w-full max-w-[820px] border-x border-zinc-200">
      <PageHeader
        title="Galeria"
        subtitle="Suas fotos publicadas no Ctlabs"
        action={
          <button
            onClick={compose}
            className="grid h-9 w-9 place-items-center rounded-full bg-[#4d0cff] text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
        }
      />
      <div className="flex gap-6 border-b px-5 text-sm font-bold">
        <button className="flex h-12 items-center gap-2 border-b-2 border-[#4d0cff] text-[#4d0cff]">
          <ImageIcon className="h-4 w-4" />
          Fotos
        </button>
        <span className="flex h-12 items-center gap-2 text-zinc-400">
          <Video className="h-4 w-4" />
          Vídeos <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[9px]">EM BREVE</span>
        </span>
      </div>
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : posts.length ? (
        <div className="grid grid-cols-2 gap-1.5 p-2 sm:grid-cols-3">
          {posts.map((post) => (
            <button
              key={post.id}
              onClick={() => navigate(`/post/${post.id}`)}
              className="group relative aspect-square overflow-hidden rounded-xl bg-zinc-100 text-left focus:outline-none focus:ring-2 focus:ring-[#4d0cff]"
            >
              <img
                src={postImageUrl(post)}
                alt="Publicação"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 p-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <span className="text-xs font-bold text-white">❤️ {post.likes_count || 0}</span>
                <span className="mt-1 text-[11px] font-medium text-white/90 underline">
                  Ver post
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={ImageIcon}
          title={user ? 'Sua galeria está vazia' : 'Entre para ver sua galeria'}
          description={
            user
              ? 'As imagens das suas publicações aparecerão organizadas aqui. Que tal postar uma foto agora?'
              : 'Faça login para ver e salvar imagens de publicações.'
          }
          action={
            user ? (
              <Button onClick={() => navigate('/')} className="rounded-full bg-[#4d0cff] font-bold">
                Criar publicação no feed
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  )
}
