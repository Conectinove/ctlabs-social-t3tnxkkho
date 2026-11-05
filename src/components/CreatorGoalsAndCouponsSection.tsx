import React, { useState, useEffect } from 'react'
import { CreatorCoupon, CreatorMonthlyGoal } from '@/types'
import {
  getCreatorCoupons,
  createCreatorCoupon,
  toggleCouponActive,
  getCreatorMonthlyGoal,
  saveCreatorMonthlyGoal,
} from '@/services/couponsAndGoals'
import { formatBRL } from '@/lib/monetization'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { useToast } from '@/hooks/use-toast'
import {
  Target,
  Tag,
  Plus,
  CheckCircle2,
  AlertCircle,
  Copy,
  TrendingUp,
  Percent,
} from 'lucide-react'

interface CreatorGoalsAndCouponsSectionProps {
  creatorId: string
  monthlyTotalCents: number
}

export const CreatorGoalsAndCouponsSection: React.FC<CreatorGoalsAndCouponsSectionProps> = ({
  creatorId,
  monthlyTotalCents,
}) => {
  const { toast } = useToast()

  // Meta mensal
  const [goal, setGoal] = useState<CreatorMonthlyGoal | null>(null)
  const [editingGoal, setEditingGoal] = useState(false)
  const [targetReaisInput, setTargetReaisInput] = useState('500')
  const [goalTitleInput, setGoalTitleInput] = useState('Meta da Comunidade')
  const [savingGoal, setSavingGoal] = useState(false)

  // Cupons
  const [coupons, setCoupons] = useState<CreatorCoupon[]>([])
  const [showCouponForm, setShowCouponForm] = useState(false)
  const [couponCode, setCouponCode] = useState('')
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent')
  const [discountValue, setDiscountValue] = useState('20')
  const [maxUses, setMaxUses] = useState('')
  const [creatingCoupon, setCreatingCoupon] = useState(false)

  useEffect(() => {
    loadGoalAndCoupons()
  }, [creatorId])

  const loadGoalAndCoupons = async () => {
    try {
      const [g, c] = await Promise.all([
        getCreatorMonthlyGoal(creatorId),
        getCreatorCoupons(creatorId),
      ])
      setGoal(g)
      if (g) {
        setTargetReaisInput((g.target_cents / 100).toFixed(2))
        setGoalTitleInput(g.title || 'Meta da Comunidade')
      }
      setCoupons(c)
    } catch (err) {
      console.error(err)
    }
  }

  const handleSaveGoal = async () => {
    const val = parseFloat(targetReaisInput.replace(',', '.'))
    if (isNaN(val) || val <= 0) {
      toast({
        title: 'Valor inválido',
        description: 'Informe uma meta maior que zero.',
        variant: 'destructive',
      })
      return
    }

    setSavingGoal(true)
    try {
      const cents = Math.round(val * 100)
      const saved = await saveCreatorMonthlyGoal(creatorId, cents, goalTitleInput)
      setGoal(saved)
      setEditingGoal(false)
      toast({
        title: 'Meta atualizada!',
        description: `Meta mensal de ${formatBRL(cents)} salva com sucesso.`,
      })
    } catch {
      toast({
        title: 'Erro ao salvar meta',
        description: 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSavingGoal(false)
    }
  }

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!couponCode.trim()) {
      toast({
        title: 'Código obrigatório',
        description: 'Ex.: VERAO20, AMIGOS50',
        variant: 'destructive',
      })
      return
    }

    const valNum = parseFloat(discountValue.replace(',', '.'))
    if (isNaN(valNum) || valNum <= 0) {
      toast({
        title: 'Valor de desconto inválido',
        description: 'Informe uma porcentagem ou valor em reais.',
        variant: 'destructive',
      })
      return
    }

    setCreatingCoupon(true)
    try {
      const storedVal =
        discountType === 'percent' ? Math.min(100, valNum) : Math.round(valNum * 100)
      const created = await createCreatorCoupon(creatorId, {
        code: couponCode,
        discount_type: discountType,
        discount_value: storedVal,
        max_uses: maxUses ? parseInt(maxUses, 10) : 0,
      })

      setCoupons((prev) => [created, ...prev])
      setShowCouponForm(false)
      setCouponCode('')
      setDiscountValue('20')
      setMaxUses('')
      toast({
        title: 'Cupom criado com sucesso!',
        description: `Código ${created.code} ativado para seu conteúdo.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao criar cupom',
        description: err?.message || 'Verifique se o código já existe.',
        variant: 'destructive',
      })
    } finally {
      setCreatingCoupon(false)
    }
  }

  const handleToggleCoupon = async (coupon: CreatorCoupon) => {
    try {
      const updated = await toggleCouponActive(coupon.id, !coupon.is_active)
      setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? updated : c)))
      toast({
        title: updated.is_active ? 'Cupom ativado' : 'Cupom pausado',
      })
    } catch {
      toast({
        title: 'Erro ao alterar cupom',
        variant: 'destructive',
      })
    }
  }

  const copyCouponCode = (code: string) => {
    navigator.clipboard.writeText(code)
    toast({
      title: 'Código copiado!',
      description: `Código ${code} na área de transferência.`,
    })
  }

  // Progresso da meta
  const targetCents = goal?.target_cents || 50000 // default R$ 500
  const progressPercent = Math.min(100, Math.round((monthlyTotalCents / targetCents) * 100))

  return (
    <div className="space-y-6">
      {/* Bloco 1: Meta de Arrecadação Mensal */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500/10 text-[#4d0cff] dark:bg-violet-500/20">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground">
                {goal?.title || 'Meta de Arrecadação do Mês'}
              </h3>
              <p className="text-xs text-muted-foreground">
                Soma de assinaturas, posts pagos, pacotes, ingressos e gorjetas
              </p>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditingGoal(!editingGoal)}
            className="rounded-full text-xs font-bold"
          >
            {editingGoal ? 'Cancelar' : goal ? 'Ajustar Meta' : 'Definir Meta'}
          </Button>
        </div>

        {editingGoal && (
          <div className="p-4 rounded-xl border border-violet-200 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/30 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-muted-foreground uppercase">
                  Título da Meta
                </label>
                <Input
                  value={goalTitleInput}
                  onChange={(e) => setGoalTitleInput(e.target.value)}
                  placeholder="Ex.: Meta para Equipamento de Stream"
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-muted-foreground uppercase">
                  Valor Desejado (R$)
                </label>
                <Input
                  value={targetReaisInput}
                  onChange={(e) => setTargetReaisInput(e.target.value)}
                  placeholder="500,00"
                  className="mt-1 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                onClick={handleSaveGoal}
                disabled={savingGoal}
                className="rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc] text-xs font-bold"
              >
                {savingGoal ? 'Salvando...' : 'Salvar Meta'}
              </Button>
            </div>
          </div>
        )}

        {/* Barra de Progresso */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground">
              Arrecadado neste mês:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatBRL(monthlyTotalCents)}
              </strong>
            </span>
            <span className="font-bold text-muted-foreground">
              Objetivo: <strong>{formatBRL(targetCents)}</strong> ({progressPercent}%)
            </span>
          </div>

          <Progress value={progressPercent} className="h-3" />

          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {progressPercent >= 100 ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Meta alcançada este mês! Parabéns!
                </span>
              ) : (
                <span>
                  Faltam {formatBRL(Math.max(0, targetCents - monthlyTotalCents))} para a meta
                </span>
              )}
            </span>
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <AlertCircle className="h-3 w-3" /> Cobranças e arrecadação 100% simuladas
            </span>
          </div>
        </div>
      </div>

      {/* Bloco 2: Códigos Promocionais / Cupons */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground">Cupons de Desconto</h3>
              <p className="text-xs text-muted-foreground">
                Crie códigos promocionais para posts, pacotes e assinaturas
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => setShowCouponForm(!showCouponForm)}
            className="rounded-full bg-amber-500 text-white hover:bg-amber-600 font-bold text-xs"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {showCouponForm ? 'Fechar' : 'Novo Cupom'}
          </Button>
        </div>

        {showCouponForm && (
          <form
            onSubmit={handleCreateCoupon}
            className="rounded-xl border border-amber-300/80 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-muted-foreground uppercase">
                  Código
                </label>
                <Input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Ex.: PROMO20"
                  className="mt-1 text-xs font-mono uppercase"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-muted-foreground uppercase">
                  Tipo de Desconto
                </label>
                <div className="mt-1 flex gap-1">
                  <button
                    type="button"
                    onClick={() => setDiscountType('percent')}
                    className={`flex-1 rounded-md px-2 py-1.5 text-xs font-bold border transition ${
                      discountType === 'percent'
                        ? 'border-[#4d0cff] bg-[#4d0cff] text-white'
                        : 'border-border bg-card text-muted-foreground'
                    }`}
                  >
                    % Porcento
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('fixed')}
                    className={`flex-1 rounded-md px-2 py-1.5 text-xs font-bold border transition ${
                      discountType === 'fixed'
                        ? 'border-[#4d0cff] bg-[#4d0cff] text-white'
                        : 'border-border bg-card text-muted-foreground'
                    }`}
                  >
                    R$ Fixo
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-muted-foreground uppercase">
                  {discountType === 'percent' ? 'Valor (%)' : 'Valor (R$)'}
                </label>
                <Input
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'percent' ? '20' : '10,00'}
                  className="mt-1 text-xs"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="w-48">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">
                  Limite de Usos (opcional)
                </label>
                <Input
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="Ilimitado"
                  className="mt-1 text-xs"
                  type="number"
                />
              </div>

              <div className="flex items-end gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={creatingCoupon}
                  className="rounded-full bg-[#4d0cff] text-white hover:bg-[#3d00dc] text-xs font-bold"
                >
                  {creatingCoupon ? 'Criando...' : 'Ativar Cupom'}
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* Listagem de cupons */}
        <div className="space-y-2">
          {coupons.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-2">
              Nenhum cupom criado ainda. Crie um código para divulgar nas suas redes e lives!
            </p>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {coupons.map((cp) => (
                <div
                  key={cp.id}
                  className="p-3 flex items-center justify-between gap-3 bg-card hover:bg-muted/40 transition"
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => copyCouponCode(cp.code)}
                      className="group flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 font-mono font-black text-xs text-foreground hover:bg-violet-100 dark:hover:bg-violet-950 transition"
                    >
                      <span>{cp.code}</span>
                      <Copy className="h-3 w-3 text-muted-foreground group-hover:text-[#4d0cff]" />
                    </button>

                    <Badge
                      variant="secondary"
                      className="text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    >
                      {cp.discount_type === 'percent' ? (
                        <>
                          <Percent className="mr-1 h-3 w-3" />
                          {cp.discount_value}% OFF
                        </>
                      ) : (
                        <>{formatBRL(cp.discount_value)} OFF</>
                      )}
                    </Badge>

                    {cp.max_uses && cp.max_uses > 0 ? (
                      <span className="text-[11px] text-muted-foreground">
                        Usado {cp.times_used || 0}/{cp.max_uses}
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {cp.times_used || 0} usos
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleCoupon(cp)}
                      className={`text-xs font-bold px-2.5 py-1 rounded-full transition ${
                        cp.is_active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 hover:bg-emerald-200'
                          : 'bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {cp.is_active ? 'Ativo' : 'Pausado'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
export default CreatorGoalsAndCouponsSection
