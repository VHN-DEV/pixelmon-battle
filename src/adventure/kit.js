// web/adventure/kit.js (made by PokeArena/research/asterra-assets/kit/gen/export_game.py; do not edit by hand): the Asterra
// asset kit, single-object sprites Sondre accepted (2026-12-02: "I've looked over all the assets ... they look all good").
// kitFor(map, o, i) -> { img, w, h, flip, flat } for a map object that has a kit sprite, else null (the code drawing stays).
// Same rules as the review mock-ups (kit/gen/area_mock.py resolve()). Original art only: no branded looks.
export const KIT_SIZES = {
  'saltreach_gym/valve_wheel_frame': [62, 80],
  'saltreach_gym/gauge_tanks_panel': [148, 87],
  'saltreach_gym/crate_wood': [32, 36],
  'saltreach_gym/crate_small': [20, 20],
  'saltreach_gym/mooring_bollard': [22, 34],
  'saltreach_gym/rope_coil': [28, 18],
  'saltreach_gym/lantern_wall': [14, 28],
  'saltreach_gym/lantern_hanging': [22, 34],
  'saltreach_gym/dock_bridge_section': [46, 48],
  'saltreach_gym/dock_stair_rail': [46, 72],
  'saltreach_gym/stone_stair_flight': [38, 48],
  'saltreach_gym/pipe_elbow': [23, 24],
  'fenmoor_gym/fen_ladder': [22, 64],
  'fenmoor_gym/bell_flower': [28, 36],
  'fenmoor_gym/glow_mushrooms': [23, 20],
  'fenmoor_gym/gym_statue_leaf': [32, 49],
  'corriden_gym/wall_fan_front': [48, 48],
  'corriden_gym/wall_fan_side': [20, 45],
  'corriden_gym/weather_vane': [24, 48],
  'corriden_gym/sky_stair': [48, 50],
  'corriden_gym/gym_statue_wing': [31, 32],
  'home/bookshelf': [59, 74],
  'home/wall_clock': [26, 26],
  'home/tv_on_stand': [50, 48],
  'home/low_shelf': [29, 26],
  'home/potted_plant_leafy': [44, 71],
  'home/dining_table': [62, 50],
  'home/chair_wood': [15, 30],
  'home/rug_red': [108, 60],
  'home/bed_single': [58, 90],
  'home/door_mat': [62, 28],
  'home/wall_picture': [16, 20],
  'home/window_wood': [40, 30],
  'healing_house/healing_counter': [120, 32],
  'healing_house/pc_terminal': [30, 48],
  'healing_house/potted_shrub_tall': [32, 64],
  'healing_house/waiting_bench': [56, 25],
  'healing_house/round_rug_leaf': [61, 40],
  'shop/shop_counter': [110, 40],
  'shop/goods_shelf_tall': [48, 75],
  'shop/display_shelf_low': [57, 41],
  'shop/produce_baskets': [36, 19],
  'shop/grain_sacks': [32, 23],
  'shop/hanging_herbs': [40, 23],
  'shop/door_mat_olive': [62, 26],
  'corriden_gym_2f/wind_turbine': [37, 56],
  'corriden_gym_3f/fan_pillar': [24, 37],
  'corriden_gym_3f/crown_pedestal': [24, 40],
  'corriden_gym_3f/stairwell_down': [32, 32],
  'fenmoor_gym_canopy/twig_nest': [48, 38],
  'thornwick_gym/sand_urn': [21, 29],
  'thornwick_gym/gym_statue_sand': [22, 42],
  'emberfall_gym/forge_hearth': [32, 40],
  'emberfall_gym/anvil': [20, 20],
  'emberfall_gym/ore_rock_ember': [24, 23],
  'emberfall_gym/minecart': [32, 34],
  'emberfall_gym/crate_stack': [34, 48],
  'emberfall_gym/gym_statue_flame': [21, 48],
  'ironvale_gym/molten_vat': [37, 40],
  'ironvale_gym/press_machine': [38, 48],
  'ironvale_gym/gym_statue_gear': [26, 48],
  'lab/lab_cabinet': [34, 56],
  'lab/lab_table': [48, 28],
  'lab/lab_machine': [32, 39],
  'corriden_house3/toy_train': [24, 13],
  'corriden_house3/toy_horse': [15, 17],
  'corriden_house3/toy_blocks': [19, 16],
  'corriden_house2/parcel_pile': [27, 24],
  'corriden_house2/rug_blue': [64, 34],
  'saltreach_bikeshop/bicycle': [32, 22],
  'saltreach_house1/fishing_net_pile': [46, 26],
  'saltreach_house1/rope_hanging': [16, 31],
  'pearlcove/palm_tall': [31, 64],
  'pearlcove/palm_short': [32, 40],
  'route4/reeds': [12, 21],
  'route4/reeds_tall': [17, 26],
  'route4/bog_lily': [30, 16],
  'route4/lily_pads': [29, 16],
  'saltreach/lantern_harbour': [11, 39],
  'saltreach/stall_fish': [32, 31],
  'saltreach/stall_fruit': [32, 32],
  'saltreach/stall_flowers': [32, 32],
  'corriden/lantern_town': [11, 32],
  'corriden/fountain_round': [58, 48],
  'corriden/planter_flowers': [15, 16],
  'corriden/flag_banner': [12, 40],
  'corriden/windmill': [32, 53],
  'corriden/pumpkins': [20, 16],
  'corriden/signpost': [16, 24],
  'corriden/mailbox': [14, 24],
  'corriden/cat': [13, 16],
  'corriden/bird': [15, 15],
  'mossgrove/dead_tree': [29, 44],
  'mossgrove/dead_tree_small': [24, 32],
  'route8/dead_tree_big': [48, 62],
  'route8/rock_spire': [24, 45],
  'route8/steam_vent': [11, 16],
  'echohollow/stalagmite': [16, 31],
  'echohollow/crystal_blue': [15, 24],
  'duneruins/stalagmite_sand': [20, 38],
  'duneruins/ruin_pillar': [15, 40],
  'duneruins/ruin_wall': [48, 22],
  'duneruins/ruin_wall_end': [31, 32],
  'duneruins/crystal_amber': [16, 22],
  'sunkenreef/reef_pillar': [15, 40],
  'sunkenreef/shipwreck': [72, 37],
  'route9/ice_rock': [27, 24],
  'ironvale/ore_rock_iron': [24, 24],
  'ironvale/gear_big': [32, 29],
  'ironvale/storage_tank': [29, 32],
  'ironvale/power_pylon': [15, 48],
  'ironvale/generator': [28, 24],
  'ironvale/smokestack': [15, 64],
  'ironvale/streetlamp_iron': [10, 48],
  'mistral/streetlamp_mistral': [8, 48],
  'mistral/park_bench': [28, 24],
  'mistral/wind_chime': [11, 30],
  'mistral/fountain_tiered': [64, 54],
  'mistral/mistral_tower': [40, 96],
  'emberfall/ember_lantern': [13, 32],
  'emberfall/stone_lantern': [12, 21],
  'emberfall/laundry_line': [48, 29],
  'thornwick/well_stone': [29, 32],
  'thornwick/cave_arch': [48, 41],
  'brackwater/watering_can': [16, 10],
  'brackwater/lighthouse': [32, 80],
  'brackwater/lab_building': [116, 74],
  'route2/cave_mouth_rock': [48, 33],
  'duneruins/cave_mouth_sand': [48, 34],
  'brackwater/house_brackwater': [54, 66],
  'brackwater/house_brackwater_b': [63, 72],
  'brackwater/bighouse_brackwater': [96, 80],
  'corriden/house_corriden': [68, 68],
  'corriden/house_corriden_b': [80, 71],
  'corriden/bighouse_corriden': [81, 80],
  'fenmoor/house_fenmoor': [60, 66],
  'fenmoor/house_fenmoor_b': [73, 72],
  'fenmoor/bighouse_fenmoor': [85, 80],
  'saltreach/house_saltreach': [68, 71],
  'saltreach/house_saltreach_b': [80, 72],
  'saltreach/bighouse_saltreach': [81, 80],
  'pearlcove/house_pearlcove': [68, 68],
  'pearlcove/house_pearlcove_b': [68, 68],
  'pearlcove/bighouse_pearlcove': [96, 72],
  'thornwick/house_thornwick': [65, 80],
  'thornwick/house_thornwick_b': [76, 72],
  'thornwick/bighouse_thornwick': [106, 85],
  'emberfall/house_emberfall': [68, 69],
  'emberfall/house_emberfall_b': [80, 69],
  'emberfall/bighouse_emberfall': [96, 78],
  'ironvale/house_ironvale': [62, 69],
  'ironvale/house_ironvale_b': [76, 72],
  'ironvale/bighouse_ironvale': [90, 80],
  'mistral/house_mistral': [68, 80],
  'mistral/house_mistral_b': [80, 72],
  'mistral/bighouse_mistral': [96, 80],
  'corriden/healing_house_building': [103, 95],
  'corriden/shop_building': [64, 71],
  'saltreach/gym_building_saltreach': [144, 126],
  'fenmoor/gym_building_fenmoor': [144, 126],
  'corriden/gym_building_corriden': [144, 125],
  'thornwick/gym_building_thornwick': [144, 126],
  'emberfall/gym_building_emberfall': [144, 127],
  'ironvale/gym_building_ironvale': [131, 124],
  'mistral/gym_building_mistral': [111, 128],
};
// the towns with their own houses, big houses and gym buildings
const TOWNS = new Set(['brackwater', 'corriden', 'emberfall', 'fenmoor', 'ironvale', 'mistral', 'pearlcove', 'saltreach', 'thornwick']);
// indoor rooms whose furniture comes from one kit folder: map.room -> folder
const ROOMS = { healing: 'healing_house', store: 'shop', home: 'home', lab: 'lab', post: 'corriden_house2', big: 'corriden_house3' };
// the kinds with one design everywhere: kind -> [folder, sprite]
const KIND_SPRITES = {
  center: ['corriden', 'healing_house_building'],
  mart: ['corriden', 'shop_building'],
  lab: ['brackwater', 'lab_building'],
  lighthouse: ['brackwater', 'lighthouse'],
  well: ['thornwick', 'well_stone'],
  wateringcan: ['brackwater', 'watering_can'],
  boglily: ['route4', 'bog_lily'],
  lilypads: ['route4', 'lily_pads'],
  flag: ['corriden', 'flag_banner'],
  pumpkins: ['corriden', 'pumpkins'],
  bird: ['corriden', 'bird'],
  cat: ['corriden', 'cat'],
  planter: ['corriden', 'planter_flowers'],
  windmill: ['corriden', 'windmill'],
  parkbench: ['mistral', 'park_bench'],
  windchime: ['mistral', 'wind_chime'],
  mistraltower: ['mistral', 'mistral_tower'],
  emberlantern: ['emberfall', 'ember_lantern'],
  stonelantern: ['emberfall', 'stone_lantern'],
  laundry: ['emberfall', 'laundry_line'],
  bigdeadtree: ['route8', 'dead_tree_big'],
  spire: ['route8', 'rock_spire'],
  vent: ['route8', 'steam_vent'],
  minecart: ['emberfall_gym', 'minecart'],
  crates: ['emberfall_gym', 'crate_stack'],
  smokestack: ['ironvale', 'smokestack'],
  gear: ['ironvale', 'gear_big'],
  tank: ['ironvale', 'storage_tank'],
  pylon: ['ironvale', 'power_pylon'],
  generator: ['ironvale', 'generator'],
  forge: ['emberfall_gym', 'forge_hearth'],
  anvil: ['emberfall_gym', 'anvil'],
  stallflowers: ['saltreach', 'stall_flowers'],
  ruinwall: ['duneruins', 'ruin_wall'],
  cavearch: ['thornwick', 'cave_arch'],
  wreck: ['sunkenreef', 'shipwreck'],
  icerock: ['route9', 'ice_rock'],
  wallfan: ['corriden_gym', 'wall_fan_front'],
  vane: ['corriden_gym', 'weather_vane'],
  bigstair: ['corriden_gym', 'sky_stair'],
  turbine: ['corriden_gym_2f', 'wind_turbine'],
  fanpillar: ['corriden_gym_3f', 'fan_pillar'],
  crown: ['corriden_gym_3f', 'crown_pedestal'],
  stairdown: ['corriden_gym_3f', 'stairwell_down'],
  fenladder: ['fenmoor_gym', 'fen_ladder'],
  fennest: ['fenmoor_gym_canopy', 'twig_nest'],
  tv: ['home', 'tv_on_stand'],
  table: ['home', 'dining_table'],
  bed: ['home', 'bed_single'],
  pc: ['healing_house', 'pc_terminal'],
  bench: ['healing_house', 'waiting_bench'],
  rugc: ['healing_house', 'round_rug_leaf'],
  shelfl: ['shop', 'display_shelf_low'],
  parcels: ['corriden_house2', 'parcel_pile'],
  toytrain: ['corriden_house3', 'toy_train'],
  toyhorse: ['corriden_house3', 'toy_horse'],
  toyblocks: ['corriden_house3', 'toy_blocks'],
  balltable: ['lab', 'lab_table'],
  bikel: ['saltreach_bikeshop', 'bicycle'],
  rope: ['saltreach_house1', 'rope_hanging'],
  nets: ['saltreach_house1', 'fishing_net_pile'],
};
// sprites that lie on the floor (paint.js places them flat and draws them under what stands)
const FLAT = /^(rug|door_mat|round_rug|lily_pads|bog_lily)/;
const OFF = typeof location !== 'undefined' && /[?&]nokit=1/.test(location.search); // (?nokit=1: the old code drawings, for before/after checks)
// one Image per sprite key, from ./kit/<folder>__<sprite>.png
const IMAGES = {};
function kitImage(key) {
  if (!IMAGES[key]) {
    const picture = new Image();
    picture.src = new URL('./kit/' + key.replace('/', '__') + '.png', import.meta.url).href;
    IMAGES[key] = picture;
  }
  return IMAGES[key];
}
/** [folder, sprite, flip?] for object o, the i-th of its kind on the map, in this area (a town, room or map id); null when it
 *  has none. room is not used. */
