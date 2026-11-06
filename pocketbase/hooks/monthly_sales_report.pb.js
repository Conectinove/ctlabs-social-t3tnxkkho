/// <reference path="../pb_data/types.d.ts" />

/**
 * Automação: "Relatorio mensal de vendas"
 *
 * Agendado para rodar no dia 1º de cada mês às 09:00 (UTC-3 America/Sao_Paulo),
 * correspondente a 13:00 UTC (expressão cron: '0 13 1 * *').
 *
 * Consolida todas as vendas simuladas do mês de referência (por padrão, o mês anterior):
 * 1. subscriptions
 * 2. post_purchases (incluindo atribuição a Instagram)
 * 3. bundle_purchases
 * 4. tips
 * 5. orders
 * 6. event_attendees
 * 7. group_payments
 * 8. instagram
 *
 * Persiste na coleção 'monthly_sales_reports' de forma idempotente por report_month (1º do mês).
 */

// 1. Cron automation mensal: dia 1º de cada mês às 09:00 UTC-3 (13:00 UTC)
cronAdd('Relatorio mensal de vendas', '0 13 1 * *', () => {
  const jobId = 'Relatorio mensal de vendas'
  const logger = $app.logger()

  try {
    const now = new Date()
    const curYear = now.getUTCFullYear()
    const curMonth = now.getUTCMonth() + 1 // 1..12
    let y = curYear
    let m = curMonth - 1
    if (m === 0) {
      y = curYear - 1
      m = 12
    }

    const monthStr = `${y}-${String(m).padStart(2, '0')}`
    const monthStartUTC = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0))
    const nextMonthStartUTC =
      m === 12
        ? new Date(Date.UTC(y + 1, 0, 1, 0, 0, 0, 0))
        : new Date(Date.UTC(y, m, 1, 0, 0, 0, 0))

    function formatDateUTC(d) {
      const yr = d.getUTCFullYear()
      const mo = String(d.getUTCMonth() + 1).padStart(2, '0')
      const da = String(d.getUTCDate()).padStart(2, '0')
      return `${yr}-${mo}-${da}`
    }

    const startFilterStr = `${formatDateUTC(monthStartUTC)} 00:00:00`
    const endFilterStr = `${formatDateUTC(nextMonthStartUTC)} 00:00:00`

    logger.info(
      `[${jobId}] Iniciando consolidação mensal de vendas simuladas`,
      'jobId',
      jobId,
      'month',
      monthStr,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
    const top10 = topCreatorsList.slice(0, 10)

    for (let i = 0; i < top10.length; i++) {
      const item = top10[i]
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

    let prevYear = y
    let prevMonth = m - 1
    if (prevMonth === 0) {
      prevYear = y - 1
      prevMonth = 12
    }
    const prevMonthDateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01 00:00:00`

    let prevComparison = {
      previous_month_key: `${prevYear}-${String(prevMonth).padStart(2, '0')}`,
      previous_total_cents: 0,
      previous_transactions_count: 0,
      growth_revenue_percent: 0,
      growth_transactions_percent: 0,
      has_previous_data: false,
    }

    try {
      const prevList = $app.findRecordsByFilter(
        'monthly_sales_reports',
        `report_month >= '${prevMonthDateStr}' && report_month <= '${prevMonthDateStr.replace('00:00:00', '23:59:59')}'`,
        '-created',
        1,
        0,
      )
      if (prevList && prevList.length > 0) {
        const p = prevList[0]
        const prevCents = p.getInt('total_cents') || 0
        const prevCount = p.getInt('transactions_count') || 0
        prevComparison.previous_total_cents = prevCents
        prevComparison.previous_transactions_count = prevCount
        prevComparison.has_previous_data = true

        if (prevCents > 0) {
          prevComparison.growth_revenue_percent = Math.round(
            ((totalCents - prevCents) / prevCents) * 100,
          )
        } else if (totalCents > 0) {
          prevComparison.growth_revenue_percent = 100
        }

        if (prevCount > 0) {
          prevComparison.growth_transactions_percent = Math.round(
            ((transactionsCount - prevCount) / prevCount) * 100,
          )
        } else if (transactionsCount > 0) {
          prevComparison.growth_transactions_percent = 100
        }
      }
    } catch (_) {}

    const totalBRL = (totalCents / 100).toFixed(2).replace('.', ',')

    const summary = [
      `📊 RELATÓRIO MENSAL DE VENDAS SIMULADAS • CTLABS SOCIAL`,
      `Mês de Referência: ${monthStr} (UTC)`,
      `Total Geral do Mês: R$ ${totalBRL} (simulado)`,
      `Total de Transações: ${transactionsCount}`,
      ``,
      `--- Comparação com o Mês Anterior (${prevComparison.previous_month_key}) ---`,
      prevComparison.has_previous_data
        ? `• Receita: R$ ${(prevComparison.previous_total_cents / 100).toFixed(2).replace('.', ',')} → R$ ${totalBRL} (${prevComparison.growth_revenue_percent >= 0 ? '+' : ''}${prevComparison.growth_revenue_percent}%)\n• Transações: ${prevComparison.previous_transactions_count} → ${transactionsCount} (${prevComparison.growth_transactions_percent >= 0 ? '+' : ''}${prevComparison.growth_transactions_percent}%)`
        : `• Sem histórico consolidado do mês anterior para comparação.`,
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
      `--- Top Criadores/Vendedores do Mês ---`,
      top10.length > 0
        ? top10
            .map(
              (c, idx) =>
                `${idx + 1}. @${c.username} (${c.name || 'Sem nome'}): R$ ${(c.total_cents / 100).toFixed(2).replace('.', ',')} (${c.transactions_count} transações)`,
            )
            .join('\n')
        : `Nenhuma venda direcionada a criadores específicos no período.`,
      ``,
      `* Nota: Todos os valores exibidos são SIMULADOS para fins de teste e demonstração da plataforma.`,
    ].join('\n')

    const reportMonthFormatted = `${monthStr}-01 00:00:00.000Z`
    const reportsColl = $app.findCollectionByNameOrId('monthly_sales_reports')

    let reportRecord = null
    try {
      const existing = $app.findRecordsByFilter(
        'monthly_sales_reports',
        `report_month >= '${monthStr}-01 00:00:00' && report_month <= '${monthStr}-01 23:59:59'`,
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
      reportRecord.set('report_month', reportMonthFormatted)
    }

    reportRecord.set('month_key', monthStr)
    reportRecord.set('total_cents', totalCents)
    reportRecord.set('transactions_count', transactionsCount)
    reportRecord.set('breakdown', breakdown)
    reportRecord.set('top_creators', top10)
    reportRecord.set('previous_month_comparison', prevComparison)
    reportRecord.set('summary', summary)

    $app.save(reportRecord)

    logger.info(
      `[${jobId}] Relatório mensal de vendas concluído com sucesso`,
      'month',
      monthStr,
      'recordId',
      reportRecord.id,
      'total_cents',
      totalCents,
      'transactions_count',
      transactionsCount,
    )
  } catch (cronErr) {
    logger.error(`[${jobId}] Erro no job cron mensal: ${cronErr?.message || String(cronErr)}`)
  }
})

// 2. Endpoint administrativo para trigger manual do mensal
routerAdd('POST', '/backend/v1/reports/monthly-sales/run', (e) => {
  const jobId = 'Relatorio mensal de vendas Manual'
  const logger = $app.logger()

  try {
    const now = new Date()
    let y = null
    let m = null

    const reqInfo = e.requestInfo()
    if (reqInfo && reqInfo.body) {
      if (reqInfo.body.year) y = Number(reqInfo.body.year)
      if (reqInfo.body.month) m = Number(reqInfo.body.month)
      if (reqInfo.body.month_key) {
        const parts = String(reqInfo.body.month_key).split('-').map(Number)
        if (parts.length === 2) {
          y = parts[0]
          m = parts[1]
        }
      }
    }

    if (!y || !m) {
      y = now.getUTCFullYear()
      m = now.getUTCMonth() + 1
    }

    const monthStr = `${y}-${String(m).padStart(2, '0')}`
    const monthStartUTC = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0))
    const nextMonthStartUTC =
      m === 12
        ? new Date(Date.UTC(y + 1, 0, 1, 0, 0, 0, 0))
        : new Date(Date.UTC(y, m, 1, 0, 0, 0, 0))

    function formatDateUTC(d) {
      const yr = d.getUTCFullYear()
      const mo = String(d.getUTCMonth() + 1).padStart(2, '0')
      const da = String(d.getUTCDate()).padStart(2, '0')
      return `${yr}-${mo}-${da}`
    }

    const startFilterStr = `${formatDateUTC(monthStartUTC)} 00:00:00`
    const endFilterStr = `${formatDateUTC(nextMonthStartUTC)} 00:00:00`

    logger.info(
      `[${jobId}] Executando consolidação manual`,
      'month',
      monthStr,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
        10000,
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
    const top10 = topCreatorsList.slice(0, 10)

    for (let i = 0; i < top10.length; i++) {
      const item = top10[i]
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

    let prevYear = y
    let prevMonth = m - 1
    if (prevMonth === 0) {
      prevYear = y - 1
      prevMonth = 12
    }
    const prevMonthDateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01 00:00:00`

    let prevComparison = {
      previous_month_key: `${prevYear}-${String(prevMonth).padStart(2, '0')}`,
      previous_total_cents: 0,
      previous_transactions_count: 0,
      growth_revenue_percent: 0,
      growth_transactions_percent: 0,
      has_previous_data: false,
    }

    try {
      const prevList = $app.findRecordsByFilter(
        'monthly_sales_reports',
        `report_month >= '${prevMonthDateStr}' && report_month <= '${prevMonthDateStr.replace('00:00:00', '23:59:59')}'`,
        '-created',
        1,
        0,
      )
      if (prevList && prevList.length > 0) {
        const p = prevList[0]
        const prevCents = p.getInt('total_cents') || 0
        const prevCount = p.getInt('transactions_count') || 0
        prevComparison.previous_total_cents = prevCents
        prevComparison.previous_transactions_count = prevCount
        prevComparison.has_previous_data = true

        if (prevCents > 0) {
          prevComparison.growth_revenue_percent = Math.round(
            ((totalCents - prevCents) / prevCents) * 100,
          )
        } else if (totalCents > 0) {
          prevComparison.growth_revenue_percent = 100
        }

        if (prevCount > 0) {
          prevComparison.growth_transactions_percent = Math.round(
            ((transactionsCount - prevCount) / prevCount) * 100,
          )
        } else if (transactionsCount > 0) {
          prevComparison.growth_transactions_percent = 100
        }
      }
    } catch (_) {}

    const totalBRL = (totalCents / 100).toFixed(2).replace('.', ',')

    const summary = [
      `📊 RELATÓRIO MENSAL DE VENDAS SIMULADAS • CTLABS SOCIAL`,
      `Mês de Referência: ${monthStr} (UTC)`,
      `Total Geral do Mês: R$ ${totalBRL} (simulado)`,
      `Total de Transações: ${transactionsCount}`,
      ``,
      `--- Comparação com o Mês Anterior (${prevComparison.previous_month_key}) ---`,
      prevComparison.has_previous_data
        ? `• Receita: R$ ${(prevComparison.previous_total_cents / 100).toFixed(2).replace('.', ',')} → R$ ${totalBRL} (${prevComparison.growth_revenue_percent >= 0 ? '+' : ''}${prevComparison.growth_revenue_percent}%)\n• Transações: ${prevComparison.previous_transactions_count} → ${transactionsCount} (${prevComparison.growth_transactions_percent >= 0 ? '+' : ''}${prevComparison.growth_transactions_percent}%)`
        : `• Sem histórico consolidado do mês anterior para comparação.`,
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
      `--- Top Criadores/Vendedores do Mês ---`,
      top10.length > 0
        ? top10
            .map(
              (c, idx) =>
                `${idx + 1}. @${c.username} (${c.name || 'Sem nome'}): R$ ${(c.total_cents / 100).toFixed(2).replace('.', ',')} (${c.transactions_count} transações)`,
            )
            .join('\n')
        : `Nenhuma venda direcionada a criadores específicos no período.`,
      ``,
      `* Nota: Todos os valores exibidos são SIMULADOS para fins de teste e demonstração da plataforma.`,
    ].join('\n')

    const reportMonthFormatted = `${monthStr}-01 00:00:00.000Z`
    const reportsColl = $app.findCollectionByNameOrId('monthly_sales_reports')

    let reportRecord = null
    try {
      const existing = $app.findRecordsByFilter(
        'monthly_sales_reports',
        `report_month >= '${monthStr}-01 00:00:00' && report_month <= '${monthStr}-01 23:59:59'`,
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
      reportRecord.set('report_month', reportMonthFormatted)
    }

    reportRecord.set('month_key', monthStr)
    reportRecord.set('total_cents', totalCents)
    reportRecord.set('transactions_count', transactionsCount)
    reportRecord.set('breakdown', breakdown)
    reportRecord.set('top_creators', top10)
    reportRecord.set('previous_month_comparison', prevComparison)
    reportRecord.set('summary', summary)

    $app.save(reportRecord)

    return e.json(200, {
      success: true,
      message: 'Relatório mensal de vendas gerado com sucesso!',
      data: {
        recordId: reportRecord.id,
        report_month: reportMonthFormatted,
        month_key: monthStr,
        total_cents: totalCents,
        transactions_count: transactionsCount,
        breakdown,
        top_creators: top10,
        previous_month_comparison: prevComparison,
        summary,
      },
    })
  } catch (err) {
    return e.json(500, {
      success: false,
      error: 'Falha ao gerar relatório mensal: ' + (err?.message || String(err)),
    })
  }
})

// 3. Endpoint para buscar o último relatório mensal
routerAdd('GET', '/backend/v1/reports/monthly-sales/latest', (e) => {
  try {
    const list = $app.findRecordsByFilter(
      'monthly_sales_reports',
      'id != ""',
      '-report_month',
      1,
      0,
    )

    if (!list || list.length === 0) {
      return e.json(404, { message: 'Nenhum relatório mensal gerado até o momento.' })
    }

    const rec = list[0]
    return e.json(200, {
      id: rec.id,
      report_month: rec.getString('report_month'),
      month_key: rec.getString('month_key'),
      total_cents: rec.getInt('total_cents'),
      transactions_count: rec.getInt('transactions_count'),
      breakdown: JSON.parse(rec.getString('breakdown') || '{}'),
      top_creators: JSON.parse(rec.getString('top_creators') || '[]'),
      previous_month_comparison: JSON.parse(rec.getString('previous_month_comparison') || '{}'),
      summary: rec.getString('summary'),
      created: rec.getString('created'),
    })
  } catch (err) {
    return e.json(500, {
      error: 'Erro ao buscar último relatório mensal: ' + (err?.message || String(err)),
    })
  }
})

// 4. Listar relatórios mensais
routerAdd('GET', '/backend/v1/reports/monthly-sales', (e) => {
  try {
    const list = $app.findRecordsByFilter(
      'monthly_sales_reports',
      'id != ""',
      '-report_month',
      24,
      0,
    )
    const items = list.map((rec) => ({
      id: rec.id,
      report_month: rec.getString('report_month'),
      month_key: rec.getString('month_key'),
      total_cents: rec.getInt('total_cents'),
      transactions_count: rec.getInt('transactions_count'),
      breakdown: JSON.parse(rec.getString('breakdown') || '{}'),
      top_creators: JSON.parse(rec.getString('top_creators') || '[]'),
      previous_month_comparison: JSON.parse(rec.getString('previous_month_comparison') || '{}'),
      summary: rec.getString('summary'),
      created: rec.getString('created'),
    }))

    return e.json(200, { items })
  } catch (err) {
    return e.json(500, {
      error: 'Erro ao listar relatórios mensais: ' + (err?.message || String(err)),
    })
  }
})
