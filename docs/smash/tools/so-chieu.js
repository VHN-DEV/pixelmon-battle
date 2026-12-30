// Pictures of moves before and after: the engine's own look of a move (CŨ) over the look this Pokémon has in battle (MỚI), eight moments
// of each from its start to its end: <out folder>/<Move>.png. Changing the look of a move that exists needs such a picture.
// node docs/smash/tools/so-chieu.js <out folder> <species key> "<move id>[|gap in px];..." [height of a moment, px: 190]
//   e.g. node docs/smash/tools/so-chieu.js C:/tmp/so mewtwo "espeon:Shadow Ball;kyogreP:Thunder|90" 410
// The battle runs without the page, as fast as it can: a few seconds a move. The foe is a Snorlax made a Fire type, on which hardly any
// move is super effective (that would cover the look with its flash). SHINY=1: the shiny one.
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../../../tests/browser/chrome');
const { startTestServer } = require('../../../tests/browser/test-server');

const [out, species, moves, height = 190] = process.argv.slice(2);

/** Runs in the page. @returns {Promise<{url: string, said: string}>} the picture, and how long the move took and what it did, old and new */
async function compareLooks({ species, isShiny, id, gap, height }) {
  const MOMENTS = [0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.94, 1.1]; // as shares of the move's length
  const WIDTH = 260, SCALE = 0.5, LABELS = 60, TITLE = 30; // px; SCALE: of the engine's own picture, 1920 px wide
  const engine = await import('/engine.bundle.js'), { INFO } = await import('/shared/roster.js'), { installHover } = await import('/offline/js/hover.js');
  const adventure = await (await fetch('/adventure/species.json')).json(), arena = engine.ARENAS[0].key;
  const teams = [species, 'snorlax'].map((key, side) => ({
    name: key,
    trainer: ['red', 'blue'][side],
    mons: [key],
    moves: [side ? INFO[key].defaults : [id]],
    monBoons: [['ownmoves']],
    ...(!side && isShiny && { shiny: [true] }),
    gimmick: null,
    bot: false,
  }));
  if (!INFO[species]) INFO[species] = adventure[species];
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const sheets = await engine.loadRankedAssets([]);

  /** Plays the move in a battle of its own, and calls `look(user, foe, battle, true)` at each of `ticks`, and every other tick between
   *  them without the last: fire burns on only as it is drawn (engine patch 34). */
  function play(isOld, ticks, look) {
    const battle = engine.createBattle(sheets, 7, teams, arena), hover = installHover(battle);
    const step = () => (engine.stepRanked(battle, []), hover.tick());
    while (battle.frame < battle.fightStart) step();
    const [user, foe] = battle.fighters;
    for (const fighter of [user, foe]) {
      fighter.think = () => {};
      Object.assign(battle.rk.sides[fighter.side], { noAutoGuard: true, guardReady: 1e8 }); // (a guard would hide the blow)
      battle.abort(fighter);
      fighter.hp = fighter.hpShown = fighter.hpChip = fighter.maxHp = 9999;
    }
    foe.types = ['fire'];
    const move = isOld ? engine.moveObj(id) : user.moves.find(({ name }) => name === id.split(':').pop());
    const { minX, maxX, minY, maxY } = battle.bounds, apart = gap || Math.max(60, Math.min(170, (move.range[0] + move.range[1]) / 2));
    for (let i = 0; i < 60; i++) {
      Object.assign(user, { x: (minX + maxX - apart) / 2, y: (minY + maxY) / 2 });
      Object.assign(foe, { x: (minX + maxX + apart) / 2, y: (minY + maxY) / 2 });
      user.face(0);
      foe.face(Math.PI);
      step();
    }
    user.lastUsed[move.name] = battle.tick;
    user.lastMove = move;
    user.actionSerial = (user.actionSerial || 0) + 1;
    user.action = move.run(battle, user, foe, move);
    user.actionIsMove = true;
    let length = 0;
    for (let t = 1; t <= Math.max(...ticks) || user.action; t++) {
      step();
      if (user.action) length = t;
      if (ticks.includes(t) || t % 2 === 0) look(user, foe, battle, ticks.includes(t));
    }
    return { length, damage: Math.round(9999 - foe.hp) };
  }

  const picture = document.createElement('canvas'), view = document.createElement('canvas'), ctx = picture.getContext('2d'), said = [];
  picture.width = LABELS + MOMENTS.length * (WIDTH + 3);
  picture.height = TITLE + 2 * (height + 3);
  ctx.fillStyle = '#16181d';
  ctx.fillRect(0, 0, picture.width, picture.height);
  const write = (text, x, y, size, colour) => Object.assign(ctx, { font: `bold ${size}px sans-serif`, fillStyle: colour }).fillText(text, x, y);
  write(id.split(':').pop(), 10, 22, 20, '#fff');
  for (const [row, isOld] of [true, false].entries()) {
    const { length } = play(isOld, [1], () => {}), top = TITLE + row * (height + 3);
    write(isOld ? 'CŨ' : 'MỚI', 8, top + height / 2, 20, isOld ? '#ffb0a0' : '#8ef08e');
    let left = LABELS, draw = null;
    const { damage } = play(isOld, MOMENTS.map((share) => Math.max(2, Math.round(share * length))), (user, foe, battle, isMoment) => {
      draw ||= engine.makeView(view, battle, { scale: SCALE, plates: () => false, viewer: () => -1 });
      draw();
      if (!isMoment) return;
      const { x, y, z } = battle.cam, middle = [user, foe].map((f) => f.y - f.z - f.bodyH / 2).reduce((a, b) => a + b) / 2;
      const at = { x: view.width / 2 + ((user.x + foe.x) / 2 - x) * z * SCALE - WIDTH / 2, y: view.height / 2 + (middle - y) * z * SCALE - height * 0.55 };
      ctx.drawImage(view, Math.max(0, Math.min(view.width - WIDTH, at.x)), Math.max(0, Math.min(view.height - height, at.y)), WIDTH, height, left, top, WIDTH, height);
      write(user.anim, left + 4, top + 14, 12, '#ff0');
      left += WIDTH + 3;
    });
    said.push(`${isOld ? 'old' : 'new'}: ${length} ticks, damage ${damage}`);
  }
  return { url: picture.toDataURL('image/png'), said: said.join('; ') };
}

(async () => {
  const server = await startTestServer(), chrome = await launchChrome({ width: 1280, height: 800 });
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    fs.mkdirSync(out, { recursive: true });
    for (const [id, gap] of moves.split(';').map((move) => move.split('|'))) {
      const what = { species, isShiny: !!process.env.SHINY, id, gap: +gap || 0, height: +height };
      const { url, said } = await page.evaluate(`(${compareLooks})(${JSON.stringify(what)})`);
      fs.writeFileSync(path.join(out, `${id.split(':').pop().replaceAll(' ', '')}.png`), Buffer.from(url.split(',')[1], 'base64'));
      console.log(id, '-', said);
    }
    console.log('page errors:', page.pageErrors);
  } finally {
    server.stop();
    await chrome.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
