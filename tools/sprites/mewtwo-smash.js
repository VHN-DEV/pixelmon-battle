// Builds the poses Mewtwo and its Shadow skin have for their basic attacks and their own looks of moves (engine patches 24-basic-attacks
// and 52-mewtwo-moves) from XxAlexsmashxX's Smash-style sheets "Mewtwo", "Mewtwo - Addons" and "Shadow Mewtwo" (deviantart.com/
// xxalexsmashxx; kept in docs/smash, not in git). Mewtwo (0150) and Shadow Mewtwo (0150-0003) keep their PMD sheets for everything else;
// the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0150s and 0150-0003s
//   public/baked2/shiny/0150s/<Pose>.png and public/baked2/shiny/0150s.json
//   the poses' table: public/adventure/anims.json, 0150s and 0150-0003s
//
// How the poses are laid out and baked: smash-poses.js. The sheets draw Mewtwo 52 px tall, PMD 31: every pose is cut down by one SCALE,
// so Mewtwo neither swells nor shrinks as it goes from one to the other (tests/sprites/mewtwo-poses.test.js), and takes PMD's colours.
//
// Run from the repository root: node tools/sprites/mewtwo-smash.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { markerGrid } = require('./sheets');
const { ROOT, buildPose, cutPose, smashSheet, writeLooks } = require('./smash-poses');

const SCALE = 0.62;

/** The sheets: their pictures and the colours of their background and its panels. */
const SHEETS = {
  normal: { img: smashSheet('mewtwo_sprite_sheet_credits_desc_by_xxalexsmashxx_dll671a.png'), background: ['112,154,209', '79,118,176'] },
  addons: { img: smashSheet('mewtwo_sprite_sheet_addons_credits_desc_by_xxalexsmashxx_dll67xl.png'), background: ['112,154,209'] },
  shadow: { img: smashSheet('shadow_mewtwo_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcguz.png'), background: ['86,65,142'] },
};

// The sheets' colours to PMD Mewtwo's. Any other is an effect's (sparks, auras, outlines), which the moves draw themselves, and is
// dropped but for those of KEPT.
const EYE = '135,63,135';
const NORMAL = {
  '238,230,238': '255,255,255', '246,246,246': '255,255,255', '180,172,197': '215,223,223', '131,123,156': '151,159,167', '57,57,82': '71,103,111',
  '184,128,221': '215,151,223', '137,96,165': '175,111,183', '99,69,119': EYE, '70,48,84': '0,0,0', '0,0,0': '0,0,0', '140,83,141': EYE,
}; // prettier-ignore
const CRYSTAL = {
  '253,202,108': '255,216,96', '255,204,111': '255,216,96', '253,162,66': '253,162,66', '255,165,69': '253,162,66',
  '216,98,0': '203,115,52', '214,95,0': '203,115,52', '151,68,0': '151,68,0', '246,246,246': '255,255,255', '140,83,141': EYE,
}; // prettier-ignore
/** The Shadow sheet's greys, by their brightest channel, to PMD Shadow Mewtwo's. */
const GREYS = [[77, '71,94,117'], [62, '60,74,98'], [50, '52,58,85'], [40, '41,48,66'], [28, '33,38,53'], [0, '0,0,0']]; // prettier-ignore
/** Mewtwo's colours in PMD's shiny sheets, then those of its tail's trail (drawing). */
const SHINY = new Map(Object.entries({
  '215,151,223': [184, 232, 88], '175,111,183': [144, 200, 64], '135,63,135': [88, 144, 32],
  '184,128,220': [184, 232, 88], '137,96,164': [144, 200, 64], '99,69,118': [88, 144, 32], '70,48,83': [40, 72, 24],
})); // prettier-ignore
/** Effects kept as they are drawn, without the body's outline: glowing eyes and palm, the winner's star, and in the rows with `keep` the
 *  claw's dark lightning and its trail. */
const KEPT = ['0,183,239', '215,0,0', '84,15,3', '237,128,253', '244,243,251', '206,205,217'];
const DARK_CLAW = ['24,2,77', '44,6,46', '60,7,137', '106,78,93', '35,4,37', '50,4,127', '144,42,243', '134,34,242', '226,138,251', '229,148,251', '245,245,245']; // prettier-ignore
/** The eye's colours: its white, then its pupil's, plain or glowing. They are put back where the shrinking lost them. */
const EYES = ['246,246,246', '140,83,141', '0,183,239', '215,0,0', '84,15,3', '237,128,253'];

const isGrey = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) <= 14 && Math.max(r, g, b) <= 110;
/** What a sheet's colour ('r,g,b') becomes in a pose, or nothing. */
function bodyColour(sheet, colour) {
  if (sheet !== 'shadow') return NORMAL[colour];
  const channels = colour.split(',').map(Number);
  return CRYSTAL[colour] || (isGrey(...channels) ? GREYS.find(([from]) => Math.max(...channels) >= from)[1] : undefined);
}

