import { useState } from 'react'
import { Group, GroupMemberPoints, GroupRole, User } from '@/types'
import { LEVEL_BADGES, awardGroupPoints } from '@/services/groupGamification'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import {
  Trophy,
  Award,
  Sparkles,
  Shield,
  Star,
  PenTool,
  Mic,
  Megaphone,
  Users2,
  UserMinus,
  Gift,
  Loader2,
  Search,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'

interface GroupGamificationMembersDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  group: Group
  members: User[]
  loadingMembers: boolean
  currentUserId?: string
  pointsList: GroupMemberPoints[]
  onPointsUpdated: () => void
  onChangeRole: (userId: string, role: GroupRole) => void
  onRemoveMember: (userId: string, name?: string) => void
  getMemberRole: (group: Group, userId: string) => GroupRole
  isOwner: (group: Group, userId?: string) => boolean
  canManageGroup: (group: Group, userId?: string) => boolean
}

export default function GroupGamificationMembersDialog({
  open,
  onOpenChange,
  group,
  members,
  loadingMembers,
  currentUserId,
  pointsList,
  onPointsUpdated,
  onChangeRole,
  onRemoveMember,
  getMemberRole,
  isOwner,
  canManageGroup,
}: GroupGamificationMembersDialogProps) {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<'members' | 'ranking'>('ranking')
  const [searchQuery, setSearchQuery] = useState('')
  const [rewardTargetUser, setRewardTargetUser] = useState<User | null>(null)
  const [rewardPoints, setRewardPoints] = useState<number>(25)
  const [rewardReason, setRewardReason] = useState<string>('Reconhecimento especial da liderança')
  const [awarding, setAwarding] = useState(false)

  // Map rápido de userId -> points e level
  const pointsMap = new Map<string, GroupMemberPoints>()
  pointsList.forEach((p) => {
    pointsMap.set(p.user, p)
  })

  // Ranking ordenado
  const rankedMembers = [...members]
    .map((m) => {
      const pRecord = pointsMap.get(m.id)
      const points = pRecord?.points || 0
      const level = pRecord?.level || 'Iniciante'
      return { user: m, points, level, recordId: pRecord?.id }
    })
    .sort((a, b) => b.points - a.points)

  const isGroupOwnerMe = isOwner(group, currentUserId)

  const handleAward = async () => {
    if (!rewardTargetUser) return
    setAwarding(true)
    try {
      await awardGroupPoints(group.id, rewardTargetUser.id, rewardPoints, rewardReason)
      toast({
        title: 'Prêmio concedido com sucesso!',
        description: `+${rewardPoints} pontos concedidos a ${rewardTargetUser.name}.`,
      })
      setRewardTargetUser(null)
      onPointsUpdated()
    } catch {
      toast({
        title: 'Erro ao atribuir pontos',
        description: 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setAwarding(false)
    }
  }

  // Filtragem
  const q = searchQuery.trim().toLowerCase()
  const filteredRanked = rankedMembers.filter((item) => {
    if (!q) return true
    const name = (item.user.name || '').toLowerCase()
    const user = (item.user.username || '').toLowerCase()
    return name.includes(q) || user.includes(q)
  })

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[88vh] flex flex-col p-6 overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <Trophy className="h-5 w-5 text-amber-500" />
              Membros & Ranking do Grupo
            </DialogTitle>
            <DialogDescription>
              Acompanhe a pontuação dos membros mais engajados, níveis e cargos.
            </DialogDescription>
          </DialogHeader>

          {/* Seletor de Abas */}
          <div className="flex border-b border-border gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab('ranking')}
              className={cn(
                'flex items-center gap-1.5 pb-2 text-xs font-bold transition border-b-2',
                activeTab === 'ranking'
                  ? 'border-[#4d0cff] text-[#4d0cff]'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              Ranking de Pontos ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={cn(
                'flex items-center gap-1.5 pb-2 text-xs font-bold transition border-b-2',
                activeTab === 'members'
                  ? 'border-[#4d0cff] text-[#4d0cff]'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Users2 className="h-3.5 w-3.5" />
              Gerenciar Membros & Cargos
            </button>
          </div>

          {/* Campo de Busca */}
          <div className="relative pt-2">
            <Search className="absolute left-3 top-5 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome ou @username..."
              className="pl-9 text-xs rounded-xl"
            />
          </div>

          {/* Conteúdo da Aba */}
          <div className="flex-1 overflow-y-auto min-h-0 pt-2 pr-1">
            {loadingMembers ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
              </div>
            ) : filteredRanked.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-xs font-bold text-foreground">Nenhum membro encontrado</p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Tente buscar por outro termo.
                </p>
              </div>
            ) : activeTab === 'ranking' ? (
              <div className="space-y-3">
                {/* Destaque Top 3 (Ouro, Prata, Bronze) - visível quando há pelo menos 2 membros e sem filtro ativo */}
                {!q && rankedMembers.length >= 2 && (
                  <div className="grid grid-cols-3 gap-2 pb-2 pt-1">
                    {/* 2º Lugar - Prata */}
                    {rankedMembers[1] && (
                      <div className="flex flex-col items-center justify-end rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-500/5 p-3 text-center order-1">
                        <div className="relative mb-2">
                          <ProfileAvatar user={rankedMembers[1].user} size="md" />
                          <span className="absolute -top-2 -right-1 text-sm" title="2º Lugar">
                            🥈
                          </span>
                        </div>
                        <p className="text-xs font-black text-foreground truncate w-full">
                          {rankedMembers[1].user.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {rankedMembers[1].points} pts
                        </p>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[9px] mt-1 px-1.5 py-0 font-bold',
                            LEVEL_BADGES[rankedMembers[1].level].colorClass,
                          )}
                        >
                          {LEVEL_BADGES[rankedMembers[1].level].icon}{' '}
                          {LEVEL_BADGES[rankedMembers[1].level].label}
                        </Badge>
                      </div>
                    )}

                    {/* 1º Lugar - Ouro */}
                    {rankedMembers[0] && (
                      <div className="flex flex-col items-center justify-end rounded-2xl border-2 border-amber-400 bg-amber-500/10 p-3 text-center order-2 shadow-xs -mt-2">
                        <div className="relative mb-2">
                          <ProfileAvatar user={rankedMembers[0].user} size="lg" />
                          <span className="absolute -top-2.5 -right-1.5 text-base" title="1º Lugar">
                            🥇
                          </span>
                        </div>
                        <p className="text-xs font-black text-foreground truncate w-full">
                          {rankedMembers[0].user.name}
                        </p>
                        <p className="text-[11px] font-black text-amber-600 dark:text-amber-400">
                          {rankedMembers[0].points} pts
                        </p>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[9px] mt-1 px-1.5 py-0 font-bold',
                            LEVEL_BADGES[rankedMembers[0].level].colorClass,
                          )}
                        >
                          {LEVEL_BADGES[rankedMembers[0].level].icon}{' '}
                          {LEVEL_BADGES[rankedMembers[0].level].label}
                        </Badge>
                      </div>
                    )}

                    {/* 3º Lugar - Bronze */}
                    {rankedMembers[2] && (
                      <div className="flex flex-col items-center justify-end rounded-2xl border border-amber-700/30 bg-amber-700/5 p-3 text-center order-3">
                        <div className="relative mb-2">
                          <ProfileAvatar user={rankedMembers[2].user} size="md" />
                          <span className="absolute -top-2 -right-1 text-sm" title="3º Lugar">
                            🥉
                          </span>
                        </div>
                        <p className="text-xs font-black text-foreground truncate w-full">
                          {rankedMembers[2].user.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {rankedMembers[2].points} pts
                        </p>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[9px] mt-1 px-1.5 py-0 font-bold',
                            LEVEL_BADGES[rankedMembers[2].level].colorClass,
                          )}
                        >
                          {LEVEL_BADGES[rankedMembers[2].level].icon}{' '}
                          {LEVEL_BADGES[rankedMembers[2].level].label}
                        </Badge>
                      </div>
                    )}
                  </div>
                )}

                {/* Lista Completa de Membros com Posição, Nível e Ação de Bonificar */}
                <div className="divide-y divide-border">
                  {filteredRanked.map((item, idx) => {
                    const originalRank =
                      rankedMembers.findIndex((rm) => rm.user.id === item.user.id) + 1
                    const role = getMemberRole(group, item.user.id)
                    const lvlInfo = LEVEL_BADGES[item.level]

                    return (
                      <div
                        key={item.user.id}
                        className="flex items-center justify-between py-2.5 gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Posição no Ranking */}
                          <div className="w-6 text-center font-black text-xs shrink-0">
                            {originalRank === 1 ? (
                              '🥇'
                            ) : originalRank === 2 ? (
                              '🥈'
                            ) : originalRank === 3 ? (
                              '🥉'
                            ) : (
                              <span className="text-muted-foreground font-bold text-[11px]">
                                #{originalRank}
                              </span>
                            )}
                          </div>

                          <ProfileAvatar user={item.user} size="sm" />

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-bold text-foreground truncate">
                                {item.user.name}
                              </p>
                              {/* Badge de Nível */}
                              <Badge
                                variant="outline"
                                className={cn(
                                  'text-[9px] px-1.5 py-0 font-bold border',
                                  lvlInfo.colorClass,
                                )}
                              >
                                {lvlInfo.icon} {lvlInfo.label}
                              </Badge>

                              {/* Cargo */}
                              {role === 'owner' && (
                                <Badge className="bg-amber-500 text-[9px] text-white px-1.5 py-0">
                                  👑 Dono
                                </Badge>
                              )}
                              {role === 'moderator' && (
                                <Badge className="bg-blue-600 text-[9px] text-white px-1.5 py-0">
                                  🛡️ Mod
                                </Badge>
                              )}
                              {role === 'vip' && (
                                <Badge
                                  className="bg-amber-400 text-zinc-950 font-black border border-amber-300 text-[9px] px-1.5 py-0 shadow-xs"
                                  title="Benefícios VIP: nome dourado no chat, acesso ao canal VIP e destaque nos membros"
                                >
                                  ⭐ VIP (Destaque Dourado)
                                </Badge>
                              )}
                              {role === 'collaborator' && (
                                <Badge className="bg-emerald-600 text-[9px] text-white px-1.5 py-0">
                                  ✏️ Colab
                                </Badge>
                              )}
                              {role === 'announcer' && (
                                <Badge className="bg-rose-600 text-[9px] text-white px-1.5 py-0">
                                  🎙️ Locutor
                                </Badge>
                              )}
                              {role === 'recruiter' && (
                                <Badge className="bg-cyan-600 text-[9px] text-white px-1.5 py-0">
                                  📣 Recrutador
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground truncate">
                              @{item.user.username}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <p className="text-xs font-black text-[#4d0cff]">
                              {item.points}{' '}
                              <span className="text-[10px] font-normal text-muted-foreground">
                                pts
                              </span>
                            </p>
                          </div>

                          {/* Botão de Prêmio Manual pelo Dono */}
                          {isGroupOwnerMe && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setRewardTargetUser(item.user)}
                              className="rounded-full text-[11px] font-bold h-7 px-2 text-amber-600 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                              title="Dar prêmio / reconhecimento em pontos"
                            >
                              <Gift className="h-3 w-3 mr-1" />
                              Premiar
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              /* Aba de Gerenciar Membros e Atribuir Cargos */
              <div className="divide-y divide-border">
                {filteredRanked.map((item) => {
                  const m = item.user
                  const role = getMemberRole(group, m.id)
                  const memberIsOwner = role === 'owner'
                  const memberIsMod = role === 'moderator'
                  const lvlInfo = LEVEL_BADGES[item.level]

                  return (
                    <div key={m.id} className="flex items-center justify-between py-3 gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProfileAvatar user={m} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-foreground truncate">{m.name}</p>
                            {/* Badge de Nível */}
                            <Badge
                              variant="outline"
                              className={cn('text-[9px] px-1.5 py-0 font-bold', lvlInfo.colorClass)}
                            >
                              {lvlInfo.icon} {lvlInfo.label}
                            </Badge>

                            {/* Cargo */}
                            {memberIsOwner && (
                              <Badge className="bg-amber-500 text-[10px] text-white">👑 Dono</Badge>
                            )}
                            {role === 'moderator' && (
                              <Badge className="bg-blue-600 text-[10px] text-white">🛡️ Mod</Badge>
                            )}
                            {role === 'vip' && (
                              <Badge
                                className="bg-amber-400 text-zinc-950 font-black border border-amber-300 text-[10px]"
                                title="Benefícios VIP: nome dourado no chat, canal exclusivo e prioridade"
                              >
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
                            @{m.username} • {item.points} pts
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
                            <DropdownMenuContent align="end" className="w-44 text-xs font-medium">
                              <DropdownMenuItem
                                onClick={() => onChangeRole(m.id, 'moderator')}
                                className={cn(role === 'moderator' && 'font-bold text-blue-600')}
                              >
                                <Shield className="mr-2 h-3.5 w-3.5 text-blue-600" />
                                Moderador 🛡️
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onChangeRole(m.id, 'vip')}
                                className={cn(role === 'vip' && 'font-bold text-purple-600')}
                              >
                                <Star className="mr-2 h-3.5 w-3.5 text-purple-600" />
                                VIP ⭐
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onChangeRole(m.id, 'collaborator')}
                                className={cn(
                                  role === 'collaborator' && 'font-bold text-emerald-600',
                                )}
                              >
                                <PenTool className="mr-2 h-3.5 w-3.5 text-emerald-600" />
                                Colaborador ✏️
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onChangeRole(m.id, 'announcer')}
                                className={cn(role === 'announcer' && 'font-bold text-rose-600')}
                              >
                                <Mic className="mr-2 h-3.5 w-3.5 text-rose-600" />
                                Locutor 🎙️
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onChangeRole(m.id, 'recruiter')}
                                className={cn(role === 'recruiter' && 'font-bold text-cyan-600')}
                              >
                                <Megaphone className="mr-2 h-3.5 w-3.5 text-cyan-600" />
                                Recrutador 📣
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onChangeRole(m.id, 'member')}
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

                        {/* Botão de Premiar */}
                        {isGroupOwnerMe && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRewardTargetUser(m)}
                            className="rounded-full text-xs font-bold h-7 px-2 text-amber-600 border-amber-300 dark:border-amber-800 hover:bg-amber-50"
                            title="Premiar"
                          >
                            <Gift className="h-3 w-3" />
                          </Button>
                        )}

                        {/* Botão de remover membro */}
                        {canManageGroup(group, currentUserId) &&
                          !memberIsOwner &&
                          m.id !== currentUserId &&
                          (!memberIsMod || isGroupOwnerMe) && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onRemoveMember(m.id, m.name)}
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
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Concessão de Prêmio Manual pelo Dono */}
      <Dialog open={!!rewardTargetUser} onOpenChange={(open) => !open && setRewardTargetUser(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <Gift className="h-5 w-5 text-amber-500" />
              Conceder Prêmio ao Membro
            </DialogTitle>
            <DialogDescription>
              Reconheça o engajamento de {rewardTargetUser?.name} com pontos extras no grupo.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-bold text-muted-foreground">
                Quantidade de Pontos
              </label>
              <div className="grid grid-cols-4 gap-2 pt-1.5">
                {[10, 25, 50, 100].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setRewardPoints(val)}
                    className={cn(
                      'rounded-xl border py-2 text-center text-xs font-black transition',
                      rewardPoints === val
                        ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300 ring-2 ring-amber-400'
                        : 'border-border text-foreground hover:bg-muted',
                    )}
                  >
                    +{val} pts
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground">Motivo / Mensagem</label>
              <Input
                value={rewardReason}
                onChange={(e) => setRewardReason(e.target.value)}
                placeholder="Ex.: Ótima participação na discussão"
                className="text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRewardTargetUser(null)}
                className="rounded-full font-bold"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={handleAward}
                disabled={awarding}
                className="rounded-full bg-amber-500 hover:bg-amber-600 font-bold text-white shadow-xs"
              >
                {awarding ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                )}
                Confirmar Prêmio (+{rewardPoints} pts)
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
