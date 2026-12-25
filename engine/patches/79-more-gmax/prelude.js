// Engine patch 79-more-gmax: twenty-three more Pokémon Gigantamax in the middle of a battle, as in the anime and the games. The first eleven
// (Meowth to Alcremie) had their giant forms only as a skin, worn from the start; the others had none. With the engine's own ten
// (Venusaur, Charizard, Blastoise, Butterfree, Machamp, Gengar, Lapras, Snorlax, Toxtricity, Centiskorch) that is all of them. They join
// the engine's tables of such forms (pbAddGmaxForms, edits.js), so its rules and its scene hold for them too: called back and thrown out
// again as a giant, half as much HP again, their moves as Max Moves, back to normal after three.
//
// Each has its G-Max Move, played by one course (pbGxCast): it gathers strength, a red storm rises, the foe is held where it stands, and
// then comes the move's own show, which ends with its hardest blow. The shows:
//   falling.js  what comes down out of the storm: coins, a ball of fire, boulders, apples, a cake
//   closing.js  what closes round the foe: fur, stench, gravity, a spring full of rocks, lightning
//   striking.js what strikes across the arena or up out of the ground: a tail, needles of water, blade birds, roots, steel
//   whirling.js what swallows the foe: foam, sand, hair, a whirlwind
//   fists.js    Urshifu's two: one blow of a fist of shadow, a rain of fists of water
// Side effects as in the games (pbGxSideEffect); where this battle has no such rule, the nearest it has.
//
// Uses pbDrawFire (patch 33), pbWaterPool and pbWaterSpout (patch 35).

/**
 * The forms. dex: the sprite; radius, bodyH: its body, px of the sprite; spot: where its strength gathers, as shares of its body's
 * height: ahead of its middle, and up from its feet; show: its G-Max Move's.
 */
