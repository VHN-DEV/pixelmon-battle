// Edits of engine patch 17-turbine-glow: right after a fighter's sprite is drawn (and its species' own drawOver), its turbine's
// light (pbDrawTurbineGlow, prelude.js), on its frame as drawn (io, its height `h` less any sinking), with the engine's frame
// drawer (cn) and additive glow (B). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'this.spec.drawOver&&!r&&o>.95&&this.spec.drawOver(e,this),',
    replace:
      'this.spec.drawOver&&!r&&o>.95&&this.spec.drawOver(e,this),!r&&o>.95&&pbDrawTurbineGlow(e,this,{...io(this),z:h},cn,B),',
  },
  // Fusion Bolt's lightning from the generator to the body (Oz1) and its rings round the generator (q5s), in the sprite's
  // pixels as the turbine's light (pbTbBoltVisual, pbTbBoltRings), not thin smooth lines.
  {
    find: 'k7(a,ok(o,i.x,i.y,f,u,6,5+t*3),{life:4,w:.8+.5*t,rgb:n,dark:l%6===0})',
    replace: 'pbTbBoltVisual(a,e,ok(o,i.x,i.y,f,u,6,5+t*3),n,l%6===0,B)',
  },
  {
    find: 'a.save(),a.globalCompositeOperation="lighter",a.lineWidth=1;let r=6+5*s.gk;for(let i=0;i<2;i++)a.strokeStyle=`rgba(${i?"255,255,255":t},${.55*s.gk*o.vis})`,a.beginPath(),a.ellipse(o.x,o.y,r*(1+i*.35),r*.45*(1+i*.35),0,s.spin*(i?-1:1),s.spin*(i?-1:1)+1.8),a.stroke();a.restore()',
    replace: 'pbTbBoltRings(a,e,o,s.spin,s.gk,t)',
  },
];
