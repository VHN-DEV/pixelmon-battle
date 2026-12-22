// The grass pitch that closes the pool of the water arena at first (pool-plan.js): a battle begins on it, and it opens in the middle of
// the battle (pool-change.js). Its rules are the grass field's: field.js keeps one of these as long as the battle is on it, and asks it
// for the floor.
import { FieldGrid, GROUND } from '/offline/js/field-grid.js';
import { atOnce, layFloor } from '/offline/js/pool-paint.js';
import { deckAt, deepAt } from '/offline/js/pool-plan.js';
import { paintingOf, placeTrainers, planOf, teamsOf } from '/offline/js/pool-stage.js';

export class PitchArena {
  /** @param {object} b the engine's battle, just made */
  constructor(b) {
    this.b = b;
    this.layOut();
    const { plan } = this, grid = (this.grid = new FieldGrid(plan.width, plan.height, GROUND.GRASS));
    grid.forEachIn(0, 0, grid.width, grid.height, (column, row, index) => {
      const x = column + 0.5, y = row + 0.5;
      if (deepAt(plan, x, y) >= 0 && deckAt(plan, x, y) >= 0) grid.cells[index] = GROUND.LAND;   // (over the deep water there is grass only)
    });
    grid.keepLaid();
    for (const { mons, spawn } of teamsOf(b)) for (const mon of mons) if (mon.hidden !== false) Object.assign(mon, spawn);
  }

  /** The floor painted, the trainers in their places, and a team's Pokémon to come out where its ball floats later: at the start, and when the arena has turned. */
  layOut() {
    const { b } = this, plan = (this.plan = planOf(b));
    this.painting = atOnce(paintingOf(b, plan, false));
    this.picture = null;
    layFloor(b.ground, this.painting);
    placeTrainers(b, plan);
    teamsOf(b).forEach((team, i) => { const { x, y } = plan.platforms[i]; team.spawn = { x, y }; });
  }

  /** The floor as a picture arena's (field-paint.js, paintOnPicture), for what fire leaves on the grass. */
  get sheet() {
    const { painting, plan: { width, height } } = this;
    return (this.picture ??= {
      picture: painting.getContext('2d').getImageData((painting.width - width) / 2, (painting.height - height) / 2, width, height),
      painted: new Uint8Array(width * height),
    });
  }
}
