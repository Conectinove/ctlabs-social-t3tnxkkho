import {
  ShieldCheck,
  Flag,
  ShieldAlert,
  HeartHandshake,
  CheckCircle2,
  Lock,
  ChevronDown,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { COMMUNITY_SECTIONS, COMMUNITY_GUIDELINES } from '@/lib/communityGuidelines'
import { useAuth } from '@/contexts/AuthContext'

export const GuidelinesPage = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [selectedSection, setSelectedSection] = useState<string>('todos')

  const filteredSections =
    selectedSection === 'todos'
      ? COMMUNITY_SECTIONS
      : COMMUNITY_SECTIONS.filter((sec) => sec.id === selectedSection)

  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200/80 bg-white pb-16">
      <PageHeader
        title="Diretrizes da Comunidade"
        subtitle="Regras oficiais de convivência, segurança, marketplace e respeito no Ctlabs Social"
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
              Regulamento Oficial da Comunidade
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
              Nosso compromisso com você
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed pt-1">
              O Ctlabs Social foi criado para ser um espaço seguro, acolhedor e dinâmico onde
              criadores, streamers, membros e comunidades possam compartilhar sua paixão sem medo de
              perseguição, spam, golpes ou desrespeito.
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
              Zero tolerância com discurso de ódio, assédio em lives e flood.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-3.5 shadow-2xs">
            <p className="text-xs font-black text-zinc-900 flex items-center gap-1.5">
              <Flag className="h-4 w-4 text-[#4d0cff]" /> Moderação Ativa
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Denúncias analisadas e resolvidas diretamente pela equipe no painel oficial.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white/80 p-3.5 shadow-2xs">
            <p className="text-xs font-black text-zinc-900 flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-amber-600" /> Proteção Total
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Combate a golpes, respeito aos direitos autorais e bloqueio imediato.
            </p>
          </div>
        </div>
      </div>

      {/* Navegação Rápida por Categoria */}
      <div className="border-b border-zinc-100 bg-zinc-50/70 p-4 sm:px-8">
        <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2.5">
          Filtrar por Seção:
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={selectedSection === 'todos' ? 'default' : 'outline'}
            onClick={() => setSelectedSection('todos')}
            className={`rounded-full text-xs font-bold ${
              selectedSection === 'todos' ? 'bg-[#4d0cff] text-white hover:bg-[#3d09cc]' : ''
            }`}
          >
            Todas as regras ({COMMUNITY_GUIDELINES.length})
          </Button>
          {COMMUNITY_SECTIONS.map((sec) => (
            <Button
              key={sec.id}
              size="sm"
              variant={selectedSection === sec.id ? 'default' : 'outline'}
              onClick={() => setSelectedSection(sec.id)}
              className={`rounded-full text-xs font-bold ${
                selectedSection === sec.id ? 'bg-[#4d0cff] text-white hover:bg-[#3d09cc]' : ''
              }`}
            >
              {sec.title.split(',')[0]} ({sec.items.length})
            </Button>
          ))}
        </div>
      </div>

      {/* Seções organizadas */}
      <div className="p-6 sm:p-8 space-y-8">
        {filteredSections.map((section) => {
          const SecIcon = section.icon
          return (
            <div key={section.id} className="space-y-4">
              <div className="flex items-center gap-3 border-b border-zinc-100 pb-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-violet-100 text-[#4d0cff]">
                  <SecIcon className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-black text-zinc-900">{section.title}</h2>
                  <p className="text-xs text-zinc-500">{section.description}</p>
                </div>
              </div>

              <div className="space-y-4">
                {section.items.map((item, idx) => {
                  const ItemIcon = item.icon
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-xs transition hover:border-[#4d0cff]/40"
                    >
                      <div className="flex items-start gap-4">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-[#4d0cff] font-black text-sm border border-violet-100">
                          <ItemIcon className="h-5 w-5" />
                        </div>
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <h3 className="text-base font-black text-zinc-900">{item.title}</h3>
                          </div>
                          <p className="text-sm text-zinc-600 leading-relaxed">
                            {item.description}
                          </p>

                          <div className="rounded-xl bg-zinc-50 p-3.5 text-xs space-y-1.5 border border-zinc-100">
                            <p className="font-bold text-zinc-700">Como aplicar no dia a dia:</p>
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
            </div>
          )
        })}

        {/* Bloco explicativo sobre o Processo de Denúncia */}
        <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-5 mt-8">
          <div className="flex items-start gap-3">
            <Flag className="h-6 w-6 text-[#4d0cff] shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h3 className="text-sm font-black text-zinc-900">
                Como funciona o fluxo de moderação?
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Ao presenciar qualquer violação, abra o menu <strong>⋯</strong> do post ou perfil e
                selecione <strong>Denunciar</strong>. O item é encaminhado para a fila de moderação,
                onde o conteúdo é avaliado para remoção imediata e sanção à conta. Para proteção
                pessoal imediata, o botão <strong>Bloquear</strong> interrompe qualquer contato ou
                visualização mútua.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/configuracoes')}
                  className="rounded-full text-xs font-bold"
                >
                  Gerenciar Usuários Bloqueados
                </Button>
                {user?.is_moderator && (
                  <Button
                    size="sm"
                    onClick={() => navigate('/moderacao')}
                    className="rounded-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
                  >
                    Acessar Painel de Moderação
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
