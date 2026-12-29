// Engine patch 31-flight: what one species alone does in the air, on top of the way of its kind, where its Pokédex entries say so
// (docs/battle/ke-hoach-bay.md, 5). Baltoy and the Klinks need nothing here: their own sheets spin.
// How fast, how it looks and which way it goes, as in movement.js: no lower or higher while a shot is on its way to it.

/**
 * By National Pokédex number. path: in place of its kind's. height: px over the ground it makes for, from what its kind makes for.
 * sheds: what it leaves behind as it moves, once a tick. runsUp: ticks it runs before it can take off. isLow: too close to the ground
 * for somersaults. blownBy: the effect of the blows that scatter it, and its colours. pace: how many times as fast as on foot it flies, in
 * place of its kind's.
 */
var PB_TOUCHES = {
  17: { pace: 1.2 }, // Pidgeotto "slowly flies in a circular pattern"
  18: { pace: 1.75 }, // Pidgeot: Mach 2
  149: { pace: 1.75 }, // Dragonite: round the globe in 16 hours
  169: { pace: 1.5 }, // Crobat grew two more wings to fly faster
  227: { pace: 1.7 }, // Skarmory: 190 mph, for all its armour
  375: { pace: 1.35 }, // Metang: over 60 mph
  384: { pace: 1.6 }, // Rayquaza looks like a meteor
  589: { pace: 1.5, path: pbPathOnRound }, // Escavalier flies round its foe at high speed
  641: { pace: 1.6 }, // Tornadus: 200 mph
  663: { pace: 1.75 }, // Talonflame: 310 mph
  885: { pace: 1.4 }, // Dreepy: at high speeds over the ocean
  567: { runsUp: 32 }, // Archeops has to run to take off
  123: { height: pbHeightOfScyther },
  329: { path: pbPathInHops, height: pbHeightInHops }, // Vibrava's wings are not grown yet: short flights only
  279: { height: pbHeightOverWater }, // Pelipper skims the waves
  338: { sheds: pbShineAsItSpins }, // Solrock
  291: { pace: 1.5, path: pbPathOnRound, sheds: pbBlur, blur: [225, 220, 190] }, // Ninjask, too fast for the eye
  469: { path: pbPathOnRound }, // Yanmega, a dragonfly on the hunt
  785: { pace: 1.65, sheds: pbBlur, blur: [255, 225, 90] }, // Tapu Koko
  488: { sheds: pbVeilOff }, // Cresselia
  637: { sheds: pbScalesOff }, // Volcarona
  313: { path: pbPathInFigure, sheds: pbGlimmer, light: [215, 255, 120] }, // Volbeat, and Illumise that leads its dance
  314: { path: pbPathInFigure, sheds: pbGlimmer, light: [255, 170, 235] },
  92: {
    blownBy: 'wind',
    smoke: [
      [0, [190, 130, 225], 0.75],
      [0.6, [130, 80, 175], 0.45],
      [1, [80, 45, 120], 0],
    ],
  }, // Gastly is mostly gas
  955: { height: pbHeightOfFlittle, isLow: true },
  774: { path: pbPathOfMinior }, // Minior
  561: { path: pbPathOnRound }, // Sigilyph never leaves its round
};
/** The veil of light behind Cresselia. (Added to the light floor its colours would all be white: add: false, here and below.) */
const PB_VEIL = [
  [0, [255, 236, 140], 1],
  [0.45, [255, 130, 205], 0.85],
  [1, [125, 105, 240], 0],
];
/** Volcarona's burning scales. */
const PB_SCALES = [
  [0, [255, 225, 110], 1],
  [0.4, [255, 120, 30], 1],
  [1, [190, 35, 15], 0],
];

const pbTouchOf = (f) => PB_TOUCHES[parseInt(f.spec.dex, 10)];

// ---- height

