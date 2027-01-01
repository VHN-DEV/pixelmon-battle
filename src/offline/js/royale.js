import { TC, addMenu, addStick, moveButton, onPress, onTapOrHold, paintMove, placeControls, shakeOnHits, showMoveCard } from '/offline/js/battle-controls.js';
import { formArt, formStats } from '/offline/js/form-art.js';
import { paintingWatch } from '/offline/js/pace.js';
import { loadRankedAssets, battleKeys, loadTrainers, loadArena, createRoyale, stepRanked, makeView, ROSTER, INFO, moveStatusDbl, megaEvolveInto, chooseForm, rankedKey, canAim, showAim, isShot, islandWorld, islandPlay, useSpritePacks, calledName } from '/engine.bundle.js';
useSpritePacks(true);   // (one picture a Pokémon: ~1 800 requests for 50 players otherwise - rk.js)
const Q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const ONLINE = Q.has('online');   // (?online=1: PB Royale against real players, through the server; else bots in this page)
let N = Math.max(2, Math.min(64, +(Q.get('n') || 16)));
const K = +(Q.get('k') || 4), ARENA = ONLINE ? 'island' : Q.get('arena') || 'stadium', SPEED = ONLINE ? 1 : Math.max(1, Math.min(16, +(Q.get('speed') || 1)));   // (?speed: a faster clock, for watching tests)
// your team: ?team=a,b,c, else the 3v3 team in the builder (this browser), else a default
const savedT = (() => { try { const t = JSON.parse(localStorage.getItem('pbr.teams') || 'null'); return t?.['3'] || t?.['3v3'] || null; } catch { return null; } })();
// (demo copy of the site's royale.html: the demo's team from sessionStorage pbrdemo.royale - its moves, held items, gimmick and Asterra
// species, as the online run sends them - and its bot level; everything else is the site's page)
const demoT = (() => { try { return JSON.parse(sessionStorage.getItem('pbrdemo.royale') || 'null'); } catch { return null; } })();
const mine = demoT?.mons?.slice(0, 3) || (Q.get('team')?.split(',') || savedT?.mons || ['charizard', 'snorlax', 'lapras']).filter(k => INFO[k]).slice(0, 3);
// The Mega Stones, the Dynamax Band: every one of the bots' brings all it has (it turns into the one that does best on its foe: engine patch
// 03 pbPickForm), and yours do as the builder sends them (without it: as the bots). Those of
// the page's own Mega forms (main.js isPmdStone), which the engine does not know, are kept apart
const stonesOf = mons => mons.flatMap((k, mon) => {
  const { mega, altMega, gmax } = INFO[k], [form, ...others] = [mega && '', altMega && 'alt', gmax && 'gmax'].filter(x => x != null && x !== false);
  return form == null ? [] : [{ kind: 'mega', mon, form, others }];
}), isOurStone = stone => !!stone.form?.startsWith('pmd:');
const myStones = demoT?.gimmicks || stonesOf(mine), ourMegas = myStones.filter(isOurStone).map(stone => ({ ...stone, keys: [stone.form, ...stone.others || []].map(form => form.slice('pmd:'.length)), want: null, done: false }));   // (want: the key asked for)
const T = window.__T = { start: performance.now() };   // (load timings, for the tests)
// the island's drop map: a tap where to land within `secs` (else a town picked for you; ?auto=1: a town at once)
function pickDrop(wseed, secs) { return new Promise(res => {
  const I = islandWorld(wseed), cv = $('dropMap'), g = cv.getContext('2d'), S = cv.width, P = islandPlay(I);   // (P: the play area - the first circle)
  $('loading').hidden = true; $('drop').hidden = false;
  let pick = null; const draw = () => {
    g.imageSmoothingEnabled = false; g.drawImage(I.mini, 0, 0, S, S);
    // outside the play area darkened, its edge drawn (a landing out there is pulled in to the edge)
    { const cx = P.x / 32000 * S, cy = P.y / 32000 * S, r = P.r / 32000 * S; g.fillStyle = 'rgba(40,10,70,0.55)'; g.beginPath(); g.rect(0, 0, S, S); g.arc(cx, cy, r, 0, Math.PI * 2, true); g.fill('evenodd'); g.strokeStyle = '#c88cff'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    g.font = 'bold 13px system-ui'; g.textAlign = 'center';
    for (const t of I.world.towns) { const x = t.x / 32000 * S, y = t.y / 32000 * S - 22; g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(t.name, x + 1, y + 1); g.fillStyle = '#fff'; g.fillText(t.name, x, y); }
    if (pick) { const x = pick.x / 32000 * S, y = pick.y / 32000 * S; g.strokeStyle = '#d6f04a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x, y + 16); g.moveTo(x - 16, y); g.lineTo(x + 16, y); g.stroke(); }
  };
  draw();
  let fin = false; const done = p => { if (fin) return; fin = true; clearInterval(tick); $('drop').hidden = true; $('loading').hidden = false; res(p); };   // (once: a tap and the Auto timer both end it)
  const towns = I.world.towns.filter(t => Math.hypot(t.x - P.x, t.y - P.y) < P.r * 0.8);
  const townSpot = () => { const T = towns.length ? towns : I.world.towns, t = T[Math.floor(Math.random() * T.length)]; return { x: t.x + (Math.random() - 0.5) * 600, y: t.y + 200 + (Math.random() - 0.5) * 300 }; };
  cv.onpointerdown = e => { const r = cv.getBoundingClientRect(); pick = { x: (e.clientX - r.left) / r.width * 32000, y: (e.clientY - r.top) / r.height * 32000 }; draw(); setTimeout(() => done(pick), 500); };
  let left = secs; $('dropClock').textContent = left; const tick = setInterval(() => { $('dropClock').textContent = --left; if (left <= 0) done(pick || townSpot()); }, 1000);
  if (Q.get('auto')) setTimeout(() => done(townSpot()), 600);
}); }
// ---------------------------------------------------------------- online: your account, the queue, the drop, the match from the server
// ?online=1: solo for now (Sondre 2026-11-05) - you and the bots (server ROYALE_SOLO_SIZE), run in this page; the server makes the run and checks it
// afterwards (server royaleSolo). ?multi=1 as well: the online 50-player queue (off on the server unless ROYALE_MULTI).
const MULTI = Q.has('multi');
let ws = null, ME = 0, net = null, solo = null, preload = null;
// the match's Pokémon, one by one, with a count ("Loading Pokémon 34 / 80"): from the drop on (the server sends them with it)
// while you choose where to land, else after the match arrives
const loadMons = keys => {
  const ks = [...new Set(keys)]; let done = 0;
  const show = () => { const t = `Đang tải Pokémon ${done} / ${ks.length}`; $('dropLoad').textContent = done < ks.length ? t + '…' : 'Đã tải xong Pokémon'; if (!$('loading').hidden && done < ks.length) $('loading').textContent = t + '…'; };
  show(); return Promise.all(ks.map(k => loadRankedAssets([k]).then(() => { done++; show(); })));
};
const wsSend = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
if (ONLINE) await new Promise((res, rej) => { const connect = () => {
  const store = k => { try { return JSON.parse(localStorage.getItem('pbr.' + k)); } catch { return null; } };
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  const N0 = { ticks: [], upTo: 0, startAt: null, end: null };
  ws.onopen = () => wsSend({ t: 'hello', token: store('token'), name: store('name') || 'Trainer', trainer: store('trainer') || 'red' });
  // (solo: the match goes on in this page - back in a few seconds, and the finish is sent once connected)
  ws.onclose = () => { if (solo) return setTimeout(connect, 2000); $('loading').textContent = 'Lost the connection to the server.'; $('loading').hidden = false; };
  ws.onmessage = async ev => {
    const m = JSON.parse(ev.data);
    // not signed in (the live site needs a sign-in), banned, or playing in another tab: said plainly, with the way back
    const stop = html => { $('loading').innerHTML = html; $('loading').hidden = false; ws.onclose = null; };
    if (m.t === 'welcome' && m.needSignIn) return stop('<div style="text-align:center">Sign in to play Battle Royale.<br><a href="./" style="color:#d6f04a">Go to Pixelmon Battle and sign in</a></div>');
    if (m.t === 'banned') return stop('This account cannot play.');
    if (m.t === 'elsewhere') return stop('<div style="text-align:center">You opened Pixelmon Battle somewhere else.<br><a href="" style="color:#d6f04a">Play here instead</a></div>');
    if (m.t === 'welcome' && solo) { if (solo.done && !solo.checking && !solo.end) wsSend(solo.done); return; }   // (back after a lost connection: the finish again, unless the server had it)
    if (m.t === 'welcome') { if (m.token) localStorage.setItem('pbr.token', JSON.stringify(m.token));
      const moves = mine.map(k => { const m = savedT?.moves?.[k]; return Array.isArray(m) && m.length === Math.min(4, INFO[k].pool.length) ? m : INFO[k].defaults.slice(0, 4); });   // (the saved set, else the Pokémon's default four)
      const g = savedT?.gimmicks?.[0] || null, held = mine.map((k, i) => (g?.mon === i ? null : savedT?.items?.[k] || null)), team = { mons: mine, moves, gimmick: g, ...(held.some(Boolean) ? { items: held } : {}) };   // (the 3v3 team's held item: 1 on three, server validTeam)
      if (MULTI) { wsSend({ t: 'royaleQueue', team }); $('loading').textContent = 'Looking for players…'; } else { wsSend({ t: 'royaleSolo', team }); $('loading').textContent = 'Getting the island ready…'; } }
    if (m.t === 'royaleRun' && !solo) { solo = { m, log: [], done: null, end: null }; res(); }   // (solo: your run - seed, the bots, the world)
    if (m.t === 'royaleChecking' && solo) { solo.checking = true; if (!$('end').hidden) showEnd(); }
    if (m.t === 'royaleEnd' && solo) { solo.end = m; if (!$('end').hidden) showEnd(); }
    if (m.t === 'royaleQueued') $('loading').textContent = m.full ? `A Battle Royale is under way · ${m.n} in line for the next one…` : `Looking for players… ${m.n} in line${m.startsIn != null ? ` · starting in ${Math.ceil(m.startsIn / 1000)} s` : ''}`;
    if (m.t === 'royaleDrop') { preload = loadMons(m.mons || []).catch(() => {}); const p = await pickDrop(m.world, Math.floor(m.endsIn / 1000) - 1); wsSend({ t: 'royaleLand', id: m.id, x: p.x, y: p.y }); $('loading').textContent = 'Waiting for the others to choose…'; }
    if (m.t === 'match' && m.format === 'royale') {   // (back in a match already under way - a reload: every input so far, and how far it is)
      const n = { ...N0, m, byFrame: {}, upTo: m.upTo || 0, startAt: m.startIn != null ? performance.now() + m.startIn : null };
      for (const i of m.inputs || []) (n.byFrame[i.at] ||= []).push(i);
      net = n; res();
    }
    if (m.t === 'match' && m.format !== 'royale' && m.side >= 0) $('loading').textContent = 'You are in a battle on the main page. Finish it there first.';
    if (m.t === 'go' && net) net.startAt = performance.now() + (m.startIn || 0);
    if (m.t === 'tick' && net) { net.upTo = m.upTo; for (const i of m.inputs || []) (net.byFrame[i.at] ||= []).push(i); }
    if (m.t === 'royaleEnd' && net) net.end = m;
    if (m.t === 'error') { $('loading').textContent = m.msg; $('loading').hidden = false; }
  };
}; connect(); });
const seed = net ? net.m.seed : solo ? solo.m.seed : Math.floor(Math.random() * 2 ** 31), rnd = (() => { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31; })();
const pick3 = () => { const out = new Set(); while (out.size < 3) out.add(ROSTER[Math.floor(rnd() * ROSTER.length)]); return [...out]; };
let players;
if (net) { players = net.m.teams; ME = net.m.me; N = players.length; }
else if (solo) { players = solo.m.teams.map(t => ({ ...t })); ME = 0; N = players.length; }
else { players = [{ name: 'Bạn', mons: mine, bot: false, trainer: 'red', gimmicks: myStones.filter(stone => !isOurStone(stone)), ...demoT ? { moves: demoT.moves, monBoons: demoT.monBoons, ...demoT.items ? { items: demoT.items } : {} } : {} }]; const others = (await (await fetch('/trainers.json')).json()).filter(t => t.key !== 'red'); for (let i = 1; i < N; i++) { const [{ key, name }] = others.splice(Math.floor(rnd() * others.length), 1); players.push({ name: name.replace(/ \(.*/, ''), trainer: key, mons: pick3(), bot: true, level: demoT?.level || 1 + Math.floor(rnd() * 5) }); } for (const p of players.slice(1)) p.gimmicks = stonesOf(p.mons); }
const SIDE = ME % 2, SLOT = ME >> 1;   // (your seat: player i is side i % 2, slot i >> 1 - rk.js createRoyale)
// (solo: where to land first, the Pokémon loading meanwhile; the landing goes in your team, as the server's check sets it)
if (solo) { preload = loadMons(battleKeys(players)).catch(() => {}); const d = await pickDrop(solo.m.world, 15); players[0].drop = solo.drop = { x: Math.round(d.x), y: Math.round(d.y) }; }   // (whole numbers, as the server keeps it: half a pixel at the landing and the check plays a different match)
$('loading').textContent = `Đang tải đấu trường và ${new Set(players.flatMap(p => p.mons)).size} Pokémon…`; $('loading').hidden = false;
players.arenaForms = ourMegas.flatMap(m => m.keys);   // (the arena has room for them)
await preload; await loadMons([...battleKeys(players), ...players.arenaForms]); const assets = await loadRankedAssets(battleKeys(players));   // (battleKeys: a shiny Pokémon's shiny version only) T.assets = performance.now();   // (most already loaded during the drop)
await Promise.all([loadTrainers(players.map(p => p.trainer || 'red')), loadArena(ARENA === 'island' ? 'stadium' : ARENA)]); T.trainersArena = performance.now();
const WSEED = net ? net.m.world : solo ? solo.m.world : +(Q.get('world') || 7);
const drop = ARENA !== 'island' || net || solo ? null : await pickDrop(WSEED, 15);
await new Promise(r => setTimeout(r, 30));   // (let the loading text show)
const b = createRoyale(assets, seed, players, ARENA, K, ME, { world: WSEED, autoMe: !net && !solo, drop }), R = b.royale, my = b.royaleOrder[ME]; b.pbNoItems = !!demoT?.noItems;   // (?arena=island: the big island; ?world: its seed)
// (no items: no stat boosts among the pickups either, those lying about and those to come; berries and revives stay)
if (b.pbNoItems) {
  const { items } = R, isPlain = item => !item.boost;
  items.splice(0, items.length, ...items.filter(isPlain));
  items.push = (...more) => Array.prototype.push.apply(items, more.filter(isPlain));
}
const render = makeView($('c'), b, { viewer: () => ME, plates: () => false });
// The canvas takes the screen's shape and its own pixels, as the other battles' (main.js fitCanvas); your Pokémon stays in the middle. A phone
// upright shows more around it, or its sides would be too near to see a foe coming
let finest = 4 / 3, isPaintingSlow = paintingWatch();   // (pixels of the canvas for each px of the layout at most: down to half as many on a device too slow for more)
const PHONE_UPRIGHT = matchMedia('(orientation: portrait) and (max-width: 700px)'), UPRIGHT_ZOOM = .75;
let isEmpty = true;   // (another size empties the canvas)
function fitCanvas() {
  const { width, height } = $('stage').getBoundingClientRect(), landscape = !PHONE_UPRIGHT.matches, W = landscape ? 1920 : 1080, H = Math.round(W * height / width);
  b.rkL = { ...b.rkL, landscape, W, H };   // (another object: the engine copies a battle's layout when it is not the one it knows)
  const canvas = $('c'), across = Math.round(Math.min(width * devicePixelRatio, W * finest)), down = Math.round(across * height / width);
  if (canvas.width !== across || canvas.height !== down) { Object.assign(canvas, { width: across, height: down }); isEmpty = true; }
  placeControls($('battle'), { width, height, canvasW: W });
}
// The engine's camera follows the feet, as near to a giant as to a small one: a Gigantamax form was two legs. The middle of the body is in
// the middle of the picture, and one that would fill it is seen from farther off.
const follow = b.updateCamera;
let lift = 0, farther = 1;
b.updateCamera = function () {
  const { cam, rkL: { landscape, W, H } } = this, f = this.fighters[this.royaleOrder[R.me].fi];
  cam.y += lift;
  follow.call(this);
  if (!landscape) cam.z *= UPRIGHT_ZOOM;
  if (f && !f.hidden) {
    lift += (f.bodyH / 2 + Math.min(f.z, 70) - lift) * .12;
    farther += (Math.min(1, .5 * Math.min(W / Math.max(f.bodyH, f.radius * 3.4), H / f.bodyH) / cam.z) - farther) * .08;   // (half the picture at most)
  }
  cam.y -= lift; cam.zoom = cam.z *= farther;
};
$('battle').hidden = false;
fitCanvas(); new ResizeObserver(fitCanvas).observe($('stage'));
if (Q.has('nocull')) b.rkNoCull = true;
// (the moving water and the small life: left out on the low graphics setting; ?nolife=1 for tests)
if (Q.has('nolife') || (() => { try { return JSON.parse(localStorage.getItem('pbr.quality')) === 'low'; } catch { return false; } })()) b.rkNoLife = true;   // (tests: ?nocull=1 draws everything)   // (no name plates: 16 would cover the island; the bars over each Pokémon stay)
// inputs: offline applied on the next frame; online sent to the server, which stamps and relays them to everyone
let queued = [];
const send = i => (net ? wsSend({ t: 'input', slot: SLOT, ...i }) : queued.push({ side: SIDE, slot: SLOT, ...i }));
if (net) { wsSend({ t: 'ready', id: net.m.id }); $('loading').textContent = 'Waiting for everyone to load…'; }
const held = new Set(), DIRS = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const dirOf = (dx, dy) => (!dx && !dy ? 0 : 1 + ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8));
let lastDir = -1;
const turnTo = d => { if (manual && d !== lastDir) { lastDir = d; send({ kind: 'steer', dir: d }); } };
const steer = () => { let dx = 0, dy = 0; for (const k of held) { const v = DIRS[k]; if (v) { dx += v[0]; dy += v[1]; } } turnTo(dirOf(dx, dy)); };
const restStick = addStick($('stage'), $('stick'), { isManual: () => manual, steer: (dx, dy) => turnTo(Math.hypot(dx, dy) < 14 ? 0 : dirOf(dx, dy)) });
// Auto: your Pokémon roams and fights as a bot's does (engine patch 53-royale-auto); Manual: you steer it
let manual = false;
function setManual(on) {
  manual = on; lastDir = 0;   // (the engine stops it on a change)
  send({ kind: 'manual', on }); steer();
  const bt = $('manualBtn'); bt.textContent = on ? 'Manual' : 'Auto'; bt.setAttribute('aria-pressed', String(on)); bt.classList.toggle('on', on);
  $('dodgeBtn').hidden = !on; restStick();
}
$('manualBtn').onclick = () => { setManual(!manual); $('manualBtn').blur(); };   // (blur: Space is the dodge, not another press)
setManual(!!(net || solo));   // (online the match is played again on the server, which has no Auto)
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (e.target.matches?.('input')) return;   // (the menu's sliders)
  if (DIRS[k]) { e.preventDefault(); held.add(k); steer(); return; }
  if (e.repeat) return;
  if ('1234'.includes(k)) $('moves').children[+k - 1]?.click();
  if (SWITCH_KEYS.includes(k)) $('bench').children[SWITCH_KEYS.indexOf(k)]?.click();
  if (k === 'shift') send({ kind: 'guard' });
  if (k === 'm') { $('megaBtn').click(); $('formTray').firstChild?.focus(); }
  if (k === 'escape') closeTray();
  if (k === ' ') { e.preventDefault(); send({ kind: 'dodge' }); }
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (held.delete(k)) steer(); });
addEventListener('blur', () => { held.clear(); steer(); });
// the buttons, the same as in the other battles (battle-controls.js, battle.css)
const SWITCH_KEYS = ['z', 'x', 'c'], seat = b.rk.seats[my.fi], moves = () => moveStatusDbl(b, SIDE, SLOT).moves;
onPress($('dodgeBtn'), () => send({ kind: 'dodge' }));
onPress($('guardBtn'), () => send({ kind: 'guard' }));
onPress($('megaBtn'), useStone);
$('bench').replaceChildren(...my.mons.map((f, i) => {
  const bt = document.createElement('button'), face = document.createElement('canvas'), key = document.createElement('kbd');
  const picture = b.assets.portraits[`${f.sp.pdex || f.sp.dex}_Normal`];
  bt.className = 'mon'; bt.title = `Đổi sang ${f.name}`; bt.setAttribute('aria-label', bt.title); key.textContent = SWITCH_KEYS[i];
  face.width = face.height = 40; if (picture) face.getContext('2d').drawImage(picture, 0, 0, 40, 40);
  bt.append(face, key); onPress(bt, () => send({ kind: 'switch', to: i }));
  return bt;
}));
// Mega Evolution, Gigantamax: the engine's (the seat's gimmick is that of the one out), or one of the page's own, begun as soon as its Pokémon
// can. With several forms the button shows them in a row above it, to pick one; the battle goes on
for (const m of ourMegas) m.mon = my.mons[m.mon];
const ourMega = () => ourMegas.find(m => m.mon === b.fighters[my.fi]);
const ourForm = (own, key) => b.speciesTable[rankedKey(key, demoT.moves[my.mons.indexOf(own.mon)], ['ownmoves'])];
let giant = null;   // (the one of yours that has Gigantamaxed: a trainer's only one)
/** What the one out can turn into now. @returns {{ label: string, spec: object, take: () => void }[]} none once it has */
function formsHere() {
  giant ||= my.mons.find(mon => mon.spec.rkGmax);
  const own = ourMega(), item = seat.gimmick, stone = item || own;
  if (!stone || stone.done || stone.mon.fainted) return [];
  const { form: first = '', others = [], labels = [] } = myStones.find(m => m.mon === my.mons.indexOf(stone.mon));
  if (!item) return own.keys.map((key, i) => ({ label: labels[i], spec: ourForm(own, key), take: () => { own.want = key; } }));
  const keys = { '': item.pbPlain.mega, alt: item.pbPlain.megaAlt, gmax: item.pbPlain.gmaxForm };
  return [first, ...others].map((form, i) => ({ form, label: labels[i], spec: b.speciesTable[keys[form]], take: () => { if (form !== (item.form || '')) chooseForm(item, item.mon, form); send({ kind: 'mega' }); } }))
    .filter(({ form, spec }) => spec && (form !== 'gmax' || !giant || giant === item.mon));
}
function useStone() {
  const forms = formsHere(), isOpen = $('formTray').hasChildNodes();
  closeTray();
  if (forms.length > 1 && !isOpen) openTray(forms); else if (forms.length === 1) forms[0].take();
}
const trayOf = forms => forms.map(({ spec }) => spec.name).join();
function openTray(forms) {
  $('formTray').dataset.forms = trayOf(forms);
  $('formTray').replaceChildren(...forms.map(({ label, spec, take }) => {
    const bt = document.createElement('button'), name = document.createElement('b');
    name.textContent = label || spec.name; bt.title = spec.name; bt.setAttribute('aria-label', spec.name); bt.style.setProperty('--tc', TC[spec.types[0]]);
    bt.append(formArt(b.assets, spec), name, formStats(spec, b.fighters[my.fi].spec, 1));
    onPress(bt, () => { closeTray(); take(); });
    return bt;
  }));
}
function closeTray() { $('formTray').replaceChildren(); }
function beginOurMega() {
  const own = ourMega(), f = own?.mon;
  if (!own?.want || f.hidden || f.fainted || f.action || f.megaing) return;
  if (megaEvolveInto(b, f, { ...ourForm(own, own.want), mega: undefined, megaAlt: undefined, gmaxForm: undefined, bond: undefined })) Object.assign(own, { want: null, done: true });
}
function drawMega() {
  const bt = $('megaBtn'), stone = seat.gimmick || ourMega(), forms = formsHere();
  bt.hidden = !stone || stone.mon.fainted;
  if ($('formTray').hasChildNodes() && $('formTray').dataset.forms !== trayOf(forms)) closeTray();   // (another is out, or it has turned)
  if (bt.hidden) return;
  const act = stone.form === 'gmax' ? 'G-Max' : myStones.find(m => m.mon === my.mons.indexOf(stone.mon))?.act || 'Mega Evolve';
  bt.textContent = forms.length > 1 ? `Chọn dạng cho ${stone.mon.name}` : !stone.done ? `${act} ${stone.mon.name}` : act === 'Mega Evolve' ? 'Mega Evolved ✓' : `${act} ✓`;
  bt.title = `${forms.length > 1 ? 'Chọn dạng' : act} (phím M)`; bt.disabled = stone.done;
  bt.classList.toggle('done', stone.done); bt.classList.toggle('want', !stone.done && !!stone.want);
}
let movesOf = '';
function drawControls() {
  const list = moves(), names = list.map(m => m.name).join('|');
  if (names !== movesOf) {
    movesOf = names;
    $('moves').replaceChildren(...list.map(m => {
      const bt = moveButton(m), now = () => moves().find(x => x.name === m.name) || m;
      const known = Object.values(INFO).flatMap(p => p.pool).find(x => x.name === m.name);
      const aimOf = ({ dx, dy }) => Math.atan2(dy, dx);
      onTapOrHold(bt, drag => send({ kind: 'move', name: m.name, ...drag ? { aim: aimOf(drag) } : now().called ? { cancel: true } : {} }), () => showMoveCard($('battle'), known, now(), isShot),
        canAim(m) ? drag => showAim(b, b.fighters[my.fi], m.name, drag && aimOf(drag)) : undefined);
      return bt;
    }));
  }
  list.forEach((m, i) => paintMove($('moves').children[i], m));
  shakeOnHits(b.fighters[my.fi]);
  drawMega();
  [...$('bench').children].forEach((bt, i) => {
    const f = my.mons[i], hp = Math.max(0, f.hp / f.maxHp);
    bt.classList.toggle('out', b.fighters[my.fi] === f && !f.hidden && !f.fainted); bt.classList.toggle('want', seat.wantSwitch === i); bt.disabled = f.fainted;
    bt.style.setProperty('--hp', `${hp * 100}%`); bt.style.setProperty('--hc', hp < .25 ? 'var(--bad)' : hp < .5 ? 'var(--accent)' : 'var(--good)');
  });
}
const leave = () => { location.href = './'; };
$('leaveBtn').onclick = $('endLeave').onclick = leave;
addMenu($('menuBtn'), document.querySelector('.stagebar'), { onChange: fitCanvas, toast: text => { $('toast').textContent = text; $('toast').hidden = false; setTimeout(() => { $('toast').hidden = true; }, 5000); } });
// the feed: who is out, in what place
const names = b.royaleOrder.map(t => players[t.royale].name);
let outSeen = 0, feedSeen = 0;
const place = i => N - R.out.indexOf(i);
function hud() {
  $('alive').textContent = `${R.alive} / ${N}`;
  const ring = R.ring, s = Math.max(0, Math.ceil((ring.nextAt - b.frame) / 60)), clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('ring').innerHTML = ring.closing ? '<b>Vòng đang thu hẹp!</b>' : ring.stage >= 4 && !ring.closing && b.frame > ring.nextAt ? 'Vòng cuối' : `Vòng thu hẹp sau <b>${clock}</b>`;
  const meOut = b.fighters[my.fi]; $('warn').hidden = !(meOut && !meOut.hidden && !meOut.fainted && R.outside(meOut));
  mini(); drawControls();
  { const k = R.kos?.[ME] ?? 0; $('kos').textContent = k ? `${k} · đội +${k * 5}%` : '0'; }
  // the feed: eliminations with who did it (the ring's own: "is out"), and your own knockouts
  const line = (text, mine) => { const p = document.createElement('div'); p.textContent = text; if (mine) p.style.color = '#d6f04a'; $('feed').prepend(p); while ($('feed').children.length > 3) $('feed').lastChild.remove(); };
  for (; outSeen < R.out.length; outSeen++) { const i = R.out[outSeen], by = R.feed?.find(e => e.of === i && e.out);
    line(`#${N - outSeen} ${names[i]} bị ${by ? `${by.by === ME ? 'bạn' : names[by.by]} ` : ''}loại`, by?.by === ME || i === ME); }
  for (; (R.feed?.length || 0) > feedSeen; feedSeen++) { const e = R.feed[feedSeen]; if (e.by === ME && !e.out) line(`Bạn hạ ${e.mon} của ${names[e.of]}`, true); }
  if (R.out.includes(ME) || R.over) end();
  if (spec != null) { if (R.out.includes(spec) && !R.over) specStep(1); if (b.frame % 30 === 0) specHud(); }
  if (net?.end && !net.endShown && (R.over || R.out.includes(ME))) { net.endShown = true; ended = true; if (spec == null) showEnd(); }   // (the server's points arrived)
  if (R.over && !endShownOver) { endShownOver = true; document.body.classList.remove('spectating'); $('spec').hidden = true; showEnd(); }
}
// the minimap: the island, the ring and the next circle, the pickups, and you (not the others: you find them)
const mc = $('mini').getContext('2d');
// (4 times a second, not 60: it barely moves, and on a phone every frame's drawing counts - Sondre 2026-11-05)
let miniAt = -1e9;
function mini() {
  const t = performance.now(); if (t - miniAt < 250) return; miniAt = t;
  const W = b.island ? 180 : 220, H = b.island ? 180 : 150, sx = W / b.W, sy = H / b.H, ring = R.ring;
  if (b.island && $('mini').width !== 180) { $('mini').width = $('mini').height = 180; }
  mc.fillStyle = '#2b3048'; mc.fillRect(0, 0, W, H);
  if (b.island) { mc.drawImage(b.island.mini, 0, 0, W, H); }   // (the island: its own picture)
  mc.fillStyle = 'rgba(110,40,190,0.45)'; mc.beginPath(); mc.rect(0, 0, W, H); mc.ellipse(ring.x * sx, ring.y * sy, ring.r * sx, ring.r * sy, 0, 0, Math.PI * 2, true); mc.fill('evenodd');
  mc.strokeStyle = '#c88cff'; mc.lineWidth = 1.5; mc.beginPath(); mc.ellipse(ring.x * sx, ring.y * sy, ring.r * sx, ring.r * sy, 0, 0, Math.PI * 2); mc.stroke();
  if (ring.to && !ring.closing) { mc.setLineDash([4, 4]); mc.strokeStyle = '#fff'; mc.beginPath(); mc.ellipse(ring.to.x * sx, ring.to.y * sy, ring.to.r * sx, ring.to.r * sy, 0, 0, Math.PI * 2); mc.stroke(); mc.setLineDash([]); }
  for (const it of b.island ? [] : R.items) { mc.fillStyle = it.boost ? '#ffd76a' : '#e8344a'; mc.fillRect(it.x * sx - 1, it.y * sy - 1, 2, 2); }
  const f = b.fighters[my.fi], at = f && !f.hidden ? f : my.spawn;
  mc.fillStyle = '#d6f04a'; mc.beginPath(); mc.arc(at.x * sx, at.y * sy, 4, 0, Math.PI * 2); mc.fill(); mc.strokeStyle = '#111'; mc.lineWidth = 1; mc.stroke();
}
let ended = false;
// the end of your match: your place, KOs, damage, time, who knocked you out; then spectate the ones still in, or play again.
// When the whole match ends, the winner (shown again if you were spectating).
const mmss = f => { const s = Math.max(0, Math.round((f - b.fightStart) / 60)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function showEnd() {
  const won = !R.out.includes(ME), k = R.kos?.[ME] || 0, by = R.feed?.find(e => e.of === ME && e.out);
  $('endTitle').textContent = R.over && !won ? `${names[R.winner] ?? '?'} thắng!` : won ? 'Bạn thắng!' : `Hạng ${place(ME)} / ${N}`;
  $('endSub').textContent = won ? (R.byTime ? 'Hết giờ, đội bạn còn nhiều HP nhất.' : 'Bạn là trainer cuối cùng còn trụ lại.') : R.over ? `Bạn về hạng ${place(ME)} / ${N}.` : `Bạn bị loại khi còn ${R.alive} trainer.`;
  const stat = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  $('endStats').innerHTML = stat(`#${won ? 1 : place(ME)}`, 'thứ hạng') + stat(k, `KO${k ? ` (đội +${k * 5}%)` : ''}`) + stat(Math.round(R.dmg?.[ME] || 0).toLocaleString('vi-VN'), 'sát thương gây ra') + stat(mmss(R.outAt?.[ME] ?? b.frame), 'thời gian trụ lại')
    + (by ? `<div class="by">Bị ${by.mon ? `${calledName({ name: by.mon })} của ` : ''}${names[by.by]} loại</div>` : !won ? '<div class="by">Bị vòng thu hẹp loại</div>' : '');
  const E = net?.end || solo?.end;   // (online: the server's result - rank points on the royale ladder)
  if (!E && solo) $('endStats').innerHTML += `<div class="by">${solo.checking ? 'Checking your result… your rank points come in a moment.' : 'Sending your result…'}</div>`;
  if (E?.unchecked) $('endStats').innerHTML += E.closed ? '<div class="by">Battle Royale is closed for now, so this run could not be checked: no rank points either way.</div>'
    : '<div class="by">The game was updated during this run, so it could not be checked: no rank points either way.</div>';
  else if (E) $('endStats').innerHTML += `<div class="by"><b style="font-size:16px">${E.delta >= 0 ? '+' : ''}${E.delta} pts</b> · ${E.rankName} (${E.pts} pts) — place +${E.placePts}, KOs +${E.koPts}${E.entry ? `, entry −${E.entry}` : ''}</div>`;
  $('spectate').hidden = R.over || won;
  $('end').hidden = false;
}
function end() { if (ended) return; ended = true; soloDone(); showEnd(); }
// solo: your finish to the server - where you landed and every input with its frame (the check plays them again)
function soloDone() { if (!solo || solo.done) return; solo.done = { t: 'royaleSoloDone', id: solo.m.id, drop: solo.drop, inputs: solo.log, frame: b.frame, place: R.out.includes(ME) ? place(ME) : 1, kos: R.kos?.[ME] || 0 }; wsSend(solo.done); }
// (leaving before your finish counts as last place)
addEventListener('beforeunload', e => { if (solo && !solo.done) { e.preventDefault(); e.returnValue = ''; } });
// spectating: the camera (and what the island treats as "your view") follows a player still in; arrows / buttons to switch
let spec = null;
const alivePlayers = () => b.royaleOrder.map((t, i) => i).filter(i => !R.out.includes(i));
function specGo(i) { spec = i; R.me = i; document.body.classList.add('spectating'); $('end').hidden = true; $('spec').hidden = false; specHud(); }
function specStep(d) { const a = alivePlayers(); if (!a.length) return; const j = a.indexOf(spec); specGo(a[((j < 0 ? 0 : j) + d + a.length) % a.length]); }
function specHud() { if (spec == null) return; $('spec').innerHTML = `<button id="specPrev">◀</button><span><i>Đang xem </i>${names[spec]} · ${R.kos?.[spec] || 0} KO</span><button id="specNext">▶</button><button id="specLeave">Rời trận</button>`;
  $('specPrev').onclick = () => specStep(-1); $('specNext').onclick = () => specStep(1); $('specLeave').onclick = leave; }
$('spectate').onclick = () => { const by = R.feed?.find(e => e.of === ME && e.out), a = alivePlayers(); specGo(by && a.includes(by.by) ? by.by : a.reduce((x, i) => ((R.kos[i] || 0) > (R.kos[x] || 0) ? i : x), a[0])); };
addEventListener('keydown', e => { if (spec == null) return; if (e.key === 'ArrowLeft') { e.stopImmediatePropagation(); specStep(-1); } if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); specStep(1); } }, true);
let endShownOver = false;
$('again').onclick = () => location.reload();
// the clock: 60 frames a second, whatever the screen's refresh rate (catching up at most 4 frames at a time)
let last = performance.now(), acc = 0, behindDraw = false;
const MAX_BEHIND = 250;   // ms of game time a slow phone may owe before the rest is let go
const SLACK = .5;   // ms: this near a step is one (pace.js tells why)
function frame(now) {
  const lasted = now - last, began = performance.now();
  acc += Math.min(100, lasted); last = now;
  let n = 0;
  if (net) {   // (online: as far as the server's last tick, each frame with the inputs it stamped for it)
    // (far behind - back after a reload: as many frames as fit in 12 ms, 100 ms and no drawing while very far, so a long
    // match catches up in seconds)
    const behind = net.upTo - b.frame, until = performance.now() + (behind > 600 ? 100 : 12);
    while (b.frame < net.upTo && !R.over && (n < 30 || (behind > 120 && performance.now() < until))) { const f = b.frame; stepRanked(b, net.byFrame[f] || []); delete net.byFrame[f]; n++; }
    if (net.startAt != null && now >= net.startAt) { const far = net.upTo - b.frame > 120; $('loading').hidden = !far; if (far) $('loading').textContent = 'Catching up with the match…'; }
  } else {
    // (a phone that falls behind: more steps in this frame - up to 20, within ~30 ms - rather than the match slowing down; the
    // picture is drawn every other frame while it catches up. Only a backlog past MAX_BEHIND is dropped: then it slows down.)
    const dt = 1000 / 60 / SPEED, until = performance.now() + 30;
    while (acc >= dt - SLACK && !R.over && (n < 4 * SPEED || (n < 20 * SPEED && performance.now() < until))) { if (solo && queued.length) for (const i of queued) solo.log.push({ at: b.frame, ...i }); stepRanked(b, queued); beginOurMega(); queued = []; acc -= dt; n++; }
    if (acc > MAX_BEHIND) acc = MAX_BEHIND;
    if (Math.abs(acc) < SLACK) acc = 0;
    behindDraw = acc >= 2 * dt && !behindDraw;   // (behind: skip every other drawing)
  }
  // (catching up: this frame's drawing skipped; nor is there any when nothing has moved, on a screen quicker than the battle)
  if (!behindDraw && (n || isEmpty) && (!net || net.upTo - b.frame < 600)) { render(); isEmpty = false; }
  if (b.frame % 6 === 0 || n) hud();
  if (isPaintingSlow(lasted, performance.now() - began) && finest > .5) { finest = finest > 1 ? 1 : .5; isPaintingSlow = paintingWatch(); fitCanvas(); }
  requestAnimationFrame(frame);
}
if (!net) $('loading').hidden = true;
window.royale = b;   // (tests: the battle)
requestAnimationFrame(frame);
