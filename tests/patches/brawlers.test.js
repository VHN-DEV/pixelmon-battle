// Pokémon that fight with their bodies (engine patch 96-brawlers): their strikes fall on frames their sprites have; two of them that meet
// box, in headless Chrome: they block and strike by turns, one blow in all hurts, and one that can catches it and throws the other. And they
// stop attacks with their bodies: they swat balls away, and catch a foe that comes at them.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

const root = path.join(__dirname, '../..');
const BASIC = new Function(
  `const PB_BASIC_ATTACKS = {}; ${fs.readFileSync(path.join(root, 'engine/patches/96-brawlers/prelude.js'), 'utf8')}; return PB_BASIC_ATTACKS;`,
)();

test("the brawlers' hits fall on frames their poses have, and deal one blow in all", () => {
  const tables = Object.assign(
    {},
    ...['assets/sprites', 'adventure'].map((folder) =>
      JSON.parse(fs.readFileSync(path.join(root, 'public', folder, 'anims.json'), 'utf8')),
    ),
  );
  for (const [dex, { strikes, quick }] of Object.entries(BASIC)) {
    const anims = tables[dex]?.anims;
    assert.ok(anims, dex);
    for (const pose of ['Charge', ...Object.values(quick)]) assert.ok(anims[pose], `${dex} ${pose}`);
    for (const { anim, hits } of strikes.filter(({ anim }) => anims[anim])) {
      for (const [frame] of hits) assert.ok(frame < anims[anim].durations.length, `${dex} ${anim} frame ${frame}`);
      assert.ok(Math.abs(hits.reduce((all, [, part]) => all + part, 0) - 1) < 1e-9, `${dex} ${anim}`);
    }
    assert.ok(anims[strikes[0].anim], `${dex}: its first strike tells that its poses are there`);
  }
});

/** pbBodyWays and pbMeetsBlow of the patch, among stand-ins: strength is power alone, `gap` how far apart any two are. */
function parryCode({ gap = 60, ghost = false, ready = 0 } = {}) {
  const sources = ['prelude.js', 'bout.js', 'parries.js'].map((file) =>
    fs.readFileSync(path.join(root, 'engine/patches/96-brawlers', file), 'utf8'),
  );
  return new Function(
    'xGa, TI1, pbGap',
    `const PB_BASIC_ATTACKS = {}, PB_ANSWERS = {}, PB_AWAY = { Fly: [1] }, t1s = 1;
     const pbBaOf = (f) => PB_BASIC_ATTACKS[f.spec.dex], pbCanBeMet = (move) => !!move.ball, pbStrength = (f, power) => power;
     ${sources.join('\n')}; return { pbBodyWays, pbMeetsBlow };`,
  )(
    () => ({ guardReady: ready }),
    () => ghost,
    () => gap,
  );
}

/** The ways of stopping an attack with its body, of a Pokémon and a foe by the numbers of their sprites. */
function bodyWays(dex, move, { from = '0057', wide = 10, airborne = false, ...among } = {}) {
  const f = { spec: { dex }, radius: 10, airborne };
  return parryCode(among)
    .pbBodyWays({ tick: 0 }, f, { user: { spec: { dex: from }, radius: wide }, move }, 10)
    .map(({ name }) => name);
}

test('one that fights with its body stops what is not too much for it', () => {
  const ball = { name: 'Shadow Ball', ball: true, power: 80 },
    blow = { name: 'Close Combat', contact: true, power: 120 };
  assert.deepEqual(bodyWays('0214', ball), ['swat']);
  assert.deepEqual(bodyWays('0214', { ...ball, power: 130 }), [], 'a ball that is too strong');
  assert.deepEqual(bodyWays('0214', { ...ball, beam: true }), [], 'a beam');
  assert.deepEqual(bodyWays('0214', ball, { ready: 90 }), [], 'it has just guarded');
  assert.deepEqual(bodyWays('0214', blow), ['catch']);
  assert.deepEqual(bodyWays('0107', blow), [], 'one that does not grapple');
  assert.deepEqual(bodyWays('0214', { ...blow, name: 'Fly' }), [], 'one that comes from above');
  assert.deepEqual(bodyWays('0214', blow, { ghost: true }), [], 'a ghost');
  assert.deepEqual(bodyWays('0214', blow, { wide: 20 }), [], 'one much wider than itself');
  assert.deepEqual(bodyWays('0214', blow, { airborne: true }), [], 'it is in the air itself');
  assert.deepEqual(bodyWays('0214', { ...blow, name: 'Vine Whip' }, { gap: 150 }), [], 'vines from afar');
});