const PB_GX_FORMS = {
  meowth: { dex: '0052-0003', radius: 40, bodyH: 56, spot: [0.55, 1.07], move: 'G-Max Gold Rush', type: 'normal', show: pbGxGoldRush },
  eevee: { dex: '0133-0001', radius: 38, bodyH: 50, spot: [0.3, 0.7], move: 'G-Max Cuddle', type: 'normal', show: pbGxCuddle },
  garbodor: { dex: '0569-0001', radius: 42, bodyH: 55, spot: [0.04, 1.02], move: 'G-Max Malodor', type: 'poison', show: pbGxMalodor },
  cinderace: {
    dex: '0815-0001',
    radius: 38,
    bodyH: 60,
    spot: [0.5, 1.3],
    move: 'G-Max Fireball',
    type: 'fire',
    power: 160,
    show: pbGxFireball,
  },
  orbeetle: { dex: '0826-0001', radius: 40, bodyH: 54, spot: [0, 1.15], move: 'G-Max Gravitas', type: 'psychic', show: pbGxGravitas },
  drednaw: { dex: '0834-0001', radius: 42, bodyH: 60, spot: [0.17, 1.08], move: 'G-Max Stonesurge', type: 'water', show: pbGxStonesurge },
  coalossal: { dex: '0839-0001', radius: 42, bodyH: 60, spot: [0.1, 1.42], move: 'G-Max Volcalith', type: 'rock', show: pbGxVolcalith },
  flapple: { dex: '0841-0001', radius: 38, bodyH: 60, spot: [0.25, 1.28], move: 'G-Max Tartness', type: 'grass', show: pbGxTartness },
  appletun: { dex: '0842-0001', radius: 38, bodyH: 60, spot: [0.25, 1.28], move: 'G-Max Sweetness', type: 'grass', show: pbGxSweetness },
  hatterene: { dex: '0858-0001', radius: 36, bodyH: 62, spot: [0.15, 1], move: 'G-Max Smite', type: 'fairy', show: pbGxSmite },
  alcremie: { dex: '0869-0063', radius: 36, bodyH: 68, spot: [0.05, 1.38], move: 'G-Max Finale', type: 'fairy', show: pbGxFinale },
  pikachu: { dex: '0025-0001', radius: 38, bodyH: 60, spot: [-0.07, 1.3], move: 'G-Max Volt Crash', type: 'electric', show: pbGxVoltCrash },
  kingler: { dex: '0099-0001', radius: 42, bodyH: 58, spot: [0.05, 0.86], move: 'G-Max Foam Burst', type: 'water', show: pbGxFoamBurst },
  melmetal: { dex: '0809-0001', radius: 42, bodyH: 62, spot: [0.03, 0.89], move: 'G-Max Meltdown', type: 'steel', show: pbGxMeltdown },
  rillaboomL: {
    dex: '0812-0001',
    name: 'RILLABOOM',
    radius: 42,
    bodyH: 60,
    spot: [0.15, 1],
    move: 'G-Max Drum Solo',
    type: 'grass',
    power: 160,
    show: pbGxDrumSolo,
  },
  inteleonM8: {
    dex: '0818-0001',
    name: 'INTELEON',
    radius: 32,
    bodyH: 62,
    spot: [0.62, 0.57],
    move: 'G-Max Hydrosnipe',
    type: 'water',
    power: 160,
    show: pbGxHydrosnipe,
  },
  corviknightM: {
    dex: '0823-0001',
    name: 'CORVIKNIGHT',
    radius: 40,
    bodyH: 56,
    spot: [0.07, 1.1],
    move: 'G-Max Wind Rage',
    type: 'flying',
    show: pbGxWindRage,
  },
  sandaconda: { dex: '0844-0001', radius: 38, bodyH: 58, spot: [0.25, 1.33], move: 'G-Max Sandblast', type: 'ground', show: pbGxSandblast },
  grimmsnarl: { dex: '0861-0001', radius: 36, bodyH: 62, spot: [0.12, 1.06], move: 'G-Max Snooze', type: 'dark', show: pbGxSnooze },
  copperajah: { dex: '0879-0001', radius: 44, bodyH: 60, spot: [0.1, 1.07], move: 'G-Max Steelsurge', type: 'steel', show: pbGxSteelsurge },
  duraludon: { dex: '0884-0001', radius: 38, bodyH: 62, spot: [0, 1.38], move: 'G-Max Depletion', type: 'dragon', show: pbGxDepletion },
  urshifu: {
    dex: '0892-0002',
    radius: 38,
    bodyH: 66,
    spot: [0.66, 0.56],
    move: 'G-Max One Blow',
    type: 'dark',
    pierces: true,
    show: pbGxOneBlow,
  },
  urshifurapidstrike: {
    dex: '0892-0003',
    base: '0892-0001',
    name: 'URSHIFU',
    radius: 38,
    bodyH: 66,
    spot: [0.66, 0.56],
    move: 'G-Max Rapid Flow',
    type: 'water',
    pierces: true,
    show: pbGxRapidFlow,
  },
};

/** The course of a G-Max Move, ticks: strength gathers, the light shoots up to the storm, and the last of it dies down. */
const PB_GX_TICKS = { gather: 46, launch: 26, calm: 34 };
/** Their shows are drawn so much larger than the engine's own effects of a user that size: a giant's blow, most often on somebody small. */
const PB_GX_BOLD = 1.4;
/** The storm's clouds, as the engine's own G-Max Moves have them. */
const PB_GX_STORM = ['#0e0208', '#2c0614', '#521024', '#8a2040', '#d8607e'];

const pbGxHash = (n, seed = 0) => pbLmNoise(n * 13.7 + seed * 101.3 + 0.5);
const pbGxClamp = (v) => Math.max(0, Math.min(1, v));

/** Where that Pokémon's strength gathers, on screen. */
function pbGxSpot(user, [ahead, up]) {
  return { x: user.x + (Math.cos(user.ang) >= 0 ? 1 : -1) * ahead * user.bodyH, y: user.y - user.z - up * user.bodyH };
}

/**
 * A G-Max Move from its first tick to its last. Its show gets `cast`:
 *   s            the scale to draw at, by the user's size
 *   add(visual)  as the battle's visual(), gone when the move is over
 *   wait(n, each) n ticks, each(tick, share of them gone) in every one
 *   part(frac)   a blow on the way; last(frac) the one that ends it
 * @param {object} kit the engine's functions it plays with (edits.js)
 */
