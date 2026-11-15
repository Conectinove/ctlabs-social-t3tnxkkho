/// <reference path="../pb_data/types.d.ts" />

/**
 * Endpoint de geração de IA para o Ctlabs Labs AI Media Studio.
 * Geração REAL via conector OpenAI do owner ($connectors.executeAsOwner).
 *
 * REGRA DE HONESTIDADE (0.0.144): NÃO existe conteúdo simulado aqui.
 * Sem OpenAI conectada (ou com erro do provider) a rota responde 503 com
 * convite honesto para conectar — o frontend mostra o ConnectorButton.
 * Vídeo/Áudio/3D não têm geração real nesta plataforma: resposta honesta
 * de fila_demo (200), nunca um arquivo fingido.
 */
routerAdd(
  'POST',
  '/backend/v1/labs/generate',
  (e) => {
    try {
      const authRecord = e.auth
      if (!authRecord || !authRecord.id) {
        return e.json(401, { error: 'Autenticação necessária para gerar mídia no Labs.' })
      }

      const info = e.requestInfo()
      const body = info.body || {}
      const prompt = (body.prompt || '').trim()
      const mediaType = (body.media_type || 'geral').toLowerCase()
      const quality = body.quality || 'standard'
      const canvasId = body.canvas_id || null

      if (!prompt) {
        return e.json(400, { error: 'O prompt é obrigatório para a geração.' })
      }

      const hasConnectors =
        typeof $connectors !== 'undefined' && typeof $connectors.executeAsOwner === 'function'

      const notConnected =
        'A OpenAI não está conectada ou recusou o pedido. ' +
        'Conecte sua conta OpenAI nos Conectores do portal para gerar conteúdo REAL ' +
        '— o Ctlabs Labs não simula resultados.'

      let outputText = ''
      let outputImageUrl = ''
      let providerUsed = 'openai'
      let providerError = null

      // 1. GERAÇÃO DE TEXTO (Aba Geral) — real via OpenAI ou 503 honesto
      if (mediaType === 'geral') {
        if (!hasConnectors) {
          return e.json(503, { error: notConnected })
        }
        try {
          const res = $connectors.executeAsOwner('openai', 'OPENAI_CREATE_CHAT_COMPLETION', {
            model: 'gpt-4o-mini',
            messages: [
              {
                role: 'system',
                content:
                  'Você é o assistente criativo do Ctlabs Labs (AI Media Studio). Crie conteúdo criativo, envolvente, estruturado e em português brasileiro conforme o prompt do usuário.',
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
            temperature: 0.7,
            max_tokens: 1000,
          })

          if (res && res.successful && res.data) {
            const choices = res.data.choices || (res.data.data && res.data.data.choices) || []
            if (choices.length > 0 && choices[0].message) {
              outputText = choices[0].message.content || ''
            }
          } else if (res && res.error) {
            providerError = typeof res.error === 'string' ? res.error : JSON.stringify(res.error)
          }
        } catch (err) {
          providerError = err.message || String(err)
        }

        if (!outputText) {
          return e.json(503, {
            error:
              notConnected + (providerError ? ' Detalhe do provider: ' + providerError + '.' : ''),
          })
        }
      }

      // 2. GERAÇÃO DE IMAGEM (Aba Imagem) — real via DALL·E 3 ou 503 honesto
      else if (mediaType === 'imagem') {
        if (!hasConnectors) {
          return e.json(503, { error: notConnected })
        }
        try {
          const res = $connectors.executeAsOwner('openai', 'OPENAI_CREATE_IMAGE', {
            model: 'dall-e-3',
            prompt: prompt,
            size: '1024x1024',
            quality: quality === 'ultra' || quality === 'hd' ? 'hd' : 'standard',
            n: 1,
          })

          if (res && res.successful && res.data) {
            const dataArr = res.data.data || (res.data.data && res.data.data.data) || []
            if (dataArr.length > 0 && dataArr[0].url) {
              outputImageUrl = dataArr[0].url
              providerUsed = 'openai-dall-e-3'
            }
          } else if (res && res.error) {
            providerError = typeof res.error === 'string' ? res.error : JSON.stringify(res.error)
          }
        } catch (err) {
          providerError = err.message || String(err)
        }

        if (!outputImageUrl) {
          return e.json(503, {
            error:
              notConnected + (providerError ? ' Detalhe do provider: ' + providerError + '.' : ''),
          })
        }
      }

      // 3. VÍDEO, ÁUDIO OU 3D: fila demonstrativa com aviso honesto (200)
      else {
        return e.json(200, {
          canvas_id: canvasId,
          media_type: mediaType,
          status: 'fila_demo',
          is_ai_generated: false,
          notice:
            'Geração real deste formato (' +
            mediaType.toUpperCase() +
            ') não está disponível nesta plataforma. O prompt foi mantido na fila demonstrativa do Ctlabs Labs.',
        })
      }

      // Atualiza o registro no labs_canvases se canvasId for informado
      let savedCanvas = null
      if (canvasId) {
        try {
          const record = $app.findRecordById('labs_canvases', canvasId)
          if (record && record.getString('user') === authRecord.id) {
            if (outputText) {
              record.set('result_notes', outputText)
            }
            if (outputImageUrl) {
              record.set('thumbnail_url', outputImageUrl)
              record.set('preview_url', outputImageUrl)
            }
            record.set('status', 'concluido')
            record.set(
              'model_name',
              mediaType === 'imagem' ? 'OpenAI DALL-E 3' : 'OpenAI GPT-4o-mini',
            )
            $app.save(record)
            savedCanvas = {
              id: record.id,
              title: record.getString('title'),
              thumbnail_url: record.getString('thumbnail_url'),
              preview_url: record.getString('preview_url'),
              result_notes: record.getString('result_notes'),
              status: record.getString('status'),
            }
          }
        } catch (saveErr) {
          // Ignora erro de gravação se não encontrar
        }
      }

      return e.json(200, {
        canvas_id: canvasId,
        media_type: mediaType,
        is_ai_generated: true,
        provider: providerUsed,
        provider_error: providerError,
        text: outputText || null,
        image_url: outputImageUrl || null,
        canvas: savedCanvas,
        notice: 'Conteúdo gerado com sucesso via OpenAI conectado!',
      })
    } catch (globalErr) {
      return e.json(500, {
        error: 'Falha interna no processamento de IA: ' + (globalErr.message || String(globalErr)),
      })
    }
  },
  $apis.requireAuth(),
)
