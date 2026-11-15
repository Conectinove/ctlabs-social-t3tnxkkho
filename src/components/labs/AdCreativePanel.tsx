import { useState } from 'react'
import { Sparkles, Copy, Check, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/hooks/use-toast'

export interface AdCreativeVariation {
  headline: string
  body: string
  cta: string
}

interface AdCreativePanelProps {
  variations: AdCreativeVariation[]
  generating: boolean
  error: string | null
  onGenerate: () => void
  onUse: (variation: AdCreativeVariation, index: number) => void
  hasPrompt: boolean
}

/**
 * Painel do modo Criativos no Labs: gera 3 variações de criativo de anúncio
 * (headline, corpo e CTA) via OpenAI e permite usar cada uma no prompt.
 * Fallback honesto: em falha mostra aviso, nunca inventa "gerado com IA".
 */
export function AdCreativePanel({
  variations,
  generating,
  error,
  onGenerate,
  onUse,
  hasPrompt,
}: AdCreativePanelProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const copyVariation = async (v: AdCreativeVariation, index: number) => {
    const text = `Headline: ${v.headline}\nCorpo: ${v.body}\nCTA: ${v.cta}`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    } catch {
      toast({
        title: 'Não foi possível copiar',
        description: 'Seu navegador bloqueou a cópia. Selecione o texto manualmente.',
        variant: 'destructive',
      })
    }
    return
  }

  return (
    <Card className="border-zinc-200 dark:border-zinc-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-black text-zinc-900 dark:text-white">
          <Sparkles className="h-4 w-4 text-[#4d0cff]" aria-hidden />
          Criativos de anúncio (3 variações)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {hasPrompt
            ? 'Usamos o prompt da caixa acima como briefing do criativo.'
            : 'Escreva um briefing na caixa de prompt acima e clique em Gerar criativos.'}
        </p>

        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          </div>
        )}

        {generating && (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            Gerando 3 variações com IA (OpenAI)…
          </div>
        )}

        {variations.length > 0 && !generating && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {variations.map((v, i) => (
              <div
                key={i}
                className="flex flex-col rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
              >
                <Badge variant="outline" className="mb-2 self-start text-[10px]">
                  Variação {i + 1}
                </Badge>
                <p className="text-sm font-bold text-zinc-900 dark:text-white">{v.headline}</p>
                <p className="mt-1 flex-1 text-xs text-zinc-600 dark:text-zinc-300">{v.body}</p>
                <p className="mt-2 text-[11px] font-black uppercase tracking-wide text-[#4d0cff] dark:text-violet-400">
                  {v.cta}
                </p>
                <div className="mt-3 flex items-center gap-1.5">
                  <Button
                    size="sm"
                    className="h-7 flex-1 bg-[#4d0cff] text-[11px] font-bold text-white hover:bg-[#3d00e0]"
                    onClick={() => onUse(v, i)}
                  >
                    Usar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px]"
                    onClick={() => copyVariation(v, i)}
                  >
                    {copiedIndex === i ? (
                      <Check className="h-3 w-3" aria-hidden />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden />
                    )}
                  </Button>
                  <span className="sr-only">Copiar variação {i + 1}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <Button
          size="sm"
          onClick={onGenerate}
          disabled={generating}
          className="rounded-full bg-zinc-900 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {generating ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden />
          )}
          Gerar criativos
        </Button>
      </CardContent>
    </Card>
  )
}

export default AdCreativePanel
