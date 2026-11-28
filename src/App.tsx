// Ctlabs Social App
import { Suspense, lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { AuthProvider } from '@/contexts/AuthContext'
import { AuthDialogProvider } from '@/contexts/AuthDialogContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { NotificationsProvider } from '@/contexts/NotificationsContext'
import Layout from '@/components/Layout'
import Index from '@/pages/Index'
import NotFound from '@/pages/NotFound'

// Code-splitting por rota: as páginas pesadas (relatórios, CRM, labs, grupos…)
// entram em chunks separados carregados sob demanda — o bundle inicial fica
// só com o feed e o casco do app.
const SearchPage = lazy(() => import('@/pages/SearchPage'))
const GalleryPage = lazy(() => import('@/pages/GalleryPage'))
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'))
const ConversationsPage = lazy(() => import('@/pages/ConversationsPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const CommunitiesPage = lazy(() => import('@/pages/CommunitiesPage'))
const CommunityPage = lazy(() => import('@/pages/CommunityPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const PostPage = lazy(() => import('@/pages/PostPage'))
const FollowsListPage = lazy(() => import('@/pages/FollowsListPage'))
const MarketplacePage = lazy(() => import('@/pages/MarketplacePage'))
const ProductDetailPage = lazy(() => import('@/pages/ProductDetailPage'))
const SellProductPage = lazy(() => import('@/pages/SellProductPage'))
const LivePage = lazy(() => import('@/pages/LivePage'))
const ModerationPage = lazy(() => import('@/pages/ModerationPage'))
const GuidelinesPage = lazy(() => import('@/pages/GuidelinesPage'))
const EventsPage = lazy(() => import('@/pages/EventsPage'))
const GroupsPage = lazy(() => import('@/pages/GroupsPage'))
const SavedPostsPage = lazy(() => import('@/pages/SavedPostsPage'))
const AmbassadorsPage = lazy(() => import('@/pages/AmbassadorsPage'))
const AffiliateLandingPage = lazy(() => import('@/pages/AffiliateLandingPage'))
const LabsPage = lazy(() => import('@/pages/LabsPage'))
const LabsCanvasDetailPage = lazy(() => import('@/pages/LabsCanvasDetailPage'))
const SalesReportsPage = lazy(() => import('@/pages/SalesReportsPage'))
const CrmPage = lazy(() => import('@/pages/CrmPage'))
const AdsCampaignsPage = lazy(() => import('@/pages/AdsCampaignsPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const OrdersPage = lazy(() => import('@/pages/OrdersPage'))

const App = () => (
  <BrowserRouter>
    <ThemeProvider>
      <TooltipProvider>
        <AuthProvider>
          <AuthDialogProvider>
            <NotificationsProvider>
              <Toaster />
              <Sonner />
              <Suspense
                fallback={
                  <div className="grid min-h-dvh place-items-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
                  </div>
                }
              >
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="/" element={<Index />} />
                    <Route path="/buscar" element={<SearchPage />} />
                    <Route path="/busca" element={<SearchPage />} />
                    <Route path="/galeria" element={<GalleryPage />} />
                    <Route path="/notificacoes" element={<NotificationsPage />} />
                    <Route path="/conversas" element={<ConversationsPage />} />
                    <Route path="/grupos" element={<GroupsPage />} />
                    <Route path="/eventos" element={<EventsPage />} />
                    <Route path="/configuracoes" element={<SettingsPage />} />
                    <Route path="/comunidades" element={<CommunitiesPage />} />
                    <Route path="/comunidade/:slug" element={<CommunityPage />} />
                    <Route path="/comunidades/:slug" element={<CommunityPage />} />
                    <Route path="/perfil/:id" element={<ProfilePage />} />
                    <Route
                      path="/perfil/:id/seguidores"
                      element={<FollowsListPage mode="followers" />}
                    />
                    <Route
                      path="/perfil/:id/seguindo"
                      element={<FollowsListPage mode="following" />}
                    />
                    <Route path="/post/:id" element={<PostPage />} />
                    <Route path="/live/:id" element={<LivePage />} />
                    <Route path="/moderacao" element={<ModerationPage />} />
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/crm" element={<CrmPage />} />
                    <Route path="/leads" element={<CrmPage />} />
                    <Route path="/anuncios" element={<AdsCampaignsPage />} />
                    <Route path="/campanhas" element={<AdsCampaignsPage />} />
                    <Route path="/ads" element={<AdsCampaignsPage />} />
                    <Route path="/relatorios" element={<SalesReportsPage />} />
                    <Route path="/relatorios-vendas" element={<SalesReportsPage />} />
                    <Route path="/diretrizes" element={<GuidelinesPage />} />
                    <Route path="/marketplace" element={<MarketplacePage />} />
                    <Route path="/marketplace/vender" element={<SellProductPage />} />
                    <Route path="/marketplace/:id" element={<ProductDetailPage />} />
                    <Route path="/compras" element={<OrdersPage />} />
                    <Route path="/salvos" element={<SavedPostsPage />} />
                    <Route path="/posts-salvos" element={<SavedPostsPage />} />
                    <Route path="/embaixadores" element={<AmbassadorsPage />} />
                    <Route path="/afiliado/:code" element={<AffiliateLandingPage />} />
                    <Route path="/labs" element={<LabsPage />} />
                    <Route path="/labs/canvas/:id" element={<LabsCanvasDetailPage />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </Suspense>
            </NotificationsProvider>
          </AuthDialogProvider>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  </BrowserRouter>
)

export default App
