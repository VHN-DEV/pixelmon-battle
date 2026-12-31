// Engine patch 118-own-strength: Strength, Superpower, Focus Energy, Headbutt, High Horsepower, Fake Out, Sandstorm, Sludge Wave and Lick without what belongs
// to the Pokémon the engine drew them for. Some 150 Pokémon had Poliwrath's swirl on the belly, 180 dropped the leaves of Bayleef's head,
// 70 looked through Inteleon's sight, 70 made Regice's ice grow out of the ground, 50 tore up Rillaboom's grass, 95 clapped with Ludicolo's
// green hands, 420 sank into the ground for Dugtrio's three heads to raise a sandstorm and 50 melted into Gengar's shadow to lick. Those keep theirs, their families too; everybody
// else stands in light, its edge shining, as in the anime:
//   Strength         pale (Machoke's in EP592).
//   Superpower       red, instead of tongues of flame (Bewear's in EP1057, Timburr's in EP694), and it is stone that breaks out of the ground.
//   Focus Energy     blue and white (Marowak's in EP075, Cranidos's in EP484).
//   High Horsepower  orange, Rillaboom too (Mudsdale's in EP1047, Rillaboom's in EP1211), and the ground it breaks is earth.
//   Headbutt         nothing at all: just its head.
//   Fake Out         hands of pale light, and no shining edge.
//   Dynamic Punch    their own fist in its ball of light: 260 Pokémon struck with Golurk's blue one.
//   Rain Dance       drops of water, not Goodra's violet slime (its Dragon Pulse, Bide and Horn Throw too): 830 Pokémon have it.
//   Sandstorm        no light: the sand whirls up round them as they stand (sandstorm.js; Boldore's in EP745, Copperajah's in EP1291).
//   Sludge Wave      no gems on the head: only Tentacruel and Tentacool have them (21 others use it).
//   Lick             only Ghost types glide over as a shadow; the others run up to the foe on their feet, and can be struck on the way.
// The rules and the times are the engine's, and the poses but in Sandstorm and Lick: only what it draws is another (edits.js). In 2.5D these moves
// have effects of the view's own, with nothing borrowed in them; Sandstorm looks there as it does in 2D.

/** Whether fighter `f` is of the family that has it: the belly's swirl, the ice, the sniper's sight, the leaf on its head, the grass, the hands. */
const pbOsIsOf = (f, ...family) => family.some((dex) => pbFpIs(f, dex));
const pbOsHasSwirl = (f) => pbOsIsOf(f, '0060', '0061', '0062', '0186');
const pbOsHasIce = (f) => pbOsIsOf(f, '0378');
const pbOsHasSight = (f) => pbOsIsOf(f, '0818');
const pbOsHasLeaf = (f) => pbOsIsOf(f, '0152', '0153', '0154');
const pbOsHasGrass = (f) => pbOsIsOf(f, '0810', '0811', '0812');
const pbOsHasGems = (f) => pbOsIsOf(f, '0072', '0073');
const pbOsHasGreenHands = (f) => pbOsIsOf(f, '0270', '0271', '0272');
/** (Those of Alola have hair on their heads, which the engine's picture has not.) */
const pbOsIsMole = (f) => ['0050', '0051'].includes(f.spec?.dex);
const pbOsIsGhostly = (f) => f.spec.types.includes('ghost');
const pbOsHasStoneFist = (f) => pbOsIsOf(f, '0622', '0623');
const pbOsHasSlime = (f) => pbOsIsOf(f, '0704', '0705', '0706');

/** The lights: rim: the colour of its edge; glow: what streams up behind it, coolest first (none: nothing does), `lick` times as far as aside. */
const PB_OS_LIGHTS = {
  pale: { rim: [255, 238, 206] },
  red: { rim: [255, 92, 60], lick: 1.6, glow: [[[150, 20, 14], 0.3], [[214, 44, 24], 0.5], [[255, 92, 44], 0.62], [[255, 150, 84], 0.7], [[255, 206, 150], 0.8], [[255, 244, 226], 0.85]] },
  blue: { rim: [186, 228, 255], lick: 1.05, glow: PB_MH_BLUE_LIGHT },
  orange: { rim: [255, 158, 58], lick: 1.6, glow: [[[176, 70, 12], 0.3], [[232, 110, 22], 0.45], [[255, 150, 46], 0.58], [[255, 190, 92], 0.68], [[255, 224, 156], 0.78], [[255, 248, 228], 0.85]] },
}; // prettier-ignore