function resolve(area, room, o, i) {
  const kind = o.kind,
    town = TOWNS.has(area) ? area : null,
    alternate = (first, second) => (i % 2 === 0 ? first : second);
  if (kind === 'house' && town) return [town, alternate('house_' + town, 'house_' + town + '_b')];
  if (kind === 'bighouse' && town) return [town, 'bighouse_' + town];
  if (kind === 'gym' && town) return [town, 'gym_building_' + town];
  if (kind === 'lantern')
    return ['saltreach', 'pearlcove', 'brackwater', 'fenmoor'].includes(area)
      ? ['saltreach', 'lantern_harbour']
      : ['corriden', 'lantern_town'];
  if (kind === 'fountain') return area === 'mistral' ? ['mistral', 'fountain_tiered'] : ['corriden', 'fountain_round'];
  if (kind === 'streetlamp') return area === 'ironvale' ? ['ironvale', 'streetlamp_iron'] : ['mistral', 'streetlamp_mistral'];
  if (kind === 'orerock') return area.startsWith('emberfall') ? ['emberfall_gym', 'ore_rock_ember'] : ['ironvale', 'ore_rock_iron'];
  if (kind === 'pillar') return area === 'sunkenreef' ? ['sunkenreef', 'reef_pillar'] : ['duneruins', 'ruin_pillar'];
  if (kind === 'stalagmite') return area === 'duneruins' ? ['duneruins', 'stalagmite_sand'] : ['echohollow', 'stalagmite'];
  if (kind === 'crystal') return area === 'duneruins' ? ['duneruins', 'crystal_amber'] : ['echohollow', 'crystal_blue'];
  if (kind === 'cavemouth') return area === 'duneruins' ? ['duneruins', 'cave_mouth_sand'] : ['route2', 'cave_mouth_rock'];
  if (kind === 'reeds') return ['route4', alternate('reeds', 'reeds_tall')];
  if (kind === 'deadtree') return ['mossgrove', alternate('dead_tree', 'dead_tree_small')];
  if (kind === 'stall') return ['saltreach', alternate('stall_fish', 'stall_fruit')];
  if (kind === 'palm') return ['pearlcove', alternate('palm_tall', 'palm_short')];
  if (kind === 'statue')
    return (
      {
        corriden_gym: ['corriden_gym', 'gym_statue_wing'],
        emberfall_gym: ['emberfall_gym', 'gym_statue_flame'],
        ironvale_gym: ['ironvale_gym', 'gym_statue_gear'],
        fenmoor_gym: ['fenmoor_gym', 'gym_statue_leaf'],
      }[area] || null
    );
  if (kind === 'machine')
    return area === 'lab' ? ['lab', 'lab_machine'] : area === 'ironvale_gym' ? ['ironvale_gym', 'press_machine'] : null;
  if (kind === 'shelf')
    return { home: ['home', 'bookshelf'], shop: ['shop', 'goods_shelf_tall'], lab: ['lab', 'lab_cabinet'] }[area] || null;
  if (kind === 'plant')
    return area === 'healing_house' ? ['healing_house', 'potted_shrub_tall'] : area === 'home' ? ['home', 'potted_plant_leafy'] : null; // (room pieces only in the room they were drawn for)
  if (kind === 'rug') return area === 'corriden_house2' ? ['corriden_house2', 'rug_blue'] : area === 'home' ? ['home', 'rug_red'] : null;
  if (kind === 'mat') return area === 'shop' ? ['shop', 'door_mat_olive'] : area === 'home' ? ['home', 'door_mat'] : null;
  if (kind === 'counter')
    return area === 'shop' ? ['shop', 'shop_counter'] : area === 'healing_house' ? ['healing_house', 'healing_counter'] : null;
  if (kind === 'biker') return ['saltreach_bikeshop', 'bicycle', 1];
  return KIND_SPRITES[kind] || null;
}
// preload: start every kit image when the adventure loads paint.js (only the adventure imports it), so a map never pops in
if (!OFF && typeof Image !== 'undefined') for (const key of Object.keys(KIT_SIZES)) kitImage(key);
// per map: 'kind@x,y' -> the object's index among those of its kind
const INDEX_BY_MAP = new WeakMap();
export function kitFor(map, o) {
  if (OFF) return null;
  const area = map.indoor
    ? ROOMS[map.room] && !/^(corriden_house[23]|saltreach_house1|saltreach_bikeshop)$/.test(map.id)
      ? ROOMS[map.room]
      : map.id
    : map.id;
  let indexByPlace = INDEX_BY_MAP.get(map);
  if (!indexByPlace) INDEX_BY_MAP.set(map, (indexByPlace = {})); // the i-th object of a kind on this map (alternating designs)
  const i = (indexByPlace[o.kind + '@' + o.x + ',' + o.y] ??= Object.keys(indexByPlace).filter((placeKey) =>
    placeKey.startsWith(o.kind + '@'),
  ).length);
  const choice = resolve(area, map.indoor ? map.room : null, o, i);
  if (!choice) return null;
  const key = choice[0] + '/' + choice[1],
    size = KIT_SIZES[key];
  if (!size) return null;
  return { img: kitImage(key), w: size[0], h: size[1], flip: !!choice[2], flat: !!o.flat || FLAT.test(choice[1]) };
}
