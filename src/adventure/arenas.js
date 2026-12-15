// Asterra's own battle arenas (Sondre 2026-12-06: "we need to create custom arenas for each place a battle can happen ... the
// arena should reflect the place the interaction happened in the overworld"). Data only: what each place looks like and which
// look a battle gets. The picture is painted by web/asterraarena.js (draw-only, over the engine's Cerulean court, as the
// Mewtwo encounter's cave is); the server picks the key (server/adventure.mjs startBattle), tools/advrules.mjs checks that
// every map with a battle, every trainer, gym, hook and legend resolves to a scene here.
//
// A battle's arena key: 'hl:<place>:<kind>'. place = a PLACES entry (most maps are their own place; a gym's floors share one),
// kind = how the battle came about:
//   grass (a wild Pokémon in the tall grass: the court is tall grass), surf (on the water: the court is open water),
//   fish (a bite while fishing: a jetty on your side, water on the other), dive (the sea floor), cave (a cave's own floor),
//   sky (out in the open air: the land far below through the clouds, the trainers on floating islands), trainer (the place's own ground: its path, plaza or hall), hook / legend (the place, and its
//   night when the hook happens at night: kind 'night')
// Every place has every kind it can be met in; a kind a place has no look for falls back to its 'trainer' look.
//
// A place: { name, ground, back, props, sig, fx, light, kinds }
//   ground: the floor material and its palette ('meadow', 'woods', 'marsh', 'sand', 'dune', 'rock', 'cave', 'snow', 'ash',
//           'plaza', 'wood', 'tile', 'metal', 'cloud', 'air', 'seabed', 'water')
//   back: what rises behind the far edge ('trees', 'forest', 'sea', 'cliffs', 'dunes', 'houses', 'cavewall', 'volcano',
//         'sky', 'peaks', 'gymwall', 'hall', 'reef')
//   props: what stands round the sides (trees, rocks, flowers, reeds, crystals, pines, cacti, lamps, coral, kelp, icicles, ...)
//   sig: the place's own landmarks (a windmill, a lighthouse, pylons, a bell tower, ...): drawn once, in the back or a corner
//   fx: what drifts through the air (leaves, petals, snow, ash, embers, rain, sand, bubbles, motes, mist, fireflies, wind)
//   light: the place's light (a tint over the whole picture, [r, g, b, a])
//   court: the trainer look's court marking ('path', 'ring', 'plaza', 'none'); gyms and halls: 'ring'

export const KINDS = ['grass', 'surf', 'fish', 'dive', 'cave', 'sky', 'trainer', 'night', 'legend'];

