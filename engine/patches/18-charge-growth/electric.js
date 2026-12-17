// Electric moves' gathering orbs (patch 18-charge-growth, see edits.js).
module.exports = [
  {
    // Charge Beam (Meowstic, meowstic:Charge Beam): its ball grew with an ease-out over the 26-tick charge ...
    find: 'r.ball=U(g),o.spot=1+.5*g',
    replace: 'r.ball=g,o.spot=1+.5*g',
  },
  {
    // ... from a dot: radius (1 + 5.5 * ball) * scale, where it started at 2 (the same 6.5 when gathered).
    find: 'let g=(2+4.5*r.ball)*n*(.92+.08*Math.sin(d*.9))',
    replace: 'let g=(1+5.5*r.ball)*n*(.92+.08*Math.sin(d*.9))',
  },
  {
    // Electro Ball (Pikachu, pikachuA:Electro Ball): the ball from radius 1 to 12 evenly over the 30-tick spin, where it
    // started at 3 and eased out.
    find: 'o.r=3+9*r1(S),o.x=P.x+Math.sin(z)*6',
    replace: 'o.r=1+11*S,o.x=P.x+Math.sin(z)*6',
  },
  {
    // Zap Cannon (r_0, the cannon shared by Raichu's Zap Cannon and three more moves): the orb from a dot to its full radius over
    // the 50-tick charge, where it started at 15% and eased out.
    find: 'u.r=i*(.15+.85*U(E))',
    replace: 'u.r=i*E',
  },
  {
    // Thunderbolt (Dragapult, dragapultL:Thunderbolt): the orbs at its two horn tips filled by tick 14 of the 22-tick charge; they
    // now fill on its last tick ...
    find: 'l.k=CF((f+1)/14),e.x+=(f%2?.35:-.35)*l.k',
    replace: 'l.k=(f+1)/22,e.x+=(f%2?.35:-.35)*l.k',
  },
  {
    // ... from a dot: radius (1 + 3.5 * k) * scale, where it started at 2 (the same 4.5 when gathered).
    find: 'se(r,c.x,c.y,(2+2.5*l.k)*n,l.k,"#fff8c0")',
    replace: 'se(r,c.x,c.y,(1+3.5*l.k)*n,l.k,"#fff8c0")',
  },
  {
    // Thunderbolt (Electabuzz, electabuzz:Thunderbolt): the knot of lightning between its hands only began 30% into the 30-tick
    // charge and eased in; it now grows through the whole charge ...
    find: 'o.knot=z0(Math.max(0,(y-.3)/.7))',
    replace: 'o.knot=y',
  },
  {
    // ... from a dot: radius (1 + 4.7 * knot) * scale, where it started at 1.5 (the same 5.7 when gathered).
    find: 'let p=(1.5+4.2*o.knot)*l;',
    replace: 'let p=(1+4.7*o.knot)*l;',
  },
  {
    // Electro Ball (Plusle, plusle:Electro Ball): the ball eased out over the 24-tick charge from radius 1.5; it now grows evenly
    // from 1 to the same 7.
    find: 'o.k=$h((x+1)/24),e.face(o1(e,s))',
    replace: 'o.k=(x+1)/24,e.face(o1(e,s))',
  },
  {
    find: 'r(f,c.x,c.y-3*n,(1.5+5.5*o.k)*n,o.k,u)',
    replace: 'r(f,c.x,c.y-3*n,(1+6*o.k)*n,o.k,u)',
  },
];
