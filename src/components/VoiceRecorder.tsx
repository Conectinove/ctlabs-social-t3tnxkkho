import { useState, useRef, useEffect } from 'react'
import { Mic, Square, Trash2, Send, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface VoiceRecorderProps {
  onSend: (audioBlob: Blob, durationSec: number) => Promise<void> | void
  disabled?: boolean
  className?: string
  buttonClassName?: string
}

export default function VoiceRecorder({
  onSend,
  disabled = false,
  className,
  buttonClassName,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const secondsCountRef = useRef(0)

  // Limpeza de recursos ao desmontar
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [])

  const startRecording = async () => {
    setErrorMessage(null)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage('Seu navegador não suporta gravação de áudio.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : ''

      const options = mimeType ? { mimeType } : undefined
      const mediaRecorder = new MediaRecorder(stream, options)
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data)
        }
      }

      mediaRecorder.start(100)
      setIsRecording(true)
      setRecordSeconds(0)
      secondsCountRef.current = 0

      timerRef.current = setInterval(() => {
        secondsCountRef.current += 1
        setRecordSeconds(secondsCountRef.current)
      }, 1000)
    } catch (err: any) {
      console.error('Erro ao acessar microfone:', err)
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErrorMessage(
          'Permissão de microfone negada. Permita o microfone no navegador para gravar.',
        )
      } else {
        setErrorMessage('Não foi possível iniciar o microfone. Verifique as permissões.')
      }
    }
  }

  const cleanupStreams = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  const cancelRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null
      mediaRecorderRef.current.stop()
    }
    cleanupStreams()
    chunksRef.current = []
    setIsRecording(false)
    setRecordSeconds(0)
    secondsCountRef.current = 0
  }

  const finishAndSend = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return

    setIsSubmitting(true)
    const rec = mediaRecorderRef.current
    const duration = secondsCountRef.current

    rec.onstop = async () => {
      cleanupStreams()
      const mime = rec.mimeType || 'audio/webm'
      const blob = new Blob(chunksRef.current, { type: mime })
      chunksRef.current = []
      setIsRecording(false)
      setRecordSeconds(0)
      secondsCountRef.current = 0

      try {
        await onSend(blob, duration)
      } catch (err) {
        console.error('Erro ao enviar áudio:', err)
      } finally {
        setIsSubmitting(false)
      }
    }

    rec.stop()
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  if (isRecording) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 flex-1 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-full px-3 py-1 text-xs animate-in fade-in',
          className,
        )}
      >
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
        </span>

        <span className="font-bold text-red-600 dark:text-red-400 tabular-nums">
          Gravando {formatTimer(recordSeconds)}
        </span>

        <span className="text-[11px] text-zinc-500 flex-1 hidden sm:inline truncate">
          Fale no microfone...
        </span>

        <div className="flex items-center gap-1 ml-auto">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={cancelRecording}
            disabled={isSubmitting}
            className="h-8 w-8 p-0 rounded-full text-zinc-500 hover:text-red-600 hover:bg-red-100 dark:hover:bg-red-900/40"
            title="Cancelar gravação"
          >
            <Trash2 className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={finishAndSend}
            disabled={isSubmitting}
            className="h-8 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-3 flex items-center gap-1.5"
            title="Enviar mensagem de voz"
          >
            {isSubmitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>Enviar</span>
              </>
            )}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('relative inline-flex items-center', className)}>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={startRecording}
        disabled={disabled}
        className={cn(
          'h-10 w-10 shrink-0 rounded-full text-zinc-500 hover:text-[#4d0cff] hover:bg-violet-50 transition',
          buttonClassName,
        )}
        title="Gravar mensagem de voz"
      >
        <Mic className="h-5 w-5" />
      </Button>

      {errorMessage && (
        <div className="absolute bottom-full mb-2 left-0 z-50 w-64 rounded-lg bg-red-600 text-white text-[11px] p-2 shadow-lg leading-tight">
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="mt-1 font-bold underline hover:text-red-100 block"
          >
            Fechar
          </button>
        </div>
      )}
    </div>
  )
}