/** Scyther seldom spreads its wings: close over the ground, up only as it rushes in. */
function pbHeightOfScyther(f, z) {
  return pbStrikesSoon(f, 16) ? z : 0.3 * pbCruiseHeight(f);
}
/** Flittle's toes are hardly 1 cm off the ground. */
function pbHeightOfFlittle(f) {
  return 3 + Math.sin(f.b.tick * 0.09 + pbPlaceOf(f) * 2);
}
/** pbIsOverWater: set by the page on its fields (src/offline/js/field.js). */
function pbHeightOverWater(f, z) {
  return f.pbIsOverWater ? 5 : z;
}
function pbHeightInHops(f, z) {
  return pbIsDownBetweenHops(f) ? 2 : z;
}
/** Whether it rests on the ground now, half a second of every two; not once its strike is due. */
const pbIsDownBetweenHops = (f) => !f.action && !pbStrikesSoon(f, 16) && (f.b.tick + pbPlaceOf(f) * 50) % 120 > 90;

// ---- paths

function pbPathInHops(f, foe, vx, vy, way) {
  return pbIsDownBetweenHops(f) ? [0, 0] : way.path(f, foe, vx, vy, way);
}

/** Round and round its foe on one course, always the same way about, nearer or farther as it wants; straight on only to strike. */
function pbPathOnRound(f, foe, vx, vy, way) {
  const wanted = Math.hypot(vx, vy);
  if (pbIsHasty(f, wanted)) return way.path(f, foe, vx, vy, way);
  const [toX, toY] = [Math.cos(Math.atan2(foe.y - f.y, foe.x - f.x)), Math.sin(Math.atan2(foe.y - f.y, foe.x - f.x))],
    nearer = wanted > 0.1 ? (0.7 * (vx * toX + vy * toY)) / wanted : 0,
    to = Math.atan2(toX + nearer * toY, -toY + nearer * toX);
  return pbSteerWings(f, pbHeadingOf(f), to, Math.max(wanted, 1.1 * pbWalks(f)), 0.06, 0.08);
}

/** Volbeat and Illumise fly in figures of eight, and two on the same side the same one, mirrored; not once a strike is due. */
function pbPathInFigure(f, foe, vx, vy, way) {
  const wanted = Math.hypot(vx, vy);
  if (pbIsHasty(f, wanted)) return way.path(f, foe, vx, vy, way);
  const { tick, fighters } = f.b,
    dancers = fighters.filter((one) => one?.side === f.side && !one.fainted && pbTouchOf(one)?.path === pbPathInFigure),
    side = dancers.indexOf(f) % 2 ? -1 : 1,
    size = 1.5 * pbWalks(f),
    [toX, toY] = [0.4 * vx + side * size * Math.cos(tick * 0.07), 0.4 * vy + 0.7 * size * Math.cos(tick * 0.14)],
    speed = Math.hypot(toX, toY);
  const share = pbNoFaster(f, speed, wanted) / (speed || 1);
  return [toX * share, toY * share];
}

/** Minior means to flee, and drops to the ground with a thud; then it rises again. air.drop: speed: px a tick; until: the tick it rises. */
function pbPathOfMinior(f, foe, vx, vy, way) {
  const { pbAir: air, b } = f,
    away = Math.hypot(foe.x - f.x, foe.y - f.y) || 1,
    flees = (vx * (foe.x - f.x) + vy * (foe.y - f.y)) / away < -0.7 * pbWalks(f),
    isAimedAt = foe.action && foe.actionIsMove;
  if (!air.drop && flees && !isAimedAt && !pbStrikesSoon(f, 60) && f.z > 8 && b.tick >= (air.dropsAt || 0)) {
    air.drop = { speed: 0, until: null };
    air.dropsAt = b.tick + 480;
  }
  return air.drop ? [0, 0] : way.path(f, foe, vx, vy, way);
}
function pbDropStep(f, air, ticks) {
  const { drop } = air,
    { b } = f;
  if (f.action || f.scripted || f.stagger > 0 || (drop.until !== null && b.tick >= drop.until)) {
    air.drop = null;
    return;
  }
  drop.speed += 0.35 * ticks;
  air.z = Math.max(0, drop.until === null ? f.z - drop.speed * ticks : 0);
  f.z = air.z; // (the engine would ease it down)
  if (air.z > 0 || drop.until !== null) return;
  drop.until = b.tick + 32;
  Object.assign(f, { sx: 1.18, sy: 0.84 });
  Q0(b, f.x, f.y, 7, 1.4);
  b.sfx('land', 0.6, f.x);
}

