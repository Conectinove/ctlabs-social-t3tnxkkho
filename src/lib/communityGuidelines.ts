import {
  LucideIcon,
  ShieldCheck,
  HeartHandshake,
  EyeOff,
  Ban,
  AlertTriangle,
  Sparkles,
  MessageSquareWarning,
  Copyright,
  Radio,
  ShoppingBag,
  VolumeX,
  FileCheck2,
  Lock,
} from 'lucide-react'

export interface CommunityGuidelineItem {
  icon: LucideIcon
  title: string
  description: string
  examples: string[]
  section?: string
}

export interface CommunityGuidelineSection {
  id: string
  title: string
  description: string
  icon: LucideIcon
  items: CommunityGuidelineItem[]
}

export const COMMUNITY_GUIDELINES: CommunityGuidelineItem[] = [
  // 1. Convivência e Respeito
  {
    icon: HeartHandshake,
    title: 'Respeito, Inclusão e Civilidade',
    description:
      'Nossa comunidade é construída sobre criatividade, games, streams e conexões autênticas. Assédio, perseguição (bullying), discriminação por gênero, raça, etnia, orientação sexual, deficiência ou religião resultam em advertência ou banimento imediato.',
    examples: [
      'Trate criadores e membros com cordialidade, inclusive ao expor discordâncias.',
      'Ataques pessoais, difamação, humilhação pública ou ameaças não são tolerados.',
      'Incentivar brigas ou raid de ódio contra outros usuários é estritamente proibido.',
    ],
    section: 'convivencia',
  },
  {
    icon: Radio,
    title: 'Respeito a Criadores Durante Lives e Streams',
    description:
      'Durante transmissões ao vivo (Twitch, Kick, YouTube ou nativas), o chat deve ser um espaço de entretenimento positivo. Ofensas aos streamers ou convidados são intoleráveis.',
    examples: [
      'Sem discurso de ódio ou assédio moral no chat da transmissão.',
      'Não desmereça o trabalho do streamer nem faça comentários depreciativos repetidos.',
      'Respeite os moderadores da live e as regras específicas fixadas em cada transmissão.',
    ],
    section: 'convivencia',
  },

  // 2. Proteção de Dados, Golpes e Segurança
  {
    icon: Ban,
    title: 'Combate a Golpes, Fraudes e Engenharia Social',
    description:
      'É estritamente proibido solicitar dados de pagamento, cartões de crédito, senhas ou compartilhar links suspeitos que direcionem para sites fraudulentos (phishing) ou esquemas financeiros enganosos.',
    examples: [
      'Não compartilhe links externos encurtados ou suspeitos em DMs, grupos ou comentários.',
      'Nunca solicite dinheiro, Pix ou chaves privadas fingindo ser suporte oficial ou criador.',
      'Toda transação no Ctlabs é simulada e transparente; ofertas de venda externa fora do app são proibidas.',
    ],
    section: 'seguranca',
  },
  {
    icon: Lock,
    title: 'Privacidade e Proibição de Doxxing',
    description:
      'Informações pessoais são confidenciais. Nunca divulgue dados privados de terceiros sem autorização expressa.',
    examples: [
      'Proibido expor telefone, endereço, documentos, nome civil ou redes pessoais sem consentimento.',
      'Não divulgue capturas de tela de conversas íntimas ou privadas com intuito de difamar.',
      'Respeite a imagem e o direito de anonimato de membros da comunidade.',
    ],
    section: 'seguranca',
  },

  // 3. Propriedade Intelectual e Conteúdo
  {
    icon: Copyright,
    title: 'Direitos Autorais e Conteúdo de Terceiros',
    description:
      'Respeite a autoria de outros criadores. Só publique fotos, artes, áudios, vídeos e artigos que você tenha criado ou possua autorização expressa para divulgar.',
    examples: [
      'Dê os devidos créditos claros ao remixar ou citar produções de terceiros.',
      'Não se aproprie de conteúdos de outros streamers como se fossem originais seus.',
      'Denúncias legítimas de violação de copyright resultam na remoção do post e advertência.',
    ],
    section: 'conteudo',
  },
  {
    icon: EyeOff,
    title: 'Conteúdo Sensível e Nudez',
    description:
      'Conteúdos com linguagem explícita ou teor maduro devem ser sinalizados corretamente. Nudez pública, pornografia e violência explícita são proibidas no feed geral.',
    examples: [
      'Não exponha nudez explícita na foto de perfil, capa ou feed aberto sem classificação.',
      'Sinalize postagens maduras usando a opção de exclusividade/conteúdo para apoiadores.',
      'Imagens chocantes, violentas ou explícitas sem consentimento são banidas imediatamente.',
    ],
    section: 'conteudo',
  },

  // 4. Marketplace e Comércio
  {
    icon: ShoppingBag,
    title: 'Marketplace Íntegro e Anúncios Verdadeiros',
    description:
      'Produtos físicos e digitais anunciados no Marketplace do Ctlabs devem refletir exatamente o que está sendo oferecido, com descrição real e preço justo.',
    examples: [
      'Não crie anúncios falsos, enganosos ou com imagens de produtos que você não possui.',
      'Proibido anunciar itens ilegais, contas de jogos de terceiros ou serviços fraudulentos.',
      'Honre os prazos de entrega e forneça informações verdadeiras aos compradores.',
    ],
    section: 'marketplace',
  },

  // 5. Grupos e Comunicação
  {
    icon: VolumeX,
    title: 'Conduta em Grupos, DMs e Mensagens de Voz',
    description:
      'A convivência em grupos e mensagens diretas exige bom senso. O recurso de áudio e texto não pode ser usado para importunação ou flood.',
    examples: [
      'Sem spam ou envio em massa de mensagens de voz (áudios) desnecessárias ou repetitivas.',
      'Evite flood de mensagens de texto consecutivas e menções repetidas (@todos).',
      'Administradores de grupos têm autoridade para remover membros que atrapalhem a harmonia.',
    ],
    section: 'comunicacao',
  },

  // 6. Monetização e Transparência
  {
    icon: Sparkles,
    title: 'Monetização e Benefícios Transparentes',
    description:
      'O Ctlabs Social valoriza o apoio aos criadores de conteúdo com gorjetas, assinaturas e posts exclusivos de forma honesta.',
    examples: [
      'Criadores devem honrar os benefícios e conteúdos prometidos aos assinantes.',
      'A cobrança no portal é simulada com segurança para que criadores testem sua audiência sem atrito.',
      'Fraudes ou abusos para manipular artificialmente pontos, níveis e badges serão zerados.',
    ],
    section: 'monetizacao',
  },

  // 7. Moderação e Processo de Denúncia
  {
    icon: FileCheck2,
    title: 'Como Funciona a Moderação e Denúncias',
    description:
      'Nosso processo de denúncia é transparente e rigoroso. Cada reporte é registrado e analisado por moderadores autorizados.',
    examples: [
      'Toque no menu ⋯ de qualquer publicação para registrar uma denúncia categorizada com detalhes.',
      'Publicações com infrações comprovadas são removidas e o autor pode ser suspenso temporariamente ou banido.',
      'Você pode bloquear qualquer usuário instantaneamente para que ele não veja seu perfil nem envie DMs.',
    ],
    section: 'moderacao',
  },
]

