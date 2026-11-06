import { useEffect, useState } from 'react'
import { ChevronRight, Flame, Radio, UsersRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Community, User } from '@/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { getCommunities } from '@/services/communities'
import { getUsers, toggleFollow } from '@/services/users'
import UpcomingEventsWidget from '@/components/UpcomingEventsWidget'
import { getLiveUsers } from '@/services/lives'
import { getSmartCreatorSuggestions, CreatorSuggestion } from '@/services/creatorSuggestions'
import { getEvents } from '@/services/events'
import { EventItem } from '@/types'
import { liveElapsed } from '@/pages/LivePage'
import { STREAM_PLATFORMS } from '@/lib/streaming'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { communityImageUrl } from '@/lib/media'
import ProfileAvatar from '@/components/ProfileAvatar'
import VipBadge from '@/components/VipBadge'

const railCard = 'rounded-[18px] border border-zinc-200 bg-white p-4'

export default function RightRail() {
  const [liveUsers, setLiveUsers] = useState<User[]>([])
  const [liveEvents, setLiveEvents] = useState<EventItem[]>([])
  const [suggestions, setSuggestions] = useState<CreatorSuggestion[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [followed, setFollowed] = useState<Set<string>>(new Set())
  const { user } = useAuth()
  const [streakModalOpen, setStreakModalOpen] = useState(false)
  const streakDays = user ? 3 : 0
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([
      getLiveUsers(),
      getSmartCreatorSuggestions(user?.id, 4),
      getCommunities(3),
      getEvents(),
    ])
      .then(([live, smartList, comms, allEvents]) => {
        setLiveUsers(live)
        setSuggestions(smartList)
        setCommunities(comms)
        const activeLiveEvents = allEvents.filter(
          (e) => (e.is_live || e.is_live_stream) && !e.is_cancelled && e.stream_channel,
        )
        setLiveEvents(activeLiveEvents.slice(0, 3))
      })
      .catch(() => {})
  }, [user?.id])

  useEffect(() => {
    const handleGlobalFollow = (e: Event) => {
      const customEvent = e as CustomEvent<{ userId: string; following: boolean }>
      if (customEvent.detail) {
        setFollowed((prev) => {
          const next = new Set(prev)
          if (customEvent.detail.following) next.add(customEvent.detail.userId)
          else next.delete(customEvent.detail.userId)
          return next
        })
      }
    }
    window.addEventListener('ctlabs:follow-change', handleGlobalFollow)
    return () => window.removeEventListener('ctlabs:follow-change', handleGlobalFollow)
  }, [])

  const follow = async (person: User) => {
    if (!user) {
      openAuth('login')
      return
    }
    try {
      const result = await toggleFollow(person.id)
      setFollowed((prev) => {
        const next = new Set(prev)
        if (result.following) next.add(person.id)
        else next.delete(person.id)
        return next
      })
      window.dispatchEvent(
        new CustomEvent('ctlabs:follow-change', {
          detail: { userId: person.id, following: result.following },
        }),
      )
      toast({
        title: result.following
          ? `Agora você segue @${person.username}`
          : `Você deixou de seguir @${person.username}`,
      })
    } catch (error) {
      toast({
        title: 'Não foi possível seguir',
        description: error instanceof Error ? error.message : '',
        variant: 'destructive',
      })
    }
  }

  return (
    <aside className="sticky top-0 hidden h-screen w-[338px] shrink-0 overflow-y-auto px-3 py-7 xl:block">
      <div className="space-y-4">
        <UpcomingEventsWidget />

        <section className={railCard}>
          <h2 className="mb-4 flex items-center gap-2 text-[15px] font-black">
            <Radio className="h-4 w-4 text-[#ff2449]" />
            Ao Vivo Agora
          </h2>
          <div className="space-y-4">
            {/* Eventos ao vivo com transmissão configurada */}
            {liveEvents.map((ev) => (
              <button
                key={ev.id}
                onClick={() => navigate('/eventos')}
                className="flex w-full items-center gap-3 text-left p-1.5 rounded-xl hover:bg-zinc-50 transition"
              >
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-red-600 text-white flex items-center justify-center font-black text-xs">
                  <Radio className="h-5 w-5 animate-pulse" />
                </div>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-foreground">
                    {ev.title}
                  </span>
                  <span className="block truncate text-[11px] text-red-600 dark:text-red-400 font-semibold">
                    Live ({ev.stream_platform?.toUpperCase()})
                  </span>
                </span>
                <span className="whitespace-nowrap text-[10px] bg-red-100 text-red-600 font-bold px-1.5 py-0.5 rounded-full">
                  AO VIVO
                </span>
              </button>
            ))}

            {/* Usuários ao vivo */}
            {liveUsers.map((person) => (
              <button
                key={person.id}
                onClick={() => navigate(`/live/${person.id}`)}
                className="flex w-full items-center gap-3 text-left"
              >
                <ProfileAvatar user={person} size="sm" live />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold">{person.name}</span>
                  <span className="block truncate text-[11px] text-zinc-500">
                    @{person.username} ·{' '}
                    {STREAM_PLATFORMS.find((p) => p.id === person.stream_platform)?.label ||
                      'canal'}
                  </span>
                </span>
                <span className="whitespace-nowrap text-[10px] text-zinc-500">
                  {liveElapsed(person.stream_started)}
                </span>
              </button>
            ))}

            {!liveUsers.length && !liveEvents.length && (
              <p className="text-xs text-zinc-400">
                Nenhuma transmissão no momento — marque “estou ao vivo” nas configurações ou crie um
                evento ao vivo.
              </p>
            )}
          </div>
          {liveUsers.length > 0 && (
            <button
              onClick={() => liveUsers[0] && navigate(`/live/${liveUsers[0].id}`)}
              className="mt-3 flex w-full items-center gap-2 rounded-full border border-zinc-200 py-2 text-xs font-bold text-[#ff2449] transition hover:bg-red-50"
            >
              <Radio className="h-3.5 w-3.5" />
              Abrir live
            </button>
          )}
        </section>

        <section className={railCard}>
          <h2 className="mb-4 flex items-center gap-2 text-[15px] font-black">
            <Flame className="h-4 w-4 text-[#ff8a00]" />
            Comunidades em Alta
          </h2>
          <div className="space-y-4">
            {communities.map((community) => (
              <button
                key={community.id}
                onClick={() => navigate(`/comunidade/${community.slug}`)}
                className="flex w-full items-center gap-3 text-left"
              >
                <img
                  src={communityImageUrl(community)}
                  alt=""
                  className="h-10 w-10 rounded-lg object-cover"
                />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-bold">{community.name}</span>
                  <span className="block truncate text-[11px] text-zinc-500">
                    por @{community.expand?.owner?.username || 'criador'} ·{' '}
                    {community.members_count || 0} membros
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className={railCard}>
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[15px] font-black">
              <UsersRound className="h-4 w-4 text-[#4d0cff]" />
              Quem Seguir
            </h2>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Sugeridos
            </span>
          </div>

          <div className="space-y-3.5">
            {suggestions.map(({ user: person, reason }) => (
              <div key={person.id} className="flex items-center gap-3">
                <button onClick={() => navigate(`/perfil/${person.id}`)}>
                  <ProfileAvatar user={person} size="sm" />
                </button>
                <button
                  onClick={() => navigate(`/perfil/${person.id}`)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="truncate text-[14px] font-bold">
                      {person.name || person.username}
                    </span>
                    {person.is_premium && <VipBadge size="xs" />}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 truncate">
                    <span>@{person.username}</span>
                    <span className="text-zinc-300">•</span>
                    <span className="text-[#4d0cff] dark:text-violet-400 font-semibold truncate">
                      {reason}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => follow(person)}
                  className={`rounded-full px-3 py-1 text-[12px] font-black transition ${
                    followed.has(person.id)
                      ? 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      : 'bg-[#4d0cff] text-white hover:bg-[#3d00dc] shadow-2xs'
                  }`}
                >
                  {followed.has(person.id) ? 'Seguindo' : 'Seguir'}
                </button>
              </div>
            ))}

            {!suggestions.length && (
              <p className="text-xs text-zinc-400 py-1">
                Você já segue os criadores mais ativos da comunidade!
              </p>
            )}
          </div>
        </section>

        {/* Rodapé institucional com link das Diretrizes */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 text-xs text-zinc-500 shadow-2xs">
          <p className="font-bold text-zinc-800">Comunidade Segura</p>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Convivência com respeito e moderação ativa para criadores e streamers.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-x-2 gap-y-1 text-[11px]">
            <button
              type="button"
              onClick={() => navigate('/diretrizes')}
              className="font-bold text-[#4d0cff] hover:underline"
            >
              Diretrizes da Comunidade
            </button>
            <span className="text-zinc-300">·</span>
            <button
              type="button"
              onClick={() => navigate('/configuracoes')}
              className="hover:underline text-zinc-500 hover:text-zinc-800"
            >
              Configurações
            </button>
          </div>
        </div>
      </div>

      <div className="fixed bottom-4 right-3 w-[314px] rounded-[18px] border border-zinc-100 bg-white p-4 shadow-[0_8px_32px_rgba(0,0,0,.15)]">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-violet-100 text-lg">
            🔥
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-black">
              {streakDays > 0 ? `Sequência ativa: ${streakDays} dias!` : 'Inicie sua sequência!'}
            </span>
            <span className="block text-[11px] text-zinc-500">{streakDays}/7 dias ativos</span>
          </span>
          <button
            onClick={() => setStreakModalOpen(true)}
            className="flex items-center gap-1 text-[11px] font-bold text-[#4d0cff] hover:underline"
          >
            Ver Detalhes
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <Dialog open={streakModalOpen} onOpenChange={setStreakModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <Flame className="h-5 w-5 text-amber-500 fill-amber-500" />
              Ofensiva Ctlabs Social
            </DialogTitle>
            <DialogDescription className="text-xs">
              Mantenha sua presença diária no Ctlabs para desbloquear benefícios e insígnias.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            <div className="rounded-xl bg-amber-50 p-3 border border-amber-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900">Sua sequência:</span>
                <span className="text-sm font-black text-amber-600">{streakDays}/7 dias</span>
              </div>
              <p className="mt-1 text-[11px] text-amber-700">
                {user
                  ? `Faltam ${7 - streakDays} dias para completar sua meta semanal e conquistar o selo de Membro Fiel!`
                  : 'Faça login para salvar seus dias seguidos e subir no ranking.'}
              </p>
            </div>

            <div className="space-y-1.5 text-xs text-zinc-600">
              <p className="font-bold text-zinc-800">Como pontuar todo dia:</p>
              <p className="text-[11px]">• Conectar e navegar pelo feed de streamers</p>
              <p className="text-[11px]">• Curtir, comentar ou compartilhar postagens</p>
              <p className="text-[11px]">• Entrar em uma live ou trocar mensagens</p>
            </div>

            <Button
              onClick={() => {
                setStreakModalOpen(false)
                if (!user) openAuth('login')
              }}
              className="w-full rounded-full bg-[#4d0cff] text-white font-bold text-xs"
            >
              {user ? 'Entendido!' : 'Fazer login e participar'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </aside>
  )
}
