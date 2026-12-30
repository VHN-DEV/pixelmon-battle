// Pokémon that fought in front and back sprites (showdown.js) until a fan's Pokémon Mystery Dungeon sheet of them was found
// (docs/can-tai-pmd.txt has the links; the downloads are in docs/pmd-tai-ve):
//   throh          Throh, by PowerCristal: five directions, the left-facing ones; the others are their mirror images
//   ampharos-mega  Mega Ampharos, by SnazThePMUGuy after the games' own Ampharos: from the front, the back and the side only
//   grimmsnarl-gmax  Gigantamax Grimmsnarl, by P1nkKecleon: whole SpriteCollab sheets, in public/assets/sprites as they are
// Out of the first two's few poses posing.js makes the animations the engine plays, at PMD's own pace; those they have no pose for
// are made of the standing one. The shiny sheets are the normal ones in the shiny colours of the sprites they fought in before.
//
// Run from the repository root: node tools/sprites/fan-sheets.js [name ...]   (it writes all of theirs again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { markerGrid, readMarkers, bakeSheet, writeJsonEntry, addToAnimData } = require('./sheets');
const { findSprites, groundPoint } = require('./powercristal');
const { commonShadow } = require('./showdown');
const { PUBLIC, makeAnimations } = require('./posing');
const { readAnimData } = require('../../scripts/import-pmd-variants');

const TABLE = path.join(PUBLIC, 'adventure/anims.json');
const BG_TOLERANCE = 24; // (summed RGB distance: the sheets' backgrounds are not quite flat)
const MUZZLE = 0.4; // how far down a drawing the face reaches
const FEET = 0.05; // how far up its body the middle of its shadow is
/** The engine's directions, by row, each as the one of a sheet it shows and whether that is mirrored. */
const FIVE = [['Down'], ['DownLeft', true], ['Left', true], ['UpLeft', true], ['Up'], ['UpLeft'], ['Left'], ['DownLeft']];
const THREE = [['Down'], ['Left', true], ['Left', true], ['Left', true], ['Up'], ['Left'], ['Left'], ['Left']];

/** Blows and the like out of drawings by name; `px`: a share of its height. Timing, blow and way ahead: as posing.js has them. */
const frames = (names, moves = {}) =>
  names.map((name, i) => ({ name, ...Object.fromEntries(Object.entries(moves).map(([key, all]) => [key, all[i]])) }));
const LUNGE = [0, -0.08, 0.08, 0.24, 0.28, 0.25, 0.17, 0.09, 0.03, 0];
const LEAP = [0, 0.1, 0.26, 0.4, 0.48, 0.48, 0.4, 0.26, 0.1, 0];

