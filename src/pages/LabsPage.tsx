import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Sparkles,
  Plus,
  Home,
  FolderKanban,
  Wand2,
  Palette,
  HelpCircle,
  Video,
  Image as ImageIcon,
  Music,
  Box,
  Layers,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Loader2,
  FileUp,
  HardDrive,
  Cloud,
  Share2,
  Globe,
  Sliders,
  BookOpen,
  ArrowRight,
  Check,
  Zap,
  Megaphone,
  LayoutGrid,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { toast } from '@/hooks/use-toast'
import ProfileAvatar from '@/components/ProfileAvatar'
import { LabsCanvas, LabsTemplate, LabsMediaType, LabsQuality } from '@/types'
import {
  createLabsCanvas,
  getRecentCanvases,
  getLabsTemplates,
  generateLabsMedia,
} from '@/services/labs'
import { listConnectors, execute } from '@/lib/skipConnectors'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { LabsAIDriveDialog, LabsStoryBibleDialog } from '@/components/labs/LabsPlusMenuDialogs'
import { LabsOneDriveDialog } from '@/components/labs/LabsOneDriveDialog'
import { LabsFirecrawlDialog } from '@/components/labs/LabsFirecrawlDialog'
import { LabsSkillsDialog, LabsStylesDialog } from '@/components/labs/LabsLibraryDialogs'
import { LabsHelpDialog } from '@/components/labs/LabsHelpDialog'
import { LabsTemplateGalleryDialog } from '@/components/labs/LabsTemplateGalleryDialog'
import { LabsCreativesMode } from '@/components/labs/LabsCreativesMode'

// Modelos fixos dos cards de 2 colunas abaixo do hero com textos verbatim solicitados
interface ModelCardData {
  id: string
  title: string
  badgeText: string
  badgeType: 'novo' | 'em_alta'
  typeLabel: string
  description: string
  iconColor: string
  promptTemplate: string
  mediaType: LabsMediaType
}

const MODEL_CARDS: ModelCardData[] = [
  {
    id: 'seedance-25-draft',
    title: 'Seedance 2.5 Draft',
    badgeText: 'NOVO',
    badgeType: 'novo',
    typeLabel: 'Vídeo',
    description: 'Prévia em 480p, finalize a melhor tomada',
    iconColor: 'bg-blue-500',
    promptTemplate:
      'Seedance 2.5 Draft: gerar prévia em 480p com movimentos de câmera suaves, iluminação realista e ângulo cinematográfico.',
    mediaType: 'video',
  },
  {
    id: 'video-explicativo',
    title: 'Vídeo explicativo',
    badgeText: 'EM ALTA',
    badgeType: 'em_alta',
    typeLabel: 'Agente',
    description: 'Vídeo em código, cada quadro editável',
    iconColor: 'bg-rose-500',
    promptTemplate:
      'Vídeo explicativo animado para SaaS com 4 quadros estruturados, tipografia fluida e narração sincronizada.',
    mediaType: 'video',
  },
  {
    id: '3d-box',
    title: '3D-BOX',
    badgeText: 'EM ALTA',
    badgeType: 'em_alta',
    typeLabel: '3D',
    description: 'Monte em 3D, finalize com realismo',
    iconColor: 'bg-amber-500',
    promptTemplate:
      'Composição volumétrica em 3D-BOX de produto minimalista com iluminação de estúdio e texturas fotorrealistas.',
    mediaType: '3d',
  },
  {
    id: 'genspark-magia',
    title: 'Genspark Magia',
    badgeText: 'NOVO',
    badgeType: 'novo',
    typeLabel: 'Troca',
    description: 'Mesmos movimentos, troque o resto',
    iconColor: 'bg-emerald-500',
    promptTemplate:
      'Genspark Magia: Manter a mesma trajetória e gestos do vídeo original, substituindo personagem e cenário por estética moderna.',
    mediaType: 'video',
  },
]

// Hero slides verbatim do Genspark com os prints de referência
interface HeroSlideData {
  id: string
  title: string
  subtitle?: string
  proCredits?: string
  bgImage: string
  tag?: string
  buttonText: string
  promptTemplate: string
  mediaType: LabsMediaType
}

const HERO_SLIDES: HeroSlideData[] = [
  {
    id: 'hero-seedance',
    title: 'Seedance 2.5\n428 vídeos/mês',
    subtitle: '125.000 créditos/mês no Pro',
    proCredits: '125.000 créditos/mês no Pro',
    bgImage: 'https://img.usecurling.com/p/1400/600?q=medieval+warrior+cinematic&color=orange',
    tag: 'SEEDANCE 2.5',
    buttonText: 'Usar este modelo',
    promptTemplate:
      'Cena cinemática épica de guerreiros medievais marchando ao entardecer, iluminação dourada e fumaça atmosférica.',
    mediaType: 'video',
  },
  {
    id: 'hero-explicativo',
    title: 'Vídeo explicativo',
    subtitle: 'The Moon falls 1.4 mm toward Earth every second.',
    bgImage: 'https://img.usecurling.com/p/1400/600?q=manuscript+physics&color=yellow',
    tag: 'AGENTE EXPLICATIVO',
    buttonText: 'Usar este modelo',
    promptTemplate:
      'Vídeo explicativo didático com estética de manuscrito iluminado, destacando equações e gráficos animados com física de movimento.',
    mediaType: 'video',
  },
  {
    id: 'hero-kling',
    title: 'UP TO 10 IMAGES + 5 VIDEOS IN ONE PROMPT',
    subtitle: 'Crie campanhas inteiras com um único comando multimodal.',
    bgImage: 'https://img.usecurling.com/p/1400/600?q=dark+grid+character+lineup&color=black',
    tag: 'MULTI-ASSET',
    buttonText: 'Experimentar Kling 4.0 →',
    promptTemplate:
      'Lineup completo de 6 variações de armadura medieval em grade escura com poses dinâmicas e renders individuais.',
    mediaType: 'video',
  },
]

// Exemplos de templates do Genspark Magia (Personagem + cenário)
const MAGIA_TILES = [
  {
    id: 'magia-1',
    title: 'Dança Urbana → Fantasia Neon',
    tag: 'Personagem + cenário',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=street+dance+neon&color=cyan',
    prompt:
      'Genspark Magia: Substitua a dançarina urbana por uma androide estilizada e transforme a rua em um mercado cyberpunk noturno.',
  },
  {
    id: 'magia-2',
    title: 'Corrida Matinal → Pista Espacial',
    tag: 'Personagem + cenário',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=runner+space+track&color=orange',
    prompt:
      'Genspark Magia: Mantenha o movimento do corredor e troque o parque por uma passarela orbital com vista para o planeta Terra.',
  },
  {
    id: 'magia-3',
    title: 'Apresentação de Produto → Minimalista Luxo',
    tag: 'Personagem + cenário',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=luxury+minimalist+interior&color=white',
    prompt:
      'Genspark Magia: Preserve os gestos das mãos segurando a garrafa e troque a bancada por mármore branco com iluminação suave.',
  },
  {
    id: 'magia-4',
    title: 'Discurso no Palco → Holo-Auditório',
    tag: 'Personagem + cenário',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=keynote+stage+lights&color=purple',
    prompt:
      'Genspark Magia: Conserve os movimentos e expressões do orador no palco, transformando a plateia em projeções holográficas azuis.',
  },
]

