import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Sparkles,
  Image as ImageIcon,
  Video,
  AudioLines,
  Box,
  FileText,
  Plus,
  X,
  Paperclip,
  Globe,
  BookOpen,
  Wand2,
  Share2,
  Sparkle,
  Palette,
  LayoutGrid,
  HelpCircle,
  Clock,
  Send,
  Loader2,
  LogIn,
  Bot,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import {
  generateLabsMedia,
  createLabsCanvas,
  getRecentCanvases,
  type CreateCanvasInput,
} from '@/services/labs'
import type { LabsCanvas, LabsQuality } from '@/types'
import { LabsAIDriveDialog, LabsStoryBibleDialog } from '@/components/labs/LabsPlusMenuDialogs'
import { LabsOneDriveDialog } from '@/components/labs/LabsOneDriveDialog'
import { LabsFirecrawlDialog } from '@/components/labs/LabsFirecrawlDialog'
import { LabsSkillsDialog, LabsStylesDialog } from '@/components/labs/LabsLibraryDialogs'
import { LabsTemplateGalleryDialog } from '@/components/labs/LabsTemplateGalleryDialog'
import { LabsHelpDialog } from '@/components/labs/LabsHelpDialog'
import { LabsCreativesMode } from '@/components/labs/LabsCreativesMode'
import { LabsAssistantTab } from '@/components/labs/LabsAssistantTab'
import { LabsDonnaTab } from '@/components/labs/LabsDonnaTab'
import LabsSuperAgentTab from '@/components/labs/LabsSuperAgentTab'

type LabsTab = 'estudio' | 'assistente' | 'donna' | 'superagente'

const LABS_TABS: { id: LabsTab; label: string; icon: typeof Sparkles }[] = [
  { id: 'estudio', label: 'Estúdio de mídia IA', icon: Sparkles },
  { id: 'assistente', label: 'Assistente', icon: Bot },
  { id: 'donna', label: 'DONNA STUDIO', icon: Wand2 },
  { id: 'superagente', label: 'Super Agente', icon: Sparkle },
]

const LABS_TAB_HEADERS: Record<LabsTab, { title: string; description: string }> = {
  estudio: {
    title: 'Estúdio de mídia IA',
    description:
      'Gere textos e imagens reais com a OpenAI. Vídeo, áudio e 3D geram apenas roteiros.',
  },
  assistente: {
    title: 'Assistente Ctlabs Manager',
    description: 'Análises no banco real, redação de posts e ações no CRM com confirmação.',
  },
  superagente: {
    title: 'Super Agente Criador',
    description: 'Pacote completo de conteúdo: título, legenda, hashtags e melhores horários.',
  },
  donna: {
    title: 'DONNA STUDIO',
    description:
      'Direção criativa: imagens, fotos, carrosséis, adaptação por rede e calendários. Vídeo e áudio viram roteiro/plano.',
  },
}

const isLabsTab = (v: string | null): v is LabsTab =>
  v === 'estudio' || v === 'assistente' || v === 'donna' || v === 'superagente'

// ---------------------------------------------------------------------
// Modos de mídia disponíveis no Labs
// ---------------------------------------------------------------------
type MediaMode = 'geral' | 'video' | 'imagem' | 'audio' | '3d'

const MEDIA_MODES: { value: MediaMode; label: string; icon: React.ReactNode }[] = [
  { value: 'imagem', label: 'Imagem', icon: <ImageIcon className="h-4 w-4" /> },
  { value: 'video', label: 'Vídeo', icon: <Video className="h-4 w-4" /> },
  { value: 'audio', label: 'Áudio', icon: <AudioLines className="h-4 w-4" /> },
  { value: '3d', label: '3D', icon: <Box className="h-4 w-4" /> },
  { value: 'geral', label: 'Geral', icon: <FileText className="h-4 w-4" /> },
]

const MODE_HINTS: Record<MediaMode, string> = {
  imagem: 'Descreva a imagem que a IA deve gerar.',
  video: 'A IA escreve um ROTEIRO/STORYBOARD com cenas e narração (não renderiza vídeo).',
  audio: 'A IA escreve um ROTEIRO DE LOCUÇÃO com pausas e entonação (não sintetiza voz).',
  '3d': 'A IA escreve um BRIEFING de cena 3D (objetos, materiais, luz, câmeras).',
  geral: 'Texto aberto: ideias, legendas, roteiros e planos dentro do seu canvas.',
}

