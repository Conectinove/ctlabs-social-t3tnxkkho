// Studio de imagens IA do /labs: geração real via OpenAI do PRÓPRIO USUÁRIO
// (execute OPENAI_CREATE_IMAGE), variações de prompt via chat da própria OpenAI.
// Honestidade: sem OpenAI conectada → erro tipado + convite com ConnectorButton.
// Nada de imagem placeholder fake. Nenhum áudio/vídeo aqui (não existe na plataforma).
import { execute } from '@/lib/skipConnectors'
import pb from '@/lib/pocketbase/client'
import { isAiNotConnected, NOT_CONNECTED_HINT } from '@/components/labs/labsAiJson'
import { AssistantChatError, streamAssistantChat } from '@/services/assistantAgent'

export class ImageStudioError extends Error {
  readonly kind: 'not-connected' | 'failed'
  constructor(kind: 'not-connected' | 'failed', message: string) {
    super(message)
    this.name = 'ImageStudioError'
    this.kind = kind
  }
}

export const IMAGE_SIZES = [
  { id: '1024x1024', label: 'Quadrado', hint: '1:1 · feed' },
  { id: '1024x1792', label: 'Retrato', hint: '9:16 · stories' },
  { id: '1792x1024', label: 'Paisagem', hint: '16:9 · banner' },
] as const

export const IMAGE_QUALITIES = [
  { id: 'standard', label: 'Standard', hint: 'mais rápido' },
  { id: 'hd', label: 'HD', hint: 'mais detalhe' },
] as const

export type ImageSizeId = (typeof IMAGE_SIZES)[number]['id']
export type ImageQualityId = (typeof IMAGE_QUALITIES)[number]['id']

export interface GeneratedImage {
  id: string
  url: string
  prompt: string
  size: string
  quality: string
  created: string
  /** Versão derivada: 'original' | 'regenerada' | 'variacao' */
  origin: string
}

