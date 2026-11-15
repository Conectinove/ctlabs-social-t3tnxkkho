import { Post } from '@/types'

const WEEKDAY_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const DAY_MS = 24 * 60 * 60 * 1000

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface ScheduledPrintViewProps {
  posts: Post[]
  upcoming: Post[]
  overdue: Post[]
  next7Days: number
  view: 'lista' | 'calendario'
}

/**
 * Versão dedicada de impressão (Exportar PDF via window.print()) da aba
 * Agendamentos: título, período e tabela/grade — só aparece no @media print.
 */
export function ScheduledPrintView({
  posts,
  upcoming,
  overdue,
  next7Days,
  view,
}: ScheduledPrintViewProps) {
  const now = new Date()
  const periodLabel = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`

  const printRows = [...upcoming, ...overdue]

  return (
    <div id="scheduled-print-area" className="hidden print:block">
      <h1 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>
        Relatório de Agendamentos — Ctlabs Social
      </h1>
      <p style={{ fontSize: 11, color: '#555', marginBottom: 12 }}>
        Gerado em {periodLabel} · Total: {posts.length} · Próximos 7 dias: {next7Days} · Vencidos:{' '}
        {overdue.length}
      </p>

      {view === 'lista' ? (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr>
              {['Tipo', 'Título', 'Data agendada', 'Situação'].map((h) => (
                <th
                  key={h}
                  style={{
                    border: '1px solid #ccc',
                    padding: '4px 6px',
                    textAlign: 'left',
                    background: '#f3f4f6',
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {printRows.map((p) => {
              const t = new Date(p.scheduled_at!).getTime()
              return (
                <tr key={p.id}>
                  <td style={{ border: '1px solid #ccc', padding: '4px 6px' }}>
                    {p.type || 'post'}
                  </td>
                  <td style={{ border: '1px solid #ccc', padding: '4px 6px' }}>
                    {p.title || p.content?.slice(0, 60) || '(sem título)'}
                  </td>
                  <td style={{ border: '1px solid #ccc', padding: '4px 6px' }}>
                    {formatDateTime(p.scheduled_at!)}
                  </td>
                  <td style={{ border: '1px solid #ccc', padding: '4px 6px' }}>
                    {t <= Date.now() ? 'Vencido' : 'Futuro'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : (
        <div>
          {(() => {
            // Grade de calendário por dia: agrupa posts agendados por data.
            const byDay = new Map<string, Post[]>()
            for (const p of scheduledSorted(posts)) {
              const key = new Date(p.scheduled_at!).toLocaleDateString('pt-BR')
              if (!byDay.has(key)) byDay.set(key, [])
              byDay.get(key)!.push(p)
            }
            return Array.from(byDay.entries()).map(([day, dayPosts]) => (
              <div key={day} style={{ marginBottom: 8, pageBreakInside: 'avoid' }}>
                <p style={{ fontWeight: 700, fontSize: 12, margin: '8px 0 2px' }}>
                  {WEEKDAY_FULL[new Date(dayPosts[0].scheduled_at!).getDay()]} · {day}
                </p>
                {dayPosts.map((p) => (
                  <p key={p.id} style={{ fontSize: 11, margin: '2px 0 0 12px' }}>
                    {new Date(p.scheduled_at!).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    — {p.title || p.content?.slice(0, 60) || '(sem título)'}
                  </p>
                ))}
              </div>
            ))
          })()}
        </div>
      )}
    </div>
  )
}

function scheduledSorted(posts: Post[]): Post[] {
  return [...posts].sort(
    (a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime(),
  )
}

export default ScheduledPrintView
