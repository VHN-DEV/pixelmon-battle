// Edits of engine patch 101-origin-pulse (prelude.js). Each find must occur exactly once in the engine as it stands when the edit is
// applied (engine/build.js).
module.exports = [
  {
    find: 'c.strokeStyle=`rgba(60,140,255,${.5*x})`,c.lineWidth=5,c.beginPath(),c.moveTo(p.x0,p.y0),c.lineTo(m,M),c.stroke(),c.strokeStyle=`rgba(210,240,255,${x})`,c.lineWidth=1.6,c.stroke()',
    replace: 'pbOpDrawBeam(c,p,m,M,x,B)',
  },
  // the last wave breaks the ground under whom it strikes
  {
    find: '(u.add(d),a.hit(e,d,this,{frac:l==="pulse"?.75:.45',
    replace: '(u.add(d),a.decals.crater(d.x,d.y,12),a.hit(e,d,this,{frac:l==="pulse"?.75:.45',
  },
];
