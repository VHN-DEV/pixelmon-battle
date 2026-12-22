// tools/sprites/card-art.js: each look gets its own picture on the battle cards, and none rather than another look's.
const test = require('node:test');
const assert = require('node:assert');
const { spriteName } = require('../../tools/sprites/card-art');

test("a form goes by Showdown's name for it", () => {
  const names = [
    [{ key: 'charizard', name: 'Charizard' }, 'charizard'],
    [{ key: 'raichuAlola', name: 'Raichu (Alola)' }, 'raichu-alola'],
    [{ key: 'lycanroc', name: 'Lycanroc (Midday)' }, 'lycanroc'],
    [{ key: 'lycanrocM', name: 'Lycanroc' }, 'lycanroc-midnight'],
    [{ key: 'zaciancrownedsword', name: 'Zacian (Crowned Sword)' }, 'zacian-crowned'],
    [{ key: 'kyuremwhiteskytemple', name: 'Kyurem (White Skytemple)' }, 'kyurem-white'],
    [{ key: 'indeedeealternatefemale', name: 'Indeedee (Alternate, Female)' }, 'indeedee-f'],
    [{ key: 'alcremierubycreamstrawberrysweet', name: 'Alcremie', skinOf: 'alcremie' }, 'alcremie-rubycream'],
    [{ key: 'pikachuhoenncap', name: 'Pikachu', skinOf: 'pikachu' }, 'pikachu-hoenn'],
    [{ key: 'eeveegigantamax', name: 'Eevee', skinOf: 'eevee' }, 'eevee-gmax'],
    [{ key: 'gyaradosP', name: 'Gyarados', skinOf: 'gyarados' }, 'gyarados'],
  ];
  for (const [pokemon, name] of names) assert.equal(spriteName(pokemon), name, pokemon.key);
});

test("a skin in other colours does not take its Pokémon's picture", () => {
  assert.notEqual(spriteName({ key: 'charizardaltcolor', name: 'Charizard', skinOf: 'charizard' }), 'charizard');
  assert.notEqual(spriteName({ key: 'deoxysattackaltcolor', name: 'Deoxys (Attack Altcolor)' }), 'deoxys-attack');
});
