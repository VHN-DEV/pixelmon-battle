// The championship broadcast page (/broadcast): a 1920×1080 overlay, scaled to the window, for streaming software. It frames
// the live battle (the multi view) with the score bar, chat betting, the group and the round results, and covers it with full
// scenes (starting soon, break, group recap, call, final). ?scene= forces a scene and ?mute=1 silences it; when the page
// stalls it reloads itself.

// the stage size and the timings (ms) of the cards and of the reload; the code writes these numbers out and does not use them
const WIDTH = 1920,
  HEIGHT = 1080,
  WINNER_CARD_MS = 6e3,
  PREVIEW_MS = 1e4,
  RESULT_WAIT_MS = 3e3,
  NO_FRAMES_MS = 2e4,
  CONNECTION_DOWN_MS = 25e3,
  NO_UPDATES_MS = 12e4,
  // the scenes ?scene= can force (auto: chosen from the championship state)
  BROADCAST_SCENES = ['auto', 'soon', 'break', 'final'];
/**
 * Builds the broadcast page and starts its refresh loops. multi is the multi-battle view (its current() is the battle shown),
 * el makes elements; img, faceUrl, monName and sideName draw and name things; broadcastMix starts the sound mix of the
 * stream, drawBracket draws the bracket and connected() tells whether the socket is up (me is not used). Returns onCup (each
 * championship update), welcome and state (also window.pbrBroadcast).
 */
