// Strength, Superpower, Focus Energy, Headbutt, High Horsepower and Fake Out without what belongs to another Pokémon (engine patch
// 118-own-strength) in the engine, in headless Chrome: only Poliwrath's belly has its swirl, only Inteleon looks through a sight, only
// Meganium drops leaves, only Rillaboom tears up grass and only Ludicolo claps green hands, and nobody else calls up Regice's ice;
// everybody else's edge shines, but in Headbutt and Fake Out, and goes out after the move, broken off too; the moves do what they did. Only
// Dugtrio and Diglett go into the ground for Sandstorm, and only Ghost types become a shadow for Lick, and only Golett and Golurk
// strike with a fist of stone in Dynamic Punch.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/**
 * Of each move: its owner, a colour only the owner's drawing has (isEarly: before it strikes; the blow has it whoever strikes), the colour of
 * the others' edge, and who else is tried: small, giant, on four legs.
 */
const MOVES = {
  'poliwrath:Strength': { owner: 'poliwrath', theirs: /^#a8701c$/, isEarly: true, rim: [255, 238, 206], users: ['pikachu', 'wailord', 'arcanine'] },
  'regiceAT:Superpower': { theirs: /^#(8aa6ff|c03a10)$/, rim: [255, 92, 60], users: ['machoke', 'sirfetchd', 'tyranitar'] },
  'inteleonM8:Focus Energy': { owner: 'inteleonM8', theirs: /^#(0a3a62|1878b8)$/, rim: [186, 228, 255], users: ['raticate', 'beedrill', 'salamence'], isStatus: true },
  'bayleefAG:Headbutt': { owner: 'meganium', theirs: /^#4e9a2a$/, users: ['pikachu', 'wailord', 'rhydon'] },
  'ludicoloNM:Fake Out': { owner: 'ludicoloNM', theirs: /^#(3a9a2a|7ad25a)$/, users: ['salazzle', 'kangaskhan', 'hitmonlee'] },
  'rillaboomL:High Horsepower': { owner: 'rillaboomL', theirs: /^#(447a2c|5a9a3a)$/, rim: [255, 158, 58], users: ['dugtrio', 'onix', 'tauros'] },
}; // prettier-ignore

// Runs inside the page (sent as source text): `species` uses the move `id` on a foe 90 px away; `breakAt`: the tick it is broken off.
function useInPage(species, id, breakAt) {
  const { b, user, foe, moves } = window.duel(species, id, { chance: true });
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: (b.bounds.minX + b.bounds.maxX) / 2 + 45, y: (b.bounds.minY + b.bounds.maxY) / 2 });
  Object.assign(user, { x: foe.x - 90, y: foe.y, maxHp: 1e5, hp: 1e5 });
  const rims = new Set(), { afterimage } = user; // prettier-ignore
  let lastRim = 0, ticks = 0; // prettier-ignore
  user.afterimage = function (rgb, life, how) {
    if (life === 2 && how?.tintA === 1) (rims.add(rgb.join()), (lastRim = ticks));
    return afterimage.call(this, rgb, life, how);
  };
  window.start(b, user, foe, moves[0]);
  const colours = new Set(), early = new Set(), canvas = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d'); // prettier-ignore
  const ink = new Proxy(canvas, {
    get: (to, name) => (typeof to[name] === 'function' ? to[name].bind(to) : to[name]),
    set: (to, name, value) => {
      if (/^(fill|stroke)Style$/.test(name)) for (const seen of foe.hp < 1e5 ? [colours] : [colours, early]) seen.add(value);
      return Reflect.set(to, name, value);
    },
  });
  // The edge as a body draws it: what is put into the canvas it is tinted on is the frame the body shows.
  const drawn = [], tinted = { width: 0, height: 0, getContext: () => ({ clearRect() {}, fillRect() {}, drawImage: (sheet, x, y) => drawn.push([x, y]) }) }; // prettier-ignore
  const plain = new Proxy(canvas, {
    get: (to, name) =>
      name === 'drawImage'
        ? () => turns.add(to.getTransform().b.toFixed(3))
        : typeof to[name] === 'function'
          ? to[name].bind(to)
          : to[name],
    set: (to, name, value) => Reflect.set(to, name, value),
  });
  let ends = 0, moved = 0, stray = 0, turns = new Set(); // prettier-ignore
  while (ticks < 400 && (user.action || ticks < ends + 40)) {
    if (ticks === breakAt) b.abort(user);
    b.step();
    ticks++;
    if (user.action) ends = ticks;
    for (const visual of b.visuals) if (visual.draw) visual.draw(ink, b.frame, visual.age ?? 0);
    const edges = user.trail.filter(({ rim }) => rim), pose = user.anim_(user.anim), shown = [user.frameIndex() * pose.w, (user.dir < pose.rows ? user.dir : 0) * pose.h]; // prettier-ignore
    if (!edges.length || edges.length < user.trail.length || user.flashT > 0) continue;
    if (edges.some(({ a, i }) => a !== pose || i !== user.frameIndex())) moved++;
    drawn.length = 0;
    turns.clear();
    const { pbPose } = user;
    user.pbPose = { turn: 0.3 }; // (leaning, as in the air: its edge leans with it)
    user.draw(plain, tinted);
    user.pbPose = pbPose;
    if (turns.size > 1 || drawn.length < edges.length || drawn.some((at) => `${at}` !== `${shown}`)) stray++;
  }
  const state = {
    alpha: user.alpha ?? 1,
    sink: user.sink || 0,
    freezeFrame: user.freezeFrame ?? null,
    hidden: !!(user.underground || user.ghost),
    melee: !!user.melee,
    tilt: user.tilt || 0,
  };
  const [all, first] = [colours, early].map((seen) => [...seen].filter((colour) => typeof colour === 'string'));
  return { ends, damage: 1e5 - foe.hp, state, rims: [...rims], lastRim, colours: all, early: first, moved, stray };
}

// Runs inside the page (sent as source text): `species` uses the move `id`; whether it was in the ground meanwhile, or could not be struck.
function isGoneInPage(species, id, breakAt) {
  const set = window.duel(species, window.poolOf(species)[0].id), { b, user } = set; // prettier-ignore
  let ends = 0, sank = false; // prettier-ignore
  const { state, damage } = (() => {
    const { step } = b;
    b.step = function () {
      step.call(this);
      ends++;
      sank ||= user.sink > 0 || !!user.ghost;
    };
    return window.play(set, window.engine.moveObj(id), { breakAt });
  })();
  const result = { ends, state, damage, sank, isSandy: !!b.sand11 };
  for (let i = 0; i < 40; i++) b.step();
  return { ...result, shape: [user.sx, user.sy].map((size) => +size.toFixed(1)) };
}

// Runs inside the page (sent as source text): how many lights shine over `species` while it gathers for the move `id`.
function countLightsInPage(species, id) {
  const { b, user, foe, moves } = window.duel(species, id), canvas = document.createElement('canvas').getContext('2d'); // prettier-ignore
  window.start(b, user, foe, moves[0]);
  for (let i = 0; i < 20; i++) b.step();
  let lights = 0;
  const { drawImage } = canvas;
  canvas.drawImage = (...args) => {
    if (canvas.globalCompositeOperation === 'lighter') lights++;
    return drawImage.apply(canvas, args);
  };
  for (const visual of b.visuals) if (visual.layer === 'top') visual.draw(canvas, b.frame, visual.age ?? 0);
  return lights;
}

// Runs inside the page (sent as source text): on how many ticks of Dynamic Punch the engine's picture of Golurk's fist is drawn, and the damage.
function countStoneFistsInPage(species) {
  const { b, user, foe, moves } = window.duel(species, 'golurk:Dynamic Punch', { chance: true }), canvas = document.createElement('canvas').getContext('2d'); // prettier-ignore
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: (b.bounds.minX + b.bounds.maxX) / 2 + 45, y: (b.bounds.minY + b.bounds.maxY) / 2 });
  Object.assign(user, { x: foe.x - 90, y: foe.y });
  let fists = 0;
  canvas.drawImage = (picture, x, y) => void (x === -20 && y === -15 && fists++);
  window.start(b, user, foe, moves[0]);
  for (let i = 0; i < 200 && user.action; i++) {
    b.step();
    for (const visual of b.visuals) if (visual.layer === 'top') visual.draw(canvas, b.frame, visual.age ?? 0);
  }
  return { fists, damage: 1e5 - foe.hp };
}

test('Strength, Superpower, Focus Energy, Headbutt, High Horsepower and Fake Out', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const everybody = [...new Set(Object.values(MOVES).flatMap(({ owner, users }) => [...(owner ? [owner] : []), ...users]))];
    await page.evaluate(
      `(${setUpDuels})(${JSON.stringify([...everybody, 'pombon', 'gastly', 'swampertNM', 'gastrodonAP', 'tentacruelH', 'golett', 'golurk', 'machoke'])}, ["slowbro"])`,
    );
    const use = (...args) => page.evaluate(`(${useInPage})(...${JSON.stringify(args)})`);

    for (const [id, { owner, theirs, rim, users, isStatus, isEarly }] of Object.entries(MOVES)) {
      await t.test(`${id}: what belongs to its owner is its own alone`, async () => {
        let turned = 0;
        for (const user of [...(owner ? [owner] : []), ...users]) {
          const { ends, damage, state, rims, lastRim, colours, early, moved, stray } = await use(user, id);
          turned += moved;
          assert.equal(stray, 0, `the edge of ${user} keeps its pose`);
          assert.ok(ends > 40 && ends < 200 && damage > 0 === !isStatus, `${user}: ${ends} ticks, ${damage} damage`);
          assert.deepEqual(state, CLEAN, `${user} is left as it was`);
          const drawn = (isEarly ? early : colours).filter((colour) => theirs.test(colour));
          assert.equal(drawn.length > 0, user === owner, `${user} draws ${drawn}`);
          assert.deepEqual(rims, rim && (user !== owner || id.startsWith('rillaboom')) ? [`${rim}`] : [], `the edge of ${user}`);
          assert.ok(lastRim < ends + 12, `${user}'s light goes out: ${lastRim} of ${ends}`);
        }
        assert.ok(turned > 0 === !!rim, `the pose changed under the edge ${turned} times`);
        const { ends, lastRim } = await use(users[0], id, 30);
        assert.ok(ends <= 31 && lastRim < 45, `broken off, its light goes out: ${lastRim}`);
      });
    }

    await t.test('Sandstorm: only the moles sink into the ground for it', async () => {
      for (const user of ['pikachu', 'wailord', 'salamence', 'dugtrio']) {
        const { ends, state, sank, isSandy } = await page.evaluate(`(${isGoneInPage})("${user}", "dugtrio:Sandstorm")`);
        assert.equal(sank, user === 'dugtrio', user);
        assert.ok(isSandy && ends > 90 && ends < 140, `${user}: ${ends} ticks`);
        assert.deepEqual(state, CLEAN, `${user} is left as it was`);
      }
    });

    await t.test('Sludge Wave: only Tentacruel has gems on its head that light up', async () => {
      for (const user of ['swampertNM', 'gastrodonAP', 'tentacruelH']) {
        const lights = await page.evaluate(`(${countLightsInPage})("${user}", "tentacruelH:Sludge Wave")`);
        assert.equal(lights > 0, user === 'tentacruelH', `${user}: ${lights}`);
      }
    });

    await t.test('Dynamic Punch: only Golett and Golurk strike with a fist of stone', async () => {
      for (const user of ['machoke', 'golett', 'golurk']) {
        const { fists, damage } = await page.evaluate(`(${countStoneFistsInPage})("${user}")`);
        assert.equal(fists > 0, user !== 'machoke', `${user}: ${fists}`);
        assert.ok(damage > 0, user);
      }
    });

    await t.test('Lick: only Ghost types glide over as a shadow', async () => {
      for (const user of ['pombon', 'pikachu', 'wailord', 'gastly']) {
        const { ends, state, damage, sank } = await page.evaluate(`(${isGoneInPage})("${user}", "gengar:Lick")`);
        assert.equal(sank, user === 'gastly', user);
        assert.ok(damage > 0 && ends > 30 && ends < 90, `${user}: ${ends} ticks, ${damage} damage`);
        assert.deepEqual(state, CLEAN, `${user} is left as it was`);
        const broken = await page.evaluate(`(${isGoneInPage})("${user}", "gengar:Lick", 7)`);
        assert.deepEqual([broken.state, broken.shape], [CLEAN, [1, 1]], `${user}, broken off, is left as it was`);
      }
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
