// Engine patch 57-elements: the traps on the floor (the engine's Spikes, Toxic Spikes, Stealth Rock and Sticky Web).
//
// A wave (Surf) runs over the arena from one end to the other and washes away what it comes to, whichever side it lies on, as Defog
// blows it away on both. Each trap goes when the wave's front has reached it: one that is frozen on its way leaves those before it.
// Fire burns a web: silk lights more easily than wood, and the fire runs along its threads. The computer weighs what its wave would wash
// away. The rules are the same in every view; what the wave carries is drawn in the 2D view only (crates.js, PbCargo).

/** Heat that lights a web, for scale see PB_CRATE.lights: one lick of a flame does. */
const PB_WEB_LIGHTS = 10;
/** The fire runs so far along a web's threads each tick, battle units; what it has reached flames for so far behind its front, and glows for longer. */
const PB_WEB_FIRE = { runs: 1.5, flames: 8, glows: 22, tufts: 15, sizes: [1.6, 3.4] };
/** How the computer's liking for a wave changes with each trap on its own side, and on the other: as Defog's does, and never beyond these. */
const PB_WASH_TEMPTS = { own: 0.3, theirs: -0.2, least: 0.5, most: 2 };

const pbWebLists = (b) => [b._b20Web, b._b10dWeb].filter(Boolean); // (two species, two notes)

/**
 * The traps that lie there.
 * @param {object} b the engine's battle
 * @returns {{ name: string, side: number, x: number, y: number, up?: number, things: object[], take: () => void }[]} where each is, how
 * high it floats, what it is made of (each with its spot, and how it looks round 0, 0), and what to call once it is washed away
 */
function pbTrapsOn(b) {
  const traps = [],
    sides = Math.max(...[b.spikes, b.toxicSpikes, b.stealthRock].map((list) => list?.length || 0));
  for (let side = 0; side < sides; side++) {
    for (const spikes of b.spikes?.[side] || [])
      traps.push({
        name: 'SPIKES',
        side,
        x: spikes.x,
        y: spikes.y,
        things: XWs(spikes).map(({ x, y }) => ({ x, y, draw: (ctx) => JWs(ctx, 0, 0, 0) })),
        take: () => (b.spikes[side] = b.spikes[side].filter((other) => other !== spikes)),
      });
    for (const spike of b.toxicSpikes?.[side] || [])
      traps.push({
        name: 'TOXIC SPIKES',
        side,
        x: spike.x,
        y: spike.y,
        things: [{ x: spike.x, y: spike.y, draw: (ctx) => pbDrawToxicSpike(ctx, spike) }],
        take() {
          const left = b.toxicSpikes[side].filter((other) => other !== spike);
          b.toxicSpikes[side] = left.length ? left : null;
        },
      });
    traps.push(...pbRocksOn(b, side));
  }
  return traps;
}

/** Stealth Rock: its stones, or Tinkaton's, which draws its own (nm3Rocks). */
function pbRocksOn(b, side) {
  const rocks = b.stealthRock?.[side],
    small = b.nm3Rocks?.[side];
  if (!rocks || rocks.locked) return []; // (some battles keep them there for good)
  const things = rocks.stones.map((_, n) => {
    const { x, y, z, r, seed } = uN(rocks, n, b.frame);
    return { x, y, z, draw: (ctx) => f80(ctx, 0, 0, r, 0, 1, seed, IS, 0) };
  });
  for (let n = 0; n < (small?.n || 0); n++) {
    const angle = (n / small.n) * Math.PI * 2;
    things.push({
      x: small.x + Math.cos(angle) * 11,
      y: small.y + Math.sin(angle) * 5.5,
      z: 7,
      draw: (ctx) => lY1(ctx, 0, 0, 0, 5, 2.1, 1, n + 3),
    });
  }
  return [
    { name: 'STEALTH ROCK', side, x: rocks.cx, y: rocks.cy, up: Math.max(...things.map(({ z }) => z)), things, take: () => eN1(b, side) },
  ];
}

/** Each species' own: Glimmora's crystals, the round ones with thorns (s: their size), the engine's. */
function pbDrawToxicSpike(ctx, { gl, s, ph }) {
  if (gl) yM0(ctx, 0, 0, 0, 6 * s, 2 * s, gd0, 1, 0.7);
  else if (s) GL0(ctx, 0, 0, 2.9 * s, ph, 1, IZ);
  else QWs(ctx, 0, 0, 0, 0, ph, false);
}

/**
 * A wave has come to the traps in its way: they go up with it.
 * @param {PbCargo} cargo
 * @param {(spot: { x: number, y: number }, wide?: number) => number | null} acrossAt how far across the wave a spot is that its front is at
 */
