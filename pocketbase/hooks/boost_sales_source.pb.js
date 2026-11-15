/// <reference path="../pb_data/types.d.ts" />

/**
 * Fonte de receita "boosts": impulsionamentos de publicações pagos com Ctlabs Cash
 * (SIMULADO — créditos internos). Consumida pelo relatório diário de vendas como a
 * 9ª fonte, ao lado das 8 existentes (subscriptions, post_purchases, bundle_purchases,
 * tips, orders, event_attendees, group_payments, instagram).
 *
 * IMPORTANTE (JSVM do PocketBase): NENHUMA declaração top-level além do cronAdd é
 * permitida — toda a lógica fica inline dentro do corpo do callback do cron.
 */

cronAdd('Boosts no relatorio diario', '*/30 * * * *', () => {
  const logger = $app.logger()
  try {
    function fmtUTC(date) {
      const y = date.getUTCFullYear()
      const m = String(date.getUTCMonth() + 1).padStart(2, '0')
      const d = String(date.getUTCDate()).padStart(2, '0')
      return `${y}-${m}-${d}`
    }

    const days = [fmtUTC(new Date()), fmtUTC(new Date(Date.now() - 24 * 60 * 60 * 1000))]

    for (const reportDateStr of days) {
      // Somatório dos impulsionamentos do dia
      const records = $app.findRecordsByFilter(
        'boost_transactions',
        `created >= '${reportDateStr} 00:00:00' && created <= '${reportDateStr} 23:59:59'`,
        '-created',
        5000,
        0,
      )
      let count = 0
      let totalCents = 0
      for (let i = 0; i < records.length; i++) {
        count += 1
        totalCents += records[i].getInt('cost_cents') || 0
      }

      // Relatório do dia (pode não existir ainda — antes do primeiro cron de vendas)
      let report = null
      try {
        const existing = $app.findRecordsByFilter(
          'daily_sales_reports',
          `report_date >= '${reportDateStr} 00:00:00' && report_date <= '${reportDateStr} 23:59:59'`,
          '-created',
          1,
          0,
        )
        if (existing && existing.length > 0) report = existing[0]
      } catch (_) {}

      // Sem relatório e sem boosts no dia: nada a fazer (não inventa registro)
      if (!report && count === 0) continue

      if (!report) {
        // Cria o registro do dia apenas com a fonte boosts (o cron diário completa as demais depois)
        const coll = $app.findCollectionByNameOrId('daily_sales_reports')
        report = new Record(coll)
        report.set('report_date', `${reportDateStr} 00:00:00.000Z`)
        report.set('total_cents', 0)
        report.set('transactions_count', 0)
        report.set('breakdown', {})
        report.set('top_creators', [])
        report.set(
          'summary',
          'Relatório parcial: apenas impulsionamentos (demais fontes consolidam no cron diário).',
        )
        $app.save(report)
      }

      const rawBreakdown = report.getString('breakdown')
      const breakdown =
        typeof rawBreakdown === 'string' ? JSON.parse(rawBreakdown || '{}') : rawBreakdown || {}

      const prevEntry = breakdown['boosts']
      const prevBoost = prevEntry || { count: 0, total_cents: 0 }
      const boostLabel =
        (prevEntry && prevEntry.label) || 'Impulsionamento de Publicações (simuladas)'

      // Ajusta os totais: remove o valor anterior de boosts e soma o atual
      let totalCentsNew = (report.getInt('total_cents') || 0) - (prevBoost.total_cents || 0)
      let txNew = (report.getInt('transactions_count') || 0) - (prevBoost.count || 0)
      totalCentsNew += totalCents
      txNew += count

      breakdown['boosts'] = { count: count, total_cents: totalCents, label: boostLabel }
      report.set('breakdown', breakdown)
      report.set('total_cents', totalCentsNew)
      report.set('transactions_count', txNew)
      $app.save(report)
    }
  } catch (err) {
    logger.error(`[Boosts no relatorio diario] Erro: ${err?.message || String(err)}`)
  }
})
