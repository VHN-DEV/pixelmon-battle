// Engine patch 56-pikachu-moves: Pikachu's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/pikachu-smash.png (tools/sprites/pikachu-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/pikachu-smash.js). Its electricity is yellow round a white core as in the anime, not the sheet's cyan.
//
// None of its moves is new: each is a look of its own (PB_PK_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else the move stays as it was.
//
//   lightning from afar (bolt-looks.js)
//     Thunderbolt     it lights up, thrusts itself forward and one thick zigzag of a bolt runs from it to the target.
//     Thunder         it leaps, a bolt climbs from it into the clouds, and out of them the lightning strikes.
//     Discharge       bolts on all sides over the ground, ring after ring of lightning bursting off it.
//     Electro Ball    a gold ball of lightning grows on its tail; it somersaults and flings it.
//   running into the target (rush-looks.js)
//     Volt Tackle     a comet of lightning, that blows up on the target; it is hurt itself.
//     Wild Charge     the same without the comet's body: puffs of electricity are thrown out behind it.
//     Spark           it spins like a drill, a ring of lightning round it.
//     Skull Bash      its head drawn in; it shoots off, the air bowing before its skull.
//     Quick Attack    it is gone and there, stretched into a line on the way: a zigzag, or three blows from three sides.
//     Iron Tail       its tail gleams, and comes down like a steel blade as it somersaults.
//     Nuzzle          it rubs its sparking cheeks on the target, and hops back.
//     Thunder Punch   lightning gathers round its fist.
//
// Its other moves that need a body to do them (PB_PK_ACTS, acted-looks.js) are the engine's own playing, acted out in the sheet's poses.
// Pikachu Libre and those in caps look otherwise and have none of the poses: they play these looks in the engine's.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_PK_FX = pbFxAtlas('pikachu-smash');
const { visual: pbPkVisual, burst: pbPkBurst } = pbFxDrawnWith(PB_PK_FX);

/** Its electricity: a bolt, a thread of it, its light, its sparks, and so thick that it runs together (pbDrawFire's bands, the edge first). */
const PB_PK_BOLT = PB_MT_BOLTS.yellow;
const PB_PK_THREAD = ['#f6bc00', '#fffac0'];
const PB_PK_LIGHT = [255, 226, 96];
const PB_PK_STOPS = PB_MT_STOPS.bolt;
const PB_PK_PLASMA = [[[250, 190, 0], 0.5], [[255, 214, 30], 0.95], [[255, 234, 80], 1], [[255, 246, 150], 1], [[255, 253, 220], 1], [[255, 255, 255], 1]]; // prettier-ignore

/** What draws its electricity draws another's in these stead (Zeraora's: patch 95): its bolt, a thread of it, its light, its sparks, its
 *  outline as it flashes, what the engine shows where it strikes (a hit's `fx`), the flash as it breaks out; and the sheet's sparks round it as it gathers, and its ring out of what it strikes. */
const PB_PK_YELLOW = {
  bolt: PB_PK_BOLT,
  thread: PB_PK_THREAD,
  light: PB_PK_LIGHT,
  stops: PB_PK_STOPS,
  rim: [255, 244, 150],
  fx: 'elec',
  flash: [255, 250, 200],
  sparks: (b, at, k) => pbPkBurst(b, 'spark.small', at, { k: k * 1.2, ticks: 3 }),
  ring: (b, at, k) => pbPkBurst(b, 'ring.electric', at, { from: 1, k: k * 0.9, ticks: 4, grow: 0.5 }),
};

const PB_PK_VEIL = PB_PK_PLASMA.map((_, band) => [[255, 255, 215], 0.12 + 0.03 * band]);

