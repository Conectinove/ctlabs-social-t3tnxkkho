import { useEffect, useMemo, useState } from 'react'
import { LayoutGrid, Loader2, Search, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from '@/hooks/use-toast'
import { getLabsTemplates } from '@/services/labs'
import type { LabsTemplate } from '@/types'

const CATEGORY_OTHER = 'Geral'

/** Slugs do select `category` → rótulo amigável (com fallback pro slug). */
const CATEGORY_LABELS: Record<string, string> = {
  geral: 'Geral',
  ideacao: 'Ideação',
  copywriting: 'Copywriting',
  roteiro: 'Roteiro',
  lancamento: 'Lançamento',
  prova_social: 'Prova social',
  promocao: 'Promoção',
  educativo: 'Educativo',
  storytelling: 'Storytelling',
  evento: 'Evento',
  bastidor: 'Bastidores',
  colaboracao: 'Colaboração',
  tendencia: 'Tendência',
  comemorativo: 'Comemorativo',
}

const categoryLabelOf = (slug: string) => CATEGORY_LABELS[slug] ?? slug

interface LabsTemplateGalleryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Recebe o prompt preenchido do template e cria o canvas com ele. */
  onUseTemplate: (template: LabsTemplate) => void
}

/**
 * Galeria de templates do Labs: acervo navegável por categoria com busca,
 * preview do conteúdo e "Usar template" que cria o canvas preenchido.
 */
export function LabsTemplateGalleryDialog({
  open,
  onOpenChange,
  onUseTemplate,
}: LabsTemplateGalleryDialogProps) {
  const [templates, setTemplates] = useState<LabsTemplate[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>(CATEGORY_OTHER)
  const [selected, setSelected] = useState<LabsTemplate | null>(null)
  const [using, setUsing] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    getLabsTemplates({ limit: 500 }) // 1 página única: hoje há ~160 templates
      .then((list) => {
        if (cancelled) return
        setTemplates(list)
        setCategory(CATEGORY_OTHER) // "Todas"
        setSelected(null)
      })
      .catch(() => {
        if (!cancelled) setTemplates([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const t of templates) {
      set.add(t.category?.trim() || CATEGORY_OTHER)
    }
    // "Lançamento" sempre em primeiro lugar; demais categorias em ordem alfabética pt-BR.
    return Array.from(set).sort((a, b) => {
      if (a === 'lancamento') return -1
      if (b === 'lancamento') return 1
      return a.localeCompare(b, 'pt-BR')
    })
  }, [templates])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return templates.filter((t) => {
      const cat = t.category?.trim() || CATEGORY_OTHER
      const matchesCat = category === CATEGORY_OTHER ? true : cat === category
      const matchesSearch =
        !q ||
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      return matchesCat && matchesSearch
    })
  }, [templates, category, search])

  const handleUse = async () => {
    if (!selected || using) return
    setUsing(true)
    try {
      await onUseTemplate(selected)
      onOpenChange(false)
    } finally {
      setUsing(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <LayoutGrid className="h-5 w-5 text-[#4d0cff]" />
            Galeria de templates
          </DialogTitle>
          <DialogDescription className="text-xs">
            Acervo completo de templates do Labs. Filtre por categoria, busque pelo nome e use um
            template para criar um canvas já preenchido com o prompt.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar template por nome…"
              className="h-8 pl-8 text-xs"
            />
            {search && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <CategoryChip
              label="Todas"
              active={category === CATEGORY_OTHER}
              onClick={() => setCategory(CATEGORY_OTHER)}
            />
            {categories.map((cat) => (
              <CategoryChip
                key={cat}
                label={categoryLabelOf(cat)}
                active={category === cat}
                onClick={() => setCategory(cat)}
              />
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-1 items-center justify-center py-10 text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
            <LayoutGrid className="h-6 w-6 text-zinc-300" />
            <p className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
              Nenhum template encontrado
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Ajuste a busca ou escolha outra categoria.
            </p>
          </div>
        ) : (
          <div className="grid flex-1 gap-3 overflow-hidden sm:grid-cols-5">
            <ScrollArea className="h-[46vh] sm:col-span-3">
              <div className="grid grid-cols-1 gap-2 pr-2 sm:grid-cols-2">
                {filtered.map((t) => {
                  const cat = t.category?.trim() || CATEGORY_OTHER
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelected(t)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        selected?.id === t.id
                          ? 'border-[#4d0cff] bg-violet-50 dark:bg-violet-950/30'
                          : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {t.title || 'Sem título'}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {t.description || t.prompt_template || '—'}
                      </p>
                      <Badge variant="outline" className="mt-1.5 text-[10px]">
                        {categoryLabelOf(cat)}
                      </Badge>
                    </button>
                  )
                })}
              </div>
            </ScrollArea>

            <div className="hidden flex-col rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950 sm:col-span-2 sm:flex">
              {selected ? (
                <>
                  <p className="text-sm font-black text-zinc-900 dark:text-white">
                    {selected.title || 'Sem título'}
                  </p>
                  {selected.description && (
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {selected.description}
                    </p>
                  )}
                  <p className="mt-2 text-[10px] font-black uppercase tracking-wide text-zinc-400">
                    Conteúdo do template
                  </p>
                  <div className="mt-1 flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border border-zinc-200 bg-white p-2 text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                    {selected.prompt_template || '—'}
                  </div>
                  <Button
                    size="sm"
                    disabled={using}
                    onClick={handleUse}
                    className="mt-3 w-full rounded-full bg-[#4d0cff] text-xs font-bold text-white hover:bg-[#3d08c9]"
                  >
                    {using ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Criando canvas…
                      </>
                    ) : (
                      'Usar template'
                    )}
                  </Button>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
                  <LayoutGrid className="h-5 w-5 text-zinc-300" />
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Selecione um template na lista para ver o conteúdo e usar.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Ação de uso também no mobile (painel lateral fica oculto em telas pequenas) */}
        <div className="sm:hidden">
          {selected && (
            <Button
              size="sm"
              disabled={using}
              onClick={handleUse}
              className="w-full rounded-full bg-[#4d0cff] text-xs font-bold text-white hover:bg-[#3d08c9]"
            >
              {using ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Criando canvas…
                </>
              ) : (
                'Usar template'
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function CategoryChip({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
        active
          ? 'bg-[#4d0cff] text-white'
          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
      }`}
    >
      {label}
    </button>
  )
}

export default LabsTemplateGalleryDialog
