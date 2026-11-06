import pb from '@/lib/pocketbase/client'
import { EventItem, EventAttendee, EventCategory, EventMessage } from '@/types'

export interface CreateEventData {
  title: string
  description?: string
  event_date: string // ISO string
  category: EventCategory
  image?: File
  link?: string
  community?: string
  is_paid?: boolean
  price_cents?: number
  is_live?: boolean
  is_live_stream?: boolean
  stream_platform?: 'twitch' | 'kick' | 'youtube'
  stream_channel?: string
}

export interface UpdateEventData {
  title?: string
  description?: string
  event_date?: string
  category?: EventCategory
  image?: File | null
  link?: string
  community?: string
  is_cancelled?: boolean
  is_paid?: boolean
  price_cents?: number
  is_live?: boolean
  is_live_stream?: boolean
  stream_platform?: 'twitch' | 'kick' | 'youtube'
  stream_channel?: string
}

/** Cria um novo evento */
export const createEvent = async (data: CreateEventData): Promise<EventItem> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  formData.append('creator', currentUserId)
  formData.append('title', data.title)
  formData.append('description', data.description || '')
  formData.append('event_date', data.event_date)
  formData.append('category', data.category)
  if (data.link) formData.append('link', data.link)
  if (data.community) formData.append('community', data.community)
  if (data.image) formData.append('image', data.image)
  formData.append('attendees_count', '1') // Criador já começa como participante
  formData.append('is_cancelled', 'false')
  if (data.is_paid !== undefined) formData.append('is_paid', String(data.is_paid))
  if (data.price_cents !== undefined) formData.append('price_cents', String(data.price_cents))
  const isLiveFlag = data.is_live !== undefined ? data.is_live : data.is_live_stream
  if (isLiveFlag !== undefined) formData.append('is_live', String(isLiveFlag))
  if (data.stream_platform) formData.append('stream_platform', data.stream_platform)
  if (data.stream_channel) formData.append('stream_channel', data.stream_channel)

  const event = await pb.collection('events').create<EventItem>(formData, {
    expand: 'creator,community',
  })

  // Criar presença inicial do criador
  try {
    await pb.collection('event_attendees').create({
      event: event.id,
      user: currentUserId,
      is_paid_ticket: false,
      price_cents: 0,
    })
  } catch {
    // ignore
  }

  return event
}

/** Atualiza evento existente (apenas criador) */
export const updateEvent = async (id: string, data: UpdateEventData): Promise<EventItem> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const formData = new FormData()
  if (data.title !== undefined) formData.append('title', data.title)
  if (data.description !== undefined) formData.append('description', data.description)
  if (data.event_date !== undefined) formData.append('event_date', data.event_date)
  if (data.category !== undefined) formData.append('category', data.category)
  if (data.link !== undefined) formData.append('link', data.link)
  if (data.community !== undefined) formData.append('community', data.community)
  if (data.is_cancelled !== undefined) formData.append('is_cancelled', String(data.is_cancelled))
  if (data.image) formData.append('image', data.image)
  if (data.is_paid !== undefined) formData.append('is_paid', String(data.is_paid))
  if (data.price_cents !== undefined) formData.append('price_cents', String(data.price_cents))
  const isLiveFlag = data.is_live !== undefined ? data.is_live : data.is_live_stream
  if (isLiveFlag !== undefined) formData.append('is_live', String(isLiveFlag))
  if (data.stream_platform !== undefined) formData.append('stream_platform', data.stream_platform)
  if (data.stream_channel !== undefined) formData.append('stream_channel', data.stream_channel)

  return await pb.collection('events').update<EventItem>(id, formData, {
    expand: 'creator,community',
  })
}

/** Cancela evento */
export const cancelEvent = async (id: string): Promise<EventItem> => {
  return await updateEvent(id, { is_cancelled: true })
}

/** Lista todos os eventos com expansão do criador e comunidade */
export const getEvents = async (options?: {
  communityId?: string
  category?: string
  creatorId?: string
}): Promise<EventItem[]> => {
  const filters: string[] = []
  if (options?.communityId) filters.push(`community='${options.communityId}'`)
  if (options?.category) filters.push(`category='${options.category}'`)
  if (options?.creatorId) filters.push(`creator='${options.creatorId}'`)

  const res = await pb.collection('events').getList<EventItem>(1, 100, {
    filter: filters.join(' && '),
    sort: 'event_date',
    expand: 'creator,community',
  })
  return res.items
}

