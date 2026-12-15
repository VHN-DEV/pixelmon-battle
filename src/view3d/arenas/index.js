// The 3D arenas by theme key: Mt. Silver and the stadium have their own modules, every other arena is in table.js.
// view3d/index.js calls ARENAS3D[theme]({ T: THREE, scene, W, H, edge, seed }): W × H is the battle floor, edge the average
// colour around it and seed a number made from the theme name. An arena returns margin, fog [colour, near, far] and
// update(frame, camera); some also return room, patch or floorWrap (see makeScene in scenery.js).

import { build as buildMtSilver } from '/view3d/arenas/mtsilver.js';
import { build as buildStadium } from '/view3d/arenas/stadium.js';
import { TABLE } from '/view3d/arenas/table.js';
const ARENAS3D = {
  mtsilver: buildMtSilver,
  stadium: buildStadium,
  ...TABLE,
};
export { ARENAS3D };
