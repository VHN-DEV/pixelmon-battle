// Hyperspace Hole: Hoopa's rings. A golden ring opens beside Hoopa and a legendary Pokémon, picked at random as in the movie
// "Hoopa and the Clash of Ages", comes through it, makes one attack on Hoopa's foe and goes back in. Under Hoopa's control it
// fights weaker than it does on its own (SUMMON_POWER).
// Used by main.js: the keys whose sprites a battle with Hoopa loads, and startSummon on a press of the button or a bot's turn.
// Depends on the engine's battle object (visual, fx, text, sfx, abort; a move's own run, which hits through b.hit) and on its
// fighter class, reached through Hoopa's own fighter since engine.bundle.js does not export it.

/** The legendaries Hoopa Unbound calls through its rings in the movie (roster keys). */
export const SUMMON_KEYS = ['groudon', 'kyogre', 'rayquaza', 'lugia', 'dialga', 'palkia', 'giratina', 'regigigas', 'latios', 'latias', 'kyurem', 'reshiram', 'zekrom'];

/** A summoned legendary's Attack and Sp. Atk against its own: under Hoopa's control it is weaker. */
export const SUMMON_POWER = 0.6;

/** Ticks between two summons (the engine runs 60 ticks a second). */
export const RING_COOLDOWN_TICKS = 900;

/** The mechanic's name and its description for the button and the team editor. */
export const HYPERSPACE_HOLE = {
  name: 'Hyperspace Hole',
  desc: `Hoopa mở vòng vàng (cổng không gian) gọi một Pokémon huyền thoại ngẫu nhiên tới đánh giúp một chiêu, như trong phim Hoopa and the Clash of Ages. Pokémon được gọi bị Hoopa điều khiển nên chỉ còn ${Math.round(SUMMON_POWER * 100)}% sức tấn công. Hồi ${RING_COOLDOWN_TICKS / 60} giây.`,
};

const RING_OPEN_TICKS = 16;
const RING_CLOSE_TICKS = 20;
const MAX_ATTACK_TICKS = 300;   // (a move still running by then is cut short, so a summon never stays long)
const RING_DISTANCE_PX = 80;    // (from Hoopa, towards its foe)
const SUMMON_HP = 1e6;          // (a summon never faints: recoil from its move would count a knock-out for Hoopa's side)
const RING_GOLD = '#ffcf3a', RING_GOLD_DARK = '#a8741a', HOLE_INNER = 'rgba(70, 20, 110, 0.85)', HOLE_EDGE = 'rgba(255, 140, 230, 0.35)';

/**
 * Opens a ring and brings a legendary through it to attack `foe` once.
 * @param {object} b the engine's battle
 * @param {object} hoopa Hoopa's fighter (it holds still while the ring opens)
 * @param {object} foe the fighter to attack
 * @param {object} spec the legendary's fighter spec (from b.speciesTable), its sprites already loaded
 * @returns {{ ally: object, done: boolean }} the summon: its fighter, and whether it has gone back
 */
