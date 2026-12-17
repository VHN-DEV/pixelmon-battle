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
export const tierOf = (s) => (s?.flags?.hallOfFame ? 4 : [3, 2, 1].find((t) => (s?.badges?.length || 0) >= TIER_AT[t]) || 0);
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
  const top = Math.max(...team.map((e) => e.level));
  let target = TIER_TOP[tier] + (leader ? 2 : 0);
  if (tier === 4 && leader) target = Math.max(top + 20, 64 + leader); // (gym leaders at full power: Lv 65 to 72, as their old Hall of Fame rematch)
  const up = Math.max(0, target - top);
  const out = team.map((e) => {
    const level = Math.min(100, e.level + up);
    let key = e.key,
      n = 0;
    for (; n < 3; n++) {
      // evolve as it would have by this level (by level; by stone at tier 3 and up)
      const ev = D.EVOLVE[key];
      if (ev?.level && level >= ev.level && D.have(ev.to)) {
        key = ev.to;
        continue;
      }
      if (tier >= 3 && D.STONES[key]) {
        const to = Object.values(D.STONES[key]).find((k) => D.have(k));
        if (to) {
          key = to;
          continue;
        }
      }
      if (tier >= 3 && ev?.to && !ev.level && D.have(ev.to)) {
        key = ev.to;
        continue;
      } // (friendship, trade, time: by tier 3 it has happened)
      break;
    }
    return { ...e, key, level, ...(key !== e.key ? { evolvedFrom: e.key } : {}) };
  });
  let gimmick = null;
  if (tier === 4 && GIMMICK[id]) {
    const fits = (k) => D.canMega(k) || D.canGmax(k);
    let i = out
      .map((e, j) => [e, j])
      .filter(([e]) => fits(e.key))
      .sort((a, b) => b[0].level - a[0].level)[0]?.[1];
    if (i == null && D.have(GIMMICK[id])) {
      // the ace comes in for the lowest
      i = out.reduce((lo, e, j) => (e.level < out[lo].level ? j : lo), 0);
      out[i] = { key: GIMMICK[id], level: Math.max(...out.map((e) => e.level)), ace: true };
    }
    if (i != null && fits(out[i].key)) {
      const m = D.canMega(out[i].key);
      gimmick = m ? { kind: 'mega', mon: i, ...(m === 'alt' ? { form: 'alt' } : {}) } : { kind: 'mega', mon: i, form: 'gmax' };
    }
  }
  return { team: out, gimmick };
}
