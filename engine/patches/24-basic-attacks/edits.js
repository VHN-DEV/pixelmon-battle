// Edits of engine patch 24-basic-attacks (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    // jue, a fighter thinking in a battle: once it has dodged and set its mode, right before the engine's own jab.
    find: 'l.mode!=="normal"&&(l.mode="normal"),o<34&&!s.fainted&&e.tick>=l.jabReady&&',
    replace:
      'l.mode!=="normal"&&(l.mode="normal"),pbBaMelee(e,a,o,{act:_j,pick:zI1,ready:mu0,dash:DB,near:k1,immune:TI1,effect:Io}))return;if(o<34&&!s.fainted&&e.tick>=l.jabReady&&',
  },
  {
    // jue again: the engine's own jab.
    find: '_j(a,"jab",T2e(e,a))',
    replace: '_j(a,"jab",pbBaJab(e,a,T2e(e,a),{near:k1,immune:TI1,effect:Io}))',
  },
  {
    // _j, starting a quick action: in the fighter's own pose.
    find: 'a.action=a.spec.dashFx9?pd5(t,a,s):s,a.actionIsMove=!1',
    replace: 'a.action=a.spec.dashFx9?pd5(t,a,s):pbBaQuick(a,e,s,FNa),a.actionIsMove=!1',
  },
];
