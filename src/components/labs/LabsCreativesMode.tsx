import { useState, type RefObject } from 'react'
import { Megaphone, Loader2, Sparkles, AlertCircle, LogIn, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { generateLabsMedia } from '@/services/labs'

export interface AdCreativeVariation {
  headline: string
  body: string
  cta: string
}

interface LabsCreativesModeProps {
  sectionRef: RefObject<HTMLElement | null>
  isAuthenticated: boolean
  onUse: (text: string, label: string) => void
}

const VARIATION_LETTERS = ['A', 'B', 'C']

const GENERATION_PROMPT = (
  briefing: string,
) => `Você é um copywriter sênior de anúncios digitais em português do Brasil.
Com base no briefing abaixo, gere EXATAMENTE 3 variações de criativo de anúncio (só texto), com ângulos diferentes entre si (ex.: benefício direto, prova social, urgência/oferta).

BRIEFING:
${briefing}

Responda SOMENTE no formato abaixo, sem introdução e sem conclusão:

VARIAÇÃO 1
HEADLINE: (máx. 40 caracteres)
CORPO: (máx. 125 caracteres)
CTA: (máx. 20 caracteres, imperativo)

VARIAÇÃO 2
HEADLINE: ...
CORPO: ...
CTA: ...

VARIAÇÃO 3
HEADLINE: ...
CORPO: ...
CTA: ...`

function matchField(block: string, labels: string[]): string {
  for (const label of labels) {
    const re = new RegExp(`(?:^|\\n)\\s*(?:\\*\\*)?${label}(?:\\*\\*)?\\s*[:：\\-—]\\s*(.+)`, 'i')
    const m = block.match(re)
    if (m?.[1]) return m[1].replace(/\*\*/g, '').trim()
  }
  return ''
}

/**
 * Interpreta a resposta textual da IA em até 3 variações estruturadas.
 * Não inventa dados: se o texto não tiver campos reconhecíveis, retorna lista vazia.
 */
export function parseCreativeVariations(raw: string): AdCreativeVariation[] {
  if (!raw) return []
  const text = raw.replace(/\r/g, '')
  const blocks = text
    .split(/(?:^|\n)\s*-{0,3}\s*(?:\*\*)?(?:varia[çc][ãa]o|op[çc][ãa]o|vers[ãa]o)\s*\d/i)
    .map((b) => b.trim())
    .filter(Boolean)

  const sources = blocks.length >= 2 ? blocks.slice(0, 3) : [text]
  const variations: AdCreativeVariation[] = []

  for (const block of sources) {
    const headline = matchField(block, ['headline', 'headlines', 't[íi]tulo'])
    const body = matchField(block, ['corpo', 'texto do an[úu]ncio', 'body', 'descri[çc][ãa]o'])
    const cta = matchField(block, ['cta', 'chamada para a[çc][ãa]o', 'call to action', 'bot[ãa]o'])
    if (headline || body || cta) {
      variations.push({ headline, body, cta })
    }
  }

  // Fallback de interpretação: 3 primeiras linhas não vazias como headline/corpo/CTA
  if (variations.length === 0) {
    const lines = text
      .split('\n')
      .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
      .filter((l) => l.length > 0 && !/^(varia[çc][ãa]o|op[çc][ãa]o|vers[ãa]o)\s*\d/i.test(l))
    if (lines.length >= 3) {
      variations.push({ headline: lines[0], body: lines[1], cta: lines[2] })
    }
  }

  return variations.slice(0, 3)
}

/**
 * Modo Criativos do Labs: gera 3 variações de criativo de anúncio (headline,
 * corpo e CTA) via IA, usando a mesma rota de geração de texto do Labs.
 * Em caso de falha, mostra erro honesto — nunca inventa variações.
 */
export function LabsCreativesMode({ sectionRef, isAuthenticated, onUse }: LabsCreativesModeProps) {
  const [briefing, setBriefing] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [variations, setVariations] = useState<AdCreativeVariation[]>([])

  const handleGenerate = async () => {
    if (!briefing.trim()) {
      setError('Descreva o produto, a oferta ou o público no briefing antes de gerar.')
      return
    }
    setLoading(true)
    setError(null)
    setVariations([])
    try {
      const result = await generateLabsMedia({
        prompt: GENERATION_PROMPT(briefing.trim()),
        media_type: 'geral',
        quality: 'standard',
      })
      const parsed = parseCreativeVariations(result.content || '')
      if (parsed.length === 0) {
        setError(
          'A IA respondeu, mas o texto veio em um formato que não conseguimos interpretar. Ajuste o briefing e tente de novo.',
        )
      } else {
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
          Descreva a campanha e receba 3 variações de criativo (headline, corpo e CTA) geradas por
          IA. Use uma delas como ponto de partida do seu anúncio.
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
            <span>{error}</span>
          </div>
        )}

        {variations.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {variations.map((v, idx) => {
              const letter = VARIATION_LETTERS[idx] || String(idx + 1)
              const usableText = `Criativo de anúncio (variação ${letter}):\nHEADLINE: ${v.headline}\nCORPO: ${v.body}\nCTA: ${v.cta}`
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
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!isAuthenticated}
                    onClick={() => onUse(usableText, `Variação ${letter}`)}
                    className="mt-3 w-full rounded-xl text-xs font-bold"
                  >
                    Usar
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

export default LabsCreativesMode
