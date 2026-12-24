// Engine patch 78-aimed-moves: the player drags from a move's button to aim it (src/offline/js/battle-controls.js) and lets go to use it.
//
// Every move of the engine is made to run at a foe, so one that is aimed past them runs at a stand-in (pbStandIn): a body that is nowhere to
// be seen, where the aim ends. Whoever is on the way there, or gets in the way while the move lasts, is caught, and the move goes on at that
// one as if it had been meant for it. A move that catches nobody does to the ground what it would have done under its target: fire burns the
// grass there, ice freezes the water, Stone Edge leaves its wall (patch 57).
//
// An aimed move goes at once, from any distance, where a move that is only pressed waits until its foe is within reach.
// Uses pbInSpace, pbSpace and PB_BODY_LENGTHS (patch 39), pbStrikeGround (patch 57).

const PB_AIM = {
  /** How far beside the line of aim, px from its edge, a foe is still caught; or as part of its distance, for one far away. */
  near: 12,
  share: 0.14,
  /** No aim ends nearer than this to the Pokémon, px: at the arena's edge a move still needs a way to go. */
  least: 30,
  /** The band shown on the floor, px: half as wide, and from one arrow on it to the next. */
  band: { half: 7, gap: 14 },
};

/** Attacks that go all round their user, as in the games (and as drawn here), and those that come later wherever the foe is then: no aim. */
const PB_ALL_ROUND = new Set([
  ...['Boomburst', 'Brutal Swing', 'Bulldoze', 'Discharge', 'Earthquake', 'Explosion', 'Lava Plume', 'Magnitude', 'Mind Blown'],
  ...['Misty Explosion', 'Parabolic Charge', 'Petal Blizzard', 'Searing Shot', 'Self-Destruct', 'Sludge Wave', 'Sparkling Aria'],
  ...['Synchronoise', 'Relic Song', 'Struggle Bug', 'Origin Pulse', 'Precipice Blades', 'Future Sight', 'Doom Desire'],
]);
const pbCanAim = (move) => move.cat !== 'status' && !PB_ALL_ROUND.has(move.name);

/** The foes a Pokémon can strike now. */
const pbFoesUp = (b, f) => b.fighters.filter((o) => o && !o.hidden && !o.fainted && (b.royale ? o.team14 !== f.team14 : o.side !== f.side));

/** Where a move aimed that way would go: from the Pokémon to the end of its reach, or to the arena's edge. */
function pbWayOfAim(b, f, move, ang) {
  const [ux, uy] = [Math.cos(ang), Math.sin(ang)],
    { minX, maxX, minY, maxY } = b.bounds,
    toEdge = Math.min(ux ? ((ux > 0 ? maxX : minX) - f.x) / ux : Infinity, uy ? ((uy > 0 ? maxY : minY) - f.y) / uy : Infinity);
  return { x: f.x, y: f.y, ux, uy, far: Math.max(PB_AIM.least, Math.min(move.range[1], toEdge)) };
}

/** The nearest foe on that way, ahead of where the Pokémon is on it now, or undefined. */
function pbFoeOnWay(b, f, { x, y, ux, uy, far }) {
  const along = (o) => (o.x - x) * ux + (o.y - y) * uy,
    from = Math.max(0, along(f)),
    isCaught = (foe) => {
      const at = along(foe),
        beside = Math.abs((foe.x - x) * uy - (foe.y - y) * ux);
      return at > from && at < far + foe.radius && beside < foe.radius + Math.max(PB_AIM.near, at * PB_AIM.share);
    };
  return pbFoesUp(b, f)
    .filter(isCaught)
    .sort((one, other) => along(one) - along(other))[0];
}

let pbNoPicture;

/** What a move aimed that way runs at. pbCaught(): the foe it has caught, or undefined. */
function pbStandIn(b, f, foe, way) {
  // (the state it is in lets no move think it has fallen, or put something on it)
  const body = {
    ...{ x: way.x + way.ux * way.far, y: way.y + way.uy * way.far, z: 0, bodyH: 24, radius: 9 },
    ...{ mvx: 0, mvy: 0, kvx: 0, kvy: 0, vz: 0 },
    ...{ hidden: false, fainted: false, underground: false, status: 'aimed', sub: null, guarding: false },
    // (some moves draw their target again in one colour)
    anim_: (name) => ({ ...foe.anim_(name), sheet: (pbNoPicture ||= new OffscreenCanvas(1, 1)) }),
  };
  let at = -1,
    caught;
  const pbCaught = () => {
    if (caught || at === b.tick) return caught;
    at = b.tick;
    return (caught = pbInSpace(b, 1, () => pbFoeOnWay(b, f, way), true));
  };
  return new Proxy(foe, {
    get(_, key) {
      if (key === 'pbCaught') return pbCaught;
      const real = pbCaught();
      if (real) return real[key];
      if (!(key in body)) return foe[key];
      return PB_BODY_LENGTHS.includes(key) ? body[key] / pbSpace : body[key]; // (a move measures in its user's size: patch 39)
    },
    set(_, key, value) {
      const real = pbCaught();
      if (real) real[key] = value;
      return true;
    },
  });
}

