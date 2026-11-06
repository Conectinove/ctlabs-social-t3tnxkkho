/// <reference path="../pb_data/types.d.ts" />

/**
 * Automação: "Relatorio diario de vendas"
 *
 * Agendado para rodar todos os dias às 09:00 (America/Sao_Paulo, UTC-3),
 * que corresponde a 13:00 UTC (expressão cron: "0 13 * * *").
 *
 * PocketBase JSVM scoping rule: Any top-level functions or variables referenced
 * inside callbacks must be self-contained within each callback body.
 */

// 1. Cron Job: "Relatorio diario de vendas"
cronAdd('Relatorio diario de vendas', '0 13 * * *', () => {
  const jobId = 'Relatorio diario de vendas'
  const logger = $app.logger()

  try {
    function formatDateUTC(date) {
      const y = date.getUTCFullYear()
      const m = String(date.getUTCMonth() + 1).padStart(2, '0')
      const d = String(date.getUTCDate()).padStart(2, '0')
      return `${y}-${m}-${d}`
    }

    // Ontem em UTC
    const now = new Date()
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    )
    const dayEndUTC = todayStart
    const dayStartUTC = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000)
    const reportDateStr = formatDateUTC(dayStartUTC)

    const startFilterStr = `${formatDateUTC(dayStartUTC)} 00:00:00`
    const endFilterStr = `${formatDateUTC(dayEndUTC)} 00:00:00`

    logger.info(
      `[${jobId}] Iniciando geração do relatório diário de vendas`,
      'jobId',
      jobId,
      'report_date',
      reportDateStr,
      'start',
      startFilterStr,
      'end',
      endFilterStr,
    )

    const breakdown = {
      subscriptions: {
        count: 0,
        total_cents: 0,
        label: 'Assinaturas de Criador e Premium (simuladas)',
      },
      post_purchases: { count: 0, total_cents: 0, label: 'Desbloqueio de Posts Pagos (simuladas)' },
      bundle_purchases: {
        count: 0,
        total_cents: 0,
        label: 'Pacotes / Bundles de Posts (simuladas)',
      },
      tips: { count: 0, total_cents: 0, label: 'Tips e Doações a Criadores (simuladas)' },
      orders: { count: 0, total_cents: 0, label: 'Marketplace de Produtos (simuladas)' },
      event_attendees: {
        count: 0,
        total_cents: 0,
        label: 'Ingressos de Eventos / Lives (simuladas)',
      },
      group_payments: { count: 0, total_cents: 0, label: 'Acesso a Grupos Pagos (simuladas)' },
    }

    let totalCents = 0
    let transactionsCount = 0
    const creatorsMap = {}

    function creditCreator(creatorId, cents) {
      if (!creatorId || cents <= 0) return
      if (!creatorsMap[creatorId]) {
        creatorsMap[creatorId] = {
          userId: creatorId,
          username: '',
          name: '',
          total_cents: 0,
          transactions_count: 0,
        }
      }
      creatorsMap[creatorId].total_cents += cents
      creatorsMap[creatorId].transactions_count += 1
    }

    // 1. SUBSCRIPTIONS
    try {
      const subRecords = $app.findRecordsByFilter(
        'subscriptions',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < subRecords.length; i++) {
        const rec = subRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.subscriptions.count += 1
        breakdown.subscriptions.total_cents += price
        totalCents += price
        transactionsCount += 1

        const creatorId = rec.getString('creator')
        if (creatorId) {
          creditCreator(creatorId, price)
        }
      }
    } catch (err) {
      logger.warn(`[${jobId}] Subscriptions: ${err?.message || err}`)
    }

    // 2. POST_PURCHASES
    try {
      const postPurchaseRecords = $app.findRecordsByFilter(
        'post_purchases',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < postPurchaseRecords.length; i++) {
        const rec = postPurchaseRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.post_purchases.count += 1
        breakdown.post_purchases.total_cents += price
        totalCents += price
        transactionsCount += 1

        const postId = rec.getString('post')
        if (postId) {
          try {
            const postRec = $app.findRecordById('posts', postId)
            const authorId = postRec.getString('author')
            if (authorId) creditCreator(authorId, price)
          } catch (_) {}
        }
      }
    } catch (err) {
      logger.warn(`[${jobId}] Post_purchases: ${err?.message || err}`)
    }

    // 3. BUNDLE_PURCHASES
    try {
      const bundlePurchaseRecords = $app.findRecordsByFilter(
        'bundle_purchases',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < bundlePurchaseRecords.length; i++) {
        const rec = bundlePurchaseRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.bundle_purchases.count += 1
        breakdown.bundle_purchases.total_cents += price
        totalCents += price
        transactionsCount += 1

        const bundleId = rec.getString('bundle')
        if (bundleId) {
          try {
            const bundleRec = $app.findRecordById('post_bundles', bundleId)
            const authorId = bundleRec.getString('author')
            if (authorId) creditCreator(authorId, price)
          } catch (_) {}
        }
      }
    } catch (err) {
      logger.warn(`[${jobId}] Bundle_purchases: ${err?.message || err}`)
    }

    // 4. TIPS
    try {
      const tipRecords = $app.findRecordsByFilter(
        'tips',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < tipRecords.length; i++) {
        const rec = tipRecords[i]
        const amount = rec.getInt('amount_cents') || 0
        breakdown.tips.count += 1
        breakdown.tips.total_cents += amount
        totalCents += amount
        transactionsCount += 1

        const creatorId = rec.getString('creator')
        if (creatorId) creditCreator(creatorId, amount)
      }
    } catch (err) {
      logger.warn(`[${jobId}] Tips: ${err?.message || err}`)
    }

    // 5. ORDERS
    try {
      const orderRecords = $app.findRecordsByFilter(
        'orders',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < orderRecords.length; i++) {
        const rec = orderRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.orders.count += 1
        breakdown.orders.total_cents += price
        totalCents += price
        transactionsCount += 1

        const sellerId = rec.getString('seller')
        if (sellerId) creditCreator(sellerId, price)
      }
    } catch (err) {
      logger.warn(`[${jobId}] Orders: ${err?.message || err}`)
    }

    // 6. EVENT_ATTENDEES
    try {
      const attendeeRecords = $app.findRecordsByFilter(
        'event_attendees',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < attendeeRecords.length; i++) {
        const rec = attendeeRecords[i]
        const price = rec.getInt('price_cents') || 0
        const isPaid = rec.getBool('is_paid_ticket') || price > 0
        if (isPaid && price > 0) {
          breakdown.event_attendees.count += 1
          breakdown.event_attendees.total_cents += price
          totalCents += price
          transactionsCount += 1

          const eventId = rec.getString('event')
          if (eventId) {
            try {
              const evRec = $app.findRecordById('events', eventId)
              const creatorId = evRec.getString('creator')
              if (creatorId) creditCreator(creatorId, price)
            } catch (_) {}
          }
        }
      }
    } catch (err) {
      logger.warn(`[${jobId}] Event_attendees: ${err?.message || err}`)
    }

    // 7. GROUP_PAYMENTS
    try {
      const groupPayRecords = $app.findRecordsByFilter(
        'group_payments',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < groupPayRecords.length; i++) {
        const rec = groupPayRecords[i]
        const amount = rec.getInt('amount_cents') || 0
        breakdown.group_payments.count += 1
        breakdown.group_payments.total_cents += amount
        totalCents += amount
        transactionsCount += 1

        const groupId = rec.getString('group')
        if (groupId) {
          try {
            const gRec = $app.findRecordById('groups', groupId)
            const ownerId = gRec.getString('owner')
            if (ownerId) creditCreator(ownerId, amount)
          } catch (_) {}
        }
      }
    } catch (err) {
      logger.warn(`[${jobId}] Group_payments: ${err?.message || err}`)
    }

    // Top 5 criadores
    const topCreatorsList = Object.keys(creatorsMap).map((id) => creatorsMap[id])
    topCreatorsList.sort((a, b) => b.total_cents - a.total_cents)
    const top5 = topCreatorsList.slice(0, 5)

    for (let i = 0; i < top5.length; i++) {
      const item = top5[i]
      try {
        const u = $app.findRecordById('users', item.userId)
        if (u) {
          item.username = u.getString('username') || u.getString('name') || item.userId
          item.name = u.getString('name') || item.username
        }
      } catch (_) {
        item.username = item.userId
      }
    }

    const totalBRL = (totalCents / 100).toFixed(2).replace('.', ',')

    const summary = [
      `📊 RELATÓRIO DIÁRIO DE VENDAS SIMULADAS • CTLABS SOCIAL`,
      `Data de Referência: ${reportDateStr} (UTC)`,
      `Total Geral: R$ ${totalBRL} (simulado)`,
      `Total de Transações: ${transactionsCount}`,
      ``,
      `--- Detalhamento por Fonte (Valores Simulados) ---`,
      `• Assinaturas (Premium/Criador): ${breakdown.subscriptions.count} venda(s) • R$ ${(breakdown.subscriptions.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Desbloqueio de Posts Pagos: ${breakdown.post_purchases.count} venda(s) • R$ ${(breakdown.post_purchases.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Pacotes de Posts (Bundles): ${breakdown.bundle_purchases.count} venda(s) • R$ ${(breakdown.bundle_purchases.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Gorjetas e Doações (Tips): ${breakdown.tips.count} envio(s) • R$ ${(breakdown.tips.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Pedidos no Marketplace: ${breakdown.orders.count} venda(s) • R$ ${(breakdown.orders.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Ingressos de Eventos: ${breakdown.event_attendees.count} ingresso(s) • R$ ${(breakdown.event_attendees.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Grupos Pagos: ${breakdown.group_payments.count} assinatura(s) • R$ ${(breakdown.group_payments.total_cents / 100).toFixed(2).replace('.', ',')}`,
      ``,
      `--- Top Criadores/Vendedores do Dia ---`,
      top5.length > 0
        ? top5
            .map(
              (c, idx) =>
                `${idx + 1}. @${c.username} (${c.name || 'Sem nome'}): R$ ${(c.total_cents / 100).toFixed(2).replace('.', ',')} (${c.transactions_count} transações)`,
            )
            .join('\n')
        : `Nenhuma venda direcionada a criadores específicos no período.`,
      ``,
      `* Nota: Todos os valores exibidos são SIMULADOS para fins de teste e demonstração da plataforma.`,
    ].join('\n')

    // Persistir na coleção daily_sales_reports (idempotente por report_date)
    const reportDateFormatted = `${reportDateStr} 00:00:00.000Z`
    const reportsColl = $app.findCollectionByNameOrId('daily_sales_reports')

    let reportRecord = null
    try {
      const existing = $app.findRecordsByFilter(
        'daily_sales_reports',
        `report_date >= '${reportDateStr} 00:00:00' && report_date <= '${reportDateStr} 23:59:59'`,
        '-created',
        1,
        0,
      )
      if (existing && existing.length > 0) {
        reportRecord = existing[0]
      }
    } catch (_) {}

    if (!reportRecord) {
      reportRecord = new Record(reportsColl)
      reportRecord.set('report_date', reportDateFormatted)
    }

    reportRecord.set('total_cents', totalCents)
    reportRecord.set('transactions_count', transactionsCount)
    reportRecord.set('breakdown', breakdown)
    reportRecord.set('top_creators', top5)
    reportRecord.set('summary', summary)

    $app.save(reportRecord)

    logger.info(
      `[${jobId}] Relatório diário de vendas concluído com sucesso`,
      'jobId',
      jobId,
      'report_date',
      reportDateStr,
      'recordId',
      reportRecord.id,
      'total_cents',
      totalCents,
      'transactions_count',
      transactionsCount,
    )
  } catch (cronErr) {
    logger.error(
      `[${jobId}] Erro ao executar job cron`,
      'jobId',
      jobId,
      'error',
      cronErr?.message || String(cronErr),
    )
  }
})

