// Asterra's trainer rematches (the post-game plan's r_rematch; Sondre 2026-12-09, his own design, and 2026-12-11 "Yes, all of part 2"):
//   - EVERY trainer you have beaten can be fought again, as often as you like: leave the area, come back, talk to them
//     (the page keeps who you have fought on this visit; the server only checks the trainer was beaten and the tier)
//   - their power steps up at Gym 3 (tier 1), Gym 5 (tier 2), Gym 7 (tier 3) and the Champion (tier 4): the same team, grown up
//     (levels shifted so the top one reaches the tier's level, evolved when it would have by then)
//   - at tier 4 the gym leaders, the Elite Four, Calder, Wren and the veterans bring a Mega or G-Max Pokémon (GIMMICK below)
// Trainers that leave the map once beaten (hideBeaten: the rival's story battles, the bosses) are not here to rematch; Wren has a
// post-game spot of their own on Farwind (rival_farwind). The Elite Four and Calder keep their own "League again" rounds
// (server/adventure.mjs), now with the tier-4 gimmick.

export const TIER_AT = [null, 3, 5, 7]; // badges for tiers 1-3; tier 4 is the Hall of Fame
export const TIER_TOP = [0, 28, 41, 49, 64]; // the top level of a rematch team at each tier (a gym leader +2)
// the rematch tier a save has reached: 4 after the Hall of Fame, else by badges (0 to 3)
export const tierOf = (save) => (save?.flags?.hallOfFame ? 4 : [3, 2, 1].find((tier) => (save?.badges?.length || 0) >= TIER_AT[tier]) || 0);
export const TIER_NAME = ['', 'stronger', 'much stronger', 'at their best', 'at full power'];

// tier 4: who brings a Mega or G-Max, and, when nothing on their team can, the ace they bring in (it takes the lowest one's place)
export const GIMMICK = {
  leader_tamsin: 'altariaL',
  leader_bram: 'butterfree',
  leader_maris: 'blastoise',
  leader_thorne: 'garchomp',
  leader_ashby: 'houndoomSP',
  leader_vale: 'aggron',
  leader_seren: 'gardevoir',
  leader_isolde: 'glalieNM',
  elite_petra: 'tyranitar',
  elite_morrow: 'gengar',
  elite_bryn: 'lucario',
  elite_ottilie: 'dragoniteL',
  champion_calder: 'charizard',
  rival_farwind: 'garchomp',
  vet_rook: 'metagross',
  vet_ines: 'lapras',
  vet_teo: 'sceptile',
  vet_maple: 'machamp',
  vet_nadia: 'absolNM',
  vet_otto: 'snorlax',
};

// a rematch team for trainer id at tier: [{ key, level, moves?, item? }] -> { team, gimmick, evolved }
// T: the trainer; team: its resolved team; leader: its gym order (1-8) or 0
// D: { EVOLVE, STONES, have, canMega(k) -> 'mega' | 'alt' | null, canGmax(k) -> bool }
export function rematchTeam(id, team, tier, leader, D) {
  const top = Math.max(...team.map((mon) => mon.level));
  let target = TIER_TOP[tier] + (leader ? 2 : 0);
  if (tier === 4 && leader) target = Math.max(top + 20, 64 + leader); // (gym leaders at full power: Lv 65 to 72, as their old Hall of Fame rematch)
  const levelsUp = Math.max(0, target - top);
  const grown = team.map((mon) => {
    const level = Math.min(100, mon.level + levelsUp);
    let key = mon.key,
      steps = 0;
    for (; steps < 3; steps++) {
      // evolve as it would have by this level (by level; by stone at tier 3 and up)
      const evolution = D.EVOLVE[key];
      if (evolution?.level && level >= evolution.level && D.have(evolution.to)) {
        key = evolution.to;
        continue;
      }
      if (tier >= 3 && D.STONES[key]) {
        const to = Object.values(D.STONES[key]).find((evolvedKey) => D.have(evolvedKey));
        if (to) {
          key = to;
          continue;
        }
      }
      if (tier >= 3 && evolution?.to && !evolution.level && D.have(evolution.to)) {
        key = evolution.to;
        continue;
      } // (friendship, trade, time: by tier 3 it has happened)
      break;
    }
    return { ...mon, key, level, ...(key !== mon.key ? { evolvedFrom: mon.key } : {}) };
  });
  let gimmick = null;
  if (tier === 4 && GIMMICK[id]) {
    const fits = (key) => D.canMega(key) || D.canGmax(key);
    // the team's highest-level Pokémon that can Mega Evolve or Gigantamax
    let slot = grown
      .map((mon, index) => [mon, index])
      .filter(([mon]) => fits(mon.key))
      .sort((a, b) => b[0].level - a[0].level)[0]?.[1];
    if (slot == null && D.have(GIMMICK[id])) {
      // the ace comes in for the lowest
      slot = grown.reduce((lowest, mon, index) => (mon.level < grown[lowest].level ? index : lowest), 0);
      grown[slot] = { key: GIMMICK[id], level: Math.max(...grown.map((mon) => mon.level)), ace: true };
    }
    if (slot != null && fits(grown[slot].key)) {
      const megaKind = D.canMega(grown[slot].key);
      // (a G-Max is sent as kind 'mega' too, with form 'gmax')
      gimmick = megaKind
        ? { kind: 'mega', mon: slot, ...(megaKind === 'alt' ? { form: 'alt' } : {}) }
        : { kind: 'mega', mon: slot, form: 'gmax' };
    }
  }
  return { team: grown, gimmick };
}
