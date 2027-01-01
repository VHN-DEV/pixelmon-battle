// Edits of engine patch 133-own-tally (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // a fighter is made (pbFit: patch 02-mon-size)
  { find: 'pbFit(this,s),this.x=0,', replace: 'pbFit(this,s),this.pbTally=pbNewTally(),this.x=0,' },
  // a blow lands
  { find: 'let m=this.monStats||={};if(', replace: 'pbCount(e,"dealt",x),pbCount(s,"taken",x);let m=this.monStats||={};if(' },
  // one goes down
  {
    find: 'A3e(this,e,s);let t=this.monStats||={};',
    replace: 'A3e(this,e,s),pbCount(e,"kos",1),pbCount(s,"faints",1);let t=this.monStats||={};',
  },
  // the same in a Free-for-all, which has its own way of going down: whoever the knock-out is scored for
  { find: 'let D=E.team14,W=D.mons.filter(', replace: 'pbCount(E,"faints",1);let D=E.team14,W=D.mons.filter(' },
  { find: '(w.kos[$.royale]++,', replace: '(w.kos[$.royale]++,pbCount(b,"kos",1),' },
];
