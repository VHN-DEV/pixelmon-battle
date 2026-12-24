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
];
