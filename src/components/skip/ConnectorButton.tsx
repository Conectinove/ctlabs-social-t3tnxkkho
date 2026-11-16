import { useEffect, useState } from 'react'

import {
  ConnectPopupBlockedError,
  connect,
  disconnect,
  listConnectors,
  type ConnectorStatus,
} from '../../lib/skipConnectors'

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Depois do connect, o usuário pode ter voltado do consentimento já conectado
 * (não-frame: redirect na mesma aba) — confirma o status antes de avisar.
 * No frame, o foco na janela reaciona o efeito de status; aqui cobrimos o
 * caso do redirect, chamando onConnected apenas se ficou de fato conectado.
 */
const onConnectedAfterConnect = async (
  toolkit: string,
  onConnected?: () => void,
): Promise<void> => {
  if (!onConnected) return
  try {
    const all = await listConnectors()
    if (all.find((c) => c.toolkit === toolkit)?.status === 'connected') onConnected()
  } catch {
    // status não confirmado: o efeito de foco cobre a UI; sem callback falso
  }
}

/** Connect / reconnect / disconnect one toolkit for the signed-in user. */
export function ConnectorButton({
  toolkit,
  name,
  className,
  onConnected,
  onDisconnected,
}: {
  toolkit: string
  name: string
  className?: string
  /** Chamado após o connect bem-sucedido (volta da tela de consentimento). */
  onConnected?: () => void
  /** Chamado após o disconnect bem-sucedido. */
  onDisconnected?: () => void
}) {
  const [status, setStatus] = useState<ConnectorStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The consent page, when the browser blocked opening it: offered as a link.
  const [blockedUrl, setBlockedUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    // Another toolkit: forget the previous one's status (the button stays
    // disabled until this one's arrives) so a click can't act on stale state.
    setStatus(null)
    setError(null)
    listConnectors()
      .then((all) => {
        if (!cancelled) setStatus(all.find((c) => c.toolkit === toolkit)?.status ?? null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorText(e))
      })
    return () => {
      cancelled = true
    }
  }, [toolkit])

  // Back from the consent window (a framed app connects in a new one): refresh
  // the status in place, without resetting it, so the button shows the change.
  useEffect(() => {
    let cancelled = false
    const refresh = () => {
      listConnectors()
        .then((all) => {
          if (!cancelled) setStatus(all.find((c) => c.toolkit === toolkit)?.status ?? null)
        })
        .catch(() => {
          // The next click or load reports it; a background refresh must not.
        })
    }
    window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      window.removeEventListener('focus', refresh)
    }
  }, [toolkit])

  const onClick = async () => {
    setBusy(true)
    setError(null)
    setBlockedUrl(null)
    try {
      if (status === 'connected') {
        await disconnect(toolkit)
        setStatus('not_connected')
        onDisconnected?.()
      } else {
        await connect(toolkit)
        // O consentimento volta por redirect/popup; ao focar a janela o status
        // é recarregado e o onConnected dispara somente se ficou conectado.
        onConnectedAfterConnect(toolkit, onConnected)
      }
    } catch (e: unknown) {
      if (e instanceof ConnectPopupBlockedError) setBlockedUrl(e.url)
      else setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const label = busy
    ? status === 'connected'
      ? 'Desconectando…'
      : 'Conectando…'
    : status === 'connected'
      ? `${name} conectado · Desconectar`
      : status === 'expired'
        ? `Reconectar ${name}`
        : `Conectar ${name}`

  return (
    <div className={className}>
      <button
        type="button"
        onClick={onClick}
        disabled={busy || status === null}
        aria-busy={busy}
        className="inline-flex items-center rounded-md border px-3 py-2 text-sm font-medium disabled:opacity-50"
      >
        {label}
      </button>
      {blockedUrl && (
        <a
          href={blockedUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setBlockedUrl(null)}
          className="ml-2 text-sm underline"
        >
          Abrir página de conexão
        </a>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
