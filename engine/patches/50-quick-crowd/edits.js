// Edits of engine patch 50-quick-crowd (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'for(let o of this.seats)o.empty||o.x<n.x0||o.x>n.x1||o.sy<n.y0||o.sy-30>n.y1||this.drawPerson(e,s,o,l);if(this.drawMons(e,s,l),!t){',
    replace: 'pbDrawCrowd(this,e,s,l,n);if(this.drawMons(e,s,l),!t){',
  },
  { find: 'this.tinted(t.sheet,t.tint);if(!l)return;', replace: 'pbTintedSheet(this,t);if(!l)return;' },
  { find: 'a.drawImage(e,0,(DXa[s]+t)*32,32,l,-16,', replace: 'a.drawImage(e.sheet||e,e.column*32||0,(DXa[s]+t)*32,32,l,-16,' },
];
