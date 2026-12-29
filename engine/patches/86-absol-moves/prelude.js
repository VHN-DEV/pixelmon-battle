// Engine patch 86-absol-moves: Absol's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/absol-smash.png (tools/sprites/absol-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/absol-smash.js).
//
// Each is a look of its own (PB_AB_LOOKS, patch 54) of a move the engine has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was.
//
//   with its body (body-looks.js)
//     Slash           it leaps in, and its white claws rip down over the target.
//     Iron Tail       its tail turns to steel, and it turns head over heels, the tail swinging round it.
//     Aerial Ace      one long leap, blue light streaming behind it, right through the target.
//     Feint Attack    it vanishes in a black streak, and strikes from behind, a dark disc bursting there.
//     Zen Headbutt    it rushes in within a shell of light, that breaks on the target.
//   with its horn, its eyes and its breath (horn-looks.js)
//     Air Slash       its horn throws three crescents of air.
//     Throat Chop     its horn rises under the target's throat, and a great dark crescent with it.
//     Stone Edge      its horn tears the ground open, and slabs full of blue light break out up to the target (as Garchomp's, patch 65).
//     Icy Wind        gusts out of its mouth, and ice breaking out under the target (as Mawile's Fairy Wind, patch 71).
//     Ice Beam        a star of frost, and a crackling ray (as Blastoise's, patch 59, with Mawile's ray).
//     Fire Blast      a small sun before its mouth, that opens into a star of fire (as Fennekin's, patch 60).
//     Future Sight    it sits down, its eyes shut, and an eye opens over it: it opens over the target before the blow falls.
//     Taunt           it sits down as if there were nobody to mind, its eyes shut, and tosses its head.
//
// Its other moves (acted-looks.js) are the engine's own playing, acted out in the sheet's poses, Flamethrower with the sheet's jets of
// fire. Those the site drew for Absol itself
// (Night Slash, Psycho Cut, Sucker Punch, Megahorn, Razor Wind) stay as they are.
//
// Mega Absol is on the sheet in a single frame, sitting: it has the new effects, and its own sheets' anims stand in for the poses
// (PB_MT_STAND_INS). It acts out none of the other moves, and strikes up close with its own anims (basic-attacks.js).

/** The sheet's effects. */
const PB_AB_FX = pbFxAtlas('absol-smash');
const { visual: pbAbVisual, burst: pbAbBurst } = pbFxDrawnWith(PB_AB_FX);

/** Battle units a pixel of them: as large as the engine's own effects would be from one so small (patch 39); round its body, as large as
 *  the sheet draws them there (absol-smash.js cuts its poses down by as much). */
const pbAbSize = (f) => pbEffectScale(f.spec, {});
const pbAbBody = (f) => f.scale * 0.55;

/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbAbCovers = (user, f, px, most = 3) => Math.min(most, Math.max(pbAbSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_AB_STOPS = {
  claw: [[0, [255, 255, 255], 1], [0.45, [208, 226, 255], 1], [1, [130, 160, 214], 0]],
  air: [[0, [255, 255, 255], 1], [0.4, [170, 222, 252], 1], [1, [84, 160, 224], 0]],
  mind: [[0, [255, 255, 255], 1], [0.35, [120, 214, 250], 1], [1, [2, 120, 220], 0]],
  dark: [[0, [226, 196, 255], 1], [0.35, [132, 76, 196], 1], [1, [30, 12, 56], 0]],
  frost: [[0, [255, 255, 255], 1], [0.5, [190, 240, 255], 1], [1, [96, 190, 240], 0]],
}; // prettier-ignore

/** Mega Absol plays these in place of the sheet's poses, as Mewtwo's Mega forms do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  LowStalk: ['Charge'],
  Gallop: ['Walk'],
  LongLeap: ['Attack'],
  PawSwipe: ['Attack'],
  SteelTail: ['Charge'],
  SteelWheel: ['Rotate'],
  HornCleave: ['Swing'],
  HornRise: ['Swing'],
  StoneLift: ['Swing'],
  LowBreath: ['Charge'],
  HeadHigh: ['Charge'],
  SitProud: ['Charge'],
});
Object.assign(PB_MT_BLOWS, { PawSwipe: 3, SteelWheel: 3, HornCleave: 4, HornRise: 5, StoneLift: 3 });

/** The tip of its horn, over and before its mouth. */
const pbAbHorn = (f) => {
  const head = f.pt('head');
  return { x: head.x - Math.cos(f.ang) * 3 * f.scale, y: head.y - 14 * f.scale };
};

/** Absol's looks of moves, by the moves' names. */
const PB_AB_LOOKS = {
  Slash: pbAbSlash,
  'Iron Tail': pbAbIronTail,
  'Aerial Ace': pbAbAerialAce,
  'Feint Attack': pbAbFeintAttack,
  'Zen Headbutt': pbAbZenHeadbutt,
  'Air Slash': pbAbAirSlash,
  'Throat Chop': pbAbThroatChop,
  'Stone Edge': pbAbStoneEdge,
  'Icy Wind': pbAbIcyWind,
  'Ice Beam': pbAbIceBeam,
  'Fire Blast': pbAbFireBlast,
  'Future Sight': pbAbFutureSight,
  Taunt: pbAbTaunt,
};
PB_OWN_LOOKS['0359'] = PB_OWN_LOOKS['0359m'] = PB_AB_LOOKS;
