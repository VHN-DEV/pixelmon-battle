// Dragon moves' gathering orbs (patch 18-charge-growth, see edits.js): Draco Meteor and Dragon Pulse.
module.exports = [
  // Draco Meteor's orb, before it is shot into the sky, grew evenly but from radius 2: with its two rings round it, it looked half
  // grown at once. It now starts at 1, with the same full size.
  {
    // Salamence (salamence, salamenceL) and Dragapult (dragapultM8L): 1 to 7.
    find: 'o.x=P.x,o.y=P.y,o.r=2+5*S',
    replace: 'o.x=P.x,o.y=P.y,o.r=1+6*S',
  },
  {
    // Goodra (goodraM8D:Draco Meteor): 1 to 7.
    find: 'r.x=A.x,r.y=A.y,r.r=2+5*z',
    replace: 'r.x=A.x,r.y=A.y,r.r=1+6*z',
  },
  {
    // Garchomp (garchompM8C:Draco Meteor): 1 to 7.
    find: 'r.x=C.x,r.y=C.y,r.r=2+5*L',
    replace: 'r.x=C.x,r.y=C.y,r.r=1+6*L',
  },
  {
    // Hydreigon (hydreigonM8I:Draco Meteor): 1 to 7.
    find: 'r.y=z.y-2,r.r=2+5*P,r.k=P',
    replace: 'r.y=z.y-2,r.r=1+6*P,r.k=P',
  },
  {
    // Kingdra (kingdraM8LA:Draco Meteor): 1 to 6.5.
    find: 'r.r=(2+4.5*z)*Math.max(1,e.scale*.9)',
    replace: 'r.r=(1+5.5*z)*Math.max(1,e.scale*.9)',
  },
  {
    // Flygon (flygonNM:Draco Meteor): its orb eased in and out over the 34-tick charge; now evenly ...
    find: 'h.orb=u0(w)',
    replace: 'h.orb=w',
  },
  {
    // ... from a dot: radius (1 + 12 * orb) * scale, where it started at 3 (the same 13 when gathered).
    find: 'let S=(3+10*h.orb)*l;',
    replace: 'let S=(1+12*h.orb)*l;',
  },
  {
    // Dragon Pulse (Sceptile, sceptileM8:Dragon Pulse): the orb eased out over the 28-tick charge, then drew in a little as it
    // gathered (k); both now go evenly ...
    find: 'o.orb=U(p),o.k=u0(p)',
    replace: 'o.orb=p,o.k=p',
  },
  {
    // ... from a dot: radius (1 + 10 * orb) * scale, drawn in by 22% when gathered, where it started at 4 (the same 8.6 at the end).
    find: 'x=(4+7*o.orb)*n*(1-.22*o.k)',
    replace: 'x=(1+10*o.orb)*n*(1-.22*o.k)',
  },
  {
    // Dragon Pulse (Serperior, serperior:Dragon Pulse): the orb eased out over the 28-tick charge; now evenly ...
    find: 'o.orb=U(x),o.k=u0(x)',
    replace: 'o.orb=x,o.k=x',
  },
  {
    // ... from a dot: radius (1 + 5.5 * orb) * scale, where it started at 2 (the same 6.5 when gathered).
    find: 'd=(2+4.5*o.orb)*n;',
    replace: 'd=(1+5.5*o.orb)*n;',
  },
  {
    // Dragon Pulse (Milotic, miloticRS52:Dragon Pulse): the orb eased out over the 28-tick charge; now evenly ...
    find: 'o.orb=$h(x),o.k=TR(x)',
    replace: 'o.orb=x,o.k=x',
  },
  {
    // ... from a dot: radius (1 + 6 * orb) * scale, where it started at 2 (the same 7 when gathered).
    find: 'c=(2+5*o.orb)*n;',
    replace: 'c=(1+6*o.orb)*n;',
  },
  {
    // Draco Meteor (Archaludon, archaludon:Draco Meteor): the red orb eased out from 20% of the 36-tick charge; now evenly.
    find: 'o.orb=U(Y5(p,.2,1)),e.sx',
    replace: 'o.orb=Y5(p,.2,1),e.sx',
  },
];