function pbWashTraps(cargo, acrossAt) {
  const { b, S, told } = cargo;
  for (const { name, side, x, y, up = 0, things, take } of pbTrapsOn(b)) {
    if (acrossAt({ x, y }) == null || S.h * PB_CARGO.floats < up) continue;
    take();
    for (const thing of things) cargo.take(thing);
    pbTellWashed(b, told, name, side, x, y);
  }
  for (const webs of pbWebLists(b))
    for (const [side, web] of webs.entries()) {
      if (!web || acrossAt(web, web.R * web.sq) == null) continue;
      pbEndWeb(b, web, { cargo });
      for (let n = 0; n < 4; n++) {
        const angle = n * 1.6 + web.seed,
          tatter = { x: web.x + Math.cos(angle) * web.R * 0.5, y: web.y + Math.sin(angle) * web.R * web.sq * 0.5 };
        cargo.take({
          ...tatter,
          floats: 0.8,
          isTorn: true,
          draw: (ctx) => vQ0(ctx, 0, 0, web.R * (0.16 + 0.05 * n), 0.7, 1, 1, 0.9, 0, web.seed + n, SE, 0.7),
        });
      }
      pbTellWashed(b, told, 'STICKY WEB', side, web.x, web.y);
    }
}

/** Once for each kind on each side: ten spikes are one trap. */
function pbTellWashed(b, told, name, side, x, y) {
  if (told.has(name + side)) return;
  told.add(name + side);
  b.text(x, y - 26 - 14 * told.size, `THE ${name} WASHED AWAY!`, { kind: 'status', color: '#a8dcff', life: 80 });
  b.sfx(name === 'STICKY WEB' ? 'splash' : name === 'STEALTH ROCK' ? 'rock' : 'claw', 0.6, x, 1.3);
}

/** Fire reaches the webs round a spot (pbReachGround). */
function pbHeatWebs(b, x, y, radius, part) {
  for (const webs of pbWebLists(b))
    for (const web of webs) {
      if (!web) continue;
      const [dx, dy] = [x - web.x, (y - web.y) / web.sq],
        far = Math.hypot(dx, dy);
      if (far > web.R + radius) continue;
      web.heat = (web.heat || 0) + PB_HEAT * radius * part;
      if (web.heat < PB_WEB_LIGHTS * pbWeatherNow(b).lights) continue;
      const near = Math.min(1, (web.R * 0.8) / (far || 1)); // (it catches where the flame is, or at the rim next to it)
      pbEndWeb(b, web, { fire: { x: dx * near, y: dy * near } });
      b.sfx('flame_start', 0.6, web.x, 1.2);
      b.text(web.x, web.y - 40, 'THE STICKY WEB BURNED AWAY!', { kind: 'status', color: '#ffb070', life: 80 });
    }
}

/** A web holds nobody any more: a wave tears it off as it passes, or a fire that began at a spot (from the web's middle, seen from above) runs through it. */
function pbEndWeb(b, web, how) {
  for (const webs of pbWebLists(b)) if (webs.includes(web)) webs[webs.indexOf(web)] = null;
  web.dead = true; // (its threads on who stood in it go)
  web.pbEnds = { at: b.tick, ...how };
}

/** Every tick, in place of what a web does. Returns whether nothing is left of it. */
function pbTendDeadWeb(b, web) {
  const { at, fire, cargo } = web.pbEnds,
    { runs, flames, glows } = PB_WEB_FIRE;
  if (!fire) return cargo.isOver || b.W !== cargo.width; // (one that is frozen on its way holds what it has not come to)
  const front = (b.tick - at) * runs,
    alight = pbWebThreads(web).filter(({ out }) => out < front && out > front - flames);
  const pick = (k) => alight[Math.floor(pbCellHash(b.tick, web.seed, k) * alight.length)];
  if (alight.length) {
    if (b.tick % 2) pbCratePuff(b, pick(81), b.tick, PB_EMBER, 0);
    if (b.tick % 6 === 0) pbCratePuff(b, pick(82), b.tick, PB_SMOKE, 8);
    if (b.pbIs3DView) pbCratePuff(b, pick(83), b.tick, v0.fire, 0);
  }
  return front > 2 * web.R * 1.1 + glows;
}

