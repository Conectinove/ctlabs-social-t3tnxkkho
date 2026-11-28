import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useParams, useSearchParams } from 'react-router-dom'
import pb, { pb as pbNamed } from '@/lib/pocketbase/client'
import PageHeader from '@/components/PageHeader'
import PostCard from '@/components/PostCard'
import CreatePostDialog from '@/components/CreatePostDialog'
import { Post } from '@/types'

export default function PostPage() {
  const { id = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const wantsEdit = searchParams.get('editar') === '1'
  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    pb.collection('posts')
      .getOne<Post>(id, { expand: 'author,community' })
      .then(setPost)
      .finally(() => setLoading(false))
  }, [id])
  const isOwnPost = Boolean(post && pbNamed.authStore.record?.id === post.author)
  return (
    <div className="mx-auto min-h-screen w-full max-w-[660px] border-x border-zinc-200">
      <PageHeader title="Publicação" back />
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : post ? (
        <>
          <PostCard
            post={post}
            onMetricsChange={(_, patch) => setPost((p) => (p ? { ...p, ...patch } : p))}
            onEdit={() => {
              // Menu "Editar" do próprio autor: reabre o dialog de edição aqui
              // mesmo (sem depender da rota ?editar=1 vinda de outro lugar).
              const next = new URLSearchParams(searchParams)
              next.set('editar', '1')
              setSearchParams(next, { replace: true })
            }}
          />
          {/* Edição real do portal: mesmo CreatePostDialog do feed, modo edição.
              Abre só quando ?editar=1 e o visitante é o autor do post. */}
          <CreatePostDialog
            open={wantsEdit && isOwnPost}
            onOpenChange={(next) => {
              if (!next) {
                searchParams.delete('editar')
                setSearchParams(searchParams, { replace: true })
              }
            }}
            initialData={wantsEdit && isOwnPost ? { editPost: post } : undefined}
            onCreated={(updated) => {
              // Salva a edição: o post renderizado reflete o novo conteúdo na hora.
              setPost((p) => (p ? { ...p, ...updated, id: p.id } : updated))
            }}
          />
        </>
      ) : (
        <p className="py-20 text-center text-sm text-zinc-400">Publicação não encontrada.</p>
      )}
    </div>
  )
}
