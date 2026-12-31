// Engine patch 126-genesect-moves: Genesect's other moves are the engine's own playing, acted out in the poses of the sheet (pbPkActing,
// patch 56, says how the table is read). In its firing poses what the engine has leave the head leaves its cannon. Rest and Sleep Talk stay
// as they are: it does those asleep.

/** @type {Object<number, PbPkPart>}  its flight, folded up; as it brings its cannon to bear, fires, and lowers it; as it ducks to spring */
const PB_GN_FLIES = { 0: ['SpeedFlight', 0, 5, 2, true] }, PB_GN_DASHES = { 0: ['SpeedDash', 0, 5, 2, true] }, PB_GN_AIMS = { 0: ['TakesAim', 0, 3, 5] }, PB_GN_FIRES = { 0: ['FiresCannon', 1, 4, 3, true] }, PB_GN_SHOOTS = { 0: ['FiresCannon', 1, 4, 4], 18: ['LowersCannon', 0, 2, 6] }, PB_GN_DUCKS = { 0: ['Ducks', 0, 1, 5] }, PB_GN_GUARDS = { 0: ['GuardArms', 0, 2, 5] }, PB_GN_CURLS = { 0: ['Ducks', 0, 1, 6], 14: ['RollsRound', 0, 3, 2, true] }; // prettier-ignore

