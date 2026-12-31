// Engine patch 67-even-power: moves of the ranked pools that did not deal the damage their power says.
//
// - Freeze-Dry counts four times on a Water type (super effective, instead of resisted). The ranked battle sees to that in b.hit, for
//   every Freeze-Dry; three kinds of it (Glalie's, Lapras's and Alolan Ninetales's) did so themselves as well, and hit 16 times as hard.
//   Glalie's powerFor stays: it is only what the computer weighs the move by, and that counts it once.
// - Rollout: Golem's kind has a gentler climb in ranked battles, 30 to 120. Graveler's (Geodude and Nosepass have it too) still climbed
//   to 480.
// - A move whose blows add up to less than its whole power has that sum in the engine's table of rkPerUse, which b.hit divides by. These
//   five kinds were missing from it: Overheat (three), Drill Run and Extrasensory.
// - Breloom's Focus Punch, the one most Pokémon have, struck with 72 % of its power, the other kinds with all of it.
// - Flash Cannon of Magnezone, Vanilluxe and Hydreigon strikes five times, a fifth each, at set moments; the first came before the beam
//   had reached a foe far away, and was lost. The five now count from when the beam is on the foe, every 6 ticks, and every 5 on one so
//   far away that the beam, 32 ticks long, would end before the fifth (Magnezone's does not reach that far).
//
// A move misses by dice as often whoever uses it, as often as it does for most of the Pokémon that have it:
// - Focus Blast and fourteen more never do (PB_SURE_THROWS, prelude.js): some Pokémon threw them wide of a foe that stood still.
// - Thunder misses 30 % of the time, never in rain. Aurorus's (Regirock has it too) had no such throw: when it fails now, the spot marked
//   on the ground, where the lightning will come down, is beside the target. Galvantula's never misses: it has Compound Eyes in the games.
// - Thunder Wave and Charge Beam miss 10 % of the time, Cross Chop 20 %; Magearna's Charge Beam, Barbaracle's Cross Chop and five kinds of
//   Thunder Wave never did.
//
// Attacks that went past a foe that stood still, whatever the dice said:
// - Air Slash (Crobat's, which 183 Pokémon have, and Iron Jugulis's) goes one of three ways; the two blades that swing out and close in
//   again met some 285 px away, further than it reaches. They meet at the foe now.
// - Shadow Ball of Alakazam swings out too, and then circled a foe nearer than its curve is wide; it turns the tighter the longer it flies.
// - Dark Pulse of Iron Jugulis is three waves that ended 70 and 110 px away, of a range of 180: they run as fast as it takes to get there.
// - Bug Buzz of Pheromosa, which 83 Pokémon have, is six waves, of a range of 170: none got further than 150 px, and the last, the
//   strongest, not past 70. All get to the foe now.
// - Expanding Force, as 109 Pokémon have it, is a ring that ended 110 px away in ranked battles, of a range of 220; it opens to the foe.
// - Dark Pulse, Air Slash and Lava Plume strike two to six times. The first blows pushed even a foe that stood still, some 12 px each, so
//   that the rest fell short: of the five rings that 258 Pokémon send out with Dark Pulse, two reached a foe 120 px away and one a foe
//   at 180. The whole push comes with the last blow now (pbPushesLast, prelude.js), and what was too slow for it, ended too early or flew
//   past a small foe gets there: all their kinds do the same damage from near and far.
// - Earthquake of Steelix had a range of 300 px, further than its wave runs; now 240.
// - Earthquake of Iron Thorns said MISS to a foe its wave had yet to reach.
module.exports = [
  { find: '{...M,power:nNa}:M,iNa(M,k))', replace: '{...M,power:nNa}:M,pbPushesLast(x,m,M,iNa(M,k)))' },
  { find: '{...f,power:nNa}:f,iNa(f,u))', replace: '{...f,power:nNa}:f,pbPushesLast(i,h,f,iNa(f,u)))' },
  { find: 'p={...n,power:n.power*tr1(s)}', replace: 'p={...n,power:n.power*(a.rk?1:tr1(s))}' },
  { find: '{frac:m,kb:1.2,kbAng:J(e,s),hitstop:r?20:18,fx:"ice"', replace: '{frac:a.rk?1:m,kb:1.2,kbAng:J(e,s),hitstop:r?20:18,fx:"ice"' },
  { find: '{frac:x,kb:1.6,kbAng:J(e,s),fx:"ice",heavy:o', replace: '{frac:a.rk?1:x,kb:1.6,kbAng:J(e,s),fx:"ice",heavy:o' },
  { find: 'let m=30*s0(2,x),M=(3.2+.8*x)', replace: 'let m=a.rk?[30,50,70,90,120][x]:30*s0(2,x),M=(3.2+.8*x)' },
  {
    find: 'powerFor:()=>90,*run(a,e,s){let t=a.vrng,n=Ep1(e)',
    replace: 'powerFor:a=>a?.b?.rk?65:90,*run(a,e,s){let t=a.vrng,n=Ep1(e)',
  },
  { find: '{frac:.72,kb:6.5,kbAng:z,launch:3.2', replace: '{frac:1,kb:6.5,kbAng:z,launch:3.2' },
  {
    find: 'f%6===3&&l5(r,s)){let y=f+6>=32;',
    replace: 'f>=(l.next??3)&&l5(r,s)){l.next=f+6;let y=f+6>=32;',
  },
  {
    find: 'd%6===3&&l5(i,s)&&a.hit(e,s,this,{frac:.2,kb:.9,kbAng:i.ang,hitstop:2,shake:.25,fx:"spark"',
    replace:
      'd>=(h.next??3)&&l5(i,s)&&(h.next=d+(h.gap||=d<8?6:5))&&a.hit(e,s,this,{frac:.2,kb:.9,kbAng:i.ang,hitstop:2,shake:.25,fx:"spark"',
  },
  {
    find: 'c%6===3&&l5(i,s)){let g=c+6>=32;',
    replace: 'c>=(o.next??3)&&l5(i,s)){o.next=c+(o.gap||=c<8?6:5);let g=o.next>=32;',
  },
  {
    find: 'lucarioG:{"Flash Cannon":.32,"Extreme Speed":1.1}};',
    replace:
      'lucarioG:{"Flash Cannon":.32,"Extreme Speed":1.1},' +
      'charizardM8:{Overheat:.55},torkoal:{Overheat:.665},ironMoth:{Overheat:.685},skarmoryM8ST:{"Drill Run":.32},raikou:{Extrasensory:.34}};',
  },
  // (e: the move, s: its user, t: the target; l: the throws that are settled, by their chance)
  {
    find: 'let l=e.rkNgRolls||PTt[e.name];if(!l||!t||t===s||!(Ko(s)==="No Guard"||Ko(t)==="No Guard"||wHt$n202(a,s,t)))return null;',
    replace:
      'let l=PB_SURE_THROWS[e.name];if(t&&(Ko(s)==="No Guard"||Ko(t)==="No Guard"||wHt$n202(a,s,t)))l={...l,...PTt[e.name],...e.rkNgRolls};' +
      'if(!l||!t||t===s)return null;',
  },
  // (h: the marked spot, s: the target; it is struck within 1.35 radii and a little)
  {
    find: 'm===c&&(h.locked=!0,h.x=s.x,h.y=s.y,',
    replace: 'm===c&&(h.locked=!0,h.x=s.x,h.y=s.y,a.weather?.kind==="rain"||a.rng.chance(.7)||(h.x+=a.rng.sign()*(1.4*s.radius+20)),',
  },
  // Thunder Wave of Magneton, Porygon2 ... each says that it failed, or that it missed, as it does when the foe cannot be paralysed
  { find: 'let g=a.applyStatus?a.applyStatus(a,s,"par"):!1,x=O(s);g?', replace: 'let g=a.rng.chance(.9)&&a.applyStatus(a,s,"par"),x=O(s);g?' },
  { find: 'let p=a.applyStatus?a.applyStatus(a,s,"par"):!1,g=O(s);p?', replace: 'let p=a.rng.chance(.9)&&a.applyStatus(a,s,"par"),g=O(s);p?' },
  { find: 'let c=a.applyStatus?a.applyStatus(a,s,"par"):!1,d=O(s);c?', replace: 'let c=a.rng.chance(.9)&&a.applyStatus(a,s,"par"),d=O(s);c?' },
  { find: 'let k=a.applyStatus?a.applyStatus(a,s,"par"):!1,v=O(s);k?', replace: 'let k=a.rng.chance(.9)&&a.applyStatus(a,s,"par"),v=O(s);k?' },
  { find: 'if(!g&&!!a.applyStatus?.(a,s,"par")){a.sfx("nm3tink_paralyze"', replace: 'if(!g&&a.rng.chance(.9)&&a.applyStatus(a,s,"par")){a.sfx("nm3tink_paralyze"' },
  { find: '!y&&!!a.applyStatus?.(a,s,"par")?(a.sfx("nm4pory_tw_lock"', replace: '!y&&a.rng.chance(.9)&&a.applyStatus(a,s,"par")?(a.sfx("nm4pory_tw_lock"' },
  { find: 'if(f=l1(a,e,s,t,{frac:1,highCrit:!0,kb:2.6,kbAng:e.ang,fx:"fighting",heavy:!0,C:mE', replace: 'if(f=a.rng.chance(.8)&&l1(a,e,s,t,{frac:1,highCrit:!0,kb:2.6,kbAng:e.ang,fx:"fighting",heavy:!0,C:mE' },
  // (r.wide: the bolt of Charge Beam goes to r.tp, a spot beside the foe)
  { find: 'let g=F(s)?O(s):r.tp,x=Math.floor(c/2),m=t5(o+x*13)', replace: 'let g=F(s)&&!r.wide?O(s):r.tp,x=Math.floor(c/2),m=t5(o+x*13)' },
  {
    find: 'a.sfx("nl56c_mg_cb_fire",1,e.x,1),',
    replace:
      'a.rng.chance(.9)||(r.wide=a.rng.sign()*(Math.max(s.radius,.6*s.bodyH)+14),r.tp={x:s.x-Math.sin(u)*r.wide,y:O(s).y+Math.cos(u)*r.wide}),a.sfx("nl56c_mg_cb_fire",1,e.x,1),',
  },
  { find: 'if(f=l1(a,e,s,t,{frac:1,kb:1,kbAng:u,fx:"spark",C:E40', replace: 'if(f=!r.wide&&l1(a,e,s,t,{frac:1,kb:1,kbAng:u,fx:"spark",C:E40' },
  // (a blade's turn per step; as written it brings the two together after 285 px, and after 280)
  { find: 'ang:u,curve:r.curve[i],sz:r.sz', replace: 'ang:u,curve:r.curve[i]*285/Math.max(30,X(f.x,f.y,h.x,h.y)),sz:r.sz' },
  { find: 'curve:c.curve[y],live:!0', replace: 'curve:c.curve[y]*280/Math.max(30,X(m.x,m.y,x.x,x.y)),live:!0' },
  { find: 'y.a=m0(y.a,x,y.turn*(y.trav>20?1:.3))', replace: 'y.a=m0(y.a,x,y.turn*(y.trav>20?1+y.trav/80:.3))' },
  // (far: how many times as fast a wave runs; w: the big one of the three)
  {
    find: 'big:w,frac:m}),GM(a,P.mx,P.my',
    replace: 'big:w,frac:m,far:Math.max(1,Math.hypot(s.x-P.mx,(s.y-8-e.y)/.58)/(w?95:65))}),GM(a,P.mx,P.my',
  },
  { find: 'x.r+=x.big?3.4:3;', replace: 'x.r+=(x.big?3.4:3)*x.far;' },
  // (v: how fast a wave runs; the last, sent at tick 30, has 18 ticks to get there)
  { find: 'for(let p=0;p<40;p++){let g=F(s)?J(e,s):e.ang,x=jh1(e)', replace: 'for(let p=0;p<48;p++){let g=F(s)?J(e,s):e.ang,x=jh1(e)' },
  { find: 'r:6*n,v:5.5,ang:g,span:.62', replace: 'r:6*n,v:Math.max(5.5,F(s)?X(x.x,x.y,s.x,s.y)/18:0),ang:g,span:.62' },
  // (Dark Pulse, Air Slash and Lava Plume: every ring, blade and fireball gets there)
  // (Spiritomb: a ring runs as fast as it takes to be there in 32 ticks; the last sets out at tick 44)
  {
    find: 'l.rings.push({x:u.x,y:u.y,r:8,t:0,n:40,ph:t.range(0,6)}),a.sfx("ghost",.6,e.x,.6+h*.06),a.shakeAdd(.2),e.sx=1.15',
    replace:
      'l.rings.push({x:u.x,y:u.y,r:8,v:Math.min(13,Math.max(4.2,Math.hypot(s.x-u.x,(s.y-8-u.y)/.62)/32)),t:0,n:50,ph:t.range(0,6)}),a.sfx("ghost",.6,e.x,.6+h*.06),a.shakeAdd(.2),e.sx=1.15',
  },
  {
    find: 'for(let f=0;f<64;f++){if(a.dimT=Math.max(a.dimT||0,.5),f%11===0&&f<50)',
    replace: 'for(let f=0;f<64||f<82&&l.rings.some(u=>!u.hit&&u.t<36);f++){if(a.dimT=Math.max(a.dimT||0,.5),f%11===0&&f<50)',
  },
  {
    find: 'if(u.t++,u.r+=4.2,!u.hit&&!s.hidden&&Math.abs(Math.hypot(s.x-u.x,(s.y-8-u.y)/.62)-u.r)<9)',
    replace: 'if(u.t++,u.r+=u.v,!u.hit&&!s.hidden&&Math.abs(Math.hypot(s.x-u.x,(s.y-8-u.y)/.62)-u.r)<9)',
  },
  {
    find: '{frac:.22,kb:2,kbAng:j(u.x,u.y,s.x,s.y),hitstop:5,shake:.45,fx:"ghost",stream:!0,flinch:.04}',
    replace: '{frac:.2,kb:2,kbAng:j(u.x,u.y,s.x,s.y),hitstop:5,shake:.45,fx:"ghost",stream:!0,flinch:.04}',
  },
  // (the red Spiritomb; Hisuian Crobat)
  {
    find: 'seed:t.range(0,9),hit:!1,v:4.2,last:c===2',
    replace: 'seed:t.range(0,9),hit:!1,v:Math.max(4.2,X(p.x,p.y,O(s).x,O(s).y)/36),last:c===2',
  },
  { find: 'y.r>230&&(y.done=!0)}if(c>22&&r.every(', replace: 'y.r>290&&(y.done=!0)}if(c>22&&r.every(' },
  // (Blastoise: a wave out of each of its two cannons, each now half a blow, and aimed at where the foe is, in the air too)
  {
    find: 'f.list.push({x:w.x,y:w.y,x0:w.x,y0:w.y,h:e.y-w.y,d:0,r:6,max:210,i:p,hit:!1,dead:!1,main:v===0})',
    replace:
      'f.list.push({x:w.x,y:w.y,x0:w.x,y0:w.y,u:Math.atan2((O(s).y-w.y)/.9,O(s).x-w.x),of:o?1:M.length,d:0,r:6,max:290,i:p,hit:!1,dead:!1,main:v===0})',
  },
  { find: 'C2e(m,k.x,k.y,k.r,u,M,Math.min(1,(1-v)*2.2),k.i*3.7)', replace: 'C2e(m,k.x,k.y,k.r,k.u,M,Math.min(1,(1-v)*2.2),k.i*3.7)' },
  {
    find: 'M.x=M.x0+Math.cos(u)*M.d,M.y=M.y0+Math.sin(u)*M.d*.9+Math.min(M.h*.5,M.d*.08),M.d>M.max',
    replace: 'M.x=M.x0+Math.cos(M.u)*M.d,M.y=M.y0+Math.sin(M.u)*M.d*.9,M.d>M.max',
  },
  { find: '{frac:1/x,kb:w?3.4:1.8,kbAng:u,hitstop:w?10:5', replace: '{frac:1/x/M.of,kb:w?3.4:1.8,kbAng:M.u,hitstop:w?10:5' },
  // (Pay Day in ranked battles: eight coins at once in a fan that opened as far as they flew: a quarter of them struck 175 px away)
  { find: 'y=a.rk?8:16,p=.45,', replace: 'y=a.rk?8:16,p=a.rk?Math.min(.45,s.radius/Math.max(12,X(e.x,e.y,s.x,s.y))):.45,' },
  // (Crobat: the two that swing out go a longer way than the foe is far; Butterfree and Iron Jugulis: the blades fly as far as the move
  // reaches. It waits for them)
  { find: 'c.travelled>200&&(c.done=!0', replace: 'c.travelled>260&&(c.done=!0' },
  {
    find: 'a.threat(e,s,"proj",c),a.visual({layer:"top",update:()=>{if(c.done)return!0;c.hist.unshift({x:c.x,y:c.y,ang:c.ang}),c.hist.length=Math.min(c.hist.length,6),c.ang+=c.curve;',
    replace:
      'r.last=c,a.threat(e,s,"proj",c),a.visual({layer:"top",update:()=>{if(c.done)return!0;c.hist.unshift({x:c.x,y:c.y,ang:c.ang}),c.hist.length=Math.min(c.hist.length,6),c.ang+=c.curve;',
  },
  {
    find: 'yield*K(12),e.hoverTarget=null,yield*K(8),l||a.miss(s,this)}};function Me1(',
    replace: 'yield*K(12),e.hoverTarget=null,yield*K(8);for(let i=0;i<20&&!r.last.done;i++)yield;l||a.miss(s,this)}};function Me1(',
  },
  {
    find: 'last:u,hit:!1}),a.threat(e,s,"proj",r[r.length-1]),a.sfx("yl49e_slash"',
    replace: 'last:u,hit:!1}),u||(r[f].curve*=112/Math.max(30,X(d.x,d.y,y.x,y.y))),a.threat(e,s,"proj",r[r.length-1]),a.sfx("yl49e_slash"',
  },
  { find: 'if(i.trav>200||i.x<-10||i.x>a.W+10', replace: 'if(i.trav>290||i.x<-10||i.x>a.W+10' },
  { find: '(k.hit=!0,k.live=!1,k.onHit(),!0):k.travelled>230||', replace: '(k.hit=!0,k.live=!1,k.onHit(),!0):k.travelled>290||' },
  {
    find: 'a.threat(e,s,"proj",k);let v=(22+10*c.sz)*l*c.sz',
    replace: 'a.threat(e,s,"proj",k),(i.blades??=[]).push(k);let v=(22+10*c.sz)*l*c.sz',
  },
  {
    find: 'for(let y=0;y<16;y++)i.draw=Math.max(0,i.draw-.08),i.beat=T(i.beat,1,.15),yield;d||a.miss(s,r)',
    replace:
      'for(let y=0;y<16||y<50&&i.blades.some(p=>p.live);y++)i.draw=Math.max(0,i.draw-.08),i.beat=T(i.beat,1,.15),yield;d||a.miss(s,r)',
  },
  // (Unfezant: six blades, the outer ones of each three swing out, and all meet at the foe)
  {
    find: 'for(let c=-1;c<=1;c++)l.push({x:f.x+Math.cos(u+Math.PI/2)*c*6,y:f.y+e.z+Math.sin(u+Math.PI/2)*c*4,z:e.z,ang:u+c*.2,r:14+(c===0?3:0),alive:!0,d:0});',
    replace:
      'for(let c=-1;c<=1;c++){let d=Math.max(30,X(f.x,f.y,O(s).x,O(s).y)),y={x:f.x+Math.cos(u+Math.PI/2)*c*6,y:f.y+e.z+Math.sin(u+Math.PI/2)*c*4};l.push({...y,z:e.z,ang:j(y.x,y.y,O(s).x,O(s).y+Math.max(2,e.z-d*.25/5.4))+c*.2,turn:-c*.4*5.4/d,r:14+(c===0?3:0),alive:!0,d:0})}',
  },
  {
    find: 'h.x+=Math.cos(h.ang)*5.4,h.y+=Math.sin(h.ang)*5.4,h.d+=5.4,h.z=Math.max(2,h.z-.25)',
    replace: 'h.ang+=h.turn,h.x+=Math.cos(h.ang)*5.4,h.y+=Math.sin(h.ang)*5.4,h.d+=5.4,h.z=Math.max(2,h.z-.25)',
  },
  {
    find: '{frac:.2,kb:1.2,kbAng:h.ang,hitstop:4,shake:.2,fx:"wind",flinch:.1,burst:!1,impact:r===4?void 0:!1',
    replace: '{frac:1/6,kb:1.2,kbAng:h.ang,hitstop:4,shake:.2,fx:"wind",flinch:.1,burst:!1,impact:r===6?void 0:!1',
  },
  // (Torkoal: the fireballs come down through the height a big flier is at, and the wave of fire stands as high)
  { find: 'u=X(o,r,s.x,s.y)-s.radius*.6<h&&s.z<26,c=u?', replace: 'u=X(o,r,s.x,s.y)-s.radius*.6<h&&s.z<90,c=u?' },
  { find: 'O_(s)&&s.z<26&&X(o,r,s.x,s.y)-s.radius*.6<=i.ringR', replace: 'O_(s)&&s.z<90&&X(o,r,s.x,s.y)-s.radius*.6<=i.ringR' },
  { find: 'O_(s)&&s.z<30&&X(S.lx,S.ly,s.x,s.y)<s.radius+13', replace: 'O_(s)&&s.z<90&&X(S.lx,S.ly,s.x,s.y)<s.radius+13' },
  {
    find: 'name:"Earthquake",type:"ground",cat:"phys",power:100,range:[0,300]',
    replace: 'name:"Earthquake",type:"ground",cat:"phys",power:100,range:[0,240]',
  },
  { find: 'Math.max(i+40,170):a.rk?Math.min(i+6,110):i+6', replace: 'Math.max(i+40,170):i+6' },
  // (until the wave, at m, M, is where the foe is; k: how far it runs)
  {
    find: 'yield*K(p?30:16);for(let P=0;P<6;P++)i.core=Math.max(0,i.core-.1)',
    replace: 'yield*K(p?Math.max(30,Math.min(k,Math.hypot(s.x-m,(s.y-M)/.55))/(5*l)):16);for(let P=0;P<6;P++)i.core=Math.max(0,i.core-.1)',
  },
];