/** The stand-in each aimed move runs at, by the action it is. */
const pbAimedActions = new WeakMap();

/** Whom a Pokémon goes for: its foe, or the stand-in while the move it uses is aimed past everyone. */
function pbTargetOf(f) {
  const standIn = f.action && pbAimedActions.get(f.action);
  return standIn ? standIn.pbCaught() || standIn : f.opp;
}

/**
 * The player has aimed a move (seat.wantMove.aim) and its Pokémon is free: it uses it that way (its think).
 * @param {(b, f, move) => boolean} isReady  the engine's: its cooldown is over, nothing forbids it
 * @param {(f, move) => void} use  the engine's start of a move
 */
function pbUsesAimed(b, f, seat, isReady, use) {
  const want = seat?.wantMove;
  if (want?.aim == null || want.f !== f || f.status === 'slp') return false;
  const move = f.moves.find(({ name }) => name === want.name);
  if (!move || !pbCanAim(move) || !isReady(b, f, move)) return false;
  const way = pbWayOfAim(b, f, move, want.aim),
    foe = pbFoeOnWay(b, f, way);
  if (foe && b.doubles) f.foe = foe;
  f.pbAim = foe ? null : pbStandIn(b, f, f.opp, way);
  f.face(want.aim);
  use(f, move);
  if (f.pbAim && f.action) pbAimedActions.set(f.action, f.pbAim);
  f.pbAim = null;
  return true;
}

/** An aimed move strikes: whom, or undefined; then it is the ground that is struck. */
function pbStruckByAim(b, user, standIn, move, opts) {
  const caught = standIn.pbCaught();
  if (!caught && !opts?.dry14) pbStrikeGround(b, user, standIn, move, opts?.frac);
  return caught;
}

/**
 * Shows on the floor where a move would go while the player aims it: arrows from the Pokémon to the end of its reach, and a ring round the
 * foe it would strike.
 * @param {number | null} ang  null: no longer
 */
function pbShowAim(b, f, name, ang) {
  const move = ang != null && f?.moves.find((one) => one.name === name),
    isNew = !b.pbAimShown;
  b.pbAimShown = move && pbCanAim(move) ? { f, move, ang } : null;
  if (!b.pbAimShown || !isNew) return;
  b.visual({
    layer: 'ground',
    owner: 'arena',
    draw: (ctx) => b.pbAimShown && pbDrawAim(ctx, b, b.pbAimShown),
    update: () => !b.pbAimShown,
  });
}

function pbDrawAim(ctx, b, { f, move, ang }) {
  if (f.hidden || f.fainted) return;
  const way = pbWayOfAim(b, f, move, ang),
    foe = pbFoeOnWay(b, f, way),
    from = f.radius + 4,
    ends = foe ? (foe.x - f.x) * way.ux + (foe.y - f.y) * way.uy - foe.radius - 4 : way.far,
    color = foe ? '214, 245, 49' : '255, 255, 255',
    { half, gap } = PB_AIM.band;
  /** An arrowhead whose tip is that far along the way. */
  const arrow = (tip, wide, thick) => {
    ctx.beginPath();
    for (const [along, across] of [
      [0, 0],
      [-wide, wide],
      [-wide - thick, wide],
      [-thick, 0],
      [-wide - thick, -wide],
      [-wide, -wide],
    ])
      ctx.lineTo(tip + along, across);
    ctx.closePath();
    ctx.fill();
  };
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(ang);
  if (ends > from + 2 * half) {
    const fade = ctx.createLinearGradient(from, 0, ends, 0);
    fade.addColorStop(0, `rgba(${color}, 0)`);
    fade.addColorStop(1, `rgba(${color}, 0.38)`);
    ctx.fillStyle = 'rgba(10, 14, 30, 0.28)';
    ctx.fillRect(from, -half - 1, ends - half - from, 2 * half + 2);
    ctx.fillStyle = fade;
    ctx.fillRect(from, -half, ends - half - from, 2 * half);
    ctx.fillStyle = `rgba(${color}, 0.9)`;
    for (let tip = from + half + ((b.frame / 2) % gap); tip < ends - half - 4; tip += gap) arrow(tip, half - 2, 3);
  }
  ctx.fillStyle = 'rgba(10, 14, 30, 0.6)';
  arrow(ends + 2, half + 4, half + 2);
  ctx.fillStyle = `rgb(${color})`;
  arrow(ends, half + 2, half - 1);
  ctx.restore();
  if (!foe) return;
  ctx.save();
  ctx.translate(foe.x, foe.y);
  ctx.scale(1, 0.55);
  ctx.setLineDash([9, 5]);
  ctx.lineDashOffset = -b.frame / 4;
  for (const [style, width] of [
    ['rgba(10, 14, 30, 0.6)', 5],
    [`rgb(${color})`, 2.5],
  ]) {
    Object.assign(ctx, { strokeStyle: style, lineWidth: width });
    ctx.beginPath();
    ctx.arc(0, 0, foe.radius + 8, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}
