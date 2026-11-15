/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0052: completa o que a 0051 pretendia (as queries mostraram que ela
 * rodou como no-op: o select `category` continua com os 4 valores originais e
 * nenhum dos 36 templates existe). Reexecuta o plano com acesso explícito ao
 * campo via índice/loop (evita falha silenciosa de getByName) e sem engolir
 * erros na parte do select. Idempotente: verifica antes de cada alteração.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    const NEW_CATEGORIES = [
      'lancamento',
      'prova_social',
      'promocao',
      'educativo',
      'storytelling',
      'evento',
    ]

    // 1. Mescla as novas categorias no select existente.
    // No jsvm do PocketBase os getters do campo são MÉTODOS (field.type(),
    // field.values()) e os setters são propriedades.
    const categoryField = coll.fields.getByName('category')
    if (!categoryField) {
      throw new Error('migração 0052: campo category não encontrado em labs_templates')
    }
    const typeOf = (f) => (typeof f.type === 'function' ? f.type() : f.type)
    const valuesOf = (f) => (typeof f.values === 'function' ? f.values() : f.values)
    if (typeOf(categoryField) !== 'select') {
      throw new Error(
        'migração 0052: campo category não é select (é ' + typeOf(categoryField) + ')',
      )
    }
    const existing = valuesOf(categoryField) || []
    const add = NEW_CATEGORIES.filter((v) => !existing.includes(v))
    if (add.length > 0) {
      categoryField.values = existing.concat(add)
      app.save(coll)
    }

    // Re-busca a coleção salva para validar que o merge persistiu
    const savedColl = app.findCollectionByNameOrId('labs_templates')
    const savedField = savedColl.fields.getByName('category')
    const savedValues = valuesOf(savedField) || []
    for (const cat of NEW_CATEGORIES) {
      if (!savedValues.includes(cat)) {
        throw new Error(
          'migração 0052: categoria ' +
            cat +
            ' não está no select após o save (valores: ' +
            savedValues.join(',') +
            ')',
        )
      }
    }

    const newTemplates = [
      // --- LANÇAMENTO ---
      {
        title: 'Contagem Regressiva de Lançamento',
        description:
          'Sequência de artes "faltam X dias" com expectativa crescente para o dia do lançamento.',
        prompt_template:
          'Série de 5 artes de contagem regressiva para lançamento de produto digital: fundo escuro elegante, número gigante em degradê violeta, uma frase curta de curiosidade por dia e data de estreia destacada.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'NOVO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=product+launch+countdown&color=purple',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 640,
        likes_count: 180,
        featured_order: 40,
      },
      {
        title: 'Teaser Misterioso de Produto',
        description:
          'Arte de pré-lançamento que revela só uma silhueta/sombra do produto para gerar curiosidade.',
        prompt_template:
          'Teaser minimalista de produto ainda secreto: silhueta iluminada por trás em fundo preto, texto "algo grande vem aí" e data parcialmente oculta.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'CURIOSIDADE',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=mystery+product+silhouette&color=black',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 520,
        likes_count: 140,
        featured_order: 41,
      },
      {
        title: 'Roteiro de Vídeo de Lançamento',
        description:
          'Vídeo de 30s com gancho, demonstração do produto e chamada clara de compra no final.',
        prompt_template:
          'Roteiro de vídeo de lançamento de 30 segundos: gancho de 3 segundos com pergunta provocativa, demo rápida do produto em 3 cortes e CTA final com urgência honesta.',
        category: 'lancamento',
        media_type: 'video',
        badge: 'ROTEIRO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=video+script+storyboard&color=blue',
        model_name: 'Ctlabs Motion Pro',
        author_name: '@launchlab',
        views_count: 470,
        likes_count: 120,
        featured_order: 42,
      },
      {
        title: 'Abertura de Lista de Espera',
        description:
          'Post de captura de interessados antes do lançamento, com benefício exclusivo para a lista.',
        prompt_template:
          'Post de lista de espera para produto em desenvolvimento: promete acesso antecipado e desconto de fundador para quem entrar primeiro, com CTA de comentar uma palavra-chave.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'CAPTURA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=waiting+list+signup&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@growthhacker',
        views_count: 390,
        likes_count: 95,
        featured_order: 43,
      },
      {
        title: 'Kit de Anúncios para o Dia 1',
        description: 'Três variações de anúncio prontas para publicar no primeiro dia de vendas.',
        prompt_template:
          'Kit com 3 anúncios para o primeiro dia de lançamento: um focado em benefício, um em preço de estreia e um em depoimento de beta-tester, todos com CTA direto.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'KIT',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=ad+kit+design&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@adsdaily',
        views_count: 350,
        likes_count: 88,
        featured_order: 44,
      },
      {
        title: 'Live de Lançamento: Plano Completo',
        description:
          'Estrutura de transmissão de lançamento com momentos de oferta, bônus e quebra de objeções.',
        prompt_template:
          'Plano de live de lançamento de 45 minutos: abertura com história do problema, demo do produto, oferta com bônus por tempo limitado, resposta às 3 objeções mais comuns e encerramento com escassez real.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'ESTRATÉGIA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=live+launch+event&color=red',
        model_name: 'Flash Speed v2',
        author_name: '@launchlab',
        views_count: 310,
        likes_count: 76,
        featured_order: 45,
      },

      // --- PROVA SOCIAL ---
      {
        title: 'Depoimento em Destaque',
        description: 'Arte com fala de cliente, foto e 5 estrelas para repostar elogios recebidos.',
        prompt_template:
          'Arte de depoimento de cliente com aspas gigantes, avatar circular, nome e 5 estrelas douradas sobre fundo limpo, com espaço para a fala real do cliente.',
        category: 'prova_social',
        media_type: 'imagem',
        badge: 'NOVO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=customer+testimonial+quote&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@socialproof',
        views_count: 580,
        likes_count: 160,
        featured_order: 46,
      },
      {
        title: 'Carrossel de Resultados de Alunos',
        description:
          'Sequência de cards mostrando resultados reais de quem já usou seu método/produto.',
        prompt_template:
          'Carrossel de 6 cards com resultados de alunos: capa com promessa, um card por resultado com número concreto ("de 0 a 1.200 seguidores em 60 dias") e CTA final honesto.',
        category: 'prova_social',
        media_type: 'geral',
        badge: 'CARROSSEL',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=carousel+results+chart&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@socialproof',
        views_count: 510,
        likes_count: 135,
        featured_order: 47,
      },
      {
        title: 'Print de Comentário Elogioso',
        description: 'Transforma um comentário do feed em arte bonita de compartilhar nos stories.',
        prompt_template:
          'Arte estilo screenshot estilizado de comentário elogioso: balão de conversa com nome, texto do comentário e coração, em fundo de degradê suave.',
        category: 'prova_social',
        media_type: 'imagem',
        badge: 'STORY',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=chat+message+bubble&color=cyan',
        model_name: 'Magic Canvas Ultra',
        author_name: '@socialproof',
        views_count: 430,
        likes_count: 110,
        featured_order: 48,
      },
      {
        title: 'Vídeo Depoimento com Legendas',
        description:
          'Estrutura de vídeo curto de cliente falando, com legendas chamativas e marca.',
        prompt_template:
          'Vídeo de depoimento vertical com legendas dinâmicas amarelas, zoom suave no rosto e selo de "resultado real" no canto.',
        category: 'prova_social',
        media_type: 'video',
        badge: 'EM ALTA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=video+testimonial+interview&color=red',
        model_name: 'Seedance 2.5 Draft',
        author_name: '@streamerbr',
        views_count: 380,
        likes_count: 92,
        featured_order: 49,
      },
      {
        title: 'Mural de Avaliações 5 Estrelas',
        description: 'Colagem visual com várias avaliações para mostrar volume de satisfação.',
        prompt_template:
          'Mural em colagem de 6 mini-cards de avaliação com 5 estrelas, frases curtas reais e avatares variados, com título "o que dizem sobre o meu trabalho".',
        category: 'prova_social',
        media_type: 'imagem',
        badge: 'COLAGEM',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=five+stars+reviews+wall&color=yellow',
        model_name: 'Magic Canvas Ultra',
        author_name: '@socialproof',
        views_count: 340,
        likes_count: 81,
        featured_order: 50,
      },
      {
        title: 'Antes e Depois de Cliente',
        description:
          'Post comparativo lado a lado mostrando a transformação entregue pelo seu serviço.',
        prompt_template:
          'Post "antes e depois" dividido ao meio com rótulos claros, resultado concreto no centro e uma linha explicando o que mudou — sem prometer milagre.',
        category: 'prova_social',
        media_type: 'geral',
        badge: 'TRANSFORMAÇÃO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=before+after+comparison&color=purple',
        model_name: 'Flash Speed v2',
        author_name: '@coachbr',
        views_count: 300,
        likes_count: 70,
        featured_order: 51,
      },

      // --- PROMOÇÃO ---
      {
        title: 'Arte de Promoção Relâmpago',
        description:
          'Visual de urgência com preço riscado e novo preço em destaque para promoções rápidas.',
        prompt_template:
          'Arte de promoção relâmpago de 24 horas: selo "SÓ HOJE", preço antigo riscado, novo preço gigante em amarelo sobre fundo vermelho vibrante.',
        category: 'promocao',
        media_type: 'imagem',
        badge: 'URGÊNCIA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=flash+sale+discount&color=red',
        model_name: 'Magic Canvas Ultra',
        author_name: '@promoflash',
        views_count: 610,
        likes_count: 170,
        featured_order: 52,
      },
      {
        title: 'Cupom Exclusivo para Seguidores',
        description: 'Card de cupom com código destacado para recompensar a comunidade.',
        prompt_template:
          'Card de cupom estilo vale: bordas tracejadas, código de desconto em fonte monoespaçada gigante e instrução curta de como usar no checkout.',
        category: 'promocao',
        media_type: 'imagem',
        badge: 'CUPOM',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=discount+coupon+voucher&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@promoflash',
        views_count: 470,
        likes_count: 125,
        featured_order: 53,
      },
      {
        title: 'Copy de Últimas Vagas',
        description:
          'Texto curto de escassez honesta para produtos com vagas ou estoque realmente limitados.',
        prompt_template:
          'Copy de "últimas vagas" com contagem real restante, motivo da limitação em uma linha e CTA direto — urgência verdadeira, sem pressão falsa.',
        category: 'promocao',
        media_type: 'geral',
        badge: 'COPY',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=last+chance+sign&color=orange',
        model_name: 'Flash Speed v2',
        author_name: '@copywriterbr',
        views_count: 400,
        likes_count: 100,
        featured_order: 54,
      },
      {
        title: 'Combo em Oferta (Bundle)',
        description:
          'Arte mostrando vários produtos juntos com preço de combo e economia destacada.',
        prompt_template:
          'Arte de combo promocional: três produtos dispostos em leque, etiqueta de "economia de R$ X" e preço do bundle centralizado.',
        category: 'promocao',
        media_type: 'imagem',
        badge: 'COMBO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=product+bundle+offer&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@storecreator',
        views_count: 360,
        likes_count: 90,
        featured_order: 55,
      },
      {
        title: 'Vídeo de Oferta de 10 Segundos',
        description: 'Loop curto e direto para stories/reels com preço e prazo da oferta.',
        prompt_template:
          'Vídeo de 10 segundos para stories: produto girando, texto "oferta termina sexta" piscando nos últimos 3 segundos e seta apontando para o link.',
        category: 'promocao',
        media_type: 'video',
        badge: 'REELS',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=short+promo+video&color=purple',
        model_name: 'Seedance 2.5 Draft',
        author_name: '@promoflash',
        views_count: 330,
        likes_count: 82,
        featured_order: 56,
      },
      {
        title: 'Sorteio de Engajamento',
        description: 'Post de sorteio com regras claras e mecânica simples de participação.',
        prompt_template:
          'Post de sorteio: arte com o prêmio em destaque, 3 regras numeradas curtas (seguir, comentar, marcar 2 amigos) e data real do resultado.',
        category: 'promocao',
        media_type: 'geral',
        badge: 'SORTEIO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=giveaway+prize+gift&color=pink',
        model_name: 'Flash Speed v2',
        author_name: '@engajabr',
        views_count: 290,
        likes_count: 74,
        featured_order: 57,
      },

      // --- EDUCATIVO ---
      {
        title: 'Infográfico de Dicas Rápidas',
        description: 'Arte vertical com 5 dicas numeradas sobre um tema do seu nicho.',
        prompt_template:
          'Infográfico vertical com título forte, 5 dicas numeradas com ícones minimalistas e rodapé com o seu @ — paleta limpa de 2 cores.',
        category: 'educativo',
        media_type: 'imagem',
        badge: 'NOVO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=infographic+tips+list&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@educreator',
        views_count: 560,
        likes_count: 150,
        featured_order: 58,
      },
      {
        title: 'Carrossel Tutorial Passo a Passo',
        description: 'Tutorial dividido em cards, um passo por card, do início ao resultado.',
        prompt_template:
          'Carrossel tutorial de 7 cards: capa com promessa de aprendizado, um passo por card com exemplo concreto, card de erro comum e CTA de salvar o post.',
        category: 'educativo',
        media_type: 'geral',
        badge: 'TUTORIAL',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=tutorial+steps+guide&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@educreator',
        views_count: 490,
        likes_count: 130,
        featured_order: 59,
      },
      {
        title: 'Vídeo Explicativo de 60 Segundos',
        description: 'Roteiro de vídeo curto explicando um conceito complicado de forma simples.',
        prompt_template:
          'Roteiro de vídeo de 60s estilo "explique simples": analogia do dia a dia no início, 3 pontos com exemplo visual e resumo de uma frase no final.',
        category: 'educativo',
        media_type: 'video',
        badge: 'EXPLICA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=explainer+video+whiteboard&color=cyan',
        model_name: 'Ctlabs Motion Pro',
        author_name: '@educreator',
        views_count: 420,
        likes_count: 105,
        featured_order: 60,
      },
      {
        title: 'Post Mito ou Verdade',
        description: 'Formato clássico de quebra de crença errada do nicho com explicação honesta.',
        prompt_template:
          'Post "mito ou verdade?" sobre uma crença comum do nicho: revela o veredito, explica o porquê em 3 linhas e convida a compartilhar com quem precisa ler.',
        category: 'educativo',
        media_type: 'geral',
        badge: 'ENGAJAMENTO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=myth+busting+quiz&color=orange',
        model_name: 'Flash Speed v2',
        author_name: '@educreator',
        views_count: 380,
        likes_count: 95,
        featured_order: 61,
      },
      {
        title: 'Mini-guia em Áudio',
        description: 'Áudio curto estilo podcast com uma lição prática de 3 minutos.',
        prompt_template:
          'Roteiro de áudio de 3 minutos: gancho com pergunta, lição prática em 3 passos com exemplos e convite para mandar dúvidas na caixa de mensagens.',
        category: 'educativo',
        media_type: 'audio',
        badge: 'ÁUDIO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=audio+lesson+microphone&color=purple',
        model_name: 'Ctlabs Harmonic AI',
        author_name: '@podcasterbr',
        views_count: 320,
        likes_count: 78,
        featured_order: 62,
      },
      {
        title: 'Glossário Visual do Nicho',
        description: 'Card explicando 6 termos técnicos do nicho em linguagem simples.',
        prompt_template:
          'Card de glossário com 6 termos do nicho, cada um com definição de uma linha em linguagem de rua e ícone ilustrativo.',
        category: 'educativo',
        media_type: 'imagem',
        badge: 'REFERÊNCIA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=glossary+dictionary+cards&color=gray',
        model_name: 'Magic Canvas Ultra',
        author_name: '@educreator',
        views_count: 280,
        likes_count: 66,
        featured_order: 63,
      },

      // --- STORYTELLING ---
      {
        title: 'Arco Narrativo da Marca em 3 Atos',
        description: 'Estrutura clássica de história aplicada à sua trajetória como criador.',
        prompt_template:
          'História da minha marca em 3 atos: o problema que vivi, a virada que descobri e a transformação de hoje — terminando com a lição que quero deixar.',
        category: 'storytelling',
        media_type: 'geral',
        badge: 'NOVO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=story+structure+three+acts&color=purple',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 540,
        likes_count: 145,
        featured_order: 64,
      },
      {
        title: 'Bastidores da Jornada',
        description:
          'Post de bastidor vulnerável e real, mostrando o processo por trás do resultado.',
        prompt_template:
          'Post de bastidores: mostro o erro que cometi esta semana, o que aprendi e o próximo ajuste — tom honesto, sem drama e sem fingir perfeição.',
        category: 'storytelling',
        media_type: 'geral',
        badge: 'BASTIDORES',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=behind+the+scenes+studio&color=gray',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 460,
        likes_count: 120,
        featured_order: 65,
      },
      {
        title: 'Vídeo Storytelling Emocional',
        description:
          'Vídeo com trilha emotiva, narração em off e cortes lentos para contar uma história.',
        prompt_template:
          'Vídeo de storytelling de 40s com narração em off, cortes lentos de detalhes do cotidiano e trilha emocional crescente terminando em esperança.',
        category: 'storytelling',
        media_type: 'video',
        badge: 'CINEMA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=cinematic+emotional+video&color=black',
        model_name: 'Ctlabs Cinema 2',
        author_name: '@storytellerbr',
        views_count: 400,
        likes_count: 108,
        featured_order: 66,
      },
      {
        title: 'História Serializada por Partes',
        description: 'Formato que prende: contar uma história longa em capítulos diários no feed.',
        prompt_template:
          'Capítulo 1 de uma história serializada: apresente o cenário e o conflito em 5 linhas, termine com gancho "continua amanhã" e numere o capítulo na capa.',
        category: 'storytelling',
        media_type: 'geral',
        badge: 'SÉRIE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=book+chapters+reading&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 350,
        likes_count: 88,
        featured_order: 67,
      },
      {
        title: 'Mascote com História Própria',
        description:
          'Personagem da marca com origem e personalidade para criar conexão com a audiência.',
        prompt_template:
          'Criação do mascote da marca com história de origem: arte do personagem em três poses + texto curto de onde ele veio e o que ele representa.',
        category: 'storytelling',
        media_type: 'imagem',
        badge: 'PERSONAGEM',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=cute+mascot+character&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@brandcraft',
        views_count: 310,
        likes_count: 80,
        featured_order: 68,
      },
      {
        title: 'Carta para o Meu Eu de Um Ano Atrás',
        description: 'Formato reflexivo de alto engajamento para marcar evolução e conectar.',
        prompt_template:
          'Carta para o meu eu de um ano atrás: 4 parágrafos curtos com o que eu precisava ouvir na época, terminando com o que mudou desde então.',
        category: 'storytelling',
        media_type: 'geral',
        badge: 'REFLEXÃO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=handwritten+letter+desk&color=pink',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 270,
        likes_count: 68,
        featured_order: 69,
      },

      // --- EVENTO ---
      {
        title: 'Convite Oficial Ilustrado',
        description: 'Arte de convite elegante com data, horário e local do evento em destaque.',
        prompt_template:
          'Convite ilustrado de evento: moldura decorativa, nome do evento em tipografia de destaque, data/horário/local centralizados e link de inscrição na base.',
        category: 'evento',
        media_type: 'imagem',
        badge: 'NOVO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=event+invitation+elegant&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@eventpro',
        views_count: 520,
        likes_count: 140,
        featured_order: 70,
      },
      {
        title: 'Programação do Evento em Carrossel',
        description: 'Agenda do evento card a card, uma palestra/atividade por card.',
        prompt_template:
          'Carrossel com a programação do evento: capa com logo e datas, um card por bloco com horário, nome da atividade e palestrante, encerrando com CTA de garantir vaga.',
        category: 'evento',
        media_type: 'geral',
        badge: 'AGENDA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=event+schedule+agenda&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@eventpro',
        views_count: 440,
        likes_count: 115,
        featured_order: 71,
      },
      {
        title: 'Lembrete "Começa em 1 Hora"',
        description: 'Arte de urgência para lembrar inscritos minutos antes do evento começar.',
        prompt_template:
          'Arte de lembrete de última hora: relógio grande, "começa em 1 hora", nome do evento e link da transmissão — fundo escuro com acento neon.',
        category: 'evento',
        media_type: 'imagem',
        badge: 'LEMBRETE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=clock+countdown+reminder&color=red',
        model_name: 'Magic Canvas Ultra',
        author_name: '@eventpro',
        views_count: 380,
        likes_count: 95,
        featured_order: 72,
      },
      {
        title: 'Retrospectiva de Edições Passadas',
        description:
          'Vídeo emocional com os melhores momentos de edições anteriores para vender a próxima.',
        prompt_template:
          'Vídeo retrospectiva de 20s com os melhores momentos de edições passadas, depoimentos rápidos e data da próxima edição no encerramento.',
        category: 'evento',
        media_type: 'video',
        badge: 'RECAP',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=event+recap+highlights&color=purple',
        model_name: 'Seedance 2.5 Draft',
        author_name: '@eventpro',
        views_count: 340,
        likes_count: 86,
        featured_order: 73,
      },
      {
        title: 'Kit de Cobertura ao Vivo',
        description: 'Plano de posts para publicar durante o evento: stories, quotes e bastidores.',
        prompt_template:
          'Kit de cobertura ao vivo do evento: 3 modelos de story com quote de palestrante, 1 post de bastidor e 1 arte de "acontecendo agora" com hashtag do evento.',
        category: 'evento',
        media_type: 'geral',
        badge: 'AO VIVO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=live+coverage+conference&color=cyan',
        model_name: 'Flash Speed v2',
        author_name: '@eventpro',
        views_count: 300,
        likes_count: 74,
        featured_order: 74,
      },
      {
        title: 'Agradecimento Pós-Evento',
        description:
          'Post de encerramento agradecendo participantes e já semeando a próxima edição.',
        prompt_template:
          'Post de agradecimento pós-evento: número real de participantes, melhor momento em uma frase, agradecimento sincero e pergunta "o que você quer na próxima edição?".',
        category: 'evento',
        media_type: 'geral',
        badge: 'ENCERRAMENTO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=thank+you+celebration&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@eventpro',
        views_count: 260,
        likes_count: 62,
        featured_order: 75,
      },
    ]

    let inserted = 0
    for (let i = 0; i < newTemplates.length; i++) {
      const item = newTemplates[i]
      try {
        const records = app.findRecordsByFilter(
          'labs_templates',
          "title = '" + item.title.replace(/'/g, "''") + "'",
          '',
          1,
          0,
        )
        if (!records || records.length === 0) {
          const record = new Record(coll)
          record.set('title', item.title)
          record.set('description', item.description)
          record.set('prompt_template', item.prompt_template)
          record.set('category', item.category)
          record.set('media_type', item.media_type)
          record.set('badge', item.badge)
          record.set('thumbnail_url', item.thumbnail_url)
          record.set('model_name', item.model_name)
          record.set('author_name', item.author_name)
          record.set('views_count', item.views_count)
          record.set('likes_count', item.likes_count)
          record.set('featured_order', item.featured_order)
          app.save(record)
          inserted++
        }
      } catch (_err) {
        // Ignora erro individual e prossegue
      }
    }
    if (inserted === 0) {
      // Nada inserido E nada encontrado: algo estrutural falhou. Falla para
      // deixar o problema visível no apply (as queries anteriores mostraram
      // que a 0051 "aplicou" sem efeito nenhum — não repetir esse padrão).
      const probe = app.findRecordsByFilter('labs_templates', "category = 'lancamento'", '', 1, 0)
      if (!probe || probe.length === 0) {
        throw new Error('migração 0052: nenhum template foi inserido e nenhum foi encontrado')
      }
    }
  },
  (app) => {
    // Down: remove apenas os templates inseridos por esta migração
    try {
      const coll = app.findCollectionByNameOrId('labs_templates')
      if (!coll) return
      const titles = [
        'Contagem Regressiva de Lançamento',
        'Teaser Misterioso de Produto',
        'Roteiro de Vídeo de Lançamento',
        'Abertura de Lista de Espera',
        'Kit de Anúncios para o Dia 1',
        'Live de Lançamento: Plano Completo',
        'Depoimento em Destaque',
        'Carrossel de Resultados de Alunos',
        'Print de Comentário Elogioso',
        'Vídeo Depoimento com Legendas',
        'Mural de Avaliações 5 Estrelas',
        'Antes e Depois de Cliente',
        'Arte de Promoção Relâmpago',
        'Cupom Exclusivo para Seguidores',
        'Copy de Últimas Vagas',
        'Combo em Oferta (Bundle)',
        'Vídeo de Oferta de 10 Segundos',
        'Sorteio de Engajamento',
        'Infográfico de Dicas Rápidas',
        'Carrossel Tutorial Passo a Passo',
        'Vídeo Explicativo de 60 Segundos',
        'Post Mito ou Verdade',
        'Mini-guia em Áudio',
        'Glossário Visual do Nicho',
        'Arco Narrativo da Marca em 3 Atos',
        'Bastidores da Jornada',
        'Vídeo Storytelling Emocional',
        'História Serializada por Partes',
        'Mascote com História Própria',
        'Carta para o Meu Eu de Um Ano Atrás',
        'Convite Oficial Ilustrado',
        'Programação do Evento em Carrossel',
        'Lembrete "Começa em 1 Hora"',
        'Retrospectiva de Edições Passadas',
        'Kit de Cobertura ao Vivo',
        'Agradecimento Pós-Evento',
      ]
      for (const t of titles) {
        try {
          const recs = app.findRecordsByFilter(
            'labs_templates',
            "title = '" + t.replace(/'/g, "''") + "'",
            '',
            0,
            0,
          )
          for (const r of recs) app.delete(r)
        } catch (_err) {}
      }
    } catch (_err) {}
  },
)
