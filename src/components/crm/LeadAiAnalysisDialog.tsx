import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Sparkles, Gauge, AlertTriangle, ArrowRight, CalendarPlus } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'
import { createTask, CRM_SOURCE_LABELS, CRM_STATUS_LABELS } from '@/services/crm'
import { useToast } from '@/hooks/use-toast'
import { CrmLead } from '@/types'

interface LeadAiAnalysisDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  lead: CrmLead | null
}

interface ParsedAnalysis {
  score: string
  attention: string[]
  nextStep: string
}

/** Extrai score / pontos de atenção / próximo passo do texto livre da IA. */
function parseAnalysis(text: string): ParsedAnalysis {
  const analysis: ParsedAnalysis = { score: '', attention: [], nextStep: '' }

  const scoreMatch =
    text.match(/(?:score|pontua[çc][ãa]o)\s*[:\-–]?\s*(\d{1,3})\s*(?:\/\s*100)?/i) ||
    text.match(/\b(\d{1,3})\s*\/\s*100\b/)
  if (scoreMatch) {
    const n = Math.min(100, Math.max(0, parseInt(scoreMatch[1], 10)))
    if (!Number.isNaN(n)) analysis.score = String(n)
  }

  const attentionSection = text.match(
    /(?:pontos de aten[çc][ãa]o|aten[çc][ãa]o|riscos?|pontos fracos)\s*[:\-–]?\s*([\s\S]*?)(?=\n\s*(?:sugest[ãa]o|pr[óo]ximo|recomenda[çc])|$)/i,
  )
  if (attentionSection) {
    analysis.attention = attentionSection[1]
      .split(/\n|;/)
      .map((l) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
      .filter((l) => l.length > 3)
      .slice(0, 6)
  }

  const nextSection = text.match(
    /(?:sugest[ãa]o de pr[óo]ximo passo|sugest[ãa]o|pr[óo]ximo passo|recomenda[çc][ãa]o)\s*[:\-–]?\s*([\s\S]+)/i,
  )
  if (nextSection) analysis.nextStep = nextSection[1].trim().slice(0, 600)

  return analysis
}

const NO_OPENAI_MESSAGE =
  'A análise de leads por IA usa a sua conexão com a OpenAI. Conecte sua conta para gerar score, pontos de atenção e sugestão de próximo passo para este lead.'

/**
 * Diálogo "Analisar lead com IA": envia o contexto do lead ao agente nativo
 * (streamAssistantChat) e renderiza score, pontos de atenção e próximo passo.
 * 503 (OpenAI não conectada) → convite honesto com ConnectorButton, nunca
 * resposta simulada.
 */
export default function LeadAiAnalysisDialog({
  open,
  onOpenChange,
  lead,
}: LeadAiAnalysisDialogProps) {
  const { toast } = useToast()
  const [creatingTask, setCreatingTask] = useState(false)
  const [taskCreated, setTaskCreated] = useState(false)
  const [loading, setLoading] = useState(false)
  const [answer, setAnswer] = useState('')
  const [needsOpenAi, setNeedsOpenAi] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const startedRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  const sourceLabel = lead?.source
    ? (CRM_SOURCE_LABELS as Record<string, string>)[lead.source] || lead.source
    : 'Não informada'
  const statusLabel = lead?.status
    ? (CRM_STATUS_LABELS as Record<string, { label: string }>)[lead.status]?.label || lead.status
    : 'novo'

  const lastContact = lead?.last_contact_date
    ? new Date(lead.last_contact_date).toLocaleString('pt-BR')
    : 'Nunca contatado'

  const prompt = useMemo(() => {
    if (!lead) return ''
    const notes = lead.notes ? `\n- Notas do criador: ${lead.notes.slice(0, 400)}` : ''
    return [
      'Você é analista de vendas do portal Ctlabs. Analise o lead abaixo e responda em português,',
      'NESTE formato exato:',
      'Score: <número de 0 a 100>',
      'Pontos de atenção:',
      '- <um ponto por linha, curto e objetivo>',
      'Sugestão de próximo passo: <ação concreta>',
      '',
      `Lead: ${lead.name}`,
      `Status: ${statusLabel}`,
      `Origem: ${sourceLabel}`,
      `Último contato: ${lastContact}${notes}`,
    ].join('\n')
  }, [lead, statusLabel, sourceLabel, lastContact])

  const startAnalysis = async () => {
    if (!lead || !prompt) return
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
        // fechou o diálogo no meio do stream — nada a fazer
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

  useEffect(() => {
    if (open && lead && !startedRef.current) {
      startedRef.current = true
      void startAnalysis()
    }
    if (!open) {
      startedRef.current = false
      abortRef.current?.abort()
      setAnswer('')
      setNeedsOpenAi(false)
      setErrorMsg('')
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lead?.id])

  const parsed = useMemo(() => parseAnalysis(answer), [answer])
  const scoreNum = parsed.score ? parseInt(parsed.score, 10) : null
  const showFallback = needsOpenAi || (!loading && !!errorMsg)

  const scoreBadge = () => {
    if (scoreNum === null) return null
    const tone =
      scoreNum >= 70
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : scoreNum >= 40
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-rose-50 text-rose-700 border-rose-200'
    return (
      <Badge variant="outline" className={`text-sm font-bold ${tone}`}>
        {scoreNum}/100
      </Badge>
    )
  }

  /** Grava a tarefa sugerida pela IA em crm_tasks vinculada ao lead — mesmo
      caminho createTask que as tarefas automáticas do funil já usam hoje. */
  const createTaskFromSuggestion = async () => {
    if (!lead || !parsed.nextStep) return
    setCreatingTask(true)
    try {
      const dueDate = new Date()
      dueDate.setDate(dueDate.getDate() + 2)
      await createTask({
        lead: lead.id,
        title: `Próximo passo (IA): ${lead.name}`,
        description: parsed.nextStep.slice(0, 500),
        due_date: dueDate.toISOString(),
      })
      toast({
        title: 'Tarefa criada!',
        description: `"${parsed.nextStep.slice(0, 120)}" entrou nas Datas Próximas deste lead.`,
      })
      setTaskCreated(true)
    } catch (err: any) {
      toast({
        title: 'Erro ao criar tarefa',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setCreatingTask(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-500" /> Análise de IA — {lead?.name ?? ''}
          </DialogTitle>
          <DialogDescription>
            Score, pontos de atenção e sugestão de próximo passo gerados pela sua IA conectada.
          </DialogDescription>
        </DialogHeader>

        {showFallback ? (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  {needsOpenAi
                    ? NO_OPENAI_MESSAGE
                    : errorMsg || 'Não foi possível concluir a análise.'}
                </p>
              </div>
            </div>
            {needsOpenAi ? (
              <div className="flex flex-col items-start gap-2">
                <ConnectorButton toolkit="openai" name="OpenAI" />
                <p className="text-xs text-muted-foreground">
                  Após conectar, clique em "Analisar novamente" para gerar o resultado.
                </p>
              </div>
            ) : (
              <Button variant="outline" onClick={startAnalysis} disabled={loading}>
                Tentar novamente
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4 py-1">
            <div className="rounded-lg border p-3 space-y-1.5 text-xs text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">Status:</span> {statusLabel} ·{' '}
                <span className="font-medium text-foreground">Origem:</span> {sourceLabel}
              </p>
              <p>
                <span className="font-medium text-foreground">Último contato:</span> {lastContact}
              </p>
            </div>

            {loading && !answer && (
              <div className="flex items-center gap-2 py-8 justify-center text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Analisando lead…
              </div>
            )}

            {answer && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <Gauge className="h-4 w-4 text-violet-500" /> Score do lead
                  </span>
                  {scoreNum !== null ? (
                    scoreBadge()
                  ) : loading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </div>

                {parsed.attention.length > 0 && (
                  <div className="rounded-lg border p-3 space-y-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <AlertTriangle className="h-4 w-4 text-amber-500" /> Pontos de atenção
                    </span>
                    <ul className="space-y-1.5">
                      {parsed.attention.map((item, i) => (
                        <li key={i} className="text-sm text-muted-foreground flex gap-2">
                          <span className="text-amber-500">•</span> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {parsed.nextStep && (
                  <div className="rounded-lg border p-3 space-y-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <ArrowRight className="h-4 w-4 text-emerald-500" /> Sugestão de próximo passo
                    </span>
                    <p className="text-sm text-muted-foreground whitespace-pre-line">
                      {parsed.nextStep}
                    </p>
                    {!loading && (
                      <Button
                        size="sm"
                        onClick={createTaskFromSuggestion}
                        disabled={creatingTask || taskCreated}
                        className="gap-1.5"
                      >
                        {creatingTask ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CalendarPlus className="h-3.5 w-3.5" />
                        )}
                        {taskCreated ? 'Tarefa criada' : 'Criar tarefa'}
                      </Button>
                    )}
                  </div>
                )}

                {!loading && !parsed.score && parsed.attention.length === 0 && !parsed.nextStep && (
                  <>
                    <Separator />
                    <p className="text-sm text-muted-foreground whitespace-pre-line">{answer}</p>
                  </>
                )}
              </div>
            )}

            {!loading && answer && (
              <Button variant="outline" size="sm" onClick={startAnalysis}>
                <Sparkles className="mr-2 h-3.5 w-3.5" /> Analisar novamente
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
