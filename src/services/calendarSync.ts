import pb from '@/lib/pocketbase/client'

/**
 * Sync de agendamentos com Google Calendar (conta de DONO, owner mode).
 * O frontend chama o hook /backend/v1/calendar/sync-events, que cria os
 * eventos via $connectors.executeAsOwner — nunca chamamos a API do Google
 * daqui. Sem conexão do dono, cai para o fallback .ics gerado no navegador.
 */

export interface CalendarSyncEventInput {
  post_id: string
  title: string
  description: string
  start_datetime: string
  end_datetime?: string
}

export interface CalendarSyncEventResult {
  ok: boolean
  title?: string
  event_id?: string
  error?: string
}

export interface CalendarSyncResponse {
  ok: boolean
  created?: number
  failed?: number
  not_connected?: boolean
  results?: CalendarSyncEventResult[]
  error?: string
}

export async function syncScheduledPostsToCalendar(
  events: CalendarSyncEventInput[],
): Promise<CalendarSyncResponse> {
  const token = pb.authStore.token
  if (!token) {
    return { ok: false, not_connected: true, error: 'Faça login para sincronizar.' }
  }

  try {
    const res = await fetch('/backend/v1/calendar/sync-events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token,
      },
      body: JSON.stringify({ events }),
    })
    const data = (await res.json().catch(() => null)) as CalendarSyncResponse | null
    if (!res.ok) {
      return {
        ok: false,
        not_connected: data?.not_connected ?? false,
        error: data?.error || `Falha na sincronização (HTTP ${res.status}).`,
      }
    }
    return data || { ok: false, error: 'Resposta vazia do servidor.' }
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Não foi possível falar com o servidor.',
    }
  }
}

// ---------- Fallback: arquivo .ics gerado no navegador ----------

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
}

function icsFold(line: string): string {
  // RFC 5545: linhas de no máximo 75 octets — quebra com CRLF + espaço.
  const chunks: string[] = []
  let rest = line
  while (rest.length > 74) {
    chunks.push(rest.slice(0, 74))
    rest = ' ' + rest.slice(74)
  }
  chunks.push(rest)
  return chunks.join('\r\n')
}

function toIcsDate(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  )
}

export interface IcsEventInput {
  title: string
  description: string
  start_datetime: string
  end_datetime?: string
}

export function downloadIcsFile(
  events: IcsEventInput[],
  filename = 'agendamentos-ctlabs.ics',
): void {
  const now = toIcsDate(new Date().toISOString())
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ctlabs Social//Agendamentos//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  for (const ev of events) {
    const start = toIcsDate(ev.start_datetime)
    const end = ev.end_datetime
      ? toIcsDate(ev.end_datetime)
      : toIcsDate(new Date(new Date(ev.start_datetime).getTime() + 30 * 60 * 1000).toISOString())
    lines.push('BEGIN:VEVENT')
    lines.push(icsFold(`UID:${start}-${icsEscape(ev.title).slice(0, 40)}-${now}@ctlabs`))
    lines.push(icsFold(`DTSTAMP:${now}`))
    lines.push(icsFold(`DTSTART:${start}`))
    lines.push(icsFold(`DTEND:${end}`))
    lines.push(icsFold(`SUMMARY:${icsEscape(ev.title)}`))
    if (ev.description) lines.push(icsFold(`DESCRIPTION:${icsEscape(ev.description)}`))
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
