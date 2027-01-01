// Edits of engine patch 09-water-moves: Whirlpool (the engine's DCe) draws with pbWhirlTornado / pbWhirlCollar / pbWhirlBurst
// (prelude.js) where it drew with its flat whirlpool Nw5 and its closing column of water; Surf (Zg) draws its wave with pbSurfDraw. Each find must occur exactly once (engine/build.js).

// What stays of the engine's two wave drawings (BJs, TJs) between the two spots edited in them: how high the wave is along its length.
const WAVE_SHAPE =
  'd=2.5,y=n.endAt==null?1:Math.max(0,1-(e.tick-n.endAt)/150);if(o.h<=.5&&y<=0)return;let p=o.riding&&s.ride!=null?s.ride:null,g=M=>{let k=o.h*(1-Math.pow(Math.abs(M)/h,6))*(.88+.07*Math.sin(M*.019+l*.05)+.05*Math.sin(M*.045+l*.11)+.025*Math.sin(M*.11-l*.17));return p==null?k:k+(i(M,l)-k)*Math.exp(-s0((M-p)/34,2))};a.save(),';

// And up to the third spot, the list of the wave's columns: the foam on the water behind it.
const WAVE_FOAM =
  'let x=o.s-c+4,m=Math.max(n.s0,o.s-230);if(y>0&&x>m+4){a.fillStyle="#eaf7ff";for(let M=0;M<64;M++){let k=(G(M,3)-.5)*1.84*h,v=m+(G(M,7)*(x-m)+l*.5)%(x-m),w=r(k,v),S=4+8*G(M,11);a.globalAlpha=.6*y*((v-m)/(x-m))*(.4+.6*G(M,5)),a.fillRect(Math.round(w.x-S/2),Math.round(w.y),Math.round(S),1),a.fillRect(Math.round(w.x-S/4),Math.round(w.y+1),Math.round(S/2),1)}a.globalAlpha=1}if(o.h>.5){let M=o.lip,k=d+1.5,';

