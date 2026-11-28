import { useState } from 'react'
import { Loader2, ShoppingBag, Sparkles, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import { createProduct } from '@/services/marketplace'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import {
  isOpenAiConnected,
  requestProductListing,
  type ProductListingSuggestion,
} from '@/services/productListingAi'

type AiState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'suggest'; suggestion: ProductListingSuggestion }
  | { phase: 'connect' }
  | { phase: 'error'; message: string }

/**
 * Prévia da sugestão da IA com ações Usar (aplica no campo) e Descartar.
 * Renderizada como texto puro — conteúdo de IA nunca vai para HTML.
 */
function SuggestionPreview({
  label,
  text,
  onUse,
  onDismiss,
}: {
  label: string
  text: string
  onUse: () => void
  onDismiss: () => void
}) {
  return (
    <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-black text-violet-700">
          <Sparkles className="h-3 w-3" aria-hidden />
          Sugestão da IA — {label}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={`Descartar sugestão de ${label}`}
          className="rounded-full p-1 text-violet-500 hover:bg-violet-100 hover:text-violet-700"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-zinc-700">{text}</p>
      <div className="mt-2 flex gap-2">
        <Button
          type="button"
          size="sm"
          onClick={onUse}
          className="h-8 rounded-full bg-[#4d0cff] px-3 text-[11px] font-bold text-white hover:bg-[#3d00dc]"
        >
          Usar
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onDismiss}
          className="h-8 rounded-full px-3 text-[11px] font-bold text-violet-700 hover:bg-violet-100"
        >
          Descartar
        </Button>
      </div>
    </div>
  )
}

export default function SellProductPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [pixKey, setPixKey] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [ai, setAi] = useState<AiState>({ phase: 'idle' })

  const generate = async () => {
    setAi({ phase: 'loading' })
    // isOpenAiConnected é assíncrona (consulta os conectores do usuário).
    if (!(await isOpenAiConnected())) {
      // Convite honesto: sem OpenAI conectada não há texto simulado.
      setAi({ phase: 'connect' })
      return
    }
    try {
      const priceLabel = price ? `R$ ${(Number(price) / 100).toFixed(2)}` : ''
      const suggestion = await requestProductListing({
        draftTitle: title,
        draftDescription: description,
        priceLabel,
      })
      setAi({ phase: 'suggest', suggestion })
    } catch (error) {
      setAi({
        phase: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Não foi possível gerar a sugestão agora. Tente novamente.',
      })
    }
  }

  const applySuggestion = (suggestion: ProductListingSuggestion) => {
    setTitle(suggestion.title)
    if (suggestion.description) setDescription(suggestion.description)
    setAi({ phase: 'idle' })
    toast({ title: 'Sugestão aplicada ao anúncio!' })
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const priceCents = Math.round(Number(price) * 100)
    if (!title.trim() || !description.trim() || !price || priceCents <= 0) {
      toast({
        title: 'Preencha todos os campos',
        description: 'Título, descrição e um preço maior que zero são obrigatórios.',
        variant: 'destructive',
      })
      return
    }
    if (!user) {
      toast({
        title: 'Entre para anunciar',
        description: 'Você precisa estar logado para publicar um anúncio.',
        variant: 'destructive',
      })
      return
    }
    setSubmitting(true)
    try {
      const product = await createProduct({
        title: title.trim(),
        description: description.trim(),
        priceCents,
        pixKey: pixKey.trim(),
      })
      toast({
        title: 'Anúncio publicado!',
        description: 'Agora é só aguardar compradores — eles pagam via Pix direto pra você.',
      })
      navigate(`/marketplace/${product.id}`)
    } catch (error) {
      toast({
        title: 'Não foi possível publicar o anúncio',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[660px] border-x border-zinc-200">
      <PageHeader title="Anunciar produto" back />

      <form onSubmit={submit} className="space-y-5 p-4 sm:p-6">
        <div className="flex items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-[#4d0cff]">
            <ShoppingBag className="h-5 w-5" aria-hidden />
          </div>
          <div>
            <h1 className="text-sm font-black text-zinc-900">Criar anúncio</h1>
            <p className="mt-0.5 text-xs leading-5 text-zinc-500">
              O anúncio aparece no marketplace da comunidade Ctlabs. O pagamento é Pix direto com o
              comprador — nada é processado pela plataforma.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={generate}
          disabled={ai.phase === 'loading'}
          className="h-10 w-full rounded-full border-violet-200 font-bold text-violet-700 hover:bg-violet-50"
        >
          {ai.phase === 'loading' ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Gerando sugestão com IA...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" aria-hidden />✨ Gerar título e descrição com IA
            </>
          )}
        </Button>

        {ai.phase === 'connect' && (
          <div className="space-y-2 rounded-2xl border border-violet-200 bg-violet-50/70 p-3">
            <p className="text-xs leading-5 text-zinc-700">
              A geração por IA usa a <strong>sua própria conta de OpenAI</strong>. Conecte-a abaixo
              para liberar os botões ✨ — nada é gerado sem a conexão.
            </p>
            <ConnectorButton
              toolkit="openai"
              name="OpenAI"
              className="h-8 rounded-full px-3 text-[11px] font-bold"
            />
          </div>
        )}

        {ai.phase === 'error' && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3">
            <p className="text-xs leading-5 text-red-700">{ai.message}</p>
          </div>
        )}

        {ai.phase === 'suggest' && (
          <div className="space-y-2">
            <SuggestionPreview
              label="título"
              text={ai.suggestion.title}
              onUse={() => setTitle(ai.suggestion.title)}
              onDismiss={() => setAi({ phase: 'idle' })}
            />
            {ai.suggestion.description && (
              <SuggestionPreview
                label="descrição"
                text={ai.suggestion.description}
                onUse={() => {
                  setTitle(ai.suggestion.title)
                  setDescription(ai.suggestion.description)
                  setAi({ phase: 'idle' })
                  toast({ title: 'Sugestão aplicada ao anúncio!' })
                }}
                onDismiss={() => setAi({ phase: 'idle' })}
              />
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => applySuggestion(ai.suggestion)}
              className="h-8 w-full rounded-full bg-violet-600 text-[11px] font-bold text-white hover:bg-violet-700"
            >
              <Sparkles className="mr-1.5 h-3 w-3" aria-hidden />
              Aplicar tudo
            </Button>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="product-title">Título</Label>
          <Input
            id="product-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={80}
            placeholder="Ex.: Headset gamer semi-novo"
            autoComplete="off"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="product-description">Descrição</Label>
          <Textarea
            id="product-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            maxLength={600}
            placeholder="Descreva o produto, estado de conservação, motivo da venda..."
            autoComplete="off"
            className="min-h-[120px] resize-none"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="product-pix">Chave Pix / contato de pagamento</Label>
          <Input
            id="product-pix"
            value={pixKey}
            onChange={(e) => setPixKey(e.target.value)}
            maxLength={120}
            placeholder="chave Pix, WhatsApp, e-mail…"
            autoComplete="off"
          />
          <p className="text-[11px] text-zinc-400">
            O comprador vê essa chave no checkout, copia e paga fora da plataforma. Você também pode
            defini-la depois na página do produto.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="product-price">Preço (R$)</Label>
          <Input
            id="product-price"
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            placeholder="0,00"
            autoComplete="off"
          />
          <p className="text-[11px] text-zinc-400">
            Em reais. Convertido para centavos ao publicar.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/marketplace')}
            className="flex-1 rounded-full font-bold"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="flex-1 rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              'Publicar anúncio'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
