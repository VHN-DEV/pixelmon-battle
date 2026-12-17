// Ghost moves' gathering orbs (patch 18-charge-growth, see edits.js): Shadow Ball. Each grew eased out, so it stood near full
// size by the first third of its charge; each now grows evenly from a dot to the same full size.
module.exports = [
  {
    // Alakazam (alakazam:Shadow Ball), 32-tick charge at its spoon.
    find: 'r.r=r1(p)*7.5',
    replace: 'r.r=(y+1)/32*7.5',
  },
  {
    // Espeon (espeon:Shadow Ball), the one or three balls above its head, 34-tick charge.
    find: 'c.r=r1(f/34)*c.max',
    replace: 'c.r=(f+1)/34*c.max',
  },
  {
    // Spiritomb (spiritomb:Shadow Ball): full by tick 30 of 36, now at the last tick.
    find: 'l.r=11*s0(Math.min(1,f/30),.8)*',
    replace: 'l.r=11*(f+1)/36*',
  },
  {
    // Weezing (weezingH:Shadow Ball), 34-tick charge.
    find: 'l.r=9*at(c)',
    replace: 'l.r=9*c',
  },
  {
    // Jynx (jynx:Shadow Ball), 22-tick charge, from radius 1 where it started at 2.
    find: 'o.r=(2+6.5*U(y))*l',
    replace: 'o.r=(1+7.5*y)*l',
  },
  {
    // Porygon2 (porygon2:Shadow Ball), from 15% of its 36-tick charge.
    find: 'o.r=4.2*n*U(Math.max(0,(p-.15)/.85))',
    replace: 'o.r=4.2*n*Math.max(0,(p-.15)/.85)',
  },
  {
    // Chandelure (chandelure:Shadow Ball), from 12% of its charge.
    find: 'o.r=7.4*n*U(Math.max(0,(p-.12)/.88))',
    replace: 'o.r=7.4*n*Math.max(0,(p-.12)/.88)',
  },
  {
    // Typhlosion (typhlosionHisui:Shadow Ball), 20-tick gather.
    find: 'r.r=7*t*U(M)',
    replace: 'r.r=7*t*M',
  },
  {
    // Meowstic (meowstic:Shadow Ball), from tick 6 of its 30-tick charge.
    find: 'r.r=6*n*U(Math.max(0,(p-5)/25))',
    replace: 'r.r=6*n*Math.max(0,(p-5)/25)',
  },
  {
    // Gengar (rkGengar:Shadow Ball), 30-tick charge.
    find: 'r.r=r1(v)*8.5',
    replace: 'r.r=(k+1)/30*8.5',
  },
];
