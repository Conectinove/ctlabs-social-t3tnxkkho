import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Carrossel de imagens do post (novo formato — campo file posts.images).
 * Setas ‹ ›, bolinhas indicadoras e swipe no touch; imagens lazy.
 */
export default function PostImageCarousel({
  images,
  className,
}: {
  images: string[]
  className?: string
}) {
  const [index, setIndex] = useState(0)
  const touchStartX = useRef<number | null>(null)
  const total = images.length

  const goTo = (i: number) => setIndex(Math.max(0, Math.min(total - 1, i)))
  const prev = () => goTo(index - 1)
  const next = () => goTo(index + 1)

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const dx = endX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(dx) < 40) return
    if (dx < 0) next()
    else prev()
  }

  if (total === 0) return null

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-100',
        className,
      )}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      role="group"
      aria-roledescription="carrossel"
      aria-label={`Carrossel com ${total} imagens`}
    >
      <div
        className="flex transition-transform duration-300 motion-reduce:transition-none"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {images.map((src, i) => (
          <img
            key={`${src}-${i}`}
            src={src}
            alt={`Imagem ${i + 1} de ${total} da publicação`}
            loading="lazy"
            className="max-h-[340px] w-full shrink-0 object-cover sm:max-h-[560px]"
            width={800}
            height={560}
          />
        ))}
      </div>

      {total > 1 && (
        <>
          {/* Setas — só com espaço (≥sm) ou hover em telas grandes; alvos ≥40px */}
          {index > 0 && (
            <button
              type="button"
              onClick={prev}
              aria-label="Imagem anterior"
              className="absolute left-2 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white transition hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          {index < total - 1 && (
            <button
              type="button"
              onClick={next}
              aria-label="Próxima imagem"
              className="absolute right-2 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white transition hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}

          {/* Bolinhas indicadoras */}
          <div className="absolute inset-x-0 bottom-2 z-10 flex items-center justify-center gap-1.5">
            {images.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Ir para a imagem ${i + 1}`}
                aria-current={i === index}
                className={cn(
                  'h-2.5 w-2.5 rounded-full transition',
                  i === index ? 'scale-110 bg-white' : 'bg-white/50 hover:bg-white/80',
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
