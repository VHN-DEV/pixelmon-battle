// Watching several live tournament battles at once. Each pane replays its battle with the engine from the inputs the server
// sends, a few frames behind it. On a stream (and the broadcast page) one main battle is shown large, the others small, with
// the chat betting bar and the card of the group being called.

import { battleAudio } from '/shared/audio.js';
// MULTI_MAX panes at most; each runs TARGET_LAG frames behind the server, faster or slower to keep there. After a battle ends,
// up to POST_MAX_FRAMES frames play on (the result shows after POST_RESULT_FRAMES), and the pane leaves RESULT_HOLD_MS after
// its result. Catching up spends at most CATCHUP_BUDGET_MS per animation frame; a watch request is retried after PENDING_MS.
const MULTI_MAX = 4,
  TARGET_LAG = 4,
  POST_MAX_FRAMES = 150,
  POST_RESULT_FRAMES = 70,
  RESULT_HOLD_MS = 8e3,
  CATCHUP_BUDGET_MS = 24,
  PENDING_MS = 6e3;
/**
 * Creates the multi view. engineFor(bundle) gives the battle engine; calmCamera, lite, fullScale (the scale of the main pane),
 * sideName, cap, img, faceUrl and monName set how panes look; onLeave runs when the view closes (toast is not used). Returns
 * open, sync (the cup), close, add, tick and end (the server's battle messages), reconnected, remove, isOpen, has, current
 * (the main and next battles, for the broadcast page) and isBroadcast.
 */
