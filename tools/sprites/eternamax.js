// Gives Eternamax Eternatus (0890-0001) the animations nobody at SpriteCollab has drawn for it yet (checked 2026-12-22): Hurt, Sleep and
// Hop, made by posing.js out of the first frame of its Idle, and a Walk that moves, which is its Idle again: it floats, and its drawn Walk
// is one still frame. It has no shiny sheets. When SpriteCollab gains them, copy them over these.
//
// Run from the repository root: node tools/sprites/eternamax.js
const path = require('node:path');
const { editJsonEntry, addToAnimData } = require('./sheets');
const { PUBLIC, makeAnimations } = require('./posing');
const { TABLE, standing, shadowOf, tallOf } = require('./idle-only');

const DEX = '0890-0001';
const { Idle } = require(TABLE)[DEX].anims;
const stills = standing(DEX, Idle);
const made = makeAnimations(DEX, stills, { size: tallOf(stills, Idle), shadow: shadowOf(DEX, Idle), only: ['Hurt', 'Sleep', 'Hop'] });
for (const [name, anim] of Object.entries(made)) addToAnimData(path.join(PUBLIC, 'assets/sprites', DEX, 'AnimData.xml'), name, anim);
editJsonEntry(TABLE, DEX, (entry) => Object.assign(entry.anims, made, { Walk: { ...Idle, copyOf: 'Idle' } }));
console.log(`${DEX}: ${Object.keys(made).join(', ')}, Walk`);
