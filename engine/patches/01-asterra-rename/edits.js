// Edits of engine patch 01-asterra-rename, extracted from commit 333a58fad by tools/restructure/extract-engine-patches.js (deleted in aff9e9681, still in git history).
// Each find must occur exactly once in the engine as it stands when the edit is applied (engine/build.js).
module.exports = [
  {
    find: 's=a.cerulean;if(!s||s.rkHollen||s.rkLair||globalThis.HOLLEN_ARENA_OFF||!e)return!1;s.rkHollen=e.key;let t=a.W,n=a.H,l',
    replace: 's=a.cerulean;if(!s||s.rkAsterra||s.rkLair||globalThis.ASTERRA_ARENA_OFF||!e)return!1;s.rkAsterra=e.key;let t=a.W,n=a.H,l',
  },
  {
    find: 'nvas,0,0)}return S0}s.rkHollenBake=()=>{let d0=y.get(0',
    replace: 'nvas,0,0)}return S0}s.rkAsterraBake=()=>{let d0=y.get(0',
  },
  {
    find: ',edge:v,S:e}};let S=s.rkHollenStats={errors:0},P=d0=>(',
    replace: ',edge:v,S:e}};let S=s.rkAsterraStats={errors:0},P=d0=>(',
  },
  {
    find: '}catch(o){console.warn("hollen arena",o)}l.rkHollen=n.key,JTt(l,n)}return l',
    replace: '}catch(o){console.warn("asterra arena",o)}l.rkAsterra=n.key,JTt(l,n)}return l',
  },
  {
    find: 'Kb,P90 as heldBy,jBa as hollenCrowdReady,CJ as inArena',
    replace: 'Kb,P90 as heldBy,jBa as asterraCrowdReady,CJ as inArena',
  },
];