// Rows of the sheets, their boxes [x, y, w, h]. `base`: the y of the ground under the row. The normal sheet comes first, then the
// Shadow's drawing of the same.
/** Frames of a row of a sheet: { sheet, base, box, ...more }, more as cutPose's (hand, handBehind, left) and drawing's (swoosh, trail,
 *  keep: the effects' colours kept). */
const row = (sheet, base, boxes, more) => boxes.map((box) => ({ sheet, base, box, ...more }));
const pick = (frames, order) => order.map((i) => frames[i]);
/** A frame with its hand elsewhere than straight ahead: between the parts `hand` of the height; `handBehind`: behind it. */
const reach = (frame, hand, handBehind = false) => ({ ...frame, hand, handBehind });
const UP = [0, 0.3], LOW = [0.45, 0.85]; // prettier-ignore

const STAND = row('normal', 426, [[1378, 374, 53, 52]]);
const PALM = row('normal', 426, [[31, 375, 40, 51], [351, 375, 47, 51], [423, 375, 47, 51]]); // "Attacks": the arm out, stretched, drawn back
const PALMS = row('normal', 1191, [[1989, 1141, 58, 50], [2146, 1141, 61, 50], [2306, 1141, 57, 52]]); // the palm up, ahead, down
const S_PALM = row('shadow', 428, [[27, 377, 40, 51], [347, 377, 47, 51], [419, 377, 47, 51]]);
const S_PALMS = row('shadow', 2307, [[2490, 2257, 59, 50], [2649, 2257, 61, 50], [2811, 2257, 57, 52], [2891, 2255, 53, 52]]);
const TAIL_LASH = row('normal', 722, [[19, 670, 50, 52], [76, 671, 58, 51], [142, 671, 50, 51], [201, 672, 73, 49], [280, 673, 66, 48], [354, 674, 54, 49], [419, 674, 47, 48], [477, 674, 57, 49], [543, 673, 55, 48], [606, 671, 51, 51]]); // "(Tilt)"
const S_TAIL_LASH = row('shadow', 722, [[18, 670, 50, 52], [107, 671, 58, 51], [214, 671, 50, 51], [304, 672, 73, 49], [393, 673, 70, 48], [483, 674, 65, 49], [573, 674, 47, 48], [663, 674, 57, 49], [753, 673, 55, 48], [844, 671, 51, 51]], { trail: true });
const LOW_TAIL = row('normal', 1384, [[17, 1337, 45, 47], [117, 1335, 27, 49], [202, 1337, 64, 47], [284, 1335, 56, 49], [363, 1335, 50, 49], [443, 1335, 32, 49], [519, 1340, 42, 44]]); // "(Down Tilt)"
const S_LOW_TAIL = row('shadow', 2106, [[2398, 2059, 45, 47], [2498, 2057, 27, 49], [2583, 2059, 64, 47], [2665, 2057, 56, 49], [2744, 2057, 50, 49], [2824, 2057, 32, 49], [2900, 2062, 42, 44]]);
const TAIL_FLIP = row('normal', 1110, [[24, 1059, 55, 51], [114, 1068, 58, 43], [218, 1068, 45, 40], [305, 1058, 42, 47], [393, 1053, 56, 52], [460, 1044, 50, 65], [536, 1068, 59, 42], [641, 1064, 39, 53], [735, 1056, 24, 52], [800, 1057, 53, 52]]); // "(Up Tilt)"
const S_TAIL_FLIP = row('shadow', 2176, [[2113, 2125, 55, 51], [2203, 2134, 58, 43], [2307, 2134, 45, 40], [2394, 2124, 42, 47], [2482, 2119, 56, 52], [2549, 2110, 50, 65], [2625, 2134, 59, 42], [2730, 2130, 39, 53], [2824, 2122, 24, 52], [2889, 2123, 53, 52]]);
const CLAW_DIVE = row('normal', 808, [[71, 757, 50, 50], [129, 757, 48, 51], [182, 761, 58, 45], [244, 763, 67, 43], [316, 763, 73, 43], [395, 762, 74, 45], [551, 761, 58, 48], [678, 763, 62, 43], [836, 757, 42, 55], [883, 757, 44, 52]]); // "(Left/Right) (Aerial)"
const S_CLAW_DIVE = row('shadow', 809, [[97, 758, 50, 50], [178, 758, 48, 51], [258, 762, 58, 45], [337, 764, 67, 43], [419, 764, 73, 43], [504, 763, 74, 45], [668, 762, 58, 48], [825, 764, 62, 43], [1083, 758, 42, 55], [1160, 758, 44, 52]]);
const BACK_TAIL = row('normal', 897, [[20, 846, 44, 53], [71, 848, 34, 63], [112, 853, 39, 57], [158, 853, 45, 49], [208, 855, 51, 41], [264, 855, 66, 37], [332, 855, 76, 37], [413, 827, 60, 64], [536, 836, 44, 56], [634, 846, 41, 48], [725, 846, 39, 51]]); // "(Back) (Aerial)"
const S_BACK_TAIL = row('shadow', 1832, [[1908, 1781, 44, 53], [1995, 1783, 34, 63], [2069, 1788, 39, 57], [2141, 1788, 45, 49], [2212, 1790, 51, 41], [2274, 1790, 66, 37], [2342, 1790, 76, 37], [2436, 1762, 60, 64], [2606, 1771, 44, 56], [2757, 1781, 41, 48], [2914, 1781, 39, 51]]);
const SLAM_DOWN = row('normal', 1466, [[34, 1410, 33, 58], [166, 1413, 29, 51], [550, 1416, 29, 39], [604, 1414, 44, 44], [718, 1410, 52, 56]]); // "(Down) (Aerial)"
const S_SLAM_DOWN = row('shadow', 1745, [[2213, 1689, 33, 58], [2342, 1692, 32, 51], [2726, 1695, 32, 39], [2783, 1693, 44, 44], [2897, 1689, 52, 56]]);
const POINT_DOWN = row('addons', 566, [[19, 516, 38, 50], [171, 516, 47, 50], [251, 516, 41, 50], [405, 516, 39, 50], [631, 516, 41, 50], [779, 515, 40, 51]]); // "Down Smash"
const S_POINT_DOWN = [...row('shadow', 2571, [[2373, 2521, 38, 50]]), ...row('shadow', 2642, [[75, 2592, 47, 50], [131, 2594, 39, 48], [184, 2592, 36, 50], [279, 2592, 41, 50], [325, 2591, 40, 51]])];
const CLAW = row('normal', 2388, [[2000, 2334, 68, 55], [2070, 2343, 63, 43], [2140, 2333, 62, 55], [2205, 2341, 51, 46], [2267, 2339, 51, 48], [2325, 2339, 50, 48], [2499, 2341, 51, 47]], { keep: DARK_CLAW });
const S_CLAW = row('shadow', 2655, [[2409, 2601, 68, 55], [2479, 2610, 63, 43], [2549, 2600, 62, 55], [2614, 2608, 51, 46], [2676, 2606, 51, 48], [2734, 2606, 50, 48], [2908, 2608, 51, 47]], { keep: DARK_CLAW });
const OPEN_ARMS = row('normal', 539, [[76, 480, 48, 59], [129, 479, 49, 60], [183, 478, 50, 60], [299, 479, 52, 60], [416, 480, 54, 60], [536, 485, 53, 54]]); // "(Aerial)"
const S_OPEN_ARMS = row('shadow', 539, [[117, 480, 48, 59], [216, 479, 49, 60], [315, 478, 50, 60], [512, 479, 52, 60], [710, 480, 54, 60], [910, 485, 53, 54]]);
const FLIP_KICK = row('addons', 829, [[20, 769, 44, 58], [76, 770, 51, 55], [140, 767, 43, 58], [195, 770, 40, 45], [244, 771, 47, 42], [299, 768, 46, 50], [353, 779, 50, 51], [414, 777, 44, 52], [467, 782, 59, 42], [537, 779, 39, 53], [582, 776, 44, 52], [637, 774, 41, 56]]); // "Up + A"
const S_FLIP_KICK = row('shadow', 1493, [[17, 1433, 44, 58], [73, 1434, 51, 55], [137, 1431, 43, 58], [192, 1434, 40, 45], [241, 1435, 47, 42], [296, 1432, 46, 50], [350, 1444, 50, 51], [411, 1441, 44, 52], [465, 1446, 58, 42], [534, 1443, 39, 53], [579, 1439, 44, 52], [634, 1436, 41, 56]]);
const DRIFT = row('normal', 260, [[19, 211, 58, 44], [86, 211, 59, 44], [155, 212, 58, 43], [224, 211, 57, 44], [290, 211, 59, 44], [358, 210, 59, 45]]); // "Running"
const S_DRIFT = row('shadow', 259, [[16, 211, 71, 43], [172, 211, 71, 42], [327, 211, 72, 41], [405, 211, 72, 39], [561, 211, 72, 42], [717, 211, 72, 43]]);
const LUNGE = row('normal', 728, [[747, 670, 58, 55], [813, 685, 66, 40], [958, 685, 67, 40], [1104, 685, 67, 40], [1321, 685, 67, 40], [1394, 685, 67, 40], [1467, 681, 59, 44], [1534, 670, 48, 55]]);
const S_LUNGE = row('shadow', 2055, [[1960, 1997, 58, 55], [2046, 2012, 66, 40], [2215, 2012, 67, 40], [2385, 2012, 67, 40], [2640, 2012, 67, 40], [2725, 2012, 67, 40], [2811, 2008, 59, 44], [2898, 1997, 48, 55]]);
const PUSH = row('normal', 1561, [[25, 1508, 43, 52], [79, 1509, 44, 51], [134, 1511, 38, 50], [187, 1512, 38, 49], [241, 1511, 48, 50], [294, 1511, 50, 50], [347, 1511, 50, 50], [452, 1511, 44, 50], [556, 1509, 52, 52]]); // "(B)": both hands gather behind it, then push
const S_PUSH = row('shadow', 1683, [[2373, 1630, 43, 52], [2426, 1631, 44, 51], [2481, 1633, 38, 50], [2534, 1633, 38, 50], [2588, 1633, 48, 50], [2641, 1633, 50, 50], [2694, 1633, 50, 50], [2799, 1633, 44, 50], [2903, 1631, 52, 52]]);
const GRIP = row('normal', 1619, [[16, 1567, 42, 52], [110, 1568, 40, 51], [196, 1568, 40, 51], [282, 1568, 46, 51], [454, 1568, 47, 51], [618, 1567, 42, 52]]); // "(B + Left/Right)", its Confusion
const S_GRIP = row('shadow', 1625, [[2301, 1573, 42, 52], [2395, 1574, 40, 51], [2481, 1574, 40, 51], [2567, 1574, 46, 51], [2739, 1574, 47, 51], [2903, 1573, 42, 52]]);
const SPREAD = row('normal', 2458, [[29, 2405, 28, 46], [137, 2405, 28, 46], [245, 2405, 28, 46], [288, 2400, 50, 58], [342, 2400, 50, 58], [504, 2400, 50, 58]], { hand: [0.2, 0.5] }); // "(Up) throw"
const S_SPREAD = row('shadow', 3111, [[2437, 3058, 29, 46], [2545, 3058, 29, 46], [2653, 3058, 29, 46], [2697, 3053, 50, 58], [2751, 3053, 50, 58], [2913, 3053, 50, 58]], { hand: [0.2, 0.5] });
const HAND_UP = row('normal', 1282, [[1936, 1231, 54, 51], [2014, 1228, 50, 54], [2089, 1228, 51, 54], [2165, 1228, 51, 54], [2242, 1228, 50, 54], [2316, 1231, 57, 51], [2392, 1231, 53, 51], [2470, 1230, 52, 52]], { hand: [0, 0.35] }); // "Up Smash"
const S_HAND_UP = row('shadow', 1927, [[1984, 1876, 53, 51], [2062, 1874, 50, 53], [2137, 1873, 51, 54], [2213, 1874, 51, 53], [2290, 1874, 50, 53], [2669, 1873, 51, 54], [2820, 1876, 53, 51], [2898, 1875, 52, 52]], { hand: [0, 0.35] });
const CALL = row('addons', 646, [[22, 587, 34, 58], [77, 588, 40, 57], [134, 589, 53, 57], [202, 589, 51, 57], [267, 594, 53, 52]]);
const S_CALL = row('shadow', 1567, [[1516, 1508, 34, 58], [1571, 1509, 40, 57], [1628, 1510, 53, 57], [1696, 1510, 51, 57], [1761, 1515, 53, 52]]);
const WIND_UP = row('normal', 1962, [[2270, 1904, 34, 58], [2347, 1905, 40, 57]], { left: true, hand: UP, handBehind: true }); // a throw to the left
const THRUST = row('normal', 1891, [[2265, 1837, 43, 54], [2334, 1836, 64, 55], [2424, 1836, 59, 55]], { left: true });
const S_WIND_UP = row('shadow', 1697, [[23, 1639, 34, 58], [78, 1640, 40, 57]], { hand: UP, handBehind: true }); // "(B + Left/Right)"
const S_THRUST = row('shadow', 1698, [[135, 1644, 43, 54], [195, 1643, 64, 55], [268, 1643, 59, 55], [336, 1643, 59, 55], [402, 1646, 53, 52]]);
const RAISED_PALM = row('normal', 2391, [[63, 2342, 38, 49], [109, 2342, 44, 49], [155, 2342, 44, 49], [201, 2342, 44, 49]], { hand: UP }); // "(Left/Right) throw"
const S_UPPERCUT = row('shadow', 2837, [[2326, 2786, 48, 50], [2383, 2789, 44, 47], [2433, 2775, 49, 61], [2489, 2773, 52, 63], [2544, 2779, 47, 55], [2593, 2779, 47, 55], [2643, 2784, 49, 52], [2698, 2782, 45, 54]]);
const SLASHES = row('addons', 83, [[328, 30, 48, 52], [87, 28, 43, 54], [139, 25, 51, 57], [21, 31, 58, 51], [197, 27, 59, 55], [263, 27, 59, 55]]); // arms crossed, over each other, down, wide, ahead, up
const S_SLASHES = row('shadow', 2374, [[2916, 2322, 48, 52], [2675, 2320, 43, 54], [2727, 2317, 51, 57], [2609, 2323, 58, 51], [2785, 2319, 59, 55], [2851, 2319, 59, 55]]);
const FLOAT = [...row('addons', 394, [[921, 334, 52, 56]]), ...row('normal', 547, [[30, 487, 40, 53]])]; // upright in the air, and curled up in it
const S_FLOAT = row('shadow', 2898, [[22, 2837, 43, 58], [73, 2840, 45, 54], [127, 2839, 37, 51], [176, 2839, 37, 50], [225, 2838, 37, 50], [269, 2842, 42, 48], [317, 2840, 45, 54], [365, 2837, 43, 58]]);
const FLARE = row('normal', 1829, [[2270, 1771, 46, 58], [2335, 1773, 46, 55], [2404, 1774, 44, 54], [2471, 1777, 37, 52]], { left: true });
const S_FLARE = row('shadow', 1115, [[92, 1057, 46, 57], [163, 1060, 46, 55], [238, 1061, 45, 54], [320, 1061, 45, 54], [409, 1061, 45, 54], [485, 1064, 37, 52]], { left: true });
const VORTEX = row('addons', 394, [[19, 340, 45, 54], [79, 336, 31, 58], [121, 346, 42, 48], [171, 346, 44, 48], [225, 343, 30, 51], [266, 343, 34, 51], [308, 334, 33, 64], [349, 334, 24, 64], [380, 334, 33, 64], [422, 334, 24, 64], [455, 334, 32, 64], [490, 334, 35, 64], [536, 330, 48, 59], [859, 336, 53, 54], [980, 340, 52, 52]]); // "Up + A (Aerial)"
const S_VORTEX = row('shadow', 1008, [[21, 954, 45, 54], [81, 950, 31, 58], [123, 960, 42, 48], [173, 960, 44, 48], [227, 957, 30, 51], [268, 957, 34, 51], [310, 948, 33, 64], [351, 948, 24, 64], [382, 948, 33, 64], [424, 948, 26, 64], [457, 948, 32, 64], [492, 948, 35, 64], [538, 944, 48, 59], [861, 950, 53, 54], [982, 954, 52, 52]]);
const TAIL_SLAM = row('normal', 2331, [[32, 2273, 44, 58], [102, 2274, 51, 55], [179, 2271, 43, 58], [250, 2274, 40, 45], [315, 2275, 47, 42], [368, 2271, 58, 60], [448, 2273, 57, 61], [527, 2274, 51, 50], [596, 2275, 50, 48], [661, 2270, 50, 50], [733, 2270, 46, 50], [790, 2277, 59, 42], [880, 2274, 39, 53], [940, 2271, 44, 52], [1006, 2269, 41, 56]]); // "(Down) throw"
const S_TAIL_SLAM = row('shadow', 3178, [[1932, 3120, 44, 58], [2002, 3121, 51, 55], [2079, 3118, 43, 58], [2150, 3121, 40, 45], [2215, 3122, 47, 42], [2268, 3118, 58, 60], [2348, 3120, 57, 61], [2427, 3121, 51, 50], [2496, 3122, 50, 48], [2561, 3117, 50, 50], [2633, 3117, 46, 50], [2690, 3124, 59, 42], [2780, 3121, 39, 53], [2840, 3118, 44, 52], [2906, 3116, 41, 56]]);
/** Where the tail's trail is in the slam's frames 5 to 7, on the normal sheet; on the Shadow's, SHIFT further. */
const TRAILS = { 5: [[360, 2280, 34, 60]], 6: [[470, 2306, 40, 30], [450, 2314, 60, 25]], 7: [[563, 2295, 20, 30]] };
const SHIFT = [1900, 847];
for (const [i, boxes] of Object.entries(TRAILS)) (TAIL_SLAM[i].swoosh = boxes), (S_TAIL_SLAM[i].swoosh = boxes.map(([x, y, w, h]) => [x + SHIFT[0], y + SHIFT[1], w, h]));
const STARE = row('normal', 1781, [[388, 1730, 34, 51], [446, 1734, 47, 47], [505, 1741, 61, 40], [576, 1742, 63, 39], [646, 1741, 62, 40], [791, 1734, 51, 47], [871, 1729, 41, 52]]); // "(B + Down)", its Disable: red eyes, leaning at the foe
const S_STARE = row('shadow', 1853, [[379, 1802, 34, 51], [437, 1806, 47, 47], [496, 1813, 61, 40], [567, 1814, 63, 39], [637, 1813, 62, 40], [782, 1806, 51, 47], [862, 1801, 41, 52]]);
const GRAB = row('normal', 2203, [[19, 2153, 38, 50], [65, 2152, 46, 51]]);
const S_STRETCH = row('shadow', 1363, [[2162, 1312, 42, 50], [2256, 1315, 42, 47], [2325, 1319, 94, 44], [2428, 1319, 79, 44], [2515, 1321, 77, 42], [2619, 1322, 56, 42]]);
const WIN = row('normal', 2798, [[22, 2746, 35, 52], [72, 2746, 38, 52], [133, 2746, 28, 52], [182, 2746, 35, 52], [242, 2746, 35, 52], [298, 2746, 28, 52], [1000, 2746, 28, 52], [1048, 2747, 39, 51], [1102, 2745, 40, 53], [1156, 2743, 42, 55], [1210, 2735, 50, 63], [1264, 2743, 42, 55], [1318, 2745, 40, 53]]); // it turns once round, then a star shines at its hand
const S_WIN = [...row('shadow', 2725, [[2544, 2673, 35, 52], [2594, 2673, 38, 52], [2655, 2673, 28, 52], [2704, 2673, 36, 52], [2764, 2673, 35, 52], [2819, 2673, 29, 52], [2868, 2673, 35, 52]]), ...row('shadow', 3100, [[20, 3044, 54, 56], [76, 3043, 54, 56], [133, 3044, 53, 56], [188, 3045, 54, 56], [244, 3044, 54, 56], [301, 3043, 53, 56]])];

