import pb from '@/lib/pocketbase/client'
import {
  LabsCanvas,
  LabsTemplate,
  LabsMediaType,
  LabsQuality,
  LabsCanvasStatus,
  LabsTemplateCategory,
} from '@/types'
import { withNetworkRetry } from '@/lib/networkRetry'

export interface CreateCanvasInput {
  title?: string
  prompt?: string
  media_type?: 'geral' | 'video' | 'imagem' | 'audio' | '3d'
  quality?: LabsQuality
  status?: LabsCanvasStatus
  model_name?: string
}

export interface GenerateAiResult {
  ok: boolean
  provider: 'openai' | 'fallback'
  mode: 'text' | 'image' | 'demo'
  media_type: string
  content?: string
  image_url?: string
  model_name: string
  message: string
  canvas?: LabsCanvas
}

/**
 * Chama o endpoint backend /backend/v1/labs/generate para geração real de mídia
 * usando o conector OpenAI do owner ($connectors.executeAsOwner).
 */
export async function generateLabsMedia(params: {
  prompt: string
  media_type: string
  canvas_id?: string
  quality?: LabsQuality
  title?: string
}): Promise<GenerateAiResult> {
  const token = pb.authStore.token
  const baseUrl = pb.baseUrl || ''

  return await withNetworkRetry(async () => {
    const res = await fetch(`${baseUrl}/backend/v1/labs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(params),
    })

    if (!res.ok) {
      let errMsg = 'Falha ao processar solicitação de IA'
      try {
        const errJson = await res.json()
        if (errJson?.error) errMsg = errJson.error
      } catch {
        // ignora
      }
      throw new Error(errMsg)
    }

    return (await res.json()) as GenerateAiResult
  })
}

/**
 * Cria um novo projeto/canvas persistido no PocketBase.
 */
export async function createLabsCanvas(input: CreateCanvasInput): Promise<LabsCanvas> {
  const user = pb.authStore.record
  if (!user) throw new Error('É necessário estar autenticado para criar um canvas.')

  const mediaType = input.media_type || 'geral'
  const quality = input.quality || 'standard'
  const status = input.status || 'rascunho'

  // Gera título dinâmico com base no prompt se não informado
  const promptTrimmed = (input.prompt || '').trim()
  const defaultTitle = promptTrimmed
    ? promptTrimmed.slice(0, 36) + (promptTrimmed.length > 36 ? '...' : '')
    : 'Projeto sem título'

  const title = input.title || defaultTitle

  // Thumbnail contextual gerada via CDN skip seguro
  const thumbQuery =
    mediaType === 'video'
      ? 'video+motion'
      : mediaType === 'imagem'
        ? 'digital+art'
        : mediaType === 'audio'
          ? 'sound+frequencies'
          : mediaType === '3d'
            ? 'geometric+3d'
            : 'abstract+creative'

  const thumb = `https://img.usecurling.com/p/400/300?q=${thumbQuery}`

  const payload = {
    user: user.id,
    title,
    prompt: promptTrimmed,
    media_type: mediaType,
    quality,
    status,
    thumbnail_url: thumb,
    preview_url: thumb,
    model_name: input.model_name || 'Ctlabs Diffusion Studio v1',
    result_notes:
      status === 'fila_demo'
        ? 'Geração demonstrativa enfileirada no estúdio de mídia simulada Ctlabs Labs.'
        : 'Canvas em branco inicializado.',
    tags: [mediaType, quality],
  }

  return await withNetworkRetry(async () => {
    return await pb.collection('labs_canvases').create<LabsCanvas>(payload)
  })
}

/**
 * Lista os canvases recentes do usuário autenticado.
 */
export async function getRecentCanvases(limit = 10): Promise<LabsCanvas[]> {
  const user = pb.authStore.record
  if (!user) return []

  return await withNetworkRetry(async () => {
    try {
      const res = await pb.collection('labs_canvases').getList<LabsCanvas>(1, limit, {
        filter: `user = "${user.id}"`,
        sort: '-updated,-created',
      })
      return res.items
    } catch {
      return []
    }
  })
}

/**
 * Busca um canvas específico pelo ID com validação defensiva.
 */
export async function getCanvasById(id: string): Promise<LabsCanvas | null> {
  if (!id) return null
  return await withNetworkRetry(async () => {
    try {
      return await pb.collection('labs_canvases').getOne<LabsCanvas>(id)
    } catch {
      return null
    }
  })
}

/**
 * Atualiza dados de um canvas existente.
 */
export async function updateCanvas(
  id: string,
  patch: Partial<LabsCanvas>,
): Promise<LabsCanvas | null> {
  if (!id) return null
  return await withNetworkRetry(async () => {
    return await pb.collection('labs_canvases').update<LabsCanvas>(id, patch)
  })
}

/**
 * Deleta um canvas do usuário.
 */
export async function deleteCanvas(id: string): Promise<boolean> {
  if (!id) return false
  return await withNetworkRetry(async () => {
    try {
      await pb.collection('labs_canvases').delete(id)
      return true
    } catch {
      return false
    }
  })
}

/**
 * Carrega templates de Labs por categoria e filtro opcional de mídia.
 */
export async function getLabsTemplates(options?: {
  category?: LabsTemplateCategory
  media_type?: LabsMediaType
  limit?: number
}): Promise<LabsTemplate[]> {
  return await withNetworkRetry(async () => {
    try {
      const filters: string[] = []
      if (options?.category) {
        filters.push(`category = "${options.category}"`)
      }
      if (options?.media_type && options.media_type !== 'geral') {
        filters.push(`media_type = "${options.media_type}"`)
      }

      const res = await pb
        .collection('labs_templates')
        .getList<LabsTemplate>(1, options?.limit || 30, {
          filter: filters.join(' && '),
          sort: 'featured_order,-created',
        })
      return res.items
    } catch {
      return []
    }
  })
}
