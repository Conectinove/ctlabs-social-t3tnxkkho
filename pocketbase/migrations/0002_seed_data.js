migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    const communities = app.findCollectionByNameOrId('communities')
    const posts = app.findCollectionByNameOrId('posts')
    const follows = app.findCollectionByNameOrId('follows')
    const commMembers = app.findCollectionByNameOrId('community_members')

    // 1. Criar usuário principal (ronaldoconectinove@gmail.com)
    let ronaldoUser
    try {
      ronaldoUser = app.findAuthRecordByEmail('_pb_users_auth_', 'ronaldoconectinove@gmail.com')
    } catch (_) {
      ronaldoUser = new Record(users)
      ronaldoUser.setEmail('ronaldoconectinove@gmail.com')
      ronaldoUser.setPassword('Skip@Pass')
      ronaldoUser.setVerified(true)
      ronaldoUser.set('name', 'Ronaldo Barreto')
      ronaldoUser.set('username', 'ronaldobarreto1')
      ronaldoUser.set('bio', 'Criador e entusiasta de streaming e tecnologia no Ctlabs Social.')
      ronaldoUser.set('verified', false)
      app.save(ronaldoUser)
    }

    // 2. Criar outros usuários do print de referência
    // zakiman, thejiggyjoe, aidamoodi, akademiks, stocks, alexis, henrik, bijan, sachibr
    const seedUsersData = [
      {
        email: 'zakiman@ctlabs.social',
        name: 'zakiman',
        username: 'zakiman',
        verified: true,
        is_live: true,
        stream_title: 'CyberPunk Stream be Like: 🧃🔥',
        stream_url: 'https://kick.com/zakiman',
        bio: 'Night City runner & FPS streamer.',
      },
      {
        email: 'thejiggyjoe@ctlabs.social',
        name: 'thejiggyjoe',
        username: 'thejiggyjoe',
        verified: true,
        is_live: true,
        stream_title: "I Haven't Played Ocarina Of Time since The Original Release!",
        stream_url: 'https://kick.com/thejiggyjoe',
        bio: 'Retro gaming and modern chaos.',
      },
      {
        email: 'aidamoodi@ctlabs.social',
        name: 'aidamoodi',
        username: 'aidamoodi',
        verified: true,
        is_live: true,
        stream_title: 'Chill vibes and music production',
        stream_url: 'https://twitch.tv/aidamoodi',
        bio: 'Music producer & live gamer',
      },
      {
        email: 'akademiks@ctlabs.social',
        name: 'akademiks',
        username: 'akademiks',
        verified: true,
        is_live: true,
        stream_title: 'Late Night Talk & Reactions',
        stream_url: 'https://rumble.com/akademiks',
        bio: 'DJ Akademiks official updates.',
      },
      {
        email: 'stocks@ctlabs.social',
        name: 'stocks',
        username: 'stocks',
        verified: false,
        is_live: true,
        stream_title: 'Market Open Analysis & Live Trading',
        stream_url: 'https://youtube.com/stocks',
        bio: 'Day trading and crypto charts.',
      },
      {
        email: 'alexis@ctlabs.social',
        name: 'alexis',
        username: 'alexis',
        verified: false,
        is_live: false,
        bio: 'Community manager @ Angels',
      },
      {
        email: 'henrik@ctlabs.social',
        name: 'henrik',
        username: 'henrik',
        verified: false,
        is_live: false,
        bio: 'Henrik Pohlmann - Creator',
      },
      {
        email: 'bijan@ctlabs.social',
        name: 'bijan',
        username: 'bijan',
        verified: false,
        is_live: false,
        bio: 'Tech enthusiast and esports fan',
      },
      {
        email: 'sachibr@ctlabs.social',
        name: 'sachibr',
        username: 'sachibr',
        verified: true,
        is_live: false,
        bio: 'Streamer BR de FPS e RP',
      },
    ]

    const userRecords = {}
    for (const u of seedUsersData) {
      let rec
      try {
        rec = app.findAuthRecordByEmail('_pb_users_auth_', u.email)
      } catch (_) {
        rec = new Record(users)
        rec.setEmail(u.email)
        rec.setPassword('Skip@Pass')
        rec.setVerified(true)
        rec.set('name', u.name)
        rec.set('username', u.username)
        rec.set('bio', u.bio || '')
        rec.set('verified', !!u.verified)
        rec.set('is_live', !!u.is_live)
        rec.set('stream_title', u.stream_title || '')
        rec.set('stream_url', u.stream_url || '')
        app.save(rec)
      }
      userRecords[u.username] = rec
    }

    // 3. Criar Comunidades em Alta do print
    // Angels (dono: alexis, 99 membros), Lost City Family (dono: thelostdrake, 6 membros), Mtz Family (dono: mtzslivegaming, 16 membros)
    const seedCommunities = [
      {
        name: 'Angels',
        slug: 'angels',
        description: 'Comunidade oficial de streamers e criadores Angels.',
        owner: userRecords['alexis']?.id || ronaldoUser.id,
        members_count: 99,
      },
      {
        name: 'Lost City Family',
        slug: 'lost-city-family',
        description: 'Família Lost City - streams de GTA RP e aventuras.',
        owner: userRecords['thejiggyjoe']?.id || ronaldoUser.id,
        members_count: 6,
      },
      {
        name: 'Mtz Family',
        slug: 'mtz-family',
        description: 'Comunidade competitiva e resenha dos canais MTZ.',
        owner: userRecords['zakiman']?.id || ronaldoUser.id,
        members_count: 16,
      },
    ]

    const commRecords = {}
    for (const c of seedCommunities) {
      let commRec
      try {
        commRec = app.findFirstRecordByData('communities', 'slug', c.slug)
      } catch (_) {
        commRec = new Record(communities)
        commRec.set('name', c.name)
        commRec.set('slug', c.slug)
        commRec.set('description', c.description)
        commRec.set('owner', c.owner)
        commRec.set('members_count', c.members_count)
        app.save(commRec)
      }
      commRecords[c.slug] = commRec

      // Vincular Ronaldo como membro em Angels para o sidebar "Comunidade"
      try {
        app.findFirstRecordByFilter(
          'community_members',
          `community='${commRec.id}' && user='${ronaldoUser.id}'`,
        )
      } catch (_) {
        const memberRec = new Record(commMembers)
        memberRec.set('community', commRec.id)
        memberRec.set('user', ronaldoUser.id)
        memberRec.set('role', 'member')
        app.save(memberRec)
      }
    }

    // 4. Criar Follows para o Ronaldo (Seguindo: sachibr)
    if (userRecords['sachibr']) {
      try {
        app.findFirstRecordByFilter(
          'follows',
          `follower='${ronaldoUser.id}' && following='${userRecords['sachibr'].id}'`,
        )
      } catch (_) {
        const followRec = new Record(follows)
        followRec.set('follower', ronaldoUser.id)
        followRec.set('following', userRecords['sachibr'].id)
        app.save(followRec)
      }
    }

    // 5. Criar Posts realistas do feed
    // Post 1: zakiman - CyberPunk Stream be Like: 🧃🔥
    if (userRecords['zakiman']) {
      try {
        app.findFirstRecordByFilter(
          'posts',
          `author='${userRecords['zakiman'].id}' && stream_platform='Kick'`,
        )
      } catch (_) {
        const post1 = new Record(posts)
        post1.set('author', userRecords['zakiman'].id)
        post1.set(
          'content',
          '🟡CyberPunk Stream be Like: 🧃🔥\n\nHoje é dia de completar as missões secundárias insanas e explorar Night City!',
        )
        post1.set('is_live_post', true)
        post1.set('stream_title', 'zakiman Stream - Watch Live on Kick')
        post1.set('stream_url', 'https://kick.com/zakiman')
        post1.set('stream_platform', 'Kick')
        post1.set('likes_count', 14)
        post1.set('comments_count', 3)
        post1.set('shares_count', 2)
        app.save(post1)
      }
    }

    // Post 2: thejiggyjoe - I Haven't Played Ocarina Of Time since The Original Release!
    if (userRecords['thejiggyjoe']) {
      try {
        app.findFirstRecordByFilter(
          'posts',
          `author='${userRecords['thejiggyjoe'].id}' && stream_platform='Kick'`,
        )
      } catch (_) {
        const post2 = new Record(posts)
        post2.set('author', userRecords['thejiggyjoe'].id)
        post2.set(
          'content',
          "I Haven't Played Ocarina Of Time since The Original Release!\n\nNostalgia pura rodando agora ao vivo. Chega mais na live!",
        )
        post2.set('is_live_post', true)
        post2.set('stream_title', 'TheJiggyJoe Stream - Watch Live on Kick')
        post2.set('stream_url', 'https://kick.com/thejiggyjoe')
        post2.set('stream_platform', 'Kick')
        post2.set('likes_count', 42)
        post2.set('comments_count', 8)
        post2.set('shares_count', 5)
        app.save(post2)
      }
    }

    // Post 3: sachibr - para aparecer na aba "Seguindo"
    if (userRecords['sachibr']) {
      try {
        app.findFirstRecordByFilter('posts', `author='${userRecords['sachibr'].id}'`)
      } catch (_) {
        const post3 = new Record(posts)
        post3.set('author', userRecords['sachibr'].id)
        post3.set(
          'content',
          'Fala galera do Ctlabs! Montando o setup novo aqui para as lives da semana. O que acham?',
        )
        post3.set('likes_count', 27)
        post3.set('comments_count', 5)
        post3.set('shares_count', 1)
        app.save(post3)
      }
    }
  },
  (app) => {
    // down
  },
)
