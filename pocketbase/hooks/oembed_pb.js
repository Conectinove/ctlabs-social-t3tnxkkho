/// <reference path="../pb_data/types.d.ts" />
/**
 * oEmbed proxy — GET /backend/v1/oembed?url=...
 *
 * O navegador não consegue chamar os endpoints oEmbed do SoundCloud
 * (sem CORS) nem o do Spotify diretamente em alguns contextos; este proxy
 * no pb_hooks busca o título/thumbnail do lado do servidor e devolve JSON
 * enxuto { title, thumbnail_url, provider_name }.
 *
 * Padrão do projeto (discord.pb.js): e.next() no fim? — em routerAdd não há
 * next a chamar; console.log apenas dentro de handlers.
 */

routerAdd('GET', '/backend/v1/oembed', (e) => {
  const target = (e.requestInfo().query.url || '').toString().trim()

  if (!target || !/^https?:\/\//i.test(target)) {
    return e.json(400, { message: 'Parâmetro url inválido.' })
  }

  // Somente provedores conhecidos — o proxy não é um fetch aberto.
  const allowed = [
    /^https?:\/\/(?:open\.)?spotify\.com\//i,
    /^https?:\/\/(?:www\.)?soundcloud\.com\//i,
    /^https?:\/\/(?:www\.)?youtube\.com\//i,
    /^https?:\/\/youtu\.be\//i,
    /^https?:\/\/(?:www\.)?vimeo\.com\//i,
  ]
  if (!allowed.some((re) => re.test(target))) {
    return e.json(400, { message: 'Provedor de embed não suportado.' })
  }

  // SoundCloud expõe oEmbed público; Spotify também (sem CORS no navegador).
  const endpoint = 'https://soundcloud.com/oembed?format=json&url=' + encodeURIComponent(target)
  const endpointSpotify = 'https://open.spotify.com/oembed?url=' + encodeURIComponent(target)

  const isSpotify = /open\.spotify\.com/i.test(target)
  const url = isSpotify ? endpointSpotify : endpoint

  try {
    const res = $http.send({
      url,
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      timeout: 10,
    })
    if (res.statusCode < 200 || res.statusCode >= 300) {
      return e.json(502, {
        message: 'O provedor não respondeu com sucesso (status ' + res.statusCode + ').',
      })
    }
    let data = {}
    try {
      data = JSON.parse(res.raw || '{}')
    } catch (_) {
      return e.json(502, { message: 'Resposta ilegível do provedor.' })
    }
    return e.json(200, {
      title: typeof data.title === 'string' ? data.title : '',
      thumbnail_url: typeof data.thumbnail_url === 'string' ? data.thumbnail_url : '',
      provider_name: isSpotify ? 'Spotify' : 'SoundCloud',
    })
  } catch (err) {
    return e.json(502, {
      message: 'Falha de rede ao consultar o provedor: ' + (err?.message || 'tente novamente'),
    })
  }
})