test('a ball that comes sooner than reckoned is swatted all the same, wherever its user is', () => {
  const { pbMeetsBlow } = parryCode({ gap: 200 }),
    [move, action, own] = [{ name: 'Aura Sphere' }, {}, {}],
    user = { action, z: 0 },
    meets = (way, does = own) => pbMeetsBlow({}, user, { action: does, pbParry: { user, action, move, way, own, met: false } }, move);
  assert.equal(meets('swat'), true);
  assert.equal(meets('swat', null), false, 'it has been broken off');
  assert.equal(meets('catch'), false, 'nobody is caught from so far away');
});

/** Two a few steps apart, one thinks; `says` answers the dice. What happens to them until both are done. Runs inside the page. */
function boxInPage([one, two], says) {
  const { b, user, foe } = window.duel(one, window.poolOf(one).slice(0, 4).map(({ id }) => id), { foes: [two] }); // prettier-ignore
  const [x, y] = [(b.bounds.minX + b.bounds.maxX) / 2, (b.bounds.minY + b.bounds.maxY) / 2];
  Object.assign(user, { x: x - 50, y });
  Object.assign(foe, { x: x + 50, y });
  const { chance } = b.rng,
    told = Object.entries(says);
  b.rng.chance = (p) => (told.find(([odds]) => +odds === p) || [0, chance.call(b.rng, p)])[1];
  for (const f of [user, foe]) f.ai.jabReady = f.ai.pbStrikeReady = 1e9; // (only a bout)
  const full = [user.hp, foe.hp],
    texts = [],
    { text } = b,
    poses = [new Set(), new Set()];
  b.text = (...at) => (texts.push(at[2]), text.apply(b, at));
  let begun = 0,
    far = 0;
  for (let n = 0; n < 400 && !(begun && !user.action && !foe.action && n > begun + 60); n++) {
    if (!begun) user.pbThink();
    b.step();
    if (!begun && user.action && foe.action) begun = n + 1;
    if (!begun) continue;
    [user, foe].forEach((f, i) => f.action && poses[i].add(f.anim));
    far = Math.max(far, Math.hypot(user.x - foe.x, user.y - foe.y));
  }
  return {
    begun,
    far,
    lost: [full[0] - user.hp, full[1] - foe.hp],
    texts,
    poses: poses.map((seen) => [...seen]),
    over: !user.action && !foe.action,
  };
}

