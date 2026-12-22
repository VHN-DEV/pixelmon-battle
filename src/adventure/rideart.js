// What the player rides, drawn in code (web/adventure/pixart.js: the hand of the badges and the item pictures): the Bicycle, seen
// from the side, the front and the back, its wheels turning in two steps. The blind visual review, 2026-12-06: "the bicycle is a
// speed, not a thing you see". (Surf and the sky route show the party's own Pokémon: web/adventure/ow.js drawMount.)
// How that Pokémon carries the player is worked out here as plain numbers (ridePlan), so it can be looked at without a browser.
//   bikePixels(view, spin) -> { w, h, data }   view: 'side' (facing right) | 'front' | 'back'; spin: 0 | 1
//   bikeCanvas(view, spin, flip) for the page (flip: the side view facing left)
import { circle, ell, any, all, bar, box, ring, render } from './pixart.js';
const RAMPS = {
  tyre: ['#c8ccd8', '#737a94', '#41465f', '#22253e'],
  red: ['#ffffff', '#ff9080', '#e8382c', '#9a1a1c'],
  steel: ['#ffffff', '#dfe6ee', '#9aa6b6', '#586474'],
  seat: ['#8a6a4a', '#6a4a30', '#4a3020', '#2a1a12'],
};
// (a wheel: the tyre, a hub, two spokes that turn; the gap between them stays open, so the ground shows through)
const wheel = (cx, cy, spin) => [
  [ring(cx, cy, 5, 1.25), 'tyre'],
  [spin ? any(bar(cx - 2.2, cy - 2.2, cx + 2.2, cy + 2.2, 0.3)) : any(bar(cx - 3, cy, cx + 3, cy, 0.3)), 'steel'],
  [circle(cx, cy, 0.8), 'steel'],
];
const VIEWS = {
  side: {
    w: 28,
    h: 17,
    L: (spin) => [
      ...wheel(-7.5, 2.5, spin),
      ...wheel(7.5, 2.5, spin),
      [
        any(
          bar(-7.5, 2.5, -3, -3.5, 0.6),
          bar(-3, -3.5, 4.5, -3.5, 0.6),
          bar(4.5, -3.5, 7.5, 2.5, 0.6),
          bar(-3, -3.5, 0, 2.5, 0.6),
          bar(0, 2.5, -7.5, 2.5, 0.5),
        ),
        'red',
      ],
      [any(bar(4.5, -3.5, 4, -6.4, 0.5), circle(0, 2.5, 1.1), spin ? bar(0, 2.5, 1.6, 4.4, 0.45) : bar(0, 2.5, -1.6, 0.6, 0.45)), 'steel'],
      [any(bar(-4.8, -5.2, -1.6, -5.2, 0.8), bar(3.4, -6.8, 6, -6.6, 0.7)), 'seat'],
    ],
  },
  front: {
    w: 14,
    h: 16,
    L: (spin) => [
      [box(-1.4, -0.6, 1.4, 6.9), 'tyre'],
      [box(-0.4, spin ? 1 : 3, 0.4, spin ? 2 : 4), 'steel'],
      [any(bar(-1.9, -4, -1.9, 1.5, 0.5), bar(1.9, -4, 1.9, 1.5, 0.5), box(-2.4, -4.6, 2.4, -3)), 'red'],
      [bar(-5.4, -5.6, 5.4, -5.6, 0.55), 'steel'],
      [any(bar(-5.6, -5.6, -3.8, -5.6, 0.8), bar(3.8, -5.6, 5.6, -5.6, 0.8)), 'seat'],
    ],
  },
  back: {
    w: 14,
    h: 16,
    L: (spin) => [
      [box(-1.4, -0.6, 1.4, 6.9), 'tyre'],
      [box(-0.4, spin ? 1 : 3, 0.4, spin ? 2 : 4), 'steel'],
      [any(box(-2, -2.6, 2, -0.8), bar(-1.9, -3, -1.9, 1, 0.5), bar(1.9, -3, 1.9, 1, 0.5)), 'red'],
      [ell(0, -4.4, 3.1, 1.5), 'seat'],
    ],
  },
};
const pixelCache = {};
export function bikePixels(view, spin = 0) {
  const design = VIEWS[view] || VIEWS.side,
    cacheKey = view + (spin ? 1 : 0);
  return (pixelCache[cacheKey] ||= render(design.L(spin ? 1 : 0), design.w, design.h, RAMPS, 0));
}
const canvasCache = {};
export function bikeCanvas(view, spin = 0, flip = false) {
  const cacheKey = view + (spin ? 1 : 0) + (flip ? 'f' : '');
  if (canvasCache[cacheKey]) return canvasCache[cacheKey];
  const picture = bikePixels(view, spin),
    canvas = document.createElement('canvas');
  canvas.width = picture.w;
  canvas.height = picture.h;
  const data = new Uint8ClampedArray(picture.data.length);
  // (copied pixel by pixel, mirrored left to right when flip)
  for (let y = 0; y < picture.h; y++)
    for (let x = 0; x < picture.w; x++) {
      const source = (y * picture.w + (flip ? picture.w - 1 - x : x)) * 4,
        target = (y * picture.w + x) * 4;
      data[target] = picture.data[source];
      data[target + 1] = picture.data[source + 1];
      data[target + 2] = picture.data[source + 2];
      data[target + 3] = picture.data[source + 3];
    }
  canvas.getContext('2d').putImageData(new ImageData(data, picture.w, picture.h), 0, 0);
  return (canvasCache[cacheKey] = canvas);
}

