import { useCallback, useEffect, useState } from 'react'
import { Download, FlaskConical, Loader2, Plus, Trash2, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Post } from '@/types'
import pb from '@/lib/pocketbase/client'
import {
  AbPairMetrics,
  AbMetricKey,
  AB_METRIC_LABELS,
  listAbPostPairs,
  createAbPostPair,
  deleteAbPostPair,
} from '@/services/abPosts'

/**
 * Aba A/B de posts/templates em /relatorios — segue o padrão da aba A/B de
 * campanhas (grupos A vs B, vencedor por métrica, CSV com BOM).
 */

const BOM = '\uFEFF'

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const s = String(value)
  if (/[",;\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function exportAbPostsToCSV(pairs: AbPairMetrics[]): void {
  const headers = ['Par', 'Criado em', 'Lado', 'Preview', ...Object.values(AB_METRIC_LABELS)]
  const lines = [headers.join(';')]
  for (const pair of pairs) {
    const base = [csvEscape(pair.label), csvEscape(formatDate(pair.created))]
    lines.push([...base, 'A', csvEscape(pair.aPreview ?? '—'), ...metricCells(pair.a)].join(';'))
    lines.push([...base, 'B', csvEscape(pair.bPreview ?? '—'), ...metricCells(pair.b)].join(';'))
  }
  const blob = new Blob([BOM + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `ab-posts-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function metricCells(side: AbPairMetrics['a']): string[] {
  return (Object.keys(AB_METRIC_LABELS) as AbMetricKey[]).map((key) =>
    side[key] === null ? '—' : String(side[key]),
  )
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(iso))
  } catch {
    return iso
  }
}

const metricClass = (winner?: 'a' | 'b' | 'empate', side?: 'a' | 'b') =>
  cn(
    'font-bold tabular-nums',
    winner && side && winner === side && 'text-emerald-600',
    winner === 'empate' && 'text-zinc-500',
  )

function PostSelect({
  value,
  onChange,
  posts,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  posts: Post[]
  placeholder: string
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#4d0cff]/40"
    >
      <option value="">{placeholder}</option>
      {posts.map((p) => (
        <option key={p.id} value={p.id}>
          {p.title || p.content?.slice(0, 50) || `Post ${p.id.slice(0, 6)}`}
        </option>
      ))}
    </select>
  )
}

export default function AbPostsTab() {
  const { toast } = useToast()
  const [pairs, setPairs] = useState<AbPairMetrics[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [myPosts, setMyPosts] = useState<Post[]>([])
  const [postA, setPostA] = useState('')
  const [postB, setPostB] = useState('')
  const [label, setLabel] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const data = await listAbPostPairs()
    setPairs(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!showForm || myPosts.length) return
    pb.collection('posts')
      .getList<Post>(1, 50, {
        filter: `author='${pb.authStore.record?.id}'`,
        sort: '-created',
        requestKey: null,
      })
      .then((r) => setMyPosts(r.items))
      .catch(() => setMyPosts([]))
  }, [showForm, myPosts.length])

  const handleCreate = async () => {
    if (!postA || !postB) {
      toast({
        title: 'Selecione os dois posts',
        description: 'Escolha uma publicação para o lado A e outra para o lado B.',
        variant: 'destructive',
      })
      return
    }
    if (postA === postB) {
      toast({
        title: 'Posts iguais',
        description: 'Escolha publicações diferentes para comparar.',
        variant: 'destructive',
      })
      return
    }
    setCreating(true)
    try {
      await createAbPostPair({ post_a: postA, post_b: postB, label })
      toast({ title: 'Par A/B criado!' })
      setPostA('')
      setPostB('')
      setLabel('')
      setShowForm(false)
      await load()
    } catch {
      toast({
        title: 'Erro ao criar par A/B',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteAbPostPair(id)
      setPairs((prev) => prev.filter((p) => p.id !== id))
      toast({ title: 'Par removido' })
    } catch {
      toast({ title: 'Erro ao remover par', variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
            <FlaskConical className="h-4 w-4 text-[#4d0cff]" />
            Teste A/B de posts e templates
          </h3>
          <p className="text-xs text-zinc-500">
            Compare duas publicações lado a lado — vencedor por métrica, com dado real.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-4 w-4" />
            Novo par
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!pairs.length}
            onClick={() => exportAbPostsToCSV(pairs)}
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
        </div>
      </div>

      {showForm && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-zinc-600">Nome do par</Label>
              <Input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex: Template carrossel vs estático"
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-zinc-600">Post A</Label>
              <PostSelect
                value={postA}
                onChange={setPostA}
                posts={myPosts}
                placeholder="Selecione…"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-bold text-zinc-600">Post B</Label>
              <PostSelect
                value={postB}
                onChange={setPostB}
                posts={myPosts}
                placeholder="Selecione…"
              />
            </div>
          </div>
          <Button size="sm" onClick={handleCreate} disabled={creating}>
            {creating && <Loader2 className="h-4 w-4 animate-spin" />}
            Criar par A/B
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10 text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : !pairs.length ? (
        <div className="rounded-xl border border-dashed border-zinc-200 py-10 text-center text-sm text-zinc-500">
          Nenhum par A/B ainda. Crie um par para começar a comparar.
        </div>
      ) : (
        <div className="space-y-3">
          {pairs.map((pair) => (
            <div key={pair.id} className="rounded-xl border border-zinc-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-zinc-900">{pair.label}</p>
                  <p className="text-[11px] text-zinc-500">Criado em {formatDate(pair.created)}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remover par"
                  onClick={() => handleDelete(pair.id)}
                >
                  <Trash2 className="h-4 w-4 text-zinc-400" />
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-zinc-500">
                      <th className="w-10 py-1 font-semibold">Lado</th>
                      <th className="py-1 font-semibold">Publicação</th>
                      {(Object.keys(AB_METRIC_LABELS) as AbMetricKey[]).map((key) => (
                        <th key={key} className="py-1 text-right font-semibold">
                          {AB_METRIC_LABELS[key]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(['a', 'b'] as const).map((side) => {
                      const m = side === 'a' ? pair.a : pair.b
                      const preview = side === 'a' ? pair.aPreview : pair.bPreview
                      return (
                        <tr key={side} className="border-t border-zinc-100">
                          <td className="py-1.5">
                            <span
                              className={cn(
                                'grid h-5 w-5 place-items-center rounded-full text-[10px] font-black',
                                side === 'a'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-fuchsia-100 text-fuchsia-700',
                              )}
                            >
                              {side.toUpperCase()}
                            </span>
                          </td>
                          <td className="max-w-[220px] truncate py-1.5 text-zinc-600">
                            {preview || '—'}
                          </td>
                          {(Object.keys(AB_METRIC_LABELS) as AbMetricKey[]).map((key) => (
                            <td
                              key={key}
                              className="py-1.5 text-right text-zinc-800"
                              title={
                                pair.winners[key] && pair.winners[key] !== 'empate'
                                  ? `Vencedor: ${pair.winners[key]!.toUpperCase()}`
                                  : undefined
                              }
                            >
                              <span className={metricClass(pair.winners[key], side)}>
                                {m[key] === null ? '—' : m[key]}
                              </span>
                              {pair.winners[key] === side && (
                                <Trophy className="ml-1 inline h-3 w-3 text-emerald-600" />
                              )}
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
