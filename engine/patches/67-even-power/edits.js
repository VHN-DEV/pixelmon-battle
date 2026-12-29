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
// - Focus Blast never missed by dice as most Pokémon have it, but 30 % of the time as Raichu, Alakazam, Typhlosion and a dozen more do,
//   who threw it wide of their target. All throw it straight now, and one can still get out of its way: the accuracy throw is won, as it is
//   by a Pokémon with No Guard.
// - Thunder misses 30 % of the time, never in rain. Aurorus's (Regirock has it too) had no such throw: when it fails now, the spot marked
//   on the ground, where the lightning will come down, is beside the target. Galvantula's never misses: it has Compound Eyes in the games.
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
  // (e: the move)
  { find: '!(Ko(s)==="No Guard"||', replace: '!(e.name==="Focus Blast"||Ko(s)==="No Guard"||' },
  // (h: the marked spot, s: the target; it is struck within 1.35 radii and a little)
  {
    find: 'm===c&&(h.locked=!0,h.x=s.x,h.y=s.y,',
    replace: 'm===c&&(h.locked=!0,h.x=s.x,h.y=s.y,a.weather?.kind==="rain"||a.rng.chance(.7)||(h.x+=a.rng.sign()*(1.4*s.radius+20)),',
  },
];
