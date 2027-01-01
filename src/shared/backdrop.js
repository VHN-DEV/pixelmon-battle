// The menu's backdrop: bot battles playing behind the page on a canvas, one after another, with a growing pool of Pokémon (2 at
// first, one more each battle, up to 8). Off on Save-Data or 2G/3G connections, and for good when the device draws it too slowly;
// with reduced motion, one still frame of a battle.

/** count items of list picked at random, without repeats. */
const pickRandom = (list, count) => {
  const remaining = list.slice(),
    picked = [];
  for (; picked.length < count && remaining.length;) picked.push(remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]);
  return picked;
};
/**
 * Starts the backdrop on a canvas. engine: the PB Ranked engine's module (battles, assets, roster, arenas). isActive(): whether to
 * play now. pickScene(): an optional { arena, team } to show instead of a random battle. Returns { stop(), forget() }.
 */
function startBackdrop(canvas, engine, { active: isActive, trainers, scene: pickScene = () => null }) {
  const connection = navigator.connection;
  if (connection?.saveData || /(^|-)2g|3g/.test(connection?.effectiveType || ''))
    return {
      stop() {},
      forget() {},
    };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches,
    monPool = pickRandom(engine.ROSTER, 2);
  let battleCount = 0,
    battle = null,
    draw = null,
    endedAt = null,
    lastTime = 0,
    stepTime = 0,
    lastDrawAt = 0,
    slowDraws = 0,
    drawCount = 0,
    isOff = false,
    isStarting = false;
  // covers the window with the battle, the engine's HUD strip pushed out of view at the top
  function fitToScreen() {
    const width = canvas.width,
      height = canvas.height,
      hudHeight = engine.LAYOUT.hudH,
      scale = Math.max(innerWidth / width, innerHeight / (height - hudHeight));
    Object.assign(canvas.style, {
      width: `${width * scale}px`,
      height: `${height * scale}px`,
      left: `${(innerWidth - width * scale) / 2}px`,
      top: `${-hudHeight * scale + (innerHeight - (height - hudHeight) * scale) / 2}px`,
    });
  }
  addEventListener('resize', fitToScreen);
  // a new battle between two random trainers: the scene asked for if it is valid, otherwise two Pokémon of the pool
  async function startBattle() {
    ((isStarting = true),
      battleCount++ &&
        monPool.length < 8 &&
        monPool.push(
          pickRandom(
            engine.ROSTER.filter((species) => !monPool.includes(species)),
            1,
          )[0],
        ));
    const scene = pickScene(),
      chosenScene =
        scene &&
        engine.ARENAS.some((arenaInfo) => arenaInfo.key === scene.arena) &&
        Array.isArray(scene.team) &&
        scene.team.length &&
        scene.team.every((species) => engine.ROSTER.includes(species))
          ? scene
          : null,
      trainerPair = pickRandom(trainers, 2),
      arena = chosenScene
        ? chosenScene.arena
        : pickRandom(
            engine.ARENAS.map((arenaInfo) => arenaInfo.key),
            1,
          )[0],
      teams = chosenScene
        ? [
            chosenScene.team,
            pickRandom(
              engine.ROSTER.filter((species) => !chosenScene.team.includes(species)),
              chosenScene.team.length,
            ),
          ]
        : pickRandom(monPool, 2).map((species) => [species]),
      allSpecies = teams.flat(),
      sides = [0, 1].map((side) => ({
        name: side ? 'Blue' : 'Red',
        trainer: trainerPair[side],
        mons: teams[side],
        gimmick: null,
        bot: true,
        level: 3,
      }));
    try {
      await Promise.all([engine.loadRankedAssets(allSpecies), engine.loadTrainers(trainerPair), engine.loadArena(arena)]);
      const assets = await engine.loadRankedAssets([]);
      if (!isActive()) {
        isStarting = false; // (the menus have gone while it loaded)
        return;
      }
      if (
        ((battle = engine.createBattle(assets, 1 + Math.floor(Math.random() * 2 ** 30), sides, arena)),
        (draw = engine.makeView(canvas, battle, {
          hud: false,
        })),
        fitToScreen(),
        (endedAt = null),
        reducedMotion)
      ) {
        for (let tick = 0; tick < 900 && !battle.done; tick++) engine.stepRanked(battle);
        draw();
      }
      canvas.classList.add('on');
    } catch (error) {
      (console.warn('backdrop battle failed', error), (isOff = true));
    }
    isStarting = false;
  }
  // 60 battle steps a second (at most 4 a frame), drawn about 30 times a second; fades out 2.5 s after the battle is over
  function animate(time) {
    if (isOff) return;
    requestAnimationFrame(animate);
    const elapsed = Math.min(100, time - lastTime);
    if (((lastTime = time), reducedMotion || isStarting || document.hidden || !isActive())) return;
    if (!battle) {
      startBattle();
      return;
    }
    stepTime += elapsed;
    let steps = Math.floor(stepTime / (1e3 / 60));
    stepTime -= steps * (1e3 / 60);
    for (let step = 0; step < Math.min(steps, 4); step++) battle.done ? (battle.step(), (endedAt ??= time)) : engine.stepRanked(battle);
    if (endedAt != null && time - endedAt > 2500) {
      (canvas.classList.remove('on'),
        (endedAt = 1 / 0),
        setTimeout(() => {
          battle = null;
        }, 900));
      return;
    }
    if (time - lastDrawAt < 31) return;
    lastDrawAt = time;
    const drawStart = performance.now();
    draw();
    const drawMs = performance.now() - drawStart;
    // more than 60 of the first 600 draws over 14 ms: too slow, the backdrop stays off
    ++drawCount < 600 &&
      drawMs > 14 &&
      ++slowDraws > 60 &&
      ((isOff = true), canvas.classList.remove('on'), console.info('backdrop off: this device draws it too slowly'));
  }
  return (
    reducedMotion
      ? startBattle()
      : requestAnimationFrame((time) => {
          ((lastTime = time), animate(time));
        }),
    {
      stop: () => {
        ((isOff = true), canvas.classList.remove('on'));
      },
      /** Lets go of the battle shown, its sheets too; the next one begins when it is to play again. */
      forget: () => {
        battle = draw = null;
        if (!reducedMotion) canvas.classList.remove('on');
      },
    }
  );
}
export { startBackdrop };