// palettes, light to dark where it matters
const PAL = {
  meadow: { base: [[104, 176, 72], [116, 188, 80], [128, 198, 88], [142, 208, 98]], mark: [84, 150, 60], hi: [172, 226, 120], tall: [[26, 78, 40], [42, 112, 52], [66, 150, 62], [108, 192, 78], [166, 228, 110]], dirt: [[196, 162, 104], [208, 176, 116], [220, 190, 132]], dirtD: [160, 126, 78] },
  woods: { base: [[64, 120, 58], [72, 132, 62], [82, 142, 68], [94, 152, 74]], mark: [48, 96, 48], hi: [128, 178, 92], tall: [[18, 56, 34], [30, 86, 44], [50, 118, 54], [84, 158, 66], [138, 200, 96]], dirt: [[132, 104, 70], [146, 116, 78], [160, 128, 88]], dirtD: [100, 76, 50] },
  dusk: { base: [[56, 74, 82], [62, 82, 90], [70, 92, 98], [80, 102, 106]], mark: [40, 56, 66], hi: [108, 136, 138], tall: [[18, 30, 44], [30, 50, 62], [46, 74, 82], [72, 108, 108], [120, 160, 150]], dirt: [[96, 88, 96], [108, 98, 106], [120, 110, 116]], dirtD: [72, 64, 74] },
  glade: { base: [[92, 160, 96], [102, 172, 104], [114, 182, 112], [126, 192, 122]], mark: [72, 134, 84], hi: [180, 230, 170], tall: [[30, 76, 62], [46, 110, 80], [70, 148, 98], [112, 190, 120], [196, 236, 186]], dirt: [[186, 168, 140], [198, 180, 152], [210, 192, 166]], dirtD: [150, 132, 108] },
  marsh: { base: [[84, 118, 70], [92, 128, 74], [102, 138, 80], [112, 146, 86]], mark: [62, 92, 56], hi: [140, 170, 100], tall: [[24, 58, 40], [38, 84, 50], [58, 114, 60], [92, 150, 74], [146, 190, 104]], dirt: [[104, 92, 64], [116, 102, 70], [128, 112, 78]], dirtD: [76, 66, 46], water: [[40, 70, 70], [52, 88, 84], [70, 108, 98], [100, 138, 120]] },
  bog: { base: [[86, 96, 74], [94, 104, 78], [104, 114, 84], [114, 122, 90]], mark: [64, 72, 58], hi: [150, 160, 112], tall: [[34, 40, 40], [52, 64, 52], [76, 92, 62], [110, 128, 78], [160, 176, 104]], dirt: [[100, 86, 70], [112, 96, 78], [124, 106, 86]], dirtD: [74, 62, 50], water: [[50, 58, 52], [62, 74, 60], [80, 94, 70], [110, 124, 88]] },
  coastgrass: { base: [[132, 186, 92], [144, 196, 100], [156, 204, 108], [168, 212, 118]], mark: [110, 160, 78], hi: [200, 232, 150], tall: [[52, 100, 56], [80, 138, 66], [116, 170, 80], [160, 204, 104], [212, 236, 150]], dirt: [[228, 210, 160], [236, 220, 172], [244, 230, 186]], dirtD: [196, 176, 128] },
  sand: { base: [[226, 200, 146], [232, 208, 156], [238, 216, 166], [244, 224, 178]], mark: [204, 176, 122], hi: [252, 240, 206], tall: [[110, 120, 60], [140, 150, 74], [170, 178, 90], [204, 206, 116], [236, 232, 160]], dirt: [[214, 186, 132], [222, 196, 142], [230, 204, 154]], dirtD: [184, 156, 104] },
  desert: { base: [[222, 172, 110], [230, 182, 120], [236, 192, 132], [242, 202, 144]], mark: [198, 146, 90], hi: [250, 222, 176], tall: [[120, 110, 54], [150, 138, 66], [182, 166, 80], [214, 196, 104], [240, 226, 146]], dirt: [[206, 156, 98], [214, 166, 108], [222, 176, 120]], dirtD: [176, 124, 76] },
  canyon: { base: [[184, 116, 80], [196, 128, 88], [206, 140, 98], [216, 152, 108]], mark: [156, 92, 64], hi: [236, 186, 140], tall: [[70, 84, 52], [98, 112, 62], [130, 140, 74], [170, 172, 96], [214, 210, 136]], dirt: [[176, 112, 76], [188, 124, 86], [198, 134, 94]], dirtD: [140, 84, 58] },
  quarry: { base: [[150, 146, 138], [160, 156, 148], [170, 166, 158], [182, 178, 170]], mark: [122, 118, 112], hi: [208, 204, 196], tall: [[60, 92, 56], [84, 122, 66], [112, 152, 78], [150, 186, 98], [200, 222, 140]], dirt: [[168, 150, 124], [178, 160, 134], [188, 170, 144]], dirtD: [134, 118, 96] },
  mirror: { base: [[118, 170, 150], [128, 180, 158], [138, 190, 168], [150, 200, 178]], mark: [96, 146, 130], hi: [196, 232, 216], tall: [[40, 84, 86], [60, 116, 108], [88, 150, 130], [130, 190, 160], [196, 232, 210]], dirt: [[190, 186, 196], [202, 198, 208], [214, 210, 220]], dirtD: [150, 146, 160] },
  volcano: { base: [[92, 70, 62], [102, 78, 68], [112, 86, 74], [124, 96, 82]], mark: [70, 52, 48], hi: [150, 118, 98], tall: [[50, 40, 36], [76, 60, 50], [110, 84, 60], [150, 112, 70], [196, 150, 84]], dirt: [[120, 92, 76], [132, 102, 84], [144, 112, 92]], dirtD: [84, 62, 52], lava: [[150, 30, 10], [220, 80, 20], [255, 160, 40], [255, 230, 120]] },
  cliff: { base: [[118, 164, 96], [128, 174, 102], [138, 182, 110], [150, 192, 118]], mark: [98, 140, 82], hi: [184, 220, 150], tall: [[40, 86, 56], [62, 118, 66], [92, 152, 78], [134, 188, 100], [190, 226, 146]], dirt: [[176, 166, 146], [188, 178, 158], [198, 190, 170]], dirtD: [140, 130, 112] },
  sky: { base: [[236, 242, 252], [242, 246, 254], [248, 250, 255], [255, 255, 255]], mark: [204, 218, 240], hi: [255, 255, 255], tall: [[150, 176, 222], [180, 202, 236], [208, 224, 246], [232, 240, 252], [255, 255, 255]], dirt: [[210, 220, 238], [220, 228, 244], [230, 236, 250]], dirtD: [176, 190, 220] },
  snow: { base: [[226, 234, 244], [234, 240, 248], [240, 245, 252], [248, 251, 255]], mark: [196, 210, 230], hi: [255, 255, 255], tall: [[70, 104, 110], [96, 136, 136], [130, 168, 160], [176, 204, 196], [226, 240, 236]], dirt: [[196, 206, 222], [206, 216, 232], [216, 224, 240]], dirtD: [160, 174, 198] },
  cave: { base: [[76, 74, 82], [84, 82, 90], [92, 90, 98], [102, 100, 108]], mark: [58, 56, 64], hi: [128, 126, 136], dirt: [[96, 88, 82], [104, 96, 90], [114, 106, 98]], dirtD: [70, 64, 60], crystal: 'blue' },
  crystal: { base: [[60, 66, 96], [66, 74, 106], [74, 82, 116], [84, 92, 128]], mark: [44, 48, 76], hi: [120, 140, 190], dirt: [[80, 84, 112], [88, 92, 122], [98, 102, 132]], dirtD: [56, 60, 86], crystal: 'cyan' },
  ruin: { base: [[176, 140, 96], [186, 150, 104], [196, 160, 112], [206, 170, 122]], mark: [150, 114, 76], hi: [226, 196, 150], dirt: [[164, 128, 88], [174, 138, 96], [184, 148, 104]], dirtD: [130, 98, 66], crystal: 'gold' },
  ore: { base: [[86, 72, 66], [96, 80, 72], [106, 88, 78], [116, 96, 86]], mark: [64, 52, 48], hi: [146, 122, 104], dirt: [[110, 90, 76], [120, 98, 82], [130, 106, 90]], dirtD: [78, 62, 54], crystal: 'rust' },
  lavacave: { base: [[70, 54, 52], [78, 60, 56], [88, 66, 60], [98, 74, 66]], mark: [52, 38, 38], hi: [130, 96, 80], dirt: [[96, 70, 60], [106, 78, 66], [116, 86, 72]], dirtD: [66, 48, 42], crystal: 'ember', lava: [[150, 30, 10], [220, 80, 20], [255, 160, 40], [255, 230, 120]] },
  icecave: { base: [[150, 182, 210], [160, 192, 218], [172, 202, 226], [184, 212, 234]], mark: [122, 154, 186], hi: [224, 240, 252], dirt: [[140, 170, 200], [150, 180, 208], [160, 190, 216]], dirtD: [108, 138, 170], crystal: 'ice' },
  victory: { base: [[92, 84, 72], [102, 92, 80], [112, 102, 88], [122, 112, 96]], mark: [70, 64, 54], hi: [150, 138, 118], dirt: [[112, 100, 84], [122, 110, 92], [132, 120, 100]], dirtD: [82, 72, 60], crystal: 'gold' },
  sea: { water: [[10, 52, 110], [16, 74, 140], [26, 100, 168], [44, 130, 192], [84, 170, 214], [160, 214, 236]], foam: [230, 246, 252] },
  lagoon: { water: [[12, 86, 120], [20, 112, 146], [32, 140, 170], [56, 170, 190], [104, 204, 208], [176, 236, 230]], foam: [236, 250, 250] },
  lake: { water: [[16, 54, 84], [24, 74, 106], [36, 96, 126], [56, 122, 146], [96, 158, 172], [160, 204, 210]], foam: [214, 236, 240] },
  pond: { water: [[28, 62, 58], [38, 80, 70], [52, 100, 82], [74, 124, 98], [110, 156, 120], [170, 200, 160]], foam: [210, 230, 200] },
  icewater: { water: [[30, 70, 110], [44, 92, 136], [62, 120, 160], [92, 152, 186], [140, 192, 214], [206, 232, 244]], foam: [244, 250, 255] },
  seabed: { base: [[46, 96, 120], [52, 106, 128], [60, 116, 136], [70, 126, 144]], mark: [34, 76, 100], hi: [110, 170, 180], dirt: [[56, 110, 130], [62, 118, 138], [70, 126, 146]], dirtD: [40, 86, 108] },
  town: { base: [[178, 170, 160], [188, 180, 170], [196, 188, 178], [206, 198, 188]], mark: [150, 142, 132], hi: [224, 218, 208], dirt: [[168, 160, 150], [178, 170, 160], [188, 180, 170]], dirtD: [134, 126, 118] },
  townwarm: { base: [[200, 168, 132], [208, 178, 140], [216, 186, 150], [224, 196, 160]], mark: [170, 138, 104], hi: [238, 214, 184], dirt: [[190, 158, 122], [198, 166, 130], [206, 176, 140]], dirtD: [156, 124, 92] },
  townslate: { base: [[120, 124, 132], [128, 132, 140], [138, 142, 150], [148, 152, 160]], mark: [96, 100, 108], hi: [176, 180, 188], dirt: [[132, 128, 124], [140, 136, 132], [150, 146, 140]], dirtD: [100, 96, 92] },
  townsnow: { base: [[214, 222, 232], [222, 228, 238], [230, 236, 244], [238, 242, 250]], mark: [180, 192, 208], hi: [255, 255, 255], dirt: [[176, 168, 160], [186, 178, 170], [196, 188, 180]], dirtD: [140, 132, 124] },
  wood: { base: [[150, 108, 70], [160, 116, 76], [170, 124, 82], [180, 134, 90]], mark: [112, 78, 50], hi: [204, 160, 110], dirt: [[150, 108, 70], [160, 116, 76], [170, 124, 82]], dirtD: [112, 78, 50] },
  lab: { base: [[214, 222, 226], [222, 228, 232], [228, 234, 238], [236, 240, 244]], mark: [186, 196, 204], hi: [250, 252, 254], dirt: [[200, 208, 214], [208, 216, 222], [216, 222, 228]], dirtD: [170, 180, 188] },
  steelroom: { base: [[110, 118, 128], [118, 126, 136], [126, 134, 144], [136, 144, 154]], mark: [80, 88, 98], hi: [176, 186, 198], dirt: [[100, 106, 114], [108, 114, 122], [116, 122, 130]], dirtD: [72, 78, 86] },
};
// a gym's or hall's room colours: floor tiles (a, b), grout, the court's lines, the walls, the banner
const ROOM = {
  corriden: { a: [196, 222, 240], b: [176, 206, 232], grout: [140, 170, 200], line: [255, 255, 255], wall: [[96, 126, 170], [120, 152, 196], [150, 182, 220]], banner: [90, 170, 230], open: true },
  fenmoor: { a: [132, 106, 70], b: [120, 96, 62], grout: [90, 70, 44], line: [200, 232, 120], wall: [[40, 70, 40], [56, 96, 50], [80, 128, 62]], banner: [150, 200, 60] },
  saltreach: { a: [206, 230, 236], b: [186, 216, 226], grout: [140, 180, 196], line: [60, 140, 220], wall: [[40, 96, 140], [56, 120, 166], [80, 150, 190]], banner: [50, 130, 220] },
  thornwick: { a: [214, 176, 120], b: [200, 162, 108], grout: [168, 128, 82], line: [120, 70, 40], wall: [[130, 86, 54], [158, 110, 70], [186, 138, 92]], banner: [190, 120, 60] },
  emberfall: { a: [80, 56, 52], b: [70, 48, 46], grout: [40, 26, 26], line: [255, 150, 60], wall: [[50, 30, 30], [80, 44, 38], [116, 60, 46]], banner: [230, 90, 40] },
  ironvale: { a: [150, 158, 168], b: [134, 142, 152], grout: [92, 100, 110], line: [250, 200, 60], wall: [[62, 70, 82], [86, 94, 108], [112, 120, 134]], banner: [170, 180, 196] },
  mistral: { a: [196, 170, 226], b: [178, 150, 212], grout: [130, 100, 170], line: [255, 220, 250], wall: [[60, 40, 100], [86, 60, 136], [116, 88, 170]], banner: [220, 110, 200] },
  frostmere: { a: [214, 234, 246], b: [196, 222, 240], grout: [150, 190, 220], line: [110, 180, 240], wall: [[110, 150, 190], [140, 178, 214], [176, 206, 234]], banner: [120, 200, 250] },
  petra: { a: [150, 136, 118], b: [138, 124, 106], grout: [100, 88, 74], line: [220, 190, 130], wall: [[86, 74, 62], [112, 98, 82], [140, 124, 104]], banner: [150, 120, 80] },
  morrow: { a: [58, 52, 74], b: [50, 44, 66], grout: [30, 26, 42], line: [190, 140, 255], wall: [[26, 20, 40], [40, 32, 60], [60, 48, 86]], banner: [120, 60, 160] },
  bryn: { a: [190, 210, 226], b: [172, 196, 216], grout: [120, 150, 180], line: [80, 160, 240], wall: [[150, 164, 182], [176, 190, 206], [206, 218, 230]], banner: [60, 120, 200] },
  ottilie: { a: [142, 100, 82], b: [128, 88, 72], grout: [86, 56, 46], line: [255, 200, 90], wall: [[70, 44, 40], [100, 62, 52], [134, 86, 66]], banner: [180, 60, 50] },
  frontier: { a: [226, 236, 238], b: [210, 224, 228], grout: [160, 184, 192], line: [60, 190, 200], wall: [[70, 110, 130], [96, 140, 160], [130, 172, 190]], banner: [60, 190, 200] },
  rental: { a: [214, 176, 132], b: [200, 162, 120], grout: [150, 112, 78], line: [255, 220, 120], wall: [[110, 60, 50], [140, 80, 62], [172, 108, 80]], banner: [220, 80, 60] },
  mirror: { a: [218, 224, 240], b: [200, 208, 230], grout: [150, 160, 196], line: [190, 210, 255], wall: [[64, 72, 110], [90, 100, 142], [124, 134, 176]], banner: [170, 190, 255] },
  calder: { a: [236, 230, 214], b: [222, 214, 196], grout: [180, 168, 140], line: [240, 200, 72], wall: [[150, 140, 120], [186, 176, 152], [222, 212, 188]], banner: [240, 200, 72] },
  spire: { a: [214, 208, 226], b: [198, 192, 214], grout: [150, 144, 172], line: [250, 230, 160], wall: [[100, 92, 130], [130, 122, 160], [166, 158, 194]], banner: [200, 180, 240] },
  windmill: { a: [170, 128, 84], b: [156, 116, 76], grout: [110, 80, 52], line: [230, 210, 170], wall: [[110, 80, 56], [140, 104, 72], [170, 130, 92]], banner: [210, 70, 60] },
  tower: { a: [120, 124, 120], b: [108, 112, 108], grout: [76, 80, 76], line: [200, 220, 140], wall: [[70, 74, 70], [94, 98, 92], [120, 124, 116]], banner: [210, 70, 60] },
  foundry: { a: [96, 90, 86], b: [86, 80, 76], grout: [56, 50, 48], line: [255, 170, 60], wall: [[54, 48, 46], [76, 68, 62], [102, 92, 84]], banner: [210, 70, 60] },
  wreck: { a: [104, 82, 62], b: [94, 74, 56], grout: [60, 46, 36], line: [150, 200, 210], wall: [[44, 54, 60], [62, 74, 80], [84, 98, 102]], banner: [60, 110, 130] },
  shrine: { a: [96, 150, 166], b: [86, 138, 156], grout: [56, 100, 120], line: [200, 250, 240], wall: [[30, 70, 96], [44, 96, 120], [64, 124, 146]], banner: [120, 220, 210] },
  lab: { a: [226, 232, 236], b: [214, 222, 228], grout: [180, 190, 198], line: [90, 160, 220], wall: [[170, 184, 196], [196, 208, 218], [222, 230, 236]], banner: [90, 160, 220] },
};

