// Engine patch 75-new-own-looks: what the site's newest looks of old moves got wrong, each measured beside the move it is a look of.
//
// - Dragon Tail of Druddigon and Arbok did not drag the foe out, though it has the 12 s cooldown of the one that does (prelude.js).
// - Pin Missile of Beedrill, Drapion and Chesnaught struck with its whole power, 75, in each of its 2 to 5 volleys, Beedrill's twice a
//   volley. Three volleys are the whole of it now (the engine's table of rkPerUse, as in patch 67-even-power).
// - Freeze-Dry of Cryogonal counted Water's weakness itself, on top of the ranked battle (as three others in patch 67-even-power).
// - Iron Tail of Aggron and Rapid Spin of Cryogonal had their Defense drop and Speed raise twice: from the ranked battle and by themselves.
// - Heat Wave of Ninetales: its nine rings of fire were lit again as they faded, so none went out, they filled the whole arena, and
//   Ninetales stood still for 2 s after the last had struck.
// - Heat Wave of Swoobat: the little hearts in it take the colours of its fire. They were pink, and of pink only the light part burns
//   (patch 34-living-flames): their dark outlines were left standing in the fire.
// - Tar Shot of Coalossal: the tar comes off when the Pokémon goes back into its ball, as Smack Down's hold on it does.
// - Rollout of Sandslash (release w3) climbed from 30 to 480, as Graveler's did (patch 67-even-power): now to 120, as Golem's.
// - High Jump Kick of Hitmonlee, Aqua Tail and Mud Shot of Quagsire, Will-O-Wisp of Drifblim and all three looks of Whiscash (w3) missed
//   by a throw of the dice, 5 to 20 % of the time, which no other kind of these moves does in a ranked battle. Hitmonlee's Mega Kick
//   keeps its 75 %: there is no other kind of it, and moves that inaccurate do miss (Dragon Rush, Thunder, Focus Blast).
// - Hippowdon's sand (w3) was plain white: its streams are asked for with their colours before how opaque they are and the time, and were
//   drawn as if the colours came last.
module.exports = [
  {
    find: 'if(d=l1(a,e,s,t,{frac:1,kb:7,kbAng:P,fx:"dragon"',
    replace: 'let pbHeld=!!s.guarding;if(d=l1(a,e,s,t,{frac:1,kb:7,kbAng:P,fx:"dragon"',
  },
  {
    find: '||0,d){let A=z;y1(a,A.x,s.y,{s:l,smoke:c.C',
    replace: '||0,d){pbDragOut(a,e,s,pbHeld);let A=z;y1(a,A.x,s.y,{s:l,smoke:c.C',
  },
  {
    find: '{let m=y;if(c=l1(a,e,s,t,{frac:1,kb:6.5,kbAng:m,hitstop:18,fx:"dragon"',
    replace: '{let m=y,pbHeld=!!s.guarding;if(c=l1(a,e,s,t,{frac:1,kb:6.5,kbAng:m,hitstop:18,fx:"dragon"',
  },
  {
    find: '||0,c){e0(a,m,5),N0(a,s),y1(a,s.x,s.y,{s:l,cracks:3,crackL:13})',
    replace: '||0,c){pbDragOut(a,e,s,pbHeld),e0(a,m,5),N0(a,s),y1(a,s.x,s.y,{s:l,cracks:3,crackL:13})',
  },
  {
    find: 'raikou:{Extrasensory:.34}};',
    replace: 'raikou:{Extrasensory:.34},beedrill:{"Pin Missile":6},rkW2drapionAP:{"Pin Missile":3},rkW2chesnaughtM8N:{"Pin Missile":3}};',
  },
  {
    find: '{frac:M,kb:0,heavy:i,fx:"ice",C:ow',
    replace: '{frac:a.rk?1:M,kb:0,heavy:i,fx:"ice",C:ow',
  },
  {
    find: 'h&&F(s)&&a.rng.chance(.3)&&ua(a,s,"def",-1,"DEFENSE"),yield*Y0(e,6)}finally{i.dead=!0,f?.end(),w1(e)}',
    replace: '!a.rk&&h&&F(s)&&a.rng.chance(.3)&&ua(a,s,"def",-1,"DEFENSE"),yield*Y0(e,6)}finally{i.dead=!0,f?.end(),w1(e)}',
  },
  {
    find: 'P&&!e.fainted&&ua(a,e,"spe",1,"SPEED")',
    replace: '!a.rk&&P&&!e.fainted&&ua(a,e,"spe",1,"SPEED")',
  },
  {
    find: 'm.r+=5.2,m.a=Math.min(1,m.a+.25);',
    replace: 'm.r+=5.2,m.r>Math.min(mPa,p+60*l)||(m.a=Math.min(1,m.a+.25));',
  },
  {
    find: 's.hidden&&(s.rkSmacked||s.rkDragOut!=null)&&(',
    replace: 's.hidden&&(s.coalTar=!1),s.hidden&&(s.rkSmacked||s.rkDragOut!=null)&&(',
  },
  {
    find: 'Math.sin(v.age*.3+v.sd)*.3,$U5,w)',
    replace: 'Math.sin(v.age*.3+v.sd)*.3,EH0,w)',
  },
  {
    find: 'Math.sin(v.age*.25+v.sd)*.35,a0($U5),w',
    replace: 'Math.sin(v.age*.25+v.sd)*.35,a0(EH0),w',
  },
  { find: 'let y=30*s0(2,d),p=(3.4+.9*d)', replace: 'let y=a.rk?[30,50,70,90,120][d]:30*s0(2,d),p=(3.4+.9*d)' },
  { find: 'powerFor:()=>90,*run(a,e,s){let t=a.vrng,n=f71(e)', replace: 'powerFor:a=>a?.b?.rk?65:90,*run(a,e,s){let t=a.vrng,n=f71(e)' },
  { find: 'let c=a.demo||a.rng.chance(.9);H0(e,"Hop",2)', replace: 'let c=a.rk||a.demo||a.rng.chance(.9);H0(e,"Hop",2)' },
  { find: 'let c=a.demo||a.rng.chance(.9);if(a.sfx(D$5', replace: 'let c=a.rk||a.demo||a.rng.chance(.9);if(a.sfx(D$5' },
  { find: 'let y=a.demo||a.rng.chance(.95);H0(e,"Shoot",0)', replace: 'let y=a.rk||a.demo||a.rng.chance(.95);H0(e,"Shoot",0)' },
  {
    find: 'if(!(a.demo||a.rng.chance(.85))){a.sfx("tmvb24_db_drift"',
    replace: 'if(!(a.rk||a.demo||a.rng.chance(.85))){a.sfx("tmvb24_db_drift"',
  },
  { find: 'E=aE(a,.85);', replace: 'E=a.rk||aE(a,.85);' },
  { find: 'let p=aE(a,.9);a.sfx("tmvb3c_zh_lurch"', replace: 'let p=a.rk||aE(a,.9);a.sfx("tmvb3c_zh_lurch"' },
  { find: 'let g=aE(a,.8);a.sfx("tmvb3c_se_erupt"', replace: 'let g=a.rk||aE(a,.8);a.sfx("tmvb3c_se_erupt"' },
  { find: 'function nm1(a,e,s,t,n,l=vT,o=0){', replace: 'function nm1(a,e,s,l,t,n,o=0){' },
];