const PB_GN_ACTS = {
  // its cannon
  Blizzard: [{ 0: ['TakesAim', 0, 3, 10] }, PB_GN_FIRES],
  'Charge Beam': [{ 0: ['TakesAim', 0, 0] }, { 0: ['TakesAim', 0, 3, 7] }, PB_GN_FIRES, { 0: ['LowersCannon', 0, 2, 9] }],
  Flamethrower: [{ 0: ['TakesAim', 0, 3, 5], 22: ['FiresCannon', 1, 4, 3, true] }],
  'Gunk Shot': [{ 0: ['TakesAim', 0, 3, 10] }, { 0: ['FiresCannon', 0, 1, 2] }, PB_GN_SHOOTS],
  'Hyper Beam': [{ 0: ['TakesAim', 0, 3, 16] }, PB_GN_FIRES, { 0: ['LowersCannon', 0, 2, 7], 21: ['Ducks', 0, 1, 12] }],
  'Ice Beam': [{ 0: ['TakesAim', 0, 3, 7] }, PB_GN_FIRES],
  'Lock-On': [{ 0: ['LoadsDrive', 0, 4, 3] }, { 0: ['TakesAim', 0, 3, 6] }, { 0: ['TakesAim', 2, 3, 10, true] }, { 0: ['LowersCannon', 0, 2, 3] }],
  'Solar Beam': [{ 0: ['TakesAim', 0, 3, 14] }, PB_GN_FIRES],
  Swift: [{ 0: ['TakesAim', 0, 3, 8] }, PB_GN_FIRES],
  Thunder: [{ 0: ['TakesAim', 0, 1, 7], 14: ['FiresUp', 0, 1, 7], 34: ['FiresUp', 1, 3, 4, true], 76: ['FiresUp', 3, 4, 7] }],
  Thunderbolt: [PB_GN_AIMS, { 0: ['TakesAim', 2, 3, 6, true] }, PB_GN_FIRES],
  'Thunder Wave': [{ 0: ['TakesAim', 0, 3, 4] }, PB_GN_SHOOTS],
  Toxic: [{ 0: ['TakesAim', 0, 3, 5] }, PB_GN_SHOOTS],
  'Tri Attack': [{ 0: ['TakesAim', 0, 3, 14] }, PB_GN_SHOOTS],
  'Zap Cannon': [{ 0: ['TakesAim', 0, 3, 11] }, { 0: ['FiresCannon', 0, 1, 2] }, PB_GN_SHOOTS],
  // its claws
  'Fury Cutter': [PB_GN_FLIES, { 0: ['ClawFlick', 1, 1] }, { 0: ['ClawFlick', 2, 4, 1] }, { 0: ['TwinClaws', 1, 1] }, { 0: ['TwinClaws', 2, 5, 2] }, { 0: ['Lands', 0, 2, 5] }],
  'Giga Drain': [{ 0: ['FlexesClaws', 0, 4, 5], 25: ['Seizes', 2, 3, 8, true] }],
  'Leech Life': [PB_GN_FLIES, { 0: ['Seizes', 0, 0] }, { 0: ['Seizes', 1, 3, 4] }, { 0: ['Seizes', 3, 4, 7] }, { 0: ['FlexesClaws', 0, 4, 4] }],
  'Metal Claw': [{ 0: ['ClawThrust', 0, 1, 6] }, PB_GN_DASHES, { 0: ['ClawFlick', 1, 4, 3] }],
  'Shadow Claw': [{ 0: ['TwinClaws', 0, 1, 12] }, { 0: ['TwinClaws', 1, 1], 3: ['TwinClaws', 2, 5, 4] }, { 0: ['TwinClaws', 5, 5] }],
  'Signal Beam': [{ 0: ['GuardArms', 0, 1, 8] }, { 0: ['AimsClaws', 0, 1, 4, true] }], // (out of its claws, as in the film)
  Slash: [{ 0: ['TwinClaws', 0, 1, 7] }, PB_GN_DASHES, { 0: ['TwinClaws', 1, 1] }, { 0: ['TwinClaws', 2, 5, 4] }],
  'X-Scissor': [{ 0: ['GuardArms', 0, 1, 7] }, PB_GN_DASHES, { 0: ['TwinClaws', 1, 1] }, { 0: ['TwinClaws', 2, 3, 2] }, { 0: ['ClawFlick', 1, 1] }, null, null, { 0: ['ClawFlick', 2, 3, 2] }, { 0: ['TwinClaws', 0, 0] }, { 0: ['TwinClaws', 1, 1] }, null, { 0: ['TwinClaws', 2, 5, 4] }, { 0: ['Somersault', 0, 6, 2] }],
  // its feet
  'Aerial Ace': [PB_GN_DUCKS, { 0: ['SpeedDash', 0, 5, 1, true], 6: ['SideKick', 2, 5, 4], 22: ['Somersault', 0, 6, 3] }],
  'Blaze Kick': [PB_GN_DUCKS, { 0: ['Leaps', 0, 1, 5] }, { 0: ['BlazeKicks', 1, 1] }, { 0: ['BlazeKicks', 2, 5, 4] }, { 0: ['BlazeKicks', 6, 7, 5] }, { 0: ['Lands', 0, 2, 4] }],
  Facade: [{ 0: ['Leaps', 0, 3, 6] }, { 0: ['HeelDrop', 0, 0] }, { 0: ['HeelDrop', 1, 4, 5], 20: ['Lands', 0, 2, 7] }],
  'U-turn': [{ 0: ['Ducks', 0, 1, 4], 8: ['FoldsUp', 0, 3, 2] }, PB_GN_DASHES, { 0: ['FlipKick', 2, 6, 3] }, PB_GN_DASHES, { 0: ['Unfolds', 0, 3, 4] }],
  // its flight
  'Double Team': [PB_GN_FLIES],
  'Extreme Speed': [{ 0: ['FoldsUp', 0, 3, 2] }, PB_GN_DASHES, PB_GN_DASHES, PB_GN_DASHES, PB_GN_DASHES, PB_GN_DASHES, { 0: ['Unfolds', 0, 3, 4] }],
  'Flame Charge': [{ 0: ['FoldsUp', 0, 3, 4], 16: ['SpeedFlight', 0, 5, 2, true] }, PB_GN_DASHES, { 0: ['SpeedDash', 0, 5, 2], 12: ['Unfolds', 0, 3, 5] }],
  Fly: [{ 0: ['Ducks', 0, 1, 6] }, { 0: ['FoldsUp', 0, 3, 2], 8: ['SpeedFlight', 0, 5, 2, true] }, PB_GN_DASHES, { 0: ['StompDown', 2, 4, 9] }],
  'Giga Impact': [{ 0: ['Ducks', 0, 1, 8], 20: ['FoldsUp', 0, 3, 6] }, { 0: ['SpeedDash', 0, 5, 2, true], 12: ['Somersault', 0, 6, 4] }, { 0: ['Reels', 0, 3, 10] }],
  'Iron Head': [{ 0: ['FoldsUp', 0, 3, 3], 12: ['SpeedDash', 0, 5, 2, true] }, { 0: ['Somersault', 0, 6, 4] }],
  'Magnet Rise': [{ 0: ['Ducks', 0, 1, 6], 14: ['Leaps', 1, 3, 8, true] }],
  'Quick Attack': [{ 0: ['FoldsUp', 1, 3, 2] }, PB_GN_DASHES, PB_GN_DASHES, { 0: ['SpeedDash', 0, 5, 2], 11: ['Unfolds', 0, 3, 3] }],
  'Zen Headbutt': [{ 0: ['Ducks', 0, 1, 9] }, { 0: ['SpeedDash', 0, 5, 2, true], 9: ['Somersault', 0, 6, 4], 37: ['Lands', 0, 2, 3] }],
  // what comes from all of it
  'Bug Buzz': [null, { 0: ['FlexesClaws', 0, 3, 3], 12: ['Screeches', 1, 1] }],
  'Dark Pulse': [{ 0: ['GuardArms', 0, 1, 8], 38: ['Screeches', 1, 1] }],
  Explosion: [PB_GN_CURLS],
  'Iron Defense': [PB_GN_GUARDS],
  'Light Screen': [PB_GN_GUARDS],
  'Metal Sound': [{ 0: ['FlexesClaws', 0, 3, 5] }, { 0: ['Screeches', 0, 0] }, { 0: ['Screeches', 1, 1] }],
  Protect: [PB_GN_GUARDS],
  Psychic: [{ 0: ['FlexesClaws', 0, 4, 5], 25: ['ArmsUp', 0, 0] }, { 0: ['ArmsUp', 0, 0], 10: ['Seizes', 2, 3, 8] }],
  Reflect: [PB_GN_GUARDS],
  'Self-Destruct': [PB_GN_CURLS],
  'Shift Gear': [{ 0: ['LoadsDrive', 0, 4, 5], 25: ['GearSpin', 0, 6, 2, true], 67: ['FlexesClaws', 0, 4, 4] }],
  'Shock Wave': [{ 0: ['FiresUp', 0, 2, 4] }, { 0: ['FiresUp', 3, 4, 7] }],
  Substitute: [{ 0: ['GuardArms', 0, 1, 8] }],
}; // prettier-ignore

for (const name in PB_GN_ACTS) PB_GN_LOOKS[name] = pbZrActing(PB_GN_ACTS[name], undefined, 'SpeedDash');
