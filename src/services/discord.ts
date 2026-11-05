import pb from '@/lib/pocketbase/client'

export interface TestDiscordResult {
  success: boolean
  message: string
}

/**
 * Envia uma mensagem de teste para o webhook do Discord através do backend pb_hooks.
 */
export const testDiscordWebhook = async (webhookUrl: string): Promise<TestDiscordResult> => {
  const url = webhookUrl.trim()
  if (!url) {
    throw new Error('Informe a URL do webhook do Discord.')
  }

  if (
    !url.startsWith('https://discord.com/api/webhooks/') &&
    !url.startsWith('https://discordapp.com/api/webhooks/') &&
    !url.startsWith('https://ptb.discord.com/api/webhooks/') &&
    !url.startsWith('https://canary.discord.com/api/webhooks/')
  ) {
    throw new Error(
      'URL inválida. O webhook do Discord deve começar com https://discord.com/api/webhooks/...',
    )
  }

  const response = await pb.send<TestDiscordResult>('/backend/v1/discord/test', {
    method: 'POST',
    body: { webhookUrl: url },
  })

  return response
}
