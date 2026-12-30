// Engine patch 96-brawlers: some Pokémon fight with their bodies between their moves, as they do in the anime.
//
// Twelve that are known for it, and have no Smash-style sheet, get basic attacks (patch 24-basic-attacks: when they strike and dash in) in
// the poses of their own sprites: their fists, feet, horn, tail or arm blades. In the sprites the blow is the frame its white or yellow arc
// is drawn in, a little after the one the engine takes for it. When two that have basic attacks meet, they fight hand to hand: bout.js.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_BW_STRIKES = {
  '0057': [
    // Primeape
    { anim: 'Strike', type: 'fighting', power: 40, hits: [[5, 1, 2.2]] },
    { anim: 'MultiStrike', type: 'fighting', power: 40, hits: [[5, 0.5, 0.6], [9, 0.5, 2.2]] },
    { anim: 'Swing', type: 'normal', power: 30, hits: [[5, 1, 2.6]], push: true },
  ],
  '0068': [
    // Machamp
    { anim: 'Punch', type: 'fighting', power: 40, hits: [[4, 1, 2.6]] },
    { anim: 'Kick', type: 'fighting', power: 40, hits: [[4, 1, 3]], push: true },
    { anim: 'Swing', type: 'normal', power: 40, hits: [[5, 1, 2.6]] },
  ],
  '0106': [
    // Hitmonlee
    { anim: 'Kick', type: 'fighting', power: 40, hits: [[4, 0.4, 0.5], [5, 0.6, 2.8]], push: true },
    { anim: 'Attack', type: 'fighting', power: 30, hits: [[4, 1, 2]] },
    { anim: 'Swing', type: 'normal', power: 40, hits: [[5, 1, 2.4]] },
  ],
  '0107': [
    // Hitmonchan
    { anim: 'Attack', type: 'fighting', power: 30, hits: [[5, 1, 1.6]] },
    { anim: 'Punch', type: 'fighting', power: 40, hits: [[4, 1, 2.6]], push: true },
    { anim: 'Uppercut', type: 'fighting', power: 40, hits: [[4, 1, 2.2]], up: true },
  ],
  '0214': [
    // Heracross: its horn
    { anim: 'Attack', type: 'bug', power: 40, hits: [[6, 1, 2.4]], up: true },
    { anim: 'Strike', type: 'fighting', power: 40, hits: [[4, 1, 2.4]] },
    { anim: 'Slam', type: 'normal', power: 40, hits: [[6, 1, 3]], push: true },
  ],
  '0237': [
    // Hitmontop: spinning on its head
    { anim: 'Twirl', type: 'fighting', power: 40, hits: [[4, 0.3, 0.4], [7, 0.3, 0.4], [10, 0.4, 2.4]] },
    { anim: 'QuickStrike', type: 'fighting', power: 40, hits: [[7, 1, 2.6]], push: true },
    { anim: 'Swing', type: 'normal', power: 30, hits: [[5, 1, 2.2]] },
  ],
  '0254': [
    // Sceptile: the blades on its arms, its tail
    { anim: 'Strike', type: 'grass', power: 40, hits: [[4, 1, 2.4]] },
    { anim: 'Attack', type: 'normal', power: 30, hits: [[4, 1, 2]] },
    { anim: 'Swing', type: 'dragon', power: 40, hits: [[5, 1, 2.8]], push: true },
  ],
  '0392': [
    // Infernape
    { anim: 'Strike', type: 'fighting', power: 40, hits: [[4, 1, 2.4]] },
    { anim: 'MultiStrike', type: 'fighting', power: 40, hits: [[4, 0.3, 0.4], [7, 0.3, 0.4], [10, 0.4, 2.4]] },
    { anim: 'Swing', type: 'fire', power: 40, hits: [[5, 1, 2.8]], push: true, fx: 'fire' },
  ],
  '0448': [
    // Lucario
    { anim: 'Strike', type: 'fighting', power: 40, hits: [[4, 1, 2.6]], push: true },
    { anim: 'RearUp', type: 'fighting', power: 40, hits: [[4, 1, 2.2]], up: true },
    { anim: 'Swing', type: 'steel', power: 40, hits: [[5, 1, 2.4]] },
  ],
  '0658': [
    // Greninja
    { anim: 'Attack', type: 'dark', power: 40, hits: [[4, 1, 2.4]] },
    { anim: 'QuickStrike', type: 'normal', power: 30, hits: [[4, 1, 1.8]] },
    { anim: 'Swing', type: 'water', power: 40, hits: [[5, 1, 2.6]], push: true },
  ],
  '0701': [
    // Hawlucha
    { anim: 'Kick', type: 'fighting', power: 40, hits: [[4, 1, 2.8]], push: true },
    { anim: 'Attack', type: 'flying', power: 40, hits: [[5, 1, 2.2]], up: true },
    { anim: 'Swing', type: 'normal', power: 30, hits: [[5, 1, 2.2]] },
  ],
  '0727': [
    // Incineroar: a wrestler, its arms spread in a lariat
    { anim: 'Ricochet', type: 'dark', power: 40, hits: [[5, 0.3, 0.4], [9, 0.3, 0.4], [14, 0.4, 3]], push: true },
    { anim: 'Punch', type: 'fighting', power: 40, hits: [[4, 1, 2.4]] },
    { anim: 'Kick', type: 'fire', power: 40, hits: [[7, 1, 2.8]], push: true, fx: 'fire' },
  ],
}; // prettier-ignore

/** Their forms with sprites of their own, beside the plain one: Megas, females and other colours. */
const PB_BW_FORMS = {
  '0057': ['0057-0001'],
  '0106': ['0106-0001'],
  '0214': ['0214-f', '0214-0002', '0214-0002-f'],
  '0254': ['0254-0001'],
  '0448': ['0448-0001', '0448-0003'],
  '0701': ['0701-0001', '0701-0002'],
};

for (const [dex, strikes] of Object.entries(PB_BW_STRIKES))
  for (const form of [dex, ...(PB_BW_FORMS[dex] || [])])
    PB_BASIC_ATTACKS[form] = { strikes, reach: 36, quick: { 'dash-in': 'Walk', chase: 'Walk' } };