export const COMMUNITY_SECTIONS: CommunityGuidelineSection[] = [
  {
    id: 'convivencia',
    title: 'Convivência, Streams e Respeito',
    description: 'Normas essenciais para um ambiente acolhedor no feed e nas transmissões ao vivo.',
    icon: HeartHandshake,
    items: COMMUNITY_GUIDELINES.filter((g) => g.section === 'convivencia'),
  },
  {
    id: 'seguranca',
    title: 'Segurança, Privacidade e Prevenção a Golpes',
    description: 'Proteção de dados, integridade dos membros e combate ativo a fraudes.',
    icon: Lock,
    items: COMMUNITY_GUIDELINES.filter((g) => g.section === 'seguranca'),
  },
  {
    id: 'conteudo',
    title: 'Conteúdo, Mídias e Direitos Autorais',
    description:
      'Regras de originalidade, respeito a direitos autorais e filtros de sensibilidade.',
    icon: Copyright,
    items: COMMUNITY_GUIDELINES.filter((g) => g.section === 'conteudo'),
  },
  {
    id: 'comunicacao',
    title: 'Conduta em Grupos, Chats e Mensagens de Voz',
    description: 'Etiqueta de comunicação, prevenção a spam e uso adequado de mensagens de áudio.',
    icon: VolumeX,
    items: COMMUNITY_GUIDELINES.filter((g) => g.section === 'comunicacao'),
  },
  {
    id: 'marketplace',
    title: 'Marketplace e Anúncios Confiáveis',
    description: 'Padrões de veracidade para venda e compra de produtos e ativos da comunidade.',
    icon: ShoppingBag,
    items: COMMUNITY_GUIDELINES.filter((g) => g.section === 'marketplace'),
  },
  {
    id: 'monetizacao',
    title: 'Monetização, Badges e Transparência',
    description: 'Compromissos éticos com apoiadores, assinantes e gamificação de criadores.',
    icon: Sparkles,
    items: COMMUNITY_GUIDELINES.filter((g) => g.section === 'monetizacao'),
  },
  {
    id: 'moderacao',
    title: 'Processo de Denúncia e Ações da Moderação',
    description: 'Como funciona a análise de reportes, aplicação de sanções e proteção do usuário.',
    icon: FileCheck2,
    items: COMMUNITY_GUIDELINES.filter((g) => g.section === 'moderacao'),
  },
]