// ---- riding a Pokémon (the blind judges, 2026-12-06: the surf mount "a tiny icon-sized sprite at the player's waist", "reads as
// the player standing in the water, not riding"). A mount is drawn big enough to carry a person (a small species grows: it is the
// player's own, and it has to read as ridden), and the rider SITS: behind its head when it comes towards the camera, on its back,
// legs out of sight, in the other three directions.
//   rideScale(boxes)  boxes: the body it draws facing down, right, up, left [{ w, h }] -> 1 | 1.5 | 2
//   ridePlan(box, face, water, s) -> { sink, vis, half, first, feet, cut, back }  (all in map pixels, up from the line the mount stands on)
//     sink: how much of it is under the water; vis: what shows; half: half its width; first: the rider is drawn before the mount;
//     feet: the rider's foot line above the mount's; cut: how much of the rider's legs is not drawn; back: the rider's shift
//     against the way it faces
const RIDER_W = 16;
//   land (and the sky): a Pokémon carrying the player over the ground or through the air stands a size up (Sondre 2026-12-19, rides on land: the first sheet showed
//   Arcanine no bigger than the rider), 3 riders long from the side, 2.2 wide from the front, 34 tall
export function rideScale(boxes, land = false) {
  // (seen from the side a mount is at least 2.4 riders long, from the front 1.9 wide, and 24 tall)
  const L = land ? [2.2, 3, 34] : [1.9, 2.4, 24];
  const need = Math.max(
    0,
    ...boxes.map((bodyBox, i) =>
      bodyBox ? Math.max((RIDER_W * (i % 2 ? L[1] : L[0])) / Math.max(1, bodyBox.w), L[2] / Math.max(1, bodyBox.h)) : 0,
    ),
  );
  return need <= (land ? 0.95 : 1.1) ? 1 : need <= 1.6 ? 1.5 : 2;
}
// Which rows of its sheet carry the player facing down, right, up, left (the blind judges, round 4: "in side view Starmie collapses
// into a thin purple vertical sliver"). A sheet has eight rows: down, down-right, right, up-right, up, up-left, left, down-left. A
// body that is seen edge-on from the side (a star, a bat with its wings out) is drawn from its three-quarter rows there: it still
// heads the right way, and there is a back to sit on.
//   rideRows(all)  all: the eight rows' boxes [{ w, h }] -> [down, right, up, left] as row numbers
export function rideRows(all) {
  const front = Math.max(all[0]?.w || 0, all[4]?.w || 0),
    thin = (row) => !all[row] || all[row].w < front * 0.7;
  return [0, thin(2) && all[1] && all[1].w > all[2].w ? 1 : 2, 4, thin(6) && all[7] && all[7].w > all[6].w ? 7 : 6];
}
// (the rider is a big head on a small body, 23 px in all: with 7 of them cut only a head showed, "a purple tangle" with a cap in
//  it. 4 are cut now, the legs, and from the side the rider sits ON the back: the line of the mount's own outline under them,
//  box.tops, measured from its sheet over every step of its walk, so a wing that beats does not lift the rider)
export function ridePlan(box, face, water, s = 1) {
  const bodyH = box.h * s,
    bodyW = box.w * s,
    sink = water ? Math.round(Math.min(12, bodyH * 0.3)) : 0,
    vis = Math.max(6, bodyH - sink),
    side = face === 'left' || face === 'right';
  if (face === 'down')
    return { sink, vis, half: Math.max(10, Math.round(bodyW / 2)), first: true, feet: Math.round(vis - 9), cut: 0, back: 0 }; // (head and shoulders over the mount's head)
  const cut = 4,
    back = side ? Math.min(9, Math.round(bodyW * 0.2)) : 0;
  let seat = Math.round(vis * (side ? 0.56 : 0.46));
  if (side && box.tops && box.cw) {
    const cx = box.cw / 2 + ((face === 'right' ? -1 : 1) * back) / s,
      radius = Math.max(2, Math.round(4 / s)),
      heights = [];
    for (let x = Math.round(cx - radius); x <= Math.round(cx + radius); x++)
      if (box.tops[x] >= 0) heights.push((box.feet - box.tops[x]) * s);
    if (heights.length) {
      heights.sort((a, b) => a - b);
      seat = Math.round(heights[heights.length >> 1] - sink - 3);
    }
  }
  seat = Math.max(5, Math.min(Math.round(vis), seat));
  return { sink, vis, half: Math.max(10, Math.round(bodyW / 2)), first: false, feet: seat - cut, cut, back };
}
// what carries the player when no Pokémon of theirs can be shown (its picture still loading, or none of the type along): a plank
// raft on the water, a small cloud in the sky
const SPARE = {
  raft: {
    w: 32,
    h: 11,
    ramps: {
      wood: ['#f0d8a8', '#c89a5c', '#9a6c3a', '#5e3d20'],
      rope: ['#fff6d8', '#e8d49a', '#b89a5a', '#7a6234'],
      seam: ['#5e3d20', '#6e4a28', '#6e4a28', '#6e4a28'],
    },
    L: [
      [box(-14, -3.5, 14, 3.5), 'wood'],
      [any(...[-7.5, -2.5, 2.5, 7.5].map((x) => box(x - 0.4, -2.5, x + 0.4, 3.5))), 'seam'],
      [any(box(-12.5, -3.5, -11.5, 3.5), box(11.5, -3.5, 12.5, 3.5)), 'rope'],
    ],
  },
  cloud: {
    w: 36,
    h: 15,
    ramps: { puff: ['#ffffff', '#ffffff', '#e6eefc', '#a8bce4'] },
    L: [[any(ell(0, 2, 15, 4.2), circle(-8, 0, 5), circle(0, -1.5, 6), circle(8, 0.5, 4.6)), 'puff']],
  },
};
const spareCache = {};
export const sparePixels = (kind) => {
  const design = SPARE[kind];
  return render(design.L, design.w, design.h, design.ramps, 0);
};
export function spareCanvas(kind) {
  if (spareCache[kind]) return spareCache[kind];
  const picture = sparePixels(kind),
    canvas = document.createElement('canvas');
  canvas.width = picture.w;
  canvas.height = picture.h;
  canvas.getContext('2d').putImageData(new ImageData(picture.data, picture.w, picture.h), 0, 0);
  return (spareCache[kind] = canvas);
}