const SHEETS = {
  throh: {
    file: 'thorh_pmd_custom_sprites_by_powercristal_d58q2i7.png',
    dex: '0538',
    key: 'throh',
    rows: FIVE,
    directions: ['Down', 'Up', 'Left', 'DownLeft', 'UpLeft'],
    groups: {
      idle: { region: [86, 21, 130, 190], names: ['stand'] },
      move: { region: [138, 21, 272, 190], names: ['left', 'pass', 'right'] },
      attack: { region: [274, 20, 376, 226], names: ['bent', 'raised', 'slam'] },
      special: { region: [382, 27, 476, 200], names: ['open', 'palm'] },
      hurt: { region: [2, 136, 64, 273], names: ['hurt'] },
      sleep: { region: [0, 70, 82, 103], names: ['asleep', 'snore'], isSame: true },
    },
    // its face and its hands are red, and so are its toes
    skin: ['222,90,90', '172,49,49', '98,24,24'],
    shiny: {
      '197,189,172': '189,206,173',
      '238,230,213': '222,239,214',
      '148,139,131': '123,132,107',
      '41,41,32': '41,41,41',
      '57,57,57': '82,82,82',
      '222,90,90': '239,115,41',
      '172,49,49': '165,82,33',
      '98,24,24': '99,49,24',
    },
    animations: {
      Walk: { durations: [8, 8, 8, 8], poses: frames(['left', 'pass', 'right', 'pass']) },
      Attack: {
        durations: [2, 4, 1, 1, 1, 2, 2, 2, 2, 4],
        rush: 1,
        hit: 3,
        ret: 6,
        poses: frames(['bent', 'raised', 'raised', 'slam', 'slam', 'slam', 'slam', 'pass', 'stand', 'stand'], { ahead: LUNGE }),
      },
      Strike: {
        durations: [3, 5, 2, 2, 1, 2, 3, 2, 2],
        rush: 1,
        hit: 5,
        ret: 6,
        poses: frames(['bent', 'bent', 'raised', 'raised', 'raised', 'slam', 'slam', 'bent', 'stand'], {
          ahead: [0, 0, 0.05, 0.14, 0.22, 0.27, 0.24, 0.12, 0],
          up: [0, 0, 0.2, 0.32, 0.18, 0, 0, 0, 0],
        }),
      },
      Double: {
        durations: [2, 2, 2, 2, 2, 2, 3, 3, 3, 2, 3, 2, 2, 2, 2, 2],
        poses: frames(
          [
            'open',
            'open',
            'palm',
            'palm',
            'palm',
            'palm',
            'open',
            'raised',
            'raised',
            'slam',
            'slam',
            'slam',
            'slam',
            'bent',
            'stand',
            'stand',
          ],
          { ahead: [-0.08, -0.12, 0.07, 0.17, 0.2, 0.12, 0.03, -0.07, -0.1, 0.08, 0.2, 0.22, 0.16, 0.09, 0.04, 0] },
        ),
      },
      Shoot: {
        durations: [2, 3, 6, 2, 2, 2, 2, 2, 2, 2],
        hit: 2,
        ret: 4,
        poses: frames(['open', 'open', 'open', 'palm', 'palm', 'palm', 'palm', 'palm', 'open', 'stand'], {
          ahead: [0, 0, -0.04, 0.07, 0.1, 0.09, 0.1, 0.06, 0.02, 0],
        }),
      },
      Charge: {
        durations: Array(10).fill(2),
        hit: 5,
        ret: 9,
        poses: frames(Array(10).fill('bent')).map((pose, i) => ({ ...pose, tremble: i % 2 })),
      },
      Hop: {
        durations: [2, 1, 2, 3, 4, 4, 3, 2, 1, 2],
        hit: 9,
        poses: frames(['bent', ...Array(8).fill('raised'), 'bent'], { up: LEAP }),
      },
      Hurt: { durations: [2, 8], poses: frames(['hurt', 'hurt'], { ahead: [-0.04, -0.07] }) },
      Sleep: { durations: [30, 35], rows: 1, poses: frames(['asleep', 'snore']) },
    },
  },
  'ampharos-mega': {
    file: 'mega_ampharos_sprite_by_snazthepmuguy_d8yc87f.png',
    dex: '0181-0001',
    key: 'ampharosmega',
    rows: THREE,
    directions: ['Down', 'Up', 'Left'],
    groups: {
      sleep: { region: [1, 10, 55, 46], names: ['asleep', 'snore'], isSame: true },
      idle: { region: [57, 8, 138, 115], names: ['bent', 'stand', 'up'] },
      move: { region: [140, 8, 218, 115], names: ['left', 'pass', 'right'] },
    },
    muzzle: ['248,240,0', '216,176,0'],
    shiny: {
      '248,240,0': '255,197,238',
      '216,176,0': '213,164,197',
      '176,136,0': '180,123,156',
      '160,104,0': '180,123,156',
      '248,240,88': '255,197,238',
      '248,128,88': '123,180,246',
      '208,56,0': '49,106,238',
      '152,0,0': '8,57,197',
    },
    animations: {
      Walk: { durations: [8, 8, 8, 8], poses: frames(['left', 'pass', 'right', 'pass']) },
      Shoot: {
        durations: [2, 3, 6, 2, 2, 2, 2, 2, 2, 2],
        hit: 2,
        ret: 4,
        poses: frames(['bent', 'bent', 'bent', 'stand', 'stand', 'stand', 'stand', 'stand', 'stand', 'stand'], {
          ahead: [0, 0, -0.04, 0.07, 0.1, 0.09, 0.1, 0.06, 0.02, 0],
          lean: [0, 0, 0, 8, 11, 10, 11, 7, 3, 0],
        }),
      },
      Charge: {
        durations: Array(10).fill(2),
        hit: 5,
        ret: 9,
        poses: frames(Array(10).fill('bent')).map((pose, i) => ({ ...pose, tremble: i % 2 })),
      },
      Hurt: { durations: [2, 8], poses: frames(['up', 'up'], { ahead: [-0.04, -0.07], lean: [-5, -9] }) },
      Sleep: { durations: [30, 35], rows: 1, poses: frames(['asleep', 'snore']) },
    },
  },
};

const mean = (points) => ({
  x: Math.round(points.reduce((sum, p) => sum + p.x, 0) / points.length),
  y: Math.round(points.reduce((sum, p) => sum + p.y, 0) / points.length),
});
const mirrored = (w, p) => ({ x: w - 1 - p.x, y: p.y });