function* pbGxCast(b, user, target, move, form, kit) {
  const size = kit.scaleOf(user),
    s = size * PB_GX_BOLD,
    at = () => pbGxSpot(user, form.spot),
    added = [],
    storm = kit.storm(b, user, target, { s: size, pt: at, C: PB_GX_STORM, bankW: 120, bankH: 30, bolts: false });
  let gather = null,
    held = null,
    hits = 0;
  const cast = {
    ...{ b, user, target, move, s, at, storm, kit, rng: b.vrng, form },
    add(visual) {
      const it = b.visual(visual);
      added.push(it);
      return it;
    },
    *wait(ticks, each) {
      for (let i = 0; i < ticks; i++) {
        each?.(i, ticks > 1 ? i / (ticks - 1) : 1);
        for (const f of [user, target]) [f.sx, f.sy] = [pbLmLerp(f.sx, 1, 0.12), pbLmLerp(f.sy, 1, 0.12)];
        b.dimT = Math.max(b.dimT || 0, 0.38);
        yield;
      }
    },
    part(frac, { fx = 'spark', sounds = [['tmvepic_sub', 0.55, 1.1]], squash = [1.14, 0.86] } = {}) {
      if (!kit.canHit(target)) return;
      const blow = { frac, kb: 0, hitstop: 7, shake: 0.7, punch: 0.12, fx, burst: false, impact: false, light: 0.35 };
      if (kit.partHit(b, user, target, move, { ...blow, sureHit: true, tflash: 1, merge: true, hitSfx: sounds })) hits++;
      [target.sx, target.sy] = squash;
    },
    last(frac, { fx = 'spark', C, sounds = [], ...more }) {
      if (!kit.canHit(target)) return;
      const glow = kit.rgbOf(C[3]);
      const blow = { frac, kb: 0, fx, heavy: true, C, s: size, fxScale: size, debris: C, burst: 130, ring: 130, sureHit: true, roll: 46 };
      const look = { shock: { arc: Math.PI * 2, n: 16 }, grade: glow, tint: glow };
      const hitSfx = [...sounds, ['tmvepic_impact_heavy', 0.85, 0.85]];
      if (kit.lastHit(b, user, target, move, { ...blow, ...look, hitSfx, ...more })) hits++;
    },
  };
  user.face(pbLmAngle(user, target));
  try {
    b.sfx('gmxb_dyna', 1, user.x, 0.95);
    gather = kit.gather(b, user, {
      ...{ pt: at, C: kit.red, s: size, dim: 0.36, squash: 0.92, n: 18, R0: 66, push: 1.3, coreScale: 0.85 },
      ...{ sfx: 'tmvepic_riser_l', rim: kit.rgbOf(kit.red[3]) },
    });
    for (let i = 0; i < PB_GX_TICKS.gather; i++) {
      const k = i / (PB_GX_TICKS.gather - 1);
      kit.pose(user, 'Charge', (i >> 3) % 2);
      gather.step(k);
      storm.sky = 0.75 * (1 - (1 - k) ** 3);
      if (i % 3 === 0) kit.embers(b, user.x, user.y, user.radius * 1.3, 2, 1.4);
      if (kit.canHit(target)) user.face(pbLmAngle(user, target));
      yield;
    }
    gather.end();
    gather = null;
    if (!kit.canHit(target)) return;
    held = kit.hold(b, target);
    storm.wide(200);
    yield* form.show(cast);
    kit.letGo(held);
    held = null;
    if (target.pbSmitten && kit.canHit(target)) {
      target.stagger = Math.max(target.stagger, PB_GX_LASTS.smitten);
      kit.say(b, target, `${target.name} FELL IN LOVE!`, '#ff9ac8');
      pbGxHearts(b, target, PB_GX_LASTS.smitten);
    }
    target.pbSmitten = false;
    storm.unwide();
    kit.settle(user);
    for (let i = 0; i < PB_GX_TICKS.calm; i++) {
      storm.sky = Math.max(0, storm.sky - 0.03);
      storm.bankA = Math.max(0, storm.bankA - 0.035);
      storm.col = Math.max(0, storm.col - 0.1);
      yield;
    }
    if (!hits) b.miss(target, move);
  } finally {
    gather?.release();
    gather?.end();
    kit.letGo(held);
    storm.end();
    storm.unwide();
    for (const it of added) it.dead = true;
    if (!user.fainted) kit.settle(user);
  }
  for (let i = 0; i < 8; i++) yield;
}