const palmHands = ([out, stretched, back, up, ahead, down, stand]) => [out, stretched, back, reach(up, [0.1, 0.4]), ahead, reach(down, [0.4, 0.7]), stand];
const callHands = ([a, b, swept, down, stand]) => [reach(a, UP, true), reach(b, UP, true), reach(swept, LOW), reach(down, LOW), stand];
const lowHands = (frames) => frames.map((frame, i) => (i ? reach(frame, LOW) : reach(frame, UP, true)));
const pushHands = ([behind, ...rest]) => [reach(behind, [0.15, 0.45], true), ...rest];

// Each pose sheet the engine gets (buildPose in smash-poses.js): `normal` and `shadow` are its frames as Mewtwo and Shadow Mewtwo draw
// them. The basic attacks' hits are in patch 24.
const POSES = {
  // basic attacks and quick moves (patch 24-basic-attacks)
  PsiPalm: { normal: palmHands([...PALM, ...PALMS, ...STAND]), shadow: palmHands([...S_PALM, ...S_PALMS]), ticks: [3, 4, 3, 4, 4, 4, 3], hit: 1, pmd: { anim: 'Shoot', frames: [1, 8, 1, 9, 10, 11, 0] } },
  TailLash: { normal: TAIL_LASH, shadow: S_TAIL_LASH, ticks: [3, 2, 2, 3, 3, 2, 2, 2, 2, 2], hit: 3, pmd: { anim: 'Swing', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  LowTail: { normal: LOW_TAIL, shadow: S_LOW_TAIL, ticks: [3, 3, 3, 3, 3, 2, 3], hit: 2, pmd: { anim: 'Swing', frames: [0, 1, 3, 4, 5, 7, 8] } },
  TailFlip: { normal: TAIL_FLIP, shadow: S_TAIL_FLIP, ticks: [2, 2, 2, 2, 3, 3, 2, 2, 2, 2], hit: 4, pmd: { anim: 'Swing', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  ClawDive: { normal: CLAW_DIVE, shadow: S_CLAW_DIVE, ticks: [2, 3, 2, 2, 3, 3, 2, 2, 2, 2], hit: 3, pmd: { anim: 'Punch', frames: [0, 1, 6, 7, 8, 10, 11, 12, 13, 14] } },
  BackTail: { normal: BACK_TAIL, shadow: S_BACK_TAIL, ticks: [2, 2, 2, 2, 2, 3, 3, 3, 2, 2, 2], hit: 5, turned: true, pmd: { anim: 'Swing', frames: [0, 1, 1, 2, 3, 4, 4, 5, 6, 7, 8] } },
  BurstDown: { normal: pick(SLAM_DOWN, [0, 1, 2, 2, 3, 4]), shadow: pick(S_SLAM_DOWN, [0, 1, 2, 2, 3, 4]), ticks: [6, 2, 5, 5, 3, 3], hit: 2, pmd: { anim: 'Hover', frames: [4, 5, 6, 7, 11, 12] } },
  LowBurst: { normal: lowHands(POINT_DOWN), shadow: lowHands(S_POINT_DOWN), ticks: [5, 2, 4, 5, 4, 3], hit: 2, pmd: { anim: 'Punch', frames: [1, 7, 8, 10, 11, 13] } },
  ClawKick: { normal: CLAW, shadow: S_CLAW, ticks: [4, 2, 3, 3, 3, 3, 3], hit: 2, pmd: { anim: 'Swing', frames: [0, 1, 3, 5, 6, 7, 8] } },
  BodySpark: { normal: OPEN_ARMS, shadow: S_OPEN_ARMS, ticks: [4, 4, 4, 4, 4, 4], hit: 1, pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4, 5] } },
  FlipKick: { normal: FLIP_KICK, shadow: S_FLIP_KICK, ticks: [2, 2, 2, 2, 2, 2, 4, 3, 2, 2, 2, 2], hit: 6, pmd: { anim: 'Swing', frames: [0, 1, 2, 3, 4, 5, 6, 6, 7, 7, 8, 8] } },
  Drift: { normal: DRIFT, shadow: S_DRIFT, ticks: [3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 1, 2, 3, 4, 5] } },
  PsyLunge: { normal: LUNGE, shadow: S_LUNGE, ticks: [4, 3, 3, 3, 3, 3, 3, 4], hit: 3, pmd: { anim: 'Punch', frames: [6, 7, 8, 10, 11, 12, 13, 14] } },
  // its own looks of moves (patch 52-mewtwo-moves)
  TwinPalm: { normal: pushHands(PUSH), shadow: pushHands(S_PUSH), ticks: [30, 3, 2, 2, 2, 4, 6, 4, 4], hit: 5, pmd: { anim: 'Shoot', frames: [3, 4, 5, 6, 8, 9, 10, 11, 0] } },
  MindGrip: { normal: GRIP, shadow: S_GRIP, ticks: [4, 4, 4, 8, 8, 5], hit: 3, pmd: { anim: 'Shoot', frames: [0, 8, 9, 10, 11, 0] } },
  ArmsOpen: { normal: SPREAD, shadow: S_SPREAD, viewer: true, ticks: [6, 6, 6, 4, 10, 8], hit: 3, pmd: { anim: 'Hover', frames: [0, 1, 2, 4, 5, 6] } },
  HandRaise: { normal: HAND_UP, shadow: S_HAND_UP, ticks: [4, 4, 4, 4, 4, 4, 4, 4], hit: 5, pmd: { anim: 'Hover', frames: [2, 4, 5, 6, 7, 8, 11, 12] } },
  CallDown: { normal: callHands(CALL), shadow: callHands(S_CALL), ticks: [10, 10, 2, 8, 4], hit: 2, pmd: { anim: 'Punch', frames: [1, 3, 7, 10, 14] } },
  PalmThrust: { normal: [...WIND_UP, ...pick(THRUST, [0, 1, 2, 2]), ...STAND], shadow: [...S_WIND_UP, ...S_THRUST], ticks: [6, 6, 3, 2, 6, 6, 4], hit: 3, pmd: { anim: 'Punch', frames: [0, 3, 6, 7, 8, 10, 14] } },
  Uppercut: { normal: [reach(POINT_DOWN[2], LOW), ...RAISED_PALM, RAISED_PALM[3], reach(PALMS[0], [0.1, 0.4]), ...STAND], shadow: [S_UPPERCUT[0], S_UPPERCUT[1], ...pick(S_UPPERCUT, [2, 3]).map((frame) => reach(frame, UP)), ...pick(S_UPPERCUT, [4, 5]).map((frame) => reach(frame, UP, true)), S_UPPERCUT[6], S_UPPERCUT[7]], ticks: [6, 4, 2, 4, 5, 5, 4, 4], hit: 2, pmd: { anim: 'Punch', frames: [1, 6, 7, 8, 10, 11, 13, 14] } },
  BladeDance: { normal: pick(SLASHES, [0, 1, 2, 3, 4, 5, 0]), shadow: pick(S_SLASHES, [0, 1, 2, 3, 4, 5, 0]), ticks: [8, 4, 6, 6, 6, 6, 4], hit: 2, pmd: { anim: 'Swing', frames: [0, 1, 3, 4, 5, 7, 8] } },
  CurlFloat: { normal: pick(FLOAT, [0, 1, 1, 1, 1, 1, 1, 0]), shadow: S_FLOAT, ticks: [5, 5, 5, 5, 5, 5, 5, 5], pmd: { anim: 'Hover', frames: [0, 1, 2, 3, 2, 1, 11, 12] } },
  PsyFlare: { normal: pick(FLARE, [0, 1, 2, 1, 2, 3]), shadow: S_FLARE, ticks: [6, 5, 5, 5, 5, 5], hit: 1, pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4, 5] } },
  VortexSpin: { normal: VORTEX, shadow: S_VORTEX, ticks: [4, 4, 4, 4, 3, 3, 2, 2, 2, 2, 2, 2, 8, 4, 4], hit: 6, pmd: { anim: 'Rotate', frames: [0, 0, 0, 0, 8, 8, 0, 1, 3, 4, 5, 7, 0, 0, 0] } },
  TailSlam: { normal: TAIL_SLAM, shadow: S_TAIL_SLAM, ticks: [3, 2, 2, 2, 2, 3, 4, 3, 2, 2, 2, 2, 2, 2, 3], hit: 6, pmd: { anim: 'Swing', frames: [0, 0, 1, 1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8] } },
  RedStare: { normal: STARE, shadow: S_STARE, ticks: [6, 4, 6, 6, 6, 4, 4], hit: 2, pmd: { anim: 'Shoot', frames: [0, 8, 9, 10, 11, 12, 0] } },
  LifeGrab: { normal: [reach(GRAB[0], UP, true), reach(GRAB[0], UP, true), GRAB[1], GRAB[1], PALM[2], ...STAND], shadow: S_STRETCH, ticks: [6, 4, 8, 6, 5, 5], hit: 2, pmd: { anim: 'Punch', frames: [0, 5, 8, 10, 13, 14] } },
  Win: { normal: WIN, shadow: S_WIN, ticks: [5, 5, 5, 5, 5, 5, 8, 6, 6, 6, 8, 6, 40], pmd: { anim: 'Rotate', frames: [0, 1, 2, 4, 6, 7, 0, 0, 0, 0, 0, 0, 0] } },
};

