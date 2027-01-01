// Edits of engine patch 135-regi-looks (what and why: prelude.js). Each find must occur exactly once in the engine as it stands when the
// edit is applied (engine/build.js).
module.exports = [
  // $Ga, the ranked species builder, where patch 54 gives a species its own looks
  { find: 'd.moves=pbWithOwnLooks(d.dex,d.moves,{', replace: 'd.moves=pbWithOwnLooks(d.dex,pbWithRegiLooks(d.dex,d.moves,bT),{' },
  // Regidrago's Draco Meteor: u counts the small meteors that struck, .12 of the power each
  {
    find: '{frac:g?.55:.12,kb:g?4.5:1.2,kbAng:j(p.sx,p.sy,s.x,s.y)',
    replace: '{frac:g?1-.12*u:.12,kb:g?4.5:1.2,kbAng:j(p.sx,p.sy,s.x,s.y)',
  },
  // Earthquake of Regigigas, Regirock and Registeel: the wave weakens on its way as everybody's does; at the far end, where theirs has a third
  // of its power left, it had two thirds and more than half (Registeel's is three waves, and the last dies away before that)
  { find: 'let m=Y(1-(x-40)/320,.7,1);', replace: 'let m=Y(1-(x-10)/190,.35,1);' },
  { find: 'let M=Y(1-(m-30)/230,.55,1);', replace: 'let M=Y(1-(m-30)/230,.35,1);' },
  { find: 'let m=Y(1-(x-30)/230,.55,1);', replace: 'let m=Y(1-(x-30)/230,.42,1);' },
];
