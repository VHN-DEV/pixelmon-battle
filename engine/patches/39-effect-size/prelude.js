// Engine patch 39-effect-size: an attack is as big as the Pokémon that uses it.
//
// The engine's moves are drawn, fly and strike in pixels meant for a Pokémon of 1.7 m: a Hyper Beam was as thick from Ribombee as from
// Wailord. Rather than change thousands of drawings, a move now runs in a space of its own, `k` times as coarse as the arena
// (pbEffectScale): while its code runs, everything it can measure is divided by k (pbInSpace), and all it makes is multiplied by k on
// its way out (pbTakeSpaces). So it plays exactly as its author made it, seen through a magnifying glass, and its drawing, its flight,
// its lunges and the area it strikes grow together.
//
//   in the move's space    the fighters, the arena's edges, the beams and the camera's boxes
//   on the way out         visuals, particles, lights, texts, marks on the ground, projectiles others watch (pbSpaceBall)
//   always in the arena    what happens to who is hit: damage, knockback, status and their texts
//
// A move of the usual size, a field-wide one (PB_FIELD_WIDE) and those drawn at
// their user's real size already (pbMarkOwnSizeMoves) run in the arena's own space, as before.
// Drawing takes no part in the battle: leaving a space puts back the very numbers it found, unless the move changed them.

/** How large an effect is by its user's drawn height: this power of it, between these. */
const PB_EFFECT_POWER = 1 / 2;
const PB_EFFECT_LEAST = 0.7;
const PB_EFFECT_MOST = 2.5;
/** Nearer than this to the usual size an effect keeps it, so that its pixels stay whole. */
const PB_EFFECT_SAME = 0.1;

/** How many arena pixels one pixel of the running code's space is: 1 but while a move of another size runs, updates or draws. */
let pbSpace = 1;

/**
 * How many times its usual size a Pokémon's move is.
 * @param {object} spec  its species entry
 * @param {object} move
 */
function pbEffectScale(spec, move) {
  if (!move || move.pbOwnSize || PB_FIELD_WIDE.has(move.name)) return 1;
  const k = pbBySize(spec, PB_EFFECT_POWER, move.pbNoSmaller ? 1 : PB_EFFECT_LEAST, PB_EFFECT_MOST);
  return Math.abs(k - 1) < PB_EFFECT_SAME ? 1 : k;
}

/** ... and that many times when used on `target`: more, if it is a shot that is not drawn as far as that one is (38-size-logic, PB_DRAWN_TO). */
function pbScaleFrom(f, target, move) {
  const k = pbEffectScale(f.spec, move);
  if (!move.pbDrawnTo || !target) return k;
  const far = Math.min(Math.hypot(target.x - f.x, target.y - f.y), move.range[1] + pbSpan(target));
  return Math.max(k, (far + PB_SHOT_SPARE) / move.pbDrawnTo);
}

/** Starts a move, in the space of its user's size (the engine's AI1). */
function pbRunMove(battle, f, move) {
  pbTakeSpaces(battle);
  const target = pbAimAt(battle, f, f.pbAim ?? f.opp, move), // (patch 78: aimed past the foe; patch 57: a wall may stand in the way)
    k = pbScaleFrom(f, target, move),
    aimed = pbAimedAt(move, f.opp),
    action = (
      k === 1 || !aimed.range
        ? aimed
        : pbWithRange(
            aimed,
            aimed.range.map((px) => px / k),
          )
    ).run(battle, f, target);
  action.pbSpace = k;
  return action;
}

/** One step of what a fighter is doing, in its space. */
const pbActInSpace = (f) => pbInSpace(f.b, f.action.pbSpace || 1, () => f.action.next());

/** How fast a fighter in the air falls: a jump in a move k times as large takes as long, so it falls k times as fast. */
function pbGravityOf(f) {
  if (f.action) f.pbFallScale = f.action.pbSpace || 1;
  else if (!(f.z > 0)) f.pbFallScale = 1;
  return 0.3 * (f.pbFallScale || 1);
}

/** What is a length on the things a move measures. */
const PB_SPACE_LENGTHS = {
  battle: ['W', 'H'],
  bounds: ['minX', 'minY', 'maxX', 'maxY'],
  cam: ['x', 'y'],
  camWide: ['x', 'y', 'l', 't', 'b'],
  impact: ['x', 'y'],
  beam: ['x0', 'y0', 'len', 'maxLen', 'cut', 'block'],
  fighter: ['x', 'y', 'z', 'vz', 'kvx', 'kvy', 'mvx', 'mvy', 'radius', 'bodyH', 'scale', 'hoverTarget', 'sink', 'sinkLip'],
};

/** ... and on a fighter as a particle sees it: a body it may meet. */
const PB_BODY_LENGTHS = ['x', 'y', 'z', 'radius', 'bodyH'];

