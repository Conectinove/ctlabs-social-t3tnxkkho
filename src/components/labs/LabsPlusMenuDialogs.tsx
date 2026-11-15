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
import { Loader2, Cloud, FileText, BookOpen, Wand2 } from 'lucide-react'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, execute } from '@/lib/skipConnectors'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface GDriveFile {
  id: string
  name: string
  mimeType?: string
  content?: string
}

const DOC_MIME_PATTERNS = [
  'text/',
  'application/json',
  'application/pdf',
  'application/vnd.google-apps.document',
  'application/vnd.google-apps.spreadsheet',
  'application/vnd.google-apps.presentation',
  'application/vnd.openxmlformats-officedocument',
  'application/msword',
]

export function isLikelyReadableDoc(mimeType?: string): boolean {
  if (!mimeType) return false
  return DOC_MIME_PATTERNS.some((p) => mimeType.includes(p))
}

interface LabsAIDriveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAttach: (file: { id: string; name: string; mimeType?: string; content?: string }) => void
}

/**
 * Seletor de arquivos do AI Drive do usuário, alimentado pelo Google Drive
 * conectado — focado em DOCUMENTOS de texto legíveis pela IA.
 */
export function LabsAIDriveDialog({ open, onOpenChange, onAttach }: LabsAIDriveDialogProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [readingId, setReadingId] = useState<string | null>(null)
  const [files, setFiles] = useState<GDriveFile[]>([])
  const [connected, setConnected] = useState<boolean | null>(null)

  const loadFiles = async () => {
    setLoading(true)
    try {
      const all = await listConnectors()
      const gd = all.find((c) => c.toolkit === 'googledrive')
      setConnected(gd?.status === 'connected')
      if (gd?.status !== 'connected') {
        setFiles([])
        return
      }
      const res = await execute('GOOGLEDRIVE_LIST_FILES', {
        pageSize: 40,
        fields: 'files(id, name, mimeType)',
        orderBy: 'folder desc, name',
      })
      if (res.successful && res.data) {
        const raw =
          (res.data as Record<string, unknown>).files ||
          ((res.data as Record<string, unknown>).data as Record<string, unknown>)?.files ||
          (Array.isArray(res.data) ? res.data : [])
        const normalized: GDriveFile[] = Array.isArray(raw)
          ? (raw as Array<{ id?: string; name?: string; mimeType?: string }>)
              .filter((f) => isLikelyReadableDoc(f.mimeType))
              .map((f) => ({
                id: f.id || '',
                name: f.name || 'Arquivo sem nome',
                mimeType: f.mimeType,
              }))
              .filter((f) => f.id)
          : []
        setFiles(normalized)
      } else {
        setFiles([])
      }
    } catch {
      setConnected(false)
      setFiles([])
    } finally {
      setLoading(false)
    }
  }

  const readAndAttach = async (file: GDriveFile) => {
    setReadingId(file.id)
    try {
      let content: string | undefined
      if (file.mimeType?.includes('vnd.google-apps')) {
        const res = await execute('GOOGLEDRIVE_DOWNLOAD_FILE_MEDIA', {
          fileId: file.id,
          mimeType: 'text/plain',
        })
        if (res.successful) {
          content =
            typeof res.data === 'string'
              ? res.data
              : ((res.data as Record<string, unknown>)?.content as string) || undefined
        }
      } else {
        const res = await execute('GOOGLEDRIVE_DOWNLOAD_FILE_MEDIA', { fileId: file.id })
        if (res.successful) {
          content =
            typeof res.data === 'string'
              ? res.data
              : ((res.data as Record<string, unknown>)?.content as string) || undefined
        }
      }
      if (!content) {
        toast({
          title: 'Não foi possível ler o conteúdo',
          description: `O conteúdo de "${file.name}" não pôde ser lido. Ele será anexado apenas como referência.`,
        })
      }
      onAttach({ ...file, content })
      onOpenChange(false)
    } catch {
      toast({
        title: 'Falha ao ler arquivo',
        description: 'O arquivo será anexado apenas como referência, sem conteúdo.',
      })
      onAttach({ ...file })
      onOpenChange(false)
    } finally {
      setReadingId(null)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (o) loadFiles()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Wand2 className="h-5 w-5 text-violet-600" />
            AI Drive
          </DialogTitle>
          <DialogDescription className="text-xs">
            Escolha um documento de texto do seu Google Drive conectado para servir de contexto de
            escrita (estilo, tom, referências) na geração.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Google Drive
            </span>
            <ConnectorButton
              toolkit="googledrive"
              name="Google Drive"
              className="text-xs"
              onConnected={loadFiles}
            />
          </div>

          {connected === false ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              Conecte sua conta do Google Drive acima para escolher documentos do seu AI Drive.
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center py-8 text-zinc-400">
              <Loader2 className="mb-2 h-6 w-6 animate-spin" />
              <span className="text-xs">Carregando documentos...</span>
            </div>
          ) : files.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800">
              Nenhum documento de texto encontrado no seu Drive.
            </div>
          ) : (
            <ScrollArea className="max-h-60 pr-1">
              <div className="space-y-1.5">
                {files.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    disabled={readingId === file.id}
                    onClick={() => readAndAttach(file)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg border border-zinc-200 p-2.5 text-left text-xs transition hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800',
                      readingId === file.id && 'opacity-60',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {readingId === file.id ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-600" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-violet-500" />
                      )}
                      <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                        {file.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-zinc-400">
                      {readingId === file.id ? 'Lendo…' : 'Usar'}
                    </span>
                  </button>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export interface StoryBibleEntry {
  id: string
  title: string
  content: string
}

const BIBLE_STORAGE_PREFIX = 'ctlabs_labs_story_bible_'

export function loadStoryBibleEntries(): StoryBibleEntry[] {
  try {
    const raw = localStorage.getItem(BIBLE_STORAGE_PREFIX + 'entries')
    return raw ? (JSON.parse(raw) as StoryBibleEntry[]) : []
  } catch {
    return []
  }
}

function saveStoryBibleEntries(entries: StoryBibleEntry[]) {
  localStorage.setItem(BIBLE_STORAGE_PREFIX + 'entries', JSON.stringify(entries))
}

interface LabsStoryBibleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUseInPrompt: (title: string, content: string) => void
}

/**
 * Bíblia de história: caderno de personagens, mundos e regras do usuário,
 * guardado localmente e injetável no prompt como contexto de narrativa.
 */
export function LabsStoryBibleDialog({
  open,
  onOpenChange,
  onUseInPrompt,
}: LabsStoryBibleDialogProps) {
  const { toast } = useToast()
  const [entries, setEntries] = useState<StoryBibleEntry[]>([])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [loadedOnce, setLoadedOnce] = useState(false)

  if (open && !loadedOnce) {
    setLoadedOnce(true)
    setEntries(loadStoryBibleEntries())
  }

  const persist = (next: StoryBibleEntry[]) => {
    setEntries(next)
    saveStoryBibleEntries(next)
  }

  const handleAdd = () => {
    if (!title.trim() || !content.trim()) {
      toast({
        title: 'Preencha título e conteúdo',
        description: 'Ambos os campos são necessários para salvar na bíblia.',
        variant: 'destructive',
      })
      return
    }
    persist([...entries, { id: crypto.randomUUID(), title: title.trim(), content: content.trim() }])
    setTitle('')
    setContent('')
    toast({ title: 'Entrada salva na Bíblia de história' })
  }

  const handleRemove = (id: string) => {
    persist(entries.filter((e) => e.id !== id))
  }

  const handleUse = (entry: StoryBibleEntry) => {
    onUseInPrompt(entry.title, entry.content)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <BookOpenPlaceholder />
            Bíblia de história
          </DialogTitle>
          <DialogDescription className="text-xs">
            Guarde personagens, mundos e regras do seu universo narrativo e use como contexto ao
            gerar histórias. As entradas ficam salvas neste navegador.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="space-y-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Personagem — Capitã Val"
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              placeholder="Ex.: Val é uma pilota sardônica de 34 anos, teme água e fala pouco..."
              className="w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <Button
              size="sm"
              onClick={handleAdd}
              className="w-full rounded-xl bg-violet-600 font-bold text-white hover:bg-violet-700"
            >
              Salvar na bíblia
            </Button>
          </div>

          {entries.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Entradas salvas ({entries.length})
              </p>
              <ScrollArea className="max-h-48 pr-1">
                <div className="space-y-1.5">
                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-zinc-200 p-2.5 text-xs dark:border-zinc-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-zinc-800 dark:text-zinc-200">
                          {entry.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-zinc-500 dark:text-zinc-400">
                          {entry.content}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px] text-violet-600 hover:text-violet-700"
                          onClick={() => handleUse(entry)}
                        >
                          Usar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px] text-zinc-400 hover:text-red-600"
                          onClick={() => handleRemove(entry.id)}
                        >
                          Remover
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function BookOpenPlaceholder() {
  return <BookOpen className="h-5 w-5 text-violet-600" />
}