/** Spots along the threads of a web, as the engine lays them (vQ0): x, y from its middle, and how far each is from where its fire began. */
function pbWebThreads(web) {
  if (web.pbThreads) return web.pbThreads;
  const { R, sq, seed, pbEnds } = web,
    spokes = 9,
    turns = 4.2,
    knots = Math.floor(turns * spokes),
    spots = [];
  const spoke = Array.from({ length: spokes }, (_, n) => ({
    angle: (G(seed, 1) + n / spokes) * Math.PI * 2 + (G(seed, n + 3) - 0.5) * 0.35,
    long: R * (0.82 + 0.25 * G(seed, n + 13)),
  }));
  const at = (n, out) => ({ x: Math.cos(spoke[n % spokes].angle) * out, y: Math.sin(spoke[n % spokes].angle) * out });
  const thread = (from, to) => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3);
    for (let n = 0; n < steps; n++) {
      const [x, y] = [from.x + ((to.x - from.x) * n) / steps, from.y + ((to.y - from.y) * n) / steps];
      spots.push({ x: web.x + x, y: web.y + y * sq, out: Math.hypot(x - pbEnds.fire.x, y - pbEnds.fire.y) });
    }
  };
  for (let n = 0; n < spokes; n++) thread({ x: 0, y: 0 }, at(n, spoke[n].long));
  for (let n = 0; n < knots; n++) {
    const [from, to] = [n, n + 1].map((k) => R * (0.12 + (0.8 * k) / (turns * spokes)));
    if (from <= spoke[n % spokes].long && to <= spoke[(n + 1) % spokes].long) thread(at(n, from), at(n + 1, to));
  }
  return (web.pbThreads = spots);
}

/** Draws what is left of a web; `draw` is the engine's own drawing of all of it. */
function pbDrawWeb(ctx, b, web, draw) {
  const { pbEnds } = web;
  if (!pbEnds) return draw();
  const { fire, cargo, at } = pbEnds,
    far = 3 * web.R;
  ctx.save();
  ctx.beginPath();
  if (fire) {
    // all but a ragged round of what has burnt
    const front = (b.tick - at) * PB_WEB_FIRE.runs;
    ctx.rect(web.x - far, web.y - far, 2 * far, 2 * far);
    for (let n = 0; n <= 40; n++) {
      const angle = (n * Math.PI) / 20,
        out = front * (0.92 + 0.12 * pbCellHash(n % 40, web.seed, 84));
      ctx[n ? 'lineTo' : 'moveTo'](web.x + fire.x + Math.cos(angle) * out, web.y + (fire.y + Math.sin(angle) * out) * web.sq);
    }
  } else {
    // what the wave's front has not come to
    const { pos, w } = cargo.wave.wave14;
    [pos(-far * 4, w.s), pos(far * 4, w.s), pos(far * 4, w.s + far * 4), pos(-far * 4, w.s + far * 4)].forEach(({ x, y }, n) =>
      ctx[n ? 'lineTo' : 'moveTo'](x, y),
    );
  }
  ctx.clip('evenodd');
  draw();
  ctx.restore();
  if (fire) pbDrawWebFire(ctx, b, web);
}

function pbDrawWebFire(ctx, b, web) {
  const { runs, flames, glows, tufts, sizes } = PB_WEB_FIRE,
    front = (b.tick - web.pbEnds.at) * runs,
    alight = [];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const spot of pbWebThreads(web)) {
    const behind = front - spot.out;
    if (behind < 0 || behind > glows) continue;
    if (behind < flames) alight.push(spot);
    const k = behind / glows;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = k < 0.3 ? '#ffd86a' : k < 0.6 ? '#f4702c' : '#5a2418';
    ctx.fillRect(Math.round(spot.x), Math.round(spot.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  if (!b.pbIs3DView && alight.length) {
    const every = Math.max(1, alight.length / tufts);
    alight.sort((one, other) => one.y - other.y);
    for (let n = 0; n < alight.length; n += every) {
      const { x, y, out } = alight[Math.floor(n)],
        r = sizes[0] + (sizes[1] - sizes[0]) * Math.sin((Math.PI * (front - out)) / flames);
      pbDrawFire(
        ctx,
        x,
        y - r,
        (dx, dy) => pbFireHeat(dx, dy, r, PB_FIRE_UP, 2.6),
        r * 2.6 + 2,
        b.tick + 7 * Math.round(out),
        PB_FIRE_UP,
        r * 0.4,
      );
    }
  }
  ctx.restore();
}

/** How many times as much the computer likes a wave for the traps it would wash away. */
function pbWashTempts({ b, side }, target, { name }) {
  if (name !== 'Surf' || !b.teams) return 1;
  const { own, theirs, least, most } = PB_WASH_TEMPTS;
  /** What lies there against a side, as Defog counts it: nothing if it has nobody left to send out. */
  const weighs = (which) => {
    const isLeft = b.teams
      .filter((team, n) => (team.side ?? n) === which)
      .flatMap((team) => team.mons)
      .filter((f) => f && !f.fainted);
    return isLeft.length > 1 ? yKe(b, which) + pbWebLists(b).filter((webs) => webs[which]).length : 0;
  };
  return Math.min(most, Math.max(least, 1 + own * weighs(side) + theirs * weighs(target.side)));
}
