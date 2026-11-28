import React, { useState, useEffect, useMemo } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import {
  getLeads,
  updateLeadStatus,
  deleteLead,
  exportLeadsToCSV,
  getCrmTasks,
  CRM_STATUS_LABELS,
  CRM_SOURCE_LABELS,
} from '@/services/crm'
import { CrmLead, CrmLeadStatus, CrmLeadSource, CrmTask } from '@/types'
import { CrmFunnelDashboard } from '@/components/CrmFunnelDashboard'
import { CrmTasksUpcoming } from '@/components/CrmTasksUpcoming'
import { CrmKanban } from '@/components/CrmKanban'
import { CreateEditLeadDialog } from '@/components/CreateEditLeadDialog'
import { SendLeadEmailDialog } from '@/components/SendLeadEmailDialog'
import { BulkWhatsAppDialog } from '@/components/crm/BulkWhatsAppDialog'
import { MessageCircle, CheckSquare, Square } from 'lucide-react'
import { LeadFollowupConfigDialog } from '@/components/crm/LeadFollowupConfigDialog'
import { AiSummaryCard } from '@/components/ai/AiSummaryCard'
import { LeadOptimizationPanel } from '@/components/crm/LeadOptimizationPanel'
import LeadAiAnalysisDialog from '@/components/crm/LeadAiAnalysisDialog'
import CrmIntegrationsSection from '@/components/crm/CrmIntegrationsSection'
import { LabsAssistantTab, type AssistantInitialContext } from '@/components/labs/LabsAssistantTab'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import {
  nextFollowupTouchNumber,
  crmLeadMatchesFilters,
  crmActiveFilterCount,
} from '@/services/crm'
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Download,
  Mail,
  Phone,
  Edit2,
  Trash2,
  Calendar,
  Sparkles,
  Layers,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Send,
  MoreVertical,
  List,
  Columns,
  RefreshCcw,
  X,
} from 'lucide-react'