/**
 * Where a drawing's body has its middle, its mouth and its hands, round the ground point. With `skin` (its face and hands are that
 * colour) the hands are what is of it at the sides, and the face what is of it in between; with `muzzle` (its face alone is that
 * colour, but for its body lower down) the face is what is of it above; else, and from behind, the head is its top.
 */
function marksOf({ pixels, y0, y1 }, ground, size, { skin, muzzle = [] }) {
  const all = pixels.map((p) => ({ x: p.x - ground.x, y: p.y - ground.y, colour: p.rgb.join() })),
    center = { x: 0, y: -Math.round(size / 2) },
    top = all.filter((p) => p.y < -size * 0.6 && p.y >= -size),
    bare = skin ? all.filter((p) => skin.includes(p.colour) && p.y < -size * 0.2) : [],
    isFace = (p) => Math.abs(p.x) <= size * 0.28 && p.y >= -size,
    face = skin
      ? bare.filter((p) => isFace(p) && p.y < -size * 0.45)
      : all.filter((p) => muzzle.includes(p.colour) && p.y + ground.y < y0 + (y1 - y0) * MUZZLE),
    hand = (isRight) => {
      const own = bare.filter((p) => !isFace(p) && p.x > 0 === isRight);
      return own.length ? mean(own) : { x: Math.round(size * (isRight ? 0.25 : -0.25)), y: center.y };
    };
  return { center, head: mean(face.length > 4 ? face : top.length ? top : all), lh: hand(false), rh: hand(true) };
}

/** How wide it stands: its lowest rows. */
const feetWidth = ({ pixels, y0, y1 }) => {
  const xs = pixels.filter((p) => p.y > y1 - (y1 - y0) * 0.15).map((p) => p.x);
  return Math.max(...xs) - Math.min(...xs) + 1;
};

/** The drawings of a sheet by name, each by the sheet's direction ([name][direction]) as posing.js takes one. */
function drawingsOf({ file, groups, directions, skin, muzzle, shiny }) {
  const img = readPng(path.join(PUBLIC, '../docs/pmd-tai-ve', file)),
    bg = img.data.slice(0, 3),
    isInk = (x, y) => bg.reduce((sum, v, c) => sum + Math.abs(img.data[(y * img.width + x) * 4 + c] - v), 0) > BG_TOLERANCE;
  const found = {};
  for (const [group, { region, names, isSame }] of Object.entries(groups)) {
    const ways = isSame ? 1 : directions.length,
      sprites = findSprites(img, isInk, region);
    if (sprites.length !== names.length * ways)
      throw new Error(
        `${file} ${group}: ${sprites.length} drawings, not ${names.length * ways}: ${sprites.map((s) => [s.x0, s.y0, s.x1, s.y1].join()).join(' | ')}`,
      );
    names.forEach((name, n) => (found[name] = directions.map((_, d) => sprites[isSame ? n : d * names.length + n])));
  }
  // its body stays where it is from one drawing of a direction to the next
  const refs = found.stand.map((sprite) => ({ sprite, ground: groundPoint(sprite, null) })),
    size = found.stand[0].y1 - found.stand[0].y0 + 1;
  const still = (sprite, d) => {
    const w = sprite.x1 - sprite.x0 + 1,
      h = sprite.y1 - sprite.y0 + 1,
      feet = groundPoint(sprite, refs[d]),
      looks = { normal: new Uint8Array(w * h * 4), shiny: new Uint8Array(w * h * 4) };
    for (const { x, y, rgb } of sprite.pixels) {
      const at = ((y - sprite.y0) * w + x - sprite.x0) * 4;
      looks.normal.set([...rgb, 255], at);
      looks.shiny.set([...(shiny[rgb.join()]?.split(',').map(Number) || rgb), 255], at);
    }
    const ground = { x: feet.x - sprite.x0, y: feet.y - sprite.y0 - Math.round(size * FEET) },
      marks = marksOf(sprite, feet, size, { skin, muzzle });
    for (const key of Object.keys(marks)) marks[key] = { x: marks[key].x + feet.x - sprite.x0, y: marks[key].y + feet.y - sprite.y0 };
    return { w, h, looks, ground, marks };
  };
  return {
    size,
    feet: feetWidth(found.stand[0]),
    drawn: Object.fromEntries(Object.entries(found).map(([name, all]) => [name, all.map(still)])),
  };
}

