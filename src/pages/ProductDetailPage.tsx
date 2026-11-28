import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, ShieldCheck, ShoppingBag } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'
import { createOrder, getProduct, updateProductPixKey } from '@/services/marketplace'
import WishlistButton from '@/components/WishlistButton'
import { ProductCardSkeletonGrid, productImageUrl } from '@/pages/MarketplacePage'
import { timeAgo } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
import PixCheckoutDialog from '@/components/marketplace/PixCheckoutDialog'
import { Product } from '@/types'

export default function ProductDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [pixKeyInput, setPixKeyInput] = useState('')
  const [savingPixKey, setSavingPixKey] = useState(false)

  useEffect(() => {
    getProduct(id)
      .then(setProduct)
      .catch(() => setProduct(null))
      .finally(() => setLoading(false))
  }, [id])

  const startCheckout = () => {
    if (!user) {
      openAuth('login')
      return
    }
    setCheckoutOpen(true)
  }

  const registerOrder = async () => {
    if (!product) return
    await createOrder(product.id, product.seller, product.price_cents, 'pix')
  }

  // Vendedor define/ajusta a chave Pix do anúncio direto na página (update
  // liberado pela migração 0090).
  const savePixKey = async () => {
    if (!product) return
    setSavingPixKey(true)
    try {
      await updateProductPixKey(product.id, pixKeyInput.trim())
      setProduct({ ...product, pix_key: pixKeyInput.trim() })
      toast({ title: 'Chave Pix salva!' })
    } catch {
      toast({
        title: 'Não foi possível salvar a chave',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setSavingPixKey(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-[660px] border-x border-zinc-200">
        <PageHeader title="Produto" back />
        <ProductCardSkeletonGrid count={1} className="p-4 sm:p-6" />
      </div>
    )
  }
  if (!product) {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-[660px] border-x border-zinc-200">
        <PageHeader title="Produto" back />
        <p className="py-20 text-center text-sm text-zinc-400">Produto não encontrado.</p>
      </div>
    )
  }

  const seller = product.expand?.seller
  const image = productImageUrl(product)
  const isOwn = user?.id === seller?.id

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[660px] border-x border-zinc-200">
      <PageHeader title="Produto" back />
      <div className="bg-white">
        {image ? (
          <img
            src={image}
            alt={product.title}
            className="max-h-[420px] w-full border-b border-zinc-100 object-cover"
          />
        ) : (
          <div className="grid h-56 w-full place-items-center border-b border-zinc-100 bg-zinc-100 text-zinc-400">
            <ShoppingBag className="h-12 w-12" />
          </div>
        )}
        <div className="space-y-4 p-4 sm:p-6">
          {product.expand?.community && (
            <span className="inline-block rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-[#4d0cff]">
              {product.expand.community.name}
            </span>
          )}
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-xl font-black leading-tight">{product.title}</h1>
            <p className="shrink-0 text-xl font-black text-[#4d0cff]">
              {formatBRL(product.price_cents)}
            </p>
          </div>
          {product.description && (
            <p className="whitespace-pre-line text-sm leading-6 text-zinc-600">
              {product.description}
            </p>
          )}
          <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 p-3">
            <ProfileAvatar user={seller} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{seller?.name || seller?.username}</p>
              <p className="text-xs text-zinc-500">
                @{seller?.username} · {timeAgo(product.created || '')}
              </p>
            </div>
            {user && !isOwn && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/conversas?user=${product.seller}`)}
                className="rounded-full font-bold"
              >
                Mensagem
              </Button>
            )}
          </div>

          {isOwn ? (
            <div className="space-y-2 rounded-2xl border border-dashed border-zinc-300 p-3">
              <p className="text-xs font-bold text-zinc-700">
                Sua chave Pix / contato (o comprador vê e paga fora da plataforma):
              </p>
              <div className="flex gap-2">
                <Input
                  value={pixKeyInput}
                  onChange={(e) => setPixKeyInput(e.target.value)}
                  placeholder="chave Pix, WhatsApp, e-mail…"
                  aria-label="Chave Pix ou contato do vendedor"
                  className="rounded-full"
                />
                <Button
                  onClick={savePixKey}
                  disabled={savingPixKey}
                  className="shrink-0 rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
                >
                  {savingPixKey ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar'}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              onClick={startCheckout}
              className="w-full rounded-full bg-[#4d0cff] py-6 text-base font-black hover:bg-[#3d00dc]"
            >
              Comprar com Pix
            </Button>
          )}

          <div className="flex items-center gap-2 rounded-2xl bg-zinc-50 p-3 text-xs text-zinc-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            Pagamento combinado direto com o vendedor via Pix — nada é processado pela plataforma.
          </div>
        </div>
      </div>

      <PixCheckoutDialog
        product={product}
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        onRegisterOrder={registerOrder}
        onGoToMarketplace={() => navigate('/marketplace')}
      />
    </div>
  )
}
