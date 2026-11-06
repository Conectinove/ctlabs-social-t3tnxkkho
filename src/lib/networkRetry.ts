/**
 * Utilitários de resiliência e retry com backoff exponencial para chamadas de rede.
 *
 * Distingue especificamente:
 * - Falhas de conectividade / instabilidade de rede (timeout, network error, status 0, 502, 503, 504) -> RETENTA
 * - Erros de domínio/recurso (404 Not Found, 400 Bad Request, 401/403 Proibido) -> NÃO RETENTA
 */

export interface RetryOptions {
  /** Quantidade máxima de tentativas adicionais (padrão 2 ou 3) */
  retries?: number
  /** Delay inicial em ms (padrão 350ms) */
  delayMs?: number
  /** Fator multiplicador de backoff exponencial (padrão 2) */
  backoffFactor?: number
  /** Callback opcional notificado em cada retry */
  onRetry?: (attempt: number, error: unknown) => void
}

/**
 * Avalia se o erro é elegível para retry automático (instabilidade de rede/timeout/status 0/5xx transitório).
 * 404 e erros de validação NÃO devem ser retentados.
 */
export function isNetworkRetryableError(error: unknown): boolean {
  if (!error) return false

  // Se o navegador estiver offline
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true
  }

  // PocketBase ClientResponseError ou Fetch Error
  if (typeof error === 'object' && error !== null) {
    const err = error as {
      status?: number
      statusCode?: number
      name?: string
      message?: string
      isAbort?: boolean
    }

    // AbortController voluntário não retenta
    if (err.isAbort) return false

    // Status 404 NUNCA deve ser retentado
    if (err.status === 404 || err.statusCode === 404) return false

    // 400, 401, 403 são erros determinísticos de validação/autorização
    if (
      err.status === 400 ||
      err.status === 401 ||
      err.status === 403 ||
      err.statusCode === 400 ||
      err.statusCode === 401 ||
      err.statusCode === 403
    ) {
      return false
    }

    // Status 0 normalmente indica falha de conexão CORS/Network Error/Servidor offline
    if (err.status === 0 || err.statusCode === 0) return true

    // Códigos transitórios de gateway/servidor
    if (
      (err.status && (err.status === 408 || err.status === 429 || err.status >= 500)) ||
      (err.statusCode &&
        (err.statusCode === 408 || err.statusCode === 429 || err.statusCode >= 500))
    ) {
      return true
    }

    const msg = (err.message || '').toLowerCase()
    if (
      msg.includes('network') ||
      msg.includes('timeout') ||
      msg.includes('failed to fetch') ||
      msg.includes('connection refused') ||
      msg.includes('load failed') ||
      msg.includes('aborterror')
    ) {
      return true
    }
  }

  return false
}

/**
 * Executa uma função assíncrona com retry automático e backoff exponencial em caso de erro transitório de rede.
 */
export async function withNetworkRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxRetries = options.retries ?? 2
  const baseDelay = options.delayMs ?? 350
  const factor = options.backoffFactor ?? 2

  let attempt = 0
  while (true) {
    try {
      return await fn()
    } catch (err) {
      attempt++
      if (attempt > maxRetries || !isNetworkRetryableError(err)) {
        throw err
      }

      if (options.onRetry) {
        try {
          options.onRetry(attempt, err)
        } catch {
          // ignore callback error
        }
      }

      const waitTime = Math.min(baseDelay * Math.pow(factor, attempt - 1), 3000)
      await new Promise((resolve) => setTimeout(resolve, waitTime))
    }
  }
}
