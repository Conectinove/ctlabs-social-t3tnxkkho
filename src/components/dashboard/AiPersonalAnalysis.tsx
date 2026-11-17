import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Sparkles, CheckCircle2, AlertTriangle, ThumbsUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'
import { useToast } from '@/hooks/use-toast'

/**
 * Seção "Minha análise com IA" do /dashboard: envia as métricas REAIS do
 * período selecionado ao canal real de IA (streamAssistantChat → agent nativo
 * → OpenAI conectada) e renderiza o diagnóstico em streaming: o que vai bem,
 * o que merece atenção e 1 recomendação para os próximos 7 dias.
 * 503 (OpenAI não conectada) → convite honesto. Sem resposta simulada.
 */
interface AiPersonalAnalysisProps {
  /** Linhas de dados reais do período (mesmas métricas dos 4 cards). */
  payload: string
  /** Rótulo do período (ex.: "últimos 30 dias") para citar no prompt. */
  periodLabel: string
}

export function AiPersonalAnalysis({ payload, periodLabel }: AiPersonalAnalysisProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [answer, setAnswer] = useState('')
  const [needsOpenAi, setNeedsOpenAi] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const prompt = useMemo(() => {
    return [
      'Você é analista de performance do portal Ctlabs. Abaixo estão as métricas reais',
      `do painel do criador para ${periodLabel}. Responda em português, neste formato exato:`,
      'O que está indo bem: <1-2 frases>',
      'O que merece atenção: <1-2 frases>',
      'Recomendação para os próximos 7 dias: <1 ação concreta>',
      '',
      'IMPORTANTE: se a amostra for pequena (poucos posts ou leads no período),',
      'diga isso honestamente em vez de inventar tendências. Nunca invente números',
      'que não estejam nas métricas abaixo.',
      '',
      `Métricas do período (${periodLabel}):`,
      payload,
    ].join('\n')
  }, [payload, periodLabel])

  const generate = async () => {
    setLoading(true)
    setAnswer('')
    setNeedsOpenAi(false)
    setErrorMsg('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      await streamAssistantChat({
        message: prompt,
        signal: controller.signal,
        onToken: (text) => setAnswer((prev) => prev + text),
      })
    } catch (err) {
      if (err instanceof AssistantChatError && err.status === 503) {
        // OpenAI não conectada — convite honesto, nunca resposta simulada
        setNeedsOpenAi(true)
      } else if (err instanceof DOMException && err.name === 'AbortError') {
        // desmontagem durante o stream — nada a fazer
      } else {
        const message =
          err instanceof AssistantChatError
            ? err.message
            : 'Falha ao falar com a IA. Tente novamente.'
        setErrorMsg(message)
        toast({ title: 'Análise indisponível', description: message, variant: 'destructive' })
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setLoading(false)
      }
    }
  }

  const parseSection = (label: string, text: string): string => {
    const m = text.match(
      new RegExp(`${label}\\s*[:\\-–]\\s*([\\s\\S]*?)(?=\\n\\s*(?:O que|Recomendação)|$)`, 'i'),
    )
    return m ? m[1].trim() : ''
  }

  const good = parseSection('O que está indo bem', answer)
  const attention = parseSection('O que merece atenção', answer)
  const recommendation = parseSection('Recomendação para os próximos 7 dias', answer)
  const unstructured = !good && !attention && !recommendation && answer.trim().length > 0

  const showInvite = needsOpenAi || (!loading && !!errorMsg)

  return (
    <Card>
      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Sparkles className="h-4 w-4 text-violet-500" />
            Minha análise com IA
          </span>
          {!loading && !answer && !showInvite && (
            <Button size="sm" className="gap-1.5" onClick={generate}>
              <Sparkles className="h-3.5 w-3.5" />
              Gerar minha análise
            </Button>
          )}
        </div>

        {showInvite ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{needsOpenAi ? MSG_NO_OPENAI : errorMsg}</p>
            </div>
            {needsOpenAi && (
              <div className="flex flex-col items-start gap-2">
                <ConnectorButton toolkit="openai" name="OpenAI" />
                <p className="text-xs text-muted-foreground">
                  Após conectar, clique em "Gerar minha análise".
                </p>
              </div>
            )}
          </div>
        ) : (
          <>
            {loading && !answer && (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Analisando seu período…
              </div>
            )}
            {(good || attention || recommendation || unstructured) && (
              <div className="space-y-3">
                {good && (
                  <div className="flex items-start gap-2 text-sm">
                    <ThumbsUp className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <p>
                      <span className="font-medium">O que está indo bem:</span>{' '}
                      <span className="text-muted-foreground">{good}</span>
                    </p>
                  </div>
                )}
                {attention && (
                  <div className="flex items-start gap-2 text-sm">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <p>
                      <span className="font-medium">O que merece atenção:</span>{' '}
                      <span className="text-muted-foreground">{attention}</span>
                    </p>
                  </div>
                )}
                {recommendation && (
                  <div className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                    <p>
                      <span className="font-medium">Recomendação para os próximos 7 dias:</span>{' '}
                      <span className="text-muted-foreground">{recommendation}</span>
                    </p>
                  </div>
                )}
                {unstructured && (
                  <p className="text-sm text-muted-foreground whitespace-pre-line">{answer}</p>
                )}
                {!loading && (
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={generate}>
                    <Sparkles className="h-3.5 w-3.5" />
                    Gerar novamente
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

const MSG_NO_OPENAI =
  'A análise personalizada usa a sua conexão com a OpenAI. Conecte sua conta para gerar o diagnóstico do seu período.'
