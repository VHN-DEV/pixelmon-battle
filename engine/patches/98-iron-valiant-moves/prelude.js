// Engine patch 98-iron-valiant-moves: Iron Valiant's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/iron-valiant-smash.png (tools/sprites/iron-valiant-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/iron-valiant-smash.js). It fights with its glaive, that it draws out of its arm.
//
// Most are a look of its own (PB_IV_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Those marked * are the engine's own playing, acted out in the sheet's poses and with its
// effects added.
//
//   its glaive (blade-looks.js)
//     Night Slash     a blur, a dark wind along the ground; its cut leaves a crescent of night, and the wind whirls up round the target.
//     Aerial Ace      it is gone, cuts the target as it flies up, a curtain of light under its blade, and again as it comes down.
//     Giga Impact     violet light whirls together at its blade; it flies at the target head first, and all bursts in a dome.
//     Thunder Punch   a star of lightning on its fist, that goes off as it strikes.
//     Thunderbolt     it points its glaive: a bolt out of its tip, and at last one out of the sky.
//     Protect         it holds its glaive before it within a dome of hexagons.
//     Swords Dance *  its glaive, thrown, circles it among the swords of light, and comes back to its hand.
//   its mind and its light (mind-looks.js)
//     Moonblast       a pale moon grows before its palm, and it strikes it at the target with its glaive.
//     Psyshock        Gardevoir's (patch 89), with the orbs of its own sheet.
//     Psybeam, Hypnosis, Psychic *, Dazzling Gleam *   out of its palm.
//   the engine's own playing (acted-looks.js)
//     its other moves *, but for Sleep Talk, that it does asleep, and Spirit Break, Close Combat and Psycho Cut, which the engine drew for
//     Iron Valiant itself.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_IV_FX = pbFxAtlas('iron-valiant-smash');
const { visual: pbIvVisual, burst: pbIvBurst } = pbFxDrawnWith(PB_IV_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, iron-valiant-smash.js). */
const pbIvSize = (f) => f.scale * 0.6;
/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbIvCovers = (user, f, px, most = 2.6) => Math.min(most, Math.max(pbIvSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_IV_STOPS = {
  night: [[0, [236, 214, 255], 1], [0.4, [176, 112, 236], 1], [1, [44, 20, 90], 0]],
  blade: [[0, [255, 255, 255], 1], [0.4, [255, 170, 200], 1], [1, [240, 50, 130], 0]],
  moon: [[0, [255, 255, 255], 1], [0.4, [255, 214, 236], 1], [1, [240, 130, 190], 0]],
  violet: [[0, [255, 250, 255], 1], [0.4, [226, 90, 246], 1], [1, [90, 10, 110], 0]],
}; // prettier-ignore

/** The tip of its glaive, or its hand where it holds none before it (the sprite's marker: iron-valiant-smash.js). */
const pbIvTip = (user) => user.pt('rh');
/** The point `f` stands on, or flies at. */
const pbIvUnder = (f) => ({ x: f.x, y: f.y - f.z + 2 });
/** Tick `i` of its dash, a blur the way `way` points. */
const pbIvBlurs = (user, way, i) => pbZrBlurs(user, way, i, 'LineDash');

/** Iron Valiant's looks of moves, by the moves' names. */
const PB_IV_LOOKS = {
  'Night Slash': pbIvNightSlash,
  'Aerial Ace': pbIvAerialAce,
  'Giga Impact': pbIvGigaImpact,
  'Thunder Punch': pbIvThunderPunch,
  Thunderbolt: pbIvThunderbolt,
  Protect: pbIvProtect,
  Moonblast: pbIvMoonblast,
  Psyshock: pbIvPsyshock,
  Psybeam: pbIvPsybeam,
  Hypnosis: pbIvHypnosis,
};
PB_OWN_LOOKS['1006'] = PB_IV_LOOKS;
