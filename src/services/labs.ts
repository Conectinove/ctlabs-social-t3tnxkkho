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
  thumbnail_url?: string
  preview_url?: string
  asset_file?: File | null
  gdrive_file?: { id: string; name: string; mimeType?: string } | null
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
 * Suporta anexos locais reais enviados pelo botão "+" da caixa de prompt.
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
    : input.asset_file
      ? `Anexo: ${input.asset_file.name.slice(0, 30)}`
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

  const thumb = input.thumbnail_url || `https://img.usecurling.com/p/400/300?q=${thumbQuery}`

  // Caso haja arquivo local selecionado no menu do "+"
  if (input.asset_file) {
    try {
      const formData = new FormData()
      formData.append('user', user.id)
      formData.append('title', title)
      formData.append('prompt', promptTrimmed)
      formData.append('media_type', mediaType)
      formData.append('quality', quality)
      formData.append('status', status)
      formData.append('thumbnail_url', thumb)
      formData.append('preview_url', thumb)
      formData.append('model_name', input.model_name || 'Ctlabs Diffusion Studio v1')
      formData.append(
        'result_notes',
        `Arquivo local anexado: ${input.asset_file.name} (${Math.round(input.asset_file.size / 1024)} KB).`,
      )
      formData.append('tags', JSON.stringify([mediaType, quality, 'arquivo_local']))
      formData.append('asset_file', input.asset_file)

      return await pb.collection('labs_canvases').create<LabsCanvas>(formData)
    } catch {
      // Se a coleção não tiver o campo físico de arquivo, segue com o payload padrão sem quebrar
    }
  }

  // Caso haja arquivo do Google Drive anexado
  if (input.gdrive_file) {
    const payloadGdrive = {
      user: user.id,
      title,
      prompt: promptTrimmed,
      media_type: mediaType,
      quality,
      status,
      thumbnail_url: thumb,
      preview_url: input.preview_url || thumb,
      model_name: input.model_name || 'Ctlabs Diffusion Studio v1',
      result_notes: `Arquivo do Google Drive anexado: ${input.gdrive_file.name} (ID: ${input.gdrive_file.id}).`,
      tags: [mediaType, quality, 'google_drive'],
    }
    return await withNetworkRetry(async () => {
      return await pb.collection('labs_canvases').create<LabsCanvas>(payloadGdrive)
    })
  }

  const payload = {
    user: user.id,
    title,
    prompt: promptTrimmed,
    media_type: mediaType,
    quality,
    status,
    thumbnail_url: thumb,
    preview_url: input.preview_url || thumb,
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
