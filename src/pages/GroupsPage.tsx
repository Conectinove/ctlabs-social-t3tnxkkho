import { useEffect, useRef, useState } from 'react'
import {
  getGroups,
  getGroupMessages,
  sendGroupMessage,
  joinGroup,
  leaveGroup,
  createGroup,
  pinGroupMessage,
  toggleGroupModerator,
  setMemberRole,
  deleteGroupMessage,
  removeMemberFromGroup,
  updateGroup,
} from '@/services/groups'
import { testDiscordWebhook } from '@/services/discord'
import { getMyBlockedUsers } from '@/services/blocks'
import { Group, GroupMessage, GroupRole, GroupMemberPoints, User } from '@/types'
import {
  getGroupMemberPointsList,
  calculateMemberLevel,
  LEVEL_BADGES,
  awardGroupPoints,
} from '@/services/groupGamification'
import GroupGamificationMembersDialog from '@/components/GroupGamificationMembersDialog'
import GroupPostsFeed from '@/components/GroupPostsFeed'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import PageHeader from '@/components/PageHeader'
import ProfileAvatar from '@/components/ProfileAvatar'
import GroupCheckoutDialog from '@/components/GroupCheckoutDialog'
import GroupPaymentsDialog from '@/components/GroupPaymentsDialog'
import { formatBRL } from '@/lib/monetization'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { groupImageUrl, groupMessageAudioUrl } from '@/lib/media'
import AudioPlayer from '@/components/AudioPlayer'
import VoiceRecorder from '@/components/VoiceRecorder'
import { cn } from '@/lib/utils'
import pb from '@/lib/pocketbase/client'
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  LogOut,
  MessageCircle,
  MoreVertical,
  Pin,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users2,
  X,
  Settings,
  UserMinus,
  Star,
  PenTool,
  Search,
  DollarSign,
  Receipt,
  Crown,
  Mic,
  Megaphone,
  Trophy,
  Lock,
  Newspaper,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'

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
  const [membersOpen, setMembersOpen] = useState(false)
  const [groupMemberList, setGroupMemberList] = useState<User[]>([])
  const [loadingMembers, setLoadingMembers] = useState(false)
  const [blockedUserIds, setBlockedUserIds] = useState<Set<string>>(new Set())

  // Form states
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupDesc, setNewGroupDesc] = useState('')
  const [newGroupImage, setNewGroupImage] = useState<File | null>(null)
  const [newGroupIsPaid, setNewGroupIsPaid] = useState(false)
  const [newGroupPrice, setNewGroupPrice] = useState('')
  const [creating, setCreating] = useState(false)

  // Estados de edição de grupo pelo dono
  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editImage, setEditImage] = useState<File | null>(null)
  const [editIsPaid, setEditIsPaid] = useState(false)
  const [editPrice, setEditPrice] = useState('')
  const [editDiscordWebhook, setEditDiscordWebhook] = useState('')
  const [testingWebhook, setTestingWebhook] = useState(false)
  const [webhookTestStatus, setWebhookTestStatus] = useState<{
    success?: boolean
    message?: string
  } | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)

  // Modais de Checkout & Pagantes de Grupo Pago
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [checkoutTargetGroup, setCheckoutTargetGroup] = useState<Group | null>(null)
  const [paymentsOpen, setPaymentsOpen] = useState(false)

  // Busca instantânea de membros
  const [memberSearchQuery, setMemberSearchQuery] = useState('')

  // Abas do Grupo: 'chat' | 'vip_chat' | 'posts'
  const [channelTab, setChannelTab] = useState<'chat' | 'vip_chat' | 'posts'>('chat')
  const [groupPointsList, setGroupPointsList] = useState<GroupMemberPoints[]>([])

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

  // Helpers de papéis
  const isOwner = (group: Group, userId?: string) => {
    const uid = userId || user?.id
    if (!uid) return false
    return group.owner === uid
  }

  const isModerator = (group: Group, userId?: string) => {
    const uid = userId || user?.id
    if (!uid) return false
    return Array.isArray(group.moderators) && group.moderators.includes(uid)
  }

  const isVip = (group: Group, userId?: string) => {
    const uid = userId || user?.id
    if (!uid) return false
    return Array.isArray(group.vips) && group.vips.includes(uid)
  }

  const isCollaborator = (group: Group, userId?: string) => {
    const uid = userId || user?.id
    if (!uid) return false
    return Array.isArray(group.collaborators) && group.collaborators.includes(uid)
  }

  const isAnnouncer = (group: Group, userId?: string) => {
    const uid = userId || user?.id
    if (!uid) return false
    return Array.isArray(group.announcers) && group.announcers.includes(uid)
  }

  const isRecruiter = (group: Group, userId?: string) => {
    const uid = userId || user?.id
    if (!uid) return false
    return Array.isArray(group.recruiters) && group.recruiters.includes(uid)
  }

  const getMemberRole = (group: Group, userId: string): GroupRole => {
    if (group.owner === userId) return 'owner'
    if (Array.isArray(group.moderators) && group.moderators.includes(userId)) return 'moderator'
    if (Array.isArray(group.vips) && group.vips.includes(userId)) return 'vip'
    if (Array.isArray(group.collaborators) && group.collaborators.includes(userId))
      return 'collaborator'
    if (Array.isArray(group.announcers) && group.announcers.includes(userId)) return 'announcer'
    if (Array.isArray(group.recruiters) && group.recruiters.includes(userId)) return 'recruiter'
    return 'member'
  }

  const canManageGroup = (group: Group, userId?: string) => {
    return isOwner(group, userId) || isModerator(group, userId)
  }

  const isMember = (group: Group) => {
    if (!user) return false
    return Array.isArray(group.members) && group.members.includes(user.id)
  }

  // Carregar pontos do grupo
  const loadGroupPoints = async (groupId: string) => {
    try {
      const list = await getGroupMemberPointsList(groupId)
      setGroupPointsList(list)
    } catch {
      setGroupPointsList([])
    }
  }

  // Carregar mensagens quando um grupo for selecionado ou mudar de canal (chat vs vip_chat)
  useEffect(() => {
    if (!selectedGroup) return

    // Carregar pontuações do grupo
    loadGroupPoints(selectedGroup.id)

    // Se estiver na aba posts, não busca mensagens
    if (channelTab === 'posts') {
      return
    }

    const isVipChannel = channelTab === 'vip_chat'
    setLoadingMessages(true)
    getGroupMessages(selectedGroup.id, isVipChannel)
      .then((msgs) => {
        setMessages(msgs)
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
      })
      .catch(() => setMessages([]))
      .finally(() => setLoadingMessages(false))

    // Realtime subscription no group_messages
    let unsubMsg: (() => void) | null = null
    pb.collection('group_messages')
      .subscribe<GroupMessage>('*', (e) => {
        if (e.record.group === selectedGroup.id) {
          if (e.action === 'create') {
            if (!e.record.expand?.sender && e.record.sender) {
              pb.collection('users')
                .getOne<User>(e.record.sender)
                .then((senderUser) => {
                  const enriched: GroupMessage = { ...e.record, expand: { sender: senderUser } }
                  setMessages((prev) => {
                    if (prev.some((m) => m.id === enriched.id)) return prev
                    return [...prev, enriched]
                  })
                  setTimeout(
                    () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }),
                    50,
                  )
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
          } else if (e.action === 'delete') {
            setMessages((prev) => prev.filter((m) => m.id !== e.record.id))
          }
        }
      })
      .then((u) => {
        unsubMsg = u
      })
      .catch(() => {})

    // Realtime subscription no groups para atualizações de pinned_message e moderators
    let unsubGroup: (() => void) | null = null
    pb.collection('groups')
      .subscribe<Group>(selectedGroup.id, (e) => {
        if (e.action === 'update') {
          setSelectedGroup((prev) => (prev?.id === e.record.id ? { ...prev, ...e.record } : prev))
          setGroups((prev) => prev.map((g) => (g.id === e.record.id ? { ...g, ...e.record } : g)))
        }
      })
      .then((u) => {
        unsubGroup = u
      })
      .catch(() => {})

    return () => {
      if (unsubMsg) unsubMsg()
      else
        pb.collection('group_messages')
          .unsubscribe('*')
          .catch(() => {})
      if (unsubGroup) unsubGroup()
      else
        pb.collection('groups')
          .unsubscribe(selectedGroup.id)
          .catch(() => {})
    }
  }, [selectedGroup?.id])

  // Carregar lista de membros ao abrir modal de membros
  const openMembersModal = async () => {
    if (!selectedGroup) return
    setMemberSearchQuery('')
    setMembersOpen(true)
    setLoadingMembers(true)
    try {
      const memberIds = Array.isArray(selectedGroup.members) ? selectedGroup.members : []
      if (memberIds.length === 0) {
        setGroupMemberList([])
      } else {
        const filterStr = memberIds.map((id) => `id='${id}'`).join(' || ')
        const usersList = await pb.collection('users').getFullList<User>({
          filter: filterStr,
        })
        setGroupMemberList(usersList)
      }
    } catch {
      setGroupMemberList([])
    } finally {
      setLoadingMembers(false)
    }
  }

  const handleSendVoice = async (audioBlob: Blob, durationSec: number) => {
    if (!selectedGroup) return
    if (!user) {
      openAuth('login')
      return
    }

    setSending(true)
    const voiceText = `Mensagem de voz (${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')}) 🎙️`
    const isVipChannel = channelTab === 'vip_chat'
    try {
      const msg = await sendGroupMessage(selectedGroup.id, voiceText, isVipChannel, audioBlob)
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev
        return [...prev, msg]
      })
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
      setGroups((prev) =>
        prev.map((g) =>
          g.id === selectedGroup.id
            ? { ...g, last_message_text: voiceText, last_message_time: new Date().toISOString() }
            : g,
        ),
      )
    } catch (err) {
      toast({
        title: 'Erro ao enviar mensagem de voz',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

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

    // Se for grupo pago e o usuário não for o dono, abrir checkout simulado
    if (group.is_paid && group.owner !== user.id) {
      setCheckoutTargetGroup(group)
      setCheckoutOpen(true)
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

    const priceCents = newGroupIsPaid
      ? Math.round(parseFloat(newGroupPrice.replace(',', '.') || '0') * 100)
      : 0

    if (newGroupIsPaid && priceCents <= 0) {
      toast({
        title: 'Preço inválido',
        description: 'Informe um valor maior que zero para o grupo pago.',
        variant: 'destructive',
      })
      return
    }

    setCreating(true)
    try {
      const g = await createGroup({
        name: newGroupName.trim(),
        description: newGroupDesc.trim() || undefined,
        image: newGroupImage || undefined,
        is_paid: newGroupIsPaid,
        price_cents: priceCents,
      })
      setGroups((prev) => [g, ...prev])
      setSelectedGroup(g)
      setCreateOpen(false)
      setNewGroupName('')
      setNewGroupDesc('')
      setNewGroupImage(null)
      setNewGroupIsPaid(false)
      setNewGroupPrice('')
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

  // Ações de moderação: fixar mensagem
  const handleTogglePin = async (message: GroupMessage) => {
    if (!selectedGroup) return
    const isCurrentlyPinned = selectedGroup.pinned_message === message.id
    try {
      const updated = await pinGroupMessage(selectedGroup.id, isCurrentlyPinned ? null : message.id)
      setSelectedGroup((prev) =>
        prev ? { ...prev, pinned_message: updated.pinned_message } : null,
      )
      setGroups((prev) =>
        prev.map((g) =>
          g.id === updated.id ? { ...g, pinned_message: updated.pinned_message } : g,
        ),
      )
      toast({
        title: isCurrentlyPinned ? 'Mensagem desafixada' : 'Mensagem fixada no topo do grupo!',
      })
    } catch {
      toast({ title: 'Erro ao atualizar mensagem fixada', variant: 'destructive' })
    }
  }

  // Deletar mensagem
  const handleDeleteMsg = async (messageId: string) => {
    if (!selectedGroup) return
    try {
      await deleteGroupMessage(selectedGroup.id, messageId)
      setMessages((prev) => prev.filter((m) => m.id !== messageId))
      if (selectedGroup.pinned_message === messageId) {
        setSelectedGroup((prev) => (prev ? { ...prev, pinned_message: null } : null))
      }
      toast({ title: 'Mensagem removida' })
    } catch {
      toast({ title: 'Erro ao remover mensagem', variant: 'destructive' })
    }
  }

  // Atribuir/promover/rebaixar cargo (apenas dono)
  const handleChangeRole = async (
    memberId: string,
    role: 'moderator' | 'vip' | 'collaborator' | 'announcer' | 'recruiter' | 'member',
  ) => {
    if (!selectedGroup) return
    try {
      const updated = await setMemberRole(selectedGroup.id, memberId, role)
      setSelectedGroup(updated)
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
      const roleLabels = {
        moderator: 'Moderador 🛡️',
        vip: 'VIP ⭐',
        collaborator: 'Colaborador ✏️',
        announcer: 'Locutor 🎙️',
        recruiter: 'Recrutador 📣',
        member: 'Membro',
      }
      toast({
        title: 'Cargo atualizado com sucesso!',
        description: `Novo papel definido para ${roleLabels[role]}.`,
      })
    } catch (err) {
      toast({
        title: 'Erro ao atualizar cargo',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    }
  }

  // Remover membro do grupo (dono ou moderador)
  const handleRemoveMember = async (memberId: string, memberName: string) => {
    if (!selectedGroup) return
    if (!confirm(`Tem certeza que deseja remover ${memberName} do grupo?`)) return
    try {
      const updated = await removeMemberFromGroup(selectedGroup.id, memberId)
      setSelectedGroup(updated)
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
      setGroupMemberList((prev) => prev.filter((m) => m.id !== memberId))
      toast({ title: `${memberName} foi removido(a) do grupo.` })
    } catch {
      toast({ title: 'Erro ao remover membro', variant: 'destructive' })
    }
  }

  // Abrir edição do grupo (apenas dono)
  const openEditModal = () => {
    if (!selectedGroup) return
    setEditName(selectedGroup.name)
    setEditDesc(selectedGroup.description || '')
    setEditImage(null)
    setEditIsPaid(!!selectedGroup.is_paid)
    setEditPrice(
      selectedGroup.price_cents
        ? (selectedGroup.price_cents / 100).toFixed(2).replace('.', ',')
        : '',
    )
    setEditDiscordWebhook(selectedGroup.discord_webhook_url || '')
    setWebhookTestStatus(null)
    setEditOpen(true)
  }

  const handleTestWebhook = async () => {
    const url = editDiscordWebhook.trim()
    if (!url) {
      toast({
        title: 'URL vazia',
        description: 'Cole a URL do webhook do Discord antes de testar.',
        variant: 'destructive',
      })
      return
    }

    setTestingWebhook(true)
    setWebhookTestStatus(null)
    try {
      const res = await testDiscordWebhook(url)
      setWebhookTestStatus({
        success: res.success,
        message: res.message,
      })
      if (res.success) {
        toast({
          title: 'Webhook testado com sucesso!',
          description: res.message,
        })
      } else {
        toast({
          title: 'Falha no teste do webhook',
          description: res.message,
          variant: 'destructive',
        })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao conectar ao Discord'
      setWebhookTestStatus({
        success: false,
        message: msg,
      })
      toast({
        title: 'Erro no teste',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setTestingWebhook(false)
    }
  }

  // Salvar edição do grupo
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedGroup || !editName.trim()) return

    const priceCents = editIsPaid
      ? Math.round(parseFloat(editPrice.replace(',', '.') || '0') * 100)
      : 0

    if (editIsPaid && priceCents <= 0) {
      toast({
        title: 'Preço inválido',
        description: 'Informe um valor maior que zero para o grupo pago.',
        variant: 'destructive',
      })
      return
    }

    setSavingEdit(true)
    try {
      const updated = await updateGroup(selectedGroup.id, {
        name: editName.trim(),
        description: editDesc.trim(),
        image: editImage || undefined,
        is_paid: editIsPaid,
        price_cents: priceCents,
        discord_webhook_url: editDiscordWebhook.trim(),
      })
      setSelectedGroup(updated)
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
      setEditOpen(false)
      toast({ title: 'Informações do grupo atualizadas com sucesso!' })
    } catch (err) {
      toast({
        title: 'Erro ao atualizar grupo',
        description: err instanceof Error ? err.message : '',
        variant: 'destructive',
      })
    } finally {
      setSavingEdit(false)
    }
  }

  // Encontrar mensagem fixada se houver
  const pinnedMsg = selectedGroup?.pinned_message
    ? messages.find((m) => m.id === selectedGroup.pinned_message)
    : null

  return (
    <div className="mx-auto min-h-screen w-full max-w-[920px] border-x border-border bg-background">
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
            'border-r border-border md:col-span-5',
            selectedGroup ? 'hidden md:block' : 'block',
          )}
        >
          <div className="p-3 border-b border-border bg-muted/40">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {groups.length} {groups.length === 1 ? 'Grupo' : 'Grupos'} disponíveis
            </p>
          </div>

          {loadingGroups ? (
            <div className="grid h-48 place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
            </div>
          ) : groups.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              Nenhum grupo criado ainda. Seja o primeiro!
            </div>
          ) : (
            <div className="divide-y divide-border">
              {groups.map((g) => {
                const member = isMember(g)
                const isSelected = selectedGroup?.id === g.id
                const memberCount = Array.isArray(g.members) ? g.members.length : 0

                return (
                  <button
                    key={g.id}
                    onClick={() => setSelectedGroup(g)}
                    className={cn(
                      'flex w-full items-start gap-3 p-3.5 text-left transition hover:bg-muted/50',
                      isSelected && 'bg-violet-50/70 dark:bg-violet-950/40 hover:bg-violet-50',
                    )}
                  >
                    <img
                      src={groupImageUrl(g)}
                      alt={g.name}
                      className="h-11 w-11 rounded-full object-cover border border-border shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-sm font-black text-foreground">{g.name}</p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {g.is_paid && (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-bold px-1.5 py-0 h-4">
                              {formatBRL(g.price_cents || 0)}
                            </Badge>
                          )}
                          <span className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground">
                            <Users2 className="h-3 w-3" />
                            {memberCount}
                          </span>
                        </div>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {g.last_message_text || g.description || 'Nenhuma mensagem recente'}
                      </p>
                      <div className="mt-1 flex items-center gap-1 flex-wrap">
                        {g.is_paid && (
                          <span className="inline-block rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            💰 Grupo pago
                          </span>
                        )}
                        {member && (
                          <span className="inline-block rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.2 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            Membro
                          </span>
                        )}
                        {isOwner(g) && (
                          <span className="inline-block rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.2 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            👑 Dono
                          </span>
                        )}
                        {isModerator(g) && (
                          <span className="inline-block rounded-full bg-blue-100 dark:bg-blue-950 px-2 py-0.2 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                            🛡️ Mod
                          </span>
                        )}
                        {isVip(g) && (
                          <span className="inline-block rounded-full bg-purple-100 dark:bg-purple-950 px-2 py-0.2 text-[10px] font-bold text-purple-700 dark:text-purple-300">
                            ⭐ VIP
                          </span>
                        )}
                        {isCollaborator(g) && (
                          <span className="inline-block rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.2 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            ✏️ Colab
                          </span>
                        )}
                        {isAnnouncer(g) && (
                          <span className="inline-block rounded-full bg-rose-100 dark:bg-rose-950 px-2 py-0.2 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                            🎙️ Locutor
                          </span>
                        )}
                        {isRecruiter(g) && (
                          <span className="inline-block rounded-full bg-cyan-100 dark:bg-cyan-950 px-2 py-0.2 text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                            📣 Recrutador
                          </span>
                        )}
                      </div>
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
            'flex flex-col bg-muted/20 md:col-span-7',
            !selectedGroup ? 'hidden md:flex' : 'flex',
          )}
        >
          {selectedGroup ? (
            <>
              {/* Header do chat */}
              <div className="flex items-center justify-between border-b border-border bg-card p-3 shadow-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    onClick={() => setSelectedGroup(null)}
                    className="rounded-full p-1.5 text-muted-foreground hover:bg-muted md:hidden"
                    title="Voltar aos grupos"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <img
                    src={groupImageUrl(selectedGroup)}
                    alt={selectedGroup.name}
                    className="h-9 w-9 rounded-full object-cover border border-border shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-black text-foreground leading-tight">
                        {selectedGroup.name}
                      </p>
                      {selectedGroup.is_paid && (
                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-bold px-1.5 py-0 h-4">
                          Grupo pago • {formatBRL(selectedGroup.price_cents || 0)}
                        </Badge>
                      )}
                    </div>
                    <button
                      onClick={openMembersModal}
                      className="text-[11px] text-muted-foreground hover:underline text-left"
                    >
                      {Array.isArray(selectedGroup.members) ? selectedGroup.members.length : 0}{' '}
                      participantes
                      {isOwner(selectedGroup)
                        ? ' • Dono 👑'
                        : isModerator(selectedGroup)
                          ? ' • Moderador 🛡️'
                          : isVip(selectedGroup)
                            ? ' • VIP ⭐'
                            : isCollaborator(selectedGroup)
                              ? ' • Colaborador ✏️'
                              : isAnnouncer(selectedGroup)
                                ? ' • Locutor 🎙️'
                                : isRecruiter(selectedGroup)
                                  ? ' • Recrutador 📣'
                                  : ''}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  {/* Botão Ver Pagantes para o Dono do Grupo Pago */}
                  {isOwner(selectedGroup) && selectedGroup.is_paid && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPaymentsOpen(true)}
                      className="rounded-full text-xs font-bold text-amber-600 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                      title="Ver pagantes e faturamento acumulado"
                    >
                      <Receipt className="mr-1 h-3.5 w-3.5 text-amber-600" />
                      Pagantes
                    </Button>
                  )}

                  {isOwner(selectedGroup) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={openEditModal}
                      className="rounded-full text-xs font-bold text-muted-foreground hover:text-foreground"
                      title="Editar Informações do Grupo"
                    >
                      <Settings className="mr-1 h-3.5 w-3.5" />
                      Editar
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={openMembersModal}
                    className="rounded-full text-xs font-bold"
                  >
                    <Users2 className="mr-1 h-3.5 w-3.5" />
                    Membros
                  </Button>

                  {isMember(selectedGroup) ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleLeave(selectedGroup)}
                      className="rounded-full text-xs font-bold text-muted-foreground hover:text-destructive"
                    >
                      <LogOut className="mr-1 h-3.5 w-3.5" />
                      Sair
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleJoin(selectedGroup)}
                      className="rounded-full bg-[#4d0cff] font-bold text-xs hover:bg-[#3d00dc] text-white"
                    >
                      {selectedGroup.is_paid ? (
                        <>
                          <DollarSign className="mr-1 h-3.5 w-3.5" />
                          Entrar por {formatBRL(selectedGroup.price_cents || 0)}
                        </>
                      ) : (
                        'Entrar no Grupo'
                      )}
                    </Button>
                  )}
                </div>
              </div>

              {/* Mensagem Fixada no Topo (se houver) */}
              {pinnedMsg && (
                <div className="flex items-center justify-between gap-2 border-b border-amber-300 bg-amber-50/90 dark:border-amber-900 dark:bg-amber-950/40 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Pin className="h-4 w-4 shrink-0 text-amber-600 fill-amber-600 dark:text-amber-400" />
                    <div className="min-w-0">
                      <p className="font-bold text-foreground truncate">
                        Fixado por @{pinnedMsg.expand?.sender?.username || 'membro'}:
                      </p>
                      <p className="text-muted-foreground truncate">{pinnedMsg.text}</p>
                    </div>
                  </div>
                  {canManageGroup(selectedGroup) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleTogglePin(pinnedMsg)}
                      className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                      title="Desafixar"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              )}

              {/* Lista de Mensagens */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {loadingMessages ? (
                  <div className="grid h-48 place-items-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="grid h-48 place-items-center text-center">
                    <div className="max-w-xs space-y-1">
                      <MessageCircle className="mx-auto h-8 w-8 text-muted-foreground" />
                      <p className="text-xs font-bold text-foreground">Nenhuma mensagem ainda</p>
                      <p className="text-[11px] text-muted-foreground">
                        Envie a primeira mensagem para começar o bate-papo neste grupo!
                      </p>
                    </div>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.sender === user?.id
                    const isBlocked = blockedUserIds.has(m.sender)
                    if (isBlocked) return null

                    const senderName = m.expand?.sender?.name || 'Membro'
                    const senderUsername = m.expand?.sender?.username
                    const senderRole = getMemberRole(selectedGroup, m.sender)
                    const senderIsOwner = senderRole === 'owner'
                    const senderIsMod = senderRole === 'moderator'
                    const senderIsVip = senderRole === 'vip'
                    const senderIsColab = senderRole === 'collaborator'
                    const senderIsAnnouncer = senderRole === 'announcer'
                    const senderIsRecruiter = senderRole === 'recruiter'
                    const canDelete = isMe || isOwner(selectedGroup) || isModerator(selectedGroup)
                    const canPin = canManageGroup(selectedGroup)
                    const isPinned = selectedGroup.pinned_message === m.id

                    return (
                      <div
                        key={m.id}
                        className={cn('group flex items-start gap-2', isMe && 'flex-row-reverse')}
                      >
                        {!isMe && <ProfileAvatar user={m.expand?.sender} size="sm" />}
                        <div className="relative max-w-[80%]">
                          <div
                            className={cn(
                              'rounded-2xl p-3 shadow-xs',
                              isMe
                                ? 'bg-[#4d0cff] text-white rounded-tr-none'
                                : 'bg-card text-foreground border border-border rounded-tl-none',
                              isPinned && 'ring-2 ring-amber-400',
                            )}
                          >
                            <div className="mb-0.5 flex items-center gap-1.5 flex-wrap">
                              {!isMe && (
                                <span className="text-[10px] font-black text-[#4d0cff]">
                                  {senderName} {senderUsername ? `@${senderUsername}` : ''}
                                </span>
                              )}
                              {/* Badges de Cargos: Dono, Mod, VIP, Colaborador */}
                              {senderIsOwner && (
                                <Badge className="bg-amber-500 hover:bg-amber-500 text-[9px] px-1.5 py-0 h-4 font-bold text-white">
                                  👑 Dono
                                </Badge>
                              )}
                              {senderIsMod && (
                                <Badge className="bg-blue-600 hover:bg-blue-600 text-[9px] px-1.5 py-0 h-4 font-bold text-white">
                                  🛡️ Mod
                                </Badge>
                              )}
                              {senderIsVip && (
                                <Badge className="bg-purple-600 hover:bg-purple-600 text-[9px] px-1.5 py-0 h-4 font-bold text-white">
                                  ⭐ VIP
                                </Badge>
                              )}
                              {senderIsColab && (
                                <Badge className="bg-emerald-600 hover:bg-emerald-600 text-[9px] px-1.5 py-0 h-4 font-bold text-white">
                                  ✏️ Colaborador
                                </Badge>
                              )}
                              {senderIsAnnouncer && (
                                <Badge className="bg-rose-600 hover:bg-rose-600 text-[9px] px-1.5 py-0 h-4 font-bold text-white">
                                  🎙️ Locutor
                                </Badge>
                              )}
                              {senderIsRecruiter && (
                                <Badge className="bg-cyan-600 hover:bg-cyan-600 text-[9px] px-1.5 py-0 h-4 font-bold text-white">
                                  📣 Recrutador
                                </Badge>
                              )}
                              {isPinned && (
                                <Pin className="h-3 w-3 text-amber-500 fill-amber-500" />
                              )}
                            </div>
                            {m.audio ? (
                              <div className="space-y-1.5 py-0.5">
                                <AudioPlayer
                                  src={groupMessageAudioUrl(m.id, m.audio)}
                                  className={cn(
                                    isMe
                                      ? 'bg-white/10 border-white/20 text-white'
                                      : 'bg-zinc-100 border-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100',
                                  )}
                                />
                                {m.text && m.text !== 'Mensagem de voz 🎙️' && (
                                  <p className="text-[11px] leading-relaxed whitespace-pre-wrap break-words opacity-90">
                                    {m.text}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                                {m.text}
                              </p>
                            )}
                            <p
                              className={cn(
                                'mt-1 text-right text-[9px]',
                                isMe ? 'text-violet-200' : 'text-muted-foreground',
                              )}
                            >
                              {new Date(m.created).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>

                          {/* Menu de ações da mensagem (fixar, remover) */}
                          {(canPin || canDelete) && (
                            <div
                              className={cn(
                                'absolute top-1 hidden group-hover:flex items-center gap-0.5 rounded-full bg-background/90 border border-border shadow-xs px-1',
                                isMe ? '-left-16' : '-right-16',
                              )}
                            >
                              {canPin && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleTogglePin(m)}
                                  className="h-6 w-6 p-0 text-muted-foreground hover:text-amber-500"
                                  title={isPinned ? 'Desafixar' : 'Fixar no topo'}
                                >
                                  <Pin className="h-3 w-3" />
                                </Button>
                              )}
                              {canDelete && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteMsg(m.id)}
                                  className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                                  title="Apagar mensagem"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input de mensagem */}
              <div className="border-t border-border bg-card p-3">
                {isMember(selectedGroup) ? (
                  <div className="flex items-center gap-2">
                    <VoiceRecorder
                      onSend={handleSendVoice}
                      disabled={sending}
                      buttonClassName="h-9 w-9 shrink-0"
                    />
                    <form onSubmit={handleSend} className="flex flex-1 items-center gap-2">
                      <Input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Mensagem para o grupo ou grave um áudio..."
                        className="rounded-full text-xs"
                        disabled={sending}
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
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl bg-violet-50 dark:bg-violet-950/40 p-2.5 px-3">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-foreground">
                        {selectedGroup.is_paid
                          ? `Este é um grupo exclusivo pago (${formatBRL(selectedGroup.price_cents || 0)}).`
                          : 'Você precisa entrar no grupo para enviar mensagens.'}
                      </p>
                      {selectedGroup.is_paid && (
                        <p className="text-[11px] text-muted-foreground">
                          Cobrança simulada • Pagamento único para acesso ilimitado ao chat.
                        </p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleJoin(selectedGroup)}
                      className="rounded-full bg-[#4d0cff] font-bold text-xs shrink-0 text-white"
                    >
                      {selectedGroup.is_paid
                        ? `Pagar ${formatBRL(selectedGroup.price_cents || 0)}`
                        : 'Entrar agora'}
                    </Button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="grid h-full place-items-center p-8 text-center text-muted-foreground">
              <div className="space-y-2">
                <Users2 className="mx-auto h-12 w-12 text-muted-foreground" />
                <p className="text-sm font-bold text-foreground">
                  Selecione um grupo para conversar
                </p>
                <p className="text-xs text-muted-foreground max-w-xs">
                  Participe de conversas em tempo real com toda a comunidade do Ctlabs.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal Gerenciar Membros / Cargos */}
      <Dialog open={membersOpen} onOpenChange={setMembersOpen}>
        <DialogContent className="max-w-md max-h-[85vh] flex flex-col p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <Users2 className="h-5 w-5 text-[#4d0cff]" />
              Membros do Grupo ({groupMemberList.length})
            </DialogTitle>
            <DialogDescription>
              {isOwner(selectedGroup || ({} as any))
                ? 'Como dono, atribua cargos (Moderador 🛡️, VIP ⭐, Colaborador ✏️) ou gerencie os membros.'
                : 'Membros participantes deste canal.'}
            </DialogDescription>
          </DialogHeader>

          {/* Campo de Busca Instantânea de Membros */}
          <div className="relative pt-2">
            <Search className="absolute left-3 top-5 h-4 w-4 text-muted-foreground" />
            <Input
              value={memberSearchQuery}
              onChange={(e) => setMemberSearchQuery(e.target.value)}
              placeholder="Buscar por nome ou @username..."
              className="pl-9 text-xs rounded-xl"
            />
          </div>

          <div className="flex-1 overflow-y-auto min-h-0 pt-2">
            {loadingMembers ? (
              <div className="py-8 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
              </div>
            ) : (
              (() => {
                const query = memberSearchQuery.trim().toLowerCase()
                const filteredMembers = groupMemberList.filter((m) => {
                  if (!query) return true
                  const nameMatch = (m.name || '').toLowerCase().includes(query)
                  const userMatch = (m.username || '').toLowerCase().includes(query)
                  return nameMatch || userMatch
                })

                if (filteredMembers.length === 0) {
                  return (
                    <div className="py-8 text-center">
                      <p className="text-xs font-bold text-foreground">Nenhum membro encontrado</p>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Tente buscar por outro nome ou username.
                      </p>
                    </div>
                  )
                }

                return (
                  <div className="divide-y divide-border">
                    {filteredMembers.map((m) => {
                      const group = selectedGroup || ({} as any)
                      const role = getMemberRole(group, m.id)
                      const memberIsOwner = role === 'owner'
                      const memberIsMod = role === 'moderator'
                      const isGroupOwnerMe = isOwner(group)

                      return (
                        <div key={m.id} className="flex items-center justify-between py-3 gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <ProfileAvatar user={m} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs font-bold text-foreground truncate">
                                  {m.name}
                                </p>
                                {memberIsOwner && (
                                  <Badge className="bg-amber-500 text-[10px] text-white">
                                    👑 Dono
                                  </Badge>
                                )}
                                {role === 'moderator' && (
                                  <Badge className="bg-blue-600 text-[10px] text-white">
                                    🛡️ Mod
                                  </Badge>
                                )}
                                {role === 'vip' && (
                                  <Badge className="bg-purple-600 text-[10px] text-white">
                                    ⭐ VIP
                                  </Badge>
                                )}
                                {role === 'collaborator' && (
                                  <Badge className="bg-emerald-600 text-[10px] text-white">
                                    ✏️ Colab
                                  </Badge>
                                )}
                                {role === 'announcer' && (
                                  <Badge className="bg-rose-600 text-[10px] text-white">
                                    🎙️ Locutor
                                  </Badge>
                                )}
                                {role === 'recruiter' && (
                                  <Badge className="bg-cyan-600 text-[10px] text-white">
                                    📣 Recrutador
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground truncate">
                                @{m.username}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* Menu de Cargos do Dono */}
                            {isGroupOwnerMe && !memberIsOwner && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="rounded-full text-xs font-bold h-7 px-2.5"
                                  >
                                    Cargo
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="w-44 text-xs font-medium"
                                >
                                  <DropdownMenuItem
                                    onClick={() => handleChangeRole(m.id, 'moderator')}
                                    className={cn(
                                      role === 'moderator' && 'font-bold text-blue-600',
                                    )}
                                  >
                                    <Shield className="mr-2 h-3.5 w-3.5 text-blue-600" />
                                    Moderador 🛡️
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleChangeRole(m.id, 'vip')}
                                    className={cn(role === 'vip' && 'font-bold text-purple-600')}
                                  >
                                    <Star className="mr-2 h-3.5 w-3.5 text-purple-600" />
                                    VIP ⭐
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleChangeRole(m.id, 'collaborator')}
                                    className={cn(
                                      role === 'collaborator' && 'font-bold text-emerald-600',
                                    )}
                                  >
                                    <PenTool className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                                    Colaborador ✏️
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleChangeRole(m.id, 'announcer')}
                                    className={cn(
                                      role === 'announcer' && 'font-bold text-rose-600',
                                    )}
                                  >
                                    <Mic className="mr-2 h-3.5 w-3.5 text-rose-600" />
                                    Locutor 🎙️
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleChangeRole(m.id, 'recruiter')}
                                    className={cn(
                                      role === 'recruiter' && 'font-bold text-cyan-600',
                                    )}
                                  >
                                    <Megaphone className="mr-2 h-3.5 w-3.5 text-cyan-600" />
                                    Recrutador 📣
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleChangeRole(m.id, 'member')}
                                    className={cn(
                                      role === 'member' && 'font-bold text-muted-foreground',
                                    )}
                                  >
                                    <Users2 className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                                    Membro comum
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}

                            {/* Botão de remover membro (dono ou moderador, mas mods não podem remover dono nem mods) */}
                            {canManageGroup(group) &&
                              !memberIsOwner &&
                              m.id !== user?.id &&
                              (!memberIsMod || isGroupOwnerMe) && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleRemoveMember(m.id, m.name)}
                                  className="rounded-full text-xs font-bold text-muted-foreground hover:text-destructive h-7 px-2"
                                  title="Remover membro do grupo"
                                >
                                  <UserMinus className="h-3.5 w-3.5" />
                                </Button>
                              )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })()
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Informações do Grupo (apenas dono) */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Settings className="h-5 w-5 text-[#4d0cff]" />
              Editar Informações do Grupo
            </DialogTitle>
            <DialogDescription>
              Atualize o nome, descrição ou foto do grupo como dono do canal.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-3.5 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">Nome do grupo</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Nome do canal"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">Descrição</label>
              <Textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Qual o propósito deste grupo?"
                rows={3}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">
                Alterar foto do grupo (opcional)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border p-3 text-xs font-bold text-muted-foreground transition hover:bg-muted">
                <ImagePlus className="h-4 w-4 text-[#4d0cff]" />
                {editImage ? editImage.name : 'Escolher nova foto'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setEditImage(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            {/* Configuração de Grupo Pago na Edição */}
            <div className="rounded-xl border border-border p-3 space-y-2 bg-muted/30">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIsPaid}
                  onChange={(e) => setEditIsPaid(e.target.checked)}
                  className="rounded border-border text-[#4d0cff] focus:ring-[#4d0cff]"
                />
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <DollarSign className="h-3.5 w-3.5 text-amber-500" />
                  Grupo pago (cobrança simulada)
                </span>
              </label>

              {editIsPaid && (
                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    Valor de entrada (R$)
                  </label>
                  <Input
                    type="text"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    placeholder="Ex.: 15,00"
                    className="text-xs"
                  />
                  <div className="flex gap-1.5 pt-1">
                    {['5,00', '10,00', '20,00', '50,00'].map((val) => (
                      <button
                        type="button"
                        key={val}
                        onClick={() => setEditPrice(val)}
                        className="rounded-md border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        R$ {val}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Integração com Discord via Webhook */}
            <div className="rounded-xl border border-border p-3 space-y-2 bg-indigo-50/40 dark:bg-indigo-950/20">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Megaphone className="h-3.5 w-3.5 text-indigo-500" />
                  Webhook do Discord
                </label>
                <span className="text-[10px] text-muted-foreground">Anúncios automáticos</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Cole a URL de webhook do seu canal no Discord para enviar publicações e avisos do
                grupo automaticamente.
              </p>
              <div className="flex gap-2">
                <Input
                  type="url"
                  value={editDiscordWebhook}
                  onChange={(e) => {
                    setEditDiscordWebhook(e.target.value)
                    setWebhookTestStatus(null)
                  }}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleTestWebhook}
                  disabled={testingWebhook || !editDiscordWebhook.trim()}
                  className="shrink-0 text-xs font-bold border-indigo-200 hover:bg-indigo-100 dark:border-indigo-800 dark:hover:bg-indigo-950"
                >
                  {testingWebhook ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                  Testar
                </Button>
              </div>

              {webhookTestStatus && (
                <div
                  className={cn(
                    'rounded-lg p-2 text-[11px] leading-snug',
                    webhookTestStatus.success
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30',
                  )}
                >
                  {webhookTestStatus.message}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
                className="rounded-full font-bold"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={savingEdit || !editName.trim()}
                className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
              >
                {savingEdit ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Salvar Alterações
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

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
              <label className="text-xs font-bold text-muted-foreground">Nome do grupo</label>
              <Input
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Ex.: Devs Ctlabs / Amantes de Cinema"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">
                Descrição (opcional)
              </label>
              <Textarea
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                placeholder="Qual o tema deste grupo?"
                rows={2}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">
                Foto do grupo (opcional)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border p-3 text-xs font-bold text-muted-foreground transition hover:bg-muted">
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

            {/* Configuração de Grupo Pago na Criação */}
            <div className="rounded-xl border border-border p-3 space-y-2 bg-muted/30">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGroupIsPaid}
                  onChange={(e) => setNewGroupIsPaid(e.target.checked)}
                  className="rounded border-border text-[#4d0cff] focus:ring-[#4d0cff]"
                />
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <DollarSign className="h-3.5 w-3.5 text-amber-500" />
                  Grupo pago (cobrança simulada)
                </span>
              </label>

              {newGroupIsPaid && (
                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    Valor de entrada (R$)
                  </label>
                  <Input
                    type="text"
                    value={newGroupPrice}
                    onChange={(e) => setNewGroupPrice(e.target.value)}
                    placeholder="Ex.: 10,00"
                    className="text-xs"
                  />
                  <div className="flex gap-1.5 pt-1">
                    {['5,00', '10,00', '20,00', '50,00'].map((val) => (
                      <button
                        type="button"
                        key={val}
                        onClick={() => setNewGroupPrice(val)}
                        className="rounded-md border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        R$ {val}
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
                className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
              >
                {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Criar Grupo
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Checkout Simulado de Grupo Pago */}
      {checkoutTargetGroup && (
        <GroupCheckoutDialog
          group={checkoutTargetGroup}
          open={checkoutOpen}
          onOpenChange={setCheckoutOpen}
          onSuccess={(updatedGroup) => {
            setGroups((prev) => prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g)))
            setSelectedGroup(updatedGroup)
          }}
        />
      )}

      {/* Modal de Pagantes para o Dono do Grupo */}
      {selectedGroup && (
        <GroupPaymentsDialog
          group={selectedGroup}
          open={paymentsOpen}
          onOpenChange={setPaymentsOpen}
        />
      )}
    </div>
  )
}