// Exemplos de UGC e categorias do Estúdio de Anúncios
const ANUNCIOS_CATEGORIES = ['Beleza', 'Bem-estar', 'Esportes', 'Moda', 'Comidas e bebidas', 'Casa']

const ANUNCIOS_TILES = [
  {
    id: 'ugc-beleza',
    category: 'Beleza',
    title: 'Sérum Facial — Reação Genuína',
    duration: '15s',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=skincare+serum+natural&color=pink',
    prompt:
      'Anúncio UGC de alta conversão para Sérum Facial: criadora de 25 anos segurando o frasco, aplicação em close-up, textura iluminada e gancho nos primeiros 3 segundos.',
  },
  {
    id: 'ugc-bem-estar',
    category: 'Bem-estar',
    title: 'Suplemento Matinal — Rotina Diária',
    duration: '20s',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=morning+smoothie+wellness&color=green',
    prompt:
      'Anúncio UGC de Bem-estar: rotina matinal preparando suplemento na cozinha iluminada, com legenda dinâmica e CTA chamativo para compra com cupom.',
  },
  {
    id: 'ugc-esportes',
    category: 'Esportes',
    title: 'Tênis Running — Impacto e Velocidade',
    duration: '18s',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=running+shoes+street&color=orange',
    prompt:
      'Anúncio UGC para Tênis de Corrida: cortes dinâmicos de passos no asfalto, amortecimento em slow motion e depoimento entusiasmado sobre conforto.',
  },
  {
    id: 'ugc-moda',
    category: 'Moda',
    title: 'Jaqueta Streetwear — Try-on Haul',
    duration: '22s',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=streetwear+jacket+model&color=black',
    prompt:
      'Anúncio UGC estilo Try-on Haul: modelo vestindo jaqueta oversized com 3 combinações de look, transições de estalo de dedos e trilha envolvente.',
  },
  {
    id: 'ugc-comidas',
    category: 'Comidas e bebidas',
    title: 'Bebida Energética — Refrescância 4K',
    duration: '15s',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=cold+drink+can+ice&color=cyan',
    prompt:
      'Anúncio UGC para Bebida Energética: lata gelada estalando ao abrir, gotas condensadas em macro e som ASMR refrescante.',
  },
  {
    id: 'ugc-casa',
    category: 'Casa',
    title: 'Luminária Smart — Demonstração Noturna',
    duration: '19s',
    thumbnail: 'https://img.usecurling.com/p/500/350?q=smart+lamp+desk+setup&color=purple',
    prompt:
      'Anúncio UGC para Luminária Smart: setup aconchegante à noite, mudança de cor pelo app e reação de surpresa com a atmosfera do ambiente.',
  },
]

