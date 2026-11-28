export interface UserSocialLinks {
  snapchat?: string
  twitter?: string
  instagram?: string
  tiktok?: string
  kick?: string
  twitch?: string
  facebook?: string
  youtube?: string
}

export interface User {
  id: string
  name: string
  username?: string
  email: string
  avatar?: string
  banner?: string
  bio?: string
  is_live?: boolean
  stream_title?: string
  stream_url?: string
  stream_started?: string
  stream_platform?: 'twitch' | 'kick' | 'youtube' | ''
  verified?: boolean
  is_premium?: boolean
  /** criador ativado pelo botão "Torne-se um criador" */
  is_creator?: boolean
  /** papel de moderador: só o primeiro usuário (backfill na migração) tem true */
  is_moderator?: boolean
  /** papel global do usuário: 'user' (padrão) ou 'admin_master' */
  role?: 'user' | 'admin_master'
  email_notifications?: boolean
  show_online_status?: boolean
  private_profile?: boolean
  subscription_title?: string
  subscription_price_cents?: number
  subscription_benefits?: string[] | string
  subscription_tiers?: CreatorSubscriptionTier[]
  subscription_cover?: string
  creator_community?: string
  /** Saldo simulado do usuário na Carteira Ctlabs Cash em centavos */
  ctlabs_cash?: number
  monthly_revenue_goal_cents?: number
  affiliate_code?: string
  referred_by?: string
  is_ambassador?: boolean
  ambassador_tier?: 'bronze' | 'prata' | 'ouro'
  featured_badges?: string[]
  social_links?: UserSocialLinks
  created?: string
  updated?: string
  expand?: {
    creator_community?: Community
  }
}

export interface Community {
  id: string
  name: string
  slug: string
  description?: string
  image?: string
  banner?: string
  owner: string
  members_count?: number
  created?: string
  updated?: string
  expand?: {
    owner?: User
  }
}

export interface CommunityMember {
  id: string
  community: string
  user: string
  role?: string
  created?: string
  updated?: string
  expand?: {
    community?: Community
    user?: User
  }
}

export type PostType = 'text' | 'image' | 'video' | 'gif' | 'poll' | 'audio' | 'article' | 'repost'

export interface Post {
  id: string
  author: string
  community?: string
  title?: string
  content?: string
  repost_of?: string
  reposts_count?: number
  bookmarks_count?: number
  image?: string
  video?: string
  gif_url?: string
  poll_question?: string
  poll_options?: string[]
  /** arquivos de imagem anexados da enquete (multi-file) */
  poll_images?: string[] | string
  /** nomes de arquivo das imagens por opção (mesmo índice de poll_options) */
  poll_option_images?: string[]
  /** carrossel de imagens do post (novo formato) — nomes de arquivo no campo file multi-select, até 5 */
  images?: string[]
  is_exclusive?: boolean
  is_paid?: boolean
  price_cents?: number
  group?: string
  audio?: string
  type?: PostType | string
  is_live_post?: boolean
  pinned?: boolean
  scheduled_at?: string
  stream_title?: string
  stream_url?: string
  stream_platform?: string
  likes_count?: number
  comments_count?: number
  shares_count?: number
  views_count?: number
  is_sponsored?: boolean
  sponsor_name?: string
  /** true quando o próprio autor editou o post — exibe rótulo discreto "editado" */
  edited?: boolean
  boost_package?: 'starter' | 'alcance' | 'dominio' | null
  boost_expires?: string | null
  boost_cost_cents?: number | null
  sponsor_amount_cents?: number
  /** embed importado no criador de post (URL/HTML/JSON) — JSON string no banco */
  embed?: string | Record<string, unknown> | null
  /** dados de enquete enriquecidos no cliente (não persistidos no post) */
  pollResults?: Record<number, number>
  myVote?: number | null
  created?: string
  updated?: string
  expand?: {
    author?: User
    community?: Community
    repost_of?: Post
  }
}

export interface PollVote {
  id: string
  post: string
  user: string
  option: number
  created?: string
  updated?: string
}

