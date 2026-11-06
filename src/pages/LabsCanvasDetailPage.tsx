import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Sparkles,
  Save,
  Trash2,
  Clock,
  Layers,
  Info,
  ExternalLink,
  Share2,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from '@/hooks/use-toast'
import { LabsCanvas } from '@/types'
import { getCanvasById, updateCanvas, deleteCanvas } from '@/services/labs'

export default function LabsCanvasDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [canvas, setCanvas] = useState<LabsCanvas | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [title, setTitle] = useState('')
  const [prompt, setPrompt] = useState('')

  useEffect(() => {
    if (!id) return
    loadCanvas(id)
  }, [id])

  const loadCanvas = async (canvasId: string) => {
    setLoading(true)
    try {
      const data = await getCanvasById(canvasId)
      if (data) {
        setCanvas(data)
        setTitle(data.title)
        setPrompt(data.prompt || '')
      } else {
        toast({
          title: 'Canvas não encontrado',
          description: 'O projeto solicitado não foi localizado ou foi removido.',
          variant: 'destructive',
        })
        navigate('/labs')
      }
    } catch {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar os dados deste canvas.',
        variant: 'destructive',
      })
      navigate('/labs')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!canvas) return
    setSaving(true)
    try {
      const updated = await updateCanvas(canvas.id, {
        title: title.trim() || 'Canvas Sem Título',
        prompt: prompt.trim(),
      })
      if (updated) {
        setCanvas(updated)
        toast({
          title: 'Canvas atualizado',
          description: 'Suas alterações foram salvas com sucesso.',
        })
      }
    } catch {
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível salvar as alterações.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!canvas) return
    if (!window.confirm('Tem certeza que deseja excluir este projeto/canvas?')) return

    try {
      const ok = await deleteCanvas(canvas.id)
      if (ok) {
        toast({
          title: 'Canvas removido',
          description: 'O projeto foi excluído com sucesso.',
        })
        navigate('/labs')
      }
    } catch {
      toast({
        title: 'Erro ao excluir',
        description: 'Não foi possível excluir o canvas.',
        variant: 'destructive',
      })
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-[#4d0cff]" />
      </div>
    )
  }

  if (!canvas) return null

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Topo / Voltar */}
      <div className="mb-6 flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/labs')}
          className="gap-2 text-zinc-600 dark:text-zinc-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Estúdio Labs
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            className="rounded-full gap-1.5"
          >
            <Trash2 className="h-4 w-4" />
            Excluir
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="rounded-full bg-[#4d0cff] hover:bg-[#3d00dc] text-white font-bold gap-1.5"
          >
            <Save className="h-4 w-4" />
            Salvar
          </Button>
        </div>
      </div>

      {/* Card Principal */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Painel Esquerdo: Detalhes e Prompt */}
        <div className="md:col-span-2 space-y-6">
          <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Título do Projeto
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 text-lg font-black text-zinc-900 dark:text-white"
                placeholder="Dê um nome ao seu projeto"
              />
            </div>

            <div className="mb-4">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Prompt de Criação
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Descreva o que este canvas deve gerar..."
                rows={5}
                className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#4d0cff] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            {/* Metadados e Tags */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500">
              <Badge variant="outline" className="capitalize font-semibold">
                Tipo: {canvas.media_type}
              </Badge>
              <Badge variant="outline" className="uppercase font-semibold">
                Qualidade: {canvas.quality}
              </Badge>
              <Badge
                className={
                  canvas.status === 'fila_demo'
                    ? 'bg-amber-500 text-white font-bold'
                    : 'bg-emerald-500 text-white font-bold'
                }
              >
                {canvas.status === 'fila_demo' ? 'Na Fila (Demo)' : 'Rascunho Pronto'}
              </Badge>
            </div>
          </div>

          {/* Aviso Honesto de Geração Demonstrativa */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800 dark:text-amber-300">
                <p className="font-bold">Geração de Mídia Demonstrativa</p>
                <p className="mt-0.5">
                  Este estúdio funciona em modo de demonstração no Ctlabs Labs. Os dados do seu
                  prompt, modelo selecionado e parâmetros ficam salvos com segurança na sua coleção
                  pessoal de projetos.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Painel Direito: Preview / Canvas Visual */}
        <div className="space-y-4">
          <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Visualização do Canvas
            </h3>
            <div className="overflow-hidden rounded-2xl bg-zinc-950 aspect-[4/3] relative grid place-items-center">
              <img
                src={canvas.thumbnail_url || 'https://img.usecurling.com/p/600/400?q=digital+art'}
                alt={canvas.title}
                className="h-full w-full object-cover"
              />
              {canvas.status === 'fila_demo' && (
                <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center text-white">
                  <Sparkles className="h-8 w-8 text-amber-400 animate-pulse mb-2" />
                  <span className="text-xs font-black uppercase tracking-wider">
                    Processamento Demo
                  </span>
                  <span className="text-[11px] text-zinc-300 mt-1">
                    Fila de renderização simulada
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2 text-xs text-zinc-500">
              <div className="flex justify-between">
                <span>Modelo:</span>
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  {canvas.model_name || 'Ctlabs Diffusion Studio'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Criado em:</span>
                <span>{new Date(canvas.created).toLocaleDateString('pt-BR')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
