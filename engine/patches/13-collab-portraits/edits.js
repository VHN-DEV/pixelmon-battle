// Edits of engine patch 13-collab-portraits: once the engine has built its faces table (IE0) from the roster, the faces
// SpriteCollab has supplied since are added to it (prelude.js); a Gigantamax form's missing faces are loaded from its base form's
// portraits. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'a.altMegaDex&&(IE0[a.altMegaDex]=a.altMegaFaces);',
    replace: 'a.altMegaDex&&(IE0[a.altMegaDex]=a.altMegaFaces);pbAddCollabFaces(IE0);',
  },
  {
    // Loading a species' portraits (Li5): a Gigantamax form loads Pain and Determined too, from its base form's files.
    // (Patch 03 has already pointed the file name at PB_DEX_DIR.)
    find: '...(IE0[a]||["Normal"]).map(async s=>{Yr.portraits[`${a}_${s}`]=await sc0(`assets/portraits/${PB_DEX_DIR[a]||a}_${s}.png`)})',
    replace:
      '...pbFacesToLoad(a,IE0).map(async s=>{Yr.portraits[`${a}_${s}`]=await sc0(`assets/portraits/${PB_DEX_DIR[a]||a}_${s}.png`)||await pbGmaxFace(a,s,sc0)})',
  },
];
