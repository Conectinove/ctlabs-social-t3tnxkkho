import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User as UserIcon,
  Sparkles,
  CreditCard,
  Receipt,
  Crown,
  Bookmark,
  EyeOff,
  Bell,
  Languages,
  Moon,
  Coins,
  Shield,
  ShieldCheck,
  HelpCircle,
  MessageSquare,
  LogOut,
  ChevronRight,
  QrCode,
  Smartphone,
  ExternalLink,
  Flame,
  Award,
  Loader2,
  CheckCircle2,
  Trash2,
  Send,
  SlidersHorizontal,
  Wallet,
  Share2,
  Instagram,
  Facebook,
  Linkedin,
  TrendingUp,
} from 'lucide-react'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, ConnectorStatus } from '@/lib/skipConnectors'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'
import { formatBRL, getCustomTipPresetsCents, saveCustomTipPresetsCents } from '@/lib/monetization'
import { getUserTransactions, getClubCashBalance, UserTransaction } from '@/services/transactions'
import {
  getCtlabsCashBalance,
  creditCtlabsCashBalance,
  getPaymentMethodLabel,
  PaymentMethodType,
} from '@/services/payments'
import { PaymentMethodSelector, PaymentDetails } from '@/components/PaymentMethodSelector'
import {
  getSavedPosts,
  unsavePost,
  getHiddenPosts,
  unhidePost,
  createSupportTicket,
  getMySupportTickets,
} from '@/services/preferences'
import { Post, SupportTicket } from '@/types'
import SubscriptionSection from '@/components/SubscriptionSection'
import BlockedUsersSection from '@/components/BlockedUsersSection'
import CreatorDashboard from '@/components/CreatorDashboard'
import PostCard from '@/components/PostCard'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import SocialLinksDialog from '@/components/SocialLinksDialog'

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const { openAuth } = useAuthDialog()
  const { isDark, toggleTheme } = useTheme()
  const { toast } = useToast()
  const navigate = useNavigate()

  // Saldo ClubCash simulado e conquistas
  const [clubCash, setClubCash] = useState<number>(0)
  const [loadingCash, setLoadingCash] = useState(false)

  // Modais abertos
  const [activeModal, setActiveModal] = useState<
    | null
    | 'account'
    | 'creator'
    | 'ctlabs_cash_wallet'
    | 'payment_methods'
    | 'transactions'
    | 'subscriptions'
    | 'saved_posts'
    | 'hidden_posts'
    | 'hidden_authors'
    | 'notifications'
    | 'language'
    | 'custom_tips'
    | 'privacy'
    | 'about'
    | 'support'
    | 'pwa'
    | 'connected_accounts'
    | 'social_links'
  >(null)

  const [igConnected, setIgConnected] = useState(false)
  const [fbConnected, setFbConnected] = useState(false)
  const [liConnected, setLiConnected] = useState(false)

  const refreshSocialConnectors = () => {
    listConnectors()
      .then((list) => {
        const foundIg = list.find((c) => c.toolkit === 'instagram')
        const foundFb = list.find((c) => c.toolkit === 'facebook')
        const foundLi = list.find((c) => c.toolkit === 'linkedin')
        setIgConnected(foundIg?.status === 'connected')
        setFbConnected(foundFb?.status === 'connected')
        setLiConnected(foundLi?.status === 'connected')
      })
      .catch(() => {
        setIgConnected(false)
        setFbConnected(false)
        setLiConnected(false)
      })
  }

  const refreshInstagram = refreshSocialConnectors

  useEffect(() => {
    refreshSocialConnectors()
  }, [])

  // Estado para transações
  const [transactions, setTransactions] = useState<UserTransaction[]>([])
  const [loadingTx, setLoadingTx] = useState(false)

  // Estado para posts salvos
  const [savedPosts, setSavedPosts] = useState<Post[]>([])
  const [loadingSaved, setLoadingSaved] = useState(false)

  // Estado para posts ocultos
  const [hiddenPosts, setHiddenPosts] = useState<Post[]>([])
  const [loadingHidden, setLoadingHidden] = useState(false)

  // Estado para autores ocultos ("Ver menos de @autor")
  const [hiddenAuthorsList, setHiddenAuthorsList] = useState<any[]>([])
  const [loadingHiddenAuthors, setLoadingHiddenAuthors] = useState(false)

  // Estado para valores de gorjeta personalizados
  const [tipPresetsInput, setTipPresetsInput] = useState<[string, string, string]>([
    '5,00',
    '10,00',
    '25,00',
  ])

  // Estado para suporte
  const [supportSubject, setSupportSubject] = useState('')
  const [supportMessage, setSupportMessage] = useState('')
  const [sendingSupport, setSendingSupport] = useState(false)
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([])

  // Estado para conta / perfil
  const [profileName, setProfileName] = useState(user?.name || '')
  const [profileBio, setProfileBio] = useState(user?.bio || '')
  const [savingProfile, setSavingProfile] = useState(false)

  // Estado para Carteira Ctlabs Cash
  const [ctlabsCashCents, setCtlabsCashCents] = useState<number>(0)
  const [loadingCtlabsCash, setLoadingCtlabsCash] = useState(false)
  const [rechargeAmountCents, setRechargeAmountCents] = useState<number>(5000)
  const [rechargeMethod, setRechargeMethod] = useState<PaymentMethodType>('pix')
  const [rechargeDetails, setRechargeDetails] = useState<PaymentDetails>({
    method: 'pix',
    isReady: true,
  })
  const [recharging, setRecharging] = useState(false)

  // Carregar saldo ClubCash e Ctlabs Cash
  useEffect(() => {
    if (user?.id) {
      setLoadingCash(true)
      getClubCashBalance(user.id)
        .then(setClubCash)
        .catch(() => setClubCash(0))
        .finally(() => setLoadingCash(false))

      setLoadingCtlabsCash(true)
      getCtlabsCashBalance(user.id)
        .then(setCtlabsCashCents)
        .catch(() => setCtlabsCashCents(0))
        .finally(() => setLoadingCtlabsCash(false))
    }
  }, [user?.id])

  const handleRechargeWallet = async () => {
    if (!user?.id) return
    if (!rechargeDetails.isReady) {
      toast({
        title: 'Atenção',
        description: 'Complete as informações do pagamento para continuar.',
        variant: 'destructive',
      })
      return
    }
    setRecharging(true)
    try {
      const newBalance = await creditCtlabsCashBalance(rechargeAmountCents, user.id)
      setCtlabsCashCents(newBalance)
      toast({
        title: 'Recarga simulada concluída!',
        description: `Adicionado ${formatBRL(rechargeAmountCents)} à sua Carteira Ctlabs Cash via ${getPaymentMethodLabel(rechargeMethod)}.`,
      })
    } catch {
      toast({
        title: 'Erro na recarga',
        description: 'Não foi possível adicionar saldo agora.',
        variant: 'destructive',
      })
    } finally {
      setRecharging(false)
    }
  }

  // Inicializar inputs de gorjeta com os valores salvos
  useEffect(() => {
    const presets = getCustomTipPresetsCents()
    if (presets.length === 3) {
      setTipPresetsInput([
        (presets[0] / 100).toFixed(2).replace('.', ','),
        (presets[1] / 100).toFixed(2).replace('.', ','),
        (presets[2] / 100).toFixed(2).replace('.', ','),
      ])
    }
  }, [])

  // Atualizar inputs de conta
  useEffect(() => {
    if (user) {
      setProfileName(user.name || '')
      setProfileBio(user.bio || '')
    }
  }, [user])

  // Abertura de modais e carregamento sob demanda
  const openTransactions = async () => {
    setActiveModal('transactions')
    if (user?.id) {
      setLoadingTx(true)
      try {
        const txs = await getUserTransactions(user.id)
        setTransactions(txs)
      } finally {
        setLoadingTx(false)
      }
    }
  }

  const openSavedPosts = async () => {
    setActiveModal('saved_posts')
    if (user?.id) {
      setLoadingSaved(true)
      try {
        const posts = await getSavedPosts()
        setSavedPosts(posts)
      } finally {
        setLoadingSaved(false)
      }
    }
  }

  const openHiddenPosts = async () => {
    setActiveModal('hidden_posts')
    if (user?.id) {
      setLoadingHidden(true)
      try {
        const posts = await getHiddenPosts()
        setHiddenPosts(posts)
      } finally {
        setLoadingHidden(false)
      }
    }
  }

  const openHiddenAuthors = async () => {
    setActiveModal('hidden_authors')
    if (user?.id) {
      setLoadingHiddenAuthors(true)
      try {
        const { getHiddenAuthors } = await import('@/services/preferences')
        const authors = await getHiddenAuthors()
        setHiddenAuthorsList(authors)
      } finally {
        setLoadingHiddenAuthors(false)
      }
    }
  }

  const handleUnhideAuthor = async (authorId: string) => {
    try {
      const { unhideAuthor } = await import('@/services/preferences')
      await unhideAuthor(authorId)
      setHiddenAuthorsList((prev) => prev.filter((item) => item.author !== authorId))
      toast({
        title: 'Autor restaurado',
        description: 'As publicações deste autor voltarão a aparecer no seu feed.',
      })
      window.dispatchEvent(
        new CustomEvent('ctlabs:author-unhidden', {
          detail: { authorId },
        }),
      )
    } catch {
      toast({ title: 'Não foi possível restaurar o autor', variant: 'destructive' })
    }
  }

  const openSupport = async () => {
    setActiveModal('support')
    if (user?.id) {
      const tickets = await getMySupportTickets()
      setSupportTickets(tickets)
    }
  }

  const handleSaveTipPresets = () => {
    const parse = (str: string) => {
      const val = parseFloat(str.replace(',', '.'))
      return isNaN(val) || val <= 0 ? 500 : Math.round(val * 100)
    }
    const val1 = parse(tipPresetsInput[0])
    const val2 = parse(tipPresetsInput[1])
    const val3 = parse(tipPresetsInput[2])
    saveCustomTipPresetsCents([val1, val2, val3])
    toast({
      title: 'Valores salvos!',
      description: `Padrões atualizados para ${formatBRL(val1)}, ${formatBRL(val2)} e ${formatBRL(val3)}.`,
    })
    setActiveModal(null)
  }

  const handleSaveProfile = async () => {
    if (!user?.id) return
    setSavingProfile(true)
    try {
      await pb.collection('users').update(user.id, {
        name: profileName,
        bio: profileBio,
      })
      toast({ title: 'Perfil atualizado com sucesso!' })
      setActiveModal(null)
    } catch {
      toast({ title: 'Erro ao salvar perfil', variant: 'destructive' })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSendSupport = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supportSubject.trim() || !supportMessage.trim()) {
      toast({ title: 'Preencha assunto e mensagem', variant: 'destructive' })
      return
    }
    setSendingSupport(true)
    try {
      const created = await createSupportTicket(supportSubject.trim(), supportMessage.trim())
      setSupportTickets((prev) => [created, ...prev])
      setSupportSubject('')
      setSupportMessage('')
      toast({
        title: 'Mensagem enviada ao suporte!',
        description: 'Nosso time responderá em breve.',
      })
    } catch {
      toast({ title: 'Erro ao enviar ticket', variant: 'destructive' })
    } finally {
      setSendingSupport(false)
    }
  }

  const handleBecomeCreator = async () => {
    if (!user?.id) {
      openAuth('login')
      return
    }
    try {
      await pb.collection('users').update(user.id, { is_creator: true })
      toast({
        title: 'Parabéns! Você agora é um Criador Ctlabs 🎉',
        description: 'Seu Painel do Criador foi ativado. Redirecionando...',
      })
      setActiveModal(null)
      navigate(`/perfil/${user.id}?tab=criador`)
    } catch {
      toast({ title: 'Erro ao ativar perfil de criador', variant: 'destructive' })
    }
  }

  const handleUnsave = async (postId: string) => {
    try {
      await unsavePost(postId)
      setSavedPosts((prev) => prev.filter((p) => p.id !== postId))
      toast({ title: 'Post removido dos salvos' })
    } catch {
      toast({ title: 'Erro ao remover post', variant: 'destructive' })
    }
  }

  const handleUnhide = async (postId: string) => {
    try {
      await unhidePost(postId)
      setHiddenPosts((prev) => prev.filter((p) => p.id !== postId))
      toast({ title: 'Post restaurado ao seu perfil' })
    } catch {
      toast({ title: 'Erro ao restaurar post', variant: 'destructive' })
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      {/* Topo do print: Card de Saldo ClubCash + Conquistas */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Card Saldo Ctlabs Cash (Carteira) */}
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Carteira Ctlabs Cash
              </p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-foreground">
                  {loadingCtlabsCash ? '…' : formatBRL(ctlabsCashCents)}
                </span>
              </div>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setActiveModal('ctlabs_cash_wallet')}
            className="rounded-full bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
          >
            Recarregar
          </Button>
        </div>

        {/* Card Conquistas */}
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-500/10 text-amber-500">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Conquistas
              </p>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  <Flame className="h-3 w-3 fill-amber-500 text-amber-500" />
                  1/7 Dias
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                  <Sparkles className="h-3 w-3 text-violet-500" />
                  0/8 Figurinhas
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lista de Configurações organizada em seções com títulos em maiúsculas pequenas */}
      <div className="space-y-6">
        {/* SEÇÃO 1: CONTA */}
        <div className="space-y-1">
          <h2 className="px-3 text-xs font-black uppercase tracking-wider text-muted-foreground">
            Conta
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm divide-y divide-border">
            <button
              onClick={() => setActiveModal('account')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <UserIcon className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">
                  Gerenciamento de Conta
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setActiveModal('creator')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5 text-[#4d0cff]" />
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">Torne-se um criador</span>
                  {user?.is_creator && (
                    <Badge
                      variant="secondary"
                      className="text-[10px] bg-violet-100 text-[#4d0cff] dark:bg-violet-950"
                    >
                      Ativo
                    </Badge>
                  )}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* SEÇÃO 2: PAGAMENTO */}
        <div className="space-y-1">
          <h2 className="px-3 text-xs font-black uppercase tracking-wider text-muted-foreground">
            Pagamento &amp; Carteira
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm divide-y divide-border">
            <button
              onClick={() => setActiveModal('ctlabs_cash_wallet')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Wallet className="h-5 w-5 text-emerald-600" />
                <div>
                  <span className="text-sm font-semibold text-foreground">
                    Carteira Ctlabs Cash
                  </span>
                  <span className="ml-2 text-xs font-black text-emerald-600">
                    {formatBRL(ctlabsCashCents)}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setActiveModal('payment_methods')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <CreditCard className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">
                  Métodos de Pagamento Disponíveis
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={openTransactions}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Receipt className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">
                  Histórico de Transações
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setActiveModal('subscriptions')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Crown className="h-5 w-5 text-amber-500" />
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Ctlabs Premium &amp; Painel do Criador
                  </span>
                  {user?.is_premium && (
                    <Badge className="bg-amber-500 text-[10px] text-white">Premium</Badge>
                  )}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => navigate('/relatorios')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <TrendingUp className="h-5 w-5 text-violet-500" />
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Relatórios de Vendas (Diário &amp; Mensal)
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] border-violet-500/30 text-violet-600"
                  >
                    Filtros &amp; CSV
                  </Badge>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setActiveModal('social_links')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Share2 className="h-5 w-5 text-[#4d0cff]" />
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Redes Sociais do Perfil
                  </span>
                  {user?.social_links && Object.values(user.social_links).some(Boolean) && (
                    <Badge variant="secondary" className="text-[10px] bg-violet-100 text-[#4d0cff]">
                      Ativo
                    </Badge>
                  )}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setActiveModal('connected_accounts')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Share2 className="h-5 w-5 text-pink-500" />
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Redes Sociais Conectadas
                  </span>
                  {(igConnected || fbConnected || liConnected) && (
                    <Badge className="bg-gradient-to-r from-pink-500 via-blue-500 to-sky-600 text-[10px] text-white">
                      {[
                        igConnected ? 'Instagram' : null,
                        fbConnected ? 'Facebook' : null,
                        liConnected ? 'LinkedIn' : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </Badge>
                  )}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* SEÇÃO 3: CONTEÚDO */}
        <div className="space-y-1">
          <h2 className="px-3 text-xs font-black uppercase tracking-wider text-muted-foreground">
            Conteúdo
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm divide-y divide-border">
            <button
              onClick={openSavedPosts}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Bookmark className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Posts Salvos</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={openHiddenPosts}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <EyeOff className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Oculto do Perfil</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={openHiddenAuthors}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <EyeOff className="h-5 w-5 text-amber-500" />
                <div>
                  <span className="text-sm font-semibold text-foreground">Autores Ocultos</span>
                  <p className="text-[11px] text-muted-foreground">
                    Gerenciar contas com "Ver menos"
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* SEÇÃO 4: PERSONALIZAÇÃO (exatamente como no print) */}
        <div className="space-y-1">
          <h2 className="px-3 text-xs font-black uppercase tracking-wider text-muted-foreground">
            Personalização
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm divide-y divide-border">
            <button
              onClick={() => setActiveModal('notifications')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Notificações</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setActiveModal('language')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Languages className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Idioma</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>Português (BR)</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </button>

            {/* Modo noturno com toggle funcional */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3">
                <Moon className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Modo noturno</span>
              </div>
              <Switch
                checked={isDark}
                onCheckedChange={toggleTheme}
                aria-label="Alternar modo noturno"
              />
            </div>

            <button
              onClick={() => setActiveModal('custom_tips')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Coins className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">
                  Valores de Gorjeta Personalizados
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* SEÇÃO 5: PRIVACIDADE E SEGURANÇA */}
        <div className="space-y-1">
          <h2 className="px-3 text-xs font-black uppercase tracking-wider text-muted-foreground">
            Privacidade e Segurança
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm divide-y divide-border">
            <button
              onClick={() => setActiveModal('privacy')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Privacidade</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* SEÇÃO 6: SUPORTE */}
        <div className="space-y-1">
          <h2 className="px-3 text-xs font-black uppercase tracking-wider text-muted-foreground">
            Suporte
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm divide-y divide-border">
            <button
              onClick={() => navigate('/diretrizes')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-[#4d0cff]" />
                <div>
                  <span className="text-sm font-semibold text-foreground block">
                    Diretrizes da Comunidade
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Regras de convivência, segurança e respeito
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={() => setActiveModal('about')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <HelpCircle className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">Saiba Mais</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              onClick={openSupport}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">
                  Conversar com o Suporte
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Card Destacado: Baixar o Ctlabs (fiel ao print) */}
        <div
          onClick={() => setActiveModal('pwa')}
          className="cursor-pointer rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-[#4d0cff]/40"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-black text-foreground">Baixar o Ctlabs</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Tenha a experiência completa no seu celular instalando como App.
              </p>
              <div className="mt-3 flex items-center gap-3 text-xs font-bold text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Smartphone className="h-3.5 w-3.5" /> iOS &amp; Android
                </span>
                <span>·</span>
                <span className="text-[#4d0cff]">Toque para ver como</span>
              </div>
            </div>
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-muted">
              <QrCode className="h-10 w-10 text-foreground" />
            </div>
          </div>
        </div>

        {/* Botão Sair em cápsula (estilo do print) */}
        {user ? (
          <Button
            variant="outline"
            onClick={logout}
            className="w-full rounded-full border-border py-6 text-sm font-bold text-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sair
          </Button>
        ) : (
          <Button
            onClick={() => openAuth('login')}
            className="w-full rounded-full bg-[#4d0cff] py-6 text-sm font-bold text-white hover:bg-[#3d00dc]"
          >
            Entrar ou Criar Conta
          </Button>
        )}

        {/* Rodapé com links */}
        <p className="text-center text-xs text-muted-foreground">
          <button
            onClick={() => navigate('/diretrizes')}
            className="hover:underline hover:text-[#4d0cff] font-bold text-foreground"
          >
            Diretrizes da Comunidade
          </button>
          {' · '}
          <button
            onClick={() => setActiveModal('about')}
            className="hover:underline hover:text-foreground"
          >
            Termos
          </button>
          {' · '}
          <button
            onClick={() => setActiveModal('privacy')}
            className="hover:underline hover:text-foreground"
          >
            Privacidade
          </button>
        </p>
      </div>

      {/* ================= MODAIS ================= */}

      {/* Modal 1: Gerenciamento de Conta */}
      <Dialog open={activeModal === 'account'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Gerenciamento de Conta</DialogTitle>
            <DialogDescription>Atualize as informações públicas da sua conta.</DialogDescription>
          </DialogHeader>
          {user ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-muted-foreground">Nome de exibição</label>
                <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-muted-foreground">Biografia</label>
                <Textarea
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
                <p>
                  <strong>Nome de usuário:</strong> @{user.username}
                </p>
                <p>
                  <strong>Email:</strong> {user.email}
                </p>
              </div>
              <Button
                onClick={handleSaveProfile}
                disabled={savingProfile}
                className="w-full rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc]"
              >
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar Alterações'}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Faça login para gerenciar sua conta.</p>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal 2: Torne-se um criador */}
      <Dialog open={activeModal === 'creator'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#4d0cff]" />
              Torne-se um Criador Ctlabs
            </DialogTitle>
            <DialogDescription>
              Monetize seu conteúdo simulado com posts exclusivos, combos pagos e gorjetas da
              comunidade.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Como criador Ctlabs você ganha:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Painel exclusivo com métricas de receita simulada</li>
                <li>Habilidade de publicar posts pagos e conteúdos exclusivos</li>
                <li>Receber gorjetas diretas dos seus seguidores</li>
                <li>Criar pacotes com múltiplos posts em desconto</li>
              </ul>
            </div>
            <div className="rounded-xl border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
              ⚠️ <em>Nota importante:</em> Todos os ganhos e transações no Ctlabs são simulados para
              demonstração de produto — sem intermediação bancária real.
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setActiveModal(null)}
                className="flex-1 rounded-full"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleBecomeCreator}
                className="flex-1 rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc]"
              >
                {user?.is_creator ? 'Acessar Painel' : 'Ativar Modo Criador'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Carteira Ctlabs Cash */}
      <Dialog
        open={activeModal === 'ctlabs_cash_wallet'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-emerald-600" />
              Carteira Ctlabs Cash
            </DialogTitle>
            <DialogDescription>
              Saldo simulado para desbloquear posts, pacotes, gorjetas e grupos com 1 clique.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent p-4 border border-emerald-500/30">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                Saldo Disponível
              </p>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-3xl font-black text-foreground">
                  {formatBRL(ctlabsCashCents)}
                </span>
                <Badge
                  variant="outline"
                  className="border-emerald-500/40 text-emerald-600 font-bold"
                >
                  Simulado
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground">
                Selecione o valor para recarga:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'R$ 20', cents: 2000 },
                  { label: 'R$ 50', cents: 5000 },
                  { label: 'R$ 100', cents: 10000 },
                ].map((p) => (
                  <Button
                    key={p.cents}
                    type="button"
                    variant={rechargeAmountCents === p.cents ? 'default' : 'outline'}
                    onClick={() => setRechargeAmountCents(p.cents)}
                    className={cn(
                      'rounded-xl font-bold text-xs h-10',
                      rechargeAmountCents === p.cents &&
                        'bg-emerald-600 hover:bg-emerald-700 text-white',
                    )}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground">Pagar recarga com:</label>
              <PaymentMethodSelector
                amountCents={rechargeAmountCents}
                selectedMethod={rechargeMethod}
                onSelectMethod={setRechargeMethod}
                onDetailsChange={setRechargeDetails}
                disabled={recharging}
                hideCtlabsCashOption
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setActiveModal(null)}
                className="flex-1 rounded-full font-bold"
              >
                Fechar
              </Button>
              <Button
                onClick={handleRechargeWallet}
                disabled={recharging || !rechargeDetails.isReady}
                className="flex-1 rounded-full bg-emerald-600 font-bold hover:bg-emerald-700 text-white"
              >
                {recharging ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar Recarga'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 3: Métodos de Pagamento */}
      <Dialog
        open={activeModal === 'payment_methods'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-muted-foreground" />
              Métodos de Pagamento
            </DialogTitle>
            <DialogDescription>
              Opções aceitas no Ctlabs Social (todas em ambiente simulado).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-xl border border-border p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-500/10 text-teal-600 font-black text-xs">
                  PIX
                </span>
                <div>
                  <p className="text-xs font-bold">Pix</p>
                  <p className="text-[11px] text-muted-foreground">QR code e chave copia-e-cola</p>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px]">
                Instantâneo
              </Badge>
            </div>

            <div className="rounded-xl border border-border p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-500/10 text-blue-600 font-black text-xs">
                  CC
                </span>
                <div>
                  <p className="text-xs font-bold">Cartão de Crédito</p>
                  <p className="text-[11px] text-muted-foreground">
                    Visa, Mastercard, Elo, Amex até 12x
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px]">
                Até 12x
              </Badge>
            </div>

            <div className="rounded-xl border border-border p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500/10 text-amber-600 font-black text-xs">
                  BOL
                </span>
                <div>
                  <p className="text-xs font-bold">Boleto Bancário</p>
                  <p className="text-[11px] text-muted-foreground">
                    Código de barras e linha digitável
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px]">
                Simulado
              </Badge>
            </div>

            <div className="rounded-xl border border-border p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-600 font-black text-xs">
                  PP
                </span>
                <div>
                  <p className="text-xs font-bold">PayPal</p>
                  <p className="text-[11px] text-muted-foreground">Fluxo expresso internacional</p>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px]">
                Expresso
              </Badge>
            </div>

            <div className="rounded-xl border border-border p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-600 font-black text-xs">
                  C$
                </span>
                <div>
                  <p className="text-xs font-bold">Ctlabs Cash</p>
                  <p className="text-[11px] text-muted-foreground">
                    Saldo da carteira com 1 clique
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px] text-emerald-600">
                Saldo: {formatBRL(ctlabsCashCents)}
              </Badge>
            </div>

            <div className="rounded-xl bg-muted p-3 text-xs text-muted-foreground leading-relaxed">
              💡 <strong>Cobranças simuladas:</strong> Nenhuma cobrança real é efetuada em cartões
              ou contas bancárias. O ambiente registra transações para alimentar seu extrato e o
              painel do criador.
            </div>
            <Button
              onClick={() => setActiveModal(null)}
              className="w-full rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc]"
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 4: Histórico de Transações */}
      <Dialog
        open={activeModal === 'transactions'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-[#4d0cff]" />
              Histórico de Transações
            </DialogTitle>
            <DialogDescription>
              Registro de todas as gorjetas enviadas/recebidas e compras simuladas.
            </DialogDescription>
          </DialogHeader>
          {loadingTx ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
              <p className="mt-2 text-xs text-muted-foreground">Carregando transações...</p>
            </div>
          ) : transactions.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma transação registrada ainda.
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-xl border border-border p-3 transition hover:bg-muted/40"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-foreground">{tx.title}</p>
                      {tx.paymentMethod && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          {getPaymentMethodLabel(tx.paymentMethod)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{tx.description}</p>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(tx.created).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {tx.paymentMethod ? ` · via ${getPaymentMethodLabel(tx.paymentMethod)}` : ''}
                    </span>
                  </div>
                  <span
                    className={`text-sm font-black ${
                      tx.isPositive ? 'text-emerald-600' : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {tx.isPositive ? '+' : '-'} {formatBRL(tx.amountCents)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal 5: Assinaturas & Painel do Criador */}
      <Dialog
        open={activeModal === 'subscriptions'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              Ctlabs Premium &amp; Painel do Criador
            </DialogTitle>
            <DialogDescription>
              Gerencie seu plano VIP, acompanhe receita acumulada, métricas dos posts e compradores
              dos seus conteúdos (simulado).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 pt-2">
            <SubscriptionSection />

            {user && (
              <div className="border-t border-border pt-6">
                <CreatorDashboard userId={user.id} isOwnProfile />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 6: Posts Salvos */}
      <Dialog open={activeModal === 'saved_posts'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bookmark className="h-5 w-5 text-[#4d0cff]" />
              Posts Salvos
            </DialogTitle>
            <DialogDescription>Publicações que você guardou para ler mais tarde.</DialogDescription>
          </DialogHeader>
          {loadingSaved ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
            </div>
          ) : savedPosts.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Você ainda não salvou nenhum post. No menu (⋯) de qualquer post, clique em "Salvar
              post".
            </div>
          ) : (
            <div className="space-y-4">
              {savedPosts.map((post) => (
                <div key={post.id} className="relative rounded-2xl border border-border p-2">
                  <div className="absolute top-3 right-3 z-10">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleUnsave(post.id)}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      title="Remover dos salvos"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <PostCard post={post} />
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal 7: Oculto do Perfil */}
      <Dialog
        open={activeModal === 'hidden_posts'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <EyeOff className="h-5 w-5 text-muted-foreground" />
              Oculto do Perfil
            </DialogTitle>
            <DialogDescription>
              Posts que você optou por esconder da sua visualização.
            </DialogDescription>
          </DialogHeader>
          {loadingHidden ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
            </div>
          ) : hiddenPosts.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhum post ocultado.
            </div>
          ) : (
            <div className="space-y-2">
              {hiddenPosts.map((post) => (
                <div
                  key={post.id}
                  className="flex items-center justify-between rounded-xl border border-border p-3"
                >
                  <div className="max-w-[70%]">
                    <p className="text-xs font-bold text-muted-foreground">
                      @{post.expand?.author?.username || 'autor'}
                    </p>
                    <p className="truncate text-sm text-foreground">
                      {post.title || post.content || 'Publicação'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleUnhide(post.id)}
                    className="rounded-full text-xs"
                  >
                    Desocultar
                  </Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal 7B: Autores Ocultos ("Ver menos de @autor") */}
      <Dialog
        open={activeModal === 'hidden_authors'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <EyeOff className="h-5 w-5 text-amber-500" />
              Autores Ocultos
            </DialogTitle>
            <DialogDescription>
              Autores que você marcou com &quot;Ver menos&quot;. Os posts deles não aparecem no seu
              feed, mas você ainda pode visitar o perfil.
            </DialogDescription>
          </DialogHeader>
          {loadingHiddenAuthors ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
            </div>
          ) : hiddenAuthorsList.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhum autor ocultado. Use a opção &quot;Ver menos de @autor&quot; no menu ⋯ de
              qualquer publicação.
            </div>
          ) : (
            <div className="space-y-2">
              {hiddenAuthorsList.map((item) => {
                const targetAuthor = item.expand?.author
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-border p-3"
                  >
                    <div className="max-w-[70%]">
                      <p className="text-sm font-bold text-foreground">
                        {targetAuthor?.name || targetAuthor?.username || 'Autor'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        @{targetAuthor?.username || item.author}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUnhideAuthor(item.author)}
                      className="rounded-full text-xs font-semibold hover:border-emerald-500 hover:text-emerald-600"
                    >
                      Restaurar
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal 8: Notificações */}
      <Dialog
        open={activeModal === 'notifications'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-muted-foreground" />
              Preferências de Notificações
            </DialogTitle>
            <DialogDescription>
              Escolha quais alertas você deseja receber em tempo real.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-border">
              <div>
                <p className="text-sm font-semibold">Novas mensagens diretas</p>
                <p className="text-xs text-muted-foreground">Notificações no chat</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between py-2 border-b border-border">
              <div>
                <p className="text-sm font-semibold">Curtidas e comentários</p>
                <p className="text-xs text-muted-foreground">Interações nos seus posts</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-semibold">Novos seguidores e gorjetas</p>
                <p className="text-xs text-muted-foreground">Alertas do criador</p>
              </div>
              <Switch defaultChecked />
            </div>
            <Button
              onClick={() => {
                toast({ title: 'Preferências salvas' })
                setActiveModal(null)
              }}
              className="mt-4 w-full rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc]"
            >
              Concluído
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 9: Idioma */}
      <Dialog open={activeModal === 'language'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Languages className="h-5 w-5 text-muted-foreground" />
              Idioma / Language
            </DialogTitle>
            <DialogDescription>
              O Ctlabs Social está configurado para Português (Brasil).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-xl border border-[#4d0cff] bg-violet-50/50 p-3 dark:bg-violet-950/30">
              <span className="text-sm font-bold text-foreground">Português (Brasil)</span>
              <CheckCircle2 className="h-5 w-5 text-[#4d0cff]" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border p-3 opacity-60">
              <span className="text-sm font-semibold text-foreground">English (US)</span>
              <span className="text-xs text-muted-foreground">Em breve</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border p-3 opacity-60">
              <span className="text-sm font-semibold text-foreground">Español</span>
              <span className="text-xs text-muted-foreground">Em breve</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 10: Valores de Gorjeta Personalizados */}
      <Dialog open={activeModal === 'custom_tips'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-[#4d0cff]" />
              Valores de Gorjeta Personalizados
            </DialogTitle>
            <DialogDescription>
              Defina os 3 botões de gorjeta rápida que aparecem quando você apoia outros criadores.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">Botão 1 (R$)</label>
                <Input
                  value={tipPresetsInput[0]}
                  onChange={(e) =>
                    setTipPresetsInput([e.target.value, tipPresetsInput[1], tipPresetsInput[2]])
                  }
                  placeholder="5,00"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">Botão 2 (R$)</label>
                <Input
                  value={tipPresetsInput[1]}
                  onChange={(e) =>
                    setTipPresetsInput([tipPresetsInput[0], e.target.value, tipPresetsInput[2]])
                  }
                  placeholder="10,00"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground">Botão 3 (R$)</label>
                <Input
                  value={tipPresetsInput[2]}
                  onChange={(e) =>
                    setTipPresetsInput([tipPresetsInput[0], tipPresetsInput[1], e.target.value])
                  }
                  placeholder="25,00"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Valores atuais padrão: R$ 5,00 · R$ 10,00 · R$ 25,00.
            </p>
            <Button
              onClick={handleSaveTipPresets}
              className="w-full rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc]"
            >
              Salvar Novos Padrões
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 11: Privacidade e Segurança */}
      <Dialog open={activeModal === 'privacy'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-muted-foreground" />
              Privacidade e Segurança
            </DialogTitle>
            <DialogDescription>Gerencie quem pode interagir com você no Ctlabs.</DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <BlockedUsersSection />
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 12: Saiba Mais */}
      <Dialog open={activeModal === 'about'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-muted-foreground" />
              Sobre o Ctlabs Social
            </DialogTitle>
            <DialogDescription>
              Versão 0.1.0 · Desenvolvido com React + PocketBase
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
            <p>
              O <strong>Ctlabs Social</strong> é uma rede social completa desenhada para criadores
              de conteúdo, comunidades e comunidades exclusivas.
            </p>
            <p>
              <strong>Monetização Simulada:</strong> Todas as transações financeiras (gorjetas,
              posts pagos, assinaturas) são demonstrativas para permitir teste livre de todas as
              funcionalidades.
            </p>
            <p>© {new Date().getFullYear()} Ctlabs. Todos os direitos reservados.</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 13: Conversar com o Suporte */}
      <Dialog open={activeModal === 'support'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-[#4d0cff]" />
              Conversar com o Suporte
            </DialogTitle>
            <DialogDescription>
              Envie uma dúvida ou problema diretamente para nossa equipe técnica.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSendSupport} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">Assunto</label>
              <Input
                value={supportSubject}
                onChange={(e) => setSupportSubject(e.target.value)}
                placeholder="Ex.: Dúvida sobre o modo criador"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">Mensagem</label>
              <Textarea
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                placeholder="Descreva o que está acontecendo..."
                rows={4}
                required
              />
            </div>
            <Button
              type="submit"
              disabled={sendingSupport}
              className="w-full rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc]"
            >
              {sendingSupport ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" /> Enviar Mensagem
                </>
              )}
            </Button>
          </form>

          {supportTickets.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-xs font-bold uppercase text-muted-foreground mb-2">
                Suas mensagens anteriores
              </p>
              <div className="space-y-2">
                {supportTickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-border p-2.5 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-foreground">{t.subject}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {t.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-muted-foreground line-clamp-2">{t.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal: Redes Sociais do Perfil (Snapchat, X, Instagram, TikTok, Kick, Twitch, Facebook, YouTube) */}
      <SocialLinksDialog
        open={activeModal === 'social_links'}
        onOpenChange={(open) => !open && setActiveModal(null)}
      />

      {/* Modal: Redes Sociais Conectadas (Instagram) */}
      <Dialog
        open={activeModal === 'connected_accounts'}
        onOpenChange={(o) => !o && setActiveModal(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="h-5 w-5 text-pink-500" />
              Contas e Redes Conectadas
            </DialogTitle>
            <DialogDescription>
              Conecte suas próprias contas de redes sociais para compartilhar e publicar posts
              diretamente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {/* Instagram */}
            <div className="rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50/70 to-purple-50/40 p-4 dark:border-pink-900/40 dark:from-pink-950/20 dark:to-purple-950/20">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white shadow-sm">
                    <Instagram className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-black text-sm text-foreground">Instagram</p>
                      {igConnected && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {igConnected
                        ? 'Sua conta está conectada e pronta para exibição de seguidores e métricas reais de alcance.'
                        : 'Conecte sua conta do Instagram para sincronizar métricas de audiência e alcance.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-pink-200/60 pt-3 dark:border-pink-900/30">
                <span className="text-xs font-semibold text-muted-foreground">
                  Status da conexão:
                </span>
                <div onClick={refreshSocialConnectors}>
                  <ConnectorButton toolkit="instagram" name="Instagram" className="text-xs" />
                </div>
              </div>
            </div>

            {/* Facebook */}
            <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-indigo-50/40 p-4 dark:border-blue-900/40 dark:from-blue-950/20 dark:to-indigo-950/20">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white shadow-sm">
                    <Facebook className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-black text-sm text-foreground">Facebook</p>
                      {fbConnected && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {fbConnected
                        ? 'Sua conta ou Página do Facebook está conectada para métricas reais e compartilhamento.'
                        : 'Conecte seu perfil ou Página do Facebook para sincronizar dados no painel do criador.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-blue-200/60 pt-3 dark:border-blue-900/30">
                <span className="text-xs font-semibold text-muted-foreground">
                  Status da conexão:
                </span>
                <div onClick={refreshSocialConnectors}>
                  <ConnectorButton toolkit="facebook" name="Facebook" className="text-xs" />
                </div>
              </div>
            </div>

            {/* LinkedIn */}
            <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50/70 to-blue-50/40 p-4 dark:border-sky-900/40 dark:from-sky-950/20 dark:to-blue-950/20">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#0077b5] text-white shadow-sm">
                    <Linkedin className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-black text-sm text-foreground">LinkedIn</p>
                      {liConnected && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {liConnected
                        ? 'Sua conta do LinkedIn está integrada para sincronizar sua rede profissional e publicações.'
                        : 'Conecte sua conta do LinkedIn para expandir seu alcance com sua rede profissional.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-sky-200/60 pt-3 dark:border-sky-900/30">
                <span className="text-xs font-semibold text-muted-foreground">
                  Status da conexão:
                </span>
                <div onClick={refreshSocialConnectors}>
                  <ConnectorButton toolkit="linkedin" name="LinkedIn" className="text-xs" />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground space-y-1.5">
              <p className="font-bold text-foreground">
                Como funcionam as redes sociais conectadas?
              </p>
              <p>
                • Cada usuário conecta a <strong>sua própria conta</strong> com segurança e
                autorização direta via Skip Connectors (Individual do Usuário).
              </p>
              <p>
                • O painel do criador exibe apenas métricas <strong>reais</strong> retornadas pelas
                APIs das redes conectadas, com avisos transparentes caso a conta pessoal não forneça
                dados avançados.
              </p>
              <p>
                • Ao compartilhar um post no feed, você pode usar suas contas conectadas ou o fluxo
                padrão de copiar link e legenda.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 14: Como instalar PWA */}
      <Dialog open={activeModal === 'pwa'} onOpenChange={(o) => !o && setActiveModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-[#4d0cff]" />
              Instalar o Ctlabs no Celular
            </DialogTitle>
            <DialogDescription>
              Adicione o Ctlabs à tela inicial do seu aparelho sem precisar de loja.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-xs text-muted-foreground">
            <div className="rounded-xl border border-border p-3">
              <p className="font-bold text-foreground mb-1">📱 No iPhone (Safari):</p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Toque no botão de <strong>Compartilhar</strong> (ícone do quadrado com seta).
                </li>
                <li>
                  Role para baixo e selecione <strong>"Adicionar à Tela de Início"</strong>.
                </li>
                <li>
                  Confirme em <strong>"Adicionar"</strong> no canto superior direito.
                </li>
              </ol>
            </div>
            <div className="rounded-xl border border-border p-3">
              <p className="font-bold text-foreground mb-1">🤖 No Android (Chrome):</p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Toque nos <strong>três pontinhos (⋮)</strong> no canto superior direito.
                </li>
                <li>
                  Selecione <strong>"Instalar aplicativo"</strong> ou{' '}
                  <strong>"Adicionar à tela inicial"</strong>.
                </li>
                <li>Confirme a instalação.</li>
              </ol>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
