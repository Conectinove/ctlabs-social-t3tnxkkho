import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Loader2, MessageCircle, Search, Send, ShieldAlert, CheckCheck } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Message, User } from '@/types'
import { getMessages, sendMessage, markMessageRead } from '@/services/social'
import { getUsers, getUserById } from '@/services/users'
import { checkIsBlocked, getMyBlockRelationshipIds } from '@/services/blocks'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { timeAgo, messageAudioUrl } from '@/lib/media'
import { cn } from '@/lib/utils'
import pb from '@/lib/pocketbase/client'
import AudioPlayer from '@/components/AudioPlayer'
import VoiceRecorder from '@/components/VoiceRecorder'

export default function ConversationsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()
  const targetUserId = searchParams.get('user')

  const [users, setUsers] = useState<User[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [selected, setSelected] = useState<User | null>(null)
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [selectedBlocked, setSelectedBlocked] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const handleSendVoice = async (audioBlob: Blob, durationSec: number) => {
    if (!selected) return
    try {
      setSending(true)
      const res = await sendMessage(
        selected.id,
        `Mensagem de voz (${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')}) 🎙️`,
        audioBlob,
      )
      setMessages((prev) => [...prev, res])
    } catch {
      toast({
        title: 'Não foi possível enviar a mensagem de voz',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    Promise.all([
      getUsers({ filter: `id!='${user.id}'`, limit: 100 }),
      getMessages(),
      getMyBlockRelationshipIds(user.id),
      targetUserId ? getUserById(targetUserId).catch(() => null) : Promise.resolve(null),
    ])
      .then(([people, list, blockInfo, targetUser]) => {
        // Ocultar usuários bloqueados da lista inicial de contatos
        let visiblePeople = people.filter((p) => !blockInfo.allHiddenUserIds.includes(p.id))

        // Se veio query param com um targetUser válido e não bloqueado, garantir que está na lista
        if (targetUser && !blockInfo.allHiddenUserIds.includes(targetUser.id)) {
          if (!visiblePeople.some((p) => p.id === targetUser.id)) {
            visiblePeople = [targetUser, ...visiblePeople]
          }
          setSelected(targetUser)
        } else {
          // Selecionar o contato com mensagem mais recente ou o primeiro
          const sortedList = [...list].sort(
            (a, b) => new Date(b.created).getTime() - new Date(a.created).getTime(),
          )
          const mostRecentPartnerId = sortedList[0]
            ? sortedList[0].sender === user.id
              ? sortedList[0].recipient
              : sortedList[0].sender
            : null

          const initial =
            visiblePeople.find((p) => p.id === mostRecentPartnerId) || visiblePeople[0] || null
          setSelected(initial)
        }

        setUsers(visiblePeople)
        setMessages(list)
      })
      .finally(() => setLoading(false))
  }, [user, targetUserId])

  // Inscrição Realtime em novas mensagens privadas
  useEffect(() => {
    if (!user) return
    let unsub: (() => void) | null = null

    pb.collection('messages')
      .subscribe<Message>('*', (e) => {
        if (e.action === 'create') {
          const rec = e.record
          if (rec.sender === user.id || rec.recipient === user.id) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === rec.id)) return prev
              return [...prev, rec]
            })
            // Se estiver na conversa com o remetente, marcar lida
            if (selected && rec.sender === selected.id) {
              markMessageRead(rec.id).catch(() => {})
            }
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
        pb.collection('messages')
          .unsubscribe('*')
          .catch(() => {})
    }
  }, [user?.id, selected?.id])

  useEffect(() => {
    if (selected && user) {
      checkIsBlocked(selected.id).then((res) => setSelectedBlocked(res.isBlocked))
      // Marcar como lidas todas as mensagens não lidas deste remetente
      messages
        .filter((m) => m.sender === selected.id && m.recipient === user.id && !m.read)
        .forEach((m) => {
          markMessageRead(m.id).catch(() => {})
        })
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    } else {
      setSelectedBlocked(false)
    }
  }, [selected, user])

  // Contagem de não lidas por usuário e mapa de última mensagem para ordenação
  const userStats = useMemo(() => {
    if (!user) return { unreadCounts: {}, lastMessageTimes: {} }
    const unreadCounts: Record<string, number> = {}
    const lastMessageTimes: Record<string, number> = {}

    messages.forEach((m) => {
      const partnerId = m.sender === user.id ? m.recipient : m.sender
      const time = new Date(m.created).getTime()
      if (!lastMessageTimes[partnerId] || time > lastMessageTimes[partnerId]) {
        lastMessageTimes[partnerId] = time
      }
      if (m.recipient === user.id && !m.read) {
        unreadCounts[m.sender] = (unreadCounts[m.sender] || 0) + 1
      }
    })

    return { unreadCounts, lastMessageTimes }
  }, [messages, user])

  // Contatos filtrados e ordenados pela mensagem mais recente primeiro
  const contacts = useMemo(() => {
    const filtered = users.filter((person) =>
      `${person.name} ${person.username}`.toLowerCase().includes(search.toLowerCase()),
    )

    return filtered.sort((a, b) => {
      const timeA = userStats.lastMessageTimes[a.id] || 0
      const timeB = userStats.lastMessageTimes[b.id] || 0
      return timeB - timeA
    })
  }, [users, search, userStats.lastMessageTimes])

  // Dados REAIS das conversas para o Resumo com IA (padrão do dashboard).
  const aiDados = useMemo(() => {
    if (!user) return ''
    const unreadTotal = Object.values(userStats.unreadCounts).reduce((a, b) => a + b, 0)
    const contactsWithUnread = Object.values(userStats.unreadCounts).filter((n) => n > 0).length
    const awaitingMyReply = messages.filter((m) => m.recipient === user.id && !m.read).length
    const sentUnread = messages.filter((m) => m.sender === user.id && !m.read).length
    return [
      `Contatos na lista: ${users.length}`,
      `Total de mensagens trocadas: ${messages.length}`,
      `Mensagens não lidas recebidas: ${unreadTotal}`,
      `Contatos com não lidas: ${contactsWithUnread}`,
      `Pendências de resposta (recebidas não lidas): ${awaitingMyReply}`,
      `Mensagens enviadas ainda não lidas: ${sentUnread}`,
    ].join('\n')
  }, [messages, users, userStats.unreadCounts, user])

  const conversation = useMemo(
    () =>
      selected && user
        ? messages.filter(
            (m) =>
              (m.sender === user.id && m.recipient === selected.id) ||
              (m.sender === selected.id && m.recipient === user.id),
          )
        : [],
    [messages, selected, user],
  )

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selected || !text.trim()) return
    if (selectedBlocked) {
      toast({
        title: 'Mensagem não enviada',
        description: 'Existe um bloqueio ativo entre vocês. Mensagens privadas desativadas.',
        variant: 'destructive',
      })
      return
    }
    setSending(true)
    try {
      const message = await sendMessage(selected.id, text.trim())
      setMessages((prev) => [...prev, message])
      setText('')
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch (error) {
      toast({
        title: 'Não foi possível enviar',
        description: error instanceof Error ? error.message : '',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  if (!user && !loading)
    return (
      <div className="mx-auto min-h-dvh w-full max-w-[900px] sm:border-x">
        <PageHeader title="Conversas" />
        <EmptyState
          icon={MessageCircle}
          title="Suas conversas ficam aqui"
          description="Entre na sua conta para trocar mensagens privadas com outros membros."
          action={
            <Button onClick={() => openAuth('login')} className="rounded-full bg-[#4d0cff]">
              Entrar
            </Button>
          }
        />
      </div>
    )

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[940px] sm:border-x border-zinc-200 bg-white">
      <PageHeader title="Conversas" subtitle="Mensagens privadas individuais" />
      {!loading && aiDados && (
        <div className="p-4 pb-0">
          <AiSummaryCard
            payload={{
              titulo: 'Mensagens · Conversas',
              dados: aiDados,
            }}
          />
        </div>
      )}
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : (
        <div className="flex h-[calc(100dvh-140px)]">
          <aside
            className={cn('w-full shrink-0 border-r sm:w-[320px]', selected && 'hidden sm:block')}
          >
            <div className="p-3">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar pessoas"
                  className="rounded-full bg-zinc-100 pl-9 text-xs"
                />
              </div>
            </div>
            <div className="overflow-y-auto divide-y divide-zinc-100">
              {contacts.map((person) => {
                const last = [...messages]
                  .reverse()
                  .find((m) => m.sender === person.id || m.recipient === person.id)
                const unread = userStats.unreadCounts[person.id] || 0

                return (
                  <button
                    key={person.id}
                    onClick={() => setSelected(person)}
                    className={cn(
                      'flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-zinc-50',
                      selected?.id === person.id && 'bg-violet-50/80',
                    )}
                  >
                    <div className="relative shrink-0">
                      <ProfileAvatar user={person} size="md" />
                      {unread > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#4d0cff] px-1 text-[10px] font-black text-white">
                          {unread > 9 ? '9+' : unread}
                        </span>
                      )}
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1">
                        <b
                          className={cn(
                            'truncate text-sm',
                            unread > 0 ? 'font-black text-zinc-900' : 'font-bold text-zinc-800',
                          )}
                        >
                          {person.name}
                        </b>
                        <small className="text-[10px] text-zinc-400 shrink-0">
                          {timeAgo(last?.created)}
                        </small>
                      </span>
                      <span
                        className={cn(
                          'block truncate text-xs',
                          unread > 0 ? 'font-bold text-[#4d0cff]' : 'text-zinc-500',
                        )}
                      >
                        {last?.text || `Comece uma conversa com @${person.username}`}
                      </span>
                    </span>
                  </button>
                )
              })}
              {contacts.length === 0 && (
                <EmptyState
                  icon={MessageCircle}
                  title="Nenhum contato encontrado"
                  description={
                    search
                      ? `Ninguém corresponde a "${search}". Tente buscar por outro nome.`
                      : 'Siga alguém ou espere novos membros para começar a conversar.'
                  }
                />
              )}
            </div>
          </aside>

          <section className={cn('hidden min-w-0 flex-1 flex-col sm:flex', selected && 'flex')}>
            {selected ? (
              <>
                <header className="flex h-16 items-center justify-between border-b px-4 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => setSelected(null)}
                      className="text-xs font-bold text-[#4d0cff] sm:hidden"
                    >
                      Voltar
                    </button>
                    <ProfileAvatar user={selected} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-zinc-900">{selected.name}</p>
                      <p className="text-[11px] text-zinc-500">@{selected.username}</p>
                    </div>
                  </div>
                </header>

                <div className="flex flex-1 flex-col overflow-y-auto p-4 space-y-3 bg-zinc-50/40">
                  {!conversation.length ? (
                    <div className="my-auto py-16 text-center">
                      <MessageCircle className="mx-auto h-10 w-10 text-violet-200" />
                      <p className="mt-2 text-xs font-bold text-zinc-600">
                        Esta é uma nova conversa com {selected.name}
                      </p>
                      <p className="text-[11px] text-zinc-400">Envie uma mensagem para começar!</p>
                    </div>
                  ) : (
                    conversation.map((message) => {
                      const isMe = message.sender === user?.id
                      return (
                        <div
                          key={message.id}
                          className={cn('flex', isMe ? 'justify-end' : 'justify-start')}
                        >
                          <div
                            className={cn(
                              'max-w-[78%] rounded-2xl px-4 py-2.5 text-xs shadow-xs',
                              isMe
                                ? 'rounded-br-none bg-[#4d0cff] text-white'
                                : 'rounded-bl-none bg-white text-zinc-800 border border-zinc-200',
                            )}
                          >
                            {message.audio ? (
                              <div className="space-y-1.5 py-0.5">
                                <AudioPlayer
                                  src={messageAudioUrl(message.id, message.audio)}
                                  className={cn(
                                    isMe
                                      ? 'bg-white/10 border-white/20 text-white'
                                      : 'bg-zinc-100 border-zinc-200 text-zinc-800',
                                  )}
                                />
                                {message.text && message.text !== 'Mensagem de voz 🎙️' && (
                                  <p className="text-[11px] leading-relaxed whitespace-pre-wrap break-words opacity-90">
                                    {message.text}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="leading-relaxed whitespace-pre-wrap break-words">
                                {message.text}
                              </p>
                            )}
                            <p
                              className={cn(
                                'mt-1 flex items-center justify-end gap-1 text-[9px]',
                                isMe ? 'text-violet-200' : 'text-zinc-400',
                              )}
                            >
                              <span>
                                {new Date(message.created).toLocaleTimeString('pt-BR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {isMe && message.read && <CheckCheck className="h-3 w-3 inline" />}
                            </p>
                          </div>
                        </div>
                      )
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {selectedBlocked ? (
                  <div className="flex items-center gap-2 border-t p-4 text-xs font-semibold text-red-600 bg-red-50">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-red-500" />
                    <span>
                      Existe um bloqueio ativo com este usuário. Envio de mensagens desativado.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 border-t p-3 bg-white">
                    <VoiceRecorder
                      onSend={handleSendVoice}
                      disabled={sending}
                      buttonClassName="h-10 w-10 shrink-0"
                    />
                    <form onSubmit={send} className="flex flex-1 items-center gap-2">
                      <Input
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Digite uma mensagem ou grave um áudio..."
                        className="h-10 rounded-full text-xs"
                        disabled={sending}
                      />
                      <Button
                        type="submit"
                        size="icon"
                        disabled={!text.trim() || sending}
                        className="h-10 w-10 shrink-0 rounded-full bg-[#4d0cff] hover:bg-[#3d00dc]"
                      >
                        {sending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </Button>
                    </form>
                  </div>
                )}
              </>
            ) : (
              <div className="grid flex-1 place-items-center text-center p-8">
                <div>
                  <MessageCircle className="mx-auto h-12 w-12 text-violet-200" />
                  <p className="mt-3 text-sm font-bold text-zinc-700">Selecione uma conversa</p>
                  <p className="text-xs text-zinc-400">
                    Escolha um contato na lista lateral para conversar.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
