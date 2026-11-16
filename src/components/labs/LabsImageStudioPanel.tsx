// Painel de geração/edição avançada de imagens IA no Estúdio de canvas do /labs.
// Geração REAL via OpenAI do próprio usuário (execute OPENAI_CREATE_IMAGE), com
// proporção (DALL·E 3), qualidade, regenerar, variações (3 prompts via chat da IA),
// refino a partir de imagem existente e histórico persistido (labs_image_versions).
// Honestidade: sem OpenAI → ConnectorButton toolkit="openai"; sem ferramenta de
// edição por máscara nesta plataforma → aviso honesto, nunca fingimos.
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Image as ImageIcon,
  Download,
  Copy,
  Check,
  Loader2,
  Sparkles,
  Shuffle,
  Wand2,
  Layers,
  Info,
  Square,
  RectangleVertical,
  GalleryHorizontal,
  RefreshCw,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { toast } from '@/hooks/use-toast'
import {
  ImageStudioError,
  IMAGE_SIZES,
  IMAGE_QUALITIES,
  type ImageSizeId,
  type ImageQualityId,
  type GeneratedImage,
  generateImage,
  derivePromptVariations,
  refinePromptFromImage,
  saveImageVersion,
  listImageVersions,
} from '@/services/labsImageStudio'
import { NOT_CONNECTED_HINT } from '@/components/labs/labsAiJson'

interface LabsImageStudioPanelProps {
  canvasId: string
  /** Prompt sugerido ao abrir (vem do campo prompt do canvas). */
  initialPrompt?: string
  /** Registra a imagem no canvas (thumbnail_url) ao clicar em "Usar no canvas". */
  onUseInCanvas?: (url: string, prompt: string) => void
  /** Abre o CreatePostDialog com a imagem/texto (Usar no post). */
  onUseInPost?: (imageUrl: string, suggestedText?: string) => void
}

type Phase = 'idle' | 'generating' | 'not-connected' | 'error'

const QUALITY_BADGE: Record<string, string> = {
  standard: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  hd: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
}

const ORIGIN_LABEL: Record<string, string> = {
  original: 'Original',
  regenerada: 'Regenerada',
  variacao: 'Variação',
  refinada: 'Refinada',
}