/** Pikachu whose sheets have no poses of the Smash sheet (Pikachu Libre, those in caps) play these instead, as Mewtwo's do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  SparkThrust: ['Charge', 'Shoot'],
  ThunderCall: ['Charge', 'Shoot'],
  SparkBurst: ['Charge', 'Shoot'],
  Sprint: ['Walk'],
  QuickDash: ['QuickStrike', 'Attack'],
  IronFlip: ['Swing', 'Attack'],
  DrillSpin: ['Rotate', 'Attack'],
  SkullDrill: ['Attack'],
  CheekRub: ['Charge', 'Idle'],
  LeanToss: ['Strike', 'Attack'],
  TailFlip: ['Swing', 'Attack'],
});
Object.assign(PB_MT_BLOWS, { SparkThrust: 5, ThunderCall: 14, SparkBurst: 1, QuickDash: 6, IronFlip: 4, TailFlip: 4, SkullDrill: 10, LeanToss: 7 });
const pbPkHasPoses = (f) => !!f.sp?.anims?.SkullDrill;

/** Its bolt from `from` to `to`, a sharp zigzag that is another one every 3 ticks, forking at its corners. */
function pbPkDrawBolt(ctx, from, to, t, k, seed = 0, { bolt, thread } = PB_PK_YELLOW) {
  const long = pbLmDistance(from, to), way = pbLmAngle(from, to), legs = Math.max(2, Math.round(long / (15 * k)));
  let draw = Math.floor(t / 3) * 61 + seed * 977;
  const spot = (u, off) => ({ x: pbLmLerp(from.x, to.x, u) - Math.sin(way) * off, y: pbLmLerp(from.y, to.y, u) + Math.cos(way) * off });
  const points = [from];
  for (let i = 1, side = pbLmNoise(draw++) < 0.5 ? 1 : -1; i < legs; i++, side = -side) {
    const off = side * (4 + 8 * pbLmNoise(draw++)) * k;
    points.push(spot((i + 0.5 * (pbLmNoise(draw++) - 0.5)) / legs, off));
    if (pbLmNoise(draw++) > 0.45) continue;
    const { x, y } = points[i], a = way + side * (0.5 + 0.5 * pbLmNoise(draw++)), r = (10 + 12 * pbLmNoise(draw++)) * k;
    const knee = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
    pbMtDrawLightning(ctx, [{ x, y }, knee, { x: knee.x + Math.cos(a - side * 1.2) * r * 0.7, y: knee.y + Math.sin(a - side * 1.2) * r * 0.7 }], k * 0.8, true, thread);
  }
  pbMtDrawLightning(ctx, [...points, to], k, false, bolt);
}

/**
 * Threads of lightning leaping off a body on all sides, others every 3 ticks.
 * @param {{x: number, y: number}} at  its middle
 * @param {number} from  how far from there they start
 * @param {number} to  ... and how far they reach
 */
function pbPkDrawThreads(ctx, at, from, to, count, t, k, { thread } = PB_PK_YELLOW) {
  const draw = Math.floor(t / 3) * 13;
  for (let n = 0; n < count; n++) {
    const a = ((n + pbLmNoise(draw + n * 31)) / count) * Math.PI * 2, far = pbLmLerp(from, to, 0.5 + 0.5 * pbLmNoise(draw + n * 31 + 1));
    const point = (r) => ({ x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.8 });
    pbMtDrawBolt(ctx, point(from), point(far), t, k, n, true, thread);
  }
}

/** Fighter `f` charged, `power` (0..1) strong: alight, lightning crackling off it. */
function pbPkDrawCharge(ctx, f, t, power, glow, colours = PB_PK_YELLOW) {
  const at = pbTfMiddle(f);
  glow(ctx, at.x, at.y, f.bodyH * (0.7 + 0.6 * power), colours.light, 0.7 * power);
  pbPkDrawThreads(ctx, at, f.bodyH * 0.5, f.bodyH * (0.7 + 0.75 * power), 2 + Math.round(4 * power), t, f.scale * 0.8, colours);
}

/** A tick of it gathering its power, `power` (0..1) strong by now: sparks are drawn in, and its outline lights up in flashes. */
function pbPkGather(b, user, i, power, { sparks, rim, stops } = PB_PK_YELLOW) {
  if (i === 0) b.sfx('elec_charge', 0.8, user.x, 1.1);
  if (i % 12 === 8) {
    b.sfx('zap', 0.15 + 0.3 * power, user.x, 1.3);
    sparks(b, user.pt('head'), user.scale);
  }
  if (power > 0.3 && i % 6 < 3) pbMtRim(user, rim);
  pbLmInflow(b, pbTfMiddle(user), stops, { near: 16, far: 38 });
  b.dimT = Math.max(b.dimT || 0, 0.3 * power);
}

/** Lightning bursting out of the target it has struck: the sheet's ring of it, bolts, and sparks, `size` strong. */
function pbPkStrikes(b, target, size = 1, colours = PB_PK_YELLOW) {
  const LIFE = 20, k = Math.min(1.5, target.bodyH / 30), at = pbLmBody(target);
  colours.ring(b, at, k * size);
  pbPkVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age) => !target.hidden && pbPkDrawThreads(ctx, pbLmBody(target), target.bodyH * 0.2, target.bodyH * 1.1 * size * (1 - (0.6 * age) / LIFE), 6, t, k * 0.8, colours),
  });
  pbLmSparks(b, at, colours.stops, Math.round(16 * size));
  b.sfx('zap', 0.9, target.x);
}

/** Pikachu's looks of moves, by the moves' names. */
const PB_PK_LOOKS = {
  Thunderbolt: pbPkThunderbolt,
  Thunder: pbPkThunder,
  Discharge: pbPkDischarge,
  'Electro Ball': pbPkElectroBall,
  'Volt Tackle': pbPkVoltTackle,
  'Wild Charge': pbPkWildCharge,
  Spark: pbPkSpark,
  'Skull Bash': pbPkSkullBash,
  'Quick Attack': pbPkQuickAttack,
  'Iron Tail': pbPkIronTail,
  Nuzzle: pbPkNuzzle,
  'Thunder Punch': pbPkThunderPunch,
};
PB_OWN_LOOKS['0025'] = PB_PK_LOOKS;
