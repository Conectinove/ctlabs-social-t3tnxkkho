import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import ProfileAvatar from '@/components/ProfileAvatar'
import { Group, GroupPayment } from '@/types'
import { getGroupPayments } from '@/services/groups'
import { formatBRL } from '@/lib/monetization'
import { DollarSign, Loader2, Receipt, Users2 } from 'lucide-react'

interface GroupPaymentsDialogProps {
  group: Group | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function GroupPaymentsDialog({
  group,
  open,
  onOpenChange,
}: GroupPaymentsDialogProps) {
  const [payments, setPayments] = useState<GroupPayment[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !group) return
    setLoading(true)
    getGroupPayments(group.id)
      .then((data) => setPayments(data as GroupPayment[]))
      .catch((err) => console.error('Erro ao carregar pagamentos do grupo:', err))
      .finally(() => setLoading(false))
  }, [open, group])

  if (!group) return null

  const totalCents = payments.reduce((acc, p) => acc + (p.amount_cents || 0), 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black">
            <Receipt className="h-5 w-5 text-[#4d0cff]" />
            Relatório de Pagantes • {group.name}
          </DialogTitle>
          <DialogDescription>
            Visualização exclusiva para o dono: membros que pagaram a taxa de acesso ao grupo.
          </DialogDescription>
        </DialogHeader>

        {/* Card de resumo financeiro */}
        <div className="rounded-2xl border border-border bg-gradient-to-br from-[#4d0cff]/10 to-violet-500/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-muted-foreground">
                Total Acumulado Simulado
              </p>
              <h3 className="text-2xl font-black text-foreground">{formatBRL(totalCents)}</h3>
            </div>
            <div className="text-right">
              <Badge className="bg-[#4d0cff] text-white font-bold">
                <Users2 className="mr-1 h-3.5 w-3.5" />
                {payments.length} {payments.length === 1 ? 'pagante' : 'pagantes'}
              </Badge>
              <p className="text-[10px] text-muted-foreground mt-1">Cobrança simulada</p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#4d0cff]" />
            <p className="mt-2 text-xs text-muted-foreground">Carregando pagantes...</p>
          </div>
        ) : payments.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground space-y-1">
            <DollarSign className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <p className="font-bold text-foreground">Nenhum pagamento registrado ainda</p>
            <p>Quando novos membros entrarem no seu grupo pago, eles serão listados aqui.</p>
          </div>
        ) : (
          <div className="divide-y divide-border pt-1">
            {payments.map((p) => {
              const u = p.expand?.user
              return (
                <div key={p.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ProfileAvatar user={u} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">
                        {u?.name || 'Membro'}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {u?.username ? `@${u.username}` : ''} •{' '}
                        {new Date(p.created).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      +{formatBRL(p.amount_cents)}
                    </span>
                    <span className="block text-[9px] text-muted-foreground">
                      Pago via Checkout
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
