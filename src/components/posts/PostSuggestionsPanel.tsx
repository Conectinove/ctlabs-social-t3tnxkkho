import { useState } from 'react'
import { Sparkles, X, Loader2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { isOpenAiConnected } from '@/services/commentSentiment'
import { requestPostIdeas, type PostIdea, type PostIdeaContext } from '@/services/postIdeas'
import { buildPostIdeaContext } from '@/services/postIdeas'

/**
 * Painel "✨ Sugerir posts com IA" — canal REAL de IA do portal (toolkit
 * "openai" + OPENAI_CHAT_COMPLETION, mesmo padrão do AiSummaryCard). Recebe
 * os posts recentes REAIS do usuário, devolve 3–5 ideias (gancho + descrição)
 * e cada uma tem "Usar ideia", que abre o criador de post pré-preenchido.
 * Sem OpenAI conectada: convite honesto — nunca texto simulado.
 * Sem posts do usuário: estado vazio explicando que nada é enviado.
 */

export interface PostSuggestionsPanelProps {
  /** Posts recentes reais do usuário (tema + engajamento). */
  recentPosts: { content?: string; likes_count?: number; comments_count?: number }[]
  /** Abre o criador de post com o texto da ideia pré-preenchido. */
  onUseIdea: (text: string) => void
  className?: string
}

export default function PostSuggestionsPanel({
  recentPosts,
  onUseIdea,
  className,
}: PostSuggestionsPanelProps) {
  const [connected, setConnected] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ideas, setIdeas] = useState<PostIdea[] | null>(null)
  const [dismissed, setDismissed] = useState(false)

  const gerar = async () => {
    setError(null)
    // Verificação ANTES de chamar: sem OpenAI conectada mostra o convite —
    // nada é enviado e nenhum texto é simulado.
    let ok = false
    try {
      ok = await isOpenAiConnected()
    } catch {
      ok = false
    }
    setConnected(ok)
    if (!ok) return
    if (recentPosts.length === 0) return

    setLoading(true)
    try {
      const context: PostIdeaContext = buildPostIdeaContext(recentPosts)
      setIdeas(await requestPostIdeas(context))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  if (dismissed) return null

  return (
    <Card className={className}>
      <CardContent className="p-4 space-y-3">
        {!ideas && !loading && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#4d0cff] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-zinc-900">Sugerir posts com IA</p>
                <p className="text-xs text-zinc-600">
                  Ideias baseadas nos seus posts recentes e no engajamento real deles.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-10 rounded-full font-bold gap-1.5"
                onClick={() => setDismissed(true)}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
                Dispensar
              </Button>
              <Button
                size="sm"
                className="h-10 min-w-[44px] rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc] gap-1.5"
                onClick={gerar}
                disabled={loading}
              >
                <Sparkles className="h-4 w-4" aria-hidden />
                Sugerir ideias
              </Button>
            </div>
          </div>
        )}

        {/* Convite honesto: sem OpenAI conectada não há texto de IA. */}
        {connected === false && !ideas && !loading && (
          <div className="rounded-xl border border-dashed border-violet-200 bg-violet-50/40 p-3 dark:border-violet-900 dark:bg-violet-950/20">
            <p className="text-xs font-bold text-zinc-900">Conecte sua conta OpenAI</p>
            <p className="mt-0.5 text-xs text-zinc-600">
              As ideias são geradas pela SUA conta OpenAI com os dados reais dos seus posts — nada é
              simulado no portal.
            </p>
            <div className="mt-2">
              <ConnectorButton
                toolkit="openai"
                name="OpenAI"
                onConnected={() => setConnected(true)}
                onDisconnected={() => setConnected(false)}
              />
            </div>
          </div>
        )}

        {/* Estado vazio: sem posts reais nada é enviado para a IA. */}
        {recentPosts.length === 0 && (
          <p className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600">
            Você ainda não tem posts publicados. Publique seu primeiro post e a IA vai usar o tema e
            o engajamento dele para sugerir ideias — sem histórico real, nada é enviado.
          </p>
        )}

        {error && (
          <p role="alert" className="flex items-start gap-1.5 text-xs text-rose-600">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        )}

        {loading && (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              Analisando seus posts recentes…
            </p>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}

        {ideas && ideas.length > 0 && (
          <ul className="space-y-2">
            {ideas.map((idea, i) => (
              <li
                key={i}
                className="rounded-xl border border-zinc-200 bg-white p-3 space-y-2 dark:border-zinc-800"
              >
                <p className="text-sm font-bold text-zinc-900">{idea.hook}</p>
                <p className="text-xs text-zinc-600">{idea.description}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-10 min-w-[44px] rounded-full font-bold gap-1.5"
                  onClick={() => onUseIdea(`${idea.hook}\n\n${idea.description}`)}
                >
                  Usar ideia
                </Button>
              </li>
            ))}
          </ul>
        )}

        {ideas && ideas.length === 0 && !error && (
          <p className="text-xs text-zinc-500">
            A IA não retornou ideias agora. Tente novamente mais tarde.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