export function CrmPage() {
  const { toast } = useToast()

  const [leads, setLeads] = useState<CrmLead[]>([])
  const [tasks, setTasks] = useState<CrmTask[]>([])
  const [loading, setLoading] = useState<boolean>(true)

  // Filtros & Busca
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [selectedStatus, setSelectedStatus] = useState<CrmLeadStatus | null>(null)
  const [selectedSource, setSelectedSource] = useState<string>('all')
  // Período de criação (data inicial e/ou final) — combinável com os demais filtros
  const [dateFrom, setDateFrom] = useState<string>('')
  const [dateTo, setDateTo] = useState<string>('')
  const [activeTab, setActiveTab] = useState<'lista' | 'funil' | 'tarefas' | 'assistente'>('lista')
  const [viewMode, setViewMode] = useState<'lista' | 'kanban'>('lista')

  // Modais
  const [createEditDialogOpen, setCreateEditDialogOpen] = useState<boolean>(false)
  const [editingLead, setEditingLead] = useState<CrmLead | null>(null)
  const [emailDialogOpen, setEmailDialogOpen] = useState<boolean>(false)
  const [emailTargetLead, setEmailTargetLead] = useState<CrmLead | null>(null)
  const [followupDialogOpen, setFollowupDialogOpen] = useState<boolean>(false)
  const [followupLead, setFollowupLead] = useState<CrmLead | null>(null)
  const [bulkWhatsAppOpen, setBulkWhatsAppOpen] = useState<boolean>(false)
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set())
  const [selectionMode, setSelectionMode] = useState<boolean>(false)

  // Aba Assistente: lead cujo contexto é enviado na 1ª mensagem do chat
  const [assistantLead, setAssistantLead] = useState<CrmLead | null>(null)
  const [assistantContext, setAssistantContext] = useState<AssistantInitialContext | null>(null)

  // Diálogo dedicado "Analisar lead com IA" (score / atenções / próximo passo)
  const [aiAnalysisOpen, setAiAnalysisOpen] = useState<boolean>(false)
  const [aiAnalysisLead, setAiAnalysisLead] = useState<CrmLead | null>(null)
  const handleOpenAiAnalysis = (lead: CrmLead) => {
    setAiAnalysisLead(lead)
    setAiAnalysisOpen(true)
  }

  const handleOpenAssistantForLead = (lead: CrmLead) => {
    const statusLabel = CRM_STATUS_LABELS[lead.status]?.label || lead.status
    const sourceLabel = CRM_SOURCE_LABELS[lead.source] || lead.source || 'desconhecida'
    setAssistantLead(lead)
    setAssistantContext({
      chip: `${lead.name} · ${statusLabel}`,
      message:
        `Estou vendo o lead ${lead.name} no CRM, status "${statusLabel}", origem "${sourceLabel}". ` +
        (lead.notes ? `Observações registradas: "${lead.notes}". ` : '') +
        'Me ajude a pensar o próximo passo com este lead.',
    })
    setActiveTab('assistente')
  }

  const toggleLeadSelection = (id: string) => {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const exitSelectionMode = () => {
    setSelectionMode(false)
    setSelectedLeadIds(new Set())
  }

  const handleOpenBulkWhatsApp = () => {
    if (selectedLeadIds.size === 0) return
    setBulkWhatsAppOpen(true)
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const [leadsData, tasksData] = await Promise.all([getLeads(), getCrmTasks()])
      setLeads(leadsData)
      setTasks(tasksData)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar dados do CRM',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Filtragem dos leads — os filtros COMBINAM entre si (texto + etapa + origem +
  // período de criação). A lógica mora em services/crm.ts e é reusada no kanban.
  const filters = useMemo(
    () => ({
      query: searchQuery,
      status: selectedStatus,
      source: selectedSource === 'all' ? null : selectedSource,
      dateFrom,
      dateTo,
    }),
    [searchQuery, selectedStatus, selectedSource, dateFrom, dateTo],
  )
  const filteredLeads = useMemo(
    () => leads.filter((lead) => crmLeadMatchesFilters(lead, filters)),
    [leads, filters],
  )
  const hasActiveFilters = crmActiveFilterCount(filters) > 0
  const clearAllFilters = () => {
    setSearchQuery('')
    setSelectedStatus(null)
    setSelectedSource('all')
    setDateFrom('')
    setDateTo('')
  }
  // Chips removíveis dos filtros ativos (um por filtro, com X para remover)
  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = []
    if (searchQuery.trim())
      chips.push({
        key: 'query',
        label: `Busca: "${searchQuery.trim()}"`,
        onRemove: () => setSearchQuery(''),
      })
    if (selectedStatus)
      chips.push({
        key: 'status',
        label: `Etapa: ${CRM_STATUS_LABELS[selectedStatus]?.label || selectedStatus}`,
        onRemove: () => setSelectedStatus(null),
      })
    if (selectedSource !== 'all')
      chips.push({
        key: 'source',
        label: `Origem: ${CRM_SOURCE_LABELS[selectedSource as CrmLeadSource] || selectedSource}`,
        onRemove: () => setSelectedSource('all'),
      })
    if (dateFrom)
      chips.push({
        key: 'dateFrom',
        label: `De: ${new Date(`${dateFrom}T00:00:00`).toLocaleDateString('pt-BR')}`,
        onRemove: () => setDateFrom(''),
      })
    if (dateTo)
      chips.push({
        key: 'dateTo',
        label: `Até: ${new Date(`${dateTo}T00:00:00`).toLocaleDateString('pt-BR')}`,
        onRemove: () => setDateTo(''),
      })
    return chips
  }, [searchQuery, selectedStatus, selectedSource, dateFrom, dateTo])

  // Ações de lead
  const handleMoveStatus = async (lead: CrmLead, nextStatus: CrmLeadStatus) => {
    if (lead.status === nextStatus) return

    try {
      await updateLeadStatus(lead.id, nextStatus, lead.status)
      toast({
        title: 'Status atualizado com sucesso!',
        description: `Lead movido para "${CRM_STATUS_LABELS[nextStatus].label}". Tarefa em Datas Próximas gerada automaticamente!`,
      })
      loadData()
    } catch {
      toast({
        title: 'Erro ao mover status do lead',
        variant: 'destructive',
      })
    }
  }

  const handleDeleteLead = async (leadId: string, leadName: string) => {
    if (!window.confirm(`Tem certeza que deseja remover o lead "${leadName}"?`)) return
    try {
      await deleteLead(leadId)
      toast({
        title: 'Lead removido',
        description: `${leadName} foi excluído do CRM.`,
      })
      loadData()
    } catch {
      toast({
        title: 'Erro ao remover lead',
        variant: 'destructive',
      })
    }
  }

  const handleOpenEmailDialog = (lead: CrmLead) => {
    setEmailTargetLead(lead)
    setEmailDialogOpen(true)
  }

  const handleOpenFollowupDialog = (lead: CrmLead) => {
    setFollowupLead(lead)
    setFollowupDialogOpen(true)
  }

  // "Enviar follow-up": reusa o MESMO SendLeadEmailDialog (que grava no
  // email_send_log) — o toque é contado de verdade ao enviar.
  const handleOpenFollowupEmail = (lead: CrmLead) => {
    setEmailTargetLead(lead)
    setEmailDialogOpen(true)
  }

  const handleOpenEditLead = (lead: CrmLead) => {
    setEditingLead(lead)
    setCreateEditDialogOpen(true)
  }

  const handleOpenNewLead = () => {
    setEditingLead(null)
    setCreateEditDialogOpen(true)
  }

  const handleExportCSV = () => {
    exportLeadsToCSV(filteredLeads)
    toast({
      title: 'Exportação iniciada',
      description: `${filteredLeads.length} leads exportados para CSV com sucesso.`,
    })
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Page Header */}
      <PageHeader
        title="CRM de Leads & Oportunidades"
        subtitle="Gerencie contatos, envie e-mails reais via Gmail conectado e automatize tarefas do funil"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={filteredLeads.length === 0}
              className="text-xs font-semibold gap-1.5 h-9"
              aria-label="Exportar leads em CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar CSV</span>
            </Button>

            <Button
              size="sm"
              onClick={handleOpenNewLead}
              className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white text-xs font-bold gap-1.5 h-9"
              aria-label="Cadastrar novo lead"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Novo Lead</span>
            </Button>
          </div>
        }
      />

      {/* Alerta / Banner de Automação & Gmail */}
      <div className="rounded-xl border border-violet-100 bg-gradient-to-r from-violet-50/60 to-purple-50/40 p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-[#4d0cff] text-white shrink-0 mt-0.5">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-zinc-900">
              Automação de Funil & Disparo Real via Gmail
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Mude o status de um lead para agendar automaticamente uma tarefa em{' '}
              <strong>Datas Próximas</strong>. Envie mensagens reais pela sua caixa do Gmail com 1
              clique.
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-700">Conta Gmail:</span>
          <ConnectorButton
            toolkit="gmail"
            name="Gmail"
            onConnected={() => {
              toast({
                title: 'Gmail conectado!',
                description: 'Sua conta de e-mail está pronta para disparos reais.',
              })
            }}
          />
        </div>
      </div>

      {/* Integrações de CRM (HubSpot, Pipedrive, Zoho) */}
      <CrmIntegrationsSection />

      {/* Resumo com IA (canal real: OpenAI conectada) sobre o pipeline por status —
          complementa o chat "Resumo do meu pipeline" da aba Assistente IA */}
      <AiSummaryCard
        payload={{
          titulo: 'CRM · Pipeline',
          dados: [
            `Total de leads: ${leads.length}`,
            ...Object.entries(CRM_STATUS_LABELS).map(([k, meta]) => {
              const count = leads.filter((l) => l.status === k).length
              return `${meta.label}: ${count}`
            }),
            `Tarefas pendentes (Datas Próximas): ${tasks.filter((t) => t.status === 'pendente').length}`,
          ].join('\n'),
        }}
      />

      {/* ⚡ Otimização de leads por IA (pipeline inteiro, canal real OpenAI) */}
      <LeadOptimizationPanel leads={leads} onOpenLead={handleOpenAiAnalysis} />

      {/* Resumo visual do Funil */}
      <CrmFunnelDashboard
        leads={leads}
        selectedStatus={selectedStatus}
        onFilterStatus={(st) => setSelectedStatus(st)}
      />

      {/* Navegação entre Lista, Funil e Datas Próximas */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-zinc-200 pb-3">
        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab('lista')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'lista'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Todos os Leads ({leads.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('assistente')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'assistente'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-600" />
            <span>Assistente IA</span>
          </button>
          <button
            onClick={() => setActiveTab('tarefas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'tarefas'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Datas Próximas ({tasks.filter((t) => t.status === 'pendente').length})</span>
          </button>
        </div>

        {/* Barra de Busca & Filtros */}
        {activeTab === 'lista' && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div
              className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl w-fit"
              role="group"
              aria-label="Modo de visualização"
            >
              <button
                type="button"
                onClick={() => setViewMode('lista')}
                aria-pressed={viewMode === 'lista'}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff] ${
                  viewMode === 'lista' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                aria-pressed={viewMode === 'kanban'}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff] ${
                  viewMode === 'kanban' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
                }`}
              >
                <Columns className="h-3.5 w-3.5" />
                <span>Kanban</span>
              </button>
            </div>
            <div className="relative min-w-0 w-full sm:w-auto sm:min-w-[200px] sm:flex-1">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <Input
                id="crm-lead-search"
                type="search"
                placeholder="Buscar por nome, empresa ou e-mail..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-10 text-xs"
              />
            </div>

            <Select
              value={selectedStatus || 'todos'}
              onValueChange={(val) =>
                setSelectedStatus(val === 'todos' ? null : (val as CrmLeadStatus))
              }
            >
              <SelectTrigger
                aria-label="Filtrar por etapa do funil"
                className="h-10 text-xs min-w-[130px]"
              >
                <SelectValue placeholder="Etapa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas as etapas</SelectItem>
                {Object.entries(CRM_STATUS_LABELS).map(([k, meta]) => (
                  <SelectItem key={k} value={k}>
                    {meta.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedSource} onValueChange={setSelectedSource}>
              <SelectTrigger
                aria-label="Filtrar por origem do lead"
                className="h-10 text-xs min-w-[130px]"
              >
                <SelectValue placeholder="Origem" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas origens</SelectItem>
                {Object.entries(CRM_SOURCE_LABELS).map(([k, lbl]) => (
                  <SelectItem key={k} value={k}>
                    {lbl}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Período de criação: combina com etapa + origem + busca */}
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="crm-date-from"
                className="text-[11px] font-bold text-zinc-500 shrink-0"
              >
                De
              </label>
              <Input
                id="crm-date-from"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Filtrar por data de criação inicial"
                className="h-10 w-[140px] text-xs"
              />
              <label htmlFor="crm-date-to" className="text-[11px] font-bold text-zinc-500 shrink-0">
                Até
              </label>
              <Input
                id="crm-date-to"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Filtrar por data de criação final"
                className="h-10 w-[140px] text-xs"
              />
            </div>

            <span
              className="text-xs font-bold text-zinc-600 shrink-0"
              aria-live="polite"
              role="status"
            >
              {filteredLeads.length} de {leads.length} leads
            </span>

            {activeTab === 'lista' &&
              viewMode === 'lista' &&
              !loading &&
              filteredLeads.length > 0 && (
                <Button
                  variant={selectionMode ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => (selectionMode ? exitSelectionMode() : setSelectionMode(true))}
                  className="h-9 text-xs font-bold gap-1.5 shrink-0"
                >
                  {selectionMode ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <CheckSquare className="h-3.5 w-3.5" />
                  )}
                  {selectionMode ? 'Sair da seleção' : 'Selecionar'}
                </Button>
              )}
          </div>
        )}
      </div>

      {/* Chips removíveis dos filtros ativos (combináveis) */}
      {!loading && hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          {activeFilterChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-full border border-[#4d0cff]/30 bg-[#4d0cff]/5 py-1 pl-3 pr-1 text-xs font-bold text-[#4d0cff]"
            >
              {chip.label}
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remover filtro ${chip.label}`}
                className="grid h-8 w-8 place-items-center rounded-full hover:bg-[#4d0cff]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="min-h-10 rounded-full border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
          >
            Limpar filtros
          </button>
        </div>
      )}

      {/* Barra de ações de seleção em massa */}
      {selectionMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#4d0cff]/30 bg-[#4d0cff]/5 px-3 py-2">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSelectedLeadIds(new Set(filteredLeads.map((l) => l.id)))}
              className="font-bold text-[#4d0cff] hover:underline"
            >
              Selecionar todos
            </button>
            <span className="text-zinc-300">|</span>
            <button
              type="button"
              onClick={() => setSelectedLeadIds(new Set())}
              className="font-bold text-zinc-600 hover:underline"
            >
              Limpar
            </button>
            <span className="text-zinc-500">{selectedLeadIds.size} lead(s) selecionado(s)</span>
          </div>
          <Button
            size="sm"
            onClick={handleOpenBulkWhatsApp}
            disabled={selectedLeadIds.size === 0}
            className="h-8 text-xs font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp em massa
          </Button>
        </div>
      )}

      {/* Conteúdo da Aba Ativa */}
      {activeTab === 'assistente' ? (
        <div className="space-y-3">
          {assistantLead && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/60 px-3 py-2 text-xs dark:border-violet-900 dark:bg-violet-950/30">
              <span className="flex min-w-0 items-center gap-1.5 font-bold text-violet-800 dark:text-violet-300">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">Contexto: {assistantLead.name}</span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setAssistantLead(null)
                  setAssistantContext(null)
                }}
                className="h-7 shrink-0 px-2 text-[11px] font-bold"
              >
                <X className="h-3 w-3" aria-hidden />
                Limpar contexto
              </Button>
            </div>
          )}
          <LabsAssistantTab
            key={assistantContext ? assistantContext.chip : 'crm-chat'}
            initialContext={assistantContext}
            onContextConsumed={() => setAssistantContext(null)}
            showMemoryPanel={false}
            extraSuggestions={['Resumo do meu pipeline']}
          />
        </div>
      ) : activeTab === 'tarefas' ? (
        <CrmTasksUpcoming
          tasks={tasks}
          leads={leads}
          onTaskUpdated={loadData}
          onSendEmailToLead={handleOpenEmailDialog}
        />
      ) : viewMode === 'kanban' ? (
        loading ? (
          <Skeleton className="h-64 w-full" />
        ) : filteredLeads.length === 0 && hasActiveFilters ? (
          <Card className="border-dashed border-2 border-zinc-200 p-12 text-center">
            <div className="max-w-md mx-auto space-y-3">
              <div className="p-3 bg-violet-50 text-[#4d0cff] rounded-2xl w-fit mx-auto">
                <Filter className="h-8 w-8" />
              </div>
              <h3 className="text-base font-bold text-zinc-900">Nenhum lead com esses filtros</h3>
              <p className="text-xs text-zinc-500">
                Nenhum contato combina com os filtros aplicados (busca, etapa, origem e/ou período).
                Limpe-os para ver o funil completo.
              </p>
              <Button
                onClick={clearAllFilters}
                variant="outline"
                className="min-h-10 text-xs font-bold gap-2 mt-2"
              >
                <X className="h-4 w-4" />
                Limpar filtros
              </Button>
            </div>
          </Card>
        ) : (
          <CrmKanban leads={filteredLeads} onMoveLead={handleMoveStatus} />
        )
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="border-zinc-200">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64" />
                </div>
                <Skeleton className="h-8 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredLeads.length === 0 && hasActiveFilters ? (
        <Card className="border-dashed border-2 border-zinc-200 p-12 text-center">
          <div className="max-w-md mx-auto space-y-3">
            <div className="p-3 bg-violet-50 text-[#4d0cff] rounded-2xl w-fit mx-auto">
              <Filter className="h-8 w-8" />
            </div>
            <h3 className="text-base font-bold text-zinc-900">Nenhum lead com esses filtros</h3>
            <p className="text-xs text-zinc-500">
              Nenhum contato combina com os filtros aplicados (busca, etapa, origem e/ou período).
              Ajuste ou limpe os filtros para ver mais leads.
            </p>
            <Button
              onClick={clearAllFilters}
              variant="outline"
              className="min-h-10 text-xs font-bold gap-2 mt-2"
            >
              <X className="h-4 w-4" />
              Limpar filtros
            </Button>
          </div>
        </Card>
      ) : filteredLeads.length === 0 ? (
        <Card className="border-dashed border-2 border-zinc-200 p-12 text-center">
          <div className="max-w-md mx-auto space-y-3">
            <div className="p-3 bg-violet-50 text-[#4d0cff] rounded-2xl w-fit mx-auto">
              <Users className="h-8 w-8" />
            </div>
            <h3 className="text-base font-bold text-zinc-900">Nenhum lead cadastrado</h3>
            <p className="text-xs text-zinc-500">
              Cadastre seus primeiros contatos e clientes potenciais para iniciar o funil comercial
              do Ctlabs.
            </p>
            <Button
              onClick={handleOpenNewLead}
              className="bg-[#4d0cff] hover:bg-[#3d00e0] text-white text-xs font-bold gap-2 mt-2"
            >
              <UserPlus className="h-4 w-4" />
              Cadastrar Primeiro Lead
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredLeads.map((lead) => {
            const statusMeta = CRM_STATUS_LABELS[lead.status] || {
              label: lead.status,
              color: '#6b7280',
              badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200',
            }
            const sourceLabel = CRM_SOURCE_LABELS[lead.source] || lead.source

            return (
              <Card
                key={lead.id}
                className="border-zinc-200 shadow-2xs hover:border-zinc-300 transition"
              >
                <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Checkbox de seleção em massa */}
                  {selectionMode && (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={selectedLeadIds.has(lead.id)}
                      onClick={() => toggleLeadSelection(lead.id)}
                      className="shrink-0 self-start lg:self-center text-[#4d0cff] hover:text-[#3d00e0]"
                      aria-label={`Selecionar ${lead.name}`}
                    >
                      {selectedLeadIds.has(lead.id) ? (
                        <CheckSquare className="h-5 w-5" />
                      ) : (
                        <Square className="h-5 w-5 text-zinc-300" />
                      )}
                    </button>
                  )}
                  {/* Informações do Lead */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-zinc-900 truncate">{lead.name}</h4>
                      <Badge
                        variant="outline"
                        className={`text-[11px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-zinc-50 text-zinc-600 border-zinc-200"
                      >
                        {sourceLabel}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                      {lead.email ? (
                        <span className="flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 text-zinc-400" />
                          <span className="font-medium text-zinc-800">{lead.email}</span>
                        </span>
                      ) : (
                        <span className="text-zinc-400 italic">Sem e-mail</span>
                      )}

                      {lead.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-zinc-400" />
                          <span>{lead.phone}</span>
                        </span>
                      )}

                      {lead.last_contact_date && (
                        <span className="flex items-center gap-1 text-[11px] text-emerald-700">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          <span>
                            Último e-mail:{' '}
                            {new Date(lead.last_contact_date).toLocaleDateString('pt-BR')}
                          </span>
                        </span>
                      )}
                    </div>

                    {lead.notes && (
                      <p className="text-xs text-zinc-500 bg-zinc-50/70 p-2 rounded-md border border-zinc-100 max-w-2xl line-clamp-2">
                        {lead.notes}
                      </p>
                    )}
                  </div>

                  {/* Controle de Etapa do Funil & Ações */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-zinc-100">
                    {/* Select de Status que dispara automação */}
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-bold text-zinc-400 hidden sm:inline">
                        Mover:
                      </span>
                      <Select
                        value={lead.status}
                        onValueChange={(val: CrmLeadStatus) => handleMoveStatus(lead, val)}
                      >
                        <SelectTrigger className="h-10 text-xs font-semibold min-w-[130px] border-zinc-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(CRM_STATUS_LABELS).map(([k, meta]) => (
                            <SelectItem key={k} value={k}>
                              {meta.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Botão Enviar E-mail (Gmail) */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEmailDialog(lead)}
                      className="h-10 text-xs font-bold gap-1 text-zinc-800 hover:text-[#4d0cff] hover:border-[#4d0cff]"
                      aria-label={`Enviar e-mail para ${lead.name}`}
                    >
                      <Mail className="h-3.5 w-3.5 text-red-500" />
                      <span>E-mail</span>
                    </Button>

                    {/* Botão Configurar sequência de follow-up */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenFollowupDialog(lead)}
                      className="h-10 w-10 p-0 text-zinc-500 hover:text-[#4d0cff]"
                      aria-label={`Configurar sequência de follow-up de ${lead.name}`}
                      title="Configurar sequência de follow-up"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                    </Button>

                    {/* Botão Follow-up */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenFollowupEmail(lead)}
                      className="h-10 text-xs font-bold gap-1 text-zinc-800 hover:text-[#4d0cff] hover:border-[#4d0cff]"
                      aria-label={`Enviar follow-up para ${lead.name}`}
                      title={
                        nextFollowupTouchNumber(lead) === null
                          ? 'Sequência concluída/pausada — configure para reativar'
                          : `Próximo toque: nº ${nextFollowupTouchNumber(lead)}`
                      }
                    >
                      <RefreshCcw className="h-3.5 w-3.5 text-[#4d0cff]" />
                      <span>Follow-up</span>
                    </Button>

                    {/* Botão IA: abre a análise dedicada deste lead */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenAiAnalysis(lead)}
                      className="h-10 w-10 p-0 text-violet-600 hover:text-violet-700 hover:bg-violet-50 dark:hover:bg-violet-950"
                      aria-label={`Analisar ${lead.name} com IA`}
                      title="Analisar este lead com IA (score, atenções e próximo passo)"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </Button>

                    {/* Botão Editar */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenEditLead(lead)}
                      className="h-10 w-10 p-0 text-zinc-500 hover:text-zinc-900"
                      aria-label={`Editar ${lead.name}`}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>

                    {/* Botão Excluir */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteLead(lead.id, lead.name)}
                      className="h-10 w-10 p-0 text-zinc-400 hover:text-rose-600"
                      aria-label={`Excluir ${lead.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Modal Criar / Editar Lead */}
      <CreateEditLeadDialog
        lead={editingLead}
        open={createEditDialogOpen}
        onOpenChange={setCreateEditDialogOpen}
        onSuccess={() => loadData()}
      />

      {/* Modal Enviar E-mail via Gmail Conectado (usado também pelo follow-up) */}
      <SendLeadEmailDialog
        lead={emailTargetLead}
        open={emailDialogOpen}
        onOpenChange={setEmailDialogOpen}
        onEmailSent={() => loadData()}
      />

      {/* Modal Configurar Sequência de Follow-up */}
      <LeadFollowupConfigDialog
        lead={followupLead}
        open={followupDialogOpen}
        onOpenChange={setFollowupDialogOpen}
        onSuccess={() => loadData()}
      />

      {/* Modal de Disparo/Agendamento em Massa via WhatsApp (conector real) */}
      <BulkWhatsAppDialog
        leads={leads.filter((l) => selectedLeadIds.has(l.id))}
        open={bulkWhatsAppOpen}
        onOpenChange={(open) => {
          setBulkWhatsAppOpen(open)
          if (!open) exitSelectionMode()
        }}
        onSent={() => loadData()}
      />

      {/* Diálogo "Analisar lead com IA" (score, atenções e próximo passo) */}
      <LeadAiAnalysisDialog
        lead={aiAnalysisLead}
        open={aiAnalysisOpen}
        onOpenChange={setAiAnalysisOpen}
      />
    </div>
  )
}
export default CrmPage
