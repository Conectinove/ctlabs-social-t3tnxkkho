import { useEffect, useMemo, useState } from 'react'
import { Loader2, ShieldCheck, Trash2, CheckCircle2, FileQuestion } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { postAudioUrl, postImageUrl, timeAgo } from '@/lib/media'
import {
  ModerationReport,
  deleteReportedPost,
  getReports,
  markReportRemoved,
  reasonLabel,
  resolveReport,
} from '@/services/moderation'

export default function ModerationPage() {
  const { user, isLoading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [reports, setReports] = useState<ModerationReport[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState('')
  const [tab, setTab] = useState<'pendentes' | 'resolvidas'>('pendentes')

  useEffect(() => {
    if (!user?.is_moderator) {
      setLoading(false)
      return
    }
    getReports()
      .then(setReports)
      .catch(() => {
        toast({ title: 'Não foi possível carregar as denúncias', variant: 'destructive' })
        setReports([])
      })
      .finally(() => setLoading(false))
  }, [user?.is_moderator, toast])

  // Derivações e hooks SEMPRE antes de qualquer early-return (ordem fixa de renderização).
  const pending = reports.filter((item) => !item.status || item.status === 'pendente')
  const resolved = reports.filter(
    (item) => item.status === 'resolvida' || item.status === 'removida',
  )
  const visible = tab === 'pendentes' ? pending : resolved

  // Dados REAIS da fila de moderação para o Resumo com IA (padrão do dashboard).
  const aiDados = useMemo(() => {
    const byReason: Record<string, number> = {}
    pending.forEach((r) => {
      const label = reasonLabel(r.reason)
      byReason[label] = (byReason[label] || 0) + 1
    })
    const byReasonText = Object.entries(byReason)
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => `- ${label}: ${count}`)
      .join('\n')
    return [
      `Denúncias pendentes: ${pending.length}`,
      `Denúncias já analisadas: ${resolved.length}`,
      `Posts ainda existentes (denunciados): ${pending.filter((r) => r.post).length}`,
      byReasonText ? `Pendentes por motivo:\n${byReasonText}` : 'Pendentes por motivo: nenhuma',
    ].join('\n')
  }, [pending, resolved])

  const resolve = async (report: ModerationReport) => {
    setActingId(report.id)
    try {
      const updated = await resolveReport(report.id)
      setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      toast({ title: 'Denúncia marcada como resolvida.' })
    } catch {
      toast({ title: 'Não foi possível atualizar a denúncia', variant: 'destructive' })
    } finally {
      setActingId('')
    }
  }

  const removePost = async (report: ModerationReport) => {
    setActingId(report.id)
    try {
      if (report.post) await deleteReportedPost(report.post)
      const updated = await markReportRemoved(report.id)
      setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      toast({ title: 'Publicação removida do feed.' })
    } catch {
      toast({ title: 'Não foi possível remover a publicação', variant: 'destructive' })
    } finally {
      setActingId('')
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200">
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      </div>
    )
  }

  if (!user?.is_moderator) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200">
        <PageHeader title="Moderação" subtitle="Área restrita à equipe de moderação" />
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-zinc-100 text-zinc-400">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <p className="text-sm font-black">Acesso restrito</p>
          <p className="max-w-xs text-sm text-zinc-500">
            Somente moderadores do Ctlabs conseguem ver e agir sobre as denúncias.
          </p>
          <Button
            variant="outline"
            onClick={() => navigate('/')}
            className="rounded-full font-bold"
          >
            Voltar ao início
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200">
      <PageHeader
        title="Moderação"
        subtitle={`${pending.length} denúncia${pending.length === 1 ? '' : 's'} aguardando análise`}
      />
      <div className="px-4 pb-0 pt-4 sm:px-6">
        <AiSummaryCard
          payload={{
            titulo: 'Moderação · Fila de denúncias',
            dados: aiDados,
          }}
        />
      </div>
      <div className="sticky top-[68px] z-10 border-b bg-white px-4 py-3 max-lg:top-[122px] sm:px-6">
        <div className="flex gap-2">
          {(
            [
              ['pendentes', `Pendentes (${pending.length})`],
              ['resolvidas', `Analisadas (${resolved.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={
                'rounded-full border px-4 py-1.5 text-xs font-bold transition ' +
                (tab === id
                  ? 'border-[#4d0cff] bg-[#4d0cff] text-white'
                  : 'border-zinc-200 text-zinc-600')
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : !visible.length ? (
        <EmptyState
          icon={FileQuestion}
          title={tab === 'pendentes' ? 'Nenhuma denúncia pendente' : 'Nenhuma denúncia analisada'}
          description={
            tab === 'pendentes'
              ? 'Quando alguém denunciar um post, ela aparece aqui.'
              : 'As denúncias resolvidas ou com post removido aparecem aqui.'
          }
        />
      ) : (
        <div className="divide-y divide-zinc-100">
          {visible.map((report) => {
            const post = report.expand?.post
            const reporter = report.expand?.reporter
            const image = postImageUrl(post || ({} as import('@/types').Post))
            const busy = actingId === report.id
            return (
              <article key={report.id} className="space-y-3 px-4 py-5 sm:px-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-black">
                      {reasonLabel(report.reason)}
                      <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-500">
                        {report.status === 'resolvida'
                          ? 'Resolvida'
                          : report.status === 'removida'
                            ? 'Post removido'
                            : 'Pendente'}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Denunciado por @{reporter?.username || 'usuário'} · {timeAgo(report.created)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {(!report.status || report.status === 'pendente') && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || !report.post}
                          onClick={() => resolve(report)}
                          className="rounded-full font-bold text-[#4d0cff]"
                        >
                          {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          )}
                          Resolvida
                        </Button>
                        <Button
                          size="sm"
                          disabled={busy || !report.post}
                          onClick={() => removePost(report)}
                          className="rounded-full bg-[#ff2449] font-bold hover:bg-[#e01a3c]"
                        >
                          <Trash2 className="mr-1.5 h-4 w-4" />
                          Remover post
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {report.details && (
                  <p className="rounded-xl bg-zinc-50 p-3 text-sm text-zinc-600">
                    <span className="font-bold">Detalhes: </span>
                    {report.details}
                  </p>
                )}

                <div className="rounded-2xl border border-zinc-200 p-4">
                  {post ? (
                    <>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                        Publicação denunciada
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm">
                        {post.content?.slice(0, 240) || '(sem texto)'}
                      </p>
                      <div className="mt-3 flex gap-3">
                        {image && (
                          <img src={image} alt="" className="h-24 w-32 rounded-xl object-cover" />
                        )}
                        {postAudioUrl(post) && (
                          <audio controls src={postAudioUrl(post)} className="h-10 self-center" />
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/post/${post.id}`)}
                        className="mt-2 rounded-full text-xs font-bold text-[#4d0cff]"
                      >
                        Abrir publicação
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-zinc-500">
                      A publicação denunciada já foi removida ou não existe mais.
                    </p>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
