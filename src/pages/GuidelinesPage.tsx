import {
  ShieldCheck,
  ArrowLeft,
  ExternalLink,
  Flag,
  ShieldAlert,
  HeartHandshake,
  CheckCircle2,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { COMMUNITY_GUIDELINES } from '@/lib/communityGuidelines'
import { useAuth } from '@/contexts/AuthContext'

export const GuidelinesPage = () => {
  const navigate = useNavigate()
  const { user } = useAuth()

  return (
    <div className="mx-auto min-h-screen w-full max-w-[840px] border-x border-zinc-200/80 bg-white pb-16">
      <PageHeader
        title="Diretrizes da Comunidade"
        subtitle="Regras de convivência, segurança e respeito mútuo no Ctlabs Social"
        back
      />

      {/* Hero com destaque */}
      <div className="border-b border-zinc-100 bg-gradient-to-br from-violet-50 via-white to-amber-50/40 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#4d0cff] text-white shadow-md">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#4d0cff]">
              Convivência Saudável
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
              Nosso compromisso com você
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed pt-1">
              O Ctlabs Social foi criado para ser um espaço seguro, acolhedor e dinâmico onde
              criadores, streamers e comunidades possam compartilhar sua paixão sem medo de
              perseguição, spam ou desrespeito.
            </p>
          </div>
        </div>

        {/* Três pilares rápidos */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-3.5 shadow-2xs">
            <p className="text-xs font-black text-zinc-900 flex items-center gap-1.5">
              <HeartHandshake className="h-4 w-4 text-emerald-600" /> Respeito Primeiro
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Zero tolerância com discurso de ódio e perseguição.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-3.5 shadow-2xs">
            <p className="text-xs font-black text-zinc-900 flex items-center gap-1.5">
              <Flag className="h-4 w-4 text-[#4d0cff]" /> Moderação Ativa
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Denúncias analisadas e resolvidas diretamente pela equipe.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-3.5 shadow-2xs">
            <p className="text-xs font-black text-zinc-900 flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-amber-600" /> Proteção Total
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Ferramentas de bloqueio e ocultação imediatas na sua mão.
            </p>
          </div>
        </div>
      </div>

      {/* Lista detalhada das diretrizes */}
      <div className="p-6 sm:p-8 space-y-6">
        <h2 className="text-sm font-black uppercase tracking-wider text-zinc-500">
          Regras fundamentais
        </h2>

        <div className="space-y-4">
          {COMMUNITY_GUIDELINES.map((item, idx) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-xs transition hover:border-[#4d0cff]/40"
              >
                <div className="flex items-start gap-4">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-[#4d0cff] font-black text-sm">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-black text-zinc-900">
                        {idx + 1}. {item.title}
                      </h3>
                    </div>
                    <p className="text-sm text-zinc-600 leading-relaxed">{item.description}</p>

                    <div className="rounded-xl bg-zinc-50 p-3 text-xs space-y-1.5 border border-zinc-100">
                      <p className="font-bold text-zinc-700">Na prática:</p>
                      <ul className="space-y-1 text-zinc-600">
                        {item.examples.map((ex, eIdx) => (
                          <li key={eIdx} className="flex items-start gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                            <span>{ex}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Bloco de ação: Denúncias e Suporte */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 mt-8">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h3 className="text-sm font-black text-zinc-900">Presenciou alguma violação?</h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Você pode denunciar qualquer publicação através do menu <strong>⋯</strong> no canto
                superior direito do post. O autor também pode ser bloqueado instantaneamente com um
                clique para não ter mais contato com você.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/configuracoes')}
                  className="rounded-full text-xs font-bold"
                >
                  Gerenciar Bloqueios nas Configurações
                </Button>
                {user?.is_moderator && (
                  <Button
                    size="sm"
                    onClick={() => navigate('/moderacao')}
                    className="rounded-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
                  >
                    Abrir Painel de Moderação
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé institucional */}
        <div className="border-t border-zinc-100 pt-6 text-center text-xs text-zinc-400 space-y-1">
          <p>Última atualização: Março de 2026</p>
          <p>© Ctlabs Social · Todas as regras valem para todos os membros igualmente.</p>
        </div>
      </div>
    </div>
  )
}

export default GuidelinesPage
