import { useState, useEffect, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import ProfileAvatar from '@/components/ProfileAvatar'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { EventItem, EventMessage } from '@/types'
import { getEventMessages, sendEventMessage } from '@/services/events'
import { MessageSquare, Send, Users, ShieldAlert, Sparkles } from 'lucide-react'

interface EventChatDialogProps {
  event: EventItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isAttending: boolean
  onJoinEvent?: () => void
}

export default function EventChatDialog({
  event,
  open,
  onOpenChange,
  isAttending,
  onJoinEvent,
}: EventChatDialogProps) {
  const { user } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  const [messages, setMessages] = useState<EventMessage[]>([])
  const [inputText, setInputText] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || !event) return
    setLoading(true)
    getEventMessages(event.id)
      .then((items) => {
        setMessages(items)
        setTimeout(() => {
          scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
        }, 150)
      })
      .catch(() => {})
      .finally(() => setLoading(false))

    // Polling simples a cada 5s enquanto o modal estiver aberto
    const interval = setInterval(() => {
      getEventMessages(event.id)
        .then(setMessages)
        .catch(() => {})
    }, 5000)

    return () => clearInterval(interval)
  }, [open, event?.id])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      openAuth('login')
      return
    }
    if (!inputText.trim() || !event) return

    if (!isAttending) {
      toast({
        title: 'Confirmação necessária',
        description: 'Você precisa confirmar presença no evento para participar do chat.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSending(true)
      const newMsg = await sendEventMessage(event.id, inputText)
      setMessages((prev) => [...prev, newMsg])
      setInputText('')
      setTimeout(() => {
        scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
      }, 100)
    } catch {
      toast({
        title: 'Erro ao enviar mensagem',
        description: 'Não foi possível enviar sua mensagem no chat do evento.',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  if (!event) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl flex flex-col h-[560px]">
        <DialogHeader className="p-4 border-b border-zinc-100 bg-zinc-50/70 shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-violet-100 text-[#4d0cff] flex items-center justify-center shrink-0">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-sm font-black text-zinc-900 truncate">
                Chat do Evento: {event.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500 truncate flex items-center gap-1.5 mt-0.5">
                <Users className="h-3 w-3" />
                Exclusivo para participantes confirmados
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Mensagens */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
          {loading ? (
            <div className="flex items-center justify-center h-full text-xs text-zinc-400">
              Carregando mensagens...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-4">
              <Sparkles className="h-8 w-8 text-violet-300 mb-2" />
              <p className="text-xs font-bold text-zinc-700">Nenhuma mensagem ainda</p>
              <p className="text-[11px] text-zinc-400 mt-1 max-w-[240px]">
                Seja o primeiro a mandar um oi para os outros participantes do evento!
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = user?.id === msg.user
              const author = msg.expand?.user
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 ${isMe ? 'flex-row-reverse' : ''}`}
                >
                  <ProfileAvatar user={author} size="sm" />
                  <div
                    className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      isMe
                        ? 'bg-[#4d0cff] text-white rounded-br-xs'
                        : 'bg-zinc-100 text-zinc-900 rounded-bl-xs'
                    }`}
                  >
                    {!isMe && (
                      <p className="text-[10px] font-bold text-zinc-500 mb-0.5">
                        {author?.name || 'Membro'}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap break-words">{msg.content || msg.message}</p>
                  </div>
                </div>
              )
            })
          )}
          <div ref={scrollRef} />
        </div>

        {/* Rodapé: Input ou aviso de confirmação */}
        <div className="p-3 border-t border-zinc-100 bg-zinc-50/70 shrink-0">
          {!isAttending ? (
            <div className="flex items-center justify-between gap-3 p-2 bg-amber-50 border border-amber-200/80 rounded-xl">
              <div className="flex items-center gap-2 text-xs text-amber-800">
                <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Confirme sua presença para enviar mensagens</span>
              </div>
              {onJoinEvent && (
                <Button
                  size="sm"
                  onClick={onJoinEvent}
                  className="bg-[#4d0cff] hover:bg-[#3d00dc] text-white text-xs font-bold h-7 px-3 rounded-full shrink-0"
                >
                  Confirmar
                </Button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <Input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Enviar mensagem para os participantes..."
                className="h-9 text-xs rounded-full bg-white"
                disabled={sending}
              />
              <Button
                type="submit"
                size="sm"
                disabled={sending || !inputText.trim()}
                className="h-9 w-9 rounded-full p-0 bg-[#4d0cff] hover:bg-[#3d00dc] text-white shrink-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