function createMultiwatch({
  $: $,
  el: el,
  show: show,
  sendMsg: sendMsg,
  toast: toast,
  engineFor: engineFor,
  calmCamera: calmCamera,
  lite: lite,
  fullScale: fullScale,
  sideName: sideName,
  cap: cap,
  onLeave: onLeave,
  img = () => el('span'),
  faceUrl = () => '',
  monName = (key) => key,
}) {
  // panes by battle id, the watch requests not answered yet (id → time) and the results seen (for window.pbrMulti)
  const panes = new Map(),
    pending = new Map(),
    results = [];
  let isOpen = false,
    focused = null,
    cup = null,
    idleMusic = null,
    frameId = 0,
    lastTime = 0,
    frameCount = 0,
    lastHud = 0;
  // on a stream 1 pane besides the main one, on the broadcast 2; the main pane stays MAIN_HOLD_MS after its result
  // (BROADCAST_HOLD_MS on the broadcast); STAND_IN_MS: see pickMain
  const STREAM_MAX = 1,
    MAIN_HOLD_MS = 3e3,
    BROADCAST_MAX = 2,
    BROADCAST_HOLD_MS = 16e3,
    STAND_IN_MS = 15e3;
  let stream = false,
    broadcast = false,
    main = null;
  const maxPanes = () => (broadcast ? BROADCAST_MAX : stream ? STREAM_MAX : MULTI_MAX),
    mainHold = () => (broadcast ? BROADCAST_HOLD_MS : MAIN_HOLD_MS),
    grid = $('mwGrid');
  (($('mwLeave').onclick = () => {
    (close(), onLeave());
  }),
    ($('mwAll').onclick = () => focusPane(null)),
    addEventListener('keydown', (event) => {
      isOpen && event.key === 'Escape' && focused && focusPane(null);
    }),
    addEventListener('resize', () => isOpen && layout()),
    window.visualViewport?.addEventListener('resize', () => isOpen && layout()));
  /** Opens the view on a cup (opts: stream, broadcast). */
  function open(cupUpdate, opts = {}) {
    (isOpen || ((stream = !!opts.stream || !!opts.broadcast), (broadcast = !!opts.broadcast)),
      grid.classList.toggle('stream', stream),
      isOpen ||
        ((isOpen = true),
        (focused = null),
        document.body.classList.add('multiwatching'),
        show('multi'),
        startIdleMusic(),
        (lastTime = performance.now()),
        (frameId = requestAnimationFrame(onFrame))),
      sync(cupUpdate),
      drawOverlay());
  }
  /** A cup update: watches the live battles there is room for (stream: in the cup's live order). */
  function sync(cupUpdate) {
    if (((cup = cupUpdate), !isOpen)) return;
    if (!cupUpdate) {
      (close(), onLeave());
      return;
    }
    const now = Date.now();
    for (const [id, since] of pending) now - since > PENDING_MS && pending.delete(id);
    const live =
      stream && cupUpdate.liveOrder
        ? cupUpdate.liveOrder
        : cupUpdate.rounds
            .flat()
            .filter((match) => match.live && !match.mine)
            .map((match) => match.live);
    for (const id of live)
      panes.has(id) ||
        pending.has(id) ||
        panes.size + pending.size >= maxPanes() ||
        (pending.set(id, now),
        sendMsg({
          t: 'cupWatch',
          match: id,
          multi: true,
        }));
    (drawHeader(live.length), drawOverlay());
  }
  /** The title, the note (the focused battle, or how many are live) and the empty message. */
  function drawHeader(liveCount = cup ? cup.rounds.flat().filter((match) => match.live && !match.mine).length : 0) {
    $('mwTitle').textContent = cup?.name || 'Tournament';
    const waiting = liveCount - [...panes.values()].filter((pane) => !pane.ended).length;
    (($('mwNote').textContent = focused
      ? `${sideName(focused.teams, 0)} vs ${sideName(focused.teams, 1)}`
      : `${liveCount} live${waiting > 0 ? ` \xB7 ${waiting} more join as these end` : ''}`),
      ($('mwAll').hidden = !focused));
    const empty = !panes.size;
    (($('mwEmpty').hidden = !empty),
      ($('mwEmpty').textContent =
        cup?.state === 'done'
          ? `The tournament is over. Champion: ${cup.champion}.`
          : 'No matches are live right now. New ones show up here as they start.'));
  }
  /** Closes the view: stops watching, the sound and the loop. */
  function close() {
    if (!isOpen) return;
    const ids = [...panes.keys(), ...pending.keys()];
    ids.length &&
      sendMsg({
        t: 'unwatch',
        ids: ids,
      });
    for (const pane of panes.values()) pane.audio?.stop();
    (idleMusic?.stop(),
      (idleMusic = null),
      streamOverlay?.bar.remove(),
      streamOverlay?.card.remove(),
      (streamOverlay = null),
      panes.clear(),
      pending.clear(),
      grid.replaceChildren(),
      (focused = null),
      (isOpen = false),
      (main = null),
      (stream = false),
      (broadcast = false),
      grid.classList.remove('stream'),
      (grid.style.height = ''),
      cancelAnimationFrame(frameId),
      document.body.classList.remove('multiwatching'));
  }
  /** A watched battle starts (or restarts): its pane loads the engine, sprites, trainers and arena, then replays it. */
  async function add(match) {
    if ((pending.delete(match.id), !isOpen)) {
      sendMsg({
        t: 'unwatch',
        ids: [match.id],
      });
      return;
    }
    let pane = panes.get(match.id);
    pane ? pane.audio?.stop() : ((pane = makePane(match)), panes.set(match.id, pane), grid.append(pane.tile));
    const gen = (pane.gen || 0) + 1;
    Object.assign(pane, {
      gen: gen,
      m: match,
      teams: match.teams,
      b: null,
      E: null,
      render: null,
      k: 0,
      inputs: new Map(),
      upTo: match.upTo || 0,
      acc: 0,
      ended: null,
      post: 0,
      resultAt: 0,
      lostAt: 0,
      audio: null,
    });
    for (const input of match.inputs || []) addInput(pane, input);
    ((pane.wait.hidden = false),
      (pane.wait.textContent = 'Loading…'),
      (pane.result.hidden = true),
      pane.tile.classList.remove('over'),
      layout(),
      drawHeader());
    let engine;
    try {
      ((engine = await engineFor(match.bundle)),
        await Promise.all([
          engine.loadRankedAssets(engine.battleKeys ? engine.battleKeys(match.teams) : match.teams.flatMap((team) => team.mons)),
          engine.loadTrainers(match.teams.map((team) => (team.doll ? team : team.trainer))),
          engine.loadArena(match.arena),
        ]));
    } catch {
      pane.gen === gen && panes.get(match.id) === pane && (pane.wait.textContent = 'This match did not load.');
      return;
    }
    pane.gen !== gen ||
      panes.get(match.id) !== pane ||
      ((pane.E = engine),
      (pane.b = engine.createBattle(await engine.loadRankedAssets([]), match.seed, match.teams, match.arena)),
      calmCamera(pane.b),
      (pane.k = 0),
      layout(),
      (pane === focused || (stream && pane === main && !focused)) && startAudio(pane));
  }
  /** The elements of a pane: canvas, HUD (names, balls, HP, clock), loading note and result. */
  function makePane(match) {
    const tile = el('div', 'mwtile'),
      arena = el('div', 'mwarena'),
      canvas = el('canvas');
    canvas.setAttribute('aria-label', 'Battle');
    const wait = el('div', 'mwwait', 'Loading…'),
      result = el('div', 'mwresult'),
      clock = el('span', 'mwclock');
    result.hidden = true;
    const side = (index) => {
        const box = el('div', `mwside s${index}`),
          name = el('div', 'mwnm'),
          hp = el('div', 'hp'),
          fill = el('i');
        return (hp.append(fill), box.append(name, el('div', 'mwballs'), hp), box);
      },
      hud = el('div', 'mwhud');
    (hud.append(side(0), clock, side(1)),
      arena.append(canvas, hud, wait, result),
      tile.append(arena),
      (tile.dataset.id = match.id),
      (tile.tabIndex = 0),
      tile.setAttribute('role', 'button'));
    const pane = {
      id: match.id,
      tile: tile,
      canvas: canvas,
      wait: wait,
      result: result,
      clock: clock,
      hud: hud,
    };
    return (
      (tile.onclick = () => focusPane(focused === pane ? null : pane)),
      (tile.onkeydown = (event) => {
        (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), tile.onclick());
      }),
      pane
    );
  }
  const addInput = (pane, input) => {
    (pane.inputs.get(input.at) || pane.inputs.set(input.at, []).get(input.at)).push(input);
  };
  /** New inputs of a battle (with how far the server is); false when the battle is not watched. */
  function tick(msg) {
    const pane = panes.get(msg.id);
    if (!pane) return pending.has(msg.id) || false;
    for (const input of msg.inputs) addInput(pane, input);
    return ((pane.upTo = msg.upTo), (pane.lostAt = 0), true);
  }
  /** A battle has ended on the server; a surrender shows its result at once. */
  function end(ended) {
    const pane = panes.get(ended.id);
    return pane
      ? ((pane.ended = ended),
        (pane.endedAt = performance.now()),
        ended.surrender != null &&
          !pane.b?.done &&
          setTimeout(() => {
            panes.get(pane.id) === pane && !pane.resultAt && showResult(pane);
          }, 700),
        true)
      : false;
  }
  /** Shows who won (unless the battle's own banner says it) and records the result. */
  function showResult(pane) {
    const winner = pane.ended?.winner;
    if (winner == null) return;
    const winners = pane.teams.filter((team, index) => (team.side ?? index) === winner).length,
      how =
        pane.ended.surrender != null ? `${sideName(pane.teams, pane.ended.surrender)} surrendered` : pane.ended.timeout ? 'on time' : '';
    (pane.result.replaceChildren(
      ...(pane.b?.done && pane.b.banner && !how
        ? []
        : [el('b', '', `${sideName(pane.teams, winner)} win${winners > 1 ? '' : 's'}!`), el('span', '', how)]),
    ),
      (pane.result.hidden = false),
      pane.tile.classList.add('over'),
      (pane.resultAt = performance.now()),
      results.push({
        id: pane.id,
        server: winner,
        page: pane.b?.done ? pane.E.winnerSide(pane.b) : null,
        frame: pane.b?.frame ?? null,
      }));
  }
  function removePane(pane) {
    (pane.audio?.stop(),
      panes.delete(pane.id),
      pane.tile.remove(),
      main === pane && (main = null),
      focused === pane && ((focused = null), startIdleMusic()),
      layout(),
      sync(cup));
  }
  /** After a reconnect: asks for every running battle again; one not heard of within PENDING_MS is dropped. */
  function reconnected() {
    if (isOpen)
      for (const pane of panes.values())
        pane.ended ||
          ((pane.lostAt = performance.now() + PENDING_MS),
          sendMsg({
            t: 'resync',
            id: pane.id,
            multi: true,
          }));
  }
  /** Shows one pane alone, with its sound (null: back to all). */
  function focusPane(pane) {
    focused !== pane &&
      (focused && (focused.audio?.stop(), (focused.audio = null), focused.tile.classList.remove('focus')),
      (focused = pane),
      pane
        ? (idleMusic?.stop(),
          (idleMusic = null),
          main && main !== pane && (main.audio?.stop(), (main.audio = null)),
          pane.tile.classList.add('focus'),
          startAudio(pane))
        : (startIdleMusic(), stream && main && startAudio(main)),
      grid.classList.toggle('focused', !!pane),
      layout(),
      drawHeader());
  }
  function startAudio(pane) {
    !pane.b || pane.audio || ((pane.audio = battleAudio(pane.b)), pane.audio.update(true), pane.b.over || pane.audio.startMusic());
  }
  /** Music while no battle has the sound. */
  function startIdleMusic() {
    idleMusic ||
      focused ||
      stream ||
      ((idleMusic = battleAudio({
        audio: [],
        over: false,
        frame: 0,
      })),
      idleMusic.startMusic());
  }
  let streamOverlay = null;
  /** On a stream: the chat betting bar and the card of the group being called. */
  function drawOverlay() {
    if (!isOpen || !stream) return;
    if (!streamOverlay) {
      const multi = $('multi'),
        bar = el('div', 'stbar'),
        card = el('div', 'stcard');
      ((bar.hidden = card.hidden = true),
        multi.append(card, bar),
        (streamOverlay = {
          bar: bar,
          card: card,
          sig: {
            bar: '',
            card: '',
          },
        }));
    }
    const champ = cup?.champ || {},
      bet = champ.bet,
      cards = champ.cards,
      overlay = streamOverlay;
    let barParts = null,
      barKey = '';
    if (bet?.on && bet.battle) {
      const battle = bet.battle,
        pools = battle.pools,
        redShare = pools.a + pools.b ? Math.round((pools.a * 100) / (pools.a + pools.b)) : 50;
      if (((barKey = JSON.stringify([battle, bet.events.at(-1)?.seq])), barKey !== overlay.sig.bar)) {
        const status =
            battle.state === 'open'
              ? el('b', 'stopen', '🎲 BET NOW IN CHAT')
              : battle.state === 'closed'
                ? el('b', 'stshut', 'BETS CLOSED')
                : el(
                    'b',
                    'stdone',
                    battle.result?.refund ? 'BETS REFUNDED' : `${battle.result && battle.result.winner === 'a' ? battle.a : battle.b} WINS`,
                  ),
          how =
            battle.state === 'open'
              ? el('span', 'sthow', `!red ${battle.a}  \xB7  !blue ${battle.b}  \xB7  !bet <name> <points|all|half>  \xB7  !points`)
              : battle.state === 'settled' && !battle.result?.refund
                ? el(
                    'span',
                    'sthow',
                    `${battle.result.right} right${battle.result.best ? ` \xB7 best: ${battle.result.best.name} +${battle.result.best.win}` : ''}${battle.result.refund ? '' : ` \xB7 ${battle.result.paid} points paid`}`,
                  )
                : el('span', 'sthow', `${pools.na + pools.nb} bets on ${battle.round}`),
          pool = el('div', 'stpool'),
          red = el('span', 'sta', `${battle.a} ${pools.a.toLocaleString()} (${pools.na})`),
          blue = el('span', 'stb', `(${pools.nb}) ${pools.b.toLocaleString()} ${battle.b}`),
          fill = el('i');
        fill.style.width = `${redShare}%`;
        const meter = el('div', 'stmeter');
        (meter.append(fill), pool.append(red, meter, blue));
        const ticker = el('div', 'sttick');
        for (const event of bet.events
          .filter((item) => item.t === 'bet' || item.t === 'join')
          .slice(-3)
          .reverse())
          ticker.append(
            el('span', '', event.t === 'bet' ? `${event.name}: ${event.amount.toLocaleString()} on ${event.pick}` : `${event.name} joined`),
          );
        barParts = [status, how, pool, ticker];
      }
    }
    barParts && (overlay.bar.replaceChildren(...barParts), (overlay.sig.bar = barKey));
    const wasHidden = overlay.bar.hidden;
    ((overlay.bar.hidden = !(bet?.on && bet.battle)), wasHidden !== overlay.bar.hidden && layout());
    const calling = cards && cards.phase === 'calling',
      cardKey = calling
        ? JSON.stringify([cards.n, cards.matches.map((match) => [match.ref, match.a?.online, match.b?.online]), bet?.leaders?.slice(0, 5)])
        : '';
    if (calling && cardKey !== overlay.sig.card) {
      overlay.sig.card = cardKey;
      const teamRow = (player) => {
          const row = el('div', 'stteam');
          return (
            player.team.mons.forEach((key, index) => {
              const mon = el('div', 'stmon' + (player.team.gimmick?.mon === index ? ' mega' : ''));
              (mon.append(
                img(key),
                el('span', '', `${index === 0 ? 'Lead · ' : ''}${monName(key)}${player.team.gimmick?.mon === index ? ' · Mega' : ''}`),
              ),
                row.append(mon));
            }),
            row
          );
        },
        playerBox = (player, colour) => {
          const box = el('div', 'stplayer ' + colour),
            face = new Image();
          return (
            (face.src = faceUrl(player.trainer)),
            (face.alt = ''),
            box.append(
              face,
              el('b', '', player.name),
              el('span', 'stseed', `Seed #${player.seed}${player.online ? '' : ' · on auto'}`),
              teamRow(player),
            ),
            box
          );
        },
        featured = cards.matches.find((match) => match.ref === cards.main) || cards.matches[0],
        parts = [];
      if (cards.size === 1) {
        parts.push(el('div', 'stlabel', `${featured.label}${featured.need > 1 ? ' · best of 3' : ''}`));
        const vs = el('div', 'stvs');
        (vs.append(playerBox(featured.a, 'red'), el('div', 'stx', 'VS'), playerBox(featured.b, 'blue')), parts.push(vs));
      } else {
        parts.push(el('div', 'stlabel', `Group ${cards.n} \xB7 ${cards.matches.length} matches \xB7 main match: ${featured.label}`));
        const vs = el('div', 'stvs small');
        (vs.append(playerBox(featured.a, 'red'), el('div', 'stx', 'VS'), playerBox(featured.b, 'blue')), parts.push(vs));
        const list = el('div', 'stlist');
        for (const match of cards.matches)
          match !== featured && list.append(el('span', '', `#${match.a.seed} ${match.a.name}  vs  #${match.b.seed} ${match.b.name}`));
        parts.push(list);
      }
      if (bet?.on && bet.leaders?.length) {
        const top = el('div', 'sttop');
        (top.append(
          el('b', '', 'Top bettors'),
          ...bet.leaders
            .slice(0, 5)
            .map((leader, index) => el('span', '', `${index + 1}. ${leader.name} ${leader.points.toLocaleString()}`)),
        ),
          parts.push(top));
      }
      overlay.card.replaceChildren(...parts);
    }
    overlay.card.hidden = !calling;
  }
  /**
   * On a stream, picks the main battle: the first unfinished one in the cup's live order, kept until MAIN_HOLD_MS after its
   * result. On the broadcast a loaded battle stands in while the main one loads, and for STAND_IN_MS after a pick a loaded
   * battle earlier in the order takes over.
   */
  function pickMain() {
    if (!stream) return;
    const order = cup?.liveOrder || [],
      active = [...panes.values()].filter((pane) => !pane.ended),
      loaded =
        broadcast &&
        main &&
        !main.ended &&
        (main.standIn || performance.now() - (main.pickedAt || 0) < STAND_IN_MS) &&
        order.map((id) => panes.get(id)).find((pane) => pane && !pane.ended && pane.b);
    if (
      main &&
      panes.get(main.id) === main &&
      (!main.resultAt || performance.now() - main.resultAt < mainHold()) &&
      !(loaded && loaded !== main && order.indexOf(loaded.id) < order.indexOf(main.id)) &&
      !(broadcast && !main.b && !main.ended && [...panes.values()].some((pane) => pane !== main && !pane.ended && pane.b))
    )
      return;
    let next = order.map((id) => panes.get(id)).find((pane) => pane && !pane.ended) || active[0] || null;
    const standIn =
      broadcast &&
      next &&
      !next.b &&
      (order.map((id) => panes.get(id)).find((pane) => pane && !pane.ended && pane.b) || active.find((pane) => pane.b));
    (standIn && (next = standIn),
      next !== main &&
        (main && (main.audio?.stop(), (main.audio = null), main.tile.classList.remove('main'), (main.standIn = false)),
        (main = next),
        main &&
          ((main.pickedAt = performance.now()), (main.standIn = !!standIn), main.tile.classList.add('main'), focused || startAudio(main)),
        layout(),
        drawHeader()));
  }
  /** The stream layout: the main pane as large as fits, the others in a 2 × 2 grid; returns the pane widths. */
  function streamLayout() {
    const width = grid.clientWidth,
      height = (grid.clientHeight || innerHeight - 60) - (streamOverlay && !streamOverlay.bar.hidden && !broadcast ? 78 : 0),
      gap = 10,
      others = [...panes.values()].filter((pane) => pane !== main),
      place = (pane, left, top, size) => {
        (Object.assign(pane.tile.style, {
          position: 'absolute',
          left: `${left}px`,
          top: `${top}px`,
          width: `${size}px`,
        }),
          (pane.tile.hidden = false));
      };
    if (!main) return (others.forEach((pane) => (pane.tile.hidden = true)), {});
    if (!others.length || broadcast) {
      const mainWidth = Math.min(width, (height * 16) / 9);
      return (
        place(main, (width - mainWidth) / 2, 0, mainWidth),
        others.forEach((pane) => (pane.tile.hidden = true)),
        {
          [main.id]: mainWidth,
        }
      );
    }
    const tileWidth = Math.floor(Math.min((width - gap) / 2, (((height - gap) / 2) * 16) / 9)),
      tileHeight = (tileWidth * 9) / 16,
      left = Math.max(0, (width - (2 * tileWidth + gap)) / 2),
      top = Math.max(0, (height - (2 * tileHeight + gap)) / 2),
      widths = {};
    return (
      [main, ...others].forEach((pane, index) => {
        if (index > 3) {
          pane.tile.hidden = true;
          return;
        }
        (place(pane, left + (index % 2) * (tileWidth + gap), top + Math.floor(index / 2) * (tileHeight + gap), tileWidth),
          (widths[pane.id] = tileWidth));
      }),
      widths
    );
  }
  /** Sizes the panes (a grid with the largest tiles that fit) and remakes their views at a matching scale. */
  function layout() {
    if (stream && !focused) {
      const widths = streamLayout(),
        pixelRatio = devicePixelRatio || 1;
      for (const pane of panes.values()) {
        const width = widths[pane.id] || 0;
        if (((pane.plates = width > 700), pane.tile.classList.toggle('plates', pane.plates), !pane.b || !width)) continue;
        const scale = Math.max(
          0.2,
          Math.min(pane === main ? fullScale() : lite() ? 0.35 : 0.5, Math.ceil(((width * pixelRatio) / 1920) * 20) / 20),
        );
        scale !== pane.k &&
          ((pane.k = scale),
          (pane.render = pane.E.makeView(pane.canvas, pane.b, {
            scale: scale,
            viewer: () => -1,
            winner: () => pane.ended?.winner,
            plates: () => !!pane.plates,
          })));
      }
      return;
    }
    for (const pane of panes.values())
      Object.assign(pane.tile.style, {
        position: '',
        left: '',
        top: '',
        width: '',
      });
    const shown = focused ? [focused] : [...panes.values()];
    for (const pane of panes.values()) pane.tile.hidden = !!focused && pane !== focused;
    const gridWidth = grid.clientWidth,
      gridHeight = grid.clientHeight,
      gap = 8,
      count = Math.max(1, shown.length),
      options = [];
    for (let colCount = 1; colCount <= count; colCount++) {
      const rowCount = Math.ceil(count / colCount);
      options.push({
        c: colCount,
        w: Math.max(
          0,
          Math.min((gridWidth - gap * (colCount - 1)) / colCount, (((gridHeight - gap * (rowCount - 1)) / rowCount) * 16) / 9),
        ),
      });
    }
    const best = Math.max(...options.map((option) => option.w)),
      choice = options.filter((option) => option.w >= best * 0.9).at(-1);
    let tileWidth = choice.w;
    const cols = choice.c;
    ((tileWidth = Math.max(120, Math.floor(tileWidth))),
      grid.style.setProperty('--tw', `${tileWidth}px`),
      (grid.style.gridTemplateColumns = `repeat(${cols}, ${tileWidth}px)`));
    const dpr = devicePixelRatio || 1;
    for (const pane of panes.values())
      ((pane.plates = focused === pane && tileWidth > 700), pane.tile.classList.toggle('plates', pane.plates));
    for (const pane of shown) {
      if (!pane.b) continue;
      const maxScale = focused ? fullScale() : lite() ? 0.35 : 0.5,
        scale = Math.max(0.2, Math.min(maxScale, Math.ceil(((tileWidth * dpr) / 1920) * 20) / 20));
      scale !== pane.k &&
        ((pane.k = scale),
        (pane.render = pane.E.makeView(pane.canvas, pane.b, {
          scale: scale,
          viewer: () => -1,
          winner: () => pane.ended?.winner,
          plates: () => !!pane.plates,
        })));
    }
  }
  /**
   * The animation loop: steps each battle toward the server's frame, plays the end, removes finished panes and draws them
   * (the others less often); every 200 ms the HUDs, the main battle and the overlay.
   */
  function onFrame(time) {
    if (!isOpen) return;
    frameId = requestAnimationFrame(onFrame);
    const elapsed = Math.min(250, time - lastTime);
    lastTime = time;
    let budget = CATCHUP_BUDGET_MS;
    const list = [...panes.values()],
      every = focused ? (lite() ? 2 : 1) : lite() ? 4 : 2,
      mainEvery = lite() ? 2 : 1;
    if (
      (frameCount++,
      list.forEach((pane, index) => {
        if (pane.lostAt && time > pane.lostAt) {
          removePane(pane);
          return;
        }
        const battle = pane.b;
        if (!battle) return;
        const behind = pane.upTo - battle.frame,
          speed = behind < TARGET_LAG ? 0.85 : behind > TARGET_LAG + 5 ? 1.15 : 1;
        pane.acc += elapsed * speed;
        let steps = Math.floor(pane.acc / (1e3 / 60));
        pane.acc -= steps * (1e3 / 60);
        const far = behind > 240;
        !far && behind > 12 && (steps += Math.ceil((behind - 12) / 4));
        const started = performance.now();
        for (
          let step = 0;
          (far ? battle.frame < pane.upTo - 30 && performance.now() - started < budget : step < steps) &&
          battle.frame < pane.upTo &&
          !battle.done;
          step++
        ) {
          const frame = battle.frame;
          (pane.E.stepRanked(battle, pane.inputs.get(frame) || []), pane.inputs.delete(frame));
        }
        far && (budget = Math.max(2, budget - (performance.now() - started)));
        const catchingUp = pane.upTo - battle.frame > 60;
        if (
          ((pane.wait.hidden = !catchingUp || pane.post > 0),
          catchingUp && (pane.wait.textContent = 'Catching up…'),
          battle.done && pane.ended)
        ) {
          for (let step = 0; step < Math.min(steps, 3) && pane.post < POST_MAX_FRAMES; step++) {
            try {
              battle.step();
            } catch {
              pane.post = Math.max(pane.post, POST_RESULT_FRAMES - 1);
            }
            (pane.post++, pane.post === POST_RESULT_FRAMES && showResult(pane));
          }
          pane.post >= POST_RESULT_FRAMES && !pane.resultAt && showResult(pane);
        }
        if (
          (pane.ended && !pane.resultAt && time - pane.endedAt > 15e3 && showResult(pane),
          pane.resultAt &&
            time - pane.resultAt > (broadcast && pane === main ? BROADCAST_HOLD_MS + 500 : RESULT_HOLD_MS) &&
            pane !== focused)
        ) {
          removePane(pane);
          return;
        }
        (pane.audio?.update(catchingUp),
          (!focused || focused === pane) &&
            pane.render &&
            !catchingUp &&
            (frameCount + index) % (stream && pane === main && !focused ? mainEvery : every) === 0 &&
            pane.render());
      }),
      time - lastHud > 200)
    ) {
      lastHud = time;
      for (const pane of panes.values()) drawHud(pane);
      (pickMain(), stream && frameCount % 30 === 0 && drawOverlay());
    }
  }
  /** A pane's HUD: the names of the fighters out, the balls, the team's HP and the clock. */
  function drawHud(pane) {
    const battle = pane.b;
    if (!battle) {
      pane.hud.querySelectorAll('.mwnm').forEach((label, index) => (label.textContent = sideName(pane.teams, index)));
      return;
    }
    [0, 1].forEach((side) => {
      const box = pane.hud.children[side === 0 ? 0 : 2],
        mons = battle.teams.filter((team, index) => (team.side ?? index) === side).flatMap((team) => team.mons),
        names = battle.fighters
          .filter((fighter) => fighter && fighter.side === side && !fighter.hidden && !fighter.fainted)
          .map((fighter) => cap(fighter.name))
          .join(' · '),
        text = `${sideName(pane.teams, side)}${names ? ` \u2014 ${names}` : ''}`;
      box.children[0].textContent !== text && (box.children[0].textContent = text);
      const key = mons.map((mon) => (mon.fainted ? 0 : 1)).join('');
      box.children[1].dataset.key !== key &&
        ((box.children[1].dataset.key = key), box.children[1].replaceChildren(...mons.map((mon) => el('i', mon.fainted ? 'down' : ''))));
      const hp = mons.length ? mons.reduce((sum, mon) => sum + (mon.fainted ? 0 : Math.max(0, mon.hp) / mon.maxHp), 0) / mons.length : 0,
        fill = box.children[2].firstChild;
      ((fill.style.width = `${Math.round(hp * 100)}%`),
        (fill.style.background = hp < 0.25 ? 'var(--bad)' : hp < 0.5 ? 'var(--accent)' : 'var(--good)'));
    });
    const fighting = battle.phase === 'fight' && !battle.over,
      left = fighting ? pane.E.timeLeft(battle) : 0,
      clockText = fighting ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '',
      series = pane.m?.series,
      key = `${series?.score}|${clockText}`;
    pane.clock.dataset.key !== key &&
      ((pane.clock.dataset.key = key),
      pane.clock.replaceChildren(...(series ? [el('span', 'mwseries', `${series.score[0]}-${series.score[1]}`)] : []), clockText));
  }
  window.pbrMulti = () => ({
    open: isOpen,
    results: results,
    focus: focused?.id || null,
    pending: [...pending.keys()],
    panes: [...panes.values()].map((pane) => ({
      id: pane.id,
      frame: pane.b?.frame ?? null,
      upTo: pane.upTo,
      k: pane.k,
      ended: !!pane.ended,
      w: pane.canvas.width,
      shown: !pane.tile.hidden,
    })),
  });
  // what the broadcast page reads of a pane
  const snapshot = (pane) =>
    pane && {
      id: pane.id,
      teams: pane.teams,
      m: pane.m,
      b: pane.b,
      E: pane.E,
      ended: pane.ended,
      endedAt: pane.endedAt || 0,
      resultAt: pane.resultAt || 0,
      loaded: !!pane.b,
      frame: pane.b?.frame ?? null,
      upTo: pane.upTo,
    };
  return {
    open: open,
    sync: sync,
    close: close,
    add: add,
    tick: tick,
    end: end,
    reconnected: reconnected,
    remove: (id) => {
      const pane = panes.get(id);
      pane &&
        pane !== main &&
        (/^r\d/.test(id) ||
          sendMsg({
            t: 'unwatch',
            ids: [id],
          }),
        removePane(pane));
    },
    isOpen: () => isOpen,
    has: (id) => panes.has(id) || pending.has(id),
    current: () => ({
      main: snapshot(main),
      next: snapshot([...panes.values()].find((pane) => pane !== main && !pane.ended && pane.b) || null),
      results: results,
      ended: [...panes.values()].filter((pane) => pane.ended).map((pane) => pane.id),
    }),
    isBroadcast: () => broadcast,
  };
}
export { MULTI_MAX, createMultiwatch };
