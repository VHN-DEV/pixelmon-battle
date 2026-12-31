// Edits of engine patch 127-floragato-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // Seed Bomb's seeds in the air: Floragato's are its flower (pbFlSeedBomb)
    find: 'y.live&&(a.pbIs3DView?D3s(',
    replace: 'y.live&&(e.pbFlowers?pbFlDrawBomb(d,y,e,B):a.pbIs3DView?D3s(',
  },
  {
    // ... and as they burst
    find: 'q3s(a,y.x,y.y,y.big?1.5:1)',
    replace: 'q3s(a,y.x,y.y,y.big?1.5:1,e.pbFlowers)',
  },
  { find: 'function q3s(a,e,s,t){', replace: 'function q3s(a,e,s,t,isFlower){' },
  { find: 'pbSeedBursts(a,e,s-4*t,t)', replace: '(isFlower?pbFlBlooms:pbSeedBursts)(a,e,s-4*t,t)' },
];
