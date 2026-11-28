import { useCallback, useEffect, useState } from 'react'
import { Check, Clock, Loader2, ShoppingBag, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { getMyOrders, setOrderStatus } from '@/services/marketplace'
import { formatBRL } from '@/lib/monetization'
import { timeAgo } from '@/lib/media'
import { Order, OrderStatus } from '@/types'
import { cn } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/marketplace/PixCheckoutDialog'

/**
 * Compras do marketplace: o comprador vê o status de cada pedido Pix; o
 * vendedor vê as compras dos seus anúncios pendentes e confirma/cancela
 * (update liberado pela migração 0090 — nenhuma cobrança é processada).
 */

type RoleFilter = 'todos' | 'compras' | 'vendas'

export default function OrdersPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState<RoleFilter>('todos')
  const [actingId, setActingId] = useState('')

  const load = useCallback(async () => {
    if (!user) return
    try {
      setOrders(await getMyOrders(user.id))
    } catch {
      setOrders([])
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  const act = async (order: Order, status: Extract<OrderStatus, 'confirmado' | 'cancelado'>) => {
    setActingId(order.id)
    try {
      await setOrderStatus(order.id, status)
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)))
      toast({
        title: status === 'confirmado' ? 'Compra confirmada!' : 'Compra cancelada',
        description:
          status === 'confirmado'
            ? 'Avise o comprador pelo chat — o Pix foi combinado fora da plataforma.'
            : 'O comprador verá o pedido como cancelado.',
      })
    } catch {
      toast({
        title: 'Não foi possível atualizar o pedido',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setActingId('')
    }
  }

  const visible = orders.filter((o) =>
    role === 'compras' ? o.buyer === user?.id : role === 'vendas' ? o.seller === user?.id : true,
  )

  const pendingCount = orders.filter(
    (o) => o.seller === user?.id && o.status === 'aguardando',
  ).length

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[660px] border-x border-zinc-200">
      <PageHeader title="Minhas compras" back />
      <div className="border-b bg-white px-4 pt-1 sm:px-6">
        <div className="flex gap-1">
          {(
            [
              { key: 'todos', label: 'Todas' },
              { key: 'compras', label: 'Compras' },
              { key: 'vendas', label: 'Vendas' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              onClick={() => setRole(item.key)}
              aria-pressed={role === item.key}
              className={cn(
                'border-b-2 px-4 py-2.5 text-sm font-bold transition',
                role === item.key
                  ? 'border-[#4d0cff] font-black text-[#4d0cff]'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800',
              )}
            >
              {item.label}
              {item.key === 'vendas' && pendingCount > 0 && (
                <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-700">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-zinc-300" />
        </div>
      ) : !visible.length ? (
        <EmptyState
          icon={ShoppingBag}
          title="Nenhum pedido por aqui"
          description={
            role === 'vendas'
              ? 'Quando alguém comprar um dos seus anúncios, o pedido aparece aqui para você confirmar.'
              : 'Quando você comprar algo no marketplace, o pedido e o status do Pix aparecem aqui.'
          }
          action={
            <Button
              onClick={() => navigate('/marketplace')}
              className="rounded-full bg-[#4d0cff] font-bold"
            >
              Ir ao marketplace
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-zinc-100 bg-white">
          {visible.map((order) => {
            const isSellerSide = order.seller === user?.id
            const other = isSellerSide ? order.expand?.buyer : order.expand?.seller
            const pending = (order.status || 'aguardando') === 'aguardando' && isSellerSide
            return (
              <li key={order.id} className="flex items-start gap-3 p-4 sm:px-6">
                <ProfileAvatar user={other} size="sm" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm font-black">
                      {order.expand?.product?.title || 'Produto removido'}
                    </p>
                    <p className="shrink-0 text-sm font-black text-[#4d0cff]">
                      {formatBRL(order.price_cents || 0)}
                    </p>
                  </div>
                  <p className="truncate text-xs text-zinc-500">
                    {isSellerSide ? 'Vendido para ' : 'Comprado de '}
                    {other?.name || other?.username || '—'} · {timeAgo(order.created || '')}
                  </p>
                  <OrderStatusBadge status={order.status} />
                  {pending && (
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => act(order, 'confirmado')}
                        disabled={actingId === order.id}
                        className="h-8 rounded-full bg-emerald-600 font-bold hover:bg-emerald-700"
                      >
                        {actingId === order.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <Check className="mr-1.5 h-3.5 w-3.5" /> Confirmar
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => act(order, 'cancelado')}
                        disabled={actingId === order.id}
                        className="h-8 rounded-full font-bold text-rose-600 hover:bg-rose-50"
                      >
                        <X className="mr-1.5 h-3.5 w-3.5" /> Cancelar
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <p className="flex items-center justify-center gap-1.5 px-4 py-6 text-center text-[11px] text-zinc-400">
        <Clock className="h-3.5 w-3.5" aria-hidden />
        O Pix é pago fora da plataforma — o status mostra o que o vendedor confirmou.
      </p>
    </div>
  )
}
