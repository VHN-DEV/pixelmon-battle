// Engine patch 37-send-out-show: the battle's opening as the anime and the games stage it. After the VS opening (patch 20) the two
// sides send their Pokémon out one after the other, the foe's first, and the camera closes in on each, its name standing large below
// it. Then the camera pulls back over the field, 3, 2, 1 count down, and FIGHT! starts the battle.
// The page asks for it (b.pbSendOutShow, src/offline/js/main.js); without it the opening stays the engine's (both sides at once).
//
// Every send-out, in the show and in the middle of the battle, looks as in the anime: the trainer throws the ball, it opens in the air
// above the spot, on the trainer's side, its mouth to the Pokémon (poke-ball.js), rays shoot from it, white and blue energy (patch 08's
// pbPlasmaBody) runs out and swells into a ball at the spot; that bursts into shards and leaves the Pokémon as a shape of the same energy,
// which flares up and breaks into glints: there it stands in its colours, and the ball shuts and flies back to the trainer's hand.
// (Red is the energy that calls it back: patch 08.) Laid beside the anime's own: Greninja's (XY), Gengar's and Lucario's (Journeys), the
// ball's rays from Pokémon Origins. In the battle this is only looks: the engine's own ticks, after which the Pokémon may act, stay as they are.
//
// A page's field may choose the spot of each send-out, in the show or later: b.pbBeforeSendOut(team, mon) sets team.spawn for it; and how
// the Pokémon comes out there: mon.pbEntry(ball), a generator stepped each tick from the ball's opening on. It yields 'out' when the
// engine is to set the Pokémon on its spot, and ends when it has come out; the ball opens low over the spot then, and
// flies back meanwhile. mon.pbEntryView, a box of the arena ({ x0, y0, x1, y1 }), is what the camera shows as long as it is set; one left
// for the close-up goes when that ends.
// The 3D view reads the same state (b.pbSendOut, fighter.pbAppearLook) for its own close-up and shape of light (src/view3d).
//
// How: at tick 50 the engine gives each team a generator that sends its lead out (team.ctl, stepped by Jxe). pbSendOutBegin starts
// the show; pbSendOutHeld keeps a team's generator waiting until its side's turn; pbSendOutStep moves the show on. The fight's start
// (fightStart) waits for the count: it is set when the count begins, and the ranked time limit, counted from it, moves on as much.

/** The show's timings, in ticks (60 a second), and its order. */
const PB_SEND_OUT = {
  sidesInOrder: [1, 0], // the foe's side first, then the player's, as the games have it
  opens: 9, // the ball opening and its beam running out, before the shape of light shows
  appear: 34, // the shape of light growing, then its colours showing (PB_SEND_OUT_SHAPE)
  hold: 70, // the close-up with the name, once the Pokémon is out and its entry (abilities) is over
  out: 40, // the camera pulling back over the field
  count: 40, // each of 3, 2, 1
  nameIn: 10, // the name popping in
  nameOut: 12, // and fading at the end of the close-up
};
/** The light a Pokémon comes out of its ball in, white with blue edges, [r, g, b]: the glow round it, its body, its white-hot core. */
const PB_SEND_OUT_LIGHT = { glow: [64, 176, 255], body: [150, 226, 255], core: [255, 255, 255] };
/** The energy it comes out as (patch 08's PB_PLASMA). */
const PB_PLASMA_BLUE = { shades: [[255, 255, 255], [222, 248, 255], [160, 232, 255], [128, 180, 252]], rim: [255, 255, 255], glow: [40, 132, 255] }; // prettier-ignore
/**
 * The ball of energy, ticks from the Poké Ball's opening on: it swells; it bursts. size: beside the Pokémon's; what flies off: how
 * many bows and blades of it, and how long they are seen, ticks.
 */
const PB_SEND_OUT_SPHERE = { swells: [8, 15], bursts: 17, size: 1.1, bows: 6, blades: 10, fly: 15 };
/** The Pokémon's shape in that light, as shares of PB_SEND_OUT.appear: it has grown to its size; it flares up; the light has left it. */
const PB_SEND_OUT_SHAPE = { grown: 0.35, flares: 0.5, own: 0.9 };
/** The glints that fly off as the light breaks: how many, how long one lasts, ticks, and how far they fly and how big they are beside the Pokémon's size. */
const PB_SEND_OUT_GLINTS = { count: 18, life: 16, reach: 1.15, size: 0.12 };
/** The close-up: how much of the battle area's width the Pokémon takes at most, the room kept above it (under the HP plates, patch
 * 26's edge) and above the name, canvas px; and the closest the camera goes (canvas px for one px of the arena), so a small Pokémon
 * is not blown up into blocks. */
