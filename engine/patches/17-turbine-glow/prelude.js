// Engine patch 17-turbine-glow: as in the anime and the games, the turbines of Reshiram, Zekrom and the fused Kyurem light up in
// battle (their Overdrive mode), in the colours and the places their sprites' own artists light them.
// When: dimly from the moment the fight starts until they faint (dark as they come out, at rest); the fused Kyurem's tubes,
// as its sprites' artist draws them in its Overdrive, grow out of its back into its tail first (PB_TB_OVERDRIVE). Brighter
// while they use a move;
// brightest, pulsing, with their signature moves (the tail lights first, then the move fires) or while the other dragon uses its
// own (Fusion Flare and Blue Flare set Zekrom's generator going, Fusion Bolt and Bolt Strike Reshiram's turbine).
// Where, as their sprites' own artists and other sprite artists agree: Reshiram's turbine and the marks on its body burn red
// (its Black and White sprite), the end of its tail glows orange, the two tips of its crest are orange. Zekrom's SpriteCollab
// sprite lights its tail itself in some frames: the cone at its tip, then past a dark ring the next ring, a line on its
// generator, and the tip of its horn; its other frames are lit to the same pattern, learnt from its lit standing frames, in the
// anime's light blue. Black Kyurem's black sections light blue (its tail's tip and band, its arm), as its artist lights them.
// White Kyurem's ribbed turbine burns red, gold while it fights, and the ends of its wings, hair and tail fan red as flame.
// Round the turbine a halo, and electricity crackling off it or embers rising. pbDrawTurbineGlow is called right after a
// fighter's sprite is drawn (edits.js).

/** Reshiram's sprite colours that light up (its sprite in Black and White): the rings of its turbine and the marks on its wings
 *  and body burn red, the inside of its turbine and its rim orange. [[its colours], [cool, hot]] */
const PB_RS_GLOW_COLOURS = [
  [[[213, 228, 247]], [[220, 50, 40], [255, 140, 40]]], // rings and marks
  [[[232, 192, 168]], [[255, 140, 40], [255, 240, 170]]], // inside the turbine
  [[[248, 128, 40]], [[255, 110, 30], [255, 210, 90]]], // its rim
  [[[192, 56, 72]], [[220, 40, 30], [255, 120, 40]]],
];

/** The two tips of Reshiram's crest, orange: `tones`, dark to light and one lighter still for the hot pulse, a pixel's tone by
 *  how light it is (`steps`, as shares of white). `rows`, on the rows facing down, down-right, right, up-right and up (the rows
 *  facing left mirror them), the [direction (degrees, screen y down), how many tips] of the tips from its head: facing the
 *  viewer or away its two strands stand apart, side on their hooked ends lie together behind its head. A tip is its farthest
 *  pixel that way (within 40 degrees) within `reach` of its head and not below it, a second one at least `apart` from the
 *  first and farther than the pixels round it; each lit `radius` round (in body sizes). */
const PB_RS_CREST = {
  tones: [[168, 48, 40], [216, 80, 40], [248, 128, 40], [255, 184, 72], [255, 230, 150]],
  steps: [0.45, 0.65, 0.85],
  rows: [[[-112, 1], [-68, 1]], [[178, 2]], [[174, 2]], [[170, 2]], [[-143, 1], [-37, 1]]],
  reach: 0.8,
  apart: 0.12,
  radius: 0.1,
};

/** The end of Reshiram's tail, past its turbine, glowing as its sprite artists light it: `rows`, where its turbine is (as
 *  Zekrom's, PB_TB_ZEKROM), measured on its rings and the curl of its tail; within `length` (in body sizes) of its tip, orange next to its outline
 *  (`rim`), light inside (`glow`) and lighter still near the tip (`core`), each [cool, hot]; facing away, `opening`; `halo`, the light round it, and
 *  `motes`, the specks streaming off it (pbTbMotes). */
const PB_RS_TAIL = {
  rows: [[-0.24, -0.08, 0.2], [-0.19, 0.08, 0.2], [-0.08, 0.14, 0.2], [0, 0.08, 0.18]], // facing down-right, its tail curls up behind it
  length: 0.22,
  rim: [[248, 128, 40], [255, 190, 90]],
  glow: [[255, 170, 110], [255, 224, 160]],
  core: [[255, 214, 160], [255, 244, 210]],
  halo: [255, 140, 50],
  motes: [[255, 245, 200], [255, 150, 50]],
  // facing away: the mouth of its turbine, `across` either side of the tip and `reach` up from it; its dark rim orange, then
  // red, its light inside as Reshiram's lit inside (PB_RS_GLOW_COLOURS), a pixel's shade by how light it is (`steps`)
  opening: {
    across: 0.17,
    reach: 0.45,
    steps: [0.35, 0.55],
    shades: [[[255, 110, 30], [255, 210, 90]], [[220, 40, 30], [255, 120, 40]], [[255, 140, 40], [255, 240, 170]]],
  },
};

/** Shiny Reshiram (its sheets told apart by their colours, `palette`'s): its rings gold, and where the normal one burns red and
 *  orange it burns purple and pink, as its Black and White sprite (the flame's 255,99,49, 255,165,49 and 222,41,8 are 206,74,206,
 *  222,115,189 and 181,24,222) and Poképédia ("sa queue brûle en pourpre") have it. In place of PB_RS_GLOW_COLOURS, PB_RS_CREST's
 *  and PB_RS_TAIL's colours. */
const PB_RS_SHINY = {
  palette: [
    [[[212, 193, 81]], [[181, 24, 222], [222, 115, 189]]], // rings and marks
    [[[182, 149, 42]], [[150, 20, 190], [206, 74, 206]]], // shaded
    [[[156, 103, 57]], [[120, 16, 160], [181, 24, 222]]],
    [[[233, 162, 211]], [[222, 115, 189], [255, 225, 245]]], // inside the turbine
    [[[206, 74, 206]], [[206, 74, 206], [239, 165, 206]]], // its rim
    [[[181, 25, 222]], [[181, 24, 222], [222, 115, 189]]],
  ],
  crest: { ...PB_RS_CREST, tones: [[120, 16, 160], [181, 24, 222], [206, 74, 206], [222, 115, 189], [245, 200, 235]] },
  tail: {
    ...PB_RS_TAIL,
    rim: [[206, 74, 206], [239, 165, 206]],
    glow: [[222, 115, 189], [245, 200, 230]],
    core: [[239, 165, 206], [255, 235, 250]],
    halo: [210, 90, 220],
    motes: [[255, 235, 250], [220, 110, 210]],
    opening: {
      ...PB_RS_TAIL.opening,
      shades: [[[206, 74, 206], [239, 165, 206]], [[181, 24, 222], [222, 115, 189]], [[222, 115, 189], [255, 225, 245]]],
    },
  },
};

/**
 * The turbines and when and how they light. `always`, how bright in battle when not using a move (dark as it comes out and
 * goes back, pbTbRelaxed, and once it faints: its Overdrive lasts the battle); `signature`, the moves
 * that light it brightest, and `partners`, the other dragon's moves that do. Where: Reshiram's colours are its own (`palette`;
 * its crest's tips, `crest`; the end of its tail, `tail`; the shiny's, `shiny`). Zekrom's and Kyurem's turbines share their body's greys and whites,
 * so theirs is found frame by frame from the middle of the body: `rows`, its [across, down, radius] on the rows facing down-right, right, up-right and up
 * (the rows facing left mirror them; facing the viewer the body hides it), in units of the body's size (the square root of its
 * pixel count), so that every sprite set of a species shares them; measured on each species' standing sprite. Lit there:
 * `learn`, the pixels its artist lights in its standing frames, by where they are from the tip of the tail; `sections`, its
 * patches of `from` colours at least that many pixels big, but high above the body's middle (its wing and horns: as its
 * artist lights Black Kyurem); `body`, the whole turbine. Hot, the light a tone brighter; with `rim`, a tone darker where it meets
 * the unlit colours. With `accents`, its artist's own light pulses too. `sets`, for the normal sprite and the shiny one (a
 * sheet takes the set whose colours it has): `tones`, the lit colours from dark to light and one lighter still, for the hot
 * pulse; `drawn`, its artist's lit colours and the tone each turns to, if not `tones`; `off`, its artist's lit colours and the
 * grey each is as it comes out, before its Overdrive (its body's own grey next to its black); `from`, the sprite's colours that light and
 * the tone each turns to; `halo`, the light round the turbine; `bolt`, its electricity's [glow, core] colours, or `ember`, its
 * embers' colours as they rise and die; `motes`, the specks of light streaming off its tail (pbTbMotes).
 */
