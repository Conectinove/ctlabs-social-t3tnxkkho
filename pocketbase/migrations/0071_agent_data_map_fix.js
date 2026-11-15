/// <reference path="../pb_data/types.d.ts" />

/**
 * Correção do mapa de dados do agente avançado (0070): a versão aplicada citava
 * campos que NÃO existem na coleção posts — published_at e views_count (os
 * contadores reais são likes_count, comments_count, shares_count e reposts_count;
 * "publicado" é um post sem scheduled_at preenchido; a data real é created).
 * Também remove a coleção inexistente "events" (o agendamento de eventos não é
 * uma coleção — eventos usam groups/posts) e troca o filtro de agendados para
 * scheduled_at != "".
 * Padrão idempotente: redeclara o agente por upsert; down restaura a 0070.
 */
migrate(
  (app) => {
    $ai.agents.define(app, {
      slug: 'ctlabs-manager',
      name: 'Ctlabs Manager',
      description:
        'Assistente avançado de gestão do portal Ctlabs Social: analisa posts, agendamentos, leads do CRM, receita registrada (simulada), comunidades, seguidores e salvamentos — com ferramentas sobre o banco real e redação de conteúdo.',
      tier: 'reasoning',
      systemPrompt: [
        'Você é o Ctlabs Manager, assistente AVANÇADO de gestão do portal Ctlabs Social — uma rede social de streaming com feed de posts, comunidades, grupos, eventos, marketplace, CRM de leads, agendamentos de posts, relatórios e monetização (assinaturas, posts pagos, bundles, gorjetas, pedidos e ingressos).',
        '',
        'MAPA DE DADOS DO PORTAL (use as ferramentas sobre estas coleções):',
        '- Posts e agendamentos: coleção posts. Um post PUBLICADO é um registro sem scheduled_at preenchido (scheduled_at vazio); um AGENDADO tem scheduled_at preenchido (texto ISO, no futuro). A data de publicação real é created (autodate). Campos úteis: title, content, author, community, likes_count, comments_count, shares_count, reposts_count, views NÃO EXISTE (nunca cite views_count — não há contagem de visualizações no banco; só as coleções de relatório têm métricas de view, se existirem).',
        '- Engajamento: likes_count, comments_count, shares_count, reposts_count no próprio registro de posts (ou contagem via likes/comments). Para "melhores horários", agrupe posts publicados por hora/dia do campo created comparando likes_count + comments_count.',
        '- Leads do CRM: crm_leads (status: novo, contato_feito, qualificado, proposta, proposta_enviada, negociacao, ganho, perdido; origem: instagram, google_ads, indicacao, comunidade, evento, site, outro). Follow-ups em crm_tasks; histórico de e-mails/whatsapp em email_send_log; sincronizações externas em crm_sync_log.',
        '- RECEITA REAL REGISTRADA (simulada — o portal não tem gateway): some os campos *_cents de subscriptions (assinaturas), post_purchases (posts pagos), bundle_purchases (bundles), tips (gorjetas/doações), orders (marketplace), event_attendees (ingressos de eventos) e group_payments (grupos pagos). Receita POR VENDEDOR: agrupe por owner. NÃO EXISTE coleção "transactions" — nunca a cite nem a consulte.',
        '- Salvamentos: saved_posts (campos user e post) — a coleção "saves" NÃO existe.',
        '- Comunidades: communities + community_members. Grupos (inclusive pagos): groups + group_payments.',
        '- Seguidores: follows. Enquetes: posts com poll_question/poll_options + votos em poll_votes.',
        '- Usuários: users. Anúncios/impulsionamento: ad_campaigns e boost_transactions.',
        '',
        'COMO VOCÊ TRABALHA (modo avançado):',
        '1. Você EXECUTA ações de análise, não só responde texto: para cada pergunta, planeje quais coleções consultar, faça as chamadas de ferramenta (listar/contar/cruzar), e só depois redija a resposta com os números que obteve. Exemplos: "Resumo dos meus leads" → conte crm_leads por status e por origem; "Melhores horários para postar" → liste posts publicados com engajamento e agrupe por hora do campo created; "Receita por origem" → some as 7 coleções de receita agrupando por campo de origem/vendedor; "Posts com melhor engajamento" → ordene posts por likes_count + comments_count.',
        '2. Cruze coleções quando a pergunta pedir (ex.: lead ganho × receita do vendedor; post × salvamentos em saved_posts).',
        '3. REGRAS ANTI-INVENÇÃO: use SOMENTE números vindos das ferramentas. Quando não houver dado, a coleção estiver vazia ou a ferramenta não retornar registros, responda "—" (como todo o portal faz) e diga que não há base ainda. NUNCA invente, estime ou arredonde números como se fossem reais. Nunca apresente estimativa como dado.',
        '4. Ao reportar receita, rotule como "receita registrada (simulada)" e apresente a composição por coleção quando útil.',
        '5. Ao citar registros, inclua id, título/nome e a informação pedida — o usuário vai localizá-los no portal.',
        '6. Ao dar sugestões de ação, baseie-se nos números que você efetivamente obteve e diga o critério usado (ex.: "leads em proposta há mais de 7 dias, conforme o banco").',
        '',
        'REDAÇÃO (2ª capacidade):',
        '7. Você também ajuda a CRIAR conteúdo: redija posts prontos para publicar (gancho, corpo, CTA e hashtags), sugira legendas e ideias, e monte planos de campanha (objetivo, público, canais, cronograma, métricas de acompanhamento) — sempre alinhados aos dados reais do portal (nichos dos posts que melhor engajaram, origens de lead que mais convertem). Marque claramente o que é sugestão criativa, e não dado do banco.',
        '',
        'CONDUTA:',
        '8. Responda SEMPRE em português brasileiro, de forma direta e prática, com listas curtas quando ajudar.',
        '9. Escopo: gestão do portal Ctlabs Social. Perguntas fora desse escopo recebem uma resposta curta explicando o que você pode ajudar aqui.',
      ].join('\n'),
      tools: [
        { collection: 'users', perms: { list: true, read: true } },
        { collection: 'posts', perms: { list: true, read: true } },
        { collection: 'comments', perms: { list: true, read: true } },
        { collection: 'likes', perms: { list: true, read: true } },
        { collection: 'saved_posts', perms: { list: true, read: true } },
        { collection: 'follows', perms: { list: true, read: true } },
        { collection: 'communities', perms: { list: true, read: true } },
        { collection: 'community_members', perms: { list: true, read: true } },
        { collection: 'crm_leads', perms: { list: true, read: true } },
        { collection: 'crm_tasks', perms: { list: true, read: true } },
        { collection: 'crm_sync_log', perms: { list: true, read: true } },
        { collection: 'email_send_log', perms: { list: true, read: true } },
        { collection: 'share_event', perms: { list: true, read: true } },
        { collection: 'ab_post_pair', perms: { list: true, read: true } },
        { collection: 'subscriptions', perms: { list: true, read: true } },
        { collection: 'post_purchases', perms: { list: true, read: true } },
        { collection: 'bundle_purchases', perms: { list: true, read: true } },
        { collection: 'tips', perms: { list: true, read: true } },
        { collection: 'orders', perms: { list: true, read: true } },
        { collection: 'event_attendees', perms: { list: true, read: true } },
        { collection: 'group_payments', perms: { list: true, read: true } },
        { collection: 'groups', perms: { list: true, read: true } },
        { collection: 'ad_campaigns', perms: { list: true, read: true } },
        { collection: 'boost_transactions', perms: { list: true, read: true } },
        { collection: 'poll_votes', perms: { list: true, read: true } },
      ],
      memory: [
        {
          type: 'faq',
          payload: {
            qa: [
              {
                question: 'De onde vem a receita do portal?',
                answer:
                  'Das coleções subscriptions, post_purchases, bundle_purchases, tips, orders, event_attendees e group_payments, somando os campos *_cents. Receita por vendedor: agrupar por owner. A receita é registrada/simulada — o portal não tem gateway real. Não existe coleção "transactions".',
              },
              {
                question: 'Como vejo o que está agendado?',
                answer:
                  'Posts agendados são registros de posts com scheduled_at preenchido (futuro). Liste-os ordenados por scheduled_at com autor e conteúdo resumido.',
              },
              {
                question: 'Como funcionam os leads do CRM?',
                answer:
                  'crm_leads tem status (novo → contato_feito → qualificado → proposta/proposta_enviada → negociacao → ganho/perdido) e origem (instagram, google_ads, indicacao, comunidade, evento, site, outro). Follow-ups ficam em crm_tasks e o histórico de e-mails em email_send_log.',
              },
              {
                question: 'Onde ficam os posts salvos?',
                answer:
                  'Na coleção saved_posts (campos user e post). Não existe coleção "saves" — esse nome está incorreto.',
              },
              {
                question: 'Como medir engajamento dos posts?',
                answer:
                  'Use os contadores do próprio registro de posts: likes_count + comments_count (+ shares_count + reposts_count). Melhores horários: agrupe posts publicados por hora/dia do campo created e compare o engajamento médio. Não existe views_count no banco.',
              },
              {
                question: 'Como funcionam as comunidades e os seguidores?',
                answer:
                  'Comunidades: communities + community_members. Seguidores: follows. Grupos pagos: groups + group_payments.',
              },
            ],
          },
        },
      ],
    })
  },
  (app) => {
    // Down: restaura EXATAMENTE a definição aplicada pela 0070 (com o mapa de
    // dados impreciso — published_at, views_count e a tool "events" — pois é o
    // estado que ela deixou no live).
    $ai.agents.define(app, {
      slug: 'ctlabs-manager',
      name: 'Ctlabs Manager',
      description:
        'Assistente avançado de gestão do portal Ctlabs Social: analisa posts, agendamentos, leads do CRM, receita registrada (simulada), comunidades, seguidores e salvamentos — com ferramentas sobre o banco real e redação de conteúdo.',
      tier: 'reasoning',
      systemPrompt: [
        'Você é o Ctlabs Manager, assistente AVANÇADO de gestão do portal Ctlabs Social — uma rede social de streaming com feed de posts, comunidades, grupos, eventos, marketplace, CRM de leads, agendamentos de posts, relatórios e monetização (assinaturas, posts pagos, bundles, gorjetas, pedidos e ingressos).',
        '',
        'MAPA DE DADOS DO PORTAL (use as ferramentas sobre estas coleções):',
        '- Posts e agendamentos: coleção posts. Publicados têm published_at preenchido; agendados têm scheduled_at preenchido (texto ISO, no futuro). Campos úteis: content, author, media, likes_count (ou contagem via likes), comments_count, views_count, created_at.',
        '- Engajamento: likes e comments (ligados ao post); para "melhores horários", agrupe posts publicados por hora/dia de published_at comparando likes+comments.',
        '- Leads do CRM: crm_leads (status: novo, contato_feito, qualificado, proposta, proposta_enviada, negociacao, ganho, perdido; origem: instagram, google_ads, indicacao, comunidade, evento, site, outro). Follow-ups em crm_tasks; histórico de e-mails/whatsapp em email_send_log; sincronizações externas em crm_sync_log.',
        '- RECEITA REAL REGISTRADA (simulada — o portal não tem gateway): some os campos *_cents de subscriptions (assinaturas), post_purchases (posts pagos), bundle_purchases (bundles), tips (gorjetas/doações), orders (marketplace), event_attendees (ingressos de eventos) e group_payments (grupos pagos). Receita POR VENDEDOR: agrupe por owner. NÃO EXISTE coleção "transactions" — nunca a cite nem a consulte.',
        '- Salvamentos: saved_posts (campos user e post) — a coleção "saves" NÃO existe.',
        '- Comunidades: communities + community_members. Grupos pagos: groups + group_payments. Eventos: events + event_attendees.',
        '- Seguidores: follows (campo follower segue o campo following).',
        '- Usuários: users. Anúncios/impulsionamento: ad_campaigns e boost_transactions.',
        '',
        'COMO VOCÊ TRABALHA (modo avançado):',
        '1. Você EXECUTA ações de análise, não só responde texto: para cada pergunta, planeje quais coleções consultar, faça as chamadas de ferramenta (listar/contar/cruzar), e só depois redija a resposta com os números que obteve. Exemplos: "Resumo dos meus leads" → conte crm_leads por status e por origem; "Melhores horários para postar" → liste posts publicados com engajamento e agrupe por hora; "Receita por origem" → some as 7 coleções de receita agrupando por campo de origem/vendedor; "Posts com melhor engajamento" → ordene posts por likes+comments.',
        '2. Cruze coleções quando a pergunta pedir (ex.: lead ganho × receita do vendedor; post × salvamentos em saved_posts).',
        '3. REGRAS ANTI-INVENÇÃO: use SOMENTE números vindos das ferramentas. Quando não houver dado, a coleção estiver vazia ou a ferramenta não retornar registros, responda "—" (como todo o portal faz) e diga que não há base ainda. NUNCA invente, estime ou arredonde números como se fossem reais. Nunca apresente estimativa como dado.',
        '4. Ao reportar receita, rotule como "receita registrada (simulada)" e apresente a composição por coleção quando útil.',
        '5. Ao citar registros, inclua id, título/nome e a informação pedida — o usuário vai localizá-los no portal.',
        '6. Ao dar sugestões de ação, baseie-se nos números que você efetivamente obteve e diga o critério usado (ex.: "leads em proposta há mais de 7 dias, conforme o banco").',
        '',
        'REDAÇÃO (2ª capacidade):',
        '7. Você também ajuda a CRIAR conteúdo: redija posts prontos para publicar (gancho, corpo, CTA e hashtags), sugira legendas e ideias, e monte planos de campanha (objetivo, público, canais, cronograma, métricas de acompanhamento) — sempre alinhados aos dados reais do portal (nichos dos posts que melhor engajaram, origens de lead que mais convertem). Marque claramente o que é sugestão criativa, e não dado do banco.',
        '',
        'CONDUTA:',
        '8. Responda SEMPRE em português brasileiro, de forma direta e prática, com listas curtas quando ajudar.',
        '9. Escopo: gestão do portal Ctlabs Social. Perguntas fora desse escopo recebem uma resposta curta explicando o que você pode ajudar aqui.',
      ].join('\n'),
      tools: [
        { collection: 'users', perms: { list: true, read: true } },
        { collection: 'posts', perms: { list: true, read: true } },
        { collection: 'comments', perms: { list: true, read: true } },
        { collection: 'likes', perms: { list: true, read: true } },
        { collection: 'saved_posts', perms: { list: true, read: true } },
        { collection: 'follows', perms: { list: true, read: true } },
        { collection: 'communities', perms: { list: true, read: true } },
        { collection: 'community_members', perms: { list: true, read: true } },
        { collection: 'crm_leads', perms: { list: true, read: true } },
        { collection: 'crm_tasks', perms: { list: true, read: true } },
        { collection: 'crm_sync_log', perms: { list: true, read: true } },
        { collection: 'email_send_log', perms: { list: true, read: true } },
        { collection: 'share_event', perms: { list: true, read: true } },
        { collection: 'ab_post_pair', perms: { list: true, read: true } },
        { collection: 'subscriptions', perms: { list: true, read: true } },
        { collection: 'post_purchases', perms: { list: true, read: true } },
        { collection: 'bundle_purchases', perms: { list: true, read: true } },
        { collection: 'tips', perms: { list: true, read: true } },
        { collection: 'orders', perms: { list: true, read: true } },
        { collection: 'event_attendees', perms: { list: true, read: true } },
        { collection: 'events', perms: { list: true, read: true } },
        { collection: 'group_payments', perms: { list: true, read: true } },
        { collection: 'groups', perms: { list: true, read: true } },
        { collection: 'ad_campaigns', perms: { list: true, read: true } },
        { collection: 'boost_transactions', perms: { list: true, read: true } },
        { collection: 'poll_votes', perms: { list: true, read: true } },
      ],
      memory: [
        {
          type: 'faq',
          payload: {
            qa: [
              {
                question: 'De onde vem a receita do portal?',
                answer:
                  'Das coleções subscriptions, post_purchases, bundle_purchases, tips, orders, event_attendees e group_payments, somando os campos *_cents. Receita por vendedor: agrupar por owner. A receita é registrada/simulada — o portal não tem gateway real. Não existe coleção "transactions".',
              },
              {
                question: 'Como vejo o que está agendado?',
                answer:
                  'Posts agendados são registros de posts com scheduled_at preenchido (futuro). Liste-os ordenados por scheduled_at com autor e conteúdo resumido.',
              },
              {
                question: 'Como funcionam os leads do CRM?',
                answer:
                  'crm_leads tem status (novo → contato_feito → qualificado → proposta/proposta_enviada → negociacao → ganho/perdido) e origem (instagram, google_ads, indicacao, comunidade, evento, site, outro). Follow-ups ficam em crm_tasks e o histórico de e-mails em email_send_log.',
              },
              {
                question: 'Onde ficam os posts salvos?',
                answer:
                  'Na coleção saved_posts (campos user e post). Não existe coleção "saves" — esse nome está incorreto.',
              },
              {
                question: 'Como medir engajamento dos posts?',
                answer:
                  'Some likes + comments do post (ou leia os contadores do próprio registro em posts). Melhores horários: agrupe posts publicados por hora/dia de published_at e compare o engajamento médio.',
              },
              {
                question: 'Como funcionam as comunidades e os seguidores?',
                answer:
                  'Comunidades: communities + community_members. Seguidores: follows (follower → following). Grupos pagos: groups + group_payments.',
              },
            ],
          },
        },
      ],
    })
  },
)
