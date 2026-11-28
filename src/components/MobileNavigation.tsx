import {
  Bell,
  Calendar,
  Home,
  Menu,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Users2,
  Sparkles,
} from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useNotifications } from '@/contexts/NotificationsContext'
import ProfileAvatar from '@/components/ProfileAvatar'

interface MobileNavigationProps {
  /** Chamado quando o botão de menu (hambúrguer) do header é pressionado. */
  onMenuClick?: () => void
}

export default function MobileNavigation({ onMenuClick }: MobileNavigationProps) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { unreadNotifications, unreadMessages } = useNotifications()
  const navigate = useNavigate()

  const compose = () => {
    if (!user) {
      openAuth('login')
      return
    }
    navigate('/')
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('ctlabs:compose')), 50)
  }

  // a barra inferior tem 5 posições (2 + botão central + 2): quando o usuário
  // é moderador, "Moderação" entra no lugar de "Alertas" para manter a grade
  const links = [
    { href: '/', icon: Home, label: 'Início' },
    { href: '/buscar', icon: Search, label: 'Buscar' },
    user?.is_moderator
      ? { href: '/moderacao', icon: ShieldCheck, label: 'Moderação' }
      : { href: '/notificacoes', icon: Bell, label: 'Alertas' },
    { href: '/conversas', icon: MessageSquare, label: 'Conversas' },
  ]

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur lg:hidden">
        <button
          onClick={() => navigate('/')}
          className="text-xl font-black tracking-[-0.08em] text-[#4d0cff]"
        >
          CTLABS
        </button>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => navigate('/grupos')}
            className="grid h-10 w-10 place-items-center rounded-full text-zinc-600 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
            title="Grupos"
            aria-label="Abrir grupos"
          >
            <Users2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => navigate('/labs')}
            className="grid h-10 w-10 place-items-center rounded-full text-zinc-600 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
            title="Labs AI Studio"
            aria-label="Abrir Labs AI Studio"
          >
            <Sparkles className="h-4 w-4 text-[#4d0cff]" />
          </button>
          <button
            onClick={() => navigate('/eventos')}
            className="grid h-10 w-10 place-items-center rounded-full text-zinc-600 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
            title="Eventos"
            aria-label="Abrir eventos"
          >
            <Calendar className="h-4 w-4" />
          </button>
          {user ? (
            <button
              onClick={() => navigate(`/perfil/${user.id}`)}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff] rounded-full"
              aria-label="Ver meu perfil"
            >
              <ProfileAvatar user={user} size="sm" />
            </button>
          ) : (
            <button
              onClick={() => openAuth('login')}
              className="rounded-full bg-[#4d0cff] px-3 py-1.5 text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
            >
              Entrar
            </button>
          )}
          <button
            onClick={onMenuClick}
            className="grid h-10 w-10 place-items-center rounded-full border text-zinc-600 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
            title="Abrir menu"
            aria-label="Abrir menu de navegação"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-50 grid h-[66px] grid-cols-5 border-t border-zinc-200 bg-white px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {links.slice(0, 2).map((item) => (
          <NavLink
            key={item.href}
            to={item.href}
            end={item.href === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-0.5 text-[10px] text-zinc-500',
                isActive && 'font-bold text-[#4d0cff]',
              )
            }
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </NavLink>
        ))}
        <button
          onClick={compose}
          className="mx-auto -mt-3 grid h-12 w-12 place-items-center self-center rounded-full bg-[#4d0cff] text-white shadow-[0_8px_24px_rgba(77,12,255,.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4d0cff]"
          aria-label="Criar nova publicação"
          title="Nova publicação"
        >
          <Plus className="h-6 w-6" />
        </button>
        {links.slice(2).map((item) => {
          const isNotifs = item.href === '/notificacoes'
          const isMsgs = item.href === '/conversas'
          const badgeCount = isNotifs ? unreadNotifications : isMsgs ? unreadMessages : 0

          return (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-0.5 text-[10px] text-zinc-500',
                  isActive && 'font-bold text-[#4d0cff]',
                )
              }
            >
              <div className="relative">
                <item.icon className="h-5 w-5" />
                {badgeCount > 0 && user && (
                  <span
                    className={cn(
                      'absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-black text-white',
                      isNotifs ? 'bg-[#ff2449]' : 'bg-[#4d0cff]',
                    )}
                  >
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </div>
              {item.label}
            </NavLink>
          )
        })}
      </nav>
    </>
  )
}
