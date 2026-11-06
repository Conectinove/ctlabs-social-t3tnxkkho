import pb from '@/lib/pocketbase/client'
import { Post, Community, Group } from '@/types'

export interface ContentPublishSuggestion {
  id: string
  title: string
  description: string
  reason: string
  category:
    | 'trending_hashtag'
    | 'missing_format'
    | 'best_schedule'
    | 'community_trend'
    | 'engagement_boost'
  actionLabel: string
  actionType: 'create_post' | 'create_poll' | 'create_event' | 'schedule_post'
  initialData?: {
    format?: string
    suggestedHashtag?: string
    suggestedText?: string
  }
}

export interface MonetizationSuggestion {
  id: string
  title: string
  description: string
  reason: string
  category:
    | 'bundle'
    | 'subscription_tier'
    | 'paid_group'
    | 'coupon'
    | 'sponsored'
    | 'crowdfunding_goal'
  actionLabel: string
  actionPath?: string
  actionTab?: string
  badgeText?: string
}

export interface CreatorIntelligenceData {
  contentSuggestions: ContentPublishSuggestion[]
  monetizationSuggestions: MonetizationSuggestion[]
  statsSummary: {
    totalPosts: number
    activeHashtagsCount: number
    bestDayOfWeekLabel: string
    bestHourLabel: string
  }
}

const DAY_NAMES = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
]

/**
 * Gera recomendações analíticas e acionáveis para o Criador:
 * 1) Sugestões para publicar (temas/hashtags de bom desempenho, formatos não usados, melhor horário, tópicos de comunidades).
 * 2) Sugestões de monetização (combos, tiers de assinatura, grupo pago, renovação de cupons, metas).
 */
