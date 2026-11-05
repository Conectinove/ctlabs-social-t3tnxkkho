import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, Radio, Send, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { createPost } from '@/services/posts'
import { Post } from '@/types'
import ProfileAvatar from '@/components/ProfileAvatar'

export default function CreatePostDialog({
  open,
  onOpenChange,
  onCreated,
  communityId,
}: {
  open: boolean
  onOpenChange: (value: boolean) => void
  onCreated: (post: Post) => void
  communityId?: string
}) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [content, setContent] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [livePost, setLivePost] = useState(false)
  const [streamTitle, setStreamTitle] = useState('')
  const [streamUrl, setStreamUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const selectImage = (file?: File) => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: 'Imagem muito grande',
        description: 'Use uma imagem de até 10 MB.',
        variant: 'destructive',
      })
      return
    }
    if (preview) URL.revokeObjectURL(preview)
    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  const submit = async () => {
    if (!user) {
      onOpenChange(false)
      openAuth('login')
      return
    }
    if (!content.trim() && !image) {
      toast({ title: 'Escreva algo ou adicione uma imagem' })
      return
    }
    setLoading(true)
    try {
      const post = await createPost({
        content: content.trim(),
        image,
        community: communityId,
        is_live_post: livePost,
        stream_title: streamTitle,
        stream_url: streamUrl,
        stream_platform: livePost ? 'Externo' : '',
      })
      onCreated({ ...post, expand: { ...post.expand, author: user } })
      setContent('')
      setImage(null)
      setPreview('')
      setLivePost(false)
      setStreamTitle('')
      setStreamUrl('')
      onOpenChange(false)
      toast({ title: 'Publicação criada!', description: 'Ela já está visível no feed.' })
    } catch (error) {
      toast({
        title: 'Não foi possível publicar',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-black">Nova publicação</DialogTitle>
          <DialogDescription>Compartilhe algo com toda a comunidade Ctlabs.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-3 pt-2">
          <ProfileAvatar user={user} size="md" />
          <Textarea
            autoFocus
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="O que está acontecendo?"
            className="min-h-[120px] resize-none border-0 px-1 text-base shadow-none focus-visible:ring-0"
            maxLength={2000}
          />
        </div>
        {preview && (
          <div className="relative overflow-hidden rounded-2xl border">
            <img
              src={preview}
              alt="Prévia da publicação"
              className="max-h-[360px] w-full object-cover"
            />
            <button
              onClick={() => {
                setImage(null)
                setPreview('')
              }}
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/70 text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {livePost && (
          <div className="space-y-3 rounded-2xl border border-red-100 bg-red-50/60 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-red-600">
              <Radio className="h-4 w-4" />
              Adicionar transmissão ao vivo
            </p>
            <Input
              value={streamTitle}
              onChange={(e) => setStreamTitle(e.target.value)}
              placeholder="Título do stream"
            />
            <Input
              type="url"
              value={streamUrl}
              onChange={(e) => setStreamUrl(e.target.value)}
              placeholder="https://link-do-stream.com"
            />
          </div>
        )}
        <div className="flex items-center justify-between border-t pt-4">
          <div className="flex gap-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => selectImage(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => fileRef.current?.click()}
              className="rounded-full text-[#4d0cff]"
            >
              <ImagePlus className="mr-1.5 h-5 w-5" />
              Imagem
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setLivePost(!livePost)}
              className="rounded-full text-[#ff2449]"
            >
              <Radio className="mr-1.5 h-5 w-5" />
              Ao vivo
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-zinc-400">{content.length}/2000</span>
            <Button
              onClick={submit}
              disabled={loading}
              className="rounded-full bg-[#4d0cff] px-5 font-bold hover:bg-[#3d00dc]"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Publicar
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
