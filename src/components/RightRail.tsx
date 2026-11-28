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
import {
  getContentForYouSuggestions,
  ContentForYouSuggestion,
  getWeeklyTrendingHashtags,
  WeeklyTrendingHashtag,
} from '@/services/recommendation'
import { Sparkles, Hash, Vote, Volume2, Video as VideoIcon } from 'lucide-react'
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
  const [contentForYou, setContentForYou] = useState<ContentForYouSuggestion[]>([])
  const [weeklyTrends, setWeeklyTrends] = useState<WeeklyTrendingHashtag[]>([])
  const [loadingContentForYou, setLoadingContentForYou] = useState(true)
  const { user } = useAuth()
  const [streakModalOpen, setStreakModalOpen] = useState(false)
  const streakDays = user ? 3 : 0
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    setLoadingContentForYou(true)
    Promise.all([
      getLiveUsers(),
      getSmartCreatorSuggestions(user?.id, 4),
      getCommunities(3),
      getEvents(),
      getContentForYouSuggestions(user?.id),
      getWeeklyTrendingHashtags(),
    ])
      .then(([live, smartList, comms, allEvents, forYouList, trends]) => {
        setLiveUsers(live)
        setSuggestions(smartList)
        setCommunities(comms)
        setContentForYou(forYouList)
        setWeeklyTrends(trends.slice(0, 5))
        const activeLiveEvents = allEvents.filter(
          (e) => (e.is_live || e.is_live_stream) && !e.is_cancelled && e.stream_channel,
        )
        setLiveEvents(activeLiveEvents.slice(0, 3))
      })
      .catch(() => {})
      .finally(() => setLoadingContentForYou(false))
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

            {/* Usuários ao vivo — visual da referência: avatar com anel vermelho
                e selo LIVE, nome em negrito, tempo decorrido à direita */}
            {liveUsers.map((person) => (
              <button
                key={person.id}
                onClick={() => navigate(`/live/${person.id}`)}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl p-1 text-left transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
              >
                <ProfileAvatar user={person} size="md" live />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-black leading-tight">
                    {person.name}
                  </span>
                  <span className="block truncate text-[12px] text-zinc-400">
                    @{person.username}
                  </span>
                </span>
                <span className="whitespace-nowrap text-[11px] text-zinc-400">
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
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl text-left transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
              >
                <img
                  src={communityImageUrl(community)}
                  alt=""
                  width={44}
                  height={44}
                  loading="lazy"
                  className="h-11 w-11 shrink-0 rounded-xl object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-black leading-tight">
                    {community.name}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-zinc-400">
                    <span className="font-semibold text-zinc-600">
                      @{community.expand?.owner?.username || 'criador'}
                    </span>{' '}
                    · {community.members_count || 0} membros
                  </span>
                </span>
              </button>
            ))}
            {!communities.length && (
              <p className="text-xs text-zinc-400">
                Nenhuma comunidade em alta ainda — crie a sua e convide a galera.
              </p>
            )}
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

          <div className="space-y-1">
            {suggestions.map(({ user: person, reason }) => (
              <div
                key={person.id}
                className="flex min-h-[48px] items-center gap-3 rounded-xl p-1 transition hover:bg-zinc-50"
              >
                <button
                  onClick={() => navigate(`/perfil/${person.id}`)}
                  aria-label={`Ver perfil de ${person.name || person.username}`}
                  className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
                >
                  <ProfileAvatar user={person} size="md" />
                </button>
                <button
                  onClick={() => navigate(`/perfil/${person.id}`)}
                  className="min-w-0 flex-1 text-left rounded-lg p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
                  aria-label={`Perfil de ${person.name || person.username}, ${reason}`}
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="truncate text-[15px] font-black">
                      {person.name || person.username}
                    </span>
                    {person.is_premium && <VipBadge size="xs" />}
                  </div>
                  <div className="flex items-center gap-1.5 text-[12px] text-zinc-400 truncate">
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
                  aria-label={
                    followed.has(person.id)
                      ? `Deixar de seguir @${person.username}`
                      : `Seguir @${person.username}`
                  }
                  className={`shrink-0 rounded-full px-3 py-2 text-[13px] font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff] ${
                    followed.has(person.id)
                      ? 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                      : 'text-[#4d0cff] hover:bg-violet-50 dark:hover:bg-violet-950/40'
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

        {/* SEÇÃO CONTEÚDO PARA VOCÊ: Tipos/Temas que você ainda não consome + Motivo */}
        <section className={railCard}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[15px] font-black text-zinc-900">
              <Sparkles className="h-4 w-4 text-[#4d0cff]" />
              Conteúdo para você
            </h2>
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-[#4d0cff]">
              Descoberta
            </span>
          </div>

          <p className="mb-3 text-[11px] leading-relaxed text-zinc-500">
            Formatos e tópicos em alta que você ainda não acompanha no feed.
          </p>

          {loadingContentForYou ? (
            <div className="py-4 text-center text-xs text-zinc-400">Carregando sugestões...</div>
          ) : contentForYou.length === 0 ? (
            <p className="text-xs text-zinc-400 py-1">
              Você já está por dentro de todos os tópicos e formatos!
            </p>
          ) : (
            <div className="space-y-3">
              {contentForYou.map((item) => {
                const isPoll = item.postType === 'poll'
                const isAudio = item.postType === 'audio'
                const isVideo = item.postType === 'video'
                const hasTag = Boolean(item.tag)

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (item.postId) {
                        navigate(`/post/${item.postId}`)
                      } else if (item.tag) {
                        navigate(`/busca?q=%23${encodeURIComponent(item.tag)}`)
                      }
                    }}
                    className="group cursor-pointer rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5 transition hover:border-violet-300 hover:bg-violet-50/40"
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white shadow-2xs text-[#4d0cff]">
                        {isPoll ? (
                          <Vote className="h-3.5 w-3.5" />
                        ) : isAudio ? (
                          <Volume2 className="h-3.5 w-3.5" />
                        ) : isVideo ? (
                          <VideoIcon className="h-3.5 w-3.5" />
                        ) : (
                          <Hash className="h-3.5 w-3.5" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="truncate text-[13px] font-bold text-zinc-900 group-hover:text-[#4d0cff]">
                            {item.title}
                          </p>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:translate-x-0.5 group-hover:text-[#4d0cff] transition-transform" />
                        </div>

                        {item.authorUsername && (
                          <p className="truncate text-[11px] text-zinc-500">
                            por @{item.authorUsername}
                          </p>
                        )}

                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-600">
                          {item.snippet}
                        </p>

                        <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#4d0cff] border border-violet-100">
                          <Sparkles className="h-2.5 w-2.5" />
                          <span className="truncate">{item.reason}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {weeklyTrends.length > 0 && (
            <div className="mt-4 border-t border-zinc-100 pt-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-2">
                Temas da semana
              </span>
              <div className="flex flex-wrap gap-1.5">
                {weeklyTrends.map((trend) => (
                  <button
                    key={trend.tag}
                    type="button"
                    onClick={() => navigate(`/busca?q=%23${encodeURIComponent(trend.tag)}`)}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:border-violet-400 hover:text-[#4d0cff] transition"
                  >
                    <span>#{trend.tag}</span>
                    <span className="text-[10px] text-zinc-400">· {trend.count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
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
            type="button"
            onClick={() => setStreakModalOpen(true)}
            className="flex items-center gap-1 text-[11px] font-bold text-[#4d0cff] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff] rounded"
            aria-label="Ver detalhes da ofensiva diária"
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