/** Stone and earth, in place of the ice and the grass: the engine's crystal and its clods in these colours, from the outline to the light. */
const PB_OS_STONE = ['#14100c', '#463e36', '#6e6458', '#988c7a', '#c6bba4'];
const PB_OS_EARTH = { ink: '#160e08', lo: '#3a2814', mid: '#6b4a2a', top: '#8a6238', hi: '#b48a56' };
/** The hands that clap in Fake Out, in place of Ludicolo's green ones: of pale light, from the outline to the shine. */
const PB_OS_HANDS = ['#5c5470', '#b8b0cc', '#e4deee', '#ffffff', '#ffffff'];
const PB_OS_DROPS = [[0, [240, 250, 255], 1], [0.6, [120, 190, 245], 1], [1, [50, 110, 190], 0]]; // prettier-ignore
const PB_OS_CLODS = { ink: '#160e08', dark: '#3c2a16', mid: '#5e4426', lit: '#80603a', hi: '#b08a58', rim: 'rgba(230,200,150,0.45)' };

/** A slab of stone that has broken out of the ground at (x, y), as the engine's crystal: `angle`: the way it leans, `out`: how far it is up (0..1). */
function pbOsSlab(ctx, x, y, angle, long, wide, out, alpha, [ink, dark, mid, lit, light]) {
  if (out <= 0.02 || alpha <= 0.02) return;
  const high = long * out * 0.85, w = wide * 1.7; // prettier-ignore
  const fill = (colour, ...corners) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (const [up, aside] of corners) ctx.lineTo(up * high, aside * w);
    ctx.fill();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  fill(ink, [-0.06, -1.16], [0.7, -1.14], [1.05, -0.52], [0.98, 0.06], [1.1, 0.42], [0.62, 1.14], [-0.06, 1.16]);
  fill(mid, [0, -1], [0.68, -0.98], [0.98, -0.46], [0.9, 0.04], [1.02, 0.4], [0.6, 0.98], [0, 1]);
  fill(lit, [0, -1], [0.68, -0.98], [0.98, -0.46], [0.6, -0.4], [0, -0.52]);
  fill(dark, [0, 0.36], [0.5, 0.3], [1.02, 0.4], [0.6, 0.98], [0, 1]);
  fill(light, [0.68, -0.98], [0.98, -0.46], [0.86, -0.42], [0.62, -0.78]);
  fill(ink, [0.86, 0.02], [0.44, -0.12], [0.3, 0.1], [0.4, -0.02]);
  ctx.restore();
}

/**
 * Fighter `user` stands in light until its move is over; then the light goes out.
 * @param {() => number} powerOf  how strong it is to be now (0..1)
 */
function pbOsShines(b, user, { rim, glow, lick }, powerOf) {
  const { action } = user;
  let power = 0;
  const visual = b.visual({
    layer: 'depth',
    y: () => user.y - 0.8,
    update: () => {
      const isOver = user.action !== action;
      power += Math.max(-0.08, Math.min(0.08, (isOver ? 0 : Math.min(1, powerOf())) - power));
      if (power > 0.35 && !user.hidden) pbMtRim(user, rim);
      if (isOver && power <= 0.02) visual.dead = true;
    },
    draw: (ctx, t) => {
      if (!glow || power <= 0.02 || user.hidden) return;
      const high = user.bodyH, wide = Math.max(user.radius * 1.15, high * 0.34); // prettier-ignore
      const heatAt = (dx, dy) => 1.5 * pbFireHeat(dx, dy > 0 ? Math.max(0, dy - high * 0.3) : Math.min(0, dy + high * 0.4), wide, PB_FIRE_UP, lick);
      const { x, y } = user.pt('center'); // (its sprite may leap by itself)
      pbDrawFire(ctx, x, y, heatAt, Math.max(high * 1.4, wide * 1.8), t, PB_FIRE_UP, 1.6 * user.scale, 1 - power, glow);
    },
  });
} // prettier-ignore

/** Lick's way to the foe on its own feet: it crouches, and is off as fast as the shadow glides. `dust`: the engine's puff of it. */
function* pbOsRunsUp(b, user, target, dust) {
  const CROUCH = 12, aim = { facing: pbLmAngle(user, target) }; // prettier-ignore
  user.play('Charge', { loop: true });
  for (let i = 0; i < CROUCH; i++) {
    aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
    user.sy = 1 - 0.14 * Math.sin((Math.PI * (i + 1)) / CROUCH);
    yield;
  }
  user.sy = 1;
  user.play('Walk', { loop: true, speed: 1.8 });
  b.threat(user, target, 'dash');
  yield* pbLmChargeAt(b, user, target, aim, { speed: 5.2, ticks: 60, onStep: (i) => i % 5 === 0 && dust(b, user.x, user.y + 1, 1, 0.8) });
}
