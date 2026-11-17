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

// Diagnóstico em rota própria (roda 1x por chamada, GET sem auth — só loga):
// lista as coleções internas do runtime de agentes presentes nesta versão do
// plugin, com os nomes reais dos campos de dono e de ligação — é daqui que
// saem os nomes usados no fallback do DELETE /assistant/memory abaixo.
routerAdd('GET', '/backend/v1/assistant/debug-schema', (e) => {
  const candidates = ['_agent_conversations', '_agent_messages']
  const report = []
  for (const name of candidates) {
    try {
      const col = $app.findCollectionByNameOrId(name)
      const fieldNames = []
      for (const rota of col.fields) fieldNames.push(rota.name)
      report.push({ name: name, fields: fieldNames })
    } catch (notFound) {
      report.push({ name: name, present: false })
    }
  }
  console.log('[assistant] diagnóstico de schema:', JSON.stringify(report))
  return e.json(200, { report: report })
})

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

    // Canal único de chat: o cliente escolhe o agente nativo pelo slug
    // (ctlabs-manager padrão; donna-studio para a aba DONNA STUDIO).
    let slug = 'ctlabs-manager'
    if (typeof body.agent === 'string') {
      const requested = body.agent.trim()
      if (requested === 'donna-studio') slug = 'donna-studio'
      else if (requested && requested !== 'ctlabs-manager') {
        return e.badRequestError('Agente desconhecido: ' + requested)
      }
    }

    try {
      // Pré-resolve a conversa para enviar o id no header antes do 1º byte.
      const conv = $ai.agent(slug).getOrCreateConversation({
        user_id: auth.id,
        id: conversationId,
      })
      const iter = $ai.agent(slug).chat({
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

      // Fallback: apaga os registros internos do plugin direto via $app.
      // Nomes reais das tabelas internas do runtime de agentes do Skip Cloud
      // (prefixo "_agent_"; confirmados no schema/log — o projeto NÃO tem
      // coleções "ai_conversations"/"ai_messages"): _agent_conversations,
      // _agent_messages. Cada conversa é escopada a (agente, usuário).
      const convNames = ['_agent_conversations']
      const msgNames = ['_agent_messages']
      const userFields = ['user_id', 'user']
      let deletedConversations = 0
      let deletedMessages = 0
      let foundAnyCollection = false

      for (const convName of convNames) {
        let col = null
        try {
          col = $app.findCollectionByNameOrId(convName)
        } catch (errConv) {
          if (errConv instanceof NotFoundError) continue
          throw errConv
        }
        foundAnyCollection = true
        console.log(
          '[assistant] fallback limpeza: coleção de conversas interna encontrada:',
          convName,
        )

        // O campo de dono varia por versão ('user_id' ou 'user').
        let convs = null
        for (const uf of userFields) {
          try {
            convs = $app.findRecordsByFilter(col, uf + ' = {:uid}', '-created', 0, 0, {
              uid: auth.id,
            })
            break
          } catch (errField) {
            // campo inexistente nesta versão → tenta o próximo
          }
        }
        if (!convs) continue

        for (const c of convs) {
          for (const msgName of msgNames) {
            let msgCol = null
            try {
              msgCol = $app.findCollectionByNameOrId(msgName)
            } catch (errMsg) {
              if (errMsg instanceof NotFoundError) continue
              throw errMsg
            }
            console.log(
              '[assistant] fallback limpeza: coleção de mensagens interna encontrada:',
              msgName,
            )
            // A conversa já foi filtrada pelo dono autenticado, então apagar
            // as mensagens dela é seguro; o campo de ligação varia por versão.
            let msgs = null
            for (const filter of [
              'conversation = {:cid} && ' + 'user_id = {:uid}',
              'conversation = {:cid}',
              'conversation_id = {:cid}',
            ]) {
              try {
                msgs = $app.findRecordsByFilter(msgCol, filter, '-created', 0, 0, {
                  cid: c.id,
                  uid: auth.id,
                })
                break
              } catch (errFilter) {
                // filtro incompatível nesta versão → tenta o próximo
              }
            }
            if (!msgs) continue
            for (const m of msgs) {
              $app.delete(m)
              deletedMessages++
            }
          }
          $app.delete(c)
          deletedConversations++
        }
      }

      if (!foundAnyCollection) {
        // Nada foi apagado: sem API pública e sem acesso às tabelas internas
        // nesta versão do plugin. Erro HONESTO — nunca sucesso fingido.
        return e.json(501, {
          error:
            'A limpeza de memória não está disponível nesta versão do plugin de IA. Nada foi apagado.',
        })
      }
      console.log(
        '[assistant] memória limpa:',
        deletedConversations,
        'conversas,',
        deletedMessages,
        'mensagens do usuário',
        auth.id,
      )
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
