import { useEffect, useRef, useState } from 'react'
import { Sparkles, Loader2, Copy, Check } from 'lucide-react'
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
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'

export interface PostAiHelpDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Chamado ao clicar em "Usar" com o texto gerado — injeta no campo do post. */
  onUse: (text: string) => void
}

type Phase = 'idle' | 'streaming' | 'error' | 'not-connected'

/**
 * "Pedir ajuda à IA" no criador de posts: briefing → stream do agente
 * nativo (mesmo motor do Assistente do Labs) → "Usar" injeta no post.
 * Sem OpenAI conectada (503), mostra convite honesto — nada simulado.
 */
export function PostAiHelpDialog({ open, onOpenChange, onUse }: PostAiHelpDialogProps) {
  const [briefing, setBriefing] = useState('')
  const [result, setResult] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [copied, setCopied] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) {
      // mantém o resultado para reuso, mas cancela stream em andamento
      abortRef.current?.abort()
      abortRef.current = null
      setCopied(false)
    }
  }, [open])

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const busy = phase === 'streaming'

  const generate = async () => {
    const ask = briefing.trim()
    if (!ask || busy) return
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setPhase('streaming')
    setResult('')
    let acc = ''
    try {
      await streamAssistantChat({
        // Contexto vira parte da 1ª mensagem: turnos seguintes usam o histórico.
        message:
          'Ajuda com um post para a rede social Ctlabs Social. Contexto do criador: ' +
          ask +
          '\nResponda SOMENTE com o texto pronto do post (pode usar **negrito**, *itálico*, emojis e links). Sem introduções nem explicações.',
        conversationId: null,
        signal: ctrl.signal,
        onToken: (tok) => {
          acc += tok
          const snapshot = acc
          setResult(snapshot)
        },
      })
      setPhase('idle')
    } catch (err) {
      if (err instanceof AssistantChatError && err.status === 503) {
        setPhase('not-connected')
        return
      }
      setPhase('error')
    }
  }

  const handleUse = () => {
    const text = result.trim()
    if (!text) return
    onUse(text)
    onOpenChange(false)
    setBriefing('')
    setResult('')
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <Sparkles className="h-4 w-4 text-violet-600" aria-hidden />
            Pedir ajuda à IA
          </DialogTitle>
          <DialogDescription>
            Descreva o que você quer publicar (assunto, tom, chamada) e a IA redige o texto. Ela usa
            o mesmo assistente do Labs — nada é inventado além do texto.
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
              placeholder="Ex.: lançamento do meu novo módulo sobre tráfego pago, tom animado, com chamada para o link da bio…"
              disabled={busy}
              className="text-sm"
            />
          </div>

          {phase === 'not-connected' && (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-bold">Conecte a OpenAI nos Conectores</p>
              <p className="mt-1 text-amber-700 dark:text-amber-300">
                A ajuda da IA usa o assistente real do portal — sem a conexão, não há texto para
                mostrar (nada é simulado). Menu do usuário → Conectores → OpenAI.
              </p>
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
