import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, FileText, Folder, Share2, RefreshCw } from 'lucide-react'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, execute } from '@/lib/skipConnectors'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface OneDriveItem {
  id: string
  name: string
  isFolder: boolean
  info?: string
}

interface LabsOneDriveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAttach: (file: { id: string; name: string; content?: string }) => void
}

const READABLE_EXTENSIONS = [
  '.txt',
  '.md',
  '.markdown',
  '.csv',
  '.json',
  '.html',
  '.htm',
  '.xml',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.one',
  '.aspx',
]

const isNameReadable = (name: string) => {
  const lower = name.toLowerCase()
  return READABLE_EXTENSIONS.some((ext) => lower.endsWith(ext)) || !lower.includes('.')
}

const normalizeName = (item: Record<string, unknown>): string => {
  const direct = item.name
  if (typeof direct === 'string' && direct.trim()) return direct.trim()
  const raw =
    (item.raw as Record<string, unknown> | undefined) ??
    (item.data as Record<string, unknown> | undefined) ??
    item
  if (typeof raw.name === 'string' && raw.name.trim()) return raw.name.trim()
  if (typeof raw.displayName === 'string' && raw.displayName.trim()) return raw.displayName.trim()
  return 'Arquivo sem nome'
}

const normalizeId = (item: Record<string, unknown>): string => {
  const raw =
    (item.raw as Record<string, unknown> | undefined) ??
    (item.data as Record<string, unknown> | undefined) ??
    item
  if (typeof raw.id === 'string' && raw.id) return raw.id
  if (typeof raw.driveId === 'string' && raw.id) return String(raw.id)
  if (typeof item.id === 'string') return item.id
  if (typeof raw.webUrl === 'string') return raw.webUrl
  return ''
}

const isFolderItem = (item: Record<string, unknown>): boolean => {
  const raw =
    (item.raw as Record<string, unknown> | undefined) ??
    (item.data as Record<string, unknown> | undefined) ??
    item
  if (typeof raw.folder === 'object' && raw.folder !== null) return true
  if (typeof item.folder === 'object' && item.folder !== null) return true
  if (typeof raw.mimeType === 'string') return raw.mimeType.includes('folder')
  return false
}

const childInfoOf = (item: Record<string, unknown>): string => {
  const raw =
    (item.raw as Record<string, unknown> | undefined) ??
    (item.data as Record<string, unknown> | undefined) ??
    item
  const folder = (raw.folder as Record<string, unknown> | undefined) ?? undefined
  const childCount = typeof folder?.childCount === 'number' ? folder.childCount : undefined
  if (typeof childCount === 'number') return `${childCount} item(ns)`
  return raw.lastModifiedDateTime ? String(raw.lastModifiedDateTime).slice(0, 10) : ''
}

/**
 * Seletor de arquivos do OneDrive/SharePoint do usuário, alimentado pelo
 * conector `one_drive` — traz documentos de texto legíveis pela IA.
 */
