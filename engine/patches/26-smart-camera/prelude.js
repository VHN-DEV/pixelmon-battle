// Engine patch 26-smart-camera: in a 2D battle the camera follows the Pokémon instead of always showing both trainers and the whole
// arena between them. It closes in while they fight close together, pulls back as they part, fly high or are big, and takes in a
// trainer only while that trainer sends out, calls back or Mega Evolves a Pokémon.
//
// It is the engine's own camera of the Lumiose Conference (cam12: it keeps everybody inside a frame free of the HP plates, ignores
// small moves, follows bigger ones smoothly, and still plays the engine's shots for KOs, Mega Evolutions and moves), here for every
// arena, with its own settings. The page asks for it by setting battle.pbSmartCam (src/offline/js/main.js); without it nothing changes.

/**
 * The camera's settings, in cam12's terms, px of the canvas.
 * pad, hard: kept free round the Pokémon inside the safe frame, as a rule and at least; wide: how far the zoom of the engine's own shots
 * is used; dead, deadPx: changes of zoom (a ratio) and place it ignores; out, in, follow: how much of the way it goes each frame,
 * pulling back, closing in and moving; shake: of hits, next to the engine's.
 */
var PB_CAMERA = { pad: 80, hard: 14, wide: 1.2, dead: 0.08, deadPx: 30, out: 0.12, in: 0.04, follow: 0.1, shake: 0.7 };
/** The canvas's edges outside the safe frame, px: at the sides, under the plates at the top, and at the bottom. */
var PB_CAMERA_EDGES = { side: 40, top: 246, bottom: 30 };
/** The closest it goes in, canvas px for one px of the arena: on the wide canvas (1920 px), and on the upright one (1080 px). */
var PB_CAMERA_CLOSEST = { wide: 5.5, upright: 4.5 };
/**
 * How near a big Pokémon is seen, in the battle and in the close-up of one sent out (patch 37). share: the most of the safe frame's
 * height the tallest one out takes, so a giant is seen whole with room round it; block: the biggest one pixel of its sprite may look,
 * canvas px, for a big Pokémon is a sprite drawn larger, and from as close as a small one it is all blocks.
 */
var PB_CAMERA_NEAREST = { battle: { share: 0.3, block: 7 }, sendOut: { share: 0.5, block: 12 } };
/** The room kept round the Pokémon (PB_CAMERA.pad) is at most this much of the safe frame's height: a low canvas has little to give. */
var PB_CAMERA_PAD_SHARE = 0.1;
/** How much of the stands the shot may show past the arena's edges, in arena px: at the sides and below, and above (clear of the plates). */
var PB_CAMERA_PAST_EDGE = { side: 40, top: 50, bottom: 24 };

/**
 * The closest the camera goes to the Pokémon in the shot, the biggest one deciding; never so far that it shows more than the arena.
 * @param {{ W: number, H: number }} layout  the canvas's size (the engine's F0)
 * @param {{ W: number, H: number }} arena   the arena's size (the battle)
 * @param {Array<{ scale: number, bodyH: number }>} shown  the Pokémon: how many times larger than its sprite each is drawn, and its height
 * @param {{ share: number, block: number }} nearest  one of PB_CAMERA_NEAREST
 * @returns {number} canvas px for one px of the arena
 */
function pbCameraNearest({ W, H }, arena, shown, { share, block }) {
  let { side, top, bottom } = PB_CAMERA_PAST_EDGE, high = H - PB_CAMERA_EDGES.top - PB_CAMERA_EDGES.bottom;
  let wholeArena = Math.max(W / (arena.W + 2 * side), high / (arena.H + top + bottom));
  return Math.max(wholeArena, Math.min(...shown.map(({ scale, bodyH }) => Math.min(block / scale, (high * share) / bodyH))));
}

/**
 * How far past the arena's edges a shot may show, arena px: every arena is painted 360 px further (the engine's t1), less the margin the
 * camera leaves round a Pokémon; beyond that there is only its mirror image (pbPaintPast).
 */
