import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Award,
  Bell,
  Bookmark,
  Calendar,
  ChevronUp,
  Coins,
  GalleryHorizontal,
  Home,
  LayoutDashboard,
  Layers,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users2,
  UsersRound,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useNotifications } from '@/contexts/NotificationsContext'
import { Community } from '@/types'
import { getUserCommunities } from '@/services/communities'
import { getUserAvailableBundleCredits, type UserBundleCreditsInfo } from '@/services/bundles'
import { getCtlabsCashBalance } from '@/services/payments'
import { communityImageUrl } from '@/lib/media'
import { formatBRL } from '@/lib/monetization'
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

interface CreditsInfo {
  bundleCredits: number | null
  cashCents: number | null
}

/**
 * Gaveta de navegação mobile: espelha a árvore do AppSidebar, com hambúrguer
 * no header, overlay clicável para fechar e rodapé com usuário + créditos
 * (créditos de pacote e saldo Ctlabs Cash em BRL).
 */
export default function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth()
  const { openAuth } = useAuthDialog()
  const { unreadNotifications, unreadMessages } = useNotifications()
  const navigate = useNavigate()
  const [communities, setCommunities] = useState<Community[]>([])
  const [credits, setCredits] = useState<CreditsInfo>({ bundleCredits: null, cashCents: null })

  useEffect(() => {
    if (!open || !user) {
      setCommunities([])
      return
    }
    getUserCommunities(user.id)
      .then(setCommunities)
      .catch(() => setCommunities([]))
  }, [open, user])

  useEffect(() => {
    if (!open || !user) {
      setCredits({ bundleCredits: null, cashCents: null })
      return
    }
    let cancelled = false
    Promise.all([
      getUserAvailableBundleCredits().catch<UserBundleCreditsInfo[]>(() => []),
      getCtlabsCashBalance(user.id).catch(() => 0),
    ]).then(([bundleInfos, cash]) => {
      if (cancelled) return
      let totalCredits = 0
      for (const info of bundleInfos) totalCredits += info.remainingCredits
      setCredits({ bundleCredits: totalCredits, cashCents: cash })
    })
    return () => {
      cancelled = true
    }
  }, [open, user])

  // trava o scroll do body enquanto a gaveta está aberta
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  // fecha com a tecla Esc
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const createPost = () => {
    onClose()
    if (!user) {
      openAuth('login')
      return
    }
    navigate('/')
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('ctlabs:compose')), 50)
  }

  const goTo = (href: string) => {
    onClose()
    navigate(href)
  }

  return (
    <>
      {/* Overlay clicável para fechar */}
      <div
        role="presentation"
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-[60] bg-black/45 backdrop-blur-[2px] transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        aria-hidden="true"
      />

      {/* Gaveta */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu de navegação"
        className={cn(
          'fixed inset-y-0 left-0 z-[70] flex w-[300px] max-w-[85vw] flex-col overflow-y-auto border-r border-zinc-200 bg-white transition-transform duration-200 ease-out lg:hidden',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-100 px-4">
          <button
            onClick={() => goTo('/')}
            className="flex items-end"
            aria-label="Ir para o início"
          >
            <span className="text-2xl font-black leading-none tracking-[-0.09em] text-[#4d0cff]">
              CTLABS
            </span>
            <span className="ml-1.5 mb-0.5 rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-black text-[#4d0cff]">
              BETA
            </span>
          </button>
          <button
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-0.5 px-2 py-2">
          {[...(user?.is_moderator ? [moderationItem] : []), ...navigation].map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === '/'}
              onClick={onClose}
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
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ff2449] px-1 text-[10px] font-black text-white">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
              {item.href === '/conversas' && user && unreadMessages > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4d0cff] px-1 text-[10px] font-black text-white">
                  {unreadMessages > 9 ? '9+' : unreadMessages}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {user && (
          <div className="mx-4 border-t border-zinc-200 pt-4">
            <div className="mb-2 flex items-center justify-between text-[13px] font-semibold text-zinc-500">
              <span>Minhas comunidades</span>
              <ChevronUp className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              {communities.slice(0, 3).map((community) => (
                <button
                  key={community.id}
                  onClick={() => goTo(`/comunidade/${community.slug}`)}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm font-semibold hover:bg-zinc-50"
                >
                  <img
                    src={communityImageUrl(community)}
                    alt=""
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                  <span className="truncate">{community.name}</span>
                </button>
              ))}
              {!communities.length && (
                <p className="py-2 text-center text-xs text-zinc-400">Entre em uma comunidade</p>
              )}
            </div>
          </div>
        )}

        {/* Rodapé: criar + usuário + créditos */}
        <div className="mt-auto border-t border-zinc-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button
            onClick={createPost}
            className="mb-3 h-11 w-full rounded-full bg-[#4d0cff] text-sm font-bold hover:bg-[#3d00dc]"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nova publicação
          </Button>

          {user ? (
            <div className="space-y-2">
              {/* Carteira: créditos de pacote + Ctlabs Cash */}
              <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-3">
                <p className="mb-1.5 text-[10px] font-black uppercase tracking-wide text-violet-700">
                  Minha carteira
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-4 w-4 shrink-0 text-[#4d0cff]" />
                    <div className="min-w-0">
                      {credits.bundleCredits === null ? (
                        <Skeleton className="h-4 w-12" />
                      ) : (
                        <p className="truncate text-sm font-black text-zinc-900">
                          {credits.bundleCredits}
                        </p>
                      )}
                      <p className="truncate text-[10px] leading-tight text-zinc-500">
                        créditos de pacote
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Coins className="h-4 w-4 shrink-0 text-amber-500" />
                    <div className="min-w-0">
                      {credits.cashCents === null ? (
                        <Skeleton className="h-4 w-12" />
                      ) : (
                        <p className="truncate text-sm font-black text-zinc-900">
                          {formatBRL(credits.cashCents)}
                        </p>
                      )}
                      <p className="truncate text-[10px] leading-tight text-zinc-500">
                        Ctlabs Cash
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 p-2">
                <button
                  onClick={() => goTo(`/perfil/${user.id}`)}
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
                  onClick={() => {
                    onClose()
                    logout()
                  }}
                  className="grid h-10 w-10 place-items-center rounded-full text-zinc-400 hover:bg-white hover:text-red-500"
                  aria-label="Encerrar sessão"
                  title="Encerrar sessão"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                onClick={() => {
                  onClose()
                  openAuth('login')
                }}
                variant="outline"
                className="w-full rounded-full font-bold"
              >
                Entrar
              </Button>
              <Button
                onClick={() => {
                  onClose()
                  openAuth('register')
                }}
                variant="ghost"
                className="w-full rounded-full text-[#4d0cff]"
              >
                Criar conta
              </Button>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
