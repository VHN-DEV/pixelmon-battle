// Asterra Maker's edits (tools/maker: Sondre's map editor). Written by the editor, not by hand: web/adventure/editlayer.js
// lays these over the maps (maps.js) and the region's data (world.js), for the page and the server alike.
export default {
  maps: {
    brackwater: {
      npcs: {
        brackwater_sailor: {
          lines: [
            'That lighthouse has stood on the point longer than the town has.',
            'On stormy nights its light brings the fishing boats home.',
            'Some nights it struggles to light up the sea. Giving it a helping hand would pay well.',
          ],
        },
      },
    },
    corriden: {
      tiles: {
        '25,5': 'g',
        '25,6': 'g',
        '26,6': 'g',
        '27,6': 'g',
        '26,5': 'g',
        '27,5': 'g',
        '24,7': 'g',
        '25,7': 'g',
        '27,7': 'g',
        '26,7': 'g',
      },
      objects: [
        { kind: 'center', x: 18, y: 17, w: 6, h: 5, door: 3 },
        { kind: 'mart', x: 28, y: 20, w: 4, h: 4, door: 1 },
        { kind: 'gym', style: 'wind', x: 46, y: 2, w: 9, h: 8, door: 4 },
        { kind: 'house', x: 8, y: 34, w: 5, h: 4, door: 2, roof: 'orange', glass: true, boxes: 'green', mossy: 0.76 },
        { kind: 'house', x: 17, y: 36, w: 5, h: 4, door: 2, roof: 'purple', glass: true, boxes: 'green', mossy: 0.76 },
        { kind: 'bighouse', x: 23, y: 38, w: 7, h: 4, door: 3, roof: 'green', glass: true, boxes: 'green' },
        { kind: 'house', x: 3, y: 26, w: 5, h: 4, door: 2, roof: 'red', glass: true, boxes: 'green' },
        { kind: 'bighouse', x: 52, y: 32, w: 6, h: 4, door: 3, roof: 'teal', glass: true, boxes: 'green' },
        { kind: 'house', x: 56, y: 17, w: 5, h: 4, door: 2, roof: 'blue', glass: true, boxes: 'green' },
        { kind: 'house', x: 31, y: 13, w: 5, h: 4, door: 2, roof: 'slate', glass: true, boxes: 'green' },
        { kind: 'fountain', x: 24, y: 26, w: 5, h: 3 },
        { kind: 'pumpkins', x: 54, y: 31, w: 2, h: 1 },
        { kind: 'bird', x: 20, y: 28 },
        { kind: 'bird', x: 32, y: 27 },
        { kind: 'cat', x: 17, y: 25 },
        { kind: 'bird', x: 12, y: 21 },
        { kind: 'parkbench', x: 23, y: 24, w: 2, h: 1 },
        { kind: 'parkbench', x: 27, y: 24, w: 2, h: 1 },
        { kind: 'parkbench', x: 24, y: 30, w: 2, h: 1 },
        { kind: 'planter', x: 21, y: 25 },
        { kind: 'planter', x: 30, y: 25 },
        { kind: 'planter', x: 21, y: 29 },
        { kind: 'planter', x: 31, y: 30 },
        { kind: 'windmill', x: 10, y: 4, w: 2, h: 2 },
        { kind: 'windmill', x: 15, y: 6, w: 2, h: 2 },
        { kind: 'lantern', x: 8, y: 20, w: 1, h: 1 },
        { kind: 'lantern', x: 33, y: 24, w: 1, h: 1 },
        { kind: 'lantern', x: 23, y: 30, w: 1, h: 1 },
        { kind: 'lantern', x: 44, y: 12, w: 1, h: 1 },
        { kind: 'flag', x: 45, y: 9, w: 1, h: 1 },
        { kind: 'flag', x: 55, y: 9, w: 1, h: 1 },
        { kind: 'cat', x: 59, y: 9 },
      ],
    },
  },
  areas: {
    brackwater: {
      grass: [
        { key: 'pidgey', min: 2, max: 4, w: 30, alt: 'pidgeot' },
        { key: 'wingull', min: 2, max: 4, w: 20, alt: 'pelipperNM' },
        { key: 'lotad', min: 2, max: 4, w: 20, alt: 'ludicoloNM' },
        { key: 'ralts', min: 2, max: 4, w: 1 },
      ],
    },
    corriden: {
      surf: [
        { key: 'squirtle', min: 3, max: 10, w: 1 },
        { key: 'poliwag', min: 3, max: 10, w: 20 },
        { key: 'slowpoke', min: 3, max: 10, w: 10 },
      ],
      grass: [
        { key: 'mankey', min: 3, max: 10, w: 10 },
        { key: 'pidgey', min: 5, max: 8, w: 10 },
        { key: 'rattata', min: 3, max: 9, w: 10 },
        { key: 'abra', min: 3, max: 10, w: 1 },
        { key: 'doduo', min: 3, max: 10, w: 10 },
      ],
    },
  },
  trainers: {},
  npcs: {
    brackwater_fisher: {
      lines: ["Forty years I've fished here. Caught a Magikarp every single day.", "Same one, I think. We're friends now."],
    },
  },
};