export interface Subscription {
  id: string
  user: string
  plan: string
  price_cents?: number
  active?: boolean
  creator?: string
  payment_method?: PaymentMethodType | string
  tier_id?: string
  tier_name?: string
  gifted_by?: string
  is_gift?: boolean
  is_lifetime?: boolean
  renewal_date?: string
  created?: string
  updated?: string
  expand?: {
    user?: User
    creator?: User
    gifted_by?: User
  }
}

export interface CreatorMonthlyGoal {
  id: string
  creator: string
  year_month?: string
  target_cents: number
  title?: string
  description?: string
  created?: string
  updated?: string
}

export interface CreatorCoupon {
  id: string
  creator: string
  code: string
  discount_type: 'percent' | 'fixed_cents' | 'fixed'
  discount_value: number
  active?: boolean
  is_active?: boolean
  usage_count?: number
  times_used?: number
  max_uses?: number
  expires_at?: string
  applicable_to?: 'all' | 'post' | 'bundle' | 'tier'
  created?: string
  updated?: string
}

export type EventChatMessage = EventMessage

export interface EventReminder {
  id: string
  user: string
  event: string
  notified: boolean
  created?: string
  updated?: string
}

export interface EventMessage {
  id: string
  event: string
  user: string
  content?: string
  message?: string
  created?: string
  updated?: string
  expand?: {
    user?: User
  }
}

export interface Like {
  id: string
  post: string
  user: string
  created?: string
}

export interface Comment {
  id: string
  post: string
  author: string
  content: string
  parent_id?: string
  created: string
  updated: string
  expand?: {
    author?: User
    parent_id?: Comment
  }
}

export interface Block {
  id: string
  blocker: string
  blocked: string
  created?: string
  updated?: string
  expand?: {
    blocker?: User
    blocked?: User
  }
}
export interface Follow {
  id: string
  follower: string
  following: string
  created?: string
  expand?: {
    following?: User
    follower?: User
  }
}

export interface Message {
  id: string
  sender: string
  recipient: string
  text: string
  audio?: string
  read?: boolean
  created?: string
  updated?: string
  expand?: {
    sender?: User
    recipient?: User
  }
}

export interface Product {
  id: string
  seller: string
  title: string
  description?: string
  price_cents: number
  image?: string
  community?: string
  /** Chave Pix / contato do vendedor — pagamento é pago fora da plataforma. */
  pix_key?: string
  created?: string
  updated?: string
  expand?: {
    seller?: User
    community?: Community
  }
}

/** Status do pedido Pix do marketplace (sem gateway real). */
export type OrderStatus = 'aguardando' | 'confirmado' | 'cancelado'

export interface Order {
  id: string
  buyer: string
  product: string
  seller: string
  price_cents?: number
  payment_method?: PaymentMethodType | string
  status?: OrderStatus | ''
  created?: string
  updated?: string
  expand?: {
    buyer?: User
    product?: Product
    seller?: User
  }
}
export interface Tip {
  id: string
  sender: string
  creator: string
  post?: string
  amount_cents: number
  payment_method?: string
  is_donation?: boolean
  message?: string
  created: string
  updated: string
  expand?: {
    sender?: User
    creator?: User
    post?: Post
  }
}

export interface Report {
  id: string
  post: string
  reporter: string
  reason: 'spam' | 'assedio' | 'inadequado' | 'fake' | 'outro'
  details?: string
  /** pendente | resolvida | removida (preenchido pelo moderador) */
  status?: 'pendente' | 'resolvida' | 'removida' | ''
  created?: string
  updated?: string
}

export interface WishItem {
  id: string
  user: string
  product: string
  created?: string
  updated?: string
  expand?: {
    product?: Product
  }
}

export type PaymentMethodType = 'pix' | 'credit_card' | 'boleto' | 'paypal' | 'ctlabs_cash'

export interface PostPurchase {
  id: string
  post: string
  buyer: string
  price_cents?: number
  payment_method?: PaymentMethodType | string
  created?: string
  updated?: string
}

