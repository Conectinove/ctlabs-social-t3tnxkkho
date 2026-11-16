import { useEffect, useRef, useState } from 'react'
import { Sparkles, Loader2, Copy, Check, Shuffle, Hash, Megaphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'

export interface PostAiHelpDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Chamado ao clicar em "Usar" com o texto gerado — injeta no campo do post. */
  onUse: (text: string) => void
}

type Phase = 'idle' | 'streaming' | 'error' | 'not-connected'
/** Qual ação pós-geração está em andamento (uma por vez, todas via o mesmo stream real). */
type ExtraAction = 'variations' | 'hashtags' | 'cta'

const TONE_OPTIONS = [
  { value: 'informal', label: 'Informal' },
  { value: 'profissional', label: 'Profissional' },
  { value: 'divertido', label: 'Divertido' },
  { value: 'inspirador', label: 'Inspirador' },
] as const

const LENGTH_OPTIONS = [
  { value: 'curto', label: 'Curto' },
  { value: 'medio', label: 'Médio' },
  { value: 'longo', label: 'Longo' },
] as const

const TONE_INSTRUCTION: Record<(typeof TONE_OPTIONS)[number]['value'], string> = {
  informal: 'tom informal e próximo, como uma conversa entre amigos',
  profissional: 'tom profissional, direto e confiável',
  divertido: 'tom divertido e leve, com bom humor',
  inspirador: 'tom inspirador e motivador',
}

const LENGTH_INSTRUCTION: Record<(typeof LENGTH_OPTIONS)[number]['value'], string> = {
  curto: 'texto curto (1 a 2 frases)',
  medio: 'texto médio (um parágrafo)',
  longo: 'texto longo e detalhado (vários parágrafos)',
}

/** Modo de legenda — instruções exatas pedidas pelo usuário. */
const MODE_OPTIONS = [
  { value: 'emoji', label: 'Emoji' },
  { value: 'pergunta', label: 'Pergunta para engajar' },
  { value: 'mini_cta', label: 'Mini-texto + CTA' },
] as const

const MODE_INSTRUCTION: Record<(typeof MODE_OPTIONS)[number]['value'], string> = {
  emoji:
    'estilo de legenda EMOJI: frases curtas e escaneáveis, cada linha pontuada com emojis relevantes ao conteúdo, sem parágrafos longos',
  pergunta:
    'estilo de legenda PERGUNTA PARA ENGAJAR: texto que termina com UMA pergunta genuína e específica convidando o leitor a comentar a experiência dele',
  mini_cta:
    'estilo de legenda MINI-TEXTO + CTA: mini-texto de 1 a 2 frases que entrega o valor, seguido de uma chamada para ação direta e curta',
}

const BASE_PROMPT =
  'Ajuda com um post para a rede social Ctlabs Social. Responda SOMENTE com o texto pronto do post (pode usar **negrito**, *itálico*, emojis e links). Sem introduções nem explicações.'

const NOT_CONNECTED_HINT =
  'A ajuda da IA usa o assistente real do portal — sem a conexão, não há texto para mostrar (nada é simulado). Menu do usuário → Conectores → OpenAI.'

/**
 * "Pedir ajuda à IA" no criador de posts: briefing + modo de legenda + tom +
 * comprimento → stream do agente nativo (mesmo motor do Assistente do Labs) →
 * "Usar" injeta no post. Pós-geração: variações, mais hashtags e CTA — cada um
 * um novo stream REAL do mesmo canal. Sem OpenAI conectada (503): convite honesto.
 */
