// Painel "Editar com IA" do /labs/canvas/:id — transformações de TEXTO reais
// sobre o conteúdo do canvas, via agente nativo (streamAssistantChat).
// Honestidade: sem OpenAI conectada (503) mostra ConnectorButton — nada simulado.
import { useEffect, useRef, useState } from 'react'
import { Bot, Copy, Check, Loader2, RotateCcw, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { toast } from '@/hooks/use-toast'
import { AssistantChatError, streamAssistantChat } from '@/services/assistantAgent'
import { extractJson, isAiNotConnected, NOT_CONNECTED_HINT } from '@/components/labs/labsAiJson'

export type CanvasAiTransform =
  | 'encurtar'
  | 'expandir'
  | 'formal'
  | 'informal'
  | 'hashtags'
  | 'traduzir'

export const CANVAS_TRANSFORMS: { id: CanvasAiTransform; label: string; instruction: string }[] = [
  {
    id: 'encurtar',
    label: 'Encurtar',
    instruction: 'Encurte o texto mantendo a ideia central. Corte redundâncias e enfeites.',
  },
  {
    id: 'expandir',
    label: 'Expandir',
    instruction: 'Expanda o texto com detalhes, exemplos e contexto útil, sem enrolar.',
  },
  {
    id: 'formal',
    label: 'Tom formal',
    instruction: 'Reescreva em tom formal e profissional, mantendo o significado.',
  },
  {
    id: 'informal',
    label: 'Tom informal',
    instruction: 'Reescreva em tom informal e descontraído, como uma conversa em rede social.',
  },
  {
    id: 'hashtags',
    label: 'Gerar hashtags',
    instruction:
      'Gere de 5 a 10 hashtags relevantes para o texto. Responda apenas a lista, uma por linha, cada uma começando com #.',
  },
  {
    id: 'traduzir',
    label: 'Traduzir (EN)',
    instruction:
      'Traduza o texto para o inglês, mantendo o tom e o significado. Responda apenas a tradução.',
  },
]

interface CanvasAiEditPanelProps {
  /** Conteúdo atual do canvas que será transformado. */
  content: string
  /** Título do canvas, para contexto da IA. */
  title?: string
  /** Tipo de mídia do canvas, para contexto da IA. */
  mediaType?: string
  /** Aplica o resultado: substitui o conteúdo do canvas pelo texto gerado. */
  onApply: (result: string) => void
}

type Phase = 'idle' | 'streaming' | 'error' | 'not-connected'

const toStr = (v: unknown): string => (typeof v === 'string' ? v : '')

/** Normaliza a resposta da IA (JSON tolerante) para o texto final. */
function normalizeResult(raw: string): string | null {
  const body = raw.trim()
  if (!body) return null
  const parsed = extractJson(body)
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const o = parsed as Record<string, unknown>
    // Formatos aceitos: {result}, {texto}, {hashtags: [...]}, {text}
    const direct = toStr(o.result) || toStr(o.texto) || toStr(o.text) || toStr(o.resposta)
    if (direct.trim()) return direct.trim()
    if (Array.isArray(o.hashtags)) {
      const tags = o.hashtags.map(toStr).filter((t) => t.trim())
      if (tags.length) return tags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')
    }
    return null
  }
  // Resposta em texto puro: é o próprio resultado (não inventamos nada).
  return body
}