const PB_TB_ZEKROM = {
    always: 0.45, // as its Black and White sprite in battle lights its tail
    signature: ['Fusion Bolt', 'Bolt Strike'],
    partners: ['Fusion Flare', 'Blue Flare'],
    learn: true,
    accents: true,
    sets: [
      {
        // the anime's light blue, its artist's teal shifted to it
        tones: [[24, 80, 112], [28, 104, 148], [32, 136, 184], [48, 168, 220], [80, 200, 248], [190, 236, 255]],
        drawn: [[[32, 88, 96], 0], [[32, 112, 120], 1], [[32, 144, 144], 2], [[48, 176, 184], 3], [[64, 200, 224], 4]],
        from: [[[0, 0, 0], 0], [[24, 24, 24], 0], [[40, 40, 40], 1], [[56, 56, 56], 2], [[72, 72, 72], 3], [[104, 104, 104], 4]],
        halo: [70, 185, 250],
        bolt: [[60, 190, 240], [220, 250, 255]],
        motes: [[230, 250, 255], [90, 200, 255]],
      },
      {
        // its Black and White sprite's shiny green, the lightest its highlight
        tones: [[0, 58, 33], [16, 99, 58], [8, 156, 49], [33, 206, 90], [123, 230, 132], [214, 255, 173]],
        from: [[[0, 0, 0], 0], [[18, 28, 26], 0], [[40, 52, 33], 1], [[49, 68, 65], 2], [[58, 90, 99], 3], [[58, 115, 132], 4]],
        halo: [60, 220, 110],
        bolt: [[60, 220, 120], [220, 255, 230]],
        motes: [[230, 255, 235], [90, 230, 140]],
      },
    ],
    rows: [[-0.32, 0.13, 0.3], [-0.49, 0.17, 0.39], [-0.3, 0.26, 0.35], [-0.02, 0.4, 0.36]], // its generator
  },
  PB_TB_BLACK_KYUREM = {
    always: 0.45,
    signature: ['Freeze Shock', 'Fusion Bolt'],
    partners: ['Fusion Flare', 'Blue Flare'],
    sections: 5,
    rim: true,
    accents: true,
    sets: [
      {
        tones: [[0, 54, 192], [0, 163, 255], [150, 225, 255]],
        from: [[[34, 39, 49], 1]], // its black sections: its tail's tip and band, its arm
        drawn: [[[0, 54, 192], 1], [[0, 163, 255], 1]],
        off: [[[0, 54, 192], [52, 62, 67]], [[0, 163, 255], [78, 94, 98]]],
        halo: [40, 150, 255],
        bolt: [[40, 140, 255], [210, 240, 255]],
      },
      {
        // pure green, as its Black 2 and White 2 sprite (41,107,41 and 66,255,66), its 3D model and Poképédia have it, not its
        // artist's sea green
        tones: [[41, 107, 41], [66, 255, 66], [190, 255, 190]],
        from: [[[35, 34, 49], 1]],
        drawn: [[[0, 123, 55], 1], [[9, 226, 107], 1]],
        off: [[[0, 123, 55], [52, 53, 67]], [[9, 226, 107], [67, 79, 82]]],
        halo: [60, 230, 60],
        bolt: [[60, 220, 60], [215, 255, 215]],
      },
    ],
    rows: [[-0.62, 0.17, 0.22], [-0.39, 0.22, 0.24], [-0.31, 0.39, 0.23], [-0.04, 0.46, 0.24]], // its generator
    // its tubes' colours by tone (PB_TB_OVERDRIVE): dark blue, light blue within (normal, shiny); its own sheets have them as
    // it charges and attacks (a frame with `drawn` of their light pixels or more)
    tubes: { drawn: 30, colours: [[[0, 54, 192], [0, 123, 55]], [[0, 163, 255], [9, 226, 107]]] },
  },
  PB_TB_WHITE_KYUREM = {
    always: 0.45,
    signature: ['Ice Burn', 'Fusion Flare'],
    partners: ['Fusion Bolt', 'Bolt Strike'],
    body: true,
    ends: { from: [[232, 232, 248], [192, 192, 208]], least: 30, reach: 0.45, length: 0.45 }, // its wings, hair and tail fan
    sets: [
      {
        tones: [[152, 24, 56], [224, 96, 80], [232, 184, 56], [255, 236, 150]],
        // its ribbed turbine's colours (not its green tail's nor its white fan's), normal then shiny: red, gold hot
        from: [
          [[46, 48, 54], 0], [[100, 103, 110], 0], [[144, 148, 155], 1], [[180, 183, 188], 1],
          [[46, 40, 48], 0], [[49, 66, 58], 0], [[99, 115, 99], 1], [[121, 135, 118], 1],
        ],
        halo: [255, 120, 40],
        ember: [[0, [255, 240, 150]], [0.4, [255, 150, 40]], [1, [200, 40, 20]]],
      },
    ],
    rows: [[-0.45, 0.18, 0.17], [-0.23, 0.29, 0.23], [-0.22, 0.28, 0.16], [0.05, 0.2, 0.14]], // its ribbed turbine
    // its tubes' colours by tone (PB_TB_OVERDRIVE): dark red, red within, gold where they shine; its artist's Overdrive Idle
    // has them (a frame with `drawn` of their light pixels or more); `under`, the colours of its ice (its wings, arms and head,
    // normal then shiny) that lie over its tubes on its back (pbTbHidden): its shiny body is green, its shiny ice blue
    tubes: {
      drawn: 30,
      colours: [[[152, 24, 56]], [[224, 96, 80]], [[232, 184, 56]]],
      under: [[178, 222, 238], [130, 180, 204], [66, 104, 122], [199, 215, 243], [148, 173, 216], [80, 94, 134]],
    },
  },
  PB_TB_RESHIRAM = {
    always: 0.45, // as its Black and White sprite in battle lights its tail
    signature: ['Fusion Flare', 'Blue Flare'],
    partners: ['Fusion Bolt', 'Bolt Strike'],
    palette: PB_RS_GLOW_COLOURS,
    crest: PB_RS_CREST,
    tail: PB_RS_TAIL,
    shiny: PB_RS_SHINY,
  };
/** Turbines by sprite set (dex). */
const PB_TURBINES = {
  '0643': PB_TB_RESHIRAM,
  '0643-0001': PB_TB_RESHIRAM,
  '0644': PB_TB_ZEKROM,
  '0646-0001': PB_TB_BLACK_KYUREM,
  '0646-0007': PB_TB_BLACK_KYUREM,
  '0646-0002': PB_TB_WHITE_KYUREM,
  '0646-0006': PB_TB_WHITE_KYUREM,
};

/** Black Kyurem's tubes drawn by hand in its sprites' artist's style (PB_TB_OVERDRIVE `drawn`), by anim, where his Idle's
 *  loops carried over would tangle (it hunches as it is hurt; it walks crouched, its wings spread): two pairs out of the middle
 *  of its back fanning out as they loop down into its ring, under its ice wing and arm. */
const PB_TB_BLACK_DRAWN = {
  Hurt: {
    0: [
      // facing the viewer, its turbine behind it: their loops peep out past its shoulders
      { at: 'behind', points: [[40, 37], [35, 33], [30, 34], [27, 39], [29, 46]] },
      { at: 'behind', points: [[50, 40], [55, 36], [60, 37], [63, 42], [61, 48]] },
    ],
    1: [
      { at: 'behind', points: [[43, 32], [38, 29], [33, 30], [29, 34], [27, 40]] },
      { at: 'back', points: [[44, 36], [40, 35], [35, 37], [32, 41], [31, 46]] },
    ],
    2: [
      { at: 'behind', points: [[42, 43], [37, 41], [31, 42], [26, 46], [22, 51]] },
      { at: 'back', points: [[43, 47], [39, 47], [34, 48], [30, 51], [28, 55]] },
    ],
    3: [
      // its back to the viewer: down it, the outer pair from under its ice wing
      { at: 'back', points: [[45, 48], [40, 51], [36, 55], [34, 60], [36, 66]] },
      { at: 'back', points: [[48, 49], [46, 54], [44, 59], [43, 63], [43, 68]] },
    ],
    4: [
      { at: 'back', points: [[44, 47], [39, 50], [34, 54], [32, 59], [33, 64]] },
      { at: 'back', points: [[47, 49], [44, 53], [41, 57], [39, 61], [38, 66]] },
    ],
  },
  Walk: {
    // by row on its first and third frames (one pose), and on its second and fourth (a step either way) their own
    0: [
      // facing the viewer: their loops peep out over its shoulders, behind its wings
      { at: 'behind', points: [[45, 32], [42, 24], [37, 21], [32, 25], [31, 34]] },
      { at: 'behind', points: [[57, 32], [60, 24], [65, 21], [70, 25], [72, 34]] },
    ],
    '0,1': [
      { at: 'behind', points: [[48, 34], [45, 26], [40, 23], [35, 27], [34, 36]] },
      { at: 'behind', points: [[60, 34], [63, 26], [68, 23], [73, 27], [75, 36]] },
    ],
    '0,3': [
      { at: 'behind', points: [[42, 35], [39, 27], [34, 24], [29, 28], [28, 37]] },
      { at: 'behind', points: [[54, 35], [57, 27], [62, 24], [67, 28], [69, 37]] },
    ],
    1: [
      { at: 'behind', points: [[52, 32], [46, 27], [40, 27], [35, 31], [33, 37]] },
      { at: 'back', points: [[54, 36], [49, 33], [44, 33], [40, 35], [38, 38]] },
    ],
    '1,1': [
      { at: 'behind', points: [[48, 31], [43, 26], [38, 26], [34, 29], [34, 36]] },
      { at: 'back', points: [[50, 34], [46, 30], [42, 30], [39, 32], [38, 35]] },
    ],
    '1,3': [
      { at: 'behind', points: [[54, 32], [49, 27], [43, 27], [39, 31], [37, 37]] },
      { at: 'back', points: [[56, 36], [52, 33], [47, 33], [44, 35], [42, 38]] },
    ],
    2: [
      { at: 'behind', points: [[50, 34], [44, 30], [37, 30], [32, 34], [30, 40]] },
      { at: 'back', points: [[51, 39], [46, 36], [40, 36], [36, 38], [35, 41]] },
    ],
    '2,1': [
      { at: 'behind', points: [[49, 37], [43, 33], [37, 32], [32, 36], [30, 41]] },
      { at: 'back', points: [[50, 42], [45, 39], [40, 38], [36, 40], [35, 42]] },
    ],
    '2,3': [
      { at: 'behind', points: [[50, 32], [44, 30], [38, 31], [33, 37], [31, 44]] },
      { at: 'back', points: [[51, 37], [46, 36], [41, 37], [37, 41], [36, 45]] },
    ],
    3: [
      // the outer pair looping out from under its ice wing, the inner down its back
      { at: 'back', points: [[50, 36], [43, 37], [37, 40], [33, 45], [33, 51]] },
      { at: 'back', points: [[53, 38], [49, 41], [45, 45], [42, 49], [41, 53]] },
    ],
    '3,1': [
      { at: 'back', points: [[48, 38], [41, 38], [35, 40], [31, 44], [30, 49]] },
      { at: 'back', points: [[51, 40], [46, 42], [42, 44], [39, 46], [37, 48]] },
    ],
    '3,3': [
      { at: 'back', points: [[48, 36], [43, 38], [39, 42], [37, 47], [39, 54]] },
      { at: 'back', points: [[51, 38], [49, 42], [47, 47], [46, 51], [47, 56]] },
    ],
    4: [
      // its back to the viewer: down either side of its spine
      { at: 'back', points: [[50, 34], [47, 39], [45, 44], [44, 49], [45, 54]] },
      { at: 'back', points: [[55, 34], [58, 39], [60, 44], [61, 49], [60, 54]] },
    ],
    '4,1': [
      // its tail swung aside: across its back into its ring
      { at: 'back', points: [[48, 35], [48, 41], [50, 46], [52, 52], [56, 57]] },
      { at: 'back', points: [[53, 35], [59, 41], [65, 46], [69, 52], [71, 57]] },
    ],
    '4,3': [
      { at: 'back', points: [[52, 35], [46, 40], [41, 46], [36, 51], [34, 56]] },
      { at: 'back', points: [[57, 35], [57, 40], [56, 46], [53, 51], [49, 56]] },
    ],
  },
};

/**
 * A fused Kyurem's Overdrive as its sprites' artist draws it, in the sets SpriteCollab has of it besides its own (`artist`:
 * Black_Skytemple and White_Skytemple), as its official art and its Black 2 and White 2 sprites have it: four tubes out of
 * the middle of its back, looping over into the sockets on the black ring round its turbine. In his anims `tubed` the frames
 * are its own with the tubes drawn on (no other pixels differ), so those pixels are its tubes there; with `stand` (an anim
 * and its frame), in those he left without, its tubes are carried over (pbTbTubes). With `idle`, once its tubes are in it
 * stands in his Overdrive Idle (White Kyurem crouched, its wings aflame); Black Kyurem's is its own. Either way, in its
 * Overdrive its Idle skips its first frame, its pose at rest (pbTbOverdriveFrame). He draws White Kyurem's only crouched, its
 * tail raised, where on its standing frames they no longer fit: those are carried from `drawn`, drawn by hand in his style
 * after its official art and its Black 2 and White 2 sprites, a pair out of the back of each shoulder into the sockets
 * either side of its turbine, arched close over its back: by anim, on its first frame (its Hurt, hunched, and Sleep, curled
 * up, their own; the rest from its Idle's); by row (5 to 7 are 3 to 1 mirrored), each pair's line and where it lies
 * (pbTbHidden): `behind` it, or on its `back`, under its wings, frame by frame as they move. Black Kyurem's are drawn so
 * too as it is hurt and walks (PB_TB_BLACK_DRAWN), where his Idle's loops carried over would tangle. Its own sprite's artist draws
 * them in its anims `whole`, growing in and drawn back, whole from one frame to another: those its tubes there, those
 * frames' in the frames before and after (from and to the frames given after them, if its others are posed otherwise; those
 * as in its other anims).
 */
