// The fixed battles the engine's golden runs replay (docs/restructure-plan.md, check 4.3). Every team is a bot, so the engine plays
// both sides by itself; same seed, same teams, same arena → the same battle, tick by tick. Species are named, not drawn from the
// roster, so adding species to the roster never changes these battles. Changing this file means recording a new baseline.
//
// team: { trainer, mons, stones?: [{ mon, form? }] }   form: '' (first Mega / Primal), 'alt' (second Mega), 'gmax' (Dynamax Band)
// place: how the team sits, the shapes src/offline/js/main.js sends createBattle: slots (Doubles / Tag team), ffa (Free-for-all)

const SCENARIOS = [
  {
    name: 'singles-3v3',
    seed: 1001,
    arena: 'stadium',
    teams: [
      { trainer: 'red', mons: ['charizard', 'pikachu', 'gengar'] },
      { trainer: 'blue', mons: ['blastoise', 'alakazam', 'arcanine'] },
    ],
  },
  {
    name: 'singles-mega-gmax',
    seed: 2002,
    arena: 'mtsilver',
    teams: [
      { trainer: 'cynthia', mons: ['venusaur', 'gengar', 'skarmory'], stones: [{ mon: 0 }, { mon: 1, form: 'gmax' }] },
      {
        trainer: 'lance',
        mons: ['charizard', 'snorlax', 'clefable'],
        stones: [
          { mon: 0, form: 'alt' },
          { mon: 1, form: 'gmax' },
        ],
      },
    ],
  },
  {
    name: 'singles-6v6',
    seed: 3003,
    arena: 'championroom',
    teams: [
      { trainer: 'steven', mons: ['venusaur', 'raichu', 'nidoking', 'clefable', 'arcanine', 'alakazam'] },
      { trainer: 'leon', mons: ['blastoise', 'pidgeot', 'ninetales', 'dugtrio', 'persian', 'poliwrath'] },
    ],
  },
  {
    name: 'doubles',
    seed: 4004,
    arena: 'indigo',
    teams: [
      { trainer: 'gold', place: { side: 0, slots: [0, 1] }, mons: ['charizard', 'gengar', 'lapras', 'machamp', 'snorlax', 'gyarados'] },
      {
        trainer: 'silver',
        place: { side: 1, slots: [0, 1] },
        mons: ['venusaur', 'blastoise', 'butterfree', 'raichu', 'alakazam', 'skarmory'],
      },
    ],
  },
  {
    name: 'tag-team',
    seed: 5005,
    arena: 'cerulean',
    teams: [
      { trainer: 'ash', place: { side: 0, slots: [0] }, mons: ['pikachu', 'charizard', 'lapras'] },
      { trainer: 'may', place: { side: 0, slots: [1] }, mons: ['gyarados', 'clefable', 'arcanine'] },
      { trainer: 'giovanni', place: { side: 1, slots: [0] }, mons: ['nidoking', 'persian', 'dugtrio'] },
      { trainer: 'brendan', place: { side: 1, slots: [1] }, mons: ['blastoise', 'alakazam', 'snorlax'] },
    ],
  },
  {
    name: 'free-for-all',
    seed: 6006,
    arena: 'stadium',
    teams: [
      { trainer: 'red', place: { ffa: true }, mons: ['charizard', 'gengar', 'snorlax'] },
      { trainer: 'blue', place: { ffa: true }, mons: ['blastoise', 'alakazam', 'pidgeot'] },
      { trainer: 'iris', place: { ffa: true }, mons: ['venusaur', 'machamp', 'lapras'] },
      { trainer: 'n', place: { ffa: true }, mons: ['raichu', 'arcanine', 'gyarados'] },
    ],
  },
];

module.exports = { SCENARIOS };
