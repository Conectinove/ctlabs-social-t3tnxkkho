import pb from '@/lib/pocketbase/client'
import { GroupMemberPoints, GroupMemberLevel } from '@/types'

/**
 * Faixas de nível baseadas em pontuação:
 * - 0 a 49 pts: Iniciante
 * - 50 a 149 pts: Ativo
 * - 150 a 299 pts: Destaque
 * - 300+ pts: Lenda
 */
export const calculateMemberLevel = (points: number): GroupMemberLevel => {
  if (points >= 300) return 'Lenda'
  if (points >= 150) return 'Destaque'
  if (points >= 50) return 'Ativo'
  return 'Iniciante'
}

export const LEVEL_BADGES: Record<
  GroupMemberLevel,
  { label: string; colorClass: string; icon: string }
> = {
  Iniciante: {
    label: 'Iniciante',
    colorClass:
      'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    icon: '🌱',
  },
  Ativo: {
    label: 'Ativo',
    colorClass:
      'bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-300 dark:bg-blue-500/20',
    icon: '⚡',
  },
  Destaque: {
    label: 'Destaque',
    colorClass:
      'bg-purple-500/10 text-purple-700 border-purple-500/20 dark:text-purple-300 dark:bg-purple-500/20',
    icon: '🔥',
  },
  Lenda: {
    label: 'Lenda',
    colorClass:
      'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300 dark:bg-amber-500/20',
    icon: '👑',
  },
}

/**
 * Obtém todos os registros de pontos de membros do grupo (ordenado por pontos desc)
 */
export const getGroupMemberPointsList = async (groupId: string): Promise<GroupMemberPoints[]> => {
  try {
    const list = await pb.collection('group_member_points').getFullList<GroupMemberPoints>({
      filter: `group='${groupId}'`,
      expand: 'user',
      sort: '-points',
    })
    return list
  } catch (err) {
    console.warn('Erro ao carregar pontuações do grupo:', err)
    return []
  }
}

/**
 * Obtém ou inicializa a pontuação de um membro específico no grupo
 */
export const getMemberPoints = async (
  groupId: string,
  userId: string,
): Promise<GroupMemberPoints | null> => {
  try {
    const list = await pb.collection('group_member_points').getList<GroupMemberPoints>(1, 1, {
      filter: `group='${groupId}' && user='${userId}'`,
      expand: 'user',
    })
    return list.items[0] || null
  } catch {
    return null
  }
}

/**
 * Adiciona pontos a um membro do grupo (por postar, comentar no chat, manual pelo dono)
 */
export const awardGroupPoints = async (
  groupId: string,
  userId: string,
  pointsToAdd: number,
  reason?: string,
): Promise<GroupMemberPoints> => {
  // Procura se já existe registro
  const existing = await getMemberPoints(groupId, userId)

  if (existing) {
    const newPoints = Math.max(0, (existing.points || 0) + pointsToAdd)
    const newLevel = calculateMemberLevel(newPoints)
    return await pb.collection('group_member_points').update<GroupMemberPoints>(
      existing.id,
      {
        points: newPoints,
        level: newLevel,
        reason: reason || existing.reason,
      },
      { expand: 'user' },
    )
  }

  const initialPoints = Math.max(0, pointsToAdd)
  const initialLevel = calculateMemberLevel(initialPoints)
  return await pb.collection('group_member_points').create<GroupMemberPoints>(
    {
      group: groupId,
      user: userId,
      points: initialPoints,
      level: initialLevel,
      reason: reason || 'Início da jornada',
    },
    { expand: 'user' },
  )
}