const PB_TB_OVERDRIVE = {
  '0646-0001': {
    artist: '0646-0007',
    tubed: ['Idle', 'Hop'],
    stand: ['Idle', 1],
    whole: { Attack: [2, 14], Shoot: [2, 14], Scratch: [2, 14] },
    drawn: {
      ...PB_TB_BLACK_DRAWN,
      // its Cringe is its Hurt's first frame, in a smaller frame: 8 pixels further left, 4 higher
      Cringe: { 0: PB_TB_BLACK_DRAWN.Hurt[0].map(({ at, points }) => ({ at, points: points.map(([x, y]) => [x - 8, y - 4]) })) },
    },
  },
  '0646-0002': {
    artist: '0646-0006',
    tubed: ['Charge', 'Double', 'Swing'],
    idle: true,
    stand: ['Idle', 0],
    whole: { Attack: [3, 13], Shoot: [3, 14], RearUp: [3, 13, 1, 15] }, // RearUp's first and last frames stand as its Idle
    drawn: {
      Idle: {
        0: [
          { at: 'behind', points: [[45, 37], [44, 32], [40, 30], [37, 33], [38, 39]] },
          { at: 'behind', points: [[66, 37], [67, 32], [71, 30], [74, 33], [73, 39]] },
        ],
        1: [
          { at: 'behind', points: [[48, 31], [44, 25], [37, 22], [30, 23], [25, 28]] },
          { at: 'back', points: [[45, 36], [41, 30], [34, 27], [28, 29], [24, 34]] },
        ],
        2: [
          // between its wings, the far one over them
          { at: 'behind', points: [[48, 37], [43, 35], [36, 36], [30, 39], [25, 44]] },
          { at: 'back', points: [[49, 42], [44, 40], [38, 40], [32, 42], [27, 46]] },
        ],
        3: [
          { at: 'back', points: [[49, 35], [50, 40], [50, 45], [49, 50], [46, 56]] },
          { at: 'back', points: [[58, 36], [58, 41], [57, 46], [55, 51], [50, 56]] },
        ],
        4: [
          { at: 'back', points: [[49, 34], [50, 39], [50, 44], [48, 49], [46, 52]] },
          { at: 'back', points: [[62, 34], [61, 39], [61, 44], [63, 49], [65, 52]] },
        ],
      },
      Hurt: {
        0: [
          { at: 'behind', points: [[48, 30], [47, 24], [44, 21], [41, 24], [41, 30]] },
          { at: 'behind', points: [[66, 30], [67, 24], [70, 21], [73, 24], [73, 30]] },
        ],
        1: [
          { at: 'behind', points: [[48, 24], [44, 16], [39, 12], [34, 13], [31, 17]] },
          { at: 'back', points: [[52, 27], [48, 19], [42, 16], [36, 18], [32, 23]] },
        ],
        2: [
          { at: 'behind', points: [[48, 26], [44, 19], [38, 16], [31, 18], [26, 24]] },
          { at: 'back', points: [[45, 32], [41, 26], [35, 22], [29, 23], [24, 28]] },
        ],
        3: [
          { at: 'behind', points: [[52, 33], [47, 27], [40, 24], [33, 27], [29, 33]] },
          { at: 'back', points: [[51, 35], [46, 37], [41, 39], [36, 41], [31, 44]] },
        ],
        // 4: none, its tail raised over its back
      },
      Sleep: {
        // curled up, its tail out behind it: over its back from behind its folded wing into the sockets at the root of its tail
        0: [
          { at: 'behind', points: [[52, 14], [55, 12], [58, 12], [61, 13], [64, 16]] },
          { at: 'back', points: [[51, 16], [54, 15], [58, 15], [61, 16], [63, 18]] },
        ],
      },
    },
  },
};

/** The way frame `col` on row `row` of `anim` faces (as rows do: down, down-right, right, ... round to down-left): its row's,
 *  but a Rotate (`anims`', as SpriteCollab draws them) is its Idle's first frames turned, a step further round each frame. */
const pbTbFacing = (anim, anims, row, col) => (anims?.Rotate?.sheet === anim.sheet ? (((row - col) % 8) + 8) % 8 : row);

/** A turbine's [across, down, radius] on row `row` of a sheet (rows face down, down-right, right, ... round to down-left), or
 *  none. */
const pbTbSpot = (rows, row) => {
  if (row < 1 || row > 7) return null;
  if (row <= 4) return rows[row - 1];
  const [across, down, radius] = rows[7 - row];
  return [-across, down, radius];
};

/** The colour at `t` (0..1) along a ramp of [at, rgb] stops. */
function pbTbRamp(stops, t) {
  let i = 1;
  while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [a, from] = stops[i - 1],
    [b, to] = stops[i],
    u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return from.map((v, c) => Math.round(v + (to[c] - v) * u));
}


/** A frame (cell) of a sheet's pixels `px` (the sheet `width` wide): `at` (x, y), a pixel's index in `px`; `solid` (x, y);
 *  the middle of its pixels (mx, my) and its size (the square root of their count). None if the frame is clear. */
function pbTbBody(px, width, x0, y0, w, h) {
  const at = (x, y) => ((y0 + y) * width + x0 + x) * 4,
    solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[at(x, y) + 3] >= 200;
  let count = 0,
    mx = 0,
    my = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (solid(x, y)) {
        count++;
        mx += x;
        my += y;
      }
  return count ? { at, solid, mx: mx / count, my: my / count, size: Math.sqrt(count) } : null;
}

/** A frame (cell) of a sheet's pixels `px` (the sheet `width` wide) and the end of its tail: where its turbine is, from the
 *  middle of the body on row `row` (by `rows`); its tip, the pixel farthest from the middle of the body near the turbine and past
 *  it, and the way out to it (ux, uy); `near` (x, y), whether a pixel is round the end of the tail; `place` (x, y), where a pixel
 *  is from the tip, [back along the tail, across it], in whole pixels. None if the row hides the tail. */
function pbTbTail(px, width, x0, y0, w, h, row, rows) {
  const spot = pbTbSpot(rows, row),
    body = spot && pbTbBody(px, width, x0, y0, w, h);
  if (!body) return null;
  const { at, solid, mx, my, size } = body,
    cx = mx + spot[0] * size,
    cy = my + spot[1] * size,
    r = spot[2] * size,
    [bx, by] = [cx - mx, cy - my], // from the body to the turbine
    beyond = (x, y) => (x - cx) * bx + (y - cy) * by, // how far past the turbine, away from the body (times |b|)
    near = (x, y) => solid(x, y) && Math.hypot(x - cx, y - cy) < r * 2.6 && beyond(x, y) > -r * Math.hypot(bx, by);
  let tip = [cx, cy],
    far = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (near(x, y) && beyond(x, y) >= 0 && Math.hypot(x - mx, y - my) > far) {
        far = Math.hypot(x - mx, y - my);
        tip = [x, y];
      }
  const out = Math.hypot(tip[0] - cx, tip[1] - cy) || 1,
    [ux, uy] = [(tip[0] - cx) / out, (tip[1] - cy) / out];
  return {
    at,
    cx,
    cy,
    r,
    size,
    tip,
    mx,
    my,
    ux,
    uy,
    near,
    place: (x, y) => [
      Math.round((tip[0] - x) * ux + (tip[1] - y) * uy),
      Math.round((x - tip[0]) * uy - (y - tip[1]) * ux),
    ],
  };
}

const pbTbLearnt = new WeakMap();

/** Where a turbine's artist lights the end of its tail in its standing frames (`idle`, the sprite set's Idle) on row `row`, in
 *  the row's most lit frame: the places (pbTbTail) of its pixels in `set`'s lit colours (`lit`) and of all its pixels round
 *  the end of the tail (`shape`, to fit other frames to it); none for a row with no lit frame. */
function pbTbTemplate(idle, turbine, set, row) {
  if (!pbTbLearnt.has(idle.sheet)) pbTbLearnt.set(idle.sheet, []);
  const made = pbTbLearnt.get(idle.sheet),
    { width, height } = idle.sheet;
  if (row in made) return made[row];
  made[row] = null;
  if (row >= 1 && row < 8 && row * idle.h < height) {
    const px = pbReadPixels(idle.sheet, 0, row * idle.h, width, idle.h).data,
      lit = new Set(set.drawn ? set.drawn.map(([rgb]) => pbTbKey(rgb)) : set.tones.map(pbTbKey));
    const isLit = (i) => lit.has((px[i] << 16) + (px[i + 1] << 8) + px[i + 2]);
    let most = { lit: new Set() };
    for (let col = 0; col * idle.w < width; col++) {
      let count = 0; // its lit pixels anywhere: a frame with fewer than the best has round its tail needs no closer look
      for (let y = 0; y < idle.h; y++) for (let x = 0; x < idle.w; x++) if (isLit((y * width + col * idle.w + x) * 4)) count++;
      if (count < 8 || count <= most.lit.size) continue;
      const tail = pbTbTail(px, width, col * idle.w, 0, idle.w, idle.h, row, turbine.rows),
        frame = { lit: new Set(), shape: new Set() };
      if (!tail) continue;
      for (let y = 0; y < idle.h; y++)
        for (let x = 0; x < idle.w; x++) {
          if (!tail.near(x, y)) continue;
          const i = tail.at(x, y),
            place = pbTbPlaceKey(...tail.place(x, y));
          frame.shape.add(place);
          if (isLit(i)) frame.lit.add(place);
        }
      if (frame.lit.size > most.lit.size) most = frame;
    }
    if (most.lit.size >= 8) made[row] = most;
  }
  return made[row];
}

/** A place from the tip, or a colour, as one number: to look up many of them quickly. */
const pbTbPlaceKey = (along, across) => (along + 512) * 1024 + across + 512;
const pbTbKey = ([r, g, b]) => (r << 16) + (g << 8) + b;

/** Whether `template` (places from the tip) has [along, across], or most of the places round it (filling its holes). */
function pbTbMatches(template, [along, across]) {
  if (template.has(pbTbPlaceKey(along, across))) return true;
  let round = 0;
  for (let da = -1; da <= 1; da++)
    for (let dc = -1; dc <= 1; dc++) if ((da || dc) && template.has(pbTbPlaceKey(along + da, across + dc))) round++;
  return round >= 5;
}

/** The patches of `lit` (by pixel, y * w + x): its pixels side by side, a list each. */
function pbTbPatches(lit, w) {
  const seen = new Set(),
    patches = [];
  for (const start of lit.keys()) {
    if (seen.has(start)) continue;
    const patch = [start];
    seen.add(start);
    for (let k = 0; k < patch.length; k++) {
      const p = patch[k],
        x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (lit.has(q) && !seen.has(q)) {
          seen.add(q);
          patch.push(q);
        }
    }
    patches.push(patch);
  }
  return patches;
}

/** Lights one frame (cell) of a sheet's pixels `px` (the sheet `width` wide) into `outs`, cool and hot, in the colours of `set`
 *  (one of `turbine`'s sets; `template`, its artist's light on that row, pbTbTemplate), unless its artist lit it already in this frame; with
 *  `accents`, its artist's own light too (in `set.tones`, from `set.drawn` if the artist's colours differ). Hot is a tone
 *  brighter, but at the rim. Gives the middle of its light round the turbine, the turbine's radius and the way out along the
 *  tail, [x, y, radius, ux, uy], or none. */
