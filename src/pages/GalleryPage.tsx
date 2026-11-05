import { useEffect, useState } from 'react'
import { ImageIcon, Loader2, Plus, Video } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import { Post } from '@/types'
import { getPosts } from '@/services/posts'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { postImageUrl } from '@/lib/media'

export default function GalleryPage() {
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
        <div className="grid grid-cols-2 gap-1 p-1 sm:grid-cols-3">
          {posts.map((post) => (
            <div key={post.id} className="group relative aspect-square overflow-hidden bg-zinc-100">
              <img
                src={postImageUrl(post)}
                alt="Publicação"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 hidden place-items-center bg-black/35 text-xs font-bold text-white group-hover:grid">
                {post.likes_count || 0} curtidas
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={ImageIcon}
          title={user ? 'Sua galeria está vazia' : 'Entre para ver sua galeria'}
          description={
            user
              ? 'As imagens das suas publicações aparecerão organizadas aqui.'
              : 'A galeria reúne todas as fotos que você publicar.'
          }
        />
      )}
    </div>
  )
}
