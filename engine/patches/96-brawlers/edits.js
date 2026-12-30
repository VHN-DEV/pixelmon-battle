// Edits of engine patch 96-brawlers (prelude.js, bout.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // jue, a fighter thinking in a battle: a bout goes before a basic attack of its own (patch 24-basic-attacks).
  { find: 'pbBaMelee(e,a,o,{act:_j', replace: 'pbBeginsBout(e,a)||pbBaMelee(e,a,o,{act:_j' },
];
