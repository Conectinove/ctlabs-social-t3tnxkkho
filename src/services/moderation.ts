import pb from '@/lib/pocketbase/client'
import { Report, User } from '@/types'
import { REPORT_REASONS, ReportReason } from './reports'

export type { ReportReason }

export interface ModerationReport extends Report {
  status?: 'pendente' | 'resolvida' | 'removida' | ''
  expand?: {
    post?: import('@/types').Post
    reporter?: User
  }
}

export const isModerator = (user?: User | null) => Boolean(user?.is_moderator)

/** Lista todas as denúncias (somente moderador consegue ler via regras do banco). */
export const getReports = async () => {
  const result = await pb.collection('reports').getList<ModerationReport>(1, 100, {
    sort: '-created',
    expand: 'post,reporter',
    filter: '',
  })
  return result.items
}

export const resolveReport = async (reportId: string) => {
  return await pb.collection('reports').update<ModerationReport>(reportId, { status: 'resolvida' })
}

export const markReportRemoved = async (reportId: string) => {
  return await pb.collection('reports').update<ModerationReport>(reportId, { status: 'removida' })
}

/** Remove o post denunciado do feed — apagado do banco. */
export const deleteReportedPost = async (postId: string) => {
  await pb.collection('posts').delete(postId)
}

export const reasonLabel = (reason: string) =>
  REPORT_REASONS.find((item) => item.value === reason)?.label || reason
