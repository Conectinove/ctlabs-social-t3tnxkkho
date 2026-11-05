import pb from '@/lib/pocketbase/client'
import { EventItem, EventAttendee, EventCategory } from '@/types'

export interface CreateEventData {
  title: string
  description?: string
  event_date: string // ISO string
  category: EventCategory
  image?: File
  link?: string
  community?: string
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

  const event = await pb.collection('events').create<EventItem>(formData, {
    expand: 'creator,community',
  })

  // Criar presença inicial do criador
  try {
    await pb.collection('event_attendees').create({
      event: event.id,
      user: currentUserId,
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
    })
    attending = true
  }

  const newCount = Math.max(0, (event.attendees_count || 0) + (attending ? 1 : -1))
  await pb
    .collection('events')
    .update(eventId, { attendees_count: newCount })
    .catch(() => {})

  return { attending, attendees_count: newCount }
}

/** Lista participantes de um evento */
export const getEventAttendees = async (eventId: string): Promise<EventAttendee[]> => {
  const res = await pb.collection('event_attendees').getList<EventAttendee>(1, 50, {
    filter: `event='${eventId}'`,
    sort: '-created',
    expand: 'user',
  })
  return res.items
}
