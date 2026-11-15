/// <reference path="../pb_data/types.d.ts" />

/**
 * Sync de posts agendados com o Google Calendar da CONTA DE DONO (owner mode).
 * O navegador NÃO chama o Google: este hook cria cada evento via
 * $connectors.executeAsOwner('googlecalendar', 'GOOGLECALENDAR_CREATE_EVENT', ...).
 * Sem a conexão do dono ativa, responde ok:false com o motivo — o frontend
 * mantém o fallback .ics gerado no navegador. Nenhum número inventado.
 */
routerAdd(
  'POST',
  '/backend/v1/calendar/sync-events',
  (e) => {
    const authRecord = e.auth
    if (!authRecord || !authRecord.id) {
      return e.json(401, { error: 'Autenticação necessária para sincronizar com o Calendar.' })
    }

    const info = e.requestInfo()
    const body = info.body || {}
    const events = Array.isArray(body.events) ? body.events : []
    if (events.length === 0) {
      return e.json(400, { error: 'Nenhum evento informado para sincronizar.' })
    }
    if (events.length > 100) {
      return e.json(400, { error: 'Sincronize até 100 agendamentos por vez.' })
    }

    const results = []
    let created = 0
    let failed = 0
    let notConnected = false

    for (const ev of events) {
      const summary = String(ev.title || 'Publicação agendada — Ctlabs Social').slice(0, 300)
      const description = String(ev.description || '').slice(0, 4000)
      const start = String(ev.start_datetime || '')
      const end = String(ev.end_datetime || '')
      const timezone = ev.timezone ? String(ev.timezone) : undefined

      if (!start) {
        results.push({ ok: false, title: summary, error: 'Evento sem data/hora de início.' })
        failed += 1
        continue
      }

      try {
        if (
          typeof $connectors === 'undefined' ||
          typeof $connectors.executeAsOwner !== 'function'
        ) {
          notConnected = true
          results.push({
            ok: false,
            title: summary,
            error: 'Conectores indisponíveis neste backend.',
          })
          failed += 1
          continue
        }

        const args = {
          summary,
          description,
          start_datetime: start,
          calendar_id: 'primary',
          timezone,
        }
        if (end) args.end_datetime = end

        const res = $connectors.executeAsOwner(
          'googlecalendar',
          'GOOGLECALENDAR_CREATE_EVENT',
          args,
        )

        if (res && res.successful) {
          const data = res.data && (res.data.response_data || res.data)
          let eventId = ''
          if (data) {
            if (typeof data.id === 'string') eventId = data.id
            else if (typeof data.event_id === 'string') eventId = data.event_id
          }
          created += 1
          results.push({ ok: true, title: summary, event_id: eventId })
        } else {
          const rawErr = res && res.error
          const msg =
            typeof rawErr === 'string'
              ? rawErr
              : rawErr
                ? JSON.stringify(rawErr)
                : 'Falha ao criar o evento no Calendar.'
          if (/not_connected|unauthorized|token|connect/i.test(msg)) notConnected = true
          failed += 1
          results.push({ ok: false, title: summary, error: msg })
        }
      } catch (err) {
        const msg = (err && (err.message || String(err))) || 'Erro desconhecido no Calendar.'
        if (/not_connected|unauthorized|token|connect/i.test(msg)) notConnected = true
        failed += 1
        results.push({ ok: false, title: summary, error: msg })
      }
    }

    return e.json(200, { ok: created > 0, created, failed, not_connected: notConnected, results })
  },
  $apis.requireAuth(),
)
