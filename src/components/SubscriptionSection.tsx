import { Crown, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { subscribe, unsubscribe } from '@/services/subscriptions'
import { PREMIUM_PLAN, formatBRL } from '@/lib/monetization'
import { cn } from '@/lib/utils'

const BENEFITS = [
  'Posts exclusivos de criadores que você segue',
  'Selo de assinante no seu perfil',
  'Apoio direto aos criadores da comunidade',
]

export default function SubscriptionSection() {
  const { user, refreshUser } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const active = Boolean(user?.is_premium)

  const toggle = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      if (active) {
        await unsubscribe(user.id)
        toast({ title: 'Assinatura cancelada', description: 'Você voltou ao plano gratuito.' })
      } else {
        await subscribe(user.id)
        toast({
          title: `Bem-vindo ao ${PREMIUM_PLAN.name}!`,
          description: 'Agora você tem acesso aos posts exclusivos.',
        })
      }
      await refreshUser()
    } catch {
      toast({ title: 'Não foi possível atualizar a assinatura', variant: 'destructive' })
    }
  }

  return (
    <section id="assinatura" className="border-b p-6">
      <h2 className="flex items-center gap-2 text-base font-black">
        <Crown className="h-4 w-4 text-[#4d0cff]" />
        Assinatura
      </h2>

      <div
        className={cn(
          'mt-4 rounded-2xl border p-5',
          active ? 'border-[#4d0cff] bg-violet-50/60' : 'border-zinc-200',
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-black">
              {PREMIUM_PLAN.name}
              <span className="rounded-full bg-[#4d0cff] px-2 py-0.5 text-[9px] font-black uppercase text-white">
                {active ? 'Ativo' : 'Plano'}
              </span>
            </p>
            <p className="mt-1 text-2xl font-black tracking-tight">
              {formatBRL(PREMIUM_PLAN.priceCents)}
              <span className="text-sm font-semibold text-zinc-400">/mês</span>
            </p>
          </div>
          <Sparkles className="h-8 w-8 text-[#4d0cff]" />
        </div>

        <p className="mt-3 text-xs leading-5 text-zinc-500">{PREMIUM_PLAN.description}</p>
        <ul className="mt-3 space-y-1.5">
          {BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2 text-xs text-zinc-600">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4d0cff]" />
              {benefit}
            </li>
          ))}
        </ul>

        <Button
          type="button"
          onClick={toggle}
          className={cn(
            'mt-4 w-full rounded-full font-bold',
            active
              ? 'border border-[#4d0cff] bg-white text-[#4d0cff] hover:bg-violet-50'
              : 'bg-[#4d0cff] hover:bg-[#3d00dc]',
          )}
        >
          {active ? 'Cancelar assinatura' : `Assinar por ${PREMIUM_PLAN.label}`}
        </Button>
        <p className="mt-2 text-center text-[10px] text-zinc-400">
          Valor ilustrativo — nenhum pagamento real é processado nesta versão.
        </p>
      </div>
    </section>
  )
}
