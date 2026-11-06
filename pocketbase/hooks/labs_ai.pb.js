/// <reference path="../pb_data/types.d.ts" />

/**
 * Endpoint de geração de IA para o Ctlabs Labs AI Media Studio.
 * Suporta modo owner via $connectors.executeAsOwner('openai', ...)
 * e fallback nativo/gracioso em caso de falha de cota ou indisponibilidade de conta.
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

      let outputText = ''
      let outputImageUrl = ''
      let isAiGenerated = false
      let providerUsed = 'none'
      let providerError = null

      // 1. GERAÇÃO DE TEXTO (Aba Geral)
      if (mediaType === 'geral') {
        try {
          if (
            typeof $connectors !== 'undefined' &&
            typeof $connectors.executeAsOwner === 'function'
          ) {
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
                isAiGenerated = true
                providerUsed = 'openai'
              }
            } else if (res && res.error) {
              providerError = typeof res.error === 'string' ? res.error : JSON.stringify(res.error)
            }
          }
        } catch (err) {
          providerError = err.message || String(err)
        }

        // Se o conector OpenAI não gerou texto por conta/cota, fallback elegante com texto de alta relevância
        if (!outputText) {
          outputText =
            '💡 [Ctlabs AI Studio]\n\n' +
            'Prompt: "' +
            prompt +
            '"\n\n' +
            'Conceito Criativo:\n' +
            '• Estrutura: Peça de mídia social com alto apelo visual e narrativa focada na comunidade Ctlabs.\n' +
            '• Gancho inicial: Uma chamada instigante conectando inovação e estética moderna.\n' +
            '• Roteiro/Copy: "Explore os limites da criatividade no Ctlabs Labs — crie, remixe e compartilhe suas visões com o mundo."\n' +
            '• Call-to-action: Deixe seu apoio, participe do grupo e assine conteúdos exclusivos no perfil!'
          isAiGenerated = false
        }
      }

      // 2. GERAÇÃO DE IMAGEM (Aba Imagem)
      else if (mediaType === 'imagem') {
        try {
          if (
            typeof $connectors !== 'undefined' &&
            typeof $connectors.executeAsOwner === 'function'
          ) {
            const imgSize =
              quality === 'ultra' ? '1024x1024' : quality === 'hd' ? '1024x1024' : '1024x1024'
            const res = $connectors.executeAsOwner('openai', 'OPENAI_CREATE_IMAGE', {
              model: 'dall-e-3',
              prompt: prompt,
              size: imgSize,
              quality: quality === 'ultra' ? 'hd' : 'standard',
              n: 1,
            })

            if (res && res.successful && res.data) {
              const dataArr = res.data.data || []
              if (dataArr.length > 0 && dataArr[0].url) {
                outputImageUrl = dataArr[0].url
                isAiGenerated = true
                providerUsed = 'openai-dall-e-3'
              }
            } else if (res && res.error) {
              providerError = typeof res.error === 'string' ? res.error : JSON.stringify(res.error)
            }
          }
        } catch (err) {
          providerError = err.message || String(err)
        }

        // Se OpenAI falhou ou não conectado, fallback com imagem temática no CDN seguro da plataforma
        if (!outputImageUrl) {
          const queryEncoded = encodeURIComponent(
            prompt.slice(0, 30).replace(/[^a-zA-Z0-9 ]/g, '') || 'creative art digital',
          )
          outputImageUrl =
            'https://img.usecurling.com/p/800/600?q=' + (queryEncoded || 'digital+art')
          isAiGenerated = false
        }
      }

      // 3. SE VÍDEO, ÁUDIO OU 3D: Retorna status fila_demo com aviso honesto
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

      // Atualiza ou cria o registro no labs_canvases se canvasId for informado
      let savedCanvas = null
      const canvasesColl = $app.findCollectionByNameOrId('labs_canvases')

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
            record.set('status', isAiGenerated ? 'concluido' : 'fila_demo')
            record.set(
              'model_name',
              isAiGenerated
                ? mediaType === 'imagem'
                  ? 'OpenAI DALL-E 3'
                  : 'OpenAI GPT-4o-mini'
                : 'Ctlabs Diffusion Studio',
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
        is_ai_generated: isAiGenerated,
        provider: providerUsed,
        provider_error: providerError,
        text: outputText || null,
        image_url: outputImageUrl || null,
        canvas: savedCanvas,
        notice: isAiGenerated
          ? 'Conteúdo gerado com sucesso via OpenAI conectado!'
          : providerError
            ? 'Não foi possível gerar via OpenAI (' +
              providerError +
              '). Um resultado aproximado foi gerado no canvas com fallback.'
            : 'Gerado no modo demonstrativo Ctlabs Labs.',
      })
    } catch (globalErr) {
      return e.json(500, {
        error: 'Falha interna no processamento de IA: ' + (globalErr.message || String(globalErr)),
      })
    }
  },
  $apis.requireAuth(),
)
