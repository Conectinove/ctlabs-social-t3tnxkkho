/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0057 (corretiva): as duas migrações 0056 inseriram 12 + 12
 * templates da categoria `lancamento` AMBOS com featured_order 160–171.
 * Esta migração renumera os 12 templates da wave2 (identificados por título)
 * para featured_order 172–183, de modo que os 24 fiquem com ordem única.
 * Idempotente: apenas grava featured_order quando o valor atual difere do
 * alvo (uma segunda execução é no-op). Não altera schema.
 * Down restaura a numeração original (160–171) dos mesmos títulos.
 */
migrate(
  (app) => {
    const coll = app.findCollectionByNameOrId('labs_templates')
    if (!coll) return

    // Títulos da wave2, na ordem original de inserção (160→171), que passam
    // a ocupar 172→183.
    const wave2Titles = [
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

    let renumbered = 0
    let missing = 0
    for (let i = 0; i < wave2Titles.length; i++) {
      const target = 172 + i
      try {
        const records = app.findRecordsByFilter(
          'labs_templates',
          "title = '" + wave2Titles[i].replace(/'/g, "''") + "'",
          '',
          1,
          0,
        )
        if (!records || records.length === 0) {
          missing++
          continue
        }
        const record = records[0]
        if (record.getInt('featured_order') !== target) {
          record.set('featured_order', target)
          app.save(record)
          renumbered++
        }
      } catch (_err) {
        // Erro individual não interrompe os demais
      }
    }
    if (missing > 0) {
      console.log(
        'migração 0057: ' + missing + ' template(s) da wave2 não encontrado(s) por título',
      )
    }
    console.log(
      'migração 0057: ' + renumbered + ' template(s) renumerado(s) para featured_order 172–183',
    )
  },
  (app) => {
    // Down: restaura a numeração original 160–171 da wave2
    const wave2Titles = [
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
    for (let i = 0; i < wave2Titles.length; i++) {
      try {
        const records = app.findRecordsByFilter(
          'labs_templates',
          "title = '" + wave2Titles[i].replace(/'/g, "''") + "'",
          '',
          1,
          0,
        )
        if (records && records.length > 0) {
          records[0].set('featured_order', 160 + i)
          app.save(records[0])
        }
      } catch (_err) {}
    }
  },
)
