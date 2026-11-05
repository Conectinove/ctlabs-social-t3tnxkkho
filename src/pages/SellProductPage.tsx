import { useState } from 'react'
import { Loader2, Send, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { createProduct } from '@/services/marketplace'
import { formatBRL } from '@/lib/monetization'

const MAX_IMAGE_MB = 5

/** Converte reais (digitação livre) em centavos inteiros. */
export const parseReais = (value: string) => {
  const normalized = value.replace(/[^\d,.]/g, '').replace(',', '.')
  const parsed = Number.parseFloat(normalized)
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return Math.round(parsed * 100)
}

export default function SellProductPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)

  const priceCents = parseReais(price)
  const canPublish = Boolean(title.trim()) && priceCents > 0

  const selectImage = (file?: File) => {
    if (!file) return
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast({
        title: 'Imagem muito grande',
        description: `Use uma imagem de até ${MAX_IMAGE_MB} MB.`,
        variant: 'destructive',
      })
      return
    }
    if (preview) URL.revokeObjectURL(preview)
    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  const submit = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!canPublish) {
      toast({ title: 'Informe o título e um preço maior que zero' })
      return
    }
    setLoading(true)
    try {
      const product = await createProduct({
        title: title.trim(),
        description: description.trim(),
        priceCents,
        image,
      })
      toast({ title: 'Anúncio publicado!' })
      navigate(`/marketplace/${product.id}`)
    } catch (error) {
      toast({
        title: 'Não foi possível publicar o anúncio',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[660px] border-x border-zinc-200">
      <PageHeader title="Vender" back />
      <div className="space-y-4 bg-white p-4 sm:p-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-zinc-600">Título</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="O que você está vendendo?"
            maxLength={120}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold text-zinc-600">Descrição</label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detalhes do produto, estado, entrega…"
            className="min-h-[110px] resize-none"
            maxLength={2000}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold text-zinc-600">Preço em reais</label>
          <Input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0,00"
            inputMode="decimal"
          />
          {priceCents > 0 && (
            <p className="text-xs font-bold text-[#4d0cff]">{formatBRL(priceCents)}</p>
          )}
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold text-zinc-600">Foto</label>
          {preview ? (
            <div className="relative overflow-hidden rounded-2xl border">
              <img
                src={preview}
                alt="Prévia do produto"
                className="max-h-[320px] w-full object-cover"
              />
              <button
                onClick={() => {
                  setImage(null)
                  setPreview('')
                }}
                className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/70 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 py-6 text-sm font-semibold text-zinc-500 transition hover:border-[#4d0cff]/40 hover:text-[#4d0cff]">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => selectImage(e.target.files?.[0])}
              />
              Escolher foto (até {MAX_IMAGE_MB} MB)
            </label>
          )}
        </div>
        <Button
          onClick={submit}
          disabled={loading || !canPublish}
          className="h-12 w-full rounded-full bg-[#4d0cff] text-sm font-black hover:bg-[#3d00dc]"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <Send className="mr-2 h-4 w-4" />
              Publicar anúncio
            </>
          )}
        </Button>
        <p className="text-center text-[10px] text-zinc-400">
          O marketplace não processa pagamentos reais — as vendas são apenas simulação.
        </p>
      </div>
    </div>
  )
}
