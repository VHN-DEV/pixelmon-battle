// Edits of engine patch 64-delphox-moves (what and why: prelude.js). Each find must occur exactly once in the engine as it stands when
// the edit is applied (engine/build.js).
//
// The engine's own moves of Delphox draw it a stick; rU1(f): where the end of it is, if the pose has one drawn. Those of the sheet do, and
// there the moves do not turn it as they like (`force`) either.
module.exports = [
  { find: 'function rU1(a,e,s){let{v:t}=', replace: 'function rU1(a,e,s){let own=pbDxStick(a);if(own)return own;let{v:t}=' },
  { find: 'let o=rU1(e),r=XA0(e),i;if(o&&!s.force)i=o;', replace: 'let o=rU1(e),r=XA0(e),i;if(o&&(!s.force||pbDxStick(e)))i=o;' },
  { find: 'let s=rU1(a);if(s&&!e.force)return s;', replace: 'let s=rU1(a);if(s&&(!e.force||pbDxStick(a)))return s;' },
];
