// Ctlabs Social App
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { AuthProvider } from '@/contexts/AuthContext'
import { AuthDialogProvider } from '@/contexts/AuthDialogContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { NotificationsProvider } from '@/contexts/NotificationsContext'
import Index from '@/pages/Index'
import SearchPage from '@/pages/SearchPage'
import GalleryPage from '@/pages/GalleryPage'
import NotificationsPage from '@/pages/NotificationsPage'
import ConversationsPage from '@/pages/ConversationsPage'
import SettingsPage from '@/pages/SettingsPage'
import CommunitiesPage from '@/pages/CommunitiesPage'
import CommunityPage from '@/pages/CommunityPage'
import ProfilePage from '@/pages/ProfilePage'
import PostPage from '@/pages/PostPage'
import FollowsListPage from '@/pages/FollowsListPage'
import MarketplacePage from '@/pages/MarketplacePage'
import ProductDetailPage from '@/pages/ProductDetailPage'
import SellProductPage from '@/pages/SellProductPage'
import LivePage from '@/pages/LivePage'
import ModerationPage from '@/pages/ModerationPage'
import GuidelinesPage from '@/pages/GuidelinesPage'
import EventsPage from '@/pages/EventsPage'
import GroupsPage from '@/pages/GroupsPage'
import SavedPostsPage from '@/pages/SavedPostsPage'
import AmbassadorsPage from '@/pages/AmbassadorsPage'
import AffiliateLandingPage from '@/pages/AffiliateLandingPage'
import LabsPage from '@/pages/LabsPage'
import LabsCanvasDetailPage from '@/pages/LabsCanvasDetailPage'
import SalesReportsPage from '@/pages/SalesReportsPage'
import CrmPage from '@/pages/CrmPage'
import AdsCampaignsPage from '@/pages/AdsCampaignsPage'
import DashboardPage from '@/pages/DashboardPage'
import NotFound from '@/pages/NotFound'
import Layout from '@/components/Layout'

const App = () => (
  <BrowserRouter>
    <ThemeProvider>
      <TooltipProvider>
        <AuthProvider>
          <AuthDialogProvider>
            <NotificationsProvider>
              <Toaster />
              <Sonner />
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
                  <Route path="/salvos" element={<SavedPostsPage />} />
                  <Route path="/posts-salvos" element={<SavedPostsPage />} />
                  <Route path="/embaixadores" element={<AmbassadorsPage />} />
                  <Route path="/afiliado/:code" element={<AffiliateLandingPage />} />
                  <Route path="/labs" element={<LabsPage />} />
                  <Route path="/labs/canvas/:id" element={<LabsCanvasDetailPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </NotificationsProvider>
          </AuthDialogProvider>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  </BrowserRouter>
)

export default App
