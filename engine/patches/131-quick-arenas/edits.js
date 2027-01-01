// Edits of engine patch 131-quick-arenas (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // the Distortion World: the falls in the picture, drawn by pbDrawFall, and the glow of the island's rim where it is seen
  {
    find: 'for(let[y,p,g]of d)this.drawUpfall(e,y,p,g,(60+g*14)*(.6+r),t,s.ph)}',
    replace: 'for(let[y,p,g]of d){let v=(60+g*14)*(.6+r);pbIsFallSeen(y,p,g,v,o)&&this.drawUpfall(e,y,p,g,v,t,s.ph)}}',
  },
  {
    find: 'for(let i=0;i<l;i+=1){let h=i/l,f=s0(1-h,1.4),u=Math.round(Math.sin(i*.08+o*2+r)*h*2),c=Math.round(n*(1+h*.5)),d=(i+o*40+r*30)%9<3;e.fillStyle=Id(d?Pt.waterL:Pt.water,f*(d?.85:.7)),e.fillRect(s-(c>>1)+u,t-i,c,1),e.fillStyle=Id(Pt.waterD,f*.8),e.fillRect(s-(c>>1)+u-1,t-i,1,1),e.fillRect(s+c-(c>>1)+u,t-i,1,1)}',
    replace: 'pbDrawFall(e,s,t,n,l,o,r);',
  },
  {
    find: 'let[v,w]=this.lip[k],S=.18',
    replace: 'let[v,w]=this.lip[k];if(v<n.x0-1||v>n.x0+o||w<n.y0-2||w>n.y0+r+1)continue;let S=.18',
  },
  // Sootopolis City: its waves
  {
    find: 'for(let C=-H/2;C<=H/2;C+=2){let E=Math.sin((C/H+.5)*Math.PI)*2,D=Ii(I+C*aP1.x),W=Ii(R+C*aP1.y-E);d.fillStyle=`rgba(6,22,58,${(.42*A*p).toFixed(3)})`,d.fillRect(D,W+2,2,2),d.fillStyle=`rgba(176,214,242,${(.7*A*p).toFixed(3)})`,d.fillRect(D,W,2,2),L&&Math.abs(C)<H*.28&&(d.fillStyle=`rgba(250,252,255,${(.9*A).toFixed(3)})`,d.fillRect(D,W-2,2,2),S>.6&&Math.abs(C)<3&&d.fillRect(D-2,W-4,4,2))}',
    replace: 'pbDrawWave(d,I,R,H,{strength:A,calm:p,hasCrest:L,isSplashing:S>.6});',
  },
  // the Temple of Sinnoh: the rift's picture is kept, and a few of its rows painted in each frame (all of them when its size has changed)
  {
    find: 'this.riftF=s,(c.width!==f||c.height!==u)&&(c.width=f,c.height=u);let y=c.getContext("2d"),p=y.createImageData(f,u),',
    replace:
      'this.riftF=s;let pbNew=c.width!==f||c.height!==u||!this.pbRift;pbNew&&(c.width=f,c.height=u,this.pbRift=c.getContext("2d").createImageData(f,u));let y=c.getContext("2d"),p=this.pbRift,',
  },
  {
    find: 'for(let k=0;k<u;k++)for(let v=0;v<f;v++){let w=v-f/2+.5,S=k-u/2+.5,P=w/r,z=S/i,A=Math.hypot(P,z);',
    replace:
      'for(let k=pbNew?0:(this.pbRiftTurn=((this.pbRiftTurn||0)+1)%PB_RIFT_TURNS);k<u;k+=pbNew?1:PB_RIFT_TURNS){g.fill(0,k*f*4,(k+1)*f*4);for(let v=0;v<f;v++){let w=v-f/2+.5,S=k-u/2+.5,P=w/r,z=S/i,A=Math.hypot(P,z);',
  },
  {
    find: 'g[E]=N[0],g[E+1]=N[1],g[E+2]=N[2],g[E+3]=Math.round(W*255)}}y.putImageData(p,0,0)}',
    replace: 'g[E]=N[0],g[E+1]=N[1],g[E+2]=N[2],g[E+3]=Math.round(W*255)}}}y.putImageData(p,0,0)}',
  },
];
