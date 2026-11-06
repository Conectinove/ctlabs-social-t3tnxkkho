migrate(
  (app) => {
    const usersColl = app.findCollectionByNameOrId('_pb_users_auth_')

    // 1. labs_canvases: armazena os projetos/canvases criados pelo usuário
    if (!app.hasTable('labs_canvases')) {
      const canvases = new Collection({
        name: 'labs_canvases',
        type: 'base',
        listRule: "@request.auth.id != '' && user = @request.auth.id",
        viewRule: "@request.auth.id != '' && user = @request.auth.id",
        createRule: "@request.auth.id != '' && user = @request.auth.id",
        updateRule: "@request.auth.id != '' && user = @request.auth.id",
        deleteRule: "@request.auth.id != '' && user = @request.auth.id",
        fields: [
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: usersColl.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'title', type: 'text', required: true },
          { name: 'prompt', type: 'text' },
          {
            name: 'media_type',
            type: 'select',
            required: true,
            values: ['geral', 'video', 'imagem', 'audio', '3d'],
            maxSelect: 1,
          },
          {
            name: 'quality',
            type: 'select',
            required: true,
            values: ['standard', 'hd', 'ultra'],
            maxSelect: 1,
          },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['rascunho', 'fila_demo', 'concluido', 'falhou'],
            maxSelect: 1,
          },
          { name: 'thumbnail_url', type: 'text' },
          { name: 'preview_url', type: 'text' },
          { name: 'result_notes', type: 'text' },
          { name: 'model_name', type: 'text' },
          { name: 'tags', type: 'json' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_labs_canvases_user ON labs_canvases (user)',
          'CREATE INDEX idx_labs_canvases_user_created ON labs_canvases (user, created DESC)',
        ],
      })
      app.save(canvases)
    }

    // 2. labs_templates: modelos em destaque e galeria comunitária "Inspire-se"
    if (!app.hasTable('labs_templates')) {
      const templates = new Collection({
        name: 'labs_templates',
        type: 'base',
        listRule: '', // público para leitura de modelos e inspirações
        viewRule: '',
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'prompt_template', type: 'text' },
          {
            name: 'category',
            type: 'select',
            required: true,
            values: ['destaque', 'inspire_se', 'ferramenta', 'anuncios'],
            maxSelect: 1,
          },
          {
            name: 'media_type',
            type: 'select',
            required: true,
            values: ['video', 'imagem', 'audio', '3d', 'html', 'geral'],
            maxSelect: 1,
          },
          { name: 'badge', type: 'text' }, // ex: 'NOVO', 'EM ALTA'
          { name: 'thumbnail_url', type: 'text' },
          { name: 'model_name', type: 'text' },
          { name: 'author_name', type: 'text' },
          { name: 'views_count', type: 'number' },
          { name: 'likes_count', type: 'number' },
          { name: 'featured_order', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_labs_templates_category ON labs_templates (category)',
          'CREATE INDEX idx_labs_templates_type ON labs_templates (media_type)',
        ],
      })
      app.save(templates)

      // Seed inicial de modelos em destaque e itens para "Inspire-se"
      const sampleItems = [
        {
          title: 'Anúncio promocional',
          description: 'Vídeo cinemático de calçado esportivo em cenário urbano realista',
          prompt_template:
            'Vídeo cinemático de tênis esportivo laranja correndo na rua, iluminação dourada e reflexos dinâmicos',
          category: 'destaque',
          media_type: 'video',
          badge: 'EM ALTA',
          thumbnail_url: 'https://img.usecurling.com/p/1200/600?q=sneakers&color=orange',
          model_name: 'Ctlabs Motion Pro',
          author_name: 'Ctlabs Studio',
          views_count: 1240,
          likes_count: 312,
          featured_order: 1,
        },
        {
          title: 'Apresentação Futurista 3D',
          description: 'Cenas 3D de gadgets e tecnologia futurista em ambiente escuro',
          prompt_template: 'Render 3D de fone holográfico neon futurista com efeitos de partículas',
          category: 'destaque',
          media_type: '3d',
          badge: 'NOVO',
          thumbnail_url:
            'https://img.usecurling.com/p/1200/600?q=futuristic+headphone&color=purple',
          model_name: 'Ctlabs 3D Matrix',
          author_name: 'Ctlabs Labs',
          views_count: 850,
          likes_count: 198,
          featured_order: 2,
        },
        {
          title: 'Geração Rápida',
          description: 'Crie esboços, roteiros e variações visuais instantâneas com IA ágil.',
          prompt_template: 'Ideia rápida para campanha social de lançamento',
          category: 'ferramenta',
          media_type: 'geral',
          badge: 'NOVO',
          thumbnail_url: 'https://img.usecurling.com/p/400/300?q=creative+workspace&color=blue',
          model_name: 'Flash Speed v2',
          author_name: 'Ctlabs Labs',
          views_count: 530,
          likes_count: 90,
          featured_order: 1,
        },
        {
          title: 'Agente de Vídeo',
          description: 'Edição automatizada, cortes dinâmicos e montagem de reels e shorts.',
          prompt_template: 'Roteiro e cortes para vídeo dinâmico de 30 segundos sobre tecnologia',
          category: 'ferramenta',
          media_type: 'video',
          badge: 'EM ALTA',
          thumbnail_url: 'https://img.usecurling.com/p/400/300?q=video+editing&color=red',
          model_name: 'Seedance 2.5 Draft',
          author_name: 'Ctlabs Labs',
          views_count: 2410,
          likes_count: 654,
          featured_order: 2,
        },
        {
          title: '3D-BOX Studio',
          description: 'Renderização tridimensional de produtos, assets e logotipos dinâmicos.',
          prompt_template: 'Modelo 3D volumétrico de embalagem moderna e texturas metálicas',
          category: 'ferramenta',
          media_type: '3d',
          badge: 'EM ALTA',
          thumbnail_url: 'https://img.usecurling.com/p/400/300?q=geometric+shapes&color=cyan',
          model_name: 'Ctlabs Voxel Engine',
          author_name: 'Ctlabs Labs',
          views_count: 1890,
          likes_count: 420,
          featured_order: 3,
        },
        {
          title: 'Magia Labs',
          description: 'Transformação mágica de esboços simples em imagens finalizadas.',
          prompt_template: 'Transformar sketch conceitual em ilustração digital renderizada',
          category: 'ferramenta',
          media_type: 'imagem',
          badge: 'NOVO',
          thumbnail_url: 'https://img.usecurling.com/p/400/300?q=digital+art&color=pink',
          model_name: 'Magic Canvas Ultra',
          author_name: 'Ctlabs Labs',
          views_count: 3120,
          likes_count: 940,
          featured_order: 4,
        },
        // Itens de galeria comunitária ("Inspire-se")
        {
          title: 'Castelo Místico ao Pôr do Sol',
          description: 'Cenário épico de fantasia medieval com iluminação dourada cinematográfica',
          prompt_template:
            'Castelo medieval no topo da montanha com nuvens e pôr do sol cinemático',
          category: 'inspire_se',
          media_type: 'imagem',
          badge: 'POPULAR',
          thumbnail_url:
            'https://img.usecurling.com/p/600/400?q=medieval+castle+sunset&color=orange',
          model_name: 'Ctlabs Canvas Art',
          author_name: '@zakiman',
          views_count: 1540,
          likes_count: 430,
          featured_order: 1,
        },
        {
          title: 'Trailer Sci-Fi Cyberpunk',
          description: 'Cortes rápidos de metrópole neon, drones e chuva noturna',
          prompt_template: 'Sequência cyberpunk com carros voadores e letreiros holográficos em 4K',
          category: 'inspire_se',
          media_type: 'video',
          badge: 'EM ALTA',
          thumbnail_url: 'https://img.usecurling.com/p/600/400?q=cyberpunk+city&color=purple',
          model_name: 'Ctlabs Cinema 2',
          author_name: '@thejiggyjoe',
          views_count: 2200,
          likes_count: 670,
          featured_order: 2,
        },
        {
          title: 'Trilha Lo-Fi Chill Beats',
          description: 'Melodia relaxante de piano com batidas suaves para estudo e foco',
          prompt_template: 'Composição de beat lo-fi relaxante com ruído de vinil e piano acústico',
          category: 'inspire_se',
          media_type: 'audio',
          badge: 'STAFF PICK',
          thumbnail_url: 'https://img.usecurling.com/p/600/400?q=sound+waves+lofi&color=blue',
          model_name: 'Ctlabs Harmonic AI',
          author_name: '@aidamoodi',
          views_count: 980,
          likes_count: 280,
          featured_order: 3,
        },
        {
          title: 'Mecha Robot Articulado 3D',
          description: 'Malha 3D completa de robô mech tático com texturas de desgaste',
          prompt_template:
            'Asset 3D de robô futurista em postura defensiva com articulações cromadas',
          category: 'inspire_se',
          media_type: '3d',
          badge: 'NOVO',
          thumbnail_url: 'https://img.usecurling.com/p/600/400?q=robot+3d&color=gray',
          model_name: 'Ctlabs Voxel 3D',
          author_name: '@alexis',
          views_count: 1120,
          likes_count: 310,
          featured_order: 4,
        },
        {
          title: 'Landing Page Interativa Hero',
          description: 'Componente hero animado com efeitos de hover em CSS/HTML',
          prompt_template: 'Design de seção hero com microinterações e botão de chamada magnético',
          category: 'inspire_se',
          media_type: 'html',
          badge: 'CÓDIGO',
          thumbnail_url: 'https://img.usecurling.com/p/600/400?q=dashboard+code&color=green',
          model_name: 'Ctlabs Web Magic',
          author_name: '@stocks',
          views_count: 890,
          likes_count: 215,
          featured_order: 5,
        },
        {
          title: 'Retrato Cyber-Retrô 80s',
          description: 'Estética neon retrô anos 80 com filtros analógicos e brilho suave',
          prompt_template: 'Retrato estilizado vaporwave com iluminação magenta e azul turquesa',
          category: 'inspire_se',
          media_type: 'imagem',
          badge: 'HOT',
          thumbnail_url: 'https://img.usecurling.com/p/600/400?q=neon+portrait&color=pink',
          model_name: 'Ctlabs Canvas Art',
          author_name: '@henrik',
          views_count: 1450,
          likes_count: 395,
          featured_order: 6,
        },
      ]

      for (let i = 0; i < sampleItems.length; i++) {
        const item = sampleItems[i]
        const rec = new Record(templates)
        rec.set('title', item.title)
        rec.set('description', item.description)
        rec.set('prompt_template', item.prompt_template)
        rec.set('category', item.category)
        rec.set('media_type', item.media_type)
        rec.set('badge', item.badge)
        rec.set('thumbnail_url', item.thumbnail_url)
        rec.set('model_name', item.model_name)
        rec.set('author_name', item.author_name)
        rec.set('views_count', item.views_count)
        rec.set('likes_count', item.likes_count)
        rec.set('featured_order', item.featured_order)
        try {
          app.save(rec)
        } catch (_) {}
      }
    }
  },
  (app) => {
    try {
      const c = app.findCollectionByNameOrId('labs_canvases')
      app.delete(c)
    } catch (_) {}
    try {
      const t = app.findCollectionByNameOrId('labs_templates')
      app.delete(t)
    } catch (_) {}
  },
)
