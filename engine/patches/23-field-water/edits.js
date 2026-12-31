// Edits of engine patch 23-field-water: the battle fields with water or lava (src/offline/js/field-liquid.js) give the battle a.pbWater:
//   sink(x, y, size): a chip of rock reached the floor at (x, y); true: liquid took it (it splashes there);
//   boil(x, y, radius): a burrow's mouth is open at (x, y); true: it is in liquid, which boils there.
// The water arena (src/offline/js/pool.js) also gives it a.pbMoveRun(move, user, foe, engineRun): the generator of a move as it is played
// there; engineRun(): as the engine plays it, in every other battle.
// Without them nothing changes. Each find must occur exactly once (engine/build.js).

/** The engine's rock chips (w0, and ve, its copy for later moves): where they land, before they bounce or come to rest. r = 0: not drawn. */
const chipLands = (chip) => ({
  find: `${chip}.z<=0&&(${chip}.z=0,Math.abs(${chip}.vz)>.8?(${chip}.vz=-${chip}.vz*.32,${chip}.vx*=.55,${chip}.vy*=.55,${chip}.vr*=.6):(${chip}.vz=0,${chip}.vx*=.7,${chip}.vy*=.7,${chip}.vr*=.5,Math.hypot(${chip}.vx,${chip}.vy)<.08&&(${chip}.rest=!0)))`,
  replace: `${chip}.z<=0&&(${chip}.z=0,a.pbWater?.sink(${chip}.x,${chip}.y,${chip}.r)?(${chip}.r=0,${chip}.rest=!0):Math.abs(${chip}.vz)>.8?(${chip}.vz=-${chip}.vz*.32,${chip}.vx*=.55,${chip}.vy*=.55,${chip}.vr*=.6):(${chip}.vz=0,${chip}.vx*=.7,${chip}.vy*=.7,${chip}.vr*=.5,Math.hypot(${chip}.vx,${chip}.vy)<.08&&(${chip}.rest=!0)))`,
});

module.exports = [
  chipLands('c'),
  chipLands('u'),
  {
    // The slabs of soil round a burrow's mouth (xss: Dugtrio's heads): none in liquid.
    find: 'if(!(h<=.02||f<=.02)){i.save(),i.globalAlpha=f;for(let u of t){let c=Math.sin(u.a);(r?c<0:c>=0)||ma(i,e.x+Math.cos(u.a)*(e.r*h+1.2),',
    replace: 'if(!(h<=.02||f<=.02||a.pbWater?.boil(e.x,e.y,e.r*h))){i.save(),i.globalAlpha=f;for(let u of t){let c=Math.sin(u.a);(r?c<0:c>=0)||ma(i,e.x+Math.cos(u.a)*(e.r*h+1.2),',
  },
  {
    // The same of its copy for later moves (aV1).
    find: 'if(!(h<=.02||f<=.02)){i.save(),i.globalAlpha=f;for(let u of t){let c=Math.sin(u.a);(r?c<0:c>=0)||ma(i,e.x+Math.cos(u.a)*(e.r*h+1.5),',
    replace: 'if(!(h<=.02||f<=.02||a.pbWater?.boil(e.x,e.y,e.r*h))){i.save(),i.globalAlpha=f;for(let u of t){let c=Math.sin(u.a);(r?c<0:c>=0)||ma(i,e.x+Math.cos(u.a)*(e.r*h+1.5),',
  },
  {
    // Every move, whoever uses it and whichever look it has, runs through this wrapper (Eee), after the rules that can stop it. (pbRun:
    // patch 04-beam-clash.)
    find: ':s.rk&&t?pbRun(s,t,SHt$n6(s,t,n,a),a,e,this):e.call(this,s,t,n),o=s.rk',
    replace: ':s.pbMoveRun?s.pbMoveRun(a,t,n,()=>s.rk&&t?pbRun(s,t,SHt$n6(s,t,n,a),a,e,this):e.call(this,s,t,n)):s.rk&&t?pbRun(s,t,SHt$n6(s,t,n,a),a,e,this):e.call(this,s,t,n),o=s.rk',
  },
];