function startBroadcast({
  multi: multi,
  me: me,
  el: el,
  img: img,
  faceUrl: faceUrl,
  monName: monName,
  sideName: sideName,
  sendMsg: sendMsg,
  broadcastMix: broadcastMix,
  drawBracket: drawBracket,
  connected: connected,
  params = new URLSearchParams(location.search),
}) {
  const sceneParam = BROADCAST_SCENES.includes(params.get('scene')) ? params.get('scene') : 'auto',
    muted = params.get('mute') === '1';
  document.body.classList.add('broadcast');
  {
    const link = document.createElement('link');
    ((link.rel = 'stylesheet'), (link.href = '/online/broadcast.css'), document.head.append(link));
  }
  document.title = 'Pixelmon Battle · Broadcast';
  const root = el('div', 'bc');
  root.id = 'bc';
  const top = el('div', 'bc-top'),
    titleLabel = el('b', 'bc-title', 'PIXELMON BATTLE 6v6 CHAMPIONSHIP'),
    roundLabel = el('span', 'bc-round'),
    playersLabel = el('span', 'bc-left');
  top.append(roundLabel, titleLabel, playersLabel);
  const battleArea = el('div', 'bc-battle'),
    sidebar = el('div', 'bc-side'),
    betPanel = el('div', 'bc-panel bc-bet'),
    groupPanel = el('div', 'bc-panel bc-group'),
    resultsPanel = el('div', 'bc-panel bc-results');
  sidebar.append(betPanel, groupPanel, resultsPanel);
  const bottom = el('div', 'bc-bottom'),
    playerBoxes = [el('div', 'bc-player red'), el('div', 'bc-player blue')],
    scoreBox = el('div', 'bc-score');
  bottom.append(playerBoxes[0], scoreBox, playerBoxes[1]);
  const over = el('div', 'bc-over');
  over.hidden = true;
  const card = el('div', 'bc-card');
  ((card.hidden = true), battleArea.append(card), root.append(top, battleArea, sidebar, bottom, over), document.body.append(root));
  // the multi-battle view, moved into the battle area
  const multiView = document.getElementById('multi');
  multiView && battleArea.prepend(multiView);
  // scales the 1920×1080 stage to fit the window, centred
  const fit = () => {
    const scale = Math.min(innerWidth / 1920, innerHeight / 1080);
    ((root.style.transform = `scale(${scale})`),
      (root.style.left = `${(innerWidth - 1920 * scale) / 2}px`),
      (root.style.top = `${(innerHeight - 1080 * scale) / 2}px`));
  };
  (addEventListener('resize', fit), fit());
  // the sound mix of the stream, started at once or, where the browser blocks that, on the first tap
  let sound = null;
  const startSound = () => {
    if (!(muted || sound))
      try {
        sound = broadcastMix();
      } catch (error) {
        console.warn('[broadcast] sound:', error.message);
      }
  };
  muted ||
    (startSound(),
    addEventListener('pointerdown', startSound, {
      once: true,
    }));
  // cup: the last championship update and cupAt its time; frameAt: the last animation frame; downSince: since when the
  // connection is down; lastResult: the finished battle of the winner card; previewId: the match on the up-next card
  let cup = null,
    cupAt = Date.now(),
    frameAt = performance.now(),
    downSince = 0,
    lastResult = null,
    previewId = null;
  // the page state, readable from outside: the scene and card shown, the results and the tap() of the sound
  const state = (window.pbrBroadcast = {
      scene: 'auto',
      mode: '',
      results: [],
      reloads: 0,
      mismatches: [],
      tap: () => (sound ? sound.tap() : null),
    }),
    // the scene: the championship's choice unless auto, else ?scene=
    currentScene = () => {
      const scene = cup?.champ?.scene;
      return scene && scene !== 'auto' ? scene : sceneParam;
    },
    champ = () => cup?.champ || {},
    formatNumber = (value) => (value || 0).toLocaleString('en-US'),
    formatClock = (ms) => {
      const seconds = Math.max(0, Math.ceil(ms / 1e3));
      return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    },
    roundName = (ref) => {
      if (!cup || ref == null) return '';
      const round = +String(ref).split('.')[0];
      return cup.labels?.[round] || '';
    },
    setChildren = (node, children) => {
      node.replaceChildren(...children.filter(Boolean));
    },
    // bracket matches by their live battle id, kept after the bracket moves on
    matchByLive = new Map(),
    matchOf = (live) => {
      const match = cup?.rounds?.flat().find((candidate) => candidate.live === live);
      return (match && matchByLive.set(live, match), match || matchByLive.get(live) || null);
    },
    // the name on a side of a battle: the bracket player's, else the battle's own
    playerName = (teams, side, live) => {
      const match = live && matchOf(live);
      return (match && (side === 0 ? match.a : match.b)?.name) || sideName(teams, side);
    };
  /** A row of Pokémon icons; fainted ones are dimmed and the one with the gimmick (gimmick.mon) is marked. */
  function teamRow(keys, fainted = [], gimmick = null) {
    const row = el('div', 'bc-team');
    return (
      keys.forEach((key, index) => {
        const mon = el('div', 'bc-mon' + (fainted[index] ? ' down' : '') + (gimmick?.mon === index ? ' mega' : ''));
        (mon.append(img(key)), (mon.title = monName(key)), row.append(mon));
      }),
      row
    );
  }
  /** A trainer's face picture (red when unknown). */
  function face(trainer) {
    const image = new Image();
    return ((image.src = faceUrl(trainer || 'red')), (image.alt = ''), (image.className = 'bc-face'), image);
  }
  // each draw function keeps a key of what it drew last and skips a redraw of the same
  let scoreKey = '';
  /** The bottom bar: both players with team, HP and seed, and the series score or VS, with the battle clock. */
  function drawScore(view) {
    const cards = champ().cards,
      group = champ().group,
      main = view?.main,
      match = main && matchOf(main.id),
      sideInfo = (side) => {
        if (!main) return null;
        const teams = main.teams.filter((team, index) => (team.side ?? index) === side),
          first = teams[0] || {},
          mons = main.b ? main.b.teams.filter((team, index) => (team.side ?? index) === side).flatMap((team) => team.mons) : null,
          entry = match ? (side === 0 ? match.a : match.b) : null,
          cardMatch = cards?.matches?.find((candidate) => candidate.ref === match?.ref),
          cardTeam = cardMatch ? (side === 0 ? cardMatch.a : cardMatch.b)?.team : null;
        return {
          name: entry?.name || sideName(main.teams, side),
          trainer: entry?.trainer || first.trainer,
          keys: first.mons || [],
          fainted: mons ? mons.map((mon) => !!mon.fainted) : [],
          seed: entry?.seed ?? null,
          gimmick: cardTeam?.gimmick ?? null,
          hp:
            mons && mons.length ? mons.reduce((sum, mon) => sum + (mon.fainted ? 0 : Math.max(0, mon.hp) / mon.maxHp), 0) / mons.length : 1,
        };
      },
      red = sideInfo(0),
      blue = sideInfo(1),
      series = main?.m?.series,
      fighting = main?.b && main.b.phase === 'fight' && !main.b.over,
      timeLeft = fighting ? main.E.timeLeft(main.b) : null,
      key = JSON.stringify([red, blue, series?.score, timeLeft, !!main?.ended]);
    if (key === scoreKey) return;
    ((scoreKey = key),
      (bottom.hidden = !main),
      [red, blue].forEach((info, side) => {
        if (!info) {
          playerBoxes[side].replaceChildren();
          return;
        }
        const hpBar = el('div', 'bc-hp'),
          fill = el('i');
        ((fill.style.width = `${Math.round(info.hp * 100)}%`),
          (fill.className = info.hp < 0.25 ? 'bad' : info.hp < 0.5 ? 'mid' : ''),
          hpBar.append(fill));
        const nameRow = el('div', 'bc-name');
        nameRow.append(el('b', '', info.name), info.seed != null ? el('span', 'bc-seed', `#${info.seed}`) : '');
        const who = el('div', 'bc-who');
        (who.append(nameRow, teamRow(info.keys, info.fainted, info.gimmick), hpBar),
          playerBoxes[side].replaceChildren(...(side === 0 ? [face(info.trainer), who] : [who, face(info.trainer)])));
      }));
    const parts = [];
    (series
      ? parts.push(
          el('div', 'bc-series', `${series.score[0]} \u2013 ${series.score[1]}`),
          el('div', 'bc-small', `Best of ${series.bestOf}`),
        )
      : parts.push(el('div', 'bc-vs', 'VS')),
      timeLeft != null && parts.push(el('div', 'bc-clock', `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}`)),
      setChildren(scoreBox, parts));
  }
  /** The top bar: the round and group, the title and how many players are in. */
  function drawTop(view) {
    const info = champ(),
      group = info.group,
      ref = view?.main ? matchOf(view.main.id)?.ref : group?.main;
    ((titleLabel.textContent = (cup?.name || 'Pixelmon Battle 6v6 Championship').toUpperCase()),
      (roundLabel.textContent = [roundName(ref), group ? `Group ${group.n}` : ''].filter(Boolean).join(' · ')),
      (playersLabel.textContent = cup
        ? cup.state === 'done'
          ? 'Finished'
          : `${info.playersIn ?? cup.players?.length ?? 0} players in`
        : ''));
  }
  let betKey = '';
  /** The chat betting panel: how to bet, the pools and odds of both sides, the last bets and the result. */
  function drawBet() {
    const bet = champ().bet,
      cards = champ().cards,
      now = Date.now(),
      battle = bet?.battle,
      closesAt = cards?.phase === 'calling' ? cards.endsAt : null,
      key = JSON.stringify([bet?.on, bet?.chat, battle, bet?.events?.at(-1)?.seq, closesAt && Math.ceil((closesAt - now) / 1e3)]);
    if (key === betKey) return;
    if (((betKey = key), !bet || !battle)) {
      setChildren(betPanel, [
        el('h3', '', 'Chat betting'),
        el(
          'p',
          'bc-small',
          bet
            ? bet.on
              ? 'Bets open when the next group is called.'
              : `Off (${bet.chat || 'no stream link'})`
            : 'Bets open when the championship starts.',
        ),
        el('p', 'bc-how', '!points  ·  !red <name>  ·  !blue <name>'),
      ]);
      return;
    }
    const pools = battle.pools,
      total = pools.a + pools.b,
      oddsOf = (pool) => (pool && total ? total / pool : null),
      oddsRed = oddsOf(pools.a),
      oddsBlue = oddsOf(pools.b),
      status =
        battle.state === 'open'
          ? el('div', 'bc-betstate open', closesAt ? `BETS CLOSE IN ${formatClock(closesAt - now)}` : 'BETS OPEN')
          : battle.state === 'closed'
            ? el('div', 'bc-betstate shut', 'BETS CLOSED')
            : el(
                'div',
                'bc-betstate done',
                battle.result?.refund ? 'BETS REFUNDED' : `${battle.result?.winner === 'a' ? battle.a : battle.b} WINS`,
              ),
      betLine = (label, points, bets, ratio, side) => {
        const line = el('div', 'bc-betline ' + side);
        return (
          line.append(
            el('b', '', label),
            el('span', '', `${formatNumber(points)} pts \xB7 ${bets} bet${bets === 1 ? '' : 's'}`),
            el('em', '', ratio ? `${ratio.toFixed(2)}x` : '—'),
          ),
          line
        );
      },
      meter = el('div', 'bc-meter'),
      fill = el('i');
    ((fill.style.width = `${total ? Math.round((pools.a * 100) / total) : 50}%`), meter.append(fill));
    const footer =
        battle.state === 'open'
          ? el('p', 'bc-how', `!red ${battle.a}  \xB7  !blue ${battle.b}  \xB7  !bet <name> <points|all|half>`)
          : battle.state === 'settled' && battle.result && !battle.result.refund
            ? el(
                'p',
                'bc-how',
                `${battle.result.right} right \xB7 ${formatNumber(battle.result.paid)} points paid${battle.result.best ? ` \xB7 best: ${battle.result.best.name} +${formatNumber(battle.result.best.win)}` : ''}`,
              )
            : null,
      feed = el('div', 'bc-feed');
    for (const event of (bet.events || [])
      .filter((item) => item.t === 'bet')
      .slice(-3)
      .reverse())
      feed.append(el('span', '', `${event.name}: ${formatNumber(event.amount)} on ${event.pick}`));
    setChildren(betPanel, [
      el('h3', '', `Chat bet \xB7 ${battle.round || ''}`),
      status,
      betLine(battle.a, pools.a, pools.na, oddsRed, 'red'),
      meter,
      betLine(battle.b, pools.b, pools.nb, oddsBlue, 'blue'),
      footer,
      feed,
    ]);
  }
  let groupKey = '';
  /** The group panel (the other matches of the group on stream) and the results of the current round. */
  function drawGroup(view) {
    const cards = champ().cards,
      rounds = cup?.rounds || [],
      mainRef = (view?.main ? matchOf(view.main.id)?.ref : null) ?? cards?.main,
      key = JSON.stringify([
        cards?.n,
        cards?.matches?.map((match) => [match.ref, match.score]),
        mainRef,
        rounds
          .flat()
          .map((match) => match.winner)
          .join(''),
      ]);
    if (key === groupKey) return;
    groupKey = key;
    const others = (cards?.matches || []).filter((match) => match.ref !== mainRef),
      line = (left, right, note = '') => {
        const row = el('div', 'bc-line');
        return (row.append(el('span', '', left), el('i', '', 'vs'), el('span', '', right), note ? el('em', '', note) : ''), row);
      };
    setChildren(groupPanel, [
      el('h3', '', cards ? `Also in group ${cards.n}` : 'Up next'),
      ...(others.length
        ? others.slice(0, 6).map((match) => line(`#${match.a?.seed} ${match.a?.name}`, `#${match.b?.seed} ${match.b?.name}`))
        : [el('p', 'bc-small', cards ? 'Only this match.' : 'The next group is called when this one is done.')]),
    ]);
    const roundIndex =
        mainRef != null
          ? +String(mainRef).split('.')[0]
          : rounds.findIndex((round) => round.some((match) => match.winner == null && !match.empty)),
      roundMatches = rounds[roundIndex] || [],
      finished = roundMatches.filter((match) => match.winner != null && !match.empty && match.a && match.b),
      pending = roundMatches.filter((match) => match.winner == null && !match.empty).length;
    setChildren(resultsPanel, [
      el('h3', '', `${cup?.labels?.[roundIndex] || 'Round'} \xB7 ${finished.length}/${finished.length + pending}`),
      ...finished
        .slice(-8)
        .reverse()
        .map((match) => {
          const winner = match.winner === 0 ? match.a : match.b,
            loser = match.winner === 0 ? match.b : match.a,
            row = el('div', 'bc-line res');
          return (row.append(el('b', '', winner?.name || '?'), el('i', '', 'beat'), el('span', '', loser?.name || '?')), row);
        }),
    ]);
  }
  /** The content of an up-next card: the label, both sides (face, name, seed, team) and the footer. */
  function versusCard(teams, label, footer, live) {
    const match = live && matchOf(live),
      vsBox = el('div', 'bc-vsbox'),
      drawSide = (side) => {
        const team = teams.filter((candidate, index) => (candidate.side ?? index) === side)[0] || {},
          entry = match && (side === 0 ? match.a : match.b),
          column = el('div', 'bc-vsside ' + (side ? 'blue' : 'red'));
        return (
          column.append(
            ...[
              face(entry?.trainer || team.trainer),
              el('b', '', playerName(teams, side, live)),
              entry?.seed != null ? el('span', 'bc-seed', `Seed #${entry.seed}`) : null,
              teamRow(team.mons || []),
            ].filter(Boolean),
          ),
          column
        );
      };
    return (
      vsBox.append(drawSide(0), el('div', 'bc-x', 'VS'), drawSide(1)),
      [el('div', 'bc-cardlabel', label), vsBox, footer].filter(Boolean)
    );
  }
  /**
   * The card over the battle: the winner for 6 s after a battle ends, then the next match for 10 s, or a card while the live
   * battle loads or catches up. The server's result wins over this page's own, and a disagreement goes into state.mismatches.
   */
  function drawCard(view, now) {
    const main = view?.main;
    if (main?.ended && (!lastResult || lastResult.id !== main.id)) {
      const pageWinner = main.b?.done ? main.E.winnerSide(main.b) : null,
        serverWinner = main.ended.winner;
      if (main.resultAt || now - main.endedAt > 3e3 || (pageWinner != null && pageWinner !== serverWinner)) {
        const match = matchOf(main.id);
        ((lastResult = {
          id: main.id,
          at: now,
          winner: serverWinner,
          teams: main.teams,
          m: main.m,
          surrender: main.ended.surrender,
          timeout: main.ended.timeout,
          names: [playerName(main.teams, 0, main.id), playerName(main.teams, 1, main.id)],
          trainers: match ? [match.a?.trainer, match.b?.trainer] : [],
        }),
          pageWinner != null &&
            pageWinner !== serverWinner &&
            (state.mismatches.push({
              id: main.id,
              server: serverWinner,
              page: pageWinner,
            }),
            console.warn("[broadcast] this page's copy disagreed; showing the server's result", main.id)),
          state.results.push({
            id: main.id,
            server: serverWinner,
            page: pageWinner,
          }),
          (previewId = null));
      }
    }
    if (lastResult && now - lastResult.at < 6e3) {
      if (card.dataset.k !== 'w' + lastResult.id) {
        card.dataset.k = 'w' + lastResult.id;
        const winner = lastResult.winner,
          team = lastResult.teams.filter((candidate, index) => (candidate.side ?? index) === winner)[0] || {},
          how =
            lastResult.surrender != null ? `${lastResult.names[lastResult.surrender]} gave up` : lastResult.timeout ? 'on time' : 'by K.O.';
        (setChildren(card, [
          el('div', 'bc-cardlabel', 'WINNER'),
          face(lastResult.trainers[winner] || team.trainer),
          el('div', 'bc-winner', lastResult.names[winner]),
          el('div', 'bc-small', how),
          teamRow(team.mons || []),
        ]),
          (card.className = 'bc-card win ' + (winner ? 'blue' : 'red')));
      }
      ((card.hidden = false), (state.mode = 'winner'));
      return;
    }
    if (lastResult && now - lastResult.at < 16e3) {
      let next = view.next || (main && main.id !== lastResult.id ? main : null);
      if (!next) {
        const nextLive = (cup?.liveOrder || []).find((id) => id !== lastResult.id),
          match = nextLive && matchOf(nextLive),
          cardMatch = match && champ().cards?.matches?.find((candidate) => candidate.ref === match.ref);
        cardMatch?.a &&
          cardMatch?.b &&
          (next = {
            id: nextLive,
            teams: [cardMatch.a, cardMatch.b].map((entrant, side) => ({
              side: side,
              name: entrant.name,
              trainer: entrant.trainer,
              mons: entrant.team?.mons || [],
            })),
          });
      }
      if (next) {
        if (card.dataset.k !== 'p' + next.id) {
          ((card.dataset.k = 'p' + next.id), (previewId = next.id));
          const ref = matchOf(next.id)?.ref;
          (setChildren(
            card,
            versusCard(
              next.teams,
              `UP NEXT \xB7 ${roundName(ref) || 'next match'}`,
              el('div', 'bc-small', `on screen in ${formatClock(lastResult.at + 6e3 + 1e4 - now)}`),
              next.id,
            ),
          ),
            (card.className = 'bc-card next'));
        } else card.querySelector('.bc-small:last-child')?.replaceChildren(`on screen in ${formatClock(lastResult.at + 6e3 + 1e4 - now)}`);
        ((card.hidden = false), (state.mode = 'preview'));
        return;
      }
    }
    const catching = main && !main.ended && main.loaded && main.upTo - main.frame > 60;
    if (main && !main.ended && (!main.loaded || catching)) {
      const key = (catching ? 'c' : 'l') + main.id;
      if (card.dataset.k !== key) {
        card.dataset.k = key;
        const ref = matchOf(main.id)?.ref;
        (setChildren(
          card,
          versusCard(
            main.teams,
            `LIVE NOW \xB7 ${roundName(ref) || 'the big match'}`,
            el('div', 'bc-small', catching ? 'Catching up with the battle…' : 'The battle is loading…'),
            main.id,
          ),
        ),
          (card.className = 'bc-card next'));
      }
      ((card.hidden = false), (state.mode = catching ? 'catching' : 'loading'));
      return;
    }
    ((card.hidden = true), (card.dataset.k = ''), (state.mode = main && !main.ended ? 'live' : 'waiting'));
  }
  let overKey = '';
  /** The scenes over the page: starting soon, break, final (or the champion), group recap, call of the next group, waiting. */
  function drawOver(view, now) {
    const scene = currentScene(),
      info = champ(),
      cards = info.cards;
    let overScene = null;
    if (
      (scene !== 'auto'
        ? (overScene = scene)
        : !cup || !info.started
          ? (overScene = 'soon')
          : cup.state === 'done'
            ? (overScene = 'final')
            : info.recap &&
                !(lastResult && now - lastResult.at < 6e3) &&
                !(view?.main?.ended && (!lastResult || lastResult.id !== view.main.id))
              ? (overScene = 'recap')
              : cards?.phase === 'calling' && !(view?.main && !view.main.ended) && !(lastResult && now - lastResult.at < 6e3)
                ? (overScene = 'call')
                : !view?.main && !(lastResult && now - lastResult.at < 16e3) && (overScene = 'wait'),
      (state.scene = overScene || 'live'),
      overScene && (state.mode = overScene),
      (over.hidden = !overScene),
      root.classList.toggle('bc-full', !!overScene && overScene !== 'call' && overScene !== 'wait'),
      !overScene)
    ) {
      overKey = '';
      return;
    }
    const countdown =
        overScene === 'soon' && cup?.startsAt
          ? Math.ceil((cup.startsAt - Date.now()) / 1e3)
          : overScene === 'call' && cards?.endsAt
            ? Math.ceil((cards.endsAt - Date.now()) / 1e3)
            : 0,
      recap = info.recap,
      recapLeft = overScene === 'recap' && recap ? (recap.held ? -1 : Math.ceil((recap.until - Date.now()) / 1e3)) : 0,
      key = JSON.stringify([
        overScene,
        countdown,
        recapLeft,
        recap?.n,
        cards?.n,
        cards?.matches?.map((match) => [match.a?.online, match.b?.online]),
        cup?.champion,
        cup?.rounds?.flat().filter((match) => match.winner != null).length,
      ]);
    if (key === overKey) return;
    ((overKey = key), (over.className = 'bc-over ' + overScene));
    const heading = (title, subtitle) => [el('div', 'bc-bigtitle', title), subtitle ? el('div', 'bc-sub', subtitle) : null];
    if (overScene === 'soon') {
      const startsAt = cup?.startsAt,
        left = startsAt ? startsAt - Date.now() : 0,
        bracket = el('div', 'bc-bracket');
      if (
        (setChildren(over, [
          ...heading(
            'STARTING SOON',
            startsAt && left > 0
              ? `${new Date(startsAt).toLocaleString('en-GB', {
                  weekday: 'long',
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'Europe/Oslo',
                })} (Norway) \xB7 ${formatClock(left)}`
              : 'The first group is about to be called',
          ),
          el('div', 'bc-sub2', `${cup?.players?.length || 64} players \xB7 double elimination \xB7 lose twice and you're out`),
          bracket,
        ]),
        cup?.rounds?.length)
      )
        try {
          drawBracket(bracket, cup, {});
        } catch {}
      return;
    }
    if (overScene === 'break') {
      const bracket = el('div', 'bc-bracket');
      if ((setChildren(over, [...heading('BREAK', 'Back in a few minutes'), bracket]), cup?.rounds?.length))
        try {
          drawBracket(bracket, cup, {});
        } catch {}
      return;
    }
    if (overScene === 'final') {
      if (cup?.state === 'done' && cup.champion) {
        const champion = cup.players?.find((player) => player.name === cup.champion);
        setChildren(over, [
          el('div', 'bc-cardlabel', '🏆 PIXELMON BATTLE 6v6 CHAMPION'),
          face(champion?.trainer),
          el('div', 'bc-bigtitle', cup.champion),
          el('div', 'bc-sub', 'Thanks for watching!'),
        ]);
      } else setChildren(over, [...heading('GRAND FINAL', 'Winners bracket champion vs losers bracket champion · best of 3')]);
      return;
    }
    if (overScene === 'recap' && recap) {
      drawRecap(recap);
      return;
    }
    if (overScene === 'call' && cards) {
      const featured = cards.matches.find((match) => match.ref === cards.main) || cards.matches[0],
        sideBox = (entry, colour) => {
          const box = el('div', 'bc-vsside ' + colour);
          return (
            box.append(
              face(entry?.trainer),
              el('b', '', entry?.name || '?'),
              el('span', 'bc-seed', `Seed #${entry?.seed ?? '?'}${entry && !entry.online ? ' · on auto' : ''}`),
              teamRow(entry?.team?.mons || [], [], entry?.team?.gimmick),
            ),
            box
          );
        },
        vsBox = el('div', 'bc-vsbox');
      vsBox.append(sideBox(featured.a, 'red'), el('div', 'bc-x', 'VS'), sideBox(featured.b, 'blue'));
      const others = cards.matches
          .filter((match) => match !== featured)
          .map((match) => el('span', '', `#${match.a?.seed} ${match.a?.name}  vs  #${match.b?.seed} ${match.b?.name}`)),
        list = el('div', 'bc-calllist');
      (list.append(...others),
        setChildren(over, [
          el('div', 'bc-cardlabel', `UP NEXT \xB7 ${featured.label}${featured.need > 1 ? ' · best of 3' : ''}`),
          vsBox,
          el('div', 'bc-countdown', cards.endsAt ? `Bets close in ${formatClock(cards.endsAt - Date.now())}` : ''),
          el('div', 'bc-how', `Bet in chat: !red ${featured.a?.name}  \xB7  !blue ${featured.b?.name}  \xB7  !bet <name> <points>`),
          others.length ? list : null,
        ]));
      return;
    }
    setChildren(over, [...heading('NEXT MATCH LOADING', 'The next group is called in a moment')]);
  }
  /** The recap of a finished group: a card per match with the winner, the score and its story, and the next group's time. */
  function drawRecap(recap) {
    const monLabel = (key) => (key ? monName(key) || key : '?'),
      matchCard = (match) => {
        const winner = match.winner,
          won = winner === 0 ? match.a : match.b,
          lost = winner === 0 ? match.b : match.a,
          stats = match.stats || {},
          tile = el('div', 'bc-rc' + (match.ref === recap.main ? ' main' : '')),
          head = el('div', 'bc-rchead');
        if (
          (head.append(el('span', '', match.label || '')),
          match.ref === recap.main && head.append(el('em', '', 'ON STREAM')),
          winner == null || !won)
        )
          return (tile.append(head, el('div', 'bc-small', 'not played')), tile);
        const winRow = el('div', 'bc-rcwin'),
          nameBox = el('div', 'bc-rcname');
        (winRow.append(face(won.trainer), nameBox),
          nameBox.append(
            el('b', '', won.name),
            el(
              'span',
              'bc-rcbeat',
              `#${won.seed} beat #${lost?.seed} ${lost?.name || '?'}${match.need > 1 ? ` \xB7 ${match.score[winner]}\u2013${match.score[1 - winner]}` : ''}`,
            ),
          ));
        const left = Array.isArray(stats.left) ? stats.left[winner] : null,
          lines = [];
        match.decided
          ? lines.push('decided by the organisers')
          : (left != null && lines.push(`${left} Pok\xE9mon left${left === 1 ? ': a close one!' : left >= 5 ? ': a stomp' : ''}`),
            stats.comeback && lines.push('COMEBACK: was down to its last Pokémon'),
            stats.star &&
              lines.push(
                `${monLabel(stats.star.key)} took ${stats.star.kos} K.O.s${stats.star.side !== winner ? ' (in a losing effort)' : ''}`,
              ),
            stats.lastKO?.by &&
              lines.push(
                `Final K.O.: ${monLabel(stats.lastKO.by)}${stats.lastKO.move ? `'s ${stats.lastKO.move}` : ''} on ${monLabel(stats.lastKO.ko)}`,
              ));
        const fate = el('div', 'bc-rcfate ' + (match.loser || ''));
        return (
          (fate.textContent =
            match.loser === 'out' ? `${lost?.name} is OUT` : match.loser === 'losers' ? `${lost?.name} drops to the losers bracket` : ''),
          tile.append(
            head,
            winRow,
            teamRow(won.team?.mons || [], [], won.team?.gimmick),
            ...lines.map((line) => el('div', 'bc-rcline', line)),
            fate,
          ),
          tile
        );
      },
      grid = el('div', 'bc-rcgrid n' + Math.min(8, recap.matches.length));
    grid.append(...recap.matches.map(matchCard));
    const countdown = el(
      'div',
      'bc-countdown' + (recap.held ? ' held' : ''),
      recap.held ? 'Next group: when the casters are ready' : `Next group in ${formatClock(recap.until - Date.now())}`,
    );
    setChildren(over, [
      el('div', 'bc-cardlabel', `GROUP ${recap.n} RESULTS \xB7 ${[...new Set(recap.matches.map((match) => match.label))].join(' · ')}`),
      grid,
      countdown,
    ]);
  }
  // ?stalltest=1 stops the frame loop after 3 s, once per session, to test the reload on a stall
  const stallTest = params.get('stalltest') === '1' && !sessionStorage.getItem('pbr.bcStallDone'),
    loadedAt = performance.now();
  /** Notes the time of each animation frame (frameAt), to notice a stalled page. */
  function onFrame() {
    if ((requestAnimationFrame(onFrame), stallTest && performance.now() - loadedAt > 3e3)) {
      try {
        sessionStorage.setItem('pbr.bcStallDone', '1');
      } catch {}
      return;
    }
    frameAt = performance.now();
  }
  // redraws four times a second; every 2 s, reloads the page when frames stopped for 20 s, the connection is down for 25 s or
  // a running cup sent nothing for 2 minutes (the reason survives the reload as state.lastReload)
  (requestAnimationFrame(onFrame),
    setInterval(() => {
      const now = performance.now(),
        view = multi.isOpen() ? multi.current() : null;
      (drawTop(view), drawScore(view), drawBet(), drawGroup(view), drawCard(view, now), drawOver(view, now));
    }, 250),
    setInterval(() => {
      const now = performance.now();
      (connected() ? (downSince = 0) : (downSince ||= now), document.visibilityState !== 'visible' && (frameAt = now));
      const reason =
        now - frameAt > 2e4
          ? 'no frames'
          : downSince && now - downSince > 25e3
            ? 'connection down'
            : cup?.state === 'running' && Date.now() - cupAt > 12e4
              ? 'no updates'
              : null;
      if (reason) {
        console.warn('[broadcast] reloading:', reason);
        try {
          sessionStorage.setItem('pbr.bcReload', `${Date.now()} ${reason}`);
        } catch {}
        location.reload();
      }
    }, 2e3));
  try {
    const reload = sessionStorage.getItem('pbr.bcReload');
    reload && ((state.lastReload = reload), sessionStorage.removeItem('pbr.bcReload'));
  } catch {}
  return {
    /** A championship update: kept, and the live battle opens once the championship runs. */
    onCup(cupState) {
      if (((cup = cupState), (cupAt = Date.now()), !!cupState)) {
        for (const match of cupState.rounds?.flat() || []) match.live && matchByLive.set(match.live, match);
        (cupState.champ?.admin === false && cupState.champ && (state.notAdmin = true),
          cupState.champ?.started &&
            cupState.state === 'running' &&
            !multi.isOpen() &&
            multi.open(cupState, {
              stream: true,
              broadcast: true,
            }));
      }
    },
    /** On (re)connecting: asks the server for the championship (cupView). */
    welcome(data) {
      data &&
        sendMsg({
          t: 'cupView',
          code: 'S2',
        });
    },
    state: state,
  };
}
export { BROADCAST_SCENES, startBroadcast };