module.exports = [
  {
    // Whirlpool draws its tornado (pbWhirlTornado) where it drew its flat whirlpool (Nw5).
    find: "h=a.visual({layer:\"ground\",draw:(c,d)=>Nw5(c,o.cx,o.cy,27*n,o.pool,d,\"floor\",n)}),f=a.visual({layer:\"depth\",y:()=>o.cy+3,draw:(c,d)=>Nw5(c,o.cx,o.cy,27*n,o.pool,d,\"lip\",n)})",
    replace: "h=a.visual({layer:\"ground\",draw:(c,d)=>pbWhirlTornado(c,o.cx,o.cy,27*n,o.pool,d,\"floor\")}),f=a.visual({layer:\"depth\",y:()=>o.cy+3,draw:(c,d)=>pbWhirlTornado(c,o.cx,o.cy,27*n,o.pool,d,\"lip\")})",
  },
  {
    // A trapped Pokémon has the low swirl (pbWhirlCollar) round it, not the flat whirlpool.
    find: "globalThis.rkWhirlTrap?.(a,e,s,Nw5,n)",
    replace: "globalThis.rkWhirlTrap?.(a,e,s,pbWhirlCollar,n)",
  },
  {
    // At the end the tornado bursts (pbWhirlBurst) instead of the engine throwing up a column of water.
    find: "let g=o.cx,x=o.cy;a.visual({layer:\"depth\",y:()=>x+4,owner:\"arena\",life:34,draw:(m,M,k)=>{let v=k/34,w=52*n*Math.sin(Math.PI*Math.min(1,v*1.15)),S=[];if(w<2)return;for(let z=0;z<=10;z++){let A=z/10;S.push({x:g+Math.sin(A*4+M*.4)*2*n*A,y:x-A*w})}y0(m,S,z=>(9-5*z)*n*(1-.3*v),zD,.95*(1-v*.5),M,{ribs:4,speed:.4,up:-1,crestH:2});let P=S[10];for(let z=-3;z<=3;z++)i0(m,P.x,P.y,-Math.PI/2+z*.42,(7+3*Math.abs(z))*n*(1-v*.6),2*n,A0(zD),.9*(1-v),z*.3)}})",
    replace: "let g=o.cx,x=o.cy;pbWhirlBurst(a,g,x,n)",
  },
  {
    // Surf (the engine's Zg) draws its wave with pbSurfDraw, and pbFloodBehind lets its water run over the floor.
    find: "let R=a.visual({layer:\"top\",draw:(E,D)=>{if(!(S.h<=.5&&I.a<=0)){if(E.save(),E.beginPath(),E.rect(...A),E.clip(),I.a>0){let W=Math.max(I.s0,S.s-320);E.globalAlpha=.42*I.a,E.fillStyle=\"#2f7fe0\";let N=[P(-g,S.s-p+4),P(g,S.s-p+4),P(g,W),P(-g,W)];E.beginPath(),N.forEach((b,$)=>$?E.lineTo(b.x,b.y):E.moveTo(b.x,b.y)),E.closePath(),E.fill(),E.globalAlpha=.5*I.a,E.strokeStyle=\"#d8f4ff\",E.lineWidth=1;for(let b=W+D*1.5%18;b<S.s-p;b+=18){E.beginPath();let $=P(-g,b),Z=P(g,b);for(let V=-g;V<=g;V+=14){let o0=P(V,b+Math.sin(V*.08+b)*3);V===-g?E.moveTo(o0.x,o0.y):E.lineTo(o0.x,o0.y)}E.stroke()}E.globalAlpha=1}if(S.h>.5){E.save(),E.globalAlpha=Math.min(.5,S.h/d*.5);let N=P(-g,S.s),b=P(g,S.s),$=P(g,S.s+S.h*.55),Z=P(-g,S.s+S.h*.55),V=E.createLinearGradient(P(0,S.s).x,P(0,S.s).y,P(0,S.s+S.h*.55).x,P(0,S.s+S.h*.55).y);V.addColorStop(0,\"rgba(6,14,40,0.9)\"),V.addColorStop(1,\"rgba(6,14,40,0)\"),E.fillStyle=V,E.beginPath(),[N,b,$,Z].forEach((d0,p0)=>p0?E.lineTo(d0.x,d0.y):E.moveTo(d0.x,d0.y)),E.closePath(),E.fill(),E.restore();let o0=S.s-150,r0=S.h*.45;for(let d0=-g;d0<=g;d0+=2.5){let p0=r0*(1-Math.pow(Math.abs(d0)/g,6))*(.85+.15*Math.sin(d0*.07-D*.25));if(p0<1)continue;let S0=P(d0,o0),g0=Math.round(S0.x),P0=Math.round(S0.y);E.fillStyle=\"#1a5ad0\",E.fillRect(g0-1,P0-p0,2.5+1.5,p0),E.fillStyle=\"#e8f8ff\",E.fillRect(g0-1,P0-p0-2,2.5+1.5,3)}for(let d0=-g;d0<=g;d0+=2.5){let p0=_(d0,D);if(p0<1)continue;let S0=P(d0),g0=P(d0,S.s-p);E.fillStyle=\"#0f3486\",E.beginPath(),E.moveTo(g0.x,g0.y),E.lineTo(g0.x,g0.y-p0*.25),E.lineTo(S0.x,S0.y-p0),E.lineTo(S0.x+u*2.5,S0.y+c*2.5-p0),E.lineTo(g0.x+u*2.5,g0.y+c*2.5-p0*.25),E.lineTo(g0.x+u*2.5,g0.y+c*2.5),E.closePath(),E.fill()}for(let d0=-g;d0<=g;d0+=2.5){let p0=_(d0,D);if(p0<1)continue;let S0=P(d0),g0=Math.round(S0.x),P0=Math.round(S0.y),M0=E.createLinearGradient(0,P0-p0,0,P0);M0.addColorStop(0,\"#9fe6ff\"),M0.addColorStop(.12,\"#47b4ff\"),M0.addColorStop(.5,\"#1f6ee8\"),M0.addColorStop(.85,\"#1450c0\"),M0.addColorStop(1,\"#2a6ad8\"),E.fillStyle=M0,E.fillRect(g0-1,P0-p0,2.5+1.5,p0),E.fillStyle=\"rgba(8,24,80,0.55)\",E.fillRect(g0-1,P0-p0+S.lip*.9,2.5+1.5,S.lip*.7);for(let T0=0;T0<3;T0++){let E0=P0-(D*1.8+T0*p0/3+d0*.4)%p0;E.fillStyle=\"rgba(200,240,255,0.22)\",E.fillRect(g0-1,Math.round(E0),2.5+1.5,1)}}for(let d0=-g;d0<=g;d0+=2.5){let p0=_(d0,D);if(p0<1)continue;let S0=P(d0),g0=S.lip,P0=Math.round(S0.x+h*g0),M0=Math.round(S0.y+f*g0-p0);E.fillStyle=\"#cfefff\",E.fillRect(P0-1,M0-2,2.5+2,Math.max(6,g0*.8)),E.fillStyle=\"#ffffff\",E.fillRect(P0-1,M0-5,2.5+2,5);let T0=Math.sin(d0*.21+D*.35)+Math.sin(d0*.07-D*.2);if(T0>.6){E.fillStyle=\"#ffffff\";let E0=2+T0*2.5;E.beginPath(),E.arc(P0,M0-5,E0,0,Math.PI*2),E.fill()}}S.riding&&e.draw(E,a.scratch);for(let d0 of z)d0.done||(E.save(),E.translate(Math.round(d0.x),Math.round(d0.y-d0.z)),E.rotate(d0.rot),E.drawImage(d0.spr[Math.floor(D/4)%2],-4.5,-6.5),E.restore());let h0=P(0);B(E,h0.x,h0.y-S.h*.6,g*.6,[80,170,255],.3)}E.restore()}}})",
    replace:
      'let R=a.visual({layer:"top",draw:(E,D)=>pbSurfDraw(E,D,{b:a,user:e,S,I,P,hAt:_,half:g,ux:h,uy:f,fans:z})});pbFloodBehind(a,e,R,S,{ox:x,oy:m,ux:h,uy:f});',
  },
  // Ice reaches the wave (frozen-wave.js): once that is ice, the rest of the move is pbRideIce.
  { find: 'frost(e,s,t){this.decals.frost(e,s,t),', replace: 'frost(e,s,t){pbIceTouches(this,e,s),this.decals.frost(e,s,t),' },
  { find: 'hit(e,s,t,n){if(this.over||', replace: 'hit(e,s,t,n){if(n?.dry14||pbIceStrikes(this,e,s,t),this.over||' },
  {
    find: 'a.threat(e,s,"beam"),I.a=1;S.s<w;){S.s+=y;',
    replace: 'a.threat(e,s,"beam"),I.a=1,S.frost=new PbWaveFrost(a,e,s,R);S.s<w;){if(S.ice)return yield*pbRideIce(S.frost);S.s+=y;',
  },
  // The computer's answer to a wave, before the engine's to a beam.
  {
    find: 'let i=e.beams.find(L=>L.alive&&L.owner===s);if(i&&!i.answered)',
    replace: 'let pbI=pbIceAnswer(e,a,s,mu0);if(pbI)return AI1(a,pbI);let i=e.beams.find(L=>L.alive&&L.owner===s);if(i&&!i.answered)',
  },
  // Lapras, Pikachu and Gyarados draw their own from this note of the wave: as long as Surf's.
  { find: 'R.wave14={w:S,pos:P,hAt:_,half:g,', replace: 'R.wave14={w:S,pos:P,hAt:_,get half(){return g*pbSurfLong(S.h)},' },
  // The pools a splash leaves (xg): none where a wave's water lies already; the others are noted (floor-water.js).
  { find: 'function xg(a,e,s,t,n=300){let l=Math.floor(a.vrng.range(0,999));', replace: 'function xg(a,e,s,t,n=300){let l=Math.floor(a.vrng.range(0,999));if(a.pbFlood?.covers(e,s)||pbPuddleAt(a,e,s))return;n=pbPoolLasts(a,n);pbNotePool(a,e,s,t,n);' },
  // Lapras's wave, which is Surf's now too (BJs), and Pikachu's (TJs): as deep as pbSurfDepth says; not cut off 420 past the arena,
  // which is in view in a large one; and the foam of one that runs up the screen lies on its crest, not above it with a gap between. Behind a wall it is open (patch 57, walls.js).
  // Only the columns in the picture are drawn (pbWaveColumns).
  ...['BJs', 'TJs'].map((name) => {
    const start = `function ${name}(a,e,s,t,n,l){let{w:o,pos:r,hAt:i,half:h,ux:f,uy:u}=t,`;
    return {
      find: `${start}c=80,${WAVE_SHAPE}a.beginPath(),a.rect(-420,-420,e.W+840,e.H+840),a.clip();${WAVE_FOAM}v=[];`,
      replace: `${start}c=pbSurfDepth(o.h,u),${WAVE_SHAPE.replace('let k=o.h*', 'let k=o.h*pbLeeOf(o,M)*')}u=Math.max(0,u);${WAVE_FOAM}v=pbWaveColumns(a,e);`,
    };
  }),
];