/** Every thing of the battle that has lengths, with their names: [thing, names][]; isGlance: only what a particle may meet. */
function pbSpaceThings(battle, isGlance) {
  const things = [];
  if (!isGlance) {
    things.push([battle, PB_SPACE_LENGTHS.battle]);
    for (const name of ['bounds', 'cam', 'camWide', 'impact']) if (battle[name]) things.push([battle[name], PB_SPACE_LENGTHS[name]]);
  }
  // (a beam that is over has left the battle's list, but its picture still fades: patch 85 holds it)
  for (const beam of new Set([...battle.beams, ...(battle.pbBeamTails?.keys() || [])])) things.push([beam, PB_SPACE_LENGTHS.beam]);
  // (drawing on Royale's island, those far off are null)
  for (const f of battle.fighters) if (f) things.push([f, isGlance ? PB_BODY_LENGTHS : PB_SPACE_LENGTHS.fighter]);
  return things;
}

/**
 * Runs code in a space `k` times as coarse as the arena, whichever it is called from.
 * @template T
 * @param {object} battle
 * @param {number} k
 * @param {() => T} run
 * @param {boolean} [isGlance]  it only looks where the beams and bodies are, and makes nothing: each particle of a stream of fire asks
 *   that every tick
 * @returns {T}
 */
function pbInSpace(battle, k, run, isGlance) {
  if (k === pbSpace) return run();
  const from = pbSpace,
    by = from / k,
    cam = isGlance ? null : battle.cam,
    zoom = cam?.z,
    things = pbSpaceThings(battle, isGlance),
    before = [];
  for (const [thing, names] of things)
    for (const name of names) {
      const was = thing[name];
      before.push(was);
      if (typeof was === 'number') thing[name] = was * by;
    }
  if (cam) cam.z /= by;
  pbSpace = k;
  try {
    return run();
  } finally {
    pbSpace = from;
    let i = 0;
    for (const [thing, names] of things)
      for (const name of names) {
        const was = before[i++],
          now = thing[name];
        if (typeof now === 'number') thing[name] = now === was * by ? was : now / by;
      }
    // what is new was made in there: a beam, a wider view for the camera...
    if (!isGlance)
      for (const [thing, names] of pbSpaceThings(battle))
        if (!things.some(([known]) => known === thing)) for (const name of names) if (typeof thing[name] === 'number') thing[name] /= by;
    if (cam) cam.z = cam.z === zoom / by ? zoom : cam.z * by;
  }
}

// ---- what a move makes, on its way out ----

/** The battle's own functions a move calls with places and lengths in them, by the arguments that are; the rest happens in the arena. */
const PB_SPACE_CALLS = {
  text: [0, 1],
  addLight: [0, 1, 2],
  impactAt: [0, 1, 2],
  wet: [0, 1, 2],
  frost: [0, 1, 2],
  fireAt: [0, 1, 2],
  splashCrowd: [0, 1],
  hit: [],
  miss: [],
  freeze: [],
  chip: [],
  down: [],
  faint: [],
  changeStage: [],
  evadeDecoy: [],
};
/** The marks on the ground (the battle's decals), likewise. */
const PB_SPACE_MARKS = {
  crater: [0, 1, 2],
  crack: [0, 1, 2],
  scorch: [0, 1, 2],
  blob: [0, 1, 2],
  wet: [0, 1, 2],
  frost: [0, 1, 2],
  line: [0, 1, 2, 3],
  scrape: [0, 1, 2, 3],
  claw: [0, 1, 3],
  px: [0, 1],
};
const PB_CLAW_LENGTH = 18; // the engine's own, when none is given
/** What is a length on a particle. */
const PB_PARTICLE_LENGTHS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'grav', 'size', 'size1', 'turb', 'width'];

/** `args` with those numbered in `lengths` grown to the arena's. */
const pbArenaArgs = (args, lengths) => args.map((arg, i) => (typeof arg === 'number' && lengths.includes(i) ? arg * pbSpace : arg));

/** Runs code that only takes places (no fighter's), in the arena's lengths: no need to move the whole battle there. */
function pbInArenaLengths(run) {
  const k = pbSpace;
  pbSpace = 1;
  try {
    return run(k);
  } finally {
    pbSpace = k;
  }
}

const pbSpacedBattles = new WeakSet();
/**
 * Has a battle's functions take what a move gives them in the lengths of its space. Once for a battle, at its first move, when the page
 * has put its own over the engine's: the engine wraps some for the length of a step (to count what a move landed and what it missed),
 * and a wrap has to hold in the space and in the arena alike.
 */