export function startSummon(b, hoopa, foe, spec) {
  const dir = foe.x >= hoopa.x ? 1 : -1, bounds = b.bounds;
  const ring = { x: Math.min(bounds.maxX - 40, Math.max(bounds.minX + 40, hoopa.x + dir * RING_DISTANCE_PX)), y: hoopa.y + 6, open: 0 };
  const ally = new hoopa.constructor(b, spec, hoopa.side);
  Object.assign(ally, { x: ring.x, y: ring.y, foe, alpha: 0, hp: SUMMON_HP, maxHp: SUMMON_HP, hpShown: SUMMON_HP, hpChip: SUMMON_HP, think() {} });
  ally.st.atk *= SUMMON_POWER; ally.st.spa *= SUMMON_POWER;
  ally.face(Math.atan2(foe.y - ally.y, foe.x - ally.x));
  const summon = { ally, done: false };
  let closeAt = null;

  // Hoopa holds its pose while the ring opens
  hoopa.face?.(Math.atan2(ring.y - hoopa.y, ring.x - hoopa.x));
  hoopa.action = (function* () { for (let i = 0; i < RING_OPEN_TICKS + 6; i++) yield; })();
  hoopa.actionSerial = (hoopa.actionSerial || 0) + 1;
  hoopa.play?.('Charge', { loop: true });
  b.text?.(hoopa.x, hoopa.y - (hoopa.bodyH || 30) - 12, `${HYPERSPACE_HOLE.name}!`, { kind: 'status', color: '#ffe6a0', life: 50 });
  b.sfx?.('og11ma_glint', .6, ring.x, .6);

  const step = age => {
    if (b.done || b.over) return finish();
    if (age < RING_OPEN_TICKS) { ring.open = age / RING_OPEN_TICKS; ally.update(); return false; }
    if (age === RING_OPEN_TICKS) appear(b, ally, foe, ring);
    if (closeAt == null) {
      ally.update();
      creditHoopa(b, ally, hoopa);
      const hoopaGone = hoopa.fainted || !b.fighters.includes(hoopa);
      if (ally.action && !hoopaGone && age < RING_OPEN_TICKS + MAX_ATTACK_TICKS) return false;
      if (ally.action) b.abort(ally);
      closeAt = age; ring.x = ally.x; ring.y = ally.y + 6;
      b.sfx?.('og11ma_glint', .5, ring.x, 1.2);
    }
    const k = (age - closeAt) / RING_CLOSE_TICKS;
    ally.update();
    ally.alpha = Math.max(0, 1 - k); ally.sx = ally.sy = 1 - .7 * Math.min(1, k);   // (it shrinks back into the ring)
    ring.open = 1 - Math.max(0, k - .5) * 2;
    return k >= 1 ? finish() : false;
  };
  const finish = () => { ally.hidden = true; summon.done = true; return true; };

  // two depth-sorted visuals: the ring where it stands, the legendary wherever its move takes it
  b.visual({ layer: 'depth', owner: ally, y: () => ring.y - 1, update: () => summon.done, draw: ctx => drawRing(ctx, ring, ally.bodyH || 30) });
  b.visual({ layer: 'depth', owner: ally, y: () => ally.y, update: step, draw: ctx => { if (ally.alpha > 0 && !ally.hidden) { ally.drawShadow(ctx); ally.draw(ctx, b.scratch); } } });
  return summon;
}

// The legendary steps out of the ring and starts its strongest move on the foe
function appear(b, ally, foe, ring) {
  ally.alpha = 1; ally.appearT = 16;
  b.text?.(ring.x, ring.y - (ally.bodyH || 30) - 16, `${ally.name}!`, { kind: 'status', color: '#ffd86a', life: 60 });
  b.sfx?.('mega_xy_chime', .5, ring.x, .9);
  const move = strongestMove(b, ally, foe);
  if (!move || foe.fainted || foe.hidden) return;
  ally.face(Math.atan2(foe.y - ally.y, foe.x - ally.x));
  ally.lastUsed[move.name] = b.tick; ally.lastMove = move; ally.actionIsMove = true;
  ally.actionSerial = (ally.actionSerial || 0) + 1;
  ally.action = move.run(b, ally, foe);
}

// The attacking move that would hurt the foe most: power, type matchup, same-type bonus and attack over defense
function strongestMove(b, ally, foe) {
  const score = m => m.power * b.typeEff(m.type, foe.types) * (ally.types.includes(m.type) ? 1.5 : 1)
    * (m.cat === 'phys' ? ally.st.atk / foe.st.def : ally.st.spa / foe.st.spd);
  return ally.moves.filter(m => m.power > 0 && m.run && (m.cat === 'phys' || m.cat === 'spec')).sort((x, y) => score(y) - score(x))[0] || null;
}

// The summon fights for Hoopa: a hit it lands, and the foe's anger, count as Hoopa's
function creditHoopa(b, ally, hoopa) {
  for (const f of b.fighters) {
    if (f?.lastHitBy === ally) f.lastHitBy = hoopa;
    if (f?.foe === ally) f.foe = hoopa;
  }
}

// Hoopa's ring standing on the ground: a golden hoop around a dark hole into hyperspace, `open` 0..1
function drawRing(ctx, ring, bodyH) {
  if (ring.open <= 0) return;
  const rx = Math.min(120, Math.max(22, bodyH * .6)) * ring.open, ry = rx * 1.15, cy = ring.y - ry * .95;
  ctx.save();
  const hole = ctx.createRadialGradient(ring.x, cy, 2, ring.x, cy, Math.max(rx, ry));
  hole.addColorStop(0, HOLE_INNER); hole.addColorStop(.8, HOLE_INNER); hole.addColorStop(1, HOLE_EDGE);
  ctx.fillStyle = hole;
  ctx.beginPath(); ctx.ellipse(ring.x, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = RING_GOLD_DARK; ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = RING_GOLD; ctx.stroke();
  ctx.restore();
}
