/**
 * Mini-gráfico SVG de evolução das gerações de criativos — mesmo padrão
 * (SVG puro, sem biblioteca) do gráfico do dashboard de vendas.
 * Barras por período + linha de taxa de uso. Valores exibidos são do próprio
 * histórico do usuário (dados reais persistidos), nada simulado.
 */
interface TimelinePoint {
  label: string
  batches: number
  variations: number
  used: number
}

export function CreativeEvolutionChart({ timeline }: { timeline: TimelinePoint[] }) {
  if (timeline.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
        Gere criativos para ver a evolução por semana aqui.
      </p>
    )
  }

  const width = 560
  const height = 160
  const padX = 28
  const padTop = 14
  const padBottom = 26
  const innerW = width - padX * 2
  const innerH = height - padTop - padBottom

  const maxVariations = Math.max(...timeline.map((p) => p.variations), 1)
  const barW = Math.max(10, Math.min(36, innerW / timeline.length - 8))
  const step = innerW / timeline.length

  const points = timeline.map((p, i) => {
    const x = padX + step * i + step / 2
    const rate = p.variations > 0 ? p.used / p.variations : 0
    const y = padTop + innerH - rate * innerH
    return { x, y, rate }
  })

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Evolução semanal das gerações de criativos"
        className="min-w-[420px] w-full"
      >
        {/* grade horizontal */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + innerH - t * innerH
          return (
            <g key={t}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.08}
                strokeDasharray="3 4"
              />
              <text x={2} y={y + 3} fontSize="8" fill="currentColor" fillOpacity={0.45}>
                {Math.round(t * 100)}%
              </text>
            </g>
          )
        })}
        {/* barras: criativos gerados por período */}
        {timeline.map((p, i) => {
          const h = (p.variations / maxVariations) * innerH
          const x = padX + step * i + (step - barW) / 2
          const y = padTop + innerH - h
          return (
            <g key={p.label + i}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(h, 1)}
                rx={3}
                className="fill-[#4d0cff] fill-opacity-75"
              >
                <title>{`${p.label}: ${p.variations} criativos em ${p.batches} lote(s)`}</title>
              </rect>
              <text
                x={x + barW / 2}
                y={y - 3}
                textAnchor="middle"
                fontSize="8"
                fill="currentColor"
                fillOpacity={0.65}
              >
                {p.variations}
              </text>
              <text
                x={padX + step * i + step / 2}
                y={height - 8}
                textAnchor="middle"
                fontSize="9"
                fill="currentColor"
                fillOpacity={0.55}
              >
                {p.label}
              </text>
            </g>
          )
        })}
        {/* linha: taxa de uso */}
        <path d={linePath} fill="none" stroke="#f59e0b" strokeWidth={2} strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={2.5} fill="#f59e0b">
            <title>{`${timeline[i].label}: ${Math.round(p.rate * 100)}% de uso`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-1 flex items-center gap-4 text-[10px] text-zinc-500 dark:text-zinc-400">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-3 rounded-sm bg-[#4d0cff]/75" /> criativos gerados
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 rounded bg-amber-500" /> taxa de uso
        </span>
        <span>(por semana, até as 8 últimas)</span>
      </div>
    </div>
  )
}
