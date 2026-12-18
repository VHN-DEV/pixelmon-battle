// The live stream page: a 1920 × 1080 broadcast (or vertical with ?layout=vertical) that shows real battles as they
// happen, in the order of the server's list, and replays when nothing live is good enough. A sidebar shows what
// comes next, the latest results and how many players are online. The page reloads itself when frames, the connection or
// the list stop. window.pbrStream exposes its state to the streaming tools.

// timings in ms, and the score margin (unused: the code below writes the numbers out)
const LIST_EVERY_MS = 4e3,
  IDLE_BEFORE_REPLAY_MS = 8e3,
  WINNER_CARD_MS = 6e3,
  NO_FRAMES_MS = 2e4,
  CONNECTION_DOWN_MS = 25e3,
  NO_LIST_MS = 6e4,
  SCORE_MARGIN = 3,
  FORMAT_NAMES = {
    '3v3': '3v3',
    '6v6': '6v6',
    dbl: 'Doubles',
    tag: 'Tag Team',
    pick4: 'Pick 4',
    mono: 'Monotype',
  };
/**
 * Builds the stream page. multi shows several battles; el, img, faceUrl, monName and sideName draw; sendMsg and connected talk
 * to the server; broadcastMix sets the sound up for streaming. Returns the message handlers.
 */
