// Typhlosion's and Hisuian Typhlosion's looks of their moves (engine patch 91-typhlosion-moves) in the engine, in headless Chrome: they hit
// as hard and do the same as the engine's, on them and on nobody else; they are played in the sheets' poses, also those that only act out
// the engine's own playing; all of them end and leave their user as it was, also when they are broken off midway; the Altcolor skin plays
// them too. And the two moves the engine lacked, Incinerate and Inferno, do what they say.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'), roster = require('../../public/roster.json');
const POSES = { typhlosion: sheets['0157s'].anims, typhlosionHisui: sheets['0157hs'].anims, typhlosionaltcolor: sheets['0157s'].anims };
const NEW = ['Incinerate', 'Inferno'];
const DRAWN = ['Eruption', 'Overheat', 'Lava Plume', 'Blast Burn', 'Fire Spin', 'Flame Wheel', 'Flare Blitz', 'Flame Charge', 'Focus Punch', 'Dynamic Punch', 'Fire Punch', 'Shadow Ball', 'Shadow Claw', 'Infernal Parade'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/91-typhlosion-moves/acted-looks.js'), 'utf8');
const acts = new Function('PB_TY_LOOKS', 'PB_TY_HISUI_LOOKS', 'pbDcActing', 'pbBzHasPoses', 'pbBzTurnsTo', `${source}; return { typhlosion: PB_TY_ACTS, typhlosionHisui: { ...PB_TY_ACTS, ...PB_TY_HISUI_ACTS } };`)({}, {}, () => {}, () => {}, () => {}); // prettier-ignore
const known = (key) => roster.find((entry) => entry.key === key).pool.map(({ name }) => name);
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): `id` played once, chance: what every throw of the dice says. blows: the damage of each.
function blowsInPage(form, id, chance) {
  const set = window.duel(form, id, { chance }), { b, foe } = set, blows = [], hit = b.hit;
  b.hit = (from, to, ...rest) => {
    const before = foe.hp, dealt = hit.call(b, from, to, ...rest);
    if (to === foe) blows.push(before - foe.hp);
    return dealt;
  };
  return { ...window.play(set, set.moves[0]), blows };
}

// Runs inside the page (sent as source text): `id` (Focus Punch, Counter), its user struck before it strikes itself.
function struckInPage(form, id) {
  const { b, user, foe, moves } = window.duel(form, id), poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 500; i++) {
    b.step();
    poses.add(user.anim);
    if (i === 20) b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp };
}

test('the parts of poses that act out a move are there', () => {
  for (const [form, table] of Object.entries(acts))
    for (const [name, moveActs] of Object.entries(table))
      for (const act of Array.isArray(moveActs) ? moveActs : Object.values(moveActs).flat()) {
        assert.ok(0 in act, `${name}: something to do from the start`);
        for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < POSES[form][pose]?.durations.length, `${form}'s ${name}: ${pose} ${first}-${last}`);
      }
});

test("Typhlosion's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["typhlosion", "typhlosionHisui", "typhlosionaltcolor", "torkoal"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (form, names) => {
    const page = await duels(), { missing, moves } = (await page.evaluate(`(${playAll})(["${form}"], ["${form}"], ${JSON.stringify(names)})`))[form];
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], `${form} can learn them all`);
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      const what = `${form}'s ${name}`;
      assert.ok(ended, `${what} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${what} leaves it as it was`);
      assert.ok(poses.some((pose) => pose in POSES[form]), `${what}: ${poses}`);
      if (DRAWN.includes(name) || NEW.includes(name)) assert.ok(damage > 0, `${what} strikes`);
      assert.equal(own, DRAWN.includes(name) || NEW.includes(name) || (form === 'typhlosionHisui' && name === 'Will-O-Wisp'), `${what} is drawn anew`);
      assert.deepEqual(now, then, `${what} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${what} is`);
    }
  };
  /** The moves of `form` that have a look here. */
  const looksOf = (form) => [...new Set([...DRAWN, ...NEW, ...Object.keys(acts[form])])].filter((name) => name !== 'Counter' && known(form).includes(name)); // (that one waits for a blow: below)
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () => Promise.all([...parts(looksOf('typhlosion'), 4).map((names) => playsThem('typhlosion', names)), playsThem('typhlosionaltcolor', ['Eruption', 'Inferno', 'Shadow Claw', 'Rollout'])]));
    await t.test("and Hisui's in its own", () => Promise.all(parts(looksOf('typhlosionHisui'), 4).map((names) => playsThem('typhlosionHisui', names))));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const compare = async (form, names) => {
        const page = await duels(), compared = await page.evaluate(`(${compareLooks})("${form}", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([engine, own], isLucky) => {
            const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${form}'s ${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
            assert.deepEqual(ownEffects, effects, what);
          });
        return page;
      };
      const [page] = await Promise.all([
        compare('typhlosion', DRAWN.filter((name) => name !== 'Eruption' && name !== 'Infernal Parade')),
        compare('typhlosionHisui', ['Eruption', 'Infernal Parade', 'Shadow Ball', 'Flame Wheel', 'Will-O-Wisp']),
      ]);
      // (Typhlosion's own Eruption struck with its stated power, 150, and its rocks on top of that)
      const { Eruption: [[engine, own]] } = await page.evaluate(`(${compareLooks})("typhlosion", ["Eruption"])`); // prettier-ignore
      assert.ok(own.damage > engine.damage * 0.5 && own.damage <= engine.damage, `${own.damage} of ${engine.damage}`);
      assert.equal(await page.evaluate(`!!window.duel('torkoal', 'torkoal:Overheat').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('Incinerate strikes three times, Inferno burns whatever it catches; a blow breaks its focus, and is countered', async () => {
      const page = await duels(), blowsOf = (form, id, chance) => page.evaluate(`(${blowsInPage})("${form}", "${id}", ${chance})`);
      const incinerate = await blowsOf('typhlosion', 'pbTyphlosionMoves:Incinerate', false), inferno = await blowsOf('typhlosionHisui', 'pbTyphlosionMoves:Inferno', true), weakest = await blowsOf('typhlosionHisui', 'pbTyphlosionMoves:Inferno', false);
      assert.equal(incinerate.blows.filter((damage) => damage > 0).length, 3);
      assert.equal(inferno.status, 'brn');
      const total = ({ blows }) => blows.reduce((sum, damage) => sum + damage), ratio = total(await blowsOf('typhlosionHisui', 'typhlosionHisui:Eruption', false)) / total(weakest);
      assert.ok(ratio > 1.3 && ratio < 1.7, `Eruption, 150, to Inferno, 100: ${ratio}`);
      const struck = (id) => page.evaluate(`(${struckInPage})("typhlosion", "${id}")`), focus = await struck('breloomNM:Focus Punch'), counter = await struck('lycanrocM:Counter');
      assert.ok(focus.ended && focus.poses.includes('Reeling'), `${focus.poses}`);
      assert.equal(focus.damage, 0);
      assert.ok(counter.ended && counter.damage > 0 && counter.poses.includes('GuardStand'), `${counter.poses}: ${counter.damage}`);
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
