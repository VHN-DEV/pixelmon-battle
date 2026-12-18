// The moves the site drew for one species each in place of one it borrowed (ids like gengarW1:Shadow Ball; patch
// 19-orb-at-mouth, see edits.js). No other species uses them, so they were not in patches 18 and 19: the orbs that sat on or
// over the head gather in front of the mouth, and those that popped in grow steadily from a dot to the same size.
// Orbs at a body part drawn for them stay: Slowbro's Shellder (Scald), Alolan Ninetales's tails (Blizzard), Eelektross's claws.
module.exports = [
  {
    // Shadow Ball (Gengar): the skull-faced ball grew over the head. It gathers in front of the mouth (its hands are on its round
    // body, a ball before them hid its face), the arms of shadow running to it.
    find: 'pt:()=>yK5(e),',
    replace: 'pt:()=>pbLmOrbAtMouth(e,e.ang,o.r,!1),',
  },
  {
    // The gathering sparkle is drawn behind the ball, not over its face.
    find: 'coreScale:.4,push:1.4,sfx:"tmvepic_riser_s",rim:_91});for(let p=0;p<28;p++){h.step(',
    replace:
      'coreScale:.4,push:1.4,sfx:"tmvepic_riser_s",rim:_91}),a.visuals.push(a.visuals.splice(a.visuals.indexOf(i),1)[0]);for(let p=0;p<28;p++){h.step(',
  },
  {
    find: 'let g=yK5(e);o.x=g.x+f1(e)*9*l,o.y=g.y-6*l,',
    replace: 'let g=pbLmOrbAtMouth(e,e.ang,o.r,!1);o.x=g.x,o.y=g.y,',
  },
  {
    find: 'o.r=T(o.r,8.5*l,p<8?.06:.14)',
    replace: 'o.r=(1+7.5*(p+1)/28)*l',
  },
  {
    // Thunderbolt (Magnezone): the ball grew on the antenna over its body, and the bolt left from there. Both are in front of it,
    // the arcs from the magnets and the antenna's sparks running to the ball.
    find: 'M=p.ant;if(o.ch>.02&&o.live)',
    replace: 'M=pbLmOrbAtMouth(e,e.ang,4.8*l,!1);if(o.ch>.02&&o.live)',
  },
  {
    find: 'c5(d,M.x,M.y-v*.6,v,a0(Em),1,y,k,{seams:4,spin:.2}),B(d,M.x,M.y-v,(8+12*k)*l',
    replace: 'c5(d,M.x,M.y,v,a0(Em),1,y,k,{seams:4,spin:.2}),B(d,M.x,M.y,(8+12*k)*l',
  },
  {
    find: 'd=()=>{let g=NE(e).ant;return{x:g.x,y:g.y-4*l}}',
    replace: 'd=()=>pbLmOrbAtMouth(e,e.ang,4.8*l,!1)',
  },
  {
    find: 'if(g%4===1){let x=NE(e).ant;',
    replace: 'if(g%4===1){let x=d();',
  },
  {
    // Its release burst pointed up, off the antenna.
    find: 'i1(a,e,{ang:-Math.PI/2,at:d()',
    replace: 'i1(a,e,{ang:o.phi,at:d()',
  },
  {
    find: 'o.ch=u0((g+1)/30)',
    replace: 'o.ch=(g+1)/36',
  },
  {
    // Flash Cannon (Magnezone): the lens between its magnets.
    find: 'o.lens=u0((d+1)/30)',
    replace: 'o.lens=(d+1)/32',
  },
  {
    // Tri Attack (Magnezone): the fire, the ice and the spark at the triangle's corners popped in at half size one after another,
    // each whole in ten ticks. They start one after another and are whole together when the triangle begins to spin.
    find: 'o.lit[v]=L1((k-v*4)/10)',
    replace: 'o.lit[v]=L1((k+1-v*4)/(30-v*4))',
  },
  {
    find: 'WV5(f,p,d[p].x,d[p].y,o.lit[p]*o.a,u,l,5+p)',
    replace: 'WV5(f,p,d[p].x,d[p].y,o.lit[p]*o.a,u,l*(.3+.7*o.lit[p]),5+p)',
  },
  {
    // The triangle jumped from 11 to 15 as it began to spin; it grows evenly to the same 19, and keeps clear of the eye.
    find: 'o.rho=(15+4*u0(k/24))*l',
    replace: 'o.rho=(11+8*(k+1)/24)*l',
  },
  {
    find: 'u=21*l;return{x:f.eye.x+',
    replace: 'u=o.rho+10*l;return{x:f.eye.x+',
  },
  {
    // Power Gem (Espeon): the star covered the head. The gem on the forehead still glows; the stones are drawn in to the star in
    // front of the mouth, and the beam leaves from it.
    find: 'pt:()=>ed0(e),C:aw,s:l,dim:.26,squash:1,n:14,R0:50,',
    replace: 'pt:()=>pbLmOrbAtMouth(e,e.ang,5*l,!1),C:aw,s:l,dim:.26,squash:1,n:14,R0:50,',
  },
  {
    find: 'y.restore());for(let x of o.facets){if(x.u>=1)continue;let m=T(x.x,g.x',
    replace: 'y.restore()),g=pbLmOrbAtMouth(e,e.ang,5*l,!1);for(let x of o.facets){if(x.u>=1)continue;let m=T(x.x,g.x',
  },
  {
    find: '(4.5+2*o.pr)*Math.max(1,l)',
    replace: '(1+5.5*o.pr)*Math.max(1,l)',
  },
  {
    find: 'o.pr=u0(Math.max(0,k-10)/10)',
    replace: 'o.pr=(k+1)/24',
  },
  {
    find: 'let v=ed0(e),w=t.range(0,q),S=t.range(14,22)*l',
    replace: 'let v=pbLmOrbAtMouth(e,e.ang,5*l,!1),w=t.range(0,q),S=t.range(14,22)*l',
  },
  {
    find: 'let k=ed0(e);d.end()',
    replace: 'let k=pbLmOrbAtMouth(e,e.ang,5*l,!1);d.end()',
  },
  {
    find: 'let v=ed0(e),w=Math.atan2(Math.sin(u.ang)*.7',
    replace: 'let v=pbLmOrbAtMouth(e,e.ang,2*l,!1),w=Math.atan2(Math.sin(u.ang)*.7',
  },
  {
    // Freeze-Dry (Alolan Ninetales): the star sat on the face; it gathers in front of the mouth the breath leaves from.
    find: 'pt:()=>D91(e),C:$Z',
    replace: 'pt:()=>pbLmOrbAtMouth(e,e.ang,4*l,!1),C:$Z',
  },
  {
    find: 'r.mouth=Math.min(1,y/14)',
    replace: 'r.mouth=(y+1)/26',
  },
  {
    // Overheat (Manectric): the same.
    find: 'pt:()=>VL0(e),C:vP,s:o,dim:.34',
    replace: 'pt:()=>pbLmOrbAtMouth(e,e.ang,3*o,!1),C:vP,s:o,dim:.34',
  },
];
