/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0053: expande a galeria de templates do Labs com 30 novos templates
 * distribuídos pelas categorias já existentes (criadas na 0052). Idempotente:
 * verifica por título antes de cada inserção e não altera o schema — em banco
 * vazio ou já populado, é no-op seguro.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    const newTemplates = [
      // --- LANÇAMENTO ---
      {
        title: 'Cápsula "Em Breve" para Stories',
        description: 'Sequência de 3 stories minimalistas anunciando que algo novo chega em breve.',
        prompt_template:
          'Sequência de 3 stories "em breve": fundo texturizado neutro, selo discreto de data, uma frase de expectativa por story e animação de partículas sutis.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'NOVO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=coming+soon+teaser&color=purple',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 305,
        likes_count: 72,
        featured_order: 80,
      },
      {
        title: 'Comparativo Antes do Novo vs. Versão Atual',
        description: 'Arte lado a lado mostrando o que muda na nova versão do produto.',
        prompt_template:
          'Arte comparativa de atualização: coluna "versão atual" e coluna "novo", três melhorias com ícones e data de chegada da atualização no rodapé.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'COMPARATIVO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=version+update+compare&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@productninja',
        views_count: 275,
        likes_count: 66,
        featured_order: 81,
      },
      {
        title: 'Série de Dicas Pré-Lançamento',
        description: 'Cinco posts educativos que aquecem a audiência para o lançamento.',
        prompt_template:
          'Série de 5 posts de aquecimento pré-lançamento: cada um ensina um conceito que o produto resolve, terminando com gancho "amanhã: parte X".',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'SÉRIE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=warup+series+content&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@launchlab',
        views_count: 240,
        likes_count: 58,
        featured_order: 82,
      },

      // --- PROVA SOCIAL ---
      {
        title: 'Marcas que Confiam (Logo Wall)',
        description: 'Faixa com logotipos de clientes/parceiros para credibilidade instantânea.',
        prompt_template:
          'Faixa de "marcas que confiam": logotipos em monocromático sobre fundo claro, espaçamento uniforme e legenda curta de credibilidade.',
        category: 'prova_social',
        media_type: 'imagem',
        badge: 'CREDIBILIDADE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=logo+wall+clients&color=gray',
        model_name: 'Magic Canvas Ultra',
        author_name: '@socialproof',
        views_count: 295,
        likes_count: 70,
        featured_order: 83,
      },
      {
        title: 'Contagem de Alunos Atendidos',
        description: 'Post com números consolidados da comunidade (alunos, países, horas de aula).',
        prompt_template:
          'Post de números da comunidade: três contadores grandes com ícones (alunos, países, horas de conteúdo) e uma frase de agradecimento sincero.',
        category: 'prova_social',
        media_type: 'geral',
        badge: 'MILESTONE',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=milestone+community+numbers&color=cyan',
        model_name: 'Flash Speed v2',
        author_name: '@communitybr',
        views_count: 260,
        likes_count: 63,
        featured_order: 84,
      },
      {
        title: 'Resposta a Crítica Construtiva',
        description: 'Formato transparente de responder feedback negativo com maturidade.',
        prompt_template:
          'Post de resposta a crítica: cita o feedback real, reconhece o ponto em duas linhas e explica o que vai mudar — sem defensividade.',
        category: 'prova_social',
        media_type: 'geral',
        badge: 'TRANSPARÊNCIA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=honest+feedback+reply&color=orange',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 225,
        likes_count: 54,
        featured_order: 85,
      },

      // --- PROMOÇÃO ---
      {
        title: 'Black Friday: Contagem de Ofertas',
        description: 'Calendário visual de ofertas por dia para campanhas de Black Friday.',
        prompt_template:
          'Calendário de ofertas da Black Friday: grade de 7 dias, um destaque por dia com categoria do produto e preço promocional, tema escuro com acentos amarelos.',
        category: 'promocao',
        media_type: 'imagem',
        badge: 'BLACK FRIDAY',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=black+friday+calendar&color=yellow',
        model_name: 'Magic Canvas Ultra',
        author_name: '@promoflash',
        views_count: 340,
        likes_count: 84,
        featured_order: 86,
      },
      {
        title: 'Frete Grátis Acima de X',
        description: 'Arte de gatilho de carrinho: valor mínimo destacado com barra de progresso.',
        prompt_template:
          'Arte de frete grátis: ícone de caminhão, barra de progresso mostrando quanto falta para o valor mínimo e CTA de continuar comprando.',
        category: 'promocao',
        media_type: 'imagem',
        badge: 'CARRINHO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=free+shipping+truck&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@storecreator',
        views_count: 295,
        likes_count: 71,
        featured_order: 87,
      },
      {
        title: 'Programa de Indicação com Prêmio',
        description: 'Post explicando a mecânica de indicação com recompensa para ambas as partes.',
        prompt_template:
          'Post de indicação: diagrama simples de "você indica → amigo ganha → você ganha", com os dois prêmios ilustrados e link/code no rodapé.',
        category: 'promocao',
        media_type: 'geral',
        badge: 'INDICAÇÃO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=referral+reward+program&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@growthhacker',
        views_count: 265,
        likes_count: 65,
        featured_order: 88,
      },

      // --- EDUCATIVO ---
      {
        title: 'Checklist Imprimível do Nicho',
        description: 'Arte de checklist prática que a audiência quer salvar e usar.',
        prompt_template:
          'Checklist vertical com 8 itens de ação prática do nicho, caixinhas de marcar, título forte e rodapé convidando a salvar o post.',
        category: 'educativo',
        media_type: 'imagem',
        badge: 'CHECKLIST',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=checklist+clipboard&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@educreator',
        views_count: 310,
        likes_count: 76,
        featured_order: 89,
      },
      {
        title: 'Quiz de Conhecimento em Carrossel',
        description: 'Carrossel de perguntas com resposta no card seguinte para gerar comentários.',
        prompt_template:
          'Carrossel de quiz com 5 perguntas do nicho: pergunta em card escuro, resposta explicada no card seguinte e CTA de comentar o placar.',
        category: 'educativo',
        media_type: 'geral',
        badge: 'QUIZ',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=quiz+question+cards&color=purple',
        model_name: 'Flash Speed v2',
        author_name: '@educreator',
        views_count: 280,
        likes_count: 68,
        featured_order: 90,
      },
      {
        title: 'Linha do Tempo do Aprendizado',
        description: 'Infográfico mostrando o caminho do iniciante ao avançado no seu tema.',
        prompt_template:
          'Linha do tempo de aprendizado: caminho curvo com 4 marcos (iniciante, básico, intermediário, avançado), um exemplo prático por marco.',
        category: 'educativo',
        media_type: 'imagem',
        badge: 'MAPA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=timeline+learning+path&color=cyan',
        model_name: 'Magic Canvas Ultra',
        author_name: '@educreator',
        views_count: 250,
        likes_count: 60,
        featured_order: 91,
      },

      // --- STORYTELLING ---
      {
        title: 'O Primeiro Cliente (História de Origem)',
        description: 'Narrativa do primeiro cliente/trabalho da carreira, com os erros reais.',
        prompt_template:
          'Post narrativo do primeiro cliente: contexto em 2 linhas, o erro que cometi, o que faria diferente hoje e a lição aplicável à audiência.',
        category: 'storytelling',
        media_type: 'geral',
        badge: 'ORIGEM',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=first+client+story&color=orange',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 300,
        likes_count: 74,
        featured_order: 92,
      },
      {
        title: 'Herói do Dia: Cliente em Destaque',
        description: 'Formato recorrente celebrando um cliente/membro da comunidade por vez.',
        prompt_template:
          'Post "herói do dia": retrato em destaque, mini-história do cliente em 3 linhas e convite para indicar o próximo destaque nos comentários.',
        category: 'storytelling',
        media_type: 'imagem',
        badge: 'RECORRENTE',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=community+member+spotlight&color=pink',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 270,
        likes_count: 66,
        featured_order: 93,
      },
      {
        title: 'Vídeo "Um Dia na Minha Rotina"',
        description: 'Vlog curto de rotina real com cortes por horário e lição no final.',
        prompt_template:
          'Roteiro de vlog de rotina em 45s: carimbos de horário nas transições, três momentos reais do dia e lição prática no encerramento.',
        category: 'storytelling',
        media_type: 'video',
        badge: 'VLOG',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=day+in+life+vlog&color=blue',
        model_name: 'Seedance 2.5 Draft',
        author_name: '@streamerbr',
        views_count: 245,
        likes_count: 59,
        featured_order: 94,
      },

      // --- EVENTO ---
      {
        title: 'Anúncio de Palestrante Confirmado',
        description: 'Card individual de palestrante com foto, título da talk e bio curta.',
        prompt_template:
          'Card de anúncio de palestrante: foto em círculo com borda temática, nome, título da palestra e três palavras de bio — em fundo com textura do evento.',
        category: 'evento',
        media_type: 'imagem',
        badge: 'PALESTRANTE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=speaker+announcement+card&color=red',
        model_name: 'Magic Canvas Ultra',
        author_name: '@eventpro',
        views_count: 285,
        likes_count: 69,
        featured_order: 95,
      },
      {
        title: 'Kit de Divulgação para Parceiros',
        description: 'Pacote de artes prontas para parceiros divulgarem o evento.',
        prompt_template:
          'Kit de divulgação para parceiros: 3 formatos (story quadrado banner) com espaço reservado para o logo do parceiro e mensagem padrão de convite.',
        category: 'evento',
        media_type: 'geral',
        badge: 'KIT',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=partner+promo+kit&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@eventpro',
        views_count: 255,
        likes_count: 61,
        featured_order: 96,
      },
      {
        title: 'Enquete "Qual Tema Você Quer na Agenda?"',
        description: 'Post interativo que envolve a audiência na construção da programação.',
        prompt_template:
          'Post de enquete sobre programação: quatro temas com ícones, instrução de votar comentando a letra e promessa de incluir o vencedor na agenda.',
        category: 'evento',
        media_type: 'geral',
        badge: 'ENQUETE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=poll+vote+audience&color=purple',
        model_name: 'Flash Speed v2',
        author_name: '@eventpro',
        views_count: 230,
        likes_count: 55,
        featured_order: 97,
      },

      // --- DESTAQUE ---
      {
        title: 'Vitrine Hero de Produto',
        description:
          'Arte de vitrine com produto centralizado, halo de luz e frase de posicionamento.',
        prompt_template:
          'Arte hero de produto: produto centralizado com halo de luz suave, sombra realista, frase de posicionamento em uma linha e logo discreto no topo.',
        category: 'destaque',
        media_type: 'imagem',
        badge: 'HERO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=hero+product+showcase&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@brandcraft',
        views_count: 320,
        likes_count: 78,
        featured_order: 98,
      },
      {
        title: 'Promo de Assinatura da Comunidade',
        description: 'Arte de assinatura recorrente listando benefícios reais da comunidade.',
        prompt_template:
          'Arte de promoção de assinatura da comunidade: 4 benefícios com ícones, preço mensal em destaque e aviso honesto de "cancele quando quiser".',
        category: 'destaque',
        media_type: 'imagem',
        badge: 'ASSINATURA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=subscription+membership&color=purple',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 285,
        likes_count: 70,
        featured_order: 99,
      },

      // --- FERRAMENTA ---
      {
        title: 'Roteiro de Reels em Lote',
        description: 'Estrutura para gravar 5 reels de uma vez em uma única sessão de gravação.',
        prompt_template:
          'Plano de gravação em lote de 5 reels: roteiro por vídeo com gancho, desenvolvimento e CTA, lista de roupagens/cenários e ordem de gravação otimizada.',
        category: 'ferramenta',
        media_type: 'geral',
        badge: 'BATCH',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=batch+recording+studio&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@streamerbr',
        views_count: 265,
        likes_count: 64,
        featured_order: 100,
      },
      {
        title: 'Calendário Editorial do Mês',
        description: 'Grid de conteúdo semanal com tema, formato e call por dia de postagem.',
        prompt_template:
          'Calendário editorial mensal: grid semanal com tema do dia, formato (reel, carrossel, texto) e chamada, com cores por pilar de conteúdo.',
        category: 'ferramenta',
        media_type: 'imagem',
        badge: 'PLANEJAMENTO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=content+calendar+planner&color=cyan',
        model_name: 'Magic Canvas Ultra',
        author_name: '@growthhacker',
        views_count: 240,
        likes_count: 58,
        featured_order: 101,
      },

      // --- INSPIRE-SE ---
      {
        title: 'Pôster Tipográfico de Frase Marcante',
        description: 'Frase de impacto como protagonista visual, com tipografia editorial.',
        prompt_template:
          'Pôster tipográfico com frase marcante: letra maiúscula condensada, hierarquia de três tamanhos e uma cor de destaque sobre fundo neutro.',
        category: 'inspire_se',
        media_type: 'imagem',
        badge: 'TIPOGRAFIA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=typography+poster+quote&color=black',
        model_name: 'Magic Canvas Ultra',
        author_name: '@alexis',
        views_count: 275,
        likes_count: 67,
        featured_order: 102,
      },
      {
        title: 'Cidade Chuvosa Cinematográfica',
        description: 'Cena urbana noturna com reflexos no asfalto molhado para backdrops.',
        prompt_template:
          'Cena cinematográfica de cidade chuvosa à noite: reflexos neon no asfalto, guarda-chuva iluminado e profundidade de campo curta.',
        category: 'inspire_se',
        media_type: 'video',
        badge: 'CINEMA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=rainy+city+night&color=cyan',
        model_name: 'Ctlabs Cinema 2',
        author_name: '@ambientart',
        views_count: 255,
        likes_count: 62,
        featured_order: 103,
      },

      // --- ANÚNCIOS ---
      {
        title: 'Anúncio de Retargeting Simples',
        description: 'Criativo direto para aquecer quem já visitou mas não comprou.',
        prompt_template:
          'Anúncio de retargeting: produto + pergunta "ainda pensando?", objeção mais comum respondida em uma linha e CTA de retomar a compra.',
        category: 'anuncios',
        media_type: 'imagem',
        badge: 'RETARGETING',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=retargeting+ad+creative&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@adsdaily',
        views_count: 250,
        likes_count: 60,
        featured_order: 104,
      },
      {
        title: 'Card de Prova para Campanha Paga',
        description: 'Depoimento curto formatado para anúncio, com resultado concreto.',
        prompt_template:
          'Card de anúncio com prova social: foto do cliente, resultado concreto em números grandes e selo de "cliente verificado" — legível em feed mobile.',
        category: 'anuncios',
        media_type: 'imagem',
        badge: 'PROVA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=verified+testimonial+ad&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@adsdaily',
        views_count: 235,
        likes_count: 56,
        featured_order: 105,
      },

      // --- LANÇAMENTO ---
      {
        title: 'Sala VIP Pré-Lançamento',
        description: 'Convite para grupo fechado de primeiros compradores com bônus exclusivo.',
        prompt_template:
          'Convite para sala VIP de pré-lançamento: fundo dourado elegante, lista do que só os membros recebem e CTA de entrar antes das vagas abrirem.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'VIP',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=vip+gold+invitation&color=yellow',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 220,
        likes_count: 52,
        featured_order: 106,
      },

      // --- PROVA SOCIAL ---
      {
        title: 'Mapa de Alcance por País',
        description: 'Arte mostrando os países onde sua audiência está, com contagem por região.',
        prompt_template:
          'Mapa estilizado com destaque nos países de origem da audiência, contagem por região ao lado e frase de "comunidade global" — sem inventar números.',
        category: 'prova_social',
        media_type: 'imagem',
        badge: 'GLOBAL',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=world+map+audience&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 215,
        likes_count: 50,
        featured_order: 107,
      },

      // --- PROMOÇÃO ---
      {
        title: 'Cupom de Reativação de Inativos',
        description: 'Mensagem de volta-para-cá com desconto honesto para quem sumiu.',
        prompt_template:
          'Post de reativação: "sentimos sua falta", o que mudou desde a última visita em 2 linhas e cupom exclusivo com prazo real de validade.',
        category: 'promocao',
        media_type: 'geral',
        badge: 'REATIVAÇÃO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=win+back+offer+email&color=pink',
        model_name: 'Flash Speed v2',
        author_name: '@promoflash',
        views_count: 205,
        likes_count: 48,
        featured_order: 108,
      },

      // --- EDUCATIVO ---
      {
        title: 'Comparativo de Ferramentas do Nicho',
        description: 'Tabela visual comparando 3 ferramentas com prós e contras honestos.',
        prompt_template:
          'Tabela comparativa de 3 ferramentas do nicho: linhas de critérios reais (preço, facilidade, suporte), marcação visual de pontos fortes e veredito sincero.',
        category: 'educativo',
        media_type: 'imagem',
        badge: 'COMPARATIVO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=comparison+table+review&color=gray',
        model_name: 'Magic Canvas Ultra',
        author_name: '@educreator',
        views_count: 195,
        likes_count: 46,
        featured_order: 109,
      },

      // --- STORYTELLING ---
      {
        title: 'Thread de Lições Aprendidas',
        description: 'Sequência conectável de posts com uma lição prática por post.',
        prompt_template:
          'Série de 4 posts de lições aprendidas: número do capítulo na capa, lição de uma frase, exemplo real de aplicação e gancho para o próximo post.',
        category: 'storytelling',
        media_type: 'geral',
        badge: 'SÉRIE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=lessons+learned+thread&color=purple',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 185,
        likes_count: 44,
        featured_order: 110,
      },

      // --- EVENTO ---
      {
        title: 'Certificado de Participação Digital',
        description: 'Arte de certificado para quem participou do evento, pronta para repostar.',
        prompt_template:
          'Certificado digital de participação: moldura formal, nome do participante em destaque, nome do evento, data e assinatura da organização.',
        category: 'evento',
        media_type: 'imagem',
        badge: 'CERTIFICADO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=certificate+participation&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@eventpro',
        views_count: 175,
        likes_count: 42,
        featured_order: 111,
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
        // Ignora erro individual de item e prossegue
      }
    }
  },
  (app) => {
    // Down: remove apenas os templates inseridos por esta migração
    try {
      const coll = app.findCollectionByNameOrId('labs_templates')
      if (!coll) return
      const titles = [
        'Cápsula "Em Breve" para Stories',
        'Comparativo Antes do Novo vs. Versão Atual',
        'Série de Dicas Pré-Lançamento',
        'Marcas que Confiam (Logo Wall)',
        'Contagem de Alunos Atendidos',
        'Resposta a Crítica Construtiva',
        'Black Friday: Contagem de Ofertas',
        'Frete Grátis Acima de X',
        'Programa de Indicação com Prêmio',
        'Checklist Imprimível do Nicho',
        'Quiz de Conhecimento em Carrossel',
        'Linha do Tempo do Aprendizado',
        'O Primeiro Cliente (História de Origem)',
        'Herói do Dia: Cliente em Destaque',
        'Vídeo "Um Dia na Minha Rotina"',
        'Anúncio de Palestrante Confirmado',
        'Kit de Divulgação para Parceiros',
        'Enquete "Qual Tema Você Quer na Agenda?"',
        'Vitrine Hero de Produto',
        'Promo de Assinatura da Comunidade',
        'Roteiro de Reels em Lote',
        'Calendário Editorial do Mês',
        'Pôster Tipográfico de Frase Marcante',
        'Cidade Chuvosa Cinematográfica',
        'Anúncio de Retargeting Simples',
        'Card de Prova para Campanha Paga',
        'Sala VIP Pré-Lançamento',
        'Mapa de Alcance por País',
        'Cupom de Reativação de Inativos',
        'Comparativo de Ferramentas do Nicho',
        'Thread de Lições Aprendidas',
        'Certificado de Participação Digital',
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
