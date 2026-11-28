import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import AppSidebar from '@/components/AppSidebar'
import MobileDrawer from '@/components/MobileDrawer'
import MobileNavigation from '@/components/MobileNavigation'
import RightRail from '@/components/RightRail'

function LayoutContent() {
  const location = useLocation()
  const isLabsRoute = location.pathname.startsWith('/labs')
  const isWideRoute =
    isLabsRoute ||
    location.pathname.startsWith('/relatorios') ||
    location.pathname.startsWith('/perfil')

  if (isWideRoute) {
    return (
      <main className="min-h-dvh min-w-0 flex-1 pb-20 lg:pb-0" id="main-content">
        <Outlet />
      </main>
    )
  }

  return (
    <div className="mx-auto flex max-w-[1320px] items-start justify-center">
      <main className="min-h-screen min-w-0 flex-1 pb-20 lg:pb-0" id="main-content">
        <Outlet />
      </main>
      <RightRail />
    </div>
  )
}

export default function Layout() {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="min-h-dvh overflow-x-hidden bg-white text-[#161616]">
      {/* Link de pular navegação para acessibilidade */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#4d0cff] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-lg"
      >
        Pular para o conteúdo principal
      </a>
      <AppSidebar />
      <div className="lg:pl-[286px]">
        <MobileNavigation onMenuClick={() => setDrawerOpen(true)} />
        <LayoutContent />
      </div>
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  )
}