export interface PostBundle {
  id: string
  author: string
  title: string
  description?: string
  posts: string[]
  price_cents: number
  created?: string
  updated?: string
  expand?: {
    author?: User
    posts?: Post[]
  }
}

export interface BundlePurchase {
  id: string
  bundle: string
  buyer: string
  price_cents?: number
  payment_method?: PaymentMethodType | string
  created?: string
  updated?: string
  expand?: {
    bundle?: PostBundle
    buyer?: User
  }
}

export type EventCategory = 'live' | 'meetup' | 'gaming' | 'podcast' | 'outro'

export interface EventItem {
  id: string
  creator: string
  title: string
  description?: string
  event_date: string
  category: EventCategory
  image?: string
  link?: string
  community?: string
  is_cancelled?: boolean
  attendees_count?: number
  is_paid?: boolean
  price_cents?: number
  is_live?: boolean
  is_live_stream?: boolean
  stream_platform?: 'twitch' | 'kick' | 'youtube'
  stream_channel?: string
  created?: string
  updated?: string
  expand?: {
    creator?: User
    community?: Community
  }
}

export interface CreatorSubscriptionTier {
  id: string
  name: string
  price_cents: number
  description?: string
  benefits: string[]
  is_popular?: boolean
  color?: string
}

export interface EventAttendee {
  id: string
  event: string
  user: string
  price_cents?: number
  payment_method?: string
  is_paid_ticket?: boolean
  created?: string
  updated?: string
  expand?: {
    user?: User
    event?: EventItem
  }
}

export type GroupRole =
  | 'owner'
  | 'moderator'
  | 'vip'
  | 'collaborator'
  | 'announcer'
  | 'recruiter'
  | 'member'

export interface GroupPayment {
  id: string
  group: string
  user: string
  amount_cents: number
  payment_method?: PaymentMethodType | string
  created: string
  updated?: string
  expand?: {
    user?: User
    group?: Group
  }
}

export interface Group {
  id: string
  owner: string
  name: string
  description?: string
  image?: string
  members?: string[]
  moderators?: string[]
  vips?: string[]
  collaborators?: string[]
  announcers?: string[]
  recruiters?: string[]
  discord_webhook_url?: string
  is_paid?: boolean
  price_cents?: number
  pinned_message?: string
  last_message_text?: string
  last_message_time?: string
  created?: string
  updated?: string
  expand?: {
    owner?: User
    members?: User[]
    moderators?: User[]
    vips?: User[]
    collaborators?: User[]
    announcers?: User[]
    recruiters?: User[]
    pinned_message?: GroupMessage
  }
}

export interface GroupMessage {
  id: string
  group: string
  sender: string
  text: string
  audio?: string
  is_vip?: boolean
  created: string
  updated: string
  expand?: {
    sender?: User
  }
}

export type GroupMemberLevel = 'Iniciante' | 'Ativo' | 'Destaque' | 'Lenda'

export interface GroupMemberPoints {
  id: string
  group: string
  user: string
  points: number
  level?: GroupMemberLevel | string
  reason?: string
  created?: string
  updated?: string
  expand?: {
    user?: User
    group?: Group
  }
}

export interface SavedPost {
  id: string
  user: string
  post: string
  created?: string
  updated?: string
  expand?: {
    post?: Post
  }
}

export interface HiddenPost {
  id: string
  user: string
  post: string
  created?: string
  updated?: string
  expand?: {
    post?: Post
  }
}

export interface SupportTicket {
  id: string
  user: string
  subject: string
  message: string
  status: 'aberto' | 'em_analise' | 'respondido' | 'fechado'
  created: string
  updated: string
}

export interface HiddenAuthor {
  id: string
  user: string
  author: string
  created: string
  updated: string
  expand?: {
    author?: User
  }
}
export type NotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'tip'
  | 'donation'
  | 'purchase'
  | 'poll_vote'
  | 'repost'
  | 'subscription'
  | 'subscription_gift'
  | 'event_live'
  | 'community_post'
  | 'community_member_joined'
  | 'new_community'
  | 'bundle_purchase'
  | 'scheduled_published'
  | 'new_lead'
  | 'post_due'
  | 'share'
  | 'mention'

