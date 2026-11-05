import pb from '@/lib/pocketbase/client'
import { Report } from '@/types'

export type ReportReason = 'spam' | 'assedio' | 'inadequado' | 'fake' | 'outro'

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam ou propaganda' },
  { value: 'assedio', label: 'Assédio ou discurso de ódio' },
  { value: 'inadequado', label: 'Conteúdo inadequado' },
  { value: 'fake', label: 'Informação falsa' },
  { value: 'outro', label: 'Outro motivo' },
]

/** Registra uma denúncia de post. Nenhuma ação automática de moderação é tomada. */
export const reportPost = async (postId: string, reason: ReportReason, details?: string) => {
  const currentUserId = pb.authStore.record?.id
  if (!currentUserId) throw new Error('Não autenticado')
  return await pb.collection('reports').create<Report>({
    post: postId,
    reporter: currentUserId,
    reason,
    details: details?.trim() || '',
  })
}
