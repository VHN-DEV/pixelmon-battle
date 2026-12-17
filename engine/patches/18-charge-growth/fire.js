// Fire moves' gathering orbs (patch 18-charge-growth, see edits.js): Overheat and Fire Blast.
module.exports = [
  // Overheat (Charizard, charizardM8:Overheat, and the engine's second copy of the same move): the white-hot core at its belly
  // (load) eased out over the 40-tick charge. The two copies' eased line is the same text, so each loop sets load = m again a
  // statement later, where the copies differ; and the core is drawn from a dot: radius (1 + 13 * load) * scale, where it started
  // at 3 (the same 14 when gathered).
  {
    find: 'stops:Nj0,shape:"px",add:!0})}if(x%3===0){let M=O(e)',
    replace: 'stops:Nj0,shape:"px",add:!0})}if(o.load=m,x%3===0){let M=O(e)',
  },
  {
    find: 'stops:k5e,shape:"px",add:!0})}if(x%3===0){let M=O(e)',
    replace: 'stops:k5e,shape:"px",add:!0})}if(o.load=m,x%3===0){let M=O(e)',
  },
  {
    find: 'O(e);if(ULe(x,M.x,M.y+4*n,e.radius*2.6,40*n,(2+5*o.haze)*n,m,o.haze),o.load>.05){let k=(3+11*o.load)*n;',
    replace: 'O(e);if(ULe(x,M.x,M.y+4*n,e.radius*2.6,40*n,(2+5*o.haze)*n,m,o.haze),o.load>.05){let k=(1+13*o.load)*n;',
  },
  {
    find: 'O(e);if(DPt(x,M.x,M.y+4*n,e.radius*2.6,40*n,(2+5*o.haze)*n,m,o.haze),o.load>.05){let k=(3+11*o.load)*n;',
    replace: 'O(e);if(DPt(x,M.x,M.y+4*n,e.radius*2.6,40*n,(2+5*o.haze)*n,m,o.haze),o.load>.05){let k=(1+13*o.load)*n;',
  },
  {
    // Fire Blast (Moltres, moltresRG:Fire Blast): the fire star began on tick 6 of the 50-tick charge and eased out; it now grows
    // evenly from a dot through the whole charge, to the same size.
    find: 'o.orb=hh(Qd(M,6,u))',
    replace: 'o.orb=Math.min(1,(M+1)/u)',
  },
  {
    // Fire Blast (Arcanine, arcanineGG48:Fire Blast): the ball at its mouth from radius 1 to 9 evenly over the 52-tick charge, where
    // it started at 1.5 and eased out.
    find: 'o.ball.r=(1.5+7.5*U(v))*l',
    replace: 'o.ball.r=(1+8*v)*l',
  },
];
