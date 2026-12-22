// Engine patch 41-picture-arenas: six arenas painted as one picture each, by poke2darena.com (used with its owner's permission). They are
// module arenas like the engine's own latest ones (Mt. Chimney): the module lays the picture where those paint their floor, and the
// engine does the rest (marks of moves, sizes, the turning phone). tools/arenas/poke2darena.js makes the pictures, a wide one and an
// upright one each; what their floors do when moves strike them (burn, break) is the page's: src/offline/js/field.js.

/** Where the pictures are: <file>-wide.webp and <file>-upright.webp. */
var PB_PICTURE_ARENA_DIR = 'assets/arena/poke2darena/';
/**
 * The arenas by key. wide, upright: the floor in the picture, px [x, y, width, height], as the tool prints it. tone: what the picture fades
 * to at its edge, painted past it. light: how bright the Pokémon are lit (1: as they are drawn). debris: the chips and dust that blows
 * throw up from the floor, dark to light and in between.
 */
var PB_PICTURE_ARENAS = {
  grassstadium: {
    name: 'Grass Stadium',
    file: 'grass',
    wide: [271, 319, 960, 479],
    upright: [271, 319, 479, 960],
    tone: [24, 74, 44],
    light: 1,
    debris: [
      [52, 74, 34],
      [74, 116, 48],
      [168, 206, 112],
      [110, 84, 56],
    ],
  },
  forestclearing: {
    name: 'Forest Clearing',
    file: 'forest',
    wide: [284, 304, 960, 477],
    upright: [284, 304, 477, 960],
    tone: [10, 46, 34],
    light: 0.96,
    debris: [
      [78, 56, 36],
      [118, 86, 54],
      [214, 178, 122],
      [142, 108, 70],
    ],
  },
  seasidedeck: {
    name: 'Seaside Deck',
    file: 'seaside',
    wide: [275, 291, 960, 467],
    upright: [275, 291, 467, 960],
    tone: [22, 118, 196],
    light: 1,
    debris: [
      [82, 54, 36],
      [124, 86, 58],
      [214, 176, 126],
      [162, 120, 82],
    ],
  },
  volcaniccrater: {
    name: 'Volcanic Crater',
    file: 'volcanic',
    wide: [275, 304, 960, 469],
    upright: [275, 304, 469, 960],
    tone: [70, 16, 12],
    light: 0.92,
    debris: [
      [40, 32, 34],
      [70, 56, 56],
      [150, 126, 118],
      [96, 78, 76],
    ],
  },
  frozenrink: {
    name: 'Frozen Rink',
    file: 'ice',
    wide: [279, 294, 960, 527],
    upright: [279, 294, 527, 960],
    tone: [214, 232, 248],
    light: 1,
    debris: [
      [104, 158, 204],
      [146, 196, 232],
      [240, 250, 255],
      [190, 224, 246],
    ],
  },
  unownruins: {
    name: 'Unown Ruins',
    file: 'ruins',
    wide: [282, 298, 960, 514],
    upright: [282, 298, 612, 862],
    tone: [186, 152, 82],
    light: 0.97,
    debris: [
      [88, 74, 58],
      [124, 106, 84],
      [212, 190, 142],
      [158, 136, 106],
    ],
  },
};
/** How long a wide floor is, px of the arena, before a battle asks for more room (patch 02): as Mt. Chimney's. */
var PB_PICTURE_FLOOR_LENGTH = 480;

/** The arenas as the engine lists them. */
function pbPictureArenaList() {
  return Object.entries(PB_PICTURE_ARENAS).map(([key, { name }]) => ({ key, name }));
}

/** The arenas' layouts as the engine keeps them: by key, a function that puts the floor's size in F0, for the way F0 is held. */
function pbPictureLayouts() {
  return Object.fromEntries(
    Object.entries(PB_PICTURE_ARENAS).map(([key, { wide, upright }]) => [
      key,
      () => {
        let scale = PB_PICTURE_FLOOR_LENGTH / wide[2],
          [, , width, height] = F0.landscape ? wide : upright;
        Object.assign(
          F0,
          { worldW: Math.round(width * scale), worldH: Math.round(height * scale) },
          F0.landscape ? { zoom: [2.6, 4.6], koZoom: 5.2 } : { zoom: [2.6, 4.4], koZoom: 5 },
        );
      },
    ]),
  );
}

/** Loads an arena's two pictures into the engine's assets (Yr). */
async function pbLoadPictureArena(key) {
  let [wide, upright] = await Promise.all(
    ['wide', 'upright'].map((way) => NJ(`${PB_PICTURE_ARENA_DIR}${PB_PICTURE_ARENAS[key].file}-${way}.webp`)),
  );
  (Yr.arena ||= {})[key] = { wide, upright };
}

/** The arenas as the engine's module arenas ($S1's definitions). */
function pbPictureModules() {
  let modules = Object.entries(PB_PICTURE_ARENAS).map(([key, { tone, light, debris, wide, upright }]) => [
    key,
    {
      id: key,
      light,
      pal: { debris },
      kerbW: 0,
      marking: false,
      court: () => tone,
      surround: () => tone,
      /** Lays the picture, its floor on the arena's (the context's origin is the floor's corner). */
      bake(context, { land, W, H }) {
        let picture = Yr.arena[key][land ? 'wide' : 'upright'],
          [x, y, width, height] = land ? wide : upright,
          across = W / width,
          down = H / height;
        context.imageSmoothingQuality = 'high';
        context.drawImage(picture, -x * across, -y * down, picture.naturalWidth * across, picture.naturalHeight * down);
      },
    },
  ]);
  return Object.fromEntries(modules);
}
