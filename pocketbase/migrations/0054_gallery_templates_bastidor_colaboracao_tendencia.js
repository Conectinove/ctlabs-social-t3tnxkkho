/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0054: adiciona 3 categorias novas ao select `category` de
 * labs_templates (bastidor, colaboracao, tendencia) e insere 24 templates
 * novos (featured_order 112 a 135 — a 0053 terminou em 111). Idempotente:
 * mescla categorias faltantes no select, verifica por título antes de cada
 * inserção e não altera mais nada do schema. Down remove exatamente o que o
 * up inseriu.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    const NEW_CATEGORIES = ['bastidor', 'colaboracao', 'tendencia']

    // Mescla as categorias novas no select existente. No jsvm os getters do
    // campo são MÉTODOS (field.type(), field.values()) e os setters, propriedades.
    const categoryField = coll.fields.getByName('category')
    if (!categoryField) {
      throw new Error('migração 0054: campo category não encontrado em labs_templates')
    }
    const typeOf = (f) => (typeof f.type === 'function' ? f.type() : f.type)
    const valuesOf = (f) => (typeof f.values === 'function' ? f.values() : f.values)
    if (typeOf(categoryField) !== 'select') {
      throw new Error(
        'migração 0054: campo category não é select (é ' + typeOf(categoryField) + ')',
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
          'migração 0054: categoria ' +
            cat +
            ' não está no select após o save (valores: ' +
            savedValues.join(',') +
            ')',
        )
      }
    }

    const newTemplates = [
      // --- BASTIDOR ---
      {
        title: 'Setup de Gravação Revelado',
        description: 'Foto do canto de gravação com a lista do equipamento usado em cada item.',
        prompt_template:
          'Foto de bastidor do setup de gravação: mesa real com microfone, iluminação e anotações à vista, legenda listando cada equipamento e frase de "é assim que eu gravo".',
        category: 'bastidor',
        media_type: 'imagem',
        badge: 'BASTIDOR',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=recording+studio+setup&color=purple',
        model_name: 'Magic Canvas Ultra',
        author_name: '@behindthelab',
        views_count: 320,
        likes_count: 78,
        featured_order: 112,
      },
      {
        title: 'Processo Criativo em 4 Etapas',
        description: 'Carrossel mostrando do rascunho ao resultado final, etapa por etapa.',
        prompt_template:
          'Carrossel de processo criativo: slide 1 com o rascunho bagunçado, slides seguintes com cada etapa de refinamento e o último com o resultado final lado a lado com o rascunho.',
        category: 'bastidor',
        media_type: 'imagem',
        badge: 'PROCESSO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=creative+process+sketch&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@behindthelab',
        views_count: 295,
        likes_count: 70,
        featured_order: 113,
      },
      {
        title: 'Antes da Câmera Ligar',
        description: 'Story mostrando o nervosismo/rotina real de minutos antes de gravar.',
        prompt_template:
          'Story de bastidor "antes da câmera ligar": cena real do coffee/café na mesa, anotações rabiscadas e uma frase honesta de como está se sentindo antes de gravar.',
        category: 'bastidor',
        media_type: 'geral',
        badge: 'REAL',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=coffee+notes+morning&color=gray',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 260,
        likes_count: 62,
        featured_order: 114,
      },
      {
        title: 'Erros de Gravação Engraçados',
        description: 'Compilação leve de takes errados para humanizar o criador.',
        prompt_template:
          'Post de erros de gravação: 3 mini-cenas de takes errados desenhadas em estilo caricatura, cada uma com a frase que saiu errada e risada no final.',
        category: 'bastidor',
        media_type: 'video',
        badge: 'BLOOPER',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=blooper+funny+recording&color=yellow',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 240,
        likes_count: 58,
        featured_order: 115,
      },
      {
        title: 'Dia de Edição Maratonada',
        description: 'Story/arte da maratona de edição com progresso real do dia.',
        prompt_template:
          'Arte de maratona de edição: tela do editor com timeline cheia, contador de horas editadas no dia e frase de "quase lá" — sem prometer prazo que não existe.',
        category: 'bastidor',
        media_type: 'geral',
        badge: 'MARATONA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=video+editing+timeline&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@editflow',
        views_count: 220,
        likes_count: 52,
        featured_order: 116,
      },
      {
        title: 'Rotina Real de Segunda-feira',
        description: 'Post mostrando a agenda real de um dia de trabalho do criador.',
        prompt_template:
          'Post de rotina real: timeline vertical do dia com horários verdadeiros (acordar, gravar, editar, pausa), um imprevisto honesto incluído e frase de fechamento.',
        category: 'bastidor',
        media_type: 'imagem',
        badge: 'ROTINA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=daily+routine+schedule&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@behindthelab',
        views_count: 205,
        likes_count: 48,
        featured_order: 117,
      },
      {
        title: 'Como Faço a Thumbnail',
        description: 'Passo a passo visual de como a capa de vídeo é escolhida.',
        prompt_template:
          'Passo a passo de thumbnail: 3 versões candidatas lado a lado, o que mudou em cada uma e a escolhida destacada com motivo honesto da escolha.',
        category: 'bastidor',
        media_type: 'imagem',
        badge: 'TUTORIAL',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=thumbnail+design+process&color=red',
        model_name: 'Magic Canvas Ultra',
        author_name: '@editflow',
        views_count: 190,
        likes_count: 44,
        featured_order: 118,
      },
      {
        title: 'Caixa Chegou: Unboxing Interno',
        description: 'Bastidor da chegada de equipamento/produto antes do review oficial.',
        prompt_template:
          'Story de unboxing interno: caixa sendo aberta, primeira reação sincera em uma frase e aviso de review completo chegando — sem spoiler demais.',
        category: 'bastidor',
        media_type: 'geral',
        badge: 'UNBOXING',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=unboxing+box+opening&color=cyan',
        model_name: 'Flash Speed v2',
        author_name: '@productninja',
        views_count: 180,
        likes_count: 42,
        featured_order: 119,
      },

      // --- COLABORAÇÃO ---
      {
        title: 'Convite de Collab para Colega do Nicho',
        description: 'Post de convite aberto para colaboração com outro criador.',
        prompt_template:
          'Convite de collab: apresentação curta de quem convida, o que o outro criador ganha, formato proposto (live, vídeo em par) e CTA de chamar no direct.',
        category: 'colaboracao',
        media_type: 'geral',
        badge: 'COLLAB',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=collab+invitation+creators&color=pink',
        model_name: 'Flash Speed v2',
        author_name: '@colabhouse',
        views_count: 310,
        likes_count: 76,
        featured_order: 120,
      },
      {
        title: 'Live em Par: Divulgação Dupla',
        description: 'Arte com os dois criadores lado a lado anunciando live conjunta.',
        prompt_template:
          'Arte de live em par: dois retratos lado a lado com moldura comum, data e horário no centro, tema da live em uma linha e selo "ao vivo nos dois canais".',
        category: 'colaboracao',
        media_type: 'imagem',
        badge: 'AO VIVO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=joint+live+stream+duo&color=violet',
        model_name: 'Magic Canvas Ultra',
        author_name: '@colabhouse',
        views_count: 285,
        likes_count: 68,
        featured_order: 121,
      },
      {
        title: 'Desafio Entre Criadores',
        description: 'Post de desafio com regra simples e prazo definido para participação.',
        prompt_template:
          'Post de desafio entre criadores: regra do desafio em uma frase, prazo real de participação, como participar (hashtag ou marcação) e prêmio honesto.',
        category: 'colaboracao',
        media_type: 'geral',
        badge: 'DESAFIO',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=challenge+contest+competition&color=orange',
        model_name: 'Flash Speed v2',
        author_name: '@communitybr',
        views_count: 255,
        likes_count: 60,
        featured_order: 122,
      },
      {
        title: 'Mesa-Redonda com Convidados',
        description: 'Convite para discussão com 3 convidados sobre um tema polêmico leve.',
        prompt_template:
          'Convite de mesa-redonda: tema da discussão, nome dos 3 convidados com área de atuação, data e formato de perguntas da audiência enviadas antes.',
        category: 'colaboracao',
        media_type: 'imagem',
        badge: 'MESA-REDONDA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=panel+discussion+guests&color=gray',
        model_name: 'Magic Canvas Ultra',
        author_name: '@eventpro',
        views_count: 230,
        likes_count: 54,
        featured_order: 123,
      },
      {
        title: 'Cápsula Trocando de Canal',
        description: 'Vídeo curto em que o criador grava no canal do colega e vice-versa.',
        prompt_template:
          'Anúncio de troca de canal: "hoje eu gravo no canal dele, ele grava no meu", retratos trocados com setas cruzadas e data de publicação dupla.',
        category: 'colaboracao',
        media_type: 'video',
        badge: 'TROCA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=channel+swap+exchange&color=blue',
        model_name: 'Flash Speed v2',
        author_name: '@colabhouse',
        views_count: 215,
        likes_count: 50,
        featured_order: 124,
      },
      {
        title: 'Repostagem de Collab com Crédito',
        description: 'Template de repost respeitando crédito correto do parceiro.',
        prompt_template:
          'Template de repostagem com crédito: arte original do parceiro em destaque, "original por @fulano" legível, link do post original e convite para conhecer o canal do parceiro.',
        category: 'colaboracao',
        media_type: 'imagem',
        badge: 'CRÉDITO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=share+credit+original&color=green',
        model_name: 'Magic Canvas Ultra',
        author_name: '@communitybr',
        views_count: 200,
        likes_count: 46,
        featured_order: 125,
      },
      {
        title: 'Kit de Collab para Parceiro',
        description: 'Pacote de artes prontas que o parceiro usa para divulgar a collab.',
        prompt_template:
          'Kit de divulgação de collab: 3 artes no mesmo visual (story, feed, capítulo) com espaço para o nome do parceiro e data, prontas para ele só preencher e postar.',
        category: 'colaboracao',
        media_type: 'imagem',
        badge: 'KIT',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=media+kit+partners&color=cyan',
        model_name: 'Magic Canvas Ultra',
        author_name: '@adsdaily',
        views_count: 185,
        likes_count: 43,
        featured_order: 126,
      },
      {
        title: 'Perguntas para o Parceiro',
        description: 'Carrossel de perguntas divertidas respondidas pelos dois criadores.',
        prompt_template:
          'Carrossel de perguntas em dupla: pergunta grande no slide, resposta do criador A de um lado e do criador B do outro, discordâncias leves mantidas.',
        category: 'colaboracao',
        media_type: 'geral',
        badge: 'DUP',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=duo+questions+answers&color=yellow',
        model_name: 'Flash Speed v2',
        author_name: '@storytellerbr',
        views_count: 170,
        likes_count: 40,
        featured_order: 127,
      },

      // --- TENDÊNCIA ---
      {
        title: 'Pauta do Momento no Nicho',
        description: 'Post opinativo sobre o assunto que está bombando agora no nicho.',
        prompt_template:
          'Post de pauta do momento: assunto quente no título, posição honesta em 2 linhas com "sei/não sei ainda", convite de debate nos comentários — sem prometer certeza que não existe.',
        category: 'tendencia',
        media_type: 'geral',
        badge: 'HOT',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=trending+topic+hot&color=red',
        model_name: 'Flash Speed v2',
        author_name: '@trendwatchbr',
        views_count: 340,
        likes_count: 84,
        featured_order: 128,
      },
      {
        title: 'Áudio Viral Adaptado',
        description: 'Roteiro para adaptar o áudio do momento para o seu tipo de conteúdo.',
        prompt_template:
          'Roteiro para áudio viral: marcação de cena sincronizada com a batida do áudio, adaptação para o nicho do criador e aviso de crédito do áudio original.',
        category: 'tendencia',
        media_type: 'video',
        badge: 'ÁUDIO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=viral+audio+trend&color=purple',
        model_name: 'Flash Speed v2',
        author_name: '@trendwatchbr',
        views_count: 300,
        likes_count: 72,
        featured_order: 129,
      },
      {
        title: 'Explicando o Meme do Momento',
        description: 'Post que explica o meme que todo mundo está usando, para quem chegou agora.',
        prompt_template:
          'Post "explicando o meme": origem do meme em uma frase, por que todo mundo está usando e exemplo de como usar no nicho — tom leve, sem humilhar quem não sabe.',
        category: 'tendencia',
        media_type: 'imagem',
        badge: 'MEME',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=meme+explained+funny&color=orange',
        model_name: 'Magic Canvas Ultra',
        author_name: '@socialproof',
        views_count: 275,
        likes_count: 66,
        featured_order: 130,
      },
      {
        title: 'Formato que Está Sendo Adaptado',
        description: 'Análise do formato viral do momento e como adaptar sem copiar.',
        prompt_template:
          'Análise de formato viral: o que o formato tem de essência, o que é só estética, e 2 ideias de adaptação própria do criador — sem copiar 1:1.',
        category: 'tendencia',
        media_type: 'geral',
        badge: 'ANÁLISE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=format+analysis+adapt&color=blue',
        model_name: 'Magic Canvas Ultra',
        author_name: '@trendwatchbr',
        views_count: 250,
        likes_count: 60,
        featured_order: 131,
      },
      {
        title: 'Previsão Honesta de Tendência',
        description: 'Palpite sinalizado como palpite sobre o que ainda vai crescer.',
        prompt_template:
          'Post de previsão de tendência: "isso é palpite, não certeza" no título, 2 sinais que fundamentam o palpite e o que faria o criador mudar de opinião.',
        category: 'tendencia',
        media_type: 'geral',
        badge: 'PALPITE',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=forecast+prediction+chart&color=green',
        model_name: 'Flash Speed v2',
        author_name: '@trendwatchbr',
        views_count: 225,
        likes_count: 52,
        featured_order: 132,
      },
      {
        title: 'Antes que Acabe: Trend em Carrossel',
        description: 'Carrossel rápido pegando a trend enquanto ela ainda rende alcance.',
        prompt_template:
          'Carrossel de trend rápida: 4 slides aproveitando o formato do momento, último slide com CTA de salvar antes que a trend passe.',
        category: 'tendencia',
        media_type: 'imagem',
        badge: 'RÁPIDO',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=fast+carousel+trend&color=pink',
        model_name: 'Flash Speed v2',
        author_name: '@trendwatchbr',
        views_count: 205,
        likes_count: 48,
        featured_order: 133,
      },
      {
        title: 'Trend Adaptada para Quem Chegou Agora',
        description: 'Versão da trend para audiência nova, sem assumir contexto anterior.',
        prompt_template:
          'Post de trend para iniciantes: contexto mínimo em 1 linha, o que a trend significa e como acompanhar sem se sentir perdido — tom acolhedor.',
        category: 'tendencia',
        media_type: 'geral',
        badge: 'INICIANTE',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=beginner+friendly+guide&color=cyan',
        model_name: 'Flash Speed v2',
        author_name: '@communitybr',
        views_count: 185,
        likes_count: 42,
        featured_order: 134,
      },
      {
        title: 'Fim da Trend: Retrospectiva',
        description: 'Post de retrospectiva do que a trend rendeu e o que fica de lição.',
        prompt_template:
          'Retrospectiva de trend: o que a trend rendeu em números reais, o que faria diferente e o que fica de aprendizado para a próxima — sem inventar resultado.',
        category: 'tendencia',
        media_type: 'geral',
        badge: 'RETROSPECTIVA',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=retrospective+review+wrap&color=gray',
        model_name: 'Magic Canvas Ultra',
        author_name: '@trendwatchbr',
        views_count: 170,
        likes_count: 38,
        featured_order: 135,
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
      // deixar o problema visível no apply (padrão da 0052).
      const probe = app.findRecordsByFilter('labs_templates', "category = 'bastidor'", '', 1, 0)
      if (!probe || probe.length === 0) {
        throw new Error('migração 0054: nenhum template foi inserido e nenhum foi encontrado')
      }
    }
  },
  (app) => {
    // Down: remove apenas os templates inseridos por esta migração
    try {
      const coll = app.findCollectionByNameOrId('labs_templates')
      if (!coll) return
      const titles = [
        'Setup de Gravação Revelado',
        'Processo Criativo em 4 Etapas',
        'Antes da Câmera Ligar',
        'Erros de Gravação Engraçados',
        'Dia de Edição Maratonada',
        'Rotina Real de Segunda-feira',
        'Como Faço a Thumbnail',
        'Caixa Chegou: Unboxing Interno',
        'Convite de Collab para Colega do Nicho',
        'Live em Par: Divulgação Dupla',
        'Desafio Entre Criadores',
        'Mesa-Redonda com Convidados',
        'Cápsula Trocando de Canal',
        'Repostagem de Collab com Crédito',
        'Kit de Collab para Parceiro',
        'Perguntas para o Parceiro',
        'Pauta do Momento no Nicho',
        'Áudio Viral Adaptado',
        'Explicando o Meme do Momento',
        'Formato que Está Sendo Adaptado',
        'Previsão Honesta de Tendência',
        'Antes que Acabe: Trend em Carrossel',
        'Trend Adaptada para Quem Chegou Agora',
        'Fim da Trend: Retrospectiva',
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
