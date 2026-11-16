// Super Agente Criador — aba nova do Labs.
//
// Regra de honestidade: TEXTO via agente nativo (streamAssistantChat) e IMAGEM
// via OPENAI_CREATE_IMAGE (DALL·E 3) pelo conector OpenAI do usuário. Áudio e
// vídeo NÃO existem na plataforma — nada aqui expõe botão dessas mídias.
//
// Padrão de streaming/convite honesto copiado de AiPostPlannerDialog.tsx
// (AssistantChatError 503 => ConnectorButton toolkit="openai").

import { useEffect, useRef, useState } from 'react'
import { toast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { ConnectorButton } from '@/components/skip/ConnectorButton'
import CreatePostDialog, { CreatePostInitialData } from '@/components/CreatePostDialog'
import { streamAssistantChat, AssistantChatError } from '@/services/assistantAgent'
import { execute, listConnectors } from '@/lib/skipConnectors'
import { useAuth } from '@/contexts/AuthContext'
import { useBestTimes, WEEKDAY_LABELS, formatHour, BestTimesAnalysis } from '@/hooks/useBestTimes'
import { extractJson, NOT_CONNECTED_HINT } from '@/components/labs/labsAiJson'
import {
  Sparkles,
  Copy,
  Check,
  CalendarClock,
  PenTool,
  Image as ImageIcon,
  Loader2,
  ExternalLink,
  Plug,
} from 'lucide-react'

interface LabsSuperAgentTabProps {
  /** Ao clicar em "Usar no canvas": leva o usuário ao destino (Estúdio) com o rascunho gravado. */
  onUseInCanvas?: () => void
}

interface ContentPackage {
  title: string
  caption: string
  postText: string
  hashtags: string[]
}

type Phase = 'idle' | 'generating' | 'ready' | 'error'

function parseAssistantError(err: unknown): { needsConnect: boolean; message: string } {
  if (err instanceof AssistantChatError) {
    return {
      needsConnect: err.status === 503,
      message: err.message || 'Não foi possível falar com a IA agora.',
    }
  }
  return {
    needsConnect: false,
    message: err instanceof Error ? err.message : String(err),
  }
}

function HonestInvite({ retry }: { retry: () => void }) {
  return (
    <div className="rounded-lg border border-dashed p-4 text-sm">
      <div className="mb-2 flex items-center gap-2 font-medium">
        <Plug className="h-4 w-4" /> Conecte o OpenAI para usar o Super Agente
      </div>
      <p className="mb-3 text-muted-foreground">
        {NOT_CONNECTED_HINT} O Super Agente Criador gera conteúdo REAL com o modelo de texto e o
        DALL·E 3 da sua conta OpenAI conectada. Nada é simulado — sem a conexão, não há geração.
      </p>
      <ConnectorButton toolkit="openai" name="OpenAI" onConnected={retry} />
    </div>
  )
}

export default function LabsSuperAgentTab({ onUseInCanvas }: LabsSuperAgentTabProps) {
  const { user } = useAuth()
  const { analysis, loading: loadingTimes } = useBestTimes(user?.id)
  const [briefing, setBriefing] = useState('')
  const [tone, setTone] = useState('informal')
  const [phase, setPhase] = useState<Phase>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [needsConnect, setNeedsConnect] = useState(false)
  const [pkg, setPkg] = useState<ContentPackage | null>(null)
  const [imageUrl, setImageUrl] = useState('')
  const [imageBusy, setImageBusy] = useState(false)
  const [imageError, setImageError] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [postDialogData, setPostDialogData] = useState<CreatePostInitialData | null>(null)
  const [postDialogOpen, setPostDialogOpen] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [connected, setConnected] = useState<boolean | null>(null)

  // Status real do conector OpenAI do usuário (nenhum valor presumido).
  useEffect(() => {
    let cancelled = false
    listConnectors()
      .then((all) => {
        if (!cancelled)
          setConnected(all.find((c) => c.toolkit === 'openai')?.status === 'connected')
      })
      .catch(() => {
        if (!cancelled) setConnected(false)
      })
    return () => {
      cancelled = true
    }
  }, [postDialogOpen])

  async function generate() {
    if (!briefing.trim()) {
      toast({ title: 'Descreva o que você quer criar primeiro.' })
      return
    }
    setPhase('generating')
    setErrorMsg('')
    setNeedsConnect(false)
    setPkg(null)
    setImageUrl('')
    setImageError('')
    try {
      const times = describeTimes(analysis)
      const prompt = [
        'Você é o Super Agente Criador do Ctlabs Social, especialista em conteúdo para redes sociais.',
        'Gere um PACOTE DE CONTEÚDO com base no briefing do usuário.',
        `Tom desejado: ${tone}.`,
        times ? `Histórico real de horários do usuário: ${times}` : 'Sem histórico de horários.',
        '',
        'Responda APENAS com JSON válido neste formato:',
        '{"title": "título curto", "caption": "legenda para redes sociais (1-2 frases)", "postText": "texto completo do post (2-4 parágrafos)", "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"]}',
        '',
        `Briefing: ${briefing.trim()}`,
      ].join('\n')

      let full = ''
      await streamAssistantChat({
        message: prompt,
        conversationId: null,
        onToken: (tok) => {
          full += tok
        },
      })

      const parsed = extractJson(full) as Partial<ContentPackage> | null
      if (!parsed || !parsed.title || !parsed.postText) {
        throw new Error('A resposta da IA não veio no formato esperado. Tente novamente.')
      }
      setPkg({
        title: String(parsed.title),
        caption: String(parsed.caption || ''),
        postText: String(parsed.postText),
        hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.map(String).slice(0, 8) : [],
      })
      setPhase('ready')
    } catch (err: unknown) {
      const { needsConnect: nc, message } = parseAssistantError(err)
      setNeedsConnect(nc)
      setErrorMsg(message)
      setPhase('error')
    }
  }

  async function generateImage() {
    if (!pkg) return
    setImageBusy(true)
    setImageError('')
    try {
      const imagePrompt = `Ilustração profissional para post de rede social. Tema: ${briefing.trim() || pkg.title}. Estilo clean, cores vibrantes, alta qualidade, sem texto na imagem.`
      const res = await execute('OPENAI_CREATE_IMAGE', {
        model: 'dall-e-3',
        prompt: imagePrompt,
        n: 1,
        size: '1024x1024',
        quality: 'standard',
      })
      if (!res.successful) {
        throw new Error(res.error || 'A OpenAI não retornou a imagem.')
      }
      const d = res.data as { url?: string; image_url?: string; data?: { url?: string }[] } | null
      const url =
        (d && typeof d.url === 'string' && d.url) ||
        (d && typeof d.image_url === 'string' && d.image_url) ||
        (Array.isArray(d?.data) && typeof d.data[0]?.url === 'string' && d.data[0].url) ||
        ''
      if (!url) throw new Error('A geração não retornou uma URL de imagem.')
      setImageUrl(url)
    } catch (err: unknown) {
      setImageError(err instanceof Error ? err.message : String(err))
    } finally {
      setImageBusy(false)
    }
  }

  function copyItem(key: string, value: string) {
    navigator.clipboard.writeText(value).then(
      () => {
        setCopied(key)
        if (copyTimer.current) clearTimeout(copyTimer.current)
        copyTimer.current = setTimeout(() => setCopied(null), 1800)
      },
      () => toast({ title: 'Não foi possível copiar.' }),
    )
  }

  function useInCanvas() {
    if (!pkg) return
    const canvasText = [pkg.title, '', pkg.postText, '', pkg.hashtags.join(' ')]
      .filter(Boolean)
      .join('\n')
    try {
      sessionStorage.setItem('labs_superagent_canvas_draft', canvasText)
      sessionStorage.setItem('labs_superagent_open_canvas', '1')
      // Leva o usuário ao destino agora: o Estúdio consome o sinal/rascunho
      // (LabsPage preenche o prompt e limpa o sinal ao ficar ativo).
      if (onUseInCanvas) {
        onUseInCanvas()
        toast({
          title: 'Pronto para o canvas!',
          description: 'Você está no Estúdio — o conteúdo do pacote já está no prompt.',
        })
        return
      }
      toast({
        title: 'Pronto para o canvas!',
        description: 'Abra um canvas no Labs Studio — o conteúdo será preenchido automaticamente.',
      })
    } catch {
      toast({ title: 'Não foi possível preparar o canvas.' })
    }
  }

  function openCreatePost() {
    if (!pkg) return
    const text = [pkg.postText, '', pkg.hashtags.join(' ')].filter(Boolean).join('\n')
    // Caminho real: CreatePostDialog aceita imagem via initialData.gifUrl (tipo 'gif'),
    // renderizada pelo PostCard como gif_url. Só entra quando há imagem gerada.
    setPostDialogData({
      suggestedText: text,
      type: imageUrl ? 'gif' : 'text',
      gifUrl: imageUrl || undefined,
    })
    setPostDialogOpen(true)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" /> Super Agente Criador
        </h2>
        <p className="text-sm text-muted-foreground">
          Descreva o que você quer e receba um pacote completo: título, legenda, texto do post,
          hashtags e os melhores horários reais do seu histórico para agendar. Geração de imagem
          real via DALL·E 3 (OpenAI conectada). Áudio e vídeo não estão disponíveis nesta
          plataforma.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Briefing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="superagent-briefing">O que você quer criar?</Label>
            <Textarea
              id="superagent-briefing"
              placeholder="Ex.: anúncio do meu novo curso de edição de vídeos, com ganchos para o público iniciante…"
              value={briefing}
              onChange={(e) => setBriefing(e.target.value)}
              rows={4}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="superagent-tone">Tom</Label>
            <Input
              id="superagent-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="informal, formal, divertido…"
            />
          </div>
          <Button onClick={generate} disabled={phase === 'generating' || !briefing.trim()}>
            {phase === 'generating' ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gerando pacote…
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" /> Gerar pacote de conteúdo
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {phase === 'error' && errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
        </div>
      )}
      {needsConnect && <HonestInvite retry={generate} />}

      {phase === 'generating' && (
        <div className="space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-12 w-1/2" />
        </div>
      )}

      {phase === 'ready' && pkg && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Pacote gerado</CardTitle>
              <Badge variant="secondary">
                <Sparkles className="mr-1 h-3 w-3" /> IA real · OpenAI
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium">Título</span>
                  <Button variant="ghost" size="sm" onClick={() => copyItem('title', pkg.title)}>
                    {copied === 'title' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-sm">{pkg.title}</p>
              </div>
              <Separator />
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium">Legenda</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyItem('caption', pkg.caption)}
                  >
                    {copied === 'caption' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">{pkg.caption || '—'}</p>
              </div>
              <Separator />
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium">Texto do post</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyItem('postText', pkg.postText)}
                  >
                    {copied === 'postText' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="whitespace-pre-wrap text-sm">{pkg.postText}</p>
              </div>
              <Separator />
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium">Hashtags</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyItem('hashtags', pkg.hashtags.join(' '))}
                  >
                    {copied === 'hashtags' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {pkg.hashtags.map((tag, i) => (
                    <Badge key={i} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <BestTimesPanel analysis={analysis} loading={loadingTimes} />

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <ImageIcon className="h-4 w-4" /> Imagem do post (DALL·E 3)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {imageBusy && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Gerando imagem real via OpenAI…
                </div>
              )}
              {imageError && <p className="text-sm text-red-600">{imageError}</p>}
              {imageUrl ? (
                <div className="space-y-2">
                  <img
                    src={imageUrl}
                    alt="Imagem gerada para o post"
                    className="max-h-80 rounded-lg border object-contain"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyItem('imageUrl', imageUrl)}
                    >
                      {copied === 'imageUrl' ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      Copiar URL
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <a href={imageUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" /> Abrir original
                      </a>
                    </Button>
                  </div>
                </div>
              ) : (
                !imageBusy && (
                  <Button variant="outline" onClick={generateImage} disabled={!connected}>
                    <ImageIcon className="mr-2 h-4 w-4" /> Gerar imagem
                  </Button>
                )
              )}
              {!connected && (
                <p className="text-xs text-muted-foreground">
                  Conecte o OpenAI (acima) para habilitar a geração de imagem real.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button onClick={openCreatePost}>
              <PenTool className="mr-2 h-4 w-4" /> Criar post preenchido
            </Button>
            <Button variant="outline" onClick={useInCanvas}>
              <PenTool className="mr-2 h-4 w-4" /> Usar no canvas
            </Button>
          </div>
        </div>
      )}

      <CreatePostDialog
        open={postDialogOpen}
        onOpenChange={setPostDialogOpen}
        initialData={postDialogData}
      />
    </div>
  )
}

function describeTimes(analysis: BestTimesAnalysis | null): string {
  if (!analysis || !analysis.hasEnoughHistory) return ''
  const parts: string[] = []
  if (analysis.bestDay) parts.push(`melhor dia: ${WEEKDAY_LABELS[analysis.bestDay.dayOfWeek]}`)
  if (analysis.bestHour) parts.push(`melhor hora: ${formatHour(analysis.bestHour.hour)}`)
  for (const slot of analysis.bestSlots) {
    parts.push(`${WEEKDAY_LABELS[slot.dayOfWeek]} às ${formatHour(slot.hour)}`)
  }
  return parts.join('; ')
}

function BestTimesPanel({
  analysis,
  loading,
}: {
  analysis: BestTimesAnalysis | null
  loading: boolean
}) {
  if (loading) return <Skeleton className="h-20 w-full" />
  if (!analysis || !analysis.hasEnoughHistory) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarClock className="h-4 w-4" /> Melhores horários
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Seu histórico ainda não tem posts publicados suficientes para prever horários reais.
            Publique mais posts e volte — nada é inventado.
          </p>
        </CardContent>
      </Card>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarClock className="h-4 w-4" /> Melhores horários (do seu histórico real)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {analysis.bestDay && (
          <p>
            Melhor dia: <strong>{WEEKDAY_LABELS[analysis.bestDay.dayOfWeek]}</strong>
          </p>
        )}
        {analysis.bestHour && (
          <p>
            Melhor hora: <strong>{formatHour(analysis.bestHour.hour)}</strong>
          </p>
        )}
        {analysis.bestSlots.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {analysis.bestSlots.map((slot, i) => (
              <Badge key={i} variant="secondary">
                {WEEKDAY_LABELS[slot.dayOfWeek]} {formatHour(slot.hour)}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