function pbTbLightCell(px, outs, width, x0, y0, w, h, row, turbine, set, template, recolour) {
  const at = (x, y) => ((y0 + y) * width + x0 + x) * 4,
    colour = (i) => (px[i] << 16) + (px[i + 1] << 8) + px[i + 2],
    tones = new Map(set.from.map(([rgb, tone]) => [pbTbKey(rgb), tone])),
    drawn = new Map(set.drawn ? set.drawn.map(([rgb, tone]) => [pbTbKey(rgb), tone]) : set.tones.map((rgb, tone) => [pbTbKey(rgb), tone])),
    last = set.tones.length - 1,
    tail = pbTbTail(px, width, x0, y0, w, h, row, turbine.rows),
    own = new Map(), // its artist's light, by pixel (y * w + x): [i, tone]
    lit = new Map(); // ours
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = at(x, y),
        tone = px[i + 3] >= 200 ? drawn.get(colour(i)) : undefined;
      if (tone !== undefined) own.set(y * w + x, [i, tone]);
    }
  const already = turbine.sections ? own.size : [...own.keys()].filter((p) => tail?.near(p % w, (p - (p % w)) / w)).length;
  if (already < 4 && turbine.sections) {
    // As its artist lights Black Kyurem: every patch of the colour big enough, but for its wing and horns high above its middle.
    const { my, size } = pbTbBody(px, width, x0, y0, w, h) || {};
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = at(x, y),
          tone = px[i + 3] >= 200 ? tones.get(colour(i)) : undefined;
        if (tone !== undefined) lit.set(y * w + x, [i, tone]);
      }
    for (const patch of pbTbPatches(lit, w))
      if (patch.length < turbine.sections || patch.reduce((sum, p) => sum + (p - (p % w)) / w, 0) / patch.length < my - 0.4 * size)
        for (const p of patch) lit.delete(p);
  } else if (already < 4 && tail) {
    const { cx, cy, r, near, place } = tail;
    let fit = (place) => place;
    if (template) {
      // The tip is found a pixel or so off from frame to frame: shift the frame onto the template where its shape fits best.
      const places = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (near(x, y)) places.push(place(x, y));
      let best = -1;
      for (let da = -3; da <= 3; da++)
        for (let dc = -2; dc <= 2; dc++) {
          const fits = places.filter(([along, across]) => template.shape.has(pbTbPlaceKey(along + da, across + dc))).length;
          if (fits > best) {
            best = fits;
            fit = ([along, across]) => [along + da, across + dc];
          }
        }
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = at(x, y),
          tone = near(x, y) ? tones.get(colour(i)) : undefined;
        if (tone === undefined) continue;
        if (turbine.body ? Math.hypot(x - cx, y - cy) < r : template && pbTbMatches(template.lit, fit(place(x, y))))
          lit.set(y * w + x, [i, tone]);
      }
  }
  // The rim: where the light meets the sprite's unlit colours (not its outline, nor the clear round it).
  const unlit = (x, y) => {
    const i = at(x, y),
      p = y * w + x;
    return x >= 0 && y >= 0 && x < w && y < h && px[i + 3] >= 200 && colour(i) !== 0 && !lit.has(p) && !own.has(p);
  };
  const paint = (p, [i, tone], mine) => {
    const x = p % w,
      y = (p - x) / w,
      edge = turbine.rim && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => unlit(x + dx, y + dy));
    const shade = Math.max(0, tone - (edge ? 1 : 0));
    if (!mine || set.drawn) outs[0].set([...set.tones[shade], 255], i);
    if (mine && set.drawn) recolour.set([...set.tones[shade], 255], i);
    outs[1].set([...set.tones[Math.min(shade + 1, last)], 255], i);
  };
  if (turbine.accents) for (const [p, light] of own) paint(p, light, true);
  for (const [p, light] of lit) paint(p, light, false);
  if (!tail) return null;
  let sx = 0,
    sy = 0,
    n = 0;
  for (const p of [...own.keys(), ...lit.keys()]) {
    const x = p % w,
      y = (p - x) / w;
    if (tail.near(x, y)) {
      sx += x;
      sy += y;
      n++;
    }
  }
  return [n ? sx / n : tail.cx, n ? sy / n : tail.cy, tail.r, tail.ux, tail.uy];
}

/** Lights the tips of Reshiram's crest in one frame (cell) into `outs`, cool and hot: from its head `head` (the frame's
 *  offsets), its farthest pixel each way of `crest.rows`, and round it, orange by how light. */
function pbRsLightCrest(px, outs, width, x0, y0, w, h, row, head, crest) {
  const at = (x, y) => ((y0 + y) * width + x0 + x) * 4,
    solid = (x, y) => px[at(x, y) + 3] >= 200,
    ways = row <= 4 ? crest.rows[row] : crest.rows[8 - row].map(([way, tips]) => [180 - way, tips]),
    last = crest.tones.length - 1;
  let count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) count++;
  const size = Math.sqrt(count),
    reach = (x, y) => Math.hypot(x - head.x, y - head.y),
    tips = [];
  for (const [way, many] of ways) {
    const that = []; // its pixels that way, farthest first
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const off = Math.abs(((((Math.atan2(y - head.y, x - head.x) * 180) / Math.PI - way + 540) % 360) - 180));
        if (solid(x, y) && reach(x, y) <= crest.reach * size && y <= head.y + 0.15 * size && off <= 40) that.push([x, y]);
      }
    that.sort((p, q) => reach(...q) - reach(...p));
    const outmost = ([x, y]) => {
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && solid(x + dx, y + dy) && reach(x + dx, y + dy) > reach(x, y))
            return false;
      return true;
    };
    if (that[0]) tips.push(that[0]);
    const second = many > 1 && that.find((p) => Math.hypot(p[0] - that[0][0], p[1] - that[0][1]) >= crest.apart * size && outmost(p));
    if (second) tips.push(second);
  }
  for (const tip of tips)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = at(x, y),
          lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
        if (!solid(x, y) || lum < 0.15 || Math.hypot(x - tip[0], y - tip[1]) > crest.radius * size) continue; // not its outline
        const tone = crest.steps.filter((step) => lum >= step).length;
        outs.forEach((out, hot) => out.set([...crest.tones[Math.min(tone + hot, last)], 255], i));
      }
}

/** Sets alight the ends of a frame's (cell's) white parts into `outs`, cool and hot, in `set`'s tones, as White Kyurem's artist
 *  burns its wings, hair and tail fan: of each patch of `ends.from` colours at least `ends.least` pixels big that reaches
 *  `ends.reach` from the body's middle, the last `ends.length` (both in body sizes) to its farthest pixel, red at the tip and
 *  the outline round it, then red, then a band of gold where they meet the white, in tongues; unless its artist lit the frame
 *  already. */
function pbTbLightEnds(px, outs, width, x0, y0, w, h, ends, set) {
  const body = pbTbBody(px, width, x0, y0, w, h);
  if (!body) return;
  const { at, solid, mx, my, size } = body,
    colour = (i) => `${px[i]},${px[i + 1]},${px[i + 2]}`,
    white = new Set(ends.from.map((rgb) => rgb.join())),
    fire = set.tones[0].join(),
    last = set.tones.length - 1,
    parts = new Map(); // white pixels (y * w + x): i
  let already = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = at(x, y);
      if (!solid(x, y)) continue;
      if (colour(i) === fire) already++;
      if (white.has(colour(i))) parts.set(y * w + x, i);
    }
  if (already >= 4) return;
  const paint = (i, tone) => outs.forEach((out, hot) => out.set([...set.tones[Math.min(tone + hot, last)], 255], i)),
    from = (p) => Math.hypot((p % w) - mx, (p - (p % w)) / w - my);
  for (const patch of pbTbPatches(parts, w)) {
    const tip = patch.reduce((best, p) => (from(p) > from(best) ? p : best));
    if (patch.length < ends.least || from(tip) < ends.reach * size) continue;
    const tx = tip % w,
      ty = (tip - tx) / w,
      [ux, uy] = [(tx - mx) / from(tip), (ty - my) / from(tip)];
    // an end only where it meets the clear past its outline, not the rest of the body (as its hair on its neck)
    if (![1, 2, 3].some((step) => !solid(Math.round(tx + ux * step), Math.round(ty + uy * step)))) continue;
    for (const p of patch) {
      const x = p % w,
        y = (p - x) / w,
        across = Math.round((x - tx) * -uy + (y - ty) * ux),
        t = Math.hypot(x - tx, y - ty) / (ends.length * size) + (pbLmNoise(across * 7 + 3) - 0.5) * 0.3; // its tongues
      if (t >= 0.6) continue;
      paint(parts.get(p), t < 0.12 ? 0 : t < 0.5 ? 1 : 2);
      if (t < 0.5)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (solid(x + dx, y + dy) && colour(at(x + dx, y + dy)) === '0,0,0') paint(at(x + dx, y + dy), 0);
    }
  }
}

/** Lights the end of Reshiram's tail in one frame (cell) into `outs`, cool and hot, as `end` (PB_RS_TAIL) says. Gives the
 *  middle of its light, its turbine's radius and the way out along the tail, [x, y, radius, ux, uy], or none. */
function pbRsLightTail(px, outs, width, x0, y0, w, h, row, end) {
  const tail = pbTbTail(px, width, x0, y0, w, h, row, end.rows);
  if (!tail) return null;
  const { at, near, cx, cy, mx, my, size } = tail,
    [ax, ay] = [cx - mx, cy - my].map((v) => v / (Math.hypot(cx - mx, cy - my) || 1)), // from the body through the turbine
    dark = (x, y) => {
      const i = at(x, y);
      return x < 0 || y < 0 || x >= w || y >= h || px[i + 3] < 200 || px[i] + px[i + 1] + px[i + 2] === 0;
    };
  // its tip: its farthest pixel along that way, within 35 degrees of it (not a wing's tip off to the side)
  let tip = null,
    far = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const along = (x - cx) * ax + (y - cy) * ay;
      if (along > far && along >= Math.hypot(x - cx, y - cy) * Math.cos((35 * Math.PI) / 180) && !dark(x, y)) {
        far = along;
        tip = [x, y];
      }
    }
  if (!tip) return null;
  let sx = 0,
    sy = 0,
    n = 0;
  const { opening } = end;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (dark(x, y) || !near(x, y)) continue;
      const i = at(x, y),
        lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
      let lit;
      if (row === 4) {
        // Seen from behind, the mouth of its turbine above the tip burns, by its shades as its artist draws it; the tip
        // in front of it stays white.
        if (Math.abs(x - tip[0]) > opening.across * size || tip[1] - y > opening.reach * size || lum > 0.88) continue;
        lit = opening.shades[opening.steps.filter((step) => lum >= step).length];
      } else {
        const t = Math.hypot(x - tip[0], y - tip[1]) / (end.length * size);
        if (t >= 1) continue;
        lit = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => dark(x + dx, y + dy)) ? end.rim : t < 0.5 ? end.core : end.glow;
      }
      outs.forEach((out, hot) => out.set([...lit[hot], 255], at(x, y)));
      sx += x;
      sy += y;
      n++;
    }
  return n ? [sx / n, sy / n, tail.r, ax, ay] : null;
}

/** The tubes in one frame of a sheet (pixels `px`, `width` wide; the frame at x0, y0, w by h), [x, y, tone] in the frame, by
 *  `tone`'s colours (a colour's tone, 0 dark, 1 light and up lighter). As its artist draws them: a light line a pixel or two
 *  across between dark ones; not the broad patches of light (the arm's and the tail's sections: any light 3 pixels square, and
 *  3 pixels round it), nor specks (pbTbPieces). */
