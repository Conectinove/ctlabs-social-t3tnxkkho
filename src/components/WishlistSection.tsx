import { useEffect, useState } from 'react'
import { Heart, Loader2, ShoppingBag, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { getWishlist, removeFromWishlist } from '@/services/wishlist'
import { productImageUrl } from '@/pages/MarketplacePage'
import { timeAgo } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
import { WishItem } from '@/types'

/** Aba "Lista de desejos" do Marketplace — produtos salvos pelo usuário logado. */
export default function WishlistSection() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const [items, setItems] = useState<WishItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!user) {
      setLoading(false)
      setError(false)
      return
    }
    let cancelled = false
    getWishlist()
      .then((list) => {
        if (!cancelled) {
          setItems(list)
          setError(false)
        }
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user])

  const remove = async (productId: string) => {
    const ok = await removeFromWishlist(productId)
    if (ok) setItems((list) => list.filter((item) => item.product !== productId))
  }

  if (!user) {
    return (
      <EmptyState
        icon={Heart}
        title="Entre para ver sua lista"
        description="Faça login para salvar produtos e acompanhar a sua lista de desejos."
        action={
          <Button
            onClick={() => openAuth('login')}
            className="rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
          >
            Entrar
          </Button>
        }
      />
    )
  }

  if (loading) {
    return (
      <div className="grid h-72 place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
      </div>
    )
  }

  if (error) {
    return (
      <EmptyState
        icon={Heart}
        title="Não foi possível carregar"
        description="Tente novamente em instantes."
      />
    )
  }

  if (!items.length) {
    return (
      <EmptyState
        icon={Heart}
        title="Sua lista de desejos está vazia"
        description="Toque no coração dos produtos que você quer acompanhar — eles aparecem aqui."
      />
    )
  }

  return (
    <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:px-6">
      {items.map((item) => {
        const product = item.expand?.product
        if (!product) return null
        return (
          <div
            key={item.id}
            className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white"
          >
            <button
              onClick={() => navigate(`/marketplace/${product.id}`)}
              className="block w-full text-left"
            >
              {productImageUrl(product) ? (
                <img
                  src={productImageUrl(product)}
                  alt={product.title}
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="grid aspect-square w-full place-items-center bg-zinc-100 text-zinc-400">
                  <ShoppingBag className="h-10 w-10" />
                </div>
              )}
              <div className="space-y-1 p-3">
                <p className="truncate text-sm font-black">{product.title}</p>
                <p className="text-sm font-black text-[#4d0cff]">
                  {formatBRL(product.price_cents)}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                  <ProfileAvatar user={product.expand?.seller} size="xs" />
                  <span className="truncate">{product.expand?.seller?.username || 'vendedor'}</span>
                </div>
                <p className="text-[10px] text-zinc-400">Salvo {timeAgo(item.created)}</p>
              </div>
            </button>
            <button
              onClick={() => remove(product.id)}
              title="Remover da lista de desejos"
              className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full border border-zinc-200 bg-white/90 text-zinc-500 shadow-sm backdrop-blur transition hover:text-rose-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