/** It lets its strength go: a light from the giant up into the sky, where the clouds draw together over the foe. each(tick, share): the
 *  show's own part of it. */
function* pbGxLaunch(cast, anim, C, each) {
  const { b, user, s, at, storm, kit } = cast,
    frames = user.sp.anims[anim]?.durations.length || 4;
  b.sfx('tmvepic_roar', 0.8, user.x, 0.75);
  b.punch(0.25);
  b.shakeAdd(0.8);
  kit.tintScreen(b, kit.rgbOf(C[3]), 0.25, 10);
  kit.release(b, user, { ang: -Math.PI / 2, at: at(), radial: true, C, s, lines: 12, len: 50, sfx: false, stretch: 1.08 });
  yield* cast.wait(PB_GX_TICKS.launch, (i, k) => {
    kit.pose(user, anim, Math.min(frames - 1, Math.floor(k * frames)));
    storm.sky = 0.8;
    storm.col = i < 16 ? Math.min(1, i / 3) : Math.max(0, 1 - (i - 16) / 8);
    storm.bank = 1 - (1 - k) ** 3;
    storm.bankA = Math.min(0.85, i / 10);
    each?.(i, k);
  });
  kit.pose(user, 'Idle', 0);
  user.play('Idle', { loop: true });
}

/** `many` spots round the target within `reach` of its edge, each landed on in its turn from tick `from` to tick `to`. */
function pbGxSpots({ target, rng }, many, { from, to, reach, size, fall }) {
  return Array.from({ length: many }, (_, n) => {
    const a = n * 2.39996 + rng.range(-0.3, 0.3), // the golden angle: they spread evenly in any order
      r = (target.radius * 0.35 + reach) * Math.sqrt((n + 0.6) / many) + target.radius * 0.35;
    return {
      ...{ n, x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.5 + 2, seed: rng.int(0, 999) },
      ...{ size: rng.range(...size), at: Math.round(pbLmLerp(from, to, n / Math.max(1, many - 1))), fall },
    };
  });
}

/**
 * Things that fall out of the storm, each to its spot, at the pace of step(). They stay where they land until the move is over, or fade
 * out over `ticks` more after leave(ticks).
 * @param {{ x: number, y: number, at: number, fall: number, size: number, from?: {x: number, y: number} }[]} things  at: the tick it
 *        lands; fall: how long it falls; from: the way it comes, px off its spot at the top (straight down)
 * @param {(ctx: object, x: number, y: number, thing: object, age: number, t: number, alpha: number) => void} draw  age: ticks since it
 *        landed, below 0 as it falls
 * @param {(thing: object) => void} [landed]
 */