function pbTbThinPixels(px, width, x0, y0, w, h, tone) {
  const of = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return undefined;
      const i = ((y0 + y) * width + x0 + x) * 4;
      return px[i + 3] >= 200 ? tone.get(`${px[i]},${px[i + 1]},${px[i + 2]}`) : undefined;
    },
    near = (x, y, r, test) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (test(x + dx, y + dy)) return true;
      return false;
    },
    broad = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++)
      if (!near(x, y, 1, (u, v) => !(of(u, v) >= 1)))
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h) broad[x + dx + (y + dy) * w] = 1;
  const line = (x, y) => of(x, y) >= 1 && !broad[x + y * w],
    kept = new Map(); // by place: its tone
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = of(x, y);
      if (t !== undefined && !broad[x + y * w] && (t >= 1 || near(x, y, 1, line))) kept.set(x + y * w, t);
    }
  return pbTbPieces(kept.keys(), w).flatMap((piece) => piece.map((at) => [at % w, Math.floor(at / w), kept.get(at)]));
}

/** Of `places` (x + y * w in a frame `w` wide), the pieces of 16 or more pixels touching, by side or corner, each its places. */
function pbTbPieces(places, w) {
  const left = new Set(places),
    pieces = [];
  for (const start of left) {
    const piece = new Set([start]);
    for (const at of piece) {
      const x = at % w,
        y = (at - x) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < w && left.has(x + dx + (y + dy) * w)) piece.add(x + dx + (y + dy) * w);
    }
    for (const at of piece) left.delete(at); // a Set's later entries deleted are not visited
    if (piece.size >= 16) pieces.push([...piece]);
  }
  return pieces;
}

/** A sheet (an image) outlined as the engine outlines the sheets it loads: each clear pixel with a pixel of its frame (`w` by
 *  `h`) beside it, above or below, rgb(26, 16, 24). */
function pbTbOutlined(img, w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }),
    g = c.getContext('2d', { willReadFrequently: true }); // (its frames are read again: pbReadPixels)
  g.drawImage(img, 0, 0);
  const out = g.getImageData(0, 0, c.width, c.height),
    px = out.data.slice(),
    solid = (x, y) => px[(y * c.width + x) * 4 + 3] > 0;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const u = x % w,
        v = y % h;
      if (!solid(x, y) && ((u > 0 && solid(x - 1, y)) || (u < w - 1 && solid(x + 1, y)) || (v > 0 && solid(x, y - 1)) || (v < h - 1 && solid(x, y + 1))))
        out.data.set([26, 16, 24, 255], (y * c.width + x) * 4);
    }
  g.putImageData(out, 0, 0);
  return c;
}

/**
 * Tubes drawn by hand on a frame (PB_TB_OVERDRIVE `drawn`), as pixels [x, y, tone] in its artist's style: each
 * bundle (`bundles`) `n` tubes side by side, `gap` pixels apart, along a line through its `points` (a Catmull-Rom curve);
 * each tube a pixel wide without corners, red (tone 1), gold (tone 2) along its top where the light catches it, edged dark
 * red (tone 0), tubes side by side sharing their edges; a later tube over an earlier.
 */
function pbTbDrawnTubes(bundles) {
  const drawn = new Map(); // by place ("x,y"): tone
  for (const { points, n = 1, gap = 2 } of bundles) {
    const line = [],
      at = (k) => points[Math.max(0, Math.min(points.length - 1, k))];
    for (let k = 0; k < points.length - 1; k++)
      for (let s = 0; s < 1; s += 1 / 48) {
        const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)],
          c = (d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * s + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * s * s + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * s * s * s);
        line.push([c(0), c(1)]);
      }
    line.push(points[points.length - 1]);
    for (let tube = 0; tube < n; tube++) {
      const off = (tube - (n - 1) / 2) * gap,
        path = [];
      line.forEach(([x, y], k) => {
        const [ax, ay] = line[Math.max(0, k - 1)],
          [bx, by] = line[Math.min(line.length - 1, k + 1)],
          long = Math.hypot(bx - ax, by - ay) || 1,
          p = [Math.round(x - ((by - ay) / long) * off), Math.round(y + ((bx - ax) / long) * off)],
          last = path[path.length - 1];
        if (last && last[0] === p[0] && last[1] === p[1]) return;
        const before = path[path.length - 2];
        if (before && Math.abs(before[0] - p[0]) === 1 && Math.abs(before[1] - p[1]) === 1) path.pop(); // a corner: pixel art's clean line
        path.push(p);
      });
      const top = Math.min(...path.map(([, y]) => y)),
        own = new Set(path.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of path) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (!own.has(`${x + dx},${y + dy}`)) drawn.set(`${x + dx},${y + dy}`, 0); // its edge, over a tube it crosses
        drawn.set(`${x},${y}`, y <= top + 1 ? 2 : 1);
      }
    }
  }
  const pixels = [...drawn].map(([place, tone]) => [...place.split(',').map(Number), tone]);
  return pixels.map(([x, y, tone]) => [x, y, tone === 2 && drawn.get(`${x},${y - 2}`) > 0 ? 1 : tone]); // gold only on the tube on top
}

/**
 * Whether a tube's pixel at `i` in a sheet's pixels `px` (`width` wide) is hidden by its sprite there, the tube lying `at`
 * (PB_TB_OVERDRIVE `drawn`): `behind` it, under any of it; on its `back`, under the colours `under` (a Set of "r,g,b": its
 * wings, arms and head), its whites and their dark edges, over the rest of its body; else under its whites and its ice (white,
 * light and cool, or light blue) alone.
 */
function pbTbHidden(px, i, width, at, under) {
  const kind = (j) => {
    const [r, g, b] = px.subarray(j, j + 3),
      light = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    if (px[j + 3] < 200) return 'clear';
    if (light > 0.9 || (light > 0.72 && b - r >= 10) || (light > 0.42 && b - r >= 25)) return 'white';
    if (under?.has(`${r},${g},${b}`)) return 'under';
    return light < 0.42 ? 'dark' : 'body';
  };
  const here = kind(i);
  if (here === 'clear') return false;
  if (at === 'behind' || here === 'white') return true;
  if (at !== 'back') return false;
  if (here === 'under') return true;
  const step = 4 * width;
  return here === 'dark' && [-step, -4, 4, step].some((d) => /white|under/.test(kind(i + d)));
}

/** Pixels [x, y, ...] of a frame `w` wide without those in pieces (side by side) smaller than `least`: no specks of a tube
 *  where only a little of it shows past its wings and whites. */
function pbTbWithoutSpecks(pixels, w, least) {
  const at = new Map(pixels.map((p) => [p[0] + p[1] * w, p])),
    seen = new Set(),
    kept = [];
  for (const start of at.keys()) {
    if (seen.has(start)) continue;
    const piece = [start];
    seen.add(start);
    for (let k = 0; k < piece.length; k++)
      for (const next of [1, -1, w, -w].map((d) => piece[k] + d))
        if (at.has(next) && !seen.has(next)) {
          seen.add(next);
          piece.push(next);
        }
    if (piece.length >= least) kept.push(...piece.map((place) => at.get(place)));
  }
  return kept;
}

/** The key in `drawn` (PB_TB_OVERDRIVE's) of row `row`'s tubes on frame `col`: its first frame's by row, another's (posed
 *  otherwise) by "row,frame". */
const pbTbHandKey = (row, col) => (col ? `${row},${col}` : `${row}`);

/** Tubes drawn by hand (`drawn`, PB_TB_OVERDRIVE's) on row `row` of a frame `w` wide (its first, or `col`), as pixels [x,
 *  y, tone, at]; rows 5 to 7 those of 3 to 1 mirrored; in as many `tones` as its tubes have (Black Kyurem's two, no gold:
 *  light blue there); along their lines' points `move`d (into another frame, pbTbTubes), drawn afresh there. */
const pbTbHandTubes = (drawn, row, w, tones = 3, move = (p) => p, col = 0) => {
  const own = drawn[pbTbHandKey(row, col)],
    mirror = ({ at, points }) => ({ at, points: points.map(([x, y]) => [w - 1 - x, y]) }),
    lines = own || (drawn[pbTbHandKey(8 - row, col)] || []).map(mirror);
  return lines.flatMap(({ at, points }) =>
    pbTbDrawnTubes([{ n: 2, points: points.map(move) }]).map(([x, y, tone]) => [x, y, Math.min(tone, tones - 1), at]),
  );
};

/** In one of a fused Kyurem's own anims `whole` (`od`, its PB_TB_OVERDRIVE; `anims`, its set's), or one drawn from the same
 *  sheet (its Rumble is its RearUp), the frame whose light frame `col` of `anim` has, the nearest with its tubes whole:
 *  { name, from }; none in its other anims, nor in its frames posed unlike those. */
const pbTbWholeFrom = (od, anims, anim, col) => {
  const name = Object.keys(od?.whole || {}).find((n) => anims?.[n] === anim || (!!anim?.sheet && anims?.[n]?.sheet === anim.sheet));
  if (!name) return null;
  const [first, last, start = 0, end = Infinity] = od.whole[name];
  return col < start || col > end ? null : { name, from: Math.max(first, Math.min(last, col)) };
};

const pbTbArtists = new Map(); // by sprite set (dex): pbTbArtist's, null while loading or if it failed to

/**
 * The artist's Overdrive of a fused Kyurem's sprite set `dex` (`od`, its PB_TB_OVERDRIVE; `anims`, the set's anims; `turbine`,
 * its PB_TURBINES), loaded the first time asked and null till then: `tubes`, by anim of his `tubed`, its tubes' pixels
 * [x, y, tone] by "row,column", where his frame differs from its own in its tubes' colours (in its own anims `whole`, its
 * own frame's pixels in them); and if `od.idle`, `idle`: his
 * Idle, as its own Idle with his sheet (outlined as the engine outlines its own), then the same with his shiny sheet.
 */
