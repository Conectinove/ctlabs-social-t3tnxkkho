import { useEffect, useState } from 'react'
import { Bookmark, Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Post } from '@/types'
import { getSavedPosts } from '@/services/preferences'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import PostCard from '@/components/PostCard'
import EmptyState from '@/components/EmptyState'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'

export default function SavedPostsPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { openAuth } = useAuthDialog()
  const navigate = useNavigate()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)

  const loadSaved = async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const items = await getSavedPosts()
      setPosts(items)
    } catch {
      setPosts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading) {
      loadSaved()
    }
  }, [user?.id, authLoading])

  useEffect(() => {
    const handleGlobalSave = (e: Event) => {
      const customEvent = e as CustomEvent<{ postId: string; saved: boolean }>
      if (customEvent.detail) {
        if (!customEvent.detail.saved) {
          setPosts((prev) => prev.filter((p) => p.id !== customEvent.detail.postId))
        } else {
          loadSaved()
        }
      }
    }
    window.addEventListener('ctlabs:save-change', handleGlobalSave)
    return () => window.removeEventListener('ctlabs:save-change', handleGlobalSave)
  }, [])

  const handleMetricsChange = (id: string, patch: Partial<Post>) => {
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  if (authLoading) {
    return (
      <div className="grid min-h-[420px] place-items-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#4d0cff]" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-[660px] border-x border-zinc-200/80 bg-white min-h-screen">
        <PageHeader title="Posts Salvos" back />
        <div className="p-8 text-center">
          <EmptyState
            icon={Bookmark}
            title="Acesse seus posts salvos"
            description="Faça login para visualizar e organizar as publicações que você favoritou."
            action={
              <Button
                onClick={() => openAuth('login')}
                className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
              >
                Entrar na conta
              </Button>
            }
          />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[660px] border-x border-zinc-200/80 bg-white min-h-screen">
      <PageHeader
        title="Posts Salvos"
        subtitle={`${posts.length} ${posts.length === 1 ? 'publicação salva' : 'publicações salvas'}`}
        back
      />

      {loading ? (
        <div className="grid min-h-[360px] place-items-center">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#4d0cff]" />
            <p className="mt-3 text-xs text-zinc-400">Carregando seus posts salvos...</p>
          </div>
        </div>
      ) : posts.length > 0 ? (
        <div>
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onMetricsChange={handleMetricsChange} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Bookmark}
          title="Nenhum post salvo ainda"
          description="Quando encontrar um conteúdo interessante no feed, toque no ícone de salvar para guardar aqui."
          action={
            <Button
              onClick={() => navigate('/')}
              variant="outline"
              className="rounded-full font-bold border-zinc-300 text-zinc-700"
            >
              Explorar o feed
            </Button>
          }
        />
      )}
    </div>
  )
}
