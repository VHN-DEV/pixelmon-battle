// Edits of engine patch 15-borrowed-aim. Lucario's Flash Cannon and Charizard's Focus Blast are drawn for their bodies: the
// cannon leaves Lucario's paws (Ov5, the midpoint of its hands), the ball is held over Charizard's head (VD1) while its tail flame
// dims (bj0). Some 200 and 350 species borrow these moves (their pool ids lucarioG:Flash Cannon, charizardM8:Focus Blast). Those
// with real hands (pbHasHands, prelude.js: Machamp, Mewtwo, Gardevoir, ...) fire the cannon from their hands as Lucario does and
// hold the ball before their palms (over the head, as Charizard does, it hid their faces); on the rest the "hands" are front paws
// or wing tips: Solgaleo fired from its forefeet, Yveltal held the ball on its head and grew Charizard's
// tail flame. Those now gather and fire in front of the mouth (pbLmOrbAtMouth, patch 07), and Charizard's tail flame is drawn on
// Charizard only. Their gathering orbs grow steadily from a dot, as every gathering orb here does. Each find must occur exactly
// once (engine/build.js).
module.exports = [
  {
    // Flash Cannon's orb and beam: in front of the mouth, `e` past the tip of the head as the paws' point was `e` ahead of them.
    find: 'function Ov5(a,e=4){let s=a.pt("rh")',
    replace: 'function Ov5(a,e=4){if(!pbHasHands(a))return pbLmOrbAtMouth(a,a.ang,e,!1);let s=a.pt("rh")',
  },
  {
    // Flash Cannon's orb grows steadily from a dot, as every gathering orb does here (the engine's eased out: half grown at once).
    find: 'o.r=7*Oj0(k*1.1)',
    replace: 'o.r=7*Math.min(1,k*1.1)',
  },
  {
    // Focus Blast's held ball (third argument: its radius): before the palms of a species with hands (pbFbBeforePalms); else
    // beyond the tip of the head, a third of its radius clear of it (the ball's glow reaches past its radius): while it gathers
    // (fourth: raised) the tip the way its head is raised, at the throw the tip the way (fifth, an angle on screen) from its head
    // to the target, the way its head is then lowered. Charizard's, over its head, is the engine's.
    find: 'function VD1(a,e=13){let s=Tw5(a,-1)',
    replace:
      'function VD1(a,e=13,pbR=0,pbRaised=!0,pbAim=a.ang){if(!a.spec?.dex?.startsWith("0006"))return pbHasHands(a)?pbFbBeforePalms(a,pbR):{...pbLmOrbAtMouth(a,pbAim,pbR*1.3,pbRaised),behind:Math.sin(a.ang)<-.45};let s=Tw5(a,-1)',
  },
  {
    // While it gathers, the ball is held by its radius (last tick's).
    find: 'o.held=VD1(e,14),',
    replace: 'o.held=VD1(e,14,o.r),',
  },
  {
    // The ball grows steadily from a dot, as every gathering orb does here (Charizard's shrank from 19 to 12): over Charizard's
    // head to 12, before palms or at a mouth to a size kept near the head's (8); both scaled as the move scales, the latter at
    // most 1.6 times.
    find: 'o.r=T(19,12,U(x))*n',
    replace: 'o.r=T(1,e.spec?.dex?.startsWith("0006")?12*n:8*Math.min(n,1.6),x)',
  },
  {
    // Focus Blast's wind-up draws the ball back over the head before the throw: Charizard's only, the rest hold it where it is.
    find: 'let x=(g+1)/7,m=VD1(e,14);',
    replace: 'let x=e.spec?.dex?.startsWith("0006")?(g+1)/7:0,m=VD1(e,14,o.r);',
  },
  {
    // The throw leaves from the mouth of the throwing pose, the head lowered at the target: its tip sought towards the target.
    find: 'c=VD1(e,10),',
    replace: 'c=VD1(e,10,o.r,!1,F(s)?j(e.pt("head").x,e.pt("head").y,O(s).x,O(s).y):e.ang),',
  },
  {
    // Focus Blast's state: whether the ball is gathered at a mouth (`mouth`, a species without hands). From a mouth the ball is not
    // thrown but fired: it stays at the mouth, shrinking as its power leaves, and a ray shoots from the mouth to the target (the
    // flying ball's trail, held whole and not drawn with the ball on it), bursting where it strikes.
    find: 'o={r:0,k:0,held:null,draw:0,fl:1,orb:null,wake:[],flash:0}',
    replace: 'o={r:0,k:0,held:null,draw:0,fl:1,orb:null,wake:[],flash:0,mouth:!pbHasHands(e)}',
  },
  {
    // Fired from a mouth: the ball is still held there, and the ray's trail starts at it. Either can be met in the air (10-orb-clash).
    find: 'o.orb={x:c.x,y:c.y,r:o.r},o.held=null,o.flash=1,',
    replace:
      'o.orb={x:c.x,y:c.y,r:o.r},pbBallFlies(a,e,o.orb),o.held=o.mouth?{x:c.x,y:c.y,behind:c.behind}:null,o.mouth&&o.wake.push({x:c.x,y:c.y,a:1}),o.flash=1,',
  },
  {
    // The held ball shrinks away while the ray flies.
    find: 'o.flash=Math.max(0,o.flash-.2),o.draw=Math.max(0,o.draw-.08),e.sx=T(e.sx,1,.16),e.sy=T(e.sy,1,.16);let x=o.orb,',
    replace: 'o.flash=Math.max(0,o.flash-.2),o.mouth&&(o.r*=.85),o.draw=Math.max(0,o.draw-.08),e.sx=T(e.sx,1,.16),e.sy=T(e.sy,1,.16);let x=o.orb,',
  },
  {
    // The ray runs straight (the thrown ball weaves).
    find: 'm=12*n,M=Math.sin(g*.26)*p*1.3',
    replace: 'm=12*n,M=o.mouth?0:Math.sin(g*.26)*p*1.3',
  },
  {
    // The ray keeps its whole length from the mouth, unfaded, until it strikes (the thrown ball's trail: its last 11 steps, fading).
    find: 'o.wake.length>11&&o.wake.shift();for(let w of o.wake)w.a*=.9;',
    replace: 'o.wake.length>(o.mouth?60:11)&&o.wake.shift();for(let w of o.wake)w.a*=o.mouth?1:.9;',
  },
  {
    // The ray is a beam of aura (pbFbDrawRay, prelude.js) in place of the thrown ball's ribbed trail; the ball held at the mouth
    // is drawn again over it, hiding where the ray leaves it. While the ball struggles its trail does as pbFbTrail says. pbBall tells the 2.5D view where it is.
    find: 'draw:(g,x)=>{if(o.wake.length>1){let M=o.wake.length-1,',
    replace:
      'pbBall:()=>o.orb,draw:(g,x)=>{pbFbTrail(o);if(o.mouth&&o.wake.length>1){pbFbDrawRay(g,o,x,B);o.held&&o.r>.4&&Fl1(g,o.held.x,o.held.y,o.r,o.k,1,x,5)}else if(o.wake.length>1){let M=o.wake.length-1,',
  },
  {
    // The flash as the ray leaves (rays of light off the ball, long as the move is scaled to a big body): kept to a mouth's size.
    find: 'v=(M%2?15:38)*n*o.flash',
    replace: 'v=(M%2?15:38)*n*o.flash*(o.mouth?.45:1)',
  },
  {
    // No ball rides the ray: only the thrown ball is drawn in flight.
    find: 'let m=o.orb;m&&Fl1(g,m.x,m.y,m.r,1,1,x,5)',
    replace: 'let m=o.orb;m&&!o.mouth&&Fl1(g,m.x,m.y,m.r,1,1,x,5)',
  },
  {
    // Charizard's tail flame (Focus Blast, Overheat, ...): on Charizard only.
    find: 'function bj0(a,e,s,t,n,l){if(s<=.03)return;',
    replace: 'function bj0(a,e,s,t,n,l){if(s<=.03||!e.spec?.dex?.startsWith("0006"))return;',
  },
  {
    // Its visual is not the ball: the 2.5D view, which looks for the ball near its user's body, followed the flame (view3d/moves/index.js).
    find: 'bj0(g,e,o.fl,b$,n,x)},()=>PD(e).behind,{dy:.5})',
    replace: 'bj0(g,e,o.fl,b$,n,x)},()=>PD(e).behind,{dy:.5,pbAside:!0})',
  },
  {
    // Focus Blast's tail flame relighting after the throw: Charizard's only.
    find: 'g===2){let x=PD(e);',
    replace: 'g===2&&e.spec?.dex?.startsWith("0006")){let x=PD(e);',
  },
];
