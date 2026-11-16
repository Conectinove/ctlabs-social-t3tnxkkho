import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { isOpenAiConnected, requestAiSummary, type AiSummary } from '@/services/aiSummary'
import { Sparkles } from 'lucide-react'

/**
 * Resumo com IA de uma tela — canal REAL de IA do portal (toolkit "openai"
 * conectado pelo usuário + OPENAI_CHAT_COMPLETION). Nada é simulado: sem
 * OpenAI conectada o card mostra o convite para conectar (o mesmo padrão dos
 * outros pontos de IA do portal), nunca um texto fabricado.
 */

export interface AiSummaryPayload {
  titulo: string
  /** Texto estruturado com as métricas REAIS da tela (números já formatados). */
  dados: string
}

export function AiSummaryCard({ payload }: { payload: AiSummaryPayload }) {
  const [connected, setConnected] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<AiSummary | null>(null)

  // Verificação de conexão: isOpenAiConnected() do canal existente — reutilizada, não duplicada.
  useEffect(() => {
    let cancelled = false
    isOpenAiConnected()
      .then((ok) => {
        if (!cancelled) setConnected(ok)
      })
      .catch(() => {
        if (!cancelled) setConnected(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const gerar = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setSummary(await requestAiSummary(payload.titulo, payload.dados))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [payload.titulo, payload.dados])

  if (connected === false) {
    // Convite honesto: sem OpenAI conectada não há texto de IA — só o convite.
    return (
      <Card className="border-dashed border-violet-200 bg-violet-50/40 dark:border-violet-900 dark:bg-violet-950/20">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#4d0cff] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-zinc-900">Resumo com IA — {payload.titulo}</p>
              <p className="text-xs text-zinc-600">
                Conecte sua conta OpenAI para gerar um resumo real deste painel com 1 clique.
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <ConnectorButton toolkit="openai" name="OpenAI" />
          </div>
        </CardContent>
      </Card>
    )
  }

  if (connected === null) {
    // Ainda verificando a conexão: nada de IA é mostrado antes da checagem.
    return (
      <Card className="border-dashed border-zinc-200">
        <CardContent className="p-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-2 h-3 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-violet-200 bg-gradient-to-r from-violet-50/60 to-purple-50/40 dark:border-violet-900 dark:from-violet-950/30 dark:to-purple-950/20">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
            <Sparkles className="h-4 w-4 text-violet-600" />
            Resumo com IA — {payload.titulo}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={gerar}
            disabled={loading}
            className="h-8 shrink-0 gap-1.5 text-xs font-bold"
            aria-label={`Gerar resumo com IA de ${payload.titulo}`}
          >
            <Sparkles className={`h-3.5 w-3.5 ${loading ? 'animate-pulse' : ''}`} />
            {summary ? 'Gerar novamente' : loading ? 'Gerando…' : 'Gerar resumo'}
          </Button>
        </div>

        {loading && (
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        )}

        {!loading && error && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {error}
          </p>
        )}

        {!loading && !error && summary && (
          <div className="space-y-2">
            <p className="text-sm leading-relaxed text-zinc-800">{summary.paragraph}</p>
            {summary.recommendations.length > 0 && (
              <ul className="space-y-1">
                {summary.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-zinc-600">
                    <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-violet-500" aria-hidden />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {!loading && !error && !summary && (
          <p className="text-xs text-zinc-600">
            Gere um parágrafo curto com o que os números deste painel dizem — e 1–2 recomendações
            acionáveis — usando a sua OpenAI conectada.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export default AiSummaryCard