/** A drawing turned round. */
function turned({ w, h, looks, ground, marks }) {
  const flip = (px) => {
    const out = new Uint8Array(px.length);
    for (let i = 0; i < w * h; i++) out.set(px.subarray(i * 4, i * 4 + 4), (i - (i % w) + w - 1 - (i % w)) * 4);
    return out;
  };
  return {
    w,
    h,
    looks: { normal: flip(looks.normal), shiny: flip(looks.shiny) },
    ground: mirrored(w, ground),
    marks: { center: mirrored(w, marks.center), head: mirrored(w, marks.head), lh: mirrored(w, marks.rh), rh: mirrored(w, marks.lh) },
  };
}

/** Writes the frame size of a Pokémon's Idle where the builder shows it, and its height there. */
function tellSpecies(key, { w, h }, tall) {
  const file = path.join(PUBLIC, 'adventure/species.json'),
    species = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(species[key], { idleH: h, idleVis: tall, icon: { ...species[key].icon, w, h } });
  fs.writeFileSync(file, JSON.stringify(species));
}

function make(name) {
  const sheet = SHEETS[name],
    { dex, key, rows, directions, animations } = sheet,
    { size, feet, drawn } = drawingsOf(sheet),
    names = Object.keys(drawn);
  const facing = rows.map(([direction, isTurned]) =>
    names.map((n) => {
      const still = drawn[n][directions.indexOf(direction)];
      return isTurned ? turned(still) : still;
    }),
  );
  const px = (part = 0) => Math.round(size * part);
  const own = Object.fromEntries(
    Object.entries(animations).map(([anim, { poses, ...timing }]) => [
      anim,
      {
        ...timing,
        poses: poses.map(({ name: n, ahead, up, lean = 0, tremble = 0 }) => ({
          still: names.indexOf(n),
          ahead: px(ahead) + tremble,
          up: px(up),
          lean,
        })),
      },
    ]),
  );
  const shadow = commonShadow(),
    stand = names.indexOf('stand');
  for (const folder of ['assets/sprites', 'baked2/shiny']) fs.rmSync(path.join(PUBLIC, folder, dex), { recursive: true, force: true });
  fs.rmSync(path.join(PUBLIC, 'baked2/shiny', `${dex}.json`), { force: true });
  const anims = {
    ...makeAnimations(
      dex,
      facing.map((row) => [row[stand]]),
      { size, shadow, skip: Object.keys(own) },
    ),
    ...makeAnimations(dex, facing, { size, shadow, animations: own }),
  };
  const shadowSize = Math.max(0, Math.round((feet * 0.42 - 6) / 3)),
    xml = path.join(PUBLIC, 'assets/sprites', dex, 'AnimData.xml');
  fs.writeFileSync(
    xml,
    `<?xml version="1.0" ?>\n<AnimData>\n\t<ShadowSize>${Math.min(2, shadowSize)}</ShadowSize>\n\t<Anims>\n\t</Anims>\n</AnimData>\n`,
  );
  for (const [anim, line] of Object.entries(anims)) addToAnimData(xml, anim, line);
  writeJsonEntry(TABLE, dex, { shadowSize, anims });
  tellSpecies(key, anims.Idle, size);
  console.log(`${name} ${dex}: ${size} px tall, ${Object.keys(anims).length} animations`);
}

// ---------- Gigantamax Grimmsnarl ----------

const GRIMMSNARL = '0861-0001';
/** Its colours in its shiny look; the gem on its chest has the clouds' red, but turns blue where they stay red. */
const GRIMMSNARL_SHINY = {
  '110,104,152': '221,215,223',
  '70,64,122': '163,157,165',
  '54,49,54': '67,63,69',
  '20,216,138': '199,52,175',
  '38,134,89': '152,53,133',
};
const GEM_SHINY = { '247,24,82': '85,134,201', '169,26,55': '66,86,172', '255,156,173': '160,200,235' };
const GEM_BELOW = 5; // px under its head marker, at least: its eyes and mouth are higher
const GEM_LEAST = 6; // px large, at least

