import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  Crown,
  ImagePlus,
  Loader2,
  Mic,
  Pause,
  Play,
  Plus,
  Radio,
  Send,
  Smile,
  ShoppingBag,
  Sparkles,
  Square,
  Trash2,
  Video,
  X,
  Calendar,
  Clock,
  AlertTriangle,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { LayoutTemplate, Zap, ChevronDown, ChevronUp } from 'lucide-react'
import { LabsTemplateGalleryDialog } from '@/components/labs/LabsTemplateGalleryDialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { createPost, updatePost } from '@/services/posts'
import EmbedRenderer from '@/components/EmbedRenderer'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getLabsTemplates } from '@/services/labs'
import { formatBRL, SPONSORED_POST_FEE_CENTS } from '@/lib/monetization'
import { LabsTemplate, Post, PostType } from '@/types'
import ProfileAvatar from '@/components/ProfileAvatar'
import AudioPlayer from '@/components/AudioPlayer'
import CreateBundleDialog from '@/components/CreateBundleDialog'
import { cn } from '@/lib/utils'
import {
  useBestTimes,
  formatHour,
  WEEKDAY_LABELS,
  MIN_POSTS_FOR_SUGGESTION,
} from '@/hooks/useBestTimes'
import { Clock3, Lightbulb, Code2 } from 'lucide-react'
import { RichTextToolbar } from '@/components/RichTextToolbar'
import { PencilLine } from 'lucide-react'
import { fileUrl } from '@/lib/media'
import { PostAiHelpDialog } from '@/components/posts/PostAiHelpDialog'
import ScheduleSuggestionsPanel from '@/components/posts/ScheduleSuggestionsPanel'
import MentionAutocomplete, {
  type MentionAutocompleteHandle,
} from '@/components/posts/MentionAutocomplete'
import { getCaretOffset } from '@/components/posts/mentionCaret'
import type { User } from '@/types'
import AiPostPlannerDialog, {
  type AiPostPlan,
  fallbackDailySchedule,
} from '@/components/posts/AiPostPlannerDialog'

const POST_TYPES: { id: PostType; label: string; icon: typeof ImagePlus }[] = [
  { id: 'text', label: 'Texto', icon: Send },
  { id: 'article', label: 'Artigo', icon: BookOpen },
  { id: 'image', label: 'Imagem', icon: ImagePlus },
  { id: 'video', label: 'Vídeo', icon: Video },
  { id: 'gif', label: 'GIF', icon: Smile },
  { id: 'poll', label: 'Enquete', icon: BarChart3 },
  { id: 'audio', label: 'Áudio', icon: Mic },
]

const MAX_CAROUSEL_IMAGES = 5
/** Vídeo é mídia exclusiva (OU vídeo OU imagens OU embed) — combinado: 50 MB. */
const MAX_VIDEO_MB = 50
const MAX_AUDIO_MB = 25
const AUDIO_MIME = 'audio/webm'
const AUDIO_EXT = '.webm'
const AUDIO_ACCEPT =
  'audio/mpeg,audio/mp3,.mp3,audio/ogg,.ogg,audio/mp4,.m4a,audio/x-m4a,audio/wav,.wav,audio/webm,.webm'

export interface CreatePostInitialData {
  format?: string
  suggestedHashtag?: string
  suggestedText?: string
  /** Texto pronto (ex.: ideia ✨ "Usar ideia" do painel de sugestões de IA). */
  content?: string
  /** URL pública de GIF/imagem para o tipo 'gif' (ex.: imagem gerada no Labs). */
  gifUrl?: string
  type?: PostType
  isSponsored?: boolean
  sponsorName?: string
  isExclusive?: boolean
  isPaid?: boolean
  price?: string
  isScheduled?: boolean
  scheduledDateTime?: string
  /** Post existente sendo editado pelo próprio autor. */
  editPost?: Post | null
}

