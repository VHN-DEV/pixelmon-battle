// Edits of engine patch 118-own-strength (prelude.js). Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  // ---- Strength: pEs, Poliwrath's ----
  {
    find: 'if(r.glow>.02&&!e.hidden){let D=_N0(e);',
    replace: 'if(r.glow>.02&&!e.hidden&&pbOsHasSwirl(e)){let D=_N0(e);',
  },
  {
    find: 'G5(e,"Shoot",0,3),e.holding=!0,a.sfx("lg13r3a_brace_growl",.6,e.x,1.05);',
    replace:
      'pbOsHasSwirl(e)||pbOsShines(a,e,PB_OS_LIGHTS.pale,()=>r.glow),G5(e,"Shoot",0,3),e.holding=!0,a.sfx("lg13r3a_brace_growl",.6,e.x,1.05);',
  },
  // ---- Superpower: NTe, Regice's: the dots of its face glow, flames stand round it, crystals break out of the ground ----
  { find: 'Zz(w,e,1.5*P,[255,170,80],"dots")', replace: 'pbOsHasIce(e)&&Zz(w,e,1.5*P,[255,170,80],"dots")' },
  {
    find: 'if(P<=.02||e.hidden)return;let z=O(e);for(let A=0;A<9;A++)',
    replace: 'if(P<=.02||e.hidden||!pbOsHasIce(e))return;let z=O(e);for(let A=0;A<9;A++)',
  },
  {
    find: 'e.play("Charge",{loop:!0,speed:1.4}),a.sfx("at32mb_sp_charge",1,e.x)',
    replace:
      'pbOsHasIce(e)||pbOsShines(a,e,PB_OS_LIGHTS.red,()=>l.force*(1-l.drain)),e.play("Charge",{loop:!0,speed:1.4}),a.sfx("at32mb_sp_charge",1,e.x)',
  },
  {
    find: 'cI(w,P.x,P.y-P.lift,P.r,P.rot,Math.min(1,P.g))',
    replace: 'cI(w,P.x,P.y-P.lift,P.r,P.rot,Math.min(1,P.g),pbOsHasIce(e)?oi:PB_OS_STONE)',
  },
  { find: 'y4(a,g,x,8,24,1.3)', replace: 'pbOsHasIce(e)&&y4(a,g,x,8,24,1.3)' },
  { find: '_s(a,g,x,80,oi,20,4)', replace: '_s(a,g,x,80,pbOsHasIce(e)?oi:PB_OS_STONE,20,4)' },
  { find: 'w0(a,g,x,14,{s:1.2,up:2,life:160,P:qTe})', replace: 'w0(a,g,x,14,{s:1.2,up:2,life:160,P:pbOsHasIce(e)?qTe:Vz})' },
  { find: 'bM(S,R,H,-Math.PI/2+Math.cos(_.q)*.7,', replace: '(pbOsHasIce(e)?bM:pbOsSlab)(S,R,H,-Math.PI/2+Math.cos(_.q)*.7,' },
  { find: '_.w,I,Math.min(1,A*1.5),oi,0)', replace: '_.w,I,Math.min(1,A*1.5),pbOsHasIce(e)?oi:PB_OS_STONE,0)' },
  // ---- Focus Energy: nzs, Inteleon's: its sight, its drops of water and the wet ground ----
  { find: 'draw:(r,i)=>{if(l.vig>.02){let u=o20(e);', replace: 'draw:(r,i)=>{if(!pbOsHasSight(e))return;if(l.vig>.02){let u=o20(e);' },
  {
    find: 'e.play("Charge",{loop:!0,speed:.55}),a.sfx("m8_focus_in",.8,e.x)',
    replace:
      'pbOsHasSight(e)||pbOsShines(a,e,PB_OS_LIGHTS.blue,()=>l.ret*1.6),e.play("Charge",{loop:!0,speed:.55}),a.sfx("m8_focus_in",.8,e.x)',
  },
  { find: 'r===4&&Yr1(a,e,3,.5,ql)', replace: 'r===4&&pbOsHasSight(e)&&Yr1(a,e,3,.5,ql)' },
  { find: 'r%3===0&&Yr1(a,e,2,.8,ql)', replace: 'r%3===0&&pbOsHasSight(e)&&Yr1(a,e,2,.8,ql)' },
  {
    find: 'a.decals.wet(e.x,e.y,11*n),kl(a,e,"spe","FOCUS",1)',
    replace: 'pbOsHasSight(e)&&a.decals.wet(e.x,e.y,11*n),kl(a,e,"spe","FOCUS",1)',
  },
  // ---- Headbutt: Bayleef's: the leaves its head drops ----
  { find: 'i=(m,M=1)=>{let k=_ze(e);', replace: 'i=(m,M=1)=>{if(!pbOsHasLeaf(e))return;let k=_ze(e);' },
  // ---- High Horsepower: j9e, Rillaboom's: the grass it tears up ----
  {
    find: 'e.play("Walk",{loop:!0,speed:1.6}),e.melee=!0,a.threat(e,s,"dash");let o=0,r=0;try{let i=yield*g75(',
    replace:
      'pbOsShines(a,e,PB_OS_LIGHTS.orange,()=>1),e.play("Walk",{loop:!0,speed:1.6}),e.melee=!0,a.threat(e,s,"dash");let o=0,r=0;try{let i=yield*g75(',
  },
  { find: 'Ep(a,e.x,e.y,5+o,1,e.ang+Math.PI,.9)', replace: 'Ep(a,e.x,e.y,5+o,1,e.ang+Math.PI,.9,!pbOsHasGrass(e))' },
  { find: 'w0(a,e.x,e.y,1+(o>>1),{s:.7,P:K_,ang:', replace: 'w0(a,e.x,e.y,1+(o>>1),{s:.7,P:pbOsHasGrass(e)?K_:PB_OS_CLODS,ang:' },
  {
    find: 'c4(a,f.x,f.y,1.4,{sfx:!1,ringCol:"#e8dcc0",',
    replace: 'c4(a,f.x,f.y,1.4,{pbClods:pbOsHasGrass(e)?null:PB_OS_CLODS,sfx:!1,ringCol:"#e8dcc0",',
  },
  {
    find: 'p.rot,1.5+4*x,No1)}}});for(let c=0;c<5;c++)',
    replace: 'p.rot,1.5+4*x,pbOsHasGrass(e)?No1:PB_OS_EARTH)}}});for(let c=0;c<5;c++)',
  },
  // (what flies up with it: others use the two as well, and keep the green in it)
  { find: 'function Ep(a,e,s,t,n=1,l=null,o=Math.PI){', replace: 'function Ep(a,e,s,t,n=1,l=null,o=Math.PI,pbIsEarth=!1){' },
  {
    find: 'grav:.17,life:r.int(16,28),size:r.range(1,1.8),stops:i%3?s75:t75',
    replace: 'grav:.17,life:r.int(16,28),size:r.range(1,1.8),stops:i%3||pbIsEarth?s75:t75',
  },
  { find: 'size:l.range(1,1.8),stops:o%3?s75:t75', replace: 'size:l.range(1,1.8),stops:o%3||n.pbClods?s75:t75' },
  {
    find: '{s:.6+.35*t,z:2,P:K_,ang:n.clodAng,spread:n.clodSpread}',
    replace: '{s:.6+.35*t,z:2,P:n.pbClods||K_,ang:n.clodAng,spread:n.clodSpread}',
  },
  // ---- Fake Out: Fk5, Ludicolo's: its two green hands ----
  { find: 'x,o.a,1-o.shut*.4)', replace: 'x,o.a,1-o.shut*.4,pbOsHasGreenHands(e)?mvs:PB_OS_HANDS)' },
  // ---- Sandstorm: Yc5, Dugtrio's: it sinks into the ground, and its three heads whirl the sand up; of Diglett's there is one ----
  {
    find: '*run(a,e,s){let t=a.vrng,n=a.fx,l=AA1(e),o={k:0,x:e.x,y:e.y,burst:0},',
    replace:
      '*run(a,e,s){if(!pbOsIsMole(e))return void(yield*pbOsSandstorm(a,e,{dust:Q0,sandWave:wss}));let t=a.vrng,n=a.fx,l=AA1(e),o={k:0,x:e.x,y:e.y,burst:0},',
  },
  // (the 2.5D view shows this drawing too, not a sandstorm of its own: view3d/moves/index.js)
  { find: 'var Yc5={name:"Sandstorm",', replace: 'var Yc5={drawnFlat:!0,name:"Sandstorm",' },
  { find: 'let l=[0,1,2].map(o=>{let r=s.ph+o*t0/3;', replace: 'let l=(pbOsIsOf(e,"0050")?[0]:[0,1,2]).map(o=>{let r=s.ph+o*t0/3;' },
  // ---- Lick: T8e, Gengar's: it melts into a shadow with red eyes, that glides to the foe and rises before it ----
  {
    find: 'a.sfx("ghost",.8,e.x,1.2),e.ghost=!0;for(let f=0;f<16;f++)e.alpha=1-f/16,e.sy=1-f/22,',
    replace: 'if(pbOsIsGhostly(e)){a.sfx("ghost",.8,e.x,1.2),e.ghost=!0;for(let f=0;f<16;f++)e.alpha=1-f/16,e.sy=1-f/22,',
  },
  {
    find: 'e.alpha=1,e.sy=1,a.sfx("ghost",.6,e.x,1.6);let i=l==="double"?2:1',
    replace: 'e.alpha=1,e.sy=1,a.sfx("ghost",.6,e.x,1.6)}else yield*pbOsRunsUp(a,e,s,Q0);let i=l==="double"?2:1',
  },
  // (and the 2.5D view shows this drawing: its own had no tongue as it struck)
  { find: 'T8e={name:"Lick",', replace: 'T8e={drawnFlat:!0,name:"Lick",' },
  // ---- Dynamic Punch: t8e, Golurk's: its blue fist, as large as they are; theirs is the ball of light that gathered ----
  {
    find: 'mR1(M,l.fist.x,l.fist.y,l.fist.ang,l.fist.s,"golurk",1,l.fist.sq||1)',
    replace: 'pbOsHasStoneFist(e)&&mR1(M,l.fist.x,l.fist.y,l.fist.ang,l.fist.s,"golurk",1,l.fist.sq||1)',
  },
  // ---- Rain Dance, Dragon Pulse, Bide, Horn Throw: Goodra's: the slime it shakes off ----
  {
    find: 'stops:[[0,[236,210,255],1],[.6,[176,130,220],1],[1,[120,80,170],0]],shape:"pxball",add:!1})}',
    replace: 'stops:pbOsHasSlime(e)?[[0,[236,210,255],1],[.6,[176,130,220],1],[1,[120,80,170],0]]:PB_OS_DROPS,shape:"pxball",add:!1})}',
  },
  // ---- Sludge Wave: O8s, Tentacruel's: the two red gems on its head, which light up ----
  { find: 'if(u.glow<=.02)return;let I=eW0(e);', replace: 'if(u.glow<=.02)return;let I=pbOsHasGems(e)?eW0(e):[];' },
];