// The places. Most maps are their own place; MAP_PLACE below maps the rest (a gym's floors, the league's rooms) onto one.
export const PLACES = {
  // ---- the south
  brackwater: { name: 'Brackwater', ground: 'meadow', pal: 'coastgrass', back: 'sea', water: 'sea', props: ['bushes', 'flowers', 'fence', 'lamps'], sig: ['cottages', 'pier'], ids: ['rowboat', 'nets'], fx: ['gulls'], court: 'path', kinds: ['grass', 'surf', 'fish', 'trainer', 'night'] },
  lab: { name: "Prof. Alden's Lab", ground: 'tile', room: 'lab', back: 'gymwall', props: ['shelves', 'plants'], sig: ['machines'], court: 'ring', kinds: ['trainer'] },
  route1: { name: 'Route 1 "Reedpath"', pondStyle: 'bank', ground: 'meadow', pal: 'meadow', back: 'trees', water: 'pond', props: ['trees', 'flowers', 'reeds'], sig: ['signpost'], fx: ['butterflies'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  route2: { name: 'Route 2 "Hollow Way"', ground: 'woods', pal: 'woods', back: 'forest', water: 'lake', props: ['trees', 'mushrooms', 'stumps'], sig: ['hollowlog'], fx: ['leaves'], court: 'path', kinds: ['grass', 'surf', 'fish', 'trainer', 'night'] },
  corriden: { name: 'Corriden City', ground: 'plaza', pal: 'town', back: 'houses', water: 'lake', props: ['lamps', 'planters'], sig: ['windvanes'], fx: ['wind'], court: 'plaza', roofs: [[70, 120, 190], [200, 90, 70], [90, 150, 110]], kinds: ['grass', 'surf', 'fish', 'trainer', 'night'] },
  corriden_garden: { name: 'Hidden Garden', ground: 'meadow', pal: 'glade', back: 'hedge', props: ['flowers', 'topiary'], sig: ['bench'], fx: ['petals'], court: 'path', kinds: ['trainer', 'night'] },
  corriden_gym: { name: 'Corriden Gym', ground: 'tile', room: 'corriden', back: 'skygym', props: [], fx: ['wind'], court: 'ring', kinds: ['trainer'] },
  echohollow: { name: 'Echo Hollow', ids: ['crystalcluster', 'stalagmites'], ground: 'cave', pal: 'cave', back: 'cavewall', water: 'lake', props: ['rocks', 'stalagmites', 'crystals'], fx: ['drips'], court: 'none', kinds: ['cave', 'fish', 'trainer', 'night'] },
  echohollow_crystal: { name: 'Crystal Grotto', ground: 'cave', pal: 'crystal', back: 'cavewall', water: 'lake', props: ['crystals', 'crystals', 'stalagmites'], fx: ['motes'], court: 'none', kinds: ['cave', 'fish', 'trainer', 'night'] },
  route3: { name: 'Route 3 "Breezeway Fields"', pondStyle: 'hay', grassLayout: 'rows', ground: 'meadow', pal: 'meadow', back: 'hills', water: 'pond', props: ['flowers', 'bushes', 'fence'], sig: ['windmill'], fx: ['wind', 'petals'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  route3_windmill: { name: 'The Windmill', ground: 'wood', room: 'windmill', back: 'gymwall', props: ['crates', 'sacks'], sig: ['gears'], fx: ['dust'], court: 'none', kinds: ['trainer'] },
  mossgrove: { name: 'Mossgrove Woods', ground: 'woods', pal: 'woods', back: 'forest', water: 'pond', props: ['trees', 'mushrooms', 'ferns'], sig: ['shrine'], fx: ['leaves', 'motes'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  sparkfield: { name: 'Sparkfield Substation', ground: 'meadow', pal: 'meadow', back: 'hills', water: 'pond', props: ['fence', 'rocks'], sig: ['pylons', 'transformer'], fx: ['sparks'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  duskhollow: { name: 'Duskhollow', ground: 'woods', pal: 'dusk', back: 'forest', water: 'pond', props: ['deadtrees', 'graves', 'mushrooms'], sig: ['moon'], fx: ['fireflies', 'mist'], court: 'path', light: [40, 20, 80, 0.22], kinds: ['grass', 'fish', 'trainer', 'night'] },
  sourmire: { name: 'Sourmire Bog', pondStyle: 'bog', grassLayout: 'hummocks', ground: 'marsh', pal: 'bog', back: 'forest', water: 'pond', props: ['reeds', 'lilypads', 'deadtrees'], sig: ['cauldron'], fx: ['mist', 'bubbles'], court: 'path', light: [60, 90, 40, 0.12], kinds: ['grass', 'fish', 'trainer', 'night'] },
  wyrmscale: { name: 'Wyrmscale Canyon', ground: 'rock', pal: 'canyon', back: 'cliffs', water: 'lake', props: ['rocks', 'bones'], sig: ['arch'], fx: ['wind'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  breakstone: { name: 'Breakstone Quarry', ground: 'rock', pal: 'quarry', back: 'cliffs', water: 'pond', props: ['rocks', 'boulders', 'crates'], sig: ['crane'], fx: ['dust'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  mirrormere: { name: 'Mirrormere', ground: 'meadow', pal: 'mirror', back: 'mirrorlake', water: 'lake', props: ['flowers', 'crystals', 'reeds'], sig: ['standingstones'], fx: ['motes'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  glimmerglade: { name: 'Glimmer Glade', ground: 'meadow', pal: 'glade', back: 'forest', water: 'pond', props: ['flowers', 'mushrooms', 'trees'], sig: ['fairyring'], fx: ['motes', 'petals'], court: 'path', light: [200, 160, 255, 0.08], kinds: ['grass', 'fish', 'trainer', 'night'] },
  fenmoor: { name: 'Fenmoor', ground: 'wood', pal: 'wood', back: 'treehouses', water: 'pond', props: ['lanterns', 'ferns', 'trees'], sig: ['bigtree'], fx: ['leaves', 'fireflies'], court: 'plaza', kinds: ['trainer', 'night'] },
  fenmoor_gym: { name: 'Fenmoor Gym', ground: 'tile', room: 'fenmoor', back: 'canopy', props: ['ferns', 'mushrooms'], sig: ['webs'], fx: ['leaves'], court: 'ring', kinds: ['trainer'] },
  route4: { name: 'Route 4 "Rainmere Marsh"', ground: 'marsh', pal: 'marsh', back: 'forest', water: 'lake', props: ['reeds', 'lilypads', 'trees'], sig: ['boardwalk'], fx: ['rain'], court: 'path', light: [60, 80, 110, 0.14], kinds: ['grass', 'surf', 'fish', 'trainer', 'night'] },
  route4_tower: { name: 'Rain Tower', ground: 'tile', room: 'tower', back: 'gymwall', props: ['pipes', 'crates'], sig: ['tanks'], fx: ['drips'], court: 'none', kinds: ['trainer'] },
  route5: { name: 'Route 5 "Gullwing Coast"', ground: 'sand', pal: 'sand', back: 'sea', water: 'sea', props: ['palms', 'shells', 'rocks'], sig: ['lighthouse'], fx: ['gulls'], court: 'path', kinds: ['grass', 'surf', 'fish', 'trainer', 'night'] },
  saltreach: { name: 'Saltreach City', ground: 'plaza', pal: 'townwarm', back: 'harbour', water: 'sea', props: ['lamps', 'crates', 'barrels'], sig: ['lighthouse', 'boats'], fx: ['gulls'], court: 'plaza', roofs: [[230, 110, 80], [80, 160, 200], [240, 200, 90]], kinds: ['trainer', 'fish', 'night'] },
  saltreach_gym: { name: 'Saltreach Gym', ground: 'tile', room: 'saltreach', back: 'poolgym', props: ['buoys'], fx: ['bubbles'], court: 'ring', kinds: ['trainer'] },
  route6: { name: 'Route 6 "Brine Channel"', ids: ['sandbar', 'sandbar'], ground: 'water', water: 'sea', back: 'sea', props: ['rocks', 'buoys'], sig: ['islet'], fx: ['gulls', 'spray'], court: 'none', kinds: ['surf', 'fish', 'trainer', 'dive', 'night'] },
  sunkenreef: { name: 'Sunken Reef', ground: 'seabed', pal: 'seabed', back: 'reef', props: ['coral', 'kelp', 'coralhead', 'reefrock', 'tablecoral'], sig: ['lightrays', 'reefarch'], fx: ['bubbles', 'fish'], court: 'none', light: [20, 80, 140, 0.18], kinds: ['dive', 'trainer'] },
  sunkenreef_wreck: { name: 'The Wreck', ground: 'wood', room: 'wreck', back: 'wreck', props: ['barrels', 'kelp'], sig: ['portholes'], fx: ['bubbles'], court: 'none', light: [20, 80, 140, 0.2], kinds: ['trainer'] },
  sunkenreef_shrine: { name: 'Reef Shrine', ground: 'tile', room: 'shrine', back: 'reef', props: ['coral', 'kelp'], sig: ['lightrays'], fx: ['bubbles'], court: 'ring', light: [20, 80, 140, 0.18], kinds: ['trainer'] },
  pearlcove: { name: 'Pearlcove', ground: 'sand', pal: 'sand', back: 'cove', water: 'lagoon', props: ['palms', 'shells', 'rocks'], sig: ['huts'], fx: ['gulls'], court: 'path', kinds: ['grass', 'surf', 'fish', 'trainer', 'night'] },
  route7: { name: 'Route 7 "Sunscour Desert"', ground: 'sand', pal: 'desert', back: 'dunes', water: 'lagoon', props: ['cacti', 'rocks', 'bones'], sig: ['ruins'], fx: ['sand'], court: 'path', light: [255, 170, 80, 0.08], kinds: ['grass', 'fish', 'trainer', 'night'] },
  duneruins: { name: 'Dune Ruins', ground: 'cave', pal: 'ruin', back: 'ruinwall', water: 'lagoon', props: ['pillars', 'urns', 'rocks'], sig: ['glyphs'], fx: ['dust'], court: 'none', kinds: ['cave', 'fish', 'trainer', 'night'] },
  thornwick: { name: 'Thornwick', ground: 'plaza', pal: 'townwarm', back: 'adobe', water: 'lagoon', props: ['cacti', 'awnings', 'urns'], sig: ['well'], fx: ['sand'], court: 'plaza', roofs: [[210, 140, 90], [190, 110, 70], [230, 170, 110]], kinds: ['trainer', 'night'] },
  thornwick_gym: { name: 'Thornwick Gym', ground: 'sand', room: 'thornwick', pal: 'desert', back: 'pitwall', props: ['boulders', 'pillars'], fx: ['sand'], court: 'ring', kinds: ['trainer'] },
  // ---- the north
  route8: { name: 'Route 8 "Scorch Ridge"', ground: 'ash', pal: 'volcano', back: 'volcano', water: 'lake', props: ['rocks', 'vents', 'deadtrees'], sig: ['lavafalls'], fx: ['ash', 'embers'], court: 'path', light: [255, 100, 40, 0.08], kinds: ['grass', 'fish', 'trainer', 'night'] },
  cinderhorn: { name: 'Mt. Cinderhorn', ground: 'cave', pal: 'lavacave', back: 'cavewall', water: 'lake', props: ['rocks', 'vents', 'crystals'], sig: ['lavapools'], fx: ['embers'], court: 'none', light: [255, 90, 30, 0.1], kinds: ['cave', 'fish', 'trainer', 'legend', 'night'] },
  emberfall: { name: 'Emberfall', ids: ['lavaplanter', 'lavaplanter'], ground: 'plaza', pal: 'townslate', back: 'hotsprings', water: 'lake', props: ['lamps', 'steamvents', 'rocks'], sig: ['volcanopeak'], fx: ['steam', 'embers'], court: 'plaza', roofs: [[150, 60, 50], [110, 70, 60], [170, 90, 60]], kinds: ['trainer', 'night'] },
  emberfall_gym: { name: 'Emberfall Gym', ground: 'tile', room: 'emberfall', back: 'forgewall', props: ['braziers', 'vents'], sig: ['lavachannels'], fx: ['embers'], court: 'ring', kinds: ['trainer'] },
  rustvein: { name: 'Rustvein Mine', ground: 'cave', pal: 'ore', back: 'minewall', water: 'lake', props: ['carts', 'beams', 'crystals'], sig: ['rails'], fx: ['dust'], court: 'none', kinds: ['cave', 'fish', 'trainer', 'night'] },
  ironvale: { name: 'Ironvale City', ground: 'plaza', pal: 'townslate', back: 'factories', water: 'lake', props: ['lamps', 'crates', 'pipes'], sig: ['chimneys'], fx: ['smoke'], court: 'plaza', roofs: [[90, 96, 110], [130, 80, 60], [70, 90, 120]], kinds: ['trainer', 'night'] },
  ironvale_foundry: { name: 'Ironvale Foundry', ground: 'metal', room: 'foundry', pal: 'steelroom', back: 'forgewall', props: ['crates', 'pipes'], sig: ['crucible'], fx: ['sparks'], court: 'none', kinds: ['trainer'] },
  ironvale_gym: { name: 'Ironvale Gym', ground: 'metal', room: 'ironvale', pal: 'steelroom', back: 'gearwall', props: ['pipes', 'crates'], sig: ['gears'], fx: ['sparks'], court: 'ring', kinds: ['trainer'] },
  route9: { name: 'Route 9 "Gale Cliffs"', ground: 'meadow', pal: 'cliff', back: 'skyedge', water: 'lake', props: ['rocks', 'bushes', 'pines'], sig: ['cairn'], fx: ['wind'], court: 'path', kinds: ['grass', 'fish', 'trainer', 'night'] },
  mistral: { name: 'Mistral Heights', ground: 'plaza', pal: 'town', back: 'belltower', water: 'lake', props: ['lamps', 'planters', 'chimes'], sig: [], fx: ['mist', 'petals'], court: 'plaza', roofs: [[120, 90, 170], [90, 110, 170], [170, 110, 160]], kinds: ['trainer', 'night'] },
  mistral_gym: { name: 'Mistral Gym', ground: 'tile', room: 'mistral', back: 'void', props: ['orbs'], sig: ['floattiles'], fx: ['motes'], court: 'ring', kinds: ['trainer'] },
  route10: { name: 'Route 10 "Cloudway"', ground: 'air', pal: 'sky', back: 'sky', props: ['cloudpuffs'], sig: ['floatrocks'], fx: ['wind'], court: 'none', kinds: ['sky', 'fish', 'trainer', 'night'] },
  stormcrest: { name: 'Highcrest Spire', ground: 'rock', pal: 'quarry', back: 'stormsky', props: ['rocks', 'rods'], sig: ['spire'], fx: ['wind', 'rain'], court: 'path', light: [60, 70, 120, 0.16], kinds: ['sky', 'fish', 'trainer', 'legend', 'night'] },
  route11: { name: 'Route 11 "Hoarfrost Pass"', ground: 'snow', pal: 'snow', back: 'peaks', water: 'icewater', props: ['pines', 'rocks', 'icicles'], sig: ['cabin'], fx: ['snow'], court: 'path', kinds: ['grass', 'surf', 'fish', 'trainer', 'night'] },
  hoarfrostcave: { name: 'Hoarfrost Cavern', ground: 'cave', pal: 'icecave', back: 'icewall', water: 'icewater', props: ['icicles', 'crystals', 'rocks'], sig: ['frozenfall'], fx: ['snow', 'motes'], court: 'none', kinds: ['cave', 'fish', 'trainer', 'legend', 'night'] },
  frostmere: { name: 'Frostmere', ids: ['trough', 'trough'], ground: 'plaza', pal: 'townsnow', back: 'snowtown', water: 'icewater', props: ['pines', 'lamps', 'snowmen'], sig: ['aurora'], fx: ['snow'], court: 'plaza', roofs: [[170, 60, 60], [60, 110, 160], [80, 130, 90]], kinds: ['trainer', 'night'] },
  frostmere_gym: { name: 'Frostmere Gym', ground: 'tile', room: 'frostmere', back: 'icewall', props: ['icicles', 'crystals'], fx: ['snow'], court: 'ring', kinds: ['trainer'] },
  victoryroad: { name: 'Victory Road', floor: 'terraces', ground: 'cave', pal: 'victory', back: 'cavewall', water: 'lake', props: ['boulders', 'rocks', 'torches'], sig: ['statues'], fx: ['dust'], court: 'none', kinds: ['surf', 'cave', 'fish', 'trainer', 'night'] },
  crownspire: { name: 'Crown Spire', ground: 'tile', room: 'spire', back: 'hall', props: ['braziers', 'statues'], sig: ['shrine'], fx: ['motes'], court: 'ring', kinds: ['trainer', 'night', 'legend'] },
  league_petra: { name: "Petra's Stone Hall", ground: 'tile', room: 'petra', back: 'hall', props: ['pillars', 'boulders', 'braziers'], fx: ['dust'], court: 'ring', kinds: ['trainer'] },
  league_morrow: { name: "Morrow's Candle Hall", ground: 'tile', room: 'morrow', back: 'hall', props: ['candles', 'crystals'], fx: ['motes'], court: 'ring', light: [60, 30, 110, 0.2], kinds: ['trainer'] },
  league_bryn: { name: "Bryn's Waterfall Hall", ground: 'tile', room: 'bryn', back: 'waterfallhall', props: ['pillars', 'fountains'], fx: ['spray'], court: 'ring', kinds: ['trainer'] },
  league_ottilie: { name: "Ottilie's Dragon Temple", ground: 'tile', room: 'ottilie', back: 'hall', props: ['braziers', 'spires'], sig: ['dragonstatue'], fx: ['embers'], court: 'ring', kinds: ['trainer'] },
  league_champion: { name: "The Champion's Room", ground: 'tile', room: 'calder', back: 'hall', props: ['braziers', 'statues'], sig: ['throne'], fx: ['motes'], court: 'ring', kinds: ['trainer'] },
  // ---- Farwind Isle, the Battle Frontier (the post-game, 2026-12-10): the island and its four halls
  farwind: { name: 'Farwind Isle', ground: 'sand', pal: 'sand', back: 'sea', water: 'sea', props: ['palms', 'rocks', 'lamps'], sig: ['pier'], fx: ['wind', 'gulls'], court: 'path', kinds: ['fish', 'trainer', 'night'] },
  farwind_tower: { name: 'Windward Tower', ground: 'tile', room: 'frontier', back: 'hall', props: ['pillars', 'braziers'], sig: ['statues'], fx: ['wind'], court: 'ring', kinds: ['trainer'] },
  farwind_rental: { name: 'Rental Hall', ground: 'tile', room: 'rental', back: 'gymwall', props: ['shelves', 'plants'], sig: ['machines'], court: 'ring', kinds: ['trainer'] },
  farwind_longroad: { name: 'The Long Road', ground: 'meadow', pal: 'cliff', back: 'skyedge', props: ['rocks', 'bushes', 'pines'], sig: ['cairn'], fx: ['wind'], court: 'path', kinds: ['trainer'] },
  farwind_mirror: { name: 'Mirror Hall', ground: 'tile', room: 'mirror', back: 'hall', props: ['crystals', 'orbs'], fx: ['motes'], court: 'ring', kinds: ['trainer'] },
};
// the maps that share a place (a gym's floors; a town's buildings never hold a battle, but a hook or a bot might start one there)
export const MAP_PLACE = { corriden_gym_2f: 'corriden_gym', corriden_gym_3f: 'corriden_gym', fenmoor_gym_canopy: 'fenmoor_gym', thornwick_gym_b1: 'thornwick_gym' };   // (Farwind Isle and its halls are their own places since 2026-12-10)
// the legends' own spots (post-game): the crater, the summit, the deep ice
export const LEGEND_PLACE = { legend_ember: 'cinderhorn', legend_storm: 'stormcrest', legend_frost: 'hoarfrostcave', legend_sky: 'stormcrest' };

export const placeOf = map => (PLACES[map] ? map : MAP_PLACE[map] && PLACES[MAP_PLACE[map]] ? MAP_PLACE[map] : PLACES[String(map).replace(/_(center|mart|house\d|bikeshop|bath|tower|foundry|wreck|shrine|windmill|garden|crystal|gym(_\w+)?)$/, '')] ? String(map).replace(/_(center|mart|house\d|bikeshop|bath|tower|foundry|wreck|shrine|windmill|garden|crystal|gym(_\w+)?)$/, '') : null);
// the arena key for a battle on a map: what kind of battle it is picks the look (a kind the place has no look for: its trainer look)
export function arenaFor(map, kind = 'trainer') {
  const p = placeOf(map) || 'route1', P = PLACES[p], k = P.kinds.includes(kind) ? kind : kind === 'night' || kind === 'legend' ? 'trainer' : kind === 'grass' && P.kinds.includes('cave') ? 'cave' : 'trainer';
  return `hl:${p}:${k}`;
}
// the scene a key stands for: the place's recipe, its palettes resolved, and the kind
export function sceneOf(key) {
  const m = /^hl:([a-z0-9_]+):([a-z]+)$/.exec(String(key || '')); if (!m || !PLACES[m[1]] || !KINDS.includes(m[2])) return null;
  let P = PLACES[m[1]];
  // up in the sky (a flying mount's wild encounters): a cloud-top ledge under the place's own sky, whatever the ground below
  if (m[2] === 'sky' && P.ground !== 'air') P = { ...P, ground: 'air', pal: 'sky', court: 'none', props: ['cloudpuffs'], sig: (P.sig || []).filter(g => /spire|floatrocks|moon/.test(g)), back: /sky|void/.test(P.back) ? P.back : 'sky', roofs: null };
  return { key, place: m[1], kind: m[2], ...P, palName: P.pal || 'meadow', pal: PAL[P.pal] || PAL.meadow, room: P.room ? ROOM[P.room] : null, roomKey: P.room || null, waterPal: PAL[P.water] || PAL.sea, seabed: PAL.seabed };
}
export const isAsterraArena = key => typeof key === 'string' && key.startsWith('hl:');
