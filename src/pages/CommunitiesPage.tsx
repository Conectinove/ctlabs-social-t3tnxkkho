import { useEffect, useState, useMemo } from 'react'
import {
  Check,
  Loader2,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  UsersRound,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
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
import {
  checkIsMember,
  createCommunity,
  getCommunities,
  getUserCommunities,
  toggleJoinCommunity,
} from '@/services/communities'
import { communityImageUrl } from '@/lib/media'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { cn } from '@/lib/utils'
import { searchCommunities } from '@/services/communities'

type CommunitySort = 'members' | 'recent'

export default function CommunitiesPage() {
  const [items, setItems] = useState<Community[]>([])
  const [myCommunities, setMyCommunities] = useState<Community[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'all' | 'my'>('all')
  const [sortBy, setSortBy] = useState<CommunitySort>('members')
  const [membershipMap, setMembershipMap] = useState<Record<string, boolean>>({})
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()

  const loadData = async () => {
    setLoading(true)
    try {
      const all = await getCommunities(100)
      setItems(all)

      if (user) {
        const mine = await getUserCommunities(user.id)
        setMyCommunities(mine)

        const map: Record<string, boolean> = {}
        mine.forEach((c) => {
          map[c.id] = true
        })
        setMembershipMap(map)
      } else {
        setMyCommunities([])
        setMembershipMap({})
      }
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id])

  useEffect(() => {
    const handleCommunityChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ communityId: string; joined: boolean }>
      if (customEvent.detail) {
        setMembershipMap((m) => ({
          ...m,
          [customEvent.detail.communityId]: customEvent.detail.joined,
        }))
      }
    }
    window.addEventListener('ctlabs:community-change', handleCommunityChange)
    return () => window.removeEventListener('ctlabs:community-change', handleCommunityChange)
  }, [])

  const showCreate = () => (user ? setOpen(true) : openAuth('login'))

  const handleToggleJoin = async (e: React.MouseEvent, comm: Community) => {
    e.stopPropagation()
    if (!user) {
      openAuth('login')
      return
    }

    setTogglingId(comm.id)
    const prev = Boolean(membershipMap[comm.id])
    setMembershipMap((m) => ({ ...m, [comm.id]: !prev }))
    setItems((prevList) =>
      prevList.map((item) => {
        if (item.id === comm.id) {
          const delta = prev ? -1 : 1
          return { ...item, members_count: Math.max(0, (item.members_count || 0) + delta) }
        }
        return item
      }),
    )

    try {
      const res = await toggleJoinCommunity(comm.id)
      setMembershipMap((m) => ({ ...m, [comm.id]: res.joined }))
      window.dispatchEvent(
        new CustomEvent('ctlabs:community-change', {
          detail: { communityId: comm.id, joined: res.joined },
        }),
      )
      if (res.joined) {
        toast({
          title: `Bem-vindo(a) à ${comm.name}!`,
          description: 'Você agora é membro desta comunidade.',
        })
      } else {
        toast({
          title: `Você saiu de ${comm.name}`,
          description: 'Você pode entrar novamente quando desejar.',
        })
      }
      if (user) {
        const mine = await getUserCommunities(user.id)
        setMyCommunities(mine)
      }
    } catch (err: any) {
      setMembershipMap((m) => ({ ...m, [comm.id]: prev }))
      toast({
        title: 'Não foi possível atualizar a participação',
        description: err?.message || 'Tente novamente mais tarde.',
        variant: 'destructive',
      })
    } finally {
      setTogglingId(null)
    }
  }

  const filteredItems = useMemo(() => {
    const list = activeTab === 'my' ? myCommunities : items
    // Busca tolerante (parcial/sem acento, nome OU descrição) já ranqueada.
    const matched = searchCommunities(list, search)
    const sorted = [...matched].sort((a, b) => {
      if (sortBy === 'members') return (b.members_count || 0) - (a.members_count || 0)
      return new Date(b.created || 0).getTime() - new Date(a.created || 0).getTime()
    })
    return sorted
  }, [items, myCommunities, activeTab, search, sortBy])

  // Dados REAIS das comunidades para o Resumo com IA (padrão do dashboard).
  const aiDados = useMemo(() => {
    const totalMembers = items.reduce((acc, c) => acc + (c.members_count || 0), 0)
    const topCommunities = [...items]
      .sort((a, b) => (b.members_count || 0) - (a.members_count || 0))
      .slice(0, 5)
      .map((c) => `- ${c.name}: ${c.members_count || 0} membros`)
      .join('\n')
    return [
      `Total de comunidades: ${items.length}`,
      `Minhas comunidades: ${myCommunities.length}`,
      `Total de membros (soma): ${totalMembers}`,
      topCommunities ? `Maiores comunidades:\n${topCommunities}` : 'Maiores comunidades: nenhuma',
    ].join('\n')
  }, [items, myCommunities])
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
    <div className="mx-auto min-h-screen w-full max-w-[820px] border-x border-zinc-200 bg-white">
      <PageHeader
        title="Comunidades"
        subtitle="Encontre seu lugar no Ctlabs"
        back
        action={
          <Button
            onClick={showCreate}
            size="sm"
            className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
            aria-label="Criar nova comunidade"
          >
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

      {/* Resumo com IA — dados reais das comunidades */}
      <div className="px-4 pt-4 sm:px-6">
        <AiSummaryCard
          payload={{
            titulo: 'Comunidades',
            dados: aiDados,
          }}
        />
      </div>

      {/* Barra de busca e abas */}
      <div className="border-b border-zinc-200 bg-white">
        <div className="p-4 pb-2 sm:px-6">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar comunidade por nome ou descrição..."
              className="rounded-full bg-zinc-100 pl-10 text-xs sm:text-sm"
            />
          </div>
        </div>

        {/* Chips de ordenação (mesma linguagem visual do marketplace) */}
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 pt-1 sm:px-6">
          <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">
            Ordenar
          </span>
          {[
            { key: 'members' as CommunitySort, label: 'Mais membros' },
            { key: 'recent' as CommunitySort, label: 'Mais recentes' },
          ].map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setSortBy(chip.key)}
              aria-pressed={sortBy === chip.key}
              className={cn(
                'min-h-[40px] rounded-full border px-3.5 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d0cff]',
                sortBy === chip.key
                  ? 'border-[#4d0cff] bg-[#4d0cff] text-white'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-[#4d0cff]/40 hover:text-[#4d0cff]',
              )}
            >
              {chip.label}
            </button>
          ))}
          {!loading && (
            <span className="ml-auto text-[11px] font-semibold text-zinc-400" role="status">
              {filteredItems.length} {filteredItems.length === 1 ? 'resultado' : 'resultados'}
            </span>
          )}
        </div>

        <div className="flex px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={cn(
              'border-b-2 py-3 px-4 text-xs font-bold transition sm:text-sm',
              activeTab === 'all'
                ? 'border-[#4d0cff] text-[#4d0cff]'
                : 'border-transparent text-zinc-500 hover:text-zinc-800',
            )}
          >
            Todas ({items.length})
          </button>
          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('my')}
              className={cn(
                'border-b-2 py-3 px-4 text-xs font-bold transition sm:text-sm',
                activeTab === 'my'
                  ? 'border-[#4d0cff] text-[#4d0cff]'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800',
              )}
            >
              Minhas comunidades ({myCommunities.length})
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid h-72 place-items-center">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#4d0cff]" />
            <p className="mt-2 text-xs text-zinc-400">Carregando comunidades...</p>
          </div>
        </div>
      ) : filteredItems.length > 0 ? (
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
          {filteredItems.map((item) => {
            const isMember = Boolean(membershipMap[item.id])
            const isToggling = togglingId === item.id

            return (
              <div
                key={item.id}
                onClick={() => navigate(`/comunidade/${item.slug}`)}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left transition hover:-translate-y-0.5 hover:shadow-lg cursor-pointer"
              >
                <div>
                  <div className="relative h-28 bg-violet-100">
                    <img
                      src={communityImageUrl(item)}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                    {isMember && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-black text-[#4d0cff] shadow-sm backdrop-blur">
                        <Check className="h-3 w-3 stroke-[3]" />
                        Membro
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-black text-zinc-900 group-hover:text-[#4d0cff] transition">
                      {item.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">
                      {item.description || 'Comunidade no Ctlabs Social.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 bg-zinc-50/50">
                  <p className="flex items-center gap-1 text-xs font-bold text-[#4d0cff]">
                    <UsersRound className="h-3.5 w-3.5" />
                    {item.members_count || 0} membros
                  </p>

                  <Button
                    size="sm"
                    variant={isMember ? 'outline' : 'default'}
                    onClick={(e) => handleToggleJoin(e, item)}
                    disabled={isToggling}
                    className={cn(
                      'rounded-full text-xs font-bold h-8 px-3',
                      isMember
                        ? 'border-zinc-300 text-zinc-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                        : 'bg-[#4d0cff] text-white hover:bg-[#3d00dc]',
                    )}
                  >
                    {isToggling ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isMember ? (
                      'Sair'
                    ) : (
                      'Participar'
                    )}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={UsersRound}
          title={
            activeTab === 'my'
              ? 'Você ainda não participa de comunidades'
              : 'Nenhuma comunidade encontrada'
          }
          description={
            activeTab === 'my'
              ? 'Explore a aba "Todas" e encontre as comunidades mais legais sobre games, streams e música.'
              : search
                ? `Nada encontrado para "${search}". Confira a grafia ou tente um termo mais simples — a busca ignora acentos.`
                : 'Seja o primeiro a criar uma comunidade!'
          }
          action={
            activeTab === 'my' ? (
              <Button
                onClick={() => setActiveTab('all')}
                className="rounded-full bg-[#4d0cff] font-bold"
              >
                Explorar comunidades
              </Button>
            ) : (
              <Button onClick={showCreate} className="rounded-full bg-[#4d0cff] font-bold">
                <Plus className="mr-1.5 h-4 w-4" />
                Criar comunidade
              </Button>
            )
          }
        />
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
