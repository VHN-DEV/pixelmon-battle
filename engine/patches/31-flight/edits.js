// Edits of engine patch 31-flight (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // Who flies: a fighter as it is built, and as it changes form
  { find: 'this.flies=!!s.flies,this.flying=!1,', replace: 'this.flies=pbFlies(s),this.flying=!1,' },
  { find: 'this.flies=!!e.flies,this.flying=!1,', replace: 'this.flies=pbFlies(e),this.flying=!1,' },
  // When it takes off and lands
  {
    find: 'if(this.flies&&!e.demo&&--this.flyT<=0&&(this.setFlying(!this.flying),this.flyT=this.fly9?this.flying?s.int(420,720):s.int(30,60):this.flying?s.int(220,400):s.int(120,240)),!(',
    replace: 'if(e.demo||pbFlightClock(this),!(',
  },
  // ... on Manual too, where the engine thinks for a fighter only to launch a move
  { find: 'else{n.plan=null,n.chain=null,n.mcWatch=null;let m=e.opp;', replace: 'else{pbFlightClock(e),n.plan=null,n.chain=null,n.mcWatch=null;let m=e.opp;' },
  // How high; and the shadow on the ground below, which the engine all but loses at that height: without it one in the air seems to stand
  {
    find: '(this.hoverTarget??this.alt9??15)+Math.sin(s.frame*.2+this.side)*1.4',
    replace: '(this.hoverTarget??this.alt9??pbFlightHeight(this))+pbBob(this)',
  },
  {
    find: 'let s=(6+3*this.sp.shadowSize)*this.scale,t=1-Math.min(.6,this.z/40);',
    replace: 'let s=(6+3*this.sp.shadowSize)*this.scale,t=pbShadowShare(this);',
  },
  { find: 'e.fillStyle=`rgba(16,10,6,${.38*t*this.alpha})`,e.beginPath(),e.ellipse(this.x,this.y,s*t*this.sx', replace: 'e.fillStyle=`rgba(16,10,6,${PB_SHADOW_ALPHA*t*this.alpha})`,e.beginPath(),e.ellipse(this.x,this.y,s*t*this.sx' },
  // Knocked out of the air, by a strong blow or by a Ground move, it walks: for as long as the engine's own count, on the battle's clock
  { find: 's.falling=!0,s.flyT=s.fly9?50:150,', replace: 's.falling=!0,s.pbUpAt=this.tick+(s.fly9?50:150),' },
  { find: 'n.falling=!0,n.flyT=Math.max(n.flyT,60),', replace: 'n.falling=!0,n.pbUpAt=Math.max(n.pbUpAt||0,s.tick+60),' },
  // How it flies: the big ones beat their wings once or twice, then glide
  { find: 'this.airborne?this.ensure("Hover",{loop:!0,speed:e?1.2:.8}):', replace: 'this.airborne?pbFly(this,e):' },
  // ... from the very tick a move or a stagger ends, or one frame of a beat flashes before the glide
  {
    find: 'this.rest=e.rng.int(18,50),this.play(this.airborne?"Hover":"Idle",{loop:!0})',
    replace: 'this.rest=e.rng.int(18,50),this.airborne?pbFly(this,!1):this.play("Idle",{loop:!0})',
  },
  {
    find: 'this.stagger===0&&this.play(this.airborne?"Hover":"Idle",{loop:!0})',
    replace: 'this.stagger===0&&(this.airborne?pbFly(this,!1):this.play("Idle",{loop:!0}))',
  },
];
