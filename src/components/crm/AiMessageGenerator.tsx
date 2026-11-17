import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Sparkles, Check, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'
import { useToast } from '@/hooks/use-toast'

/**
 * Painel "Gerar texto com IA" dos diálogos de mensagem de marketing do CRM
 * (SendLeadEmailDialog e BulkWhatsAppDialog): campos de contexto (objetivo e
 * tom), geração do corpo em STREAMING com prévia e botão "Usar" que preenche
 * o campo de texto do diálogo. Canal REAL: streamAssistantChat → agente nativo
 * → OpenAI conectada. 503 (sem OpenAI) → convite honesto, nunca simulação.
 */
export interface AiMessageGeneratorProps {
  /** Nome do lead (ou lista de leads) que dá contexto à mensagem. */
  leadName: string
  /** Rótulo do canal: "e-mail" ou "WhatsApp". */
  channelLabel: string
  /** Chamado com o texto gerado quando o usuário clica em "Usar". */
  onUse: (text: string) => void
}

const TONE_OPTIONS = [
  { value: 'informal', label: 'Informal' },
  { value: 'profissional', label: 'Profissional' },
  { value: 'amigavel', label: 'Amigável' },
] as const

type Tone = (typeof TONE_OPTIONS)[number]['value']

export function AiMessageGenerator({ leadName, channelLabel, onUse }: AiMessageGeneratorProps) {
  const { toast } = useToast()
  const [goal, setGoal] = useState('')
  const [tone, setTone] = useState<Tone>('amigavel')
  const [generating, setGenerating] = useState(false)
  const [draft, setDraft] = useState('')
  const [needsOpenAi, setNeedsOpenAi] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  const prompt = useMemo(() => {
    const toneLabel = TONE_OPTIONS.find((t) => t.value === tone)?.label ?? 'Amigável'
    return [
      'Você é redator de mensagens de marketing/vendas do portal Ctlabs.',
      `Escreva o corpo de uma mensagem de ${channelLabel} para o contato ${leadName}.`,
      `Objetivo da campanha: ${goal.trim() || 'apresentar a comunidade e conteúdos do Ctlabs'}.`,
      `Tom desejado: ${toneLabel}.`,
      'Responda em português, APENAS com o texto da mensagem (sem saudação "Aqui está",',
      'sem aspas em volta, sem comentários). Máximo de 4 parágrafos curtos.',
    ].join('\n')
  }, [goal, tone, leadName, channelLabel])

  const generate = async () => {
    setGenerating(true)
    setDraft('')
    setNeedsOpenAi(false)
    setErrorMsg('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      await streamAssistantChat({
        message: prompt,
        signal: controller.signal,
        onToken: (text) => setDraft((prev) => prev + text),
      })
    } catch (err) {
      if (err instanceof AssistantChatError && err.status === 503) {
        // OpenAI não conectada — convite honesto
        setNeedsOpenAi(true)
      } else if (err instanceof DOMException && err.name === 'AbortError') {
        // diálogo fechado durante o stream
      } else {
        const message =
          err instanceof AssistantChatError
            ? err.message
            : 'Falha ao falar com a IA. Tente novamente.'
        setErrorMsg(message)
        toast({ title: 'Geração indisponível', description: message, variant: 'destructive' })
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setGenerating(false)
      }
    }
  }

  const showInvite = needsOpenAi || (!generating && !!errorMsg)

  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 space-y-3 dark:border-violet-900 dark:bg-violet-950/20">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-violet-500" />
        <span className="text-xs font-bold text-violet-800 dark:text-violet-300">
          Gerar texto com IA
        </span>
      </div>

      {showInvite ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200 rounded-lg border border-amber-200 bg-amber-50 p-2.5 dark:border-amber-900 dark:bg-amber-950/40">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>{needsOpenAi ? MSG_NO_OPENAI : errorMsg}</p>
          </div>
          {needsOpenAi && (
            <div className="flex flex-col items-start gap-1.5">
              <ConnectorButton toolkit="openai" name="OpenAI" />
              <p className="text-[11px] text-muted-foreground">
                Após conectar, clique em "Gerar mensagem".
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                Objetivo da campanha
              </Label>
              <Input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Ex: convidar para uma demo do Ctlabs"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                Tom
              </Label>
              <div className="flex items-center gap-1" role="group" aria-label="Tom da mensagem">
                {TONE_OPTIONS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTone(t.value)}
                    aria-pressed={tone === t.value}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold border transition-colors ${
                      tone === t.value
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-white text-zinc-600 border-zinc-200 hover:border-violet-400 dark:bg-transparent dark:text-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!generating && !draft && (
            <Button
              type="button"
              size="sm"
              onClick={generate}
              disabled={!leadName}
              className="gap-1.5 h-8 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Gerar mensagem
            </Button>
          )}

          {(generating || draft) && (
            <div className="space-y-2">
              <Label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                Prévia da mensagem {generating ? '(gerando…)' : ''}
              </Label>
              {generating && !draft ? (
                <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Escrevendo com a IA…
                </div>
              ) : (
                <Textarea
                  value={draft}
                  readOnly
                  rows={5}
                  className="text-xs bg-white/70 dark:bg-transparent"
                />
              )}
              {!generating && draft.trim() && (
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5 h-8 text-xs"
                  onClick={() => {
                    onUse(draft.trim())
                    toast({
                      title: 'Mensagem aplicada!',
                      description: 'O texto gerado pela IA foi colocado no campo de mensagem.',
                    })
                  }}
                >
                  <Check className="h-3.5 w-3.5" />
                  Usar
                </Button>
              )}
              {!generating && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 h-8 text-xs"
                  onClick={generate}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Gerar novamente
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

const MSG_NO_OPENAI =
  'A geração de texto usa a sua conexão com a OpenAI. Conecte sua conta para redigir a mensagem.'