export async function getCreatorIntelligence(creatorId: string): Promise<CreatorIntelligenceData> {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

    const [myPostsRes, allRecentPostsRes, myCommunitiesRes, myGroupsRes, myCouponsRes, myTiersRes] =
      await Promise.all([
        // Posts do criador
        pb
          .collection('posts')
          .getList<Post>(1, 100, {
            filter: `author='${creatorId}'`,
            sort: '-created',
          })
          .catch(() => ({ items: [] as Post[], totalItems: 0 })),
        // Posts recentes de toda a plataforma (para tendências e hashtags)
        pb
          .collection('posts')
          .getList<Post>(1, 150, {
            filter: `created>='${thirtyDaysAgo}'`,
            sort: '-created',
          })
          .catch(() => ({ items: [] as Post[], totalItems: 0 })),
        // Comunidades onde o criador participa ou é dono
        pb
          .collection('communities')
          .getList<Community>(1, 20, {
            filter: `owner='${creatorId}'`,
          })
          .catch(() => ({ items: [] as Community[], totalItems: 0 })),
        // Grupos do criador
        pb
          .collection('groups')
          .getList<Group>(1, 20, {
            filter: `owner='${creatorId}'`,
          })
          .catch(() => ({ items: [] as Group[], totalItems: 0 })),
        // Cupons do criador
        pb
          .collection('creator_coupons')
          .getList(1, 20, {
            filter: `creator='${creatorId}'`,
          })
          .catch(() => ({ items: [] as any[], totalItems: 0 })),
        // Tiers de assinatura
        pb
          .collection('creator_subscription_tiers')
          .getList(1, 20, {
            filter: `creator='${creatorId}'`,
          })
          .catch(() => ({ items: [] as any[], totalItems: 0 })),
      ])

    const myPosts = myPostsRes.items
    const allRecentPosts = allRecentPostsRes.items

    // -------------------------------------------------------------
    // ANÁLISE DE FORMATOS USADOS PELO CRIADOR
    // -------------------------------------------------------------
    const formatsUsed = new Set<string>()
    let pollCount = 0
    let paidPostCount = 0
    let totalLikes = 0
    let totalComments = 0

    const hourInteractions = new Map<number, number>()
    const dayInteractions = new Map<number, number>()

    for (const post of myPosts) {
      if (post.type) formatsUsed.add(post.type)
      if (post.poll_options || post.type === 'poll') {
        formatsUsed.add('poll')
        pollCount++
      }
      if (post.is_paid) paidPostCount++
      if (post.video) formatsUsed.add('video')
      if (post.audio) formatsUsed.add('audio')
      if (post.image) formatsUsed.add('image')

      const likes = post.likes_count || 0
      const comments = post.comments_count || 0
      const score = likes * 2 + comments * 3

      totalLikes += likes
      totalComments += comments

      const date = new Date(post.created)
      const hour = date.getHours()
      const day = date.getDay()

      hourInteractions.set(hour, (hourInteractions.get(hour) || 0) + score)
      dayInteractions.set(day, (dayInteractions.get(day) || 0) + score)
    }

    // Identificar melhor dia e hora
    let bestDay = 2 // default Terça
    let maxDayScore = -1
    for (const [day, score] of dayInteractions.entries()) {
      if (score > maxDayScore) {
        maxDayScore = score
        bestDay = day
      }
    }

    let bestHour = 19 // default 19h
    let maxHourScore = -1
    for (const [hour, score] of hourInteractions.entries()) {
      if (score > maxHourScore) {
        maxHourScore = score
        bestHour = hour
      }
    }

    // -------------------------------------------------------------
    // ANÁLISE DE HASHTAGS EM ALTA NA PLATAFORMA
    // -------------------------------------------------------------
    const hashtagFrequency = new Map<string, number>()
    const hashtagRegex = /#([\wÀ-ÿ_-]+)/g

    for (const post of allRecentPosts) {
      const text = `${post.title || ''} ${post.content || ''}`
      let match: RegExpExecArray | null
      while ((match = hashtagRegex.exec(text)) !== null) {
        const tag = match[1].toLowerCase()
        if (tag.length >= 3) {
          hashtagFrequency.set(tag, (hashtagFrequency.get(tag) || 0) + 1)
        }
      }
    }

    const topHashtags = Array.from(hashtagFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)

    // -------------------------------------------------------------
    // 1) GERAR SUGESTÕES DE CONTEÚDO PARA PUBLICAR
    // -------------------------------------------------------------
    const contentSuggestions: ContentPublishSuggestion[] = []

    // A. Melhor Horário e Dia
    contentSuggestions.push({
      id: 'best-schedule-rec',
      title: `Publique às ${bestHour}:00 na ${DAY_NAMES[bestDay]}`,
      description:
        myPosts.length > 0
          ? `Seus posts têm o pico de engajamento neste período com maior taxa de resposta e visualizações.`
          : `Horário nobre da comunidade Ctlabs com maior volume de membros ativos navegando pelo feed.`,
      reason:
        myPosts.length > 0
          ? `Calculado a partir de ${myPosts.length} post(s) do seu histórico de interações.`
          : `Recomendação inicial da comunidade Ctlabs baseada no tráfego geral da plataforma.`,
      category: 'best_schedule',
      actionLabel: 'Agendar Novo Post',
      actionType: 'schedule_post',
      initialData: {
        suggestedText: 'Novidades chegando por aqui! Acompanhem o que vem a seguir.',
      },
    })

    // B. Hashtags ou Temas em Alta
    if (topHashtags.length > 0) {
      const topTag = topHashtags[0][0]
      const count = topHashtags[0][1]
      contentSuggestions.push({
        id: `trend-tag-${topTag}`,
        title: `Explore a tendência #${topTag}`,
        description: `Esta hashtag teve ${count} menções recentes na comunidade Ctlabs e está em alta no feed exploratório.`,
        reason: `Excelente oportunidade de atrair novos seguidores orgânicos para o seu perfil.`,
        category: 'trending_hashtag',
        actionLabel: `Criar Post #${topTag}`,
        actionType: 'create_post',
        initialData: {
          suggestedHashtag: topTag,
          suggestedText: `Compartilhando meus insights sobre #${topTag} com a comunidade! O que vocês acham?`,
        },
      })
    }

    // C. Formato não utilizado ou subaproveitado
    if (!formatsUsed.has('poll')) {
      contentSuggestions.push({
        id: 'format-poll-rec',
        title: 'Crie sua primeira Enquete Interativa',
        description: 'Enquetes aumentam a retenção em mais de 3x e geram votos imediatos no feed.',
        reason: 'Você ainda não publicou nenhuma enquete nos seus posts recentes.',
        category: 'missing_format',
        actionLabel: 'Criar Enquete',
        actionType: 'create_poll',
        initialData: {
          format: 'poll',
          suggestedText: 'Qual tipo de conteúdo vocês mais querem ver por aqui?',
        },
      })
    } else if (!formatsUsed.has('video')) {
      contentSuggestions.push({
        id: 'format-video-rec',
        title: 'Experimente publicar um Clipe ou Vídeo',
        description:
          'Posts com vídeo no Ctlabs recebem reprodução com destaque e maior tempo de tela.',
        reason: 'Seu perfil ainda não tem publicações em formato de vídeo.',
        category: 'missing_format',
        actionLabel: 'Publicar com Vídeo',
        actionType: 'create_post',
        initialData: { format: 'video' },
      })
    } else if (!formatsUsed.has('audio')) {
      contentSuggestions.push({
        id: 'format-audio-rec',
        title: 'Grave um Drop de Áudio ou Podcast curto',
        description:
          'O reprodutor integrado de áudio permite que seus seguidores ouçam enquanto navegam.',
        reason: 'Áudio exclusivo ajuda a estreitar a conexão pessoal com apoiadores.',
        category: 'missing_format',
        actionLabel: 'Gravar Áudio',
        actionType: 'create_post',
        initialData: { format: 'audio' },
      })
    }

    // D. Comunidades do Criador
    if (myCommunitiesRes.items.length > 0) {
      const comm = myCommunitiesRes.items[0]
      contentSuggestions.push({
        id: `community-post-${comm.id}`,
        title: `Mantenha a comunidade "${comm.name}" aquecida`,
        description: 'Membros de comunidades esperam novidades e tópicos semanais do líder.',
        reason: `Você é líder da comunidade "${comm.name}". Posts do dono fortalecem o senso de pertencimento.`,
        category: 'community_trend',
        actionLabel: 'Postar na Comunidade',
        actionType: 'create_post',
      })
    } else {
      contentSuggestions.push({
        id: 'community-create-rec',
        title: 'Crie uma Comunidade Exclusiva para seus fãs',
        description:
          'Reúna seus maiores seguidores em um espaço dedicado com discussões e eventos.',
        reason: 'Criadores com comunidades ativas convertem até 4x mais apoiadores recorrentes.',
        category: 'community_trend',
        actionLabel: 'Criar Comunidade',
        actionType: 'create_post',
      })
    }

    // -------------------------------------------------------------
    // 2) GERAR SUGESTÕES DE MONETIZAÇÃO
    // -------------------------------------------------------------
    const monetizationSuggestions: MonetizationSuggestion[] = []

    // Regra 1: Enquetes bem votadas ou posts com engajamento -> Criar Pacote de Conteúdo
    if (pollCount > 0 || totalComments > 5) {
      monetizationSuggestions.push({
        id: 'monetize-bundle',
        title: 'Crie um Pacote/Combo de Conteúdo Exclusivo',
        description:
          'Seus seguidores participam ativamente dos seus posts. Agrupe seus melhores materiais em um bundle fechado.',
        reason: 'Seus posts registram boa taxa de resposta e votos da comunidade.',
        category: 'bundle',
        actionLabel: 'Montar Pacote',
        actionTab: 'produtos',
        badgeText: 'Alta Conversão',
      })
    }

    // Regra 2: Tiers de Assinatura
    const hasTiers = myTiersRes.items.length > 0
    if (!hasTiers) {
      monetizationSuggestions.push({
        id: 'monetize-tiers',
        title: 'Configure Níveis de Assinatura (Tiers VIP)',
        description:
          'Ofereça planos recorrentes (ex.: Apoiador Bronze, Prata, Ouro) com selos de destaque no chat e feed.',
        reason: 'Você ainda não definiu planos personalizados de apoio mensal no seu perfil.',
        category: 'subscription_tier',
        actionLabel: 'Configurar Níveis',
        actionTab: 'assinaturas',
        badgeText: 'Recorrente',
      })
    } else {
      monetizationSuggestions.push({
        id: 'monetize-lifetime',
        title: 'Promova a Assinatura Vitalícia (Acesso Único)',
        description:
          'Atraia apoiadores que preferem pagar uma única vez para ter acesso vitalício aos seus posts exclusivos.',
        reason:
          'Seus níveis mensais já estão ativos; a opção vitalícia atende quem evita cobrança mensal.',
        category: 'subscription_tier',
        actionLabel: 'Ajustar Planos',
        actionTab: 'assinaturas',
        badgeText: 'Novidade',
      })
    }

    // Regra 3: Grupos Pagos
    const myGroups = myGroupsRes.items
    const hasPaidGroup = myGroups.some((g) => g.is_paid)
    if (myGroups.length > 0 && !hasPaidGroup) {
      monetizationSuggestions.push({
        id: 'monetize-paid-group',
        title: 'Monetize seu Grupo com Acesso Pago',
        description:
          'Transforme seu grupo existente em um canal VIP com mensalidade ou taxa única de entrada.',
        reason: `Você gerencia o grupo "${myGroups[0].name}" e ele pode gerar receita mensal direta.`,
        category: 'paid_group',
        actionLabel: 'Ver Meus Grupos',
        actionPath: '/groups',
        badgeText: 'Comunidade VIP',
      })
    }

    // Regra 4: Cupons de Desconto
    const activeCoupons = myCouponsRes.items.filter((c: any) => c.is_active)
    if (activeCoupons.length === 0) {
      monetizationSuggestions.push({
        id: 'monetize-coupon',
        title: 'Crie um Cupom de Desconto Temporário',
        description:
          'Campanhas com cupons (ex.: VEMVIP20) estimulam novos inscritos a apoiarem suas publicações.',
        reason:
          'Nenhum cupom ativo nos últimos dias. Uma promoção rápida ativa compradores indecisos.',
        category: 'coupon',
        actionLabel: 'Criar Cupom',
        actionTab: 'cupons',
        badgeText: 'Impulso de Vendas',
      })
    }

    // Regra 5: Post Patrocinado
    if (myPosts.length >= 3) {
      monetizationSuggestions.push({
        id: 'monetize-sponsored',
        title: 'Ative Parcerias e Posts Patrocinados',
        description:
          'Identifique marcas e patrocinadores oficiais diretamente nos seus posts com o selo "Patrocinado".',
        reason:
          'Seu perfil já possui consistência de publicações e volume para fechar colaborações.',
        category: 'sponsored',
        actionLabel: 'Publicar Patrocinado',
        actionType: 'create_post',
        badgeText: 'Marcas & Parceiros',
      } as any)
    }

    return {
      contentSuggestions,
      monetizationSuggestions,
      statsSummary: {
        totalPosts: myPosts.length,
        activeHashtagsCount: topHashtags.length,
        bestDayOfWeekLabel: DAY_NAMES[bestDay],
        bestHourLabel: `${bestHour}:00`,
      },
    }
  } catch (err) {
    console.warn('Erro ao carregar inteligência do criador:', err)
    return {
      contentSuggestions: [],
      monetizationSuggestions: [],
      statsSummary: {
        totalPosts: 0,
        activeHashtagsCount: 0,
        bestDayOfWeekLabel: 'Terça-feira',
        bestHourLabel: '19:00',
      },
    }
  }
}
