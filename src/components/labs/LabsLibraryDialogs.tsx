import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, Sparkles, Palette, Plus, Trash2, Wand2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { PRESET_SKILLS, PRESET_STYLES } from '@/components/labs/labsLibraryData'
import {
  getLabsSkills,
  createLabsSkill,
  deleteLabsSkill,
  getLabsStyles,
  createLabsStyle,
  deleteLabsStyle,
  type LabsSkill,
  type LabsStyle,
} from '@/services/labsLibrary'
import { useAuth } from '@/contexts/AuthContext'

interface LabsSkillsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUseSkill: (name: string, command: string) => void
}

/**
 * Skills: comandos rápidos que, ao clicar em "Usar", preenchem a caixa de
 * prompt do Labs com o comando pronto. Inclui presets do app e skills
 * próprios do usuário salvos no banco (labs_skills).
 */
export function LabsSkillsDialog({ open, onOpenChange, onUseSkill }: LabsSkillsDialogProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [customSkills, setCustomSkills] = useState<LabsSkill[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [command, setCommand] = useState('')

  const loadCustom = async () => {
    if (!user) return
    setLoading(true)
    try {
      setCustomSkills(await getLabsSkills())
    } catch {
      setCustomSkills([])
    } finally {
      setLoading(false)
    }
  }

  if (open && !loading && customSkills.length === 0 && user) {
    void loadCustom()
  }

  const handleCreate = async () => {
    if (!user) {
      toast({
        title: 'Entre para salvar skills',
        description: 'Você precisa estar autenticado para criar skills próprios.',
        variant: 'destructive',
      })
      return
    }
    if (!name.trim() || !command.trim()) {
      toast({
        title: 'Preencha nome e comando',
        description: 'Ambos os campos são necessários para salvar o skill.',
        variant: 'destructive',
      })
      return
    }
    setCreating(true)
    try {
      const created = await createLabsSkill({ name, command })
      setCustomSkills((prev) => [created, ...prev])
      setName('')
      setCommand('')
      toast({ title: 'Skill salvo!', description: `"${created.name}" já está na sua lista.` })
    } catch {
      toast({
        title: 'Erro ao salvar skill',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: string) => {
    const ok = await deleteLabsSkill(id)
    if (ok) {
      setCustomSkills((prev) => prev.filter((s) => s.id !== id))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Sparkles className="h-5 w-5 text-violet-600" />
            Skills
          </DialogTitle>
          <DialogDescription className="text-xs">
            Comandos rápidos: clique em "Usar" e o comando é preenchido na caixa de prompt do Labs.
            Crie seus próprios skills — eles ficam salvos na sua conta.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {user && (
            <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <Plus className="h-3 w-3" /> Criar novo skill
              </p>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome do skill (ex.: Plano de conteúdo mensal)"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <textarea
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                rows={2}
                placeholder="Comando que preencherá o prompt (ex.: Criar um plano de conteúdo de 4 semanas…)"
                className="w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <Button
                size="sm"
                onClick={handleCreate}
                disabled={creating}
                className="w-full rounded-xl bg-violet-600 font-bold text-white hover:bg-violet-700"
              >
                {creating ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : null}
                Salvar skill
              </Button>
            </div>
          )}

          {customSkills.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Meus skills ({customSkills.length})
              </p>
              {customSkills.map((skill) => (
                <div
                  key={skill.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-violet-200 p-2.5 text-xs dark:border-violet-900"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-zinc-800 dark:text-zinc-200">
                      {skill.name}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-zinc-500 dark:text-zinc-400">
                      {skill.command}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[11px] font-bold text-violet-600"
                      onClick={() => {
                        onUseSkill(skill.name, skill.command)
                        onOpenChange(false)
                      }}
                    >
                      Usar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-zinc-400 hover:text-red-600"
                      onClick={() => void handleDelete(skill.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Skills prontos do Labs
            </p>
            <ScrollArea className="max-h-56 pr-1">
              <div className="space-y-1.5">
                {PRESET_SKILLS.map((skill) => (
                  <div
                    key={skill.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-zinc-200 p-2.5 text-xs dark:border-zinc-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-zinc-800 dark:text-zinc-200">
                        {skill.name}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-zinc-500 dark:text-zinc-400">
                        {skill.command}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 shrink-0 px-2 text-[11px] font-bold text-violet-600"
                      onClick={() => {
                        onUseSkill(skill.name, skill.command)
                        onOpenChange(false)
                      }}
                    >
                      Usar
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------

interface LabsStylesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUseStyle: (name: string, description: string) => void
}

/**
 * Estilos: predefinições de diretriz visual/escrita que, ao clicar em
 * "Aplicar", são anexadas ao prompt como diretriz. Presets do app + estilos
 * próprios do usuário salvos no banco (labs_styles).
 */
export function LabsStylesDialog({ open, onOpenChange, onUseStyle }: LabsStylesDialogProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [customStyles, setCustomStyles] = useState<LabsStyle[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [kind, setKind] = useState<'visual' | 'escrito'>('visual')

  const loadCustom = async () => {
    if (!user) return
    setLoading(true)
    try {
      setCustomStyles(await getLabsStyles())
    } catch {
      setCustomStyles([])
    } finally {
      setLoading(false)
    }
  }

  if (open && !loading && customStyles.length === 0 && user) {
    void loadCustom()
  }

  const handleCreate = async () => {
    if (!user) {
      toast({
        title: 'Entre para salvar estilos',
        description: 'Você precisa estar autenticado para criar estilos próprios.',
        variant: 'destructive',
      })
      return
    }
    if (!name.trim() || !description.trim()) {
      toast({
        title: 'Preencha nome e diretriz',
        description: 'Descreva o estilo para a IA aplicá-lo com fidelidade.',
        variant: 'destructive',
      })
      return
    }
    setCreating(true)
    try {
      const created = await createLabsStyle({ name, description, kind })
      setCustomStyles((prev) => [created, ...prev])
      setName('')
      setDescription('')
      toast({ title: 'Estilo salvo!', description: `"${created.name}" já está na sua lista.` })
    } catch {
      toast({
        title: 'Erro ao salvar estilo',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: string) => {
    const ok = await deleteLabsStyle(id)
    if (ok) {
      setCustomStyles((prev) => prev.filter((s) => s.id !== id))
    }
  }

  const styleRow = (
    style: { id: string; name: string; description: string; kind?: string },
    custom: boolean,
  ) => (
    <div
      key={style.id}
      className={cn(
        'flex items-start justify-between gap-2 rounded-lg border p-2.5 text-xs',
        custom
          ? 'border-violet-200 dark:border-violet-900'
          : 'border-zinc-200 dark:border-zinc-800',
      )}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 truncate font-bold text-zinc-800 dark:text-zinc-200">
          <Palette
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              style.kind === 'escrito' ? 'text-blue-500' : 'text-pink-500',
            )}
          />
          {style.name}
        </p>
        <p className="mt-0.5 line-clamp-2 text-zinc-500 dark:text-zinc-400">{style.description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-[11px] font-bold text-violet-600"
          onClick={() => {
            onUseStyle(style.name, style.description)
            onOpenChange(false)
          }}
        >
          Aplicar
        </Button>
        {custom && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0 text-zinc-400 hover:text-red-600"
            onClick={() => void handleDelete(style.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Palette className="h-5 w-5 text-pink-500" />
            Estilos de IA
          </DialogTitle>
          <DialogDescription className="text-xs">
            Predefinições de estilo visual ou de escrita. Ao clicar em "Aplicar", a diretriz é
            anexada ao prompt para guiar a geração. Crie e salve seus próprios estilos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {user && (
            <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <Wand2 className="h-3 w-3" /> Criar novo estilo
              </p>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome do estilo (ex.: Retrô anos 80)"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-pink-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Descreva a diretriz (ex.: Cores neon sobre fundo escuro, grão de filme analógico…)"
                className="w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-pink-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <div className="flex gap-2">
                {(['visual', 'escrito'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={cn(
                      'flex-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition',
                      kind === k
                        ? 'border-pink-500 bg-pink-50 text-pink-600 dark:bg-pink-950/40'
                        : 'border-zinc-200 text-zinc-500 dark:border-zinc-800',
                    )}
                  >
                    {k === 'visual' ? 'Visual' : 'Escrito'}
                  </button>
                ))}
              </div>
              <Button
                size="sm"
                onClick={handleCreate}
                disabled={creating}
                className="w-full rounded-xl bg-pink-600 font-bold text-white hover:bg-pink-700"
              >
                {creating ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : null}
                Salvar estilo
              </Button>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-3 text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          )}

          {customStyles.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Meus estilos ({customStyles.length})
              </p>
              {customStyles.map((s) => styleRow(s, true))}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Estilos prontos do Labs
            </p>
            {PRESET_STYLES.map((s) => styleRow(s, false))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
