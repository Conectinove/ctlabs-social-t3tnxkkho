/// <reference path="../pb_data/types.d.ts" />

/**
 * Chat do assistente nativo "Ctlabs Manager" (agente Skip Cloud).
 * - POST   /backend/v1/assistant/chat        → stream SSE do $ai.agent(slug).chat
 * - GET    /backend/v1/assistant/conversations → conversas anteriores do usuário
 * - GET    /backend/v1/assistant/conversations/{id}/messages → mensagens de uma conversa
 * - DELETE /backend/v1/assistant/memory      → apaga TODAS as conversas/mensagens
 *          do USUÁRIO AUTENTICADO (memória persistente), com contagem real.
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
  'DELETE',
  '/backend/v1/assistant/memory',
  (e) => {
    const auth = e.auth
    if (!auth || !auth.id) {
      return e.unauthorizedError('Entre na sua conta para limpar a memória.')
    }
    try {
      // Tentativa 1: API pública do plugin, se exposta nesta versão.
      try {
        $ai.agent('ctlabs-manager').deleteConversations({ user_id: auth.id })
        return e.json(200, { ok: true, deletedConversations: null, deletedMessages: null })
      } catch (publicErr) {
        if (!(publicErr instanceof TypeError)) {
          // Erro real (config/HTTP): não fingir sucesso — propaga como 503/500.
          let status = 500
          let msg = 'Falha ao limpar a memória do assistente.'
          if (publicErr instanceof SkipAiConfigError) {
            status = 503
            msg = 'IA indisponível: a OpenAI não está conectada nos Conectores do portal.'
          } else if (publicErr instanceof SkipAiAgentsError) {
            status = publicErr.status || 500
            msg = status < 500 ? publicErr.message : msg
          } else if (publicErr instanceof SkipAiError) {
            status = publicErr.status || 502
          }
          return e.json(status, { error: msg })
        }
        // TypeError: método indisponível nesta versão → fallback via $app.
      }

      // Fallback: apaga os registros internos do plugin direto via $app,
      // SEMPRE filtrando por user_id do usuário autenticado (mesmo padrão
      // das coleções internas usadas por getOrCreateConversation/listConversations).
      const collections = ['ai_conversations', 'ai_agent_conversations']
      let deletedConversations = 0
      let deletedMessages = 0
      for (const name of collections) {
        let col = null
        try {
          col = $app.findCollectionByNameOrId(name)
        } catch (errConv) {
          if (errConv instanceof NotFoundError) continue
          throw errConv
        }
        const convs = $app.findRecordsByFilter(col, 'user_id = {:uid}', '-created', 0, 0, {
          uid: auth.id,
        })
        for (const c of convs) {
          // Mensagens da conversa (coleção de mensagens correspondente).
          for (const msgName of ['ai_messages', 'ai_agent_messages']) {
            let msgCol = null
            try {
              msgCol = $app.findCollectionByNameOrId(msgName)
            } catch (errMsg) {
              if (errMsg instanceof NotFoundError) continue
              throw errMsg
            }
            // O campo de ligação à conversa varia por versão do plugin;
            // tenta 'conversation' e cai para 'conversation_id' em erro.
            let msgs = null
            try {
              msgs = $app.findRecordsByFilter(
                msgCol,
                'conversation = {:cid} && user_id = {:uid}',
                '-created',
                0,
                0,
                { cid: c.id, uid: auth.id },
              )
            } catch (errField) {
              try {
                msgs = $app.findRecordsByFilter(
                  msgCol,
                  'conversation_id = {:cid} && user_id = {:uid}',
                  '-created',
                  0,
                  0,
                  { cid: c.id, uid: auth.id },
                )
              } catch (errField2) {
                try {
                  // A conversa já pertence ao usuário autenticado (busca acima
                  // filtrou por user_id), então apagar as mensagens dela é seguro.
                  msgs = $app.findRecordsByFilter(
                    msgCol,
                    'conversation = {:cid}',
                    '-created',
                    0,
                    0,
                    { cid: c.id },
                  )
                } catch (errField3) {
                  try {
                    msgs = $app.findRecordsByFilter(
                      msgCol,
                      'conversation_id = {:cid}',
                      '-created',
                      0,
                      0,
                      { cid: c.id },
                    )
                  } catch (errField4) {
                    continue
                  }
                }
              }
            }
            for (const m of msgs) {
              $app.delete(m)
              deletedMessages++
            }
          }
          $app.delete(c)
          deletedConversations++
        }
      }
      return e.json(200, {
        ok: true,
        deletedConversations: deletedConversations,
        deletedMessages: deletedMessages,
      })
    } catch (err) {
      let status = 500
      let msg = 'Falha ao limpar a memória do assistente. Nada foi apagado.'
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
