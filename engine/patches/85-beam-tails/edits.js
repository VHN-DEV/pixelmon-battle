// Edits of engine patch 85-beam-tails (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // Once a tick, when every fighter has moved and before the pictures are drawn
  { find: 'this.resolveClashes(),this.beams=', replace: 'this.resolveClashes(),pbBeamTailsFollow(this),this.beams=' },
];
