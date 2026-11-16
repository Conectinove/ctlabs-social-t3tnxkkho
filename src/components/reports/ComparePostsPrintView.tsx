// Versão dedicada de impressão (Exportar PDF via window.print()) do comparativo
// de posts — segue o padrão do ScheduledPrintView / LeadRevenuePrintView: só
// aparece no @media print, com o corpo do app escondido pelo main.css.
// Nota: receita vinculada é SIMULADA (mesmo aviso das telas de relatório).
import type { CSSProperties } from 'react'
import type { CreatorPostPerformanceItem } from '@/services/salesReports'
import { buildCompareRows, type CompareRow } from './comparePostsMetrics'

const cell: CSSProperties = {
  border: '1px solid #ccc',
  padding: '4px 6px',
  textAlign: 'left',
  fontSize: 10,
}
const head: CSSProperties = { ...cell, background: '#f3f4f6', fontWeight: 700 }

function titleOf(post: CreatorPostPerformanceItem): string {
  return post.title || post.content?.slice(0, 60) || '(sem título)'
}

function dateOrDash(iso: string | null | undefined): string {
  if (!iso) return '—'
  return iso.slice(0, 10).split('-').reverse().join('/')
}

function DeltaCell({ row }: { row: CompareRow }) {
  const { delta, winner } = row
  if (delta === null) return <span style={cell}>—</span>
  const arrow = winner === 'a' ? '↓' : winner === 'b' ? '↑' : '='
  const sign = delta > 0 ? '+' : ''
  return <span style={cell}>{`${arrow} ${sign}${delta}%`}</span>
}

export interface ComparePostsPrintViewProps {
  postA: CreatorPostPerformanceItem
  postB: CreatorPostPerformanceItem
  rows: CompareRow[]
  periodLabel: string
  generatedAt: string
}

export function ComparePostsPrintView({
  postA,
  postB,
  rows,
  periodLabel,
  generatedAt,
}: ComparePostsPrintViewProps) {
  const computed = rows.length ? rows : buildCompareRows(postA, postB)
  const scoreRow = computed.find((r) => r.spec.key === 'score')
  const scoreFooter =
    scoreRow && scoreRow.winner && scoreRow.winner !== 'tie' && scoreRow.delta !== null
      ? `O post ${scoreRow.winner.toUpperCase()} supera o ${scoreRow.winner === 'a' ? 'B' : 'A'} em ${Math.abs(
          scoreRow.delta,
        )}% no score geral.`
      : null

  return (
    <div id="compare-posts-print-area" className="hidden print:block">
      <h1 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>
        Comparativo de Posts — Ctlabs Social
      </h1>
      <p style={{ fontSize: 11, color: '#555', marginBottom: 2 }}>
        Período: {periodLabel} · Gerado em {generatedAt}
      </p>
      <p style={{ fontSize: 10, color: '#b45309', marginBottom: 10 }}>
        Receita vinculada é simulada (distribuição determinística, sem vínculo real venda↔post).
      </p>

      <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 2px' }}>Post A</p>
          <p style={{ fontSize: 11, margin: 0 }}>{titleOf(postA)}</p>
          <p style={{ fontSize: 10, color: '#555', margin: 0 }}>
            Publicado em {dateOrDash(postA.created)}
          </p>
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 2px' }}>Post B</p>
          <p style={{ fontSize: 11, margin: 0 }}>{titleOf(postB)}</p>
          <p style={{ fontSize: 10, color: '#555', margin: 0 }}>
            Publicado em {dateOrDash(postB.created)}
          </p>
        </div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={head}>Métrica</th>
            <th style={head}>Post A</th>
            <th style={head}>Post B</th>
            <th style={head}>Vencedor</th>
            <th style={head}>Δ B vs A</th>
          </tr>
        </thead>
        <tbody>
          {computed.map((row) => {
            const winnerLabel =
              row.winner === 'a'
                ? 'Post A'
                : row.winner === 'b'
                  ? 'Post B'
                  : row.winner === 'tie'
                    ? 'Empate'
                    : '—'
            return (
              <tr key={row.spec.key}>
                <td style={cell}>{row.spec.label}</td>
                <td style={cell}>
                  {row.va === null ? '—' : row.spec.format(row.va)}
                  {row.winner === 'a' ? ' 🏆' : ''}
                </td>
                <td style={cell}>
                  {row.vb === null ? '—' : row.spec.format(row.vb)}
                  {row.winner === 'b' ? ' 🏆' : ''}
                </td>
                <td style={cell}>{winnerLabel}</td>
                <DeltaCell row={row} />
              </tr>
            )
          })}
        </tbody>
      </table>

      {scoreFooter ? (
        <p style={{ fontSize: 11, fontWeight: 700, marginTop: 10 }}>{scoreFooter}</p>
      ) : null}
    </div>
  )
}

export default ComparePostsPrintView