const PB_SEND_OUT_FILL = { w: 0.7, top: 20, aboveName: 64, zoom: 12 };
/** How far past the arena's edges the close-up may look, arena px: the engine paints 360 there, and nothing after. */
const PB_SEND_OUT_PAST_EDGE = { side: 340, top: 340, bottom: 340 };
/**
 * The energy on its way, ticks from the ball's opening on: its head leaves the ball and reaches the Pokémon, its tail leaves the ball and
 * follows; how thick it is beside the ball's radius; and how far it bends to the side, arena px.
 */
const PB_SEND_OUT_BEAM = { head: [3, 9], tail: [12, 17], thick: 0.42, bend: 3.5 };
/** The rays that shoot from the ball as it opens: how many, how long they last, ticks, and how long they are beside its radius. */
const PB_SEND_OUT_RAYS = { count: 9, life: 11, long: 5.5 };
/** The ball: its radius in the trainer's hand, and when it opens, by the Pokémon's height, within limits; arena px. */
const PB_SEND_OUT_BALL = { inHand: 2.6, perHeight: 0.18, least: 3.4, most: 7.5 };
/** Where the ball opens: so far from the Pokémon's side, and above its head, at most so far from its spot, arena px. */
const PB_SEND_OUT_OPENS_AT = { beside: 11, above: 13, mostOut: 58, mostUp: 190 };
/** The sparks that rise round the shape of light: how many, how long one takes, ticks, and how high they go beside the Pokémon's height. */
const PB_SEND_OUT_SPARKS = { count: 14, life: 22, rise: 0.7 };
/** Where the name stands, as a share of the battle area's height from its top. */
const PB_SEND_OUT_NAME_AT = 0.84;

/** The height a ball opens at over a Pokémon that comes out its own way (mon.pbEntry), arena px. */
const PB_SEND_OUT_LOW = 34;

/** The show is running and the battle has not begun: the sends of now belong to it. */
const pbSendOutOn = (b) => !!b.pbSendOut && b.phase === 'intro';
/**
 * Starts the show, once the engine has given each team its send-out (tick 50). Two sides only.
 * @param {object} b the battle
 */
function pbSendOutBegin(b) {
  const sides = [...new Set(b.teams.map((team) => team.side))];
  if (!b.pbSendOutShow || sides.length !== 2) return;
  b.pbSendOut = {
    order: PB_SEND_OUT.sidesInOrder.filter((side) => sides.includes(side)),
    turn: 0,
    stage: 'wait', // wait (the VS opening), send, hold (each side in turn), out, count, done
    at: b.tick,
    nameAt: null,
    beeps: 0,
    fightStart: b.fightStart, // the engine's, which the ranked time limit was counted from
    versusEnd: b.fightStart - 8, // the VS opening keeps its length (patch 20 ends it here)
  };
  b.fightStart = 1e9; // (set for real when the count begins)
}

/**
 * Whether a team's send-out waits: during the VS opening, and while the other side has its turn.
 * @param {object} b the battle
 * @param {object} team
 */
function pbSendOutHeld(b, team) {
  const show = b.pbSendOut;
  if (!show || !team.ctl) return false;
  return show.stage === 'wait' || ((show.stage === 'send' || show.stage === 'hold') && team.side !== show.order[show.turn]);
}

/** The Pokémon a side has out. */
const pbSendOutMons = (b, side) =>
  b.teams
    .filter((team) => team.side === side)
    .map((team) => b.fighters[team.fi ?? team.side])
    .filter((mon) => mon && !mon.hidden && !mon.fainted);

/**
 * Moves the show on, each tick, after the teams' send-outs have stepped.
 * @param {object} b the battle
 */