// ---- what it leaves behind

/** Once a tick, free to move. */
function pbShedStep(f, air) {
  const touch = pbTouchOf(f);
  if (!touch?.sheds || f.action || f.scripted || f.stagger > 0 || f.b.phase !== 'fight') return;
  const speed = Math.hypot(air.vx, air.vy);
  if (speed > 0.5) touch.sheds(f, speed, touch);
}
function pbBlur(f, speed, { blur }) {
  if (speed > 1.1 * pbWalks(f) && f.b.tick % 2 === 0) f.afterimage(blur, 10, { tintA: 0.45, alpha0: 0.4 });
}
function pbShineAsItSpins(f) {
  const { b, bodyH } = f;
  if (b.tick % 6) return;
  const [x, y] = [f.x, f.y - f.z - bodyH / 2];
  b.addLight(x, y, bodyH * 1.6, [255, 170, 60], 0.18, 9);
  b.fx.add({
    x,
    y,
    life: 14,
    size: bodyH * 0.45,
    size1: bodyH * 0.75,
    stops: [
      [0, [255, 190, 70], 0.3],
      [1, [255, 130, 30], 0],
    ],
    shape: 'soft',
    add: false,
  });
}
function pbVeilOff(f, speed) {
  const { b, bodyH, pbAir: air } = f,
    aside = bodyH * 0.3 * Math.sin(b.tick * 2.4),
    [x, y] = [-air.vx / speed, -air.vy / speed];
  b.fx.add({
    x: f.x + x * bodyH * 0.35 - y * aside,
    y: f.y - f.z - bodyH * 0.45 + y * bodyH * 0.2 + aside * 0.6,
    vy: 0.12,
    life: 46,
    size: 0.03 * bodyH + 0.9,
    size1: 0.8,
    stops: PB_VEIL,
    shape: b.tick % 4 ? 'px' : 'star',
    glow: 1.6,
    add: false,
  });
}
/** Burning scales off its wings, which sink and go out. */
function pbScalesOff(f, speed) {
  const { b, bodyH, pbAir: air } = f;
  if (b.tick % 2) return;
  const aside = bodyH * 0.75 * Math.sin(b.tick * 1.7);
  b.fx.add({
    x: f.x + aside,
    y: f.y - f.z - bodyH * 0.55,
    vx: aside * 0.012 - (0.5 * air.vx) / speed,
    vy: 0.4,
    life: 48,
    size: 0.045 * bodyH + 1,
    size1: 1,
    stops: PB_SCALES,
    shape: 'px',
    glow: 1.6,
    add: false,
  });
}
/** The light of its tail, which draws the figure it flies. */
function pbGlimmer(f, speed, { light }) {
  const { b, bodyH } = f;
  if (b.tick % 2) return;
  b.fx.add({
    x: f.x,
    y: f.y - f.z - bodyH * 0.3,
    life: 42,
    size: 1.6,
    size1: 0.5,
    stops: [
      [0, light, 0.9],
      [1, light, 0],
    ],
    shape: 'px',
    glow: 1.8,
    add: false,
  });
}

/** A gust scatters its gas: puffs of it blow off, and it is thin for a moment. @returns {number} times as hard as others it swings */
function pbBlownAbout(f, { fx, kbAng = 0 }) {
  const { blownBy, smoke } = pbTouchOf(f) || {};
  if (!blownBy || blownBy !== fx) return 1;
  for (let i = 0; i < 9; i++)
    f.b.fx.add({
      x: f.x + f.bodyH * 0.3 * Math.sin(i * 2.4),
      y: f.y - f.z - f.bodyH * (0.5 + 0.3 * Math.cos(i * 2.4)),
      vx: Math.cos(kbAng) * (1 + 0.25 * i),
      vy: Math.sin(kbAng) * (1 + 0.25 * i) - 0.15,
      drag: 0.05,
      life: 34,
      size: 0.2 * f.bodyH,
      size1: 0.34 * f.bodyH,
      stops: smoke,
      shape: 'pxpuff',
      add: false,
    });
  f.pbThinUntil = f.b.tick + 70;
  return 1.6;
}
