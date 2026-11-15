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
import { Label } from '@/components/ui/label'
import { Loader2, Globe, AlertTriangle } from 'lucide-react'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import { listConnectors, execute } from '@/lib/skipConnectors'
import { useToast } from '@/hooks/use-toast'

interface LabsFirecrawlDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAttach: (page: { id: string; name: string; content: string }) => void
}

type Phase = 'form' | 'loading' | 'error' | 'done'

/** Injeta uma URL publicamente acessível e traz seu conteúdo em markdown via Firecrawl. */
export function LabsFirecrawlDialog({ open, onOpenChange, onAttach }: LabsFirecrawlDialogProps) {
  const { toast } = useToast()
  const [url, setUrl] = useState('')
  const [phase, setPhase] = useState<Phase>('form')
  const [errorMsg, setErrorMsg] = useState('')
  const [firecrawlConnected, setFirecrawlConnected] = useState<boolean | null>(null)
  const [resultPreview, setResultPreview] = useState('')

  const checkConnection = async () => {
    try {
      const all = await listConnectors()
      setFirecrawlConnected(all.find((c) => c.toolkit === 'firecrawl')?.status === 'connected')
    } catch {
      setFirecrawlConnected(false)
    }
  }

  const scrape = async () => {
    const trimmed = url.trim()
    if (!trimmed) return
    const target = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    setPhase('loading')
    setErrorMsg('')
    try {
      const res = await execute('FIRECRAWL_SCRAPE', {
        url: target,
        formats: ['markdown'],
        onlyMainContent: true,
      })
      if (!res.successful) {
        throw new Error(res.error || 'A captura falhou. Verifique a URL e tente novamente.')
      }
      const data = (res.data ?? {}) as Record<string, unknown>
      const doc = (data.data ?? data.raw ?? data) as Record<string, unknown>
      const md =
        (typeof doc.markdown === 'string' && doc.markdown) ||
        (typeof doc.content === 'string' && doc.content) ||
        (typeof doc.text === 'string' && doc.text) ||
        (typeof data.markdown === 'string' && data.markdown) ||
        ''
      if (!md.trim()) {
        throw new Error('A página foi acessada, mas não retornou conteúdo legível.')
      }
      const meta = (doc.metadata ?? {}) as Record<string, unknown>
      const pageTitle =
        (typeof meta.title === 'string' && meta.title) ||
        (typeof doc.title === 'string' && doc.title) ||
        target
      setResultPreview(md.slice(0, 300))
      onAttach({ id: target, name: pageTitle, content: md })
      setPhase('done')
      toast({
        title: 'Página capturada!',
        description: `"${pageTitle}" foi anexada ao prompt como contexto.`,
      })
      setTimeout(() => onOpenChange(false), 700)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado na captura.')
      setPhase('error')
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (o) {
          setPhase('form')
          setErrorMsg('')
          checkConnection()
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Globe className="h-5 w-5 text-indigo-600" />
            Capturar elemento web
          </DialogTitle>
          <DialogDescription className="text-xs">
            Cole a URL de uma página pública: o conteúdo é capturado em markdown e anexado ao prompt
            como contexto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          {firecrawlConnected === false && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  A captura usa o Firecrawl. Conecte sua conta abaixo para habilitar a captura —
                  nada é simulado.
                </p>
              </div>
              <ConnectorButton
                toolkit="firecrawl"
                name="Firecrawl"
                className="text-xs"
                onConnected={() => setFirecrawlConnected(true)}
              />
            </div>
          )}

          {phase !== 'done' && (
            <div className="space-y-1.5">
              <Label htmlFor="firecrawl-url" className="text-xs font-bold">
                URL da página
              </Label>
              <div className="flex gap-2">
                <Input
                  id="firecrawl-url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://exemplo.com/pagina"
                  className="h-9 text-xs"
                  disabled={phase === 'loading'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      scrape()
                    }
                  }}
                />
                <Button
                  size="sm"
                  className="h-9 gap-1 text-xs"
                  onClick={scrape}
                  disabled={phase === 'loading' || !url.trim() || firecrawlConnected === false}
                >
                  {phase === 'loading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Globe className="h-3.5 w-3.5" />
                  )}
                  {phase === 'loading' ? 'Capturando…' : 'Capturar'}
                </Button>
              </div>
              {phase === 'error' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  <p className="font-semibold">{errorMsg}</p>
                  <p className="mt-1 text-[11px] opacity-80">
                    Verifique se a URL é pública e tente novamente.
                  </p>
                </div>
              )}
            </div>
          )}

          {phase === 'done' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Página capturada e anexada ao prompt.
              </p>
              {resultPreview && (
                <p className="mt-1 max-h-24 overflow-hidden text-[11px] leading-relaxed text-emerald-700 dark:text-emerald-400">
                  {resultPreview}…
                </p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
