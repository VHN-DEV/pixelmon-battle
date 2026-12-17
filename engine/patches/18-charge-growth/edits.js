// Edits of engine patch 18-charge-growth: the gathering orbs of the engine's own moves grow steadily from a dot to their full size
// through the whole charge, the rule every gathering orb here follows (pbLmChargeGrowth, patch 07). The engine eased them out, so
// they popped in half grown, or filled in the first half of the charge and then stood still. Charge times, damage and full sizes
// are the engine's. Only orbs are changed: arcs crawling over a body, body auras and glowing fists keep the engine's timing.
// One file per type. tools/legend-moves/probes/orb-scan.js measures each orb's growth. Each find must occur exactly once
// (engine/build.js).
module.exports = [
  ...require('./electric'),
  ...require('./fighting'),
  ...require('./dragon'),
  ...require('./normal'),
  ...require('./water'),
  ...require('./fire'),
  ...require('./dark'),
  ...require('./fairy'),
  ...require('./grass'),
  ...require('./ghost'),
  ...require('./bug'),
];
