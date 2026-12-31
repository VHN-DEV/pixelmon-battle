// Engine patch 64-delphox-moves: the moves of Delphox that are the engine's own playing, acted out in the poses of its sheet.

/** What it does for each pose the engine's playing puts it in, as PB_PK_ACTS (patch 56). (What is not here it does in PMD's own poses: its
 *  punches, its tail, its shoulder.) */
const PB_DX_ACTS = {
  Agility: [{ 0: ['FloatBack', 0, 4, 3], 14: ['Glide', 0, 2, 2, true] }],
  'Blast Burn': [{ 0: ['StickDraw', 0, 2, 3] }, { 0: ['StickLift', 0, 2, 6] }, { 0: ['StickRaise', 3, 3] }, { 0: ['StickPlant', 1, 3, 3] }, { 0: ['Spent', 0, 1, 14, true] }],
  'Calm Mind': [{ 0: ['SitCalm', 0, 1, 16, true] }],
  Charm: [{ 0: ['TorchShow', 0, 1, 8] }, { 0: ['TorchPose', 0, 0] }],
  'Confuse Ray': [{ 0: ['MindRise', 0, 4, 6], 32: ['MindPush', 0, 2, 5] }],
  Cut: [{ 0: ['StickDraw', 0, 2, 4] }, { 0: ['StickLift', 0, 2, 3] }, { 0: ['Glide', 0, 2, 2, true] }, { 0: ['StickSlash', 0, 5, 3] }],
  'Double Team': [{ 0: ['FloatBack', 0, 4, 4, true] }],
  'Dream Eater': [{ 0: ['MindRise', 0, 4, 5] }, { 0: ['MindPush', 0, 2, 5] }],
  Encore: [{ 0: ['ArmsWide', 0, 1, 6, true] }], // (it turns to the viewer)
  Facade: [{ 0: ['StickLift', 0, 2, 8] }, { 0: ['Glide', 0, 2, 2, true], 6: ['StickChop', 1, 5, 3] }, { 0: ['FloatBack', 0, 4, 3] }],
  Flamethrower: [{ 0: ['StickDraw', 0, 2, 3] }, null, { 0: ['StickWheel', 0, 6, 3] }, { 0: ['StickAim', 0, 2, 2] }],
  'Flare Blitz': [{ 0: ['StickLift', 0, 2, 7] }, { 0: ['Glide', 0, 2, 2, true] }],
  'Focus Blast': [{ 0: ['MindRise', 0, 4, 8] }, { 0: ['MindPush', 1, 2, 6] }],
  'Future Sight': [{ 0: ['TorchShow', 0, 1, 12, true] }],
  'Giga Impact': [{ 0: ['StickLift', 0, 2, 12] }, { 0: ['Glide', 0, 2, 2, true], 8: ['FloatBack', 0, 4, 5] }],
  'Grass Knot': [{ 0: ['StickDraw', 0, 2, 3] }, null, { 0: ['StickRaise', 0, 3, 3], 24: ['StickPlant', 2, 3, 3] }],
  Hex: [{ 0: ['MindRise', 0, 1, 8] }, { 0: ['MindRise', 1, 4, 6, true] }, { 0: ['MindPush', 0, 2, 6] }],
  Howl: [{ 0: ['RobeOpen', 0, 0] }, { 0: ['RobeOpen', 1, 1] }],
  'Hyper Beam': [{ 0: ['StickRaise', 0, 3, 6] }, { 0: ['StickAim', 1, 2, 3] }, { 0: ['Spent', 0, 1, 14, true] }],
  'Hyper Voice': [{ 0: ['RobeOpen', 0, 0] }, { 0: ['RobeOpen', 1, 2, 14, true] }],
  Hypnosis: [{ 0: ['MindRise', 0, 1, 5], 10: ['MindRise', 1, 4, 8, true] }],
  'Low Kick': [{ 0: ['LowSweep', 0, 0] }, { 0: ['LowSweep', 0, 3, 3] }],
  Metronome: [{ 0: ['StickRaise', 3, 4, 8, true] }, { 0: ['StickWheel', 0, 6, 3, true] }, { 0: ['StickAim', 0, 2, 2] }],
  'Mud Shot': [{ 0: ['StickDraw', 0, 2, 3] }, { 0: ['StickAim', 0, 2, 3] }],
  'Nasty Plot': [{ 0: ['StickDraw', 0, 2, 3] }, null, { 0: ['StickWheel', 0, 6, 3, true] }, { 0: ['TorchShow', 0, 1, 10, true] }],
  'Night Shade': [{ 0: ['MindRise', 0, 4, 8], 40: ['MindRise', 3, 4, 10, true], 98: ['RobeOpen', 1, 1] }],
  Protect: [{ 0: ['MindGuard', 0, 1, 10, true] }],
  Psychic: [{ 0: ['StickDraw', 0, 2, 3] }, null, { 0: ['StickRaise', 0, 3, 4], 28: ['StickRaise', 4, 4], 40: ['StickRaise', 3, 3] }, { 0: ['StickChop', 1, 5, 3] }],
  'Psychic Terrain': [{ 0: ['StickPlant', 0, 2, 7] }, { 0: ['StickPlant', 3, 4, 10] }],
  'Rain Dance': [{ 0: ['StickWheel', 0, 6, 3, true] }, { 0: ['StickRaise', 1, 3, 3] }],
  Reflect: [{ 0: ['MindGuard', 0, 1, 10, true] }],
  'Scorching Sands': [{ 0: ['StickDraw', 0, 2, 8] }, { 0: ['StickRaise', 0, 3, 3], 12: ['StickRaise', 3, 4, 10, true] }],
  'Shadow Ball': [{ 0: ['StickDraw', 0, 2, 3] }, null, { 0: ['StickRaise', 0, 3, 3] }, { 0: ['StickChop', 2, 5, 4] }],
  'Shock Wave': [{ 0: ['RobeOpen', 0, 0], 8: ['RobeOpen', 1, 1] }],
  'Signal Beam': [{ 0: ['StickRaise', 0, 3, 5] }, { 0: ['StickAim', 0, 2, 2] }],
  'Solar Beam': [{ 0: ['StickLift', 0, 2, 5], 15: ['StickRaise', 0, 3, 4] }, { 0: ['StickAim', 0, 2, 2] }],
  'Sunny Day': [{ 0: ['StickRaise', 0, 3, 4], 40: ['ArmsWide', 0, 1, 10, true] }],
  Swift: [{ 0: ['StickLift', 0, 2, 4] }, { 0: ['StickSlash', 0, 5, 3, true] }],
  Toxic: [{ 0: ['MindRise', 0, 2, 7] }, { 0: ['MindPush', 0, 2, 6] }],
  'Trick Room': [{ 0: ['StickWheel', 0, 6, 4, true] }, { 0: ['StickRaise', 3, 4, 12, true] }, { 0: ['StickPlant', 1, 4, 4] }],
  Wish: [{ 0: ['SitCalm', 0, 1, 12, true] }, { 0: ['StickRaise', 0, 3, 4] }, { 0: ['ArmsWide', 0, 1, 7] }],
}; // prettier-ignore

