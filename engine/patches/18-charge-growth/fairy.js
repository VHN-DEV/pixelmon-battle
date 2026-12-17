// Fairy moves' gathering orbs (patch 18-charge-growth, see edits.js): Moonblast.
module.exports = [
  {
    // Moonblast (Sylveon, sylveon:Moonblast): the moon orb grew from radius 1 to 10 eased out after the first 12% of the 54-tick
    // charge; it now grows evenly over the same span.
    find: 'o.r=T(1,10,r1(Y((P-.12)/.88,0,1)))',
    replace: 'o.r=T(1,10,Y((P-.12)/.88,0,1))',
  },
  {
    // Moonblast (Fezandipiti, fezandipiti:Moonblast): the moon eased out over the 30-tick charge from radius 3; it now grows
    // evenly from 1 to the same 11.
    find: 'r.moon=U((p+1)/30),r.wing',
    replace: 'r.moon=(p+1)/30,r.wing',
  },
  {
    find: 'p=(3+8*r.moon)*l;',
    replace: 'p=(1+10*r.moon)*l;',
  },
  {
    // Moonblast (Whimsicott, whimsicott:Moonblast): the same over 28 ticks, from radius 2.
    find: 'r.orb=U((g+1)/28)',
    replace: 'r.orb=(g+1)/28',
  },
  {
    find: 'Wht(c,y.x,y.y,(2+7*r.orb)*l',
    replace: 'Wht(c,y.x,y.y,(1+8*r.orb)*l',
  },
  {
    // Moonblast (Altaria, altariaLC45:Moonblast): the moon above it eased out from tick 7 of the 34-tick charge; now evenly.
    find: 'r.r=7*n*U(Math.max(0,(d-6)/26))',
    replace: 'r.r=7*n*Math.max(0,(d-6)/26)',
  },
  {
    // Moonblast (Gardevoir, gardevoir:Moonblast): the orb, and the moon over the target in its other form, were full by tick 30
    // of the 40-tick charge; both now grow evenly through all of it.
    find: 'if(l==="orb")o.x=m.x,o.y=m.y-20,o.r=7*Math.min(1,x/30);else{let M=O(s);o.x=M.x,o.y=M.y-100,o.r=16*Math.min(1,x/30)}',
    replace: 'if(l==="orb")o.x=m.x,o.y=m.y-20,o.r=7*(x+1)/40;else{let M=O(s);o.x=M.x,o.y=M.y-100,o.r=16*(x+1)/40}',
  },
];
