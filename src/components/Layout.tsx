import { Outlet } from 'react-router-dom'
import AppSidebar from '@/components/AppSidebar'
import MobileNavigation from '@/components/MobileNavigation'
import RightRail from '@/components/RightRail'

export default function Layout() {
  return (
    <div className="min-h-screen bg-white text-[#161616]">
      <AppSidebar />
      <div className="lg:pl-[286px]">
        <MobileNavigation />
        <div className="mx-auto flex max-w-[1320px] items-start justify-center">
          <main className="min-h-screen min-w-0 flex-1 pb-20 lg:pb-0">
            <Outlet />
          </main>
          <RightRail />
        </div>
      </div>
    </div>
  )
}