function pbSendOutStep(b) {
  const show = b.pbSendOut;
  if (!show || show.stage === 'done') return;
  const side = show.order[show.turn];
  const next = (stage) => ((show.stage = stage), (show.at = b.tick));
  if (show.stage === 'wait' && b.tick >= show.versusEnd - 4)
    next('send'); // (as the VS bands finish leaving)
  else if (show.stage === 'send') {
    const out = pbSendOutMons(b, side);
    if (show.nameAt == null && out.length) {
      show.nameAt = b.tick;
      for (const mon of out) mon.rkKey && b.sfx('cry_' + mon.rkKey, 0.9, mon.x); // (its cry, when there is one)
    }
    if (b.teams.every((team) => team.side !== side || !team.ctl)) next('hold');
  } else if (show.stage === 'hold' && b.tick - show.at >= PB_SEND_OUT.hold) {
    show.nameAt = null;
    for (const mon of pbSendOutMons(b, side)) mon.pbEntryView = null;
    next(++show.turn < show.order.length ? 'send' : 'out');
  } else if (show.stage === 'out' && b.tick - show.at >= PB_SEND_OUT.out) {
    next('count');
    const fightStart = b.tick + 3 * PB_SEND_OUT.count + 8; // (FIGHT! shows 8 ticks before it, as the engine has it)
    const later = fightStart - show.fightStart;
    b.fightStart = fightStart;
    if (b.rk) for (const key of ['limitFrame', 'sdFrame']) Number.isFinite(b.rk[key]) && (b.rk[key] += later);
  }
  if (show.stage === 'count') {
    const number = Math.floor((b.tick - show.at) / PB_SEND_OUT.count);
    if (number < 3 && show.beeps <= number) ((show.beeps = number + 1), b.sfx('eg53mc_sb_blip', 0.9));
    if (b.tick >= b.fightStart) show.stage = 'done';
  }
}

/**
 * Where a ball opens: above the Pokémon, on its trainer's side, as far off as the Pokémon is big, so the beam runs down to it at a
 * slant; right over the spot for one that comes out its own way.
 * @param {{ x: number }} from  where the trainer lets go of it
 * @param {{ x: number, y: number }} to  the spot the Pokémon comes out on
 * @param {object} mon  the Pokémon in it
 * @returns {{ x: number, y: number, z: number }}
 */
function pbSendOutOpensAt(from, to, mon) {
  if (mon.pbEntry) return { x: to.x, y: to.y, z: PB_SEND_OUT_LOW };
  const { beside, above, mostOut, mostUp } = PB_SEND_OUT_OPENS_AT;
  return {
    x: to.x + (from.x < to.x ? -1 : 1) * Math.min(mostOut, mon.radius + beside),
    y: to.y,
    z: Math.min(mostUp, mon.bodyH + above),
  };
}

/**
 * The thrown ball's way to where it opens: it spins and grows as it flies, and comes to rest with its mouth to the Pokémon.
 * @param {{ x: number, y: number, z: number, rot: number }} ball  moved
 * @param {{ x: number, y: number }} from  where the trainer let go of it
 * @param {{ x: number, y: number }} to  the spot the Pokémon comes out on
 * @param {number} k  0 to 1, how far along
 * @param {object} mon  the Pokémon in it
 */
function pbSendOutBallPath(ball, from, to, k, mon) {
  const opens = pbSendOutOpensAt(from, to, mon),
    { inHand, perHeight, least, most } = PB_SEND_OUT_BALL;
  const aim = Math.atan2(opens.z - mon.bodyH * 0.5, to.x - opens.x),
    spin = (1 - k) ** 1.5 * Math.PI * 4;
  ball.x = from.x + (opens.x - from.x) * k;
  ball.y = from.y + (opens.y - from.y) * k;
  ball.z = 14 + (opens.z - 14) * k + Math.sin(k * Math.PI) * 26;
  ball.isFlipped = to.x < opens.x;
  ball.rot = aim + (ball.isFlipped ? spin : -spin);
  ball.radius = inHand + (Math.min(most, Math.max(least, mon.bodyH * perHeight)) - inHand) * k;
}

/** The energy's way from the ball to the Pokémon as a line of points: it waves, and is still at both ends. */
function pbSendOutBeamPath(from, to, age) {
  const { head, tail, bend } = PB_SEND_OUT_BEAM,
    part = ([start, end]) => pbRecallClamp((age - start) / (end - start));
  const reach = part(head),
    gone = part(tail),
    dx = to.x - from.x,
    dy = to.y - from.y,
    length = Math.hypot(dx, dy) || 1,
    points = [];
  const steps = Math.ceil(length * (reach - gone));
  for (let i = 0; i <= steps; i++) {
    const k = gone + (reach - gone) * (steps ? i / steps : 1),
      side = Math.min(bend, length * 0.08) * Math.sin(Math.PI * k) * Math.sin(k * 8 - age * 0.6);
    points.push({ x: from.x + dx * k - (dy / length) * side, y: from.y + dy * k + (dx / length) * side });
  }
  return points;
}

/** How strong the light on a Pokémon coming out is, 0 to 1: it comes with the shape, and goes as the colours show. */
const pbSendOutLight = ([, light, size]) => light * Math.min(1, size * 2);

