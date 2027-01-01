// Which physical moves touch their target (the engine's own rule, with the names engine patch 07-legend-moves adds to its list): what is
// shot or hurled does not, as in the games, so Rough Skin or Static do not answer it and its users fight from afar.
const test = require('node:test');
const assert = require('node:assert');
const { buildEngine } = require('../../engine/build');

test('moves shot from afar make no contact, blows do', () => {
  const code = buildEngine(),
    from = code.indexOf('sRt=new Set('),
    rule = code.slice(from, code.indexOf(',A51=', from)),
    afar = code.match(/\baRt=(\/.+?\/i),sRt=/)[1],
    touches = new Function(`const aRt=${afar},${rule};return jw1;`)();
  const isTouch = (name) => touches({ name, cat: 'phys' });
  for (const name of ['Glacial Lance', 'Hyperspace Fury', 'Attack Order', 'Diamond Storm', 'Fling', 'Flower Trick', 'Freeze Shock'])
    assert.equal(isTouch(name), false, name);
  for (const name of ["Land's Wrath", 'Leafage', 'Sacred Fire', 'Aqua Cutter', 'Earthquake']) assert.equal(isTouch(name), false, name);
  for (const name of ['Close Combat', 'Flare Blitz', 'Ivy Cudgel', 'Fusion Bolt']) assert.equal(isTouch(name), true, name);
});
