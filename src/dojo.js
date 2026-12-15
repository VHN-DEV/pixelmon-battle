// The dojo: practice against a training dummy, with nothing counted or sent. The set-up window picks your Pokémon, moves, item
// and gimmick, and the dummy's species, behaviour (still, repeating a move, or a bot), level and bulk; then the battle runs
// with a bar of buttons and a timing panel that shows how guards, dodges and hits went.

// ticks and pixels (unused: the code below writes the numbers out)
const NEVER = 1e9,
  GUARDING = 1e8,
  REFILL_AFTER = 120,
  COMBO_WINDOW = 90,
  DPS_WINDOW = 600,
  GUARD_WINDOW = 30,
  DEFAULT_RANGE = 150,
  // the set-up, saved in the store as dojo
  DEFAULTS = {
    mine: null,
    moves: null,
    item: '',
    gimmick: '',
    dummy: 'snorlax',
    beh: 'repeat',
    move: null,
    every: 2,
    approach: true,
    guard: 'never',
    level: 3,
    dlevel: 0,
    bulk: 1,
    arena: '',
    infinite: true,
    noCd: false,
    noWait: false,
    panel: true,
  };
/**
 * Creates the dojo inside the app (its el, INFO, ROSTER, store, team(), startGame()...). Returns open() for the set-up window,
 * and setup(), step() and ended() for the battle.
 */
