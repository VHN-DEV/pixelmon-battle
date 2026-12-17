// Asterra's eight gym badges, drawn in code as pixel art (original designs; no picture files): one emblem per gym, each its own
// shape and metal, inked, lit from the top left. The blind visual review, 2026-12-06: "badges are identical coloured marbles".
// badgePixels(gymId) is plain arithmetic (it also runs in Node, to look at them without a browser); badgeCanvas() is for the page.
export const BADGE_SIZE = 24;
import { circle, ell, poly, any, all, not, mirror, bar, ngon, render, renderBig } from './pixart.js'; // (the shapes and the hand: shared with the item pictures)
const N = BADGE_SIZE;
// a ramp: [glint, light, mid, dark]
const RAMPS = {
  sky: ['#ffffff', '#bfe6ff', '#6db8f2', '#3a78c8'],
  leaf: ['#f4ffd0', '#b6e86a', '#5fb83c', '#2f7a2c'],
  sea: ['#ffffff', '#9fd8ff', '#3f8fe6', '#2450a8'],
  sand: ['#fffbe0', '#f6dc8a', '#dba94a', '#9a6a26'],
  fire: ['#fff6c0', '#ffc23c', '#f0621e', '#a8280e'],
  steel: ['#ffffff', '#dfe6ee', '#9aa6b6', '#586474'],
  mist: ['#ffffff', '#f0c8ff', '#b878e8', '#6a3aa8'],
  ice: ['#ffffff', '#dff6ff', '#8fd4f0', '#4a8cc0'],
  gold: ['#fffbe0', '#ffe58a', '#f2b632', '#b0741a'],
  pearl: ['#ffffff', '#fbf6ea', '#d8d2c2', '#9a9486'],
  ember: ['#fff6c0', '#ffe07a', '#ffb02e', '#e0701a'],
};
// each badge: layers bottom to top, [shape, ramp]
const wing = poly([
  [-1.5, 1],
  [-6, -6.5],
  [-10.4, -8.6],
  [-8.6, -3.6],
  [-10.6, -1.8],
  [-7.8, 0.6],
  [-9.2, 3.2],
  [-5.6, 3.6],
  [-6, 6],
  [-1.5, 5.6],
]); // (three feather tips, swept up and out)
const flame = any(
  all(circle(0, 2.5, 6.6), not(circle(-9.5, -3, 6.2))),
  poly([
    [-3.2, -1],
    [0.5, -10.2],
    [5.4, -0.5],
  ]),
  poly([
    [2, 0],
    [6.4, -5.2],
    [6.6, 3],
  ]),
);
const DESIGNS = {
  corriden: [
    [any(wing, mirror(wing)), 'sky'],
    [ngon(4, 4.2, Math.PI / 2), 'gold'],
    [ngon(4, 2, Math.PI / 2), 'pearl'],
  ], // Gale: two wings round a gold diamond
  fenmoor: [
    [all(circle(-4.6, -4.6, 12.4), circle(4.6, 4.6, 12.4)), 'leaf'],
    [bar(-5.5, 5.5, 5.5, -5.5, 0.55), 'gold'],
    [any(bar(-1, 1, -4.5, -0.5, 0.5), bar(1.5, -1.5, 1, -5.5, 0.5), bar(-1, 1, 0.5, 4.5, 0.5), bar(1.5, -1.5, 5.5, -1, 0.5)), 'gold'],
  ], // Thicket: a leaf, veined in gold
  saltreach: [
    [
      any(
        circle(0, 2.6, 6.8),
        poly([
          [-5.6, -1],
          [0, -10.4],
          [5.6, -1],
        ]),
      ),
      'sea',
    ],
    [all(circle(0, 2.6, 6.8), (x, y) => y > 3.2 + Math.sin(x * 0.9) * 1.3), 'pearl'],
    [circle(-2.4, 0, 1.3), 'pearl'],
  ], // Tide: a drop, a white wave in it
  thornwick: [
    [
      poly([
        [0, -9.6],
        [10, 8],
        [-10, 8],
      ]),
      'sand',
    ],
    [
      poly([
        [0, -9.6],
        [10, 8],
        [0, 8],
      ]),
      'gold',
    ],
    [bar(-10, 8.6, 10, 8.6, 1.3), 'sand'],
    [circle(0, 2.4, 1.9), 'fire'],
  ], // Dune: a pyramid, its sun-stone
  emberfall: [
    [flame, 'fire'],
    [
      all(
        flame,
        any(
          circle(0.4, 4.2, 4.1),
          poly([
            [-1.6, 2],
            [0.8, -4.6],
            [3, 2],
          ]),
        ),
      ),
      'ember',
    ],
    [circle(0.4, 5, 1.8), 'pearl'],
  ], // Cinder: a flame with a bright heart
  ironvale: [
    [ngon(6, 10, Math.PI / 6), 'steel'],
    [circle(0, 0, 5.6), 'gold'],
    [circle(0, 0, 3.3), 'steel'],
    [
      any(...Array.from({ length: 6 }, (_, i) => circle(Math.cos((i * Math.PI) / 3) * 7.7, Math.sin((i * Math.PI) / 3) * 7.7, 0.9))),
      'gold',
    ],
  ], // Rivet: a six-sided plate, a gold ring, six rivets
  mistral: [
    [all(circle(0, 0, 9.8), not(circle(4.4, -2.6, 7.6))), 'mist'],
    [
      poly([
        [5, -2.6],
        [6, 0.6],
        [9.2, 1.6],
        [6, 2.6],
        [5, 5.8],
        [4, 2.6],
        [0.8, 1.6],
        [4, 0.6],
      ]),
      'gold',
    ],
  ], // Mist: a crescent moon and a star
  frostmere: [
    [any(bar(0, -9.6, 0, 9.6, 1.25), bar(-8.3, -4.8, 8.3, 4.8, 1.25), bar(-8.3, 4.8, 8.3, -4.8, 1.25)), 'ice'],
    [ngon(6, 4.6, Math.PI / 6), 'ice'],
    [ngon(6, 2.3, Math.PI / 6), 'pearl'],
    [any(...[0, 1, 2, 3, 4, 5].map((i) => circle(Math.sin((i * Math.PI) / 3) * 9.3, -Math.cos((i * Math.PI) / 3) * 9.3, 1.4))), 'pearl'],
  ], // Rime: a six-armed snow crystal
};
export const BADGE_IDS = Object.keys(DESIGNS);
// each badge's own light (the rays behind it when it is won, its label)
export const BADGE_TINT = {
  corriden: '#8fd0ff',
  fenmoor: '#9bdc5c',
  saltreach: '#62b0f4',
  thornwick: '#f2c868',
  emberfall: '#ff9440',
  ironvale: '#c2cde0',
  mistral: '#c896f4',
  frostmere: '#a4e6f6',
};
const cache = {};
/** A badge's picture as { w, h, data } (RGBA, BADGE_SIZE square), cached; null for an unknown id. */
export function badgePixels(id) {
  if (cache[id]) return cache[id];
  const layers = DESIGNS[id];
  if (!layers) return null;
  return (cache[id] = render(layers, N, N, RAMPS, 2));
}
// a badge on a canvas (N x N); dark: its shape alone, for a badge not yet won
export function badgeCanvas(id, dark = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const picture = badgePixels(id);
  if (!picture) return canvas;
  const data = new Uint8ClampedArray(picture.data);
  // (not won yet: every painted pixel the same dark slate)
  if (dark)
    for (let offset = 0; offset < data.length; offset += 4)
      if (data[offset + 3]) {
        data[offset] = 38;
        data[offset + 1] = 44;
        data[offset + 2] = 68;
      }
  canvas.getContext('2d').putImageData(new ImageData(data, N, N), 0, 0);
  return canvas;
}
// a badge as a hero picture: three times the grain (for the moment it is won, web/adventure/badgemoment.js)
export const badgePixelsBig = (id, scale = 3) => (DESIGNS[id] ? renderBig(DESIGNS[id], N, N, RAMPS, 2, scale) : null);
/** badgePixelsBig() on a canvas; an empty BADGE_SIZE canvas for an unknown id. */
export function badgeCanvasBig(id, scale = 3) {
  const picture = badgePixelsBig(id, scale),
    canvas = document.createElement('canvas');
  if (!picture) {
    canvas.width = canvas.height = N;
    return canvas;
  }
  canvas.width = picture.w;
  canvas.height = picture.h;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(picture.data), picture.w, picture.h), 0, 0);
  return canvas;
}
