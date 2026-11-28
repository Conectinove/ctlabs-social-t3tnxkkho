// Pré-visualização do embed estilo Club (captura de referência): thumbnail do
// vídeo com botão de play circular central e, abaixo, um card branco com o
// ícone da fonte (colorida por provedor) + título real via oEmbed. O player só
// carrega depois do clique — antes disso, a thumbnail é uma imagem do provedor.
import { useEffect, useState } from 'react'
import { Link2, Play } from 'lucide-react'
import { buildNativeEmbed, type PostEmbed } from '@/components/EmbedRenderer'
import { embedProviderMeta, embedMediaSources } from '@/components/embeds/embedProviders'

interface EmbedMediaPreviewProps {
  embed: PostEmbed & { kind: 'url'; url: string }
  className?: string
}

export default function EmbedMediaPreview({ embed, className }: EmbedMediaPreviewProps) {
  const meta = embedProviderMeta(embed.url)
  const native = buildNativeEmbed(embed.url)
  const sources = embedMediaSources(embed.url)
  const [playing, setPlaying] = useState(false)
  // A thumbnail só entra na tela se carregar de verdade (nada é fabricado).
  const [thumbOk, setThumbOk] = useState<boolean | null>(sources.thumbnail ? true : null)
  const [videoTitle, setVideoTitle] = useState<string | null>(null)

  useEffect(() => {
    if (!sources.oembed) return
    let cancelled = false
    setVideoTitle(null)
    fetch(sources.oembed)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: unknown) => {
        if (cancelled || !data || typeof data !== 'object') return
        const title = (data as { title?: unknown }).title
        if (typeof title === 'string' && title.trim()) setVideoTitle(title.trim())
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [sources.oembed])

  if (!native) return null

  const showThumb = Boolean(sources.thumbnail) && thumbOk !== false

  return (
    <div className={className}>
      <div
        className={
          native.vertical
            ? 'mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl border border-zinc-200 bg-white'
            : 'overflow-hidden rounded-2xl border border-zinc-200 bg-white'
        }
      >
        {playing ? (
          <div
            className={`relative bg-black ${native.vertical ? 'aspect-[9/16]' : 'aspect-video'}`}
          >
            <iframe
              src={native.src}
              title={videoTitle || 'Conteúdo incorporado'}
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            />
          </div>
        ) : (
          <div
            className={`relative bg-zinc-950 ${
              native.vertical ? 'aspect-[9/16] max-h-[560px]' : 'aspect-video'
            }`}
          >
            {showThumb && sources.thumbnail ? (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                className="group absolute inset-0 block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4d0cff]"
                aria-label={`Reproduzir vídeo ${videoTitle || meta.name}`}
              >
                <img
                  src={sources.thumbnail}
                  alt=""
                  width={1280}
                  height={720}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setThumbOk(false)}
                  className={`h-full w-full ${
                    native.vertical ? 'object-contain' : 'object-cover'
                  } transition group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
                />
                {/* Botão de play circular central (referência) */}
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-black/70 text-white shadow-lg backdrop-blur-[2px] transition group-hover:scale-110 group-hover:bg-black/80 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                    <Play className="h-7 w-7 fill-white pl-0.5" aria-hidden="true" />
                  </span>
                </span>
              </button>
            ) : (
              /* Sem thumbnail real: mantém o play honesto sobre fundo escuro. */
              <button
                type="button"
                onClick={() => setPlaying(true)}
                className="group absolute inset-0 block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4d0cff]"
                aria-label={`Reproduzir conteúdo ${videoTitle || meta.name}`}
              >
                <span className="absolute inset-0 bg-gradient-to-br from-zinc-800 via-zinc-900 to-black" />
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-black/70 text-white shadow-lg transition group-hover:scale-110 motion-reduce:transition-none">
                    <Play className="h-7 w-7 fill-white pl-0.5" aria-hidden="true" />
                  </span>
                </span>
              </button>
            )}
          </div>
        )}

        {/* Card da fonte abaixo da thumbnail (referência: ícone + nome + título) */}
        <div className="flex items-start gap-3 border-t border-zinc-100 px-4 py-3">
          <span
            className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full"
            style={{ backgroundColor: meta.bg, color: meta.color }}
            aria-hidden="true"
          >
            {meta.icon}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className="block text-[15px] font-bold leading-tight"
              style={{ color: meta.color }}
            >
              {meta.name}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-[15px] font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
              {videoTitle || (meta.generic ? 'Abrir conteúdo incorporado' : 'Carregando…')}
            </span>
          </span>
          {meta.generic && (
            <Link2 className="mt-1 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  )
}
