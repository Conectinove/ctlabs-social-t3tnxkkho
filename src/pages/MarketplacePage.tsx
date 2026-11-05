import { useEffect, useState } from 'react'
import { Loader2, Plus, ShoppingBag } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { getProducts } from '@/services/marketplace'
import { fileUrl, timeAgo } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
import { Product } from '@/types'

export const productImageUrl = (product: Product) =>
  product.image ? fileUrl('products', product.id, product.image) : ''

export default function MarketplacePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="mx-auto min-h-screen w-full max-w-[900px] border-x border-zinc-200">
      <PageHeader title="Marketplace" back />
      <div className="flex items-center justify-between gap-3 border-b bg-white px-4 py-3 sm:px-6">
        <p className="text-xs text-zinc-500">
          Anúncios da comunidade Ctlabs. Compras são apenas simulação.
        </p>
        {user && (
          <Button
            size="sm"
            onClick={() => navigate('/marketplace/vender')}
            className="rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Vender
          </Button>
        )}
      </div>
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : products.length ? (
        <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:px-6">
          {products.map((product) => (
            <button
              key={product.id}
              onClick={() => navigate(`/marketplace/${product.id}`)}
              className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left transition hover:border-[#4d0cff]/40 hover:shadow-sm"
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
                  {product.expand?.community && (
                    <span className="truncate text-[#4d0cff]">
                      · {product.expand.community.name}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-zinc-400">{timeAgo(product.created)}</p>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={ShoppingBag}
          title="Nenhum produto ainda"
          description="Quando alguém da comunidade publicar um anúncio, ele aparece aqui."
        />
      )}
    </div>
  )
}
