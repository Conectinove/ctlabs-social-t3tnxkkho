/**
 * Versão dedicada de impressão (Exportar PDF via window.print()) da aba
 * Receita por Lead — segue o padrão do ScheduledPrintView: só aparece no
 * @media print, com o corpo do app escondido pelo main.css.
 */
import type { CSSProperties } from 'react'
import { LeadRevenueRow, LeadRevenueSummary, LeadSourceRevenueRow } from '@/services/leadRevenue'

const statusLabelOf = (status: string): string => {
  const map: Record<string, string> = {
    novo: 'Novo Lead',
    contato_feito: 'Contato Feito',
    qualificado: 'Qualificado',
    proposta: 'Proposta em Elaboração',
    proposta_enviada: 'Proposta Enviada',
    negociacao: 'Negociação',
    ganho: 'Ganho (Fechado)',
    perdido: 'Perdido',
  }
  return map[status] || status || '—'
}

const BRL = (cents: number | null): string =>
  cents === null
    ? '—'
    : 'R$ ' +
      (cents / 100)
        .toFixed(2)
        .replace('.', ',')
        .replace(/\B(?=(\d{3})+(?!\d))/g, '.')

const cell: CSSProperties = {
  border: '1px solid #ccc',
  padding: '4px 6px',
  textAlign: 'left',
  fontSize: 10,
}
const head: CSSProperties = { ...cell, background: '#f3f4f6', fontWeight: 700 }

function moneyOrDash(cents: number | null): string {
  return cents === null ? '—' : 'R$ ' + (cents / 100).toFixed(2).replace('.', ',')
}

function dateOrDash(iso: string | null): string {
  if (!iso) return '—'
  return iso.slice(0, 10).split('-').reverse().join('/')
}

function ComparisonLine({ summary }: { summary: LeadRevenueSummary }) {
  const { current, previous } = summary.periodComparison
  if (!previous) {
    return (
      <p style={{ fontSize: 10, color: '#555', margin: '2px 0 10px' }}>
        Últimos 30 dias: {moneyOrDash(current.revenueCents)} · 30 anteriores: — sem base
      </p>
    )
  }
  const pct =
    previous.revenueCents > 0
      ? Math.round(((current.revenueCents - previous.revenueCents) / previous.revenueCents) * 100)
      : null
  return (
    <p style={{ fontSize: 10, color: '#555', margin: '2px 0 10px' }}>
      Últimos 30 dias: {moneyOrDash(current.revenueCents)} · 30 anteriores:{' '}
      {moneyOrDash(previous.revenueCents)}
      {pct !== null ? ` · variação: ${pct > 0 ? '▲' : pct < 0 ? '▼' : '→'} ${Math.abs(pct)}%` : ''}
    </p>
  )
}

function SourceFunnelTable({ rows }: { rows: LeadSourceRevenueRow[] }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
      <thead>
        <tr>
          <th style={head}>Origem</th>
          <th style={head}>Leads</th>
          <th style={head}>Convertidos</th>
          <th style={head}>Receita (R$ simulado)</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.source}>
            <td style={cell}>{r.label}</td>
            <td style={cell}>{r.leadsCount}</td>
            <td style={cell}>{r.convertedCount}</td>
            <td style={cell}>{r.revenueCents === null ? '—' : BRL(r.revenueCents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function LeadsTable({ rows }: { rows: LeadRevenueRow[] }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          <th style={head}>Lead</th>
          <th style={head}>E-mail</th>
          <th style={head}>Status</th>
          <th style={head}>Origem</th>
          <th style={head}>Receita (R$ simulado)</th>
          <th style={head}>Conversão</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.leadId}>
            <td style={cell}>{row.name}</td>
            <td style={cell}>{row.email}</td>
            <td style={cell}>{statusLabelOf(row.status)}</td>
            <td style={cell}>{row.source}</td>
            <td style={cell}>{row.revenueCents === null ? '—' : BRL(row.revenueCents)}</td>
            <td style={cell}>{dateOrDash(row.conversionDate)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function LeadRevenuePrintView({ summary }: { summary: LeadRevenueSummary }) {
  const now = new Date()
  const generatedAt = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`

  return (
    <div id="lead-revenue-print-area" className="hidden print:block">
      <h1 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>
        Relatório de Receita por Lead — Ctlabs Social
      </h1>
      <p style={{ fontSize: 11, color: '#555', marginBottom: 2 }}>
        Gerado em {generatedAt} · {summary.rows.length} leads ·{' '}
        <span style={{ color: '#b45309', fontWeight: 700 }}>Receita simulada</span> — distribuição
        determinística entre leads convertidos, sem vínculo real venda↔lead.
      </p>
      <ComparisonLine summary={summary} />

      <h2 style={{ fontSize: 13, fontWeight: 700, margin: '10px 0 4px' }}>
        Funil de receita por origem
      </h2>
      <SourceFunnelTable rows={summary.revenueBySource} />

      <h2 style={{ fontSize: 13, fontWeight: 700, margin: '10px 0 4px' }}>
        Todos os leads ({summary.rows.length})
      </h2>
      <LeadsTable rows={summary.rows} />

      <p style={{ fontSize: 10, color: '#555', marginTop: 10 }}>
        Total receita (R$ simulado): {BRL(summary.totalRevenueCents)} · Leads com receita:{' '}
        {summary.leadsWithRevenue} · Sem receita atribuída: {summary.leadsWithoutRevenue}
      </p>
    </div>
  )
}

export default LeadRevenuePrintView
