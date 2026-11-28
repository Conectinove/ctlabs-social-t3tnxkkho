import { useEffect, useState } from 'react'
import { Heart, Plus, ShoppingBag } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { getProducts } from '@/services/marketplace'
import WishlistButton from '@/components/WishlistButton'
import WishlistSection from '@/components/WishlistSection'
import { fileUrl, timeAgo } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
import { Product } from '@/types'
import { cn } from '@/lib/utils'

/** Grade de skeletons com o estilo do portal (traços arredondados pulsantes). */
export function ProductCardSkeletonGrid({
  count = 6,
  className,
}: {
  count?: number
  className?: string
}) {
  return (
    <div className={cn('grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:px-6', className)}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <Skeleton className="aspect-square w-full rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

export const productImageUrl = (product: Product) =>
  product.image ? fileUrl('products', product.id, product.image) : ''

export default function MarketplacePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'todos' | 'desejos'>('todos')

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[760px] border-x border-zinc-200">
      <PageHeader title="Marketplace" back />
      <div className="flex gap-1 border-b border-zinc-200 bg-white px-4 pt-1 sm:px-6">
        {(
          [
            { key: 'todos', label: 'Anúncios' },
            { key: 'desejos', label: 'Lista de desejos' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={
              tab === item.key
                ? 'border-b-2 border-[#4d0cff] px-4 py-2.5 text-sm font-black text-[#4d0cff]'
                : 'border-b-2 border-transparent px-4 py-2.5 text-sm font-bold text-zinc-500 hover:text-zinc-800'
            }
          >
            <span className="flex items-center gap-1.5">
              {item.key === 'desejos' && <Heart className="h-4 w-4" />}
              {item.label}
            </span>
          </button>
        ))}
      </div>
      {tab === 'desejos' ? <WishlistSection /> : null}
      {tab === 'todos' ? (
        <>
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
            <ProductCardSkeletonGrid />
          ) : products.length ? (
            <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:px-6">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left transition hover:border-[#4d0cff]/40 hover:shadow-sm"
                >
                  <WishlistButton productId={product.id} className="absolute right-2 top-2 z-10" />
                  <button
                    onClick={() => navigate(`/marketplace/${product.id}`)}
                    className="block w-full text-left"
                  >
                    {productImageUrl(product) ? (
                      <img
                        src={productImageUrl(product)}
                        alt={product.title}
                        loading="lazy"
                        decoding="async"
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
                        <span className="truncate">
                          {product.expand?.seller?.username || 'vendedor'}
                        </span>
                        {product.expand?.community && (
                          <span className="truncate text-[#4d0cff]">
                            · {product.expand.community.name}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-400">{timeAgo(product.created)}</p>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ShoppingBag}
              title="Nenhum produto anunciado ainda"
              description="Quando alguém da comunidade publicar um anúncio no marketplace, ele aparecerá aqui."
              action={
                user ? (
                  <Button
                    onClick={() => navigate('/marketplace/vender')}
                    className="rounded-full bg-[#4d0cff] font-bold"
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Anunciar primeiro produto
                  </Button>
                ) : undefined
              }
            />
          )}
        </>
      ) : null}
    </div>
  )
}