// 2. Endpoint administrativo para trigger manual
routerAdd('POST', '/backend/v1/reports/daily-sales/run', (e) => {
  const jobId = 'Relatorio diario de vendas'
  const logger = $app.logger()

  try {
    function formatDateUTC(date) {
      const y = date.getUTCFullYear()
      const m = String(date.getUTCMonth() + 1).padStart(2, '0')
      const d = String(date.getUTCDate()).padStart(2, '0')
      return `${y}-${m}-${d}`
    }

    let reportDateStr = null
    const reqInfo = e.requestInfo()
    if (reqInfo && reqInfo.body && reqInfo.body.date) {
      reportDateStr = String(reqInfo.body.date).trim()
    }

    let dayStartUTC
    let dayEndUTC

    if (reportDateStr) {
      const parts = reportDateStr.split('-').map(Number)
      dayStartUTC = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0))
      dayEndUTC = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1, 0, 0, 0, 0))
    } else {
      const now = new Date()
      const todayStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
      )
      dayEndUTC = todayStart
      dayStartUTC = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000)
      reportDateStr = formatDateUTC(dayStartUTC)
    }

    const startFilterStr = `${formatDateUTC(dayStartUTC)} 00:00:00`
    const endFilterStr = `${formatDateUTC(dayEndUTC)} 00:00:00`

    logger.info(
      `[${jobId} Manual] Gerando relatório diário de vendas`,
      'jobId',
      jobId,
      'report_date',
      reportDateStr,
      'start',
      startFilterStr,
      'end',
      endFilterStr,
    )

    const breakdown = {
      subscriptions: {
        count: 0,
        total_cents: 0,
        label: 'Assinaturas de Criador e Premium (simuladas)',
      },
      post_purchases: { count: 0, total_cents: 0, label: 'Desbloqueio de Posts Pagos (simuladas)' },
      bundle_purchases: {
        count: 0,
        total_cents: 0,
        label: 'Pacotes / Bundles de Posts (simuladas)',
      },
      tips: { count: 0, total_cents: 0, label: 'Tips e Doações a Criadores (simuladas)' },
      orders: { count: 0, total_cents: 0, label: 'Marketplace de Produtos (simuladas)' },
      event_attendees: {
        count: 0,
        total_cents: 0,
        label: 'Ingressos de Eventos / Lives (simuladas)',
      },
      group_payments: { count: 0, total_cents: 0, label: 'Acesso a Grupos Pagos (simuladas)' },
    }

    let totalCents = 0
    let transactionsCount = 0
    const creatorsMap = {}

    function creditCreator(creatorId, cents) {
      if (!creatorId || cents <= 0) return
      if (!creatorsMap[creatorId]) {
        creatorsMap[creatorId] = {
          userId: creatorId,
          username: '',
          name: '',
          total_cents: 0,
          transactions_count: 0,
        }
      }
      creatorsMap[creatorId].total_cents += cents
      creatorsMap[creatorId].transactions_count += 1
    }

    // 1. SUBSCRIPTIONS
    try {
      const subRecords = $app.findRecordsByFilter(
        'subscriptions',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < subRecords.length; i++) {
        const rec = subRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.subscriptions.count += 1
        breakdown.subscriptions.total_cents += price
        totalCents += price
        transactionsCount += 1

        const creatorId = rec.getString('creator')
        if (creatorId) creditCreator(creatorId, price)
      }
    } catch (err) {
      logger.warn(`[${jobId} Manual] Subscriptions: ${err?.message || err}`)
    }

    // 2. POST_PURCHASES
    try {
      const postPurchaseRecords = $app.findRecordsByFilter(
        'post_purchases',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < postPurchaseRecords.length; i++) {
        const rec = postPurchaseRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.post_purchases.count += 1
        breakdown.post_purchases.total_cents += price
        totalCents += price
        transactionsCount += 1

        const postId = rec.getString('post')
        if (postId) {
          try {
            const postRec = $app.findRecordById('posts', postId)
            const authorId = postRec.getString('author')
            if (authorId) creditCreator(authorId, price)
          } catch (_) {}
        }
      }
    } catch (err) {
      logger.warn(`[${jobId} Manual] Post_purchases: ${err?.message || err}`)
    }

    // 3. BUNDLE_PURCHASES
    try {
      const bundlePurchaseRecords = $app.findRecordsByFilter(
        'bundle_purchases',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < bundlePurchaseRecords.length; i++) {
        const rec = bundlePurchaseRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.bundle_purchases.count += 1
        breakdown.bundle_purchases.total_cents += price
        totalCents += price
        transactionsCount += 1

        const bundleId = rec.getString('bundle')
        if (bundleId) {
          try {
            const bundleRec = $app.findRecordById('post_bundles', bundleId)
            const authorId = bundleRec.getString('author')
            if (authorId) creditCreator(authorId, price)
          } catch (_) {}
        }
      }
    } catch (err) {
      logger.warn(`[${jobId} Manual] Bundle_purchases: ${err?.message || err}`)
    }

    // 4. TIPS
    try {
      const tipRecords = $app.findRecordsByFilter(
        'tips',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < tipRecords.length; i++) {
        const rec = tipRecords[i]
        const amount = rec.getInt('amount_cents') || 0
        breakdown.tips.count += 1
        breakdown.tips.total_cents += amount
        totalCents += amount
        transactionsCount += 1

        const creatorId = rec.getString('creator')
        if (creatorId) creditCreator(creatorId, amount)
      }
    } catch (err) {
      logger.warn(`[${jobId} Manual] Tips: ${err?.message || err}`)
    }

    // 5. ORDERS
    try {
      const orderRecords = $app.findRecordsByFilter(
        'orders',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < orderRecords.length; i++) {
        const rec = orderRecords[i]
        const price = rec.getInt('price_cents') || 0
        breakdown.orders.count += 1
        breakdown.orders.total_cents += price
        totalCents += price
        transactionsCount += 1

        const sellerId = rec.getString('seller')
        if (sellerId) creditCreator(sellerId, price)
      }
    } catch (err) {
      logger.warn(`[${jobId} Manual] Orders: ${err?.message || err}`)
    }

    // 6. EVENT_ATTENDEES
    try {
      const attendeeRecords = $app.findRecordsByFilter(
        'event_attendees',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < attendeeRecords.length; i++) {
        const rec = attendeeRecords[i]
        const price = rec.getInt('price_cents') || 0
        const isPaid = rec.getBool('is_paid_ticket') || price > 0
        if (isPaid && price > 0) {
          breakdown.event_attendees.count += 1
          breakdown.event_attendees.total_cents += price
          totalCents += price
          transactionsCount += 1

          const eventId = rec.getString('event')
          if (eventId) {
            try {
              const evRec = $app.findRecordById('events', eventId)
              const creatorId = evRec.getString('creator')
              if (creatorId) creditCreator(creatorId, price)
            } catch (_) {}
          }
        }
      }
    } catch (err) {
      logger.warn(`[${jobId} Manual] Event_attendees: ${err?.message || err}`)
    }

    // 7. GROUP_PAYMENTS
    try {
      const groupPayRecords = $app.findRecordsByFilter(
        'group_payments',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (let i = 0; i < groupPayRecords.length; i++) {
        const rec = groupPayRecords[i]
        const amount = rec.getInt('amount_cents') || 0
        breakdown.group_payments.count += 1
        breakdown.group_payments.total_cents += amount
        totalCents += amount
        transactionsCount += 1

        const groupId = rec.getString('group')
        if (groupId) {
          try {
            const gRec = $app.findRecordById('groups', groupId)
            const ownerId = gRec.getString('owner')
            if (ownerId) creditCreator(ownerId, amount)
          } catch (_) {}
        }
      }
    } catch (err) {
      logger.warn(`[${jobId} Manual] Group_payments: ${err?.message || err}`)
    }

    // Top 5 criadores
    const topCreatorsList = Object.keys(creatorsMap).map((id) => creatorsMap[id])
    topCreatorsList.sort((a, b) => b.total_cents - a.total_cents)
    const top5 = topCreatorsList.slice(0, 5)

    for (let i = 0; i < top5.length; i++) {
      const item = top5[i]
      try {
        const u = $app.findRecordById('users', item.userId)
        if (u) {
          item.username = u.getString('username') || u.getString('name') || item.userId
          item.name = u.getString('name') || item.username
        }
      } catch (_) {
        item.username = item.userId
      }
    }

    const totalBRL = (totalCents / 100).toFixed(2).replace('.', ',')

    const summary = [
      `📊 RELATÓRIO DIÁRIO DE VENDAS SIMULADAS • CTLABS SOCIAL`,
      `Data de Referência: ${reportDateStr} (UTC)`,
      `Total Geral: R$ ${totalBRL} (simulado)`,
      `Total de Transações: ${transactionsCount}`,
      ``,
      `--- Detalhamento por Fonte (Valores Simulados) ---`,
      `• Assinaturas (Premium/Criador): ${breakdown.subscriptions.count} venda(s) • R$ ${(breakdown.subscriptions.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Desbloqueio de Posts Pagos: ${breakdown.post_purchases.count} venda(s) • R$ ${(breakdown.post_purchases.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Pacotes de Posts (Bundles): ${breakdown.bundle_purchases.count} venda(s) • R$ ${(breakdown.bundle_purchases.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Gorjetas e Doações (Tips): ${breakdown.tips.count} envio(s) • R$ ${(breakdown.tips.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Pedidos no Marketplace: ${breakdown.orders.count} venda(s) • R$ ${(breakdown.orders.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Ingressos de Eventos: ${breakdown.event_attendees.count} ingresso(s) • R$ ${(breakdown.event_attendees.total_cents / 100).toFixed(2).replace('.', ',')}`,
      `• Grupos Pagos: ${breakdown.group_payments.count} assinatura(s) • R$ ${(breakdown.group_payments.total_cents / 100).toFixed(2).replace('.', ',')}`,
      ``,
      `--- Top Criadores/Vendedores do Dia ---`,
      top5.length > 0
        ? top5
            .map(
              (c, idx) =>
                `${idx + 1}. @${c.username} (${c.name || 'Sem nome'}): R$ ${(c.total_cents / 100).toFixed(2).replace('.', ',')} (${c.transactions_count} transações)`,
            )
            .join('\n')
        : `Nenhuma venda direcionada a criadores específicos no período.`,
      ``,
      `* Nota: Todos os valores exibidos são SIMULADOS para fins de teste e demonstração da plataforma.`,
    ].join('\n')

    const reportDateFormatted = `${reportDateStr} 00:00:00.000Z`
    const reportsColl = $app.findCollectionByNameOrId('daily_sales_reports')

    let reportRecord = null
    try {
      const existing = $app.findRecordsByFilter(
        'daily_sales_reports',
        `report_date >= '${reportDateStr} 00:00:00' && report_date <= '${reportDateStr} 23:59:59'`,
        '-created',
        1,
        0,
      )
      if (existing && existing.length > 0) {
        reportRecord = existing[0]
      }
    } catch (_) {}

    if (!reportRecord) {
      reportRecord = new Record(reportsColl)
      reportRecord.set('report_date', reportDateFormatted)
    }

    reportRecord.set('total_cents', totalCents)
    reportRecord.set('transactions_count', transactionsCount)
    reportRecord.set('breakdown', breakdown)
    reportRecord.set('top_creators', top5)
    reportRecord.set('summary', summary)

    $app.save(reportRecord)

    logger.info(
      `[${jobId} Manual] Relatório diário de vendas concluído com sucesso`,
      'jobId',
      jobId,
      'report_date',
      reportDateStr,
      'recordId',
      reportRecord.id,
      'total_cents',
      totalCents,
      'transactions_count',
      transactionsCount,
    )

    return e.json(200, {
      success: true,
      message: 'Relatório diário de vendas gerado com sucesso!',
      data: {
        recordId: reportRecord.id,
        report_date: reportDateStr,
        total_cents: totalCents,
        transactions_count: transactionsCount,
        breakdown: breakdown,
        top_creators: top5,
        summary: summary,
      },
    })
  } catch (err) {
    return e.json(500, {
      success: false,
      error: 'Falha ao gerar relatório diário: ' + (err?.message || String(err)),
    })
  }
})

// 3. Endpoint para buscar o último relatório
routerAdd('GET', '/backend/v1/reports/daily-sales/latest', (e) => {
  try {
    const list = $app.findRecordsByFilter('daily_sales_reports', 'id != ""', '-report_date', 1, 0)

    if (!list || list.length === 0) {
      return e.json(404, { message: 'Nenhum relatório diário gerado até o momento.' })
    }

    const rec = list[0]
    return e.json(200, {
      id: rec.id,
      report_date: rec.getString('report_date'),
      total_cents: rec.getInt('total_cents'),
      transactions_count: rec.getInt('transactions_count'),
      breakdown: JSON.parse(rec.getString('breakdown') || '{}'),
      top_creators: JSON.parse(rec.getString('top_creators') || '[]'),
      summary: rec.getString('summary'),
      created: rec.getString('created'),
    })
  } catch (err) {
    return e.json(500, {
      error: 'Erro ao buscar último relatório: ' + (err?.message || String(err)),
    })
  }
})