test('two that fight with their bodies box when they meet', { timeout: 120000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["lucario"], ["primeape", "hitmonlee", "pidgeot"])`);
    const box = (pair, says) => page.evaluate(`(${boxInPage})(${JSON.stringify(pair)}, ${JSON.stringify(says)})`);
    // (0.6: whether it begins, and whether the last blow is caught; 0.35: whether two blows meet; 0.5: who strikes first)
    const thrown = await box(['lucario', 'primeape'], { 0.6: true, 0.35: false }),
      never = await box(['lucario', 'primeape'], { 0.6: false }),
      bird = await box(['lucario', 'pidgeot'], { 0.6: true }),
      kicker = await box(['lucario', 'hitmonlee'], { 0.6: true, 0.35: true, 0.5: true });
    assert.deepEqual(page.pageErrors, []);
    assert.ok(thrown.begun && thrown.over, JSON.stringify(thrown));
    assert.ok(thrown.texts.includes('CAUGHT!') && thrown.far > 60, JSON.stringify(thrown));
    assert.equal(thrown.lost.filter((hp) => hp > 0).length, 1, `one blow in all: ${thrown.lost}`);
    for (const poses of thrown.poses) assert.ok(poses.includes('Charge'), `each blocks: ${thrown.poses.join(' | ')}`);
    assert.equal(kicker.lost.filter((hp) => hp > 0).length, 1, JSON.stringify(kicker));
    assert.equal(never.begun, 0, 'now and then only');
    assert.equal(bird.begun, 0, 'one that has no such blows is left alone');
  } finally {
    server.stop();
    await chrome.close();
  }
});

/** One attacks, the other has made up its mind to stop that with its body. What happens until two seconds later. Runs inside the page. */
function parryInPage([one, name, two, way]) {
  const { b, user, foe } = window.duel(one, window.poolOf(one).find((move) => move.name === name).id, { foes: [two] }),
    x = (b.bounds.minX + b.bounds.maxX) / 2,
    y = (b.bounds.minY + b.bounds.maxY) / 2;
  b.props.crates = [];
  Object.assign(user, { x: x - 75, y });
  Object.assign(foe, { x: x + 75, y });
  user.face(0);
  foe.face(Math.PI);
  const full = [user.hp, foe.hp],
    texts = [],
    poses = new Set(),
    { text } = b;
  b.text = (...at) => (texts.push(at[2]), text.apply(b, at));
  b.rkHits.length = 0;
  window.start(b, user, foe, user.moves[0]);
  foe.ai.pbRead = { action: user.action, user, at: 0, way: { name: way, worth: 9 } };
  for (let n = 0, met = 0; n < 420 && !(met && n > met + 120); n++) {
    if (!met && !foe.action) foe.pbThink();
    b.step();
    poses.add(foe.anim);
    if (!met && foe.pbParry?.met) met = n;
  }
  return {
    poses: [...poses],
    tilts: [user.tilt || 0, foe.tilt || 0],
    lost: [full[0] - user.hp, full[1] - foe.hp],
    texts: texts.filter((says) => /[A-Z]/.test(says)),
    struck: b.rkHits.filter((hit) => hit.t === foe && !hit.miss).length,
    over: !user.action && !foe.action && !b.rkDetached?.length,
  };
}

test('a ball is swatted away, and a foe that comes close is caught and thrown', { timeout: 120000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["gengar", "lucario", "infernape", "hitmonlee"], ["machamp", "pikachu", "hawlucha", "incineroar"])`);
    const parry = (...pair) => page.evaluate(`(${parryInPage})(${JSON.stringify(pair)})`);
    for (const pair of [
      ['gengar', 'Shadow Ball', 'machamp'],
      ['lucario', 'Aura Sphere', 'pikachu'],
    ]) {
      const { lost, texts, struck, over } = await parry(...pair, 'swat');
      assert.deepEqual({ lost, texts, struck, over }, { lost: [0, 0], texts: ['SWATTED AWAY!'], struck: 0, over: true }, pair.join(' '));
    }
    const caught = await parry('infernape', 'Close Combat', 'machamp', 'catch'),
      crash = await parry('hitmonlee', 'High Jump Kick', 'hawlucha', 'catch'),
      suplex = await parry('hitmonlee', 'High Jump Kick', 'incineroar', 'catch');
    for (const { lost, texts, struck, over } of [caught, crash, suplex]) {
      assert.ok(lost[0] > 0 && lost[0] < 300, `a throw's worth, no crash landing: ${lost}`);
      assert.equal(lost[1], 0);
      assert.ok(texts.includes('CAUGHT!') && !texts.includes('MISS'), texts.join(', '));
      assert.equal(struck, 0, 'no impact for the 2.5D view to draw');
      assert.ok(over);
    }
    assert.ok(suplex.poses.includes('Suplex'), 'Incineroar throws in its own way (patch 108)');
    assert.deepEqual(suplex.tilts, [0, 0], 'the foe stands upright again');
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
