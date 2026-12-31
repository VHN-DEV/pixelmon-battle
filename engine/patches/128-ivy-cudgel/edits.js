// Edits of engine patch 128-ivy-cudgel (prelude.js). Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  // Ivy Cudgel, k8a: its run becomes a function of its own, pbIcSwing (l: the move)...
  {
    find: '*run(a,e,s){let t=a.vrng,n=Ex1(e),l=this,o=24*n,r={flare:0,rot:0,mode:"twirl"',
    replace:
      '*run(a,e,s){yield*pbIcInMaskColours(pbIcSwing,this)(a,e,s,this)}};function*pbIcSwing(a,e,s,l){let t=a.vrng,n=Ex1(e),o=24*n,r={flare:0,rot:0,mode:"twirl"',
  },
  { find: 'yield*K(6)}};function slt(a,e,s,t,n,l,o){', replace: 'yield*K(6)}function slt(a,e,s,t,n,l,o){' },
  // ... and what is not drawn: the trail of its leap, and the kind of blow
  {
    find: 'e.afterimage([110,230,170],9,{tintA:.6,alpha0:.35});let H=mW(e)',
    replace: 'e.afterimage(pbIcTrail(l,[110,230,170]),9,{tintA:.6,alpha0:.35});let H=mW(e)',
  },
  {
    find: 'kb:4,kbAng:d,hitstop:18,shake:1.3,punch:.32,fx:"leaf"',
    replace: 'kb:4,kbAng:d,hitstop:18,shake:1.3,punch:.32,fx:l.type==="grass"?"leaf":l.type',
  },
];
