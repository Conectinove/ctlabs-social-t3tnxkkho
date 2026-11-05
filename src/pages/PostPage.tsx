import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useParams } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import PageHeader from '@/components/PageHeader'
import PostCard from '@/components/PostCard'
import { Post } from '@/types'

export default function PostPage() {
  const { id = '' } = useParams()
  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    pb.collection('posts')
      .getOne<Post>(id, { expand: 'author,community' })
      .then(setPost)
      .finally(() => setLoading(false))
  }, [id])
  return (
    <div className="mx-auto min-h-screen w-full max-w-[660px] border-x border-zinc-200">
      <PageHeader title="Publicação" back />
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : post ? (
        <PostCard
          post={post}
          onMetricsChange={(_, patch) => setPost((p) => (p ? { ...p, ...patch } : p))}
        />
      ) : (
        <p className="py-20 text-center text-sm text-zinc-400">Publicação não encontrada.</p>
      )}
    </div>
  )
}
