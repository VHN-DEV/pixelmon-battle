// Engine patch 117-reuniclus-moves: Reuniclus's moves drawn with the poses of XxAlexsmashxX's Smash sheet, the extra poses of patch 25-sheet-art
// (tools/sprites/reuniclus-smash.js), and the sheet's effects, the atlas public/assets/fx/reuniclus-smash.png (tools/sprites/reuniclus-smash-fx.js).
// A big soft body of jelly that thinks its blows, and arms of the same jelly that can crush a rock.
//
// These are looks of its own (PB_RC_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for everybody
// else the move stays as it was. What the Reuniclus of the anime do (Movie 14, "Team Eevee and the Pokémon Rescue Squad") goes before the sheet.
//
//   out of its mind (mind-looks.js)
//     Shadow Ball      a ball of night grows between its open hands, dark lightning running into it out of both; both fists send it off.
//     Psybeam          a spiky star of light opens before its mouth, and a stream of pastel rainbow widens out of it.
//     Psychic          its outline shines blue, its arms spread: it lifts the target, squeezes it, and slams it down (as Mewtwo's, patch 54).
//     Focus Blast      a golden ball grows before it while it draws back its fist, and it punches the ball away.
//     Thunder          a storm cloud gathers over it and strikes down into it; it throws the lightning at the target in one broad pale stream.
//     Future Sight     a ring opens over it; before the blow falls it closes round the target, points of light run in, and burst (as Absol's, patch 86).
//     Light Screen, Reflect   a pane of glass rises before its guard (as Gardevoir's, patch 89).
//   with its fists (fist-looks.js)
//     Strength         it takes hold of the target and slams it into the ground behind it, and before it again.
//     Dizzy Punch      a swing with its whole weight: a great golden star opens on the target, and breaks.
//     Thunder Punch, Ice Punch, Fire Punch   its loaded fist shoots out on its long arm, lightning, cold or fire jetting behind it (as Gardevoir's).
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses.
//
// Between its moves it fights up close in the sheet's poses too, and throws a foe it catches (basic-attacks.js).
//
// Solosis and Duosion have its Shadow Ball and its Psybeam, in the anims of their own sheets (PB_MT_STAND_INS, patch 54).

/** The sheet's effects. */
const PB_RC_FX = pbFxAtlas('reuniclus-smash');
const { visual: pbRcVisual, burst: pbRcBurst } = pbFxDrawnWith(PB_RC_FX);

/** Battle units a pixel of them: as large as the engine's own effects would be from one its size (patch 39). */
const pbRcSize = (f) => pbEffectScale(f.spec, {});

// What Solosis and Duosion play instead of the sheet's poses, and the frame these let go on.
Object.assign(PB_MT_STAND_INS, { HoldsOrb: ['Charge', 'Shoot'], TwinFists: ['Shoot', 'Attack'], Focuses: ['Charge', 'Shoot'], OpensMind: ['Shoot', 'Attack'] }); // prettier-ignore
Object.assign(PB_MT_BLOWS, { TwinFists: 4, OpensMind: 0 });

/** Its two fists: the sheet's poses mark them, the one it strikes with first. */
const pbRcFists = (f) => [f.pt('rh'), f.pt('lh')];

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_RC_STOPS = {
  rainbow: [[0, [255, 252, 226], 1], [0.35, [255, 176, 224], 1], [0.7, [150, 206, 246], 0.9], [1, [120, 232, 226], 0]],
  storm: [[0, [255, 255, 240], 1], [0.4, [244, 250, 140], 1], [1, [190, 220, 40], 0]],
}; // prettier-ignore

/** Reuniclus's looks of moves, by the moves' names. */
const PB_RC_LOOKS = {
  'Shadow Ball': pbRcShadowBall,
  Psybeam: pbRcPsybeam,
  Psychic: pbRcPsychic,
  'Focus Blast': pbRcFocusBlast,
  Thunder: pbRcThunder,
  'Future Sight': pbRcFutureSight,
  'Light Screen': pbRcLightScreen,
  Reflect: pbRcReflect,
  Strength: pbRcStrength,
  'Dizzy Punch': pbRcDizzyPunch,
  'Thunder Punch': pbRcThunderPunch,
  'Ice Punch': pbRcIcePunch,
  'Fire Punch': pbRcFirePunch,
};
PB_OWN_LOOKS['0579'] = PB_RC_LOOKS;
PB_OWN_LOOKS['0577'] = PB_OWN_LOOKS['0578'] = { 'Shadow Ball': pbRcSmallShadowBall, Psybeam: pbRcPsybeam };
