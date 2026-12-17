// Raticate's whiskers and teeth (patch 19-orb-at-mouth, see edits.js). Raticate's moves twitch its whiskers (Rp1) and
// grow and glint its long front teeth (Ip1), drawn at its muzzle as its sprite has it. A borrower (Bidoof, Patrat,
// Yungoos, ...) has neither, and got them drawn over its head. They show on Raticate only, as beams.js already has it for
// Ice Beam, but Hyper Fang's glowing fangs, the anime's sign of the move, hang from a borrower's mouth (pbFangSpot). The
// jaws Hyper Fang and Crunch close on the target stay for every user.
module.exports = [
  {
    // Where the teeth hang from: Raticate's muzzle (Uh0) unless the caller gives a point.
    find: 'function Ip1(a,e,s,t=Ap1,n=1,l=-1,o={}){if(s<=.02||e.hidden)return;let r=Uh0(e),',
    replace: 'function Ip1(a,e,s,t=Ap1,n=1,l=-1,o={}){if(s<=.02||e.hidden)return;let r=o.at||Uh0(e),',
  },
  {
    // Hyper Fang (raticate:Hyper Fang): a borrower's fangs glow at its mouth (pbFangSpot), as in the anime.
    find: 'r=x0(a,e,(u,c)=>{Rp1(u,e,o.wh,c),Ip1(u,e,o.k,Ap1,1,o.gl)},',
    replace: 'r=x0(a,e,(u,c)=>{pbIsSpecies(e,20)?(Rp1(u,e,o.wh,c),Ip1(u,e,o.k,Ap1,1,o.gl)):Ip1(u,e,o.k,Ap1,1,o.gl,{at:pbFangSpot(e)})},',
  },
  {
    // Hyper Fang's light while its fangs grow: at them.
    find: 'let p=Uh0(e);a.addLight(p.x,p.y,10+6*y,vI0',
    replace: 'let p=pbIsSpecies(e,20)?Uh0(e):pbFangSpot(e);a.addLight(p.x,p.y,10+6*y,vI0',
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
