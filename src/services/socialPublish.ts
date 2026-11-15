// Publicação real do post na conta conectada do usuário (LinkedIn, Telegram,
// Facebook) via app connectors — mesmo canal do envio de e-mail a leads.
// Nada simulado: se a ferramenta falhar, o erro volta para o toast.
import pb from '@/lib/pocketbase/client'
import { execute } from '@/lib/skipConnectors'

export type SocialPublishChannel = 'linkedin' | 'telegram' | 'facebook'

export interface PublishViaConnectorInput {
  post: {
    id: string
    title?: string | null
    content?: string | null
    url?: string | null
  }
  channel: SocialPublishChannel
  /** Telegram: chat/canal de destino informado pelo usuário. */
  telegramChat?: string
}

const PAGE_URL = (postId: string) => `${window.location.origin}/post/${postId}`

const buildText = (post: PublishViaConnectorInput['post']): string => {
  const parts = [post.title?.trim(), post.content?.trim()].filter(Boolean)
  const text = parts.join('\n\n').slice(0, 2500) || 'Confira minha nova publicação.'
  return `${text}\n\n${post.url || PAGE_URL(post.id)}`
}

export const CHANNEL_LABEL: Record<SocialPublishChannel, string> = {
  linkedin: 'LinkedIn',
  telegram: 'Telegram',
  facebook: 'Facebook',
}

/** Registra o compartilhamento no log existente (coleção share_event). */
export const recordShareEvent = async (
  postId: string,
  channel: SocialPublishChannel,
): Promise<void> => {
  const auth = pb.authStore.record
  await pb.collection('share_event').create({
    post: postId,
    shared_by: auth?.id,
    channel,
  })
}

const requireOk = (result: { successful: boolean; error: string | null }) => {
  if (!result.successful) {
    throw new Error(result.error || 'A rede social recusou a publicação.')
  }
}

const publishToLinkedIn = async (text: string) => {
  const result = await execute('LINKEDIN_CREATE_LINKED_IN_POST', {
    commentary: text,
    visibility: 'PUBLIC',
    lifecycleState: 'PUBLISHED',
  })
  requireOk(result)
}

const publishToTelegram = async (text: string, chat?: string) => {
  const result = await execute('TELEGRAM_SEND_MESSAGE', {
    chat_id: chat?.trim() || undefined,
    text,
  })
  requireOk(result)
}

const publishToFacebook = async (text: string) => {
  // Facebook Page: a ferramenta exige page_id — sem página conectada o erro
  // real da API volta ao usuário (convite honesto, nunca sucesso falso).
  const result = await execute('FACEBOOK_CREATE_POST', { message: text })
  requireOk(result)
}

/**
 * Publica o post na rede escolhida usando a conta conectada do usuário.
 * Lança com a mensagem real da ferramenta em caso de falha.
 */
export const publishPostViaConnector = async (
  input: PublishViaConnectorInput,
): Promise<{ channel: SocialPublishChannel }> => {
  const text = buildText(input.post)
  if (input.channel === 'linkedin') await publishToLinkedIn(text)
  else if (input.channel === 'telegram') await publishToTelegram(text, input.telegramChat)
  else await publishToFacebook(text)
  await recordShareEvent(input.post.id, input.channel)
  return { channel: input.channel }
}
