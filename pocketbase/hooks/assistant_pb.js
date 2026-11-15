/// <reference path="../pb_data/types.d.ts" />

/**
 * Chat do assistente nativo "Ctlabs Manager" (agente Skip Cloud).
 * - POST /backend/v1/assistant/chat        → stream SSE do $ai.agent(slug).chat
 * - GET  /backend/v1/assistant/conversations → conversas anteriores do usuário
 * - GET  /backend/v1/assistant/conversations/{id}/messages → mensagens de uma conversa
 *
 * O agente em si é declarado em pocketbase/migrations/0064_ctlabs_manager_agent.js.
 * Sem segredo de gateway configurado, $ai.agent lança SkipAiConfigError → 503,
 * e a UI mostra convite honesto para conectar a OpenAI nos Conectores.
 *
 * NOTA: o JSVM executa callbacks em pool separado — toda lógica fica inline
 * dentro de cada callback (sem constantes/funções de topo).
 */

routerAdd(
  'POST',
  '/backend/v1/assistant/chat',
  (e) => {
    const auth = e.auth
    if (!auth || !auth.id) {
      return e.unauthorizedError('Entre na sua conta para usar o assistente.')
    }
    const body = e.requestInfo().body || {}
    const message = typeof body.message === 'string' ? body.message.trim() : ''
    if (!message) {
      return e.badRequestError('A mensagem é obrigatória.')
    }

    let conversationId = null
    if (typeof body.conversation_id === 'string' && body.conversation_id.trim()) {
      conversationId = body.conversation_id.trim()
    }

    try {
      // Pré-resolve a conversa para enviar o id no header antes do 1º byte.
      const conv = $ai.agent('ctlabs-manager').getOrCreateConversation({
        user_id: auth.id,
        id: conversationId,
      })
      const iter = $ai.agent('ctlabs-manager').chat({
        user_id: auth.id,
        conversation_id: conv.id,
        message: message,
        stream: true,
      })
      e.response.header().set('Content-Type', 'text/event-stream')
      e.response.header().set('Cache-Control', 'no-cache')
      e.response.header().set('X-Conversation-Id', conv.id)
      $response.stream(e, iter)
    } catch (err) {
      let status = 500
      let msg = 'Falha ao falar com o assistente. Tente novamente em instantes.'
      if (err instanceof SkipAiConfigError) {
        status = 503
        msg = 'IA indisponível: a OpenAI não está conectada nos Conectores do portal.'
      } else if (err instanceof SkipAiAgentsError) {
        status = err.status || 500
        msg = status < 500 ? err.message : msg
      } else if (err instanceof SkipAiError) {
        status = err.status || 502
      }
      return e.json(status, { error: msg })
    }
  },
  $apis.requireAuth(),
)

routerAdd(
  'GET',
  '/backend/v1/assistant/conversations',
  (e) => {
    const auth = e.auth
    if (!auth || !auth.id) {
      return e.unauthorizedError('Entre na sua conta para ver suas conversas.')
    }
    try {
      const limit = parseInt(e.requestInfo().query?.limit || '20', 10) || 20
      const result = $ai.agent('ctlabs-manager').listConversations({ user_id: auth.id, limit })
      return e.json(200, result)
    } catch (err) {
      let status = 500
      let msg = 'Falha ao carregar suas conversas.'
      if (err instanceof SkipAiConfigError) {
        status = 503
        msg = 'IA indisponível: a OpenAI não está conectada nos Conectores do portal.'
      } else if (err instanceof SkipAiAgentsError) {
        status = err.status || 500
        msg = status < 500 ? err.message : msg
      } else if (err instanceof SkipAiError) {
        status = err.status || 502
      }
      return e.json(status, { error: msg })
    }
  },
  $apis.requireAuth(),
)

routerAdd(
  'GET',
  '/backend/v1/assistant/conversations/{conversationId}/messages',
  (e) => {
    const auth = e.auth
    if (!auth || !auth.id) {
      return e.unauthorizedError('Entre na sua conta para ver suas conversas.')
    }
    try {
      const result = $ai.agent('ctlabs-manager').listMessages({
        conversation_id: e.request.pathValue('conversationId'),
        user_id: auth.id,
      })
      return e.json(200, result)
    } catch (err) {
      let status = 500
      let msg = 'Falha ao carregar as mensagens desta conversa.'
      if (err instanceof SkipAiConfigError) {
        status = 503
        msg = 'IA indisponível: a OpenAI não está conectada nos Conectores do portal.'
      } else if (err instanceof SkipAiAgentsError) {
        status = err.status || 500
        msg = status < 500 ? err.message : msg
      } else if (err instanceof SkipAiError) {
        status = err.status || 502
      }
      return e.json(status, { error: msg })
    }
  },
  $apis.requireAuth(),
)