const BODY = new Set([...Object.values(NORMAL), ...Object.values(CRYSTAL), ...GREYS.map(([, colour]) => colour)]);
const isBody = (colour) => BODY.has(colour);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/**
 * A frame cut out of its sheet, in PMD's colours: its picture, and its eyes, [x, y, colour]. The tail's trail (`swoosh`: its boxes;
 * `trail`: the crystal's colour where no outline is round it) keeps the sheet's colours but for one shade of blue, so that it is not
 * taken for the body.
 */
function drawing({ sheet, box: [x0, y0, w, h], swoosh = [], trail, keep = [] }) {
  const { img, background } = SHEETS[sheet], eyes = [], data = new Uint8Array(w * h * 4), loose = new Set();
  const at = (x, y) => img.data.subarray(((y0 + y) * img.width + x0 + x) * 4, ((y0 + y) * img.width + x0 + x) * 4 + 3).join();
  const isClear = (x, y) => background.includes(at(x, y));
  const spread = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h || loose.has(y * w + x) || at(x, y) !== '253,202,108') return;
    loose.add(y * w + x);
    for (const [dx, dy] of AROUND) spread(x + dx, y + dy);
  };
  for (let y = 0; trail && y < h; y++) for (let x = 0; x < w; x++) if (isClear(x, y)) for (const [dx, dy] of AROUND) spread(x + dx, y + dy);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const colour = at(x, y), to = !isClear(x, y) && (KEPT.includes(colour) || keep.includes(colour) ? colour : bodyColour(sheet, colour));
      if (!to) continue;
      const inTrail = loose.has(y * w + x) || swoosh.some(([sx, sy, sw, sh]) => x0 + x >= sx && y0 + y >= sy && x0 + x < sx + sw && y0 + y < sy + sh);
      const [r, g, b] = (inTrail ? colour : to).split(',').map(Number);
      data.set([r, g, inTrail ? Math.abs(b - 1) : b, 255], (y * w + x) * 4);
      if (EYES.includes(colour)) eyes.push([x, y, colour, to]);
    }
  return { img: { width: w, height: h, data }, eyes };
}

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

