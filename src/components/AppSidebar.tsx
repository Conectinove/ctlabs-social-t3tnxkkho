import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  Bookmark,
  ChevronUp,
  GalleryHorizontal,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  UsersRound,
  Users2,
  Calendar,
  Award,
  Sparkles,
  TrendingUp,
  UserCheck,
  Megaphone,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useNotifications } from '@/contexts/NotificationsContext'
import { Community } from '@/types'
import { getUserCommunities } from '@/services/communities'
import { communityImageUrl } from '@/lib/media'
import ProfileAvatar from '@/components/ProfileAvatar'

const navigation = [
  { label: 'Início', icon: Home, href: '/' },
  { label: 'Meu painel', icon: LayoutDashboard, href: '/dashboard' },
  { label: 'Buscar', icon: Search, href: '/buscar' },
  { label: 'Galeria', icon: GalleryHorizontal, href: '/galeria' },
  { label: 'Notificações', icon: Bell, href: '/notificacoes' },
  { label: 'Conversas', icon: MessageSquare, href: '/conversas' },
  { label: 'Labs', icon: Sparkles, href: '/labs' },
  { label: 'Grupos', icon: Users2, href: '/grupos' },
  { label: 'Eventos', icon: Calendar, href: '/eventos' },
  { label: 'Salvos', icon: Bookmark, href: '/salvos' },
  { label: 'Embaixadores', icon: Award, href: '/embaixadores' },
  { label: 'CRM & Leads', icon: UserCheck, href: '/crm' },
  { label: 'Anúncios & Tráfego', icon: Megaphone, href: '/anuncios' },
  { label: 'Relatórios de Vendas', icon: TrendingUp, href: '/relatorios' },
  { label: 'Configurações', icon: Settings, href: '/configuracoes' },
  { label: 'Comunidade', icon: UsersRound, href: '/comunidades' },
  { label: 'Marketplace', icon: ShoppingBag, href: '/marketplace' },
  { label: 'Minhas compras', icon: ShoppingBag, href: '/compras' },
  { label: 'Diretrizes', icon: Shield, href: '/diretrizes' },
]

const moderationItem = { label: 'Moderação', icon: ShieldCheck, href: '/moderacao' }

export default function AppSidebar() {
  const { user, logout } = useAuth()
  const { openAuth } = useAuthDialog()
  const { unreadNotifications, unreadMessages } = useNotifications()
  const navigate = useNavigate()
  const [communities, setCommunities] = useState<Community[]>([])

  useEffect(() => {
    if (!user) {
      setCommunities([])
      return
    }
    getUserCommunities(user.id)
      .then(setCommunities)
      .catch(() => setCommunities([]))
  }, [user])

  const createPost = () => {
    if (!user) {
      openAuth('login')
      return
    }
    navigate('/')
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('ctlabs:compose')), 50)
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[286px] flex-col border-r border-zinc-200 bg-white lg:flex overflow-y-auto">
      <div className="flex h-[68px] items-center justify-between border-b border-zinc-100 px-4 shrink-0">
        <button
          onClick={() => navigate('/')}
          className="group flex items-end"
          aria-label="Ir para o início"
        >
          <span className="text-[28px] font-black leading-none tracking-[-0.09em] text-[#4d0cff] transition group-hover:opacity-80">
            CTLABS
          </span>
          <span className="ml-1.5 mb-0.5 rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-black text-[#4d0cff]">
            BETA
          </span>
        </button>
        <div
          className="grid h-9 w-9 place-items-center rounded-full border border-zinc-200 text-zinc-600"
          title="Menu de navegação"
          aria-hidden="true"
        >
          <Menu className="h-4 w-4" />
        </div>
      </div>

      <nav className="space-y-1 px-2 py-2">
        {[...(user?.is_moderator ? [moderationItem] : []), ...navigation].map((item) => (
          <NavLink
            key={item.href}
            to={item.href}
            end={item.href === '/'}
            className={({ isActive }) =>
              cn(
                'flex h-10 items-center gap-3 rounded-full px-3 text-[15px] font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950',
                isActive && 'bg-zinc-100 font-bold text-zinc-950',
              )
            }
          >
            <item.icon className="h-[19px] w-[19px]" strokeWidth={1.8} />
            {item.label}
            {item.href === '/notificacoes' && user && unreadNotifications > 0 && (
              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ff2449] px-1 text-[10px] font-black text-white animate-pulse">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
            {item.href === '/conversas' && user && unreadMessages > 0 && (
              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4d0cff] px-1 text-[10px] font-black text-white animate-pulse">
                {unreadMessages > 9 ? '9+' : unreadMessages}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mx-4 border-t border-zinc-200 pt-5">
        <div className="mb-3 flex items-center justify-between text-[13px] font-semibold text-zinc-500">
          <span>Minhas comunidades</span>
          <ChevronUp className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          {communities.slice(0, 3).map((community) => (
            <NavLink
              key={community.id}
              to={`/comunidade/${community.slug}`}
              className="flex items-center gap-3 rounded-xl p-2 text-sm font-semibold hover:bg-zinc-50"
            >
              <img
                src={communityImageUrl(community)}
                alt=""
                className="h-8 w-8 rounded-lg object-cover"
              />
              <span className="truncate">{community.name}</span>
            </NavLink>
          ))}
          {!communities.length && (
            <p className="py-3 text-center text-xs text-zinc-400">Entre em uma comunidade</p>
          )}
        </div>
      </div>

      <div className="mt-auto border-t border-zinc-200 p-3">
        <Button
          onClick={createPost}
          className="mb-3 h-12 w-full rounded-full bg-[#4d0cff] text-sm font-bold hover:bg-[#3d00dc]"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nova publicação
        </Button>
        {user ? (
          <div className="flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 p-2">
            <button
              onClick={() => navigate(`/perfil/${user.id}`)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <ProfileAvatar user={user} size="sm" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">
                  {user.name || user.username}
                </span>
                <span className="block truncate text-[11px] text-zinc-500">
                  @{user.username || 'usuario'}
                </span>
              </span>
            </button>
            <button
              onClick={logout}
              className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-white hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              aria-label="Encerrar sessão"
              title="Encerrar sessão"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <Button
              onClick={() => openAuth('login')}
              variant="outline"
              className="w-full rounded-full font-bold"
            >
              Entrar
            </Button>
            <Button
              onClick={() => openAuth('register')}
              variant="ghost"
              className="w-full rounded-full text-[#4d0cff]"
            >
              Criar conta
            </Button>
          </div>
        )}
      </div>
    </aside>
  )
}
