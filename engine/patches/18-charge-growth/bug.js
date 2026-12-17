// Bug moves' gathering orbs (patch 18-charge-growth, see edits.js): Pollen Puff.
module.exports = [
  {
    // Pollen Puff (Ribombee, ribombee:Pollen Puff): the puff grew eased out from radius 1.5 over the 40-tick charge; it now grows
    // evenly from 1 to the same 8. Ribombee's rise keeps its easing.
    find: 'r.r=1.5+6.5*C',
    replace: 'r.r=1+7*L',
  },
];