/** The glow of the shape of light, on the ground and round its body. */
function pbDrawSendOutGlow(ctx, mon) {
  const light = pbSendOutLight(mon.pbAppearLook),
    size = mon.pbAppearLook[2],
    reach = (Math.max(mon.radius * 2, mon.bodyH * 0.95) + 8) * (0.4 + 0.6 * size);
  pbRecallHalo(ctx, mon.x, mon.y - mon.z - mon.bodyH * 0.5 * size, reach, PB_SEND_OUT_LIGHT.glow, 1.2 * light);
  ctx.save();
  ctx.translate(mon.x, mon.y);
  ctx.scale(1, 0.42);
  pbRecallHalo(ctx, 0, 0, reach, PB_SEND_OUT_LIGHT.glow, 1.1 * light);
  ctx.restore();
}

/** Short upright sparks of the light, rising round the shape. */
function pbDrawSendOutSparks(ctx, mon, age) {
  const { count, life, rise } = PB_SEND_OUT_SPARKS,
    light = pbSendOutLight(mon.pbAppearLook),
    wide = Math.max(mon.radius * 1.5, mon.bodyH * 0.6),
    long = Math.max(1.4, mon.bodyH * 0.07);
  for (let i = 0; i < count; i++) {
    const at = age / life + i * 0.618,
      k = at % 1,
      place = (Math.floor(at) * 0.37 + i * 0.7548) % 1; // (another place each time it rises)
    const x = mon.x + (place * 2 - 1) * wide,
      y = mon.y - mon.z - mon.bodyH * (((i * 0.5698) % 1) * 0.6 + k * rise);
    ctx.fillStyle = pbRecallRgba(i % 2 ? PB_SEND_OUT_LIGHT.core : PB_SEND_OUT_LIGHT.body, 0.95 * light * Math.sin(Math.PI * k));
    ctx.fillRect(x - long * 0.15, y - long, long * 0.3, long);
  }
}

/** How far the energy that leaves the ball reaches round the Pokémon's middle, arena px. */
const pbSendOutReach = (mon) => PB_SEND_OUT_SPHERE.size * Math.max(mon.bodyH * 0.55, mon.radius * 1.2);

/** The energy out of the open ball's mouth, and the ball of it at the spot, until that has burst. */
function pbDrawSendOutEnergy(ctx, mon, mouth, radius, age) {
  const { swells, bursts } = PB_SEND_OUT_SPHERE,
    { head, tail, thick } = PB_SEND_OUT_BEAM,
    part = ([start, end]) => pbRecallClamp((age - start) / (end - start));
  const middle = { x: mon.x, y: mon.y - mon.z - mon.bodyH * 0.5 },
    reach = pbSendOutReach(mon) * pbRecallEaseOut(part(swells)),
    lumps = [{ ...middle, r: reach * 0.86 }];
  if (age <= head[0] || age >= bursts) return;
  for (let i = 0; i < 11; i++) {
    const turn = (i / 11) * Math.PI * 2 + age * 0.09; // (its edge boils)
    lumps.push({
      x: middle.x + Math.cos(turn) * reach * 0.72,
      y: middle.y + Math.sin(turn) * reach * 0.72,
      r: reach * (0.25 + 0.06 * Math.sin(i * 2.4 + age * 0.8)),
    });
  }
  if (age < tail[1])
    for (const [i, at] of pbSendOutBeamPath(mouth, middle, age).entries())
      lumps.push({ ...at, r: radius * thick * (1 + 0.3 * Math.sin(i * 0.25 - age * 1.3)) });
  pbPlasmaBody(ctx, lumps, PB_PLASMA_BLUE, age, mon.scale, pbPlasmaFine(mon));
}