function pbTbArtist(dex, od, anims, turbine) {
  if (pbTbArtists.has(dex)) return pbTbArtists.get(dex);
  pbTbArtists.set(dex, null);
  const image = (src) =>
      new Promise((ok, fail) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = () => fail(new Error('failed to load ' + src));
        img.src = src;
      }),
    pixels = (img) => {
      return pbReadPixels(img).data;
    },
    tone = new Map(turbine.tubes.colours.flatMap((colours, n) => colours.map((rgb) => [rgb.join(), n]))),
    toneAt = (q, i) => (q[i + 3] >= 200 ? tone.get(`${q[i]},${q[i + 1]},${q[i + 2]}`) : undefined),
    // a sheet's pixels [x, y, tone] by "row,column" of frames w by h, those `kept` (by index into its pixels, its tone or none)
    byFrame = (img, w, h, kept) => {
      const frames = new Map();
      for (let i = 0; i < img.width * img.height * 4; i += 4) {
        const t = kept(i);
        if (t === undefined) continue;
        const x = (i / 4) % img.width,
          y = (i / 4 - x) / img.width,
          key = `${Math.floor(y / h)},${Math.floor(x / w)}`;
        if (!frames.has(key)) frames.set(key, []);
        frames.get(key).push([x % w, y % h, t]);
      }
      return frames;
    },
    sheet = (set, name) => image(`assets/sprites/${set}/${name}-Anim.png`),
    tubed = od.tubed.map(async (name) => {
      const [own, his] = await Promise.all([sheet(dex, name), sheet(od.artist, name)]),
        { w, h } = anims[name];
      if (own.width !== his.width || own.height !== his.height) return [name, new Map()];
      const p = pixels(own),
        q = pixels(his),
        same = (i) => p[i] === q[i] && p[i + 1] === q[i + 1] && p[i + 2] === q[i + 2] && p[i + 3] === q[i + 3];
      return [name, byFrame(own, w, h, (i) => (same(i) ? undefined : toneAt(q, i)))];
    }),
    idle =
      od.idle &&
      Promise.all([
        image(`assets/sprites/${od.artist}/Idle-Anim.png`),
        image(`/baked2/shiny/${od.artist}/Idle.png`), // baked as the engine bakes them: outlined
        fetch(`assets/sprites/${od.artist}/AnimData.xml`).then((r) => r.text()),
        fetch(`/baked2/shiny/${od.artist}.json`).then((r) => r.json()), // its markers, the same normal or shiny
      ]).then(([normal, shiny, xml, markers]) => {
        const { w, h } = anims.Idle,
          durations = [...xml.match(/<Name>Idle<\/Name>[\s\S]*?<\/Anim>/)[0].matchAll(/<Duration>(\d+)/g)].map((m) => +m[1]),
          as = (sheet) =>
            Object.assign(Object.create(anims.Idle), {
              sheet,
              offs: markers.Idle.offs,
              shad: markers.Idle.shad,
              cols: durations.length,
              durations,
              total: durations.reduce((t, d) => t + d, 0),
            });
        return [as(pbTbOutlined(normal, w, h)), as(shiny)];
      });
  // its own light in its anims `whole`, frame by frame: its tubes, its wings aflame
  const whole = Object.keys(od.whole || {}).map(async (name) => {
    const own = await sheet(dex, name),
      p = pixels(own);
    return [name, byFrame(own, anims[name].w, anims[name].h, (i) => toneAt(p, i))];
  });
  Promise.all([Promise.all([...tubed, ...whole]), idle]).then(
    ([tubes, idle]) => pbTbArtists.set(dex, { tubes: Object.fromEntries(tubes), idle }),
    (e) => console.warn('patch 17: no Overdrive for ' + dex, e), // its tubes then left out
  );
  return null;
}

/** Fighter `f`'s frame in its Overdrive, as its spec's drawAs (`a`, its anim): its Overdrive Idle (PB_TB_OVERDRIVE), past
 *  the first frame, its pose at rest, on a loop; his `idle` only once its tubes are in. Else none: its own frame. */
function pbTbOverdriveFrame(f, a) {
  const od = PB_TB_OVERDRIVE[f.spec?.dex],
    into = f.pbOverdrive || 0;
  if (!od || into <= 0 || a !== f.sp?.anims?.Idle || f.freezeFrame != null) return null;
  const idle = od.idle ? into >= 1 && pbTbArtists.get(f.spec.dex)?.idle?.[f.rkShiny ? 1 : 0] : a;
  if (!idle || idle.durations.length < 2) return null;
  const d = idle.durations;
  let t = f.animT % (idle.total - d[0]),
    i = 1;
  while (i < d.length - 1 && t >= d[i]) t -= d[i++];
  return { a: idle, i };
}

let pbTbTubeCell = null; // a frame's tubes, drawn there to be laid over it as its frame is

/** Its tubes (pbTbTubes' `pixels`) over its frame, as cn draws the frame (`now`, the engine's io, row `row`): out as far as
 *  `out` (0 in its back, 1 into its turbine), dark and light in `tones`' first two, a tone lighter where they are growing,
 *  and lit a tone lighter still by `hot` (0 to 1) as its turbine is. */
function pbTbDrawTubes(ctx, now, row, pixels, out, tones, hot) {
  const a = now.a,
    cell = (pbTbTubeCell ||= document.createElement('canvas')),
    g = cell.getContext('2d'),
    css = tones.map((rgb) => `rgb(${rgb})`),
    c = a.shad?.[row]?.[now.i]?.centroid || { x: a.w / 2, y: a.h * 0.75 },
    paint = (lighter) => {
      g.clearRect(0, 0, cell.width, cell.height);
      for (const [x, y, tone, along] of pixels)
        if (along <= out) {
          g.fillStyle = css[tone + lighter(along)];
          g.fillRect(x, y, 1, 1);
        }
    };
  if (cell.width < a.w || cell.height < a.h) Object.assign(cell, { width: Math.max(cell.width, a.w), height: Math.max(cell.height, a.h) });
  ctx.save();
  ctx.translate(Math.round(now.x), Math.round(now.y - now.z));
  if (now.tilt) ctx.rotate(now.tilt);
  ctx.scale(now.sx, now.sy);
  ctx.globalAlpha = 1;
  paint((along) => (out < 1 && along > out - 0.12 ? 1 : 0));
  ctx.drawImage(cell, 0, 0, a.w, a.h, -c.x, -c.y, a.w, a.h);
  if (hot > 0) {
    paint(() => 1);
    ctx.globalAlpha = hot;
    ctx.drawImage(cell, 0, 0, a.w, a.h, -c.x, -c.y, a.w, a.h);
  }
  ctx.restore();
}

const pbTbSheets = new WeakMap();

/** How many pixels of each colour (black aside) a sheet has: (r << 16) + (g << 8) + b → the number. */
function pbTbColours(sheet) {
  const px = pbReadPixels(sheet).data,
    counts = new Map();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const colour = (px[i] << 16) + (px[i + 1] << 8) + px[i + 2];
    if (colour) counts.set(colour, (counts.get(colour) || 0) + 1);
  }
  return counts;
}

/** A sheet's empty glow sheets, and the turbine and the set of colours that light it: normal or shiny, whichever it has most of. */
function pbTbSheetsOf({ sheet }, turbine) {
  const { width, height } = sheet,
    counts = pbTbColours(sheet),
    many = (colours) => colours.reduce((n, rgb) => n + (counts.get(pbTbKey(rgb)) || 0), 0),
    paletted = (palette) => many(palette.flatMap(([colours]) => colours));
  if (turbine.shiny && paletted(turbine.shiny.palette) > paletted(turbine.palette)) turbine = { ...turbine, ...turbine.shiny };
  const has = (s) => many(s.from.map(([rgb]) => rgb)),
    set = turbine.palette
      ? turbine.tail // its tail's colours, for its halo and specks
      : turbine.sets.reduce((best, s) => (has(s) > has(best) ? s : best)),
    canvas = () => Object.assign(document.createElement('canvas'), { width, height });
  return { turbine, set, cool: canvas(), hot: canvas(), own: set?.drawn ? canvas() : null, off: set?.off ? canvas() : null, spots: new Map(), lit: new Map() };
}

/** A sprite sheet's two glow sheets, cool and hot, for `turbine` (PB_TURBINES; `anims`, its sprite set's anims, its Idle to
 *  learn from): its turbine lit, all else clear; `own`, its artist's own light recoloured, if its set says so, and `off`, that
 *  light grey (its set's `off`), as it is before its Overdrive; where its light is in each frame (`spots`, by "row,column"),
 *  if found frame by frame, and the pixels of each on `cool` (`lit`, by the same); and the set of colours it took (`set`). On
 *  them are the frame `row`, `col` and those asked for before: all of a sheet at once stopped the game for half a second. */
function pbTurbineSheets(anim, turbine, anims, row, col) {
  const { sheet, w, h } = anim;
  if (!pbTbSheets.has(sheet)) pbTbSheets.set(sheet, pbTbSheetsOf(anim, turbine));
  const made = pbTbSheets.get(sheet),
    key = `${row},${col}`;
  if (!made.lit.has(key)) pbTbLightFrame(made, anim, anims, row, col, key, pbReadPixels(sheet, col * w, row * h, w, h).data);
  return made;
}

/** Lights the frame `row`, `col` on `made`, its sheet's (pbTurbineSheets); `px`: the frame's pixels. */
function pbTbLightFrame(made, anim, anims, row, col, key, px) {
  const { w, h } = anim,
    { turbine, set, spots } = made,
    [cool, hot, recolour, unlit] = [0, 1, 2, 3].map(() => new ImageData(w, h)),
    outs = [cool, hot],
    glows = [cool.data, hot.data],
    facing = pbTbFacing(anim, anims, row, col);
  let spot = null;
  if (turbine.palette) {
    made.palette ||= new Map(turbine.palette.flatMap(([colours, lit]) => colours.map((rgb) => [pbTbKey(rgb), lit])));
    for (let i = 0; i < px.length; i += 4) {
      const lit = px[i + 3] > 200 && made.palette.get(pbTbKey([px[i], px[i + 1], px[i + 2]]));
      if (lit) outs.forEach((out, n) => out.data.set([...lit[n], 255], i));
    }
    const head = turbine.crest && anim.offs?.[row]?.[col]?.head;
    if (head) pbRsLightCrest(px, glows, w, 0, 0, w, h, facing, head, turbine.crest);
    if (turbine.tail) spot = pbRsLightTail(px, glows, w, 0, 0, w, h, facing, turbine.tail);
  } else {
    const idle = anims?.Idle,
      template = turbine.learn && idle?.sheet ? pbTbTemplate(idle, turbine, set, facing) : null;
    spot = pbTbLightCell(px, glows, w, 0, 0, w, h, facing, turbine, set, template, recolour.data);
    if (turbine.ends) pbTbLightEnds(px, glows, w, 0, 0, w, h, turbine.ends, set);
    if (set.off) {
      made.grey ||= new Map(set.off.map(([rgb, to]) => [pbTbKey(rgb), to]));
      for (let i = 0; i < px.length; i += 4) {
        const to = px[i + 3] >= 200 && made.grey.get(pbTbKey([px[i], px[i + 1], px[i + 2]]));
        if (to) unlit.data.set([...to, 255], i);
      }
    }
  }
  if (spot) spots.set(key, spot);
  made.lit.set(key, cool.data);
  for (const [to, image] of [[made.cool, cool], [made.hot, hot], [made.own, recolour], [made.off, unlit]])
    to?.getContext('2d').putImageData(image, col * w, row * h);
}

const pbTbTubeSheets = new WeakMap(); // pbTbTubes' makings, by sheet

/**
 * A fused Kyurem's tubes in a frame (row `row`, column `col`) of one of its sheets (`anim`, of its sprite set `dex`'s
 * `anims`; `od`, its PB_TB_OVERDRIVE), as pixels [x, y, tone, along]: its artist's in his `tubed` anims (none on his frames
 * without); in its own anims `whole`, its own of its frame nearest with them whole; in the others, if it has a `stand`,
 * those of `drawn` on the anim's first frame (or on the frame itself, posed otherwise), its row, moved with the middle of
 * its body; or else of `stand` (or `drawn` on it) on the row facing the same way (pbTbFacing; a sheet of one row, as it
 * sleeps, faces the way its head is from the middle of its body), moved with the middle of its body and turned and sized
 * as the line from it to its turbine (where patch 17 finds it) is; those drawn by hand drawn afresh along their lines so
 * moved, crisp; hidden where it covers them (pbTbHidden; those drawn by hand without specks); none where its artist drew
 * them himself (as Black Kyurem charges and attacks, and in his Idle). `along`, how far
 * from its back (0) to its turbine (1), the way they grow (pbTbDrawTubes): by how far from its turbine, or facing the viewer
 * from the bottom of them. Null till its artist's sets load (pbTbArtist).
 */