export interface NotificationItem {
  id: string
  user: string
  actor: string
  type: NotificationType
  post?: string
  community?: string
  amount_cents?: number
  read: boolean
  created: string
  expand?: {
    actor?: User
    post?: Post
    community?: Community
  }
}

export type CreatorBadgeKey =
  | 'first_post'
  | 'active_creator'
  | 'veteran_creator'
  | 'rising_star'
  | 'community_icon'
  | 'live_streamer'
  | 'community_founder'
  | 'mentor'
  | 'official_voice'
  | 'first_tip'
  | 'first_subscriber'
  | 'seller'
  | 'organizer'
  | 'group_host'
  | 'multiformat'
  | 'popular_post'
  | 'patron'
  | 'streak_master'
  | 'commentator'
  | 'collector'
  | 'faithful_community'
  | 'reposter'
  | 'influencer'
  | 'popular_social'
  | 'loyal_converser'
  | 'warm_welcome'
  | 'community_heart'
  | 'curator'
  | 'gold_supporter'

export type CreatorBadgeTier = 'bronze' | 'prata' | 'ouro'

export interface CreatorBadgeDefinition {
  key: CreatorBadgeKey
  title: string
  description: string
  icon: string // emoji ou nome
  category: 'posts' | 'followers' | 'community' | 'media' | 'stream' | 'monetization' | 'engagement'
  target: number
  unit: string
  tier?: CreatorBadgeTier
}

export interface CreatorBadgeStatus extends CreatorBadgeDefinition {
  unlocked: boolean
  current: number
  progressPercent: number
  unlockedAt?: string
}

export interface CreatorBadgeRecord {
  id: string
  user: string
  badge_key: CreatorBadgeKey
  unlocked_at?: string
  created: string
  updated: string
}

export interface AffiliateReferral {
  id: string
  affiliate: string
  referred_user: string
  ref_code: string
  created: string
  updated?: string
  expand?: {
    affiliate?: User
    referred_user?: User
  }
}

export type AffiliateActionType =
  | 'subscription'
  | 'post_sale'
  | 'bundle_sale'
  | 'tip'
  | 'donation'
  | 'event_ticket'
  | 'outro'

export interface AffiliateEarning {
  id: string
  affiliate: string
  buyer?: string
  action_type: AffiliateActionType
  original_amount_cents: number
  commission_rate: number
  commission_cents: number
  description?: string
  created: string
  updated?: string
  expand?: {
    affiliate?: User
    buyer?: User
  }
}

export type AmbassadorStatus = 'pendente' | 'aprovado' | 'rejeitado'
export type AmbassadorTier = 'bronze' | 'prata' | 'ouro'

export interface AmbassadorApplication {
  id: string
  user: string
  motivation: string
  social_links?: string
  status: AmbassadorStatus
  tier?: AmbassadorTier
  reviewed_at?: string
  created: string
  updated?: string
  expand?: {
    user?: User
  }
}

export interface AmbassadorLevelInfo {
  tier: AmbassadorTier
  label: string
  minReferrals: number
  commissionRate: number
  color: string
  icon: string
  rewards: string[]
}

// -------------------------------------------------------------
// Ctlabs Labs — AI Media Studio (inspirado em Genspark)
// -------------------------------------------------------------

export type LabsMediaType = 'geral' | 'video' | 'imagem' | 'audio' | '3d' | 'html'
export type LabsQuality = 'standard' | 'hd' | 'ultra'
export type LabsCanvasStatus = 'rascunho' | 'fila_demo' | 'concluido' | 'falhou'
export type LabsTemplateCategory =
  | 'destaque'
  | 'inspire_se'
  | 'ferramenta'
  | 'anuncios'
  | 'geral'
  | 'ideacao'
  | 'copywriting'
  | 'roteiro'
  | 'lancamento'
  | 'prova_social'
  | 'promocao'
  | 'educativo'
  | 'storytelling'
  | 'evento'

