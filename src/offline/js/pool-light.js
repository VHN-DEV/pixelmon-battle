// The light of a Poké Ball that opens over the water arena's pool: it falls straight down into the water, spreads there, and the water
// glows with it, where the Pokémon takes shape (pool-entry.js, pool-leap.js). White with blue edges, as that of the engine's send-outs (patch 37).

/** The light: how long it takes to reach the water, ticks, and to go out again; how wide it is at the ball and at the water, px; its strokes, widest first. */
const BEAM = { down: 6, lasts: 16, out: 10, atBall: 2.5, atWater: 9, strokes: [[2.6, 'rgba(64, 176, 255, 0.25)'], [1.5, 'rgba(92, 192, 255, 0.45)'], [0.8, 'rgba(150, 226, 255, 0.8)'], [0.32, 'rgba(255, 255, 255, 0.95)']] };
/** The glow in the water: how fast it spreads, ticks; and how long it takes to go out. */
const GLOW = { spreads: 14, out: 16, inner: 'rgba(255, 255, 255, 0.9)', middle: 'rgba(150, 226, 255, 0.65)', outer: 'rgba(64, 176, 255, 0)' };
/** Rings of light that run out over the water: one every so many ticks, how many, and how long each runs. */
const RINGS = { every: 6, count: 3, life: 20, reach: 1.7, colour: '214, 238, 255' };
/** The floor is seen at a slant: what lies on the water is this much shorter up and down. */
const SLANT = 0.62;

const clamp01 = value => Math.min(1, Math.max(0, value));

/**
 * The light of an open ball falls into the water under it.
 * @param {import('/offline/js/pool.js').PoolArena} pool
 * @param {{ x: number, y: number, z: number }} ball where it has opened
 * @param {number} reach how far the water glows round the place, px
 * @param {number} ticks how long
 */
export function ballLight(pool, { x, y, z }, reach, ticks) {
  const { b, splashes, sunk } = pool, bornAt = b.tick, top = y - z;
  splashes.visual({ layer: 'top', owner: 'arena', life: BEAM.lasts + BEAM.out, draw: (context, frame, age) => drawBeam(context, x, top, y, age) });
  sunk.add(context => { const age = b.tick - bornAt; drawGlow(context, x, y, reach, age, ticks); return age < ticks; });
  b.sfx('splash', 0.3, x, 1.6);
}

function drawBeam(context, x, top, foot, age) {
  const reach = clamp01((age + 1) / BEAM.down), fade = 1 - clamp01((age - BEAM.lasts) / BEAM.out), end = top + (foot - top) * reach, waver = Math.sin(age * 0.9) * 0.12 + 1;
  context.save();
  context.globalCompositeOperation = 'lighter';
  context.globalAlpha = fade;
  for (const [wide, colour] of BEAM.strokes) {
    const from = BEAM.atBall * wide * 0.5, to = (BEAM.atBall + (BEAM.atWater - BEAM.atBall) * reach) * wide * waver;
    context.beginPath();
    context.moveTo(x - from, top);
    context.lineTo(x + from, top);
    context.lineTo(x + to, end);
    context.ellipse(x, end, to, to * SLANT * 0.6, 0, 0, Math.PI);
    context.closePath();
    context.fillStyle = colour;
    context.fill();
  }
  context.restore();
}

function drawGlow(context, x, y, reach, age, ticks) {
  const spread = 1 - (1 - clamp01((age - BEAM.down + 2) / GLOW.spreads)) ** 2, fade = clamp01((ticks - age) / GLOW.out), radius = reach * spread;
  if (radius < 1 || fade <= 0) return;
  context.save();
  context.translate(x, y);
  context.scale(1, SLANT);
  const light = context.createRadialGradient(0, 0, 0, 0, 0, radius);
  light.addColorStop(0, GLOW.inner);
  light.addColorStop(0.4, GLOW.middle);
  light.addColorStop(1, GLOW.outer);
  context.globalAlpha = fade;
  context.fillStyle = light;
  context.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  context.lineWidth = 2;
  for (let i = 0; i < RINGS.count; i++) {
    const part = (age - BEAM.down - i * RINGS.every) / RINGS.life;
    if (part <= 0 || part >= 1) continue;
    context.strokeStyle = `rgba(${RINGS.colour}, ${0.9 * (1 - part)})`;
    context.beginPath();
    context.arc(0, 0, reach * RINGS.reach * part, 0, Math.PI * 2);
    context.stroke();
  }
  context.restore();
}
