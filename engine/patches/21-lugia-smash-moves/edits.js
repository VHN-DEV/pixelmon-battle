// Edits of engine patch 21-lugia-smash-moves: where Aeroblast (Q9s, lugiaAT's) and Pelipper's Hydro Pump (Mvs, pelipperNM's) draw,
// the Smash skin draws the sheet's pieces instead (prelude.js). Each find must occur exactly once (engine/build.js); some are
// patch 19's text (19-orb-at-mouth), which comes first.
module.exports = [
  {
    // Aeroblast's gathering orb and its ring: the sheet's sparkle instead (the bloom under it stays).
    find: 'p.restore(),c5(p,x.x,x.y,m,OL,.95,g*2,o.orb,{spin:.3,seams:5});let M=eu(x.x-m*1.6,x.y,x.x+m*1.6,x.y,m*1.1,1.5,g*.5,24,.4);for(let k of M.front)Q(p,k,()=>1,[[1.5,OL[0]],[1,OL[3]]],o.orb)}',
    replace:
      'p.restore();if(pbLsSmash(e))pbLsSpark(p,e,x,o.orb,g);else{c5(p,x.x,x.y,m,OL,.95,g*2,o.orb,{spin:.3,seams:5});let M=eu(x.x-m*1.6,x.y,x.x+m*1.6,x.y,m*1.1,1.5,g*.5,24,.4);for(let k of M.front)Q(p,k,()=>1,[[1.5,OL[0]],[1,OL[3]]],o.orb)}}',
  },
  {
    // Aeroblast's spiral tube and muzzle orb: the sheet's beam instead; its head is where it strikes, so the engine's dark-edged
    // sparks there go (its light there stays).
    find: 'if(Z9s(p,x.x,x.y,o.ex,o.ey,o.W,OL,o.jet,g),c5(p,x.x,x.y,o.W*.85,OL,o.jet,g*3,1,{spin:.4,seams:3}),o.blast>.02){p.save(),p.globalCompositeOperation="lighter",B(p,o.ex,o.ey,50+o.W*4,[200,230,255],.4*o.blast),p.restore();for(let m=0;m<9;m++){',
    replace:
      'if(pbLsSmash(e)?pbLsAeroblast(p,e,o,g):(Z9s(p,x.x,x.y,o.ex,o.ey,o.W,OL,o.jet,g),c5(p,x.x,x.y,o.W*.85,OL,o.jet,g*3,1,{spin:.4,seams:3})),o.blast>.02){p.save(),p.globalCompositeOperation="lighter",B(p,o.ex,o.ey,50+o.W*4,[200,230,255],.4*o.blast),p.restore();for(let m=0;m<(pbLsSmash(e)?0:9);m++){',
  },
  {
    // Hydro Pump: how far the gathering has gone (r.pbOrb, 0..1) through its two parts, drawing the water up (d ticks) and rearing
    // back (14 ticks), for the orb that grows at the mouth.
    find: 'r.scoop=Math.sin(Y5(z,2,d)*Math.PI)*1.1,r.pouch=A*1.55,',
    replace: 'r.scoop=Math.sin(Y5(z,2,d)*Math.PI)*1.1,r.pouch=A*1.55,r.pbOrb=(z+1)/(d+14),',
  },
  {
    find: 'r.pouch=1.55+.08*Math.sin(z*1.7),',
    replace: 'r.pouch=1.55+.08*Math.sin(z*1.7),r.pbOrb=(d+1+z)/(d+14),',
  },
  {
    // Hydro Pump's jet (its muzzle, tube and head): the sheet's orb, jet and foam instead; the water drawn up from the ground stays.
    find: 'if(r.jet<=.02||r.len<3)return;let _=Math.cos(r.ang),I=Math.sin(r.ang),R=Math.max(3,r.len-(r.cut||0)),',
    replace:
      'if(pbLsSmash(e)){pbLsHydroPump(z,e,r,A);return}if(r.jet<=.02||r.len<3)return;let _=Math.cos(r.ang),I=Math.sin(r.ang),R=Math.max(3,r.len-(r.cut||0)),',
  },
  {
    // Aeroblast as patch 04's clashing beam (pbBeam): the sheet's sparkle and beam there too (pbLsClash), not the engine's plain one.
    find: 'let p=s30(e);if(o.k>.02&&!d&&B(g,p.x,p.y,(6+12*o.k)*sc,rgb,.7*o.k),!d||o.fire<=.02)return;',
    replace: 'let p=s30(e);if(o.k>.02&&!d&&B(g,p.x,p.y,(6+12*o.k)*sc,rgb,.7*o.k),pbLsClash(g,e,mv,o,d,fr)||!d||o.fire<=.02)return;',
  },
  {
    // Shadow Ball (espeon's): the sheet's dark ball, gathering and flying, in place of the engine's (gre).
    find: '!c.fired&&c.r>0&&gre(f,c.x,c.y,c.r,u)',
    replace: '!c.fired&&c.r>0&&(pbLsSmash(e)?pbLsShadowBall(f,c.x,c.y,c.r,u):gre(f,c.x,c.y,c.r,u))',
  },
  {
    find: 'draw:(d,y)=>{f.fired&&gre(d,f.x,f.y,f.r,y)}',
    replace: 'draw:(d,y)=>{f.fired&&(pbLsSmash(e)?pbLsShadowBall(d,f.x,f.y,f.r,y):gre(d,f.x,f.y,f.r,y))}',
  },
  {
    // Water Pulse (blastoiseB's): the sheet's ball of water in place of the engine's (P1s); its rings stay.
    find: 'f.on&&f.r>.5&&P1s(p,f.x,f.y-f.z,f.r,g)',
    replace: 'f.on&&f.r>.5&&(pbLsSmash(e)?pbLsWaterPulse(p,e,f,g):P1s(p,f.x,f.y-f.z,f.r,g))',
  },
  {
    // Thunder Wave (ampharos'): the sheet's electric lash from the mouth to the wave in place of the engine's yellow arcs, and its
    // crystal burst on the target it strikes.
    find: 'draw:(i,h)=>{i.save(),i.globalCompositeOperation="lighter";for(let f=0;f<3;f++){let u=f*6,c=l-.9,d=l+.9;',
    replace: 'draw:(i,h)=>{if(pbLsSmash(e)){pbLsZap(i,e,o,h);return}i.save(),i.globalCompositeOperation="lighter";for(let f=0;f<3;f++){let u=f*6,c=l-.9,d=l+.9;',
  },
  {
    find: 'o.done=!0,o.hit=!0;let h=O(s);',
    replace: 'o.done=!0,o.hit=!0;let h=O(s);pbLsSmash(e)&&pbLsZapBurst(a,e,s);',
  },
  {
    // Future Sight (articunoGRG's): while it gathers, the sheet's sphere grows at the mouth (o.pbK) in place of the user's images
    // flying at the target (the glowing eyes and the dimming stay) ...
    find: 'for(let y=0;y<h;y++){if(o.eyes=V0(_1(y,0,12)),o.dim=V0(_1(y,0,16)),y>=8&&y%5===3&&e.anim_){',
    replace: 'for(let y=0;y<h;y++){if(o.pbK=(y+1)/h,o.eyes=V0(_1(y,0,12)),o.dim=V0(_1(y,0,16)),y>=8&&y%5===3&&e.anim_&&!pbLsSmash(e)){',
  },
  {
    // ... then it is let go at the target (o.pbShot) in place of the user's image rising out of sight ...
    find: '{let y=e.anim_(e.anim),p=e.dir<y.rows?e.dir:0;o.up={A:y,i:e.frameIndex(),r:p,at:a.tick,x:e.x,y:e.y-e.z-4*n,sx:e.sx*e.scale,sy:e.sy*e.scale}}',
    replace: 'if(pbLsSmash(e))o.pbShot={at:a.tick,from:pbLmOrbAtMouth(e,e.ang,13*e.scale,!1),target:s};else{let y=e.anim_(e.anim),p=e.dir<y.rows?e.dir:0;o.up={A:y,i:e.frameIndex(),r:p,at:a.tick,x:e.x,y:e.y-e.z-4*n,sx:e.sx*e.scale,sy:e.sy*e.scale}}',
  },
  {
    find: 'let u=o.up;if(u){let c=a.tick-u.at,d=Math.min(1,c/22);',
    replace: 'pbLsSmash(e)&&pbLsFutureSight(h,e,o,f,a.tick);let u=o.up;if(u){let c=a.tick-u.at,d=Math.min(1,c/22);',
  },
  {
    // ... and when it strikes, the sphere drops onto the target and bursts, in place of the user's image coming down.
    find: 'let m=O(x),M=m.y-66*n;if(g<0){',
    replace: 'let m=O(x),M=m.y-66*n;if(pbLsSmash(e)){pbLsFutureStrike(y,e,m,g,p);return}if(g<0){',
  },
  {
    // Twister (dragonair's): the sheet's whirlwind of wind in place of the engine's twisting funnel, its back half and its front
    // (the swirl on the ground and the whip of the tail stay).
    find: 'y:()=>i.y-.7,draw:(p,g)=>{i.on&&Cna(p,i,n,g,-1)}',
    replace: 'y:()=>i.y-.7,draw:(p,g)=>{i.on&&!pbLsSmash(e)&&Cna(p,i,n,g,-1)}',
  },
  {
    find: 'y:()=>i.y+.7,draw:(p,g)=>{i.on&&Cna(p,i,n,g,1)}',
    replace: 'y:()=>i.y+.7,draw:(p,g)=>{i.on&&(pbLsSmash(e)?pbLsTwister(p,i,g):Cna(p,i,n,g,1))}',
  },
  {
    // Sandstorm (dugtrio's): the sheet's whirlwind of sand in place of the engine's funnel.
    find: 'draw:(u,c)=>kss(u,o,c)})',
    replace: 'draw:(u,c)=>pbLsSmash(e)?pbLsSandstorm(u,o,c):kss(u,o,c)})',
  },
  {
    // Calm Mind (articunoGRG's): how far it has gathered (o.pbK), for the sheet's halo, drawn over the dimming (the pool, the
    // drops, the eyes and the ring of light stay).
    find: 'let c=(u+1)/f;o.pool=V0(_1(u,0,14))',
    replace: 'let c=(u+1)/f;o.pbK=c,o.pool=V0(_1(u,0,14))',
  },
  {
    find: 'h=a.visual({layer:"top",draw:f=>{ps(f,[40,24,90],.12*o.dim)}})',
    replace: 'h=a.visual({layer:"top",draw:f=>{ps(f,[40,24,90],.12*o.dim);pbLsSmash(e)&&pbLsCalmMind(f,e,o,a.tick)}})',
  },
  {
    // Dragon Rush (garchomp's), as the sheet draws it: Lugia spins as it dashes, its sprite hidden (e.alpha) for the sheet's spinning
    // body, behind the sheet's pink shock front, in place of the engine's arrow of light and the sprite's afterimages (its rings
    // while it rears up stay) ...
    find: 'e.play("Charge",{loop:!0,speed:2}),l.on=!0,e.melee=!0,e.ghost=!0,',
    replace: 'e.play("Charge",{loop:!0,speed:2}),l.on=!0,e.melee=!0,e.ghost=!0,pbLsSmash(e)&&(e.alpha=0),',
  },
  {
    find: 'if(h.save(),h.globalCompositeOperation="lighter",l.on){',
    replace: 'if(l.on&&pbLsSmash(e)){l.pbAt??=f;pbLsSpinDash(h,e,PB_LS_FX.data.rush.arc,l.ang,l.pbAt,f,l.k);return}if(h.save(),h.globalCompositeOperation="lighter",l.on){',
  },
  {
    find: 'h%2===0&&e.afterimage([100,150,255],10)',
    replace: 'h%2===0&&!pbLsSmash(e)&&e.afterimage([100,150,255],10)',
  },
  {
    // ... the front breaking up as it lands, and the sprite back.
    find: 'if(o.dead=!0,e.melee=!1,e.ghost=!1,e.z=0,i){let h=O(s);',
    replace: 'if(o.dead=!0,e.melee=!1,e.ghost=!1,e.z=0,pbLsSmash(e)&&(e.alpha=1),i){let h=O(s);pbLsSmash(e)&&pbLsFrontBreak(a,e,PB_LS_FX.data.rush.arc,r);',
  },
  {
    // Brave Bird (crobat's): the same spinning dash, behind the sheet's cyan shock front, in place of the engine's arrow of wind and
    // the sprite's afterimages ...
    find: 'a.glint(e),e.melee=!0,e.ghost=!0,e.play("Attack")',
    replace: 'a.glint(e),e.melee=!0,e.ghost=!0,pbLsSmash(e)&&(e.alpha=0),e.play("Attack")',
  },
  {
    find: 'let r=a.visual({layer:"top",draw:(c,d)=>{let y=O(e),p=e.ang;',
    replace: 'let pbAt=null,r=a.visual({layer:"top",draw:(c,d)=>{if(pbLsSmash(e)){pbAt??=d;pbLsSpinDash(c,e,PB_LS_FX.data.spin.front,e.ang,pbAt,d);return}let y=O(e),p=e.ang;',
  },
  {
    find: 'e.kvx=e.kvy=0,e.afterimage([120,180,255],9);',
    replace: 'e.kvx=e.kvy=0,pbLsSmash(e)||e.afterimage([120,180,255],9);',
  },
  {
    // ... the front breaking up as it lands, and the sprite back.
    find: 'f=!0;let p=(e.x+s.x)/2,g=(O(e).y+O(s).y)/2;',
    replace: 'f=!0;let p=(e.x+s.x)/2,g=(O(e).y+O(s).y)/2;pbLsSmash(e)&&pbLsFrontBreak(a,e,PB_LS_FX.data.spin.front,h);',
  },
  {
    find: 'if(r.dead=!0,e.release(),e.melee=!1,e.ghost=!1,',
    replace: 'if(r.dead=!0,pbLsSmash(e)&&(e.alpha=1),e.release(),e.melee=!1,e.ghost=!1,',
  },
  {
    // Zen Headbutt (zekrom's): as it lands, the sheet's magenta streak over the blow.
    find: 'let d=O(s),y=r(),p=(y.x+d.x)/2,g=(y.y+d.y)/2;',
    replace: 'let d=O(s),y=r(),p=(y.x+d.x)/2,g=(y.y+d.y)/2;pbLsSmash(e)&&pbLsSlash(a,e,PB_LS_FX.data.swipe.magenta,{x:p,y:g},u,3,!1);',
  },
  {
    // Dragon Tail (rkMoves1127's): as the tail lands, the sheet's white streaks over the target.
    find: 'let p=Math.abs((l.q-h+Math.PI*3)%oc-Math.PI);if(!u&&Rg(s)&&p<.45&&k1(e,s,l.L+s.radius+4)){u=!0;let g=O(s),x=j(e.x,e.y,s.x,s.y);',
    replace:
      'let p=Math.abs((l.q-h+Math.PI*3)%oc-Math.PI);if(!u&&Rg(s)&&p<.45&&k1(e,s,l.L+s.radius+4)){u=!0;let g=O(s),x=j(e.x,e.y,s.x,s.y);pbLsSmash(e)&&pbLsSlash(a,e,PB_LS_FX.data.swipe.white,g,x,4,!0);',
  },
  {
    // Reflect (ribombee's): the sheet's "Guarding" panel before the user in place of the engine's curved wall and its glow.
    find: 'l=(f,u)=>{if(t.k<=0||e.hidden)return;let c=e.radius*2.4*(1-.45*t.shrink)',
    replace: 'l=(f,u)=>{if(t.k<=0||e.hidden)return;if(pbLsSmash(e)){u&&pbLsGuard(f,e,t,n,a.frame);return}let c=e.radius*2.4*(1-.45*t.shrink)',
  },
  {
    find: 'i=a.visual({layer:"top",draw:f=>{if(e.hidden)return;let u=gx5(e);',
    replace: 'i=a.visual({layer:"top",draw:f=>{if(e.hidden||pbLsSmash(e))return;let u=gx5(e);',
  },
];
