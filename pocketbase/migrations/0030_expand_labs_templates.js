/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0030: Adiciona 24 novos templates da comunidade no Labs AI Media Studio,
 * cobrindo as abas Vídeo, Imagem, Áudio, 3D e HTML/Geral.
 * Idempotente: verifica pelo título do template antes de inserir.
 */
migrate((app) => {
  const coll = app.findCollectionByNameOrId('labs_templates')
  if (!coll) return

  const newTemplates = [
    // --- VÍDEO (Novos) ---
    {
      title: 'Vinheta de Abertura para Live',
      description:
        'Intro energética com transições rápidas de luz, contagem regressiva e efeitos de glitch neon.',
      prompt_template:
        'Vinheta animada de abertura para transmissão ao vivo com contagem de 5 a 1, feixes de luz magenta e logotipo central pulsante.',
      category: 'anuncios',
      media_type: 'video',
      badge: 'POPULAR',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=live+stream+intro&color=purple',
      model_name: 'Ctlabs Motion Pro',
      author_name: '@livecreator',
      views_count: 1420,
      likes_count: 480,
      featured_order: 10,
    },
    {
      title: 'Clipe de Melhores Momentos (Shorts)',
      description:
        'Estrutura vertical 9:16 com legendas automáticas chamativas e zoom dinâmico nos pontos altos.',
      prompt_template:
        'Cortes dinâmicos de melhores momentos em vídeo vertical 9:16 com zoom rápido, emojis sincronizados e ritmo acelerado.',
      category: 'inspire_se',
      media_type: 'video',
      badge: 'EM ALTA',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=gaming+highlights&color=red',
      model_name: 'Seedance 2.5 Draft',
      author_name: '@streamerbr',
      views_count: 2890,
      likes_count: 730,
      featured_order: 11,
    },
    {
      title: 'Teaser Cinematográfico de Evento',
      description:
        'Trailer épico de 15 segundos para divulgação de workshops, conferências ou torneios.',
      prompt_template:
        'Teaser cinematográfico de evento presencial e online com fumaça atmosférica, tipografia monumental e trilha crescente.',
      category: 'anuncios',
      media_type: 'video',
      badge: 'NOVO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=concert+teaser&color=orange',
      model_name: 'Ctlabs Cinema 2',
      author_name: '@eventpro',
      views_count: 980,
      likes_count: 310,
      featured_order: 12,
    },
    {
      title: 'Loop de Fundo para Transmissão',
      description:
        'Background infinito relaxante com estética de quarto gamer com vista noturna de metrópole.',
      prompt_template:
        'Animação fluida e contínua de janela panorâmica com chuva suave, luz de LED azul no fundo e plantas decorativas.',
      category: 'ferramenta',
      media_type: 'video',
      badge: 'RECOMENDADO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=lofi+room+loop&color=blue',
      model_name: 'Ctlabs Motion Pro',
      author_name: '@ambientart',
      views_count: 3150,
      likes_count: 890,
      featured_order: 13,
    },

    // --- IMAGEM (Novos) ---
    {
      title: 'Thumbnail Magnética de Stream',
      description:
        'Capa chamativa de alta conversão com alto contraste, destaque de expressão facial e tipografia impactante.',
      prompt_template:
        'Thumbnail para YouTube e Kick de alta energia, fundo escuro com raio elétrico azul e espaço lateral para título em amarelo.',
      category: 'anuncios',
      media_type: 'imagem',
      badge: 'HOT',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=youtube+thumbnail&color=yellow',
      model_name: 'Magic Canvas Ultra',
      author_name: '@designstudio',
      views_count: 4210,
      likes_count: 1120,
      featured_order: 14,
    },
    {
      title: 'Banner de Comunidade & Grupo',
      description:
        'Arte panorâmica estilizada para o topo de comunidades no Ctlabs, alinhada com identidades gamers e tech.',
      prompt_template:
        'Banner horizontal ultra-wide para comunidade online com gradiente escuro minimalista, ilustrações geométricas e textura fosca.',
      category: 'ferramenta',
      media_type: 'imagem',
      badge: 'NOVO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=abstract+banner+header&color=cyan',
      model_name: 'Ctlabs Canvas Art',
      author_name: '@communitylead',
      views_count: 1650,
      likes_count: 420,
      featured_order: 15,
    },
    {
      title: 'Identidade Visual de Canal',
      description:
        'Kit de avatars conceituais e emblemas com traço futurista para criadores de conteúdo.',
      prompt_template:
        'Logo-emblema de mascote robô estilizado em arte vetorial moderna com sombreamento cel-shading em verde e preto.',
      category: 'inspire_se',
      media_type: 'imagem',
      badge: 'STAFF PICK',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=esports+mascot+logo&color=green',
      model_name: 'Ctlabs Canvas Art',
      author_name: '@brandcraft',
      views_count: 2340,
      likes_count: 670,
      featured_order: 16,
    },
    {
      title: 'Card Promocional de Assinatura',
      description:
        'Post visual destacando benefícios do plano de criador com selo VIP e cores douradas.',
      prompt_template:
        'Arte de anúncio premium com cartão holográfico de assinatura VIP, brilho dourado e lista estilizada de benefícios.',
      category: 'anuncios',
      media_type: 'imagem',
      badge: 'CONVERSÃO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=vip+membership+card&color=orange',
      model_name: 'Magic Canvas Ultra',
      author_name: '@monetizapro',
      views_count: 1890,
      likes_count: 510,
      featured_order: 17,
    },
    {
      title: 'Mockup de Merch e Produto Digital',
      description:
        'Apresentação realista de moletom, caneca ou e-book em cenário moderno de estúdio.',
      prompt_template:
        'Mockup fotorrealista de moletom preto streetwear com estampa minimalista sobre mesa de carvalho e iluminação suave.',
      category: 'ferramenta',
      media_type: 'imagem',
      badge: 'NOVO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=streetwear+hoodie+mockup&color=black',
      model_name: 'Ctlabs Canvas Art',
      author_name: '@storecreator',
      views_count: 1340,
      likes_count: 390,
      featured_order: 18,
    },

    // --- ÁUDIO (Novos) ---
    {
      title: 'Jingle Sonoro para Assinantes VIP',
      description:
        'Alerta de notificação sonoro com chime cristalino e sintetizador acolhedor para novos apoiadores.',
      prompt_template:
        'Alerta sonoro de 4 segundos com chime brilhante, sintetizador cósmico alegre e resolução harmônica satisfatória.',
      category: 'ferramenta',
      media_type: 'audio',
      badge: 'ÁUDIO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=sound+synthesizer&color=cyan',
      model_name: 'Ctlabs Harmonic AI',
      author_name: '@sounddesigner',
      views_count: 1780,
      likes_count: 450,
      featured_order: 19,
    },
    {
      title: 'Abertura de Podcast & Talkshow',
      description:
        'Trilha envolvente com linha de baixo encorpada, bateria acústica e guitarra funk suave.',
      prompt_template:
        'Música tema de abertura de podcast de 15 segundos com groove de baixo rítmico, chimbal rápido e acordes quentes de teclado elétrico.',
      category: 'inspire_se',
      media_type: 'audio',
      badge: 'EM ALTA',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=podcast+studio+microphone&color=red',
      model_name: 'Ctlabs Harmonic AI',
      author_name: '@podcasterbr',
      views_count: 2200,
      likes_count: 590,
      featured_order: 20,
    },
    {
      title: 'Fundo Sonoro para Foco e Coding',
      description:
        'Paisagem sonora ambiente profunda com drones suaves e frequências binaurais para produtividade.',
      prompt_template:
        'Música ambiente contínua com texturas atmosféricas etéreas, frequências de 432Hz e pads lentos para concentração.',
      category: 'ferramenta',
      media_type: 'audio',
      badge: 'NOVO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=ambient+music+visualizer&color=blue',
      model_name: 'Ctlabs Harmonic AI',
      author_name: '@focustunes',
      views_count: 1940,
      likes_count: 512,
      featured_order: 21,
    },
    {
      title: 'Efeitos Especiais de Transição (SFX)',
      description:
        'Pacote com 5 whooshes, risers e impactos de transição para edição de vídeos curtos.',
      prompt_template:
        'Sons de transição rápida de áudio tipo whoosh limpo com decaimento suave de eco e impacto subgrave controlado.',
      category: 'ferramenta',
      media_type: 'audio',
      badge: 'UTILIDADE',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=audio+equalizer&color=purple',
      model_name: 'Ctlabs Harmonic AI',
      author_name: '@sfxmaster',
      views_count: 1590,
      likes_count: 380,
      featured_order: 22,
    },

    // --- 3D (Novos) ---
    {
      title: 'Troféu Virtual de Gamificação 3D',
      description:
        'Objeto tridimensional de recompensa para membros mais ativos da comunidade com acabamento em ouro e cristal.',
      prompt_template:
        'Modelo 3D de troféu poligonal com asa geométrica, pedestal de obsidiana e núcleo de cristal iluminado por dentro.',
      category: 'ferramenta',
      media_type: '3d',
      badge: '3D ULTRA',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=crystal+trophy+3d&color=yellow',
      model_name: 'Ctlabs Voxel Engine',
      author_name: '@voxelcraft',
      views_count: 2100,
      likes_count: 640,
      featured_order: 23,
    },
    {
      title: 'Emblema Holográfico de Membro VIP',
      description:
        'Moeda ou medalhão 3D giratório com símbolo personalizado da sua marca ou comunidade.',
      prompt_template:
        'Moeda tridimensional chanfrada com relevo futurista brilhante, material metálico escovado e rotação lenta sobre fundo preto.',
      category: 'inspire_se',
      media_type: '3d',
      badge: 'NOVO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=gold+coin+render&color=orange',
      model_name: 'Ctlabs 3D Matrix',
      author_name: '@3dexpert',
      views_count: 1450,
      likes_count: 430,
      featured_order: 24,
    },
    {
      title: 'Cenário Isométrico de Sala Gamer 3D',
      description:
        'Diorama isométrico detalhado com mesa, monitores curvos, cadeira ergonômica e iluminação RGB customizável.',
      prompt_template:
        'Cena isométrica 3D estilo low-poly refinado de setup gamer moderno com iluminação roxa e teal e detalhes em miniatura.',
      category: 'inspire_se',
      media_type: '3d',
      badge: 'DESTAQUE',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=isometric+gaming+room&color=purple',
      model_name: 'Ctlabs Voxel Engine',
      author_name: '@isomaker',
      views_count: 3400,
      likes_count: 980,
      featured_order: 25,
    },
    {
      title: 'Asset de Veículo Futurista 3D',
      description:
        'Nave de exploração urbana com superfícies aerodinâmicas e propulsores luminescentes.',
      prompt_template:
        'Modelo tridimensional de drone de transporte futurista com fibra de carbono fosca, luzes de navegação azuis e trem de pouso.',
      category: 'inspire_se',
      media_type: '3d',
      badge: 'HOT',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=sci-fi+drone+concept&color=cyan',
      model_name: 'Ctlabs 3D Matrix',
      author_name: '@mechbuilder',
      views_count: 1670,
      likes_count: 490,
      featured_order: 26,
    },

    // --- HTML / INTERATIVO (Novos) ---
    {
      title: 'Widget Interativo de Enquete Gamificada',
      description:
        'Card HTML/Tailwind com animação fluida de votação em tempo real e confetes no resultado.',
      prompt_template:
        'Componente de votação interativa com porcentagens animadas, feedback tátil em clique e microinterações modernas.',
      category: 'ferramenta',
      media_type: 'html',
      badge: 'CÓDIGO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=interactive+poll+widget&color=green',
      model_name: 'Ctlabs Web Magic',
      author_name: '@frontendninja',
      views_count: 2450,
      likes_count: 610,
      featured_order: 27,
    },
    {
      title: 'Página de Bio com Links Dinâmicos',
      description:
        'Layout clean responsivo tipo Linktree com botões interativos para redes, lives e produtos.',
      prompt_template:
        'Página de múltiplos links moderna com tema escuro, cartões translúcidos glassmorphism e integração de avatar animado.',
      category: 'inspire_se',
      media_type: 'html',
      badge: 'POPULAR',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=mobile+linktree+layout&color=blue',
      model_name: 'Ctlabs Web Magic',
      author_name: '@devpro',
      views_count: 3100,
      likes_count: 820,
      featured_order: 28,
    },
    {
      title: 'Countdown Dinâmico para Drops de Conteúdo',
      description:
        'Contador regressivo estilizado com efeito de flip clock e disparador de alertas automáticos.',
      prompt_template:
        'Widget HTML de contagem regressiva com dígitos neon em estilo flip clock e mensagem de desbloqueio ao término.',
      category: 'anuncios',
      media_type: 'html',
      badge: 'NOVO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=countdown+timer+neon&color=red',
      model_name: 'Ctlabs Web Magic',
      author_name: '@coderbr',
      views_count: 1280,
      likes_count: 340,
      featured_order: 29,
    },

    // --- GERAL / ESTRATÉGIA SOCIAL (Novos) ---
    {
      title: 'Roteiro de Live Interativa de 60 Minutos',
      description:
        'Estrutura passo a passo com quebra de blocos, ganchos de retenção e momentos para doações/inscrições.',
      prompt_template:
        'Roteiro estruturado para transmissão ao vivo de 1 hora dividida em 4 blocos: aquecimento, desafio principal, interação com o chat e encerramento com metas.',
      category: 'ferramenta',
      media_type: 'geral',
      badge: 'ESTRATÉGIA',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=scriptwriting+notes&color=gray',
      model_name: 'Flash Speed v2',
      author_name: '@contentcoach',
      views_count: 1980,
      likes_count: 530,
      featured_order: 30,
    },
    {
      title: 'Campanha de Lançamento de Comunidade Paga',
      description:
        'Plano completo de posts de contagem regressiva, benefícios exclusivos e disparos para primeiros 100 inscritos.',
      prompt_template:
        'Cronograma de 7 dias para abertura de vagas em comunidade VIP com mensagens de escassez, prova social e chamadas para ação claras.',
      category: 'anuncios',
      media_type: 'geral',
      badge: 'MONETIZAÇÃO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=marketing+strategy+plan&color=orange',
      model_name: 'Flash Speed v2',
      author_name: '@growthhacker',
      views_count: 2750,
      likes_count: 760,
      featured_order: 31,
    },
    {
      title: 'Calendário Editorial Semanal para Criadores',
      description:
        'Tabela de conteúdo com mix equilibrado de enquetes, vídeos curtos, posts exclusivos e bastidores.',
      prompt_template:
        'Cronograma semanal de publicações com sugestões de formatos, horários ideais e gatilhos de engajamento diário.',
      category: 'ferramenta',
      media_type: 'geral',
      badge: 'ORGANIZAÇÃO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=weekly+planner+calendar&color=blue',
      model_name: 'Flash Speed v2',
      author_name: '@productivitypro',
      views_count: 3200,
      likes_count: 890,
      featured_order: 32,
    },
    {
      title: 'Copy de Oferta para Post Exclusivo Pago',
      description:
        'Texto promocional persuasivo para despertar curiosidade sobre conteúdos bloqueados no feed.',
      prompt_template:
        'Texto de prévia com gancho magnético, pontos revelados apenas no post pago e call-to-action irresistível com preço acessível.',
      category: 'anuncios',
      media_type: 'geral',
      badge: 'NOVO',
      thumbnail_url: 'https://img.usecurling.com/p/600/400?q=creative+writing+desk&color=pink',
      model_name: 'Flash Speed v2',
      author_name: '@copywriterbr',
      views_count: 1490,
      likes_count: 410,
      featured_order: 33,
    },
  ]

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
      }
    } catch (_err) {
      // Ignora erro individual e prossegue
    }
  }
})