export function LabsImageStudioPanel({
  canvasId,
  initialPrompt = '',
  onUseInCanvas,
  onUseInPost,
}: LabsImageStudioPanelProps) {
  const [prompt, setPrompt] = useState(initialPrompt)
  const [size, setSize] = useState<ImageSizeId>('1024x1024')
  const [quality, setQuality] = useState<ImageQualityId>('standard')
  const [refine, setRefine] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [statusMsg, setStatusMsg] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [versions, setVersions] = useState<GeneratedImage[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const busyRef = useRef(false)

  const loadHistory = useCallback(async () => {
    try {
      const list = await listImageVersions(canvasId)
      setVersions(list)
      setSelectedId((prev) => prev ?? list[0]?.id ?? null)
    } catch {
      // Histórico vazio ou indisponível: o painel segue usável para gerar.
      setVersions([])
    } finally {
      setLoadingHistory(false)
    }
  }, [canvasId])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const selected = versions.find((v) => v.id === selectedId) ?? versions[0] ?? null

  const register = useCallback(
    async (img: Omit<GeneratedImage, 'id' | 'created'>, created?: string) => {
      const full: GeneratedImage = {
        ...img,
        id: crypto.randomUUID(),
        created: created || new Date().toISOString(),
      }
      setVersions((prev) => [full, ...prev])
      setSelectedId(full.id)
      try {
        await saveImageVersion(canvasId, img)
      } catch {
        toast({
          title: 'Histórico não salvo',
          description: 'A imagem foi gerada, mas não ficou no histórico permanente.',
          variant: 'destructive',
        })
      }
      return full
    },
    [canvasId],
  )

  const runGenerate = useCallback(
    async (
      genPrompt: string,
      origin: 'original' | 'regenerada' | 'variacao' | 'refinada',
    ): Promise<GeneratedImage | null> => {
      if (busyRef.current) return null
      busyRef.current = true
      setPhase('generating')
      setStatusMsg(origin === 'variacao' ? 'Gerando variação…' : 'Gerando imagem…')
      try {
        const img = await generateImage({
          prompt: genPrompt,
          size,
          quality,
        })
        setStatusMsg('')
        setPhase('idle')
        return await register({ ...img, origin })
      } catch (err) {
        setStatusMsg('')
        if (err instanceof ImageStudioError && err.kind === 'not-connected') {
          setPhase('not-connected')
        } else {
          setPhase('error')
          toast({
            title: 'Falha ao gerar imagem',
            description:
              err instanceof Error ? err.message : 'A OpenAI não respondeu com uma imagem.',
            variant: 'destructive',
          })
        }
        return null
      } finally {
        busyRef.current = false
      }
    },
    [quality, size, register],
  )

  const handleGenerate = async () => {
    const p = prompt.trim()
    if (!p) {
      toast({
        title: 'Digite um prompt',
        description: 'Descreva a imagem que você quer gerar.',
        variant: 'destructive',
      })
      return
    }
    await runGenerate(p, 'original')
  }

  const handleRegenerate = async () => {
    const base = selected?.prompt || prompt.trim()
    if (!base) {
      toast({ title: 'Digite um prompt', variant: 'destructive' })
      return
    }
    await runGenerate(base, 'regenerada')
  }

  const handleRefine = async () => {
    const base = selected?.prompt || prompt.trim()
    const adj = refine.trim()
    if (!base || !adj) {
      toast({
        title: 'Descreva o ajuste',
        description: 'Escolha uma versão e diga o que deve mudar nela.',
        variant: 'destructive',
      })
      return
    }
    setPhase('generating')
    setStatusMsg('Refinando prompt com a IA…')
    try {
      const refined = await refinePromptFromImage({ basePrompt: base, instruction: adj })
      setStatusMsg('Gerando imagem refinada…')
      const ok = await runGenerate(refined, 'refinada')
      if (ok) setRefine('')
    } catch (err) {
      setStatusMsg('')
      if (err instanceof ImageStudioError && err.kind === 'not-connected') setPhase('not-connected')
      else {
        setPhase('error')
        toast({
          title: 'Falha ao refinar',
          description: err instanceof Error ? err.message : 'Tente novamente.',
          variant: 'destructive',
        })
      }
    }
  }

  const handleVariations = async () => {
    const base = selected?.prompt || prompt.trim()
    if (!base) {
      toast({ title: 'Digite um prompt', variant: 'destructive' })
      return
    }
    if (busyRef.current) return
    busyRef.current = true
    setPhase('generating')
    try {
      setStatusMsg('Criando 3 variações do prompt…')
      const variations = await derivePromptVariations(base)
      const made: GeneratedImage[] = []
      for (const v of variations) {
        setStatusMsg(`Gerando imagem da variação ${made.length + 1} de ${variations.length}…`)
        const img = await runGenerate(v, 'variacao')
        if (img) made.push(img)
      }
      if (made.length === 0) {
        setPhase('idle')
        setStatusMsg('')
      }
    } catch (err) {
      setStatusMsg('')
      if (err instanceof ImageStudioError && err.kind === 'not-connected') setPhase('not-connected')
      else {
        setPhase('error')
        toast({
          title: 'Falha nas variações',
          description: err instanceof Error ? err.message : 'Tente novamente.',
          variant: 'destructive',
        })
      }
    } finally {
      busyRef.current = false
    }
  }

  const copyUrl = async (img: GeneratedImage) => {
    try {
      await navigator.clipboard.writeText(img.url)
      setCopiedId(img.id)
      setTimeout(() => setCopiedId(null), 1600)
    } catch {
      toast({
        title: 'Não foi possível copiar',
        description: 'Seu navegador bloqueou a cópia automática.',
        variant: 'destructive',
      })
    }
  }

  const download = async (img: GeneratedImage) => {
    try {
      const res = await fetch(img.url)
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `ctlabs-labs-${img.id}.png`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch {
      // CORS/bloqueio: abre em nova aba como alternativa honesta.
      window.open(img.url, '_blank', 'noopener')
    }
  }

  // Carregando histórico: skeletons (mesmo padrão das outras abas).
  if (loadingHistory) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-[#4d0cff]" aria-hidden />
          <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">
            Estúdio de Imagens IA
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="h-6 w-1/3 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-24 w-full animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-10 w-full animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
          </div>
          <div className="h-48 w-full animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm dark:border-violet-900/40 dark:bg-zinc-900">
      <div className="flex items-center gap-2">
        <ImageIcon className="h-4 w-4 text-[#4d0cff]" aria-hidden />
        <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">
          Estúdio de Imagens IA
        </h3>
        <span className="ml-auto text-[10px] font-bold uppercase text-zinc-400">DALL·E 3</span>
      </div>
      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
        Geração e edição avançada de imagens com a sua OpenAI conectada. Escolha proporção e
        qualidade, regenere, crie variações e refine.
      </p>

      {/* convite honesto quando a OpenAI não está conectada */}
      {phase === 'not-connected' && (
        <div className="mt-3 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-950/30">
          <p className="font-bold text-amber-800 dark:text-amber-200">
            Conecte a OpenAI nos Conectores
          </p>
          <p className="mt-1 text-amber-700 dark:text-amber-300">{NOT_CONNECTED_HINT}</p>
          <div className="mt-2">
            <ConnectorButton toolkit="openai" name="OpenAI" />
          </div>
        </div>
      )}

      {/* prompt + opções */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Descreva a imagem que você quer gerar…"
            rows={4}
            className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#4d0cff] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />

          {/* proporção */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Proporção
            </label>
            <div className="mt-1 grid grid-cols-3 gap-1.5">
              {IMAGE_SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSize(s.id)}
                  className={
                    'rounded-xl border px-2 py-2 text-left transition ' +
                    (size === s.id
                      ? 'border-[#4d0cff] bg-[#4d0cff]/5'
                      : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-800')
                  }
                >
                  <span className="flex items-center gap-1 text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
                    {s.id === '1024x1024' ? (
                      <Square className="h-3 w-3" aria-hidden />
                    ) : s.id === '1024x1792' ? (
                      <RectangleVertical className="h-3 w-3" aria-hidden />
                    ) : (
                      <GalleryHorizontal className="h-3 w-3" aria-hidden />
                    )}
                    {s.label}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-zinc-400">{s.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* qualidade */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Qualidade
            </label>
            <div className="mt-1 flex gap-1.5">
              {IMAGE_QUALITIES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQuality(q.id)}
                  className={
                    'rounded-full border px-3 py-1 text-[11px] font-bold transition ' +
                    (quality === q.id
                      ? 'border-[#4d0cff] bg-[#4d0cff]/10 text-[#4d0cff]'
                      : 'border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800')
                  }
                >
                  {q.label}
                  <span className="ml-1 font-normal text-zinc-400">{q.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <Button
            onClick={() => void handleGenerate()}
            disabled={phase === 'generating'}
            className="w-full rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
          >
            {phase === 'generating' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden />
            )}
            Gerar imagem
          </Button>
        </div>

        {/* preview grande */}
        <div className="flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800">
            {selected ? (
              <img
                src={selected.url}
                alt={selected.prompt.slice(0, 80)}
                className="max-h-80 w-full object-contain"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 p-4 text-center text-zinc-500">
                <ImageIcon className="h-8 w-8 opacity-50" aria-hidden />
                <p className="text-xs">Gere sua primeira imagem para vê-la aqui.</p>
              </div>
            )}
            {phase === 'generating' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 p-4 text-center text-white">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
                <span className="text-xs font-bold">{statusMsg || 'Gerando…'}</span>
              </div>
            )}
          </div>

          {selected && (
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => void download(selected)}
              >
                <Download className="h-3.5 w-3.5" aria-hidden /> Baixar
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => void copyUrl(selected)}
              >
                {copiedId === selected.id ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                )}
                {copiedId === selected.id ? 'Copiado' : 'Copiar URL'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => onUseInPost?.(selected.url, selected.prompt)}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden /> Usar no post
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => window.open(selected.url, '_blank', 'noopener')}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Abrir em nova aba
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => onUseInCanvas?.(selected.url, selected.prompt)}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden /> Usar no canvas
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* regenerar + variar + refinar */}
      <div className="mt-4 space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            className="rounded-full"
            onClick={() => void handleRegenerate()}
            disabled={phase === 'generating'}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Regenerar
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="rounded-full"
            onClick={() => void handleVariations()}
            disabled={phase === 'generating'}
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden /> Variar (3 versões)
          </Button>
        </div>
        <div className="flex gap-2">
          <input
            value={refine}
            onChange={(e) => setRefine(e.target.value)}
            placeholder="Refinar: diga o que deve mudar na imagem selecionada…"
            className="w-full rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#4d0cff] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <Button
            size="sm"
            className="rounded-full"
            onClick={() => void handleRefine()}
            disabled={phase === 'generating'}
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden /> Refinar
          </Button>
        </div>
        <p className="text-[10px] leading-relaxed text-zinc-400">
          <Info className="mr-1 inline h-3 w-3" aria-hidden />
          Edição por máscara (pintar região) não está disponível nesta plataforma — o refine
          reescreve o prompt e gera uma nova versão real.
        </p>
      </div>

      {/* histórico de versões */}
      <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 text-zinc-400" aria-hidden />
          <h4 className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Versões da sessão ({versions.length})
          </h4>
        </div>
        {versions.length === 0 ? (
          <p className="mt-2 text-[11px] text-zinc-400">
            Nenhuma versão ainda — gere a primeira imagem.
          </p>
        ) : (
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {versions.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedId(v.id)}
                className={
                  'group relative w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ' +
                  (selectedId === v.id
                    ? 'border-[#4d0cff]'
                    : 'border-transparent opacity-70 hover:opacity-100')
                }
                title={v.prompt}
              >
                <img src={v.url} alt={v.prompt.slice(0, 60)} className="h-20 w-24 object-cover" />
                <span className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 py-0.5 text-[9px] font-bold text-white">
                  {ORIGIN_LABEL[v.origin] || v.origin}
                </span>
                <span
                  className={
                    'absolute right-1 top-1 rounded px-1 text-[8px] font-black ' +
                    (QUALITY_BADGE[v.quality] || '')
                  }
                >
                  {v.quality.toUpperCase()}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
