// Engine patch 67-even-power: moves of the ranked pools that did not deal the damage their power says.
//
// - Freeze-Dry counts four times on a Water type (super effective, instead of resisted). The ranked battle sees to that in b.hit, for
//   every Freeze-Dry; three kinds of it (Glalie's, Lapras's and Alolan Ninetales's) did so themselves as well, and hit 16 times as hard.
//   Glalie's powerFor stays: it is only what the computer weighs the move by, and that counts it once.
// - Rollout: Golem's kind has a gentler climb in ranked battles, 30 to 120. Graveler's (Geodude and Nosepass have it too) still climbed
//   to 480.
// - A move whose blows add up to less than its whole power has that sum in the engine's table of rkPerUse, which b.hit divides by. These
//   five kinds were missing from it: Overheat (three), Drill Run and Extrasensory.
module.exports = [
  { find: 'p={...n,power:n.power*tr1(s)}', replace: 'p={...n,power:n.power*(a.rk?1:tr1(s))}' },
  { find: '{frac:m,kb:1.2,kbAng:J(e,s),hitstop:r?20:18,fx:"ice"', replace: '{frac:a.rk?1:m,kb:1.2,kbAng:J(e,s),hitstop:r?20:18,fx:"ice"' },
  { find: '{frac:x,kb:1.6,kbAng:J(e,s),fx:"ice",heavy:o', replace: '{frac:a.rk?1:x,kb:1.6,kbAng:J(e,s),fx:"ice",heavy:o' },
  { find: 'let m=30*s0(2,x),M=(3.2+.8*x)', replace: 'let m=a.rk?[30,50,70,90,120][x]:30*s0(2,x),M=(3.2+.8*x)' },
  {
    find: 'powerFor:()=>90,*run(a,e,s){let t=a.vrng,n=Ep1(e)',
    replace: 'powerFor:a=>a?.b?.rk?65:90,*run(a,e,s){let t=a.vrng,n=Ep1(e)',
  },
  {
    find: 'lucarioG:{"Flash Cannon":.32,"Extreme Speed":1.1}};',
    replace:
      'lucarioG:{"Flash Cannon":.32,"Extreme Speed":1.1},' +
      'charizardM8:{Overheat:.55},torkoal:{Overheat:.665},ironMoth:{Overheat:.685},skarmoryM8ST:{"Drill Run":.32},raikou:{Extrasensory:.34}};',
  },
];