function pbGxFall(cast, things, draw, landed) {
  const { b, storm } = cast,
    top = () => storm.bankPt().y;
  const rain = { clock: 0, fades: 0, left: 0, jolted: -99, gone: false };
  const alpha = () => (rain.fades ? rain.left / rain.fades : 1);
  const show = (visual) => b.visual({ owner: 'arena', ...visual, update: () => rain.gone });
  const ended = cast.add({ layer: 'none', update: () => false, draw() {} });
  // Its own clock once the move is over; one that is broken off (its user struck down) takes them along.
  b.visual({
    layer: 'none',
    owner: 'arena',
    draw() {},
    update() {
      if (rain.fades ? --rain.left <= 0 : ended.dead) rain.gone = true;
      return rain.gone;
    },
  });
  show({
    layer: 'ground',
    draw(ctx) {
      for (const it of things) {
        const u = pbGxClamp((rain.clock - it.at + it.fall) / it.fall);
        if (u <= 0) continue;
        ctx.fillStyle = `rgba(12,4,10,${0.34 * u * alpha()})`;
        ctx.beginPath();
        ctx.ellipse(it.x, it.y + 1, it.size * (0.5 + 0.7 * u), it.size * (0.2 + 0.26 * u), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  });
  // Over the storm's gloom where it falls and before the foe; behind the foe once it lies there.
  for (const it of [...things].sort((a, c) => a.y - c.y))
    for (const over of [false, true])
      show({
        ...{ layer: over ? 'top' : 'depth', y: () => it.y },
        draw(ctx, t) {
          const age = rain.clock - it.at,
            u = (age + it.fall) / it.fall;
          if (u <= 0 || (age < 0 || it.y >= cast.target.y) !== over) return;
          const left = Math.max(0, 1 - u ** 1.6), // it gathers speed
            hops = age > 0 && rain.clock - rain.jolted < 18,
            hop = hops ? Math.sin(((rain.clock - rain.jolted) / 18) * Math.PI) * (5 + 9 * pbGxHash(it.n || 0, 5)) : 0;
          draw(ctx, it.x + (it.from?.x || 0) * left, it.y - (it.y - top()) * left - hop, it, age, t, alpha());
        },
      });
  rain.step = () => {
    rain.clock++;
    for (const it of things) if (it.at === rain.clock) landed?.(it);
  };
  rain.jolt = () => (rain.jolted = rain.clock);
  rain.leave = (ticks) => (rain.fades = rain.left = ticks);
  return rain;
}

/** A heap of round puffs that reads as one cloud: every layer of all of them under the next. `ramp`: outline, shade, body, light, gleam. */
function pbGxPuffs(ctx, puffs, ramp, alpha, disc) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [layer, share, off] of [
    [0, 1.1, 0],
    [1, 1, 0],
    [2, 0.84, 0.12],
    [3, 0.52, 0.3],
    [4, 0.2, 0.46],
  ])
    for (const { x, y, r } of puffs) disc(ctx, x - r * off, y - r * off, r * share, ramp[layer]);
  ctx.restore();
}

/** Sparks thrown up and out from a spot on the ground. */
function pbGxSparks({ b, rng, s, kit }, x, y, many, C, { speed = 2.4, up = 2.6, shape = 'px', z = 2 } = {}) {
  const far = s / 1.7;
  for (let i = 0; i < many; i++) {
    const a = rng.range(0, Math.PI * 2),
      v = rng.range(0.4, 1) * speed * far;
    b.fx.add({
      ...{ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, vz: rng.range(0.4, 1) * up * far, grav: 0.13 * far, drag: 0.02 },
      ...{
        life: rng.int(16, 30),
        size: rng.range(1.4, 2.6) * s,
        size1: 0.4,
        stops: kit.stopsOf(C),
        shape,
        rot: a,
        stretch: 2.2,
        add: true,
      },
    });
  }
}

/** The engine's G-Max tables, with these forms: spec builder, moves, scene and the page's list read them. */
function pbAddGmaxForms({ forms, moves, names, dexes, moveNames }, kit) {
  for (const [species, form] of Object.entries(PB_GX_FORMS)) {
    const id = `${species}GMX`;
    forms[id] = { dex: form.dex, name: `G-MAX ${form.name || species.toUpperCase()}`, scale: 1, radius: form.radius, bodyH: form.bodyH };
    names[species] = id;
    dexes[species] = form.dex;
    moveNames[species] = form.move;
    moves[id] = {
      ...{
        name: form.move,
        type: form.type,
        cat: 'phys',
        power: 130,
        pbPower: form.power,
        gmaxMove: true,
        cooldown: 600,
        range: [40, 230],
      },
      *run(b, user, target) {
        yield* pbGxCast(b, user, target, this, form, kit);
      },
    };
    if (form.pierces) moves[id].run = pbGxPiercing(moves[id].run, kit.say);
  }
}
/** Urshifu's blow goes through a Guard or Protect, in the way of the engine's Phantom Force: what is up falls as it is struck. */
const pbGxPiercing = (run, say) =>
  function* (b, user, target) {
    const move = run.call(this, b, user, target),
      hit = b.hit;
    const pierce = function (by, on, ...rest) {
      if (by === user && (on.protecting || on.guarding)) {
        on.protecting = on.guarding = on.rkGuarding = false;
        say(b, on, 'IT BROKE THROUGH THE GUARD!', '#d8b0ff');
      }
      return hit.call(this, by, on, ...rest);
    };
    try {
      for (;;) {
        b.hit = pierce;
        const step = move.next();
        b.hit = hit;
        if (step.done) return;
        yield step.value;
      }
    } finally {
      b.hit = hit;
      move.return();
    }
  };
/** The moves that pass over what the foe's ability would do against them. */
const PB_GX_THROUGH = new Set(['G-Max Fireball', 'G-Max Drum Solo', 'G-Max Hydrosnipe']);
const pbGxIgnoresAbility = (f) => !!f.action && !!f.actionIsMove && PB_GX_THROUGH.has(f.lastMove?.name);

/** The base species' sprite id of these forms' (patch 13: a form's missing portraits are its base form's). */
const pbGxBase = (dex) => {
  const form = Object.values(PB_GX_FORMS).find((it) => it.dex === dex);
  return form ? form.base || dex.slice(0, 4) : null;
};

/** Tartness: for so long, ticks, its target does not leap out of an attack's way; Cuddle: so long it forgets to fight; Gravitas: so long
 *  nobody flies; Snooze: so long until it falls asleep, as after a Yawn; Depletion: the energy it draws off (ENERGY mode, patch 74). */
const PB_GX_LASTS = { slippery: 600, smitten: 100, gravity: 900, drowsy: 150, drained: 20 };

/**
 * What one of these moves does besides its damage, as in the games. The battle has no love and no gravity: one who is smitten stands
 * still for a moment, and under heavy gravity nobody takes to the air.
 * @param {Record<string, Function>} rules the engine's (edits.js)
 * @returns {boolean} whether the move is one of these
 */
function pbGxSideEffect(b, user, target, move, rules) {
  const up = !target.fainted && !target.hidden,
    ownSide = b.fighters.filter((f) => f && f.side === user.side && !f.fainted && !f.hidden);
  switch (move.name) {
    case 'G-Max Gold Rush':
    case 'G-Max Smite':
      if (up) rules.confuse(b, target);
      return true;
    case 'G-Max Cuddle':
      target.pbSmitten = up; // (pbGxCast: once it is let go)
      return true;
    case 'G-Max Malodor':
      if (up) rules.status(b, target, 'psn');
      return true;
    case 'G-Max Gravitas':
      rules.say(b, target, 'GRAVITY INTENSIFIED!', '#c8a0ff');
      for (const f of b.fighters.filter(Boolean)) {
        if (f.flying) f.setFlying(false);
        f.pbUpAt = Math.max(f.pbUpAt || 0, b.tick + PB_GX_LASTS.gravity);
      }
      return true;
    case 'G-Max Stonesurge':
      rules.layRocks(b, target);
      return true;
    case 'G-Max Tartness':
      if (!up) return true;
      b.changeStage(target, 'eva', -1);
      Object.assign(rules.seat(b, target) || {}, { dodgeReady: b.tick + PB_GX_LASTS.slippery });
      rules.say(b, target, `${target.name}'S EVASION FELL!`, '#c8f070');
      return true;
    case 'G-Max Sweetness':
      for (const f of ownSide) if (rules.cure(b, f)) rules.say(b, f, 'ITS STATUS WAS CURED!', '#ffe08a');
      return true;
    case 'G-Max Finale':
      for (const f of ownSide.filter(({ hp, maxHp }) => hp < maxHp)) {
        const had = f.hp;
        f.hpChip = f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp / 6));
        rules.say(b, f, `+${Math.round(f.hp - had)}`, '#7aff8a');
        b.sfx('heal', 0.9, f.x);
      }
      return true;
    case 'G-Max Volt Crash':
      if (up) rules.status(b, target, 'par');
      return true;
    case 'G-Max Foam Burst':
      if (up) rules.stage(b, target, 'spe', -2);
      return true;
    case 'G-Max Meltdown':
      if (!up) return true;
      target.rkTormentUntil = b.tick + rules.tormentTicks;
      rules.say(b, target, `${target.name} CAN'T USE THE SAME MOVE TWICE!`, '#c8d0dc');
      return true;
    case 'G-Max Wind Rage':
      pbGxSweep(b, user, target, rules);
      return true;
    case 'G-Max Sandblast':
      if (!up) return true;
      rules.trap(b, user, target, 'sand'); // (as Sand Tomb does, whose words it uses)
      b.texts.at(-1).str = `${target.name} IS CAUGHT IN A SANDSTORM!`;
      return true;
    case 'G-Max Snooze':
      if (up && !target.status && !target.yawnPending && b.rng.chance(0.5)) pbGxDrowsy(b, target, rules);
      return true;
    case 'G-Max Steelsurge':
      if (rules.layRocks(b, target, true)) rules.say(b, target, 'SHARP STEEL FLOATS IN THE AIR!', '#c8d8e0');
      return true;
    case 'G-Max Depletion': {
      const last = target.lastMove;
      if (!up || !last) return true;
      target.lastUsed[last.name] = b.tick; // (a move here has no PP: it is as if it had just been used once more)
      if (b.pbUsesEnergy) pbAddEnergy(b, target, -PB_GX_LASTS.drained);
      rules.say(b, target, `${last.name.toUpperCase()} WAS DRAINED!`, '#b8a8ff');
      return true;
    }
    default:
      return PB_GX_THROUGH.has(move.name) || /^G-Max (One Blow|Rapid Flow)$/.test(move.name);
  }
}

