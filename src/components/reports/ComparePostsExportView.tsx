// Versão de captura para PNG (Exportar como imagem) do comparativo de posts.
// Diferente da ComparePostsPrintView (dedicada ao @media print), esta é montada
// FORA DA TELA apenas durante a captura: largura fixa, fundo branco opaco e
// nada de ScrollArea — o html-to-image captura o nó inteiro sem cortes.
// Nota: receita vinculada é SIMULADA (mesmo aviso das telas de relatório).
import { forwardRef } from 'react'
import type { CreatorPostPerformanceItem } from '@/services/salesReports'
import { BIG_ADVANTAGE_THRESHOLD, type CompareRow } from './comparePostsMetrics'
import { cn } from '@/lib/utils'

export interface ComparePostsExportViewProps {
  postA: CreatorPostPerformanceItem
  postB: CreatorPostPerformanceItem
  rows: CompareRow[]
  periodLabel: string
  generatedAt: string
}

const GLYPHS: Record<string, string> = {
  score: '⚡',
  likes: '♥',
  comments: '💬',
  reposts: '🔁',
  bookmarks: '🔖',
  revenue: '💰',
}

function titleOf(post: CreatorPostPerformanceItem): string {
  return post.title || post.content?.slice(0, 40) || 'Publicação'
}

function dateOrDash(iso: string | null | undefined): string {
  if (!iso) return '—'
  return iso.slice(0, 10).split('-').reverse().join('/')
}

/**
 * Captura do comparativo como aparece no diálogo: dois posts lado a lado,
 * vencedores com troféu/destaque violeta, delta percentual e badge de
 * "maior score" — tudo em fundo branco, sem barras de rolagem.
 */
export const ComparePostsExportView = forwardRef<HTMLDivElement, ComparePostsExportViewProps>(
  function ComparePostsExportView({ postA, postB, rows, periodLabel, generatedAt }, ref) {
    const scoreRow = rows.find((r) => r.spec.key === 'score')
    const scoreSummary =
      scoreRow && scoreRow.bigAdvantage && scoreRow.winner && scoreRow.winner !== 'tie'
        ? `O post ${scoreRow.winner.toUpperCase()} supera o ${
            scoreRow.winner === 'a' ? 'B' : 'A'
          } em ${Math.abs(scoreRow.delta ?? 0)}% no score geral.`
        : null

    return (
      <div
        ref={ref}
        style={{
          width: 760,
          backgroundColor: '#ffffff',
          padding: 24,
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          color: '#18181b',
        }}
      >
        <h1 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 4px' }}>
          Comparativo de Posts — Ctlabs Social
        </h1>
        <p style={{ fontSize: 11, color: '#555', margin: '0 0 2px' }}>
          Post A: {titleOf(postA)} · Post B: {titleOf(postB)} · {periodLabel}
        </p>
        <p style={{ fontSize: 11, color: '#555', margin: '0 0 12px' }}>Gerado em {generatedAt}</p>

        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          {(
            [
              ['A', postA],
              ['B', postB],
            ] as const
          ).map(([side, post]) => (
            <div
              key={side}
              style={{
                flex: 1,
                border: '1px solid #d4d4d8',
                borderRadius: 8,
                padding: '10px 12px',
                backgroundColor: '#fafafa',
              }}
            >
              <p
                style={{
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: '#a1a1aa',
                  margin: 0,
                }}
              >
                Post {side}
              </p>
              <p style={{ fontSize: 13, fontWeight: 700, margin: '2px 0 0', color: '#18181b' }}>
                {titleOf(post)}
              </p>
              <p style={{ fontSize: 10, color: '#71717a', margin: 0 }}>
                Publicado em {dateOrDash(post.created)}
              </p>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map((row) => {
            const { spec, va, vb, winner, delta, bigAdvantage } = row
            const winnerSide = winner === 'a' || winner === 'b' ? winner : null
            return (
              <div
                key={spec.key}
                style={{
                  border: `1px solid ${winnerSide ? '#c4b5fd' : '#e4e4e7'}`,
                  borderRadius: 8,
                  padding: 12,
                  backgroundColor: winnerSide ? '#faf5ff' : '#ffffff',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <p style={{ fontSize: 13, fontWeight: 600, margin: 0 }}>
                    {GLYPHS[spec.key] ?? '•'} {spec.label}
                  </p>
                  {delta !== null ? (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: delta > 0 ? '#059669' : delta < 0 ? '#ef4444' : '#71717a',
                      }}
                    >
                      {delta > 0 ? '↑' : delta < 0 ? '↓' : '='} {delta > 0 ? '+' : ''}
                      {delta}% (B vs A)
                    </span>
                  ) : (
                    <span style={{ fontSize: 11, color: '#a1a1aa' }}>— sem base</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  {(['a', 'b'] as const).map((side) => {
                    const value = side === 'a' ? va : vb
                    const isWinner = winnerSide === side
                    return (
                      <div
                        key={side}
                        style={{
                          flex: 1,
                          borderRadius: 6,
                          padding: '6px 8px',
                          backgroundColor: isWinner ? '#ede9fe' : '#f4f4f5',
                        }}
                      >
                        <p
                          style={{
                            fontSize: 10,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            color: '#a1a1aa',
                            margin: 0,
                          }}
                        >
                          Post {side.toUpperCase()}
                        </p>
                        <p style={{ fontSize: 15, fontWeight: 700, margin: 0, color: '#18181b' }}>
                          {value === null ? '—' : spec.format(value)}
                          {isWinner ? ' 🏆' : ''}
                        </p>
                        {isWinner && bigAdvantage ? (
                          <span
                            style={{
                              display: 'inline-block',
                              marginTop: 4,
                              fontSize: 10,
                              fontWeight: 600,
                              borderRadius: 4,
                              padding: '1px 6px',
                              border: '1px solid #fcd34d',
                              backgroundColor: '#fef3c7',
                              color: '#92400e',
                            }}
                          >
                            grande vantagem ≥{BIG_ADVANTAGE_THRESHOLD}%
                          </span>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
                {delta !== null ? (
                  <p style={{ fontSize: 10, color: '#a1a1aa', margin: '6px 0 0' }}>
                    Vantagem do vencedor: {Math.abs(delta)}%
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>

        {scoreSummary ? (
          <div
            style={{
              marginTop: 12,
              border: '1px solid #ddd6fe',
              borderRadius: 6,
              padding: '8px 12px',
              backgroundColor: '#f5f3ff',
              fontSize: 13,
              fontWeight: 500,
              color: '#6d28d9',
            }}
          >
            {scoreSummary}
          </div>
        ) : null}

        <p style={{ fontSize: 10, color: '#a1a1aa', margin: '12px 0 0' }}>
          Receita vinculada é simulada — distribuição determinística, sem vínculo real venda↔post.
        </p>
      </div>
    )
  },
)

export default ComparePostsExportView