export function CanvasAiEditPanel({ content, title, mediaType, onApply }: CanvasAiEditPanelProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [transform, setTransform] = useState<CanvasAiTransform | null>(null)
  const [raw, setRaw] = useState('')
  const [result, setResult] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  const busy = phase === 'streaming'

  const run = async (id: CanvasAiTransform) => {
    const source = content.trim()
    if (!source) {
      toast({
        title: 'Sem conteúdo para editar',
        description: 'Escreva o prompt/conteúdo do canvas antes de usar o Editar com IA.',
        variant: 'destructive',
      })
      return
    }
    if (busy) return
    const def = CANVAS_TRANSFORMS.find((t) => t.id === id)
    if (!def) return

    const ctrl = new AbortController()
    abortRef.current = ctrl
    setTransform(id)
    setPhase('streaming')
    setRaw('')
    setResult(null)

    const message =
      `Você é o editor de conteúdo do Ctlabs Labs. Aplique a transformação abaixo ao texto de um canvas` +
      (mediaType ? ` do tipo "${mediaType}"` : '') +
      (title?.trim() ? ` intitulado "${title.trim()}"` : '') +
      `.\n\nTransformação: ${def.instruction}\n\nTexto original:\n"""\n${source}\n"""\n\n` +
      `Responda SOMENTE com um JSON válido no formato {"result":"texto transformado"}. ` +
      `Se pediu hashtags, use {"result":"#tag1 #tag2 ..."}. Sem markdown, sem comentários fora do JSON.`

    let acc = ''
    try {
      await streamAssistantChat({
        message,
        conversationId: null,
        signal: ctrl.signal,
        onToken: (tok) => {
          acc += tok
          setRaw(acc)
        },
      })
      const normalized = normalizeResult(acc)
      if (!normalized) {
        setPhase('error')
        return
      }
      setResult(normalized)
      setPhase('idle')
    } catch (err) {
      if (isAiNotConnected(err)) {
        setPhase('not-connected')
        return
      }
      const msg =
        err instanceof AssistantChatError && err.message
          ? err.message
          : 'Não foi possível transformar o conteúdo. Tente novamente.'
      toast({ title: 'Falha no Editar com IA', description: msg, variant: 'destructive' })
      setPhase('error')
    } finally {
      abortRef.current = null
    }
  }

  const cancel = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setPhase('idle')
    setRaw('')
    setResult(null)
    setTransform(null)
  }

  const copyResult = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      toast({
        title: 'Não foi possível copiar',
        description: 'Seu navegador bloqueou a cópia automática.',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4 dark:border-violet-900/50 dark:bg-violet-950/20">
      <div className="flex items-center gap-2">
        <Bot className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden />
        <h3 className="text-xs font-black uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
          Editar com IA
        </h3>
        {transform && busy && (
          <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-bold text-violet-600 dark:text-violet-300">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
            transformando…
          </span>
        )}
      </div>
      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
        Transformações de texto de verdade sobre o conteúdo do canvas, feitas pela IA conectada.
      </p>

      {/* transformações */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {CANVAS_TRANSFORMS.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={busy}
            onClick={() => void run(t.id)}
            className={
              'flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ' +
              (result && transform === t.id
                ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800')
            }
          >
            <Sparkles className="h-3 w-3" aria-hidden />
            {t.label}
          </button>
        ))}
      </div>

      {/* convite honesto */}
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

      {/* erro */}
      {phase === 'error' && (
        <div className="mt-3 rounded-xl border border-red-300/60 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
          A IA respondeu em um formato inesperado ou falhou. Tente novamente.
        </div>
      )}

      {/* streaming/resultado */}
      {(raw.trim() || result) && phase !== 'not-connected' && (
        <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            <span>{result ? 'Resultado' : 'Resposta da IA'}</span>
            <button
              type="button"
              onClick={cancel}
              aria-label="Descartar transformação"
              className="inline-flex items-center gap-0.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="h-3 w-3" aria-hidden />
              limpar
            </button>
          </div>
          <p className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words text-sm text-zinc-800 dark:text-zinc-100">
            {result ?? (
              <span className="inline-flex items-center gap-1 text-zinc-400">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                {raw.slice(-160) || 'gerando…'}
              </span>
            )}
          </p>
          {result && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => onApply(result)}
                className="rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Check className="h-3.5 w-3.5" aria-hidden />
                Aplicar no canvas
              </Button>
              <Button size="sm" variant="outline" onClick={cancel} className="rounded-full">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Descartar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyResult()}
                className="rounded-full"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                )}
                {copied ? 'Copiado' : 'Copiar'}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