const QUALITY_OPTIONS: { value: LabsQuality; label: string }[] = [
  { value: 'standard', label: 'Padrão' },
  { value: 'hd', label: 'HD' },
  { value: 'ultra', label: 'Ultra' },
]

interface AttachedFile {
  id: string
  name: string
  content?: string
  file?: File
}

export default function LabsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isAuthenticated = Boolean(user)

  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTabState] = useState<LabsTab>(
    isLabsTab(searchParams.get('aba')) ? (searchParams.get('aba') as LabsTab) : 'estudio',
  )
  const setTab = (t: LabsTab) => {
    setTabState(t)
    setSearchParams(t === 'estudio' ? {} : { aba: t }, { replace: true })
  }
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<MediaMode>('imagem')
  const [quality, setQuality] = useState<LabsQuality>('standard')
  const [generating, setGenerating] = useState(false)
  const [recent, setRecent] = useState<LabsCanvas[] | null>(null)

  // Menu "+"
  const [plusOpen, setPlusOpen] = useState(false)
  const [aiDriveOpen, setAiDriveOpen] = useState(false)
  const [oneDriveOpen, setOneDriveOpen] = useState(false)
  const [firecrawlOpen, setFirecrawlOpen] = useState(false)
  const [skillsOpen, setSkillsOpen] = useState(false)
  const [stylesOpen, setStylesOpen] = useState(false)
  const [storyBibleOpen, setStoryBibleOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  // anexos e injetados no prompt
  const [localFile, setLocalFile] = useState<AttachedFile | null>(null)
  const [attachments, setAttachments] = useState<AttachedFile[]>([])
  const fileInputRef = useMemo(() => ({ current: null as HTMLInputElement | null }), [])

  const loadRecent = async () => {
    if (!isAuthenticated) {
      setRecent([])
      return
    }
    const canvases = await getRecentCanvases(8)
    setRecent(canvases)
  }

  useEffect(() => {
    void loadRecent()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated])

  const injectIntoPrompt = (name: string, content?: string) => {
    const tag = content ? `\n\n[${name}]\n${content.slice(0, 4000)}` : `\n\n[${name}]`
    setPrompt((p) => (p ? `${p}${tag}` : tag.trimStart()))
    toast({
      title: 'Contexto adicionado ao prompt',
      description: `${name} foi injetado na caixa de texto.`,
    })
  }

  // -------------------------------------------------------------------
  // Consumo do rascunho do Super Agente Criador.
  // Ao chegar ao Estúdio com o sinal `labs_superagent_open_canvas` ativo,
  // o prompt recebe o rascunho gravado em `labs_superagent_canvas_draft`
  // e o sinal é limpo para não reabrir em visitas futuras.
  // -------------------------------------------------------------------
  useEffect(() => {
    try {
      const signal = sessionStorage.getItem('labs_superagent_open_canvas')
      if (!signal) return
      sessionStorage.removeItem('labs_superagent_open_canvas')
      const draft = sessionStorage.getItem('labs_superagent_canvas_draft')
      if (draft && draft.trim()) {
        setMode('geral')
        setTab('estudio')
        setPrompt(draft.trim())
        toast({
          title: 'Rascunho do Super Agente carregado',
          description: 'O conteúdo gerado foi preenchido no prompt do Estúdio.',
        })
      }
      sessionStorage.removeItem('labs_superagent_canvas_draft')
    } catch {
      // sessionStorage indisponível (ex.: navegação privada): segue sem rascunho.
    }
  }, [tab])

  const handleAttach = (a: { id: string; name: string; content?: string }) => {
    const attachment: AttachedFile = { id: a.id, name: a.name, content: a.content }
    setAttachments((prev) => [...prev.filter((p) => p.id !== a.id), attachment])
    injectIntoPrompt(a.name, a.content)
  }

  const handleUseTemplate = async (template: {
    id: string
    title: string
    prompt_template?: string
    media_type?: string
  }) => {
    try {
      const canvas = await createLabsCanvas({
        title: template.title,
        prompt: template.prompt_template || '',
        media_type: (template.media_type as CreateCanvasInput['media_type']) || 'geral',
        quality: 'standard',
        status: 'rascunho',
        model_name: 'Template Ctlabs Labs',
      })
      setGalleryOpen(false)
      toast({
        title: 'Template aplicado!',
        description: `Canvas "${canvas.title}" criado. Continue de onde parou.`,
      })
      navigate(`/labs/canvas/${canvas.id}`)
    } catch {
      toast({
        title: 'Não foi possível criar o canvas',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    }
  }

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: 'Escreva um prompt',
        description: 'Descreva o que você quer criar antes de gerar.',
        variant: 'destructive',
      })
      return
    }
    if (!isAuthenticated) {
      toast({
        title: 'Entre para gerar',
        description: 'Faça login para usar o gerador do Labs.',
        variant: 'destructive',
      })
      return
    }
    setGenerating(true)
    try {
      const result = await generateLabsMedia({
        prompt: prompt.trim(),
        media_type: mode,
        quality,
      })
      if (!result.ok) {
        toast({
          title: 'Falha na geração',
          description: result.message || 'Tente novamente em instantes.',
          variant: 'destructive',
        })
        return
      }
      const canvas = await createLabsCanvas({
        title: result.canvas?.title || prompt.trim().slice(0, 36),
        prompt: prompt.trim(),
        media_type: mode,
        quality,
        status: result.mode === 'demo' ? 'fila_demo' : 'concluido',
        model_name: result.model_name,
        preview_url: result.image_url || result.canvas?.preview_url,
        thumbnail_url: result.image_url || result.canvas?.thumbnail_url,
      })
      setPrompt('')
      toast({
        title: 'Geração concluída!',
        description: 'Seu canvas foi atualizado com o resultado.',
      })
      navigate(`/labs/canvas/${canvas.id}`)
    } catch (err) {
      toast({
        title: 'Falha na geração',
        description: err instanceof Error ? err.message : 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setGenerating(false)
      void loadRecent()
    }
  }

  const plusItems = [
    {
      id: 'local',
      label: 'Arquivos locais',
      desc: 'Anexe um arquivo do seu computador ao prompt',
      icon: <Paperclip className="h-4 w-4 text-zinc-500" />,
      action: () => fileInputRef.current?.click(),
    },
    {
      id: 'aidrive',
      label: 'AI Drive',
      desc: 'Busque arquivos no seu AI Drive',
      icon: <Sparkle className="h-4 w-4 text-violet-500" />,
      action: () => {
        setPlusOpen(false)
        setAiDriveOpen(true)
      },
    },
    {
      id: 'gdrive',
      label: 'Google Drive',
      desc: 'Injete documentos do seu Google Drive',
      icon: <Globe className="h-4 w-4 text-sky-500" />,
      action: () => {
        setPlusOpen(false)
        setAiDriveOpen(true)
      },
    },
    {
      id: 'onedrive',
      label: 'SharePoint / OneDrive',
      desc: 'Injete arquivos corporativos do OneDrive',
      icon: <Share2 className="h-4 w-4 text-blue-500" />,
      action: () => {
        setPlusOpen(false)
        setOneDriveOpen(true)
      },
    },
    {
      id: 'firecrawl',
      label: 'Capturar página web',
      desc: 'Raspe uma URL com Firecrawl e injete o texto no prompt',
      icon: <Globe className="h-4 w-4 text-emerald-500" />,
      action: () => {
        setPlusOpen(false)
        setFirecrawlOpen(true)
      },
    },
    {
      id: 'skills',
      label: 'Skills',
      desc: 'Comandos prontos para preencher o prompt',
      icon: <Wand2 className="h-4 w-4 text-amber-500" />,
      action: () => {
        setPlusOpen(false)
        setSkillsOpen(true)
      },
    },
    {
      id: 'styles',
      label: 'Estilos',
      desc: 'Diretrizes visuais ou de escrita para o prompt',
      icon: <Palette className="h-4 w-4 text-rose-500" />,
      action: () => {
        setPlusOpen(false)
        setStylesOpen(true)
      },
    },
    {
      id: 'storybible',
      label: 'Bíblia de história',
      desc: 'Personagens, mundo e regras do seu universo',
      icon: <BookOpen className="h-4 w-4 text-indigo-500" />,
      action: () => {
        setPlusOpen(false)
        setStoryBibleOpen(true)
      },
    },
    {
      id: 'templates',
      label: 'Galeria de templates',
      desc: 'Comece de um template pronto da comunidade',
      icon: <LayoutGrid className="h-4 w-4 text-fuchsia-500" />,
      action: () => {
        setPlusOpen(false)
        setGalleryOpen(true)
      },
    },
  ]

  return (
    <div className="min-h-screen bg-zinc-50 pb-24 dark:bg-zinc-950">
      {/* ---------------------------------------------- header sticky */}
      <div className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-600" aria-hidden />
            <h1 className="text-lg font-black tracking-tight text-zinc-900 dark:text-white">
              Ctlabs Labs
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Central de ajuda do Labs"
              onClick={() => setHelpOpen(true)}
              className="h-9 rounded-full px-3 text-xs font-bold"
            >
              <HelpCircle className="mr-1.5 h-4 w-4" aria-hidden />
              Ajuda
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-label="Abrir menu de anexos e contexto"
              onClick={() => setPlusOpen((v) => !v)}
              className="h-9 w-9 rounded-full p-0"
            >
              {plusOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        {plusOpen && (
          <div className="border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            <div className="mx-auto grid max-w-4xl grid-cols-1 gap-1.5 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
              {plusItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className="flex items-start gap-2.5 rounded-xl border border-zinc-200 p-2.5 text-left transition hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                >
                  <span className="mt-0.5 shrink-0">{item.icon}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-zinc-800 dark:text-zinc-200">
                      {item.label}
                    </span>
                    <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {item.desc}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <input
        ref={(el) => {
          fileInputRef.current = el
        }}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (!f) return
          const attachment: AttachedFile = { id: `local-${Date.now()}`, name: f.name, file: f }
          setLocalFile(attachment)
          injectIntoPrompt(f.name)
          e.target.value = ''
        }}
      />

      <main className="mx-auto max-w-4xl px-4 pt-6">
        {/* ---------------------------------------------- abas (scroll no mobile) */}
        <div
          className="-mx-4 mb-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Modos do Labs"
        >
          <div className="flex w-max gap-1.5 sm:w-auto">
            {LABS_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  'flex items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-bold transition',
                  tab === id
                    ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                    : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* ---------------------------------------------- header padrão da aba */}
        <div className="mb-6">
          <h2 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">
            {LABS_TAB_HEADERS[tab].title}
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {LABS_TAB_HEADERS[tab].description}
          </p>
        </div>

        {tab === 'assistente' ? (
          <div className="mb-10">
            <LabsAssistantTab />
          </div>
        ) : tab === 'donna' ? (
          <div className="mb-10">
            <LabsDonnaTab />
          </div>
        ) : tab === 'superagente' ? (
          <div className="mb-10">
            <LabsSuperAgentTab
              onUseInCanvas={() => {
                setTab('estudio')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          </div>
        ) : (
          <>
            {/* ---------------------------------------------- studio de mídia */}
            <section className="mb-10">
              <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">{MODE_HINTS[mode]}</p>
              <div className="rounded-3xl border border-zinc-200/90 bg-white p-4 shadow-lg sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
                {/* modos */}
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Modo de mídia">
                  {MEDIA_MODES.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      aria-pressed={mode === m.value}
                      onClick={() => setMode(m.value)}
                      className={cn(
                        'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition',
                        mode === m.value
                          ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800',
                      )}
                    >
                      {m.icon}
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* prompt */}
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                  placeholder={
                    mode === 'imagem'
                      ? 'Ex.: pôster minimalista de uma cidade flutuante ao entardecer, estilo aquarela...'
                      : 'Descreva o que você quer criar. Use o menu "+" para injetar contexto real.'
                  }
                  className="mt-3 w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />

                {/* anexos */}
                {(localFile || attachments.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {localFile && (
                      <span className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                        <Paperclip className="h-3 w-3" aria-hidden />
                        {localFile.name}
                        <button
                          type="button"
                          aria-label={`Remover anexo ${localFile.name}`}
                          onClick={() => setLocalFile(null)}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    )}
                    {attachments.map((a) => (
                      <span
                        key={a.id}
                        className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        {a.name}
                        <button
                          type="button"
                          aria-label={`Remover contexto ${a.name}`}
                          onClick={() =>
                            setAttachments((prev) => prev.filter((p) => p.id !== a.id))
                          }
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* qualidade + gerar */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5" role="group" aria-label="Qualidade">
                    {QUALITY_OPTIONS.map((q) => (
                      <button
                        key={q.value}
                        type="button"
                        aria-pressed={quality === q.value}
                        onClick={() => setQuality(q.value)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-[11px] font-bold transition',
                          quality === q.value
                            ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                            : 'border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400',
                        )}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                  {!isAuthenticated ? (
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      <LogIn className="h-3.5 w-3.5" aria-hidden />
                      Entre para gerar
                    </span>
                  ) : (
                    <Button
                      onClick={handleGenerate}
                      disabled={generating}
                      className="h-9 rounded-full bg-zinc-900 px-5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
                          Gerando…
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                          Gerar
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </section>

            {/* ---------------------------------------------- modo criativos */}
            <LabsCreativesMode
              sectionRef={{ current: null }}
              isAuthenticated={isAuthenticated}
              onUse={(text) => {
                setMode('geral')
                setPrompt(text)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />

            {/* ---------------------------------------------- recentes */}
            <section className="mb-10">
              <div className="mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-zinc-400" aria-hidden />
                <h2 className="text-sm font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Recentes
                </h2>
              </div>
              {recent === null ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-28 rounded-2xl" />
                  ))}
                </div>
              ) : recent.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  {isAuthenticated
                    ? 'Você ainda não tem canvases. Gere algo acima ou use um template da galeria.'
                    : 'Entre na sua conta para ver seus canvases recentes.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {recent.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigate(`/labs/canvas/${c.id}`)}
                      className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      {c.thumbnail_url ? (
                        <img
                          src={c.thumbnail_url}
                          alt=""
                          className="h-24 w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-24 w-full items-center justify-center bg-zinc-100 dark:bg-zinc-800">
                          <Sparkles className="h-6 w-6 text-zinc-300" aria-hidden />
                        </div>
                      )}
                      <div className="p-2.5">
                        <p className="truncate text-xs font-bold text-zinc-800 dark:text-zinc-200">
                          {c.title}
                        </p>
                        <p className="mt-0.5 text-[10px] uppercase font-bold text-zinc-400">
                          {c.media_type} · {c.status}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* ---------------------------------------------- diálogos do menu "+" */}
      <LabsAIDriveDialog open={aiDriveOpen} onOpenChange={setAiDriveOpen} onAttach={handleAttach} />
      <LabsOneDriveDialog
        open={oneDriveOpen}
        onOpenChange={setOneDriveOpen}
        onAttach={handleAttach}
      />
      <LabsFirecrawlDialog
        open={firecrawlOpen}
        onOpenChange={setFirecrawlOpen}
        onAttach={handleAttach}
      />
      <LabsSkillsDialog
        open={skillsOpen}
        onOpenChange={setSkillsOpen}
        onUseSkill={(name, command) => {
          setSkillsOpen(false)
          injectIntoPrompt(name || 'Skill', command)
        }}
      />
      <LabsStylesDialog
        open={stylesOpen}
        onOpenChange={setStylesOpen}
        onUseStyle={(name, description) => {
          setStylesOpen(false)
          injectIntoPrompt(name || 'Estilo', description)
        }}
      />
      <LabsStoryBibleDialog
        open={storyBibleOpen}
        onOpenChange={setStoryBibleOpen}
        onUseInPrompt={injectIntoPrompt}
      />
      <LabsTemplateGalleryDialog
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        onUseTemplate={handleUseTemplate}
      />
      <LabsHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  )
}
