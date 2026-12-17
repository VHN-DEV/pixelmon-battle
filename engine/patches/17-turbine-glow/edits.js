// Edits of engine patch 17-turbine-glow: right after a fighter's sprite is drawn (and its species' own drawOver), its turbine's
// light (pbDrawTurbineGlow, prelude.js), on its frame as drawn (io, its height `h` less any sinking), with the engine's frame
// drawer (cn) and additive glow (B). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'this.spec.drawOver&&!r&&o>.95&&this.spec.drawOver(e,this),',
    replace:
      'this.spec.drawOver&&!r&&o>.95&&this.spec.drawOver(e,this),!r&&o>.95&&pbDrawTurbineGlow(e,this,{...io(this),z:h},cn,B),',
  },
  // Zekrom's electricity in its sprite's pixels as the turbine's light (pbTbPixelBolt, pbTbBoltVisual, pbTbBoltRings), not thin
  // smooth lines: Fusion Bolt's lightning from the generator to the body (Oz1) and its rings round the generator (q5s); the shell
  // of lightning round the body (Xre, given the fighter) and the streaks along the path of Fusion Bolt and Bolt Strike.
  {
    find: 'k7(a,ok(o,i.x,i.y,f,u,6,5+t*3),{life:4,w:.8+.5*t,rgb:n,dark:l%6===0})',
    replace: 'pbTbBoltVisual(a,e,ok(o,i.x,i.y,f,u,6,5+t*3),n,l%6===0)',
  },
  {
    find: 'function Xre(a,e,s,t,n,l,o){if(l<=0)return;',
    replace: 'function Xre(a,e,s,t,n,l,o,pbF){if(l<=0)return;',
  },
  {
    find: 'uQ(a,d,.75+.5*sM(i+h*3),o,l*(.65+.35*sM(i+h)),h%3===0)',
    replace: 'pbTbPixelBolt(a,pbF,d,o,l*(.65+.35*sM(i+h)),h%3===0)',
  },
  {
    find: 'uQ(a,c,.7,o,l*.8,h===0)',
    replace: 'pbTbPixelBolt(a,pbF,c,o,l*.8,h===0)',
  },
  {
    find: 'uQ(c,Ze1(o.path,y,12),2,l,o.tail,!0),uQ(c,Ze1(o.path,y+50,14),1.3,l,o.tail*.9,!1)}Xre(c,O(e),e.radius*1.3,e.bodyH*.7,d,o.shell,l)',
    replace:
      'pbTbPixelBolt(c,e,Ze1(o.path,y,12),l,o.tail,!0),pbTbPixelBolt(c,e,Ze1(o.path,y+50,14),l,o.tail*.9,!1)}Xre(c,O(e),e.radius*1.3,e.bodyH*.7,d,o.shell,l,e)',
  },
  {
    find: 'Xre(p,O(e),e.radius*1.35,e.bodyH*.75,g,o.shell,l),o.path.length>1&&o.streak>0){let x=Math.floor(g/2);uQ(p,Ze1(o.path,x,16),3,l,o.streak,!0),uQ(p,Ze1(o.path,x+40,20),1.8,l,o.streak,!1),uQ(p,Ze1(o.path,x+80,26),.9,l,o.streak*.7,!1)',
    replace:
      'Xre(p,O(e),e.radius*1.35,e.bodyH*.75,g,o.shell,l,e),o.path.length>1&&o.streak>0){let x=Math.floor(g/2);pbTbPixelBolt(p,e,Ze1(o.path,x,16),l,o.streak,!0,3),pbTbPixelBolt(p,e,Ze1(o.path,x+40,20),l,o.streak,!1),pbTbPixelBolt(p,e,Ze1(o.path,x+80,26),l,o.streak*.7,!1)',
  },
  {
    find: 'a.save(),a.globalCompositeOperation="lighter",a.lineWidth=1;let r=6+5*s.gk;for(let i=0;i<2;i++)a.strokeStyle=`rgba(${i?"255,255,255":t},${.55*s.gk*o.vis})`,a.beginPath(),a.ellipse(o.x,o.y,r*(1+i*.35),r*.45*(1+i*.35),0,s.spin*(i?-1:1),s.spin*(i?-1:1)+1.8),a.stroke();a.restore()',
    replace: 'pbTbBoltRings(a,e,o,s.spin,s.gk,t)',
  },
  // The engine's lightning (k7) in fighter `pb`'s sprite pixels when given one: every bolt of Fusion Bolt and Bolt Strike is
  // (their user `e`, directly or through no0, which hands its options on).
  {
    find: 'function k7(a,e,{life:s=10,w:t=1.2,rgb:n=[80,150,255],dark:l=!1,layer:o="top",crawl:r=0}={}){return a.visual({layer:o,life:s,draw:(i,h,f)=>{let u=1-f/s,c=u<.35?u/.35:1,d=Math.floor(f)%3===1?.55:1;uQ(i,r?ec5(e,Math.floor(h/2),r):e,t*(.55+.45*u),n,c*d,l)}})}',
    replace:
      'function k7(a,e,{life:s=10,w:t=1.2,rgb:n=[80,150,255],dark:l=!1,layer:o="top",crawl:r=0,pb:pbF=null}={}){return a.visual({layer:o,life:s,draw:(i,h,f)=>{let u=1-f/s,c=u<.35?u/.35:1,d=Math.floor(f)%3===1?.55:1,P=r?ec5(e,Math.floor(h/2),r):e;pbF?pbTbPixelBolt(i,pbF,P,n,c*d,l,t):uQ(i,P,t*(.55+.45*u),n,c*d,l)}})}',
  },
  ...[
    // Fusion Bolt's
    '{layer:"ground",life:8,w:.9,rgb:l,dark:c%10===0,crawl:3}',
    '{life:6,w:1.1,rgb:l,dark:c%4===0}',
    '{layer:"ground",life:16,w:.9,rgb:l,dark:!0,crawl:2}',
    '{life:6,w:.9,rgb:l,dark:c%6===0,branch:!1}',
    '{layer:"ground",life:14,w:1,rgb:s,dark:l%2===0,crawl:3}',
    // Bolt Strike's
    '{life:9,w:1.8,rgb:l,dark:p%16===4,crawl:3}',
    '{layer:"ground",life:12,w:.8,rgb:l,dark:v===0,crawl:2}',
    '{life:6,w:1.1,rgb:l,dark:p%14===0}',
    '{life:20,w:3.6,rgb:l,dark:!0,crawl:5}',
    '{life:18,w:2.2,rgb:l,crawl:6}',
    '{life:10,w:1,rgb:l,dark:x%2===0}',
    '{layer:"ground",life:30,w:1.1,rgb:l,dark:x%2===0,crawl:3}',
    '{life:5,w:1,rgb:l,dark:p%4===0}',
    '{layer:"ground",life:26,w:1.2,rgb:l,dark:p%2===0,crawl:3}',
    '{life:6,w:1.2,rgb:l,dark:p%4===0}',
    '{life:18,w:3.4,rgb:l,dark:!0,crawl:5}',
    '{life:14,w:2,rgb:l,crawl:6}',
    '{life:6,w:.9,rgb:l,dark:p%6===0,branch:!1}',
    // their bursts of electricity where they strike (Vre, below)
    '{rgb:l,size:1.25,floorArcs:9,linger:30}',
    '{rgb:l,size:1.6,floorArcs:12,linger:40}',
  ].map((options) => ({ find: options, replace: options.slice(0, -1) + ',pb:e}' })),
  // The burst of electricity where they strike (Vre), given `pb` too: its ring and its bolts in that fighter's sprite pixels.
  {
    find: 'function Vre(a,e,s,t,n,{rgb:l=[80,150,255],size:o=1,floorArcs:r=8,linger:i=26}={}){',
    replace: 'function Vre(a,e,s,t,n,{rgb:l=[80,150,255],size:o=1,floorArcs:r=8,linger:i=26,pb:pbF=null}={}){',
  },
  {
    find: 'u.lineJoin="miter",u.strokeStyle=`rgba(14,12,40,${.85*y})`,u.lineWidth=2.4*y+.8,u.beginPath(),u.ellipse(e,s,p+1.2,(p+1.2)*.9,0,0,Math.PI*2),u.stroke(),u.strokeStyle=`rgba(${l},${y})`,u.lineWidth=1.6*y+.5,u.beginPath(),u.ellipse(e,s,p,p*.9,0,0,Math.PI*2),u.stroke(),d<5',
    replace:
      'pbF?pbTbPixelBolt(u,pbF,pbTbEllipse(e,s,p,p*.9),l,y,!0):(u.lineJoin="miter",u.strokeStyle=`rgba(14,12,40,${.85*y})`,u.lineWidth=2.4*y+.8,u.beginPath(),u.ellipse(e,s,p+1.2,(p+1.2)*.9,0,0,Math.PI*2),u.stroke(),u.strokeStyle=`rgba(${l},${y})`,u.lineWidth=1.6*y+.5,u.beginPath(),u.ellipse(e,s,p,p*.9,0,0,Math.PI*2),u.stroke()),d<5',
  },
  ...['{life:h.int(8,13),w:1.2,rgb:l,dark:u%2===0,crawl:4,branch:u%2===0}', '{layer:"ground",life:i+h.int(0,12),w:1.1,rgb:l,dark:u%2===1,crawl:3}'].map(
    (options) => ({ find: options, replace: options.slice(0, -1) + ',pb:pbF}' }),
  ),
];
