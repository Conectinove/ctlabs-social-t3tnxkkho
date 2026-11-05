import { useEffect, useMemo, useState } from 'react'
import { Loader2, MessageCircle, Search, Send } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Message, User } from '@/types'
import { getMessages, sendMessage } from '@/services/social'
import { getUsers } from '@/services/users'
import { checkIsBlocked, getMyBlockRelationshipIds } from '@/services/blocks'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { timeAgo } from '@/lib/media'
import { cn } from '@/lib/utils'

export default function ConversationsPage() {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [users, setUsers] = useState<User[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [selected, setSelected] = useState<User | null>(null)
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [selectedBlocked, setSelectedBlocked] = useState(false)

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    Promise.all([
      getUsers({ filter: `id!='${user.id}'`, limit: 100 }),
      getMessages(),
      getMyBlockRelationshipIds(user.id),
    ])
      .then(([people, list, blockInfo]) => {
        // Ocultar usuários bloqueados da lista inicial de contatos
        const visiblePeople = people.filter((p) => !blockInfo.allHiddenUserIds.includes(p.id))
        setUsers(visiblePeople)
        setMessages(list)
        const firstId = list.length
          ? list[list.length - 1].sender === user.id
            ? list[list.length - 1].recipient
            : list[list.length - 1].sender
          : visiblePeople[0]?.id
        setSelected(visiblePeople.find((p) => p.id === firstId) || visiblePeople[0] || null)
      })
      .finally(() => setLoading(false))
  }, [user])

  useEffect(() => {
    if (selected && user) {
      checkIsBlocked(selected.id).then((res) => setSelectedBlocked(res.isBlocked))
    } else {
      setSelectedBlocked(false)
    }
  }, [selected, user])

  const contacts = useMemo(
    () =>
      users.filter((person) =>
        `${person.name} ${person.username}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [users, search],
  )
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
      <div className="mx-auto min-h-screen w-full max-w-[900px] border-x">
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
    <div className="mx-auto min-h-screen w-full max-w-[940px] border-x border-zinc-200">
      <PageHeader title="Conversas" subtitle="Mensagens privadas individuais" />
      {loading ? (
        <div className="grid h-72 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : (
        <div className="flex h-[calc(100vh-68px)]">
          <aside
            className={cn('w-full shrink-0 border-r sm:w-[300px]', selected && 'hidden sm:block')}
          >
            <div className="p-3">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar pessoas"
                  className="rounded-full bg-zinc-100 pl-9"
                />
              </div>
            </div>
            <div className="overflow-y-auto">
              {contacts.map((person) => {
                const last = [...messages]
                  .reverse()
                  .find((m) => m.sender === person.id || m.recipient === person.id)
                return (
                  <button
                    key={person.id}
                    onClick={() => setSelected(person)}
                    className={cn(
                      'flex w-full gap-3 px-4 py-3 text-left hover:bg-zinc-50',
                      selected?.id === person.id && 'bg-violet-50',
                    )}
                  >
                    <ProfileAvatar user={person} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between">
                        <b className="truncate text-sm">{person.name}</b>
                        <small className="text-[10px] text-zinc-400">
                          {timeAgo(last?.created)}
                        </small>
                      </span>
                      <span className="block truncate text-xs text-zinc-500">
                        {last?.text || `Comece uma conversa com @${person.username}`}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </aside>
          <section className={cn('hidden min-w-0 flex-1 flex-col sm:flex', selected && 'flex')}>
            {selected ? (
              <>
                <header className="flex h-16 items-center gap-3 border-b px-4">
                  <button
                    onClick={() => setSelected(null)}
                    className="text-xs font-bold text-[#4d0cff] sm:hidden"
                  >
                    Voltar
                  </button>
                  <ProfileAvatar user={selected} size="sm" />
                  <div>
                    <p className="text-sm font-black">{selected.name}</p>
                    <p className="text-[11px] text-zinc-500">@{selected.username}</p>
                  </div>
                </header>
                <div className="flex flex-1 flex-col justify-end overflow-y-auto p-4">
                  <div className="space-y-3">
                    {!conversation.length && (
                      <p className="py-16 text-center text-xs text-zinc-400">
                        Esta é uma nova conversa. Diga olá!
                      </p>
                    )}
                    {conversation.map((message) => (
                      <div
                        key={message.id}
                        className={cn(
                          'flex',
                          message.sender === user?.id ? 'justify-end' : 'justify-start',
                        )}
                      >
                        <div
                          className={cn(
                            'max-w-[78%] rounded-2xl px-4 py-2.5 text-sm',
                            message.sender === user?.id
                              ? 'rounded-br-md bg-[#4d0cff] text-white'
                              : 'rounded-bl-md bg-zinc-100',
                          )}
                        >
                          <p>{message.text}</p>
                          <p
                            className={cn(
                              'mt-1 text-[9px]',
                              message.sender === user?.id ? 'text-violet-200' : 'text-zinc-400',
                            )}
                          >
                            {timeAgo(message.created)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {selectedBlocked ? (
                  <div className="flex items-center gap-2 border-t p-4 text-xs font-semibold text-red-600 bg-red-50">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-red-500" />
                    <span>
                      Existe um bloqueio ativo com este usuário. Envio de mensagens desativado.
                    </span>
                  </div>
                ) : (
                  <form onSubmit={send} className="flex gap-2 border-t p-4">
                    <Input
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Digite uma mensagem..."
                      className="h-11 rounded-full"
                    />
                    <Button
                      type="submit"
                      size="icon"
                      disabled={!text.trim() || sending}
                      className="h-11 w-11 shrink-0 rounded-full bg-[#4d0cff]"
                    >
                      {sending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </form>
                )}
              </>
            ) : (
              <div className="grid flex-1 place-items-center text-center">
                <div>
                  <MessageCircle className="mx-auto h-12 w-12 text-violet-200" />
                  <p className="mt-3 text-sm font-bold">Selecione uma conversa</p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
