// Engine patch 89-gardevoir-moves: Gardevoir's moves drawn with the effects and the poses of the Smash sheets of XxAlexsmashxX and PurpleShadow738: the atlas
// public/assets/fx/gardevoir-smash.png (tools/sprites/gardevoir-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/gardevoir-smash.js).
//
// Each is a look of its own (PB_GV_LOOKS, patch 54) of a move the engine has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was.
//
//   out of its hands (cast-looks.js)
//     Moonblast        a full moon rises over it, it shines white and gold, and throws the pink orb that grew between its hands.
//     Psyshock         orbs of its mind circle it, gold lightning round them, and shoot off one after another; what stuck goes off.
//     Magical Leaf     leaves of light whirl round it, and dart at the target from all sides.
//     Psybeam          a beam of violet light with a ball at either end (as Delphox's, patch 64).
//     Fire Punch, Ice Punch, Thunder Punch   it glides in, its fist alight, and swings it up; a star flashes where the first and the last land.
//   out of the dark (night-looks.js)
//     Shadow Ball      a ball of night, violet lightning round it, grows before its hands and bursts in rings.
//     Shadow Sneak     it twirls into its own shadow, that runs to the target, stands up behind it, arms out, and strikes (as Decidueye's, patch 58).
//   out of light (light-looks.js)
//     Light Screen, Reflect   a pane of glass rises before it, golden or rose, a sheen running over it (as Eevee's, patch 114).
//     Swift            a great golden star opens before its finger and breaks, and small ones fly out of it at the target (as Eevee's, patch 114).
//     Charge Beam      a ball of lightning in its hand, that a writhing bolt runs out of; what is left of it goes into its body.
//   out of its mind (mind-looks.js)
//     Hypnosis         its eyes shine, and rings go out of them, taller and taller (as Gengar's, patch 66).
//     Future Sight     a hole in space opens over it: a great black one turns over the target before the blow falls (as Absol's eye, patch 86).
//     Dazzling Gleam   it leaps in a globe of golden light, that goes out from it in a ring of spikes, and stars (as Delphox's, patch 64).
//     Thunderbolt      its arms spread, lightning comes down on either side of it, and a bolt runs to the target (as Pikachu's, patch 56).
//     Taunt            it strikes a pose, turns about at its ease, and waves the target on.
//   moves it had not, that its sheets draw and the engine had for others (learned-looks.js; public/roster.json gives them to it)
//     Confusion        flowers of its mind open on the target, one in the other, and turn it round.
//     Disarming Voice  it sings, and notes in three colours ride the waves of its voice to the target.
//     Disable          its eyes shine blue, and a line of light runs out of them (as Mewtwo's red ones, patch 54).
//     Telekinesis      it reaches out and lifts the target, rings of its mind running up round it (as long as Lugia's, patch 21).
//     Teleport         it goes as a white shape, and is back so behind the target (as Mewtwo's, patch 54).
//
// Its other moves (acted-looks.js) are the engine's own playing, acted out in the sheet's poses. Mystical Fire, which the site drew for it,
// stays as it is but for the poses.
//
// Ralts and Kirlia have the looks of Confusion and Disarming Voice too.
//
// Mega Gardevoir has nineteen of the poses in its own gown, and its own sheets' anims stand in for the others (PB_MT_STAND_INS); of the acted
// moves it plays those those nineteen are enough for.

/** The sheet's effects. */
const PB_GV_FX = pbFxAtlas('gardevoir-smash');
const { visual: pbGvVisual, burst: pbGvBurst } = pbFxDrawnWith(PB_GV_FX);

/** Battle units a pixel of them: as large as the engine's own effects would be from one so small (patch 39). */
const pbGvSize = (f) => pbEffectScale(f.spec, {});

/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbGvCovers = (user, f, px, most = 3) => Math.min(most, Math.max(pbGvSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_GV_STOPS = {
  moon: [[0, [255, 255, 255], 1], [0.4, [255, 208, 238], 1], [1, [246, 120, 200], 0]],
  gold: [[0, [255, 255, 240], 1], [0.5, [255, 236, 150], 1], [1, [250, 190, 70], 0]],
  mind: [[0, [255, 250, 255], 1], [0.35, [250, 130, 250], 1], [1, [140, 30, 170], 0]],
  leaf: [[0, [250, 255, 236], 1], [0.4, [150, 246, 140], 1], [1, [46, 170, 74], 0]],
  space: [[0, [226, 236, 255], 1], [0.4, [136, 164, 250], 1], [1, [76, 40, 190], 0]],
}; // prettier-ignore

/** Mega Gardevoir plays these in place of the poses it has not, as Mewtwo's Mega forms do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  OrbThrow: ['Charge'],
  BeamCast: ['Charge'],
  HookPunch: ['Attack'],
  LeafThrow: ['Charge'],
  ArmsWide: ['Charge'],
  StarPoint: ['Charge'],
  MindGaze: ['Charge'],
  GlideRun: ['Walk'],
  Poise: ['Idle'],
  GownTwirl: ['Rotate', 'Charge'],
  ArmSweep: ['Attack'],
  GuardArm: ['Charge'],
  ShadowThrow: ['Charge'],
  DarkTwirl: ['Rotate', 'Charge'],
  CrossSweep: ['Charge'],
  GleamLeap: ['Charge'],
  BurstLift: ['Charge'],
  MindHold: ['Charge'],
  Glares: ['Charge'],
  Sings: ['Charge'],
});
Object.assign(PB_MT_BLOWS, { StarPoint: 4 });

/** Gardevoir's looks of moves, by the moves' names. */
const PB_GV_LOOKS = {
  Moonblast: pbGvMoonblast,
  Psyshock: pbGvPsyshock,
  'Magical Leaf': pbGvMagicalLeaf,
  Psybeam: pbGvPsybeam,
  'Fire Punch': pbGvFirePunch,
  'Ice Punch': pbGvIcePunch,
  'Thunder Punch': pbGvThunderPunch,
  Hypnosis: pbGvHypnosis,
  'Future Sight': pbGvFutureSight,
  'Dazzling Gleam': pbGvDazzlingGleam,
  Thunderbolt: pbGvThunderbolt,
  Taunt: pbGvTaunt,
  'Shadow Ball': pbGvShadowBall,
  'Shadow Sneak': pbGvShadowSneak,
  'Light Screen': pbGvLightScreen,
  Reflect: pbGvReflect,
  Swift: pbGvSwift,
  'Charge Beam': pbGvChargeBeam,
  Confusion: pbGvConfusion,
  'Disarming Voice': pbGvDisarmingVoice,
  Disable: pbGvDisable,
  Telekinesis: pbGvTelekinesis,
  Teleport: pbGvTeleport,
};
// (the 2.5D view's own effects of these show something else than the sheets do: no pane, no globe, one star at a time)
for (const name of ['Shadow Ball', 'Shadow Sneak', 'Light Screen', 'Reflect', 'Swift', 'Charge Beam', 'Dazzling Gleam', 'Future Sight']) PB_GV_LOOKS[name].drawnFlat = true;
PB_OWN_LOOKS['0282'] = PB_OWN_LOOKS['0282m'] = PB_GV_LOOKS;
// Ralts and Kirlia, in the anims of their own sheets
PB_OWN_LOOKS['0280'] = PB_OWN_LOOKS['0281'] = { Confusion: pbGvConfusion, 'Disarming Voice': pbGvDisarmingVoice };