export default function CreatePostDialog({
  open,
  onOpenChange,
  onSuccess,
  onCreated,
  communityId,
  groupId,
  initialData,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  onCreated?: (post: Post) => void
  communityId?: string
  groupId?: string
  initialData?: CreatePostInitialData | null
}) {
  const { user } = useAuth()
  const {
    analysis: bestTimes,
    loading: loadingBestTimes,
    posts: bestTimesPosts,
  } = useBestTimes(user?.id)
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [type, setType] = useState<PostType>('text')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  // Carrossel (novo formato): até 5 imagens no campo file posts.images
  const [images, setImages] = useState<File[]>([])
  const [imagePreviews, setImagePreviews] = useState<string[]>([])
  const [existingImages, setExistingImages] = useState<string[]>([])
  const [video, setVideo] = useState<File | null>(null)
  const [videoPreview, setVideoPreview] = useState('')
  const [gifUrl, setGifUrl] = useState('')
  const [audio, setAudio] = useState<File | null>(null)
  const [audioPreview, setAudioPreview] = useState('')
  const [recording, setRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [pollOptionImages, setPollOptionImages] = useState<(File | null)[]>([null, null])
  const [pollOptionPreviews, setPollOptionPreviews] = useState<string[]>(['', ''])
  const [isExclusive, setIsExclusive] = useState(false)
  const [isPaid, setIsPaid] = useState(false)
  const [price, setPrice] = useState('')
  const [isSponsored, setIsSponsored] = useState(false)
  const [sponsorName, setSponsorName] = useState('')
  const [livePost, setLivePost] = useState(false)
  const [streamTitle, setStreamTitle] = useState('')
  const [streamUrl, setStreamUrl] = useState('')
  const [isScheduled, setIsScheduled] = useState(false)
  // Agendamento em massa: várias datas/horas — um post agendado para cada
  const [scheduledDates, setScheduledDates] = useState<string[]>([''])
  // Agendamento em massa a partir de template da galeria Labs
  const [bulkTemplateMode, setBulkTemplateMode] = useState(false)
  const [bulkTemplates, setBulkTemplates] = useState<LabsTemplate[]>([])
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [bulkTemplateId, setBulkTemplateId] = useState('')
  const [bulkCount, setBulkCount] = useState(3)
  const [loading, setLoading] = useState(false)
  const [createBundleOpen, setCreateBundleOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<Post | null>(null)
  const [aiHelpOpen, setAiHelpOpen] = useState(false)
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  // Importar embed: URL nativa / HTML colado / JSON — com prévia antes de publicar
  const [embedOpen, setEmbedOpen] = useState(false)
  const [embedTab, setEmbedTab] = useState<'url' | 'html' | 'json'>('url')
  // Snapshot do embed já publicado quando nada foi digitado nas abas: garante
  // que o submit de edição nunca envie '' e apague um embed legado/inválido.
  const [legacyEmbedSnapshot, setLegacyEmbedSnapshot] = useState('')
  const [embedUrl, setEmbedUrl] = useState('')
  const [embedHtml, setEmbedHtml] = useState('')
  const [embedJson, setEmbedJson] = useState('')
  const contentRef = useRef<HTMLTextAreaElement>(null)
  // Autocomplete de menções @: controlado pelo pai (CreatePostDialog)
  const [mentionQuery, setMentionQuery] = useState<string | null>(null)
  const [mentionAnchor, setMentionAnchor] = useState({ top: 0, left: 0 })
  const mentionTargetRef = useRef<{ start: number; end: number } | null>(null)
  const mentionRef = useRef<MentionAutocompleteHandle>(null)
  const textareaWrapRef = useRef<HTMLDivElement | null>(null)
  // Arquivos de mídia existentes que devem ser removidos ao salvar a edição
  const [existingImage, setExistingImage] = useState<string>('')
  const [existingVideo, setExistingVideo] = useState<string>('')
  // Modo rápido "publicar em 2 passos": avançadas recolhidas por padrão.
  const [quickMode, setQuickMode] = useState(true)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [templateGalleryOpen, setTemplateGalleryOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<HTMLInputElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
      imagePreviews.forEach((url) => {
        if (url) URL.revokeObjectURL(url)
      })
      if (videoPreview) URL.revokeObjectURL(videoPreview)
      if (audioPreview) URL.revokeObjectURL(audioPreview)
      stopRecording(true)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preview, videoPreview, audioPreview],
  )

  useEffect(() => {
    if (open && initialData) {
      if (initialData.format === 'video') setType('video')
      else if (initialData.format === 'audio') setType('audio')
      else if (initialData.format === 'image') setType('image')
      else if (initialData.format === 'poll' || initialData.type === 'poll') setType('poll')
      else if (initialData.type) setType(initialData.type)

      if (initialData.content) {
        // Ideia ✨ pronta (painel de sugestões de IA): texto completo no composer.
        setContent(initialData.content)
      } else if (initialData.suggestedText) {
        setContent(initialData.suggestedText)
      } else if (initialData.suggestedHashtag) {
        setContent(`#${initialData.suggestedHashtag} `)
      }
      if (initialData.gifUrl) {
        // Imagem real (ex.: gerada no Estúdio de Imagens do Labs): entra no tipo
        // 'gif', que persiste em gif_url e é renderizada pelo PostCard.
        setType('gif')
        setGifUrl(initialData.gifUrl)
      }

      if (initialData.isSponsored) {
        setIsSponsored(true)
        if (initialData.sponsorName) setSponsorName(initialData.sponsorName)
      }
      if (initialData.isExclusive) setIsExclusive(true)
      if (initialData.isPaid) setIsPaid(true)
      if (initialData.price) setPrice(initialData.price)
      if (initialData.isScheduled) {
        setIsScheduled(true)
        if (initialData.scheduledDateTime) setScheduledDates([initialData.scheduledDateTime])
      }
      if (initialData.editPost) {
        // Editando um post existente: abre com as opções avançadas expandidas.
        setQuickMode(false)
        setAdvancedOpen(true)
      } else {
        setQuickMode(true)
        setAdvancedOpen(false)
      }
      if (initialData.editPost) {
        const post = initialData.editPost
        setEditingPost(post)
        setType((post.type as PostType) || 'text')
        setContent(post.content || '')
        if (post.title) setTitle(post.title)
        if (post.is_sponsored) {
          setIsSponsored(true)
          if (post.sponsor_name) setSponsorName(post.sponsor_name)
        }
        if (post.is_exclusive) setIsExclusive(true)
        if (post.is_paid) {
          setIsPaid(true)
          if (post.price_cents) setPrice((post.price_cents / 100).toFixed(2).replace('.', ','))
        }
        if (post.gif_url) setGifUrl(post.gif_url)
        if (post.poll_question) setPollQuestion(post.poll_question)
        if (post.poll_options?.length) {
          setPollOptions(post.poll_options)
          setPollOptionPreviews(
            (post.poll_option_images || []).map((img) =>
              img ? fileUrl('posts', post.id, img) : '',
            ),
          )
        }
        if (post.stream_title) setStreamTitle(post.stream_title)
        if (post.stream_url) setStreamUrl(post.stream_url)
        if (post.image) setExistingImage(post.image)
        if (post.images?.length) setExistingImages(post.images)
        if (post.video) setExistingVideo(post.video)
        if (post.embed) {
          // Pré-carrega o embed existente: sem isso o submit de edição enviaria
          // embed vazio e apagaria o embed já publicado.
          // O embed pode chegar como string JSON (banco) ou já como objeto
          // (post hidratado) — normaliza para string antes de tratar.
          const rawEmbed = typeof post.embed === 'string' ? post.embed : JSON.stringify(post.embed)
          try {
            const parsed = JSON.parse(rawEmbed) as {
              kind?: string
              url?: string
              html?: string
              data?: unknown
            } | null
            if (parsed?.kind === 'url' && parsed.url) {
              setEmbedTab('url')
              setEmbedUrl(parsed.url)
            } else if (parsed?.kind === 'html' && parsed.html) {
              setEmbedTab('html')
              setEmbedHtml(parsed.html)
            } else if (parsed?.kind === 'json' && parsed.data) {
              setEmbedTab('json')
              setEmbedJson(JSON.stringify(parsed.data, null, 2))
            } else {
              // Embed legado sem kind conhecido: guarda o valor bruto para o
              // submit reenviá-lo em vez de apagá-lo.
              setLegacyEmbedSnapshot(rawEmbed)
            }
          } catch {
            // Embed não-JSON (string solta): idem — preserva no submit.
            setLegacyEmbedSnapshot(rawEmbed)
          }
        } else {
          setLegacyEmbedSnapshot('')
        }
        const scheduledAt = post.scheduled_at ? new Date(post.scheduled_at) : null
        if (scheduledAt && scheduledAt.getTime() > Date.now()) {
          setIsScheduled(true)
          setScheduledDates([toLocalInput(scheduledAt)])
        }
      }
    }
  }, [open, initialData])

  const reset = () => {
    setTitle('')
    setContent('')
    setImage(null)
    setPreview('')
    imagePreviews.forEach((url) => {
      if (url) URL.revokeObjectURL(url)
    })
    setImages([])
    setImagePreviews([])
    setExistingImages([])
    setVideo(null)
    setVideoPreview('')
    setGifUrl('')
    setAudio(null)
    setAudioPreview('')
    setRecording(false)
    setRecSeconds(0)
    pollOptionPreviews.forEach((url) => {
      if (url) URL.revokeObjectURL(url)
    })
    setPollQuestion('')
    setPollOptions(['', ''])
    setPollOptionImages([null, null])
    setPollOptionPreviews(['', ''])
    setIsExclusive(false)
    setIsPaid(false)
    setPrice('')
    setIsSponsored(false)
    setSponsorName('')
    setLivePost(false)
    setStreamTitle('')
    setStreamUrl('')
    setIsScheduled(false)
    setScheduledDates([''])
    setEditingPost(null)
    setExistingImage('')
    setExistingVideo('')
    // Volta ao modo rápido "publicar em 2 passos" para a próxima criação.
    setQuickMode(true)
    setAdvancedOpen(false)
    setTemplateGalleryOpen(false)
    setEmbedOpen(false)
    setEmbedTab('url')
    setEmbedUrl('')
    setEmbedHtml('')
    setEmbedJson('')
    setLegacyEmbedSnapshot('')
  }

  /** Monta o objeto de embed a partir das abas preenchidas (ou null se vazio/inválido). */
  const buildEmbedValue = (): string | null => {
    if (embedTab === 'url' && embedUrl.trim()) {
      return JSON.stringify({ kind: 'url', url: embedUrl.trim() })
    }
    if (embedTab === 'html' && embedHtml.trim()) {
      return JSON.stringify({ kind: 'html', html: embedHtml })
    }
    if (embedTab === 'json' && embedJson.trim()) {
      try {
        return JSON.stringify({ kind: 'json', data: JSON.parse(embedJson) })
      } catch {
        return null
      }
    }
    return null
  }

  const embedValue = buildEmbedValue() ?? legacyEmbedSnapshot
  const embedJsonInvalid = embedTab === 'json' && embedJson.trim() !== '' && !embedValue
  const embedPreviewValue =
    embedTab === 'url' && embedUrl.trim()
      ? embedUrl.trim()
      : embedTab === 'html' && embedHtml.trim()
        ? embedHtml
        : embedTab === 'json' && embedJson.trim()
          ? embedJson
          : ''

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

  /** Carrossel: aceita até 5 imagens de uma vez (ou soma às já escolhidas). */
  const selectImages = (files?: FileList | null) => {
    if (!files?.length) return
    const incoming = Array.from(files).slice(0, MAX_CAROUSEL_IMAGES)
    const accepted: File[] = []
    for (const file of incoming) {
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: 'Imagem muito grande',
          description: `“${file.name}” passa de 10 MB e foi ignorada.`,
          variant: 'destructive',
        })
        continue
      }
      accepted.push(file)
    }
    if (!accepted.length) return
    const room = MAX_CAROUSEL_IMAGES - images.length
    if (room <= 0) {
      toast({
        title: 'Limite do carrossel',
        description: `Máximo de ${MAX_CAROUSEL_IMAGES} imagens por publicação.`,
      })
      return
    }
    const add = accepted.slice(0, room)
    if (add.length < accepted.length) {
      toast({
        title: 'Limite do carrossel',
        description: `Somente as ${room} primeiras entraram — máximo de ${MAX_CAROUSEL_IMAGES} imagens.`,
      })
    }
    setImages((prev) => [...prev, ...add])
    setImagePreviews((prev) => [...prev, ...add.map((f) => URL.createObjectURL(f))])
  }

  const removeCarouselImage = (index: number) => {
    setImagePreviews((prev) => {
      if (prev[index]) URL.revokeObjectURL(prev[index])
      return prev.filter((_, i) => i !== index)
    })
    setImages((prev) => prev.filter((_, i) => i !== index))
    setExistingImages((prev) => prev.filter((_, i) => i !== index))
  }

  const selectVideo = (file?: File) => {
    if (!file) return
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      toast({
        title: 'Vídeo muito grande',
        description: `Use um vídeo de até ${MAX_VIDEO_MB} MB.`,
        variant: 'destructive',
      })
      return
    }
    if (videoPreview) URL.revokeObjectURL(videoPreview)
    setVideo(file)
    setVideoPreview(URL.createObjectURL(file))
  }

  /**
   * Mídia exclusiva: OU vídeo OU imagens OU embed — nunca combinados.
   * Retorna o motivo do conflito (ou null). Mostrado como aviso inline e
   * usado para bloquear o submit enquanto a combinação inválida existir.
   */
  const mediaConflict: () => string | null = () => {
    const hasImages = Boolean(image || images.length || existingImages.length)
    const hasVideo = Boolean(video || existingVideo)
    const hasEmbed = Boolean(embedValue)
    if (hasVideo && hasImages)
      return 'Vídeo não combina com imagens — escolha UMA mídia: OU vídeo OU imagens.'
    if (hasVideo && hasEmbed)
      return 'Vídeo não combina com embed — escolha UMA mídia: OU vídeo OU embed.'
    if (hasImages && hasEmbed)
      return 'Imagens não combinam com embed — escolha UMA mídia: OU imagens OU embed.'
    return null
  }
  const mediaConflictMessage = mediaConflict()

  const selectAudio = (file?: File) => {
    if (!file) return
    if (file.size > MAX_AUDIO_MB * 1024 * 1024) {
      toast({
        title: 'Áudio muito grande',
        description: `Use um áudio de até ${MAX_AUDIO_MB} MB.`,
        variant: 'destructive',
      })
      return
    }
    stopRecording(true)
    if (audioPreview) URL.revokeObjectURL(audioPreview)
    setAudio(file)
    setAudioPreview(URL.createObjectURL(file))
  }

  /** Grava áudio pelo microfone (MediaRecorder); grava em webm, aceito pelo backend. */
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: AUDIO_MIME })
        streamRef.current?.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        if (blob.size > 0)
          selectAudio(new File([blob], `gravacao${AUDIO_EXT}`, { type: AUDIO_MIME }))
      }
      recorder.start()
      setRecording(true)
      setRecSeconds(0)
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000)
    } catch {
      toast({
        title: 'Não foi possível acessar o microfone',
        description: 'Verifique a permissão do navegador ou anexe um arquivo de áudio.',
        variant: 'destructive',
      })
    }
  }

  const stopRecording = (discard?: boolean) => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      if (discard) {
        recorder.onstop = null
        recorder.stop()
        streamRef.current?.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      } else {
        recorder.stop()
      }
    }
    recorderRef.current = null
    setRecording(false)
  }

  // ===== Autocomplete de menções @ =====

  /** Detecta "@parcial" terminando na posição do cursor (ou null). */
  const detectMention = (text: string, caret: number): string | null => {
    const before = text.slice(0, caret)
    const match = before.match(/(^|\s)@([^\s@]*)$/)
    return match ? match[2] : null
  }

  /** Recalcula estado do autocomplete a partir do texto e do cursor. */
  const updateMentionState = () => {
    const textarea = contentRef.current
    if (!textarea) return
    const caret = textarea.selectionStart ?? textarea.value.length
    const partial = detectMention(textarea.value, caret)
    if (partial === null) {
      setMentionQuery(null)
      mentionTargetRef.current = null
      return
    }
    const rect = getCaretOffset(textarea, caret)
    // popover abaixo da linha do cursor, com margem; no mobile (largura
    // pequena) cai para a âncora horizontal do início para não vazar
    const isCompact = textarea.clientWidth < 420
    setMentionAnchor({
      top: rect.top + 24,
      left: isCompact ? 8 : Math.min(rect.left, Math.max(0, textarea.clientWidth - 240)),
    })
    mentionTargetRef.current = { start: caret - partial.length - 1, end: caret }
    setMentionQuery(partial)
  }

  const closeMention = useCallback(() => {
    setMentionQuery(null)
    mentionTargetRef.current = null
  }, [])

  /** Substitui o "@parcial" em edição pelo @handle do usuário escolhido. */
  const insertMention = (user: User) => {
    const textarea = contentRef.current
    const target = mentionTargetRef.current
    if (!textarea || !target) {
      closeMention()
      return
    }
    const { value } = textarea
    const handle = user.username || user.name || 'usuario'
    const next = value.slice(0, target.start) + '@' + handle + ' ' + value.slice(target.end)
    const caret = target.start + handle.length + 2
    setContent(next)
    closeMention()
    // Reposiciona o cursor depois do re-render do textarea controlado
    requestAnimationFrame(() => {
      if (contentRef.current) {
        contentRef.current.focus()
        contentRef.current.setSelectionRange(caret, caret)
      }
    })
  }

  /** Teclas do textarea delegadas ao popover quando aberto (↑/↓/Enter/Escape). */
  const handleContentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery === null) return
    const handled = mentionRef.current?.handleArrowKey(e)
    if (handled) {
      e.stopPropagation()
    }
  }

  const setOption = (index: number, value: string) => {
    setPollOptions((prev) => prev.map((option, i) => (i === index ? value : option)))
  }

  const setOptionImage = (index: number, file: File | null) => {
    setPollOptionImages((prev) => {
      const next = [...prev]
      next[index] = file
      return next
    })
    setPollOptionPreviews((prev) => {
      const next = [...prev]
      if (next[index]) URL.revokeObjectURL(next[index])
      next[index] = file ? URL.createObjectURL(file) : ''
      return next
    })
  }

  const addOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions((prev) => [...prev, ''])
      setPollOptionImages((prev) => [...prev, null])
      setPollOptionPreviews((prev) => [...prev, ''])
    }
  }

  const removeOption = (index: number) => {
    if (pollOptionPreviews[index]) URL.revokeObjectURL(pollOptionPreviews[index])
    setPollOptions((prev) => prev.filter((_, i) => i !== index))
    setPollOptionImages((prev) => prev.filter((_, i) => i !== index))
    setPollOptionPreviews((prev) => prev.filter((_, i) => i !== index))
  }

  const toggleBulkTemplateMode = async () => {
    const next = !bulkTemplateMode
    setBulkTemplateMode(next)
    if (next && bulkTemplates.length === 0) {
      setLoadingTemplates(true)
      try {
        setBulkTemplates(await getLabsTemplates({ limit: 20 }))
      } catch {
        setBulkTemplates([])
      } finally {
        setLoadingTemplates(false)
      }
    }
  }

  /**
   * Aplica uma sugestão do painel "Sugestões para agendar": preenche o texto
   * com o conteúdo do template e, quando há horário real do histórico, ativa
   * o agendamento na próxima ocorrência daquele dia/hora.
   */
  const applySuggestion = (template: LabsTemplate, dateLocalInput: string | null) => {
    const text = (
      template.prompt_template?.trim() ||
      template.description?.trim() ||
      template.title ||
      ''
    ).trim()
    if (type === 'article') {
      if (!title.trim()) setTitle(template.title || '')
      setContent(text)
    } else {
      setType('text')
      setContent(text)
    }
    if (dateLocalInput) {
      setIsScheduled(true)
      setScheduledDates([dateLocalInput])
      toast({
        title: 'Sugestão aplicada',
        description: `Texto do template preenchido e agendamento marcado (${dateLocalInput.replace('T', ' às ')}). Revise antes de publicar.`,
      })
    } else {
      toast({
        title: 'Template aplicado',
        description: 'Texto preenchido. Sem histórico suficiente, o horário fica a seu critério.',
      })
    }
  }

  const applyBulkTemplate = (templateId: string) => {
    setBulkTemplateId(templateId)
    const template = bulkTemplates.find((t) => t.id === templateId)
    if (!template) return
    const text = (
      template.prompt_template?.trim() ||
      template.description?.trim() ||
      template.title ||
      ''
    ).trim()
    if (!text) return
    if (type === 'article') {
      if (!title.trim()) setTitle(template.title || '')
      setContent(text)
    } else {
      setType('text')
      setContent(text)
    }
  }

  /** Converte Date para o formato de input datetime-local (local). */
  const toLocalInput = (date: Date): string =>
    new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

  /** Próxima ocorrência futura de um dia da semana + hora. */
  const nextOccurrenceOf = (dayOfWeek: number, hour: number, from: Date): Date => {
    const d = new Date(from)
    d.setHours(hour, 0, 0, 0)
    let diff = (dayOfWeek - d.getDay() + 7) % 7
    if (diff === 0 && d.getTime() <= Date.now()) diff = 7
    d.setDate(d.getDate() + diff)
    return d
  }

  /**
   * Preenche scheduledDates com N datas: quando o histórico é suficiente,
   * distribui nos melhores horários reais (slots de useBestTimes); caso
   * contrário (aviso honesto, sem número inventado), distribui em dias
   * consecutivos no mesmo horário já escolhido.
   */
  const distributeBulkBestTimes = () => {
    const count = Math.max(1, Math.min(30, Math.floor(bulkCount) || 1))
    setIsScheduled(true)
    const baseStr = scheduledDates.find((d) => d && !Number.isNaN(new Date(d).getTime()))

    const slots: { dayOfWeek: number; hour: number }[] = []
    if (bestTimes && bestTimes.hasEnoughHistory) {
      slots.push(...bestTimes.bestSlots.map((s) => ({ dayOfWeek: s.dayOfWeek, hour: s.hour })))
      if (bestTimes.bestDay && bestTimes.bestHour) {
        slots.push({
          dayOfWeek: bestTimes.bestDay.dayOfWeek,
          hour: bestTimes.bestHour.hour,
        })
      }
    }

    if (slots.length > 0) {
      const anchor = baseStr ? new Date(baseStr) : new Date()
      const dates: string[] = []
      for (let i = 0; i < count; i++) {
        const slot = slots[i % slots.length]
        const searchFrom = new Date(anchor.getTime() + i * 60 * 60 * 1000)
        dates.push(toLocalInput(nextOccurrenceOf(slot.dayOfWeek, slot.hour, searchFrom)))
      }
      setScheduledDates(dates)
      return
    }

    // Sem sugestão disponível: dias consecutivos no mesmo horário escolhido.
    const base = baseStr ? new Date(baseStr) : new Date(Date.now() + 60 * 60 * 1000)
    const dates: string[] = []
    for (let i = 0; i < count; i++) {
      const d = new Date(base)
      d.setDate(d.getDate() + i)
      dates.push(toLocalInput(d))
    }
    setScheduledDates(dates)
  }

  /**
   * Recurso "Planejar com IA": aplica o plano da IA no agendamento em massa.
   * Preenche scheduledDates (um post por data/hora do plano) e ativa o modo
   * agendado. Os textos ficam no próprio diálogo (prévia); aqui só as datas.
   */
  const applyAiPlan = (plan: AiPostPlan) => {
    setIsScheduled(true)
    const dates = plan.posts.map((p) => `${p.date}T${p.time}`)
    // Histórico insuficiente: fallback honesto em dias consecutivos, mantendo
    // as horas do plano (sem número inventado de "melhor horário").
    const withTimes =
      bestTimes?.hasEnoughHistory || dates.every((d) => !Number.isNaN(new Date(d).getTime()))
        ? dates
        : fallbackDailySchedule(plan.posts.length).map(
            (s, i) => `${s.date}T${plan.posts[i]?.time || s.time}`,
          )
    setScheduledDates(withTimes)
    setBulkCount(Math.max(1, plan.posts.length))
    toast({
      title: 'Plano da IA aplicado',
      description: `${plan.posts.length} ${plan.posts.length === 1 ? 'data adicionada' : 'datas adicionadas'} ao agendamento em massa. Revise e publique.`,
    })
  }

  const canPublish = () => {
    if (type === 'article') return Boolean(title.trim() && content.trim())
    if (type === 'image')
      return Boolean(content.trim() || image || images.length || existingImages.length)
    if (type === 'video') return Boolean(content.trim() || video)
    if (type === 'gif') return Boolean(content.trim() || gifUrl.trim())
    if (type === 'poll') {
      const filled = pollOptions.filter((option) => option.trim())
      return Boolean(pollQuestion.trim()) && filled.length >= 2
    }
    if (type === 'audio') return Boolean(content.trim() || audio)
    return Boolean(content.trim())
  }

  const submit = async () => {
    if (!user) {
      onOpenChange(false)
      openAuth('login')
      return
    }
    if (isPaid && !parseFloat(price.replace(',', '.'))) {
      toast({
        title: 'Informe o preço do post pago',
        variant: 'destructive',
      })
      return
    }
    if (isScheduled) {
      const dates = scheduledDates.map((d) => d.trim()).filter(Boolean)
      if (!dates.length) {
        toast({
          title: 'Informe data e hora do agendamento',
          description: 'Selecione pelo menos uma data futura para este post.',
          variant: 'destructive',
        })
        return
      }
      for (const date of dates) {
        const scheduledMs = new Date(date).getTime()
        if (isNaN(scheduledMs) || scheduledMs <= Date.now()) {
          toast({
            title: 'Data de agendamento inválida',
            description: 'Todas as datas e horas do agendamento devem ser futuras.',
            variant: 'destructive',
          })
          return
        }
      }
    }
    if (mediaConflictMessage) {
      toast({
        title: 'Escolha apenas UMA mídia',
        description: mediaConflictMessage,
        variant: 'destructive',
      })
      return
    }
    if (!canPublish()) {
      toast({
        title:
          type === 'article'
            ? 'Defina o título e o corpo do artigo'
            : type === 'poll'
              ? 'Defina a pergunta e pelo menos 2 opções'
              : type === 'audio'
                ? 'Grave ou anexe um áudio'
                : 'Escreva algo ou anexe uma mídia',
      })
      return
    }
    if (editingPost) {
      // Modo edição: atualiza o post existente (texto, mídia, reagendamento)
      setLoading(true)
      try {
        const scheduledAt = isScheduled
          ? new Date(scheduledDates.find(Boolean) || '').toISOString()
          : ''
        const updated = await updatePost(editingPost.id, {
          content: content.trim(),
          title: type === 'article' ? title.trim() : '',
          image: image ?? null,
          removeImage: !image && !existingImage,
          video: video ?? null,
          removeVideo: !video && !existingVideo,
          gifUrl: type === 'gif' ? gifUrl.trim() : '',
          pollQuestion: type === 'poll' ? pollQuestion.trim() : '',
          pollOptions: type === 'poll' ? pollOptions.map((o) => o.trim()).filter(Boolean) : [],
          scheduledAt: isScheduled ? scheduledAt : null,
          isExclusive,
          isPaid,
          priceCents: isPaid ? Math.round(parseFloat(price.replace(',', '.')) * 100) || 0 : 0,
          isSponsored,
          sponsorName: isSponsored ? sponsorName.trim() : '',
          embed: embedValue ?? '',
          images: images.length ? images : undefined,
          removeImages: images.length === 0 && existingImages.length === 0,
        })
        onCreated?.({ ...updated, expand: { ...updated.expand, author: user } })
        onSuccess?.()
        reset()
        onOpenChange(false)
        toast({
          title: 'Publicação atualizada!',
          description: isScheduled
            ? 'Post re-agendado com a nova data e o novo texto.'
            : 'As alterações já estão visíveis no feed, com o rótulo "editado".',
        })
      } catch (error) {
        toast({
          title: 'Não foi possível salvar a edição',
          description: error instanceof Error ? error.message : 'Tente novamente.',
          variant: 'destructive',
        })
      } finally {
        setLoading(false)
      }
      return
    }
    setLoading(true)
    try {
      const priceCentsComputed = isPaid
        ? Math.round(parseFloat(price.replace(',', '.')) * 100) || 0
        : 0
      const dates = isScheduled
        ? Array.from(new Set(scheduledDates.map((d) => d.trim()).filter(Boolean)))
        : ['']
      const createdPosts: Post[] = []
      for (const date of dates) {
        const post = await createPost({
          title: type === 'article' ? title.trim() : undefined,
          content: content.trim(),
          image,
          video,
          gifUrl: type === 'gif' ? gifUrl.trim() : '',
          pollQuestion: type === 'poll' ? pollQuestion.trim() : '',
          pollOptions: type === 'poll' ? pollOptions.map((o) => o.trim()).filter(Boolean) : [],
          pollOptionImages: type === 'poll' ? pollOptionImages : [],
          audio: type === 'audio' ? audio : null,
          images: type === 'image' ? images : undefined,
          embed: embedValue ?? '',
          isExclusive,
          isPaid,
          priceCents: isPaid ? Math.round(parseFloat(price.replace(',', '.')) * 100) || 0 : 0,
          isSponsored,
          sponsorName: isSponsored ? sponsorName.trim() || undefined : undefined,
          sponsorFeeCents: isSponsored ? SPONSORED_POST_FEE_CENTS : undefined,
          community: communityId,
          group: groupId,
          is_live_post: livePost,
          stream_title: streamTitle,
          stream_url: streamUrl,
          stream_platform: livePost ? 'Externo' : '',
          scheduledAt: isScheduled ? new Date(date).toISOString() : null,
        })
        createdPosts.push({ ...post, expand: { ...post.expand, author: user } })
      }
      createdPosts.forEach((createdPost) => onCreated?.(createdPost))
      onSuccess?.()
      reset()
      onOpenChange(false)
      toast({
        title:
          isScheduled && dates.length > 1
            ? `${dates.length} publicações agendadas!`
            : isScheduled
              ? 'Publicação agendada!'
              : 'Publicação criada!',
        description: isScheduled
          ? dates.length > 1
            ? 'Um post foi criado para cada data — confira na aba Agendados do seu perfil.'
            : `Agendado para ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(dates[0]))}. Visível apenas para você até a hora marcada.`
          : isExclusive
            ? 'Ela está visível apenas para assinantes.'
            : isPaid
              ? `Post pago — desbloqueável por ${formatBRL(priceCentsComputed)}.`
              : 'Ela já está visível no feed.',
      })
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
      <DialogContent className="inset-x-0 bottom-0 top-auto h-[94dvh] max-h-[94dvh] w-full max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-t-3xl rounded-b-none border-0 p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:inset-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[90vh] sm:max-w-[600px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:p-6 sm:pb-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-black">
            {editingPost ? 'Editar publicação' : 'Nova publicação'}
          </DialogTitle>
          <DialogDescription>
            {editingPost
              ? 'Ajuste o texto, a mídia ou o agendamento — as alterações substituem o post original.'
              : 'Compartilhe algo com toda a comunidade Ctlabs.'}
          </DialogDescription>
        </DialogHeader>

        {/* Atalhos visuais no topo: template da galeria + planejador IA (acessíveis sem rolagem) */}
        {!editingPost && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-violet-100 bg-violet-50/60 px-3 py-2">
            <span className="flex items-center gap-1 text-[11px] font-bold text-violet-800">
              <Zap className="h-3.5 w-3.5" />
              Modo rápido · 2 passos
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAiHelpOpen(true)}
              className="h-7 gap-1.5 rounded-full border-violet-200 bg-white text-xs font-bold text-violet-700 hover:border-violet-400 hover:text-violet-800"
              aria-label="Gerar o texto do post com IA"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Gerar texto com IA
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTemplateGalleryOpen(true)}
              className="h-7 gap-1.5 rounded-full border-violet-200 bg-white text-xs font-bold text-violet-700 hover:border-violet-400 hover:text-violet-800"
              aria-label="Escolher template da galeria Labs"
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
              Usar template
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAiPlannerOpen(true)}
              className="h-7 gap-1.5 rounded-full border-violet-200 bg-white text-xs font-bold text-violet-700 hover:border-violet-400 hover:text-violet-800"
              aria-label="Planejar série de posts com IA"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden />
              Planejar com IA
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuickMode(false)
                setAdvancedOpen(true)
              }}
              className="h-7 gap-1.5 rounded-full text-xs font-bold text-violet-600 hover:bg-violet-100"
              aria-label="Mostrar todas as opções (modo completo)"
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              Todas as opções
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pb-1 pt-1">
          {POST_TYPES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setType(item.id)}
              className={cn(
                'flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition',
                type === item.id
                  ? 'border-[#4d0cff] bg-[#4d0cff] text-white'
                  : 'border-zinc-200 text-zinc-600 hover:border-[#4d0cff]/40 hover:text-[#4d0cff]',
              )}
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        {type === 'article' && (
          <div className="space-y-2 rounded-2xl border border-violet-100 bg-violet-50/40 p-3.5">
            <div className="flex items-center gap-2 text-xs font-black text-[#4d0cff]">
              <BookOpen className="h-4 w-4" />
              Título do Artigo
            </div>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Como estruturar uma comunidade de alto engajamento"
              className="border-zinc-200 bg-white font-black text-base"
              maxLength={150}
            />
          </div>
        )}

        {editingPost && (
          <div
            className={cn(
              'flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold',
              editingPost.expand?.author?.id && editingPost.expand.author.id !== user?.id
                ? 'border-violet-300 bg-violet-50 text-violet-800'
                : 'border-amber-200 bg-amber-50 text-amber-800',
            )}
          >
            <PencilLine className="h-3.5 w-3.5" />
            {editingPost.expand?.author?.id && editingPost.expand.author.id !== user?.id
              ? 'Editando como admin master — conteúdo de outro usuário.'
              : editingPost.scheduled_at && new Date(editingPost.scheduled_at) > new Date()
                ? 'Editando post agendado — ajuste o texto e salve para re-agendar.'
                : 'Editando sua publicação — as alterações substituem o post original.'}
          </div>
        )}
        <div
          ref={textareaWrapRef}
          className="relative flex flex-col-reverse gap-2 sm:flex-row sm:gap-3"
        >
          <ProfileAvatar user={user} size="md" />
          <div className="relative min-w-0 flex-1">
            <MentionAutocomplete
              ref={mentionRef}
              query={mentionQuery}
              anchor={mentionAnchor}
              currentUserId={user?.id}
              onSelect={insertMention}
              onClose={closeMention}
            />
            <Textarea
              ref={contentRef}
              autoFocus
              value={content}
              onChange={(e) => {
                setContent(e.target.value)
                // Recalcula no tick seguinte, após o valor chegar ao DOM
                requestAnimationFrame(updateMentionState)
              }}
              onKeyUp={(e) => {
                if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) updateMentionState()
              }}
              onClick={updateMentionState}
              onBlur={() => setTimeout(closeMention, 120)}
              onKeyDown={handleContentKeyDown}
              placeholder={
                type === 'article'
                  ? 'Escreva o corpo completo do seu artigo aqui. Pode ser um texto longo e detalhado...'
                  : type === 'poll'
                    ? 'Escreva um comentário sobre a enquete (opcional)'
                    : type === 'audio'
                      ? 'Escreva um comentário sobre o áudio (opcional)'
                      : 'O que está acontecendo?'
              }
              className={cn(
                'resize-none border-0 px-1 text-base shadow-none focus-visible:ring-0',
                type === 'article' ? 'min-h-[220px]' : 'min-h-[100px]',
              )}
              maxLength={type === 'article' ? 10000 : 2000}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <RichTextToolbar value={content} onChange={setContent} textareaRef={contentRef} />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAiPlannerOpen(true)}
              className="h-8 gap-1.5 rounded-full text-xs font-bold text-violet-700 hover:border-violet-400 hover:text-violet-800"
              aria-label="Planejar série de posts com IA"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden />
              Planejar com IA
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSuggestionsOpen((v) => !v)}
              className="h-8 gap-1.5 rounded-full text-xs font-bold text-violet-700 hover:border-violet-400 hover:text-violet-800"
              aria-label="Ver sugestões de posts e horários para agendar"
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden />
              Sugestões para agendar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAiHelpOpen(true)}
              className="h-8 gap-1.5 rounded-full text-xs font-bold text-violet-700 hover:border-violet-400 hover:text-violet-800"
              aria-label="Pedir ajuda à IA para escrever o post"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Pedir ajuda à IA
            </Button>
          </div>
        </div>
        {suggestionsOpen && <ScheduleSuggestionsPanel userId={user?.id} onUse={applySuggestion} />}

        {/* Importar embed: URL nativa / HTML colado / JSON — com prévia antes de publicar */}
        <Collapsible open={embedOpen} onOpenChange={setEmbedOpen}>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-700 transition hover:border-violet-300 hover:text-violet-700"
              aria-expanded={embedOpen}
            >
              <span className="flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5" />
                Importar embed (URL, HTML ou JSON)
              </span>
              {embedOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3">
            <div className="space-y-3 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
              <Tabs value={embedTab} onValueChange={(v) => setEmbedTab(v as typeof embedTab)}>
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="url">URL nativa</TabsTrigger>
                  <TabsTrigger value="html">HTML</TabsTrigger>
                  <TabsTrigger value="json">JSON</TabsTrigger>
                </TabsList>
              </Tabs>

              {embedTab === 'url' && (
                <div className="space-y-1.5">
                  <Input
                    value={embedUrl}
                    onChange={(e) => setEmbedUrl(e.target.value)}
                    placeholder="Cole o link (YouTube, Vimeo, TikTok, Instagram, X ou Spotify)"
                    inputMode="url"
                    aria-label="URL do embed"
                  />
                  <p className="text-[11px] text-zinc-500">
                    Serviços suportados viram player nativo; outros viram link clicável.
                  </p>
                </div>
              )}

              {embedTab === 'html' && (
                <div className="space-y-1.5">
                  <Textarea
                    value={embedHtml}
                    onChange={(e) => setEmbedHtml(e.target.value)}
                    placeholder="Cole o código de incorporação (ex.: oEmbed de iframe do YouTube)"
                    className="min-h-[90px] resize-none font-mono text-xs"
                    aria-label="Código HTML do embed"
                  />
                  <p className="text-[11px] text-zinc-500">
                    O HTML é sanitizado antes de salvar: scripts, eventos e estilos são removidos;
                    iframes recebem sandbox.
                  </p>
                </div>
              )}

              {embedTab === 'json' && (
                <div className="space-y-1.5">
                  <Textarea
                    value={embedJson}
                    onChange={(e) => setEmbedJson(e.target.value)}
                    placeholder='Cole o JSON (ex.: {"title": "…", "items": [1, 2, 3]})'
                    className={cn(
                      'min-h-[90px] resize-none font-mono text-xs',
                      embedJsonInvalid && 'border-red-400 focus-visible:ring-red-400',
                    )}
                    aria-label="Dados JSON do embed"
                  />
                  {embedJsonInvalid && (
                    <p className="text-[11px] font-semibold text-red-500">
                      JSON inválido — verifique as chaves, aspas e vírgulas.
                    </p>
                  )}
                </div>
              )}

              {embedPreviewValue && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-zinc-500">Prévia</p>
                  <EmbedRenderer embed={embedPreviewValue} />
                </div>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Mídia exclusiva: OU vídeo OU imagens OU embed — aviso inline + submit bloqueado */}
        {mediaConflictMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{mediaConflictMessage}</span>
          </div>
        )}

        {type === 'image' && (preview || imagePreviews.length > 0) && (
          <div className="relative overflow-hidden rounded-2xl border">
            <img
              src={imagePreviews[0] || preview}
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

        {/* Carrossel (novo formato): miniaturas com remover por imagem, até 5 */}
        {type === 'image' && (imagePreviews.length > 0 || existingImages.length > 0) && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-zinc-500">
              Carrossel — {imagePreviews.length + existingImages.length} de {MAX_CAROUSEL_IMAGES}{' '}
              imagens
            </p>
            <div className="flex flex-wrap gap-2">
              {existingImages.map((name, index) => (
                <div
                  key={`existing-${name}`}
                  className="relative h-20 w-20 overflow-hidden rounded-xl border"
                >
                  <img
                    src={fileUrl('posts', editingPost?.id || '', name)}
                    alt={`Imagem ${index + 1} já publicada`}
                    className="h-full w-full object-cover"
                    width={80}
                    height={80}
                  />
                  <button
                    type="button"
                    onClick={() => removeCarouselImage(index)}
                    aria-label={`Remover imagem ${index + 1} do carrossel`}
                    className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white transition hover:bg-black"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {imagePreviews.map((url, index) => (
                <div
                  key={`new-${index}`}
                  className="relative h-20 w-20 overflow-hidden rounded-xl border"
                >
                  <img
                    src={url}
                    alt={`Nova imagem ${existingImages.length + index + 1}`}
                    className="h-full w-full object-cover"
                    width={80}
                    height={80}
                  />
                  <button
                    type="button"
                    onClick={() => removeCarouselImage(existingImages.length + index)}
                    aria-label={`Remover imagem ${existingImages.length + index + 1} do carrossel`}
                    className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white transition hover:bg-black"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {imagePreviews.length + existingImages.length < MAX_CAROUSEL_IMAGES && (
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  aria-label="Adicionar mais imagens ao carrossel"
                  className="grid h-20 w-20 place-items-center rounded-xl border-2 border-dashed border-violet-300 text-violet-500 transition hover:border-[#4d0cff] hover:bg-violet-50"
                >
                  <Plus className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        )}

        {type === 'video' && (
          <div className="space-y-2">
            {videoPreview ? (
              <div className="relative overflow-hidden rounded-2xl border bg-black">
                <video src={videoPreview} controls className="max-h-[360px] w-full bg-black" />
                <button
                  onClick={() => {
                    setVideo(null)
                    setVideoPreview('')
                  }}
                  className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/70 text-white transition hover:bg-black"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  const file = e.dataTransfer.files?.[0]
                  if (file && file.type.startsWith('video/')) {
                    selectVideo(file)
                  } else {
                    toast({
                      title: 'Arquivo inválido',
                      description: 'Arraste um arquivo de vídeo válido (MP4, WebM ou QuickTime).',
                      variant: 'destructive',
                    })
                  }
                }}
                onClick={() => videoRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50/50 p-8 text-center transition hover:border-[#ff2449]/50 hover:bg-rose-50/20"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-[#ff2449]">
                  <Video className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-800">
                    Clique para selecionar ou arraste o vídeo aqui
                  </p>
                  <p className="text-xs text-zinc-500">
                    Formatos suportados: MP4, WebM ou MOV (limite de até {MAX_VIDEO_MB} MB)
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {type === 'audio' && (
          <div className="space-y-3 rounded-2xl border border-violet-100 bg-violet-50/50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-[#4d0cff]">
              <Mic className="h-4 w-4" />
              Áudio da publicação
            </p>
            {audioPreview ? (
              <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3">
                <AudioPlayer src={audioPreview} />
                <span className="truncate text-xs font-bold text-zinc-600">
                  {audio ? audio.name : 'gravação.webm'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAudio(null)
                    setAudioPreview('')
                  }}
                  className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {recording ? (
                  <>
                    <button
                      type="button"
                      onClick={() => stopRecording()}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-2.5 text-sm font-black text-white transition hover:bg-red-600"
                    >
                      <Square className="h-4 w-4" />
                      Parar ({Math.floor(recSeconds / 60)}:
                      {String(recSeconds % 60).padStart(2, '0')})
                    </button>
                    <button
                      type="button"
                      onClick={() => stopRecording(true)}
                      title="Descartar gravação"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-zinc-200 bg-white text-zinc-500 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={startRecording}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-[#4d0cff]/40 bg-white py-2.5 text-sm font-black text-[#4d0cff] transition hover:bg-violet-50"
                    >
                      <Mic className="h-4 w-4" />
                      Gravar áudio
                    </button>
                    <button
                      type="button"
                      onClick={() => audioRef.current?.click()}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-white py-2.5 text-sm font-semibold text-zinc-500 transition hover:border-[#4d0cff]/40 hover:text-[#4d0cff]"
                    >
                      <ImagePlus className="h-4 w-4" />
                      Anexar arquivo
                    </button>
                  </>
                )}
              </div>
            )}
            <p className="text-[11px] text-zinc-500">
              MP3, OGG, M4A ou WAV — até {MAX_AUDIO_MB} MB. Gravações usam o microfone do
              dispositivo.
            </p>
          </div>
        )}

        {type === 'gif' && (
          <div className="space-y-2 rounded-2xl border border-violet-100 bg-violet-50/50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-[#4d0cff]">
              <Smile className="h-4 w-4" />
              Colar URL do GIF
            </p>
            <Input
              type="url"
              value={gifUrl}
              onChange={(e) => setGifUrl(e.target.value)}
              placeholder="https://media.tenor.com/... ou https://media.giphy.com/..."
            />
            {gifUrl.trim() && (
              <img
                src={gifUrl.trim()}
                alt="Prévia do GIF"
                className="max-h-[280px] w-full rounded-xl border bg-white object-cover"
                onError={(e) => {
                  ;(e.target as HTMLImageElement).style.display = 'none'
                }}
              />
            )}
          </div>
        )}

        {type === 'poll' && (
          <div className="space-y-2 rounded-2xl border border-violet-100 bg-violet-50/50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-[#4d0cff]">
              <BarChart3 className="h-4 w-4" />
              Enquete
            </p>
            <Input
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="Pergunta da enquete"
              maxLength={300}
            />
            {pollOptions.map((option, index) => (
              <div
                key={index}
                className="space-y-1.5 rounded-xl border border-violet-100 bg-white/70 p-2.5"
              >
                <div className="flex items-center gap-2">
                  <Input
                    value={option}
                    onChange={(e) => setOption(index, e.target.value)}
                    placeholder={`Opção ${index + 1}`}
                    maxLength={80}
                    className="bg-white"
                  />
                  <label
                    title="Adicionar imagem a esta opção"
                    className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-dashed border-violet-200 text-violet-500 hover:border-[#4d0cff] hover:bg-violet-50"
                  >
                    <ImagePlus className="h-4 w-4" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) setOptionImage(index, file)
                      }}
                    />
                  </label>
                  {pollOptions.length > 2 && index >= 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(index)}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-white hover:text-red-500"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {pollOptionPreviews[index] && (
                  <div className="relative inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50/50 p-1 pr-3 text-xs text-zinc-600">
                    <img
                      src={pollOptionPreviews[index]}
                      alt=""
                      className="h-10 w-10 rounded object-cover"
                    />
                    <span className="truncate text-[11px] font-medium">Imagem anexada</span>
                    <button
                      type="button"
                      onClick={() => setOptionImage(index, null)}
                      className="ml-auto rounded p-0.5 text-zinc-400 hover:text-red-500"
                      title="Remover imagem"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {pollOptions.length < 4 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addOption}
                className="rounded-full font-bold"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Adicionar opção
              </Button>
            )}
          </div>
        )}

        {/* Opções avançadas (exclusivo/pago/patrocinado/agendamento) recolhidas no modo rápido */}
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen} className="space-y-3">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-2xl border border-zinc-200 bg-zinc-50/60 px-3 py-2 text-left text-xs font-bold text-zinc-700 transition hover:border-[#4d0cff]/40"
              aria-expanded={advancedOpen}
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#4d0cff]" />
                Opções avançadas — exclusivo, pago, patrocinado e agendamento
              </span>
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 text-zinc-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-zinc-500" />
              )}
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setIsExclusive(!isExclusive)
                if (!isExclusive) setIsPaid(false)
              }}
              className={cn(
                'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                isExclusive
                  ? 'border-[#4d0cff] bg-violet-50'
                  : 'border-zinc-200 hover:border-[#4d0cff]/40',
              )}
            >
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                  isExclusive ? 'bg-[#4d0cff] text-white' : 'bg-zinc-100 text-zinc-500',
                )}
              >
                <Crown className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">Exclusivo para assinantes</span>
                <span className="block text-xs text-zinc-500">
                  Só quem assina o Ctlabs Premium consegue ler o conteúdo completo.
                </span>
              </span>
              <span
                className={cn(
                  'grid h-6 w-11 items-center rounded-full px-0.5 transition',
                  isExclusive ? 'bg-[#4d0cff]' : 'bg-zinc-200',
                )}
              >
                <span
                  className={cn(
                    'h-5 w-5 rounded-full bg-white shadow transition',
                    isExclusive && 'translate-x-5',
                  )}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPaid(!isPaid)
                if (!isPaid) setIsExclusive(false)
              }}
              className={cn(
                'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                isPaid
                  ? 'border-[#4d0cff] bg-violet-50'
                  : 'border-zinc-200 hover:border-[#4d0cff]/40',
              )}
            >
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                  isPaid ? 'bg-[#4d0cff] text-white' : 'bg-zinc-100 text-zinc-500',
                )}
              >
                <ShoppingBag className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">Post pago</span>
                <span className="block text-xs text-zinc-500">
                  Venda este conteúdo avulso — quem comprar desbloqueia o post.
                </span>
              </span>
              <span
                className={cn(
                  'grid h-6 w-11 items-center rounded-full px-0.5 transition',
                  isPaid ? 'bg-[#4d0cff]' : 'bg-zinc-200',
                )}
              >
                <span
                  className={cn(
                    'h-5 w-5 rounded-full bg-white shadow transition',
                    isPaid && 'translate-x-5',
                  )}
                />
              </span>
            </button>

            {isPaid && (
              <div className="space-y-2 rounded-2xl border border-violet-100 bg-violet-50/50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-[#4d0cff]">
                  <ShoppingBag className="h-4 w-4" />
                  Preço do post pago
                </p>
                <Input
                  value={price}
                  onChange={(e) => setPrice(e.target.value.replace(/[^\d,.]/g, ''))}
                  placeholder="19,90"
                  inputMode="decimal"
                />
                <div className="flex items-center justify-between pt-1">
                  <p className="text-[11px] text-zinc-500">
                    Valor em reais que o leitor pagará (simulado) para desbloquear este conteúdo.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreateBundleOpen(true)}
                    className="text-[11px] font-black text-[#4d0cff] hover:underline"
                  >
                    + Montar Pacote/Combo
                  </button>
                </div>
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

            {/* Post Patrocinado */}
            <button
              type="button"
              onClick={() => setIsSponsored(!isSponsored)}
              className={cn(
                'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                isSponsored
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : 'border-zinc-200 hover:border-emerald-400/50',
              )}
            >
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                  isSponsored ? 'bg-emerald-600 text-white' : 'bg-zinc-100 text-zinc-500',
                )}
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-black text-zinc-900">
                  Post Patrocinado / Parceria
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    +{formatBRL(SPONSORED_POST_FEE_CENTS)}
                  </span>
                </span>
                <span className="block text-xs text-zinc-500">
                  Identifique publicidade ou parceria com marca no card do post.
                </span>
              </span>
              <span
                className={cn(
                  'grid h-6 w-11 items-center rounded-full px-0.5 transition',
                  isSponsored ? 'bg-emerald-600' : 'bg-zinc-200',
                )}
              >
                <span
                  className={cn(
                    'h-5 w-5 rounded-full bg-white shadow transition',
                    isSponsored && 'translate-x-5',
                  )}
                />
              </span>
            </button>

            {isSponsored && (
              <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                <p className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  Nome do Patrocinador ou Marca Parceira
                </p>
                <Input
                  value={sponsorName}
                  onChange={(e) => setSponsorName(e.target.value)}
                  placeholder="Ex: Nike, Spotify, Loja Exemplo..."
                  maxLength={80}
                  className="bg-white border-emerald-200 focus-visible:ring-emerald-500"
                />
                <p className="text-[11px] text-emerald-700">
                  O post exibirá o selo público de <span className="font-bold">Patrocinado</span> e
                  creditará {formatBRL(SPONSORED_POST_FEE_CENTS)} (simulado) nas métricas da sua
                  conta de criador.
                </p>
              </div>
            )}

            {/* Agendamento de Publicação */}
            <div className="rounded-2xl border border-zinc-200 p-3 space-y-3 bg-zinc-50/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'grid h-8 w-8 place-items-center rounded-xl transition',
                      isScheduled ? 'bg-amber-500 text-white' : 'bg-zinc-200 text-zinc-600',
                    )}
                  >
                    <Calendar className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-zinc-900">Agendar publicação</p>
                    <p className="text-[11px] text-zinc-500">
                      Defina a data e hora em que este post será liberado no feed.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !isScheduled
                    setIsScheduled(next)
                    if (next && !scheduledDates.some((d) => d)) {
                      // Sugestão padrão: 1 hora à frente
                      const defaultDate = new Date(Date.now() + 60 * 60 * 1000)
                      const localIso = new Date(
                        defaultDate.getTime() - defaultDate.getTimezoneOffset() * 60000,
                      )
                        .toISOString()
                        .slice(0, 16)
                      setScheduledDates([localIso])
                    }
                  }}
                  className={cn(
                    'grid h-6 w-11 items-center rounded-full px-0.5 transition',
                    isScheduled ? 'bg-amber-500' : 'bg-zinc-200',
                  )}
                >
                  <span
                    className={cn(
                      'h-5 w-5 rounded-full bg-white shadow transition',
                      isScheduled && 'translate-x-5',
                    )}
                  />
                </button>
              </div>

              {isScheduled && (
                <div className="space-y-2 pt-1 border-t border-zinc-200/60">
                  <label className="text-[11px] font-bold text-zinc-700 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    Datas e horários da publicação
                  </label>
                  {scheduledDates.map((date, index) => (
                    <div key={index} className="flex items-center gap-1.5">
                      <Input
                        type="datetime-local"
                        value={date}
                        onChange={(e) =>
                          setScheduledDates((prev) =>
                            prev.map((d, i) => (i === index ? e.target.value : d)),
                          )
                        }
                        min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                          .toISOString()
                          .slice(0, 16)}
                        className="text-xs bg-white"
                      />
                      {scheduledDates.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setScheduledDates((prev) => prev.filter((_, i) => i !== index))
                          }
                          aria-label="Remover esta data"
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-zinc-200 text-zinc-500 transition hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setScheduledDates((prev) => [...prev, ''])}
                    className="flex items-center gap-1 text-[11px] font-bold text-[#4d0cff] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar outra data (agendamento em massa)
                  </button>
                  <p className="text-[10px] text-amber-700 font-medium">
                    🕒 Com várias datas, um post é criado para cada uma. Enquanto estiver agendado,
                    o post ficará visível apenas para você com o selo{' '}
                    <span className="font-bold">🕒 Agendado</span>.
                  </p>

                  {/* Agendamento em massa a partir de template da galeria Labs */}
                  <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={toggleBulkTemplateMode}
                      className="flex items-center gap-1.5 text-[11px] font-bold text-violet-800 hover:underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {bulkTemplateMode
                        ? 'Ocultar agendamento em massa por template'
                        : 'Agendar em massa a partir de um template'}
                    </button>

                    {bulkTemplateMode && (
                      <div className="space-y-2">
                        {loadingTemplates ? (
                          <p className="flex items-center gap-1.5 text-[11px] text-violet-600">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Carregando templates da galeria…
                          </p>
                        ) : bulkTemplates.length === 0 ? (
                          <p className="text-[11px] text-violet-700">
                            Nenhum template da galeria Labs disponível no momento.
                          </p>
                        ) : (
                          <>
                            <select
                              value={bulkTemplateId}
                              onChange={(e) => applyBulkTemplate(e.target.value)}
                              className="w-full rounded-lg border border-violet-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-violet-400"
                            >
                              <option value="">Escolha um template da galeria…</option>
                              {bulkTemplates.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.title}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] font-bold text-violet-800">
                                Nº de posts:
                              </label>
                              <Input
                                type="number"
                                min={1}
                                max={30}
                                value={bulkCount}
                                onChange={(e) => setBulkCount(Number(e.target.value))}
                                className="h-7 w-20 text-xs bg-white"
                              />
                            </div>
                            {bestTimes && !bestTimes.hasEnoughHistory && (
                              <p className="text-[10px] font-medium text-amber-700">
                                📊 Histórico insuficiente para prever os melhores horários — os
                                posts serão distribuídos em dias consecutivos, no mesmo horário
                                escolhido.
                              </p>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              disabled={!bulkTemplateId || loading}
                              onClick={distributeBulkBestTimes}
                              className="gap-1.5 h-7 text-xs bg-violet-600 hover:bg-violet-700 text-white"
                            >
                              <Clock3 className="h-3.5 w-3.5" />
                              Distribuir nos melhores horários
                            </Button>
                            <p className="text-[10px] text-violet-700">
                              Preenche as datas acima com{' '}
                              {Math.max(1, Math.min(30, Math.floor(bulkCount) || 1))} agendamentos —
                              um post agendado será criado para cada data ao publicar.
                            </p>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Previsão de melhores horários — baseada no histórico real */}
                  {loadingBestTimes ? (
                    <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <Clock3 className="h-3.5 w-3.5 animate-spin" />
                      Analisando seu histórico…
                    </p>
                  ) : bestTimes && bestTimes.hasEnoughHistory ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 space-y-1.5">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                        <Lightbulb className="h-3.5 w-3.5" />
                        Melhores horários do seu histórico ({bestTimes.totalPosts} posts analisados)
                      </p>
                      {bestTimes.bestSlots.length > 0 ? (
                        <ul className="space-y-0.5">
                          {bestTimes.bestSlots.map((slot) => (
                            <li
                              key={`${slot.dayOfWeek}-${slot.hour}`}
                              className="text-[11px] text-emerald-900"
                            >
                              <span className="font-bold">
                                {WEEKDAY_LABELS[slot.dayOfWeek]} às {formatHour(slot.hour)}
                              </span>{' '}
                              — engajamento médio de {Math.round(slot.score)} por post
                            </li>
                          ))}
                        </ul>
                      ) : (
                        bestTimes.bestDay &&
                        bestTimes.bestHour && (
                          <p className="text-[11px] text-emerald-900">
                            Seus publicações de{' '}
                            <span className="font-bold">
                              {WEEKDAY_LABELS[bestTimes.bestDay.dayOfWeek]}
                            </span>{' '}
                            têm o melhor engajamento médio, e o horário mais forte é{' '}
                            <span className="font-bold">{formatHour(bestTimes.bestHour.hour)}</span>
                            .
                          </p>
                        )
                      )}
                      <p className="text-[10px] text-emerald-700">
                        Calculado a partir de curtidas, comentários, compartilhamentos e salvamentos
                        das suas publicações passadas.
                      </p>
                    </div>
                  ) : bestTimes ? (
                    <p className="text-[10px] text-zinc-500">
                      📊 Histórico insuficiente para prever horários: publique mais{' '}
                      {Math.max(0, MIN_POSTS_FOR_SUGGESTION - bestTimes.totalPosts)} post(s) para
                      receber sugestões baseadas no seu engajamento real.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>

        <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 border-t bg-background/95 px-4 pb-1 pt-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:-mx-6 sm:px-6">
          <div className="flex gap-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => {
                selectImages(e.target.files)
                e.target.value = ''
              }}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => {
                selectImages(e.target.files)
                e.target.value = ''
              }}
            />
            <input
              ref={videoRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => selectVideo(e.target.files?.[0])}
            />
            <input
              ref={audioRef}
              type="file"
              accept={AUDIO_ACCEPT}
              className="hidden"
              onChange={(e) => selectAudio(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setType('image')
                fileRef.current?.click()
              }}
              className="rounded-full text-[#4d0cff]"
            >
              <ImagePlus className="mr-1.5 h-5 w-5" />
              Imagem
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setType('video')
                videoRef.current?.click()
              }}
              className="rounded-full text-[#ff2449]"
            >
              <Video className="mr-1.5 h-5 w-5" />
              Vídeo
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
            {isScheduled ? (
              <Button
                onClick={submit}
                disabled={loading}
                className="rounded-full bg-amber-500 px-5 font-bold text-white hover:bg-amber-600 shadow-sm"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Calendar className="mr-2 h-4 w-4" />
                    {editingPost
                      ? 'Salvar e re-agendar'
                      : scheduledDates.filter(Boolean).length > 1
                        ? `Agendar ${scheduledDates.filter(Boolean).length} posts`
                        : 'Agendar'}
                  </>
                )}
              </Button>
            ) : (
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
                    {editingPost ? 'Salvar alterações' : 'Publicar'}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
      {createBundleOpen && (
        <CreateBundleDialog open={createBundleOpen} onOpenChange={setCreateBundleOpen} />
      )}
      <PostAiHelpDialog
        open={aiHelpOpen}
        onOpenChange={setAiHelpOpen}
        onUse={(text) => {
          // Substitui o texto do post pelo gerado (mantém o que já havia no histórico de edição).
          setContent(text)
          setTimeout(() => contentRef.current?.focus(), 50)
        }}
      />
      <AiPostPlannerDialog
        open={aiPlannerOpen}
        onOpenChange={setAiPlannerOpen}
        historyPosts={bestTimesPosts}
        bestTimes={bestTimes}
        scheduledSlots={scheduledDates}
        onApplyPlan={applyAiPlan}
      />
      <LabsTemplateGalleryDialog
        open={templateGalleryOpen}
        onOpenChange={setTemplateGalleryOpen}
        onUseTemplate={(template) => {
          // Garante que o applyBulkTemplate encontre o template escolhido.
          if (!bulkTemplates.some((t) => t.id === template.id)) {
            setBulkTemplates((prev) => [...prev, template])
          }
          setBulkTemplateId(template.id)
          applyBulkTemplate(template.id)
          toast({
            title: 'Template aplicado',
            description: `“${template.title}” preenchido no texto da publicação.`,
          })
        }}
      />
    </Dialog>
  )
}
