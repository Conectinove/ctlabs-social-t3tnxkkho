import { useState, useEffect } from 'react'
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
  Flame,
  FileCode,
  SlidersHorizontal,
  Loader2,
  Info,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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

export default function LabsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const navigate = useNavigate()

  // Navegação de abas no topo da área principal
  const [topTab, setTopTab] = useState<
    'inicio' | 'destaques' | 'inspire-se' | 'magia' | 'anuncios'
  >('inicio')

  // Prompt central
  const [activeMediaTab, setActiveMediaTab] = useState<
    'geral' | 'video' | 'imagem' | 'audio' | '3d'
  >('geral')
  const [promptText, setPromptText] = useState('')
  const [quality, setQuality] = useState<LabsQuality>('standard')
  const [isCreating, setIsCreating] = useState(false)

  // Dados do banco
  const [recentCanvases, setRecentCanvases] = useState<LabsCanvas[]>([])
  const [featuredTemplates, setFeaturedTemplates] = useState<LabsTemplate[]>([])
  const [toolCards, setToolCards] = useState<LabsTemplate[]>([])
  const [inspireTemplates, setInspireTemplates] = useState<LabsTemplate[]>([])

  // Carrossel hero de modelos
  const [heroIndex, setHeroIndex] = useState(0)

  // Filtros da seção Inspire-se
  const [inspireTab, setInspireTab] = useState<
    'todos' | 'video' | 'imagem' | 'audio' | '3d' | 'html'
  >('todos')
  const [searchQuery, setSearchQuery] = useState('')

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
      const list = await getRecentCanvases(8)
      setRecentCanvases(list)
    } catch {
      setRecentCanvases([])
    }
  }

  const loadTemplates = async () => {
    try {
      const [destaques, ferramentas, inspira, todosTemplates] = await Promise.all([
        getLabsTemplates({ category: 'destaque' }),
        getLabsTemplates({ category: 'ferramenta', limit: 20 }),
        getLabsTemplates({ category: 'inspire_se', limit: 40 }),
        getLabsTemplates({ limit: 60 }),
      ])
      // Junta todos os templates que não sejam ferramentas de sistema para a grade de inspiração
      const allCommunity = todosTemplates.length > 0 ? todosTemplates : inspira
      setFeaturedTemplates(destaques)
      setToolCards(ferramentas)
      setInspireTemplates(allCommunity)
    } catch {
      // tolerante a falhas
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
        title: 'Novo Canvas Sem Título',
        prompt: '',
        media_type: activeMediaTab,
        quality,
        status: 'rascunho',
      })
      toast({
        title: 'Novo canvas criado!',
        description: 'Seu espaço criativo está pronto.',
      })
      navigate(`/labs/canvas/${created.id}`)
    } catch (err) {
      toast({
        title: 'Erro ao criar canvas',
        description: 'Não foi possível salvar o novo projeto.',
        variant: 'destructive',
      })
    } finally {
      setIsCreating(false)
    }
  }

  // Ação: Botão "Gerar"
  const handleGenerate = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!promptText.trim()) {
      toast({
        title: 'Digite uma descrição',
        description: 'Informe o que você deseja criar com IA no estúdio.',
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
          prompt: promptClean,
          media_type: activeMediaTab,
          quality,
        })

        toast({
          title: result.provider === 'openai' ? 'Gerado com sucesso via OpenAI!' : 'Canvas criado!',
          description: result.message,
        })

        setPromptText('')
        if (result.canvas?.id) {
          navigate(`/labs/canvas/${result.canvas.id}`)
        } else {
          loadRecentCanvases()
        }
      } else {
        // Vídeo, Áudio e 3D: fila demonstrativa com aviso honesto
        const created = await createLabsCanvas({
          prompt: promptClean,
          media_type: activeMediaTab,
          quality,
          status: 'fila_demo',
        })

        toast({
          title: 'Geração demonstrativa enfileirada',
          description:
            'Aviso: Geração real deste formato (Vídeo/Áudio/3D) não está disponível nesta plataforma. Mockup de pré-visualização pronto no canvas.',
        })
        setPromptText('')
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

  // Ação: Usar modelo do hero
  const handleUseHeroTemplate = async (template?: LabsTemplate) => {
    const target = template || currentHero
    if (!target) return

    setPromptText(target.prompt_template || target.title)
    if (['video', 'imagem', 'audio', '3d'].includes(target.media_type)) {
      setActiveMediaTab(target.media_type as 'video' | 'imagem' | 'audio' | '3d')
    }
    toast({
      title: `Modelo "${target.title}" carregado`,
      description: 'Edite o prompt ou clique em Gerar para criar seu canvas.',
    })
    window.scrollTo({ top: 320, behavior: 'smooth' })
  }

  const currentHero =
    featuredTemplates.length > 0
      ? featuredTemplates[heroIndex % featuredTemplates.length]
      : {
          id: 'hero-fallback',
          title: 'Anúncio promocional',
          description: 'Vídeo cinemático de calçado esportivo em cenário urbano realista',
          prompt_template:
            'Vídeo cinemático de tênis esportivo laranja correndo na rua, iluminação dourada e reflexos dinâmicos',
          thumbnail_url: 'https://img.usecurling.com/p/1200/600?q=sneakers&color=orange',
          badge: 'EM ALTA',
          media_type: 'video' as LabsMediaType,
          category: 'destaque' as const,
          likes_count: 320,
          created: new Date().toISOString(),
          updated: new Date().toISOString(),
        }

  const prevHero = () => {
    const count = featuredTemplates.length || 1
    setHeroIndex((prev) => (prev - 1 + count) % count)
  }

  const nextHero = () => {
    const count = featuredTemplates.length || 1
    setHeroIndex((prev) => (prev + 1) % count)
  }

  // Filtragem da seção Inspire-se
  const filteredInspirations = inspireTemplates.filter((item) => {
    const matchesTab = inspireTab === 'todos' ? true : item.media_type === inspireTab
    const matchesSearch =
      !searchQuery.trim() ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(searchQuery.toLowerCase())
    return matchesTab && matchesSearch
  })

  return (
    <div className="flex min-h-[calc(100vh-68px)] w-full bg-[#fafafa] dark:bg-zinc-950">
      {/* ------------------------------------------------------------------ */}
      {/* SIDEBAR ESQUERDA DO LABS STUDIO                                    */}
      {/* ------------------------------------------------------------------ */}
      <aside className="sticky top-[68px] hidden h-[calc(100vh-68px)] w-64 shrink-0 flex-col border-r border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 md:flex">
        {/* Título & Badge */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-violet-100 text-[#4d0cff] dark:bg-violet-950/60 dark:text-violet-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight text-zinc-900 dark:text-white">
                Ctlabs Labs
              </h1>
              <p className="text-[10px] text-zinc-400">AI Media Studio</p>
            </div>
          </div>
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            PRO
          </span>
        </div>

        {/* Botão Destacado: + Novo Canvas */}
        <Button
          onClick={handleNewCanvas}
          disabled={isCreating}
          className="h-11 w-full rounded-2xl bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 font-bold text-white shadow-md transition hover:opacity-95 dark:from-zinc-100 dark:via-zinc-200 dark:to-zinc-100 dark:text-zinc-950"
        >
          {isCreating ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-2 h-4 w-4" />
          )}
          Novo canvas
        </Button>

        {/* Aviso de quota estilo Genspark */}
        <div className="mt-2 px-1 text-[11px] text-rose-500 dark:text-rose-400">
          Você atingiu o limite de uso gratuito hoje
        </div>

        {/* Navegação principal do Labs */}
        <nav className="mt-5 space-y-1">
          <button
            onClick={() => setTopTab('inicio')}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              topTab === 'inicio'
                ? 'bg-zinc-100 font-bold text-zinc-900 dark:bg-zinc-800 dark:text-white'
                : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 dark:hover:bg-zinc-800/50'
            }`}
          >
            <Home className="h-4 w-4" />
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
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-900 dark:hover:bg-zinc-800/50"
          >
            <FolderKanban className="h-4 w-4" />
            Projetos
          </button>
          <button
            onClick={() => setTopTab('magia')}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-900 dark:hover:bg-zinc-800/50"
          >
            <Wand2 className="h-4 w-4" />
            Skills
          </button>
          <button
            onClick={() => setTopTab('inspire-se')}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-900 dark:hover:bg-zinc-800/50"
          >
            <Palette className="h-4 w-4" />
            Estilos
          </button>
          <button
            onClick={() => navigate('/diretrizes')}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-900 dark:hover:bg-zinc-800/50"
          >
            <HelpCircle className="h-4 w-4" />
            Central de Ajuda
          </button>
        </nav>

        {/* Seção Recentes */}
        <div className="mt-6 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between px-2 pb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Recentes
            </span>
          </div>

          <div className="space-y-1">
            {recentCanvases.length === 0 ? (
              <p className="px-2 text-[11px] text-zinc-400">
                Nenhum projeto ainda. Crie seu primeiro canvas!
              </p>
            ) : (
              recentCanvases.map((c) => (
                <button
                  key={c.id}
                  onClick={() => navigate(`/labs/canvas/${c.id}`)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <img
                    src={c.thumbnail_url || 'https://img.usecurling.com/p/80/80?q=creative+canvas'}
                    alt={c.title}
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-zinc-200 dark:ring-zinc-800 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      {c.title}
                    </p>
                    <span className="text-[10px] text-zinc-400 capitalize">{c.media_type}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Rodapé: Usuário autenticado */}
        <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
          {user ? (
            <div className="flex items-center justify-between">
              <button
                onClick={() => navigate(`/perfil/${user.id}`)}
                className="flex items-center gap-2.5 text-left"
              >
                <ProfileAvatar user={user} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-zinc-900 dark:text-white">
                    {user.name || user.username}
                  </p>
                  <p className="text-[10px] text-zinc-400">Criador Labs</p>
                </div>
              </button>
              <button
                onClick={() => navigate('/configuracoes')}
                className="grid h-8 w-8 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                title="Configurações do Estúdio"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Button
              onClick={() => openAuth('login')}
              variant="outline"
              size="sm"
              className="w-full rounded-xl text-xs font-bold"
            >
              Conectar conta
            </Button>
          )}
        </div>
      </aside>

      {/* ------------------------------------------------------------------ */}
      {/* ÁREA PRINCIPAL DO ESTÚDIO                                          */}
      {/* ------------------------------------------------------------------ */}
      <main className="flex-1 overflow-x-hidden p-4 md:p-6 lg:p-8">
        {/* Topo com Abas Centrais estilo Genspark */}
        <header className="mb-6 flex flex-wrap items-center justify-center gap-2 md:gap-6 border-b border-zinc-200/60 pb-3 dark:border-zinc-800">
          <button
            onClick={() => setTopTab('inicio')}
            className={`text-sm font-semibold transition pb-1 ${
              topTab === 'inicio'
                ? 'border-b-2 border-zinc-950 font-bold text-zinc-950 dark:border-white dark:text-white'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
            }`}
          >
            Início
          </button>
          <button
            onClick={() => setTopTab('destaques')}
            className={`text-sm font-semibold transition pb-1 ${
              topTab === 'destaques'
                ? 'border-b-2 border-zinc-950 font-bold text-zinc-950 dark:border-white dark:text-white'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
            }`}
          >
            Destaques
          </button>
          <button
            onClick={() => setTopTab('inspire-se')}
            className={`text-sm font-semibold transition pb-1 ${
              topTab === 'inspire-se'
                ? 'border-b-2 border-zinc-950 font-bold text-zinc-950 dark:border-white dark:text-white'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
            }`}
          >
            Inspire-se
          </button>
          <button
            onClick={() => setTopTab('magia')}
            className={`text-sm font-semibold transition pb-1 ${
              topTab === 'magia'
                ? 'border-b-2 border-zinc-950 font-bold text-zinc-950 dark:border-white dark:text-white'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
            }`}
          >
            Ctlabs Magia
          </button>
          <button
            onClick={() => setTopTab('anuncios')}
            className={`text-sm font-semibold transition pb-1 ${
              topTab === 'anuncios'
                ? 'border-b-2 border-zinc-950 font-bold text-zinc-950 dark:border-white dark:text-white'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
            }`}
          >
            Estúdio de Anúncios
          </button>
        </header>

        {/* ------------------------------------------------------------------ */}
        {/* HERO / CARROSSEL DE MODELOS EM DESTAQUE                             */}
        {/* ------------------------------------------------------------------ */}
        <section className="relative mb-6 overflow-hidden rounded-3xl bg-zinc-900 text-white shadow-xl">
          <div className="relative aspect-[16/7] md:aspect-[21/8] w-full overflow-hidden">
            <img
              src={
                currentHero.thumbnail_url ||
                'https://img.usecurling.com/p/1200/600?q=sneakers&color=orange'
              }
              alt={currentHero.title}
              className="h-full w-full object-cover brightness-[0.75] transition-all duration-700 ease-in-out"
            />
            {/* Gradientes e Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

            {/* Conteúdo Central Sobreposto */}
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
              {currentHero.badge && (
                <span className="mb-2 rounded-full bg-white/20 px-3 py-1 text-xs font-black uppercase tracking-wider backdrop-blur-md">
                  {currentHero.badge}
                </span>
              )}
              <h2 className="text-2xl font-black tracking-tight sm:text-4xl md:text-5xl drop-shadow-md">
                {currentHero.title}
              </h2>
              {currentHero.description && (
                <p className="mt-2 max-w-xl text-xs sm:text-sm text-zinc-200 line-clamp-2">
                  {currentHero.description}
                </p>
              )}
              <div className="mt-5">
                <Button
                  onClick={() => handleUseHeroTemplate(currentHero as LabsTemplate)}
                  className="rounded-full bg-white/90 px-6 font-bold text-zinc-950 shadow-lg backdrop-blur hover:bg-white hover:scale-105 transition"
                >
                  Usar este modelo
                </Button>
              </div>
            </div>

            {/* Setas de navegação do hero */}
            <button
              onClick={prevHero}
              aria-label="Modelo anterior"
              className="absolute left-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-zinc-950 shadow backdrop-blur transition hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={nextHero}
              aria-label="Próximo modelo"
              className="absolute right-4 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-zinc-950 shadow backdrop-blur transition hover:bg-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Marcadores de página (dots) */}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
              {(featuredTemplates.length > 0 ? featuredTemplates : [1, 2, 3]).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === heroIndex % (featuredTemplates.length || 3)
                      ? 'w-6 bg-white'
                      : 'w-1.5 bg-white/40'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* GRANDE CAIXA DE PROMPT CENTRAL ESTILO GENSPARK                      */}
        {/* ------------------------------------------------------------------ */}
        <section className="mb-10 rounded-3xl border border-zinc-200 bg-white p-4 sm:p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {/* Abas Superiores do Prompt: Geral / Vídeo / Imagem / Áudio / 3D */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setActiveMediaTab('geral')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'geral'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Geral
            </button>
            <button
              onClick={() => setActiveMediaTab('video')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'video'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              Vídeo
            </button>
            <button
              onClick={() => setActiveMediaTab('imagem')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'imagem'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Imagem
            </button>
            <button
              onClick={() => setActiveMediaTab('audio')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === 'audio'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              Áudio
            </button>
            <button
              onClick={() => setActiveMediaTab('3d')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeMediaTab === '3d'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D
            </button>
          </div>

          {/* Campo de Texto Principal do Prompt */}
          <div className="relative">
            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Descreva o que você quer criar."
              rows={3}
              className="w-full resize-none border-none bg-transparent p-2 text-sm md:text-base text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
            />
          </div>

          {/* Barra Inferior com Anexos, Seletor de Qualidade e Botão Gerar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  toast({
                    title: 'Upload de referência',
                    description: 'Anexo de imagem de apoio simulado no estúdio Ctlabs.',
                  })
                }
                className="h-9 w-9 rounded-full border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
                title="Adicionar anexo ou imagem de referência"
              >
                <Plus className="h-4 w-4" />
              </Button>
              <span className="hidden text-xs text-zinc-400 sm:inline">Anexar referência</span>
            </div>

            <div className="flex items-center gap-2">
              {/* Seletor de Qualidade (Standard) */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 rounded-full border-zinc-200 text-xs font-semibold dark:border-zinc-700"
                  >
                    <Layers className="mr-1.5 h-3.5 w-3.5 text-zinc-500" />
                    {quality === 'standard'
                      ? 'Standard'
                      : quality === 'hd'
                        ? 'HD 1080p'
                        : 'Ultra 4K'}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-36">
                  <DropdownMenuItem onClick={() => setQuality('standard')}>
                    Standard
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setQuality('hd')}>HD 1080p</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setQuality('ultra')}>Ultra 4K</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Botão Gerar */}
              <Button
                onClick={handleGenerate}
                disabled={isCreating}
                className="h-9 rounded-full bg-zinc-800 px-5 font-bold text-white transition hover:bg-zinc-950 dark:bg-zinc-200 dark:text-zinc-950 dark:hover:bg-white"
              >
                {isCreating ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                Gerar
              </Button>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* SEÇÃO DE FERRAMENTAS EM CARDS (Geração Rápida, Agente de Vídeo...)  */}
        {/* ------------------------------------------------------------------ */}
        <section className="mb-12">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-black tracking-tight text-zinc-900 dark:text-white">
              Ferramentas Criativas
            </h3>
            <span className="text-xs text-zinc-400">Modelos Ctlabs</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {toolCards.map((tool) => (
              <div
                key={tool.id}
                onClick={() => handleUseHeroTemplate(tool)}
                className="group relative cursor-pointer overflow-hidden rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold capitalize text-zinc-400">
                    {tool.media_type}
                  </span>
                  {tool.badge && (
                    <Badge
                      className={`text-[10px] font-black ${
                        tool.badge.includes('NOVO')
                          ? 'bg-blue-500 text-white'
                          : 'bg-rose-500 text-white'
                      }`}
                    >
                      {tool.badge}
                    </Badge>
                  )}
                </div>

                <div className="relative mb-3 h-28 w-full overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                  <img
                    src={tool.thumbnail_url || 'https://img.usecurling.com/p/400/300?q=digital+art'}
                    alt={tool.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                <h4 className="text-sm font-bold text-zinc-900 group-hover:text-[#4d0cff] dark:text-zinc-100 dark:group-hover:text-violet-400">
                  {tool.title}
                </h4>
                <p className="mt-1 text-xs text-zinc-500 line-clamp-2 dark:text-zinc-400">
                  {tool.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* SEÇÃO "INSPIRE-SE" COM FILTRO E BUSCA                               */}
        {/* ------------------------------------------------------------------ */}
        <section className="mb-8">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xl font-black tracking-tight text-zinc-900 dark:text-white">
                Inspire-se
              </h3>
              <p className="text-xs text-zinc-500">
                Criações da comunidade Ctlabs para explorar, remixar e criar novos canvases.
              </p>
            </div>

            {/* Busca */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar inspiração..."
                className="h-9 rounded-full pl-8 text-xs"
              />
            </div>
          </div>

          {/* Abas de filtro: Para você (todos) / Vídeo / Imagem / Áudio / 3D / HTML */}
          <div className="mb-6 flex flex-wrap items-center gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <button
              onClick={() => setInspireTab('todos')}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'todos'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              Para você
            </button>
            <button
              onClick={() => setInspireTab('video')}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'video'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Video className="h-3 w-3" />
              Vídeo
            </button>
            <button
              onClick={() => setInspireTab('imagem')}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'imagem'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <ImageIcon className="h-3 w-3" />
              Imagem
            </button>
            <button
              onClick={() => setInspireTab('audio')}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'audio'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Music className="h-3 w-3" />
              Áudio
            </button>
            <button
              onClick={() => setInspireTab('3d')}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                inspireTab === '3d'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Box className="h-3 w-3" />
              3D
            </button>
            <button
              onClick={() => setInspireTab('html')}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                inspireTab === 'html'
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <FileCode className="h-3 w-3" />
              HTML
            </button>
          </div>

          {/* Grade de Trabalhos */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3">
            {filteredInspirations.map((item) => (
              <div
                key={item.id}
                onClick={() => handleUseHeroTemplate(item)}
                className="group cursor-pointer overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                  <img
                    src={item.thumbnail_url || 'https://img.usecurling.com/p/600/400?q=creative'}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase text-white backdrop-blur">
                      {item.media_type}
                    </span>
                    {item.badge && (
                      <span className="rounded-md bg-[#4d0cff] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {item.badge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3.5">
                  <h4 className="text-sm font-bold text-zinc-900 group-hover:text-[#4d0cff] dark:text-zinc-100 dark:group-hover:text-violet-400">
                    {item.title}
                  </h4>
                  {item.description && (
                    <p className="mt-1 text-xs text-zinc-500 line-clamp-1 dark:text-zinc-400">
                      {item.description}
                    </p>
                  )}
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-400">
                    <span>{item.author_name || 'Ctlabs Comunidade'}</span>
                    <span>{item.likes_count ? `${item.likes_count} curtidas` : 'Popular'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredInspirations.length === 0 && (
            <div className="my-10 text-center text-sm text-zinc-400">
              Nenhuma criação encontrada nesta categoria.
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
