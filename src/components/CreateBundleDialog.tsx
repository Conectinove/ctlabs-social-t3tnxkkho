import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { Post, PostBundle } from '@/types'
import { getPosts } from '@/services/posts'
import { createBundle } from '@/services/bundles'
import { formatBRL } from '@/lib/monetization'
import { Layers, Loader2, Sparkles, Tag } from 'lucide-react'

interface CreateBundleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (bundle: PostBundle) => void
}

export default function CreateBundleDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateBundleDialogProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [loadingPosts, setLoadingPosts] = useState(false)
  const [saving, setSaving] = useState(false)
  const [myPaidPosts, setMyPaidPosts] = useState<Post[]>([])
  const [selectedPostIds, setSelectedPostIds] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priceInput, setPriceInput] = useState('')

  useEffect(() => {
    if (!open || !user) return
    setLoadingPosts(true)
    getPosts({ filter: `author='${user.id}' && is_paid=true`, perPage: 50 })
      .then((items) => {
        setMyPaidPosts(items)
      })
      .catch(() => setMyPaidPosts([]))
      .finally(() => setLoadingPosts(false))
  }, [open, user])

  const toggleSelect = (id: string) => {
    setSelectedPostIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]))
  }

  // Preço total somado dos posts selecionados
  const totalIndividualCents = selectedPostIds.reduce((acc, id) => {
    const post = myPaidPosts.find((p) => p.id === id)
    return acc + (post?.price_cents || 0)
  }, 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (selectedPostIds.length < 2) {
      toast({
        title: 'Selecione pelo menos 2 posts',
        description: 'Um pacote precisa de pelo menos dois conteúdos pagos.',
        variant: 'destructive',
      })
      return
    }
    if (!title.trim()) {
      toast({
        title: 'Informe um título',
        description: 'Dê um nome atrativo para o seu combo.',
        variant: 'destructive',
      })
      return
    }

    const cleaned = priceInput.replace(/\./g, '').replace(',', '.')
    const parsedPrice = parseFloat(cleaned)
    const priceCents = Math.round(parsedPrice * 100)

    if (isNaN(parsedPrice) || priceCents < 100) {
      toast({
        title: 'Preço inválido',
        description: 'O valor do pacote deve ser de no mínimo R$ 1,00.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const bundle = await createBundle({
        title: title.trim(),
        description: description.trim(),
        posts: selectedPostIds,
        price_cents: priceCents,
      })
      toast({
        title: 'Pacote criado!',
        description: `O combo "${bundle.title}" já está disponível para venda.`,
      })
      onCreated?.(bundle)
      onOpenChange(false)
      setTitle('')
      setDescription('')
      setPriceInput('')
      setSelectedPostIds([])
    } catch (err) {
      toast({
        title: 'Erro ao criar pacote',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <Layers className="h-5 w-5 text-[#4d0cff]" />
            Criar Pacote de Posts Pagos
          </DialogTitle>
          <DialogDescription>
            Selecione 2 ou mais dos seus posts pagos existentes e venda-os juntos com um valor
            promocional.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-700">Título do pacote</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Combo Módulos 1 e 2 + Ensaio Exclusivo"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-700">Descrição (opcional)</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="O que está incluso e por que vale a pena adquirir o pacote?"
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-700">
                Selecione os posts ({selectedPostIds.length} selecionado
                {selectedPostIds.length !== 1 ? 's' : ''})
              </label>
              {totalIndividualCents > 0 && (
                <span className="text-xs font-bold text-zinc-500">
                  Soma avulsa: <b className="text-zinc-800">{formatBRL(totalIndividualCents)}</b>
                </span>
              )}
            </div>

            {loadingPosts ? (
              <div className="grid h-32 place-items-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#4d0cff]" />
              </div>
            ) : myPaidPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500">
                Você ainda não publicou posts pagos. Crie posts com a opção &ldquo;Post pago&rdquo;
                ativada antes de montar um combo.
              </div>
            ) : (
              <div className="max-h-52 space-y-2 overflow-y-auto rounded-xl border border-zinc-200 p-2">
                {myPaidPosts.map((post) => {
                  const checked = selectedPostIds.includes(post.id)
                  return (
                    <div
                      key={post.id}
                      onClick={() => toggleSelect(post.id)}
                      className="flex cursor-pointer items-center gap-3 rounded-lg p-2.5 transition hover:bg-zinc-50"
                    >
                      <Checkbox checked={checked} onCheckedChange={() => toggleSelect(post.id)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-zinc-800">
                          {post.title || post.content?.slice(0, 60) || 'Post pago sem título'}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          Avulso por {formatBRL(post.price_cents || 0)}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-700">Preço do pacote (R$)</label>
              {totalIndividualCents > 0 && priceInput && (
                <span className="flex items-center gap-1 text-[11px] font-black text-emerald-600">
                  <Sparkles className="h-3 w-3" />
                  Economia para o comprador!
                </span>
              )}
            </div>
            <Input
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value.replace(/[^\d,.]/g, ''))}
              placeholder="Ex.: 29,90"
              inputMode="decimal"
              required
            />
            <p className="text-[11px] text-zinc-400">
              Valor promocional do combo. Quem comprar desbloqueia todos os posts inclusos de uma só
              vez.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-full font-bold"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving || selectedPostIds.length < 2 || !title.trim()}
              className="rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
            >
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Tag className="mr-2 h-4 w-4" />
              )}
              Criar Pacote
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
