// Renderer universal de embeds salvos em posts.embed (JSON string).
// Trata 3 formatos: URL nativa (YouTube/Vimeo/TikTok/Instagram/X/Spotify),
// HTML colado (sanitizado com DOMPurify) e JSON colado (estrutura segura).
// Nunca injeta HTML cru de JSON e nunca usa eval.
import { useMemo } from 'react'
import DOMPurify from 'dompurify'
import { Link2, Code2, Braces, AlertTriangle } from 'lucide-react'
import EmbedMediaPreview from '@/components/embeds/EmbedMediaPreview'

export type EmbedKind = 'url' | 'html' | 'json'

export interface PostEmbed {
  kind: EmbedKind
  /** URL de serviço suportado (kind=url) */
  url?: string
  /** HTML colado (kind=html) */
  html?: string
  /** JSON colado (kind=json) — sempre renderizado como estrutura */
  data?: unknown
}

// iframes vindos de HTML colado (ex.: oEmbed do YouTube) passam, mas SEMPRE
// recebem sandbox — defesa extra aplicada depois da sanitização de atributos.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.nodeName === 'IFRAME') {
    node.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups')
    node.setAttribute('loading', 'lazy')
    node.setAttribute('referrerPolicy', 'no-referrer-when-downgrade')
  }
})

const SUPPORTED_HOSTS: {
  host: RegExp
  build: (u: string) => { src: string; vertical?: boolean } | null
}[] = [
  {
    // YouTube: watch?v=, youtu.be/, shorts/
    host: /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)/i,
    build: (u) => {
      let id: string | null = null
      try {
        const parsed = new URL(u)
        if (parsed.hostname.includes('youtu.be')) id = parsed.pathname.slice(1)
        else if (parsed.pathname.startsWith('/shorts/')) id = parsed.pathname.split('/')[2]
        else if (parsed.pathname.startsWith('/embed/')) id = parsed.pathname.split('/')[2]
        else id = parsed.searchParams.get('v')
      } catch {
        return null
      }
      return id ? { src: `https://www.youtube.com/embed/${id}` } : null
    },
  },
  {
    // Vimeo: vimeo.com/123456789
    host: /vimeo\.com\/\d+/i,
    build: (u) => {
      const m = u.match(/vimeo\.com\/(\d+)/i)
      return m ? { src: `https://player.vimeo.com/video/${m[1]}` } : null
    },
  },
  {
    // TikTok: /video/ ou embed v2
    host: /tiktok\.com/i,
    build: (u) => {
      const m = u.match(/tiktok\.com\/(?:@[\w.-]+\/video\/(\d+)|v\/(\d+))/i)
      return m ? { src: `https://www.tiktok.com/embed/v2/${m[1] || m[2]}`, vertical: true } : null
    },
  },
  {
    // Instagram: /p/, /reel/, /tv/
    host: /instagram\.com\/(p|reel|tv)\//i,
    build: (u) => {
      const m = u.match(/instagram\.com\/(p|reel|tv)\/([\w-]+)/i)
      return m ? { src: `https://www.instagram.com/${m[1]}/${m[2]}/embed` } : null
    },
  },
  {
    // X / Twitter: /status/
    host: /(?:twitter\.com|x\.com)\/\w+\/status\//i,
    build: (u) => {
      const m = u.match(/(?:twitter\.com|x\.com)\/(\w+)\/status\/(\d+)/i)
      return m ? { src: `https://twitframe.com/show?url=${encodeURIComponent(u)}` } : null
    },
  },
  {
    // Spotify: open.spotify.com/{type}/{id}
    host: /open\.spotify\.com\//i,
    build: (u) => {
      const m = u.match(
        /open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/i,
      )
      return m
        ? {
            src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`,
            vertical: m[1] === 'track' || m[1] === 'episode',
          }
        : null
    },
  },
  {
    // SoundCloud: qualquer URL de track/set — player universal do w.soundcloud
    host: /(?:^|\.)soundcloud\.com\//i,
    build: (u) => ({
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u)}&color=%234d0cff&auto_play=false&hide_related=true&show_comments=false`,
      vertical: false,
    }),
  },
  {
    // Twitch: clips (clips.twitch.tv/SLUG ou twitch.tv/U/clip/SLUG) e canais.
    // O player exige &parent= com o hostname atual — sem ele não renderiza,
    // por isso é lido do browser aqui (nunca fabricado).
    host: /(?:clips\.twitch\.tv\/|twitch\.tv\/)/i,
    build: (u) => {
      if (typeof window === 'undefined') return null
      const parent = window.location.hostname
      const clip =
        u.match(/clips\.twitch\.tv\/([\w-]+)/i) || u.match(/twitch\.tv\/[\w]+\/clip\/([\w-]+)/i)
      if (clip) return { src: `https://clips.twitch.tv/embed?clip=${clip[1]}&parent=${parent}` }
      const channel = u.match(/twitch\.tv\/([\w]{3,})\/?$/i)
      if (channel)
        return {
          src: `https://player.twitch.tv/?channel=${encodeURIComponent(channel[1])}&parent=${parent}`,
        }
      return null
    },
  },
]

/** Detecta se uma URL pertence a um serviço suportado e devolve o iframe. */
export const buildNativeEmbed = (url: string): { src: string; vertical?: boolean } | null => {
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  for (const s of SUPPORTED_HOSTS) {
    if (s.host.test(trimmed)) {
      const built = s.build(trimmed)
      if (built) return built
    }
  }
  return null
}