export default function LabsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const navigate = useNavigate()

  // Referência para input de arquivo local escondido (botão "+")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedLocalFile, setSelectedLocalFile] = useState<File | null>(null)

  // Diálogos do menu "+": AI Drive e Bíblia de história
  const [aiDriveDialogOpen, setAiDriveDialogOpen] = useState(false)
  const [storyBibleDialogOpen, setStoryBibleDialogOpen] = useState(false)
  const [oneDriveDialogOpen, setOneDriveDialogOpen] = useState(false)
  const [firecrawlDialogOpen, setFirecrawlDialogOpen] = useState(false)
  const [skillsDialogOpen, setSkillsDialogOpen] = useState(false)
  const [stylesDialogOpen, setStylesDialogOpen] = useState(false)
  const [helpDialogOpen, setHelpDialogOpen] = useState(false)
  const [templateGalleryOpen, setTemplateGalleryOpen] = useState(false)
  const [templateGalleryInitialCategory, setTemplateGalleryInitialCategory] = useState<
    'destaque' | 'inspire_se' | 'ferramenta' | 'anuncios' | undefined
  >(undefined)
  const [templateGalleryKey, setTemplateGalleryKey] = useState(0)

  // Integração Google Drive
  const [gdriveDialogOpen, setGdriveDialogOpen] = useState(false)
  const [gdriveConnected, setGdriveConnected] = useState(false)
  const [gdriveLoading, setGdriveLoading] = useState(false)
  const [gdriveFiles, setGdriveFiles] = useState<
    Array<{ id: string; name: string; mimeType?: string }>
  >([])
  const [selectedGdriveFile, setSelectedGdriveFile] = useState<{
    id: string
    name: string
    mimeType?: string
  } | null>(null)

  // Referências para seções rolarem suavemente com as abas do topo
  const heroRef = useRef<HTMLElement>(null)
  const modelsRef = useRef<HTMLElement>(null)
  const inspireRef = useRef<HTMLElement>(null)
  const magiaRef = useRef<HTMLElement>(null)
  const anunciosRef = useRef<HTMLElement>(null)

  // Abas de navegação no topo da página
  const [topTab, setTopTab] = useState<
    'inicio' | 'destaques' | 'inspire-se' | 'magia' | 'anuncios'
  >('inicio')

  // Prompt central
  const [activeMediaTab, setActiveMediaTab] = useState<
    'geral' | 'video' | 'imagem' | 'audio' | '3d' | 'criativos'
  >('geral')
  const [promptText, setPromptText] = useState('')
  const [quality, setQuality] = useState<LabsQuality>('standard')
  const [isCreating, setIsCreating] = useState(false)

  // Dados do banco
  const [recentCanvases, setRecentCanvases] = useState<LabsCanvas[]>([])
  const [inspireTemplates, setInspireTemplates] = useState<LabsTemplate[]>([])
  const [visibleInspireCount, setVisibleInspireCount] = useState(12)

  // Carrossel hero de modelos
  const [heroIndex, setHeroIndex] = useState(0)

  // Filtros da seção Inspire-se
  const [inspireTab, setInspireTab] = useState<
    'todos' | 'video' | 'imagem' | 'audio' | '3d' | 'html'
  >('todos')
  const [searchQuery, setSearchQuery] = useState('')

  // Categoria ativa no Estúdio de Anúncios
  const [selectedAdCategory, setSelectedAdCategory] = useState<string>('Todas')

  // Carrega canvases recentes e templates do banco
  useEffect(() => {
    loadRecentCanvases()
    loadTemplates()
  }, [user])

  const loadRecentCanvases = async () => {
    if (!user) {
      setRecentCanvases([])
      return
    }
    try {
      const list = await getRecentCanvases(10)
      setRecentCanvases(list)
    } catch {
      setRecentCanvases([])
    }
  }

  const loadTemplates = async () => {
    try {
      const allTemplates = await getLabsTemplates({ limit: 80 })
      setInspireTemplates(allTemplates)
    } catch {
      // tolerante a falhas
    }
  }

  // Rola suavemente para a seção clicada nas abas
  const handleTabClick = (tab: 'inicio' | 'destaques' | 'inspire-se' | 'magia' | 'anuncios') => {
    setTopTab(tab)
    if (tab === 'inicio') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (tab === 'destaques' && modelsRef.current) {
      modelsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (tab === 'inspire-se' && inspireRef.current) {
      inspireRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (tab === 'magia' && magiaRef.current) {
      magiaRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (tab === 'anuncios' && anunciosRef.current) {
      anunciosRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  // Ação: Novo Canvas em branco
  const handleNewCanvas = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    setIsCreating(true)
    try {
      const created = await createLabsCanvas({
        title: 'Projeto sem título',
        prompt: '',
        // A aba "criativos" não é um tipo de mídia de canvas — cai em 'geral'
        media_type: activeMediaTab === 'criativos' ? 'geral' : activeMediaTab,
        quality,
        status: 'rascunho',
      })
      toast({
        title: 'Novo canvas criado!',
        description: 'Seu espaço criativo está pronto.',
      })
      navigate(`/labs/canvas/${created.id}`)
    } catch {
      toast({
        title: 'Erro ao criar canvas',
        description: 'Não foi possível salvar o novo projeto.',
        variant: 'destructive',
      })
    } finally {
      setIsCreating(false)
    }
  }

  // Ação: Selecionar arquivo local pelo botão "+"
  const handleLocalFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setSelectedLocalFile(file)
    toast({
      title: 'Arquivo anexado',
      description: `${file.name} pronto para ser vinculado ao novo canvas.`,
    })
  }

  // Carrega status e arquivos do Google Drive
  const checkGdriveStatus = async () => {
    try {
      const all = await listConnectors()
      const gd = all.find((c) => c.toolkit === 'googledrive')
      const isConn = gd?.status === 'connected'
      setGdriveConnected(isConn)
      if (isConn) {
        await fetchGdriveFiles()
      }
    } catch {
      setGdriveConnected(false)
    }
  }

  const fetchGdriveFiles = async () => {
    setGdriveLoading(true)
    try {
      const res = await execute('GOOGLEDRIVE_LIST_FILES', {
        pageSize: 20,
        fields: 'files(id, name, mimeType, thumbnailLink)',
      })
      if (res.successful && res.data) {
        const rawList =
          (res.data as any).files ||
          (res.data as any).data?.files ||
          (Array.isArray(res.data) ? res.data : [])
        const normalized = Array.isArray(rawList)
          ? rawList.map((f: any) => ({
              id: f.id || String(Math.random()),
              name: f.name || 'Arquivo sem nome',
              mimeType: f.mimeType,
            }))
          : []
        setGdriveFiles(normalized)
      } else {
        setGdriveFiles([])
      }
    } catch {
      setGdriveFiles([])
    } finally {
      setGdriveLoading(false)
    }
  }

  const openGoogleDrivePicker = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    setGdriveDialogOpen(true)
    await checkGdriveStatus()
  }

  // Ação: Menu suspenso do botão "+"
  const handlePlusMenuItem = (item: string) => {
    if (item === 'local') {
      fileInputRef.current?.click()
      return
    }
    if (item === 'gdrive') {
      openGoogleDrivePicker()
      return
    }
    if (item === 'ai_drive') {
      if (!user) {
        openAuth('login')
        return
      }
      setAiDriveDialogOpen(true)
      return
    }
    if (item === 'bible') {
      setStoryBibleDialogOpen(true)
      return
    }
    if (item === 'sharepoint') {
      if (!user) {
        openAuth('login')
        return
      }
      setOneDriveDialogOpen(true)
      return
    }
    if (item === 'capture') {
      if (!user) {
        openAuth('login')
        return
      }
      setFirecrawlDialogOpen(true)
      return
    }
    if (item === 'skills') {
      setSkillsDialogOpen(true)
      return
    }
    if (item === 'templates') {
      setTemplateGalleryKey((k) => k + 1)
      setTemplateGalleryOpen(true)
      return
    }
    if (item === 'styles') {
      setStylesDialogOpen(true)
      return
    }
    if (item === 'help') {
      setHelpDialogOpen(true)
      return
    }
  }

  // AI Drive: documento escolhido vira anexo e seu conteúdo é injetado no prompt
  const handleAIDriveAttach = (file: {
    id: string
    name: string
    mimeType?: string
    content?: string
  }) => {
    setSelectedGdriveFile({ id: file.id, name: file.name, mimeType: file.mimeType })
    if (file.content?.trim()) {
      setPromptText(
        (prev) =>
          (prev ? `${prev}\n\n` : '') +
          `Contexto do AI Drive (${file.name}):\n${file.content!.trim()}`,
      )
      toast({
        title: 'Documento do AI Drive injetado no prompt',
        description: `"${file.name}" foi adicionado como contexto de escrita na caixa de prompt.`,
      })
    } else {
      toast({
        title: 'Documento do AI Drive anexado',
        description: `"${file.name}" será vinculado ao canvas como referência.`,
      })
    }
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // OneDrive/SharePoint: documento escolhido vira anexo e seu conteúdo é injetado no prompt
  const handleOneDriveAttach = (file: { id: string; name: string; content?: string }) => {
    setSelectedGdriveFile({ id: file.id, name: file.name })
    if (file.content?.trim()) {
      setPromptText(
        (prev) =>
          (prev ? `${prev}\n\n` : '') +
          `Contexto de ${file.name} (OneDrive/SharePoint):\n${file.content!.trim()}`,
      )
      toast({
        title: 'Documento do OneDrive injetado no prompt',
        description: `"${file.name}" foi adicionado como contexto na caixa de prompt.`,
      })
    } else {
      toast({
        title: 'Documento do OneDrive anexado',
        description: `"${file.name}" será vinculado ao canvas como referência.`,
      })
    }
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Captura web (Firecrawl): markdown da página é injetado no prompt
  const handleFirecrawlAttach = (page: { id: string; name: string; content: string }) => {
    setSelectedGdriveFile({ id: page.id, name: page.name })
    setPromptText(
      (prev) =>
        (prev ? `${prev}\n\n` : '') +
        `Contexto de ${page.name} (página web capturada):\n${page.content.trim()}`,
    )
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Skills: comando escolhido é preenchido no prompt
  const handleSkillUse = (name: string, command: string) => {
    setPromptText((prev) => (prev ? `${prev}\n\n` : '') + command)
    toast({
      title: `Skill "${name}" injetado no prompt`,
      description: 'Ajuste se precisar e clique em Gerar.',
    })
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Estilos: preset visual escolhido é anotado no prompt
  const handleStyleUse = (name: string, style: string) => {
    setPromptText((prev) => (prev ? `${prev}\n\n` : '') + `Estilo visual — ${name}: ${style}`)
    toast({
      title: `Estilo "${name}" injetado no prompt`,
      description: 'O preset visual foi adicionado à caixa de prompt.',
    })
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Bíblia de história: entrada escolhida é injetada no prompt como contexto narrativo
  const handleStoryBibleUse = (title: string, content: string) => {
    setPromptText(
      (prev) => (prev ? `${prev}\n\n` : '') + `Bíblia de história — ${title}:\n${content}`,
    )
    toast({
      title: 'Entrada da Bíblia injetada no prompt',
      description: `"${title}" foi adicionado como contexto narrativo na caixa de prompt.`,
    })
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Galeria de templates: "Usar template" cria o canvas já preenchido com o prompt
  const handleUseTemplate = async (template: LabsTemplate) => {
    if (!user) {
      openAuth('login')
      return
    }
    const prompt = (template.prompt_template || '').trim()
    if (!prompt) {
      toast({
        title: 'Template sem conteúdo',
        description: `"${template.title || 'Template'}" não tem prompt para preencher o canvas.`,
        variant: 'destructive',
      })
      return
    }
    try {
      const created = await createLabsCanvas({
        title: template.title || undefined,
        prompt,
        media_type:
          template.media_type === 'geral' ||
          template.media_type === 'video' ||
          template.media_type === 'imagem' ||
          template.media_type === 'audio' ||
          template.media_type === '3d'
            ? template.media_type
            : 'geral',
        quality: 'standard',
        status: 'rascunho',
      })
      toast({
        title: 'Canvas criado com template!',
        description: `"${created.title}" está pronto para edição.`,
      })
      navigate(`/labs/canvas/${created.id}`)
    } catch (err: any) {
      toast({
        title: 'Erro ao criar canvas do template',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  // Modo Criativos: "Usar" numa variação injeta o texto completo no prompt central
  const handleCreativeUse = (text: string, label: string) => {
    setPromptText((prev) => (prev ? `${prev}\n\n` : '') + text)
    toast({
      title: 'Variação de criativo injetada no prompt',
      description: `"${label}" foi adicionado à caixa de prompt. Ajuste e clique em Gerar.`,
    })
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Ação: Botão "Gerar"
  const handleGenerate = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!promptText.trim() && !selectedLocalFile && !selectedGdriveFile) {
      toast({
        title: 'Descreva o que você quer criar',
        description: 'Digite um prompt na caixa ou anexe um arquivo de referência.',
      })
      return
    }

    setIsCreating(true)
    const promptClean = promptText.trim()
    try {
      if (activeMediaTab === 'geral' || activeMediaTab === 'imagem') {
        toast({
          title: 'Conectando à IA...',
          description: `Processando seu prompt no modelo ${activeMediaTab === 'imagem' ? 'DALL-E 3' : 'GPT-4o'}...`,
        })

        const result = await generateLabsMedia({
          prompt: promptClean || 'Criação visual com IA no Ctlabs Studio',
          media_type: activeMediaTab,
          quality,
        })

        // Se houver anexo do Google Drive, também salvamos um canvas com o vínculo
        if (selectedGdriveFile && (!result.canvas || !result.canvas.id)) {
          await createLabsCanvas({
            prompt: promptClean || 'Criação com Google Drive',
            media_type: activeMediaTab,
            quality,
            status: 'concluido',
            gdrive_file: selectedGdriveFile,
          })
        }

        toast({
          title: result.provider === 'openai' ? 'Gerado com sucesso via OpenAI!' : 'Canvas criado!',
          description: result.message,
        })

        setPromptText('')
        setSelectedLocalFile(null)
        setSelectedGdriveFile(null)
        if (result.canvas?.id) {
          navigate(`/labs/canvas/${result.canvas.id}`)
        } else {
          loadRecentCanvases()
        }
      } else {
        // Vídeo, Áudio e 3D: fila demonstrativa com aviso honesto
        const created = await createLabsCanvas({
          prompt: promptClean,
          // A aba "criativos" não é um tipo de mídia de canvas — cai em 'geral'
          media_type: activeMediaTab === 'criativos' ? 'geral' : activeMediaTab,
          quality,
          status: 'fila_demo',
          asset_file: selectedLocalFile,
          gdrive_file: selectedGdriveFile,
        })

        toast({
          title: 'Geração demonstrativa enfileirada',
          description:
            'Aviso: Geração real deste formato (Vídeo/Áudio/3D) não está disponível nesta plataforma. Mockup de pré-visualização pronto no canvas.',
        })
        setPromptText('')
        setSelectedLocalFile(null)
        setSelectedGdriveFile(null)
        navigate(`/labs/canvas/${created.id}`)
      }
    } catch (err: any) {
      toast({
        title: 'Falha na geração com IA',
        description:
          err?.message || 'Não foi possível gerar no momento. Tente novamente mais tarde.',
        variant: 'destructive',
      })
    } finally {
      setIsCreating(false)
    }
  }

  // Ação: Usar slide do Hero
  const handleUseHeroSlide = (slide: HeroSlideData) => {
    setPromptText(slide.promptTemplate)
    if (['video', 'imagem', 'audio', '3d'].includes(slide.mediaType)) {
      setActiveMediaTab(slide.mediaType as 'video' | 'imagem' | 'audio' | '3d')
    } else {
      setActiveMediaTab('geral')
    }
    toast({
      title: `Modelo "${slide.title.replace('\n', ' — ')}" carregado`,
      description: 'Edite o prompt ou clique em Gerar para criar seu canvas.',
    })
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Ação: Clicar num Card de Modelo (Seedance, Vídeo explicativo, 3D-BOX, Genspark Magia)
  const handleSelectModelCard = (card: ModelCardData) => {
    setPromptText(card.promptTemplate)
    if (['video', 'imagem', 'audio', '3d'].includes(card.mediaType)) {
      setActiveMediaTab(card.mediaType as 'video' | 'imagem' | 'audio' | '3d')
    } else {
      setActiveMediaTab('geral')
    }
    toast({
      title: `Modelo "${card.title}" selecionado`,
      description: `${card.description}. Edite o prompt e gere quando quiser.`,
    })
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  // Ação: Recriar a partir de Magia ou Anúncios (cria canvas direto)
  const handleRecreate = async (item: { title: string; prompt: string }) => {
    if (!user) {
      openAuth('login')
      return
    }
    setIsCreating(true)
    try {
      const created = await createLabsCanvas({
        title: item.title,
        prompt: item.prompt,
        media_type: 'video',
        quality: 'standard',
        status: 'fila_demo',
      })
      toast({
        title: 'Canvas criado com modelo!',
        description: `"${item.title}" pronto para edição.`,
      })
      navigate(`/labs/canvas/${created.id}`)
    } catch {
      toast({
        title: 'Erro ao criar projeto',
        description: 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setIsCreating(false)
    }
  }

  const prevHero = () => {
    setHeroIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
  }

  const nextHero = () => {
    setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length)
  }

  const currentHero = HERO_SLIDES[heroIndex % HERO_SLIDES.length]

  // Filtragem da seção Inspire-se
  const filteredInspirations = inspireTemplates.filter((item) => {
    const matchesTab = inspireTab === 'todos' ? true : item.media_type === inspireTab
    const matchesSearch =
      !searchQuery.trim() ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(searchQuery.toLowerCase())
    return matchesTab && matchesSearch
  })

  // Filtragem de anúncios
  const filteredAnuncios =
    selectedAdCategory === 'Todas'
      ? ANUNCIOS_TILES
      : ANUNCIOS_TILES.filter((item) => item.category === selectedAdCategory)

  // Nome do usuário logado para o rodapé
  const userDisplayName = user?.name || user?.username || 'Ronaldo Barreto'

  return (
    <div className="flex min-h-[calc(100vh-68px)] w-full bg-[#f8f9fa] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Input de arquivo local invisível */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleLocalFileSelect}
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
      />

      {/* Diálogos do menu "+": AI Drive (Google Drive conectado) e Bíblia de história */}
      <LabsAIDriveDialog
        open={aiDriveDialogOpen}
        onOpenChange={setAiDriveDialogOpen}
        onAttach={handleAIDriveAttach}
      />
      <LabsStoryBibleDialog
        open={storyBibleDialogOpen}
        onOpenChange={setStoryBibleDialogOpen}
        onUseInPrompt={handleStoryBibleUse}
      />
      <LabsOneDriveDialog
        open={oneDriveDialogOpen}
        onOpenChange={setOneDriveDialogOpen}
        onAttach={handleOneDriveAttach}
      />
      <LabsFirecrawlDialog
        open={firecrawlDialogOpen}
        onOpenChange={setFirecrawlDialogOpen}
        onAttach={handleFirecrawlAttach}
      />
      <LabsSkillsDialog
        open={skillsDialogOpen}
        onOpenChange={setSkillsDialogOpen}
        onUseSkill={handleSkillUse}
      />
      <LabsStylesDialog
        open={stylesDialogOpen}
        onOpenChange={setStylesDialogOpen}
        onUseStyle={handleStyleUse}
      />
      <LabsHelpDialog open={helpDialogOpen} onOpenChange={setHelpDialogOpen} />
      <LabsTemplateGalleryDialog
        key={templateGalleryKey}
        open={templateGalleryOpen}
        onOpenChange={setTemplateGalleryOpen}
        onUseTemplate={handleUseTemplate}
      />

      {/* Modal Seletor de Arquivos do Google Drive */}
      <Dialog open={gdriveDialogOpen} onOpenChange={setGdriveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Cloud className="h-5 w-5 text-amber-500" />
              Google Drive
            </DialogTitle>
            <DialogDescription className="text-xs">
              Conecte sua conta do Google Drive para anexar arquivos e mídias diretamente ao seu
              canvas do Labs.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="text-xs">
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">Status da conexão</p>
                <p className="text-zinc-500 dark:text-zinc-400">
                  {gdriveConnected
                    ? 'Sua conta do Google Drive está conectada'
                    : 'Nenhuma conta conectada'}
                </p>
              </div>
              <ConnectorButton toolkit="googledrive" name="Google Drive" className="text-xs" />
            </div>

            {gdriveConnected ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    Seus arquivos no Google Drive
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={fetchGdriveFiles}
                    disabled={gdriveLoading}
                  >
                    {gdriveLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Atualizar'}
                  </Button>
                </div>

                {gdriveLoading ? (
                  <div className="flex flex-col items-center justify-center py-8 text-zinc-400">
                    <Loader2 className="h-6 w-6 animate-spin mb-2" />
                    <span className="text-xs">Carregando seus arquivos...</span>
                  </div>
                ) : gdriveFiles.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800">
                    Nenhum arquivo encontrado no seu Google Drive ou permissão pendente.
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {gdriveFiles.map((file) => (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => {
                          setSelectedGdriveFile(file)
                          setGdriveDialogOpen(false)
                          toast({
                            title: 'Arquivo do Google Drive anexado',
                            description: `${file.name} pronto para ser vinculado ao canvas.`,
                          })
                        }}
                        className="flex w-full items-center justify-between rounded-lg border border-zinc-200 p-2.5 text-left text-xs transition hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                      >
                        <div className="flex items-center gap-2 overflow-hidden">
                          <Cloud className="h-4 w-4 shrink-0 text-amber-500" />
                          <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                            {file.name}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] text-zinc-400">Selecionar</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                Clique no botão <b>Conectar Google Drive</b> acima para autorizar o acesso aos seus
                arquivos do Drive.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------------ */}
      {/* 1. SIDEBAR ESQUERDA: AI MEDIA STUDIO (VERBATIM COM O PRINT)       */}
      {/* ------------------------------------------------------------------ */}
      <aside className="sticky top-[68px] hidden h-[calc(100vh-68px)] w-64 shrink-0 flex-col justify-between border-r border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 md:flex">
        <div className="flex flex-col">
          {/* Título no topo */}
          <div className="mb-4">
            <h1 className="text-lg font-black tracking-tight text-zinc-900 dark:text-white">
              AI Media Studio
            </h1>
          </div>

          {/* Botão escuro arredondado: + Novo canvas */}
          <Button
            onClick={handleNewCanvas}
            disabled={isCreating}
            className="h-11 w-full rounded-2xl bg-zinc-900 font-bold text-white shadow-sm transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {isCreating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            Novo canvas
          </Button>

          {/* Indicação honesta de uso: contagem real de canvases do usuário */}
          <p className="mt-2 text-[11px] font-medium leading-snug text-zinc-500 dark:text-zinc-400">
            {user
              ? recentCanvases.length > 0
                ? `${recentCanvases.length} projeto(s) recentes — gere sem limite de cota.`
                : 'Nenhuma geração ainda — seu primeiro canvas aparece aqui.'
              : 'Entre para criar e salvar seus canvases.'}
          </p>

          {/* Itens de menu com ícones */}
          <nav className="mt-5 space-y-1">
            <button
              onClick={() => handleTabClick('inicio')}
              className="flex w-full items-center gap-3 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-bold text-zinc-900 dark:bg-zinc-800 dark:text-white"
            >
              <Home className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
              Início
            </button>
            <button
              onClick={() => {
                if (recentCanvases.length > 0) {
                  navigate(`/labs/canvas/${recentCanvases[0].id}`)
                } else {
                  handleNewCanvas()
                }
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-white"
            >
              <FolderKanban className="h-4 w-4" />
              Projetos
            </button>
            <button
              onClick={() => handlePlusMenuItem('skills')}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-white"
            >
              <Sparkles className="h-4 w-4" />
              Skills
            </button>
            <button
              onClick={() => handlePlusMenuItem('styles')}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-white"
            >
              <Palette className="h-4 w-4" />
              Estilos
            </button>
            <button
              onClick={() => handlePlusMenuItem('help')}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-white"
            >
              <HelpCircle className="h-4 w-4" />
              Central de Ajuda
            </button>
          </nav>

          {/* Seção "Recentes" listando canvases com miniatura e título */}
          <div className="mt-6">
            <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Recentes
            </div>
            <div className="space-y-1.5">
              {recentCanvases.length > 0 ? (
                recentCanvases.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => navigate(`/labs/canvas/${c.id}`)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <img
                      src={c.thumbnail_url || 'https://img.usecurling.com/p/80/80?q=artwork'}
                      alt={c.title}
                      className="h-6 w-6 shrink-0 rounded object-cover"
                    />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                      {c.title}
                    </span>
                  </button>
                ))
              ) : (
                <>
                  <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                    <img
                      src="https://img.usecurling.com/p/80/80?q=matcha+drink&color=green"
                      alt="Matcha Rengō EP.1"
                      className="h-6 w-6 shrink-0 rounded object-cover"
                    />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                      Matcha Rengō EP.1
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                    <img
                      src="https://img.usecurling.com/p/80/80?q=storyboard+sketch&color=purple"
                      alt="Criação do quadro inicial do storyboard"
                      className="h-6 w-6 shrink-0 rounded object-cover"
                    />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                      Criação do quadro inicial...
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                    <img
                      src="https://img.usecurling.com/p/80/80?q=lesson+plan&color=orange"
                      alt="Pedido de plano de aula"
                      className="h-6 w-6 shrink-0 rounded object-cover"
                    />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                      Pedido de plano de aula...
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                    <img
                      src="https://img.usecurling.com/p/80/80?q=abstract+art&color=gray"
                      alt="Projeto sem título"
                      className="h-6 w-6 shrink-0 rounded object-cover"
                    />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                      Projeto sem título
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Link "Ver tudo →" */}
            <button
              onClick={() => {
                if (recentCanvases.length > 0) {
                  navigate(`/labs/canvas/${recentCanvases[0].id}`)
                } else {
                  handleNewCanvas()
                }
              }}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Ver tudo →
            </button>
          </div>
        </div>

        {/* Rodapé da sidebar: avatar + nome do usuário logado */}
        <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <ProfileAvatar user={user} className="h-8 w-8 shrink-0 text-xs" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-zinc-900 dark:text-white">
                  {userDisplayName}
                </p>
                <p className="text-[10px] text-zinc-400">Plano Gratuito</p>
              </div>
            </div>
            <button
              onClick={() =>
                toast({
                  title: 'Plano Pro',
                  description: 'Upgrades de créditos e modelos em alta resolução.',
                })
              }
              aria-label="Opções Pro"
              className="grid h-7 w-7 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------------------------ */}
      {/* ÁREA PRINCIPAL DO ESTÚDIO                                          */}
      {/* ------------------------------------------------------------------ */}
      <main className="flex-1 overflow-x-hidden p-4 md:p-6 lg:p-8">
        {/* ABAS DE NAVEGAÇÃO NO TOPO (Pílula azul na ativa: Início, Destaques, Inspire-se, Genspark Magia, Estúdio de Anúncios) */}
        <header className="mb-5 flex flex-wrap items-center justify-center gap-2 sm:gap-4 border-b border-zinc-200/80 pb-3 text-sm font-medium dark:border-zinc-800">
          <button
            onClick={() => handleTabClick('inicio')}
            className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-bold transition ${
              topTab === 'inicio'
                ? 'border border-blue-500 bg-transparent text-blue-600 shadow-sm dark:border-blue-400 dark:text-blue-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Início
          </button>
          <button
            onClick={() => handleTabClick('destaques')}
            className={`rounded-full px-3 py-1.5 text-xs sm:text-sm font-semibold transition ${
              topTab === 'destaques'
                ? 'border border-blue-500 bg-transparent text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Destaques
          </button>
          <button
            onClick={() => handleTabClick('inspire-se')}
            className={`rounded-full px-3 py-1.5 text-xs sm:text-sm font-semibold transition ${
              topTab === 'inspire-se'
                ? 'border border-blue-500 bg-transparent text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Inspire-se
          </button>
          <button
            onClick={() => handleTabClick('magia')}
            className={`rounded-full px-3 py-1.5 text-xs sm:text-sm font-semibold transition ${
              topTab === 'magia'
                ? 'border border-blue-500 bg-transparent text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Genspark Magia
          </button>
          <button
            onClick={() => handleTabClick('anuncios')}
            className={`rounded-full px-3 py-1.5 text-xs sm:text-sm font-semibold transition ${
              topTab === 'anuncios'
                ? 'border border-blue-500 bg-transparent text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Estúdio de Anúncios
          </button>
        </header>

        {/* ------------------------------------------------------------------ */}
        {/* 2. CARROSSEL HERO NO TOPO                                          */}
        {/* ------------------------------------------------------------------ */}
        <section
          ref={heroRef}
          className="relative mb-6 overflow-hidden rounded-3xl bg-zinc-900 text-white shadow-xl"
        >
          <div className="relative aspect-[16/8] md:aspect-[21/8] w-full overflow-hidden">
            <img
              src={currentHero.bgImage}
              alt={currentHero.title}
              className="h-full w-full object-cover brightness-[0.72] transition-all duration-700 ease-in-out"
            />
            {/* Gradientes e Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/30" />

            {/* Conteúdo Central Sobreposto */}
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
              {currentHero.tag && (
                <span className="mb-2 rounded-full bg-white/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider backdrop-blur-md">
                  {currentHero.tag}
                </span>
              )}
              <h2 className="whitespace-pre-line text-2xl font-black tracking-tight sm:text-4xl md:text-5xl drop-shadow-lg">
                {currentHero.title}
              </h2>
              {currentHero.subtitle && (
                <p className="mt-2 max-w-xl text-xs sm:text-sm text-zinc-200">
                  {currentHero.subtitle}
                </p>
              )}
              <div className="mt-5">
                <Button
                  onClick={() => handleUseHeroSlide(currentHero)}
                  className="rounded-full bg-zinc-900/80 px-6 font-bold text-white shadow-xl backdrop-blur border border-white/20 hover:bg-zinc-950 hover:scale-105 transition"
                >
                  {currentHero.buttonText}
                </Button>
              </div>
            </div>

            {/* Setas de navegação do hero ‹ › */}
            <button
              onClick={prevHero}
              aria-label="Modelo anterior"
              className="absolute left-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-zinc-950 shadow-md backdrop-blur transition hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={nextHero}
              aria-label="Próximo modelo"
              className="absolute right-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-zinc-950 shadow-md backdrop-blur transition hover:bg-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Marcadores de página (dots) - o ativo é maior */}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
              {HERO_SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setHeroIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === heroIndex % HERO_SLIDES.length
                      ? 'w-7 bg-white'
                      : 'w-1.5 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* 3. CAIXA DE PROMPT GRANDE, ARREDONDADA E FLUTUANTE                  */}
        {/* ------------------------------------------------------------------ */}
        <section className="mb-10 rounded-3xl border border-zinc-200/90 bg-white p-4 sm:p-5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
          {/* Abas com ícones: Geral (ativa, negrito), Vídeo, Imagem, Áudio, 3D */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveMediaTab('geral')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'geral'
                  ? 'bg-zinc-100 text-zinc-900 font-extrabold dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Geral
            </button>
            <button
              onClick={() => setActiveMediaTab('video')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'video'
                  ? 'bg-zinc-100 text-zinc-900 font-extrabold dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Video className="h-4 w-4" />
              Vídeo
            </button>
            <button
              onClick={() => setActiveMediaTab('imagem')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'imagem'
                  ? 'bg-zinc-100 text-zinc-900 font-extrabold dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <ImageIcon className="h-4 w-4" />
              Imagem
            </button>
            <button
              onClick={() => setActiveMediaTab('audio')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'audio'
                  ? 'bg-zinc-100 text-zinc-900 font-extrabold dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Music className="h-4 w-4" />
              Áudio
            </button>
            <button
              onClick={() => setActiveMediaTab('3d')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === '3d'
                  ? 'bg-zinc-100 text-zinc-900 font-extrabold dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Box className="h-4 w-4" />
              3D
            </button>
            <button
              onClick={() => setActiveMediaTab('criativos')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'criativos'
                  ? 'bg-zinc-100 text-zinc-900 font-extrabold dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Megaphone className="h-4 w-4" />
              Criativos
            </button>
          </div>

          {/* Modo Criativos: gerador de variações de anúncio (headline/corpo/CTA) */}
          {activeMediaTab === 'criativos' ? (
            <LabsCreativesMode
              sectionRef={undefined as never}
              isAuthenticated={!!user}
              onUse={handleCreativeUse}
            />
          ) : (
            <>
              {/* Campo de Texto Principal com placeholder verbatim */}
              <div className="relative">
                <textarea
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Descreva o que você quer criar."
                  rows={3}
                  className="w-full resize-none border-none bg-transparent p-2 text-sm md:text-base text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
                />
              </div>

              {/* Se houver arquivo local ou do Google Drive selecionado, mostra tag */}
              {selectedLocalFile && (
                <div className="mb-2 flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-1.5 text-xs text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Anexo local: {selectedLocalFile.name}</span>
                  <button
                    onClick={() => setSelectedLocalFile(null)}
                    className="ml-auto text-xs font-bold hover:underline"
                  >
                    Remover
                  </button>
                </div>
              )}
              {selectedGdriveFile && (
                <div className="mb-2 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <Cloud className="h-3.5 w-3.5 text-amber-600" />
                  <span>Anexo do Google Drive: {selectedGdriveFile.name}</span>
                  <button
                    onClick={() => setSelectedGdriveFile(null)}
                    className="ml-auto text-xs font-bold hover:underline"
                  >
                    Remover
                  </button>
                </div>
              )}

              {/* Barra inferior: Botão "+" com menu suspenso verbatim, seletor Standard e botão Gerar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                {/* Botão "+" circular no canto inferior esquerdo com menu suspenso */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      aria-label="Adicionar referência ou recurso"
                      className="grid h-8 w-8 place-items-center rounded-full border border-zinc-300 text-zinc-700 shadow-sm transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56 p-1.5">
                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('local')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <FileUp className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                      Procurar Arquivos Locais
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('ai_drive')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <HardDrive className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                      Escolher do AI Drive
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('gdrive')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <Cloud className="h-4 w-4 text-amber-500" />
                      Escolher do Google Drive
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('sharepoint')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <Share2 className="h-4 w-4 text-teal-600" />
                      Escolher do SharePoint
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('capture')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <Globe className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                      Capturar elemento web
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('skills')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <Sliders className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                      Habilidades
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('templates')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <LayoutGrid className="h-4 w-4 text-violet-600" />
                      Galeria de templates
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handlePlusMenuItem('bible')}
                      className="cursor-pointer gap-2.5 text-xs font-medium"
                    >
                      <BookOpen className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                      Bíblia de história
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Canto inferior direito: seletor "Standard" e botão escuro "Gerar" */}
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-full border-zinc-200 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
                      >
                        <Layers className="mr-1.5 h-3.5 w-3.5 text-zinc-500" />
                        {quality === 'standard'
                          ? 'Standard'
                          : quality === 'hd'
                            ? 'HD 1080p'
                            : 'Ultra 4K'}
                        <ChevronDown className="ml-1 h-3 w-3 text-zinc-400" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36">
                      <DropdownMenuItem onClick={() => setQuality('standard')}>
                        Standard
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setQuality('hd')}>HD 1080p</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setQuality('ultra')}>
                        Ultra 4K
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button
                    onClick={handleGenerate}
                    disabled={isCreating}
                    className="h-8 rounded-full bg-zinc-800 px-5 text-xs font-bold text-white transition hover:bg-zinc-950 dark:bg-zinc-200 dark:text-zinc-950 dark:hover:bg-white"
                  >
                    {isCreating ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                    Gerar
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* 4. CARDS DE MODELO ABAIXO DO CARROSSEL (GRADE 2 COLUNAS)           */}
        {/* ------------------------------------------------------------------ */}
        <section ref={modelsRef} className="mb-12">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {MODEL_CARDS.map((model) => (
              <div
                key={model.id}
                onClick={() => handleSelectModelCard(model)}
                className="group relative cursor-pointer overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
              >
                {/* Cabeçalho do Card: Ícone à esquerda e Badge de Tipo à direita */}
                <div className="mb-3 flex items-center justify-between">
                  <div
                    className={`grid h-10 w-10 place-items-center rounded-xl ${model.iconColor} text-white shadow-sm`}
                  >
                    {model.mediaType === 'video' ? (
                      <Video className="h-5 w-5" />
                    ) : (
                      <Box className="h-5 w-5" />
                    )}
                  </div>
                  <span className="rounded-md border border-zinc-200 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                    {model.typeLabel}
                  </span>
                </div>

                {/* Nome do Modelo + Badge colorido NOVO ou EM ALTA */}
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-zinc-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                    {model.title}
                  </h3>
                  {model.badgeType === 'novo' ? (
                    <Badge className="bg-blue-600 text-[10px] font-black text-white hover:bg-blue-700">
                      NOVO
                    </Badge>
                  ) : (
                    <Badge className="bg-rose-500 text-[10px] font-black text-white hover:bg-rose-600">
                      EM ALTA
                    </Badge>
                  )}
                </div>

                {/* Descrição curta verbatim */}
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{model.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* 5. SEÇÃO "INSPIRE-SE" COM FILTRO, BUSCA E GRADE DE TEMPLATES       */}
        {/* ------------------------------------------------------------------ */}
        <section ref={inspireRef} className="mb-14">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">
                Inspire-se
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Explore criações de outros usuários e use como ponto de partida.
              </p>
            </div>

            {/* Campo "Pesquisar trabalhos" verbatim */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar trabalhos"
                className="h-9 rounded-full pl-8 text-xs"
              />
            </div>
          </div>

          {/* Abas: Para você / Vídeo / Imagem / Áudio / 3D / HTML */}
          <div className="mb-6 flex flex-wrap items-center gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <button
              onClick={() => setInspireTab('todos')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'todos'
                  ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              Para você
            </button>
            <button
              onClick={() => setInspireTab('video')}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'video'
                  ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Video className="h-3 w-3" />
              Vídeo
            </button>
            <button
              onClick={() => setInspireTab('imagem')}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'imagem'
                  ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <ImageIcon className="h-3 w-3" />
              Imagem
            </button>
            <button
              onClick={() => setInspireTab('audio')}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'audio'
                  ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Music className="h-3 w-3" />
              Áudio
            </button>
            <button
              onClick={() => setInspireTab('3d')}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                inspireTab === '3d'
                  ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Box className="h-3 w-3" />
              3D
            </button>
            <button
              onClick={() => setInspireTab('html')}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'html'
                  ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Zap className="h-3 w-3" />
              HTML
            </button>
          </div>

          {/* Grade de templates da comunidade */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredInspirations.slice(0, visibleInspireCount).map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  setPromptText(item.prompt_template || item.title)
                  if (['video', 'imagem', 'audio', '3d'].includes(item.media_type)) {
                    setActiveMediaTab(item.media_type as any)
                  }
                  toast({
                    title: `Template carregado: ${item.title}`,
                    description: 'Clique em Gerar para produzir sua versão.',
                  })
                  window.scrollTo({ top: 120, behavior: 'smooth' })
                }}
                className="group cursor-pointer overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                  <img
                    src={item.thumbnail_url || 'https://img.usecurling.com/p/600/400?q=creative'}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute left-2 top-2 flex items-center gap-1.5">
                    <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase text-white backdrop-blur">
                      {item.media_type}
                    </span>
                    {item.badge && (
                      <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {item.badge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3">
                  <h4 className="text-xs font-bold text-zinc-900 line-clamp-1 group-hover:text-blue-600 dark:text-zinc-100 dark:group-hover:text-blue-400">
                    {item.title}
                  </h4>
                  {item.description && (
                    <p className="mt-1 text-[11px] text-zinc-500 line-clamp-1 dark:text-zinc-400">
                      {item.description}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-400">
                    <span>{item.author_name || 'Ctlabs Comunidade'}</span>
                    <span>{item.likes_count ? `${item.likes_count} curtidas` : 'Popular'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Link "Ver mais" que carrega mais itens */}
          {visibleInspireCount < filteredInspirations.length && (
            <div className="mt-6 text-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVisibleInspireCount((prev) => prev + 12)}
                className="rounded-full px-6 text-xs font-bold"
              >
                Ver mais criações ({filteredInspirations.length - visibleInspireCount} restantes)
              </Button>
            </div>
          )}
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* 6. SEÇÃO "GENSPARK MAGIA" (NOVO)                                   */}
        {/* ------------------------------------------------------------------ */}
        <section ref={magiaRef} className="mb-14">
          <div className="mb-5">
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">
                Genspark Magia
              </h3>
              <Badge className="bg-blue-600 text-[10px] font-bold text-white">NOVO</Badge>
            </div>
            {/* Subtítulo verbatim */}
            <p className="mt-1 max-w-2xl text-xs text-zinc-500 dark:text-zinc-400">
              Cada movimento fica; o resto é com você. Use pessoas, cenários ou produtos seus —
              troque um ou os três.
            </p>
          </div>

          {/* Grade de tiles "Personagem + cenário" com botão "Recriar" */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MAGIA_TILES.map((tile) => (
              <div
                key={tile.id}
                className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="relative aspect-[16/11] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                  <img
                    src={tile.thumbnail}
                    alt={tile.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute left-2.5 top-2.5">
                    <span className="rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                      {tile.tag}
                    </span>
                  </div>
                </div>

                <div className="p-3.5">
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-white line-clamp-1">
                    {tile.title}
                  </h4>
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2">
                    {tile.prompt}
                  </p>
                  <div className="mt-3">
                    <Button
                      size="sm"
                      onClick={() => handleRecreate(tile)}
                      disabled={isCreating}
                      className="w-full rounded-xl bg-zinc-900 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      Recriar
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* 7. SEÇÃO "ESTÚDIO DE ANÚNCIOS" (NOVO)                               */}
        {/* ------------------------------------------------------------------ */}
        <section ref={anunciosRef} className="mb-14">
          <div className="mb-5">
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">
                Estúdio de Anúncios
              </h3>
              <Badge className="bg-emerald-600 text-[10px] font-bold text-white">UGC</Badge>
            </div>
            {/* Subtítulo verbatim */}
            <p className="mt-1 max-w-2xl text-xs text-zinc-500 dark:text-zinc-400">
              Anúncios UGC que vendem. Cada gesto e cada pausa ficam; use seu produto, seu
              apresentador e seu cenário.
            </p>
          </div>

          {/* Tiles de Categoria: Beleza, Bem-estar, Esportes, Moda, Comidas e bebidas, Casa */}
          <div className="mb-6 flex flex-wrap items-center gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <button
              onClick={() => setSelectedAdCategory('Todas')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedAdCategory === 'Todas'
                  ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              Todas
            </button>
            {ANUNCIOS_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedAdCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedAdCategory === cat
                    ? 'bg-zinc-900 font-bold text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Grade de templates de Anúncios UGC com botão "Recriar" */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAnuncios.map((ad) => (
              <div
                key={ad.id}
                className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                  <img
                    src={ad.thumbnail}
                    alt={ad.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      {ad.category}
                    </span>
                    <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                      {ad.duration}
                    </span>
                  </div>
                </div>

                <div className="p-4">
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-white">{ad.title}</h4>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                    {ad.prompt}
                  </p>
                  <div className="mt-3.5">
                    <Button
                      size="sm"
                      onClick={() => handleRecreate(ad)}
                      disabled={isCreating}
                      className="w-full rounded-xl bg-zinc-900 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      Recriar
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
