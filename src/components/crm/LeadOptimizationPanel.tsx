import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Zap, AlertTriangle, UserRound, ArrowUpRight, UserRoundX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'
import type { CrmLead } from '@/types'
import {
  buildLeadsOptimizationAiPayload,
  extractLeadRecommendations,
  type LeadRecommendation,
} from './leadsOptimizationAi'
import { LEADS_OPTIMIZATION_PROMPT } from './leadsOptimizationPrompt'

/**
 * Painel "⚡ Otimizar leads com IA": pipeline inteiro (todos os leads já
 * carregados na página, sem refetch) ao canal real de IA do portal
 * (streamAssistantChat → agente nativo → OpenAI conectada), em streaming.
 * Depois da resposta, cada lead recomendado e identificado pelo nome REAL
 * vira um chip clicável que abre o detalhe do lead no CRM.
 * 503 (OpenAI não conectada) → convite honesto com ConnectorButton.
 * Sem resposta simulada, nunca.
 */

interface LeadOptimizationPanelProps {
  leads: CrmLead[]
  /** Abre o detalhe do lead no CRM (mesmo handler do ✨ por lead). */
  onOpenLead: (lead: CrmLead) => void
}

const MSG_NO_OPENAI =
  'A otimização de leads usa a sua conexão com a OpenAI. Conecte sua conta para priorizar o pipeline de verdade.'

export function LeadOptimizationPanel({ leads, onOpenLead }: LeadOptimizationPanelProps) {
  const [loading, setLoading] = useState(false)
  const [answer, setAnswer] = useState('')
  const [needsOpenAi, setNeedsOpenAi] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [ranOnce, setRanOnce] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const prompt = useMemo(() => {
    if (leads.length === 0) return ''
    const { dados } = buildLeadsOptimizationAiPayload(leads, [])
    return `${LEADS_OPTIMIZATION_PROMPT}\n\nLEADS REAIS DO CRM:\n${dados}`
  }, [leads])

  const generate = async () => {
    if (!prompt) return
    setLoading(true)
    setAnswer('')
    setNeedsOpenAi(false)
    setErrorMsg('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setRanOnce(true)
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
        setErrorMsg(
          err instanceof AssistantChatError
            ? err.message
            : 'Falha ao falar com a IA. Tente novamente.',
        )
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setLoading(false)
      }
    }
  }

  const recommendations: LeadRecommendation[] = useMemo(
    () => (ranOnce && !loading ? extractLeadRecommendations(answer, leads) : []),
    [answer, leads, loading, ranOnce],
  )

  // Estado vazio honesto: sem leads no CRM nada é enviado à IA.
  if (leads.length === 0) {
    return (
      <Card className="border-dashed border-zinc-200">
        <CardContent className="flex items-start gap-3 p-4">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-400">
            <UserRoundX className="h-4 w-4" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-zinc-900">⚡ Otimizar leads com IA</p>
            <p className="text-xs text-zinc-600">
              Cadastre leads no CRM para a IA priorizar contatos, resgatar os esfriando e apontar
              conversões rápidas. Sem leads no pipeline, nada é enviado à IA.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const showInvite = needsOpenAi || (!loading && !!errorMsg && !answer)

  return (
    <Card className="border-violet-200 bg-gradient-to-r from-violet-50/60 to-purple-50/40 dark:border-violet-900 dark:from-violet-950/30 dark:to-purple-950/20">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
            <Zap className="h-4 w-4 text-violet-600" />⚡ Otimizar leads com IA
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={generate}
            disabled={loading}
            className="h-8 shrink-0 gap-1.5 text-xs font-bold"
            aria-label="Otimizar leads com IA"
          >
            <Zap className={`h-3.5 w-3.5 ${loading ? 'animate-pulse' : ''}`} />
            {loading ? 'Analisando…' : ranOnce ? 'Analisar novamente' : 'Analisar leads'}
          </Button>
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
                  Após conectar, clique em “Analisar leads”.
                </p>
              </div>
            )}
          </div>
        ) : (
          <>
            {loading && !answer && (
              <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Analisando {leads.length} lead(s) do
                pipeline…
              </div>
            )}

            {answer && (
              <p className="text-sm leading-relaxed text-zinc-800 whitespace-pre-line">{answer}</p>
            )}

            {recommendations.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-zinc-700">
                  Leads recomendados (clique para abrir):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recommendations.map(({ lead, reason }) => (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => onOpenLead(lead)}
                      title={reason}
                      className="group inline-flex max-w-full items-center gap-1.5 rounded-full border border-violet-300 bg-white px-2.5 py-1 text-[11px] font-bold text-violet-700 transition hover:border-violet-500 hover:bg-violet-50"
                    >
                      <UserRound className="h-3 w-3 shrink-0" aria-hidden />
                      <span className="truncate">{lead.name}</span>
                      <ArrowUpRight
                        className="h-3 w-3 shrink-0 opacity-60 transition group-hover:opacity-100"
                        aria-hidden
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {ranOnce && !loading && !answer && !errorMsg && (
              <p className="text-xs text-muted-foreground">
                A IA não retornou conteúdo. Clique em “Analisar novamente”.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

export default LeadOptimizationPanel
