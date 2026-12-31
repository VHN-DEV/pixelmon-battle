// Engine patch 125-hypno-moves: Hypno's moves drawn with the poses of XxAlexsmashxX's Smash sheet, the extra poses of patch 25-sheet-art
// (tools/sprites/hypno-smash.js), and the sheet's effects, the atlas public/assets/fx/hypno-smash.png (tools/sprites/hypno-smash-fx.js).
//
// These are looks of its own (PB_HY_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for everybody
// else the move stays as it was. The site drew Psychic, Calm Mind, Focus Punch and Poison Gas for Hypno itself: they stay as they are.
//
//   out of its mind (mind-looks.js)
//     Hypnosis         its pendulum swings, and rings go out from it to the target, wider and wider (as Gengar's from its eyes, patch 66).
//     Confusion        flowers of its mind open on the target, one in the other, and turn it round (as Gardevoir's, patch 89).
//     Psybeam          a violet beam of light, a ball at either end, out of its hand (as Delphox's, patch 64).
//     Expanding Force  its eyes light up, its arms go up; two wings of light strike down, and a lotus opens where they do (as Delphox's).
//     Dazzling Gleam   a disc of light grows before it and bursts over it, rays all round (as Delphox's).
//     Disable, Telekinesis   a line of light out of its eyes holds the target (as Mewtwo's, patch 54), or its power lifts it (as Gardevoir's).
//     Reflect, Light Screen  a pane of glass rises before it, violet or golden (as Gardevoir's).
//     Taunt            it yawns at the target, its pendulum dangling, and leans back.
//   its blows (blow-looks.js)
//     Shadow Ball      a ball of night grows before its palm, and it pushes it off (as Gardevoir's).
//     Psycho Cut       with the edge of its hand it cuts the air, a crescent flying off each cut (as Mewtwo's).
//     Zen Headbutt     the power of its mind whirls round its head; it runs in low and springs up under the target.
//     Ice Punch, Thunder Punch, Fire Punch   it leaps at the target, cold, lightning or fire jetting off its fist (as Reuniclus's, patch 117).
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses; and what the sheet adds to Headbutt, Low Kick and Dream Eater.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_HY_FX = pbFxAtlas('hypno-smash');
const { visual: pbHyVisual, burst: pbHyBurst } = pbFxDrawnWith(PB_HY_FX);

/** Battle units a pixel of them: as large as the engine's own effects would be from one its size (patch 39). */
const pbHySize = (f) => pbEffectScale(f.spec, {});

/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbHyCovers = (user, f, px, most = 3) => Math.min(most, Math.max(pbHySize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

// What somebody else plays who does one of these moves after it (Metronome, Mimic), and the frame these let go on.
Object.assign(PB_MT_STAND_INS, {
  SwaysCoin: ['Charge', 'Shoot'],
  PointsAt: ['Charge', 'Shoot'],
  EyesLit: ['Charge', 'Shoot'],
  Palms: ['Charge', 'Shoot'],
  Crouches: ['Charge', 'Idle'],
  Exults: ['Shoot', 'Charge'],
  HandCut: ['Swing', 'Attack'],
  LongJab: ['Punch', 'Strike', 'Attack'],
  AirPunch: ['Punch', 'Strike', 'Attack'],
  Springs: ['Attack'],
}); // prettier-ignore
Object.assign(PB_MT_BLOWS, { PointsAt: 1, Palms: 2, HandCut: 1, LongJab: 1, AirPunch: 4, Springs: 1 });

/** Its pendulum, where the sheet's poses mark it; else the hand it hangs from. */
const pbHyCoin = (f) => f.pt(f.anim_(f.anim).offs?.[f.dir]?.[f.frameIndex()]?.coin ? 'coin' : 'rh');

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_HY_STOPS = {
  mind: [[0, [255, 240, 255], 1], [0.35, [255, 110, 246], 1], [1, [128, 0, 150], 0]],
  gleam: [[0, [255, 255, 255], 1], [0.4, [214, 236, 255], 1], [1, [164, 204, 249], 0]],
  earth: [[0, [226, 206, 140], 1], [0.5, [176, 140, 76], 1], [1, [96, 70, 32], 0]],
}; // prettier-ignore

/** Hypno's looks of moves, by the moves' names. */
const PB_HY_LOOKS = {
  Hypnosis: pbHyHypnosis,
  Confusion: pbHyConfusion,
  Psybeam: pbHyPsybeam,
  'Expanding Force': pbHyExpandingForce,
  'Dazzling Gleam': pbHyDazzlingGleam,
  Disable: pbHyDisable,
  Telekinesis: pbHyTelekinesis,
  Reflect: pbHyReflect,
  'Light Screen': pbHyLightScreen,
  Taunt: pbHyTaunt,
  'Shadow Ball': pbHyShadowBall,
  'Psycho Cut': pbHyPsychoCut,
  'Zen Headbutt': pbHyZenHeadbutt,
  'Ice Punch': pbHyIcePunch,
  'Thunder Punch': pbHyThunderPunch,
  'Fire Punch': pbHyFirePunch,
};
// (the 2.5D view's own effects of these show something else than the sheet does)
for (const name of ['Hypnosis', 'Expanding Force', 'Dazzling Gleam', 'Reflect', 'Light Screen', 'Shadow Ball', 'Psycho Cut', 'Zen Headbutt']) PB_HY_LOOKS[name].drawnFlat = true;
PB_OWN_LOOKS['0097'] = PB_HY_LOOKS;