/** Corviknight's wind blows away what lies about on either side, the terrain, and the walls of light on the foe's side (Defog). */
function pbGxSweep(b, user, target, rules) {
  const walls = b.screens?.[target.side],
    terrains = (b.rkTerrains || []).filter(({ until }) => until > b.tick),
    hadWalls = !!walls && ['reflect', 'light', 'm8bVeil'].some((wall) => walls[wall] > b.tick);
  if (hadWalls) for (const wall of ['reflect', 'light', 'm8bVeil']) walls[wall] = Math.min(walls[wall] || 0, b.tick);
  for (const terrain of terrains) terrain.until = b.tick;
  if (rules.sweep(b) || hadWalls || terrains.length) rules.say(b, user, 'THE FIELD WAS SWEPT CLEAN!', '#d8e8f8');
}

/** It yawns, and falls asleep a little later, unless it is called back before. */
function pbGxDrowsy(b, target, rules) {
  const at = b.tick + PB_GX_LASTS.drowsy;
  target.yawnPending = true;
  rules.say(b, target, `${target.name} GREW DROWSY!`, '#c8b8ff');
  b.visual({
    layer: 'none',
    owner: 'arena',
    draw() {},
    update() {
      const isGone = target.fainted || target.hidden || !!target.status || !b.fighters.includes(target);
      if (!isGone && b.tick < at) return false;
      target.yawnPending = false;
      if (!isGone) rules.status(b, target, 'slp');
      return true;
    },
  });
}