export interface LabsCanvas {
  id: string
  user: string
  title: string
  prompt?: string
  media_type: 'geral' | 'video' | 'imagem' | 'audio' | '3d'
  quality: LabsQuality
  status: LabsCanvasStatus
  thumbnail_url?: string
  preview_url?: string
  result_notes?: string
  model_name?: string
  tags?: string[]
  created: string
  updated: string
  expand?: {
    user?: User
  }
}

export interface LabsTemplate {
  id: string
  title: string
  description?: string
  prompt_template?: string
  category: LabsTemplateCategory
  media_type: LabsMediaType
  badge?: string
  thumbnail_url?: string
  model_name?: string
  author_name?: string
  views_count?: number
  likes_count?: number
  featured_order?: number
  created: string
  updated: string
}

// -------------------------------------------------------------
// CRM & Google Ads / Campanhas
// -------------------------------------------------------------

export type CrmLeadStatus =
  | 'novo'
  | 'contato_feito'
  | 'qualificado'
  | 'proposta'
  | 'proposta_enviada'
  | 'negociacao'
  | 'ganho'
  | 'perdido'

export type CrmLeadSource =
  | 'instagram'
  | 'google_ads'
  | 'indicacao'
  | 'comunidade'
  | 'evento'
  | 'site'
  | 'outro'

export type CrmLeadFollowupStatus = 'inativa' | 'ativa' | 'pausada' | 'concluida'

export interface CrmLead {
  id: string
  creator: string
  name: string
  email?: string
  phone?: string
  source?: CrmLeadSource
  status: CrmLeadStatus
  notes?: string
  last_contact_date?: string
  /** dias entre cada toque da sequência de follow-up (migração 0059) */
  followup_interval_days?: number
  /** quantidade total de toques da sequência */
  followup_max_touches?: number
  /** estado da sequência: inativa | ativa | pausada | concluida */
  followup_status?: CrmLeadFollowupStatus
  /** toques realmente enviados (contagem real, nunca estimada) */
  followup_touches_sent?: number
  /** data do último toque enviado de verdade */
  followup_last_sent?: string
  created: string
  updated: string
  expand?: {
    creator?: User
  }
}

export type CrmTaskStatus = 'pendente' | 'concluida' | 'cancelada'

export interface CrmTask {
  id: string
  creator: string
  lead?: string
  title: string
  description?: string
  due_date: string
  status: CrmTaskStatus
  trigger_status?: string
  created: string
  updated: string
  expand?: {
    creator?: User
    lead?: CrmLead
  }
}

export type AdCampaignPlatform =
  | 'google_ads'
  | 'meta_ads'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'ctlabs_interno'
  | 'outro'

export type AdCampaignStatus = 'ativo' | 'pausado' | 'concluido' | 'rascunho'

export interface AdCampaignReportMetricSelection {
  spend: boolean
  impressions: boolean
  clicks: boolean
  ctr: boolean
  conversions: boolean
}

export type AdReportSocialNetwork = 'facebook' | 'instagram' | 'linkedin'

export interface AdCampaignReport {
  id: string
  creator: string
  name: string
  date_from?: string
  date_to?: string
  /** Lista de chaves de métrica incluídas, ex.: ["spend","clicks"] */
  metrics?: string[]
  /** Ids de ad_campaigns incluídos no relatório */
  campaign_ids?: string[]
  created: string
  updated: string
}

export interface AdCampaign {
  id: string
  creator: string
  post?: string
  external_id?: string
  name: string
  platform: AdCampaignPlatform
  status: AdCampaignStatus
  budget_cents?: number
  spent_cents?: number
  impressions?: number
  clicks?: number
  conversions?: number
  notes?: string
  start_date?: string
  end_date?: string
  created: string
  updated: string
  expand?: {
    creator?: User
    post?: Post
  }
}
