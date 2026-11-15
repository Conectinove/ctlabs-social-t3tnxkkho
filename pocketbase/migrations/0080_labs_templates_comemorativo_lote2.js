/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0080: insere um novo lote de templates comemorativos em
 * labs_templates (featured_order 184 a 187 — as ordens até 183 já existem).
 * A categoria `comemorativo` já existe no select (migração 0055), então nada
 * do schema é alterado. Idempotente: verifica por título antes de inserir.
 * Down remove exatamente os títulos que o up inseriu.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    const newTemplates = [
      {
        title: 'Dia das Mães: Homenagem',
        description: 'Post de homenagem ao Dia das Mães com história pessoal curta.',
        prompt_template:
          'Post de Dia das Mães: foto ou ilustração acolhedora, uma história pessoal curta em primeira pessoa e convite para a audiência marcar a mãe.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'DIA DAS MÃES',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=mother+flowers+gift&color=pink',
        model_name: 'Magic Canvas Ultra',
        author_name: '@seasonlab',
        views_count: 280,
        likes_count: 66,
        featured_order: 184,
      },
      {
        title: 'Dia dos Namorados: Declaração',
        description: 'Carrossel de declarações curtas para o Dia dos Namorados.',
        prompt_template:
          'Carrossel de Dia dos Namorados: uma frase por slide, visual romântico e CTA para a audiência marcar quem merece a declaração.',
        category: 'comemorativo',
        media_type: 'imagem',
        badge: 'NAMORADOS',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=valentine+hearts+couple&color=red',
        model_name: 'Magic Canvas Ultra',
        author_name: '@festacreator',
        views_count: 260,
        likes_count: 58,
        featured_order: 185,
      },
      {
        title: 'Black Friday: Contagem Regressiva',
        description: 'Story de contagem regressiva para a Black Friday do canal.',
        prompt_template:
          'Sequência de stories de Black Friday: contagem regressiva em 3 telas, oferta real com data de término e lembrete para ativar as notificações.',
        category: 'comemorativo',
        media_type: 'video',
        badge: 'BLACK FRIDAY',
        thumbnail_url:
          'https://img.usecurling.com/p/600/400?q=black+friday+sale+countdown&color=black',
        model_name: 'Flash Speed v2',
        author_name: '@seasonlab',
        views_count: 310,
        likes_count: 79,
        featured_order: 186,
      },
      {
        title: 'Páscoa: Caça aos Ovos Digital',
        description: 'Post interativo de Páscoa com pista de respostas nos comentários.',
        prompt_template:
          'Post de Páscoa interativo: arte com ovos escondidos, pergunta simples para a audiência responder nos comentários e prêmio ou destaque para quem acertar.',
        category: 'comemorativo',
        media_type: 'geral',
        badge: 'PÁSCOA',
        thumbnail_url: 'https://img.usecurling.com/p/600/400?q=easter+eggs+spring&color=yellow',
        model_name: 'Flash Speed v2',
        author_name: '@festacreator',
        views_count: 240,
        likes_count: 61,
        featured_order: 187,
      },
    ]

    for (const tpl of newTemplates) {
      const existing = app.findRecordsByFilter('labs_templates', 'title = {:title}', '', 1, 0, {
        title: tpl.title,
      })
      if (existing && existing.length > 0) continue

      const record = new Record(coll)
      for (const key of Object.keys(tpl)) {
        record.set(key, tpl[key])
      }
      app.save(record)
    }
  },
  (app) => {
    const titles = [
      'Dia das Mães: Homenagem',
      'Dia dos Namorados: Declaração',
      'Black Friday: Contagem Regressiva',
      'Páscoa: Caça aos Ovos Digital',
    ]
    for (const title of titles) {
      const found = app.findRecordsByFilter('labs_templates', 'title = {:title}', '', 10, 0, {
        title,
      })
      for (const rec of found || []) {
        app.delete(rec)
      }
    }
  },
)