/** The ball of energy bursts: a flash, and bows and blades of it fly off all round. since: ticks since it began. */
function pbDrawSendOutBurst(ctx, mon, since) {
  const { bows, blades, fly } = PB_SEND_OUT_SPHERE,
    reach = pbSendOutReach(mon),
    k = (since + 1) / (fly + 1),
    out = pbRecallEaseOut(k),
    piece = (draw) => {
      ctx.beginPath();
      draw();
      for (const [line, rgb, alpha] of [
        [5, PB_PLASMA_BLUE.glow, 0.3],
        [1.8, PB_PLASMA_BLUE.rim, 1],
      ]) {
        // prettier-ignore
        ctx.lineWidth = line * pbPlasmaFine(mon);
        ctx.strokeStyle = pbRecallRgba(rgb, alpha);
        ctx.stroke();
      }
      ctx.fillStyle = pbRecallRgba(PB_SEND_OUT_LIGHT.body, 1);
      ctx.fill();
    };
  if (since < 0 || k >= 1) return;
  ctx.save();
  ctx.translate(mon.x, mon.y - mon.z - mon.bodyH * 0.5);
  pbRecallHalo(ctx, 0, 0, reach * 1.5, PB_SEND_OUT_LIGHT.core, 1.6 * pbRecallClamp(1 - since / 6));
  ctx.globalAlpha = Math.min(1, 2 * (1 - k));
  for (let i = 0; i < bows; i++) {
    const far = reach * (0.95 + (0.25 + 0.2 * Math.sin(i * 4)) * out),
      from = i * 2.4 + 0.5 * out, // (the golden angle: all round, in no order; and they turn a little)
      wide = (0.9 + 0.35 * Math.sin(i * 3)) * (1 - 0.6 * k),
      to = from + wide;
    piece(() => {
      const inner = (far * (1 - 0.2 * (1 - k))) / Math.cos(wide / 2); // (pointed at both ends, thickest in the middle)
      ctx.arc(0, 0, far, from, to);
      ctx.quadraticCurveTo(
        Math.cos(from + wide / 2) * inner,
        Math.sin(from + wide / 2) * inner,
        Math.cos(from) * far,
        Math.sin(from) * far,
      );
    });
  }
  for (let i = 0; i < blades; i++) {
    const turn = ((i + 0.45 * Math.sin(i * 5)) / blades) * Math.PI * 2,
      near = reach * (0.9 + (0.65 + 0.35 * Math.sin(i * 3)) * out),
      long = reach * (0.75 + 0.35 * Math.sin(i * 7)) * (1 - 0.6 * k),
      wide = reach * 0.07 * (1 - 0.7 * k),
      at = (along, across) => [Math.cos(turn) * along - Math.sin(turn) * across, Math.sin(turn) * along + Math.cos(turn) * across];
    piece(() => {
      ctx.moveTo(...at(near, 0));
      for (const [along, across] of [[0.3, -wide], [1, 0], [0.3, wide]]) ctx.lineTo(...at(near + long * along, across)); // prettier-ignore
      ctx.closePath();
    });
  }
  ctx.restore();
}

/** Thin rays shoot from the ball's mouth as it opens. */
function pbDrawSendOutRays(ctx, { x, y }, radius, age) {
  const { count, life, long } = PB_SEND_OUT_RAYS,
    k = age / life;
  if (k >= 1) return;
  for (let i = 0; i < count; i++) {
    const turn = i * 2.4 + 0.5,
      end = radius * long * (0.55 + 0.45 * Math.sin(i * 3.7)) * Math.sin((Math.PI / 2) * Math.min(1, k * 2.5)),
      start = end * pbRecallClamp(k * 1.6 - 0.6),
      wide = radius * 0.16 * (1 - k);
    ctx.fillStyle = pbRecallRgba(i % 3 ? PB_SEND_OUT_LIGHT.core : PB_SEND_OUT_LIGHT.body, 1.5 * (1 - k));
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(turn) * start - Math.sin(turn) * wide, y + Math.sin(turn) * start + Math.cos(turn) * wide);
    ctx.lineTo(x + Math.cos(turn) * end, y + Math.sin(turn) * end);
    ctx.lineTo(x + Math.cos(turn) * start + Math.sin(turn) * wide, y + Math.sin(turn) * start - Math.cos(turn) * wide);
    ctx.fill();
  }
}

/** The light breaks: a flare over the shape, and glints, four-pointed stars, that fly off it. since: ticks since it began. */
function pbDrawSendOutFlare(ctx, mon, since) {
  const { count, life, reach, size } = PB_SEND_OUT_GLINTS,
    x = mon.x,
    y = mon.y - mon.z - mon.bodyH * 0.5,
    body = Math.max(mon.bodyH * 0.6, mon.radius),
    flare = Math.sin(Math.PI * pbRecallClamp((since + 4) / 12));
  pbRecallHalo(ctx, x, y, body * (1.3 + 0.05 * since), PB_SEND_OUT_LIGHT.core, 0.75 * flare);
  for (let i = 0; i < count; i++) {
    const k = (since - (i % 4) * 1.5) / life;
    if (k <= 0 || k >= 1) continue;
    const angle = i * 2.4, // (the golden angle: evenly round it, in no order)
      far = body * (0.45 + (reach - 0.3 * (i % 3) - 0.45) * pbRecallEaseOut(k)),
      point = Math.max(1, body * size * 2 * (i % 2 ? 0.7 : 1)) * Math.sin(Math.PI * Math.min(1, k * 1.3 + 0.1)),
      [atX, atY] = [x + Math.cos(angle) * far, y + Math.sin(angle) * far - body * 0.2 * k];
    if (point <= 0) continue;
    pbRecallHalo(ctx, atX, atY, point * 1.2, PB_SEND_OUT_LIGHT.glow, 1 - k);
    ctx.fillStyle = pbRecallRgba(PB_SEND_OUT_LIGHT.core, 1.4 * (1 - k));
    ctx.beginPath();
    for (let corner = 0; corner < 8; corner++) {
      const out = corner % 2 ? point * 0.18 : point,
        turn = (corner * Math.PI) / 4;
      ctx.lineTo(atX + Math.cos(turn) * out, atY + Math.sin(turn) * out);
    }
    ctx.fill();
  }
}

