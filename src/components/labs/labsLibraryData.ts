// Skills e Estilos prontos do Labs, sempre disponíveis no app.
// O usuário pode criar os seus próprios (salvos no banco) além destes.

export interface PresetSkill {
  id: string
  name: string
  command: string
}

export interface PresetStyle {
  id: string
  name: string
  description: string
  kind: 'visual' | 'escrito'
}

export const PRESET_SKILLS: PresetSkill[] = [
  {
    id: 'skill-roteiro-30s',
    name: 'Roteiro de 30s',
    command:
      'Escrever um roteiro de vídeo de 30 segundos, com cenas numeradas, narração e marcações de tempo.',
  },
  {
    id: 'skill-calendario-semana',
    name: 'Calendário de posts da semana',
    command:
      'Criar um calendário de posts para 7 dias, com tema, formato (imagem/vídeo/texto), legenda sugerida e melhor horário para publicar cada um.',
  },
  {
    id: 'skill-legenda-venda',
    name: 'Legenda que vende',
    command:
      'Escrever uma legenda de rede social focada em conversão, com gancho nos primeiros 3 segundos, 3 bullets de benefício e call-to-action claro.',
  },
  {
    id: 'skill-ideias-carrossel',
    name: '5 ideias de carrossel',
    command:
      'Gerar 5 ideias de carrossel sobre o meu tema, cada uma com título chamativo e resumo do conteúdo de cada slide.',
  },
  {
    id: 'skill-briefing-3d',
    name: 'Briefing de cena 3D',
    command:
      'Escrever um briefing de cena 3D: objetos, materiais, iluminação, enquadramento de câmera e atmosfera.',
  },
  {
    id: 'skill-narracao-podcast',
    name: 'Narração para podcast',
    command:
      'Escrever uma abertura de podcast de 20 segundos com marcações de pausa, tom e ênfase para locução.',
  },
]

export const PRESET_STYLES: PresetStyle[] = [
  {
    id: 'style-minimalista',
    name: 'Minimalista',
    description:
      'Composição limpa, muito espaço em branco, poucos elementos, tipografia simples e cores neutras.',
    kind: 'visual',
  },
  {
    id: 'style-cinematografico',
    name: 'Cinematográfico',
    description:
      'Iluminação dramática, contraste alto, profundidade de campo curta, enquadramento de cinema e paleta fria ou dourada.',
    kind: 'visual',
  },
  {
    id: 'style-divertido',
    name: 'Divertido',
    description:
      'Cores vibrantes, formas arredondadas, energia alta, humor leve e linguagem descontraída.',
    kind: 'visual',
  },
  {
    id: 'style-corporativo',
    name: 'Corporativo',
    description:
      'Tom profissional e direto, evidência de dados e benefícios, sem gírias, foco em clareza e credibilidade.',
    kind: 'escrito',
  },
  {
    id: 'style-storytelling',
    name: 'Storytelling',
    description:
      'Narrativa com começo, meio e fim, personagem com desafio, transformação visível e lição final.',
    kind: 'escrito',
  },
  {
    id: 'style-tecnico',
    name: 'Técnico',
    description:
      'Precisão terminológica, estrutura em tópicos, sem floreio emocional, foco em especificações e passos reproduzíveis.',
    kind: 'escrito',
  },
]
