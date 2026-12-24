// Engine patch 68-lively-hp-bar: the HP shown runs after the real HP at 0.12 a tick, it was 0.3: too quick to be seen. The bars themselves
// (prelude.js) are drawn by the header, patch 72-battle-header.
module.exports = [
  { find: 's.hpShown=T(s.hpShown,s.hp,.3)', replace: 's.hpShown=T(s.hpShown,s.hp,.12)' },
  { find: 't.hpShown=T(t.hpShown,t.hp,.3)', replace: 't.hpShown=T(t.hpShown,t.hp,.12)' },
];