/** The places (offsets in the picture's data) of the gem in one frame: the red closed in by its body, below its head. */
function gemOf(img, offsets, { w, h }, col, row) {
  const place = (x, y) => ((row * h + y) * img.width + col * w + x) * 4,
    colour = (x, y) =>
      x < 0 || y < 0 || x >= w || y >= h || !img.data[place(x, y) + 3] ? null : img.data.subarray(place(x, y), place(x, y) + 3).join(),
    { head } = readMarkers(offsets, w, h, col, row),
    seen = new Set(),
    gem = [];
  for (let y0 = 0; y0 < h; y0++)
    for (let x0 = 0; x0 < w; x0++) {
      if (!GEM_SHINY[colour(x0, y0)] || seen.has(place(x0, y0))) continue;
      const patch = [[x0, y0]];
      let isOpen = false;
      seen.add(place(x0, y0));
      for (const [px, py] of patch)
        for (const [x, y] of [
          [px + 1, py],
          [px - 1, py],
          [px, py + 1],
          [px, py - 1],
        ]) {
          if (!colour(x, y)) isOpen = true;
          else if (GEM_SHINY[colour(x, y)] && !seen.has(place(x, y))) (seen.add(place(x, y)), patch.push([x, y]));
        }
      if (!isOpen && patch.length >= GEM_LEAST && y0 >= head.y + GEM_BELOW) gem.push(...patch.map(([x, y]) => place(x, y)));
    }
  return gem;
}

/** Fills the few single pixels its artist left empty inside its body (not those between two black lines) with a colour beside them. */
function mendHoles(img) {
  const at = (x, y) =>
    img.data[(y * img.width + x) * 4 + 3] ? img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join() : null;
  let mended = 0;
  for (let y = 1; y < img.height - 1; y++)
    for (let x = 1; x < img.width - 1; x++) {
      const beside = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)],
        body = beside.filter((colour) => colour && colour !== '0,0,0');
      if (at(x, y) || !beside.every(Boolean) || body.length < 3) continue;
      img.data.set([...body[0].split(',').map(Number), 255], (y * img.width + x) * 4);
      mended++;
    }
  return mended;
}

/** Its table of animations, and its shiny sheets out of the normal ones. */
function makeGrimmsnarl() {
  const dir = path.join(PUBLIC, 'assets/sprites', GRIMMSNARL),
    shinyDir = path.join(PUBLIC, 'baked2/shiny', GRIMMSNARL),
    { anims } = readAnimData(fs.readFileSync(path.join(dir, 'AnimData.xml'), 'utf8'), (file) => fs.existsSync(path.join(dir, file))),
    markers = {};
  fs.rmSync(shinyDir, { recursive: true, force: true });
  fs.mkdirSync(shinyDir, { recursive: true });
  for (const [name, { w, h, copyOf }] of Object.entries(anims)) {
    if (copyOf) continue;
    const [img, offsets, shadow] = ['Anim', 'Offsets', 'Shadow'].map((kind) => readPng(path.join(dir, `${name}-${kind}.png`))),
      mended = mendHoles(img),
      out = { ...img, data: Uint8Array.from(img.data) },
      paint = (at, colours) => out.data.set(colours[img.data.subarray(at, at + 3).join()]?.split(',').map(Number) || [], at);
    if (mended) writePng(path.join(dir, `${name}-Anim.png`), img);
    for (let at = 0; at < out.data.length; at += 4) if (out.data[at + 3]) paint(at, GRIMMSNARL_SHINY);
    for (let row = 0; row < img.height / h; row++)
      for (let col = 0; col < img.width / w; col++) for (const at of gemOf(img, offsets, { w, h }, col, row)) paint(at, GEM_SHINY);
    writePng(path.join(shinyDir, `${name}.png`), bakeSheet(out, w, h));
    markers[name] = { offs: markerGrid(offsets, w, h), shad: markerGrid(shadow, w, h) };
  }
  fs.writeFileSync(`${shinyDir}.json`, JSON.stringify(markers));
  // (its file says 2, the largest SpriteCollab has: too small a shadow for a giant 107 px tall)
  // (the site's own table has the Gigantamax forms too: the ranked battles read them there)
  for (const table of [TABLE, path.join(PUBLIC, 'assets/sprites/anims.json')]) writeJsonEntry(table, GRIMMSNARL, { shadowSize: 4, anims });
  console.log(`grimmsnarl-gmax ${GRIMMSNARL}: ${Object.keys(anims).length} animations`);
}

const MAKERS = { ...Object.fromEntries(Object.keys(SHEETS).map((name) => [name, () => make(name)])), 'grimmsnarl-gmax': makeGrimmsnarl };
/** Everybody whose sheets are made here, by name: { dex }. */
const FAN_SHEETS = { ...SHEETS, 'grimmsnarl-gmax': { dex: GRIMMSNARL } };

module.exports = { FAN_SHEETS };
if (require.main === module) for (const name of process.argv[2] ? process.argv.slice(2) : Object.keys(MAKERS)) MAKERS[name]();
