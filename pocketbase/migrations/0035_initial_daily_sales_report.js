/// <reference path="../pb_data/types.d.ts" />

/**
 * Migração 0035: Gera o primeiro relatório diário de vendas simuladas (ontem ou período recente)
 * para a coleção daily_sales_reports, garantindo persistência e histórico inicial.
 */
migrate(
  (app) => {
    const reportsColl = app.findCollectionByNameOrId('daily_sales_reports')
    if (!reportsColl) return

    // Determinar ontem em UTC
    const now = new Date()
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    )
    const dayEndUTC = todayStart
    const dayStartUTC = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000)

    const y = dayStartUTC.getUTCFullYear()
    const m = String(dayStartUTC.getUTCMonth() + 1).padStart(2, '0')
    const d = String(dayStartUTC.getUTCDate()).padStart(2, '0')
    const reportDateStr = `${y}-${m}-${d}`
    const reportDateFormatted = `${reportDateStr} 00:00:00.000Z`

    const startFilterStr = `${reportDateStr} 00:00:00`
    const endFilterStr = `${y}-${String(dayEndUTC.getUTCMonth() + 1).padStart(2, '0')}-${String(dayEndUTC.getUTCDate()).padStart(2, '0')} 00:00:00`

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

    // 1. subscriptions
    try {
      const subRecords = app.findRecordsByFilter(
        'subscriptions',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (const rec of subRecords) {
        const price = rec.getInt('price_cents') || 0
        breakdown.subscriptions.count += 1
        breakdown.subscriptions.total_cents += price
        totalCents += price
        transactionsCount += 1
        const creatorId = rec.getString('creator')
        if (creatorId) creditCreator(creatorId, price)
      }
    } catch (_) {}

    // 2. post_purchases
    try {
      const postPurchases = app.findRecordsByFilter(
        'post_purchases',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (const rec of postPurchases) {
        const price = rec.getInt('price_cents') || 0
        breakdown.post_purchases.count += 1
        breakdown.post_purchases.total_cents += price
        totalCents += price
        transactionsCount += 1
        const postId = rec.getString('post')
        if (postId) {
          try {
            const postRec = app.findRecordById('posts', postId)
            const authorId = postRec.getString('author')
            if (authorId) creditCreator(authorId, price)
          } catch (_) {}
        }
      }
    } catch (_) {}

    // 3. bundle_purchases
    try {
      const bundlePurchases = app.findRecordsByFilter(
        'bundle_purchases',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (const rec of bundlePurchases) {
        const price = rec.getInt('price_cents') || 0
        breakdown.bundle_purchases.count += 1
        breakdown.bundle_purchases.total_cents += price
        totalCents += price
        transactionsCount += 1
        const bundleId = rec.getString('bundle')
        if (bundleId) {
          try {
            const bRec = app.findRecordById('post_bundles', bundleId)
            const authorId = bRec.getString('author')
            if (authorId) creditCreator(authorId, price)
          } catch (_) {}
        }
      }
    } catch (_) {}

    // 4. tips
    try {
      const tipRecords = app.findRecordsByFilter(
        'tips',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (const rec of tipRecords) {
        const amount = rec.getInt('amount_cents') || 0
        breakdown.tips.count += 1
        breakdown.tips.total_cents += amount
        totalCents += amount
        transactionsCount += 1
        const creatorId = rec.getString('creator')
        if (creatorId) creditCreator(creatorId, amount)
      }
    } catch (_) {}

    // 5. orders
    try {
      const orderRecords = app.findRecordsByFilter(
        'orders',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (const rec of orderRecords) {
        const price = rec.getInt('price_cents') || 0
        breakdown.orders.count += 1
        breakdown.orders.total_cents += price
        totalCents += price
        transactionsCount += 1
        const sellerId = rec.getString('seller')
        if (sellerId) creditCreator(sellerId, price)
      }
    } catch (_) {}

    // 6. event_attendees
    try {
      const attendees = app.findRecordsByFilter(
        'event_attendees',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (const rec of attendees) {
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
              const ev = app.findRecordById('events', eventId)
              const creatorId = ev.getString('creator')
              if (creatorId) creditCreator(creatorId, price)
            } catch (_) {}
          }
        }
      }
    } catch (_) {}

    // 7. group_payments
    try {
      const payments = app.findRecordsByFilter(
        'group_payments',
        `created >= '${startFilterStr}' && created < '${endFilterStr}'`,
        '-created',
        5000,
        0,
      )
      for (const rec of payments) {
        const amount = rec.getInt('amount_cents') || 0
        breakdown.group_payments.count += 1
        breakdown.group_payments.total_cents += amount
        totalCents += amount
        transactionsCount += 1
        const groupId = rec.getString('group')
        if (groupId) {
          try {
            const g = app.findRecordById('groups', groupId)
            const ownerId = g.getString('owner')
            if (ownerId) creditCreator(ownerId, amount)
          } catch (_) {}
        }
      }
    } catch (_) {}

    const topCreatorsList = Object.keys(creatorsMap).map((id) => creatorsMap[id])
    topCreatorsList.sort((a, b) => b.total_cents - a.total_cents)
    const top5 = topCreatorsList.slice(0, 5)

    for (const item of top5) {
      try {
        const u = app.findRecordById('users', item.userId)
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

    let reportRecord = null
    try {
      const existing = app.findRecordsByFilter(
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

    app.save(reportRecord)
  },
  (app) => {
    // Rollback opcional
  },
)
