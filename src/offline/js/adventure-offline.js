// The adventure's server, inside the page: a stand-in for the game's server/adventure.mjs (not public).
// app.js opens a WebSocket to its own host; this swaps that one socket for an object that answers the way the server does for
// the adventure (hello -> welcome, adv* -> adv / advBattle / advCatchResult / advSlots). Saves live in localStorage.
// Loaded by adventure.html before /game/app.js. Rules and data are the game's own shared files (adventure/data.js, world.js,
// side.js, hooks.js, rematch.js), so levels, XP, learnsets, catching and evolutions follow the game.
// shortcut: trusts the page (no anti-cheat checks), fine for a single-player local copy.
(() => {
  const Real = window.WebSocket, PFX = 'pbrdemo.adv.';   // (no playtest cap, adventure/cap.js: all of Asterra is open)
  let sock = null, chain = Promise.resolve();
  const emit = m => { const data = JSON.stringify(m); setTimeout(() => sock?.onmessage?.({ data }), 0); };   // (as it is now, delivered later: ow.js waits after it sends)
  class Local {
    constructor() { this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen?.({}); }, 0); }
    send(s) { let m; try { m = JSON.parse(s); } catch { return; } chain = chain.then(() => handle(m)).catch(e => { console.error('[adventure-offline]', m?.t, e); if (g && /^adv/.test(m?.t)) reply(); }); }
    close() { this.readyState = 3; }
  }
  window.WebSocket = Object.assign(function (url, p) { return new URL(url, location.href).host === location.host ? (sock = new Local()) : new Real(url, p); }, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  // The adventure's battles run the site's engine as it is, so the looks that engine patch 75-new-own-looks puts right are still wrong
  // there (Beedrill's Pin Missile hits ten times too hard): in the lists read here those moves keep the look they had before.
  const FAULTY_LOOKS = {
    'beedrill:Pin Missile': 'jolteon:Pin Missile', 'rkW2drapionAP:Pin Missile': 'jolteon:Pin Missile', 'rkW2chesnaughtM8N:Pin Missile': 'jolteon:Pin Missile',
    'rkW2druddigonI:Dragon Tail': 'rkMoves1127:Dragon Tail', 'arbok:Dragon Tail': 'rkMoves1127:Dragon Tail',
    'cryogonal:Freeze-Dry': 'aurorusM8:Freeze-Dry', 'cryogonal:Rapid Spin': 'blastoise:Rapid Spin',
    'aggronW4L:Iron Tail': 'pikachu:Iron Tail', 'ninetalesW4L:Heat Wave': 'crobatG:Heat Wave', 'sandslash:Rollout': 'golemAG:Rollout',
    'hippowdon:Rock Slide': 'ursaluna:Rock Slide', 'hippowdon:Crunch': 'ursaluna:Crunch', 'hippowdon:High Horsepower': 'rillaboomL:High Horsepower',   // (white sand)
  };
  // Nor does the site's engine know the moves our patches bring (held by pbLugiaMoves, pbCommonMoves, ...): a Pokémon would come to
  // battle without them, so here none learns or keeps one.
  const isSitesMove = id => !/^pb[A-Z]/.test(id);
  function dropOurMoves(species) {
    for (const entry of Object.values(species)) {
      entry.pool = entry.pool.filter(move => isSitesMove(move.id)); entry.defaults = entry.defaults.filter(isSitesMove);
    }
    return species;
  }
  const realFetch = window.fetch.bind(window), JSON_TYPE = { headers: { 'content-type': 'application/json' } };
  window.fetch = (u, o) => {
    if (String(u).startsWith('/api/advbug')) return Promise.resolve(new Response('{"ok":false,"error":"Bản offline không gửi báo lỗi."}', JSON_TYPE));   // (the bug report posts to Discord on the site: not from here)
    if (u !== '/roster.json' && u !== '/adventure/species.json') return realFetch(u, o);
    return realFetch(u, o).then(async r => !r.ok ? r : new Response(JSON.stringify(dropOurMoves(JSON.parse(
      (await r.text()).replace(/"([^"]+:[^"]+)"/g, (id, move) => (FAULTY_LOOKS[move] ? `"${FAULTY_LOOKS[move]}"` : id))))), JSON_TYPE));
  };

  // ---- the game's data
  let g = null, loading = null, rosterKeys = new Set();
  const load = () => loading ||= Promise.all([
    import('/adventure/data.js'), import('/adventure/world.js'), import('/adventure/side.js'), import('/adventure/hooks.js'),
    import('/adventure/rematch.js'), import('/adventure/maps.js'), import('/shared/gmax.js'), import('/adventure/legalfix.js'), import('/adventure/dexnav.js'),
    fetch('/roster.json').then(r => r.json()), fetch('/adventure/species.json').then(r => r.json()),
  ]).then(([D, W0, S, HK, RM, MP, GM, LF, DN, roster, species]) => {
    D.addEarlyMoves(species);
    let SP = { ...species }; for (const r of roster) SP[r.key] = r;
    SP = LF.advPoolFix(SP);   // (the adventure's legal moves, adventure/legalfix.js: the species list as the site's server reads it)
    rosterKeys = new Set(roster.map(r => r.key));
    const bst = r => Object.values(r.stats).reduce((a, b) => a + b, 0);
    g = { D, S, HK, RM, LF, DN, MAPS: MP.MAPS, SP, GMAX: GM.GMAX, W: { ...W0, ITEMS: { ...W0.ITEMS, ...S.ITEMS, ...HK.ITEMS }, NPCS: { ...W0.NPCS, ...S.NPCS, ...HK.NPCS } },
      FE: roster.filter(r => !r.nfe).sort((a, b) => bst(a) - bst(b)) };   // (the Frontier's Pokémon: the ranked roster's fully evolved, weakest first)
  });

  // ---- saves: three files, as the site
  const get = k => { try { return JSON.parse(localStorage.getItem(PFX + k)); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch {} };
  let slot = String(get('cur') || '1'), save = get('slot' + slot), fight = null;
  const persist = () => { if (save && !save.fresh) { save.slot = slot; put('slot' + slot, save); put('cur', slot); } };
  function reply(note) {
    if (!save) save = { ...g.D.newSave(), fresh: true };   // (no file yet: the title screen shows over this one)
    persist();
    const out = { ...save }; delete out.fresh;
    emit({ t: 'adv', on: true, save: out, nz: { defaults: NZ_DEFAULTS }, ...(note != null ? { note } : {}) });
  }

  // ---- small tools
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const weighted = list => { let r = Math.random() * list.reduce((s, e) => s + (e.w || 1), 0); for (const e of list) if ((r -= e.w || 1) < 0) return e; return list[0]; };
  const have = k => !!g.SP[k];
  const real = e => (have(e.key) ? e.key : e.alt && have(e.alt) ? e.alt : null);   // (a species not in the game yet fights as its alt)
  const pool = k => g.SP[k]?.pool || [];
  const nm = id => id.slice(id.indexOf(':') + 1);
  const bag = (id, n) => { save.bag[id] = (save.bag[id] || 0) + n; if (save.bag[id] <= 0) delete save.bag[id]; };
  const seen = k => { save.dex.seen[k] = 1; };
  const caught = k => { const fresh = !save.dex.caught[k]; save.dex.seen[k] = save.dex.caught[k] = 1; return fresh; };
  const monById = id => save.party.find(p => p.id === id) || save.box.find(p => p.id === id);
  const heal = () => { for (const p of save.party) p.hp = 1; };
  const newMon = (key, level, more = {}) => ({ id: save.nextId++, key, level, xp: g.D.xpForLevel(level), hp: 1, moves: g.D.movesAt(pool(key), level), ...more });
  // a ranked species fights only with moves from its own pool: the same move by name, or its level moves if none fit
  function movesFor(p) {
    const pl = pool(p.key); if (!pl.length || !rosterKeys.has(p.key)) return p.moves;
    const ok = p.moves.map(id => (pl.some(x => x.id === id) ? id : pl.find(x => x.name === nm(id))?.id)).filter(Boolean);
    return ok.length ? ok : g.D.movesAt(pl, p.level);
  }
  const arenaOf = map => g.MAPS[map]?.arena || g.W.AREAS[map]?.arena || g.W.AREAS[g.MAPS[map]?.area]?.arena || (/_gym/.test(map) ? 'viridiangym' : 'route30');
  const gymOf = id => Object.keys(g.W.GYMS).find(k => g.W.GYMS[k].leader === id);
  const rivalKey = n => g.D.rivalLine(save.starter, have)[n - 1];

  // ---- battles
  const boonsOf = (level, item, key) => ['lv:' + level, ...(item === 'lightball' && /^pikachu/.test(key) ? ['lightball'] : [])];   // (the Light Ball: world.js lightball)
  // the player's side: the party, or the Frontier's three (lv: all at that level). One gimmick a battle (world.js): with the Key
  // Stone the first holding its own Mega Stone, else with the Dynamax Band the first with the G-Max Factor (Max Soup)
  function mine(P = save.party.filter(p => p.hp > 0), lv = null) {
    const I = g.W.ITEMS, mega = save.bag.keystone > 0 ? P.findIndex(p => I[p.item]?.mega === p.key) : -1;
    const gmax = mega < 0 && save.bag.dynamaxband > 0 ? P.findIndex(p => p.gmax && g.GMAX[p.key]) : -1;
    const gimmick = mega >= 0 ? { kind: 'mega', mon: mega, ...(I[P[mega].item].form === 'alt' ? { form: 'alt' } : {}) } : gmax >= 0 ? { kind: 'mega', mon: gmax, form: 'gmax' } : null;
    return { name: save.hero?.name || 'Trainer', trainer: save.hero?.trainer || 'red', mons: P.map(p => p.key), moves: P.map(movesFor), gimmick,
      monBoons: P.map(p => boonsOf(lv || p.level, p.item, p.key)), monHp: P.map(p => p.hp), monIds: P.map(p => p.id), shiny: P.map(p => !!p.shiny), items: P.map(p => p.item || null) };
  }
  const foeTeam = (name, trainer, list, more) => ({ name, trainer, mons: list.map(e => e.key), moves: list.map(e => e.moves || g.D.movesAt(pool(e.key), e.level)),
    monBoons: list.map(e => boonsOf(e.level, e.item, e.key)), items: list.map(e => e.item || null), bot: true, ...more });
  function startFight(f, foe, arena, me = mine()) {
    fight = { ...f, id: 'adv' + Date.now().toString(36) };
    for (const e of f.foes) seen(e.key);
    persist();
    emit({ t: 'advBattle', id: fight.id, format: '3v3', arena, seed: Math.floor(Math.random() * 2 ** 31), teams: [me, foe], wild: f.wild || null, trainer: f.trainer || null });
  }
  const wildMoves = w => { const mv = g.D.movesAt(pool(w.key), w.level); return w.dn?.move ? [...mv.slice(-3), w.dn.move] : mv; };
  function wildFight(key, level, area, kind, map, more = {}, arena = null) {
    const shiny = more.shiny ?? Math.random() < g.D.SHINY_ODDS, wild = { key, level, area, shiny, kind, ...more }, foe = { key, level, moves: wildMoves(wild), item: wild.dn?.item || null };
    dexAt(area, key, 0);
    startFight({ wild, nz: nzRule(area, key, shiny), foes: [foe] }, foeTeam(g.SP[key].name, null, [foe], { boons: ['wild'], level: 1, shiny: [shiny] }), arena || g.W.AREAS[area]?.arena || arenaOf(map));
  }
  // the battle AI's level (1-5): the site's bots; gentle early on, as the region's trainers grow
  const aiOf = (id, T) => (T.vet || /^(elite_|champion_)/.test(id) ? 5 : /^(leader_|brain_|calm_(vesk|admins))/.test(id) ? 4 : /^(rival_|calm_)|_gym_/.test(id) ? 3 : 2);
  function trainerFight(id, map, rematch, T = g.W.TRAINERS[id]) {
    let list = T.team.map(e => ({ ...e, key: /^\$rivalStarter\d$/.test(e.key) ? rivalKey(+e.key.slice(-1)) : e.key })).map(e => ({ ...e, key: real(e) })).filter(e => e.key), gimmick = null;
    if (rematch && LEAGUE.includes(id)) list = list.map(e => ({ ...e, level: Math.min(100, e.level + 10) }));   // (the League again: ten levels up, ow.js)
    if (rematch) ({ team: list, gimmick } = g.RM.rematchTeam(id, list, g.RM.tierOf(save), g.W.GYMS[gymOf(id)]?.order || 0,
      { EVOLVE: g.W.EVOLVE, STONES: g.W.STONES, have, canMega, canGmax: () => false }));
    gimmick ||= trainerGimmick(list);
    const gym = gymOf(id), trainer = { id, name: T.name, cls: T.cls, ...(gym ? { gym } : {}) };
    startFight({ trainer, rematch: !!rematch, foes: list }, foeTeam(T.name, T.sprite, list, { level: aiOf(id, T), gimmick }), arenaOf(map));
  }

  const canMega = k => (g.SP[k]?.mega ? 'mega' : g.SP[k]?.altMega ? 'alt' : null);
  function trainerGimmick(list) {
    for (const want of [1, 2, 'gmax']) {
      const i = list.findIndex(e => e.mega === want && (want === 'gmax' ? g.GMAX[e.key] : canMega(e.key)));
      if (i >= 0) return want === 'gmax' ? { kind: 'mega', mon: i, form: 'gmax' } : { kind: 'mega', mon: i, ...(canMega(list[i].key) === 'alt' ? { form: 'alt' } : {}) };
    }
    return null;
  }

  // ---- after a battle: XP, levels, moves, evolutions
  function learn(p, mv, notes) {
    if (p.moves.includes(mv)) return;
    if (p.moves.length < 4) { p.moves.push(mv); notes.push({ kind: 'learn', id: p.id, move: mv }); } else (save.learn ||= []).push({ id: p.id, move: mv });
  }
  function evolveTo(p, to, notes) {
    const pl = pool(to);
    notes.push({ kind: 'evolve', id: p.id, from: p.key, to });
    if (p.key === 'nincada' && save.bag.pokeball > 0 && save.party.length < g.D.PARTY_MAX) {   // the shell it leaves is a Shedinja, with a Poké Ball and room for it
      const shell = newMon('shedinjaNM', p.level, p.shiny ? { shiny: true } : {});
      bag('pokeball', -1); save.party.push(shell); caught(shell.key); notes.push({ kind: 'shedinja', id: shell.id, key: shell.key });
    }
    p.key = to; p.moves = p.moves.map(id => (pl.some(x => x.id === id) ? id : pl.find(x => x.name === nm(id))?.id || id));
    caught(to);
  }
  function levelTo(p, to, notes) {
    const from = p.level; p.level = to; p.xp = Math.max(p.xp || 0, g.D.xpForLevel(to));
    for (const mv of g.D.newMovesAt(pool(p.key), from, to)) learn(p, mv, notes);
    const ev = g.W.EVOLVE[p.key]; if (ev?.level && to >= ev.level && have(ev.to)) evolveTo(p, ev.to, notes);
  }
  function grow(p, xp, notes) {
    const D = g.D, cap = save.levelCap || 100, from = p.level;
    p.xp = Math.min((p.xp ?? D.xpForLevel(from)) + xp, D.xpForLevel(cap));
    const to = Math.max(from, Math.min(cap, D.levelOf(p.xp)));
    notes.push({ kind: 'xp', id: p.id, xp, from, to });
    if (to > from) levelTo(p, to, notes);
  }
  function giveXp(f, used, notes) {   // those who fought get it all, the rest half (data.js)
    const D = g.D, total = f.foes.reduce((s, e) => s + D.xpYield(e.level, D.stageOf(e.key, g.W.EVOLVE), !!f.trainer), 0);
    for (const p of [...save.party]) if (p.hp > 0 && p.level < 100 && p.id !== f.caught?.id) grow(p, used.includes(p.id) ? total : Math.max(1, Math.floor(total / 2)), notes);
  }

  // ---- what the page asks
  const H = {
    advLoad() { reply(); },
    advSave(m) {
      const s = m.save || {};
      for (const k of ['map', 'x', 'y', 'face', 'steps', 'playMs']) if (s[k] != null) save[k] = s[k];
      if (s.flags) save.flags = { ...s.flags, ...Object.fromEntries(Object.entries(save.flags).filter(([k]) => OWN.test(k))) };
      if ('repel' in s) save.repel = s.repel;
      reply();
    },
    advEncounter(m) {
      if (m.dexnav) return dexnavFight(m);
      const A = g.W.AREAS[m.area] || {}, rod = g.S.RODS.find(r => save.bag[r] > 0);
      if (m.kind === 'grass' && !m.want && save.flags.hallOfFame && Math.random() < ROAM_ODDS) {   // the three beasts that run across Asterra (ow.js), until caught
        const left = ROAM.filter(k => have(k) && !save.flags['legend:roam_' + k]);
        if (left.length) { const k = left[rnd(0, left.length - 1)]; return wildFight(k, LEGEND_LEVEL - 20, m.area, 'roam', m.map, { legend: 'roam_' + k }); }
      }
      let list = m.kind === 'fish' ? (rod ? g.S.FISH[rod][g.S.fishWater(A.biome)] : []) : [...(A[m.kind] || []), ...g.W.postWild(A, m.kind, save)];
      if (m.want) list = list.filter(e => e.key === m.want || e.alt === m.want);
      list = list.filter(real);
      if (!list.length) return reply();
      const e = weighted(list), key = real(e);
      wildFight(key, rnd(e.min ?? 2, e.max ?? e.min ?? 5), m.area, m.kind, m.map);
    },
    advTrainer(m) { if (!g.W.TRAINERS[m.id]) return reply('?'); trainerFight(m.id, m.map, m.rematch); },
    advCatch(m) {
      const f = fight, no = extra => emit({ t: 'advCatchResult', id: m.id, shakes: 0, caught: false, ...extra });
      if (!f?.wild || f.id !== m.id || f.caught) return no();
      if (!(save.bag[m.ball] > 0)) return no({ save });
      if (f.nz === 'no') { no({ save }); return reply('Nuzlocke: one catch per area. This area is used up.'); }
      bag(m.ball, -1);
      const D = g.D, W = g.W, w = f.wild;
      const rate = W.CATCH[w.key] || g.SP[w.key]?.catchRate || D.catchRateOf(w.key, W.CATCH, W.EVOLVE);
      const ball = D.ballMult({ ...W.ITEMS[m.ball], id: m.ball }, { types: g.SP[w.key]?.types || [], biome: w.biome || W.AREAS[w.area]?.biome || '', frame: m.frame || 0, caughtBefore: !!save.dex.caught[w.key], map: w.area });
      const r = D.catchRoll({ rate, hp: m.hp, ball, status: m.status }, Math.random);
      if (r.caught) {
        const mon = newMon(w.key, w.level, { hp: Math.max(0.01, Math.min(1, +m.hp || 1)), ball: m.ball, caughtAt: w.area, ...(w.shiny ? { shiny: true } : {}), ...(w.dn ? { moves: wildMoves(w) } : {}), ...(w.dn?.item ? { item: w.dn.item } : {}) });
        dexAt(w.area, w.key, 1);
        const where = save.party.length < D.PARTY_MAX ? 'party' : 'box'; save[where].push(mon);
        f.caught = { id: mon.id, where, dexNew: caught(w.key) };
        if (f.nz === 'mark') save.nz.areas[w.area] = 'caught';
      }
      persist();
      emit({ t: 'advCatchResult', id: m.id, shakes: r.shakes, caught: r.caught, save });
    },
    advBattleItem(m) { if (save.bag[m.item] > 0) bag(m.item, -1); reply(); },
    advResult(m) {
      const f = fight; if (!f || f.id !== m.id) return reply();
      fight = null;
      if (f.tower) return towerResult(f, m);   // (the Frontier: the party is as it was, no XP or money)
      const won = !!m.won && !m.ran, notes = [], L = { id: 'L' + Date.now().toString(36), kind: f.trainer ? 'trainer' : 'wild', won, ran: !!m.ran, caught: !!f.caught, notes };
      for (const p of save.party) if (m.hp && p.id in m.hp) p.hp = +m.hp[p.id] || 0;
      if (f.wild) { L.wild = f.wild; if (!f.caught && f.nz === 'mark') save.nz.areas[f.wild.area] = 'missed'; }
      const E = f.wild?.hook && g.HK.EVENTS[f.wild.hook];
      if (E && won) { if (E.repeat === 'once') save.flags['hookev:' + f.wild.hook] = true; if (E.sets) save.flags[E.sets] = true; }
      if (f.trainer) L.trainer = f.trainer;
      if (f.caught) Object.assign(L, { where: f.caught.where, dexNew: f.caught.dexNew });
      if (f.caught && f.wild.legend) save.flags['legend:' + f.wild.legend] = true;   // (caught, it leaves its spot; beaten or fled from, it waits there)
      if (f.wild?.dexnav) L.dexnav = dexnavChain(f.wild, won || !!f.caught);   // (beaten or caught: the chain goes on; ran or lost: it breaks)
      if (won) giveXp(f, m.used || [], notes);
      if (won && f.trainer) {
        const id = f.trainer.id, T = g.W.TRAINERS[id], gym = gymOf(id);
        L.money = T.money || 0; save.money += L.money; save.beaten[id] = (save.beaten[id] || 0) + 1;
        if (f.rematch && LEAGUE.includes(id)) {   // the League again after the Hall of Fame, in order (ow.js); beating the Champion starts a new round
          if (id === LEAGUE[4]) { for (const k of LEAGUE) delete save.flags['league2:' + k]; save.flags.leagueAgain = (+save.flags.leagueAgain || 0) + 1; }   // (counted: the Hall of Fame is owed again, ow.js hofDue)
          else save.flags['league2:' + id] = true;
        }
        if (gym && !save.badges.includes(gym)) {
          const G = g.W.GYMS[gym]; save.badges.push(gym); L.badge = { gym, name: G.badge };
          if (G.reward?.item) { bag(G.reward.item, 1); L.reward = G.reward.item; }
          if (G.reward?.gift) { bag(G.reward.gift, 1); L.gift = G.reward.gift; }
          const tools = Object.keys(FIELD_BADGE).filter(k => FIELD_BADGE[k] === G.order && !save.bag[FIELD_ITEM[k]]).map(k => FIELD_ITEM[k]);
          for (const t of tools) bag(t, 1); if (tools.length) L.tools = tools;
        }
      }
      const lost = !won && !m.ran && !f.caught;
      if (lost && f.trainer?.id === 'rival_1') { L.firstLoss = true; save.beaten.rival_1 = 1; heal(); }   // (the first battle goes on either way)
      else {
        const N = nz();
        if (N) for (const p of save.party.filter(p => p.hp <= 0)) {   // (Nuzlocke: a fainted Pokémon is gone)
          save.party.splice(save.party.indexOf(p), 1); N.fallen.push({ key: p.key, nick: p.nick, level: p.level, fell: f.wild?.area || save.map });
          notes.push({ kind: 'fallen', id: p.id, key: p.key, nick: p.nick });
        }
        if (lost) {
          let boxed = 0;
          if (N && !save.party.length) { boxed = Math.min(g.D.PARTY_MAX, save.box.length); save.party.push(...save.box.splice(0, boxed)); }
          if (N && !save.party.length) { N.over = true; L.nzOver = true; }
          else {
            const cash = Math.floor(save.money / 2), C = save.lastCenter || { map: 'home', x: 6, y: 6 };
            save.money -= cash; heal(); Object.assign(save, { map: C.map, x: C.x, y: C.y, face: 'down' }); L.blackout = { lost: cash, boxed };
          }
        }
      }
      nzCap();
      save.last = L; reply();
    },
    advHeal(m) { heal(); if (m.at) save.lastCenter = { map: m.at.map, x: m.at.x, y: m.at.y }; reply(); },
    advLearn(m) {
      save.learn = (save.learn || []).filter(q => !(q.id === m.id && q.move === m.move));
      const p = monById(m.id); if (p && m.forget != null && p.moves[m.forget] != null) p.moves[m.forget] = m.move;
      reply();
    },
    advNick(m) { const p = monById(m.id); if (p) p.nick = String(m.nick || '').replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 12) || undefined; reply(); },
    advPickup(m) {
      const daily = g.HK.HIDDEN.some(h => h.daily && `${h.map}:${h.id || `${h.x},${h.y}`}` === m.id);
      if (!save.flags['pick:' + m.id] || daily) { save.flags['pick:' + m.id] = daily ? g.HK.today() : true; bag(m.item, Math.max(1, +m.n || 1)); }
      reply();
    },
    // the menu (menu.js): the party, the box, the bag
    advMoves(m) {
      const p = monById(m.id);
      if (p && Array.isArray(m.order) && m.order.length === p.moves.length && new Set(m.order).size === p.moves.length && m.order.every(id => p.moves.includes(id))) p.moves = m.order;
      reply();
    },
    advParty(m) { const by = new Map(save.party.map(p => [p.id, p])); if (m.order?.length === save.party.length && m.order.every(id => by.has(id))) save.party = m.order.map(id => by.get(id)); reply(); },
    advBox(m) {
      if (m.op === 'deposit') { const i = save.party.findIndex(p => p.id === m.id); if (i >= 0 && save.party.filter(p => p.hp > 0 && p.id !== m.id).length && save.box.length < g.D.BOX_MAX) save.box.push(...save.party.splice(i, 1)); }
      if (m.op === 'release') { const i = save.box.findIndex(p => p.id === m.id); if (i >= 0) { const [p] = save.box.splice(i, 1); if (p.item) bag(p.item, 1); } }   // (its held item back to the Bag)
      if (m.op === 'withdraw') { const i = save.box.findIndex(p => p.id === m.id); if (i >= 0 && save.party.length < g.D.PARTY_MAX) save.party.push(...save.box.splice(i, 1)); }
      reply();
    },
    advToss(m) { bag(m.item, -Math.min(save.bag[m.item] || 0, Math.max(1, +m.n || 1))); reply(); },
    advHold(m) {
      const p = monById(m.id); if (!p) return reply();
      if (m.item == null) { if (p.item) { bag(p.item, 1); delete p.item; } return reply(); }
      if (!(save.bag[m.item] > 0) || !g.W.ITEMS[m.item]?.hold) return reply('That item cannot be held.');
      bag(m.item, -1); if (p.item) bag(p.item, 1); p.item = m.item; reply();
    },
    advUseItem(m) {
      const p = monById(m.id), it = g.W.ITEMS[m.item]; if (!p || !it || !(save.bag[m.item] > 0)) return reply();
      const notes = [];
      if (it.revive || /revive/i.test(m.item)) { if (p.hp > 0) return reply(); p.hp = it.heal || 0.5; bag(m.item, -1); return reply(); }
      if (it.kind === 'heal' && it.heal) { if (!(p.hp > 0 && p.hp < 1)) return reply(); p.hp = Math.min(1, p.hp + it.heal); bag(m.item, -1); return reply(); }
      if (it.kind === 'evo') { const to = g.W.STONES[p.key]?.[m.item]; if (!to || p.hp <= 0 || !have(to)) return reply(); bag(m.item, -1); evolveTo(p, to, notes); }
      else if (m.item === 'rarecandy') {
        const cap = save.levelCap || 100; if (p.hp <= 0 || p.level >= cap) return reply();
        const to = save.levelCap ? cap : p.level + 1; if (!save.levelCap) bag(m.item, -1);
        notes.push({ kind: 'xp', id: p.id, xp: g.D.xpForLevel(to) - (p.xp || 0), from: p.level, to }); levelTo(p, to, notes); p.xp = g.D.xpForLevel(to);
      } else if (m.item === 'maxsoup' || m.item === 'gmaxsoup') { if (p.gmax) return reply(); p.gmax = true; bag(m.item, -1); return reply(); }
      else return reply();
      save.last = { id: 'L' + Date.now().toString(36), notes }; reply();
    },
    advRelearn(m) {
      const p = monById(m.id);
      if (p && g.D.relearnable(pool(p.key), p.level, p.moves).includes(m.move)) teach(p, m.move, m.forget);
      reply();
    },
    advTM(m) { const it = g.W.ITEMS[m.item]; if (!it?.move || !(save.bag[m.item] > 0)) return reply(); teach(monById(m.id), it.move, m.forget); reply(); },
    advTutor(m) {
      const T = g.W.NPCS[m.npc]?.tutor, price = T?.price || 0;
      if (!T) return reply();
      if (save.money < price) return reply(`You need ₽${price}.`);
      if (teach(monById(m.id), m.move, m.forget)) save.money -= price;
      reply();
    },
    advBuy(m) {
      const it = g.W.ITEMS[m.item], price = m.bp ? it?.bp : it?.price, n = Math.max(1, Math.min(99, +m.n || 1));
      if (!it || !price) return reply();
      if (m.bp) { const F = save.frontier ||= { bp: 0 }; if ((F.bp || 0) < price * n) return reply('Not enough BP.'); F.bp -= price * n; }
      else { if (save.money < price * n) return reply('You don\'t have enough money.'); save.money -= price * n; }
      bag(m.item, n); if (!m.bp && it.kind === 'ball' && n >= 10) bag('premierball', 1);
      reply();
    },
    advSell(m) {
      const it = g.W.ITEMS[m.item], n = Math.min(save.bag[m.item] || 0, Math.max(1, +m.n || 1));
      if (!it || it.kind === 'key' || !(it.price > 0) || !n) return reply();
      save.money += Math.floor(it.price / 2) * n; bag(m.item, -n); reply();
    },
    // the title screen: three files, a new game, the hero, the starter
    advSlots() {
      const slots = ['1', '2', '3'].map(s => {
        const v = s === slot && save && !save.fresh ? save : get('slot' + s);
        if (!v) return { slot: s, empty: true, active: s === slot };
        return { slot: s, empty: false, active: s === slot, name: v.hero?.name, trainer: v.hero?.trainer, mode: v.mode || 'adventure', lost: !!v.nz?.over, over: !!v.nz?.over,
          map: v.map, badges: v.badges.length, badgeIds: v.badges, playMs: v.playMs, fallen: v.nz?.fallen?.length || 0, party: v.party.map(p => ({ key: p.key })) };
      });
      emit({ t: 'advSlots', slots, defaults: NZ_DEFAULTS });
    },
    advSlot(m) {
      const s = String(m.slot || '1'); if (!['1', '2', '3'].includes(s)) return reply();
      slot = s; fight = null;
      if (m.fresh) {
        save = { ...g.D.newSave(), slot: s, mode: m.mode === 'nuzlocke' ? 'nuzlocke' : 'adventure' };
        if (save.mode === 'nuzlocke') save.nz = { rules: { ...NZ_DEFAULTS, ...(m.rules || {}), cap: true }, areas: {}, fallen: [], over: false };
        nzCap();
      } else save = get('slot' + s) || { ...g.D.newSave(), slot: s, mode: 'adventure' };
      dexnavBackfill();
      reply();
    },
    advMode(m) { if (m.mode === 'casual') { save.mode = 'casual'; delete save.levelCap; } reply(); },
    advHero(m) {
      const clean = (v, d) => String(v || '').replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 12) || d;
      save.hero = { name: clean(m.name, 'Trainer'), trainer: m.trainer || 'red' }; save.rival = clean(m.rival, 'Wren');
      reply();
    },
    advStarter(m) {
      if (save.starter || !g.D.STARTER_LINES.some(L => L[0] === m.key) || !have(m.key)) return reply();
      save.starter = m.key; save.flags.starter = true;
      save.party.push(newMon(m.key, 5)); caught(m.key); bag('pokeball', 5);
      reply();
    },
    // people: a one-time gift, the berry trees, the Day-Care
    advTalk(m) {
      const G = g.W.NPCS[m.npc]?.give, flag = 'gift:' + (G?.flag || m.npc);
      if (!G || save.flags[flag]) return reply();
      if (G.take) bag(G.take, -1);
      if (G.item) bag(G.item, G.n || 1);
      if (G.money) save.money += G.money;
      if (G.mon && have(G.mon.key)) { const p = newMon(G.mon.key, G.mon.level || 5); (save.party.length < g.D.PARTY_MAX ? save.party : save.box).push(p); caught(p.key); }
      save.flags[flag] = true; if (G.flag) save.flags[G.flag] = true;
      reply();
    },
    advBerry(m) {
      const M = g.MAPS[m.map], B = g.S.BERRY_TREES.find(b => { if (b.map !== m.map) return false; const [x, y] = M?.pt ? M.pt(b.x, b.y) : [b.x, b.y]; return x === m.x && y === m.y; });
      const flag = `berry:${m.map}:${B ? B.x : m.x}:${B ? B.y : m.y}`, day = g.S.berryDay();
      if (B && save.flags[flag] !== day) { save.flags[flag] = day; bag(B.berry, rnd(2, 3)); }
      reply();
    },
    advDaycare(m) {
      const DC = g.S.DAYCARE;
      if (m.op === 'leave') { const i = save.party.findIndex(p => p.id === m.id); if (i >= 0 && save.party.length >= 2 && !save.daycare) save.daycare = { mon: save.party.splice(i, 1)[0], steps: save.steps || 0 }; return reply(); }
      if (m.op === 'take' && save.daycare) {
        const D = save.daycare, p = D.mon, cap = save.levelCap || 100;
        p.xp = Math.min((p.xp ?? g.D.xpForLevel(p.level)) + Math.max(0, (save.steps || 0) - D.steps) * DC.xpPerStep, g.D.xpForLevel(cap));
        const to = Math.max(p.level, Math.min(cap, g.D.levelOf(p.xp))), cost = DC.base + DC.perLevel * (to - p.level);
        if (save.money < cost) return reply(`You need ₽${cost}.`);
        if (save.party.length >= g.D.PARTY_MAX && save.box.length >= g.D.BOX_MAX) return reply('There is no room for it.');
        save.money -= cost; if (to > p.level) levelTo(p, to, []);
        (save.party.length < g.D.PARTY_MAX ? save.party : save.box).push(p); delete save.daycare;
      }
      reply();
    },
    // the area hooks (hooks.js): the small events and secrets
    advHook(m) {
      if (m.act === 'battle') return hookBattle(m);
      const n = hook(m.id, m.act, m);
      if (n?.jump) armed = evOf(m.id);
      reply(n ? { kind: 'hook', id: m.id, ...n } : null);
    },
    // the Battle Frontier on Farwind Isle (ow.js towerDesk / towerAfter): start a run, the next battle, retire; the Rental Hall's
    // six to rent and its swap after a win; the Long Road's one berry between battles
    advTower(m) {
      const h = m.fac, F = save.frontier ||= { bp: 0 }, T = HALLS[h] && (F[h] ||= {});
      if (!T) return reply();
      if (m.op === 'rent') { if (!T.ids && !T.offer6) T.offer6 = frontierMons(6, 8); return reply(); }   // (the six wait until picked)
      if (m.op === 'swap') { if (T.offer?.[m.take] && T.team?.[m.give]) T.team[m.give] = T.offer[m.take]; delete T.offer; return reply(); }
      if (m.op === 'retire') { endRun(T); return reply(); }
      if (m.op === 'berry') {
        const hp = (T.hp ||= {}), v = hp[m.id] ?? 1;
        if (h !== 'longroad' || !T.ids?.includes(m.id) || T.berry || !(T.streak % 5)) return reply();
        if (m.berry === 'sitrus' && v > 0 && v < 1) hp[m.id] = Math.min(1, v + 0.5); else if (m.berry === 'revive' && v === 0) hp[m.id] = 1 / 3; else return reply();
        T.berry = true; return reply();
      }
      if (m.op === 'start') {
        if (h === 'rental') {
          const six = T.offer6 || [], picks = [...new Set(m.picks || [])].filter(i => six[i]);
          if (picks.length !== 3) return reply();
          T.team = picks.map(i => six[i]); T.ids = ['r0', 'r1', 'r2']; delete T.offer6;
        } else {
          const ids = [...new Set(m.ids || [])].filter(id => save.party.some(p => p.id === id));
          if (ids.length !== 3) return reply();
          T.ids = ids; T.hp = {};
        }
        T.streak = 0;
      }
      if (!T.ids || (m.op !== 'start' && m.op !== 'next')) return reply();
      frontierFight(h, T);
    },
    // the post-game: the legendary Pokémon on the map (an NPC with legend: { key }), and Prof. Alden's other first partners
    advLegend(m) {
      const n = Object.values(g.MAPS).flatMap(M => M.npcs || []).find(n => n.id === m.id && n.legend), key = n && real(n.legend);
      if (!key || save.flags['legend:' + m.id] || !save.beaten.champion_calder) return reply();
      wildFight(key, n.legend.level || LEGEND_LEVEL, save.map, 'legend', save.map, { legend: m.id });
    },
    advStarterGift(m) {
      const day = g.S.berryDay();
      if (!save.flags.hallOfFame || save.flags.aldenDay === day || m.key === save.starter || save.flags['aldengift:' + m.key]
        || !g.D.STARTER_LINES.some(L => L[0] === m.key) || !have(m.key) || (save.party.length >= g.D.PARTY_MAX && save.box.length >= g.D.BOX_MAX)) return reply();
      (save.party.length < g.D.PARTY_MAX ? save.party : save.box).push(newMon(m.key, 5)); caught(m.key);
      save.flags['aldengift:' + m.key] = true; save.flags.aldenDay = day;
      reply();
    },
    advDexNav(m) {
      const C = (save.dexnav ||= { chain: 0 });
      if (m.op === 'gift') { if (!(save.bag.dexnav > 0) && Object.keys(save.dex.caught).length >= g.DN.DEXNAV.gift) bag('dexnav', 1); return reply(); }
      if (m.op === 'search') {
        if (!(save.bag.dexnav > 0) || !g.DN.DEXNAV.kinds.includes(m.kind) || !dexnavList(m.area).some(s => s.key === m.key) || !(m.key in (save.dexAt?.[m.area] || {}))) return reply();
        if (C.area !== m.area) C.chain = 0;
        Object.assign(C, { area: m.area, search: { key: m.key, kind: m.kind, area: m.area, until: Date.now() + g.DN.DEXNAV.searchMs } });
        return reply();
      }
      if (m.op === 'flee' || m.op === 'leave') { C.chain = 0; delete C.search; }   // (it got away, or you left the area: the chain breaks)
      reply();
    },
    advField(m) {
      if (!(save.bag[m.item] > 0)) return reply();
      const REPEL = { repel: 100, superrepel: 200, maxrepel: 250 };
      if (m.item in REPEL) { if (save.repel > 0) return reply(); save.repel = REPEL[m.item]; bag(m.item, -1); }
      else if (m.item === 'escaperope') bag(m.item, -1);
      reply();
    },
  };
  const FIELD_ITEM = { surf: 'surfsaddle', dive: 'divemask', fly: 'skysaddle', cut: 'leafcutter', smash: 'smashglove', flash: 'glowlantern' };   // (ow.js)
  const FIELD_BADGE = { cut: 1, smash: 2, surf: 3, flash: 4, dive: 5, fly: 7 };
  const LEAGUE = ['elite_petra', 'elite_morrow', 'elite_bryn', 'elite_ottilie', 'champion_calder'];   // (ow.js)
  const LEGEND_LEVEL = 70;   // (the server's level is not public: the Champion's ace)
  const ROAM = ['raikou', 'entei', 'suicune'], ROAM_ODDS = 1 / 40;   // (a roamer flees after 15 s: app.js; level and odds are the demo's)

  // ---- the Battle Frontier. server/frontier.mjs is not public: this is the demo's own take on what the page shows and says.
  // Everyone fights at Lv. 50 with ranked movesets (roster.json defaults); the foes step up every set of seven; a Brain at the
  // battles the fans name (world.js), a silver symbol and then a gold one; the Gold Tower Symbol brings the Dynamax Band.
  const HALLS = { tower: { set: 7 }, rental: { set: 7 }, longroad: { set: 5 }, mirror: { set: 7 } };
  const BRAINS = {   // (names from the fans' lines; the Tower Brain has none there, so Zephyr is the demo's)
    tower: { name: 'Zephyr', cls: 'Tower Brain', sprite: 'steven', at: [21, 49] }, rental: { name: 'Quill', cls: 'Rental Brain', sprite: 'wolfe', at: [14, 35] },
    longroad: { name: 'Harrow', cls: 'Road Brain', sprite: 'brandon', at: [15, 35] }, mirror: { name: 'Lumen', cls: 'Mirror Brain', sprite: 'maskedman', at: [14, 35] } };
  const HELD = ['choiceband', 'choicespecs', 'choicescarf', 'lifeorb', 'assaultvest', 'expertbelt', 'lumberry', 'whiteherb'];
  const NAMES = ['Ari', 'Bea', 'Cole', 'Dana', 'Eli', 'Fern', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kit', 'Lena', 'Milo', 'Nia', 'Otto', 'Pia', 'Quinn', 'Rhea', 'Sam', 'Tess', 'Uma', 'Vera', 'Wes', 'Yara', 'Zane'];
  // shortcut: the Mirror Hall's "real ranked teams" are made up here (no ladder data offline): invented names, ranked movesets
  const HANDLES = ['AceKai', 'Mirabelle', 'JaxOnFire', 'SoraSkies', 'LumiLuxe', 'RookSolid', 'NovaBloom', 'PipSqueak', 'Zyra', 'Bramblejack', 'Coral99', 'Hexley', 'Wisp', 'MossyRock', 'TideTurner', 'Emberly'];
  const PLAYER_SPRITES = ['red', 'blue', 'may', 'dawn', 'lucas', 'hilbert', 'brendan', 'gold', 'lillie', 'silver', 'yellow', 'ash', 'paul', 'gary', 'joey', 'jaiden'];
  const oneEach = () => { const seen = new Set(); return r => !seen.has(r.num) && seen.add(r.num); };   // (one of each species: no two Articuno, whatever the form)
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const frontierMon = (key, item = null) => {
    const pl = pool(key), mv = (g.SP[key].defaults || []).filter(id => pl.some(x => x.id === id));
    return { key, level: 50, moves: mv.length ? mv : g.D.movesAt(pl, 50), item };
  };
  function frontierMons(k, n) {   // k Pokémon for battle n: a window on the roster (weakest first) that slides up a fifth each set of seven
    const t = Math.min(3, Math.floor((n - 1) / 7)), L = g.FE.length;
    return shuffle(g.FE.slice(Math.floor(L * 0.2 * t), Math.ceil(L * (0.6 + 0.2 * t)))).filter(oneEach()).slice(0, k).map(r => frontierMon(r.key, n > 14 ? pickOne(HELD) : null));
  }
  function brainMons(h, gold) {   // Zephyr: the strongest flyers; Harrow: the bulkiest. Silver: the next three; gold: the top three, holding items
    const score = h === 'tower' ? r => (r.types.includes('flying') ? 1e4 : 0) + Object.values(r.stats).reduce((a, b) => a + b, 0) : r => r.stats.hp + r.stats.def + r.stats.spd;
    return [...g.FE].sort((a, b) => score(b) - score(a)).filter(oneEach()).slice(gold ? 0 : 3, gold ? 3 : 6).map(r => frontierMon(r.key, gold ? pickOne(HELD) : null));
  }
  function frontierFight(h, T) {
    const n = T.streak + 1, B = BRAINS[h], brain = B.at.indexOf(n);
    const P = h === 'rental' ? T.team.map((r, i) => ({ ...r, id: 'r' + i, hp: 1 }))
      : T.ids.map(id => save.party.find(p => p.id === id)).filter(Boolean).map(p => ({ ...p, hp: h === 'longroad' ? T.hp?.[p.id] ?? 1 : 1 }));
    let who, foes;
    if (brain >= 0) {
      who = { id: 'brain_' + h, ...B };
      foes = h === 'mirror' ? P.map(p => ({ key: p.key, level: 50, moves: movesFor(p), item: p.item || null }))   // (Lumen: a copy of your three)
        : h === 'rental' ? frontierMons(3, 99) : brainMons(h, brain === 1);
    } else if (h === 'mirror') who = { id: 'mirror_' + n, name: pickOne(HANDLES), cls: 'Ranked Player', sprite: pickOne(PLAYER_SPRITES) };
    else {
      const t = pickOne(Object.entries(g.W.TRAINERS).filter(([id, t]) => /^npc_(?!harness)/.test(t.sprite) && t.cls && !/^(leader_|elite_|champion_|rival_|calm_)/.test(id)))[1];
      who = { id: 'frontier_' + n, name: pickOne(NAMES), cls: t.cls, sprite: t.sprite };
    }
    foes ||= frontierMons(3, n);
    startFight({ trainer: { id: who.id, name: who.name, cls: who.cls }, tower: { hall: h, n, brain }, foes },
      foeTeam(who.name, who.sprite, foes, { level: brain >= 0 ? 5 : n <= 7 ? 3 : n <= 21 ? 4 : 5 }), arenaOf(save.map), mine(P.filter(p => p.hp > 0), 50));
  }
  function endRun(T) { T.best = Math.max(T.best || 0, T.streak || 0); T.streak = 0; for (const k of ['ids', 'team', 'offer', 'hp', 'berry']) delete T[k]; }
  function towerResult(f, m) {   // what ow.js towerAfter reads in save.last.tower
    const { hall: h, n, brain } = f.tower, F = save.frontier, T = F[h], won = !!m.won && !m.ran;
    const L = { id: 'L' + Date.now().toString(36), kind: 'tower', won, ran: !!m.ran, notes: [] };
    if (!won) { L.tower = { hall: h, streak: T.streak, best: Math.max(T.best || 0, T.streak) }; endRun(T); }
    else {
      T.streak = n; T.best = Math.max(T.best || 0, n);
      const R = (L.tower = { hall: h, n, streak: n, best: T.best, bp: Math.min(8, 1 + Math.ceil(n / 7)) });
      if (brain >= 0) {
        R.symbol = brain ? 'gold' : 'silver'; R.bp += brain ? 20 : 10;
        if (save.flags['symbol:' + h] !== 'gold') save.flags['symbol:' + h] = R.symbol;
        if (h === 'tower' && brain && !(save.bag.dynamaxband > 0)) { bag('dynamaxband', 1); R.band = true; }
      }
      F.bp = (F.bp || 0) + R.bp; R.purse = F.bp;
      if (n % HALLS[h].set === 0) R.setDone = true;
      if (BRAINS[h].at.includes(n + 1)) R.nextBrain = true;
      if (h === 'longroad') { T.hp = R.setDone ? {} : { ...T.hp, ...m.hp }; T.berry = false; }   // (a road cleared heals; m.hp: by party id)
      if (h === 'rental') T.offer = f.foes.map(({ key, level, moves, item }) => ({ key, level, moves, item }));
    }
    save.last = L; reply();
  }
  function teach(p, move, forget) {   // a TM or a tutor: the move as the Pokémon's own pool has it, by name
    if (!p) return false;
    const id = pool(p.key).find(x => x.id === move || x.name === nm(move))?.id || move;
    if (p.moves.includes(id)) return false;
    if (forget == null) { if (p.moves.length >= 4) return false; p.moves.push(id); } else p.moves[forget] = id;
    return true;
  }
  // flags the page may not set back (the page sends its whole flags object with each advSave)
  const OWN = /^(starter$|gift:|aldengift:|aldenDay$|legend:|league2:|leagueAgain$|symbol:|hook:|hookev:|thread:|berry:|pick:|field:)/;

  // ---- Nuzlocke (docs/adventure/NUZLOCKE.md): one catch per area, fainted is gone, a level cap at the next leader's ace
  const NZ_DEFAULTS = { dupes: true, shiny: true, cap: true };
  const nz = () => (save.mode === 'nuzlocke' && save.nz && !save.nz.over ? save.nz : null);
  function baseOf(k) {
    for (let i = 0; i < 3; i++) { const p = Object.keys(g.W.EVOLVE).find(x => g.W.EVOLVE[x]?.to === k) || Object.keys(g.W.STONES).find(x => Object.values(g.W.STONES[x]).includes(k)); if (!p) break; k = p; }
    return k;
  }
  function nzRule(area, key, shiny) {   // 'free': catch it, the area stays; 'mark': the area's one try; 'no': not catchable here
    const N = nz(); if (!N) return 'free';
    if (shiny && N.rules?.shiny) return 'free';
    if (N.areas[area]) return 'no';
    const b = baseOf(key);
    if (N.rules?.dupes && [...save.party, ...save.box, ...N.fallen].some(p => baseOf(p.key) === b)) return 'no';
    return 'mark';
  }
  function nzCap() {
    if (save.mode !== 'nuzlocke') return;
    const next = Object.entries(g.W.GYMS).sort((a, b) => a[1].order - b[1].order).find(([id]) => !save.badges.includes(id));
    const T = next && g.W.TRAINERS[next[1].leader];
    save.levelCap = T ? Math.max(...T.team.map(e => e.level)) : 100;
  }

  // ---- the area hooks: what each act checks and gives (hooks.js data, hookrun.js the page's side; server/hooks.mjs is not public)
  let armed = null;
  const HOURQ = /[?&]advhour=([\d.]+)/.exec(location.search);   // (the page's own test clock, so both agree)
  const hourNow = tz => (HOURQ ? +HOURQ[1] : g.HK.gameHour(Date.now(), tz ?? 0));
  const night = tz => g.HK.isNight(g.HK.phaseOf(hourNow(tz)));
  const healthy = () => save.party.some(p => p.hp > 0);
  const typesOf = p => (g.SP[p.key]?.types || []).map(x => String(x).toLowerCase());
  const hasType = t => save.party.some(p => p.hp > 0 && typesOf(p).includes(t));
  const pickOne = l => l[Math.floor(Math.random() * l.length)];
  function hook(id, act, m) {
    const HK = g.HK, F = save.flags, day = HK.today(), give = ([it, n]) => { bag(it, n); return { item: it, n }; }, i = +id.slice(id.lastIndexOf('_') + 1);
    const daily = k => F[k] !== day && (F[k] = day);
    if (id === 'cave_route2' && act === 'shout') return night(m.tz) && daily('hook:bats') ? { jump: true } : null;
    if ((id === 'cauldron_sourmire' || id === 'hook_bog_witch') && act === 'brew') {
      if (F['hook:brew'] === day || !Object.entries(HK.BREW.needs).every(([k, n]) => (save.bag[k] || 0) >= n)) return null;
      for (const [k, n] of Object.entries(HK.BREW.needs)) bag(k, -n);
      F['hook:brew'] = day; return give(HK.brewOf(day));
    }
    if (/^pylon_/.test(id) && act === 'unplug') return healthy() ? { jump: true } : null;
    if (/^stone_/.test(id) && act === 'touch') {
      const r = id.slice(6), S = HK.STONES[r]; if (!S || F['thread:stone:' + r] || !hasType(S.type)) return null;
      F['thread:stone:' + r] = true; return { ...give(S.gift), lit: HK.stonesLit(F) };
    }
    if (/^fire_route/.test(id) && act === 'wake') return HK.caravanRoute(day) === id.slice(5) && healthy() && daily('hook:carfire') ? { jump: true } : null;
    if (id === 'hook_caravan_trader' && act === 'buy') {
      const [it, n, price] = HK.caravanStall(day); if (F['hook:stall'] === day || save.money < price) return null;
      save.money -= price; F['hook:stall'] = day; return give([it, n]);
    }
    if (id === 'hook_caravan_teller' && act === 'listen') {
      if (F['thread:caravan:day'] !== day) { F['thread:caravan:day'] = day; F['thread:caravan:visits'] = (+F['thread:caravan:visits'] || 0) + 1; }
      const v = +F['thread:caravan:visits']; if (v >= HK.CARAVAN.visitsForSecret) F['thread:caravan:secret'] = true;
      return { n: v };
    }
    if (id === 'hook_caravan_secret' && act === 'gift') {
      const key = pickOne(HK.CARAVAN.secret.gift.filter(have));
      if (!F['thread:caravan:secret'] || F['thread:caravan:gift'] || !key || (save.party.length >= g.D.PARTY_MAX && save.box.length >= g.D.BOX_MAX)) return null;
      (save.party.length < g.D.PARTY_MAX ? save.party : save.box).push(newMon(key, HK.CARAVAN.secret.level, { shiny: true })); caught(key);
      F['thread:caravan:gift'] = true; return { mon: key };
    }
    if (id === 'scarecrow_route3' && act === 'poke') return night(m.tz) && healthy() && daily('hook:scarecrow') ? { jump: true } : null;
    if (/^lantern_fenmoor_/.test(id) && act === 'light') {
      if (!night(m.tz) || !hasType('fire')) return null;
      const bits = HK.lanternBits(F, day) | (1 << i), lit = [0, 1, 2, 3].filter(k => bits & (1 << k)).length;
      F['hook:lanterns'] = `${day}:${bits}`; return { n: lit, ...(lit === 4 && healthy() ? { jump: true } : {}) };
    }
    if (id === 'moon_duskhollow' && act === 'place') {
      if (!night(m.tz) || !(save.bag.moonstone > 0) || F['hook:moon']) return null;
      bag('moonstone', -1); F['hook:moon'] = true; return { placed: true, ...(healthy() ? { jump: true } : {}) };
    }
    if (id === 'moon_duskhollow' && act === 'dance') return night(m.tz) && F['hook:moon'] && !F['hookev:moon_duskhollow'] && healthy() ? { jump: true } : null;
    if (id === 'tanks_route4' && act === 'valve') return !F['hook:rainstop'] && healthy() ? { jump: true } : null;
    if (id === 'tide_brackwater' && act === 'search') {
      if (!HK.lowTide(hourNow(m.tz)) || !daily('hook:tide')) return null;
      return Math.random() < HK.TIDE.jump && healthy() ? { jump: true } : give(pickOne(HK.TIDE.finds));
    }
    if (id === 'den_echohollow' && act === 'look') { if (F['hook:wrenden']) return null; F['hook:wrenden'] = true; return give(['wrendrawing', 1]); }
    if (id === 'hook_kite_maker' && act === 'show') {
      const want = HK.KITE.types[HK.windOf(day)];
      if (F['hook:kite'] === day || !save.party.some(p => p.hp > 0 && typesOf(p).includes('flying') && typesOf(p).includes(want))) return null;
      save.money += HK.KITE.pay; F['hook:kite'] = day; return { n: HK.KITE.pay };
    }
    if (/^carve_mossgrove_/.test(id) && act === 'read') { const c = +F['hook:carve'] || 0; if (i !== c) return { n: c }; F['hook:carve'] = c + 1; return { next: true, n: c + 1 }; }
    if (id === 'clearing_mossgrove' && act === 'enter') return (+F['hook:carve'] || 0) >= 3 && !F['hookev:clearing_mossgrove'] && healthy() ? { jump: true } : null;
    if (/^gen_sparkfield_/.test(id) && act === 'switch') {
      const c = +F['hook:grid'] || 0; if (HK.GRID.order[c] !== i) { F['hook:grid'] = 0; return { tripped: true }; }
      F['hook:grid'] = c + 1; if (c + 1 < 3) return { n: c + 1 };
      F['hook:gridon'] = true; return { n: 3, ...(healthy() && !F['hookev:grid_sparkfield'] ? { jump: true } : {}) };
    }
    if (id === 'ring_glimmerglade' && act === 'step') { if (!night(m.tz) || !daily('hook:ring')) return null; F['hook:mirror'] = Date.now() + HK.RING.ms; return { on: true }; }
    if (id === 'ring_glimmerglade' && act === 'fairy') return +F['hook:mirror'] > Date.now() && healthy() ? { jump: true } : null;
    if (/^lily_sourmire_/.test(id) && act === 'sing') {
      const n = HK.frogSung(F, day); if (HK.frogSong(day)[n] !== i) { F['hook:frog'] = `${day}:0`; return { wrong: true }; }
      F['hook:frog'] = `${day}:${n + 1}`; if (n + 1 < HK.FROGS.len) return { n: n + 1 };
      F['hook:frogpath'] = true; return { up: true, n: n + 1 };
    }
    if (id === 'king_sourmire' && act === 'meet') return F['hook:frogpath'] && !F['hookev:king_sourmire'] && healthy() ? { jump: true } : null;
    if (/^bottle_route5_/.test(id) && act === 'read') return HK.bottleAt(day) === i && daily('hook:bottle') ? { n: HK.digOf(day) } : null;
    if (/^dig_/.test(id) && act === 'dig') return HK.digOf(day) === i && F['hook:bottle'] === day && daily('hook:dig') ? give(pickOne(HK.BOTTLE.finds)) : null;
    if (id === 'hook_cat' && act === 'follow') { F['hook:cat'] = true; return { open: true }; }
    if (id === 'well_thornwick' && act === 'throw') {   // a coin a day; with a Water type along, sometimes a Pokémon jumps out
      if (F['hook:well'] === day || save.money < HK.WELL.price) return null;
      save.money -= HK.WELL.price; F['hook:well'] = day;
      return hasType('water') && Math.random() < HK.WELL.waterJump ? { jump: true } : give(pickOne(HK.WELL.gifts));
    }
    if (id === 'vault_stormcrest' && act === 'open') {   // every pylon dark: the gift once, then its guardian until beaten or caught
      if (HK.pylonsOff(F) < HK.PYLON_ROUTES.length || F['hookev:vault_stormcrest']) return null;
      const first = !F['thread:vault']; F['thread:vault'] = true;
      return { ...(first ? give(HK.VAULT.gift) : {}), ...(healthy() ? { jump: true } : {}) };
    }
    if (id === 'shrine_crownspire' && act === 'touch')
      return HK.stonesLit(F) >= Object.keys(HK.STONES).length && save.beaten[HK.MYTHIC.champion] && !F['hookev:mythic_crownspire'] && healthy() ? { jump: true } : null;
    if (id === 'forge_ironvale' && act === 'light') {
      if (F['hook:forge'] || !hasType('fire')) return null;
      F['hook:forge'] = true; return !F['hookev:forge_ironvale'] && healthy() ? { jump: true } : {};
    }
    if (id === 'forge_ironvale' && act === 'smith') {
      const R = HK.FORGE.recipes[m.recipe]; if (!F['hook:forge'] || !R || (save.bag.ironore || 0) < R.ore) return null;
      bag('ironore', -R.ore); return give(R.make);
    }
    if ((id === 'hook_bazaar' || id === 'bazaar_thornwick') && act === 'buy') {   // the day's one treasure: money, or a barter
      const o = HK.bazaarOffer(day); if (F['hook:bazaar'] === day) return null;
      if (o.trade) { if ((save.bag[o.trade[0]] || 0) < o.trade[1]) return null; bag(o.trade[0], -o.trade[1]); }
      else { if (save.money < o.price) return null; save.money -= o.price; }
      F['hook:bazaar'] = day; return give(o.jar ? pickOne(o.jar) : [o.item, o.n]);
    }
    if (/^chime_mistral_/.test(id) && act === 'ring') {   // the day's tune back, chime by chime; a wrong one starts it again
      if (F['hook:bellgift'] === day) return null;
      const n = HK.bellRung(F, day); if (HK.bellTune(day)[n] !== i) { F['hook:bell'] = `${day}:0`; return { wrong: true }; }
      F['hook:bell'] = `${day}:${n + 1}`; if (n + 1 < HK.BELLS.len) return { step: n + 1 };
      const first = !F['hook:bellfirst']; F['hook:bellfirst'] = true; F['hook:bellgift'] = day;
      return { done: true, first, ...give(first ? HK.BELLS.first : pickOne(HK.BELLS.daily)) };
    }
    if (id === 'hook_buoy_marshal' && act === 'start') { F['hook:buoystart'] = true; return { go: true }; }
    if (id === 'hook_buoy_marshal' && act === 'finish') {   // each tier's prize once a day, a better tier beats today's; the first gold ever adds a gift
      const B = HK.BUOYS, fr = Math.floor(+m.frames), was = +F['hook:buoybest'] || 0;
      if (!F['hook:buoystart'] || !(fr >= HK.buoyMinFrames() && fr <= B.limit)) return null;   // (no start, or faster than the course allows)
      delete F['hook:buoystart'];
      const tier = HK.buoyTier(fr), out = { frames: fr, tier, best: !was || fr < was };
      if (out.best) F['hook:buoybest'] = fr;
      if (tier >= 0 && tier < HK.buoyToday(F, day)) { F['hook:buoy'] = `${day}:${tier}`; Object.assign(out, give(B.tiers[tier].prize)); }
      if (tier === 0 && !F['hook:buoygold']) { F['hook:buoygold'] = true; bag(...B.firstGold); Object.assign(out, { item2: B.firstGold[0], n2: B.firstGold[1] }); }
      return out;
    }
    return null;
  }
  const evOf = id => (id === 'cave_route2' ? 'bats_route2' : /^fire_/.test(id) ? 'caravan_fire' : /^lantern_fenmoor/.test(id) ? 'lanterns_fenmoor'
    : /^gen_sparkfield/.test(id) ? 'grid_sparkfield' : id === 'shrine_crownspire' ? 'mythic_crownspire' : id);   // (a spot's event: hooks.js EVENTS)
  function hookBattle(m) {   // a hook's armed Pokémon (hooks.js EVENTS)
    const HK = g.HK, day = HK.today(), id = m.id;
    const ev = evOf(id), E = HK.EVENTS[ev]; if (!E || armed !== ev || (E.when?.night && !night(m.tz))) return reply();
    armed = null;
    const route = HK.caravanRoute(day), ks = E.keys.filter(have);
    const key = E.rare ? HK.caravanRare(day, have) : E.first ? ks[0] : pickOne(ks), level = E.rare ? HK.CARAVAN.level[route] || 10 : rnd(E.level[0], E.level[1]);
    if (!key) return reply();
    const area = HK.spotById(id)?.map || save.map;
    wildFight(key, level, area, 'hook', area, { hook: ev, ...(E.biome ? { biome: E.biome } : {}) }, E.arena);
  }

  // ---- the DexNav (adventure/dexnav.js; server/adventure.mjs is not public). save.dexAt[area][key]: how many caught there (0: met);
  // save.dexnav: { area, key, chain, search }. A search's find gets ORAS's bonuses from the chain; beaten or caught adds one, else it breaks
  const dexAt = (area, key, n) => { if (!g.W.AREAS[area]) return; const at = ((save.dexAt ||= {})[area] ||= {}); at[key] = (at[key] || 0) + n; };
  const dexnavList = area => (g.W.AREAS[area] ? g.DN.areaSpecies(g.W.AREAS[area], { champion: !!save.beaten.champion_calder, have }) : []);
  const dexnavBackfill = () => save && !save.fresh && g.DN.backfill(save, g.W.AREAS, { champion: !!save.beaten?.champion_calder, have });   // (a save from before the DexNav)
  function dexnavFight(m) {
    const C = save.dexnav || {}, S = C.search, sp = dexnavList(m.area).find(s => s.key === m.want);
    if (!S || !sp || S.key !== m.want || S.area !== m.area || Date.now() > S.until) return reply();
    delete C.search;
    const chain = C.key === sp.key ? C.chain || 0 : 0, b = g.DN.bonuses(Math.random, chain, { canHold: id => !!g.W.ITEMS[id] });
    const level = Math.min(100, rnd(sp.min, sp.max) + b.plus), move = b.later ? g.DN.laterMove(g.D.learnset(pool(sp.key)), level, g.D.movesAt(pool(sp.key), level)) : null;
    wildFight(sp.key, level, m.area, S.kind, m.map, { dexnav: true, shiny: Math.random() < g.DN.shinyChance(chain, g.D.SHINY_ODDS), dn: { item: b.item, move } });
  }
  function dexnavChain(w, kept) {   // -> save.last.dexnav, what ow.js handleLast says
    const C = (save.dexnav ||= { chain: 0 }), was = C.key === w.key ? C.chain || 0 : 0;
    if (!kept) { C.chain = 0; return { chain: 0, broke: was }; }
    Object.assign(C, { key: w.key, area: w.area, chain: Math.min(g.DN.DEXNAV.chainMax, was + 1) });
    return { chain: C.chain };
  }

  // a save from before a legal-move fix: its Pokémon get the replacement moves, once per save (adventure/legalfix.js legalizeMon);
  // and one from before our patches' moves were left out loses those
  const legalized = new WeakSet();
  function legalizeSave() {
    if (!save || legalized.has(save)) return;
    legalized.add(save);
    for (const p of [...(save.party || []), ...(save.box || [])]) {
      g.LF.legalizeMon(p, mon => g.D.movesAt(pool(mon.key), mon.level));
      const left = p.moves?.filter(isSitesMove); if (left?.length < p.moves?.length) p.moves = left.length ? left : g.D.movesAt(pool(p.key), p.level);
    }
  }
  async function handle(m) {
    if (m.t === 'hello') return emit({ t: 'welcome', adventure: true, token: 'demo', name: m.name || 'Trainer', trainer: m.trainer || 'red', teams: null, ladder: {}, links: [] });
    if (!/^adv/.test(m.t)) return;
    await load();
    legalizeSave();
    dexnavBackfill();
    const h = H[m.t];
    if (h) await h(m); else reply();   // (anything not handled yet: the save as it is, so the page never waits)
  }
})();
