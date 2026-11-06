import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { CrmTask, CrmLead } from '@/types'
import {
  completeCrmTask,
  deleteCrmTask,
  createManualTask,
  formatRelativeDueDate,
  CRM_TASK_TYPE_LABELS,
  updateTaskStatus,
} from '@/services/crm'
import {
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Mail,
  User,
  AlertTriangle,
  CalendarCheck,
} from 'lucide-react'

interface CrmTasksUpcomingProps {
  tasks: CrmTask[]
  leads: CrmLead[]
  onTaskUpdated: () => void
  onSendEmailToLead?: (lead: CrmLead) => void
}

export function CrmTasksUpcoming({
  tasks,
  leads,
  onTaskUpdated,
  onSendEmailToLead,
}: CrmTasksUpcomingProps) {
  const { toast } = useToast()
  const [filterPending, setFilterPending] = useState<boolean>(true)
  const [newTaskOpen, setNewTaskOpen] = useState<boolean>(false)
  const [taskTitle, setTaskTitle] = useState<string>('')
  const [taskDueDate, setTaskDueDate] = useState<string>('')
  const [taskLeadId, setTaskLeadId] = useState<string>('')
  const [taskDescription, setTaskDescription] = useState<string>('')
  const [savingTask, setSavingTask] = useState<boolean>(false)

  // Filtro
  const displayedTasks = tasks.filter((t) => (filterPending ? t.status === 'pendente' : true))
  const pendingCount = tasks.filter((t) => t.status === 'pendente').length

  const handleToggleComplete = async (taskId: string, isCompleted: boolean) => {
    try {
      if (isCompleted) {
        await updateTaskStatus(taskId, 'pendente')
        toast({
          title: 'Tarefa reaberta',
          description: 'Retornada para a lista de tarefas pendentes.',
        })
      } else {
        await completeCrmTask(taskId)
        toast({
          title: 'Tarefa concluída!',
          description: 'Marcada como resolvida nas tarefas do funil.',
        })
      }
      onTaskUpdated()
    } catch {
      toast({
        title: 'Erro ao atualizar tarefa',
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async (taskId: string) => {
    try {
      await deleteCrmTask(taskId)
      toast({
        title: 'Tarefa removida',
      })
      onTaskUpdated()
    } catch {
      toast({
        title: 'Erro ao remover',
        variant: 'destructive',
      })
    }
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim()) return

    setSavingTask(true)
    try {
      const defaultDate = taskDueDate
        ? new Date(taskDueDate).toISOString()
        : new Date(Date.now() + 86400000).toISOString()

      await createManualTask({
        title: taskTitle.trim(),
        lead: taskLeadId || undefined,
        due_date: defaultDate,
        description: taskDescription.trim() || undefined,
      })

      toast({
        title: 'Tarefa adicionada em Datas Próximas',
        description: 'Lembrete registrado com sucesso.',
      })

      setNewTaskOpen(false)
      setTaskTitle('')
      setTaskDueDate('')
      setTaskLeadId('')
      setTaskDescription('')
      onTaskUpdated()
    } catch (err: any) {
      toast({
        title: 'Erro ao criar tarefa',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setSavingTask(false)
    }
  }

  return (
    <Card className="border-zinc-200 shadow-2xs">
      <CardHeader className="pb-3 border-b border-zinc-100 flex flex-row items-center justify-between">
        <div className="space-y-0.5">
          <CardTitle className="text-sm font-black text-zinc-900 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#4d0cff]" />
            <span>Datas Próximas & Automação de Tarefas</span>
            {pendingCount > 0 && (
              <Badge className="bg-[#4d0cff] text-white text-[10px] font-bold">
                {pendingCount} pendente{pendingCount > 1 ? 's' : ''}
              </Badge>
            )}
          </CardTitle>
          <p className="text-xs text-zinc-500">
            Geradas automaticamente a cada mudança de etapa no funil de leads
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFilterPending(!filterPending)}
            className="text-xs text-zinc-600 h-8"
          >
            {filterPending ? 'Mostrar todas' : 'Apenas pendentes'}
          </Button>

          <Button
            size="sm"
            onClick={() => setNewTaskOpen(true)}
            className="h-8 bg-[#4d0cff] hover:bg-[#3d00e0] text-white text-xs font-bold gap-1.5"
            aria-label="Nova tarefa manual"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nova Tarefa</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-3">
        {displayedTasks.length === 0 ? (
          <div className="py-8 text-center text-zinc-400 space-y-2">
            <CalendarCheck className="h-8 w-8 mx-auto text-zinc-300" />
            <p className="text-xs font-medium">Nenhuma tarefa agendada neste momento.</p>
            <p className="text-[11px] text-zinc-400 max-w-sm mx-auto">
              Ao cadastrar leads ou mover o status de uma etapa, tarefas automáticas serão
              programadas aqui!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {displayedTasks.map((task) => {
              const relText = formatRelativeDueDate(task.due_date)
              const isCompleted = task.status === 'concluida'
              const lead = task.expand?.lead || leads.find((l) => l.id === task.lead)
              const typeMeta = (task.trigger_status &&
                CRM_TASK_TYPE_LABELS[task.trigger_status]) || {
                label: 'Acompanhamento',
                icon: 'Clock',
              }

              return (
                <div
                  key={task.id}
                  className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    isCompleted ? 'opacity-60 bg-zinc-50/50 px-2 rounded-lg' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => handleToggleComplete(task.id, isCompleted)}
                      className="mt-0.5 text-zinc-400 hover:text-emerald-600 focus:outline-hidden"
                      aria-label={isCompleted ? 'Reabrir tarefa' : 'Concluir tarefa'}
                    >
                      <CheckCircle2
                        className={`h-5 w-5 ${
                          isCompleted
                            ? 'text-emerald-600 fill-emerald-100'
                            : 'text-zinc-300 hover:text-emerald-500'
                        }`}
                      />
                    </button>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            isCompleted ? 'line-through text-zinc-500' : 'text-zinc-900'
                          }`}
                        >
                          {task.title}
                        </span>
                        <Badge variant="outline" className="text-[10px] py-0 border-zinc-200">
                          {typeMeta.label}
                        </Badge>
                      </div>

                      {lead && (
                        <div className="flex items-center gap-1.5 text-xs text-zinc-600 font-medium">
                          <User className="h-3.5 w-3.5 text-zinc-400" />
                          <span>Lead: {lead.name}</span>
                          {lead.email && <span className="text-zinc-400">({lead.email})</span>}
                        </div>
                      )}

                      {task.description && (
                        <p className="text-xs text-zinc-500 line-clamp-1">{task.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-8 sm:pl-0">
                    <div className="text-right">
                      <div
                        className={`text-xs font-bold flex items-center gap-1 ${
                          relText.includes('Atrasada') && !isCompleted
                            ? 'text-rose-600'
                            : relText.includes('hoje') && !isCompleted
                              ? 'text-amber-600'
                              : 'text-zinc-500'
                        }`}
                      >
                        {relText.includes('Atrasada') && !isCompleted && (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        <Clock className="h-3.5 w-3.5" />
                        <span>{relText}</span>
                      </div>
                      <span className="text-[10px] text-zinc-400">
                        {new Date(task.due_date).toLocaleDateString('pt-BR')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {lead && onSendEmailToLead && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onSendEmailToLead(lead)}
                          className="h-8 text-xs font-semibold gap-1 text-zinc-700 hover:text-[#4d0cff]"
                          aria-label={`Enviar e-mail para ${lead.name}`}
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">E-mail</span>
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(task.id)}
                        className="h-8 w-8 p-0 text-zinc-400 hover:text-rose-600"
                        aria-label="Excluir tarefa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>

      {/* Modal Nova Tarefa */}
      <Dialog open={newTaskOpen} onOpenChange={setNewTaskOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Adicionar Tarefa ao Funil</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateTask} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Título da Tarefa *</Label>
              <Input
                placeholder="Ex: Ligar para confirmar proposta"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Vincular a um Lead (opcional)</Label>
              <select
                value={taskLeadId}
                onChange={(e) => setTaskLeadId(e.target.value)}
                className="w-full text-xs h-9 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-zinc-900 focus:outline-hidden focus:ring-2 focus:ring-[#4d0cff]"
              >
                <option value="">Sem vínculo específico</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} {l.email ? `(${l.email})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Data de Vencimento</Label>
              <Input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Descrição / Detalhes</Label>
              <Textarea
                placeholder="Anotações para a tarefa..."
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                rows={3}
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setNewTaskOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingTask || !taskTitle.trim()}
                className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white font-bold"
              >
                {savingTask ? 'Salvando...' : 'Salvar Tarefa'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
