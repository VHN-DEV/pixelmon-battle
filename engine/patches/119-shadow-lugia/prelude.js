// Engine patch 119-shadow-lugia: Shadow Lugia's own two moves, and what both Lugias do in moves they share with others, in the poses and the
// effects of XxAlexsmashxX's sheet "Shadow Lugia" (public/assets/fx/shadow-lugia-smash.png: tools/sprites/shadow-lugia-smash-fx.js; the
// poses, extra ones of patch 25-sheet-art: tools/sprites/lugia-smash.js). The sheet draws it from the front, in the air.
//
//   Shadow Blast (shadow-blast.js), its signature move in Pokemon XD: a wicked blade of air formed with a shadowy aura, Aeroblast's dark
//     twin. It climbs till its foe is below it, folds its wings before it while darkness whirls in to its beak, and flings them open: a cone
//     of light goes down on the foe, blades of darkness whirling round it, and tears up the ground. The game's 80 power and raised chance
//     of a critical hit; its type there, Shadow, is Dark here.
//   Shadow Storm (shadow-storm.js), its other one there: a tornado whipped up with a shadowy aura, that strikes every foe. The darkness its
//     wings draw in rises before it as a whirlwind; it flings them open, and the storm rolls off over the arena, tearing up the ground,
//     carries round whoever it runs into and bursts. The game's 95 power.
//   (Both are held by the hidden species pbShadowLugiaMoves, "pbShadowLugiaMoves:Shadow Blast", as patch 21's moves are; only Shadow Lugia
//   has them.)
//   Recover (recover.js): its body lights up, as in the anime.
//   Tailwind, Protect, Scary Face, Take Down, ... (acted-looks.js): the engine's own playing, in the sheet's poses.

/** The sheet's effects. */
const PB_SL_FX = pbFxAtlas('shadow-lugia-smash');
const { visual: pbSlVisual } = pbFxDrawnWith(PB_SL_FX);
