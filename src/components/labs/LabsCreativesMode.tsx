import { useState, type RefObject } from 'react'
import {
  Megaphone,
  Loader2,
  Sparkles,
  AlertCircle,
  LogIn,
  Wand2,
  RefreshCw,
  Copy,
  Check,
  History,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { toast } from '@/hooks/use-toast'
import { generateLabsMedia } from '@/services/labs'
import { saveCreativeResult, markCreativeVariationUsed } from '@/services/labsCreatives'
import { CreativeReportSection } from './CreativeReportSection'
import {
  TONE_OPTIONS,
  GOAL_OPTIONS,
  VARIATION_LETTERS,
  MAX_HISTORY_ENTRIES,
  buildGenerationPrompt,
  parseCreativeVariations,
  toneLabelOf,
  goalLabelOf,
  variationUsableText,
  variationCopyText,
  chipClass,
  type AdCreativeVariation,
  type CreativeHistoryEntry,
  type ToneValue,
  type GoalValue,
} from './creativesShared'

interface LabsCreativesModeProps {
  sectionRef: RefObject<HTMLElement | null>
  isAuthenticated: boolean
  onUse: (text: string, label: string) => void
}

/**
 * Modo Criativos do Labs: gera 3 variações de criativo de anúncio (headline,
 * corpo e CTA) via IA, com tom de voz e objetivo escolhidos pelo usuário.
 * Em caso de falha, mostra erro honesto com tentar de novo — nunca inventa variações.
 */
export function LabsCreativesMode({ sectionRef, isAuthenticated, onUse }: LabsCreativesModeProps) {
  const [briefing, setBriefing] = useState('')
  const [tone, setTone] = useState<ToneValue>('profissional')
  const [goal, setGoal] = useState<GoalValue>('vendas')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [variations, setVariations] = useState<AdCreativeVariation[]>([])
  const [history, setHistory] = useState<CreativeHistoryEntry[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [lastSavedId, setLastSavedId] = useState<string | null>(null)
  const [reportKey, setReportKey] = useState(0)

  const copyVariation = async (v: AdCreativeVariation, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(variationCopyText(v))
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 2000)
      toast({
        title: 'Variação copiada!',
        description: `${label} está na área de transferência.`,
      })
    } catch {
      toast({
        title: 'Não foi possível copiar',
        description: 'Seu navegador bloqueou a cópia. Selecione o texto manualmente.',
        variant: 'destructive',
      })
    }
  }

  // Marca a variação como usada no lote persistido (relatório de desempenho)
  const markUsed = (letter: string) => {
    if (!lastSavedId) return
    markCreativeVariationUsed(lastSavedId, letter, true)
  }

  const handleGenerate = async () => {
    if (!briefing.trim()) {
      setError('Descreva o produto, a oferta ou o público no briefing antes de gerar.')
      return
    }
    setLoading(true)
    setError(null)
    const previous = variations
    try {
      const result = await generateLabsMedia({
        prompt: buildGenerationPrompt(briefing.trim(), tone, goal),
        media_type: 'geral',
        quality: 'standard',
      })
      const parsed = parseCreativeVariations(result.content || '')
      if (parsed.length === 0) {
        setError(
          'A IA respondeu, mas o texto veio em um formato que não conseguimos interpretar. Ajuste o briefing e tente de novo.',
        )
      } else {
        // Persiste o lote gerado (labs_creatives_results) — tolerante a falha,
        // nunca derruba a exibição das variações.
        const saved = await saveCreativeResult({
          briefing: briefing.trim(),
          tone,
          goal,
          variations: parsed.map((v, idx) => ({
            letter: VARIATION_LETTERS[idx] || String(idx + 1),
            headline: v.headline || '',
            body: v.body || '',
            cta: v.cta || '',
          })),
        })
        if (saved) {
          setLastSavedId(saved.id)
          setReportKey((k) => k + 1)
        } else {
          toast({
            title: 'Criativos gerados, mas não registrados',
            description:
              'Não conseguimos salvar este lote no histórico (o relatório pode ficar desatualizado). Tente gerar novamente mais tarde.',
          })
        }
        if (previous.length > 0) {
          const entry: CreativeHistoryEntry = {
            id: Date.now(),
            variations: previous,
            toneLabel: toneLabelOf(tone),
            goalLabel: goalLabelOf(goal),
            timeLabel: new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          }
          setHistory((h) => [entry, ...h].slice(0, MAX_HISTORY_ENTRIES))
          setHistoryOpen(true)
        }
        setVariations(parsed)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Não foi possível gerar agora: ${err.message}`
          : 'Não foi possível gerar agora. Tente novamente mais tarde.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section ref={sectionRef} className="mb-10">
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <h3 className="flex items-center gap-2 text-xl font-black tracking-tight text-zinc-900 dark:text-white">
            <Megaphone className="h-5 w-5 text-blue-600" aria-hidden />
            Criativos
          </h3>
          <Badge className="bg-blue-600 text-[10px] font-bold text-white">IA — TEXTO</Badge>
        </div>
        <p className="mt-1 max-w-2xl text-xs text-zinc-500 dark:text-zinc-400">
          Descreva a campanha, escolha o tom de voz e o objetivo e receba 3 variações de criativo
          (headline, corpo e CTA) geradas por IA. Gere de novo quantas vezes quiser — as anteriores
          ficam no histórico da sessão.
        </p>
      </div>

      <div className="rounded-3xl border border-zinc-200/90 bg-white p-4 shadow-lg sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
        {!isAuthenticated ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            <LogIn className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>Entre na sua conta para gerar variações de criativo com IA.</span>
          </div>
        ) : (
          <>
            <label
              htmlFor="creatives-briefing"
              className="mb-1.5 block text-xs font-bold text-zinc-700 dark:text-zinc-300"
            >
              Briefing da campanha
            </label>
            <textarea
              id="creatives-briefing"
              value={briefing}
              onChange={(e) => setBriefing(e.target.value)}
              rows={3}
              placeholder="Ex.: Curso online de fotografia para iniciantes, R$ 97, pagamento único, público criador de conteúdo iniciante..."
              className="w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <fieldset>
                <legend className="mb-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Tom de voz
                </legend>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tom de voz">
                  {TONE_OPTIONS.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      aria-pressed={tone === t.value}
                      onClick={() => setTone(t.value)}
                      className={chipClass(tone === t.value)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Objetivo
                </legend>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Objetivo">
                  {GOAL_OPTIONS.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      aria-pressed={goal === g.value}
                      onClick={() => setGoal(g.value)}
                      className={chipClass(goal === g.value)}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-zinc-400">
                Gerado via OpenAI no mesmo motor de texto do Labs — revise antes de publicar.
              </p>
              <Button
                onClick={handleGenerate}
                disabled={loading}
                className="h-9 rounded-full bg-zinc-900 px-5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
                    Gerando variações…
                  </>
                ) : variations.length > 0 ? (
                  <>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                    Gerar novamente
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                    Gerar 3 variações
                  </>
                )}
              </Button>
            </div>
          </>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <div className="flex-1">
              <span>{error}</span>
              {!loading && isAuthenticated && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleGenerate}
                  className="mt-2 h-7 rounded-full border-rose-300 px-3 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/60"
                >
                  <RefreshCw className="mr-1 h-3 w-3" aria-hidden />
                  Tentar de novo
                </Button>
              )}
            </div>
          </div>
        )}

        {loading && variations.length === 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <Skeleton className="h-4 w-20" />
                <Skeleton className="mt-3 h-5 w-3/4" />
                <Skeleton className="mt-2 h-3 w-full" />
                <Skeleton className="mt-1.5 h-3 w-2/3" />
                <Skeleton className="mt-4 h-8 w-full rounded-xl" />
              </div>
            ))}
          </div>
        )}

        {variations.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {variations.map((v, idx) => {
              const letter = VARIATION_LETTERS[idx] || String(idx + 1)
              const copyKey = `atual-${letter}`
              return (
                <div
                  key={letter}
                  className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <Badge
                      variant="outline"
                      className="border-blue-200 text-[10px] font-black text-blue-600 dark:border-blue-800 dark:text-blue-400"
                    >
                      VARIAÇÃO {letter}
                    </Badge>
                    <Wand2 className="h-3.5 w-3.5 text-zinc-400" aria-hidden />
                  </div>
                  <p className="text-sm font-black leading-snug text-zinc-900 dark:text-zinc-100">
                    {v.headline || '—'}
                  </p>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {v.body || '—'}
                  </p>
                  {v.cta && (
                    <span className="mt-2.5 inline-block w-fit rounded-full bg-[#4d0cff] px-3 py-1 text-[11px] font-bold text-white">
                      {v.cta}
                    </span>
                  )}
                  <div className="mt-3 flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!isAuthenticated}
                      onClick={() => {
                        markUsed(letter)
                        onUse(variationUsableText(v, letter), `Variação ${letter}`)
                      }}
                      className="flex-1 rounded-xl text-xs font-bold"
                    >
                      Usar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Copiar variação ${letter}`}
                      onClick={() => copyVariation(v, copyKey, `Variação ${letter}`)}
                      className="rounded-xl px-2.5"
                    >
                      {copiedKey === copyKey ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {history.length > 0 && (
          <Collapsible open={historyOpen} onOpenChange={setHistoryOpen} className="mt-4">
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 rounded-full px-3 text-[11px] font-bold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <History className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Histórico da sessão ({history.length})
                <ChevronDown
                  className={`ml-1 h-3.5 w-3.5 transition-transform ${historyOpen ? 'rotate-180' : ''}`}
                  aria-hidden
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mt-2 space-y-3">
                {history.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <p className="mb-2 text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                      {entry.timeLabel} · Tom: {entry.toneLabel} · Objetivo: {entry.goalLabel}
                    </p>
                    <div className="space-y-1.5">
                      {entry.variations.map((v, idx) => {
                        const letter = VARIATION_LETTERS[idx] || String(idx + 1)
                        const copyKey = `hist-${entry.id}-${letter}`
                        return (
                          <div
                            key={letter}
                            className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900"
                          >
                            <Badge
                              variant="outline"
                              className="shrink-0 text-[10px] font-black text-zinc-500 dark:text-zinc-400"
                            >
                              {letter}
                            </Badge>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                {v.headline || '—'}
                              </p>
                              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                {v.body || '—'}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!isAuthenticated}
                              onClick={() =>
                                onUse(
                                  variationUsableText(v, letter),
                                  `Variação ${letter} (histórico)`,
                                )
                              }
                              data-history="true"
                              className="h-7 shrink-0 rounded-full px-3 text-[11px] font-bold"
                            >
                              Usar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={`Copiar variação ${letter} do histórico`}
                              onClick={() =>
                                copyVariation(v, copyKey, `Variação ${letter} do histórico`)
                              }
                              className="h-7 shrink-0 rounded-full px-2"
                            >
                              {copiedKey === copyKey ? (
                                <Check className="h-3 w-3 text-emerald-600" aria-hidden />
                              ) : (
                                <Copy className="h-3 w-3" aria-hidden />
                              )}
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Relatório de desempenho dos criativos (lotes persistidos) */}
        {isAuthenticated && <CreativeReportSection refreshKey={reportKey} />}
      </div>
    </section>
  )
}

export default LabsCreativesMode
