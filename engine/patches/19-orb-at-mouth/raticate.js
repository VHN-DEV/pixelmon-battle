// Raticate's whiskers and teeth (patch 19-orb-at-mouth, see edits.js). Raticate's moves twitch its whiskers (Rp1) and
// grow and glint its long front teeth (Ip1), drawn at its muzzle as its sprite has it. A borrower (Bidoof, Patrat,
// Yungoos, ...) has neither, and got them drawn over its head. They show on Raticate only, as beams.js already has it for
// Ice Beam; the jaws Hyper Fang and Crunch close on the target stay for every user.
module.exports = [
  {
    // Hyper Fang (raticate:Hyper Fang).
    find: 'r=x0(a,e,(u,c)=>{Rp1(u,e,o.wh,c),Ip1(u,e,o.k,Ap1,1,o.gl)},',
    replace: 'r=x0(a,e,(u,c)=>{pbIsSpecies(e,20)&&(Rp1(u,e,o.wh,c),Ip1(u,e,o.k,Ap1,1,o.gl))},',
  },
  {
    // Crunch (raticate:Crunch).
    find: 'if(Rp1(y,e,i.wh,p,zta),Ip1(y,e,i.k,Pta,1.15),i.eye>.03&&!bh0(e)){',
    replace: 'if(pbIsSpecies(e,20)&&(Rp1(y,e,i.wh,p,zta),Ip1(y,e,i.k,Pta,1.15)),i.eye>.03&&!bh0(e)){',
  },
  {
    // Quick Attack (raticate:Quick Attack).
    find: 'i=x0(a,e,(u,c)=>{Rp1(u,e,o.wh,c),Ip1(u,e,o.k,Ap1,.8)},',
    replace: 'i=x0(a,e,(u,c)=>{pbIsSpecies(e,20)&&(Rp1(u,e,o.wh,c),Ip1(u,e,o.k,Ap1,.8))},',
  },
];
