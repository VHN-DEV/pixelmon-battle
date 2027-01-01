// Edits of engine patch 08-recall-beam: the engine's recalls draw pbRecallDraw and run pbRecallRun (prelude.js) in place of their
// own straight line and fixed recallT. Hz is the recall of a switch (I3e: where the trainer's hand with the ball is drawn), hw0 the
// one of the story's scripted battles. In the fighter's draw(), n is the light on it, l how
// much of it, o the size it is drawn at (recallT / 22 while recalled), h the height it is drawn at; rv1 draws one frame of a sheet. Each find must occur exactly once (engine/build.js).
module.exports = [
  // a recall takes longer than the engine's 22 ticks
  { find: 'let l=n.fast?15:22;', replace: 'let l=n.fast?15:PB_RECALL_TICKS;' },
  {
    find: 'let r=a.visual({layer:"top",life:l+4,draw:(i,h,f)=>{let u=O(s),c=I3e(a,e),d=c?c.x:o.x+(e.side?-6:6),y=c?c.y:o.y-14,p=Math.min(1,f/4)*(1-Math.max(0,f-(l-4))/8);i.save(),i.globalCompositeOperation="lighter",i.strokeStyle=`rgba(255,70,60,${.55*p})`,i.lineWidth=5,i.beginPath(),i.moveTo(d,y),i.lineTo(u.x,u.y),i.stroke(),i.strokeStyle=`rgba(255,220,210,${p})`,i.lineWidth=1.5,i.beginPath(),i.moveTo(d,y),i.lineTo(u.x,u.y),i.stroke(),i.restore(),B(i,u.x,u.y,26,[255,80,60],.6*p)}});s.recallT=l,yield*D00(l),',
    replace: 'let r=a.visual({layer:"top",life:l+4,draw:(i,h,f)=>{let c=I3e(a,e);pbRecallDraw(i,f,l,c?{x:c.x,y:c.y}:{x:o.x+(e.side?-6:6),y:o.y-14},s)}});yield*pbRecallRun(s,l),',
  },
  {
    find: 'let n=a.visual({layer:"top",owner:a,life:18,draw:(l,o,r)=>{let i=O(e),h=1-r/18;l.save(),l.strokeStyle=`rgba(255,90,80,${h})`,l.lineWidth=3,l.beginPath(),l.moveTo(t.x,t.y-16),l.lineTo(i.x,i.y),l.stroke(),l.restore()}});for(let l=0;l<16;l++)e.recallT=22-l,yield;',
    replace: 'let n=a.visual({layer:"top",owner:a,life:18,draw:(l,o,r)=>pbRecallDraw(l,r,16,{x:t.x,y:t.y-16},e)});yield*pbRecallRun(e,16);',
  },
  {
    // in red and white light only once the beam has touched it (a recall that is not this patch's keeps the engine's red at 0.85)
    find: 'this.recallT>0?(n=[255,70,60],l=.85,o=this.recallT/22)',
    replace: 'this.recallT>0?(n=pbRecallLight(this),l=this.pbRecallTint??.85,o=this.recallT/22)',
  },
  {
    // shrinking while recalled, it is drawn in along the beam by the middle of its body (the engine's sprites are drawn from their feet);
    // coming out (pbAppearLook: patch 37) it grows from there
    find: 'let h=this.z-(this.sink||0);if(r&&qCa(e,this,this.b.frame)',
    replace: 'let pbPull=pbRecallPull(this),h=this.z-(this.sink||0)+(this.recallT>0||this.pbAppearLook?this.bodyH*.5*(1-o)-pbPull.y:0);if(r&&qCa(e,this,this.b.frame)',
  },
  { find: 'rv1(e,s,f.a,f.i,this.dir,this.x+(r?', replace: 'rv1(e,s,f.a,f.i,this.dir,this.x+pbPull.x+(r?' },
  { find: 'else rv1(e,s,t,this.frameIndex(),this.dir,this.x+(r?', replace: 'else rv1(e,s,t,this.frameIndex(),this.dir,this.x+pbPull.x+(r?' },
  {
    // a tint may be painted over the sprite's shape in its own way (pbPaint) and not in one flat colour, and glow round it (pbGlow)
    find: 'p.fillStyle=`rgba(${u[0]},${u[1]},${u[2]},${c})`,p.fillRect(0,0,s.w,s.h),p.globalCompositeOperation="source-over",a.drawImage(e,0,0,s.w,s.h,-y.x,-y.y,s.w,s.h)}else',
    replace: 'u.pbPaint?u.pbPaint(p,y,c,s.w,s.h):(p.fillStyle=`rgba(${u[0]},${u[1]},${u[2]},${c})`,p.fillRect(0,0,s.w,s.h)),p.globalCompositeOperation="source-over",u.pbGlow&&pbRecallGlow(a,u.pbGlow,c),a.drawImage(e,0,0,s.w,s.h,-y.x,-y.y,s.w,s.h)}else',
  },
  // the bar over who was hit a moment ago goes with it: it hung in the air where the Pokémon had been
  { find: 'if(l<=0||t.hidden||t.fainted||t.hp<=0||e.done)continue;', replace: 'if(l<=0||t.hidden||t.recallT>0||t.fainted||t.hp<=0||e.done)continue;' },
];
