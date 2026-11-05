import { useEffect, useState } from 'react'
import { Loader2, Plus, UsersRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Community } from '@/types'
import { createCommunity, getCommunities } from '@/services/communities'
import { communityImageUrl } from '@/lib/media'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'

export default function CommunitiesPage() {
  const [items, setItems] = useState<Community[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()
  useEffect(() => {
    getCommunities(100)
      .then(setItems)
      .finally(() => setLoading(false))
  }, [])
  const showCreate = () => (user ? setOpen(true) : openAuth('login'))
  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const slug = name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      const item = await createCommunity({
        name: name.trim(),
        slug,
        description: description.trim(),
      })
      setItems((p) => [item, ...p])
      setOpen(false)
      setName('')
      setDescription('')
      navigate(`/comunidade/${item.slug}`)
      toast({ title: 'Comunidade criada!' })
    } catch (error) {
      toast({
        title: 'Não foi possível criar',
        description: error instanceof Error ? error.message : '',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="mx-auto min-h-screen w-full max-w-[820px] border-x border-zinc-200">
      <PageHeader
        title="Comunidades"
        subtitle="Encontre seu lugar no Ctlabs"
        action={
          <Button onClick={showCreate} size="sm" className="rounded-full bg-[#4d0cff] font-bold">
            <Plus className="mr-1 h-4 w-4" />
            Criar
          </Button>
        }
      />
      <div className="bg-gradient-to-br from-[#4d0cff] via-[#6d2cff] to-[#af73ff] p-6 text-white sm:p-8">
        <UsersRound className="h-8 w-8" />
        <h2 className="mt-5 text-2xl font-black">Comunidades que combinam com você</h2>
        <p className="mt-2 max-w-xl text-sm text-violet-100">
          Converse sobre seus streams favoritos, compartilhe publicações e conheça novos criadores.
        </p>
      </div>
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : (
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => navigate(`/comunidade/${item.slug}`)}
              className="overflow-hidden rounded-2xl border text-left transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="h-28 bg-violet-100">
                <img src={communityImageUrl(item)} alt="" className="h-full w-full object-cover" />
              </div>
              <div className="p-4">
                <h3 className="font-black">{item.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">
                  {item.description}
                </p>
                <p className="mt-3 flex items-center gap-1 text-xs font-bold text-[#4d0cff]">
                  <UsersRound className="h-3.5 w-3.5" />
                  {item.members_count || 0} membros
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar comunidade</DialogTitle>
            <DialogDescription>Todos podem criar um espaço para reunir pessoas.</DialogDescription>
          </DialogHeader>
          <form onSubmit={create} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={80}
                placeholder="Ex.: Streamers do Brasil"
              />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                placeholder="Conte o propósito da comunidade"
              />
            </div>
            <Button className="w-full rounded-full bg-[#4d0cff]" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Criar comunidade
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
