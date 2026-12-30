// The plates on Lugia's back light up while it uses a move, one pair after the other from its tail up to its neck as it gathers its power,
// then all of them, pulsing; brightest with the moves that are its own; they die away after it. Drawn over its sprite in the sprite's own
// pixels (pbFinSheets, as the turbines' light, patch 17-turbine-glow), with a soft light round them. Shadow Lugia's glow violet, shiny
// Lugia's red, as its plates are. Lives in the engine module's scope (engine/build.js).

/**
 * By sheet, told apart by its colours: `fins`, the plates' own; `edge`, a colour they share with the wings, lit only beside them; `belly`,
 * the colour of the belly, whose shade is the plates' too; `cool` and `hot`, how they light up, dim and brightest (never near white: its
 * body is); `halo`, round them.
 */
const PB_FIN_LOOKS = [
  {
    fins: ['55,63,143', '79,95,151', '87,103,183'],
    edge: ['103,135,175'],
    belly: ['135,159,255'],
    cool: [54, 140, 255],
    hot: [96, 236, 255],
    halo: [40, 140, 255],
  },
  {
    fins: ['144,32,40', '178,41,52', '200,72,120', '216,49,63'],
    edge: ['103,135,175'],
    belly: ['240,104,144'],
    cool: [255, 64, 72],
    hot: [255, 176, 96],
    halo: [255, 60, 60],
  },
  { fins: ['214,233,250', '117,130,149'], edge: [], belly: [], cool: [206, 160, 255], hot: [252, 240, 255], halo: [158, 84, 255] },
];

const PB_FINS = {
  dexes: new Set(['0249', '0249-0001']),
  /** The moves of its own, with which they are brightest. */
  signature: new Set(['Aeroblast', 'Shadow Blast']),
  /** A plate lies this far from the head, px of the sheet (nearer is the mask, farther the tail), and is no bigger than this (the belly is), px. */
  from: 17,
  to: 47,
  most: 34,
  /** They light up in so many steps, the farthest from the head first, each so much later; up in so many ticks, down in so many. */
  steps: 4,
  later: 0.16,
  up: 16,
  down: 26,
};

/** Of a frame's pixels in a plate's or the belly's colours, those side by side: lists of [x, y]. */
function pbFinPieces(kindAt, w, h) {
  const seen = new Uint8Array(w * h),
    pieces = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !kindAt(start % w, Math.floor(start / w))) continue;
    const piece = [],
      open = [start];
    seen[start] = 1;
    while (open.length) {
      const at = open.pop(),
        x = at % w,
        y = Math.floor(at / w);
      piece.push([x, y]);
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        const next = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[next] || !kindAt(nx, ny)) continue;
        seen[next] = 1;
        open.push(next);
      }
    }
    pieces.push(piece);
  }
  return pieces;
}

/**
 * The plates in one frame.
 * @param {(x: number, y: number) => string} colourAt 'r,g,b' in the frame, '' where it is clear
 * @param {{ x: number, y: number }} head where the frame's head is
 * @returns {{ step: number, pixels: number[][] }[]} step: 0 for those farthest from the head
 */
function pbFinsIn(colourAt, w, h, head, look) {
  const fins = new Set(look.fins),
    belly = new Set(look.belly),
    edge = new Set(look.edge);
  const pieces = pbFinPieces((x, y) => fins.has(colourAt(x, y)) || belly.has(colourAt(x, y)), w, h);
  return pieces.flatMap((piece) => {
    const mx = piece.reduce((sum, [x]) => sum + x, 0) / piece.length,
      my = piece.reduce((sum, [, y]) => sum + y, 0) / piece.length,
      away = Math.hypot(mx - head.x, my - head.y);
    if (piece.length > PB_FINS.most || away < PB_FINS.from || away > PB_FINS.to || piece.some(([x, y]) => belly.has(colourAt(x, y))))
      return [];
    const beside = piece.flatMap(([x, y]) =>
      [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ].filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < w && ny < h && edge.has(colourAt(nx, ny))),
    );
    const share = (PB_FINS.to - away) / (PB_FINS.to - PB_FINS.from);
    return [{ step: Math.min(PB_FINS.steps - 1, Math.floor(share * PB_FINS.steps)), pixels: [...piece, ...beside] }];
  });
}

const pbFinsMade = new WeakMap();

/** The one of PB_FIN_LOOKS a sheet has most pixels of. */
function pbFinLook(sheet) {
  const px = pbReadPixels(sheet).data,
    keyOf = (r, g, b) => (r << 16) | (g << 8) | b,
    counts = new Map();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] <= 200) continue;
    const key = keyOf(px[i], px[i + 1], px[i + 2]);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const has = ({ fins }) => fins.reduce((sum, colour) => sum + (counts.get(keyOf(...colour.split(',').map(Number))) || 0), 0);
  return PB_FIN_LOOKS.reduce((best, other) => (has(other) > has(best) ? other : best));
}