/** Executa OPENAI_CREATE_IMAGE; sem OpenAI conectada lança ImageStudioError not-connected. */
export const generateImage = async (opts: {
  prompt: string
  size: ImageSizeId
  quality: ImageQualityId
}): Promise<GeneratedImage> => {
  let result
  try {
    result = await execute('OPENAI_CREATE_IMAGE', {
      prompt: opts.prompt,
      size: opts.size,
      quality: opts.quality,
      model: 'dall-e-3',
      n: 1,
    })
  } catch (err) {
    if (isAiNotConnected(err)) throw new ImageStudioError('not-connected', NOT_CONNECTED_HINT)
    throw new ImageStudioError('failed', err instanceof Error ? err.message : String(err))
  }
  if (!result.successful) {
    if (result.error && /not connected|conect/i.test(result.error)) {
      throw new ImageStudioError('not-connected', NOT_CONNECTED_HINT)
    }
    throw new ImageStudioError('failed', result.error || 'A OpenAI não retornou uma imagem.')
  }
  // A resposta pode vir em formas diferentes; caçamos qualquer URL http(s) de imagem.
  const data = result.data
  const urls: string[] = []
  const scan = (value: unknown): void => {
    if (typeof value === 'string') {
      if (/^https?:\/\//i.test(value)) urls.push(value)
    } else if (Array.isArray(value)) {
      value.forEach(scan)
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(scan)
    }
  }
  scan(data)
  const url =
    urls.find((u) => /openai|dall|blobcore|img\.|\.png|\.jpe?g|\.webp/i.test(u)) || urls[0]
  if (!url) throw new ImageStudioError('failed', 'Não achei a URL da imagem na resposta da OpenAI.')
  return {
    id: crypto.randomUUID(),
    url,
    prompt: opts.prompt,
    size: opts.size,
    quality: opts.quality,
    created: new Date().toISOString(),
    origin: 'original',
  }
}

/** Pede 3 variações do prompt em JSON ao modelo de texto da própria OpenAI. */
export const derivePromptVariations = async (prompt: string): Promise<string[]> => {
  const message =
    'Você é diretor criativo do Ctlabs Labs. Crie 3 variações do prompt de imagem abaixo, ' +
    'mudando ângulo, estilo visual e iluminação, mantendo o assunto central.\n\n' +
    `Prompt original: """${prompt}"""\n\n` +
    'Responda SOMENTE com um JSON válido: {"variacoes":["...","...","..."]}. ' +
    'Cada variação em português, uma frase. Sem markdown, sem comentários fora do JSON.'
  let acc = ''
  try {
    await streamAssistantChat({
      message,
      conversationId: null,
      signal: undefined,
      onToken: (tok) => {
        acc += tok
      },
    })
  } catch (err) {
    if (isAiNotConnected(err)) throw new ImageStudioError('not-connected', NOT_CONNECTED_HINT)
    throw new ImageStudioError(
      'failed',
      err instanceof AssistantChatError && err.message
        ? err.message
        : 'Falha ao criar variações do prompt.',
    )
  }
  const match = acc.match(/\{[\s\S]*\}/)
  if (!match) throw new ImageStudioError('failed', 'A IA respondeu em um formato inesperado.')
  let parsed: unknown
  try {
    parsed = JSON.parse(match[0])
  } catch {
    throw new ImageStudioError('failed', 'A IA respondeu em um formato inesperado.')
  }
  const raw =
    parsed && typeof parsed === 'object'
      ? ((parsed as Record<string, unknown>).variacoes ??
        (parsed as Record<string, unknown>).variations ??
        (parsed as Record<string, unknown>).prompts)
      : undefined
  const list = Array.isArray(raw)
    ? raw.filter((v): v is string => typeof v === 'string' && !!v.trim())
    : []
  if (list.length < 1) throw new ImageStudioError('failed', 'A IA não devolveu variações usáveis.')
  return list.slice(0, 3)
}

/** Refina um prompt a partir de outro (regenerar/variar a partir de imagem existente). */
export const refinePromptFromImage = async (opts: {
  basePrompt: string
  instruction: string
}): Promise<string> => {
  const message =
    'Você é diretor criativo do Ctlabs Labs. Reescreva o prompt de imagem abaixo incorporando o ajuste pedido.\n\n' +
    `Prompt base: """${opts.basePrompt}"""\nAjuste pedido: """${opts.instruction}"""\n\n` +
    'Responda SOMENTE com um JSON válido: {"result":"novo prompt"}. Sem markdown.'
  let acc = ''
  try {
    await streamAssistantChat({
      message,
      conversationId: null,
      signal: undefined,
      onToken: (tok) => {
        acc += tok
      },
    })
  } catch (err) {
    if (isAiNotConnected(err)) throw new ImageStudioError('not-connected', NOT_CONNECTED_HINT)
    throw new ImageStudioError(
      'failed',
      err instanceof AssistantChatError && err.message ? err.message : 'Falha ao refinar o prompt.',
    )
  }
  const match = acc.match(/\{[\s\S]*\}/)
  if (!match) throw new ImageStudioError('failed', 'A IA respondeu em um formato inesperado.')
  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>
    const out = typeof parsed.result === 'string' ? parsed.result.trim() : ''
    if (!out) throw new Error('empty')
    return out
  } catch {
    throw new ImageStudioError('failed', 'A IA respondeu em um formato inesperado.')
  }
}

const COLLECTION = 'labs_image_versions'

/** Persiste a versão de imagem no histórico (coleção labs_image_versions). */
export const saveImageVersion = async (
  canvasId: string,
  img: Omit<GeneratedImage, 'id' | 'created'> & { created?: string },
): Promise<void> => {
  await pb.collection(COLLECTION).create({
    canvas: canvasId,
    user: pb.authStore.record?.id,
    url: img.url,
    prompt: img.prompt,
    size: img.size,
    quality: img.quality,
    origin: img.origin,
  })
}

/** Lista o histórico de imagens do canvas, mais recente primeiro. */
export const listImageVersions = async (canvasId: string): Promise<GeneratedImage[]> => {
  const rows = await pb.collection(COLLECTION).getList(1, 60, {
    filter: `canvas = "${canvasId}"`,
    sort: '-created',
  })
  return rows.items.map((r) => ({
    id: r.id,
    url: String(r.get('url') || ''),
    prompt: String(r.get('prompt') || ''),
    size: String(r.get('size') || '1024x1024'),
    quality: String(r.get('quality') || 'standard'),
    created: String(r.created || ''),
    origin: String(r.get('origin') || 'original'),
  }))
}
