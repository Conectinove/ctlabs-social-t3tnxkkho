import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  BookOpen,
  HelpCircle,
  Plug,
  Lightbulb,
  Video,
  Image as ImageIcon,
  AudioLines,
  Box,
  FileText,
} from 'lucide-react'

const MODE_GUIDE: { icon: React.ReactNode; title: string; desc: string }[] = [
  {
    icon: <ImageIcon className="h-4 w-4 text-sky-500" />,
    title: 'Imagem',
    desc: 'Gera imagens de verdade via IA. Escreva o que você quer ver, escolha o modelo e clique em Gerar.',
  },
  {
    icon: <Video className="h-4 w-4 text-violet-500" />,
    title: 'Vídeo',
    desc: 'Não renderiza vídeo nesta plataforma — entrega um ROTEIRO/STORYBOARD com cenas, narração e sugestões visuais, salvo no canvas.',
  },
  {
    icon: <AudioLines className="h-4 w-4 text-emerald-500" />,
    title: 'Áudio',
    desc: 'Não sintetiza voz nesta plataforma — entrega um ROTEIRO DE LOCUÇÃO com pausas, tom e ênfase, salvo no canvas.',
  },
  {
    icon: <Box className="h-4 w-4 text-amber-500" />,
    title: '3D',
    desc: 'Não modela nesta plataforma — entrega um BRIEFING de cena 3D (objetos, materiais, luz, câmeras) salvo no canvas.',
  },
  {
    icon: <FileText className="h-4 w-4 text-rose-500" />,
    title: 'Geral',
    desc: 'Texto aberto: ideias, legendas, roteiros, planos — a IA responde dentro do seu canvas.',
  },
]

const CONNECTION_GUIDE: { title: string; desc: string }[] = [
  {
    title: 'Conectar contas (menu "+")',
    desc: 'O menu "+" abre ferramentas que usam SUAS contas: Google Drive (injeta docs no prompt), SharePoint/OneDrive (injeta arquivos corporativos) e Firecrawl (raspa uma URL e injeta o texto da página). Clique em "Conectar" na primeira vez — autorize na janela que abrir.',
  },
  {
    title: 'Bíblia de história',
    desc: 'Guarde personagens, mundo e regras no seu "Bíblia de história". Ao gerar, o conteúdo é injetado no prompt para manter consistência entre criações.',
  },
  {
    title: 'Skills e Estilos',
    desc: 'Skills preenchem o prompt com comandos prontos; Estilos anexam uma diretriz visual ou de escrita ao prompt. Você pode criar os seus — ficam salvos na sua conta.',
  },
]

const PROMPT_TIPS: string[] = [
  'Descreva o resultado, não só o tema: formato, duração, público e tom.',
  'Use um estilo (aba Estilos) para manter identidade visual entre criações.',
  'Para vídeo/áudio/3D, peça o entregável textual: roteiro, storyboard ou briefing.',
  'Injete contexto real (Drive, SharePoint, Firecrawl) em vez de colar textos longos à mão.',
  'Itere: clique em variações e refine o prompt em vez de começar do zero.',
]

const FAQ: { q: string; a: string }[] = [
  {
    q: 'O Labs gera vídeo de verdade?',
    a: 'Não. A plataforma não renderiza vídeo hoje. A aba Vídeo entrega um roteiro/storyboard completo gerado por IA (cenas numeradas, duração, narração e sugestões visuais), salvo no seu canvas — com um rótulo deixando isso explícito.',
  },
  {
    q: 'E áudio e 3D?',
    a: 'Mesma lógica: Áudio entrega um roteiro de locução com marcações de pausa e tom; 3D entrega um briefing de cena (objetos, materiais, iluminação, câmeras). Nada é simulado como mídia real.',
  },
  {
    q: 'Como conecto minha conta do Drive, SharePoint ou Firecrawl?',
    a: 'Abra o menu "+", escolha a ferramenta e clique em "Conectar". Uma janela pede autorização na sua conta. Depois, os arquivos/páginas ficam disponíveis para injetar no prompt.',
  },
  {
    q: 'Meus skills e estilos ficam salvos?',
    a: 'Sim. Skills e estilos criados por você são salvos na sua conta (banco do app) e aparecem listados sempre que você abrir o diálogo.',
  },
  {
    q: 'O que é a Bíblia de história?',
    a: 'Um repositório do seu universo criativo (personagens, mundo, regras). Ao gerar, ela é injetada no prompt para manter consistência entre criações.',
  },
  {
    q: 'Por que injetar contexto em vez de colar texto?',
    a: 'Contexto injetado (Drive, SharePoint, Firecrawl) chega estruturado ao modelo e mantém o prompt enxuto — geralmente gera resultados mais fiéis do que colar manualmente.',
  },
  {
    q: 'Meus canvases são privados?',
    a: 'Sim: cada canvas é visível apenas para você e aparece em "Recentes" na página do Labs.',
  },
  {
    q: 'Posso usar o resultado comercialmente?',
    a: 'Os textos gerados são seus para usar. Verifique as diretrizes da plataforma para imagens antes de uso comercial.',
  },
]

/**
 * Central de Ajuda do Labs: guia curto dos modelos, como conectar contas,
 * dicas de prompt e FAQ — conteúdo estático do próprio app.
 */
export function LabsHelpDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <HelpCircle className="h-5 w-5 text-violet-600" />
            Central de Ajuda do Labs
          </DialogTitle>
          <DialogDescription className="text-xs">
            O que cada modelo faz, como conectar contas e como escrever prompts melhores.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh] pr-2">
          <div className="space-y-5 pb-2">
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <BookOpen className="h-3.5 w-3.5" /> O que cada modelo entrega
              </h3>
              <div className="space-y-1.5">
                {MODE_GUIDE.map((m) => (
                  <div
                    key={m.title}
                    className="flex items-start gap-2.5 rounded-lg border border-zinc-200 p-2.5 text-xs dark:border-zinc-800"
                  >
                    <span className="mt-0.5 shrink-0">{m.icon}</span>
                    <div>
                      <p className="font-bold text-zinc-800 dark:text-zinc-200">{m.title}</p>
                      <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">{m.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <Plug className="h-3.5 w-3.5" /> Conectando suas contas e contexto
              </h3>
              <div className="space-y-1.5">
                {CONNECTION_GUIDE.map((c) => (
                  <div
                    key={c.title}
                    className="rounded-lg border border-zinc-200 p-2.5 text-xs dark:border-zinc-800"
                  >
                    <p className="font-bold text-zinc-800 dark:text-zinc-200">{c.title}</p>
                    <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">{c.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <Lightbulb className="h-3.5 w-3.5" /> Dicas de prompt
              </h3>
              <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
                {PROMPT_TIPS.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>

            <section>
              <h3 className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <HelpCircle className="h-3.5 w-3.5" /> Perguntas frequentes
              </h3>
              <Accordion type="single" collapsible>
                {FAQ.map((f, i) => (
                  <AccordionItem key={i} value={`faq-${i}`}>
                    <AccordionTrigger className="text-left text-xs font-bold text-zinc-800 dark:text-zinc-200">
                      {f.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-xs text-zinc-500 dark:text-zinc-400">
                      {f.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