var PB_CAMERA_PAINTED = 330;

/**
 * Paints past the arena's ground where the shot takes in more: the whole arena on a phone's tall canvas, the square one of a Free-for-all.
 * It is the ground once more, mirrored at its edge, so rock goes on as rock and sea as sea; it was black there.
 * @param {CanvasRenderingContext2D} ctx  drawing in arena px
 * @param {HTMLCanvasElement} ground  what is painted; its top left corner lies at (-margin, -margin)
 * @param {number} margin
 * @param {{ x: number, y: number, z: number, vzf?: number }} cam  the camera: where it looks, canvas px for one px of the arena
 * @param {{ x: number, y: number, w: number, h: number, cx: number, cy: number }} view  the canvas it fills, and its middle
 */
function pbPaintPast(ctx, ground, margin, { x, y, z, vzf }, view) {
  const zoom = z * (vzf || 1), left = 1 - margin, top = 1 - margin; // (a px inside its edge: no seam shows)
  const right = ground.width - margin - 1, bottom = ground.height - margin - 1;
  const mirrored = (sx, sy, tx, ty) => {
    ctx.save();
    ctx.transform(sx, 0, 0, sy, tx, ty);
    ctx.drawImage(ground, -margin, -margin);
    ctx.restore();
  };
  if (y + (view.y + view.h - view.cy) / zoom > bottom) mirrored(1, -1, 0, 2 * bottom);
  if (y - (view.cy - view.y) / zoom < top) mirrored(1, -1, 0, 2 * top);
  if (x + (view.x + view.w - view.cx) / zoom > right) mirrored(-1, 1, 2 * right, 0);
  if (x - (view.cx - view.x) / zoom < left) mirrored(-1, 1, 2 * left, 0);
}

/**
 * The canvas's edges the Pokémon are kept clear of, px: PB_CAMERA_EDGES, and what the page's own buttons lie over (battle.pbCovered, set by
 * src/offline/js/battle-controls.js): the team's column down an edge (left, right: how far it reaches in), and the moves in a bottom corner
 * (corner: side, w, h), passed beside it or above it, whichever leaves the larger part of the canvas. From far off, or for a giant, less is kept clear: at the
 * arena's edge it would have the shot go past what is painted.
 * @param {{ W: number, H: number }} layout  the engine's layout (F0): the canvas's size
 * @param {{ pbCovered?: { left: number, right: number, corner: { side: string, w: number, h: number } }, cam?: { zoom: number } }} battle
 * @param {Array<{ bodyH: number }>} shown  the Pokémon out (of the largest ones, the longest reach about as far to a side as they are high)
 * @returns {{ left: number, right: number, top: number, bottom: number }}
 */
function pbCameraEdges({ W, H }, { pbCovered, cam }, shown) {
  let { side, top, bottom } = PB_CAMERA_EDGES;
  if (!pbCovered) return { left: side, right: side, top, bottom };
  let { left, right, corner } = pbCovered, edges = { left: Math.max(side, left), right: Math.max(side, right), top, bottom };
  let painted = PB_CAMERA_PAINTED - Math.max(0, ...shown.map(({ bodyH }) => bodyH || 0));
  let clearOf = (edge, buttons) => Math.max(edge, Math.min(buttons, painted * (cam?.zoom || Infinity)));
  if (corner.w / W < corner.h / H) edges[corner.side] = clearOf(edges[corner.side], corner.w);
  else edges.bottom = clearOf(bottom, corner.h);
  return edges;
}

/**
 * The camera's settings on a canvas, whatever its shape: PB_CAMERA with the safe frame, zMax, how close it may go in: as close as
 * it goes, or less when a big Pokémon is out, and nearest, which the engine's own close-ups (a KO, a Mega Evolution) keep to as well.
 * @param {{ W: number, H: number, landscape: boolean }} layout  the engine's layout (F0): the canvas's size
 * @param {object} battle  the battle: W and H, the arena's size, fighters (bodyH: height in the arena, px; scale; hidden: not out)
 * @returns {object} cam12's settings (the engine's VMt)
 */