function createDojo(app) {
  const { el: el, INFO: INFO } = app;
  let settings = {
      ...DEFAULTS,
      ...(app.store.get('dojo', {}) || {}),
    },
    gameCount = 0,
    modal = null,
    bar = null;
  const allSpecies = () =>
      [...app.ROSTER, ...app.LEGENDS.filter((key) => INFO[key])]
        .filter((key, index, list) => list.indexOf(key) === index)
        .sort((first, second) => app.displayName(first).localeCompare(app.displayName(second))),
    poolOf = (species) => INFO[species]?.pool || [],
    save = () => app.store.set('dojo', settings);
  function makeOption(value, label, selected) {
    const option = el('option', '', label);
    return ((option.value = value), selected && (option.selected = true), option);
  }
  function makeField(label, ...controls) {
    const field = el('label', 'dojofield');
    return (field.append(el('span', 'dojolab', label), ...controls), field);
  }
  function makeSelect(choices, current, onChange) {
    const select = el('select', 'dojosel');
    for (const [value, label] of choices) select.append(makeOption(value, label, String(value) === String(current)));
    return ((select.onchange = () => onChange(select.value)), select);
  }
  function makeCheckbox(label, checked, onChange, title) {
    const box = el('label', 'dojochk'),
      input = el('input');
    return (
      (input.type = 'checkbox'),
      (input.checked = !!checked),
      (input.onchange = () => onChange(input.checked)),
      box.append(input, el('span', '', label)),
      title && (box.title = title),
      box
    );
  }
  function teamSpecies() {
    return (app.team()?.mons || []).filter((species) => INFO[species]);
  }
  // the Pokémon's moves in the player's set (or its defaults), filled up to 4 from its pool
  function movesFor(species) {
    const moves = (app.movesOf(species) || INFO[species]?.defaults || []).filter((id) => poolOf(species).some((move) => move.id === id));
    for (const move of poolOf(species)) {
      if (moves.length >= 4) break;
      moves.includes(move.id) || moves.push(move.id);
    }
    return moves.slice(0, 4);
  }
  // picks your Pokémon, with its item and gimmick from your team if it is in it
  function chooseMine(species) {
    ((settings.mine = species), (settings.moves = movesFor(species)));
    const team = app.team(),
      index = team?.mons?.indexOf(species) ?? -1;
    ((settings.item = index >= 0 && app.HELD[team.items?.[species]] ? team.items[species] : ''),
      (settings.gimmick = index >= 0 && team.gimmick?.mon === index ? team.gimmick.form || 'mega' : ''));
  }
  function gimmickChoices(species) {
    const info = INFO[species] || {},
      choices = [['', 'None']];
    return (
      info.mega && choices.push(['mega', 'Mega Evolution']),
      info.altMega && choices.push(['alt', 'Mega Evolution (2nd form)']),
      info.gmax && choices.push(['gmax', 'G-Max']),
      choices
    );
  }
  function open() {
    ((!settings.mine || !INFO[settings.mine]) && chooseMine(teamSpecies()[0] || app.ROSTER[0]),
      INFO[settings.dummy] || (settings.dummy = app.ROSTER.find((species) => species !== settings.mine)),
      poolOf(settings.dummy).some((move) => move.id === settings.move) ||
        (settings.move = (INFO[settings.dummy].defaults || [])[0] || poolOf(settings.dummy)[0]?.id),
      modal ||
        ((modal = el('div', 'modal dojomodal')),
        (modal.id = 'dojo'),
        modal.setAttribute('role', 'dialog'),
        modal.setAttribute('aria-label', 'Dojo'),
        document.body.append(modal),
        modal.addEventListener('click', (event) => {
          event.target === modal && close();
        })),
      render(),
      (modal.hidden = false));
  }
  function close() {
    modal && (modal.hidden = true);
    const game = app.game();
    game?.dojoHeld && ((game.dojoHeld = false), (game.userPause = false));
  }
  // draws the set-up window
  function render() {
    const sheet = el('div', 'sheet dojosheet'),
      team = teamSpecies(),
      everyone = allSpecies();
    sheet.append(
      el('h1', '', '🥋 Dojo'),
      el(
        'p',
        'muted',
        'Try anything against a training dummy. Nothing here counts: no rating, stats or rewards, and nothing is sent anywhere.',
      ),
    );
    const mineColumn = el('div', 'dojocol');
    mineColumn.append(el('h2', '', 'You'));
    const mineSelect = el('select', 'dojosel');
    if (team.length) {
      const group = el('optgroup');
      group.label = 'Your team';
      for (const key of team) group.append(makeOption(key, app.displayName(key), key === settings.mine));
      mineSelect.append(group);
    }
    {
      const group = el('optgroup');
      group.label = 'Every Pokémon';
      for (const key of everyone) group.append(makeOption('*' + key, app.displayName(key), key === settings.mine && !team.includes(key)));
      mineSelect.append(group);
    }
    ((mineSelect.onchange = () => {
      (chooseMine(mineSelect.value.replace(/^\*/, '')), render());
    }),
      mineColumn.append(makeField('Pokémon', mineSelect)));
    const moveChoices = poolOf(settings.mine).map((move) => [move.id, move.name]),
      movesRow = el('div', 'dojomoves');
    for (let slot = 0; slot < 4; slot++)
      movesRow.append(
        makeSelect([['', '—'], ...moveChoices], settings.moves?.[slot] || '', (value) => {
          settings.moves[slot] = value;
        }),
      );
    (mineColumn.append(makeField('Moves', movesRow)),
      mineColumn.append(
        makeField(
          'Held item',
          makeSelect(
            [['', 'None'], ...app.HELD_KEYS.filter((key) => !app.HELD[key].retired).map((key) => [key, app.HELD[key].name])],
            settings.item,
            (value) => {
              settings.item = value;
            },
          ),
        ),
      ));
    const gimmicks = gimmickChoices(settings.mine);
    (gimmicks.some(([value]) => value === settings.gimmick) || (settings.gimmick = ''),
      gimmicks.length > 1 &&
        mineColumn.append(
          makeField(
            'Gimmick',
            makeSelect(gimmicks, settings.gimmick, (value) => {
              settings.gimmick = value;
            }),
          ),
        ));
    const dummyColumn = el('div', 'dojocol');
    (dummyColumn.append(el('h2', '', 'Dummy')),
      dummyColumn.append(
        makeField(
          'Pokémon',
          makeSelect(
            everyone.map((species) => [species, app.displayName(species)]),
            settings.dummy,
            (species) => {
              ((settings.dummy = species), (settings.move = (INFO[species].defaults || [])[0] || poolOf(species)[0]?.id), render());
            },
          ),
        ),
      ),
      dummyColumn.append(
        makeField(
          'What it does',
          makeSelect(
            [
              ['still', 'Stands still'],
              ['repeat', 'Repeats a move'],
              ['fight', 'Fights back (bot)'],
            ],
            settings.beh,
            (value) => {
              ((settings.beh = value), render());
            },
          ),
        ),
      ),
      settings.beh === 'repeat' &&
        (dummyColumn.append(
          makeField(
            'Move',
            makeSelect(
              poolOf(settings.dummy).map((move) => [move.id, `${move.name}${move.power ? ` \xB7 ${move.power}` : ''}`]),
              settings.move,
              (value) => {
                settings.move = value;
              },
            ),
          ),
        ),
        dummyColumn.append(
          makeField(
            'Every',
            makeSelect(
              [0.5, 1, 1.5, 2, 3, 4, 5, 7, 10].map((seconds) => [seconds, `${seconds} s`]),
              settings.every,
              (value) => {
                settings.every = +value;
              },
            ),
          ),
        ),
        dummyColumn.append(
          makeCheckbox(
            'Walks up to you',
            settings.approach,
            (value) => {
              settings.approach = value;
            },
            'Off: it holds its spot and only uses the move from there',
          ),
        )),
      settings.beh !== 'fight' &&
        dummyColumn.append(
          makeField(
            'Guards',
            makeSelect(
              [
                ['never', 'Never'],
                ['some', 'Sometimes (30%)'],
                ['always', 'Always'],
              ],
              settings.guard,
              (value) => {
                settings.guard = value;
              },
            ),
          ),
        ),
      settings.beh === 'fight' &&
        dummyColumn.append(
          makeField(
            'Bot level',
            makeSelect(
              [1, 2, 3, 4, 5].map((level) => [level, `${level} \xB7 ${['Easy', 'Casual', 'Normal', 'Hard', 'Hardest'][level - 1]}`]),
              settings.level,
              (value) => {
                settings.level = +value;
              },
            ),
          ),
        ),
      dummyColumn.append(
        makeField(
          'Level',
          makeSelect(
            [[0, 'Ranked (no level)'], ...[5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((level) => [level, `Lv. ${level}`])],
            settings.dlevel,
            (value) => {
              settings.dlevel = +value;
            },
          ),
        ),
      ),
      dummyColumn.append(
        makeField(
          'Bulk (HP)',
          makeSelect(
            [0.5, 1, 1.5, 2, 3, 5].map((bulk) => [bulk, bulk === 1 ? 'Normal' : `\xD7${bulk}`]),
            settings.bulk,
            (value) => {
              settings.bulk = +value;
            },
          ),
        ),
      ));
    const columns = el('div', 'dojocols');
    columns.append(mineColumn, dummyColumn);
    const options = el('div', 'dojoopts');
    (options.append(
      makeField(
        'Arena',
        makeSelect([['', 'Random'], ...app.ARENAS.map((arena) => [arena.key, arena.name])], settings.arena, (value) => {
          settings.arena = value;
        }),
      ),
    ),
      options.append(
        makeCheckbox(
          'Infinite HP',
          settings.infinite,
          (value) => {
            settings.infinite = value;
          },
          'Nobody faints; HP tops up after each hit and when things go quiet',
        ),
        makeCheckbox('No move cooldowns', settings.noCd, (value) => {
          settings.noCd = value;
        }),
        makeCheckbox('No Guard / Dodge wait', settings.noWait, (value) => {
          settings.noWait = value;
        }),
        makeCheckbox('Timing panel', settings.panel, (value) => {
          settings.panel = value;
        }),
      ));
    const startButton = el('button', 'primary', 'Start');
    ((startButton.type = 'button'), (startButton.onclick = start));
    const cancelButton = el('button', 'ghost', 'Cancel');
    ((cancelButton.type = 'button'), (cancelButton.onclick = close));
    const buttons = el('div', 'row center-row');
    (buttons.append(cancelButton, startButton), sheet.append(columns, options, buttons), modal.replaceChildren(sheet));
  }
  // the two teams of a set-up: you, and the dummy
  function teamsFor(cfg) {
    const moves = (cfg.moves || []).filter(Boolean).filter((id, index, list) => list.indexOf(id) === index),
      mine = {
        name: 'You',
        trainer: app.trainer(),
        mons: [cfg.mine],
        moves: [moves.length ? moves : movesFor(cfg.mine)],
        gimmick: cfg.gimmick
          ? {
              kind: 'mega',
              mon: 0,
              ...(cfg.gimmick !== 'mega'
                ? {
                    form: cfg.gimmick,
                  }
                : {}),
            }
          : null,
        ...(cfg.item && app.HELD[cfg.item]
          ? {
              items: [cfg.item],
            }
          : {}),
        bot: false,
        ...(app.shinyMine(cfg.mine)
          ? {
              shiny: [true],
            }
          : {}),
        ...(app.skinMine(cfg.mine)
          ? {
              skin: [app.skinMine(cfg.mine)],
            }
          : {}),
      },
      dummyMoves = [
        ...(cfg.beh === 'repeat' ? [cfg.move, ...(INFO[cfg.dummy].defaults || [])] : INFO[cfg.dummy].defaults || []),
        ...poolOf(cfg.dummy).map((move) => move.id),
      ]
        .filter((id, index, list) => id && list.indexOf(id) === index)
        .slice(0, 4),
      dummy = {
        name: cfg.beh === 'fight' ? `Dummy \xB7 bot ${cfg.level}` : 'Dummy',
        trainer: 'red',
        mons: [cfg.dummy],
        moves: [dummyMoves],
        gimmick: null,
        bot: cfg.beh === 'fight',
        ...(cfg.beh === 'fight'
          ? {
              level: cfg.level,
            }
          : {}),
        ...(cfg.dlevel
          ? {
              monBoons: [[`lv:${cfg.dlevel}`]],
            }
          : {}),
      };
    return [mine, dummy];
  }
  function start() {
    if (!(settings.moves || []).some(Boolean)) {
      app.toast('Pick at least one move.');
      return;
    }
    (save(),
      close(),
      launch({
        ...settings,
        moves: [...settings.moves],
      }));
  }
  function launch(cfg, stats = null) {
    const arena = cfg.arena || app.ARENAS[Math.floor(Math.random() * app.ARENAS.length)]?.key || null,
      dojo = {
        cfg: cfg,
        arena: arena,
        stats: stats || newStats(),
        init: false,
        nextAt: 0,
        rolled: new WeakMap(),
      };
    (app.startGame({
      id: `dojo${++gameCount}`,
      side: 0,
      me: 0,
      format: '3v3',
      mode: 'dojo',
      arena: arena,
      seed: (Math.random() * 2 ** 31) >>> 0,
      teams: teamsFor(cfg),
      startIn: null,
      quiet: true,
      local: {
        dojo: dojo,
      },
    }),
      showBar());
  }
  const newStats = () => ({
    log: [],
    hits: [],
    combo: 0,
    comboAt: -1e9,
    best: 0,
    lastHit: null,
    atk: null,
    guard: null,
    dodge: null,
    took: null,
  });
  /**
   * Prepares a dojo battle: no time limit, the dummy's HP times bulk, and the battle's hit, down and miss wrapped to keep HP
   * full (infinite HP) and to record what happens. ?dojodebug=1 exposes the game as window.__dojo.
   */
  function setup(game) {
    const battle = game.b,
      dojo = game.local.dojo;
    ((battle.rk.limitFrame = battle.rk.sdFrame = 1e9), /[?&]dojodebug=1/.test(location.search) && (window.__dojo = game));
    const dummy = battle.teams[1]?.mons?.[0],
      bulk = +dojo.cfg.bulk || 1;
    dummy &&
      bulk !== 1 &&
      ((dummy.maxHp = Math.max(1, Math.round(dummy.maxHp * bulk))), (dummy.hp = dummy.hpShown = dummy.hpChip = dummy.maxHp));
    const hit = battle.hit.bind(battle);
    battle.hit = (attacker, target, move, extra) => {
      dojo.cfg.infinite && target && !target.fainted && (target.hp = target.maxHp);
      const guarded = !!target?.guarding,
        damage = hit(attacker, target, move, extra);
      return (damage > 0 && target && recordHit(battle, dojo, attacker, target, move, damage, guarded), damage);
    };
    const down = battle.down.bind(battle);
    battle.down = (attacker, target) => {
      if (dojo.cfg.infinite && target) {
        target.hp = target.maxHp;
        return;
      }
      return down(attacker, target);
    };
    const miss = battle.miss.bind(battle);
    battle.miss = (attacker, target) => (attacker && attacker.side === 0 && (dojo.stats.missAt = battle.tick), miss(attacker, target));
  }
  // records a hit: your combo and last hit, or what the dummy landed on you and whether your guard caught it
  function recordHit(battle, dojo, attacker, target, move, damage, guarded) {
    const stats = dojo.stats;
    target.side === 1 && attacker?.side === 0
      ? ((stats.combo = battle.tick - stats.comboAt < 90 ? stats.combo + damage : damage),
        (stats.comboAt = battle.tick),
        (stats.best = Math.max(stats.best, stats.combo)),
        stats.hits.push({
          t: battle.tick,
          d: damage,
        }),
        (stats.lastHit = {
          name: move?.name || '?',
          d: damage,
          pct: damage / target.maxHp,
          guarded: guarded,
        }),
        (dojo.lastHitAt = battle.tick))
      : target.side === 0 &&
        attacker?.side === 1 &&
        ((stats.took = {
          name: move?.name || '?',
          d: damage,
          pct: damage / target.maxHp,
          guarded: guarded,
        }),
        stats.atk && stats.atk.land == null && ((stats.atk.land = battle.tick), (stats.landed = (stats.landed || 0) + 1)),
        stats.guard && stats.guard.caught == null && guarded && (stats.guard.caught = battle.tick),
        stats.dodge && stats.dodge.res == null && battle.tick - stats.dodge.t < 40 && (stats.dodge.res = 'hit'),
        (dojo.lastHitAt = battle.tick));
  }
  /**
   * Runs every frame with the inputs of the frame: steers and fires the dummy (repeat), makes it guard when an attack is near,
   * clears cooldowns and waits as set, tops HP up, and records your guards and dodges. Returns the inputs.
   */
  function step(game, inputs) {
    const battle = game.b,
      dojo = game.local.dojo,
      cfg = dojo.cfg,
      stats = dojo.stats,
      player = battle.fighters[0],
      dummy = battle.fighters[1],
      out = inputs.slice();
    if (
      (dojo.init ||
        ((dojo.init = true),
        cfg.beh !== 'fight' &&
          out.push(
            {
              at: battle.frame,
              side: 1,
              kind: 'manual',
              on: true,
            },
            {
              at: battle.frame,
              side: 1,
              kind: 'autoatk',
              on: false,
            },
            {
              at: battle.frame,
              side: 1,
              kind: 'autoguard',
              on: false,
            },
          ),
        (dojo.logAt = battle.actionLog?.length || 0)),
      !player || !dummy || battle.frame < battle.fightStart)
    )
      return out;
    const log = battle.actionLog || [];
    for (const input of inputs) input.side === 0 && input.kind === 'guard' && (dojo.pressG = battle.tick);
    for (; dojo.logAt < log.length; dojo.logAt++) {
      const entry = log[dojo.logAt];
      entry.side === 0 &&
        (entry.name === 'guard' &&
          (stats.guard = {
            t: entry.t,
            caught: null,
            auto: !entry.manual && !(dojo.pressG != null && entry.t - dojo.pressG <= 25),
          }),
        entry.name === 'dodge' &&
          entry.manual &&
          (stats.dodge = {
            t: entry.t,
            res: null,
          }));
    }
    if (
      (stats.guard && stats.guard.caught == null && player.guardHits > 0 && (stats.guard.caught = battle.tick),
      stats.guard && stats.guard.caught == null && !player.guarding && battle.tick - stats.guard.t > 32 && (stats.guard.caught = false),
      stats.dodge && stats.dodge.res == null && stats.missAt != null && stats.missAt >= stats.dodge.t && (stats.dodge.res = 'miss'),
      stats.dodge && stats.dodge.res == null && battle.tick - stats.dodge.t > 40 && (stats.dodge.res = 'none'),
      dummy.action &&
        dummy.actionIsMove &&
        dummy.actionSerial !== dojo.atkSerial &&
        ((dojo.atkSerial = dummy.actionSerial),
        (stats.atk = {
          name: dummy.lastMove?.name || '?',
          t: battle.tick,
          land: null,
        })),
      cfg.noCd)
    )
      for (const fighter of [player]) for (const key in fighter.lastUsed) fighter.lastUsed[key] < 1e8 && delete fighter.lastUsed[key];
    if (cfg.beh === 'repeat') for (const key in dummy.lastUsed) dummy.lastUsed[key] < 1e8 && delete dummy.lastUsed[key];
    if (cfg.noWait) {
      const side = battle.rk.sides[0];
      (side.dodgeReady > battle.tick && (side.dodgeReady = battle.tick),
        side.guardReady > battle.tick && side.guardReady < 1e9 && (side.guardReady = battle.tick));
    }
    if (cfg.infinite)
      for (const fighter of [player, dummy])
        !fighter.fainted &&
          fighter.hp < fighter.maxHp &&
          (battle.tick - (dojo.lastHitAt || 0) > 120 || fighter.hp < fighter.maxHp * 0.25) &&
          (fighter.hp = fighter.maxHp);
    for (; stats.hits.length && battle.tick - stats.hits[0].t > 600;) stats.hits.shift();
    if (cfg.beh === 'repeat' && !dummy.hidden && !dummy.fainted && !player.hidden) {
      const distance = Math.hypot(player.x - dummy.x, player.y - dummy.y),
        move = dummy.moves?.find((known) => known.id === cfg.move || `${known.key}:${known.name}` === cfg.move) || dummy.moves?.[0],
        reach = Array.isArray(move?.range) ? Math.max(30, move.range[1] * 0.8) : 150;
      if (cfg.approach && !dummy.action) {
        const dir = distance > reach + (player.radius || 16) ? steerDir(player.x - dummy.x, player.y - dummy.y) : 0;
        dir !== dojo.dir &&
          ((dojo.dir = dir),
          out.push({
            at: battle.frame,
            side: 1,
            kind: 'steer',
            dir: dir,
          }));
      }
      battle.tick >= dojo.nextAt &&
        !dummy.action &&
        move &&
        (!cfg.approach || distance <= reach + (player.radius || 16) + 20) &&
        (out.push({
          at: battle.frame,
          side: 1,
          kind: 'move',
          name: move.name,
        }),
        (dojo.nextAt = battle.tick + Math.round(cfg.every * 60)));
    }
    if (
      cfg.beh !== 'fight' &&
      cfg.guard !== 'never' &&
      !dummy.hidden &&
      !dummy.fainted &&
      player.action &&
      player.actionIsMove &&
      dojo.rolled.get(player) !== player.actionSerial
    ) {
      const nearby = Math.hypot(player.x - dummy.x, player.y - dummy.y) < (player.radius || 16) + (dummy.radius || 16) + 36,
        projectile = battle.threats?.some(
          (threat) =>
            threat.owner === player &&
            threat.target === dummy &&
            threat.obj &&
            Number.isFinite(threat.obj.x) &&
            Math.hypot(threat.obj.x - dummy.x, threat.obj.y - dummy.y) < 70,
        ),
        beaming = battle.beams?.some((beam) => beam.alive && beam.owner === player);
      (nearby || projectile || beaming) &&
        (dojo.rolled.set(player, player.actionSerial),
        (cfg.guard === 'always' || Math.random() < 0.3) &&
          out.push({
            at: battle.frame,
            side: 1,
            kind: 'guard',
          }));
    }
    return out;
  }
  // the 8-way steering direction (1–8) of a vector
  const steerDir = (dx, dy) => 1 + (((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8);
  // after a K.O. the same set-up starts over
  function ended(game) {
    const dojo = game.local.dojo;
    ((game.ended = {
      dojo: true,
    }),
      app.toast('K.O.! Starting over…'),
      setTimeout(() => {
        app.game() === game && launch(dojo.cfg, dojo.stats);
      }, 1400));
  }
  // the bar under the battle: Reset (R), Refill (H), Pause (P), Set-up, Leave, and the timing panel
  function showBar() {
    if (bar?.isConnected) return;
    ((bar = el('div', 'dojobar')), (bar.id = 'dojoBar'), document.body.classList.add('dojo'));
    const buttons = el('div', 'dojobtns'),
      addButton = (text, label, onClick) => {
        const [icon, ...words] = text.split(' '),
          button = el('button', 'ghost');
        return (
          button.append(el('span', '', icon), el('span', 'dojotxt', ' ' + words.join(' '))),
          button.setAttribute('aria-label', label),
          (button.type = 'button'),
          (button.title = label),
          (button.onclick = (event) => {
            (event.stopPropagation(), onClick(button), button.blur());
          }),
          buttons.append(button),
          button
        );
      };
    (addButton('↺ Reset', 'Start the same set-up over (R)', reset), addButton('♥ Refill', 'Both back to full HP (H)', refill));
    const pauseButton = addButton('⏸ Pause', 'Pause (P)', () => pause());
    (addButton('⚙ Set-up', 'Change the set-up', () => {
      const game = app.game();
      (game?.local?.dojo && (game.userPause && app.pause(game, false), (game.userPause = true), (game.dojoHeld = true)), open());
    }),
      addButton('✕ Leave', 'Back to the menu', leave));
    const panel = el('div', 'dojopanel');
    ((panel.title = 'Tap to hide'),
      (panel.onclick = () => {
        const game = app.game();
        game?.local?.dojo &&
          ((game.local.dojo.cfg.panel = settings.panel = false), save(), app.toast('Timing panel hidden: turn it back on in Set-up.'));
      }),
      bar.append(buttons, panel),
      document.body.append(bar));
    const refresh = () => {
      if (!bar?.isConnected) return;
      const game = app.game();
      if (!game?.local?.dojo) {
        (bar.remove(), (bar = null), document.body.classList.remove('dojo'));
        return;
      }
      ((pauseButton.firstChild.textContent = game.userPause ? '▶' : '⏸'),
        (pauseButton.lastChild.textContent = game.userPause ? ' Resume' : ' Pause'),
        (panel.hidden = !game.local.dojo.cfg.panel),
        !panel.hidden &&
          game.b &&
          panel.replaceChildren(
            ...timingLines(game).map(([label, value, kind]) => {
              const line = el('div', 'dojoline' + (kind ? ' ' + kind : ''));
              return (line.append(el('span', 'dojok', label), el('span', 'dojov', value)), line);
            }),
          ),
        setTimeout(refresh, 100));
    };
    refresh();
  }
  // the lines of the timing panel: [label, text, class]
  function timingLines(game) {
    const battle = game.b,
      dojo = game.local.dojo,
      stats = dojo.stats,
      engine = game.E,
      frames = (count) => `${count}f`,
      seconds = (count) => `${(count / 60).toFixed(2)} s`,
      guardIn = engine.guardReadyIn?.(battle, 0) ?? 0,
      dodgeIn = engine.dodgeReadyIn?.(battle, 0) ?? 0,
      lines = [
        [
          'Guard',
          guardIn >= 1e8 ? 'guarding' : guardIn > 0 ? `ready in ${seconds(guardIn)}` : 'ready',
          (guardIn > 0 ? 'wait' : 'ok') + ' minor',
        ],
        [
          'Dodge',
          battle.rk.sides[0].manual ? (dodgeIn > 0 ? `ready in ${seconds(dodgeIn)}` : 'ready') : 'Manual only',
          (dodgeIn > 0 || !battle.rk.sides[0].manual ? 'wait' : 'ok') + ' minor',
        ],
      ];
    if (
      (stats.atk &&
        lines.push([
          'Dummy attack',
          `${stats.atk.name}${stats.atk.land != null ? ` \xB7 hit ${frames(stats.atk.land - stats.atk.t)} after its wind-up began` : ''}`,
        ]),
      stats.guard)
    ) {
      const guard = stats.guard,
        landed = stats.atk?.land;
      lines.push([
        guard.auto ? 'Auto guard' : 'Your guard',
        guard.caught == null
          ? 'up…'
          : guard.caught === false
            ? 'missed: nothing hit it in the 30f window'
            : `caught! started ${frames(guard.caught - guard.t)} before the hit (window 30f)`,
        guard.caught ? 'ok' : guard.caught === false ? 'bad' : '',
      ]);
    }
    (stats.dodge &&
      lines.push([
        'Your dodge',
        stats.dodge.res == null
          ? 'dashing…'
          : stats.dodge.res === 'miss'
            ? `dodged! it missed ${frames(stats.missAt - stats.dodge.t)} after you dodged`
            : stats.dodge.res === 'hit'
              ? 'hit anyway'
              : 'nothing to dodge',
        stats.dodge.res === 'miss' ? 'ok' : stats.dodge.res === 'hit' ? 'bad' : '',
      ]),
      stats.lastHit &&
        lines.push([
          'Your hit',
          `${stats.lastHit.name} \xB7 ${stats.lastHit.d} (${Math.round(stats.lastHit.pct * 1e3) / 10}%)${stats.lastHit.guarded ? ' · guarded' : ''}`,
        ]),
      stats.took &&
        lines.push([
          'You took',
          `${stats.took.name} \xB7 ${stats.took.d} (${Math.round(stats.took.pct * 1e3) / 10}%)${stats.took.guarded ? ' · guarded' : ''}`,
          'minor',
        ]));
    const perSecond = stats.hits.reduce((sum, hit) => sum + hit.d, 0) / (600 / 60);
    return (
      lines.push(
        ['Combo', `${battle.tick - stats.comboAt < 90 ? stats.combo : 0} \xB7 best ${stats.best}`, 'minor'],
        ['Damage / s', `${perSecond.toFixed(1)} (last 10 s)`, 'minor'],
      ),
      lines
    );
  }
  function reset() {
    const game = app.game();
    game?.local?.dojo && launch(game.local.dojo.cfg);
  }
  function refill() {
    const game = app.game();
    if (game?.b) for (const fighter of game.b.fighters) fighter && !fighter.fainted && (fighter.hp = fighter.maxHp);
  }
  function pause() {
    const game = app.game();
    game?.local?.dojo && app.pause(game);
  }
  function leave() {
    (bar?.remove(), (bar = null), document.body.classList.remove('dojo'), close(), app.leaveBattle(), app.show('builder'));
  }
  return (
    addEventListener('keydown', (event) => {
      !app.game()?.local?.dojo ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        /^(INPUT|SELECT|TEXTAREA)$/.test(event.target?.tagName) ||
        (modal && !modal.hidden) ||
        (event.code === 'KeyR'
          ? (event.preventDefault(), reset())
          : event.code === 'KeyH'
            ? (event.preventDefault(), refill())
            : event.code === 'KeyP' && (event.preventDefault(), pause()));
    }),
    {
      open: open,
      setup: setup,
      step: step,
      ended: ended,
      isOpen: () => !!modal && !modal.hidden,
    }
  );
}
export { createDojo };
