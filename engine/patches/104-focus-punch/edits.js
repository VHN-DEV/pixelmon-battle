// Edits of engine patch 104-focus-punch (prelude.js). Each find must occur exactly once in the engine as it stands when the edit is
// applied (engine/build.js).
module.exports = [
  // Breloom's, wIe: for everybody else with its own fist
  {
    find: 'var wIe={name:"Focus Punch",type:"fighting"',
    replace: 'var wIe={name:"Focus Punch",pbTint:pbFpBlue,type:"fighting"',
  },
  {
    find: '*run(a,e,s){H1(a);let t=u1(a),n=fP0(e),l=this,o={k:0,fist:0,cone:null',
    replace:
      '*run(a,e,s){H1(a);if(!pbFpIs(e,"0286")){yield*pbFocusPunch(a,e,s,this,{hold:o2,rest:yS,hand:mn,front:N20,beside:B10,strike:l0,kick:e0,shadow:N0,stones:w0,glow:B,stone:je,rays:ss,gust:WG,ring:p1});return}' +
      'let t=u1(a),n=fP0(e),l=this,o={k:0,fist:0,cone:null',
  },
  // Hypno's, vEs: likewise
  {
    find: 'var vEs={name:"Focus Punch",type:"fighting"',
    replace: 'var vEs={name:"Focus Punch",pbTint:pbFpBlue,type:"fighting"',
  },
  {
    find: '*run(a,e,s){H1(a);let t=pN(a),n=hj1(e),l=this,o=so(s)?ka(e,s):e.ang;e.face(o);let r={sw:0,L:10',
    replace:
      '*run(a,e,s){if(!pbFpIs(e,"0097")){yield*wIe.run.call(this,a,e,s);return}H1(a);let t=pN(a),n=hj1(e),l=this,o=so(s)?ka(e,s):e.ang;e.face(o);let r={sw:0,L:10',
  },
];