/** Tenta interpretar o valor salvo em posts.embed. */
export const parsePostEmbed = (raw: unknown): PostEmbed | null => {
  if (!raw) return null
  if (typeof raw === 'object') return raw as PostEmbed
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (parsed && typeof parsed === 'object' && typeof (parsed as PostEmbed).kind === 'string') {
      return parsed as PostEmbed
    }
    // JSON válido sem envelope {kind}: trata como json colado
    return { kind: 'json', data: parsed }
  } catch {
    // Não é JSON: URL nativa ou HTML colado
    if (/^https?:\/\//i.test(trimmed) && buildNativeEmbed(trimmed)) {
      return { kind: 'url', url: trimmed }
    }
    if (/<[a-z][\s\S]*>/i.test(trimmed)) {
      return { kind: 'html', html: trimmed }
    }
    if (/^https?:\/\//i.test(trimmed)) {
      // URL de serviço não suportado — honesto
      return { kind: 'url', url: trimmed }
    }
    return null
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const JsonValue = ({ value, depth = 0 }: { value: unknown; depth?: number }) => {
  if (value === null) return <span className="text-zinc-400">null</span>
  if (typeof value === 'boolean') return <span className="text-amber-700">{String(value)}</span>
  if (typeof value === 'number') return <span className="text-sky-700">{String(value)}</span>
  if (typeof value === 'string') {
    const s = value.length > 240 ? `${value.slice(0, 240)}…` : value
    return <span className="break-all text-emerald-700">“{s}”</span>
  }
  if (Array.isArray(value)) {
    if (depth > 6) return <span className="text-zinc-400">[…]</span>
    return (
      <div className="ml-3 border-l border-zinc-200 pl-3">
        {value.slice(0, 50).map((item, i) => (
          <div key={i} className="flex gap-1.5">
            <span className="shrink-0 text-xs text-zinc-400 tabular-nums">{i}.</span>
            <JsonValue value={item} depth={depth + 1} />
          </div>
        ))}
        {value.length > 50 && (
          <span className="text-xs text-zinc-400">+{value.length - 50} itens</span>
        )}
      </div>
    )
  }
  if (isRecord(value)) {
    if (depth > 6) return <span className="text-zinc-400">{'{…}'}</span>
    return (
      <div className="ml-3 border-l border-zinc-200 pl-3">
        {Object.entries(value)
          .slice(0, 50)
          .map(([k, v]) => (
            <div key={k}>
              <span className="text-xs font-semibold text-violet-700">{k}</span>
              <span className="text-zinc-400">: </span>
              <JsonValue value={v} depth={depth + 1} />
            </div>
          ))}
      </div>
    )
  }
  return <span className="text-zinc-400">—</span>
}

const EmptyEmbed = () => (
  <div className="flex items-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-500">
    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
    <span>Embed não suportado ou vazio — nenhum conteúdo foi carregado.</span>
  </div>
)

export default function EmbedRenderer({
  embed,
  className,
}: {
  embed: unknown
  className?: string
}) {
  const parsed = useMemo(() => parsePostEmbed(embed), [embed])

  if (!parsed) return <EmptyEmbed />

  if (parsed.kind === 'url' && parsed.url) {
    const native = buildNativeEmbed(parsed.url)
    if (!native) {
      return (
        <div className={className}>
          <a
            href={parsed.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs font-semibold text-[#4d0cff] hover:underline"
          >
            <Link2 className="h-4 w-4 shrink-0" />
            <span className="break-all">
              Serviço de embed não suportado — abrir link: {parsed.url}
            </span>
          </a>
        </div>
      )
    }
    // Visual da referência: thumbnail com play + card da fonte; o player só
    // carrega depois do clique (menos peso no feed, mais privacidade).
    return (
      <EmbedMediaPreview
        embed={parsed as PostEmbed & { kind: 'url'; url: string }}
        className={className}
      />
    )
  }

  if (parsed.kind === 'html' && parsed.html) {
    const clean = DOMPurify.sanitize(parsed.html, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling', 'target'],
      FORBID_TAGS: ['style', 'form', 'script'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'style'],
    })
    if (!clean.trim()) return <EmptyEmbed />
    return (
      <div className={className}>
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-zinc-400">
          <Code2 className="h-3.5 w-3.5" /> Embed HTML (sanitizado)
        </div>
        <div
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-3 text-sm leading-6 text-zinc-800 [&_iframe]:aspect-video [&_iframe]:w-full [&_blockquote]:border-l-4 [&_blockquote]:border-violet-200 [&_blockquote]:pl-3 [&_img]:max-h-[420px] [&_img]:rounded-xl"
          // Conteúdo já sanitizado com DOMPurify acima (script/style/eventos removidos).
          dangerouslySetInnerHTML={{ __html: clean }}
        />
      </div>
    )
  }

  if (parsed.kind === 'json') {
    if (parsed.data === undefined || parsed.data === null) return <EmptyEmbed />
    return (
      <div className={className}>
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-zinc-400">
          <Braces className="h-3.5 w-3.5" /> Embed JSON (estrutura segura)
        </div>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3 font-mono text-xs text-zinc-700">
          <JsonValue value={parsed.data} />
        </div>
      </div>
    )
  }

  return <EmptyEmbed />
}