function pbTbTubes(anim, turbine, anims, row, col, od, dex) {
  const artist = pbTbArtist(dex, od, anims, turbine);
  if (!artist) return null;
  const { sheet } = anim;
  let made = pbTbTubeSheets.get(sheet);
  if (!made) {
    made = { px: pbReadPixels(sheet).data, frames: new Map() };
    pbTbTubeSheets.set(sheet, made);
  }
  const key = `${row},${col}`;
  if (made.frames.has(key)) return made.frames.get(key);
  const along = (pixels, a, r, c) => {
      const spot = pbTurbineSheets(a, turbine, anims, r, c).spots.get(`${r},${c}`),
        [tx, ty] = spot || [pixels.reduce((x, p) => x + p[0], 0) / pixels.length, Math.max(...pixels.map((p) => p[1]))],
        far = pixels.map(([x, y]) => Math.hypot(x - tx, y - ty)),
        most = Math.max(...far) || 1;
      return pixels.map(([x, y, tone, at], n) => [x, y, tone, 1 - far[n] / most, at]);
    },
    tone = new Map(turbine.tubes.colours.flatMap((colours, n) => colours.map((rgb) => [rgb.join(), n]))),
    name = od.tubed.find((n) => anims?.[n] === anim),
    whole = pbTbWholeFrom(od, anims, anim, col),
    drawn = (a, r, c) => artist.tubes[a]?.get(`${r},${c}`);
  let pixels = null;
  if (name) pixels = drawn(name, row, col)?.length ? along(drawn(name, row, col), anim, row, col) : null;
  else if (whole) {
    // those of its frame with them whole, moved with the middle of its body: its pose the same
    const [now, was] = [col, whole.from].map((c) => anim.offs?.[row]?.[c]?.center),
      [dx, dy] = now && was ? [now.x - was.x, now.y - was.y] : [0, 0],
      own = drawn(whole.name, row, whole.from);
    pixels = own?.length ? along(own.map(([x, y, tone]) => [x + dx, y + dy, tone]), anim, row, col) : null;
  } else if (od.stand && pbTbThinPixels(made.px, sheet.width, col * anim.w, row * anim.h, anim.w, anim.h, tone).filter((p) => p[2] >= 1).length < turbine.tubes.drawn) {
    const hand = Object.keys(od.drawn || {}).find((n) => anims?.[n] === anim),
      // on the anim's own frames: from its first, or the frame itself if drawn on (posed otherwise)
      ownFrame = hand && [row, 8 - row].some((r) => od.drawn[hand][pbTbHandKey(r, col)]) ? col : 0,
      [standName, standCol] = hand ? [hand, ownFrame] : od.stand,
      stand = anims?.[standName],
      o = anim.offs?.[row]?.[0],
      head = o?.head && o.center ? Math.atan2(o.head.y - o.center.y, o.head.x - o.center.x) : Math.PI / 2,
      as = hand ? row : sheet.height > anim.h ? pbTbFacing(anim, anims, row, col) : ((Math.round(2 - (head * 4) / Math.PI) % 8) + 8) % 8,
      byHand = od.drawn?.[standName], // drawn by hand on its stand (White Kyurem's Idle) or on the anim's own first frame
      from = byHand ? null : drawn(standName, as, standCol),
      centre = anim.offs?.[row]?.[col]?.center,
      was = stand?.offs?.[as]?.[standCol]?.center;
    if ((byHand || from?.length) && stand && centre && was) {
      const spot = pbTurbineSheets(anim, turbine, anims, row, col).spots.get(key),
        wasSpot = pbTurbineSheets(stand, turbine, anims, as, standCol).spots.get(`${as},${standCol}`),
        // turned and sized as the line from the middle of its body to its turbine is: a point here (x, y) the point there
        // [was.x + dx * cos - dy * sin, was.y + dx * sin + dy * cos], dx and dy its way from the middle of its body
        [vx, vy] = spot && wasSpot ? [wasSpot[0] - was.x, wasSpot[1] - was.y] : [1, 0],
        [ux, uy] = spot && wasSpot ? [spot[0] - centre.x, spot[1] - centre.y] : [1, 0],
        size = Math.hypot(vx, vy) / (Math.hypot(ux, uy) || 1),
        turn = Math.atan2(vy, vx) - Math.atan2(uy, ux),
        cos = Math.cos(turn) * size,
        sin = Math.sin(turn) * size,
        under = new Set((turbine.tubes.under || []).map((rgb) => rgb.join()));
      let carried = []; // [x, y, tone, along, at] here
      if (byHand) {
        // their lines' points moved and the tubes drawn afresh along them, crisp pixel lines however it moves: on the
        // anim's own frames, posed as the one they are drawn on, as the middle of its body moves; from another anim's,
        // turned and sized so
        const det = cos * cos + sin * sin,
          move = hand
            ? ([x, y]) => [x + centre.x - was.x, y + centre.y - was.y]
            : ([x, y]) => {
                const [dx, dy] = [x - was.x, y - was.y];
                return [centre.x + (dx * cos + dy * sin) / det, centre.y + (dy * cos - dx * sin) / det];
              };
        carried = along(pbTbHandTubes(byHand, as, stand.w, turbine.tubes.colours.length, move, standCol), anim, row, col);
      } else {
        // its tubes alone, not the black sections its artist lights with them (its tail's tip and band, its arm): patch 17
        // lights those where they are
        const own = new Uint8ClampedArray(stand.w * stand.h * 4);
        for (const [x, y, t] of from) own.set([...turbine.tubes.colours[t][0], 255], (y * stand.w + x) * 4);
        const thin = new Set(pbTbThinPixels(own, stand.w, 0, 0, stand.w, stand.h, tone).map(([x, y]) => x + y * stand.w)),
          tubes = along(from, stand, as, standCol).filter(([x, y]) => thin.has(x + y * stand.w)),
          source = new Map(tubes.map((p) => [`${p[0]},${p[1]}`, p]));
        // each pixel here the pixel there it comes from, its loops kept whole
        for (let y = 0; y < anim.h; y++)
          for (let x = 0; x < anim.w; x++) {
            const [dx, dy] = [x - centre.x, y - centre.y],
              p = source.get(`${Math.round(was.x + dx * cos - dy * sin)},${Math.round(was.y + dx * sin + dy * cos)}`);
            if (p) carried.push([x, y, ...p.slice(2)]);
          }
      }
      const inFrame = ([x, y]) => x >= 0 && x < anim.w && y >= 0 && y < anim.h,
        place = ([x, y]) => ((row * anim.h + y) * sheet.width + col * anim.w + x) * 4,
        shown = (p) => inFrame(p) && !pbTbHidden(made.px, place(p), sheet.width, p[4], under);
      pixels = carried.filter(shown).map(([x, y, t, a]) => [x, y, t, a]);
      if (byHand) pixels = pbTbWithoutSpecks(pixels, anim.w, 6);
    }
  }
  made.frames.set(key, pixels);
  return pixels;
}

/** A line through `points` ([x, y]) crisp in pixels `px` big: `thick` pixels wide in `core`'s colour, edged in `edge`'s (if
 *  any), at opacity `k`. */
function pbTbPixelLine(ctx, points, px, core, edge, k, thick = 1) {
  const snap = (v) => Math.round(v / px) * px,
    cells = new Map(); // its pixels, by place
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1],
      [bx, by] = points[i],
      steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / px));
    for (let t = 0; t <= steps; t++) {
      const x = snap(ax + ((bx - ax) * t) / steps),
        y = snap(ay + ((by - ay) * t) / steps);
      for (let dx = 0; dx < thick * px; dx += px)
        for (let dy = 0; dy < thick * px; dy += px) cells.set([x + dx, y + dy].join(), [x + dx, y + dy]);
    }
  }
  if (edge) {
    const rim = new Map();
    for (const [cx, cy] of cells.values())
      for (const [dx, dy] of [[px, 0], [-px, 0], [0, px], [0, -px]])
        if (!cells.has([cx + dx, cy + dy].join())) rim.set([cx + dx, cy + dy].join(), [cx + dx, cy + dy]);
    ctx.fillStyle = `rgba(${edge},${0.85 * k})`;
    for (const [cx, cy] of rim.values()) ctx.fillRect(cx, cy, px, px);
  }
  ctx.fillStyle = `rgba(${core},${k})`;
  for (const [cx, cy] of cells.values()) ctx.fillRect(cx, cy, px, px);
}

/** Electricity crackling over a generator round (x, y), `r` round, as the anime draws it on Zekrom's tail: each beat (3 ticks)
 *  a few short jagged arcs hugging its rim, mostly on the side away from the body (`away`, an angle), now and then one forking
 *  off it; crisp in the sprite's pixels (`scale`), a line of `bolt`'s core colour one pixel wide in its glow colour. */
function pbTbSparks(ctx, glow, x, y, r, away, scale, tick, k, bolt) {
  const beat = Math.floor(tick / 3),
    px = Math.max(1, Math.round(scale));
  for (let n = 0; n < 3; n++) {
    const seed = beat * 13 + n * 5;
    if (pbLmNoise(seed) > 0.25 + 0.5 * k) continue;
    const from = away + (pbLmNoise(seed + 1) - 0.5) * 2.6,
      fork = pbLmNoise(seed + 2) < 0.3, // off the rim, not along it
      span = (0.5 + pbLmNoise(seed + 3) * 0.7) * (pbLmNoise(seed + 4) < 0.5 ? -1 : 1),
      points = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5,
        jag = i % 5 ? (pbLmNoise(seed + 10 + i) - 0.5) * r * 0.25 : 0,
        [a, d] = fork ? [from + jag / r, r * (0.6 + 0.8 * u)] : [from + span * u, r * (0.55 + 0.25 * Math.sin(u * Math.PI)) + jag];
      points.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    glow(ctx, points[2][0], points[2][1], r * 0.8, bolt[0], 0.3 * k);
    pbTbPixelLine(ctx, points, px, bolt[1], bolt[0], k);
  }
}

/** How big fighter `f`'s sprite pixels are on screen. */
const pbTbPx = (f) => Math.max(1, Math.round(Math.abs(f.sx * f.scale)));

/** Zekrom's lightning along `points` ({x, y}), in place of the engine's smooth uQ lines: crisp in fighter `f`'s sprite pixels,
 *  at opacity `k`, a pale line edged in `rgb`, or (dark, the engine's other kind) `rgb` edged in near-black so it still shows
 *  on a black body; two pixels wide where the engine's is `w` past 2.5 (the bolts from the sky); in a soft glow of `rgb`, as
 *  uQ's. */
