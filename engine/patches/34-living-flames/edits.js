// Edits of engine patch 34-living-flames (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // ---- marking ----
  // every species is in the table by now
  { find: 'pbAddActedMoves(ca);', replace: 'pbAddActedMoves(ca),pbMarkFlameMoves(ca);' },
  // what a Pokémon's move adds as it runs
  {
    find: 'e.actor=this;let s=this.action.next();e.actor=null,s.done&&this.action&&(e.demo?',
    replace:
      'e.actor=this,pbFlameNow=this.lastMove?.pbFlame??null;let s=this.action.next();e.actor=pbFlameNow=null,s.done&&this.action&&(e.demo?',
  },
  // what a visual adds as it runs
  {
    find: 'for(let s of this.visuals)s.age++,s.update&&s.update(s.age)&&(s.dead=!0),s.life&&s.age>=s.life&&(s.dead=!0);if(',
    replace:
      'for(let s of this.visuals)pbFlameNow=s.pbFlame,s.age++,s.update&&s.update(s.age)&&(s.dead=!0),s.life&&s.age>=s.life&&(s.dead=!0);if(pbFlameNow=null,',
  },
  { find: 'visual(e){return e.age=0,', replace: 'visual(e){return e.age=0,e.pbFlame??=pbFlameNow,' },
  { find: 'add(e){let s=Object.assign({x:0,y:0,z:0,vx:0,', replace: 'add(e){let s=Object.assign({pbFlame:pbFlameNow,x:0,y:0,z:0,vx:0,' },
  // Mega Charizard Y's sun and its shaft of sunlight down to the mouth (its Flamethrower): light, not fire (false outlasts ??=)
  { find: 'function uca(a,e,s){return a.visual({layer:"top",', replace: 'function uca(a,e,s){return a.visual({pbFlame:!1,layer:"top",' },
  // Entei's Eruption: the ash cloud over the column, lit orange from below, stays the site's cloud (its glow is light, not fuel)
  {
    find: 'p=a.visual({layer:"top",draw:(L,C)=>{if(i.red>.02&&ps(L,[255,70,20],.1*i.red,"lighter"),i.plume<=.02)return;',
    replace: 'p=a.visual({pbFlame:!1,layer:"top",draw:(L,C)=>{if(i.red>.02&&ps(L,[255,70,20],.1*i.red,"lighter"),i.plume<=.02)return;',
  },
  // ... and its ground stays the site's too: the glowing fissures under Entei, the molten ring and the cracks where the rocks land
  {
    find: 'f=["#120302",Ic[1],Ic[2],Ic[4],"rgba(140,110,90,0.5)"],u=a.visual({layer:"ground",draw:(L,C)=>{if(!(i.seam<=.02))',
    replace: 'f=["#120302",Ic[1],Ic[2],Ic[4],"rgba(140,110,90,0.5)"],u=a.visual({pbFlame:!1,layer:"ground",draw:(L,C)=>{if(!(i.seam<=.02))',
  },
  {
    find: 'a.decals.crater(m,M,12),a.visual({layer:"ground",owner:"arena",life:160,draw:(L,C,E)=>{let D=v.r,',
    replace: 'a.decals.crater(m,M,12),a.visual({pbFlame:!1,layer:"ground",owner:"arena",life:160,draw:(L,C,E)=>{let D=v.r,',
  },
  {
    find: 'let I=L=>L.s>0&&!L.done;a.visual({layer:"ground",owner:"arena",life:160,draw:(L,C)=>{for(let E of _)if(I(E)){let D=E.s/E.T,W=E.q.sh.r;if(E.hit){',
    replace: 'let I=L=>L.s>0&&!L.done;a.visual({pbFlame:!1,layer:"ground",owner:"arena",life:160,draw:(L,C)=>{for(let E of _)if(I(E)){let D=E.s/E.T,W=E.q.sh.r;if(E.hit){',
  },
  // Mega Manectric's Flamethrower: the yellow lightning down the stream is its own, so it stays lightning, over the fire
  {
    find: 'Ju(a,r+c*-1,i+d*-1-1.2*l,r+f*m-c*1,i+u*m-d*1-1.2*l,1.9*l,m4,n,t,501,{forks:0,jag:.035,taper:.3,rim:cs0})',
    replace: 'pbFlameOver(a,o=>Ju(o,r+c*-1,i+d*-1-1.2*l,r+f*m-c*1,i+u*m-d*1-1.2*l,1.9*l,m4,n,t,501,{forks:0,jag:.035,taper:.3,rim:cs0}))',
  },
  // ---- drawing ----
  {
    find: 'this.fx.draw(e,"ground");for(let h of this.visuals)if(h.layer==="ground"&&h.draw){let f=qH1(e,h,this);h.draw(e,this.frame,h.age),f&&e.restore()}',
    replace:
      'pbFlameParticles(this,e,"ground",sh5);for(let h of this.visuals)h.layer==="ground"&&h.draw&&pbFlameVisual(this,e,"ground",h,qH1);pbFlamesBurn(this,e,"ground");',
  },
  {
    find: '[...n.map(h=>({y:h.y,draw:()=>h.draw(e,this.scratch)}))',
    replace: '[...n.map(h=>({y:h.y,draw:()=>{pbFlamesBehind(this,e),h.draw(e,this.scratch)}}))',
  },
  {
    find: 'draw:()=>{let f=qH1(e,h,this);h.draw(e,this.frame,h.age),f&&e.restore()}})),...this.props.crates.filter(h=>h.alive).map(h=>({y:h.y,draw:()=>this.props.draw(e,[h])}))].sort((h,f)=>h.y-f.y).forEach(h=>h.draw()),',
    replace:
      'draw:()=>pbFlameVisual(this,e,pbFlameAmong(this),h,qH1)})),...this.props.crates.filter(h=>h.alive).map(h=>({y:h.y,draw:()=>this.props.draw(e,[h])}))].sort((h,f)=>h.y-f.y).forEach(h=>h.draw()),pbFlamesInFront(this,e),',
  },
  {
    find: 'this.fx.draw(e,"top");for(let h of this.visuals)if(h.layer==="top"&&h.draw){let f=qH1(e,h,this);h.draw(e,this.frame,h.age),f&&e.restore()}',
    replace:
      'pbFlameParticles(this,e,"top",sh5);for(let h of this.visuals)h.layer==="top"&&h.draw&&pbFlameVisual(this,e,"top",h,qH1);pbFlamesBurn(this,e,"top");',
  },
  // a painting made out of sight
  { find: 'a.drawImage(e.cv,-wQ,-wQ),a.restore())}', replace: '(a.fuel?pbFlamePainting(a,e,wQ):a.drawImage(e.cv,-wQ,-wQ)),a.restore())}' },
  // a Pokémon washed in the colour of its fire: it is seen through the fire that burns on it now
  {
    find: 'a.scale(e.sx*e.scale*o,e.sy*e.scale*o),a.globalAlpha=t,a.drawImage(u,0,0,r.w,r.h,-f.x,-f.y,r.w,r.h),a.restore()}function ffe(',
    replace:
      'a.scale(e.sx*e.scale*o,e.sy*e.scale*o),a.globalAlpha=a.fuel?t*.3:t,a.drawImage(u,0,0,r.w,r.h,-f.x,-f.y,r.w,r.h),a.restore()}function ffe(',
  },
];
