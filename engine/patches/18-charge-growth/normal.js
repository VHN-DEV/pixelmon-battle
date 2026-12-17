// Normal moves' gathering orbs (patch 18-charge-growth, see edits.js): Hyper Beam and Weather Ball.
module.exports = [
  {
    // Hyper Beam (Gyarados, gyarados and gyaradosL:Hyper Beam): the orb at its mouth eased out over the charge, full at about half
    // of it; now evenly, to the same radius 7, on its last tick.
    find: 'let z=h();f.r=r1(P)*7*i',
    replace: 'let z=h();f.r=(S+1)/c*7*i',
  },
  {
    // Hyper Beam (Hydreigon, hydreigon:Hyper Beam): the orbs at its three heads eased out and were full 62% into the charge; now
    // evenly until the charge's last tick, or, when the side heads then feed the main one (its last u ticks), until that starts ...
    find: 'I=r1(Math.min(1,A*1.6))',
    replace: 'I=Math.min(1,(z+1)/(f-u))',
  },
  {
    // ... and the main head's orb then grows on evenly, from a dot: radius 1 + 2.3 * I + 2.2 * feed, where it started at 1.5 and
    // its feed eased out (the same 5.5 when gathered).
    find: 'i.r[0]=(1.5+1.8*I+2.2*r1(_))*r',
    replace: 'i.r[0]=(1+2.3*I+2.2*_)*r',
  },
  {
    // Weather Ball (castform:Weather Ball): the ball eased out over the 30-tick charge; it now grows evenly from radius 1.
    find: 'i.k=$h((g+1)/30),e.face(o1(e,s))',
    replace: 'i.k=(g+1)/30,e.face(o1(e,s))',
  },
];
