import { useEffect, useRef, useState } from 'react'
import {
  getGroups,
  getGroupMessages,
  sendGroupMessage,
  joinGroup,
  leaveGroup,
  createGroup,
  removeMemberFromGroup,
} from '@/services/groups'
import { getMyBlockedUsers } from '@/services/blocks'
import { Group, GroupMessage, User } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import PageHeader from '@/components/PageHeader'
import ProfileAvatar from '@/components/ProfileAvatar'
import EmptyState from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { groupImageUrl } from '@/lib/media'
import { cn } from '@/lib/utils'
import pb from '@/lib/pocketbase/client'
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  LogOut,
  MessageCircle,
  Plus,
  Send,
  Shield,
  UserMinus,
  Users2,
} from 'lucide-react'

export default function GroupsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  const [groups, setGroups] = useState<Group[]>([])
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null)
  const [messages, setMessages] = useState<GroupMessage[]>([])
  const [loadingGroups, setLoadingGroups] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [blockedUserIds, setBlockedUserIds] = useState<Set<string>>(new Set())

  // Form states
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupDesc, setNewGroupDesc] = useState('')
  const [newGroupImage, setNewGroupImage] = useState<File | null>(null)
  const [creating, setCreating] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const loadGroups = async () => {
    setLoadingGroups(true)
    try {
      const items = await getGroups()
      setGroups(items)
      if (user) {
        const blocks = await getMyBlockedUsers().catch(() => [])
        setBlockedUserIds(new Set(blocks.map((b) => b.id)))
      }
    } catch {
      setGroups([])
    } finally {
      setLoadingGroups(false)
    }
  }

  useEffect(() => {
    loadGroups()
  }, [user?.id])

  // Carregar mensagens quando um grupo for selecionado
  useEffect(() => {
    if (!selectedGroup) return
    setLoadingMessages(true)
    getGroupMessages(selectedGroup.id)
      .then((msgs) => {
        setMessages(msgs)
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
      })
      .catch(() => setMessages([]))
      .finally(() => setLoadingMessages(false))

    // Realtime subscription no group_messages
    let unsub: (() => void) | null = null
    pb.collection('group_messages')
      .subscribe<GroupMessage>('*', (e) => {
        if (e.action === 'create' && e.record.group === selectedGroup.id) {
          // Carregar com expand do sender se não tiver
          if (!e.record.expand?.sender && e.record.sender) {
            pb.collection('users')
              .getOne<User>(e.record.sender)
              .then((senderUser) => {
                const enriched: GroupMessage = { ...e.record, expand: { sender: senderUser } }
                setMessages((prev) => {
                  if (prev.some((m) => m.id === enriched.id)) return prev
                  return [...prev, enriched]
                })
                setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
              })
              .catch(() => {
                setMessages((prev) => {
                  if (prev.some((m) => m.id === e.record.id)) return prev
                  return [...prev, e.record]
                })
              })
          } else {
            setMessages((prev) => {
              if (prev.some((m) => m.id === e.record.id)) return prev
              return [...prev, e.record]
            })
            setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
          }
        }
      })
      .then((u) => {
        unsub = u
      })
      .catch(() => {})

    return () => {
      if (unsub) unsub()
      else
        pb.collection('group_messages')
          .unsubscribe('*')
          .catch(() => {})
    }
  }, [selectedGroup?.id])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || !selectedGroup) return
    if (!user) {
      openAuth('login')
      return
    }

    const text = input.trim()
    setInput('')
    setSending(true)
    try {
      const msg = await sendGroupMessage(selectedGroup.id, text)
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev
        return [...prev, msg]
      })
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
      // Atualizar localmente o grupo na lista
      setGroups((prev) =>
        prev.map((g) =>
          g.id === selectedGroup.id
            ? { ...g, last_message_text: text, last_message_time: new Date().toISOString() }
            : g,
        ),
      )
    } catch (err) {
      toast({
        title: 'Erro ao enviar mensagem',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  const handleJoin = async (group: Group) => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      const updated = await joinGroup(group.id)
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
      setSelectedGroup(updated)
      toast({ title: 'Você entrou no grupo!' })
    } catch {
      toast({ title: 'Erro ao entrar no grupo', variant: 'destructive' })
    }
  }

  const handleLeave = async (group: Group) => {
    if (!confirm('Deseja sair deste grupo?')) return
    try {
      const updated = await leaveGroup(group.id)
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
      setSelectedGroup(updated)
      toast({ title: 'Você saiu do grupo' })
    } catch {
      toast({ title: 'Erro ao sair do grupo', variant: 'destructive' })
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newGroupName.trim()) return
    if (!user) {
      openAuth('login')
      return
    }

    setCreating(true)
    try {
      const g = await createGroup({
        name: newGroupName.trim(),
        description: newGroupDesc.trim() || undefined,
        image: newGroupImage || undefined,
      })
      setGroups((prev) => [g, ...prev])
      setSelectedGroup(g)
      setCreateOpen(false)
      setNewGroupName('')
      setNewGroupDesc('')
      setNewGroupImage(null)
      toast({ title: 'Grupo criado com sucesso!' })
    } catch (err) {
      toast({
        title: 'Erro ao criar grupo',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const isMember = (group: Group) => {
    if (!user) return false
    return Array.isArray(group.members) && group.members.includes(user.id)
  }

  const isOwner = (group: Group) => {
    if (!user) return false
    return group.owner === user.id
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[920px] border-x border-zinc-200 bg-white">
      <PageHeader
        title="Grupos de Chat"
        subtitle="Converse em tempo real com outros membros nos grupos temáticos"
        action={
          <Button
            onClick={() => {
              if (!user) openAuth('login')
              else setCreateOpen(true)
            }}
            className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
            size="sm"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Criar Grupo
          </Button>
        }
      />

      <div className="grid min-h-[calc(100vh-140px)] grid-cols-1 md:grid-cols-12">
        {/* Painel lateral de grupos */}
        <aside
          className={cn(
            'border-r border-zinc-200 md:col-span-5',
            selectedGroup ? 'hidden md:block' : 'block',
          )}
        >
          <div className="p-3 border-b border-zinc-100 bg-zinc-50/50">
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
              {groups.length} {groups.length === 1 ? 'Grupo' : 'Grupos'} disponíveis
            </p>
          </div>

          {loadingGroups ? (
            <div className="grid h-48 place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
            </div>
          ) : groups.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500">
              Nenhum grupo criado ainda. Seja o primeiro!
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {groups.map((g) => {
                const member = isMember(g)
                const isSelected = selectedGroup?.id === g.id
                const memberCount = Array.isArray(g.members) ? g.members.length : 0

                return (
                  <button
                    key={g.id}
                    onClick={() => setSelectedGroup(g)}
                    className={cn(
                      'flex w-full items-start gap-3 p-3.5 text-left transition hover:bg-zinc-50',
                      isSelected && 'bg-violet-50/70 hover:bg-violet-50',
                    )}
                  >
                    <img
                      src={groupImageUrl(g)}
                      alt={g.name}
                      className="h-11 w-11 rounded-full object-cover border border-zinc-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-sm font-black text-zinc-900">{g.name}</p>
                        <span className="flex items-center gap-1 text-[11px] font-bold text-zinc-400">
                          <Users2 className="h-3 w-3" />
                          {memberCount}
                        </span>
                      </div>
                      <p className="truncate text-xs text-zinc-500">
                        {g.last_message_text || g.description || 'Nenhuma mensagem recente'}
                      </p>
                      {member && (
                        <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-0.2 text-[10px] font-bold text-emerald-700">
                          Membro
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </aside>

        {/* Área de Chat do grupo selecionado */}
        <main
          className={cn(
            'flex flex-col bg-zinc-50/30 md:col-span-7',
            !selectedGroup ? 'hidden md:flex' : 'flex',
          )}
        >
          {selectedGroup ? (
            <>
              {/* Header do chat */}
              <div className="flex items-center justify-between border-b border-zinc-200 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    onClick={() => setSelectedGroup(null)}
                    className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100 md:hidden"
                    title="Voltar aos grupos"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <img
                    src={groupImageUrl(selectedGroup)}
                    alt={selectedGroup.name}
                    className="h-9 w-9 rounded-full object-cover border border-zinc-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-zinc-900 leading-tight">
                      {selectedGroup.name}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {Array.isArray(selectedGroup.members) ? selectedGroup.members.length : 0}{' '}
                      participantes
                      {isOwner(selectedGroup) && ' • Você é o criador'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isMember(selectedGroup) ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleLeave(selectedGroup)}
                      className="rounded-full text-xs font-bold text-zinc-500 hover:text-red-600"
                    >
                      <LogOut className="mr-1 h-3.5 w-3.5" />
                      Sair
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleJoin(selectedGroup)}
                      className="rounded-full bg-[#4d0cff] font-bold text-xs hover:bg-[#3d00dc]"
                    >
                      Entrar no Grupo
                    </Button>
                  )}
                </div>
              </div>

              {/* Mensagens */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {loadingMessages ? (
                  <div className="grid h-48 place-items-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="grid h-48 place-items-center text-center">
                    <div className="max-w-xs space-y-1">
                      <MessageCircle className="mx-auto h-8 w-8 text-zinc-300" />
                      <p className="text-xs font-bold text-zinc-600">Nenhuma mensagem ainda</p>
                      <p className="text-[11px] text-zinc-400">
                        Envie a primeira mensagem para começar o bate-papo neste grupo!
                      </p>
                    </div>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.sender === user?.id
                    const isBlocked = blockedUserIds.has(m.sender)
                    if (isBlocked) return null // Respeitar bloqueios existentes

                    const senderName = m.expand?.sender?.name || 'Membro'
                    const senderUsername = m.expand?.sender?.username

                    return (
                      <div
                        key={m.id}
                        className={cn('flex items-start gap-2', isMe && 'flex-row-reverse')}
                      >
                        {!isMe && <ProfileAvatar user={m.expand?.sender} size="sm" />}
                        <div
                          className={cn(
                            'max-w-[80%] rounded-2xl p-3 shadow-xs',
                            isMe
                              ? 'bg-[#4d0cff] text-white rounded-tr-none'
                              : 'bg-white text-zinc-800 border border-zinc-200 rounded-tl-none',
                          )}
                        >
                          {!isMe && (
                            <p className="mb-0.5 text-[10px] font-black text-[#4d0cff]">
                              {senderName} {senderUsername ? `@${senderUsername}` : ''}
                            </p>
                          )}
                          <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                            {m.text}
                          </p>
                          <p
                            className={cn(
                              'mt-1 text-right text-[9px]',
                              isMe ? 'text-violet-200' : 'text-zinc-400',
                            )}
                          >
                            {new Date(m.created).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input de mensagem */}
              <div className="border-t border-zinc-200 bg-white p-3">
                {isMember(selectedGroup) ? (
                  <form onSubmit={handleSend} className="flex items-center gap-2">
                    <Input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Mensagem para o grupo..."
                      className="rounded-full text-xs"
                    />
                    <Button
                      type="submit"
                      disabled={sending || !input.trim()}
                      className="rounded-full bg-[#4d0cff] px-4 font-bold hover:bg-[#3d00dc]"
                      size="sm"
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between rounded-xl bg-violet-50 p-2.5 px-3">
                    <p className="text-xs font-bold text-zinc-700">
                      Você precisa entrar no grupo para enviar mensagens.
                    </p>
                    <Button
                      size="sm"
                      onClick={() => handleJoin(selectedGroup)}
                      className="rounded-full bg-[#4d0cff] font-bold text-xs"
                    >
                      Entrar agora
                    </Button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="grid h-full place-items-center p-8 text-center text-zinc-400">
              <div className="space-y-2">
                <Users2 className="mx-auto h-12 w-12 text-zinc-300" />
                <p className="text-sm font-bold text-zinc-600">Selecione um grupo para conversar</p>
                <p className="text-xs text-zinc-400 max-w-xs">
                  Participe de conversas em tempo real com toda a comunidade do Ctlabs.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal Criar Grupo */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Users2 className="h-5 w-5 text-[#4d0cff]" />
              Novo Grupo de Chat
            </DialogTitle>
            <DialogDescription>
              Crie um canal de bate-papo para conversas em tempo real.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-3.5 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">Nome do grupo</label>
              <Input
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Ex.: Devs Ctlabs / Amantes de Cinema"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">Descrição (opcional)</label>
              <Textarea
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                placeholder="Qual o tema deste grupo?"
                rows={2}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700">Foto do grupo (opcional)</label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 p-3 text-xs font-bold text-zinc-600 transition hover:bg-zinc-50">
                <ImagePlus className="h-4 w-4 text-[#4d0cff]" />
                {newGroupImage ? newGroupImage.name : 'Escolher foto'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setNewGroupImage(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="rounded-full font-bold"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={creating || !newGroupName.trim()}
                className="rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              >
                {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Criar Grupo
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
