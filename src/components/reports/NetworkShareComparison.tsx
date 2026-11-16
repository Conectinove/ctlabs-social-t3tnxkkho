import { ShareChannelCount } from '@/services/engagementTracking'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Share2, Linkedin, Send, Facebook, Link2 } from 'lucide-react'
import { ReactNode } from 'react'

/**
 * Frente 4: comparativo de engajamento POR REDE de publicação, a partir dos
 * compartilhamentos reais registrados (coleção share_event, via conector).
 * Só redes que o portal de fato integra: LinkedIn, Telegram, Facebook.
 * Sem registros para uma rede, mostra "—" (nada inventado).
 */

const NETWORK_META: Record<
  string,
  { label: string; icon: ReactNode; match: (channel: string) => boolean }
> = {
  linkedin: {
    label: 'LinkedIn',
    icon: <Linkedin className="h-4 w-4 text-sky-700" aria-hidden />,
    match: (c) => c.toLowerCase().includes('linkedin'),
  },
  telegram: {
    label: 'Telegram',
    icon: <Send className="h-4 w-4 text-sky-500" aria-hidden />,
    match: (c) => c.toLowerCase().includes('telegram'),
  },
  facebook: {
    label: 'Facebook',
    icon: <Facebook className="h-4 w-4 text-blue-600" aria-hidden />,
    match: (c) => c.toLowerCase().includes('facebook') || c.toLowerCase() === 'fb',
  },
}

const NETWORK_ORDER = ['linkedin', 'telegram', 'facebook'] as const

export function NetworkShareComparison({
  counts,
  loading,
}: {
  counts: ShareChannelCount[]
  loading?: boolean
}) {
  const total = counts.reduce((acc, c) => acc + c.count, 0)
  const byNetwork = NETWORK_ORDER.map((key) => {
    const meta = NETWORK_META[key]
    const found = counts.find((c) => meta.match(c.channel))
    return {
      key,
      ...meta,
      count: found?.count ?? 0,
    }
  })
  const knownTotal = byNetwork.reduce((acc, n) => acc + n.count, 0)
  const other = Math.max(0, total - knownTotal)

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Share2 className="h-4 w-4 text-primary" aria-hidden />
          Engajamento por rede de publicação
        </CardTitle>
        <CardDescription className="text-xs">
          Compartilhamentos reais registrados via conta conectada (LinkedIn, Telegram e Facebook —
          as redes integradas no Ctlabs).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="py-4 text-center text-xs text-muted-foreground animate-pulse">
            Carregando compartilhamentos...
          </p>
        ) : total === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Nenhum compartilhamento registrado ainda. Publique via conta conectada para ver o
            comparativo por rede aqui.
          </p>
        ) : (
          <div className="space-y-3">
            {byNetwork.map((n) => (
              <div key={n.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium">
                    {n.icon}
                    {n.label}
                  </span>
                  <span className="text-muted-foreground">
                    {n.count > 0 ? n.count : '—'}
                    {n.count > 0 && total > 0 && (
                      <span className="ml-1 text-[10px]">
                        ({Math.round((n.count / total) * 100)}%)
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4d0cff] transition-all"
                    style={{ width: `${total > 0 ? (n.count / total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
            {other > 0 && (
              <div className="flex items-center justify-between border-t border-border/60 pt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" aria-hidden />
                  Outros canais
                </span>
                <span>{other}</span>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default NetworkShareComparison