/** Verifica se o usuário tem lembrete ativo para o evento */
export const checkHasEventReminder = async (eventId: string): Promise<boolean> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb
      .collection('event_reminders')
      .getFirstListItem(`event='${eventId}' && user='${currentUserId}'`)
    return true
  } catch {
    return false
  }
}

/** Toggle lembrete "Avise-me" de evento */
export const toggleEventReminder = async (eventId: string): Promise<{ reminded: boolean }> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  try {
    const existing = await pb
      .collection('event_reminders')
      .getFirstListItem(`event='${eventId}' && user='${currentUserId}'`)
    await pb.collection('event_reminders').delete(existing.id)
    return { reminded: false }
  } catch {
    await pb.collection('event_reminders').create({
      event: eventId,
      user: currentUserId,
      notified: false,
    })
    return { reminded: true }
  }
}

/** Processa lembretes pendentes de eventos que já começaram ou estão ao vivo */
export const checkAndNotifyEventReminders = async (): Promise<void> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return
  try {
    const reminders = await pb.collection('event_reminders').getFullList<{
      id: string
      event: string
      user: string
      notified: boolean
      expand?: { event?: EventItem }
    }>({
      filter: `user='${currentUserId}' && notified=false`,
      expand: 'event',
    })

    const now = new Date().toISOString()
    for (const rem of reminders) {
      const ev = rem.expand?.event
      if (!ev) continue
      const isLive = Boolean(ev.is_live || ev.is_live_stream)
      const eventStartDate = (ev as any).start_date || ev.event_date
      const hasStarted = eventStartDate && eventStartDate <= now

      if (isLive || hasStarted) {
        // Criar notificação para o usuário
        await pb
          .collection('notifications')
          .create({
            user: currentUserId,
            actor: ev.creator || currentUserId,
            type: 'event_reminder',
            post: '',
            read: false,
          })
          .catch(() => {})

        // Marcar lembrete como notificado
        await pb
          .collection('event_reminders')
          .update(rem.id, { notified: true })
          .catch(() => {})
      }
    }
  } catch {
    /* ignore */
  }
}

/** Mensagens do chat do evento */
export const getEventMessages = async (eventId: string): Promise<EventMessage[]> => {
  try {
    const res = await pb.collection('event_messages').getList<EventMessage>(1, 100, {
      filter: `event='${eventId}'`,
      sort: 'created',
      expand: 'user',
    })
    return res.items
  } catch {
    return []
  }
}

/** Enviar mensagem no chat do evento */
export const sendEventMessage = async (eventId: string, message: string): Promise<EventMessage> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const created = await pb.collection('event_messages').create<EventMessage>({
    event: eventId,
    user: currentUserId,
    content: message.trim(),
  })

  return pb.collection('event_messages').getOne<EventMessage>(created.id, {
    expand: 'user',
  })
}

/** Compra simulada de ingresso de evento */
export async function purchaseEventTicket(
  eventId: string,
  paymentMethod?: string,
): Promise<{ success: boolean }> {
  const currentUserId = pb.authStore.model?.id
  if (!currentUserId) throw new Error('Faça login para adquirir o ingresso')

  const ev = await pb.collection('events').getOne<EventItem>(eventId)
  const priceCents = ev.price_cents || 0

  // Se o método for ctlabs_cash, debita do saldo
  if (paymentMethod === 'ctlabs_cash') {
    const { debitCtlabsCashBalance } = await import('@/services/payments')
    await debitCtlabsCashBalance(priceCents, `Ingresso do evento: ${ev.title}`)
  }

  // Verifica se já existe registro de attendee
  try {
    const existing = await pb
      .collection('event_attendees')
      .getFirstListItem(`event="${eventId}" && user="${currentUserId}"`)
    if (existing) {
      await pb.collection('event_attendees').update(existing.id, {
        is_paid: true,
        price_cents: priceCents,
        payment_method: paymentMethod || 'pix',
      })
      return { success: true }
    }
  } catch {
    // Registro não existe ainda, cria novo
  }

  await pb.collection('event_attendees').create({
    event: eventId,
    user: currentUserId,
    is_paid: true,
    price_cents: priceCents,
    payment_method: paymentMethod || 'pix',
  })

  // Atualiza contador de presença do evento
  const currentCount = ev.attendees_count || 0
  await pb.collection('events').update(eventId, {
    attendees_count: currentCount + 1,
  })

  return { success: true }
}

