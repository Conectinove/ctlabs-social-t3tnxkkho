/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0056: insere 12 templates novos na categoria `lancamento` de
 * labs_templates (featured_order 160 a 171 — a 0055 terminou em 159).
 * Idempotente pelo mesmo padrão da 0054/0055: verifica por título antes de
 * cada inserção e não altera nada do schema (a categoria `lancamento` já
 * existe no select desde a 0052). Down remove exatamente o que o up inseriu.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    const newTemplates = [
      {
        title: 'Landing Page do Lançamento',
        description: 'Arte de capa para a página de vendas do produto novo.',
        prompt_template:
          'Arte de landing page do produto: título forte, subtítulo com a promessa real do produto, botão de compra visível e prova social curta (número real de clientes).',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'LANDING PAGE',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=landing+page+product+design&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 310,
        likes_count: 72,
        featured_order: 160,
      },
      {
        title: 'Vídeo-Manifesto do Produto',
        description: 'Roteiro curto de vídeo manifesto para abrir o lançamento.',
        prompt_template:
          'Roteiro de vídeo manifesto: por que o produto existe, o problema real que ele resolve em 20 segundos e convite para acompanhar o lançamento — sem promessa inflada.',
        category: 'lancamento',
        media_type: 'video',
        badge: 'MANIFESTO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=video+manifesto+studio&color=violet',
        model_name: 'Flash Speed v2',
        author_name: '@productninja',
        views_count: 295,
        likes_count: 66,
        featured_order: 161,
      },
      {
        title: 'Comparativo: Com x Sem o Produto',
        description: 'Post lado a lado mostrando o antes e depois do problema.',
        prompt_template:
          'Post comparativo em duas colunas: rotina com o produto x sem o produto, exemplos concretos do dia a dia e uma linha final honesta sobre o que o produto NÃO resolve.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'COMPARATIVO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=before+after+comparison+split&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@adsdaily',
        views_count: 280,
        likes_count: 62,
        featured_order: 162,
      },
      {
        title: 'Bastidores da Produção do Produto',
        description: 'Carrossel mostrando como o produto foi feito, etapa por etapa.',
        prompt_template:
          'Carrossel de bastidores: 5 etapas reais da produção do produto, foto de cada uma e uma frase sobre o que foi mais difícil de resolver.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'BASTIDORES',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=behind+scenes+production+workshop&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 260,
        likes_count: 58,
        featured_order: 163,
      },
      {
        title: 'Lista de Espera: Entre Cedo',
        description: 'Template de captação para lista de espera do lançamento.',
        prompt_template:
          'Post de lista de espera: benefício real de entrar cedo (acesso antecipado ou condição verdadeira), data de abertura e formulário de cadastro — sem prometer desconto que não existe.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'LISTA DE ESPERA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=waiting+list+signup+queue&color=cyan',
        model_name: 'Flash Speed v2',
        author_name: '@launchlab',
        views_count: 245,
        likes_count: 54,
        featured_order: 164,
      },
      {
        title: 'Live de Demonstração Ao Vivo',
        description: 'Convite com data e hora para live demonstrando o produto.',
        prompt_template:
          'Convite de live de demonstração: data e hora explícitas, o que será mostrado ao vivo (3 pontos) e aviso de que haverá gravação para quem não puder participar.',
        category: 'lancamento',
        media_type: 'video',
        badge: 'LIVE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=live+stream+demo+camera&color=red',
        model_name: 'Flash Speed v2',
        author_name: '@eventpro',
        views_count: 230,
        likes_count: 50,
        featured_order: 165,
      },
      {
        title: 'Depoimento dos Primeiros Testadores',
        description: 'Compilado de depoimentos reais de quem testou antes do lançamento.',
        prompt_template:
          'Post de depoimentos: 3 frases reais de testadores (com nome ou @ com autorização), o que cada um destacou e nota honesta de que são opiniões individuais.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'DEPOIMENTOS',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=testimonial+reviews+quotes&color=pink',
        model_name: 'Magic Canvas Ultra',
        author_name: '@socialproof',
        views_count: 215,
        likes_count: 46,
        featured_order: 166,
      },
      {
        title: 'Guia de Primeiros Passos do Comprador',
        description: 'Carrossel ensinando o primeiro uso após a compra.',
        prompt_template:
          'Carrossel de primeiros passos: o que fazer nos primeiros 10 minutos após a compra (3 passos numerados), link de suporte e aviso de que a equipe responde em X horas reais.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'ONBOARDING',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=getting+started+guide+steps&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@productninja',
        views_count: 200,
        likes_count: 42,
        featured_order: 167,
      },
      {
        title: 'Errata e Ajustes do Lançamento',
        description: 'Post transparente com o que deu errado e o que foi corrigido.',
        prompt_template:
          'Post de errata do lançamento: 1 problema real identificado, como foi corrigido e prazo dos próximos ajustes — transparência como estratégia, sem esconder defeito.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'ERRATA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=correction+update+notes+paper&color=gray',
        model_name: 'Flash Speed v2',
        author_name: '@adsdaily',
        views_count: 185,
        likes_count: 40,
        featured_order: 168,
      },
      {
        title: 'Sorteio de Lançamento com Regras Claras',
        description: 'Arte de sorteio com as regras visíveis e sem letra miúda.',
        prompt_template:
          'Post de sorteio de lançamento: prêmio real, regra de participação em 3 itens, data do resultado e critério de escolha — nada de "curta e esqueça" sem regra clara.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'SORTEIO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=giveaway+prize+celebration&color=yellow',
        model_name: 'Magic Canvas Ultra',
        author_name: '@festacreator',
        views_count: 170,
        likes_count: 38,
        featured_order: 169,
      },
      {
        title: 'Story: Contagem no Dia do Lançamento',
        description: 'Sequência de stories para o dia D com links diretos.',
        prompt_template:
          'Sequência de 4 stories do dia do lançamento: manhã (abertura), meio-dia (primeiros resultados reais), tarde (lembrete do link) e noite (última chamada com horário de encerramento).',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'DIA D',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=story+countdown+launch+day&color=violet',
        model_name: 'Flash Speed v2',
        author_name: '@seasonlab',
        views_count: 160,
        likes_count: 36,
        featured_order: 170,
      },
      {
        title: 'Recap do Lançamento em Números',
        description: 'Carrossel de fechamento com os números reais da campanha.',
        prompt_template:
          'Carrossel de recap do lançamento: visitantes reais, unidades vendidas, principal canal de origem e o que será diferente na próxima leva — números reais, sem arredondar para cima.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'RECAP',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=recap+numbers+chart+report&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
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
      // deixar o problema visível no apply (padrão da 0055).
      const probe = app.findRecordsByFilter('labs_templates', "category = 'lancamento'", '', 1, 0)
      if (!probe || probe.length === 0) {
        throw new Error('migração 0056: nenhum template foi inserido e nenhum foi encontrado')
      }
    }
  },
  (app) => {
    // Down: remove apenas os templates inseridos por esta migração
    try {
      const coll = app.findCollectionByNameOrId('labs_templates')
      if (!coll) return
      const titles = [
        'Landing Page do Lançamento',
        'Vídeo-Manifesto do Produto',
        'Comparativo: Com x Sem o Produto',
        'Bastidores da Produção do Produto',
        'Lista de Espera: Entre Cedo',
        'Live de Demonstração Ao Vivo',
        'Depoimento dos Primeiros Testadores',
        'Guia de Primeiros Passos do Comprador',
        'Errata e Ajustes do Lançamento',
        'Sorteio de Lançamento com Regras Claras',
        'Story: Contagem no Dia do Lançamento',
        'Recap do Lançamento em Números',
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