/** The poses of a row of frames. */
function poses(frames, behind, { viewer }) {
  return frames.map((frame) => {
    const { img, eyes } = drawing(frame), small = (v) => Math.floor((v + 0.5) * SCALE);
    const face = eyes.filter(([, y, colour]) => colour !== '0,183,239' || y < frame.box[3] * 0.35), mean = (i) => face.reduce((sum, e) => sum + e[i], 0) / face.length;
    const eye = face.length ? { x: (mean(0) + 0.5) * SCALE, y: (mean(1) + 0.5) * SCALE } : null;
    const pose = cutPose({ img, toColour: (colour) => colour, isBody, head }, [0, 0, img.width, img.height], { ...frame, base: frame.base - frame.box[1], scale: SCALE, eye });
    for (const [x, y, colour, to] of [...eyes].sort((a, b) => EYES.indexOf(a[2]) - EYES.indexOf(b[2]))) pose.px.set([...to.split(',').map(Number), 255], (small(y) * pose.w + small(x)) * 4);
    return { ...pose, centroid: trunk(pose), ...(viewer && eye && { head: { x: eye.x, y: eye.y - 2 } }) };
  });
}

/** A look's sheets, built: `look` names its frames in POSES, `dex` its PMD sprite, which the poses join. */
function build(look, dex) {
  const species = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/adventure/anims.json'), 'utf8'))[dex];
  const picture = (anim, kind) => readPng(path.join(ROOT, `public/assets/sprites/${dex}/${anim}-${kind}.png`));
  const markers = (anim, kind) => markerGrid(picture(anim, kind), species.anims[anim].w, species.anims[anim].h);
  const source = { poses, table: species.anims, pmdSheet: (anim) => picture(anim, 'Anim'), pmdMarkers: (anim) => ({ offs: markers(anim, 'Offsets'), shad: markers(anim, 'Shadow') }) };
  const built = Object.entries(POSES).map(([name, spec]) => buildPose(name, { ...spec, [spec.viewer ? 'viewer' : 'side']: spec[look] }, source));
  return { dex: `${dex}s`, built, species };
}

const normal = build('normal', '0150');
writeLooks([normal, { ...normal, shiny: true, colours: SHINY }, build('shadow', '0150-0003')]);
console.log(normal.built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
