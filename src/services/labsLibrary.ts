import pb from '@/lib/pocketbase/client'
import { withNetworkRetry } from '@/lib/networkRetry'

export interface LabsSkill {
  id: string
  user: string
  name: string
  command: string
  created: string
  updated: string
}

export interface LabsStyle {
  id: string
  user: string
  name: string
  description: string
  kind: 'visual' | 'escrito'
  created: string
  updated: string
}

const SKILLS_COLLECTION = 'labs_skills'
const STYLES_COLLECTION = 'labs_styles'

// ---------- Skills (comandos rápidos que preenchem o prompt) ----------

export async function getLabsSkills(): Promise<LabsSkill[]> {
  const user = pb.authStore.record
  if (!user) return []
  return await withNetworkRetry(async () => {
    try {
      const res = await pb.collection(SKILLS_COLLECTION).getList<LabsSkill>(1, 60, {
        filter: `user = "${user.id}"`,
        sort: '-created',
      })
      return res.items
    } catch {
      return []
    }
  })
}

export async function createLabsSkill(input: {
  name: string
  command: string
}): Promise<LabsSkill> {
  const user = pb.authStore.record
  if (!user) throw new Error('É necessário estar autenticado.')
  return await withNetworkRetry(async () => {
    return await pb.collection(SKILLS_COLLECTION).create<LabsSkill>({
      user: user.id,
      name: input.name.trim(),
      command: input.command.trim(),
    })
  })
}

export async function deleteLabsSkill(id: string): Promise<boolean> {
  if (!id) return false
  return await withNetworkRetry(async () => {
    try {
      await pb.collection(SKILLS_COLLECTION).delete(id)
      return true
    } catch {
      return false
    }
  })
}

// ---------- Estilos (predefinições de diretriz anexadas ao prompt) ----------

export async function getLabsStyles(): Promise<LabsStyle[]> {
  const user = pb.authStore.record
  if (!user) return []
  return await withNetworkRetry(async () => {
    try {
      const res = await pb.collection(STYLES_COLLECTION).getList<LabsStyle>(1, 60, {
        filter: `user = "${user.id}"`,
        sort: '-created',
      })
      return res.items
    } catch {
      return []
    }
  })
}

export async function createLabsStyle(input: {
  name: string
  description: string
  kind: 'visual' | 'escrito'
}): Promise<LabsStyle> {
  const user = pb.authStore.record
  if (!user) throw new Error('É necessário estar autenticado.')
  return await withNetworkRetry(async () => {
    return await pb.collection(STYLES_COLLECTION).create<LabsStyle>({
      user: user.id,
      name: input.name.trim(),
      description: input.description.trim(),
      kind: input.kind,
    })
  })
}

export async function deleteLabsStyle(id: string): Promise<boolean> {
  if (!id) return false
  return await withNetworkRetry(async () => {
    try {
      await pb.collection(STYLES_COLLECTION).delete(id)
      return true
    } catch {
      return false
    }
  })
}
