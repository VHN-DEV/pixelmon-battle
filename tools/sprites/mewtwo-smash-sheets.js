// XxAlexsmashxX's three Mewtwo sheets (kept in docs/smash, not in git), which mewtwo-smash.js and mewtwo-megas.js cut their poses out of
// and mewtwo-smash-fx.js its effects: their pictures, the colours of their background and its panels, and what the body's colours on them
// become in PMD's. And what both tools cut a pose with.
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { markerGrid } = require('./sheets');
const { ROOT, cutPose, smashSheet } = require('./smash-poses');

const SHEETS = {
  normal: { img: smashSheet('mewtwo_sprite_sheet_credits_desc_by_xxalexsmashxx_dll671a.png'), background: ['112,154,209', '79,118,176'] },
  addons: { img: smashSheet('mewtwo_sprite_sheet_addons_credits_desc_by_xxalexsmashxx_dll67xl.png'), background: ['112,154,209'] },
  shadow: { img: smashSheet('shadow_mewtwo_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcguz.png'), background: ['86,65,142'] },
};

const EYE = '135,63,135';
const CRYSTAL = {
  '253,202,108': '255,216,96', '255,204,111': '255,216,96', '253,162,66': '253,162,66', '255,165,69': '253,162,66',
  '216,98,0': '203,115,52', '214,95,0': '203,115,52', '151,68,0': '151,68,0', '246,246,246': '255,255,255', '140,83,141': EYE,
}; // prettier-ignore
/** The Shadow sheet's greys, by their brightest channel, to PMD Shadow Mewtwo's. */
const GREYS = [[77, '71,94,117'], [62, '60,74,98'], [50, '52,58,85'], [40, '41,48,66'], [28, '33,38,53'], [0, '0,0,0']]; // prettier-ignore

const isGrey = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) <= 14 && Math.max(r, g, b) <= 110;
/** What a colour of the Shadow sheet ('r,g,b') is on PMD's Shadow Mewtwo, or nothing where it is no part of the body. */
function shadowColour(colour) {
  const channels = colour.split(',').map(Number);
  return CRYSTAL[colour] || (isGrey(...channels) ? GREYS.find(([from]) => Math.max(...channels) >= from)[1] : undefined);
}
/** Every colour it gives. */
const SHADOW_BODY = [...Object.values(CRYSTAL), ...GREYS.map(([, colour]) => colour)];

/**
 * The middle of a pose's trunk: the body's centroid, each pixel counting as much as the body is thick there, so that a tail or an arm
 * swung out does not shift Mewtwo.
 */
function trunk({ w, h, body }) {
  let layer = body, x = 0, y = 0, sum = 0;
  while (layer.some(Boolean)) {
    layer.forEach((on, i) => on && ((x += i % w), (y += Math.floor(i / w)), sum++));
    const inside = layer;
    layer = inside.map((on, i) => on && i % w > 0 && i % w < w - 1 && inside[i - 1] && inside[i + 1] && inside[i - w] && inside[i + w] ? 1 : 0);
  }
  return { x: x / sum, y: y / sum };
}

/** The head's pixels: a little behind and above the eye, or where none is seen (from behind) under the top of the body. */
function head(px, w, h, { eye, left }) {
  if (eye) return [[eye.x + (left ? 1.5 : -1.5), eye.y - 2]];
  const top = [];
  for (let i = 0; i < w * h && top.length < 12; i++) if (px[i * 4 + 3]) top.push([i % w, Math.floor(i / w) + 4]);
  return top;
}

/**
 * What buildPose (smash-poses.js) cuts a row of frames with.
 * @param {(frame: object) => { img: object, eyes: Array }} drawing  a frame's picture in the sprite's colours, and its eyes: [x, y, their
 *   colour on the sheet, the sprite's]
 * @param {{ isBody: (colour: string) => boolean, scale: number, eyes: string[] }} look  which colours are the body's; how many times their
 *   size on the sheet the poses are, where a frame does not say so itself; and the eyes' colours, put back where the shrinking lost them,
 *   the last of them on top. (A frame in which no eye is seen says where it would be: `eye`, [x, y] on the sheet.)
 */
const posesOf = (drawing, { isBody, scale: usual, eyes: order }) => (frames, behind, { viewer }) =>
  frames.map((frame) => {
    const { img, eyes } = drawing(frame), { scale = usual } = frame, small = (v) => Math.floor((v + 0.5) * scale);
    const face = eyes.filter(([, y, colour]) => colour !== '0,183,239' || y < frame.box[3] * 0.35), mean = (i) => face.reduce((sum, e) => sum + e[i], 0) / face.length;
    const at = frame.eye ? frame.eye.map((v, i) => v - frame.box[i]) : face.length ? [mean(0), mean(1)] : null;
    const eye = at && { x: (at[0] + 0.5) * scale, y: (at[1] + 0.5) * scale };
    const pose = cutPose({ img, toColour: (colour) => colour, isBody, head }, [0, 0, img.width, img.height], { ...frame, base: frame.base - frame.box[1], scale, eye });
    for (const [x, y, colour, to] of [...eyes].sort((a, b) => order.indexOf(a[2]) - order.indexOf(b[2]))) pose.px.set([...to.split(',').map(Number), 255], (small(y) * pose.w + small(x)) * 4);
    return { ...pose, centroid: trunk(pose), ...(viewer && eye && { head: { x: eye.x, y: eye.y - 2 } }) };
  });

/** A PMD sprite as buildPose takes it, and its line in the Adventure's table: { species, table, pmdSheet, pmdMarkers }. */
function pmdSprite(dex) {
  const species = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/adventure/anims.json'), 'utf8'))[dex];
  const picture = (anim, kind) => readPng(path.join(ROOT, `public/assets/sprites/${dex}/${anim}-${kind}.png`));
  const markers = (anim, kind) => markerGrid(picture(anim, kind), species.anims[anim].w, species.anims[anim].h);
  return { species, table: species.anims, pmdSheet: (anim) => picture(anim, 'Anim'), pmdMarkers: (anim) => ({ offs: markers(anim, 'Offsets'), shad: markers(anim, 'Shadow') }) };
}

module.exports = { SHEETS, EYE, SHADOW_BODY, shadowColour, posesOf, pmdSprite };
