import { User } from '@/types'
import { formatBRL, PREMIUM_PLAN } from '@/lib/monetization'
import { bannerUrl, avatarUrl } from '@/lib/media'
import { CheckCircle2, Star } from 'lucide-react'

interface CreatorSubscriptionCardProps {
  creator: User
  subscribersCount?: number
  isSubscribed?: boolean
  onOpenSubscribeModal: () => void
}

export default function CreatorSubscriptionCard({
  creator,
  subscribersCount = 0,
  isSubscribed = false,
  onOpenSubscribeModal,
}: CreatorSubscriptionCardProps) {
  const title = creator.subscription_title || `The West Side 🤠💕`
  const priceCents = creator.subscription_price_cents || PREMIUM_PLAN.priceCents
  const priceFormatted = formatBRL(priceCents)

  // Extrair benefícios
  let rawBenefits: string[] = []
  if (Array.isArray(creator.subscription_benefits)) {
    rawBenefits = creator.subscription_benefits
  } else if (typeof creator.subscription_benefits === 'string') {
    try {
      const parsed = JSON.parse(creator.subscription_benefits)
      if (Array.isArray(parsed)) rawBenefits = parsed
    } catch {
      rawBenefits = [creator.subscription_benefits]
    }
  }

  const defaultBenefits = [
    'All my subscriber-only posts and media',
    'Send me a direct message anytime',
    'Subscriber feed in my community',
  ]

  const benefitsList = rawBenefits.length > 0 ? rawBenefits : defaultBenefits

  return (
    <div className="rounded-3xl border border-zinc-200 bg-white overflow-hidden shadow-xs">
      {/* Capa com foto do criador e degradê suave */}
      <div className="relative h-44 w-full bg-zinc-900 overflow-hidden">
        <img
          src={bannerUrl(creator) || avatarUrl(creator)}
          alt={creator.username}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
      </div>

      <div className="p-5 space-y-4">
        {/* Título e Preço */}
        <div>
          <h3 className="text-xl font-black text-zinc-900 leading-snug">{title}</h3>
          <p className="text-lg font-black text-zinc-900 mt-0.5">
            {priceFormatted}
            <span className="text-xs font-normal text-zinc-500 ml-1">/ mês</span>
          </p>
        </div>

        {/* Benefícios incluídos */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-zinc-700">Benefícios incluídos</p>

          {/* Destaque caixa cinza Fundador (primeiros 100 assinantes) */}
          <div className="rounded-2xl bg-zinc-100 p-3.5 flex items-start gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-rose-500 text-white text-[11px] font-black">
              ★
            </span>
            <div className="text-xs font-semibold leading-relaxed">
              <p className="font-bold text-zinc-900">
                Os primeiros 100 assinantes ganham um badge de Fundador
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                {subscribersCount < 100
                  ? `${100 - subscribersCount} vagas restantes de Fundador`
                  : 'Vagas de fundador preenchidas'}
              </p>
            </div>
          </div>

          {/* Lista em bullets */}
          <div className="space-y-2 pt-1">
            {benefitsList.map((item, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs text-zinc-700">
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-900 mt-1.5 shrink-0" />
                <span className="leading-snug">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Botão verde Inscrever-se ou Inscrito */}
        <div className="pt-2">
          {isSubscribed ? (
            <button
              type="button"
              onClick={onOpenSubscribeModal}
              className="w-full h-11 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 font-bold text-sm transition flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Inscrito ✓</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSubscribeModal}
              className="w-full h-11 rounded-full bg-[#00ba51] hover:bg-[#009e44] text-white font-black text-sm shadow-sm transition transform active:scale-98 flex items-center justify-center gap-2"
            >
              <Star className="h-4 w-4 fill-white" />
              <span>Inscrever-se</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
