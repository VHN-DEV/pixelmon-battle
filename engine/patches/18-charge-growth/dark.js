// Dark moves' gathering orbs (patch 18-charge-growth, see edits.js): Dark Pulse.
module.exports = [
  {
    // Dark Pulse (Blastoise, blastoiseB:Dark Pulse): the dark orbs at its cannons eased out over the 30-tick charge and stood near
    // full size by the first third; they now grow evenly from a dot to the same size.
    find: 'i.k=r1(M),e.face(m0(e.ang,j(e.x,e.y,s.x,s.y),.1));for(let k of bn0(e))',
    replace: 'i.k=(m+1)/30,e.face(m0(e.ang,j(e.x,e.y,s.x,s.y),.1));for(let k of bn0(e))',
  },
];
