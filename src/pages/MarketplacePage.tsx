import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, Heart, Plus, Search, ShoppingBag, X } from 'lucide-react'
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

/** Faixas de preço client-side sobre price_cents (centavos). */
const PRICE_RANGES = [
  { key: 'ate50', label: 'Até R$ 50', min: 0, max: 5000 },
  { key: 'r50a200', label: 'R$ 50–200', min: 5000, max: 20000 },
  { key: 'r200mais', label: 'R$ 200+', min: 20000, max: Infinity },
] as const

type PriceRangeKey = (typeof PRICE_RANGES)[number]['key']

export default function MarketplacePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'todos' | 'desejos'>('todos')
  // Busca + ordenação client-side sobre a lista já carregada
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState<'recent' | 'price_asc' | 'price_desc'>('recent')
  // Faixa de preço: uma ativa por vez (chips removíveis)
  const [priceRange, setPriceRange] = useState<PriceRangeKey | null>(null)

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false))
  }, [])

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase()
    // Busca cobre título, descrição, vendedor (username e nome) e comunidade
    let list = products
    if (q) {
      list = list.filter((p) => {
        const haystack = [
          p.title,
          p.description || '',
          p.expand?.seller?.username || '',
          p.expand?.seller?.name || '',
          p.expand?.community?.name || '',
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(q)
      })
    }
    if (priceRange) {
      const range = PRICE_RANGES.find((r) => r.key === priceRange)
      if (range) {
        list = list.filter((p) => p.price_cents >= range.min && p.price_cents < range.max)
      }
    }
    const sorted = [...list]
    if (order === 'price_asc') sorted.sort((a, b) => a.price_cents - b.price_cents)
    else if (order === 'price_desc') sorted.sort((a, b) => b.price_cents - a.price_cents)
    else sorted.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime())
    return sorted
  }, [products, query, order, priceRange])

  const hasAnyFilter = Boolean(query.trim()) || priceRange !== null
  const clearAllFilters = () => {
    setQuery('')
    setPriceRange(null)
  }

  const orderChips: { key: typeof order; label: string }[] = [
    { key: 'recent', label: 'Mais recentes' },
    { key: 'price_asc', label: 'Menor preço' },
    { key: 'price_desc', label: 'Maior preço' },
  ]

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
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/compras')}
                  className="rounded-full font-bold"
                >
                  <ShoppingBag className="mr-1.5 h-4 w-4" />
                  Minhas compras
                </Button>
                <Button
                  size="sm"
                  onClick={() => navigate('/marketplace/vender')}
                  className="rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Vender
                </Button>
              </div>
            )}
          </div>

          {/* Busca por título/descrição + ordenação (client-side) */}
          <div className="space-y-2.5 border-b bg-white px-4 py-3 sm:px-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por produto, vendedor ou comunidade…"
                aria-label="Buscar produtos no marketplace"
                className="h-11 w-full rounded-full border border-zinc-200 bg-zinc-50 pl-9 pr-9 text-sm outline-none transition focus:border-[#4d0cff]/50 focus:bg-white focus-visible:ring-2 focus-visible:ring-[#4d0cff]/30"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <ArrowDownUp className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden />
              {orderChips.map((chip) => (
                <button
                  key={chip.key}
                  onClick={() => setOrder(chip.key)}
                  aria-pressed={order === chip.key}
                  className={cn(
                    'h-10 shrink-0 rounded-full border px-3.5 text-xs font-bold transition',
                    order === chip.key
                      ? 'border-[#4d0cff] bg-[#4d0cff]/10 text-[#4d0cff]'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900',
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="flex h-10 shrink-0 items-center gap-1 text-xs font-semibold text-zinc-500">
                Preço:
              </span>
              {PRICE_RANGES.map((range) => {
                const active = priceRange === range.key
                return (
                  <button
                    key={range.key}
                    onClick={() => setPriceRange(active ? null : range.key)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex h-10 min-w-10 shrink-0 items-center gap-1 rounded-full border px-3.5 text-xs font-bold transition',
                      active
                        ? 'border-[#4d0cff] bg-[#4d0cff]/10 text-[#4d0cff]'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900',
                    )}
                  >
                    {range.label}
                    {active && <X className="h-3.5 w-3.5" aria-hidden />}
                    {active && <span className="sr-only">(remover filtro)</span>}
                  </button>
                )
              })}
              <span className="ml-auto shrink-0 self-center text-[11px] text-zinc-400">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'produto' : 'produtos'}
              </span>
            </div>
            {hasAnyFilter && (
              <div className="flex items-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="h-10 gap-1.5 text-xs text-zinc-500 hover:text-zinc-800"
                >
                  <X className="h-3.5 w-3.5" />
                  Limpar filtros
                </Button>
              </div>
            )}
          </div>

          {loading ? (
            <ProductCardSkeletonGrid />
          ) : !products.length ? (
            <EmptyState
              icon={ShoppingBag}
              title="Nenhum produto no marketplace"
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
          ) : !filteredProducts.length ? (
            <EmptyState
              icon={Search}
              title={
                query.trim()
                  ? `Nenhum resultado para '${query.trim()}'`
                  : 'Nenhum resultado com os filtros'
              }
              description="Tente outro termo, outra faixa de preço ou limpe os filtros para ver todos os anúncios."
              action={
                <Button
                  onClick={clearAllFilters}
                  className="min-h-10 rounded-full bg-[#4d0cff] font-bold"
                >
                  <X className="mr-1.5 h-4 w-4" />
                  Limpar filtros
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:px-6">
              {filteredProducts.map((product) => (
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
          )}
        </>
      ) : null}
    </div>
  )
}
