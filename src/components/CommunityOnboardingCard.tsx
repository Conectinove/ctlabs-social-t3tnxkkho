import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Circle, Sparkles, User, Users, PenSquare, ArrowRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'

interface CommunityOnboardingCardProps {
  followingCount: number
  onStartPost: () => void
}

const STORAGE_DISMISS_KEY = 'ctlabs_onboarding_dismissed'

export default function CommunityOnboardingCard({
  followingCount,
  onStartPost,
}: CommunityOnboardingCardProps) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const navigate = useNavigate()

  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_DISMISS_KEY) === 'true'
    } catch {
      return false
    }
  })

  if (dismissed) return null

  // Etapas de ativação seguras contra dados nulos/novos usuários
  const hasProfileInfo = Boolean(user?.bio && user.bio.trim().length > 0)
  const hasAvatar = Boolean(user?.avatar)
  const isProfileComplete = Boolean(hasProfileInfo || hasAvatar)
  const isFollowingAnyone = (followingCount || 0) > 0

  const steps = [
    {
      id: 'profile',
      label: 'Completar seu perfil',
      detail: hasProfileInfo ? 'Bio e avatar atualizados' : 'Adicione foto e biografia ao perfil',
      completed: Boolean(user && isProfileComplete),
      actionLabel: 'Editar perfil',
      onClick: () => {
        if (!user) {
          openAuth('login')
        } else {
          navigate('/configuracoes')
        }
      },
      icon: User,
    },
    {
      id: 'follow',
      label: 'Seguir pessoas e criadores',
      detail:
        followingCount > 0
          ? `Você já segue ${followingCount} ${followingCount === 1 ? 'perfil' : 'perfis'}`
          : 'Descubra criadores e amigos no explorar',
      completed: isFollowingAnyone,
      actionLabel: 'Explorar perfis',
      onClick: () => navigate('/busca'),
      icon: Users,
    },
    {
      id: 'first_post',
      label: 'Criar sua primeira publicação',
      detail: 'Compartilhe um clipe, streaming, imagem ou pensamento',
      completed: false,
      actionLabel: 'Publicar agora',
      onClick: onStartPost,
      icon: PenSquare,
    },
  ]

  const completedCount = steps.filter((s) => s.completed).length
  const progressPercent = Math.round((completedCount / steps.length) * 100)

  const handleDismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(STORAGE_DISMISS_KEY, 'true')
    } catch {
      // fallback
    }
  }

  return (
    <div className="relative border-b border-zinc-200 bg-gradient-to-br from-violet-50/70 via-white to-amber-50/40 p-4 sm:p-5">
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dispensar guia de boas-vindas"
        className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#4d0cff] text-white shadow-sm">
          <Sparkles className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 pr-6">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-black text-zinc-950">
              {user
                ? `Boas-vindas ao Ctlabs, ${user.name || user.username}!`
                : 'Boas-vindas à comunidade Ctlabs Social!'}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-600">
            Dê os primeiros passos para personalizar sua experiência e conectar-se com streamers e
            criadores.
          </p>

          <div className="mt-3 flex items-center gap-2.5">
            <div className="h-2 flex-1 rounded-full bg-zinc-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#4d0cff] to-violet-500 transition-all duration-500 rounded-full"
                style={{ width: `${Math.max(12, progressPercent)}%` }}
              />
            </div>
            <span className="text-[11px] font-bold text-zinc-600 shrink-0">
              {completedCount} de {steps.length} concluídos ({progressPercent}%)
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {steps.map((step) => {
          const Icon = step.icon
          return (
            <div
              key={step.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-200/80 bg-white p-3 shadow-2xs transition hover:border-[#4d0cff]/40"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-50 text-[#4d0cff]">
                    <Icon className="h-4 w-4" />
                  </span>
                  {step.completed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Feito
                    </span>
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-zinc-300" />
                  )}
                </div>
                <h3 className="mt-2 text-xs font-black text-zinc-900">{step.label}</h3>
                <p className="mt-0.5 text-[11px] text-zinc-500 line-clamp-2">{step.detail}</p>
              </div>

              <Button
                variant={step.completed ? 'ghost' : 'outline'}
                size="sm"
                onClick={step.onClick}
                className="mt-2.5 h-7 w-full justify-between rounded-lg px-2 text-[11px] font-bold"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="h-3 w-3" />
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