export function PostAiHelpDialog({ open, onOpenChange, onUse }: PostAiHelpDialogProps) {
  const [briefing, setBriefing] = useState('')
  const [tone, setTone] = useState<(typeof TONE_OPTIONS)[number]['value']>('informal')
  const [length, setLength] = useState<(typeof LENGTH_OPTIONS)[number]['value']>('medio')
  const [mode, setMode] = useState<(typeof MODE_OPTIONS)[number]['value']>('emoji')
  const [result, setResult] = useState('')
  const [variations, setVariations] = useState<string[]>([])
  const [extra, setExtra] = useState<{ action: ExtraAction; text: string } | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [extraPhase, setExtraPhase] = useState<Phase>('idle')
  const [copied, setCopied] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const extraAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) {
      // mantém o resultado para reuso, mas cancela streams em andamento
      abortRef.current?.abort()
      extraAbortRef.current?.abort()
      abortRef.current = null
      extraAbortRef.current = null
      setCopied(false)
      setExtra(null)
      setExtraPhase('idle')
    }
  }, [open])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      extraAbortRef.current?.abort()
    }
  }, [])

  const busy = phase === 'streaming'
  const extraBusy = extraPhase === 'streaming'

  const runStream = async (
    message: string,
    ctrl: AbortController,
    onToken: (acc: string, tok: string) => void,
  ): Promise<void> => {
    let acc = ''
    await streamAssistantChat({
      message,
      conversationId: null,
      signal: ctrl.signal,
      onToken: (tok) => {
        acc += tok
        onToken(acc, tok)
      },
    })
  }

  const generate = async () => {
    const ask = briefing.trim()
    if (!ask || busy) return
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setPhase('streaming')
    setResult('')
    setVariations([])
    setExtra(null)
    try {
      await runStream(
        `Ajuda com um post para a rede social Ctlabs Social. Contexto do criador: ${ask}\n` +
          `Tom desejado: ${TONE_INSTRUCTION[tone]}. Comprimento: ${LENGTH_INSTRUCTION[length]}.\n` +
          `Modo de legenda: ${MODE_INSTRUCTION[mode]}.\n` +
          BASE_PROMPT,
        ctrl,
        (snapshot) => setResult(snapshot),
      )
      setPhase('idle')
    } catch (err) {
      if (err instanceof AssistantChatError && err.status === 503) {
        setPhase('not-connected')
        return
      }
      setPhase('error')
    }
  }

  /** Ações pós-geração: novo stream REAL do mesmo canal do agente/OpenAI. */
  const runExtra = async (action: ExtraAction) => {
    const base = result.trim()
    if (!base || extraBusy) return
    const ctrl = new AbortController()
    extraAbortRef.current = ctrl
    setExtraPhase('streaming')
    setExtra({ action, text: '' })
    const message =
      action === 'variations'
        ? `Gere 2 variações alternativas do post abaixo (mesmo assunto, mantenha o espírito do texto, pode variar o gancho). Separe as 2 variações exatamente por uma linha só com "---". Responda SOMENTE com as variações, sem introduções.\n\nPOST:\n${base}`
        : action === 'hashtags'
          ? `Com base no post abaixo, sugira hashtags adicionais relevantes e específicas do nicho (de 6 a 10, sem repetir as que já existem no texto). Responda SOMENTE com as hashtags separadas por espaço, sem explicações.\n\nPOST:\n${base}`
          : `Com base no post abaixo, escreva UMA chamada para ação (CTA) curta e direta que combine com o texto. Responda SOMENTE com o texto da CTA, sem explicações.\n\nPOST:\n${base}`
    try {
      await runStream(message, ctrl, (snapshot) => setExtra({ action, text: snapshot }))
      setExtraPhase('idle')
    } catch (err) {
      if (err instanceof AssistantChatError && err.status === 503) {
        setExtraPhase('not-connected')
        return
      }
      setExtraPhase('error')
    }
  }

  const parsedVariations = variations.length
    ? variations
    : extra?.action === 'variations' && extraPhase === 'idle' && extra.text.trim()
      ? extra.text
          .split(/^\s*-{3,}\s*$/m)
          .map((v) => v.trim())
          .filter(Boolean)
      : []

  const handleUseVariation = (text: string) => {
    setResult(text)
    setExtra(null)
    setVariations([])
    setExtraPhase('idle')
  }

  /** Aplica o extra (hashtags/CTA) ao texto principal — nada entra sem clique. */
  const applyExtra = () => {
    if (!extra || !extra.text.trim()) return
    setResult((prev) => `${prev.trimEnd()}\n\n${extra.text.trim()}`)
    setExtra(null)
    setExtraPhase('idle')
  }

  const handleUse = () => {
    const text = result.trim()
    if (!text) return
    onUse(text)
    onOpenChange(false)
    setBriefing('')
    setResult('')
    setVariations([])
    setExtra(null)
  }

  const handleCopy = async () => {
    const text = result.trim()
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // sem permissão de clipboard: o texto segue visível para copiar à mão
    }
  }

  const notConnected = phase === 'not-connected' || extraPhase === 'not-connected'
  const extraLabel: Record<ExtraAction, string> = {
    variations: 'Variações alternativas',
    hashtags: 'Hashtags adicionais',
    cta: 'Chamada para ação (CTA)',
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <Sparkles className="h-4 w-4 text-violet-600" aria-hidden />
            Pedir ajuda à IA
          </DialogTitle>
          <DialogDescription>
            Descreva o que você quer publicar, escolha o tom e o tamanho — a IA (o mesmo assistente
            do Labs) redige o texto. Nada é inventado além do texto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="post-ai-briefing" className="text-xs font-bold">
              O que você quer publicar?
            </Label>
            <Textarea
              id="post-ai-briefing"
              value={briefing}
              onChange={(e) => setBriefing(e.target.value)}
              rows={3}
              placeholder="Ex.: lançamento do meu novo módulo sobre tráfego pago, com chamada para o link da bio…"
              disabled={busy}
              className="text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Tom</Label>
              <Select
                value={tone}
                onValueChange={(v) => setTone(v as (typeof TONE_OPTIONS)[number]['value'])}
                disabled={busy}
              >
                <SelectTrigger className="h-9 text-sm" aria-label="Tom do texto">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TONE_OPTIONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Modo da legenda</Label>
              <Select
                value={mode}
                onValueChange={(v) => setMode(v as (typeof MODE_OPTIONS)[number]['value'])}
                disabled={busy}
              >
                <SelectTrigger className="h-9 text-sm" aria-label="Modo da legenda">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODE_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Comprimento</Label>
              <Select
                value={length}
                onValueChange={(v) => setLength(v as (typeof LENGTH_OPTIONS)[number]['value'])}
                disabled={busy}
              >
                <SelectTrigger className="h-9 text-sm" aria-label="Comprimento do texto">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LENGTH_OPTIONS.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {notConnected && (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-bold">Conecte a OpenAI nos Conectores</p>
              <p className="mt-1 text-amber-700 dark:text-amber-300">{NOT_CONNECTED_HINT}</p>
            </div>
          )}

          {phase === 'error' && (
            <div className="rounded-xl border border-red-300/60 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
              Não foi possível gerar o texto agora. Tente novamente.
            </div>
          )}

          {(result || busy) && phase !== 'not-connected' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold">Sugestão da IA</Label>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  disabled={!result.trim()}
                  aria-label="Copiar sugestão"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-500 hover:text-[#4d0cff] disabled:opacity-50"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-600" aria-hidden />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden />
                  )}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm whitespace-pre-wrap break-words text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
                {result || (
                  <span className="inline-flex items-center gap-1 text-zinc-400">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                    escrevendo…
                  </span>
                )}
              </div>
            </div>
          )}

          {result.trim() && !busy && (
            <div className="space-y-2 rounded-xl border border-violet-100 bg-violet-50/50 p-2.5">
              <p className="text-[11px] font-bold text-violet-800">Refinar com IA</p>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void runExtra('variations')}
                  disabled={extraBusy}
                  className="h-7 gap-1.5 rounded-full border-violet-200 bg-white text-[11px] font-bold text-violet-700 hover:border-violet-400"
                >
                  <Shuffle className="h-3 w-3" aria-hidden />
                  Gerar variações
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void runExtra('hashtags')}
                  disabled={extraBusy}
                  className="h-7 gap-1.5 rounded-full border-violet-200 bg-white text-[11px] font-bold text-violet-700 hover:border-violet-400"
                >
                  <Hash className="h-3 w-3" aria-hidden />
                  Mais hashtags
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void runExtra('cta')}
                  disabled={extraBusy}
                  className="h-7 gap-1.5 rounded-full border-violet-200 bg-white text-[11px] font-bold text-violet-700 hover:border-violet-400"
                >
                  <Megaphone className="h-3 w-3" aria-hidden />
                  Gerar CTA
                </Button>
              </div>

              {extraBusy && extra && (
                <div className="max-h-32 overflow-y-auto rounded-lg border border-violet-200 bg-white p-2.5 text-xs whitespace-pre-wrap break-words text-zinc-700">
                  <span className="inline-flex items-center gap-1 text-zinc-400">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                    gerando {extraLabel[extra.action].toLowerCase()}…
                  </span>
                </div>
              )}

              {!extraBusy && extraPhase === 'error' && (
                <p className="text-[11px] font-bold text-red-600">
                  Não foi possível concluir a ação. Tente novamente.
                </p>
              )}

              {parsedVariations.length > 0 && (
                <div className="space-y-1.5">
                  {parsedVariations.slice(0, 2).map((v, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-white p-2.5"
                    >
                      <p className="min-w-0 flex-1 text-xs whitespace-pre-wrap break-words text-zinc-700">
                        {v}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleUseVariation(v)}
                        className="h-6 shrink-0 rounded-full px-2 text-[10px] font-bold text-violet-700"
                      >
                        Usar esta
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {!extraBusy && extraPhase === 'idle' && extra && extra.action !== 'variations' && (
                <div className="rounded-lg border border-zinc-200 bg-white p-2.5">
                  <p className="text-xs whitespace-pre-wrap break-words text-zinc-700">
                    {extra.text.trim() || '—'}
                  </p>
                  {extra.text.trim() && (
                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={applyExtra}
                        className="h-6 rounded-full px-2 text-[10px] font-bold text-violet-700"
                      >
                        Adicionar ao texto
                      </Button>
                      <button
                        type="button"
                        onClick={() => setExtra(null)}
                        className="text-[10px] font-bold text-zinc-400 hover:text-zinc-600"
                      >
                        Descartar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Fechar
          </Button>
          {result.trim() ? (
            <Button onClick={handleUse} className="bg-[#4d0cff] text-white hover:bg-[#3d00e0]">
              <Sparkles className="h-4 w-4" aria-hidden />
              Usar
            </Button>
          ) : (
            <Button
              onClick={() => void generate()}
              disabled={busy || !briefing.trim()}
              className="bg-violet-600 text-white hover:bg-violet-700"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden />
              )}
              Gerar texto
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default PostAiHelpDialog