/**
 * Stealth Rock on the target's side, as Drednaw's move leaves it: laid with the engine's own functions, unless it lies there already.
 * isSteel: Copperajah's, of steel, which hurts as an attack of that type does.
 * shortcut: a side has one or the other, the games allow both; give the steel a place of its own beside b.stealthRock when that matters.
 */
const pbGxLayRocks =
  (lay, inside) =>
  (b, target, isSteel = false) => {
    const { x, y } = b.teams?.[target.side]?.spawn || target,
      at = inside(b, pbLmLerp(b.W / 2, x, 0.8), pbLmLerp(b.H / 2, y, 0.8), 40),
      stones = Array.from({ length: 6 }, (_, i) => ({
        ...{
          q: (i / 6) * Math.PI * 2 + b.vrng.range(-0.25, 0.25),
          rr: b.vrng.range(0.78, 1.05),
          h: b.vrng.range(18, 36),
          r: b.vrng.range(4.8, 6.2),
        },
        ...{ rot: b.vrng.range(-0.8, 0.8) + (i % 2 ? Math.PI : 0), ph: b.vrng.range(0, Math.PI * 2), seed: b.vrng.int(0, 9999), dir: 1 },
      }));
    if (!lay(b, target.side, at.x, at.y, 52, 26, stones)) return false;
    b.stealthRock[target.side].pbSteel = isSteel;
    return true;
  };