/** Those Mega Delphox flies at the target in; for the others its torches fly round it. */
const PB_DX_FLIES = new Set(['Agility', 'Cut', 'Double Team', 'Facade', 'Flare Blitz', 'Giga Impact', 'Low Kick']);
const PB_DX_MEGA_ACTS = Object.fromEntries(Object.keys(PB_DX_ACTS).map((name) => [name, [{ 0: PB_DX_FLIES.has(name) ? ['Glide', 0, 11, 3, true] : ['MindRise', 0, 4, 5, true] }]]));

/** What the sheet adds to a move acted out so, at tick `i` of it. */
const PB_DX_ADDS = {
  // it looks into its flame, and sees
  'Future Sight': (b, user, i) => i > 6 && i < 66 && pbDxFlame(b, user, 1 + 0.3 * Math.sin(i * 0.3)),
  Psychic: (b, user, i) => i > 8 && i < 100 && pbMtRim(user, PB_FK_VIOLET),
};

const PB_DX_ACTED = {}, PB_DX_MEGA_ACTED = {};
pbFkActOut(PB_DX_ACTED, PB_DX_ACTS, PB_DX_ADDS, 'StickAim');
pbFkActOut(PB_DX_MEGA_ACTED, PB_DX_MEGA_ACTS, PB_DX_ADDS, 'MindRise');
for (const name of Object.keys(PB_DX_ACTS)) {
  const act = (b, user, ...rest) => (pbDxIsMega(user) ? PB_DX_MEGA_ACTED : PB_DX_ACTED)[name](b, user, ...rest);
  PB_DX_LOOKS[name] = Object.assign(act, { pbOwnSize: false });
}
