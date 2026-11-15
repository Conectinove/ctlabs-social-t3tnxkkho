/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0056: insere 12 templates novos na categoria "lancamento" de
 * labs_templates (featured_order 160 a 171 — a 0055 terminou em 159).
 * Idempotente pelo mesmo padrão das 0053/0054/0055: verifica por título antes
 * de cada inserção e NÃO altera schema (a categoria lancamento já existe no
 * select desde a 0055). Down remove exatamente o que o up inseriu.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    const newTemplates = [
      {
        title: 'Diário de Pré-Lançamento: Semana 1',
        description: 'Post contando a primeira semana de preparação do lançamento.',
        prompt_template:
          'Post de diário de pré-lançamento (semana 1): o que foi feito de verdade na semana, um problema encontrado e a data-alvo mantida — sem prometer etapa que não começou.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'PRÉ-LANÇAMENTO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=work+journal+notebook+desk&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@launchlab',
        views_count: 340,
        likes_count: 84,
        featured_order: 160,
      },
      {
        title: 'Lista de Espera: Convite Exclusivo',
        description: 'Arte de lista de espera com benefício real para quem entrar antes.',
        prompt_template:
          'Arte de lista de espera: benefício concreto para quem entrar antes (acesso antecipado, desconto real) e prazo claro de fechamento — sem inventar vagas limitadas.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'LISTA DE ESPERA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=waitlist+exclusive+invite&color=violet',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 315,
        likes_count: 78,
        featured_order: 161,
      },
      {
        title: 'Revelação do Nome do Produto',
        description: 'Post que revela o nome oficial e explica por que foi escolhido.',
        prompt_template:
          'Post de revelação de nome: nome em destaque, história curta de por que esse nome foi escolhido e enquete nos comentários pedindo opinião sincera.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'REVELAÇÃO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=name+reveal+typography&color=cyan',
        model_name: 'Magic Canvas Ultra',
        author_name: '@brandflow',
        views_count: 290,
        likes_count: 72,
        featured_order: 162,
      },
      {
        title: 'Comparativo: Meu Produto vs. O Que Eu Usava',
        description: 'Comparação honesta com a solução que o criador usava antes.',
        prompt_template:
          'Post comparativo: tabela simples entre o produto novo e o que o criador usava antes, com pontos fortes e fracos dos DOIS lados — sem comparativo desleal.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'COMPARATIVO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=product+comparison+versus&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@honestreview',
        views_count: 270,
        likes_count: 66,
        featured_order: 163,
      },
      {
        title: 'Bastidores da Embalagem',
        description: 'Post mostrando a embalagem real e as decisões por trás dela.',
        prompt_template:
          'Post de bastidores da embalagem: foto real da caixa aberta, por que cada elemento foi escolhido e um defeito que só foi percebido depois — sem fingir perfeição.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'BASTIDORES',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=product+packaging+unboxing&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@productninja',
        views_count: 250,
        likes_count: 60,
        featured_order: 164,
      },
      {
        title: 'Quiz: Você Precisa Deste Produto?',
        description: 'Story/quiz honesto que ajuda o seguidor a decidir se vale comprar.',
        prompt_template:
          'Quiz de qualificação honesta: 4 perguntas simples que ajudam a decidir se o produto serve para a pessoa, com aviso direto de para quem o produto NÃO é indicado.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'QUIZ',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=quiz+decision+questions&color=pink',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 235,
        likes_count: 56,
        featured_order: 165,
      },
      {
        title: 'Vídeo Unboxing Gravado por Cliente',
        description: 'Template para repostar o unboxing real feito por um comprador.',
        prompt_template:
          'Post de unboxing de cliente: vídeo/foto do comprador real (com crédito e autorização), reação sincera destacada inclusive se houver crítica e convite para mais pessoas enviarem o delas.',
        category: 'lancamento',
        media_type: 'video',
        badge: 'UNBOXING',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=unboxing+customer+video&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@socialproof',
        views_count: 220,
        likes_count: 52,
        featured_order: 166,
      },
      {
        title: 'Erro no Lançamento: Post de Correção',
        description: 'Post assumindo um erro real do lançamento e explicando a correção.',
        prompt_template:
          'Post de correção: o erro em uma frase direta, quem foi afetado e o que foi feito para corrigir com prazo real — sem desculpa genérica nem minimizar.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'CORREÇÃO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=mistake+fix+apology+note&color=red',
        model_name: 'Flash Speed v2',
        author_name: '@honestreview',
        views_count: 205,
        likes_count: 48,
        featured_order: 167,
      },
      {
        title: 'Carrossel: 7 Usos Que Ninguém Espera',
        description: 'Carrossel com usos alternativos reais do produto.',
        prompt_template:
          'Carrossel de usos alternativos: 7 formas reais de usar o produto além da óbvia, uma por slide, testadas de verdade — com aviso de quais são improvisos e não uso oficial.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'USOS',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=creative+alternative+uses&color=yellow',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 190,
        likes_count: 44,
        featured_order: 168,
      },
      {
        title: 'Webinar de Lançamento: Inscrição Aberta',
        description: 'Arte de webinar com conteúdo real da apresentação.',
        prompt_template:
          'Arte de webinar de lançamento: título direto, os 3 tópicos que serão realmente apresentados, data e horário com fuso, e aviso de que haverá gravação para inscritos.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'WEBINAR',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=webinar+online+presentation&color=azure',
        model_name: 'Magic Canvas Ultra',
        author_name: '@eventpro',
        views_count: 175,
        likes_count: 40,
        featured_order: 169,
      },
      {
        title: 'Métricas do Mês 1 de Vendas',
        description: 'Painel com as métricas reais do primeiro mês de vendas.',
        prompt_template:
          'Post de métricas do mês 1: receita real, unidades, reembolsos e origem das vendas em painel limpo — com uma lição aprendida e uma mudança que será feita no mês 2.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'MÉTRICAS',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=sales+dashboard+metrics&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@adsdaily',
        views_count: 160,
        likes_count: 37,
        featured_order: 170,
      },
      {
        title: 'Perguntas Abertas: O Que Faltou Contar?',
        description: 'Post pedindo à audiência o que ainda está sem resposta sobre o produto.',
        prompt_template:
          'Post de perguntas abertas: convite direto para a audiência perguntar o que quiser sobre o produto, com compromisso público de responder TODAS as perguntas em 48h.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'PERGUNTAS',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=open+questions+community+talk&color=gray',
        model_name: 'Flash Speed v2',
        author_name: '@communitybr',
        views_count: 150,
        likes_count: 34,
        featured_order: 171,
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
    if (inserted === 0) {
      // Nada inserido E nada encontrado: algo estrutural falhou. Falha para
      // deixar o problema visível no apply (padrão da 0054/0055).
      const probe = app.findRecordsByFilter('labs_templates', "category = 'lancamento'", '', 1, 0)
      if (!probe || probe.length === 0) {
        throw new Error('migração 0056: nenhum template foi inserido e nenhum foi encontrado')
      }
    }
  },
  (app) => {
    // Down: remove apenas os templates inseridos por esta migração
    try {
      const titles = [
        'Diário de Pré-Lançamento: Semana 1',
        'Lista de Espera: Convite Exclusivo',
        'Revelação do Nome do Produto',
        'Comparativo: Meu Produto vs. O Que Eu Usava',
        'Bastidores da Embalagem',
        'Quiz: Você Precisa Deste Produto?',
        'Vídeo Unboxing Gravado por Cliente',
        'Erro no Lançamento: Post de Correção',
        'Carrossel: 7 Usos Que Ninguém Espera',
        'Webinar de Lançamento: Inscrição Aberta',
        'Métricas do Mês 1 de Vendas',
        'Perguntas Abertas: O Que Faltou Contar?',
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