function pbTbPixelBolt(ctx, f, points, rgb, k, dark, w = 1) {
  if (k <= 0.01 || points.length < 2) return;
  const px = pbTbPx(f),
    thick = w > 2.5 ? 2 : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(${rgb},${0.16 * k})`;
  ctx.lineWidth = 3 * px * thick;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
  const [core, edge] = dark ? [rgb, [12, 10, 28]] : [[220, 240, 255], rgb];
  pbTbPixelLine(ctx, points.map((p) => [p.x, p.y]), px, core, edge, k, thick);
}

/** Points ({x, y}) round an ellipse at (x, y), `rx` by `ry`, closed. */
const pbTbEllipse = (x, y, rx, ry) =>
  Array.from({ length: 25 }, (_, n) => ({ x: x + Math.cos((n / 24) * Math.PI * 2) * rx, y: y + Math.sin((n / 24) * Math.PI * 2) * ry }));

/** Fusion Bolt's lightning from the generator to fighter `e`'s body (the engine's Oz1, `points` its jagged line), flickering
 *  out over 4 ticks as the engine's k7 does. */
function pbTbBoltVisual(a, e, points, rgb, dark) {
  const life = 4;
  return a.visual({
    layer: 'top',
    life,
    draw: (ctx, h, f) => {
      const u = 1 - f / life;
      pbTbPixelBolt(ctx, e, points, rgb, (u < 0.35 ? u / 0.35 : 1) * (Math.floor(f) % 3 === 1 ? 0.55 : 1), dark);
    },
  });
}

/** Fusion Bolt's two rings spinning round the generator `gen` (the engine's q5s draws them as thin ellipses), crisp in fighter
 *  `e`'s sprite pixels: the inner in `rgb`, the outer white, `spin` and `gk` (0 to 1, how charged) the engine's. */
function pbTbBoltRings(ctx, e, gen, spin, gk, rgb) {
  const px = pbTbPx(e),
    r = 6 + 5 * gk;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const rx = r * (1 + i * 0.35),
      ry = rx * 0.45,
      from = spin * (i ? -1 : 1),
      points = [];
    for (let n = 0; n <= 8; n++) {
      const t = from + (1.8 * n) / 8;
      points.push([gen.x + Math.cos(t) * rx, gen.y + Math.sin(t) * ry]);
    }
    pbTbPixelLine(ctx, points, px, i ? [255, 255, 255] : rgb, null, 0.55 * gk * gen.vis);
  }
  ctx.restore();
}

/** Embers rising off a turbine at (x, y), `r` round, `scale` the sprite's: glowing yellow, then orange, red, gone. */
function pbTbEmbers(ctx, glow, x, y, r, scale, tick, k, ember) {
  const life = 30;
  for (let n = 0; n < 6; n++) {
    const t = tick + n * 5,
      u = (t % life) / life,
      seed = Math.floor(t / life) * 17 + n,
      ex = x + (pbLmNoise(seed) - 0.5) * r * 1.4 + (pbLmNoise(seed + 1) - 0.5) * r * u,
      ey = y + (pbLmNoise(seed + 2) - 0.5) * r * 0.6 - u * r * 2.4,
      rgb = pbTbRamp(ember, u),
      s = Math.max(1, (1 - u) * 2 * scale);
    glow(ctx, ex, ey, s * 3, rgb, 0.7 * k * (1 - u));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${rgb},${k * (1 - u)})`;
    ctx.fillRect(Math.round(ex - s / 2), Math.round(ey - s / 2), Math.ceil(s), Math.ceil(s));
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Specks of light streaming off the end of a tail round (x, y), `r` round, out along `away` (an angle), as the anime draws
 *  behind Zekrom's and Reshiram's tails while they fight: each a sprite pixel or two (`scale`, the sprite's), crisp, in
 *  `motes` [bright, fading] colours, drifting apart and dying out. */
function pbTbMotes(ctx, glow, x, y, r, away, scale, tick, k, motes) {
  const life = 24,
    many = 10;
  for (let n = 0; n < many; n++) {
    const t = tick + Math.floor((n * life) / many),
      u = (t % life) / life,
      seed = Math.floor(t / life) * 31 + n * 7;
    if (pbLmNoise(seed + 9) > 0.35 + 0.65 * k) continue; // fewer while it is dimmer
    const a = away + (pbLmNoise(seed) - 0.5) * 1.2,
      out = r * (0.6 + pbLmNoise(seed + 1) * 0.5 + u * (1.6 + pbLmNoise(seed + 2) * 1.4)),
      sway = Math.sin(u * 6 + seed) * r * 0.15,
      sx = x + Math.cos(a) * out - Math.sin(a) * sway,
      sy = y + Math.sin(a) * out + Math.cos(a) * sway,
      rgb = u < 0.3 ? motes[0] : motes[1],
      size = Math.max(1, Math.round(scale * (pbLmNoise(seed + 3) < 0.3 ? 2 : 1)));
    glow(ctx, sx, sy, size * 2.5, rgb, 0.5 * k * (1 - u));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${rgb},${k * (1 - u)})`;
    ctx.fillRect(Math.round(sx - size / 2), Math.round(sy - size / 2), size, size);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Whether a fighter is at rest, out of its Overdrive: as the battle opens, as it comes out and as it goes back. */
const pbTbRelaxed = (f) => f.b.phase === 'intro' || f.appearT > 0 || f.recallT > 0;

/** How bright a fighter's turbine should be now (0 dark, 1 brightest): brightest while it uses one of its signature moves or
 *  another fighter one of its partners' moves, bright while it uses any other move, else `always` (in battle). */
function pbTbGoal(f, turbine) {
  if (f.fainted || f.hidden || pbTbRelaxed(f)) return 0;
  const using = (o) => !!(o.action && o.actionIsMove) && o.lastMove?.name;
  if (turbine.signature.includes(using(f)) || f.b.fighters.some((o) => o !== f && turbine.partners.includes(using(o))))
    return 1;
  return using(f) ? 0.75 : turbine.always || 0;
}

/**
 * Called right after a fighter's sprite is drawn: if its sprite set has a turbine (PB_TURBINES), its Overdrive and its light
 * (pbTbGoal, or bright while it dashes), rising and dying away: up to 0.45 its cool light alone, past it its hot light pulsing
 * on top and, round a turbine found frame by frame, its halo and electricity or embers, and specks of light off its tail. As
 * its Overdrive starts a fused Kyurem's tubes grow out of its back into its tail, and only then does it light; as it faints
 * they go back in; before, its artist's own light is grey (`off`). `now` is its sprite's frame as drawn (the engine's io),
 * `drawSprite` the engine's frame drawer (cn) and `glow` its additive glow (B).
 */
function pbDrawTurbineGlow(ctx, f, now, drawSprite, glow) {
  const turbine = PB_TURBINES[f.spec?.dex];
  if (!turbine || !now.a?.sheet) return;
  const od = PB_TB_OVERDRIVE[f.spec.dex];
  if (od) {
    f.spec.drawAs ||= pbTbOverdriveFrame; // its Overdrive Idle
    pbTbArtist(f.spec.dex, od, f.sp.anims, turbine); // loading from the first time it is drawn, ready by its Overdrive
  }
  const shown = f.spec.drawAs?.(f, now.a);
  if (shown) now = { ...now, a: shown.a, i: shown.i }; // the frame drawn (io gives the engine's own)
  const tick = f.b.tick,
    last = f.pbTurbineFrom;
  // How fast it moves: a dash of its own (a quick action, not a move) past 2.2 a tick, where the engine leaves afterimages,
  // lights it as a move does.
  if (!last || tick > last.tick) {
    f.pbTurbineSpeed = last ? Math.hypot(f.x - last.x, f.y - last.y) / (tick - last.tick) : 0;
    f.pbTurbineFrom = { x: f.x, y: f.y, tick };
  }
  const ticks = tick - (f.pbTurbineAt ?? tick),
    into = f.pbOverdrive ?? 0; // how far into its Overdrive (0 at rest, 1 in it): 14 ticks in or out
  f.pbOverdrive = !f.fainted && !pbTbRelaxed(f) ? Math.min(1, into + ticks / 14) : Math.max(0, into - ticks / 14);
  const dashing = !!f.action && !f.actionIsMove && f.pbTurbineSpeed > 2.2,
    tubed = !turbine.tubes || f.pbOverdrive >= 1, // a fused Kyurem lights once its tubes are in its tail
    goal = tubed ? Math.max(pbTbGoal(f, turbine), dashing && !f.fainted && !f.hidden ? 0.75 : 0) : 0,
    was = f.pbTurbineK || 0;
  // Up in 10 ticks, down in 20, however often it is drawn.
  f.pbTurbineK = goal > was ? Math.min(goal, was + ticks / 10) : Math.max(goal, was - ticks / 20);
  f.pbTurbineAt = tick;
  const k = f.pbTurbineK,
    drawn = (sheet) => ({ ...now, a: Object.assign(Object.create(now.a), { sheet }) }),
    a = now.a,
    row = now.r >= a.rows ? 0 : now.r,
    { cool, hot, own, off, spots, set } = pbTurbineSheets(a, turbine, f.sp?.anims, row, now.i),
    pulse = 0.45 + 0.55 * Math.sin(f.b.frame * 0.35) ** 2,
    heat = Math.max(0, (k - 0.45) / 0.55); // past the dim light: brighter, pulsing
  // Its artist's own light in its turbine's colours even while it is dark (Zekrom's teal in the anime's light blue), grey at rest.
  if (own) drawSprite(ctx, drawn(own), null, 0, 1);
  if (off && f.pbOverdrive < 1) drawSprite(ctx, drawn(off), null, 0, 1 - f.pbOverdrive);
  // In its own anims `whole` a turbine found from its body (White Kyurem's) is off (as it lunges, on its legs): no halo there,
  // and a frame that takes another's light (pbTbTubes) has that, not ours.
  const whole = turbine.body && pbTbWholeFrom(od, f.sp?.anims, a, now.i),
    borrowed = !!whole && whole.from !== now.i;
  if (k > 0.01 && !borrowed) {
    drawSprite(ctx, drawn(cool), null, 0, Math.min(1, k / 0.45));
    if (heat > 0) drawSprite(ctx, drawn(hot), null, 0, heat * pulse);
  }
  // A fused Kyurem's tubes over its lit tail, as they go into the sockets on its ring.
  const placed = od && f.pbOverdrive > 0 && pbTbTubes(a, turbine, f.sp?.anims, row, now.i, od, f.spec.dex);
  if (placed) pbTbDrawTubes(ctx, now, row, placed, f.pbOverdrive, set.tones, heat * pulse);
  if (k <= 0.01 || whole) return;
  const spot = spots.get(`${row},${now.i}`);
  if (!spot || heat <= 0) return;
  // The turbine on screen, as cn draws the frame: from its centroid, scaled and tilted.
  const c = a.shad?.[row]?.[now.i]?.centroid || { x: a.w / 2, y: a.h * 0.75 },
    cos = Math.cos(now.tilt || 0),
    sin = Math.sin(now.tilt || 0),
    dx = (spot[0] - c.x) * now.sx,
    dy = (spot[1] - c.y) * now.sy,
    x = Math.round(now.x) + dx * cos - dy * sin,
    y = Math.round(now.y - now.z) + dx * sin + dy * cos,
    ax = spot[3] * now.sx,
    ay = spot[4] * now.sy,
    away = Math.atan2(ax * sin + ay * cos, ax * cos - ay * sin),
    scale = Math.abs(now.sx),
    r = spot[2] * scale;
  const look = set || turbine.tail; // its colours: its set's, or Reshiram's tail's
  glow(ctx, x, y, r * 1.8, look.halo, 0.3 * heat * pulse);
  if (look.bolt) pbTbSparks(ctx, glow, x, y, r, away, scale, tick, heat, look.bolt);
  else if (look.ember) pbTbEmbers(ctx, glow, x, y, r, scale, tick, heat, look.ember);
  if (look.motes) pbTbMotes(ctx, glow, x, y, r, away, scale, tick, heat, look.motes);
}
