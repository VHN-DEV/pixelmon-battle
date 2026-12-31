// The abilities of engine patch 107-more-abilities, each doing in the engine what src/shared/abilities.js says it does, in headless Chrome:
// two Pokémon that stand still, one of them given the ability, and the dice loaded.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

/** Runs in the page. @returns {Promise<{tried: string[], wrong: string[]}>} the abilities tried, and what one of them did not do */
async function tryAbilities() {
  const engine = await import('/engine.bundle.js'), { INFO } = await import('/shared/roster.js'); // prettier-ignore
  const tried = new Set(), wrong = []; // prettier-ignore
  const MINE = ['slowbro', 'snorlax'], THEIRS = ['pikachu', 'gengar'], arena = engine.ARENAS[0].key; // prettier-ignore
  await Promise.all([engine.loadRankedAssets([...MINE, ...THEIRS]), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const assets = await engine.loadRankedAssets([]);
  const team = (mons, trainer, side, isDouble, items) => ({ name: trainer, trainer, mons, moves: mons.map((key) => INFO[key].defaults), monBoons: mons.map(() => []), gimmick: null, gimmicks: [], bot: false, ...(items ? { items } : {}), ...(isDouble ? { side, slots: [0, 1] } : {}) }); // prettier-ignore
  const pools = Object.values(INFO).flatMap(({ pool }) => pool || []);
  const idOf = (name) => pools.find((move) => move.name === name && engine.moveObj(move.id))?.id || wrong.push(`no move ${name}`);
  const give = (f, ability) => (f.spec = { ...f.spec, rkAbility: ability });

  /** A battle that has begun: a and mate against foe and other (mate and other wait in their balls, but in Doubles). Dice: every chance fails that is not certain. */
  const fight = ({ mine, theirs, isDouble, items } = {}) => {
    const b = engine.createBattle(
      assets,
      7,
      [team(MINE, 'red', 0, isDouble, items?.[0]), team(THEIRS, 'blue', 1, isDouble, items?.[1])],
      arena,
    );
    const [[a, mate], [foe, other]] = [0, 1].map((side) =>
      b.teams.filter((seat) => seat.side === side || (!isDouble && b.teams[side] === seat)).flatMap(({ mons }) => mons),
    );
    for (const f of [a, mate, foe, other]) f.think = () => {}, give(f, null), Object.assign(f, { maxHp: 1000, hp: 1000, hpChip: 1000, hpShown: 1000, stages: {} }); // prettier-ignore
    if (mine) give(a, mine);
    if (theirs) give(foe, theirs);
    while (b.phase !== 'fight') engine.stepRanked(b, []);
    b.rng.chance = (odds) => odds >= 1;
    b.rng.range = (from, to) => (from + to) / 2;
    const stand = () => {
      // (apart, on the ground)
      const [x, y] = [(b.bounds.minX + b.bounds.maxX) / 2, (b.bounds.minY + b.bounds.maxY) / 2];
      Object.assign(a, { x: x - 40, y, kvx: 0, kvy: 0 });
      Object.assign(foe, { x: x + 40, y, kvx: 0, kvy: 0 });
    };
    const step = (ticks) => { for (let i = 0; i < ticks; i++) engine.stepRanked(b, []); }; // prettier-ignore
    step(5);
    stand();
    /** One blow, as part of a use of its own. */
    const strike = (user, target, move = {}, o = {}) => {
      const whole = { name: `Strike ${b.tick} ${Math.random()}`, type: 'typeless', cat: 'phys', power: 120, projectile: true, ...move };
      user.lastUsed[whole.name] = b.tick;
      user.lastMove = whole;
      user.actionSerial = (user.actionSerial || 0) + 1;
      const { hp } = target;
      b.actor = user;
      b.hit(user, target, whole, { frac: 1, kb: 0, kbAng: 0, sureHit: false, ...o });
      b.actor = null;
      return hp - target.hp;
    };
    /** A whole move of the engine's, by its id. @returns {object[]} what was said */
    const use = (user, target, id, ticks = 200) => {
      const move = engine.moveObj(id), said = new Set(); // prettier-ignore
      Object.assign(user, {
        lastMove: move,
        actionSerial: (user.actionSerial || 0) + 1,
        action: move.run(b, user, target, move),
        actionIsMove: true,
      });
      user.lastUsed[move.name] = b.tick;
      for (let i = 0; i < ticks && user.action; i++) {
        step(1);
        for (const { str } of b.texts) said.add(str);
      }
      return [...said];
    };
    const status = (f, kind, by) => {
      b.actor = by || null;
      const took = b.applyStatus(b, f, kind);
      b.actor = null;
      return took;
    };
    const weather = (kind) => (b.rk.weather = { kind, until: b.tick + 5000, at: b.tick });
    return { b, a, mate, foe, other, step, strike, use, status, weather };
  };

  const is = (ability, what, got, wanted) => {
    tried.add(ability);
    const isSame = typeof wanted === 'number' ? Math.abs(got - wanted) <= Math.max(0.04 * Math.abs(wanted), 0.001) : got === wanted;
    if (!isSame) wrong.push(`${ability}: ${what}: ${got}, not ${wanted}`);
  };
  /** A group of them, the others going on when it breaks off. */
  const attempt = (group) => {
    try {
      group();
    } catch (error) {
      wrong.push(error.stack.split('\n').slice(0, 4).join(' '));
    }
  };
  /** How many times as hard a blow is with the ability: `on` whoever strikes, or is struck. */
  const strength = (ability, on, move, { before = () => {}, ...how } = {}) => {
    const [plain, own] = [null, ability].map((given) => {
      const set = fight({ [on]: given, ...how });
      Object.assign(set.foe, { maxHp: 1e5, hp: 1e5 });
      before(set);
      return set.strike(set.a, set.foe, move);
    });
    return own / plain;
  };

  // ---- guards
  for (const [ability, kinds] of Object.entries({
    'Sweet Veil': ['slp'],
    'Thermal Exchange': ['brn'],
    Comatose: ['slp', 'par', 'brn', 'psn'],
  })) {
    for (const kind of kinds) {
      const { foe, status } = fight({ theirs: ability });
      is(ability, kind, status(foe, kind), false);
    }
  }
  attempt(() => {
    const { foe, other, status } = fight({ isDouble: true });
    give(other, 'Sweet Veil');
    is('Sweet Veil', 'its partner sleeps', status(foe, 'slp'), false);
    const sunny = fight({ theirs: 'Leaf Guard' });
    is('Leaf Guard', 'with no sun', sunny.status(sunny.foe, 'brn'), true);
    sunny.foe.status = null;
    sunny.weather('sun');
    is('Leaf Guard', 'in the sun', sunny.status(sunny.foe, 'brn'), false);
    const warm = fight({ theirs: 'Magma Armor' });
    warm.b.freeze(warm.foe);
    is('Magma Armor', 'frozen', warm.foe.frozen > 0, false);
    const cold = fight();
    cold.b.freeze(cold.foe);
    is('Magma Armor', 'others freeze', cold.foe.frozen > 0, true);
    const calm = fight({ theirs: 'Own Tempo' });
    calm.use(calm.a, calm.foe, idOf('Confuse Ray'));
    is('Own Tempo', 'confused', calm.foe.confusedT > 0, false);
  });
  for (const ability of ['Keen Eye', 'Illuminate', "Mind's Eye"])
    attempt(() => {
      const { b, a, foe, strike } = fight({ mine: ability });
      b.actor = foe;
      b.changeStage(a, 'acc', -1);
      b.actor = null;
      is(ability, 'accuracy', a.stages?.acc || 0, 0);
      foe.stages.eva = 6;
      b.rng.chance = () => true; // (an evasive foe is always missed)
      is(ability, 'hits an evasive foe', strike(a, foe) > 0, true);
    });
  is(
    "Mind's Eye",
    'a Fighting move on a Ghost',
    (({ a, other, strike }) => strike(a, other, { type: 'fighting' }) > 0)(fight({ mine: "Mind's Eye", isDouble: true })),
    true,
  );
  const failsAgainst = (ability, id, words = `${ability.toUpperCase()}!`) =>
    attempt(() => {
      const { b, a, foe, use } = fight({ theirs: ability }), said = use(a, foe, id); // prettier-ignore
      is(ability, `${id} fails`, said.includes('BUT IT FAILED!') && said.includes(words), true);
      is(ability, `${id} leaves nothing`, !foe.status && !foe.tauntYT && foe.hp === foe.maxHp, true);
      is(ability, `the computer leaves ${id} alone`, !!b.aiBlock12(a, engine.moveObj(id)), true);
    });
  failsAgainst('Aroma Veil', idOf('Taunt'));
  failsAgainst('Good as Gold', idOf('Hypnosis'));
  failsAgainst('Overcoat', idOf('Sleep Powder'));
  failsAgainst('Dazzling', idOf('Quick Attack'));
  attempt(() => {
    const { a, foe, use } = fight({ theirs: 'Damp' }), said = use(a, foe, idOf('Explosion')); // prettier-ignore
    is('Damp', 'Explosion', said.includes('DAMP!') && !a.fainted && foe.hp === foe.maxHp, true);
  });
  attempt(() => {
    const windy = fight({ theirs: 'Wind Rider' });
    is('Wind Rider', 'a gust', windy.strike(windy.a, windy.foe, { name: 'Gust' }), 0);
    is('Wind Rider', 'its Attack', windy.foe.stages.atk, 1);
    const doubles = fight({ isDouble: true });
    give(doubles.mate, 'Telepathy');
    is('Telepathy', "its partner's blow", doubles.strike(doubles.a, doubles.mate, {}, { spreadEcho: true, mul14: 1 }), 0);
    for (const [ability, kind] of [
      ['Sand Veil', 'sand'],
      ['Snow Cloak', 'hail'],
      ['Tangled Feet', null],
    ]) {
      // prettier-ignore
      const { b, a, foe, strike, weather, step } = fight({ theirs: ability });
      b.rng.chance = () => true;
      is(ability, 'hit without its cover', strike(a, foe) > 0, true);
      if (kind) weather(kind);
      else foe.confusedT = 100;
      is(ability, 'hit under it', strike(a, foe), 0);
      const { hp } = foe;
      if (kind) step(400), is(ability, 'worn down by the weather', foe.hp, hp); // prettier-ignore
    }
    const coat = fight({ theirs: 'Overcoat' });
    coat.weather('sand');
    coat.step(400);
    is('Overcoat', 'the sandstorm', coat.foe.hp === 1000 && coat.a.hp < 1000, true);
  });
  attempt(() => {
    const [plain, own] = [null, 'Rock Head'].map((ability) => {
      const { a, foe, use } = fight({ mine: ability });
      const said = use(a, foe, idOf('Double-Edge'));
      return { lost: 1000 - a.hp, dealt: 1000 - foe.hp, said: said.includes('HURT BY RECOIL!') };
    });
    is('Rock Head', 'others are hurt', plain.lost > 0 && plain.said, true);
    is('Rock Head', 'its recoil', own.lost === 0 && own.dealt > 0 && !own.said, true);
    const simple = fight({ mine: 'Simple' });
    simple.b.changeStage(simple.a, 'atk', 1);
    is('Simple', 'one stage', simple.a.stages.atk, 2);
  });

  // ---- strength
  const SOUND = { sound: true, cat: 'spec' };
  is('Rivalry', 'a foe of its type', strength('Rivalry', 'mine', {}, { before: ({ foe }) => (foe.types = ['water']) }), 1.25);
  is('Rivalry', 'another foe', strength('Rivalry', 'mine', {}), 1);
  is('Neuroforce', 'super effective', strength('Neuroforce', 'mine', { type: 'ground' }), 1.25);
  is('Neuroforce', 'neutral', strength('Neuroforce', 'mine', {}), 1);
  is('Punk Rock', 'its sound', strength('Punk Rock', 'mine', SOUND), 1.3);
  is('Punk Rock', "others' sound", strength('Punk Rock', 'theirs', SOUND), 0.5);
  is('Dragonize', 'a Normal move', strength('Dragonize', 'mine', { type: 'normal' }), 1.2);
  is('Fire Mane', 'fire', strength('Fire Mane', 'mine', { type: 'fire' }), 1.5);
  is('Aura Guard', 'a blow on it', strength('Aura Guard', 'theirs', {}), 0.5);
  is('Aura Guard', 'a beam on it', strength('Aura Guard', 'theirs', { cat: 'spec', projectile: true }), 1);
  is('Mega Sol', 'its fire', strength('Mega Sol', 'mine', { type: 'fire' }), 1.5);
  is('Mega Sol', "the foe's fire", strength('Mega Sol', 'theirs', { type: 'fire' }), 1);
  is('Mega Sol', 'its fire in the rain', strength('Mega Sol', 'mine', { type: 'fire' }, { before: ({ weather }) => weather('rain') }), 3);
  is('Stakeout', 'a foe that was there', strength('Stakeout', 'mine', {}), 1);
  is('Stakeout', 'one just in', strength('Stakeout', 'mine', {}, { before: ({ b, foe }) => (foe.rkInAt = b.tick) }), 2);
  is('Merciless', 'a poisoned foe', strength('Merciless', 'mine', {}, { before: ({ foe }) => (foe.status = 'psn') }), 1.5);
  is('Dark Aura', 'dark', strength('Dark Aura', 'mine', { type: 'dark' }), 4 / 3);
  is('Dark Aura', "the foe's", strength('Dark Aura', 'theirs', { type: 'dark' }), 4 / 3);
  is('Aura Break', 'dark', strength('Aura Break', 'theirs', { type: 'dark' }, { before: ({ a }) => give(a, 'Dark Aura') }), 9 / 16);
  is('Aura Break', 'fairy', strength('Aura Break', 'theirs', { type: 'fairy' }, { before: ({ a }) => give(a, 'Fairy Aura') }), 9 / 16);
  is('Sword of Ruin', 'its blow', strength('Sword of Ruin', 'mine', {}), 4 / 3);
  is('Sword of Ruin', 'a blow on it', strength('Sword of Ruin', 'theirs', {}), 1);
  is('Beads of Ruin', 'its beam', strength('Beads of Ruin', 'mine', { cat: 'spec' }), 4 / 3);
  is('Tablets of Ruin', 'a blow on it', strength('Tablets of Ruin', 'theirs', {}), 0.75);
  is('Vessel of Ruin', 'a beam on it', strength('Vessel of Ruin', 'theirs', { cat: 'spec' }), 0.75);
  is('Tera Shell', 'super effective at full HP', strength('Tera Shell', 'theirs', { type: 'ground' }), 0.25);
  is('Tera Shell', 'hurt', strength('Tera Shell', 'theirs', {}, { before: ({ foe }) => (foe.hp = 900) }), 1);
  const withPartner = (who, ability, move, own) => {
    const run = (given) => { const set = fight({ isDouble: true, mine: own }); give(set[who], given); return set.strike(set.a, set.foe, move); }; // prettier-ignore
    return run(ability) / run(null);
  };
  is('Friend Guard', 'its partner', withPartner('other', 'Friend Guard', {}), 0.75);
  is('Battery', "its partner's beam", withPartner('mate', 'Battery', { cat: 'spec' }), 1.3);
  is('Battery', "its partner's blow", withPartner('mate', 'Battery', {}), 1);
  is('Power Spot', "its partner's blow", withPartner('mate', 'Power Spot', {}), 1.3);
  is('Plus', 'beside Minus', withPartner('mate', 'Minus', { cat: 'spec' }, 'Plus'), 1.5);
  is('Minus', 'beside Plus', withPartner('mate', 'Plus', { cat: 'spec' }, 'Minus'), 1.5);
  attempt(() => {
    const { a, foe, strike, step } = fight({ mine: 'Parental Bond' }), first = strike(a, foe); // prettier-ignore
    step(20);
    is('Parental Bond', 'both blows', (1000 - foe.hp) / first, 1.25);
    for (const [ability, gets] of [
      [null, false],
      ['Unseen Fist', true],
    ]) {
      // prettier-ignore
      const guarded = fight({ mine: ability });
      guarded.use(guarded.foe, guarded.a, idOf('Protect'), 12);
      const dealt = guarded.strike(guarded.a, guarded.foe, { contact: true, projectile: false, melee: true });
      is('Unseen Fist', `through Protect with ${ability}`, dealt > 0, gets);
    }
    const [plain, quick] = [null, 'Quick Draw'].map((ability) => {
      const set = fight({ mine: ability });
      set.b.rng.chance = (odds) => odds >= 0.3;
      const from = set.b.tick;
      set.use(set.a, set.foe, idOf('Shadow Ball'));
      return set.b.tick - from;
    });
    is('Quick Draw', 'ticks saved', plain - quick >= 12, true);
    const sharp = (ability, on = 'mine') => {
      // Focus Blast's kin: Hypnosis hits six times in ten
      const set = fight({ [on]: ability }), asked = []; // prettier-ignore
      set.b.rng.chance = (odds) => (asked.push(odds), odds >= 1);
      set.use(set.a, set.foe, idOf('Hypnosis'));
      return asked;
    };
    is(
      'Compound Eyes',
      'Hypnosis',
      sharp('Compound Eyes').some((odds) => Math.abs(odds - 0.78) < 0.001),
      true,
    );
    is(
      'Victory Star',
      'Hypnosis',
      sharp('Victory Star').some((odds) => Math.abs(odds - 0.66) < 0.001),
      true,
    );
    is('Compound Eyes', 'without it', sharp(null).includes(0.6), true);
    const spores = fight({ mine: 'Mycelium Might', theirs: 'Good as Gold' }), id = idOf('Hypnosis'); // prettier-ignore
    spores.b.rng.chance = () => true;
    spores.use(spores.a, spores.foe, id);
    is('Mycelium Might', 'puts Good as Gold to sleep', spores.foe.status, 'slp');
    is('Mycelium Might', 'comes back later', spores.a.lastUsed.Hypnosis > spores.b.tick - 200 + 60, true);
  });

  // ---- on the field
  for (const [ability, kind] of [
    ['Psychic Surge', 'psychic'],
    ['Grassy Surge', 'grassy'],
    ['Misty Surge', 'misty'],
    ['Hadron Engine', 'electric'],
  ]) {
    // prettier-ignore
    const { b } = fight({ mine: ability });
    is(ability, 'terrain', b.rkTerrains?.[0]?.kind, kind);
    if (kind === 'electric')
      is(
        ability,
        'its beam on it',
        strength(
          ability,
          'mine',
          { cat: 'spec' },
          {
            before: ({ b: on, a, step }) => {
              step(160);
              const [{ x, y } = a] = on.rkTerrains || [];
              Object.assign(a, { x, y });
            },
          },
        ),
        4 / 3,
      );
  }
  attempt(() => {
    const mimic = fight({ mine: 'Mimicry', theirs: 'Grassy Surge' }), own = mimic.a.types.join(); // prettier-ignore
    mimic.step(160);
    Object.assign(mimic.a, { x: mimic.b.rkTerrains[0].x, y: mimic.b.rkTerrains[0].y });
    mimic.step(1);
    is('Mimicry', 'its type on the grass', mimic.a.types.join(), 'grass');
    mimic.b.rkTerrains[0].until = mimic.b.tick;
    mimic.step(2);
    is('Mimicry', 'its type afterwards', mimic.a.types.join(), own);
    const syrup = fight({ mine: 'Supersweet Syrup' });
    is('Supersweet Syrup', 'evasiveness', syrup.foe.stages.eva, -1);
    const doubles = fight({ isDouble: true });
    doubles.b.changeStage(doubles.mate, 'def', -2);
    give(doubles.a, 'Curious Medicine');
    doubles.step(2);
    is('Curious Medicine', "its partner's Defense", doubles.mate.stages.def, 0);
    const tea = fight();
    tea.mate.hp = 400;
    give(tea.a, 'Hospitality');
    tea.step(2);
    is('Hospitality', 'its team', tea.mate.hp, 650);
    const heir = fight();
    Object.assign(heir.mate, { fainted: true, hp: 0 });
    give(heir.mate, 'Adaptability');
    give(heir.a, 'Receiver');
    heir.step(2);
    is('Receiver', 'the ability', heir.a.rkTrace, 'Adaptability');
    const warned = fight(), said = []; // prettier-ignore
    const { text } = warned.b;
    warned.b.text = (...args) => (said.push(args[2]), text.apply(warned.b, args));
    give(warned.a, 'Forewarn');
    warned.step(2);
    is(
      'Forewarn',
      'tells a move',
      said.some((words) => /^WARNED OF /.test(words)),
      true,
    );
  });
  for (const ability of ['Shed Skin', 'Hydration', 'Healer'])
    attempt(() => {
      const { b, a, mate, step, weather } = fight({ mine: ability }), ill = ability === 'Healer' ? mate : a; // prettier-ignore
      if (ability === 'Hydration') weather('rain');
      ill.status = 'par';
      b.rng.chance = () => true;
      step(220);
      is(ability, 'cured', ill.status, null);
    });
  attempt(() => {
    const dream = fight({ mine: 'Bad Dreams' });
    Object.assign(dream.foe, { status: 'slp', sleepT: 1e5 });
    dream.step(217);
    is('Bad Dreams', 'a turn asleep', dream.foe.hp, 875);
    const icy = fight({ mine: 'Ice Body' });
    icy.a.hp = 500;
    icy.weather('hail');
    icy.step(190);
    is('Ice Body', 'three seconds of hail', icy.a.hp, 562.5);
    const honey = fight({ mine: 'Honey Gather' });
    Object.assign(honey.a, { hp: 500, rkOnField: 640 });
    honey.step(10);
    is('Honey Gather', 'the third turn', honey.a.hp, 562.5);
    const seat = (ability) => fight({ mine: ability }).b.rk.sides[0].lastSwitch;
    is('Ball Fetch', 'its side may switch sooner', seat(null) - seat('Ball Fetch'), 300);
  });

  // ---- held items
  const holding = (mine, theirs, ...items) => fight({ mine, theirs, items: [[items[0], null], [items[1], null]] }); // prettier-ignore
  attempt(() => {
    const eats = (ability, hp, by) => { const set = holding(ability, by, 'sitrusberry', null); set.a.hp = hp; set.step(3); return set; }; // prettier-ignore
    is('Gluttony', 'at 70 %', eats('Gluttony', 700).a.hp, 950);
    is('Gluttony', 'others at 70 %', eats(null, 700).a.hp, 700);
    is('Ripen', 'its berry', eats('Ripen', 400).a.hp, 900);
    is('Cheek Pouch', 'its berry', eats('Cheek Pouch', 300).a.hp, 883);
    is('Unnerve', 'the foe eats', eats(null, 400, 'Unnerve').a.hp, 400);
    const cud = eats('Cud Chew', 300);
    cud.step(220);
    is('Cud Chew', 'both times', cud.a.hp, 800);
    const picks = holding('Pickup', null, null, 'sitrusberry');
    picks.foe.hp = 400;
    picks.step(220);
    is('Pickup', 'the berry', picks.a.rkItem, 'sitrusberry');
    const KNOCK_OFF = idOf('Knock Off');
    for (const [ability, isGone] of [
      [null, true],
      ['Sticky Hold', false],
    ]) {
      // prettier-ignore
      const { a, foe, use } = holding(null, ability, null, 'sitrusberry');
      a.moves = [engine.moveObj(KNOCK_OFF)];
      use(a, foe, KNOCK_OFF);
      is('Sticky Hold', `knocked off with ${ability}`, !!foe.rkItemLost, isGone);
    }
    const thief = holding('Magician', null, null, 'sitrusberry');
    thief.strike(thief.a, thief.foe);
    is('Magician', 'the item', `${thief.a.rkItem} ${thief.foe.rkItemGone}`, 'sitrusberry true');
    const said = [], frisks = holding(null, null, null, 'sitrusberry'), { text } = frisks.b; // prettier-ignore
    frisks.b.text = (...args) => (said.push(args[2]), text.apply(frisks.b, args));
    give(frisks.a, 'Frisk');
    frisks.step(2);
    is(
      'Frisk',
      'names the item',
      said.some((words) => /^HOLDS: SITRUS BERRY!$/.test(words)),
      true,
    );
  });

  // ---- after a blow
  const TOUCH = { contact: true, projectile: false };
  attempt(() => {
    const blast = (ability, more = {}) => { const set = fight({ theirs: ability }); set.foe.hp = 30; set.strike(set.a, set.foe, { ...TOUCH, power: 200, ...more }); return 1000 - set.a.hp; }; // prettier-ignore
    is('Aftermath', 'a touch', blast('Aftermath'), 250);
    is('Aftermath', 'from afar', blast('Aftermath', { contact: false, projectile: true, beam: true, cat: 'spec' }), 0);
    is('Innards Out', 'the HP it had', blast('Innards Out'), 30);
    const stage = (ability, move, stat, who = 'foe') => { const set = fight({ theirs: ability }); set.strike(set.a, set.foe, move); return set[who].stages?.[stat] || 0; }; // prettier-ignore
    is('Water Compaction', 'water', stage('Water Compaction', { type: 'water' }, 'def'), 2);
    is('Water Compaction', 'fire', stage('Water Compaction', { type: 'fire' }, 'def'), 0);
    is('Thermal Exchange', 'fire', stage('Thermal Exchange', { type: 'fire' }, 'atk'), 1);
    for (const [when, part, change] of [['past half its HP', 0.5, 1], ['with HP left', 1, 0]]) { // prettier-ignore
      const { b, a, foe, strike } = fight({ theirs: 'Anger Shell' });
      foe.hp = Math.ceil(foe.maxHp * part) + (part < 1 ? 1 : 0);
      strike(a, foe);
      is('Anger Shell', when, ['atk', 'spa', 'spe', 'def', 'spd'].map((stat) => foe.stages?.[stat] || 0).join(), [change, change, change, -change, -change].join()); // prettier-ignore
    }
    is('Cotton Down', "the striker's Speed", stage('Cotton Down', {}, 'spe', 'a'), -1);
    const spicy = fight({ theirs: 'Spicy Spray' });
    spicy.strike(spicy.a, spicy.foe, { cat: 'spec' });
    is('Spicy Spray', 'the striker', spicy.a.status, 'brn');
    const cleared = fight();
    cleared.weather('rain');
    give(cleared.a, 'Teraform Zero');
    cleared.step(2);
    is('Teraform Zero', 'the rain', cleared.b.rk.weather?.until > cleared.b.tick, false);
    const seeds = fight({ theirs: 'Seed Sower' });
    seeds.strike(seeds.a, seeds.foe);
    is('Seed Sower', 'terrain', seeds.b.rkTerrains?.[0]?.kind, 'grassy');
    const charged = fight({ theirs: 'Wind Power' });
    charged.strike(charged.a, charged.foe, { name: 'Gust' });
    Object.assign(charged.a, { maxHp: 1e5, hp: 1e5 });
    const [strong, usual] = [1, 2].map(() => charged.strike(charged.foe, charged.a, { type: 'electric' }));
    is('Wind Power', 'the first bolt', strong / usual, 2);
    const smelly = fight({ mine: 'Adaptability', theirs: 'Lingering Aroma' });
    smelly.strike(smelly.a, smelly.foe, TOUCH);
    is('Lingering Aroma', 'the ability it took', smelly.a.rkMummy, true);
    const spirit = fight({ mine: 'Adaptability', theirs: 'Wandering Spirit' });
    spirit.strike(spirit.a, spirit.foe, TOUCH);
    is('Wandering Spirit', 'both abilities', `${spirit.a.rkTrace}, ${spirit.foe.rkTrace}`, 'Wandering Spirit, Adaptability');
    for (const hp of [500, 1000]) {
      const [plain, ooze] = [null, 'Liquid Ooze'].map((ability) => {
        const { a, foe, use } = fight({ theirs: ability });
        a.hp = hp;
        use(a, foe, idOf('Giga Drain'));
        return a.hp - hp;
      });
      is('Liquid Ooze', `drained at ${hp} HP`, plain >= 0 && ooze < -20, true);
    }
    const acid = fight({ mine: 'Corrosion' });
    acid.foe.types = ['steel'];
    is('Corrosion', 'a Steel type', acid.status(acid.foe, 'psn', acid.a), true);
    is('Corrosion', 'without it', acid.status(Object.assign(acid.foe, { status: null }), 'psn'), false);
    const strings = fight({ mine: 'Poison Puppeteer' });
    strings.status(strings.foe, 'psn', strings.a);
    is('Poison Puppeteer', 'confused', strings.foe.confusedT > 0, true);
    const rider = fight({ mine: 'As One' });
    rider.foe.hp = 5;
    rider.strike(rider.a, rider.foe);
    is('As One', 'after a KO', (rider.a.stages.atk || 0) + (rider.a.stages.spa || 0), 1);
  });

  // ---- who may be switched out: the computer's and the player's way ask the same (engine: _E0)
  attempt(() => {
    const switches = (mine, theirs, types) => {
      const { b, a, step } = fight({ mine, theirs });
      if (types) a.types = types;
      Object.assign(b.rk.sides[0], { lastSwitch: -1e9, wantSwitch: 1 }); // (the wait between two switches is over)
      b.teams[0].enteredAt = -1e9;
      step(150);
      return b.fighters[0] !== a;
    };
    is('Magnet Pull', 'a Water type', switches(null, 'Magnet Pull'), true);
    is('Magnet Pull', 'a Steel type', switches(null, 'Magnet Pull', ['steel']), false);
    is('Run Away', 'from Shadow Tag', switches('Run Away', 'Shadow Tag'), true);
    is('Run Away', 'others from Shadow Tag', switches(null, 'Shadow Tag'), false);
  });
  return { tried: [...tried], wrong };
}

test('every ability of the patch does what its text says', { timeout: 300000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const { tried, wrong } = await page.evaluate(`(${tryAbilities})()`);
    assert.deepStrictEqual(wrong, []);
    const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/107-more-abilities/prelude.js'), 'utf8');
    const abilities = new Function(`${source.match(/const PB_ABILITIES = [\s\S]*?\]\);/)[0]} return [...PB_ABILITIES];`)();
    // (Suction Cups: the engine's own rule, which had been waiting for the ability to count)
    assert.deepStrictEqual(abilities.filter((name) => !tried.includes(name)), ['Suction Cups']); // prettier-ignore
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