/**
 * The Pokémon comes out of the open ball: energy runs from the ball's mouth to the spot and bursts there, and leaves it as a shape of that
 * energy (pbSendOutLook), which breaks.
 * @param {object} b the battle
 * @param {object} mon  placed on its spot, just shown
 * @param {{ x: number, y: number, z: number, rot: number, radius: number }} ball  the open ball
 */
function pbSendOutAppear(b, mon, ball) {
  const life = PB_SEND_OUT.opens + PB_SEND_OUT.appear;
  mon.pbAppearT = life;
  mon.pbAppearLook = pbSendOutLook(mon); // (kept on it each tick: the 3D view draws it too, src/view3d/mons.js)
  const { radius } = ball,
    mouth = { x: ball.x + Math.cos(ball.rot) * radius * 0.2, y: ball.y - ball.z + Math.sin(ball.rot) * radius * 0.2 };
  b.visual({ layer: 'ground', owner: 'arena', life, draw: (ctx) => mon.pbAppearLook && !mon.hidden && pbDrawSendOutGlow(ctx, mon) });
  b.visual({
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, frame, age) => {
      const gone = PB_SEND_OUT_BEAM.tail[1];
      ctx.save();
      pbDrawSendOutRays(ctx, mouth, radius, age);
      // the light in the ball's mouth: a flash as it opens, then as long as the beam runs
      pbRecallHalo(ctx, mouth.x, mouth.y, radius * 2.2, PB_SEND_OUT_LIGHT.core, 1.3 * Math.sin(Math.PI * pbRecallClamp(age / 8)));
      pbRecallHalo(
        ctx,
        mouth.x,
        mouth.y,
        radius * 1.15,
        PB_SEND_OUT_LIGHT.core,
        1.3 * pbRecallClamp((gone - age) / 6) * pbRecallClamp(age / 6),
      );
      if (mon.hidden || mon.recallT > 0) return ctx.restore();
      pbDrawSendOutEnergy(ctx, mon, mouth, radius, age);
      pbDrawSendOutBurst(ctx, mon, age - PB_SEND_OUT_SPHERE.bursts);
      if (mon.pbAppearLook) pbDrawSendOutSparks(ctx, mon, age);
      const since = age - PB_SEND_OUT.opens - PB_SEND_OUT_SHAPE.flares * PB_SEND_OUT.appear;
      if (since > -4) pbDrawSendOutFlare(ctx, mon, since);
      ctx.restore();
    },
  });
}

/** Ticks the open ball stays where it opened, until the beam has left it, before it flies back. */
const PB_SEND_OUT_BALL_STAYS = PB_SEND_OUT_BEAM.tail[0] + 2;

/**
 * The ball, once the beam has done its work, shuts and flies back to the trainer's hand, as in the anime. As long as the Pokémon takes
 * to come out (PB_SEND_OUT.opens and appear).
 * @param {object} team  its trainer (team.tr) catches it
 * @param {{ x: number, y: number, z: number, rot: number, open: boolean, radius: number }} ball  moved
 */
function* pbSendOutBallBack(team, ball) {
  for (let t = 0; t < PB_SEND_OUT_BALL_STAYS; t++) yield;
  ball.open = false;
  const from = { ...ball },
    back = PB_SEND_OUT.opens + PB_SEND_OUT.appear - PB_SEND_OUT_BALL_STAYS;
  for (let t = 1; t <= back; t++) {
    const k = pbRecallSmooth(t / back),
      hand = { x: team.tr.x + (team.side ? -6 : 6), y: team.tr.y }; // (as the engine's throw starts: 14 above the feet)
    ball.x = from.x + (hand.x - from.x) * k;
    ball.y = from.y + (hand.y - from.y) * k;
    ball.z = from.z + (14 - from.z) * k + Math.sin(k * Math.PI) * 16;
    ball.rot += (from.isFlipped ? 0.5 : -0.5) * Math.sin((Math.PI * t) / back);
    ball.radius = from.radius + (PB_SEND_OUT_BALL.inHand - from.radius) * k;
    yield;
  }
}

