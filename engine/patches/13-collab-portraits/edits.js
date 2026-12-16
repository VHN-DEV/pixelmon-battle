// Edits of engine patch 13-collab-portraits: once the engine has built its faces table (IE0) from the roster, the faces
// SpriteCollab has supplied since are added to it (prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'a.altMegaDex&&(IE0[a.altMegaDex]=a.altMegaFaces);',
    replace: 'a.altMegaDex&&(IE0[a.altMegaDex]=a.altMegaFaces);pbAddCollabFaces(IE0);',
  },
];