export function LabsOneDriveDialog({ open, onOpenChange, onAttach }: LabsOneDriveDialogProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [readingId, setReadingId] = useState<string | null>(null)
  const [items, setItems] = useState<OneDriveItem[]>([])
  const [connected, setConnected] = useState<boolean | null>(null)
  const [searchText, setSearchText] = useState('')
  const [currentFolder, setCurrentFolder] = useState<{
    id?: string
    path?: string
    name: string
  } | null>(null)
  const [breadcrumbs, setBreadcrumbs] = useState<
    Array<{ id?: string; path?: string; name: string }>
  >([])

  const loadRoot = async () => {
    setLoading(true)
    setSearchText('')
    setCurrentFolder(null)
    setBreadcrumbs([])
    try {
      const all = await listConnectors()
      const od = all.find((c) => c.toolkit === 'one_drive')
      setConnected(od?.status === 'connected')
      if (od?.status !== 'connected') {
        setItems([])
        return
      }
      const res = await execute('ONE_DRIVE_ONEDRIVE_LIST_ITEMS', { top: 40 })
      setItems(normalizeListResponse(res))
    } catch (err) {
      setConnected(false)
      setItems([])
      toast({
        title: 'Falha ao listar arquivos',
        description:
          err instanceof Error ? err.message : 'Não foi possível acessar seu OneDrive agora.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const normalizeListResponse = (res: { successful: boolean; data?: unknown; error?: string }) => {
    if (!res.successful || !res.data) {
      if (res.error) throw new Error(res.error)
      return []
    }
    const root = res.data as Record<string, unknown>
    const candidates = [
      root.value,
      root.items,
      root.results,
      (root.data as Record<string, unknown> | undefined)?.value,
      (root.data as Record<string, unknown> | undefined)?.items,
      (root.data as Record<string, unknown> | undefined)?.results,
      Array.isArray(root.data) ? root.data : undefined,
      Array.isArray(res.data) ? res.data : undefined,
    ]
    const raw = candidates.find((c) => Array.isArray(c)) as
      | Array<Record<string, unknown>>
      | undefined
    if (!raw) {
      console.warn('Resposta inesperada do OneDrive:', Object.keys(root))
      toast({
        title: 'Resposta inesperada do OneDrive',
        description: `Campos recebidos: ${Object.keys(root).join(', ') || 'nenhum'}. Tente atualizar.`,
        variant: 'destructive',
      })
      return []
    }
    return raw
      .map((item) => ({
        id: normalizeId(item),
        name: normalizeName(item),
        isFolder: isFolderItem(item),
        info: childInfoOf(item),
      }))
      .filter((item) => item.id && isNameReadable(item.name))
  }

  const openFolder = async (folder: { id?: string; path?: string; name: string }) => {
    setLoading(true)
    try {
      const args: Record<string, unknown> = { use_me_drive: true, top: 40 }
      if (folder.id) args.folder_item_id = folder.id
      else if (folder.path) args.folder_path = folder.path
      const res = await execute('ONE_DRIVE_LIST_FOLDER_CHILDREN', args)
      setItems(normalizeListResponse(res))
      setBreadcrumbs((prev) => [...prev, currentFolder ?? { name: 'OneDrive' }])
      setCurrentFolder(folder)
    } catch (err) {
      toast({
        title: 'Falha ao abrir a pasta',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const goToBreadcrumb = (index: number) => {
    if (index < 0) {
      loadRoot()
      return
    }
    const target = breadcrumbs[index]
    setBreadcrumbs((prev) => prev.slice(0, index))
    setCurrentFolder(target)
    openFolderSilent(target)
  }

  const openFolderSilent = async (folder: { id?: string; path?: string; name: string }) => {
    setLoading(true)
    try {
      const args: Record<string, unknown> = { use_me_drive: true, top: 40 }
      if (folder.id) args.folder_item_id = folder.id
      else if (folder.path) args.folder_path = folder.path
      const res = await execute('ONE_DRIVE_LIST_FOLDER_CHILDREN', args)
      setItems(normalizeListResponse(res))
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const runSearch = async () => {
    if (!searchText.trim()) {
      loadRoot()
      return
    }
    setLoading(true)
    try {
      const res = await execute('ONE_DRIVE_SEARCH_DRIVE_ITEMS', {
        query: searchText.trim(),
        size: 40,
      })
      setItems(normalizeListResponse(res))
      setCurrentFolder(null)
      setBreadcrumbs([])
    } catch (err) {
      toast({
        title: 'Falha na busca',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const readAndAttach = async (file: OneDriveItem) => {
    setReadingId(file.id)
    try {
      const res = await execute('ONE_DRIVE_DOWNLOAD_ITEM_AS_FORMAT', {
        item_id: file.id,
        file_name: file.name,
        format: 'html',
      })
      let content: string | undefined
      if (res.successful && res.data) {
        const data = res.data as Record<string, unknown>
        const raw =
          (data.raw as Record<string, unknown> | undefined) ??
          (data.content as Record<string, unknown> | undefined) ??
          data
        if (typeof raw.content === 'string') content = raw.content
        else if (typeof raw.text === 'string') content = raw.text
        else if (typeof data.content === 'string') content = data.content
        else if (typeof res.data === 'string') content = res.data
      } else if (res.error) {
        throw new Error(res.error)
      }
      if (!content?.trim()) {
        toast({
          title: 'Conteúdo não pôde ser lido',
          description: `"${file.name}" será anexado apenas como referência, sem conteúdo.`,
        })
      }
      onAttach({ id: file.id, name: file.name, content })
      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Falha ao ler arquivo',
        description:
          err instanceof Error
            ? err.message
            : 'O arquivo será anexado apenas como referência, sem conteúdo.',
      })
      onAttach({ id: file.id, name: file.name })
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
        if (o) loadRoot()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Share2 className="h-5 w-5 text-teal-600" />
            OneDrive / SharePoint
          </DialogTitle>
          <DialogDescription className="text-xs">
            Escolha um documento do seu OneDrive ou SharePoint conectado para servir de contexto na
            geração.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              OneDrive / SharePoint
            </span>
            <ConnectorButton
              toolkit="one_drive"
              name="OneDrive"
              className="text-xs"
              onConnected={loadRoot}
            />
          </div>

          {connected === false ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              Conecte sua conta Microsoft acima para escolher documentos do seu OneDrive ou
              SharePoint.
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Buscar no OneDrive…"
                  className="h-8 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      runSearch()
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={runSearch}
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>

              {(breadcrumbs.length > 0 || currentFolder) && (
                <div className="flex flex-wrap items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <button
                    type="button"
                    className="font-semibold text-teal-600 hover:underline"
                    onClick={() => goToBreadcrumb(-1)}
                  >
                    OneDrive
                  </button>
                  {breadcrumbs.map((b, i) => (
                    <span key={`${b.name}-${i}`} className="flex items-center gap-1">
                      <span>/</span>
                      <button
                        type="button"
                        className="font-semibold text-teal-600 hover:underline"
                        onClick={() => goToBreadcrumb(i)}
                      >
                        {b.name}
                      </button>
                    </span>
                  ))}
                  {currentFolder && (
                    <span className="flex items-center gap-1">
                      <span>/</span>
                      <span className="font-bold text-zinc-700 dark:text-zinc-200">
                        {currentFolder.name}
                      </span>
                    </span>
                  )}
                </div>
              )}

              {loading ? (
                <div className="flex flex-col items-center py-8 text-zinc-400">
                  <Loader2 className="mb-2 h-6 w-6 animate-spin" />
                  <span className="text-xs">Carregando arquivos...</span>
                </div>
              ) : items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800">
                  Nenhum documento de texto encontrado aqui.
                </div>
              ) : (
                <ScrollArea className="max-h-60 pr-1">
                  <div className="space-y-1.5">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={readingId === item.id}
                        onClick={() =>
                          item.isFolder
                            ? openFolder({ id: item.id, name: item.name })
                            : readAndAttach(item)
                        }
                        className={cn(
                          'flex w-full items-center justify-between rounded-lg border border-zinc-200 p-2.5 text-left text-xs transition hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800',
                          readingId === item.id && 'opacity-60',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {item.isFolder ? (
                            <Folder className="h-4 w-4 shrink-0 text-teal-500" />
                          ) : readingId === item.id ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-600" />
                          ) : (
                            <FileText className="h-4 w-4 shrink-0 text-teal-500" />
                          )}
                          <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                            {item.name}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] text-zinc-400">
                          {item.isFolder
                            ? item.info || 'Abrir'
                            : readingId === item.id
                              ? 'Lendo…'
                              : 'Usar'}
                        </span>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
