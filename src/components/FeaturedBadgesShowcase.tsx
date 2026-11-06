import { useState } from 'react'
import { Sparkles, Trophy, Check, Plus, AlertCircle, Calendar } from 'lucide-react'
import { CreatorBadgeStatus, User } from '@/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'
import { cn } from '@/lib/utils'

interface FeaturedBadgesShowcaseProps {
  user: User
  badges: CreatorBadgeStatus[]
  isOwner: boolean
  onUpdated?: (newFeatured: string[]) => void
}

export function FeaturedBadgesShowcase({
  user,
  badges,
  isOwner,
  onUpdated,
}: FeaturedBadgesShowcaseProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const featuredKeys: string[] = Array.isArray(user.featured_badges) ? user.featured_badges : []
  const [selectedKeys, setSelectedKeys] = useState<string[]>(featuredKeys)

  const unlockedBadges = badges.filter((b) => b.unlocked)

  // Os badges em destaque configurados
  const showcasedBadges: CreatorBadgeStatus[] = featuredKeys
    .map((k) => badges.find((b) => b.key === k))
    .filter((b): b is CreatorBadgeStatus => Boolean(b && b.unlocked))

  const handleOpenModal = () => {
    setSelectedKeys(featuredKeys)
    setModalOpen(true)
  }

  const toggleSelect = (key: string) => {
    if (selectedKeys.includes(key)) {
      setSelectedKeys(selectedKeys.filter((k) => k !== key))
    } else {
      if (selectedKeys.length >= 3) {
        toast({
          title: 'Limite atingido',
          description: 'Você pode escolher no máximo 3 badges para destacar no perfil.',
          variant: 'destructive',
        })
        return
      }
      setSelectedKeys([...selectedKeys, key])
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      await pb.collection('users').update(user.id, {
        featured_badges: selectedKeys,
      })
      toast({
        title: 'Vitrine atualizada!',
        description: 'Seus badges destacados foram salvos com sucesso.',
      })
      onUpdated?.(selectedKeys)
      setModalOpen(false)
    } catch (err) {
      console.error('Erro ao salvar badges destacados:', err)
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível atualizar a vitrine. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const formatDate = (isoString?: string) => {
    if (!isoString) return 'Data da conquista registrada'
    try {
      return new Date(isoString).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    } catch {
      return 'Data da conquista'
    }
  }

  // Não renderiza nada se não for dono e não tiver badges em destaque
  if (!isOwner && showcasedBadges.length === 0) {
    return null
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-white to-amber-50/30 p-4 sm:p-5 shadow-xs">
      {/* Cabeçalho da vitrine */}
      <div className="flex items-center justify-between pb-3 border-b border-amber-100">
        <div className="flex items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-xl bg-amber-500/10 text-amber-700">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-black text-zinc-900 flex items-center gap-1.5">
              <span>Vitrine de Conquistas em Destaque</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full">
                {showcasedBadges.length}/3
              </span>
            </h3>
            <p className="text-[11px] text-zinc-500">
              {isOwner
                ? 'Escolha até 3 grandes conquistas para exibir com destaque no topo do perfil'
                : 'Grandes marcos oficiais conquistados no Ctlabs Social'}
            </p>
          </div>
        </div>

        {isOwner && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleOpenModal}
            className="rounded-full text-xs font-bold border-amber-300 text-amber-900 hover:bg-amber-100/70 hover:text-amber-950 shadow-2xs h-8"
          >
            <Sparkles className="h-3.5 w-3.5 mr-1 text-amber-600" />
            {showcasedBadges.length === 0 ? 'Escolher destaques' : 'Editar vitrine'}
          </Button>
        )}
      </div>

      {/* Grid com os badges destacados */}
      <TooltipProvider delayDuration={100}>
        {showcasedBadges.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3.5">
            {showcasedBadges.map((badge) => (
              <Tooltip key={badge.key}>
                <TooltipTrigger asChild>
                  <div className="group relative flex items-center gap-3 rounded-2xl border border-amber-200/90 bg-white/90 p-3.5 shadow-2xs hover:shadow-md hover:border-amber-400 transition cursor-help">
                    <div className="grid h-12 w-12 sm:h-14 sm:w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-100 to-amber-200/70 text-2xl sm:text-3xl shadow-xs border border-amber-300 group-hover:scale-110 transition">
                      {badge.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs sm:text-sm font-black text-zinc-900 truncate">
                          {badge.title}
                        </p>
                        {badge.tier && (
                          <span
                            className={cn(
                              'text-[9px] uppercase px-1.5 py-0.5 rounded font-black shrink-0',
                              badge.tier === 'ouro'
                                ? 'bg-amber-100 text-amber-800'
                                : badge.tier === 'prata'
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-orange-100 text-orange-800',
                            )}
                          >
                            {badge.tier}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 line-clamp-1 mt-0.5">
                        {badge.description}
                      </p>
                      <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                        <Check className="h-3 w-3 stroke-[3]" />
                        <span>Conquistado</span>
                        {badge.unlockedAt && (
                          <span className="text-zinc-400 font-normal truncate">
                            · {new Date(badge.unlockedAt).toLocaleDateString('pt-BR')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-xs p-3">
                  <p className="font-black text-foreground flex items-center gap-1.5">
                    <span className="text-base">{badge.icon}</span>
                    <span>{badge.title}</span>
                    {badge.tier && (
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded font-black bg-amber-100 text-amber-800">
                        {badge.tier}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">{badge.description}</p>
                  <div className="mt-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-[10px] font-bold text-emerald-600 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1">
                      <Check className="h-3 w-3 stroke-[3]" /> Conquista desbloqueada
                    </span>
                    <span className="text-muted-foreground font-normal flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(badge.unlockedAt)}
                    </span>
                  </div>
                  <p className="text-[10px] text-amber-600 font-semibold mt-1">
                    Meta alcançada: {badge.current}/{badge.target} {badge.unit}
                  </p>
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        ) : (
          <div className="pt-3.5 text-center py-4 bg-white/70 rounded-2xl border border-dashed border-amber-200">
            <Trophy className="h-8 w-8 text-amber-400 mx-auto mb-1.5 opacity-80" />
            <p className="text-xs font-bold text-zinc-700">Nenhum badge destacado ainda</p>
            <p className="text-[11px] text-zinc-500 mt-0.5 max-w-sm mx-auto">
              {unlockedBadges.length > 0
                ? 'Você já possui conquistas! Clique no botão acima para escolher até 3 e exibi-las em grande escala no topo do seu perfil.'
                : 'Conforme você interage, publica e apoia criadores na rede, suas conquistas serão desbloqueadas aqui.'}
            </p>
            {isOwner && unlockedBadges.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={handleOpenModal}
                className="mt-3 rounded-full text-xs font-black bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Destacar conquistas agora
              </Button>
            )}
          </div>
        )}
      </TooltipProvider>

      {/* Modal seletor de badges destacados */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-black flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-600" />
              Escolha até 3 badges para destacar
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500">
              Selecione até 3 conquistas desbloqueadas para exibir em tamanho grande no topo do seu
              perfil social.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs font-bold px-1 text-zinc-600">
              <span>Conquistas disponíveis</span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px]',
                  selectedKeys.length === 3
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-zinc-100 text-zinc-700',
                )}
              >
                {selectedKeys.length}/3 selecionados
              </span>
            </div>

            {unlockedBadges.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                <AlertCircle className="h-6 w-6 text-zinc-400 mx-auto mb-2" />
                Você ainda não desbloqueou nenhuma conquista. Publique, interaja ou comente para
                desbloquear!
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {unlockedBadges.map((badge) => {
                  const isSelected = selectedKeys.includes(badge.key)
                  return (
                    <button
                      key={badge.key}
                      type="button"
                      onClick={() => toggleSelect(badge.key)}
                      className={cn(
                        'w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition',
                        isSelected
                          ? 'border-amber-400 bg-amber-50/80 ring-2 ring-amber-300'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white hover:bg-zinc-50',
                      )}
                    >
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-xl">
                        {badge.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-black text-zinc-900 truncate">{badge.title}</p>
                          {badge.tier && (
                            <span className="text-[9px] uppercase px-1 rounded font-black bg-zinc-100 text-zinc-700">
                              {badge.tier}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate">{badge.description}</p>
                        {badge.unlockedAt && (
                          <p className="text-[10px] text-zinc-400 mt-0.5">
                            Desbloqueado em {new Date(badge.unlockedAt).toLocaleDateString('pt-BR')}
                          </p>
                        )}
                      </div>
                      <div
                        className={cn(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-full border transition',
                          isSelected
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : 'border-zinc-300 text-transparent',
                        )}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setModalOpen(false)}
                className="rounded-full text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSave}
                disabled={saving}
                className="rounded-full text-xs font-black bg-amber-500 hover:bg-amber-600 text-white"
              >
                {saving ? 'Salvando...' : 'Salvar Vitrine'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
