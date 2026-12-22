// Edits of engine patch 48-field-change: the water arena's field changes in the middle of a battle (src/offline/js/pool-change.js). While
// it does, it gives the battle:
//   pbFieldHolds: nobody comes out of a Poké Ball, no one is picked to, and the battle stands still, as after a K.O.;
//   pbFieldCamera(area): moves the camera; true: it did;
//   pbFieldOverlay(context, layout, area): draws over the arena, under the page's own screens.
// Without them nothing changes. Each find must occur exactly once in the engine as patches 01-47 leave it (engine/build.js).
module.exports = [
  // a send-out waits (whichever way it began), and only then asks where the Pokémon comes out (patch 37)
  { find: 'function*__(a,e,s,t=!1,n={}){a.pbBeforeSendOut?.(e,s),', replace: 'function*__(a,e,s,t=!1,n={}){for(;a.pbFieldHolds;)yield;a.pbBeforeSendOut?.(e,s),' },
  // the player picks the next one once the field has changed: on the cards it is the battle to come (Singles, Doubles)
  { find: 'function*kIt(a,e,s,t){yield*ac0(70),yield*Hz(a,e,t,null);', replace: 'function*kIt(a,e,s,t){yield*ac0(70),yield*Hz(a,e,t,null);for(;a.pbFieldHolds;)yield;' },
  { find: 'function*R_t(a,e,s,t){yield*ac0(70),yield*Hz(a,e,t,null);', replace: 'function*R_t(a,e,s,t){yield*ac0(70),yield*Hz(a,e,t,null);for(;a.pbFieldHolds;)yield;' },
  // the battle stands still, as while a fallen one is replaced: also when nobody is left to replace it (a seat of Doubles)
  { find: 'if(a.royale||!a.rk||a.phase!=="fight"||a.over){a.rkKoFreeze=!1;return}let e=!1;', replace: 'if(a.royale||!a.rk||a.phase!=="fight"||a.over){a.rkKoFreeze=!1;return}let e=!!a.pbFieldHolds;' },
  { find: 'updateCamera(){if(pbSendOutCamera(this,ge()))return;', replace: 'updateCamera(){if(this.pbFieldCamera?.(ge())||pbSendOutCamera(this,ge()))return;' },
  { find: 'pbDrawSendOutShow(a,e,F0,r)}', replace: 'pbDrawSendOutShow(a,e,F0,r),e.pbFieldOverlay?.(a,F0,r)}' },
];
