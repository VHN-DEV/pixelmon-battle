// The places in the engine's bundled code that patch 78-aimed-moves changes (index.js says what for). Some finds are text of the edits of
// patches 49 and 57. Names are the bundle's. Each find must occur exactly once (engine/build.js).
module.exports = [
  // The player's call for a move, one against one and with places: the way it is aimed, an angle on the floor.
  {
    find: 's.wantMove={name:n.name,f:t,since:a.tick}',
    replace: 's.wantMove={name:n.name,f:t,since:a.tick,aim:Number.isFinite(e.aim)?e.aim:null}',
  },
  {
    find: 't.wantMove={name:l.name,f:n,since:a.tick,target:',
    replace: 't.wantMove={name:l.name,f:n,since:a.tick,aim:Number.isFinite(e.aim)?e.aim:null,target:',
  },
  // Its think (WNa: a the battle, t the fighter); on Auto it stops a quick blow for it, however far the foe is (bi5).
  {
    find: 'if(t.status==="slp"&&xIt(a,t,xGa(a,t)))return;',
    replace: 'if(t.status==="slp"&&xIt(a,t,xGa(a,t))||pbUsesAimed(a,t,xGa(a,t),LE0,AI1))return;',
  },
  { find: 'if(s.action&&!s.actionIsMove&&r>=f&&r<=h){', replace: 'if(s.action&&!s.actionIsMove&&(t.aim!=null||r>=f&&r<=h)){' },
  // Whom it warns, strikes and misses: nobody, while it has caught nobody.
  { find: 'Np5(e)&&s.threat(a,a.opp,', replace: 'Np5(e)&&s.threat(a,a.pbAim??a.opp,' },
  { find: 'threat(e,s,t,n,l={}){', replace: 'threat(e,s,t,n,l={}){if(s?.pbCaught&&!(s=s.pbCaught()))return;' },
  { find: 'if(!pbW)return;[s,n]=pbW;', replace: 'if(!pbW)return;[s,n]=pbW;if(s.pbCaught&&!(s=pbStruckByAim(this,e,s,t,n)))return;' },
  {
    find: 'export{pbMegaEvolveInto as megaEvolveInto,',
    replace: 'export{pbIsShot as isShot,pbShowAim as showAim,pbCanAim as canAim,pbMegaEvolveInto as megaEvolveInto,',
  },
];