/**
 * The ball opens, and from here on goes its own way (pbSendOutBallBack), whatever the engine does meanwhile; its picture goes with it.
 * @param {object} team
 * @param {object} ball  as pbSendOutBallBack
 * @param {{ update: () => void, dead: boolean }} shown  its picture (the engine's visual)
 */
function pbSendOutBallOpens(team, ball, shown) {
  const back = pbSendOutBallBack(team, ball);
  ball.open = true;
  shown.update = () => (pbPokeBallStep(ball), back.next().done);
}

/**
 * A Pokémon comes out its own way (mon.pbEntry) while its ball flies back: steps it each tick, and hands on what it yields.
 * @param {object} mon
 * @param {{ x: number, y: number, z: number, rot: number, open: boolean }} ball  the open ball
 * @param {{ dead: boolean }} shown  its picture, gone once it is back
 */
function* pbSendOutEntry(mon, ball, shown) {
  const entry = mon.pbEntry(ball);
  for (let step = entry.next(); !step.done || !shown.dead; step = step.done ? step : entry.next()) yield step.value;
}

/** The light on a Pokémon coming out, as the engine's tint [r, g, b] (the 3D view's too): energy, boiling in white and blue, over its shape (patch 08's pbPaint). */
function pbSendOutTint(mon) {
  const light = [...PB_SEND_OUT_LIGHT.body];
  light.pbGlow = [30, 118, 255]; // (deeper than the glow on the ground, so that its edge shows)
  light.pbPaint = (ctx, feet, strength, w, h) => {
    ctx.save();
    ctx.globalAlpha = strength;
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    pbPlasmaFill(ctx, PB_PLASMA_BLUE, PB_SEND_OUT.opens + PB_SEND_OUT.appear - mon.pbAppearT);
    ctx.restore();
  };
  return light;
}

/**
 * How a Pokémon coming out is drawn (the engine's tint, its strength and the size): nothing yet while the ball opens, then a shape of
 * light growing to its size, then, as the light breaks, its colours.
 * @param {object} mon  with pbAppearT, ticks left of it
 * @returns {[number[], number, number]}
 */
function pbSendOutLook(mon) {
  const done = Math.max(0, 1 - mon.pbAppearT / PB_SEND_OUT.appear);
  const { grown, flares, own } = PB_SEND_OUT_SHAPE,
    grow = Math.min(1, done / grown),
    light = 1 - pbRecallSmooth(pbRecallClamp((done - flares) / (own - flares)));
  const size = (1 - (1 - grow) ** 3) * (1 - PB_RECALL_LIT_SMALLER * light);
  return [pbSendOutTint(mon), 0.96 * light, Math.max(0.001, size)]; // (its outline stays a little darker)
}

/** Counts a Pokémon's coming out down, each tick. */
function pbSendOutLookStep(mon) {
  if (mon.pbAppearT > 0) mon.pbAppearLook = --mon.pbAppearT > 0 ? pbSendOutLook(mon) : null;
}

/**
 * The camera of the show: close on the side whose turn it is, its spot before its Pokémon is out. Leaves the camera to the engine
 * (false) at other times, and while a sequence of the engine's own holds it (a giant's entry).
 * @param {object} b the battle
 * @param {{ x: number, y: number, w: number, h: number, cx: number, cy: number }} area  the battle area on the canvas (the engine's ge())
 * @returns {boolean} whether it moved the camera
 */