function pbTakeSpaces(battle) {
  if (pbSpacedBattles.has(battle)) return;
  pbSpacedBattles.add(battle);
  const { fx, decals } = battle;
  /** Puts `inSpace(own, args)` in the place of a function while a move's space is on. */
  const take = (owner, name, inSpace) => {
    const own = owner[name];
    owner[name] = (...args) => (pbSpace === 1 ? own.apply(owner, args) : inSpace((...given) => own.apply(owner, given), args));
  };
  for (const [name, lengths] of Object.entries(PB_SPACE_CALLS))
    take(battle, name, (own, args) => {
      const given = pbArenaArgs(args, lengths);
      return pbInSpace(battle, 1, () => own(...given));
    });
  take(battle, 'visual', (own, [effect]) => {
    pbSpaceVisual(battle, effect, pbSpace);
    return pbInSpace(battle, 1, () => own(effect));
  });
  take(battle, 'threat', (own, [owner, target, kind, ball, options]) =>
    own(owner, target, kind, pbSpaceBall(battle, ball, pbSpace), options),
  );
  take(fx, 'add', (own, [particle]) => pbInArenaLengths((k) => own(pbSpaceParticle(battle, particle, k))));
  for (const [name, lengths] of Object.entries(PB_SPACE_MARKS))
    take(decals, name, (own, args) => {
      if (name === 'claw') args[3] ??= PB_CLAW_LENGTH;
      const given = pbArenaArgs(args, lengths);
      return pbInArenaLengths(() => own(...given));
    });
}

/** A visual made in a space k times as coarse: it is updated there, and drawn there through a canvas k times as large. */
function pbSpaceVisual(battle, effect, k) {
  const made = { draw: effect.draw, update: effect.update },
    enter = {
      draw:
        (draw) =>
        (ctx, ...rest) => {
          if (pbSpace === k) return draw.call(effect, ctx, ...rest); // (one the move has put round it)
          ctx.save();
          ctx.scale(k, k);
          try {
            return pbInSpace(battle, k, () => draw.call(effect, ctx, ...rest));
          } finally {
            ctx.restore();
          }
        },
      update: (update) => (age) => pbInSpace(battle, k, () => update.call(effect, age)),
    };
  // A move may give its visual another drawing later on. One put round it from outside the move's space (Royale's island skips what is
  // out of view, a battle field draws on its solid floor only) is the arena's, and stays there.
  // (the engine tells some visuals by the text of their drawing)
  for (const name of ['draw', 'update']) {
    const wrap = (code) => code && Object.assign(enter[name](code), { toString: () => code.toString() });
    let inside = wrap(made[name]);
    Object.defineProperty(effect, name, {
      get: () => inside,
      set: (code) => (inside = pbSpace === 1 ? code : wrap(code)),
      configurable: true,
      enumerable: true,
    });
  }
  const { y } = effect;
  if (typeof y === 'function') effect.y = () => k * pbInSpace(battle, k, y);
  else if (typeof y === 'number') effect.y = y * k;
  return effect;
}

/** A particle made in a space k times as coarse, as the arena's: what it does when it lands or dies happens back there. */
function pbSpaceParticle(battle, particle, k) {
  const made = { ...particle };
  for (const name of PB_PARTICLE_LENGTHS) if (typeof made[name] === 'number') made[name] *= k;
  made.size ??= 2 * k; // (the engine's own)
  const { follow } = particle;
  if (follow)
    made.follow = {
      get dx() {
        return (follow.dx || 0) * k;
      },
      get dy() {
        return (follow.dy || 0) * k;
      },
    };
  const scaleBy = (p, by) => PB_PARTICLE_LENGTHS.forEach((name) => typeof p[name] === 'number' && (p[name] *= by));
  const { kill } = particle;
  if (kill) made.kill = (p) => pbInSpace(battle, k, () => kill({ x: p.x / k, y: p.y / k, z: p.z / k, vz: p.vz / k }), true);
  for (const name of ['onDie', 'onLand']) {
    const then = particle[name];
    if (!then) continue;
    made[name] = (p) => {
      scaleBy(p, 1 / k);
      try {
        return pbInSpace(battle, k, () => then(p));
      } finally {
        scaleBy(p, k);
      }
    };
  }
  return made;
}

/** What is a length on a move's projectile. */
const PB_BALL_LENGTHS = new Set(['x', 'y', 'z', 'r', 'sz', 'vx', 'vy', 'vz', 'trav', 'travelled', 'sp', 'speed', 'tx', 'ty']);
const pbBallsSeen = new WeakMap();
/** A projectile as those who watch it see it (who dodges it, another it meets: patch 10): in the lengths of the space they are in. */
function pbSpaceBall(battle, ball, k) {
  if (!ball || typeof ball !== 'object' || battle.beams.includes(ball) || battle.fighters.includes(ball)) return ball;
  let seen = pbBallsSeen.get(ball);
  if (!seen) {
    const isLength = (name, value) => typeof value === 'number' && PB_BALL_LENGTHS.has(name);
    seen = new Proxy(ball, {
      get: (_, name) => (isLength(name, ball[name]) ? (ball[name] * k) / pbSpace : ball[name]),
      set: (_, name, value) => ((ball[name] = isLength(name, value) ? (value * pbSpace) / k : value), true),
    });
    pbBallsSeen.set(ball, seen);
    pbBallsSeen.set(seen, seen);
  }
  return seen;
}

/** An afterimage a fighter leaves in a move's space, as the arena's. */
function pbTrailInArena(f) {
  if (pbSpace === 1) return;
  const image = f.trail.at(-1);
  for (const name of ['x', 'y', 'z', 'sx', 'sy']) image[name] *= pbSpace;
}
