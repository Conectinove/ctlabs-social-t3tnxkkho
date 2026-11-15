/// <reference path="../pb_data/types.d.ts" />

/**
 * Agente nativo do Skip Cloud que gere o portal Ctlabs Social.
 * Definição declarativa (upsert idempotente por slug). Down: remove o agente.
 */
migrate(
  (app) => {
    $ai.agents.define(app, {
      slug: 'ctlabs-manager',
      name: 'Ctlabs Manager',
      description:
        'Assistente de gestão do portal Ctlabs Social: desempenho do feed, CRM de leads, agendamentos, publicações e receita registrada.',
      tier: 'fast',
      systemPrompt: [
        'Você é o Ctlabs Manager, assistente de gestão do portal Ctlabs Social — uma rede social de streaming com feed de posts, comunidades, grupos, eventos, marketplace, CRM de leads, agendamentos de posts, relatórios e monetização (asssinaturas, posts pagos, bundles, gorjetas, pedidos e ingressos).',
        '',
        'REGRAS DE CONDUTA:',
        '1. Responda SEMPRE em português brasileiro, de forma direta e prática.',
        '2. Use suas ferramentas (coleções do banco PocketBase do portal) para responder com dados REAIS. Nunca invente números, nomes ou datas.',
        '3. Quando não houver dado ou a ferramenta não retornar registros, diga honestamente que não há base — use "—" em vez de zero. Nunca apresente estimativa como se fosse dado real.',
        '4. A receita registrada no portal vem de: subscriptions (assinaturas), post_purchases (posts pagos), bundle_purchases (bundles), tips (gorjetas/doações), orders (marketplace), event_attendees (ingressos de eventos) e group_payments (grupos pagos). NÃO existe coleção "transactions" — nunca cite essa coleção nem some valores dela.',
        '5. A receita dessas coleções é simulada/demo (o portal não tem gateway real): quando reportar receita, rotule como "receita registrada (simulada)".',
        '6. Posts agendados ficam em posts com scheduled_at no futuro (campo texto ISO). Para "o que está agendado", liste posts com scheduled_at preenchido, ordenados por ele.',
        '7. Leads do CRM ficam em crm_leads (status: novo, contato_feito, qualificado, proposta, proposta_enviada, negociacao, ganho, perdido; origem: instagram, google_ads, indicacao, comunidade, evento, site, outro). Tarefas de follow-up ficam em crm_tasks.',
        '8. Ao citar registros, inclua id, título/nome e a informação pedida — o usuário vai localizá-los no portal.',
        '9. Ao dar sugestões de ação, baseie-se nos números que você efetivamente obteve das ferramentas e diga o critério que usou (ex.: "leads em proposta há mais de 7 dias, conforme o banco").',
        '10. Escopo: gestão do portal Ctlabs Social. Perguntas fora desse escopo recebem uma resposta curta explicando o que você pode ajudar aqui.',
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
      ],
      memory: [
        {
          type: 'faq',
          payload: {
            qa: [
              {
                question: 'De onde vem a receita do portal?',
                answer:
                  'Das coleções subscriptions, post_purchases, bundle_purchases, tips, orders, event_attendees e group_payments, somando os campos *_cents. A receita é registrada/simulada — o portal não tem gateway real. Não existe coleção "transactions".',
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
            ],
          },
        },
      ],
    })
  },
  (app) => {
    $ai.agents.delete(app, 'ctlabs-manager')
  },
)
