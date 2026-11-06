import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Player de áudio compacto: botão play/pause + barras de "waveform" que
 * acompanham o progresso (barras geradas de forma determinística pela duração).
 */
export function AudioPlayer({
  src,
  className,
  title,
}: {
  src: string
  className?: string
  title?: string
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)

  const BARS = 36
  const bars = Array.from({ length: BARS }, (_, i) => {
    const t = Math.sin(i * 1.7) * 0.5 + 0.5
    return 0.35 + t * 0.65
  })

  useEffect(() => {
    setPlaying(false)
    setProgress(0)
  }, [src])

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      audio.play().catch(() => {})
    }
  }

  const fmt = (seconds: number) => {
    const s = Math.max(0, Math.floor(seconds))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  }

  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-1.5',
        className,
      )}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setProgress(0)
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (el.duration && Number.isFinite(el.duration)) {
            setDuration(el.duration)
            setProgress(el.currentTime / el.duration)
          }
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          if (Number.isFinite(d)) setDuration(d)
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pausar áudio' : 'Tocar áudio'}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#4d0cff] text-white transition hover:bg-[#3d00dc]"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
      </button>
      <div className="flex h-8 min-w-0 flex-1 items-center gap-[2px]">
        {bars.map((h, i) => (
          <span
            key={i}
            style={{ height: `${Math.round(h * 100)}%` }}
            className={cn(
              'w-full max-w-[4px] flex-1 rounded-full transition-colors',
              i / BARS <= progress ? 'bg-[#4d0cff]' : 'bg-zinc-300',
            )}
          />
        ))}
      </div>
      <span className="shrink-0 text-[10px] font-bold tabular-nums text-zinc-500">
        {fmt(duration)}
      </span>
    </div>
  )
}

export default AudioPlayer
