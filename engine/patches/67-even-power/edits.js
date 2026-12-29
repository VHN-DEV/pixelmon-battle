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
// - Earthquake of Steelix had a range of 300 px, further than its wave runs; now 240.
// - Earthquake of Iron Thorns said MISS to a foe its wave had yet to reach.
module.exports = [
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
