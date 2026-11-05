import {
  LucideIcon,
  ShieldCheck,
  HeartHandshake,
  EyeOff,
  Ban,
  AlertTriangle,
  Sparkles,
  MessageSquareWarning,
} from 'lucide-react'

export interface CommunityGuidelineItem {
  icon: LucideIcon
  title: string
  description: string
  examples: string[]
}

export const COMMUNITY_GUIDELINES: CommunityGuidelineItem[] = [
  {
    icon: HeartHandshake,
    title: 'Respeito e Civilidade',
    description:
      'Nossa comunidade é construída em cima de criatividade, games, streams e conexões reais. Assédio, discurso de ódio, discriminação por gênero, raça, orientação sexual ou religião resultam em banimento imediato.',
    examples: [
      'Trate criadores e membros com cordialidade mesmo em discordâncias.',
      'Ataques pessoais, difamação ou ameaças não são tolerados em feeds ou chats.',
      'Comentários tóxicos em transmissões e lives podem ser moderados em tempo real.',
    ],
  },
  {
    icon: EyeOff,
    title: 'Conteúdo Sensível e Adulto',
    description:
      'Conteúdos que contenham nudez, linguagem explícita ou teor maduro devem ser estritamente sinalizados como exclusivos/sensíveis ou restritos a maiores.',
    examples: [
      'Não exponha nudez explícita na foto de perfil, banner público ou feed aberto.',
      'Sinalize postagens que abordem temas maduros usando as opções de exclusividade.',
      'Imagens chocantes, violentas ou explícitas sem consentimento são proibidas.',
    ],
  },
  {
    icon: Ban,
    title: 'Sem Spam ou Golpes',
    description:
      'Proibido divulgar esquemas financeiros enganosos, links maliciosos, bots de engajamento falso ou bombardeamento de mensagens não solicitadas.',
    examples: [
      'Não envie links suspeitos em DMs de outros usuários.',
      'Não compre nem venda contas ou engajamento artificial.',
      'Divulgações de produtos no Marketplace devem ser legítimas e honestas.',
    ],
  },
  {
    icon: AlertTriangle,
    title: 'Propriedade Intelectual e Privacidade',
    description:
      'Respeite os direitos de outros criadores. Nunca compartilhe informações privadas (doxxing), fotos sem consentimento ou material protegido sem autorização.',
    examples: [
      'Nunca divulgue dados pessoais (telefone, endereço, documentos) de terceiros.',
      'Dê crédito ao republicar ou remixar produções de outros autores.',
      'Transmissões e vídeos devem respeitar a integridade de quem participa.',
    ],
  },
  {
    icon: Sparkles,
    title: 'Monetização e Transparência',
    description:
      'O Ctlabs Social valoriza o apoio aos criadores de conteúdo com gorjetas, assinaturas e posts exclusivos de forma transparente.',
    examples: [
      'Criadores devem honrar os benefícios prometidos aos assinantes.',
      'O ambiente simula pagamentos com segurança e registro para testes sem riscos.',
      'Fraudes ou abusos do sistema de pontos e níveis serão zerados pela moderação.',
    ],
  },
  {
    icon: MessageSquareWarning,
    title: 'Como Agir em Violações',
    description:
      'Se você encontrar publicações, comentários ou perfis violando estas regras, use as ferramentas de denúncia e bloqueio integradas.',
    examples: [
      'Toque no menu ⋯ de qualquer publicação para Denunciar ou Bloquear o autor.',
      'Você também pode bloquear o autor diretamente do card ou do perfil.',
      'Nossa equipe de moderação revisa denúncias no painel restrito com prioridade.',
    ],
  },
]
