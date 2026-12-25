// Edits of engine patch 51-arena-sizes (prelude.js): the arenas whose things had fixed places, and a move that needed walls close by.
// Each find must occur exactly once (engine/build.js).
module.exports = [
  // the Lumiose Conference: the ring, the shaft round it and the stands are all measured from the field's half sizes (made for 800 x 400
  // and 480 x 800), which now follow the floor
  {
    find: '{cx:s/2,cy:t/2,rx:340,ry:168,rho:1.5,px:!0}:{cx:s/2,cy:414,rx:224,ry:268,rho:1.45,px:!1}',
    replace: '{cx:s/2,cy:t/2,rx:340*s/800,ry:168*t/400,rho:1.5,px:!0}:{cx:s/2,cy:414*t/800,rx:224*s/480,ry:268*t/800,rho:1.45,px:!1}',
  },
  // the plans of Lysandre Labs, Silph Co., Cerise Island and the Battle Pyramid
  { find: 'this.P=this.plan();let n=null', replace: 'this.P=pbSpreadPlan("flarelabs",this,["tubes"]);let n=null' },
  { find: 'this.P=this.plan(),this.warps', replace: 'this.P=pbSpreadPlan("silph51",this,["amp","desks"]),this.warps' },
  { find: 'this.P=this.plan(),this.diag', replace: 'this.P=pbSpreadPlan("ceriseisland",this),this.diag' },
  {
    find: 'this.P=this.plan();let n=document.createElement("canvas")',
    replace: 'this.P=pbSpreadPlan("pyramidhall",this);let n=document.createElement("canvas")',
  },
  // Cyllage Gym's fossils
  {
    find: 'n.fossils=l.map(([i,h,f],u)=>({x:i,y:h,k:f',
    replace: 'let pbAt=pbSpreadOver("cyllage",e,s);n.fossils=l.map(([i,h,f],u)=>([i,h]=pbAt(i,h),{x:i,y:h,k:f',
  },
  // Lumiose City: the lamps, trees and tables...
  {
    find: 'g=(v,w)=>y(w,()=>this.lamp(v,w),null,{x:v,y:w});this.treeSpots',
    replace: 'pbAt=pbSpreadOver("lumiose",s,t),g=(v,w)=>([v,w]=pbAt(v,w),y(w,()=>this.lamp(v,w),null,{x:v,y:w}));this.treeSpots',
  },
  { find: 'x=(v,w)=>{this.treeSpots.push({x:v,y:w})', replace: 'x=(v,w)=>{[v,w]=pbAt(v,w);this.treeSpots.push({x:v,y:w})' },
  { find: 'm=(v,w,S,P={})=>{this.tables.push({x:v,y:w', replace: 'm=(v,w,S,P={})=>{[v,w]=pbAt(v,w);this.tables.push({x:v,y:w' },
  // ...its planters, menu, kiosk (people walk as far as it) and strings of lights, on the wide floor
  { find: 'for(let S of[146,352])y(t+16', replace: 'for(let S of[146,352].map(S=>pbAt(S,0)[0]))y(t+16' },
  {
    find: 'y(t+18,()=>this.menuBoard(206,t+18),null,{x:206,y:t+18}),this.kioskAt={x:112,y:t+40},this.festoons=[[26,-3,108,-3],[332,-3,414,-3],[36,t+8,168,t+8],[168,t+8,290,t+8],[290,t+8,412,t+8]],this.lanes.push({axis:"x",c:t+44,a0:-90,a1:92},{axis:"x",c:t+26,a0:-90,a1:128}',
    replace:
      'let[pbMenu]=pbAt(206,0),[pbKiosk]=pbAt(112,0);y(t+18,()=>this.menuBoard(pbMenu,t+18),null,{x:pbMenu,y:t+18}),this.kioskAt={x:pbKiosk,y:t+40},this.festoons=[[26,-3,108,-3],[332,-3,414,-3],[36,t+8,168,t+8],[168,t+8,290,t+8],[290,t+8,412,t+8]].map(([a,b,c,d])=>[...pbAt(a,b),...pbAt(c,d)]),this.lanes.push({axis:"x",c:t+44,a0:-90,a1:pbKiosk-20},{axis:"x",c:t+26,a0:-90,a1:pbKiosk+16}',
  },
  // ...and on the upright one
  {
    find: 'y(404,()=>this.parasol(s+52,404,Bae[0],!1),null,{x:s+52,y:404}),x(s+50,338),y(96,()=>this.planter(-15,96),null,{x:-15,y:96}),y(84,()=>this.planter(s+15,84),null,{x:s+15,y:84}),y(278,()=>this.menuBoard(s+12,278),null,{x:s+12,y:278}),this.kioskAt={x:-44,y:318},',
    replace:
      'x(s+50,338);let[pbParasol,pbPlanter,pbPlanter2,pbMenu,pbKiosk]=[404,96,84,278,318].map(v=>pbAt(0,v)[1]);y(pbParasol,()=>this.parasol(s+52,pbParasol,Bae[0],!1),null,{x:s+52,y:pbParasol}),y(pbPlanter,()=>this.planter(-15,pbPlanter),null,{x:-15,y:pbPlanter}),y(pbPlanter2,()=>this.planter(s+15,pbPlanter2),null,{x:s+15,y:pbPlanter2}),y(pbMenu,()=>this.menuBoard(s+12,pbMenu),null,{x:s+12,y:pbMenu}),this.kioskAt={x:-44,y:pbKiosk},',
  },
  {
    find: 'of[[-5,-78,[24,112,206,300,392]],[s+5,s+78,[24,112,206,300,392]]])for(let P=0;',
    replace: 'of[[-5,-78],[s+5,s+78]].map(ends=>[...ends,[24,112,206,300,392].map(v=>pbAt(0,v)[1])]))for(let P=0;',
  },
  // Rapid Spin's bouncing kind: v counts its ticks
  {
    find: 'z=u||c?m0(P,w,g):w;u=Math.cos(z)*S,c=Math.sin(z)*S}if(e.x+=u',
    replace: 'z=u||c?m0(P,w,i==="pinball"?g+v*PB_BOUNCE_TURN:g):w;u=Math.cos(z)*S,c=Math.sin(z)*S}if(e.x+=u',
  },
  // More boulders on a longer Silver Conference.
  { find: 'this.rocks=KXa.map(', replace: 'this.rocks=pbBoulders(KXa,s,t).map(' },
];