function startStream({
  multi: multi,
  el: el,
  img: img,
  faceUrl: faceUrl,
  monName: monName,
  sideName: sideName,
  sendMsg: sendMsg,
  broadcastMix: broadcastMix,
  connected: connected,
  params = new URLSearchParams(location.search),
}) {
  const vertical = params.get('layout') === 'vertical',
    muted = params.get('mute') === '1',
    width = vertical ? 1080 : 1920,
    height = vertical ? 1920 : 1080;
  document.body.classList.add('broadcast', 'pbstream');
  for (const href of ['/online/broadcast.css', '/online/stream.css']) {
    const link = document.createElement('link');
    ((link.rel = 'stylesheet'), (link.href = href), document.head.append(link));
  }
  document.title = 'Pixelmon Battle · Live';
  const root = el('div', 'bc st' + (vertical ? ' vert' : ''));
  root.id = 'bc';
  const top = el('div', 'bc-top st-top'),
    badge = el('span', 'st-badge'),
    formatLabel = el('span', 'st-fmt'),
    title = el('b', 'bc-title', 'PIXELMON BATTLE'),
    site = el('span', 'st-site', location.host),
    topLeft = el('span', 'st-topl');
  (topLeft.append(badge, formatLabel), top.append(topLeft, title, site));
  const battleArea = el('div', 'bc-battle'),
    card = el('div', 'bc-card');
  ((card.hidden = true), battleArea.append(card));
  const sidebar = el('div', 'bc-side st-side'),
    playPanel = el('div', 'bc-panel st-play'),
    nextPanel = el('div', 'bc-panel st-next'),
    resultsPanel = el('div', 'bc-panel st-res'),
    onlineLine = el('div', 'st-on');
  (playPanel.append(
    el('div', 'st-playtop', 'PLAY FREE IN YOUR BROWSER'),
    el('div', 'st-url', location.host),
    el('div', 'st-playsub', 'Real-time Pokémon battles · ranked ladders · no download'),
  ),
    sidebar.append(playPanel, nextPanel, resultsPanel, onlineLine));
  const bottom = el('div', 'bc-bottom'),
    playerBoxes = [el('div', 'bc-player red'), el('div', 'bc-player blue')],
    scoreBox = el('div', 'bc-score');
  bottom.append(playerBoxes[0], scoreBox, playerBoxes[1]);
  const over = el('div', 'bc-over st-over');
  over.hidden = true;
  const note = el('div', 'st-note', 'Battles are shown with every player’s OK · turn it off any time in Settings');
  (root.append(top, battleArea, sidebar, bottom, over, note), document.body.append(root));
  const multiView = document.getElementById('multi');
  multiView && battleArea.prepend(multiView);
  const fit = () => {
    const scale = Math.min(innerWidth / width, innerHeight / height);
    ((root.style.transform = `scale(${scale})`),
      (root.style.left = `${(innerWidth - width * scale) / 2}px`),
      (root.style.top = `${(innerHeight - height * scale) / 2}px`));
  };
  (addEventListener('resize', fit), fit());
  let sound = null;
  const startSound = () => {
    if (!(muted || sound))
      try {
        sound = broadcastMix();
      } catch (error) {
        console.warn('[stream] sound:', error.message);
      }
  };
  muted ||
    (startSound(),
    addEventListener('pointerdown', startSound, {
      once: true,
    }));
  // battleInfo: format, players and score of each battle shown; results: the latest winners; replays: the replays shown, by id;
  // liveOrder: the battles to show, the main one first
  const battleInfo = new Map(),
    results = [],
    replays = new Map(),
    ended = new Set();
  let liveOrder = [],
    list = null,
    listAt = 0,
    frameAt = performance.now(),
    downSince = 0,
    liveAt = performance.now(),
    lastResult = null;
  const state = (window.pbrStream = {
      mode: 'starting',
      main: null,
      next: null,
      replay: false,
      shown: [],
      gone: [],
      listAt: 0,
      reloads: 0,
      tap: () => (sound ? sound.tap() : null),
    }),
    cupState = () => ({
      name: 'Pixelmon Battle Live',
      rounds: [],
      liveOrder: liveOrder,
      state: 'running',
    }),
    openMulti = () => {
      multi.isOpen() ||
        multi.open(cupState(), {
          stream: true,
          broadcast: true,
        });
    };
  /**
   * The director: keeps up to two battles queued, the best live one unless a replay scores clearly higher, and a replay when
   * nothing has been live for a while or the main battle is nearly over.
   */
  function pickBattles() {
    if (!list) return;
    const current = multi.isOpen() ? multi.current() : null,
      main = current?.main,
      next = current?.next,
      shown = (id) => multi.has(id);
    for (const id of current?.ended || []) ended.add(id);
    ((liveOrder = liveOrder.filter((id) => !ended.has(id) && (shown(id) || replays.has(id)))),
      main && !main.ended && (liveOrder = [main.id, ...liveOrder.filter((id) => id !== main.id)]));
    const fresh = list.live.filter((battle) => !shown(battle.id) && !state.gone.includes(battle.id));
    fresh.length &&
      next &&
      battleInfo.get(next.id)?.replay &&
      fresh[0].score >= (battleInfo.get(next.id).score ?? 0) - 3 &&
      (multi.remove(next.id), ended.add(next.id), (liveOrder = liveOrder.filter((id) => id !== next.id)));
    const count = liveOrder.length,
      replay = list.replays.find((candidate) => !replays.has(`r${candidate.num}`)),
      mainLate = main && !main.ended && (battleInfo.get(main.id)?.replay || faintedShare(main) >= 0.5),
      wanted = !main || main.ended || mainLate ? 2 : 1;
    if (count < wanted && count < 2) {
      const best = fresh[0];
      best && (!replay || best.score >= replay.score - 3)
        ? showLive(best)
        : replay &&
          !replayPending() &&
          (count === 0 ? performance.now() - liveAt > 8e3 || (best && replay.score - best.score > 3) : !fresh.length && mainLate) &&
          requestReplay(replay);
    }
    multi.isOpen() && multi.sync(cupState());
  }
  const replayPending = () => [...replays.values()].some((entry) => entry.pending);
  // the larger share of fainted Pokémon of a side: how far the battle has gone
  function faintedShare(battle) {
    const battleState = battle?.b;
    return battleState
      ? Math.max(
          ...[0, 1].map((side) => {
            const mons = battleState.teams.filter((team, index) => (team.side ?? index) === side).flatMap((team) => team.mons);
            return mons.length ? mons.filter((mon) => mon.fainted).length / mons.length : 0;
          }),
        )
      : 0;
  }
  function showLive(battle) {
    (battleInfo.set(battle.id, {
      format: battle.format,
      mode: battle.mode,
      players: battle.players,
      score: battle.score,
      replay: false,
    }),
      liveOrder.push(battle.id),
      openMulti(),
      multi.sync(cupState()),
      state.shown.push({
        id: battle.id,
        at: Date.now(),
      }),
      state.shown.length > 50 && state.shown.shift());
  }
  function requestReplay(replay) {
    const id = `r${replay.num}`;
    (replays.set(id, {
      pending: true,
    }),
      battleInfo.set(id, {
        format: replay.format,
        mode: replay.mode,
        players: replay.players,
        score: replay.score,
        replay: true,
        started: replay.started,
      }),
      sendMsg({
        t: 'streamReplay',
        num: replay.num,
      }));
  }
  // a replay arrived: it plays 3 s later, frame by frame in real time
  function startReplay(replay) {
    const id = `r${replay.num}`;
    if (!replay.bundle) {
      replays.delete(id);
      return;
    }
    openMulti();
    const entry = {
      r: replay,
      t0: performance.now() + 3e3,
      upTo: 0,
      ended: false,
    };
    (replays.set(id, entry),
      liveOrder.push(id),
      multi.add({
        id: id,
        bundle: replay.bundle,
        seed: replay.seed,
        teams: replay.teams,
        arena: replay.arena,
        inputs: replay.inputs,
        upTo: 0,
        multi: true,
      }),
      multi.sync(cupState()),
      state.shown.push({
        id: id,
        at: Date.now(),
      }));
  }
  function tickReplays() {
    const now = performance.now();
    for (const [id, entry] of replays) {
      if (entry.pending) continue;
      if (!multi.has(id) || ended.has(id)) {
        multi.has(id) || replays.delete(id);
        continue;
      }
      if (entry.ended) continue;
      const frame = Math.max(0, Math.min(entry.r.frame, Math.floor((now - entry.t0) / (1e3 / 60)) + 8));
      (frame > entry.upTo &&
        ((entry.upTo = frame),
        multi.tick({
          id: id,
          inputs: [],
          upTo: frame,
        })),
        frame >= entry.r.frame &&
          ((entry.ended = true),
          multi.end({
            id: id,
            winner: entry.r.winner,
            surrender: entry.r.surrender,
            timeout: entry.r.timeout,
          })));
    }
  }
  const fill = (parent, children) => parent.replaceChildren(...children.filter(Boolean));
  function face(trainer) {
    const image = new Image();
    return ((image.src = faceUrl(trainer || 'red')), (image.alt = ''), (image.className = 'bc-face'), image);
  }
  function teamRow(keys, fainted = []) {
    const row = el('div', 'bc-team');
    return (
      keys.forEach((key, index) => {
        const mon = el('div', 'bc-mon' + (fainted[index] ? ' down' : ''));
        (mon.append(img(key)), (mon.title = monName(key)), row.append(mon));
      }),
      row
    );
  }
  const rankText = (player) =>
      player ? [player.rankName, player.rating != null ? `${player.rating}` : null].filter(Boolean).join(' · ') : '',
    formatText = (info) => `${info?.mode === 'casual' ? 'Casual' : 'Ranked'} ${FORMAT_NAMES[info?.format] || info?.format || ''}`.trim(),
    playersOf = (id, teams, side) =>
      battleInfo.get(id)?.players?.filter((player) => player.side === side) ||
      teams
        .filter((team, index) => (team.side ?? index) === side)
        .map((team) => ({
          name: team.name,
          trainer: team.trainer,
        })),
    sideNames = (id, teams, side) =>
      playersOf(id, teams, side)
        .map((player) => player.name)
        .join(' & ') || sideName(teams, side);
  let scoreKey = '';
  // the bottom bar: each side's trainer, names, rank, team and HP, and the series score or VS with the clock
  function drawScore(battle) {
    const sideInfo = (side) => {
        if (!battle) return null;
        const players = playersOf(battle.id, battle.teams, side),
          teams = battle.teams.filter((team, index) => (team.side ?? index) === side),
          mons = battle.b ? battle.b.teams.filter((team, index) => (team.side ?? index) === side).flatMap((team) => team.mons) : null;
        return {
          name: players.map((player) => player.name).join(' & '),
          trainer: players[0]?.trainer || teams[0]?.trainer,
          rank: players.length === 1 ? rankText(players[0]) : '',
          keys: teams.flatMap((team) => team.mons || []),
          fainted: mons ? mons.map((mon) => !!mon.fainted) : [],
          hp:
            mons && mons.length ? mons.reduce((sum, mon) => sum + (mon.fainted ? 0 : Math.max(0, mon.hp) / mon.maxHp), 0) / mons.length : 1,
        };
      },
      red = sideInfo(0),
      blue = sideInfo(1),
      series = battle?.m?.series,
      fighting = battle?.b && battle.b.phase === 'fight' && !battle.b.over,
      timeLeft = fighting ? battle.E.timeLeft(battle.b) : null,
      key = JSON.stringify([red, blue, series?.score, timeLeft, battle?.id]);
    if (key === scoreKey) return;
    ((scoreKey = key),
      (bottom.hidden = !battle),
      [red, blue].forEach((info, index) => {
        if (!info) {
          playerBoxes[index].replaceChildren();
          return;
        }
        const hpBar = el('div', 'bc-hp'),
          hpFill = el('i');
        ((hpFill.style.width = `${Math.round(info.hp * 100)}%`),
          (hpFill.className = info.hp < 0.25 ? 'bad' : info.hp < 0.5 ? 'mid' : ''),
          hpBar.append(hpFill));
        const nameRow = el('div', 'bc-name');
        nameRow.append(el('b', '', info.name), info.rank ? el('span', 'bc-seed', info.rank) : '');
        const who = el('div', 'bc-who');
        (who.append(nameRow, teamRow(info.keys, info.fainted), hpBar),
          playerBoxes[index].replaceChildren(...(index === 0 || vertical ? [face(info.trainer), who] : [who, face(info.trainer)])));
      }));
    const middle = [];
    (series
      ? middle.push(
          el('div', 'bc-series', `${series.score[0]} \u2013 ${series.score[1]}`),
          el('div', 'bc-small', `Best of ${series.bestOf}`),
        )
      : middle.push(el('div', 'bc-vs', 'VS')),
      timeLeft != null && middle.push(el('div', 'bc-clock', `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}`)),
      fill(scoreBox, middle));
  }
  let badgeKey = '';
  function drawBadge(battle) {
    const info = battle && battleInfo.get(battle.id),
      isReplay = !!info?.replay,
      hoursAgo = isReplay && info.started ? Math.max(1, Math.round((Date.now() - info.started) / 36e5)) : 0,
      key = JSON.stringify([battle?.id, isReplay, hoursAgo]);
    key !== badgeKey &&
      ((badgeKey = key),
      (badge.className = 'st-badge ' + (isReplay ? 'replay' : 'live')),
      (badge.textContent = isReplay ? 'REPLAY' : '● LIVE'),
      (formatLabel.textContent = battle
        ? `${formatText(info)}${isReplay ? ` \xB7 ${hoursAgo <= 1 ? 'within the hour' : `${hoursAgo} hours ago`}` : ''}`
        : 'Real players · real time'));
  }
  let panelsKey = '';
  function drawPanels(main, next) {
    const upNext = next || null,
      info = upNext && battleInfo.get(upNext.id),
      key = JSON.stringify([upNext?.id, results.length, list?.online, list?.battling]);
    if (key === panelsKey) return;
    panelsKey = key;
    const nextLines = [el('h3', '', 'Up next')];
    if (upNext) {
      for (const side of [0, 1]) {
        const players = playersOf(upNext.id, upNext.teams, side),
          line = el('div', 'bc-line ' + (side ? 'st-blue' : 'st-red'));
        (line.append(
          el('b', '', players.map((player) => player.name).join(' & ')),
          el('em', '', players.length === 1 ? rankText(players[0]) : ''),
        ),
          nextLines.push(line));
      }
      nextLines.push(el('div', 'bc-small', formatText(info) + (info?.replay ? ' · replay' : '')));
    } else nextLines.push(el('div', 'bc-small', 'The director is picking the next battle…'));
    fill(nextPanel, nextLines);
    const resultLines = [el('h3', '', 'Latest results')];
    for (const result of results.slice(-5).reverse()) {
      const line = el('div', 'bc-line res');
      (line.append(
        el('b', '', result.names[result.winner] || '?'),
        el('i', '', 'beat'),
        el('span', '', result.names[1 - result.winner] || '?'),
        el('em', '', FORMAT_NAMES[result.format] || ''),
      ),
        resultLines.push(line));
    }
    (results.length === 0 && resultLines.push(el('div', 'bc-small', 'Results show up here.')),
      fill(resultsPanel, resultLines),
      (onlineLine.textContent = list
        ? `${(list.online || 0).toLocaleString('en-US')} players online \xB7 ${(list.battling || 0).toLocaleString('en-US')} battles right now`
        : ''));
  }
  // the card over the battle: the winner for 6 s, then what comes next, or the loading card
  function drawCard(main, next, now) {
    if (main?.ended && main.resultAt) {
      if (!lastResult || lastResult.id !== main.id) {
        const winner = main.ended.winner,
          names = [0, 1].map((side) => sideNames(main.id, main.teams, side));
        ((lastResult = {
          id: main.id,
          at: now,
          w: winner,
          names: names,
        }),
          winner != null &&
            (results.push({
              names: names,
              winner: winner,
              format: battleInfo.get(main.id)?.format,
              replay: !!battleInfo.get(main.id)?.replay,
            }),
            results.length > 20 && results.shift()));
      }
      if (lastResult.w != null && now - lastResult.at < 6e3) {
        if (card.dataset.k !== 'w' + main.id) {
          card.dataset.k = 'w' + main.id;
          const winner = lastResult.w,
            players = playersOf(main.id, main.teams, winner),
            team = main.teams.filter((entry, index) => (entry.side ?? index) === winner)[0] || {},
            how =
              main.ended.surrender != null
                ? `${lastResult.names[main.ended.surrender]} gave up`
                : main.ended.timeout
                  ? 'on time'
                  : 'by K.O.';
          (fill(card, [
            el('div', 'bc-cardlabel', 'WINNER'),
            face(players[0]?.trainer || team.trainer),
            el('div', 'bc-winner', lastResult.names[winner]),
            el('div', 'bc-small', [how, players.length === 1 ? rankText(players[0]) : ''].filter(Boolean).join(' · ')),
            teamRow(team.mons || []),
          ]),
            (card.className = 'bc-card win ' + (winner ? 'blue' : 'red')));
        }
        ((card.hidden = false), (state.mode = 'winner'));
        return;
      }
      const versus = (id, teams) => {
        const box = el('div', 'bc-vsbox');
        return (
          [0, 1].forEach((side) => {
            const players = playersOf(id, teams, side),
              column = el('div', 'bc-vsside ' + (side ? 'blue' : 'red'));
            (column.append(
              face(players[0]?.trainer),
              el('b', '', players.map((player) => player.name).join(' & ')),
              el('span', 'bc-seed', players.length === 1 ? rankText(players[0]) : ''),
            ),
              column.append(teamRow(teams.filter((team, index) => (team.side ?? index) === side).flatMap((team) => team.mons || []))),
              box.append(column),
              side || box.append(el('div', 'bc-x', 'VS')));
          }),
          box
        );
      };
      if (next) {
        if (card.dataset.k !== 'n' + next.id) {
          const info = battleInfo.get(next.id);
          ((card.dataset.k = 'n' + next.id),
            fill(card, [
              el('div', 'bc-cardlabel', `UP NEXT \xB7 ${formatText(info)}${info?.replay ? ' · REPLAY' : ''}`),
              versus(next.id, next.teams),
            ]),
            (card.className = 'bc-card next'));
        }
      } else
        card.dataset.k !== 'f' &&
          ((card.dataset.k = 'f'),
          fill(card, [
            el('div', 'bc-cardlabel', 'NEXT BATTLE'),
            el('div', 'bc-winner', 'Coming up…'),
            el('div', 'bc-small', 'Play your own at ' + location.host),
          ]),
          (card.className = 'bc-card next'));
      ((card.hidden = false), (state.mode = 'next'));
      return;
    }
    if (main && !main.loaded) {
      if (card.dataset.k !== 'l' + main.id) {
        card.dataset.k = 'l' + main.id;
        const info = battleInfo.get(main.id);
        (fill(card, [
          el('div', 'bc-cardlabel', `${info?.replay ? 'REPLAY' : 'LIVE NOW'} \xB7 ${formatText(info)}`),
          el('div', 'bc-winner', [0, 1].map((side) => sideNames(main.id, main.teams, side)).join('  vs  ')),
          el('div', 'bc-small', 'The battle is loading…'),
        ]),
          (card.className = 'bc-card next'));
      }
      ((card.hidden = false), (state.mode = 'loading'));
      return;
    }
    ((card.hidden = true), (card.dataset.k = ''), (state.mode = main ? (battleInfo.get(main.id)?.replay ? 'replay' : 'live') : 'waiting'));
  }
  let overKey = '';
  // the full screen shown while there is no battle
  function drawOver(main) {
    const waiting = main ? null : 'wait';
    if (((over.hidden = !waiting), !waiting)) {
      overKey = '';
      return;
    }
    const key = JSON.stringify([list?.online, list?.battling]);
    key !== overKey &&
      ((overKey = key),
      fill(over, [
        el('div', 'bc-bigtitle', 'PIXELMON BATTLE LIVE'),
        el('div', 'bc-sub', 'The next battle is on its way'),
        el('div', 'st-url big', location.host),
        el(
          'div',
          'bc-sub2',
          list
            ? `${(list.online || 0).toLocaleString('en-US')} players online \xB7 ${(list.battling || 0).toLocaleString('en-US')} battles right now`
            : 'Connecting…',
        ),
      ]),
      (state.mode = 'waiting'));
  }
  function onFrame() {
    (requestAnimationFrame(onFrame), (frameAt = performance.now()));
  }
  (requestAnimationFrame(onFrame),
    setInterval(() => {
      const now = performance.now(),
        current = multi.isOpen() ? multi.current() : null,
        main = current?.main || null,
        next = current?.next || null;
      (main && !main.ended && (liveAt = now),
        tickReplays(),
        drawBadge(main),
        drawScore(main),
        drawPanels(main, next),
        drawCard(main, next, now),
        drawOver(main),
        (state.main = main?.id || null),
        (state.next = next?.id || null),
        (state.replay = !!(main && battleInfo.get(main.id)?.replay)));
    }, 250),
    setInterval(() => {
      connected() &&
        sendMsg({
          t: 'streamList',
        });
    }, 4e3),
    setInterval(pickBattles, 1e3),
    setInterval(() => {
      const now = performance.now();
      (connected() ? (downSince = 0) : (downSince ||= now), document.visibilityState !== 'visible' && (frameAt = now));
      const reason =
        now - frameAt > 2e4
          ? 'no frames'
          : downSince && now - downSince > 25e3
            ? 'connection down'
            : listAt && now - listAt > 6e4
              ? 'no list'
              : null;
      if (reason) {
        console.warn('[stream] reloading:', reason);
        try {
          sessionStorage.setItem('pbr.stReload', `${Date.now()} ${reason}`);
        } catch {}
        location.reload();
      }
    }, 2e3));
  try {
    const saved = sessionStorage.getItem('pbr.stReload');
    saved && ((state.lastReload = saved), sessionStorage.removeItem('pbr.stReload'));
  } catch {}
  return {
    welcome() {
      sendMsg({
        t: 'streamList',
      });
    },
    onMsg(message) {
      return message.t === 'streamList'
        ? ((list = message),
          (listAt = performance.now()),
          (state.listAt = Date.now()),
          (state.live = message.live.length),
          (state.replays = message.replays.length),
          pickBattles(),
          true)
        : message.t === 'streamReplay'
          ? (startReplay(message.replay), true)
          : message.t === 'streamGone'
            ? (state.gone.push(message.id),
              state.gone.length > 50 && state.gone.shift(),
              (liveOrder = liveOrder.filter((id) => id !== message.id)),
              replays.delete(message.id),
              true)
            : false;
    },
    wire(message) {
      return message.t === 'cupWatch'
        ? String(message.match).startsWith('r')
          ? null
          : {
              t: 'streamWatch',
              id: message.match,
            }
        : message;
    },
    state: state,
  };
}
export { startStream };
