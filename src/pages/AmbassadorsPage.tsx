import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import PageHeader from '@/components/PageHeader'
import {
  Award,
  Sparkles,
  CheckCircle2,
  Users,
  TrendingUp,
  Share2,
  Copy,
  Check,
  Send,
  Loader2,
  ShieldCheck,
  Gift,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import {
  AMBASSADOR_TIERS,
  getMyAmbassadorApplication,
  applyForAmbassador,
  getAffiliateSummary,
  AffiliateSummary,
} from '@/services/affiliates'
import { AmbassadorApplication, AmbassadorTier } from '@/types'
import { Link } from 'react-router-dom'

export function AmbassadorsPage() {
  const { user, refreshUser } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()

  const [application, setApplication] = useState<AmbassadorApplication | null>(null)
  const [summary, setSummary] = useState<AffiliateSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [motivation, setMotivation] = useState('')
  const [socialLinks, setSocialLinks] = useState('')
  const [copied, setCopied] = useState(false)

  const loadData = async () => {
    if (!user) {
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      const [app, aff] = await Promise.all([
        getMyAmbassadorApplication(user.id),
        getAffiliateSummary(user.id),
      ])
      setApplication(app)
      setSummary(aff)
    } catch (err) {
      console.error('Erro ao carregar dados de embaixador:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id])

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      openAuth('register')
      return
    }

    if (!motivation.trim()) {
      toast({
        title: 'Preencha a motivação',
        description: 'Conte-nos por que você gostaria de ser um embaixador do Ctlabs.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSubmitting(true)
      const app = await applyForAmbassador({
        userId: user.id,
        motivation: motivation.trim(),
        socialLinks: socialLinks.trim(),
      })
      setApplication(app)
      await refreshUser()
      await loadData()
      toast({
        title: 'Candidatura Aprovada!',
        description:
          'Parabéns! Você agora é um Embaixador oficial do Ctlabs Social. Seu badge foi adicionado ao seu perfil!',
      })
    } catch (err) {
      toast({
        title: 'Erro na candidatura',
        description: 'Ocorreu um problema ao enviar. Tente novamente mais tarde.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopyLink = () => {
    if (!summary?.affiliateLink) return
    navigator.clipboard.writeText(summary.affiliateLink)
    setCopied(true)
    toast({
      title: 'Link copiado!',
      description: 'Link de indicação oficial copiado para a área de transferência.',
    })
    setTimeout(() => setCopied(false), 2000)
  }

  const currentTier: AmbassadorTier = (user?.ambassador_tier as AmbassadorTier) || 'bronze'
  const isAmbassador = Boolean(user?.is_ambassador)
  const referralsCount = summary?.totalReferrals || 0

  // Cálculo de progresso para o próximo nível
  let nextTierName = 'Ouro'
  let targetReferrals = 10
  if (currentTier === 'bronze') {
    nextTierName = 'Prata'
    targetReferrals = 3
  } else if (currentTier === 'prata') {
    nextTierName = 'Ouro'
    targetReferrals = 10
  }

  const progressPercent = Math.min(100, Math.round((referralsCount / targetReferrals) * 100))

  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200/80 bg-white pb-16">
      <PageHeader
        title="Programa de Embaixadores Ctlabs"
        subtitle="Represente a comunidade Ctlabs, convide criadores e público, suba de nível e ganhe comissões simuladas exclusivas"
        back
      />

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#4d0cff] via-[#3d00dc] to-[#1e006c] p-6 text-white sm:p-8">
        <div className="relative z-10 max-w-2xl space-y-4">
          <Badge className="bg-white/20 text-white backdrop-blur-sm hover:bg-white/30 border-0 font-bold">
            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-300" />
            Comunidade de Criadores
          </Badge>
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
            Seja a voz e a liderança do Ctlabs Social
          </h2>
          <p className="text-sm text-violet-100 sm:text-base">
            Embaixadores têm destaque na plataforma, recebem badge verificado de prestígio em seus
            perfis e comissões simuladas de até 20% em todas as ações de membros indicados.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!isAmbassador ? (
              <a href="#candidatura">
                <Button className="h-11 rounded-full bg-white font-bold text-[#4d0cff] shadow-lg hover:bg-violet-50">
                  Candidatar-se Agora
                </Button>
              </a>
            ) : (
              <Badge className="bg-emerald-500/90 text-white px-3 py-1.5 text-xs font-black">
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                Você é Embaixador {AMBASSADOR_TIERS[currentTier]?.label}!
              </Badge>
            )}
            <Link to="/buscar">
              <Button variant="ghost" className="h-11 text-white hover:bg-white/10 font-medium">
                Ver outros criadores
              </Button>
            </Link>
          </div>
        </div>

        <div className="absolute -right-8 -bottom-10 hidden sm:block opacity-15">
          <Award className="h-64 w-64 text-white" />
        </div>
      </div>

      {/* Aviso de Simulação */}
      <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-amber-800 flex items-center gap-2.5">
        <ShieldCheck className="h-5 w-5 shrink-0 text-amber-600" />
        <span>
          <strong>Programa e Comissões 100% Simulados:</strong> todas as taxas de remuneração,
          recompensas e saldos de indicação no Ctlabs Social são recursos ilustrativos do ambiente
          beta.
        </span>
      </div>

      {/* Se o usuário já é embaixador: Dashboard de Desempenho */}
      {isAmbassador && (
        <Card className="border-violet-100 bg-gradient-to-b from-white to-violet-50/20 shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-black text-zinc-900 flex items-center gap-2">
                  <Award className="h-5 w-5 text-amber-500" />
                  Seu Painel de Embaixador ({AMBASSADOR_TIERS[currentTier]?.label})
                </CardTitle>
                <CardDescription className="text-xs text-zinc-500">
                  Acompanhe suas indicações e a evolução de nível no programa.
                </CardDescription>
              </div>
              <Badge
                style={{ backgroundColor: AMBASSADOR_TIERS[currentTier]?.color }}
                className="text-white font-bold"
              >
                {AMBASSADOR_TIERS[currentTier]?.icon} Nível {AMBASSADOR_TIERS[currentTier]?.label}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Barra de Progresso */}
            <div className="rounded-xl border border-zinc-100 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-zinc-700">
                  Progresso para Embaixador {nextTierName}
                </span>
                <span className="font-mono text-zinc-500">
                  {referralsCount} de {targetReferrals} membros indicados
                </span>
              </div>
              <Progress value={progressPercent} className="h-2.5 bg-zinc-100" />
              <p className="text-[11px] text-zinc-400">
                {referralsCount >= targetReferrals
                  ? `Parabéns! Você alcançou o nível ${nextTierName}!`
                  : `Faltam ${Math.max(0, targetReferrals - referralsCount)} indicações para subir de nível e aumentar sua comissão para ${AMBASSADOR_TIERS[currentTier === 'bronze' ? 'prata' : 'ouro']?.commissionRate}%.`}
              </p>
            </div>

            {/* Link de Embaixador */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                Seu Link Oficial de Divulgação
              </label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={summary?.affiliateLink || '...'}
                  className="bg-zinc-50 font-mono text-xs text-zinc-700 select-all"
                />
                <Button
                  onClick={handleCopyLink}
                  className="bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 text-center">
                <p className="text-xs text-zinc-500">Membros Indicados</p>
                <p className="text-xl font-black text-zinc-900">{referralsCount}</p>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 text-center">
                <p className="text-xs text-zinc-500">Taxa de Comissão</p>
                <p className="text-xl font-black text-emerald-600">
                  {AMBASSADOR_TIERS[currentTier]?.commissionRate}%
                </p>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 text-center">
                <p className="text-xs text-zinc-500">Conversões Totais</p>
                <p className="text-xl font-black text-violet-600">
                  {summary?.earnings.length || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Níveis do Programa */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-black text-zinc-900">Níveis e Recompensas Simuladas</h3>
          <p className="text-xs text-zinc-500">
            Quanto mais membros ativos você trouxer para a rede, maior será seu prestígio e sua
            comissão.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(['bronze', 'prata', 'ouro'] as AmbassadorTier[]).map((tierKey) => {
            const tier = AMBASSADOR_TIERS[tierKey]
            const isCurrent = isAmbassador && currentTier === tierKey

            return (
              <Card
                key={tierKey}
                className={`relative overflow-hidden border transition ${
                  isCurrent
                    ? 'border-2 border-[#4d0cff] shadow-md ring-2 ring-violet-500/20'
                    : 'border-zinc-200'
                }`}
              >
                {isCurrent && (
                  <div className="bg-[#4d0cff] py-1 text-center text-[10px] font-black uppercase tracking-wider text-white">
                    Seu Nível Atual
                  </div>
                )}
                <CardHeader className="pb-3 text-center">
                  <div className="mx-auto text-4xl mb-1">{tier.icon}</div>
                  <CardTitle className="text-base font-black text-zinc-900">
                    Embaixador {tier.label}
                  </CardTitle>
                  <p className="text-xs font-semibold text-zinc-500">
                    A partir de {tier.minReferrals} indicações
                  </p>
                  <div className="mt-2 inline-block rounded-full bg-violet-100 px-3 py-1 font-mono text-xs font-black text-[#4d0cff]">
                    {tier.commissionRate}% de comissão
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 pt-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Vantagens:
                  </p>
                  <ul className="space-y-1.5 text-xs text-zinc-600">
                    {tier.rewards.map((rew, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500 mt-0.5" />
                        <span>{rew}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Formulário de Candidatura */}
      {!isAmbassador && (
        <Card id="candidatura" className="border-violet-100 shadow-sm scroll-mt-20">
          <CardHeader>
            <CardTitle className="text-lg font-black text-zinc-900 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#4d0cff]" />
              Formulário de Candidatura
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              A candidatura é avaliada e ativada automaticamente no seu perfil.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!user ? (
              <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center space-y-3">
                <p className="text-sm font-medium text-zinc-600">
                  Você precisa estar conectado no Ctlabs para se candidatar como embaixador.
                </p>
                <Button
                  onClick={() => openAuth('register')}
                  className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
                >
                  Entrar ou Criar Conta
                </Button>
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-700">
                    Por que você quer ser um Embaixador do Ctlabs? *
                  </label>
                  <Textarea
                    required
                    rows={4}
                    value={motivation}
                    onChange={(e) => setMotivation(e.target.value)}
                    placeholder="Conte sobre sua comunidade, público, seus planos de divulgação ou por que você adora a plataforma..."
                    className="text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-700">
                    Links das suas redes sociais / canais (opcional)
                  </label>
                  <Input
                    value={socialLinks}
                    onChange={(e) => setSocialLinks(e.target.value)}
                    placeholder="Instagram, Twitch, YouTube, X, TikTok, Discord..."
                    className="text-xs"
                  />
                </div>

                <Button
                  disabled={submitting}
                  className="h-11 w-full rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enviando candidatura...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Enviar Candidatura
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default AmbassadorsPage
