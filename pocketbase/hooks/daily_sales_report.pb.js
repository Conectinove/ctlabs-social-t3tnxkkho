/// <reference path="../pb_data/types.d.ts" />

/**
 * Automação: "Relatorio diario de vendas"
 *
 * Agendado para rodar diariamente às 09:00 (UTC-3 America/Sao_Paulo),
 * correspondente a 13:00 UTC (expressão cron: '0 13 * * *').
 *
 * Consolida todas as vendas simuladas das últimas 24h:
 * 1. subscriptions (assinaturas VIP / criador)
 * 2. post_purchases (desbloqueios avulsos de posts)
 * 3. bundle_purchases (pacotes de posts)
 * 4. tips (gorjetas/doações a criadores)
 * 5. orders (compras no marketplace)
 * 6. event_attendees (ingressos de eventos pagos)
 * 7. group_payments (acesso a grupos pagos)
 * 8. instagram (vendas atribuídas a posts distribuídos no Instagram)
 *
 * Persiste na coleção 'daily_sales_reports' com índice único em report_date.
 */

// 1. Cron automation diária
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
      `[${jobId}] Iniciando consolidação diária de vendas simuladas`,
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
      instagram: {
        count: 0,
        total_cents: 0,
        label: 'Vendas Atribuídas ao Instagram (simuladas)',
      },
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

            if (postRec.getBool('shared_to_instagram')) {
              breakdown.instagram.count += 1
              breakdown.instagram.total_cents += price
            }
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

        const postId = rec.getString('post')
        if (postId) {
          try {
            const postRec = $app.findRecordById('posts', postId)
            if (postRec.getBool('shared_to_instagram')) {
              breakdown.instagram.count += 1
              breakdown.instagram.total_cents += amount
            }
          } catch (_) {}
        }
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
        const total = rec.getInt('total_cents') || 0
        breakdown.orders.count += 1
        breakdown.orders.total_cents += total
        totalCents += total
        transactionsCount += 1

        const sellerId = rec.getString('seller')
        if (sellerId) creditCreator(sellerId, total)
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
        if (price > 0 || rec.getBool('is_paid_ticket')) {
          breakdown.event_attendees.count += 1
          breakdown.event_attendees.total_cents += price
          totalCents += price
          transactionsCount += 1

          const eventId = rec.getString('event')
          if (eventId) {
            try {
              const ev = $app.findRecordById('events', eventId)
              const creatorId = ev.getString('creator')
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
      `• Vendas Atribuídas ao Instagram: ${breakdown.instagram.count} conversão(ões) • R$ ${(breakdown.instagram.total_cents / 100).toFixed(2).replace('.', ',')}`,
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
    logger.error(`[${jobId}] Erro ao executar job cron: ${cronErr?.message || String(cronErr)}`)
  }
})

// 2. Endpoint administrativo para trigger manual
routerAdd('POST', '/backend/v1/reports/daily-sales/run', (e) => {
  const jobId = 'Relatorio diario de vendas Manual'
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
      `[${jobId}] Iniciando consolidação diária manual`,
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
      instagram: {
        count: 0,
        total_cents: 0,
        label: 'Vendas Atribuídas ao Instagram (simuladas)',
      },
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

    // Subscriptions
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
    } catch (_) {}

    // Post purchases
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

            if (postRec.getBool('shared_to_instagram')) {
              breakdown.instagram.count += 1
              breakdown.instagram.total_cents += price
            }
          } catch (_) {}
        }
      }
    } catch (_) {}

    // Bundle purchases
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
    } catch (_) {}

    // Tips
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

        const postId = rec.getString('post')
        if (postId) {
          try {
            const postRec = $app.findRecordById('posts', postId)
            if (postRec.getBool('shared_to_instagram')) {
              breakdown.instagram.count += 1
              breakdown.instagram.total_cents += amount
            }
          } catch (_) {}
        }
      }
    } catch (_) {}

    // Orders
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
        const total = rec.getInt('total_cents') || 0
        breakdown.orders.count += 1
        breakdown.orders.total_cents += total
        totalCents += total
        transactionsCount += 1

        const sellerId = rec.getString('seller')
        if (sellerId) creditCreator(sellerId, total)
      }
    } catch (_) {}

    // Event attendees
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
        if (price > 0 || rec.getBool('is_paid_ticket')) {
          breakdown.event_attendees.count += 1
          breakdown.event_attendees.total_cents += price
          totalCents += price
          transactionsCount += 1

          const eventId = rec.getString('event')
          if (eventId) {
            try {
              const ev = $app.findRecordById('events', eventId)
              const creatorId = ev.getString('creator')
              if (creatorId) creditCreator(creatorId, price)
            } catch (_) {}
          }
        }
      }
    } catch (_) {}

    // Group payments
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
    } catch (_) {}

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
      `• Vendas Atribuídas ao Instagram: ${breakdown.instagram.count} conversão(ões) • R$ ${(breakdown.instagram.total_cents / 100).toFixed(2).replace('.', ',')}`,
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

    return e.json(200, {
      success: true,
      message: 'Relatório diário de vendas gerado com sucesso!',
      data: {
        recordId: reportRecord.id,
        report_date: reportDateStr,
        total_cents: totalCents,
        transactions_count: transactionsCount,
        breakdown,
        top_creators: top5,
        summary,
      },
    })
  } catch (err) {
    return e.json(500, {
      success: false,
      error: 'Falha ao gerar relatório diário: ' + (err?.message || String(err)),
    })
  }
})

// 3. Endpoint para buscar o último relatório diário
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

// 4. Endpoint com filtro por período
routerAdd('GET', '/backend/v1/reports/daily-sales', (e) => {
  try {
    const from = e.request?.url?.query?.from || ''
    const to = e.request?.url?.query?.to || ''
    let filter = 'id != ""'
    if (from) {
      filter += ` && report_date >= '${from} 00:00:00'`
    }
    if (to) {
      filter += ` && report_date <= '${to} 23:59:59'`
    }

    const list = $app.findRecordsByFilter('daily_sales_reports', filter, '-report_date', 100, 0)
    const items = list.map((rec) => ({
      id: rec.id,
      report_date: rec.getString('report_date'),
      total_cents: rec.getInt('total_cents'),
      transactions_count: rec.getInt('transactions_count'),
      breakdown: JSON.parse(rec.getString('breakdown') || '{}'),
      top_creators: JSON.parse(rec.getString('top_creators') || '[]'),
      summary: rec.getString('summary'),
      created: rec.getString('created'),
    }))

    return e.json(200, { items })
  } catch (err) {
    return e.json(500, {
      error: 'Erro ao listar relatórios diários: ' + (err?.message || String(err)),
    })
  }
})
