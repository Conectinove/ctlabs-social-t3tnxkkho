import { useEffect, useState } from 'react'
import { Heart, Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { addToWishlist, isInWishlist, removeFromWishlist } from '@/services/wishlist'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

/** Coração "salvar na lista de desejos" reutilizável (Marketplace). */
export default function WishlistButton({
  productId,
  className,
}: {
  productId: string
  className?: string
}) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    setReady(false)
    if (!user) {
      setSaved(false)
      setReady(true)
      return
    }
    isInWishlist(productId)
      .then((value) => {
        if (!cancelled) setSaved(value)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [productId, user])

  const toggle = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    setBusy(true)
    const next = !saved
    try {
      if (next) await addToWishlist(productId)
      else await removeFromWishlist(productId)
      setSaved(next)
      toast({
        title: next ? 'Salvo na lista de desejos' : 'Removido da lista de desejos',
      })
    } catch {
      toast({
        title: 'Não foi possível atualizar a lista de desejos',
        variant: 'destructive',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        toggle()
      }}
      title={saved ? 'Remover da lista de desejos' : 'Salvar na lista de desejos'}
      aria-pressed={saved}
      className={cn(
        'grid h-9 w-9 place-items-center rounded-full border border-zinc-200 bg-white/90 text-zinc-500 shadow-sm backdrop-blur transition hover:text-rose-500',
        saved && 'text-rose-500',
        className,
      )}
    >
      {busy || !ready ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Heart className={cn('h-4 w-4', saved && 'fill-rose-500 text-rose-500')} />
      )}
    </button>
  )
}
