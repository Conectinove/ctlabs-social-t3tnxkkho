import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, ShieldCheck, ShoppingBag } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { createOrder, getProduct } from '@/services/marketplace'
import WishlistButton from '@/components/WishlistButton'
import { ProductCardSkeletonGrid, productImageUrl } from '@/pages/MarketplacePage'
import { timeAgo } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
import { cn } from '@/lib/utils'
import { Product } from '@/types'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import { PaymentMethodType, debitCtlabsCashBalance } from '@/services/payments'

type Step = 'resumo' | 'confirmar' | 'concluido'

export default function ProductDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [step, setStep] = useState<Step>('resumo')
  const [card, setCard] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })
  const [submitting, setSubmitting] = useState(false)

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
    setStep('resumo')
    setCard('')
    setCheckoutOpen(true)
  }

  const confirm = async () => {
    if (!product) return
    if (!paymentDetails.isReady) {
      toast({
        title: 'Atenção',
        description: 'Verifique os dados do pagamento antes de prosseguir.',
        variant: 'destructive',
      })
      return
    }
    setSubmitting(true)
    try {
      if (paymentMethod === 'ctlabs_cash' && user?.id) {
        await debitCtlabsCashBalance(product.price_cents, user.id)
      }
      await createOrder(product.id, product.seller, product.price_cents, paymentMethod)
      setStep('concluido')
    } catch (err: any) {
      toast({
        title: 'Não foi possível concluir o pedido',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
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
            <div className="min-w-0">
              <h1 className="text-xl font-black tracking-tight">{product.title}</h1>
              <p className="mt-1 text-2xl font-black text-[#4d0cff]">
                {formatBRL(product.price_cents)}
              </p>
            </div>
            {!isOwn && <WishlistButton productId={product.id} className="shrink-0" />}
          </div>
          <p className="whitespace-pre-wrap text-sm leading-6 text-zinc-600">
            {product.description || 'Sem descrição.'}
          </p>
          <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 p-3">
            <ProfileAvatar user={seller} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">
                {seller?.name || seller?.username || 'Vendedor'}
              </p>
              <p className="text-[11px] text-zinc-500">
                @{seller?.username || 'vendedor'} · {timeAgo(product.created)}
              </p>
            </div>
            {seller && !isOwn && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/perfil/${seller.id}`)}
                className="rounded-full font-bold"
              >
                Ver perfil
              </Button>
            )}
          </div>
          {!isOwn && (
            <Button
              onClick={startCheckout}
              className="h-12 w-full rounded-full bg-[#4d0cff] text-sm font-black hover:bg-[#3d00dc]"
            >
              <ShoppingBag className="mr-2 h-4 w-4" />
              Comprar por {formatBRL(product.price_cents)}
            </Button>
          )}
          {isOwn && (
            <p className="rounded-2xl bg-zinc-50 p-3 text-center text-xs text-zinc-500">
              Este é o seu anúncio — outros usuários veem aqui o botão “Comprar”.
            </p>
          )}
        </div>
      </div>

      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <ShoppingBag className="h-4 w-4 text-[#4d0cff]" />
              {step === 'concluido' ? 'Pedido concluído' : 'Checkout'}
            </DialogTitle>
            <DialogDescription>
              Simulação — nenhuma cobrança real é processada nesta versão.
            </DialogDescription>
          </DialogHeader>

          {step === 'resumo' && (
            <div className="space-y-4">
              <div className="flex gap-3 rounded-2xl border border-zinc-200 p-3">
                {image ? (
                  <img
                    src={image}
                    alt=""
                    className="h-16 w-16 rounded-xl border border-zinc-200 object-cover"
                  />
                ) : (
                  <div className="grid h-16 w-16 place-items-center rounded-xl bg-zinc-100 text-zinc-400">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black">{product.title}</p>
                  <p className="text-xs text-zinc-500">
                    Vendedor: @{seller?.username || 'vendedor'}
                  </p>
                  <p className="mt-1 text-base font-black text-[#4d0cff]">
                    {formatBRL(product.price_cents)}
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setStep('confirmar')}
                className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                Continuar
              </Button>
            </div>
          )}

          {step === 'confirmar' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl bg-zinc-50 p-3 text-sm">
                <span className="font-semibold text-zinc-600">Total do pedido</span>
                <span className="font-black text-[#4d0cff]">{formatBRL(product.price_cents)}</span>
              </div>

              <PaymentMethodSelector
                amountCents={product.price_cents}
                selectedMethod={paymentMethod}
                onSelectMethod={setPaymentMethod}
                onDetailsChange={setPaymentDetails}
                disabled={submitting}
              />

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setStep('resumo')}
                  className="flex-1 rounded-full font-bold"
                >
                  Voltar
                </Button>
                <Button
                  onClick={confirm}
                  disabled={submitting || !paymentDetails.isReady}
                  className="flex-1 rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar pedido'}
                </Button>
              </div>
            </div>
          )}

          {step === 'concluido' && (
            <div className="space-y-4 text-center">
              <CheckCircle2
                className={cn('mx-auto h-12 w-12 text-emerald-500')}
                aria-hidden="true"
              />
              <p className="text-sm font-black">Pedido registrado com sucesso!</p>
              <p className="text-xs leading-5 text-zinc-500">
                Compra simulada — seu pedido de {formatBRL(product.price_cents)} em “{product.title}
                ” foi registrado, mas nada foi cobrado.
              </p>
              <Button
                onClick={() => {
                  setCheckoutOpen(false)
                  navigate('/marketplace')
                }}
                className="w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                Voltar ao marketplace
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
