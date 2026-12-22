// Engine patch 46-uneven-sides: up to four trainers split over the two sides any way (1 against 2 or 3, 3 against 1...), as a Custom
// battle has them (src/offline/js/custom-battle.js).
//
// The engine seats a side's trainers in pairs (seat = slot * 2 + side) and wants every seat up to the last one taken: here the missing
// ones are filled with its own `ghost` teams, which never come out. It knew two trainers a side: where a third one stands, its colours,
// the mark at its Pokémon's feet and aiming at it are added. Where a side's trainers stand: pbPlaceTrainers, patch 28.

/**
 * The teams of a battle of places, with a ghost in each seat nobody took.
 * @param {{ side: number, slots: number[], mons: string[] }[]} teams  the list itself when no seat is empty
 */
function pbFillSeats(teams) {
  const taken = new Set(teams.flatMap(({ side, slots }) => slots.map((slot) => slot * 2 + side))),
    ghosts = [];
  for (let seat = 0; seat < Math.ceil((Math.max(...taken) + 1) / 2) * 2; seat++)
    if (!taken.has(seat)) ghosts.push({ name: '', mons: [teams[0].mons[0]], side: seat % 2, slots: [seat >> 1], bot: true, ghost: true });
  return ghosts.length ? [...teams, ...ghosts] : teams;
}

/** Once such a battle is made: its trainers and their first Pokémon in their places, and the sides named without their ghosts. */
function pbSettleSides(battle) {
  const { teams, fighters } = battle;
  if (!teams.some((team) => team.rkGhost)) return battle;
  pbPlaceTrainers(battle);
  for (const fighter of fighters) Object.assign(fighter, { x: fighter.team14.spawn.x, y: fighter.team14.spawn.y });
  battle.sideName = [0, 1].map((side) =>
    teams
      .filter((team) => team.side === side && !team.rkGhost)
      .map((team) => team.trainer)
      .join(' & '),
  );
  return battle;
}