function pbSendOutCamera(b, area) {
  const show = b.pbSendOut;
  if (!show || !(show.stage === 'send' || show.stage === 'hold') || b.over || b.camScript) return false;
  const side = show.order[show.turn],
    isEntering = show.stage === 'send' && b.teams.some((team) => team.side === side && team.mons[0].pbEntryView),
    boxes = [],
    shown = [];
  for (const team of b.teams) {
    if (team.side !== side || team.rkGhost) continue;
    const mon = b.fighters[team.fi ?? team.side];
    const out = mon && !mon.hidden,
      body = out ? mon : team.mons[0],
      at = out ? { x: mon.x, y: mon.y - Math.max(0, mon.z) } : team.spawn;
    if (!at || !body) continue;
    shown.push(body);
    if (body.pbEntryView) {
      boxes.push(body.pbEntryView);
      continue;
    }
    if (isEntering && out && !(mon.pbAppearT > 0)) continue; // (it is out: the camera is its partner's, who is still on its own way)
    const half = Math.max(body.radius || 12, (body.bodyH || 30) * 0.4);
    boxes.push({ x0: at.x - half, x1: at.x + half, y0: at.y - (body.bodyH || 30), y1: at.y + 4 });
    if (show.stage === 'send') {
      const ball = pbSendOutOpensAt(team.tr, at, body), // (the camera closes in further once it is back)
        room = PB_SEND_OUT_BALL.most * 1.6;
      boxes.push({ x0: ball.x - room, x1: ball.x + room, y0: ball.y - ball.z - room, y1: ball.y });
    }
  }
  if (!boxes.length) return false;
  const x0 = Math.min(...boxes.map((box) => box.x0)),
    x1 = Math.max(...boxes.map((box) => box.x1)),
    y0 = Math.min(...boxes.map((box) => box.y0)),
    y1 = Math.max(...boxes.map((box) => box.y1));
  // between the HP plates and the name
  const top = area.y + PB_CAMERA_EDGES.top + PB_SEND_OUT_FILL.top,
    bottom = area.y + area.h * PB_SEND_OUT_NAME_AT - PB_SEND_OUT_FILL.aboveName;
  const nearest = pbCameraNearest(F0, b, shown, PB_CAMERA_NEAREST.sendOut);
  const zoom = Math.min((area.w * PB_SEND_OUT_FILL.w) / (x1 - x0), (bottom - top) / (y1 - y0), PB_SEND_OUT_FILL.zoom, nearest);
  const [x, y] = pbCameraKeepIn(b, area, zoom, (x0 + x1) / 2, (y0 + y1) / 2 - ((top + bottom) / 2 - area.cy) / zoom, PB_SEND_OUT_PAST_EDGE);
  const cam = b.cam;
  cam.zoom = cam.zoom > 0 ? cam.zoom * Math.exp(Math.log(zoom / cam.zoom) * 0.1) : zoom;
  cam.x += (x - cam.x) * 0.12;
  cam.y += (y - cam.y) * 0.12;
  cam.z = cam.zoom;
  cam.ox = cam.oy = 0;
  cam.vzf = 1;
  cam.vdx = cam.vdy = 0;
  cam.trauma = Math.max(0, cam.trauma - 0.035);
  b.camSnap = false;
  return true;
}

/**
 * Draws the show over the arena: the name of the Pokémon in the close-up, and the count.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} b the battle
 * @param {{ landscape: boolean, hudH: number }} layout  the engine's layout (F0)
 * @param {{ x: number, y: number, w: number, h: number, cx: number, cy: number }} area  the battle area (ge())
 */
function pbDrawSendOutShow(ctx, b, layout, area) {
  const show = b.pbSendOut;
  if (!show) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (show.nameAt != null) {
    ctx.save();
    const text = pbSendOutMons(b, show.order[show.turn])
      .map((mon) => mon.name)
      .join(' & ');
    const age = b.tick - show.nameAt,
      left = show.stage === 'hold' ? PB_SEND_OUT.hold - (b.tick - show.at) : Infinity;
    const grow = pbEaseOutBack(Math.min(1, age / PB_SEND_OUT.nameIn));
    let px = layout.landscape ? 104 : 84;
    ctx.font = `${px}px Pixel`;
    const width = ctx.measureText(text).width;
    width > area.w * 0.9 && (ctx.font = `${(px = Math.floor((px * area.w * 0.9) / width))}px Pixel`);
    ctx.globalAlpha = Math.max(0, Math.min(1, age / PB_SEND_OUT.nameIn, left / PB_SEND_OUT.nameOut));
    ctx.translate(area.cx, area.y + area.h * PB_SEND_OUT_NAME_AT);
    ctx.scale(grow, grow);
    const depth = Math.round(px * 0.09);
    pbOutlinedText(ctx, text, 0, depth, '#ff9a2a', '#0b0d16', px * 0.22); // (an orange edge under the letters)
    pbOutlinedText(ctx, text, 0, 0, '#ffffff', '#0b0d16', px * 0.2);
    ctx.restore();
  }
  if (show.stage === 'count') {
    const age = b.tick - show.at,
      number = 3 - Math.floor(age / PB_SEND_OUT.count),
      t = age % PB_SEND_OUT.count;
    if (number >= 1) {
      const pop = 1 - (1 - Math.min(1, t / 8)) ** 3;
      ctx.globalAlpha = Math.min(1, (PB_SEND_OUT.count - t) / 8);
      ctx.translate(area.cx, layout.landscape ? area.cy - 30 : layout.hudH + 560);
      ctx.scale(1.8 - 0.8 * pop, 1.8 - 0.8 * pop);
      ctx.rotate(-0.05);
      ctx.font = '900 italic 220px Rubik';
      pbOutlinedText(ctx, String(number), 0, 0, '#ffd23f', '#140a04', 28);
    }
  }
  ctx.restore();
}
