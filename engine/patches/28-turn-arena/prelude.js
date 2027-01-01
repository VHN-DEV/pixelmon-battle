// Engine patch 28-turn-arena: a 2D battle's arena turns with the phone. Every arena has a wide layout and an upright one
// (02-mon-size); the engine builds the one a battle starts on, once. battle.pbTurnArena() builds the other one in the middle of the
// battle and moves everything on the floor to the matching place: the wide arena's left end is the upright one's bottom.
// The page calls it between two moves when the phone is turned (src/offline/js/main.js), and turns its own field with it (field.js).

/** A visual that lasts this long or longer, or has no end, is part of the battle (hazards, weather); a shorter one is a move's, ticks. */
var PB_LASTING_VISUAL_TICKS = 900;

/**
 * The matching place on the arena held the other way.
 * @param {{x: number, y: number}} spot  a place on the arena as it was
 * @param {{W: number, H: number}} from  that arena's size
 * @param {{W: number, H: number}} to    the turned arena's size
 * @param {boolean} upright              whether the turned arena is the upright one
 * @returns {{x: number, y: number}}
 */
function pbTurnedSpot({ x, y }, from, to, upright) {
  return upright
    ? { x: (y / from.H) * to.W, y: (1 - x / from.W) * to.H }
    : { x: (1 - y / from.H) * to.W, y: (x / from.W) * to.H };
}

/** Everything on the floor of a battle that keeps its own place, each once; the trainers have their places in each layout instead. */
function pbThingsOnFloor(battle) {
  let { fighters, teams, fx, texts, lights, props, spikes, toxicSpikes, stealthRock, rkTerrains, impact, cam, _b20Web, _b10dWeb, pbBlaze, pbDust, pbWalls, pbPuddles } = battle;
  let things = [fighters, teams.map(({ mons }) => mons), fx.list, texts, lights, props.puddles, props.frost, props.crates,
    spikes, toxicSpikes, rkTerrains, impact, cam, _b20Web, _b10dWeb, pbBlaze?.fires, pbBlaze?.ashes, pbDust?.clouds,
    pbWalls?.walls.map(({ ends }) => ends), pbPuddles].flat(3);
  let rocks = (stealthRock || []).filter(Boolean);
  return { spots: new Set(things.filter((thing) => Number.isFinite(thing?.x) && Number.isFinite(thing.y))), rocks };
}

/** A Pokémon's own directions turned as the arena is: where it faces, walks and is knocked to; its leftover afterimages go. */
function pbTurnFighter(fighter, upright) {
  let side = upright ? 1 : -1;
  [fighter.mvx, fighter.mvy] = [side * fighter.mvy, -side * fighter.mvx];
  [fighter.kvx, fighter.kvy] = [side * fighter.kvy, -side * fighter.kvx];
  fighter.face(fighter.ang - (side * Math.PI) / 2);
  Object.assign(fighter, { trail: [], dodge: null, hoverTarget: null });
}

/** The marks moves left on the old floor (decals: scorches, cracks), drawn turned onto the new one's. */
function pbTurnMarks(old, next, upright) {
  let { g, W, H } = next, across = W / old.H, along = H / old.W;
  let turned = (marks) => {
    old.g.putImageData(marks, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.imageSmoothingEnabled = false;
    upright ? g.setTransform(0, -along, across, 0, 0, H) : g.setTransform(0, along, -across, 0, W, 0);
    g.drawImage(old.canvas, 0, 0);
    g.restore();
    return g.getImageData(0, 0, W, H);
  };
  next.pbKept = turned(old.pbKept || old.img);   // (what stays of them: patch 99)
  next.img = turned(old.img);
  Object.assign(next, { pbFades: old.pbFades, pbFading: old.pbFades > 0 ? { left: 0, top: 0, right: W, bottom: H } : null });
}

/**
 * The trainers, and where their Pokémon come out, in their places on the arena as it is now (the engine's own, two a side: L90, XE0);
 * one alone on its side, or the third of three, in the middle of it.
 */
function pbPlaceTrainers({ teams, W, H }) {
  let trainers = L90(W, H), spawns = XE0(W, H);
  for (let team of teams) {
    let { side, slot = 0 } = team, place = side * 2 + (slot % 2), { x, y, face } = trainers[place];
    let alone = teams.filter((mate) => mate.side === side && !mate.rkGhost).length === 1;
    let middle = alone || slot === 2 ? (F0.landscape ? { y: H / 2 } : { x: W / 2 }) : {};
    Object.assign(team.tr, { x, y, face }, middle);
    Object.assign(team.spawn, { x: spawns[place].x, y: spawns[place].y }, middle);
  }
}

/**
 * Turns a battle's arena to its other layout, moves going on given up (call it between two moves). Not for a free-for-all, whose
 * arena is square, with places of its own.
 * @param {object} battle  a ranked battle (rkL: its layout, rkArena: its arena)
 * @returns {(spot: {x: number, y: number}) => {x: number, y: number}} where a place of the old arena is on the new one
 */
function pbTurnArena(battle) {
  let { rkL: layout, rkArena: arena, W, H, decals, lumiconf } = battle, upright = layout.landscape;
  let [own, other] = upright ? [XP[arena], pbUprightLayouts[arena]] : [pbUprightLayouts[arena], XP[arena]], scale = W / own.worldW;
  battle.fighters.forEach((fighter) => fighter && battle.abort(fighter));
  for (let visual of battle.visuals) if (visual.life && visual.life < PB_LASTING_VISUAL_TICKS) visual.draw = () => {};
  Object.assign(battle, { threats: [], camScript: null });
  Object.assign(layout, structuredClone(other), { W: layout.W, H: layout.H, worldW: Math.round(other.worldW * scale), worldH: Math.round(other.worldH * scale) });
  Object.assign(F0, structuredClone(layout));
  Object.assign(battle, { W: layout.worldW, H: layout.worldH });
  if (lumiconf) lumiconf.keepOn = () => {};   // (the old stage's edge; the new one holds them on itself)
  battle.pbLayArena();
  pbTurnMarks(decals, battle.decals, upright);
  battle.pbLava?.end();
  pbPlaceTrainers(battle);
  let { spots, rocks } = pbThingsOnFloor(battle), turned = (spot) => pbTurnedSpot(spot, { W, H }, battle, upright);
  for (let spot of spots) Object.assign(spot, turned(spot));
  for (let rock of rocks) ({ x: rock.cx, y: rock.cy } = turned({ x: rock.cx, y: rock.cy }));
  new Set([...battle.fighters, ...battle.teams.flatMap(({ mons }) => mons)]).forEach((fighter) => fighter && pbTurnFighter(fighter, upright));
  battle.camSnap = true;
  return turned;
}
