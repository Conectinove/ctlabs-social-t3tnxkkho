import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Share2,
  Copy,
  Check,
  Users,
  DollarSign,
  TrendingUp,
  Sparkles,
  Award,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { User, AffiliateReferral, AffiliateEarning } from '@/types'
import { getAffiliateSummary, AffiliateSummary, AMBASSADOR_TIERS } from '@/services/affiliates'
import { formatBRL } from '@/lib/monetization'
import { Link } from 'react-router-dom'
import { ProfileAvatar } from '@/components/ProfileAvatar'

import { getUserById } from '@/services/users'

interface CreatorAffiliateSectionProps {
  user?: User
  creatorId?: string
  isOwnProfile?: boolean
}

export const CreatorAffiliateSection: React.FC<CreatorAffiliateSectionProps> = ({
  user: initialUser,
  creatorId,
  isOwnProfile,
}) => {
  const { toast } = useToast()
  const [user, setUser] = useState<User | null>(initialUser || null)
  const [summary, setSummary] = useState<AffiliateSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const effectiveUserId = user?.id || creatorId

  useEffect(() => {
    if (initialUser) {
      setUser(initialUser)
    } else if (creatorId) {
      getUserById(creatorId)
        .then((fetched) => setUser(fetched))
        .catch((err) => console.error('Erro ao buscar criador para afiliados:', err))
    }
  }, [initialUser, creatorId])

  const loadSummary = async () => {
    if (!effectiveUserId) return
    try {
      setLoading(true)
      const data = await getAffiliateSummary(effectiveUserId)
      setSummary(data)
    } catch (err) {
      console.error('Erro ao carregar dados de afiliados:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (effectiveUserId) {
      loadSummary()
    }
  }, [effectiveUserId])

  const handleCopy = () => {
    if (!summary?.affiliateLink) return
    navigator.clipboard.writeText(summary.affiliateLink)
    setCopied(true)
    toast({
      title: 'Link copiado!',
      description: 'Compartilhe seu link de afiliado com novos membros.',
    })
    setTimeout(() => setCopied(false), 2500)
  }

  const ambassadorTier =
    user?.is_ambassador && user?.ambassador_tier ? AMBASSADOR_TIERS[user.ambassador_tier] : null

  const commissionRate = ambassadorTier ? ambassadorTier.commissionRate : 10

  return (
    <Card className="overflow-hidden border-violet-100 shadow-sm">
      <CardHeader className="bg-gradient-to-r from-violet-50/70 via-white to-pink-50/40 pb-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg font-black text-zinc-900 flex items-center gap-2">
                <Share2 className="h-5 w-5 text-[#4d0cff]" />
                Sistema de Afiliados e Indicações
              </CardTitle>
              {user?.is_ambassador && (
                <Badge className="bg-gradient-to-r from-amber-500 to-yellow-400 font-bold text-white border-0">
                  <Award className="mr-1 h-3 w-3" />
                  Embaixador {ambassadorTier?.label || 'Oficial'}
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs text-zinc-500 mt-1">
              Divulgue seu link exclusivo. Quando um convidado entrar e assinar ou comprar no
              Ctlabs, você recebe {commissionRate}% de comissão simulada.
            </CardDescription>
          </div>

          <Link to="/embaixadores">
            <Button
              variant="outline"
              size="sm"
              className="text-xs font-bold border-violet-200 text-[#4d0cff] hover:bg-violet-50"
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
              Programa de Embaixadores
              <ExternalLink className="ml-1 h-3 w-3" />
            </Button>
          </Link>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {/* Aviso de Simulação */}
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-3 text-xs text-amber-800 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>Ambiente 100% Simulado:</strong> comissões, saldo Ctlabs Cash e taxas de
            conversão são demonstrativos para criadores no ambiente beta.
          </span>
        </div>

        {/* Link e Código Copiável */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-zinc-600">
            Seu Link e Código de Afiliado
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Input
                readOnly
                value={summary?.affiliateLink || 'Carregando link...'}
                className="bg-zinc-50 font-mono text-xs text-zinc-700 pr-24 select-all"
              />
              <span className="absolute right-3 top-2 rounded bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-black text-[#4d0cff]">
                CÓD: {summary?.affiliateCode || '...'}
              </span>
            </div>
            <Button
              onClick={handleCopy}
              className="h-10 bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc] sm:w-auto"
            >
              {copied ? (
                <>
                  <Check className="mr-1.5 h-4 w-4 text-emerald-300" />
                  Copiado!
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-4 w-4" />
                  Copiar Link
                </>
              )}
            </Button>
          </div>
          <p className="text-[11px] text-zinc-400">
            Dica: envie seu link no WhatsApp, redes sociais ou na bio para cadastrar novos
            seguidores.
          </p>
        </div>

        {/* Métricas Resumidas */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Membros Indicados</span>
              <Users className="h-4 w-4 text-violet-500" />
            </div>
            <p className="mt-2 text-2xl font-black text-zinc-900">{summary?.totalReferrals || 0}</p>
            <span className="text-[11px] text-zinc-400">cadastros confirmados</span>
          </div>

          <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Comissão Atual</span>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-black text-emerald-600">{commissionRate}%</p>
            <span className="text-[11px] text-zinc-400">
              {user?.is_ambassador ? `Nível ${ambassadorTier?.label}` : 'taxa padrão de afiliado'}
            </span>
          </div>

          <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Ganho (Simulado)</span>
              <DollarSign className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-black text-zinc-900">
              {formatBRL(summary?.totalEarningsCents || 0)}
            </p>
            <span className="text-[11px] text-zinc-400">
              em {summary?.earnings.length || 0} conversões
            </span>
          </div>
        </div>

        {/* Lista de Membros Indicados */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
            Últimos Membros Cadastrados ({summary?.referrals.length || 0})
          </h4>

          {loading ? (
            <p className="text-xs text-zinc-400 py-3 text-center">Carregando indicações...</p>
          ) : !summary?.referrals.length ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
              Nenhum membro cadastrado com seu link ainda. Compartilhe seu código para começar!
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-100 bg-white">
              {summary.referrals.slice(0, 5).map((ref: AffiliateReferral) => {
                const referredUser = ref.expand?.referred_user
                return (
                  <div key={ref.id} className="flex items-center justify-between p-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <ProfileAvatar user={referredUser} className="h-8 w-8 text-[11px]" />
                      <div>
                        <p className="font-bold text-zinc-800">
                          {referredUser?.name || referredUser?.username || 'Membro Convidado'}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          @{referredUser?.username || 'usuario'} •{' '}
                          {new Date(ref.created).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="bg-violet-50 text-[10px] text-violet-700">
                      Cadastrado
                    </Badge>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Lista de Conversões e Comissões */}
        {summary && summary.earnings.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
              Histórico de Comissões Simuladas ({summary.earnings.length})
            </h4>
            <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-100 bg-white">
              {summary.earnings.slice(0, 5).map((earn: AffiliateEarning) => {
                const buyer = earn.expand?.buyer
                return (
                  <div key={earn.id} className="flex items-center justify-between p-3 text-xs">
                    <div>
                      <p className="font-bold text-zinc-800">
                        {earn.description || `Comissão de ${earn.action_type}`}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {buyer ? `Comprador: @${buyer.username || buyer.name}` : 'Membro indicado'}{' '}
                        • {new Date(earn.created).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-emerald-600">
                        +{formatBRL(earn.commission_cents)}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        ({earn.commission_rate}% de {formatBRL(earn.original_amount_cents)})
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default CreatorAffiliateSection