/**
 * A sheet's plates lit, all else clear: `cool`, a sheet for each step, `hot`, all of them; and in each frame ("row,column") the middle of each
 * step's. On them are the frame `row`, `col` and those asked for before: all of a sheet at once stopped the game for a moment.
 */
function pbFinSheets(anim, row, col) {
  const { sheet, w, h } = anim;
  if (!pbFinsMade.has(sheet)) {
    const sheets = Array.from({ length: PB_FINS.steps + 1 }, () =>
      Object.assign(document.createElement('canvas'), { width: sheet.width, height: sheet.height }),
    );
    pbFinsMade.set(sheet, { look: pbFinLook(sheet), cool: sheets.slice(0, PB_FINS.steps), hot: sheets[PB_FINS.steps], spots: new Map() });
  }
  const made = pbFinsMade.get(sheet),
    { look, cool, hot, spots } = made,
    key = `${row},${col}`,
    head = anim.offs?.[row]?.[col]?.head;
  if (spots.has(key) || !head) return made;
  const px = pbReadPixels(sheet, col * w, row * h, w, h).data,
    outs = Array.from({ length: PB_FINS.steps + 1 }, () => new ImageData(w, h)),
    middles = [],
    colourAt = (x, y) => {
      const i = (y * w + x) * 4;
      return px[i + 3] > 200 ? `${px[i]},${px[i + 1]},${px[i + 2]}` : '';
    };
  for (const { step, pixels } of pbFinsIn(colourAt, w, h, head, look)) {
    for (const [x, y] of pixels) {
      outs[step].data.set([...look.cool, 255], (y * w + x) * 4);
      outs[PB_FINS.steps].data.set([...look.hot, 255], (y * w + x) * 4);
    }
    middles.push({
      step,
      x: pixels.reduce((sum, [x]) => sum + x, 0) / pixels.length,
      y: pixels.reduce((sum, [, y]) => sum + y, 0) / pixels.length,
    });
  }
  spots.set(key, middles);
  if (middles.length) [...cool, hot].forEach((to, n) => to.getContext('2d').putImageData(outs[n], col * w, row * h));
  return made;
}

/** How bright they should be now: 0 dark, 1 brightest. */
const pbFinGoal = (f) => (f.fainted || f.hidden || !f.action || !f.actionIsMove ? 0 : PB_FINS.signature.has(f.lastMove?.name) ? 1 : 0.8);

/** Called right after a fighter's sprite is drawn, as pbDrawTurbineGlow (patch 17-turbine-glow), with the same. */
function pbDrawFins(ctx, f, now, drawSprite, glow) {
  if (!PB_FINS.dexes.has(f.spec?.dex) || !now.a?.sheet) return;
  const { tick } = f.b,
    ticks = tick - (f.pbFinsAt ?? tick),
    goal = pbFinGoal(f),
    was = f.pbFins || 0,
    k = goal > was ? Math.min(goal, was + ticks / PB_FINS.up) : Math.max(goal, was - ticks / PB_FINS.down);
  f.pbFins = k;
  f.pbFinsAt = tick;
  if (k <= 0.01) return;
  const { a } = now,
    row = now.r >= a.rows ? 0 : now.r,
    { look, cool, hot, spots } = pbFinSheets(a, row, now.i),
    middles = spots.get(`${row},${now.i}`);
  if (!middles?.length) return;
  const lit = (step) => Math.min(1, Math.max(0, (k - step * PB_FINS.later) / (0.8 - (PB_FINS.steps - 1) * PB_FINS.later))),
    pulse = 0.5 + 0.5 * Math.sin(f.b.frame * 0.3),
    heat = Math.max(0, (k - 0.6) / 0.4) * (0.45 + 0.55 * pulse),
    draw = (sheet, alpha) => alpha > 0.02 && drawSprite(ctx, { ...now, a: Object.assign(Object.create(a), { sheet }) }, null, 0, alpha);
  cool.forEach((sheet, step) => draw(sheet, lit(step)));
  draw(hot, heat);
  // Their light round them, where the frame is on the arena, as the engine's drawer places it: from its centroid, scaled and tilted.
  const c = a.shad?.[row]?.[now.i]?.centroid || { x: a.w / 2, y: a.h * 0.75 },
    cos = Math.cos(now.tilt || 0),
    sin = Math.sin(now.tilt || 0),
    size = Math.abs(now.sx);
  for (const { step, x, y } of middles) {
    const dx = (x - c.x) * now.sx,
      dy = (y - c.y) * now.sy;
    glow(
      ctx,
      Math.round(now.x) + dx * cos - dy * sin,
      Math.round(now.y - now.z) + dx * sin + dy * cos,
      9 * size,
      look.halo,
      lit(step) * (0.16 + 0.14 * heat),
    );
  }
}
