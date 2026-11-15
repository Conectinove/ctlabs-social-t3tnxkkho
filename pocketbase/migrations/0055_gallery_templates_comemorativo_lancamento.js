/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0055: adiciona 2 categorias novas ao select `category` de
 * labs_templates (comemorativo e lancamento) e insere 24 templates novos
 * (featured_order 136 a 159 — a 0054 terminou em 135). Idempotente pelo mesmo
 * padrão da 0054: mescla categorias faltantes no select, verifica por título
 * antes de cada inserção e não altera mais nada do schema. Down remove
 * exatamente o que o up inseriu.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    const NEW_CATEGORIES = ['comemorativo', 'lancamento']

    // Mescla as categorias novas no select existente. No jsvm os getters do
    // campo são MÉTODOS (field.type(), field.values()) e os setters, propriedades.
    const categoryField = coll.fields.getByName('category')
    if (!categoryField) {
      throw new Error('migração 0055: campo category não encontrado em labs_templates')
    }
    const typeOf = (f) => (typeof f.type === 'function' ? f.type() : f.type)
    const valuesOf = (f) => (typeof f.values === 'function' ? f.values() : f.values)
    if (typeOf(categoryField) !== 'select') {
      throw new Error(
        'migração 0055: campo category não é select (é ' + typeOf(categoryField) + ')',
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
          'migração 0055: categoria ' +
            cat +
            ' não está no select após o save (valores: ' +
            savedValues.join(',') +
            ')',
        )
      }
    }

    const newTemplates = [
      // --- COMEMORATIVO / SEASONAL ---
      {
        title: 'Feliz Aniversário do Canal',
        description: 'Arte de aniversário do canal com número grande e retrospectiva curta.',
        prompt_template:
          'Arte de aniversário do canal: número de anos em destaque, 3 marcos alcançados no ano com números reais e agradecimento honesto à audiência.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'ANIVERSÁRIO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=birthday+celebration+balloons&color=pink',
        model_name: 'Magic Canvas Ultra',
        author_name: '@seasonlab',
        views_count: 350,
        likes_count: 86,
        featured_order: 136,
      },
      {
        title: 'Natal: Contagem Regressiva',
        description: 'Carrossel de contagem regressiva de Natal com dicas por dia.',
        prompt_template:
          'Carrossel de contagem regressiva de Natal: visual natalinho elegante, um número grande por slide com dica relacionada ao nicho e CTA de acompanhar até o dia 24.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'NATAL',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=christmas+countdown+tree&color=red',
        model_name: 'Magic Canvas Ultra',
        author_name: '@festacreator',
        views_count: 320,
        likes_count: 80,
        featured_order: 137,
      },
      {
        title: 'Réveillon: Metas do Próximo Ano',
        description: 'Post de virada de ano com metas reais e públicas para o canal.',
        prompt_template:
          'Post de réveillon: mensagem de virada curta, 3 metas concretas para o próximo ano declaradas publicamente e convite para a audiência compartilhar as dela.',
        category: 'comemorativo',
        media_type: 'geral',
        badge: 'VIRADA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=new+year+fireworks&color=violet',
        model_name: 'Flash Speed v2',
        author_name: '@seasonlab',
        views_count: 300,
        likes_count: 74,
        featured_order: 138,
      },
      {
        title: 'Dia dos Namorados: História do Casal Criador',
        description: 'Template para quem cria conteúdo em dupla contar a própria história.',
        prompt_template:
          'Post de Dia dos Namorados para criadores em dupla: foto do casal trabalhando, mini-linha do tempo da relação e aviso divertido de que o conteúdo dos dois continua no ar.',
        category: 'comemorativo',
        media_type: 'geral',
        badge: 'DIA DOS NAMORADOS',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=couple+valentines+day&color=rose',
        model_name: 'Flash Speed v2',
        author_name: '@festacreator',
        views_count: 280,
        likes_count: 68,
        featured_order: 139,
      },
      {
        title: 'Halloween: Edição Temática',
        description: 'Arte de Halloween assinalando o tema especial do vídeo da semana.',
        prompt_template:
          'Arte de Halloween: visual assustador estilizado, título do vídeo temático com selo "edição especial de Halloween" e aviso de que a arte normal volta na semana seguinte.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'HALLOWEEN',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=halloween+pumpkin+spooky&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@editflow',
        views_count: 260,
        likes_count: 62,
        featured_order: 140,
      },
      {
        title: 'Black Friday: Oferta Honestamente Explicada',
        description: 'Post de Black Friday que explica o que muda no preço, sem falsa urgência.',
        prompt_template:
          'Post de Black Friday honesto: preço normal e preço promocional lado a lado, o que está incluso, até quando vale e frase de "sem pegadinha de preço inflado".',
        category: 'comemorativo',
        media_type: 'geral',
        badge: 'BLACK FRIDAY',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=black+friday+sale+tags&color=black',
        model_name: 'Flash Speed v2',
        author_name: '@adsdaily',
        views_count: 245,
        likes_count: 58,
        featured_order: 141,
      },
      {
        title: 'Dia do Criador: Marca a Página',
        description: 'Carrossel de homenagem ao Dia do Criador marcando colegas da comunidade.',
        prompt_template:
          'Carrossel de Dia do Criador: homenagem curta ao trabalho de criar, espaço para marcar 3 colegas criadores com um elogio específico para cada um.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'DIA DO CRIADOR',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=creator+community+celebration&color=cyan',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 230,
        likes_count: 55,
        featured_order: 142,
      },
      {
        title: 'Feriado: Cronograma Especial Avisado',
        description: 'Story avisando a mudança real de cronograma no feriado.',
        prompt_template:
          'Story de feriado: aviso claro do que muda no cronograma (o que atrasa, o que continua), nova data de retorno e desculpa simpática — sem prometer o que não vai cumprir.',
        category: 'comemorativo',
        media_type: 'geral',
        badge: 'FERIADO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=holiday+calendar+rest&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 215,
        likes_count: 50,
        featured_order: 143,
      },
      {
        title: 'Aniversário da Comunidade: Linha do Tempo',
        description: 'Post de aniversário da comunidade com marcos desde a fundação.',
        prompt_template:
          'Aniversário da comunidade: linha do tempo horizontal com 5 marcos reais desde a fundação, número de membros atual e convite para novos membros se apresentarem.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'COMUNIDADE',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=community+anniversary+timeline&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 200,
        likes_count: 46,
        featured_order: 144,
      },
      {
        title: 'Páscoa: Caça ao Conteúdo Escondido',
        description: 'Brincadeira de Páscoa: dica escondida em um post antigo do canal.',
        prompt_template:
          'Brincadeira de Páscoa: "tem um ovo escondido em um vídeo antigo do canal", pista em uma frase, prêmio simbólico honesto para quem achar primeiro.',
        category: 'comemorativo',
        media_type: 'geral',
        badge: 'PÁSCOA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=easter+egg+hunt&color=yellow',
        model_name: 'Flash Speed v2',
        author_name: '@festacreator',
        views_count: 190,
        likes_count: 43,
        featured_order: 145,
      },
      {
        title: 'Dia das Mães: Homenagem do Canal',
        description: 'Arte de homenagem ao Dia das Mães com espaço para mensagem pessoal.',
        prompt_template:
          'Arte de Dia das Mães: visual delicado, espaço central para mensagem pessoal do criador e aviso de vídeo especial de homenagem no canal.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'DIA DAS MÃES',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=mothers+day+flowers&color=pink',
        model_name: 'Magic Canvas Ultra',
        author_name: '@seasonlab',
        views_count: 175,
        likes_count: 40,
        featured_order: 146,
      },
      {
        title: 'São João / Festa Junina: Arraiá do Canal',
        description: 'Convite temático de festa junina para live ou evento da comunidade.',
        prompt_template:
          'Convite de arraiá junino: visual de bandeirinha e fogueira estilizada, data e horário da live/evento temático e pedido de confirmação de presença nos comentários.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'JUNINA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=june+party+festa+junina&color=orange',
        model_name: 'Flash Speed v2',
        author_name: '@festacreator',
        views_count: 165,
        likes_count: 38,
        featured_order: 147,
      },

      // --- LANÇAMENTO DE PRODUTO ---
      {
        title: 'Teaser: Algo Vem Aí',
        description: 'Arte enigmática de teaser com data de revelação e sem entregar demais.',
        prompt_template:
          'Arte de teaser de produto: silhueta ou recorte parcial do produto, data da revelação em destaque e frase curta de curiosidade — sem revelar o produto inteiro.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'TEASER',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=teaser+mystery+product&color=purple',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 360,
        likes_count: 88,
        featured_order: 148,
      },
      {
        title: 'Contagem Regressiva de Lançamento',
        description: 'Carrossel de contagem regressiva para o dia do lançamento.',
        prompt_template:
          'Carrossel de contagem para lançamento: um slide por dia restante com um detalhe novo do produto em cada, último slide com data, horário e link do lançamento.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'CONTAGEM',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=countdown+launch+calendar&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 330,
        likes_count: 82,
        featured_order: 149,
      },
      {
        title: 'Capa Oficial do Produto',
        description: 'Arte oficial de lançamento com nome, preço e onde comprar.',
        prompt_template:
          'Arte oficial de lançamento: foto hero do produto em fundo limpo, nome em tipografia grande, preço real e lista dos canais onde está disponível.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'LANÇAMENTO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=product+launch+hero+shot&color=cyan',
        model_name: 'Magic Canvas Ultra',
        author_name: '@productninja',
        views_count: 305,
        likes_count: 76,
        featured_order: 150,
      },
      {
        title: 'Demonstração em 30 Segundos',
        description: 'Roteiro de vídeo curto mostrando o produto funcionando de verdade.',
        prompt_template:
          'Roteiro de demo em 30 segundos: problema em 1 frase, produto em uso real sem corte do resultado, e onde encontrar — sem prometer resultado que o produto não entrega.',
        category: 'lancamento',
        media_type: 'video',
        badge: 'DEMO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=product+demonstration+hands&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@productninja',
        views_count: 285,
        likes_count: 70,
        featured_order: 151,
      },
      {
        title: 'Antes e Depois de Quem Testou',
        description: 'Template de prova social com resultado real de testadores iniciais.',
        prompt_template:
          'Post de prova social: 3 depoimentos reais de testadores com antes/depois, autorização citada em cada um e aviso de que resultados variam de pessoa para pessoa.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'PROVA SOCIAL',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=testimonial+before+after&color=orange',
        model_name: 'Flash Speed v2',
        author_name: '@socialproof',
        views_count: 260,
        likes_count: 64,
        featured_order: 152,
      },
      {
        title: 'Live de Lançamento: Convite',
        description: 'Convite para a live de lançamento com agenda e sorteio honesto.',
        prompt_template:
          'Convite de live de lançamento: data e horário, mini-agenda do que será mostrado (demo, perguntas) e regra clara do sorteio de estreia — sem prêmio inflado.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'AO VIVO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=live+launch+event+stream&color=red',
        model_name: 'Flash Speed v2',
        author_name: '@eventpro',
        views_count: 240,
        likes_count: 58,
        featured_order: 153,
      },
      {
        title: 'Perguntas Frequentes do Produto',
        description: 'Carrossel respondendo as 5 dúvidas mais comuns antes do lançamento.',
        prompt_template:
          'Carrossel de FAQ do produto: 5 perguntas reais recebidas, resposta curta e honesta em cada slide (incluindo limitações do produto) e canal de suporte no final.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'FAQ',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=faq+questions+answers+card&color=gray',
        model_name: 'Magic Canvas Ultra',
        author_name: '@launchlab',
        views_count: 220,
        likes_count: 52,
        featured_order: 154,
      },
      {
        title: 'Por Trás do Preço',
        description: 'Post explicando a composição do preço do produto de forma transparente.',
        prompt_template:
          'Post de transparência de preço: o que está incluído no preço, por que custa o que custa em 3 linhas e comparação honesta com alternativas — sem desmerecer concorrentes.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'TRANSPARÊNCIA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=price+transparency+breakdown&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@adsdaily',
        views_count: 205,
        likes_count: 48,
        featured_order: 155,
      },
      {
        title: 'Primeiras 48 Horas de Vendas',
        description: 'Retrospectiva honesta do início das vendas com números reais.',
        prompt_template:
          'Retrospectiva das primeiras 48h: unidades vendidas reais, principal elogio e principal crítica recebida, e o que será ajustado — sem inflar número.',
        category: 'lancamento',
        media_type: 'geral',
        badge: '48H',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=sales+chart+first+days&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@launchlab',
        views_count: 190,
        likes_count: 44,
        featured_order: 156,
      },
      {
        title: 'Kit para Parceiros Divulgarem',
        description: 'Pacote de artes com link de afiliado para quem quiser divulgar o produto.',
        prompt_template:
          'Kit de divulgação para afiliados: 3 artes prontas (story, feed, capítulo), espaço para o link de afiliado do parceiro e regra simples de comissão explicada.',
        category: 'lancamento',
        media_type: 'imagem',
        badge: 'AFILIADOS',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=affiliate+kit+promotion&color=violet',
        model_name: 'Magic Canvas Ultra',
        author_name: '@adsdaily',
        views_count: 175,
        likes_count: 40,
        featured_order: 157,
      },
      {
        title: 'Lote Encerrando: Aviso Final Honesto',
        description: 'Aviso de fim de lote com o que sobrou de estoque, sem escassez falsa.',
        prompt_template:
          'Aviso de fim de lote: quantidade real restante, data exata de encerramento e o que acontece depois (lista de espera ou próxima leva) — sem contador falso.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'ÚLTIMO LOTE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=last+batch+limited+stock&color=red',
        model_name: 'Flash Speed v2',
        author_name: '@productninja',
        views_count: 165,
        likes_count: 38,
        featured_order: 158,
      },
      {
        title: 'Obrigado pelo Apoio no Lançamento',
        description: 'Post de agradecimento pós-lançamento com próximos passos.',
        prompt_template:
          'Agradecimento pós-lançamento: resultado real do lançamento em 2 números, agradecimento nominal aos primeiros compradores (com autorização) e próximos passos do produto.',
        category: 'lancamento',
        media_type: 'geral',
        badge: 'OBRIGADO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=thank+you+gratitude+card&color=pink',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 150,
        likes_count: 34,
        featured_order: 159,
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
      // deixar o problema visível no apply (padrão da 0054).
      const probe = app.findRecordsByFilter('labs_templates', "category = 'comemorativo'", '', 1, 0)
      if (!probe || probe.length === 0) {
        throw new Error('migração 0055: nenhum template foi inserido e nenhum foi encontrado')
      }
    }
  },
  (app) => {
    // Down: remove apenas os templates inseridos por esta migração
    try {
      const coll = app.findCollectionByNameOrId('labs_templates')
      if (!coll) return
      const titles = [
        'Feliz Aniversário do Canal',
        'Natal: Contagem Regressiva',
        'Réveillon: Metas do Próximo Ano',
        'Dia dos Namorados: História do Casal Criador',
        'Halloween: Edição Temática',
        'Black Friday: Oferta Honestamente Explicada',
        'Dia do Criador: Marca a Página',
        'Feriado: Cronograma Especial Avisado',
        'Aniversário da Comunidade: Linha do Tempo',
        'Páscoa: Caça ao Conteúdo Escondido',
        'Dia das Mães: Homenagem do Canal',
        'São João / Festa Junina: Arraiá do Canal',
        'Teaser: Algo Vem Aí',
        'Contagem Regressiva de Lançamento',
        'Capa Oficial do Produto',
        'Demonstração em 30 Segundos',
        'Antes e Depois de Quem Testou',
        'Live de Lançamento: Convite',
        'Perguntas Frequentes do Produto',
        'Por Trás do Preço',
        'Primeiras 48 Horas de Vendas',
        'Kit para Parceiros Divulgarem',
        'Lote Encerrando: Aviso Final Honesto',
        'Obrigado pelo Apoio no Lançamento',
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
