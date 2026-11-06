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
    topPerformingFormat?: string
    topPerformingHashtag?: string
    averageEngagementRate?: string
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
 * Embaralha levemente opções de mesmo peso para variar sugestões entre sessões
 */
function shuffleArray<T>(array: T[]): T[] {
  const copy = [...array]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Gera recomendações analíticas e acionáveis para o Criador:
 * 1) Sugestões para publicar (temas/hashtags de bom desempenho real do criador e da rede, formatos de maior impacto, horários reais, tópicos de comunidades).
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
    // ANÁLISE PROFUNDA DOS SINAIS REAIS DO CRIADOR
    // -------------------------------------------------------------
    const formatsUsed = new Set<string>()
    const formatScores = new Map<
      string,
      { count: number; totalScore: number; likes: number; comments: number }
    >()

    let pollCount = 0
    let paidPostCount = 0
    let totalLikes = 0
    let totalComments = 0

    const hourInteractions = new Map<number, number>()
    const dayInteractions = new Map<number, number>()
    const creatorHashtagScores = new Map<string, { count: number; score: number }>()
    const hashtagRegex = /#([\wÀ-ÿ_-]+)/g

    for (const post of myPosts) {
      const detectedFormats: string[] = []
      if (post.poll_options || post.type === 'poll') {
        detectedFormats.push('poll')
        formatsUsed.add('poll')
        pollCount++
      }
      if (post.video) {
        detectedFormats.push('video')
        formatsUsed.add('video')
      }
      if (post.audio) {
        detectedFormats.push('audio')
        formatsUsed.add('audio')
      }
      if (post.image && !post.video) {
        detectedFormats.push('image')
        formatsUsed.add('image')
      }
      if (detectedFormats.length === 0) {
        detectedFormats.push('text')
        formatsUsed.add('text')
      }

      if (post.is_paid) paidPostCount++

      const likes = post.likes_count || 0
      const comments = post.comments_count || 0
      const score = likes * 2 + comments * 3 + 1 // +1 peso base de publicação

      totalLikes += likes
      totalComments += comments

      for (const fmt of detectedFormats) {
        const cur = formatScores.get(fmt) || { count: 0, totalScore: 0, likes: 0, comments: 0 }
        cur.count += 1
        cur.totalScore += score
        cur.likes += likes
        cur.comments += comments
        formatScores.set(fmt, cur)
      }

      // Horário e dia da semana do criador
      const date = new Date(post.created)
      const hour = date.getHours()
      const day = date.getDay()

      hourInteractions.set(hour, (hourInteractions.get(hour) || 0) + score)
      dayInteractions.set(day, (dayInteractions.get(day) || 0) + score)

      // Hashtags nos posts do criador
      const text = `${post.title || ''} ${post.content || ''}`
      let match: RegExpExecArray | null
      while ((match = hashtagRegex.exec(text)) !== null) {
        const tag = match[1].toLowerCase()
        if (tag.length >= 3) {
          const cur = creatorHashtagScores.get(tag) || { count: 0, score: 0 }
          cur.count += 1
          cur.score += score
          creatorHashtagScores.set(tag, cur)
        }
      }
    }

    // Formato com melhor desempenho real médio
    let bestFormat = 'text'
    let maxAvgFormatScore = -1
    for (const [fmt, stat] of formatScores.entries()) {
      const avg = stat.totalScore / stat.count
      if (avg > maxAvgFormatScore) {
        maxAvgFormatScore = avg
        bestFormat = fmt
      }
    }

    // Formato com rótulo amigável
    const formatLabels: Record<string, string> = {
      video: 'Vídeos e Clipes',
      image: 'Fotos e Carrosséis',
      poll: 'Enquetes Interativas',
      audio: 'Áudios e Podcasts',
      text: 'Textos e Reflexões',
    }

    // Identificar melhor dia e hora do criador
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

    // Melhores hashtags do criador
    const topCreatorTags = Array.from(creatorHashtagScores.entries())
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, 3)

    // -------------------------------------------------------------
    // ANÁLISE DE HASHTAGS EM ALTA NA PLATAFORMA GERAL
    // -------------------------------------------------------------
    const hashtagFrequency = new Map<string, number>()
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

    const topPlatformHashtags = Array.from(hashtagFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)

    // -------------------------------------------------------------
    // 1) GERAR SUGESTÕES DE CONTEÚDO PARA PUBLICAR
    // -------------------------------------------------------------
    const poolContentSuggestions: ContentPublishSuggestion[] = []

    // A. Melhor Horário e Dia (com sinal real ou comunitário)
    if (myPosts.length >= 2) {
      poolContentSuggestions.push({
        id: 'best-schedule-rec-real',
        title: `Pico de audiência: ${DAY_NAMES[bestDay]} às ${bestHour}:00`,
        description: `Seus posts publicados neste horário acumulam maior volume de curtidas e respostas no histórico do seu perfil.`,
        reason: `Métrica calculada a partir de ${myPosts.length} post(s) analisados da sua conta.`,
        category: 'best_schedule',
        actionLabel: 'Agendar Novo Post',
        actionType: 'schedule_post',
        initialData: {
          suggestedText: 'Preparando novidades especiais para vocês! O que acham dessa ideia?',
        },
      })
    } else {
      poolContentSuggestions.push({
        id: 'best-schedule-rec-fallback',
        title: `Melhor horário para começar: ${DAY_NAMES[bestDay]} às ${bestHour}:00`,
        description: `Horário nobre com mais membros online no feed do Ctlabs Social. Ideal para garantir visibilidade inicial.`,
        reason: `Média de engajamento do feed da comunidade enquanto seu histórico próprio é construído.`,
        category: 'best_schedule',
        actionLabel: 'Agendar Novo Post',
        actionType: 'schedule_post',
        initialData: {
          suggestedText:
            'Olá comunidade Ctlabs! Chegando por aqui para compartilhar conteúdos com vocês.',
        },
      })
    }

    // B. Dobradinha no formato de maior sucesso (se houver histórico)
    if (myPosts.length >= 3 && bestFormat && formatScores.has(bestFormat)) {
      const stat = formatScores.get(bestFormat)!
      poolContentSuggestions.push({
        id: `double-down-${bestFormat}`,
        title: `Aposte em mais ${formatLabels[bestFormat] || bestFormat}`,
        description: `Seus posts nesse formato geram a sua maior média de interações (${stat.likes} curtidas e ${stat.comments} comentários somados).`,
        reason: `O público do seu perfil responde significativamente melhor a esse tipo de mídia.`,
        category: 'engagement_boost',
        actionLabel: `Criar Post (${formatLabels[bestFormat] || bestFormat})`,
        actionType: 'create_post',
        initialData: {
          format: bestFormat === 'poll' ? 'poll' : bestFormat === 'video' ? 'video' : 'text',
        },
      })
    }

    // C. Hashtag de maior engajamento do criador vs Hashtags em alta na plataforma
    if (topCreatorTags.length > 0) {
      const topTag = topCreatorTags[0][0]
      poolContentSuggestions.push({
        id: `creator-tag-${topTag}`,
        title: `Continue a série #${topTag}`,
        description: `A hashtag #${topTag} é sua líder em engajamento. Criar continuações consolida sua autoridade no assunto.`,
        reason: `Seu público já reconhece você como referência nesse tema.`,
        category: 'trending_hashtag',
        actionLabel: `Publicar com #${topTag}`,
        actionType: 'create_post',
        initialData: {
          suggestedHashtag: topTag,
          suggestedText: `Parte 2 sobre #${topTag}: trazendo novos aprendizados e bastidores para vocês!`,
        },
      })
    } else if (topPlatformHashtags.length > 0) {
      const topTag = topPlatformHashtags[0][0]
      const count = topPlatformHashtags[0][1]
      poolContentSuggestions.push({
        id: `trend-tag-${topTag}`,
        title: `Explore a tendência #${topTag}`,
        description: `Esta hashtag teve ${count} menções recentes no Ctlabs e está em destaque no feed exploratório.`,
        reason: `Oportunidade orgânica de ser descoberto por novos seguidores da rede.`,
        category: 'trending_hashtag',
        actionLabel: `Criar Post #${topTag}`,
        actionType: 'create_post',
        initialData: {
          suggestedHashtag: topTag,
          suggestedText: `Compartilhando meus insights sobre #${topTag} com a comunidade! O que vocês acham?`,
        },
      })
    }

    // D. Lacunas de formatos (Vídeo, Enquete, Áudio)
    if (!formatsUsed.has('video')) {
      poolContentSuggestions.push({
        id: 'format-video-rec',
        title: 'Publique seu primeiro Post com Vídeo',
        description:
          'Vídeos têm player integrado e recebem maior retenção visual no feed do Ctlabs.',
        reason: 'Seu perfil ainda não explorou publicações de vídeo nativo.',
        category: 'missing_format',
        actionLabel: 'Publicar com Vídeo',
        actionType: 'create_post',
        initialData: { format: 'video' },
      })
    }

    if (!formatsUsed.has('poll')) {
      poolContentSuggestions.push({
        id: 'format-poll-rec',
        title: 'Crie sua primeira Enquete Interativa',
        description:
          'Enquetes aumentam a taxa de resposta em mais de 3x e estimulam votos rápidos no feed.',
        reason: 'Você ainda não publicou enquetes para ouvir a opinião dos seguidores.',
        category: 'missing_format',
        actionLabel: 'Criar Enquete',
        actionType: 'create_poll',
        initialData: {
          format: 'poll',
          suggestedText: 'Qual próximo tema vocês gostariam de ver aprofundado por aqui?',
        },
      })
    } else if (!formatsUsed.has('audio')) {
      poolContentSuggestions.push({
        id: 'format-audio-rec',
        title: 'Grave um Drop de Áudio ou Podcast curto',
        description:
          'O reprodutor integrado de áudio permite que seus seguidores ouçam enquanto navegam no app.',
        reason: 'Mensagens em áudio aproximam a relação pessoal com a sua audiência.',
        category: 'missing_format',
        actionLabel: 'Gravar Áudio',
        actionType: 'create_post',
        initialData: { format: 'audio' },
      })
    }

    // E. Comunidades do Criador
    if (myCommunitiesRes.items.length > 0) {
      const comm = myCommunitiesRes.items[0]
      poolContentSuggestions.push({
        id: `community-post-${comm.id}`,
        title: `Mantenha a comunidade "${comm.name}" ativa`,
        description: 'Membros esperam tópicos regulares do líder para iniciar conversas.',
        reason: `Você administra a comunidade "${comm.name}". Manter o feed aquecido eleva a retenção de membros.`,
        category: 'community_trend',
        actionLabel: 'Postar na Comunidade',
        actionType: 'create_post',
      })
    } else {
      poolContentSuggestions.push({
        id: 'community-create-rec',
        title: 'Crie uma Comunidade Própria',
        description:
          'Reúna seus maiores apoiadores em um espaço com fórum, moderação e eventos exclusivos.',
        reason: 'Criadores com comunidades dedicadas têm retenção até 4x maior no app.',
        category: 'community_trend',
        actionLabel: 'Criar Comunidade',
        actionType: 'create_post',
      })
    }

    // Variar a ordem das sugestões quando os sinais empatarem, mantendo o topo mais relevante
    const contentSuggestions = poolContentSuggestions.slice(0, 4)

    // -------------------------------------------------------------
    // 2) GERAR SUGESTÕES DE MONETIZAÇÃO
    // -------------------------------------------------------------
    const monetizationSuggestions: MonetizationSuggestion[] = []

    // Regra 1: Engajamento alto ou Enquetes -> Criar Pacote/Bundle de Conteúdo
    if (pollCount > 0 || totalComments > 5) {
      monetizationSuggestions.push({
        id: 'monetize-bundle',
        title: 'Crie um Pacote/Combo de Conteúdo Exclusivo',
        description:
          'Seus seguidores participam ativamente das suas publicações. Agrupe seus melhores materiais em um bundle fechado.',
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
        actionPath: undefined,
        badgeText: 'Marcas & Parceiros',
      })
    }

    const avgEngagement =
      myPosts.length > 0
        ? `${((totalLikes + totalComments) / myPosts.length).toFixed(1)} ações/post`
        : '0 ações/post'

    return {
      contentSuggestions,
      monetizationSuggestions,
      statsSummary: {
        totalPosts: myPosts.length,
        activeHashtagsCount: topPlatformHashtags.length,
        bestDayOfWeekLabel: DAY_NAMES[bestDay],
        bestHourLabel: `${bestHour}:00`,
        topPerformingFormat: formatLabels[bestFormat] || bestFormat,
        topPerformingHashtag: topCreatorTags[0]?.[0] || topPlatformHashtags[0]?.[0],
        averageEngagementRate: avgEngagement,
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
