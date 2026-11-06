import { useState } from 'react'
import { Trophy, CheckCircle2, Lock, Sparkles, ChevronRight } from 'lucide-react'
import { CreatorBadgeStatus } from '@/types'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface CreatorBadgesGridProps {
  badges: CreatorBadgeStatus[]
  userName?: string
  compactOnly?: boolean
}

export function CreatorBadgesCompact({
  badges,
  maxDisplay = 4,
}: {
  badges: CreatorBadgeStatus[]
  maxDisplay?: number
}) {
  const unlocked = badges.filter((b) => b.unlocked)
  if (!unlocked.length) return null

  const getUnlockedDateText = (b: CreatorBadgeStatus) => {
    if (!b.unlockedAt) return ''
    try {
      return new Date(b.unlockedAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    } catch {
      return ''
    }
  }

  return (
    <TooltipProvider delayDuration={100}>
      <div className="inline-flex items-center gap-1 select-none">
        {unlocked.slice(0, maxDisplay).map((badge) => (
          <Tooltip key={badge.key}>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  'relative grid h-6 w-6 place-items-center rounded-full text-xs shadow-2xs hover:scale-110 transition cursor-help border',
                  badge.tier === 'ouro'
                    ? 'bg-amber-100/90 border-amber-300 text-amber-900 ring-1 ring-amber-300/60'
                    : badge.tier === 'prata'
                      ? 'bg-slate-100/90 border-slate-300 text-slate-800'
                      : 'bg-orange-50/90 border-orange-200 text-orange-900',
                )}
                aria-label={badge.title}
              >
                {badge.icon}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs text-xs p-2.5">
              <p className="font-black text-foreground flex items-center gap-1.5">
                <span>{badge.icon}</span>
                <span>{badge.title}</span>
                {badge.tier && (
                  <span
                    className={cn(
                      'text-[9px] uppercase tracking-wider px-1.5 py-0.2 rounded-full font-black',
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
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{badge.description}</p>
              <div className="mt-1 pt-1 border-t border-zinc-100 dark:border-zinc-800 text-[10px] font-bold text-emerald-600 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Conquistado
                </span>
                {getUnlockedDateText(badge) && (
                  <span className="text-muted-foreground font-normal">
                    📅 {getUnlockedDateText(badge)}
                  </span>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        ))}
        {unlocked.length > maxDisplay && (
          <span className="text-[10px] font-black text-violet-700 bg-violet-100 rounded-full px-1.5 py-0.2">
            +{unlocked.length - maxDisplay}
          </span>
        )}
      </div>
    </TooltipProvider>
  )
}

export function CreatorBadgesCard({ badges, userName }: CreatorBadgesGridProps) {
  const [selectedBadge, setSelectedBadge] = useState<CreatorBadgeStatus | null>(null)
  const unlocked = badges.filter((b) => b.unlocked)

  return (
    <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 font-bold">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-zinc-900 flex items-center gap-2">
              Conquistas de Criador
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                {unlocked.length}/{badges.length}
              </span>
            </h3>
            <p className="text-[11px] text-zinc-500">Marcos oficiais alcançados no Ctlabs Social</p>
          </div>
        </div>
      </div>

      {/* Grade com badges conquistados e bloqueados */}
      <TooltipProvider delayDuration={150}>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-4">
          {badges.map((badge) => {
            const isUnlocked = badge.unlocked

            return (
              <Tooltip key={badge.key}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setSelectedBadge(badge)}
                    className={cn(
                      'group relative flex items-start gap-2.5 rounded-2xl border p-3 text-left transition hover:scale-[1.02] active:scale-[0.98]',
                      isUnlocked
                        ? 'border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-amber-50/20 shadow-2xs hover:border-amber-300'
                        : 'border-zinc-200/80 bg-zinc-50/60 opacity-60 hover:opacity-100 hover:border-zinc-300',
                    )}
                  >
                    <div
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg shadow-2xs transition',
                        isUnlocked
                          ? 'bg-amber-100 group-hover:scale-110'
                          : 'bg-zinc-200/70 grayscale',
                      )}
                    >
                      {badge.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p
                          className={cn(
                            'truncate text-xs font-black',
                            isUnlocked ? 'text-zinc-900' : 'text-zinc-500',
                          )}
                        >
                          {badge.title}
                        </p>
                        {badge.tier && (
                          <span
                            className={cn(
                              'text-[9px] uppercase px-1 rounded-sm font-black shrink-0',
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
                      <p className="truncate text-[10px] text-zinc-500 mt-0.5">
                        {badge.description}
                      </p>

                      <div className="mt-1.5 flex items-center justify-between text-[10px]">
                        {isUnlocked ? (
                          <span className="font-bold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Desbloqueado
                          </span>
                        ) : (
                          <span className="font-semibold text-zinc-400 flex items-center gap-1">
                            <Lock className="h-2.5 w-2.5" />
                            {badge.current}/{badge.target} {badge.unit}
                          </span>
                        )}
                        {isUnlocked && badge.unlockedAt && (
                          <span className="text-[9px] text-zinc-400">
                            {new Date(badge.unlockedAt).toLocaleDateString('pt-BR')}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-xs p-3">
                  <p className="font-black text-foreground flex items-center gap-1.5">
                    <span>{badge.icon}</span>
                    <span>{badge.title}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">{badge.description}</p>
                  <div className="mt-1.5 pt-1 border-t border-zinc-100 dark:border-zinc-800 text-[10px] flex items-center justify-between gap-2">
                    {badge.unlocked ? (
                      <>
                        <span className="text-emerald-600 font-bold flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Marco atingido ({badge.current}/
                          {badge.target} {badge.unit})
                        </span>
                        {badge.unlockedAt && (
                          <span className="text-muted-foreground font-normal">
                            📅 {new Date(badge.unlockedAt).toLocaleDateString('pt-BR')}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-amber-600 font-bold flex items-center gap-1">
                        <Lock className="h-3 w-3" /> Progresso: {badge.current}/{badge.target}{' '}
                        {badge.unit} ({badge.progressPercent}%)
                      </span>
                    )}
                  </div>
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      </TooltipProvider>

      {/* Modal de Detalhes da Conquista */}
      <Dialog
        open={Boolean(selectedBadge)}
        onOpenChange={(open) => !open && setSelectedBadge(null)}
      >
        <DialogContent className="max-w-sm">
          {selectedBadge && (
            <div className="space-y-4 text-center pt-2">
              <div
                className={cn(
                  'mx-auto grid h-16 w-16 place-items-center rounded-3xl text-3xl shadow-md border',
                  selectedBadge.unlocked
                    ? 'border-amber-300 bg-amber-100'
                    : 'border-zinc-300 bg-zinc-100 grayscale',
                )}
              >
                {selectedBadge.icon}
              </div>

              <div>
                <DialogTitle className="text-lg font-black text-zinc-900 flex items-center justify-center gap-2">
                  <span>{selectedBadge.title}</span>
                  {selectedBadge.tier && (
                    <span
                      className={cn(
                        'text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-black',
                        selectedBadge.tier === 'ouro'
                          ? 'bg-amber-100 text-amber-800'
                          : selectedBadge.tier === 'prata'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-orange-100 text-orange-800',
                      )}
                    >
                      Nível {selectedBadge.tier}
                    </span>
                  )}
                </DialogTitle>
                <DialogDescription className="text-xs text-zinc-600 mt-1">
                  {selectedBadge.description}
                </DialogDescription>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-left space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-600">Status:</span>
                  <span
                    className={cn(
                      'font-black flex items-center gap-1',
                      selectedBadge.unlocked ? 'text-emerald-600' : 'text-amber-600',
                    )}
                  >
                    {selectedBadge.unlocked ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Conquistado
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> Em andamento
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-600">Progresso atual:</span>
                  <span className="font-black text-zinc-900">
                    {selectedBadge.current} / {selectedBadge.target} {selectedBadge.unit}
                  </span>
                </div>

                {selectedBadge.unlockedAt && (
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-zinc-600">Conquistado em:</span>
                    <span className="font-semibold text-zinc-700">
                      {new Date(selectedBadge.unlockedAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                )}

                {/* Barra de progresso visual */}
                <div className="space-y-1 pt-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                    <div
                      className={cn(
                        'h-full transition-all duration-500 rounded-full',
                        selectedBadge.unlocked ? 'bg-emerald-500' : 'bg-amber-500',
                      )}
                      style={{ width: `${selectedBadge.progressPercent}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-right font-bold text-zinc-500">
                    {selectedBadge.progressPercent}%
                  </p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
