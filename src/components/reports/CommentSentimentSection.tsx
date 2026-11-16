import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { Loader2, Smile, Frown, Meh, RefreshCw, AlertTriangle } from 'lucide-react'
import {
  analyzeSentimentWithOpenAi,
  fetchPeriodComments,
  isOpenAiConnected,
  SentimentResult,
} from '@/services/commentSentiment'

type Phase = 'checking' | 'no-comments' | 'no-ai' | 'analyzing' | 'done' | 'error'

/**
 * Frente 4: sentimento dos comentários reais do período (aba Engajamento).
 * Chama a OpenAI conectada do usuário SÓ quando existem comentários reais
 * no período; caso contrário (ou sem IA conectada), mostra "—" honesto.
 */
export function CommentSentimentSection({
  userId,
  fromDate,
  toDate,
  periodLabel = 'Período',
}: {
  userId: string
  fromDate?: string
  toDate?: string
  periodLabel?: string
}) {
  const [phase, setPhase] = useState<Phase>('checking')
  const [result, setResult] = useState<SentimentResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aiConnected, setAiConnected] = useState<boolean | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      setPhase('checking')
      setResult(null)
      setError(null)
      if (!userId || !fromDate) {
        if (!cancelled) setPhase('no-comments')
        return
      }
      try {
        const connected = await isOpenAiConnected()
        if (cancelled) return
        setAiConnected(connected)
        if (!connected) {
          setPhase('no-ai')
          return
        }
        const comments = await fetchPeriodComments(userId, fromDate, toDate)
        if (cancelled) return
        if (!comments.length) {
          setPhase('no-comments')
          return
        }
        setPhase('analyzing')
        const res = await analyzeSentimentWithOpenAi(comments)
        if (cancelled) return
        setResult(res)
        setPhase('done')
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Falha na análise de sentimento.')
        setPhase('error')
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [userId, fromDate, toDate, reloadKey])

  const pct = (n: number) => (result && result.total > 0 ? Math.round((n / result.total) * 100) : 0)

  return (
    <Card className="shadow-xs">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Smile className="w-4 h-4 text-emerald-600" />
              Sentimento dos comentários
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Análise real dos comentários recebidos ({periodLabel}) via sua OpenAI conectada
            </CardDescription>
          </div>
          {phase === 'done' && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[11px] text-zinc-500"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              <RefreshCw className="w-3 h-3" /> Reanalisar
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-2">
        {phase === 'checking' && (
          <p className="py-4 text-center text-xs text-zinc-500 animate-pulse">
            Verificando comentários do período...
          </p>
        )}

        {phase === 'analyzing' && (
          <p className="py-4 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Analisando comentários com a IA...
          </p>
        )}

        {phase === 'no-comments' && (
          <p className="py-4 text-center text-sm font-bold text-zinc-400">
            —{' '}
            <span className="block text-[11px] font-normal text-zinc-500">
              Sem comentários reais no período selecionado para analisar.
            </span>
          </p>
        )}

        {phase === 'no-ai' && (
          <div className="py-3 text-center space-y-2">
            <p className="text-sm font-bold text-zinc-400">—</p>
            <p className="text-[11px] text-zinc-500">
              Conecte sua conta OpenAI para analisar o sentimento dos comentários reais.
            </p>
            <ConnectorButton toolkit="openai" label="Conectar OpenAI" className="mx-auto" />
          </div>
        )}

        {phase === 'error' && (
          <div className="py-3 text-center space-y-2">
            <p className="text-xs text-red-600 flex items-center justify-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              {error ?? 'Falha na análise.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[11px]"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Tentar de novo
            </Button>
          </div>
        )}

        {phase === 'done' && result && (
          <div className="space-y-3">
            {result.summary && (
              <p className="text-xs text-zinc-600 leading-relaxed border-l-2 border-primary/40 pl-2">
                {result.summary}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    key: 'positive',
                    label: 'Positivo',
                    n: result.positive,
                    cls: 'bg-emerald-500',
                    icon: Smile,
                    text: 'text-emerald-800',
                  },
                  {
                    key: 'neutral',
                    label: 'Neutro',
                    n: result.neutral,
                    cls: 'bg-zinc-400',
                    icon: Meh,
                    text: 'text-zinc-700',
                  },
                  {
                    key: 'negative',
                    label: 'Negativo',
                    n: result.negative,
                    cls: 'bg-red-400',
                    icon: Frown,
                    text: 'text-red-700',
                  },
                ] as const
              ).map((s) => (
                <div key={s.key} className="rounded-lg border bg-white/60 p-2.5 text-center">
                  <s.icon className={`w-4 h-4 mx-auto ${s.text}`} />
                  <div className={`text-lg font-black ${s.text}`}>{s.n}</div>
                  <div className="text-[10px] text-zinc-500">
                    {s.label} · {pct(s.n)}%
                  </div>
                </div>
              ))}
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 flex">
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${pct(result.positive)}%` }}
              />
              <div className="h-full bg-zinc-400" style={{ width: `${pct(result.neutral)}%` }} />
              <div className="h-full bg-red-400" style={{ width: `${pct(result.negative)}%` }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {(
                [
                  {
                    key: 'positive',
                    label: 'Positivos',
                    ex: result.examples.positive,
                    badge: 'bg-emerald-100 text-emerald-800',
                  },
                  {
                    key: 'neutral',
                    label: 'Neutros',
                    ex: result.examples.neutral,
                    badge: 'bg-zinc-100 text-zinc-600',
                  },
                  {
                    key: 'negative',
                    label: 'Negativos',
                    ex: result.examples.negative,
                    badge: 'bg-red-100 text-red-700',
                  },
                ] as const
              ).map((g) => (
                <div key={g.key} className="rounded-lg border p-2.5">
                  <Badge variant="outline" className={`text-[10px] border-transparent ${g.badge}`}>
                    {g.label}
                  </Badge>
                  <ul className="mt-1.5 space-y-1.5">
                    {g.ex.length === 0 ? (
                      <li className="text-[11px] text-zinc-400">—</li>
                    ) : (
                      g.ex.map((ex, i) => (
                        <li key={i} className="text-[11px] text-zinc-600 italic leading-snug">
                          “{ex}”
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-zinc-400 pt-1">
              Contagens e exemplos gerados pela IA a partir dos comentários reais do período
              {aiConnected === false ? '' : ''}.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default CommentSentimentSection
