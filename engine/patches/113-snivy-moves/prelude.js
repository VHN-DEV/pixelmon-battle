// Engine patch 113-snivy-moves: Snivy's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/snivy-smash.png (tools/sprites/snivy-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/snivy-smash.js). It does everything with the leaf of its tail, and with two vines out of its shoulders.
//
// These are looks of its own (PB_SV_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. What Snivy does in the anime goes before the sheet. Energy Ball, Grass Knot, Grass Pledge, Iron
// Tail, Slam, Taunt, Attract and Protect, which it learns in the games, are in its pool (public/adventure/species.json) for the sheet's
// sake, and Leaf Tornado and Wrap are new.
//
//   its vines (vine-looks.js)
//     Vine Whip      two green vines grow out of its shoulders, curl over its head, and lash the target one after the other.
//     Wrap           (new) they reach the target from where it stands, coil round it and squeeze.
//     Leech Seed     the sheet's seed: it opens at the target's feet, and its vines grip it as balls of green light go back to Snivy.
//   its leaf (leaf-looks.js)
//     Leaf Blade     the leaf of its tail lights up yellow-green; it runs in, goes head over heels, and cuts with it.
//     Leaf Storm     it spins in a whirl of leaves; then a great whirl of wind and leaves shoots from its tail.
//     Leaf Tornado   (new) on its head, its tail whirling, it raises a whirlwind full of glowing leaves that runs over the target.
//     Energy Ball    the sheet's ball, gathered before its hand.
//     Grass Pledge   as Decidueye's (patch 58); light and leaves whirl up out of the ground round it and under the target.
//   its airs
//     Attract        as Lopunny's (patch 103).    Taunt    chin up, it struts, and smirks.    Protect    as Iron Valiant's (patch 98).
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).
//
// Others share two of these looks, in poses of their own sheets: Servine and Serperior Vine Whip and Leaf Storm, the lines of Bulbasaur
// (Mega Venusaur too), Chikorita, Bellsprout and Tangela Vine Whip. Where the vines leave each body is in PB_SV_VINES, the leaf of the tail
// in PB_SV_STORM_TAILS.

/** The sheet's effects. */
const PB_SV_FX = pbFxAtlas('snivy-smash');
const { visual: pbSvVisual, burst: pbSvBurst } = pbFxDrawnWith(PB_SV_FX);

/** Battle units an effect of its own is large for one of its usual size: Snivy is small, and what it does would not be seen. */
const pbSvSize = (user) => Math.max(user.scale, pbEffectScale(user.spec, {}));
/** How many times its pixels an effect is that has to cover fighter `f`, `px` pixels large on the sheet: from `least` to 2.6 times. */
const pbSvCovers = (user, f, px, least = 0.7) =>
  pbSvSize(user) * Math.min(2.6, Math.max(least, (Math.max(f.bodyH, f.radius * 2) * 1.2) / (px * pbSvSize(user))));
/** Whether it looks left (-1) or right (1). */
const pbSvSide = (f) => (Math.cos(f.ang) < 0 ? -1 : 1);
/** The leaf of its tail where no pose marks it: behind it. */
const pbSvTail = (f) => {
  const { x, y } = f.pt('center');
  return { x: x - pbSvSide(f) * 13 * f.scale, y: y + 2 * f.scale };
};

const PB_SV_GREEN = { edge: [22, 66, 30], dark: [84, 172, 66], light: [176, 226, 124] };
const PB_SV_DEEP = { edge: [14, 48, 34], dark: [50, 136, 78], light: [136, 212, 130] };
const PB_SV_TEAL = { edge: [20, 62, 54], dark: [71, 151, 119], light: [150, 232, 196] };
/**
 * Where the two vines of those with these looks leave the body, in px of its sprite: `toHead` of the way from its middle to its head, `back`
 * behind that and `up` from it, and `apart` on both sides of it, seen from the side and from the front. Their colours are the anime's;
 * without any they are those of its body. `throws`: the frames of its Shoot in which it throws back its head and then forward, for those
 * who else would do so only as the vines are on their way. `fine`: how many pixels of its picture, a finer one, make one of these.
 */
