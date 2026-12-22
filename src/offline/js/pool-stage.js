// What the two fields of the water arena share, the grass pitch (pool-pitch.js) and the pool under it (pool.js): the plan for the battle
// they are in (pool-plan.js), its trainers' places, and the painting of its floor out to the stadium's wall (pool-paint.js).
import { floorPainting } from '/offline/js/pool-paint.js';
import { planPool } from '/offline/js/pool-plan.js';

/** Where the trainers stand, along the arena, part of its length: one alone on the stand, two or three on the deck beside the pool. */
const TRAINER_AT = { alone: 0.045, together: 0.027 };

/** The teams with a trainer there: the engine fills the empty seats of uneven sides with ghosts. */
export const teamsOf = b => b.teams.filter(team => !team.rkGhost);

/** The plan for the arena as it is held now: a ball for each team, as far across it as the engine has the team's Pokémon come out. */
export function planOf(b) {
  const { W, H } = b, upright = H > W;
  return planPool(W, H, teamsOf(b).map(({ side, spawn }) => ({ side, across: upright ? spawn.x / W : spawn.y / H })));
}

/** The painting of the arena's floor, open or closed, in steps: see floorPainting. */
export function paintingOf(b, plan, isOpen) {
  const stadium = b.silverconf;
  return floorPainting(plan, stadium?.S ? (x, y) => stadium.place(x, y).d : (x, y) => Math.max(0, -x, -y, x - plan.width, y - plan.height), isOpen);
}

/** The trainers go to their places. */
export function placeTrainers(b, plan) {
  const teams = teamsOf(b), upright = plan.height > plan.width;
  for (const { side, tr } of teams) {
    const alone = teams.filter(team => team.side === side).length === 1, along = (alone ? TRAINER_AT.alone : TRAINER_AT.together) * plan.long;
    if (upright) tr.y = side ? along + 8 : plan.height - along; else tr.x = side ? plan.width - along : along;
  }
}
