import React, { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CRM_STATUS_LABELS, CRM_SOURCE_LABELS } from '@/services/crm'
import { CrmLead, CrmLeadStatus } from '@/types'
import { Mail, Phone, ChevronLeft, ChevronRight, GripVertical } from 'lucide-react'

interface CrmKanbanProps {
  leads: CrmLead[]
  onMoveLead: (lead: CrmLead, nextStatus: CrmLeadStatus) => Promise<void> | void
}

const STATUS_ORDER = Object.keys(CRM_STATUS_LABELS) as CrmLeadStatus[]

/**
 * Visão kanban do funil de leads. Colunas por status; cards arrastáveis
 * (HTML5 drag-and-drop) e botões de mover por coluna como alternativa
 * acessível e para toque. Ambos disparam o mesmo `onMoveLead`, que usa a
 * automação de tarefas de Datas Próximas.
 */
export function CrmKanban({ leads, onMoveLead }: CrmKanbanProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overStatus, setOverStatus] = useState<CrmLeadStatus | null>(null)

  const handleDrop = (status: CrmLeadStatus) => {
    const lead = leads.find((l) => l.id === draggingId)
    setDraggingId(null)
    setOverStatus(null)
    if (lead && lead.status !== status) onMoveLead(lead, status)
  }

  const moveByOffset = (lead: CrmLead, offset: number) => {
    const idx = STATUS_ORDER.indexOf(lead.status)
    const next = STATUS_ORDER[idx + offset]
    if (next) onMoveLead(lead, next)
  }

  return (
    <div
      className="flex gap-3 overflow-x-auto pb-3 snap-x"
      role="list"
      aria-label="Funil de leads em kanban"
    >
      {STATUS_ORDER.map((status, colIdx) => {
        const meta = CRM_STATUS_LABELS[status]
        const columnLeads = leads.filter((l) => l.status === status)
        const isOver = overStatus === status && draggingId !== null
        return (
          <section
            key={status}
            role="listitem"
            aria-label={`${meta.label}: ${columnLeads.length} leads`}
            onDragOver={(e) => {
              if (!draggingId) return
              e.preventDefault()
              if (overStatus !== status) setOverStatus(status)
            }}
            onDragLeave={() => {
              if (overStatus === status) setOverStatus(null)
            }}
            onDrop={(e) => {
              e.preventDefault()
              handleDrop(status)
            }}
            className={`snap-start shrink-0 w-64 flex flex-col rounded-xl border bg-zinc-50/60 transition ${
              isOver ? 'border-[#4d0cff] ring-2 ring-[#4d0cff]/30' : 'border-zinc-200'
            }`}
          >
            <header className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-zinc-200">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                <h3 className="text-xs font-bold text-zinc-900 truncate">{meta.label}</h3>
              </div>
              <Badge variant="outline" className="text-[10px] font-bold shrink-0">
                {columnLeads.length}
              </Badge>
            </header>

            <div className="flex-1 space-y-2 p-2 min-h-[120px]">
              {columnLeads.length === 0 && (
                <p className="text-[11px] text-zinc-400 text-center py-6">
                  Arraste um lead para cá
                </p>
              )}
              {columnLeads.map((lead) => {
                const sourceLabel = lead.source
                  ? CRM_SOURCE_LABELS[lead.source] || lead.source
                  : null
                return (
                  <article
                    key={lead.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggingId(lead.id)
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData('text/plain', lead.id)
                    }}
                    onDragEnd={() => {
                      setDraggingId(null)
                      setOverStatus(null)
                    }}
                    className={`rounded-lg border border-zinc-200 bg-white p-2.5 shadow-2xs space-y-2 ${
                      draggingId === lead.id ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-start gap-1.5">
                      <GripVertical
                        className="h-3.5 w-3.5 text-zinc-300 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-zinc-900 truncate">{lead.name}</h4>
                        {sourceLabel && (
                          <p className="text-[10px] text-zinc-500 truncate">{sourceLabel}</p>
                        )}
                      </div>
                    </div>
                    {(lead.email || lead.phone) && (
                      <div className="space-y-0.5 text-[11px] text-zinc-600">
                        {lead.email && (
                          <p className="flex items-center gap-1 truncate">
                            <Mail className="h-3 w-3 text-zinc-400 shrink-0" />
                            <span className="truncate">{lead.email}</span>
                          </p>
                        )}
                        {lead.phone && (
                          <p className="flex items-center gap-1">
                            <Phone className="h-3 w-3 text-zinc-400 shrink-0" />
                            <span>{lead.phone}</span>
                          </p>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1 pt-1 border-t border-zinc-100">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 w-9 p-0"
                        disabled={colIdx === 0}
                        onClick={() => moveByOffset(lead, -1)}
                        aria-label={`Mover ${lead.name} para a coluna anterior`}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="text-[10px] text-zinc-400">Mover</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 w-9 p-0"
                        disabled={colIdx === STATUS_ORDER.length - 1}
                        onClick={() => moveByOffset(lead, 1)}
                        aria-label={`Mover ${lead.name} para a próxima coluna`}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default CrmKanban