const PB_SV_VINES = {
  '0495': { up: 3, apart: [2, 2], colours: PB_SV_GREEN, shiny: PB_SV_TEAL }, // out of its shoulders
  '0496': { toHead: 0.5, back: 1, apart: [2, 4], colours: PB_SV_GREEN, shiny: PB_SV_TEAL }, // from under its collar
  '0497': { toHead: 0.55, back: 3, apart: [2.5, 6], colours: PB_SV_DEEP, shiny: PB_SV_TEAL },
  '0001': { back: 4, up: 4.5, apart: [4, 5.5], colours: PB_SV_DEEP }, // from both sides of the bulb
  '0002': { back: 2, up: 3, apart: [5, 7], colours: PB_SV_GREEN },
  '0003': { apart: [7, 9], colours: PB_SV_DEEP }, // from beneath the flower
  '0152': { toHead: 0.3, up: -1, apart: [2.5, 6], colours: PB_SV_GREEN }, // from the buds round its neck
  '0153': { toHead: 0.35, up: 3, apart: [2.5, 6], colours: PB_SV_GREEN, throws: [1, 2, 4] },
  '0154': { toHead: 0.4, up: 2, apart: [3, 8], colours: PB_SV_GREEN, throws: [1, 2, 4] }, // from beneath the flower
  '0154-0001': { up: -3, apart: [9, 9], colours: PB_SV_GREEN, throws: [1, 2, 4], fine: 2.8 }, // (Mega)
  '0069': { apart: [1, 3], colours: PB_SV_GREEN }, // from where its leaves grow
  '0070': { back: 2, up: 2, apart: [2.5, 6], colours: PB_SV_GREEN },
  '0071': { apart: [3, 6], colours: PB_SV_GREEN },
  '0071-0001': { up: -2, apart: [7.5, 7.5], colours: PB_SV_GREEN, fine: 2.1 }, // (Mega)
  '0114': { up: 5, apart: [5, 8] }, // two of those it is covered with
  '0465': { up: 11, apart: [6, 9] },
};
const pbSvVinesFrom = (f) => PB_SV_VINES[f.spec.dex] || PB_SV_VINES[f.spec.dex.slice(0, 4)];
/** Battle units a pixel of its vines is large. */
const pbSvVineScale = (f) => f.scale * (pbSvVinesFrom(f).fine || 1);
/** Which side its front vine is on; it stays there while it looks up or down, or the two would change places as it turns past that. */
const pbSvVineSide = (f) => (f.pbVineSide = !f.pbVineSide || Math.abs(Math.cos(f.ang)) > 0.25 ? pbSvSide(f) : f.pbVineSide);
/** Its vines, the outline first. */
const pbSvVineColours = (f) => {
  const { colours = pbBodyShades(f), shiny = colours } = pbSvVinesFrom(f);
  return { isThin: true, ...(f.rkShiny ? shiny : colours) };
};

/** Leaves of light carried round `at` and up, before what stands there or behind it (`isBehind`): `tall` high, `wide` out at the top, `long` each. */
function pbSvDrawLeaves(ctx, at, { tall, wide, long, count, on }, t, isBehind) {
  for (let n = 0; n < count; n++) {
    const up = (t * 0.012 * (0.8 + 0.4 * pbLmNoise(n + 0.1)) + pbLmNoise(n)) % 1, a = pbLmNoise(n + 0.5) * Math.PI * 2 + t * (0.2 + 0.08 * pbLmNoise(n + 0.3));
    if (Math.sin(a) < 0 !== isBehind) continue;
    const r = wide * (0.35 + 0.65 * up) * (0.85 + 0.35 * pbLmNoise(n + 0.8)), way = Math.atan2(0.3 * Math.cos(a), -Math.sin(a)) + 0.35 * Math.sin(t * 0.3 + n);
    pbMcDrawSliver(ctx, { x: at.x + Math.cos(a) * r, y: at.y - tall * up + Math.sin(a) * r * 0.3 }, way, long * (0.75 + 0.5 * pbLmNoise(n + 0.7)) * (0.85 + 0.2 * Math.sin(a)), PB_MC_LEAF, 4 * on * (1 - up));
  }
}

/** Such leaves flung out from `at`, on all sides or the way `way` points, `near` it at first: they slow down, turning over, and sink; `long`: how many times as long. */
function pbSvLeaves(b, at, count, size, { way = null, near = 0, far = 44, life = 32, long = 1 } = {}) {
  const seed = b.tick * 7;
  b.visual({
    layer: 'top',
    owner: 'arena',
    pbFlame: false,
    life,
    draw: (ctx, t, age) => {
      const u = age / life;
      for (let n = seed; n < seed + count; n++) {
        const a = way === null ? pbLmNoise(n) * Math.PI * 2 : way + (pbLmNoise(n) - 0.5) * 1.6, r = size * (0.35 + 0.65 * pbLmNoise(n + 0.3)) * pbLmLerp(near, far, pbLmEaseOut(u));
        const spot = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.7 + 16 * size * u * u };
        pbMcDrawSliver(ctx, spot, a + (pbLmNoise(n + 0.6) - 0.5) * 0.4 * age, size * long * (8 + 5 * pbLmNoise(n + 0.9)), PB_MC_LEAF, 3 * (1 - u));
      }
    },
  });
}

/** The poses new to a Pokémon without the sheet's (Servine has Leaf Tornado too). */
Object.assign(PB_MT_STAND_INS, { WhirlsTail: ['Rotate', 'Charge'], LeapsTurn: ['Shoot', 'Idle'], CrossesArms: ['Charge', 'Shoot'], TwirlsUp: ['Twirl', 'Rotate'], Pirouettes: ['Twirl', 'Rotate'] });
Object.assign(PB_MT_BLOWS, { CrossesArms: 5 });

/** Snivy's looks of moves, by the moves' names. */
const PB_SV_LOOKS = {
  'Vine Whip': pbSvVineWhip,
  'Leaf Blade': pbSvLeafBlade,
  'Leaf Storm': pbSvLeafStorm,
  'Energy Ball': pbSvEnergyBall,
  'Grass Pledge': pbSvGrassPledge,
  Attract: pbLpAttract,
  Taunt: pbSvTaunt,
  Protect: (b, user, target, move, helpers) => pbIvProtect(b, user, target, move, helpers, 'GuardCoil'),
};
PB_OWN_LOOKS['0495'] = PB_SV_LOOKS;
// Its evolutions share two of them, and the others whom the anime shows lashing with two such vines the first.
PB_OWN_LOOKS['0496'] = PB_OWN_LOOKS['0497'] = { 'Vine Whip': pbSvVineWhip, 'Leaf Storm': pbSvLeafStorm };
for (const dex of ['0001', '0002', '0003', '0003m3', '0152', '0153', '0154', '0069', '0070', '0071', '0114', '0465']) PB_OWN_LOOKS[dex] = { 'Vine Whip': pbSvVineWhip };
