// Water moves' gathering orbs (patch 18-charge-growth, see edits.js): Water Pulse, Hydro Pump and Hydro Cannon.
module.exports = [
  {
    // Water Pulse (Blastoise, blastoiseB:Water Pulse): the ball was full at once and stayed so through the 26-tick charge; it now
    // grows evenly from a dot to the same size.
    find: 'f.r=Qa(Math.min(1,g*1.2))*h',
    replace: 'f.r=(p+1)/26*h',
  },
  {
    // Water Pulse (Armaldo, armaldo:Water Pulse): the ball was full on tick 30 of the 42-tick charge; now on its last.
    find: 'o.r=13*Math.min(1,h/30)+Math.sin(h*.6)*.8',
    replace: 'o.r=13*(h+1)/42+Math.sin(h*.6)*.8',
  },
  {
    // Hydro Pump (Squirtle, squirtle:Hydro Pump): the water at its mouth was full 60% into the charge; now on its last tick.
    find: 'i.charge=u0((m+1)/(f*.6))',
    replace: 'i.charge=M',
  },
  {
    // Hydro Pump (Pelipper, pelipperNM:Hydro Pump): its pouch began to fill on tick 4 and eased out; it now fills evenly through
    // the whole charge, to the same size.
    find: 'r.pouch=U(Y5(A,4,d))*1.55',
    replace: 'r.pouch=_*1.55',
  },
  {
    // Hydro Cannon (Swampert, swampertNM:Hydro Cannon): the whirl's arms reached full length on tick 30 of the 46-tick charge, and
    // the orb began on tick 8 and eased out; both now grow evenly through the whole charge ...
    find: 'o.k=U(Y5(A,2,30)),o.orb=U(Y5(A,8,d))',
    replace: 'o.k=_,o.orb=_',
  },
  {
    // ... the orb from a dot: radius (1 + 14 * orb) * scale, where it started at 4 (the same 15 when gathered).
    find: 'H=(4+11*o.orb)*l*(1+.07*Math.sin(_*.9))',
    replace: 'H=(1+14*o.orb)*l*(1+.07*Math.sin(_*.9))',
  },
  {
    // Hydro Pump (Politoed, politoed:Hydro Pump, and the other move on the same driver): the water ball at its mouth was full
    // by 60% of the charge, eased in and then eased out again when drawn; it now grows evenly through the whole charge.
    find: 'h.charge=u0((m+1)/(u*.6))',
    replace: 'h.charge=(m+1)/u',
  },
  {
    find: 'UF5(a,r.x,r.y,5.2*n*U(l)*o',
    replace: 'UF5(a,r.x,r.y,5.2*n*l*o',
  },
];