function pbCameraSettings({ W, H, landscape }, battle) {
  let out = battle.fighters.filter((fighter) => fighter && !fighter.hidden);
  let { left, right, top, bottom } = pbCameraEdges({ W, H }, battle, out);
  let high = H - top - bottom, nearest = pbCameraNearest({ W, H }, battle, out, PB_CAMERA_NEAREST.battle);
  return {
    ...PB_CAMERA,
    pad: Math.min(PB_CAMERA.pad, high * PB_CAMERA_PAD_SHARE),
    safe: { x0: left, x1: W - right, y0: top, y1: H - bottom },
    nearest,
    zMax: Math.min(landscape ? PB_CAMERA_CLOSEST.wide : PB_CAMERA_CLOSEST.upright, nearest),
  };
}

/**
 * What the camera goes on to show besides the Pokémon, which alone must never be out of the frame: so it glides there, with no jump.
 * @param {object} battle  the battle: teams (each with its trainer, tr, and ctl while the trainer is acting; mons, one of them perhaps coming
 *   out its own way, in a frame of its own: pbEntryView, patch 37), camExtra11 (a move's own frame), pbBeside (the legendaries Hoopa has called
 *   to its side, fighters not on the field: the page's hyperspace-hole.js)
 * @returns {Array<{x0: number, x1: number, y0: number, y1: number}>} boxes in the arena
 */
function pbCameraExtras({ over, teams, camExtra11: extra, pbBeside }) {
  if (over) return [];
  let boxes = (teams || []).filter(({ ctl, tr }) => ctl && tr).map(({ tr }) => ({ x0: tr.x - 16, x1: tr.x + 16, y0: tr.y - 48, y1: tr.y + 14 }));
  for (let { mons } of teams || []) for (let { pbEntryView } of mons || []) pbEntryView && boxes.push(pbEntryView);
  for (let { x, y, radius, bodyH } of pbBeside || []) boxes.push({ x0: x - radius, x1: x + radius, y0: y - bodyH, y1: y + 14 });
  extra && boxes.push({ x0: extra.x - extra.l, x1: extra.x + extra.l, y0: extra.y - extra.t, y1: extra.y + extra.b });
  return boxes;
}

/**
 * The whole arena, as cam12 asks for it (the Lumiose Conference has its own): shown when no Pokémon is out, and after the battle.
 * @param {object} battle  the battle: W and H, the arena's size
 * @returns {object} G: its middle and half sizes; stadiumBox(): its box
 */
function pbArenaFrame({ W, H }) {
  return { G: { cx: W / 2, cy: H / 2, rx: W / 2, ry: H / 2 }, stadiumBox: () => ({ x0: -20, x1: W + 20, y0: -40, y1: H + 20 }) };
}

/**
 * The camera's place moved so that the shot stays over the arena: a Pokémon in a corner is seen off the middle, not beside the stands.
 * @param {object} battle  the battle: W and H, the arena's size
 * @param {{w: number, h: number, cx: number, cy: number}} view  the canvas: its size and middle, px
 * @param {number} zoom   canvas px for one px of the arena
 * @param {number} x      where the middle of the canvas would look, arena px
 * @param {number} y
 * @param {{side: number, top: number, bottom: number}} [past]  how much may be seen past the arena's edges, arena px
 * @returns {[number, number]} that place, kept in
 */
function pbCameraKeepIn({ W, H }, view, zoom, x, y, { side, top, bottom } = PB_CAMERA_PAST_EDGE) {
  let within = (value, low, high) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value)));
  return [
    within(x, view.w / 2 / zoom - side, W + side - view.w / 2 / zoom),
    within(y, (view.cy - PB_CAMERA_EDGES.top) / zoom - top, H + bottom - (view.h - view.cy) / zoom),
  ];
}