/** Resumo financeiro de ingressos vendidos por um criador */
export async function getEventTicketsRevenue(
  creatorId: string,
): Promise<{ totalCents: number; paidCount: number }> {
  try {
    const events = await pb.collection('events').getFullList<EventItem>({
      filter: `creator="${creatorId}"`,
      fields: 'id',
    })

    if (!events.length) return { totalCents: 0, paidCount: 0 }

    const eventIds = events.map((e) => e.id)
    const filterParts = eventIds.map((id) => `event="${id}"`).join(' || ')
    const attendees = await pb.collection('event_attendees').getFullList<{
      is_paid?: boolean
      price_cents?: number
    }>({
      filter: `(${filterParts}) && is_paid=true`,
    })

    const totalCents = attendees.reduce((acc, curr) => acc + (curr.price_cents || 0), 0)
    return {
      totalCents,
      paidCount: attendees.length,
    }
  } catch {
    return { totalCents: 0, paidCount: 0 }
  }
}

/** Busca evento por id */
export const getEventById = async (id: string): Promise<EventItem> => {
  return await pb.collection('events').getOne<EventItem>(id, {
    expand: 'creator,community',
  })
}

/** Verifica se o usuário atual está participando */
export const checkIsAttending = async (eventId: string): Promise<boolean> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) return false
  try {
    await pb
      .collection('event_attendees')
      .getFirstListItem(`event='${eventId}' && user='${currentUserId}'`)
    return true
  } catch {
    return false
  }
}

/** Toggle participar/confirmar presença */
export const toggleEventAttendance = async (
  eventId: string,
  purchaseDetails?: { priceCents: number; paymentMethod: string },
): Promise<{ attending: boolean; attendees_count: number }> => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')

  const event = await pb.collection('events').getOne<EventItem>(eventId)
  let attending = false

  try {
    const existing = await pb
      .collection('event_attendees')
      .getFirstListItem<EventAttendee>(`event='${eventId}' && user='${currentUserId}'`)
    await pb.collection('event_attendees').delete(existing.id)
    attending = false
  } catch {
    await pb.collection('event_attendees').create({
      event: eventId,
      user: currentUserId,
      price_cents: purchaseDetails?.priceCents || 0,
      payment_method: purchaseDetails?.paymentMethod || '',
      is_paid_ticket: Boolean(purchaseDetails && purchaseDetails.priceCents > 0),
    })
    attending = true

    // Notificar criador se for ingresso pago ou presença
    if (event.creator && event.creator !== currentUserId) {
      try {
        await pb.collection('notifications').create({
          user: event.creator,
          actor: currentUserId,
          type: purchaseDetails?.priceCents ? 'purchase' : 'event_attendance',
          amount_cents: purchaseDetails?.priceCents || 0,
          read: false,
        })
      } catch {
        /* ignore */
      }
    }
  }

  const newCount = Math.max(0, (event.attendees_count || 0) + (attending ? 1 : -1))
  await pb
    .collection('events')
    .update(eventId, { attendees_count: newCount })
    .catch(() => {})

  return { attending, attendees_count: newCount }
}

/** Métricas de ingressos e receita de um evento específico */
export interface EventTicketStats {
  totalAttendees: number
  paidAttendees: number
  totalRevenueCents: number
  attendees: EventAttendee[]
}

export const getEventTicketStats = async (eventId: string): Promise<EventTicketStats> => {
  try {
    const attendees = await pb.collection('event_attendees').getFullList<EventAttendee>({
      filter: `event='${eventId}'`,
      expand: 'user',
      sort: '-created',
    })
    const paidList = attendees.filter(
      (a) => a.is_paid_ticket || (a.price_cents && a.price_cents > 0),
    )
    const totalRevenueCents = paidList.reduce((sum, a) => sum + (a.price_cents || 0), 0)
    return {
      totalAttendees: attendees.length,
      paidAttendees: paidList.length,
      totalRevenueCents,
      attendees,
    }
  } catch {
    return {
      totalAttendees: 0,
      paidAttendees: 0,
      totalRevenueCents: 0,
      attendees: [],
    }
  }
}

/** Lista participantes de um evento */
export const getEventAttendees = async (eventId: string): Promise<EventAttendee[]> => {
  const res = await pb.collection('event_attendees').getList<EventAttendee>(1, 100, {
    filter: `event='${eventId}'`,
    sort: '-created',
    expand: 'user',
  })
  return res.items
}
