// Zeraora's looks of its moves (engine patch 95-zeraora-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheets' poses, also those that only act out the engine's own playing (Mega
// Zeraora: in its own); all of them end and leave it as it was, also when they are broken off midway. Its lightning is blue.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const ANIMS = require('../../public/adventure/anims.json'), POSES = ANIMS['0807s'].anims; // prettier-ignore
const { zeraora, zeraoramega } = require('../../public/adventure/species.json');
const POOL = zeraora.pool.map(({ name }) => name);
const NEW = ['Fury Swipes'];
const STRONG = ['Plasma Fists', 'Thunder Punch', 'Slash', 'Quick Attack', 'Spark', 'Wild Charge', 'Volt Switch', 'Discharge', 'Thunder', 'Thunderbolt', 'Electro Ball'];
const DRAWN = [...STRONG, 'Thunder Wave', 'Taunt'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/95-zeraora-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_ZE_LOOKS', 'pbZrActing', `${source}; return PB_ZE_ACTS;`)({}, () => {});
/** What the engine draws yellow, and Zeraora in blue (blue-ink.js). */
const BLUE = ['togekiss:Shock Wave', 'rkMoves1127:Rising Voltage', 'rkTerrain:Electric Terrain'];
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

/** How much yellow `form` shows as it plays its move `id`, or (`isPlain`) the engine's: pixels of what is drawn, particles, light, and the ground after it. */
function yellowOf(form, id, isPlain) {
  const { engine, duel, start } = window, { b, user, foe, moves } = duel(form, isPlain ? [] : id, { chance: true });
  const canvas = Object.assign(document.createElement('canvas'), { width: b.W, height: b.H }), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const isYellow = ([r, g, blue]) => g > 0.6 * r && Math.min(r, g) > blue + 70, move = isPlain ? engine.moveObj(id) : moves[0], found = { drawn: 0, parts: 0, flash: 0 };
  start(b, user, foe, move);
  for (let i = 1; i < 200; i++) {
    b.step();
    globalThis.rkStartTerrain && (b.rkTerrains || []).forEach((zone) => (zone.r = Math.max(zone.r, 60)));
    found.parts += b.fx.list.filter(({ mv, stops }) => mv === move.name && stops.some(([, rgb]) => isYellow(rgb))).length;
    if (b.flashT > 0 && isYellow(b.flashRgb)) found.flash++;
    if (i % 4) continue;
    ctx.clearRect(0, 0, b.W, b.H);
    for (const visual of b.visuals) if (!visual.dead && (visual.mv === move.name || (b.rkTerrains?.length && visual.layer === 'ground'))) visual.draw?.(ctx, b.frame, visual.age);
    const { data } = ctx.getImageData(0, 0, b.W, b.H);
    for (let at = 0; at < data.length; at += 4) if (data[at + 3] > 40 && isYellow(data.subarray(at, at + 3))) found.drawn++;
  }
  return { ...found, tint: !!move.pbTint };
}

test('the parts of poses that act out a move are there, and every move it has but Sleep Talk is acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Array.isArray(moveActs) ? moveActs : Object.values(moveActs).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  const looks = [...NEW, ...DRAWN, ...Object.keys(ACTS), 'Sleep Talk'];
  assert.deepEqual(POOL.filter((name) => !looks.includes(name)), []);
  assert.deepEqual(looks.filter((name) => !POOL.includes(name)), []);
  assert.deepEqual(zeraoramega.pool.map(({ name }) => name).filter((name) => !looks.includes(name)), [], 'Mega Zeraora has no others');
});

test("Zeraora's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["zeraora", "zeraoramega", "heracross", "raichu"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(), plays = (form, some) => page.evaluate(`(${playAll})(["${form}"], ["zeraora"], ${JSON.stringify(some)})`); // prettier-ignore
    // (what Zeraora acts out Mega Zeraora, without the poses, plays as the engine has it)
    const played = { ...(await plays('zeraora', names)), ...(await plays('zeraoramega', names.filter((name) => !(name in ACTS)))) };
    assert.deepEqual(page.pageErrors, []);
    for (const [form, { missing, moves }] of Object.entries(played)) {
      assert.deepEqual(missing, [], `${form} can learn them all`);
      for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
        const what = `${form}: ${name}`;
        assert.ok(ended, `${what} ends`);
        for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${what} leaves it as it was`);
        if (form === 'zeraora') assert.ok(poses.some((pose) => pose in POSES), `${what}: ${poses}`);
        else assert.deepEqual(poses.filter((pose) => pose in POSES), [], `${what}: ${poses}`);
        const isDrawn = DRAWN.includes(name) || NEW.includes(name);
        if (STRONG.includes(name) || NEW.includes(name)) assert.ok(damage > 0, `${what} strikes`);
        assert.equal(own, isDrawn, `${what} is drawn anew`);
        assert.deepEqual(now, then, `${what} keeps its type, category, power and cooldown`);
        assert.deepEqual(told, now, `the pool tells what ${what} is`);
      }
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () => Promise.all(parts(POOL.filter((name) => name !== 'Sleep Talk'), 4).map(playsThem)));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const compare = async (names) => {
        const page = await duels(), compared = await page.evaluate(`(${compareLooks})("zeraora", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([engine, own], isLucky) => {
            const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
            assert.deepEqual(ownEffects, effects, what);
          });
        return page;
      };
      // (the engine plays one of two versions of Thunder Punch: 1 and 1.1 times its power)
      const [page] = await Promise.all(parts(DRAWN.filter((name) => name !== 'Thunder Punch'), 2).map(compare));
      assert.equal(await page.evaluate(`!!window.duel('raichu', 'raichu:Volt Switch').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('its lightning is blue, also what the engine draws, and that of others yellow', async () => {
      const page = await duels(), yellow = (...args) => page.evaluate(`(${yellowOf})(...${JSON.stringify(args)})`);
      for (const id of BLUE) {
        for (const form of ['zeraora', 'zeraoramega']) assert.deepEqual(await yellow(form, id), { drawn: 0, parts: 0, flash: 0, tint: true }, `${form}: ${id}`);
        const { drawn, parts: shed, tint } = await yellow('raichu', id, true);
        assert.ok(drawn + shed > 0 && !tint, `Raichu: ${id}`);
      }
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
