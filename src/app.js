import '/polyfills.js';
import '/roundrect.js';
import { rankOf, seasonName, TIERS, ptsText, eloOf, MASTER } from '/ranks.js';
import { STAT_BUFF } from '/buff1206.js';
import { ACHIEVEMENTS, LEVELS, LEVEL_COLORS, progress, completion } from '/achievements.js';
import {
  ITEMS,
  ITEM,
  KINDS,
  DEFAULTS,
  ROAD,
  unlocked,
  trainerOk,
  nextReward,
  LOCKED_TRAINERS,
  masteryOf,
  nextMastery,
  winStars,
  nextWinStar,
} from '/cosmetics.js';
import {
  INFO,
  ROSTER,
  LEGENDS,
  TRAINERS,
  NEW,
  FORMATS,
  FORMAT_NAME,
  DOUBLES,
  sharedTypes,
  ARENAS,
  arenaName,
  canMega,
  displayName,
  moveName,
  legalMoves,
  currentMoves,
  movesWanted,
  gimmickTaker,
  megaAllowed,
  extraGimmicks,
  blocksGimmick,
} from '/roster.js';
import {
  preloadJingles,
  unlockAudio,
  battleAudio,
  setMuted,
  setLevels,
  playSfx,
  menuMusic,
  audioTap,
  quietSpeakers,
  BATTLE_TRACKS,
  BATTLE_DEFAULT,
  previewTrack,
  stopPreview,
  previewing,
  broadcastMix,
  areaJingle,
} from '/audio.js';
import { startBroadcast } from '/broadcast.js';
import { startStream } from '/stream.js';
import { leagueTag } from '/league.js';
import { abilityText } from '/abilities.js';
import { HELD, HELD_KEYS, heldLimit, cantHold, cantUse } from '/helditems.js';
import { itemIconURL } from '/itemicons.js';
import { installPick4Banner } from '/pick4hour.js';
import { TYPES, cleanRules, ruleProblem, rulesText } from '/cuprules.js';
import { createTowerUI } from '/tower.js';
import { createDojo } from '/dojo.js';
import { createTicketsUI } from '/tickets.js';
import { createMultiwatch, MULTI_MAX } from '/multiwatch.js';
import { draw as drawBracket } from '/bracketview.js';
import { createHiLo } from '/hilo.js';
import { openDollEditor, dollFaceOn, dollUrl } from '/dolledit.js';
import * as dollModule from '/doll.js';
import { PHRASES, SAY_MAX, SAY_SLOTS, sayAllowed, sayPicks } from '/phrases.js';
import { shoutOf } from '/shouts.js';
import { startI18n, lang, setLang, LANG_LIST } from '/i18n.js';
import { startBackdrop } from '/backdrop.js';
import { setBraille, drawBrailleIn } from '/braille.js';
import { GUESSES } from '/grid.js';
import {
  STEER,
  actionOfKey,
  hintFor,
  hintHtml,
  keysText,
  onChange as onControlsChange,
  openControls,
  startPad,
  usedKeyboard,
  usingPad,
} from '/controls.js';
import { moveIn, moveNow, moveNotice, onOldAddress, justMoved } from '/move.js';
import { openWiki, WIKI_TOPICS } from '/wiki.js';
import { gimmickForm, GMAX_ATTACKS } from '/gmax.js';
import { SKINS, SKIN_MARK, skinOf } from '/skins.js';
await moveIn();
const byId = (e) => document.getElementById(e),
  el = (e, t, n) =>
    Object.assign(
      document.createElement(e),
      t
        ? {
            className: t,
          }
        : {},
      n != null
        ? {
            textContent: n,
          }
        : {},
    ),
  SCREENS = [
    'loading',
    'welcome',
    'elsewhere',
    'banned',
    'builder',
    'searching',
    'battle',
    'board',
    'room',
    'cup',
    'trophies',
    'myStats',
    'preview',
    'gridScreen',
    'tower',
    'vote',
    'multi',
    'tickets',
    'adventure',
  ];
let adventure = null;
const NO_MENU_MUSIC_SCREENS = new Set(['battle', 'multi']),
  show = (e) => {
    if (document.body.dataset.screen !== e) {
      const t = byId(e);
      (t.classList.remove('entering'),
        t.offsetWidth,
        t.classList.add('entering'),
        clearTimeout(t.enterT),
        (t.enterT = setTimeout(() => t.classList.remove('entering'), 900)));
    }
    (e === 'searching' && document.body.dataset.screen !== e && scrollTo(0, 0),
      document.body.dataset.screen === 'tower' &&
        e !== 'tower' &&
        send({
          t: 'towerAway',
        }),
      SCREENS.forEach((t) => {
        const n = byId(t);
        n && (n.hidden = t !== e);
      }),
      (document.body.dataset.screen = e),
      e !== 'searching' && e !== 'gridScreen' && (byId('gridPick').hidden = true),
      menuMusic(!NO_MENU_MUSIC_SCREENS.has(e)));
  };
for (const e of ['pointerdown', 'keydown'])
  addEventListener(
    e,
    () => {
      (unlockAudio(), menuMusic(!NO_MENU_MUSIC_SCREENS.has(document.body.dataset.screen)));
    },
    {
      once: true,
      capture: true,
    },
  );
const isPortugueseBrowser = [...(navigator.languages || []), navigator.language || ''].some((e) => /^pt\b/i.test(e)),
  noTranslateEl = (e, t, n) => {
    const a = el(e, t, n);
    return (isPortugueseBrowser && (a.setAttribute('translate', 'no'), a.classList.add('notranslate')), a);
  },
  shake = (e) => {
    e && (e.classList.remove('shake'), e.offsetWidth, e.classList.add('shake'));
  };
let mergingTeams = false,
  teamSyncTimer = null;
const store = {
    get(e, t) {
      try {
        const n = localStorage.getItem('pbr.' + e);
        return n == null ? t : JSON.parse(n);
      } catch {
        return t;
      }
    },
    set(e, t) {
      try {
        localStorage.setItem('pbr.' + e, JSON.stringify(t));
      } catch {}
      (e === 'teams' || e === 'saved') && !mergingTeams && syncTeams();
    },
  },
  iconSheetCache = new Map();
let staleReloadQueued = false;
function reloadStalePage() {
  if (staleReloadQueued) return;
  staleReloadQueued = true;
  const e = () => {
    if (game) return setTimeout(e, 5e3);
    try {
      if (Date.now() - (+sessionStorage.getItem('pbr.stale') || 0) < 6e5) return;
      sessionStorage.setItem('pbr.stale', String(Date.now()));
    } catch {
      return;
    }
    location.reload();
  };
  setTimeout(e, 1500);
}
let loadedVersion = null;
function newVersion(e) {
  if (!e) return;
  if (loadedVersion == null) {
    loadedVersion = e;
    return;
  }
  if (e === loadedVersion || document.getElementById('updateBar')) return;
  const t = document.createElement('div');
  ((t.id = 'updateBar'), t.setAttribute('role', 'status'));
  const n = document.createElement('button');
  ((n.className = 'primary'),
    (n.textContent = 'Reload'),
    (n.onclick = () => {
      if (game && !game.ended) {
        toast('Reloading when this battle is over.');
        const s = () => (game && !game.ended ? setTimeout(s, 2e3) : location.reload());
        s();
      } else location.reload();
    }));
  const a = document.createElement('button');
  ((a.textContent = 'Later'),
    (a.onclick = () => t.remove()),
    t.append(document.createTextNode('A new version of Pixelmon Battle is out.'), n, a),
    document.body.append(t));
}
const LEGENDARY_DEX = new Set([144, 145, 146, 150, 377, 378, 379, 486, 894, 895]),
  isShinyOn = (e) => !!me?.shiny?.own?.includes(e) && !me.shiny.off?.includes(e),
  skinOn = (e) => (skinOf(e, me?.skins?.[e]) && (ROSTER.includes(e) || ownsLegend(e)) ? me.skins[e] : null),
  keysWithLooks = (e) => e.flatMap((t) => (skinOn(t) ? [t, t + SKIN_MARK + skinOn(t)] : [isShinyOn(t) ? t + '*' : t])),
  battleKeysOf = (e, t) => (e.battleKeys ? e.battleKeys(t) : t.flatMap((n) => n.mons));
let adventureSpeciesRequest = null;
const loadAdventureSpecies = () =>
    (adventureSpeciesRequest ||= fetch('/adventure/species.json')
      .then((e) => e.json())
      .catch(() => ((adventureSpeciesRequest = null), null))),
  monImage = (e, t = false, n = null) => {
    const a = INFO[e];
    if (!a) {
      const p = game?.local?.adv || document.body.dataset.screen === 'adventure' || !!me?.cup?.catch;
      p || reloadStalePage();
      const u = new Image();
      return (
        (u.alt = ''),
        (u.style.visibility = 'hidden'),
        p &&
          loadAdventureSpecies().then((h) => {
            const m = h?.[e]?.dex;
            m &&
              ((u.onload = () => (u.style.visibility = '')),
              (u.onerror = null),
              (u.src = t ? `/baked2/shiny/portraits/${m}_Normal.png` : `/assets/portraits/${m}_Normal.png`),
              t && (u.onerror = () => (u.src = `/assets/portraits/${m}_Normal.png`)));
          }),
        u
      );
    }
    const s = skinOf(e, n);
    if (s?.portraits) {
      const p = new Image();
      return (
        (p.src = `/assets/portraits/${s.dex}_Normal.png`),
        (p.alt = ''),
        p.classList.add('skinimg'),
        (p.onerror = () => p.replaceWith(monImage(e, t))),
        p
      );
    }
    if ((s && a.icon && (t = false), !(s && a.icon) && (a.faces?.includes('Normal') || !a.icon))) {
      const p = new Image();
      return (
        (p.src = t ? `/baked2/shiny/portraits/${a.dex}_Normal.png` : `/assets/portraits/${a.dex}_Normal.png`),
        (p.alt = ''),
        (p.onerror = () => (p.style.visibility = 'hidden')),
        t && p.classList.add('shinyimg'),
        p
      );
    }
    const l = document.createElement('canvas');
    ((l.width = l.height = 56), (l.className = 'spriteicon'));
    const r = a.icon,
      d = (p) => {
        const u = document.createElement('canvas');
        ((u.width = r.w), (u.height = r.h));
        const h = u.getContext('2d');
        h.drawImage(p, 0, 0, r.w, r.h, 0, 0, r.w, r.h);
        const m = h.getImageData(0, 0, r.w, r.h).data;
        let f = r.w,
          y = r.h,
          k = 0,
          g = 0;
        for (let E = 0; E < r.h; E++)
          for (let I = 0; I < r.w; I++)
            m[(E * r.w + I) * 4 + 3] > 0 && ((f = Math.min(f, I)), (y = Math.min(y, E)), (k = Math.max(k, I)), (g = Math.max(g, E)));
        if (k < f) return;
        const $ = k - f + 1,
          A = g - y + 1,
          w = Math.min(52 / $, 52 / A),
          x = l.getContext('2d');
        ((x.imageSmoothingEnabled = false), x.drawImage(u, f, y, $, A, (56 - $ * w) / 2, (56 - A * w) / 2, $ * w, A * w));
      },
      c = s
        ? r.file.replace(`sprites/${a.dex}/`, `sprites/${s.dex}/`)
        : t
          ? `baked2/shiny/${a.dex}/${r.file.split('/').pop().replace('-Anim.png', '.png')}`
          : r.file;
    return (
      t && l.classList.add('shinyimg'),
      iconSheetCache.has(c) ||
        iconSheetCache.set(
          c,
          new Promise((p) => {
            const u = new Image();
            ((u.onload = () => p(u)), (u.onerror = () => p(null)), (u.src = '/' + c));
          }),
        ),
      iconSheetCache.get(c).then((p) => p && d(p)),
      l
    );
  },
  animDataCache = new Map(),
  sheetCache = new Map(),
  hopFramesCache = new Map(),
  loadAnimData = (e) => (
    animDataCache.has(e) ||
      animDataCache.set(
        e,
        fetch(`/assets/sprites/${e}/AnimData.xml`)
          .then((t) => (t.ok ? t.text() : ''))
          .then((t) => {
            const n = new DOMParser().parseFromString(t, 'text/xml'),
              a = {},
              s = {};
            for (const l of n.querySelectorAll('Anim')) {
              const r = l.querySelector('Name')?.textContent,
                d = l.querySelector('CopyOf')?.textContent;
              if (r) {
                if (d) {
                  s[r] = d;
                  continue;
                }
                a[r] = {
                  w: +l.querySelector('FrameWidth')?.textContent || 0,
                  h: +l.querySelector('FrameHeight')?.textContent || 0,
                  d: [...l.querySelectorAll('Durations > Duration')].map((c) => +c.textContent || 1),
                };
              }
            }
            for (const [l, r] of Object.entries(s))
              a[r] &&
                (a[l] = {
                  ...a[r],
                  sheet: a[r].sheet || r,
                });
            return a;
          })
          .catch(() => ({})),
      ),
    animDataCache.get(e)
  ),
  loadSheet = (e, t, n = false) => {
    const a = `${n ? 'shiny/' : ''}${e}/${t}`;
    return (
      sheetCache.has(a) ||
        sheetCache.set(
          a,
          n
            ? loadShinySheet(e, t)
            : new Promise((s) => {
                const l = new Image();
                ((l.onload = () => s(l)),
                  (l.onerror = () => {
                    const r = new Image();
                    ((r.onload = () => s(r)), (r.onerror = () => s(null)), (r.src = `/assets/sprites/${e}/${t}-Anim.png`));
                  }),
                  (l.src = `/baked2/${e}/${t}.png`));
              }),
        ),
      sheetCache.get(a)
    );
  },
  loadShinySheet = (e, t) =>
    new Promise((n) => {
      const a = new Image();
      ((a.onload = () => n(a)), (a.onerror = () => n(null)), (a.src = `/baked2/shiny/${e}/${t}.png`));
    }).then((n) => n || loadSheet(e, t)),
  cropFrame = (e, t, n) => {
    const a = document.createElement('canvas');
    ((a.width = t.w), (a.height = t.h));
    const s = a.getContext('2d');
    s.drawImage(e, n * t.w, 0, t.w, t.h, 0, 0, t.w, t.h);
    const l = s.getImageData(0, 0, t.w, t.h).data;
    let r = t.w,
      d = t.h,
      c = -1,
      p = -1;
    for (let u = 0; u < t.h; u++)
      for (let h = 0; h < t.w; h++)
        l[(u * t.w + h) * 4 + 3] > 8 && (h < r && (r = h), h > c && (c = h), u < d && (d = u), u > p && (p = u));
    return {
      t: a,
      x0: r,
      y0: d,
      x1: c,
      y1: p,
      ok: c >= r,
    };
  };
function teamSprite(e, t, n = false, a = null, s = 0) {
  const l = INFO[e],
    r = el('span', 'tsprite'),
    d = document.createElement('canvas');
  if ((r.append(d), !l?.dex)) return (r.replaceChildren(monImage(e, n, a)), r);
  const c = skinOf(e, a);
  (c && (n = false), n && d.classList.add('shinyimg'));
  const p = c?.dex || l.icon?.file?.match(/sprites\/([^/]+)\//)?.[1] || l.dex,
    u = (n ? 'shiny/' : '') + p,
    h = (!c && l.icon?.file?.match(/\/([A-Za-z0-9]+)Idle-Anim\.png$/)?.[1]) || '';
  return (
    (async () => {
      const m = await loadAnimData(p),
        f =
          m.Idle ||
          (l.icon && {
            w: l.icon.w,
            h: l.icon.h,
            d: [1],
          }),
        y = f && (await loadSheet(p, h + (m.Idle?.sheet || 'Idle'), n));
      if (!y) {
        r.replaceChildren(monImage(e, n));
        return;
      }
      if ((r.isConnected || (await new Promise((X) => requestAnimationFrame(X))), !r.isConnected)) return;
      const k = r.clientWidth || 64,
        g = Math.min(3, devicePixelRatio || 1),
        $ = Math.round(k * g),
        A = Math.round(k * 1.25 * g);
      ((d.width = $), (d.height = A));
      const w = cropFrame(y, f, 0);
      if (!w.ok) {
        r.replaceChildren(monImage(e, n));
        return;
      }
      const x = w.x1 - w.x0 + 1,
        E = w.y1 - w.y0 + 1,
        I = A - Math.round(k * 0.12 * g),
        B = w.y1 + 1 - f.h / 2,
        O = d.getContext('2d');
      O.imageSmoothingEnabled = false;
      let H = 1,
        ne = 0,
        q = 0;
      const j = (X, Q) => {
          const Te = X.filter((xt) => xt.ok),
            Ht = Math.min(w.y0 - f.h / 2, ...Te.map((xt) => xt.y0 - Q.h / 2)),
            bn = Math.max(x, ...Te.map((xt) => 2 * Math.max(Q.w / 2 - xt.x0, xt.x1 + 1 - Q.w / 2)));
          ((H = Math.min(($ * 0.92) / x, $ / bn, (A * 0.68) / E, (I - 2) / (B - Ht), 3 * g)),
            H >= 2 && (H = Math.floor(H)),
            (ne = $ / 2 - ((w.x0 + w.x1 + 1) / 2 - f.w / 2) * H),
            (q = I - B * H),
            r.style.setProperty('--shw', `${Math.round(Math.min(((x * H) / g) * 0.9, k * 0.8))}px`));
        },
        T = (X, Q) => {
          (O.clearRect(0, 0, $, A),
            O.drawImage(
              X.t,
              0,
              0,
              Q.w,
              Q.h,
              Math.round(ne - (Q.w / 2) * H),
              Math.round(q - (Q.h / 2) * H),
              Math.round(Q.w * H),
              Math.round(Q.h * H),
            ));
        },
        R = hopFramesCache.get(u);
      (j(R?.frames || [], R?.A2 || f), T(w, f));
      const U = m.Hop ? 'Hop' : m.Attack ? 'Attack' : null,
        Y = U && m[U];
      if (!R && Y) {
        const X = await loadSheet(p, h + (Y.sheet || U), n);
        if (
          !X ||
          (hopFramesCache.set(u, {
            frames: Y.d.map((Q, Te) => cropFrame(X, Y, Te)),
            A2: Y,
          }),
          !r.isConnected)
        )
          return;
        (j(hopFramesCache.get(u).frames, Y), T(w, f));
      }
      const J = hopFramesCache.get(u)?.frames || [];
      if ((T(w, f), !t || !J.length || matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      const G = Y.d.reduce((X, Q) => X + Q, 0),
        le = 40,
        me = performance.now() - s,
        Me = (X) => {
          if (!d.isConnected) return;
          let Q = Math.floor((X - me) / (1e3 / 60)) % (G + le),
            Te = 0;
          if (Q >= G) T(w, f);
          else {
            for (; Q >= Y.d[Te];) Q -= Y.d[Te++];
            J[Te]?.ok && T(J[Te], Y);
          }
          requestAnimationFrame(Me);
        };
      requestAnimationFrame(Me);
    })(),
    r
  );
}
const faceUrl = (e) => `/faces/${e}.png`,
  capitalizeWords = (e) => e.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (t, n, a) => n + a.toUpperCase()),
  TYPE_COLORS = {
    fire: '#f08030',
    water: '#4a8cf0',
    flying: '#9a86e8',
    ice: '#5cc8d8',
    dragon: '#6a3cf0',
    normal: '#a8a878',
    electric: '#e8c020',
    grass: '#5ab848',
    poison: '#a040a0',
    psychic: '#f85888',
    fighting: '#c03028',
    ground: '#e0c068',
    rock: '#b8a038',
    bug: '#a8b820',
    ghost: '#705898',
    dark: '#705848',
    steel: '#b8b8d0',
    fairy: '#ee99ac',
  },
  LIGHT_TYPES = new Set(['electric', 'ground', 'steel', 'normal', 'ice', 'fairy', 'bug', 'rock', 'flying']),
  typeChip = (e) => {
    const t = el('span', 'type' + (LIGHT_TYPES.has(e) ? ' light' : ''), e);
    return (t.style.setProperty('--tc', TYPE_COLORS[e]), t);
  };
let toastTimer = null;
function toast(e) {
  const t = byId('toast');
  ((t.textContent = e), (t.hidden = false), clearTimeout(toastTimer), (toastTimer = setTimeout(() => (t.hidden = true), 2600)));
}
const towerUI = createTowerUI({
    $: byId,
    el: el,
    show: show,
    sendMsg: (e) => send(e),
    toast: toast,
    shake: shake,
    img: monImage,
    typeChip: typeChip,
    faceUrl: faceUrl,
    me: () => me,
  }),
  dojo = createDojo({
    $: byId,
    el: el,
    toast: toast,
    store: store,
    show: show,
    startGame: (e) => (document.getElementById('advPauseVeil')?.remove(), unlockAudio(), startGame(e)),
    leaveBattle: () => leaveBattle(),
    game: () => game,
    team: () => currentTeam(),
    movesOf: (e) => (currentTeam().mons.includes(e) ? battleMovesOf(currentTeam(), e) : savedMovesOf(e)),
    INFO: INFO,
    ROSTER: ROSTER,
    LEGENDS: LEGENDS,
    HELD: HELD,
    HELD_KEYS: HELD_KEYS,
    ARENAS: ARENAS,
    canMega: canMega,
    displayName: displayName,
    moveName: moveName,
    trainer: () => me?.trainer || 'red',
    shinyMine: isShinyOn,
    skinMine: skinOn,
    pause: (e, t) => setPaused(e, t),
  }),
  ticketsUI = createTicketsUI({
    $: byId,
    el: el,
    show: show,
    sendMsg: (e) => send(e),
    toast: toast,
    shake: shake,
    img: monImage,
    name: (e) => displayName(e),
    dexNum: (e) => INFO[e]?.num || 9999,
    legendary: (e) => LEGENDARY_DEX.has(INFO[e]?.num),
    ball: () => ITEM[me.look?.ball] || ITEM[DEFAULTS.ball],
    sfx: (e, t) => playSfx(e, t),
    back: () => {
      (show('builder'), renderRoster(currentTeam(), FORMATS[format]));
    },
  }),
  multiwatch = createMultiwatch({
    $: byId,
    el: el,
    show: show,
    sendMsg: (e) => {
      const t = stream ? stream.wire(e) : e;
      t && send(t);
    },
    toast: toast,
    engineFor: (e) => (e ? loadEngine(e) : loadCurrentEngine()),
    calmCamera: (e) => calmCamera(e),
    lite: () => liteMode,
    fullScale: () => (isBroadcastPage ? 1 : renderScale()),
    sideName: (e, t) => sideName(e, t),
    cap: (e) => capitalizeWords(e),
    img: (e) => monImage(e),
    faceUrl: (e) => faceUrl(e),
    monName: (e) => displayName(e),
    onLeave: () => {
      me.cup ? (show('cup'), renderCup()) : (renderBuilder(), show('builder'));
    },
  });
let engineBundle = null;
const versionRequest = fetch('/api/version', {
    cache: 'no-store',
  })
    .then((e) => e.json())
    .then((e) => (engineBundle ||= e.bundle || null))
    .catch(() => null),
  engineImports = {},
  importEngine = (e, t = 0) => import((e ? `/bundles/${e}.js` : '/engine.bundle.js') + (t ? `?r=${t}` : '')),
  sleep = (e) => new Promise((t) => setTimeout(t, e)),
  loadEngine = (e) =>
    (engineImports[e || ''] ||= importEngine(e)
      .catch(() => sleep(1e3).then(() => importEngine(e, 1)))
      .catch(() => sleep(3e3).then(() => importEngine(e, 2)))
      .catch((t) => {
        throw (delete engineImports[e || ''], t);
      })),
  loadCurrentEngine = async () => loadEngine(engineBundle || (await versionRequest)),
  NAME_PATTERN = /^[\p{L}\p{N} ._'-]{2,16}$/u,
  squashSpaces = (e) => e.replace(/\s+/g, ' ').trim();
let socket = null;
const isStreamPage = location.pathname === '/stream',
  isBroadcastPage = location.pathname === '/broadcast' || isStreamPage;
if (isBroadcastPage) {
  const e = new URLSearchParams(location.search).get('key');
  (e && /^[a-f0-9]{32}$|^[a-f0-9]{48}$/.test(e) && store.set('token', e), store.get('name', '') || store.set('name', 'PB Broadcast'));
}
const me = {
    token: store.get('token', null),
    name: store.get('name', ''),
    trainer: store.get('trainer', 'red'),
    ladder: {},
    links: [],
  },
  stream = isStreamPage
    ? startStream({
        multi: multiwatch,
        el: el,
        img: (e) => monImage(e),
        faceUrl: (e) => faceUrl(e),
        monName: (e) => displayName(e),
        sideName: (e, t) => sideName(e, t),
        sendMsg: (e) => send(e),
        broadcastMix: broadcastMix,
        connected: () => socket?.readyState === 1,
      })
    : null,
  broadcast =
    isBroadcastPage && !isStreamPage
      ? startBroadcast({
          multi: multiwatch,
          me: () => me,
          el: el,
          img: (e) => monImage(e),
          faceUrl: (e) => faceUrl(e),
          monName: (e) => displayName(e),
          sideName: (e, t) => sideName(e, t),
          sendMsg: (e) => send(e),
          broadcastMix: broadcastMix,
          drawBracket: drawBracket,
          connected: () => socket?.readyState === 1,
        })
      : null;
let format = store.get('format', '3v3'),
  mode = store.get('mode', 'ranked');
['ranked', 'casual'].includes(mode) || (mode = 'ranked');
let randomTeams = store.get('random', false) === true;
const formatKey = (e = format, t = randomTeams) => (t ? 'r' + e : e);
let arena = store.get('arena', 'random');
arena !== 'random' && !ARENAS.some((e) => e.key === arena) && (arena = 'random');
const fillArenaSelect = (e, t, n = 'Random arena') => {
  (e.replaceChildren(new Option(n, 'random'), ...ARENAS.map((a) => new Option(a.name, a.key))), (e.value = t));
};
fillArenaSelect(byId('arenaPick'), arena);
let bannedArena = store.get('arenaBan', 'none');
(bannedArena === arena || !ARENAS.some((e) => e.key === bannedArena)) && (bannedArena = 'none');
const arenaSum = () => {
    const e = byId('arenaSum');
    e &&
      (e.textContent =
        (arena === 'random' ? 'Random' : arenaName(arena)) + (bannedArena !== 'none' ? ` \xB7 no ${arenaName(bannedArena)}` : ''));
  },
  fillArenaBan = () => {
    (byId('arenaBan').replaceChildren(
      new Option('No banned arena', 'none'),
      ...ARENAS.map((e) => {
        const t = new Option(`Ban ${e.name}`, e.key);
        return ((t.disabled = e.key === arena), t);
      }),
    ),
      (byId('arenaBan').value = bannedArena),
      arenaSum());
  };
(fillArenaBan(),
  byId('arenaBtn') &&
    (byId('arenaBtn').onclick = () => {
      const e = byId('arenaBox').hidden;
      ((byId('arenaBox').hidden = !e), byId('arenaBtn').setAttribute('aria-expanded', String(e)));
    }),
  (byId('arenaBan').onchange = () => {
    ((bannedArena = byId('arenaBan').value), store.set('arenaBan', bannedArena), arenaSum());
  }),
  (byId('arenaPick').onchange = () => {
    ((arena = byId('arenaPick').value),
      store.set('arena', arena),
      bannedArena === arena &&
        ((bannedArena = 'none'),
        store.set('arenaBan', bannedArena),
        toast(`${arenaName(arena)} is your arena now, so it is no longer banned.`)),
      fillArenaBan());
  }),
  fillArenaSelect(byId('cupArena'), 'random', 'Random arenas'));
const formatName = (e) => FORMAT_NAME[e] || (e?.[0] === 'r' && FORMAT_NAME[e.slice(1)] ? `Random ${FORMAT_NAME[e.slice(1)]}` : e);
let formatCounts = {};
const formatCount = (e) => [0, 1].map((t) => (formatCounts[e]?.[t] || 0) + (formatCounts['r' + e]?.[t] || 0));
function renderFormatCounts() {
  for (const e of byId('formats').children) {
    const [t, n] = formatCount(e.dataset.f),
      a = t + n;
    let s = e.querySelector('.cnt');
    if (!a) {
      (s?.remove(), e.removeAttribute('title'));
      continue;
    }
    (s || e.append((s = el('small', 'cnt'))),
      (s.textContent = a),
      (e.title = `${t} playing${n ? ` \xB7 ${n} in line` : ''}`),
      s.classList.toggle('low', a <= 2));
  }
}
function renderActivity(e) {
  const t = byId('activity'),
    n = (formatCounts = e.f || {});
  (t.replaceChildren(el('i', 'live', '●'), ` ${e.online} online`),
    (t.title =
      Object.keys(n)
        .filter((a) => n[a][0] + n[a][1] > 0)
        .map((a) => `${formatName(a)}: ${n[a][0]} playing${n[a][1] ? `, ${n[a][1]} in line` : ''}`)
        .join(' · ') || 'Nobody is in a battle right now'),
    (t.hidden = false),
    renderFormatCounts());
}
const MODE_NAMES = {
    ranked: 'Ranked',
    casual: 'Unranked',
    practice: 'Practice',
    friendly: 'Friendly',
    cup: 'Tournament',
    tower: 'Battle Tower',
  },
  teams = store.get('teams', {});
for (const e of Object.values(teams))
  if (e && e.items && typeof e.items == 'object') for (const t of Object.keys(e.items)) HELD[e.items[t]] || delete e.items[t];
const rankText = (e, t = '') => (e?.rankName ? `${e.rankName} \xB7 ${ptsText(e.pts, t)}` : ''),
  ladderFields = (e) => ({
    pts: e.pts,
    streak: e.streak,
    tier: e.tier,
    rank: e.rank,
    rankName: e.rankName,
    lo: e.lo,
    hi: e.hi,
    next: e.next,
    season: e.season,
    wins: e.wins,
    losses: e.losses,
    games: e.games,
    allWins: e.allWins,
    allLosses: e.allLosses,
  });
function renderProfileButton() {
  ((byId('profileBtn').hidden = !me.name),
    (byId('who').textContent = me.name),
    (byId('profileFace').src = faceUrl(me.trainer)),
    dollFaceOn(
      byId('profileFace'),
      (me.sup?.on && {
        on: true,
        sup: me.sup.id,
      }) ||
        (me.doll?.on && me.doll),
    ));
}
function renderDollSettings() {
  const e = !!me.doll;
  if (!byId('profDollOn')) return reloadStalePage();
  ((byId('profDollOn').checked = !!me.doll?.on),
    (byId('profDollOn').disabled = !e),
    (byId('profDollText').textContent = e ? 'Use my own trainer portrait' : 'Your own trainer portrait: create one'),
    (byId('profDollEdit').textContent = e ? 'Edit' : 'Create'),
    (byId('profDollFace').hidden = !e),
    e && (byId('profDollFace').src = dollUrl(me.doll)),
    (byId('profDollOn').onchange = (a) => {
      me.doll &&
        send({
          t: 'doll',
          doll: {
            ...me.doll,
            on: a.target.checked,
          },
        });
    }));
  const t = me.sup,
    n = byId('profSupRow');
  (n &&
    ((n.hidden = !t),
    t &&
      ((byId('profSupFace').src = dollUrl({
        on: true,
        sup: t.id,
      })),
      (byId('profSupText').textContent = `Use my supporter look (${t.name})`),
      (byId('profSupOn').checked = !!t.on),
      (byId('profSupOn').onchange = (a) =>
        send({
          t: 'supLook',
          on: a.target.checked,
        })))),
    (byId('profDollEdit').onclick = () =>
      openDollEditor({
        doll: me.doll,
        toast: toast,
        onSave: (a) => {
          (send({
            t: 'doll',
            doll: a,
          }),
            toast(a ? 'Saved. Your card, the VS screen and the battle show your trainer.' : 'Portrait deleted.'));
        },
      })));
}
function renderTrainerPick(e, t, n) {
  (e.replaceChildren(
    ...TRAINERS.filter((a) => a.key === t || !LOCKED_TRAINERS[a.key]?.only || trainerOk(a.key, unlockProgress())).map((a) => {
      const s = el('button', 'trainer');
      ((s.type = 'button'), s.setAttribute('role', 'radio'), s.setAttribute('aria-checked', String(a.key === t)));
      const l = new Image();
      ((l.src = faceUrl(a.key)), (l.alt = ''));
      const r = a.key !== t && !trainerOk(a.key, unlockProgress()) ? LOCKED_TRAINERS[a.key] : null;
      return (
        s.append(l, el('span', '', a.name)),
        r && (s.classList.add('locked'), s.append(el('small', 'req', unlockText(r)))),
        (s.onclick = () => {
          if (r) {
            (toast(`${a.name} unlocks ${unlockText(r, true)}.`), shake(s));
            return;
          }
          (n(a.key), renderTrainerPick(e, a.key, n));
        }),
        s
      );
    }),
  ),
    setTimeout(() => {
      const a = e.querySelector('[aria-checked=true]');
      a && a.offsetTop + a.offsetHeight > e.clientHeight && (e.scrollTop = a.offsetTop - e.clientHeight / 2 + a.offsetHeight / 2);
    }, 0));
}
let authInfo = {
  providers: [],
  guests: true,
};
const authRequest = fetch('/api/auth')
    .then((e) => e.json())
    .then((e) => (authInfo = e))
    .catch(() => {}),
  providerName = (e) => authInfo.providers.find((t) => t.id === e)?.name || e,
  SIGNIN_ERRORS = {
    expired: 'That sign-in took too long. Try again.',
    browser: 'That sign-in was started in another browser. Try again here.',
    cancelled: 'Sign-in was cancelled.',
    provider: 'Sign-in did not go through. Try again in a moment.',
  },
  signinHash = location.hash.match(/^#signin(?:-error=(\w+))?$/),
  discordHash = location.hash.match(/^#(link-discord|discord-linked|discord-link-error)$/)?.[1];
discordHash &&
  (discordHash === 'link-discord' && store.set('pendingDiscord', true),
  history.replaceState(null, '', location.pathname + location.search));
async function startDiscordLink() {
  try {
    if (onOldAddress) return moveNow();
    const e = await fetch('/auth/discord-roles/start', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        token: me.token,
      }),
    });
    if (!e.ok) throw new Error(e.status === 401 ? 'Sign in first, then link Discord.' : 'Linking is not available right now.');
    location.href = (await e.json()).url;
  } catch (e) {
    toast(e.message);
  }
}
function renderDiscordBox() {
  const e = byId('discordBox'),
    t = me.discord;
  if (((e.hidden = !t?.linkable), e.hidden)) return;
  const n = el('button', t.linked ? 'ghost small' : 'small', t.linked ? 'Unlink' : 'Link your rank to Discord');
  ((n.type = 'button'),
    (n.onclick = () =>
      t.linked
        ? send({
            t: 'discordUnlink',
          })
        : startDiscordLink()),
    e.replaceChildren(
      el('label', '', 'Discord'),
      el(
        'p',
        'muted small',
        t.linked
          ? `Linked${t.name ? ` to ${t.name}` : ''}: your rank, wins and medallions show on your Discord profile, and the PB Discord gives roles for them.`
          : 'Show your rank on your Discord profile and get rank roles in the PB Discord.',
      ),
      n,
    ));
}
{
  const e = location.hash.match(/^#(room|cup)=([A-Za-z0-9]{6}|S2|s2)$/);
  e &&
    (store.set(e[1] === 'room' ? 'pendingRoom' : 'pendingCup', e[2].toUpperCase()),
    history.replaceState(null, '', location.pathname + location.search));
}
const hashReplayId = +(location.hash.match(/^#replay=(\d{1,9})$/)?.[1] || 0);
hashReplayId && history.replaceState(null, '', location.pathname + location.search);
let justSignedIn = !!signinHash && !signinHash[1];
signinHash && history.replaceState(null, '', location.pathname + location.search);
async function startSignIn(e) {
  try {
    if (onOldAddress) return moveNow();
    const n = await (
      await fetch('/auth/start', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          provider: e,
          token: me.token,
        }),
      })
    ).json();
    if (!n.url) throw new Error(n.error);
    location.href = n.url;
  } catch (t) {
    toast(t.message || 'Sign-in is not available right now.');
  }
}
const signInButton = (e, t) => {
  const n = el('button', e.id, t);
  return ((n.type = 'button'), (n.onclick = () => startSignIn(e.id)), n);
};
function renderSignIn(e = '') {
  ((byId('startBtn').hidden = !authInfo.guests),
    (byId('signinBox').hidden = !authInfo.providers.length),
    (byId('newHere').hidden = authInfo.guests || !authInfo.providers.length),
    (byId('signinWhy').textContent =
      e ||
      (authInfo.guests
        ? 'Have an account? Sign in to keep your rating on any device.'
        : 'Sign in to play. Already have an account? Sign in with the same Discord or Google and you are back where you left off.')),
    byId('signinBtns').replaceChildren(
      ...authInfo.providers.map((t) => {
        const n = signInButton(t, `Sign in with ${t.name}`);
        return (
          (n.onclick = () => {
            const a = squashSpaces(byId('nameInput').value);
            (NAME_PATTERN.test(a) ? ((me.name = a), store.set('name', a)) : ((me.name = ''), store.set('name', '')),
              store.set('trainer', me.trainer),
              startSignIn(t.id));
          }),
          n
        );
      }),
    ));
}
let pendingWelcome = null;
function showWelcome(e) {
  if (game?.replay) {
    pendingWelcome = {
      note: e,
    };
    return;
  }
  (show('welcome'),
    renderTrainerPick(byId('trainerPick'), me.trainer, (t) => {
      me.trainer = t;
    }),
    (byId('nameInput').value = me.name || ''),
    byId('nameInput').focus(),
    renderSignIn(e));
}
const TIER_BALLS = {
    'Poké Ball': ['#e3262f', ''],
    'Great Ball': ['#2f6fe0', '<path d="M5 7.5 8 4M19 7.5 16 4" stroke="#e3262f" stroke-width="2.2" stroke-linecap="round"/>'],
    'Ultra Ball': ['#22242c', '<path d="M7 3.6v6.6M17 3.6v6.6" stroke="#ffd21f" stroke-width="2.4"/>'],
    'Master Ball': [
      '#7b3ad0',
      '<circle cx="7" cy="7.4" r="1.6" fill="#ff7ad1"/><circle cx="17" cy="7.4" r="1.6" fill="#ff7ad1"/><path d="M9.6 9.8 10.6 5.6l1.4 2.4 1.4-2.4 1 4.2" fill="none" stroke="#fff" stroke-width="1.1"/>',
    ],
    Champion: ['#e8b81c', '<path d="m12 3.4 1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z" fill="#fff6c8"/>'],
  },
  seasonLabel = (e) => seasonName(e);
function tierEmblem(e, t = false) {
  const [n, a] = TIER_BALLS[e.tier] || TIER_BALLS['Poké Ball'],
    s = el('span', 'emblem' + (t ? ' big' : ''));
  return (
    (s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/><path d="M1.6 12a10.4 10.4 0 0 1 20.8 0z" fill="${n}" stroke="#0b0d16" stroke-width="1.6"/>${a}<path d="M1.6 12h20.8" stroke="#0b0d16" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/></svg>`),
    (s.title = `${e.tier} \xB7 ${seasonLabel(e.season)} season \xB7 ${formatName(e.fmt)}`),
    s
  );
}
let svgIdCount = 0;
function cupEmblem(e, t = false) {
  if (e.kind === 'asterra') {
    const s = el('span', 'emblem cup' + (t ? ' big' : '')),
      l = 'hc' + svgIdCount++;
    return (
      (s.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${l}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fe0c8"/><stop offset="1" stop-color="#11706a"/></linearGradient><linearGradient id="${l}s" x1="0" x2="1"><stop offset="0" stop-color="#9aa4b4"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#b8c0cc"/></linearGradient></defs><path d="M16 2 L28 7 V16 C28 23 22 28 16 30 C10 28 4 23 4 16 V7 Z" fill="url(#${l}g)" stroke="#06302c" stroke-width="1.5"/><path d="M9 20 L10 12 L13.5 15.5 L16 10 L18.5 15.5 L22 12 L23 20 Z" fill="url(#${l}s)" stroke="#2a3340" stroke-width="1"/><rect x="9" y="20.5" width="14" height="2.4" rx="1" fill="url(#${l}s)" stroke="#2a3340" stroke-width=".8"/></svg>`),
      (s.title = e.name),
      s
    );
  }
  const n = el('span', 'emblem cup' + (t ? ' big' : '')),
    a = 'tc' + svgIdCount++;
  return (
    (n.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${a}g" x1="0" x2="1"><stop offset="0" stop-color="#a86a00"/><stop offset=".28" stop-color="#ffd84a"/><stop offset=".45" stop-color="#fff3b0"/><stop offset=".62" stop-color="#ffc21a"/><stop offset="1" stop-color="#8f5600"/></linearGradient><linearGradient id="${a}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf33"/><stop offset="1" stop-color="#b87400"/></linearGradient><linearGradient id="${a}b" x1="0" x2="1"><stop offset="0" stop-color="#3b1f5c"/><stop offset=".5" stop-color="#6a3aa0"/><stop offset="1" stop-color="#2a1545"/></linearGradient></defs><path d="M8.6 6.2H4.4v2.6c0 3.6 2.6 6 6 6.4" fill="none" stroke="#4a2c00" stroke-width="3.4" stroke-linecap="round"/><path d="M23.4 6.2h4.2v2.6c0 3.6-2.6 6-6 6.4" fill="none" stroke="#4a2c00" stroke-width="3.4" stroke-linecap="round"/><path d="M8.6 6.2H4.4v2.6c0 3.6 2.6 6 6 6.4" fill="none" stroke="url(#${a}d)" stroke-width="1.8" stroke-linecap="round"/><path d="M23.4 6.2h4.2v2.6c0 3.6-2.6 6-6 6.4" fill="none" stroke="url(#${a}d)" stroke-width="1.8" stroke-linecap="round"/><path d="M7.6 3.2h16.8v5.6c0 5.6-3.6 9.4-8.4 9.8-4.8-.4-8.4-4.2-8.4-9.8z" fill="url(#${a}g)" stroke="#4a2c00" stroke-width="1.1" stroke-linejoin="round"/><rect x="7.2" y="2.4" width="17.6" height="2.3" rx="1.1" fill="url(#${a}d)" stroke="#4a2c00" stroke-width="1"/><path d="M10 6v3c0 3.2 1.4 5.6 3.4 7" fill="none" stroke="#fffbe0" stroke-width="1.2" stroke-linecap="round" opacity=".7"/><path d="m16 6.4 1.25 2.55 2.8.4-2.03 1.98.48 2.8L16 12.8l-2.5 1.33.48-2.8-2.03-1.98 2.8-.4z" fill="#fffbe6" stroke="#a86a00" stroke-width=".6" stroke-linejoin="round"/><path d="M14.2 18.4h3.6l-.5 3.2h-2.6z" fill="url(#${a}g)" stroke="#4a2c00" stroke-width="1"/><rect x="11.6" y="21.2" width="8.8" height="2" rx=".9" fill="url(#${a}d)" stroke="#4a2c00" stroke-width="1"/><path d="M9.4 23.6h13.2l1.2 5.6H8.2z" fill="url(#${a}b)" stroke="#1a0b2e" stroke-width="1" stroke-linejoin="round"/><rect x="12.4" y="25.2" width="7.2" height="2.4" rx=".5" fill="url(#${a}g)" stroke="#4a2c00" stroke-width=".6"/><rect x="7.4" y="28.8" width="17.2" height="1.8" rx=".8" fill="url(#${a}d)" stroke="#4a2c00" stroke-width="1"/></svg>`),
    (n.title = e.name),
    n
  );
}
const appendLeagueTags = (e, t, n = false) => {
    const a = (t || []).map((s) => leagueTag(s?.league, n || t.length > 1)).filter(Boolean);
    a.length && e.append(...a);
  },
  appendCupEmblems = (e, t) => {
    for (const n of t || []) e.append(cupEmblem(n));
  },
  placingBadge = (e, t = false) => {
    const n = el('span', `placing p${e.place}${t ? ' big' : ''}`, `#${e.place}`);
    return ((n.title = `${seasonLabel(e.season)} \xB7 ${formatName(e.fmt)} \xB7 #${e.place}`), n);
  },
  appendPlacings = (e, t) => {
    for (const n of (t || []).slice().sort((a, s) => (s.season > a.season) - (s.season < a.season) || a.place - s.place))
      e.append(placingBadge(n));
  };
let challenges = null;
const timeLeftText = (e) => {
  const t = Math.max(0, Math.round((e - Date.now()) / 36e5));
  return t >= 48 ? `${Math.round(t / 24)} days` : `${t} h`;
};
function renderChallenges() {
  const e = byId('chBox');
  if (!challenges) {
    e.hidden = true;
    return;
  }
  const t = (u, h) =>
      u.map((m) => {
        const f = el('div', 'ch ' + h + (m.done ? ' done' : '')),
          y = el('i');
        y.style.width = `${(m.n / m.goal) * 100}%`;
        const k = el('span', 'prog');
        return (k.append(y), f.append(el('span', 'txt', m.text), el('span', 'cnt', m.done ? '✓' : `${m.n}/${m.goal}`), k), f);
      }),
    n = store.get('chFolded', true),
    a = (u) => u.filter((h) => h.done).length,
    s = el('button', 'chhead');
  if (
    ((s.type = 'button'),
    s.setAttribute('aria-expanded', String(!n)),
    s.append(
      el('b', '', 'Challenges'),
      el('span', 'stars', `\u2605 ${challenges.stars}${challenges.title ? ` \xB7 ${challenges.title}` : ''}`),
      el(
        'span',
        'muted small',
        n
          ? `today ${a(challenges.day.list)}/${challenges.day.list.length} \xB7 week ${a(challenges.week.list)}/${challenges.week.list.length}`
          : challenges.next
            ? `${challenges.next.stars - challenges.stars} \u2605 to ${challenges.next.title}`
            : '',
      ),
      el('span', 'grow'),
      el('span', 'chev', n ? '▸' : '▾'),
    ),
    (s.onclick = () => {
      (store.set('chFolded', !n), renderChallenges());
    }),
    n)
  ) {
    (e.replaceChildren(s), (e.hidden = false));
    return;
  }
  const l = nextReward(challenges.stars),
    r = el(
      'div',
      'muted small chroad',
      l ? `Next reward at ${l.stars} \u2605: ${KINDS[l.kind]} \xB7 ${l.name} (see your trainer panel)` : 'Every Star Road reward unlocked.',
    ),
    d = el('div', 'chcol'),
    c = el('div', 'chcol');
  (d.append(
    el('div', 'chsub', `Today \xB7 new in ${timeLeftText(challenges.day.ends)} \xB7 1 \u2605 each`),
    ...t(challenges.day.list, 'daily'),
  ),
    c.append(
      el('div', 'chsub', `This week \xB7 new in ${timeLeftText(challenges.week.ends)} \xB7 3 \u2605 each`),
      ...t(challenges.week.list, 'weekly'),
    ));
  const p = el('div', 'chcols');
  (p.append(d, c), e.replaceChildren(s, r, p), (e.hidden = false));
}
let champ = null;
const dateTimeText = (e) =>
  new Date(e).toLocaleString(void 0, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
function onChamp(e) {
  ((champ = e.champ),
    e.error && toast(e.error),
    e.ok && toast(e.ok),
    renderChamp(),
    champ.pending &&
      setTimeout(
        () =>
          send({
            t: 'champ',
          }),
        8e3,
      ));
}
function renderChamp() {
  const e = byId('champBox');
  if (!champ) {
    e.hidden = true;
    return;
  }
  const t = champ,
    n = store.get('champFolded', false),
    a = t.entry,
    s = el('button', 'chhead');
  ((s.type = 'button'), s.setAttribute('aria-expanded', String(!n)));
  const l = t.pending
    ? '…'
    : t.optOut
      ? 'staying out'
      : t.place
        ? `seed #${t.place}${t.closed ? '' : ' right now'}`
        : t.closed
          ? 'not in'
          : 'not in yet';
  if (
    (s.append(
      el('b', '', `\u{1F3C6} ${t.name}`),
      el('span', 'stars', l),
      el(
        'span',
        'muted small',
        t.closed
          ? t.startsAt
            ? `${t.resumes ? 'resumes' : 'starts'} ${dateTimeText(t.startsAt)}${t.teamsOpen && t.place ? ` \xB7 change your team by ${dateTimeText(t.teamsUntil)}` : ''}`
            : 'list is final'
          : t.cutoff
            ? `lock your team by ${dateTimeText(t.cutoff)}`
            : 'cut-off date coming soon',
      ),
      el('span', 'grow'),
      el('span', 'chev', n ? '▸' : '▾'),
    ),
    (s.onclick = () => {
      (store.set('champFolded', !n), renderChamp());
    }),
    n)
  ) {
    (e.replaceChildren(s), (e.hidden = false));
    return;
  }
  const r = t.startsAt ? dateTimeText(t.startsAt) : 'date coming soon',
    d = [
      s,
      el(
        'p',
        'small',
        `The top ${t.size} players of the ${formatName(t.format)} ladder ${t.closed ? 'at the cut-off play' : 'at the cut-off will play'} a live ${t.size}-player double-elimination tournament here on the site (${r}), streamed on the PB YouTube channel.${t.resumes ? ` It already started: the matches played so far count, and it resumes from where it left off with the same ${t.size} qualified players.` : ''}${t.teamsOpen ? ` Teams are open again: the qualified players can change their team until ${dateTimeText(t.teamsUntil)}. Then teams lock.` : ''} Lose once and you drop to the losers bracket; lose twice and you're out. Have the site open on the day: if you're not there, the bot plays your matches for you. ${t.closed ? (t.place ? `You play with ${t.teamsOpen ? 'the team you enter here before the deadline (first = lead, same team all tournament), or else ' : ''}your team from the cut-off list.` : '') : `You play with your locked team: the one you enter here (first = lead, same team all tournament), or else your most-used ${formatName(t.format)} ranked team this season.`}`,
      ),
    ],
    c = {
      banned: 'This account cannot take part.',
      'not signed in': 'Sign in with Discord or Google to take part.',
      'no team': `Play ${formatName(t.format)} ranked battles this season so you have a team, or enter one below.`,
    },
    p = t.pending
      ? 'Working out your place…'
      : t.optOut
        ? "You chose to stay out, so you won't be in the bracket."
        : t.closed
          ? t.place
            ? `You're in! Seed #${t.place} of ${t.size}.${t.teamsOpen ? ` You can change your team until ${dateTimeText(t.teamsUntil)}: build it above and press "Enter the team on screen".` : ''}`
            : 'You did not qualify this time.'
          : t.place
            ? `If the list were taken now, you'd be seed #${t.place} of ${t.size}.`
            : t.blocker && t.blocker.includes('/')
              ? `Play ${t.minGames} ${formatName(t.format)} ranked battles this season to qualify (${t.games}/${t.minGames}).`
              : c[t.blocker] || `Not in the top ${t.size} right now: keep climbing the ${formatName(t.format)} ladder.`;
  d.push(el('p', 'champstand', p));
  const u =
    t.team ||
    (a && {
      ...a,
      source: 'entered',
    });
  if (u && !t.optOut) {
    const h = el('div', 'champteam');
    (u.mons.forEach((m, f) => {
      const y = el('span', 'champmon');
      (y.append(monImage(m), el('span', '', `${f === 0 ? 'Lead: ' : ''}${displayName(m)}${u.gimmick?.mon === f ? ' (Mega)' : ''}`)),
        h.append(y));
    }),
      d.push(
        el(
          'div',
          'muted small',
          u.source === 'entered'
            ? `Your entered team${a ? ` (${dateTimeText(a.at)})` : ''}:`
            : u.source === 'list'
              ? `Your team from the cut-off list${t.teamsOpen ? ' (enter one to change it)' : ''}:`
              : `Your most-used ${formatName(t.format)} ranked team${t.closed ? '' : ' (enter one to choose)'}:`,
        ),
        h,
      ));
  }
  if (!t.closed || (t.teamsOpen && t.place)) {
    const h = el('div', 'row wrap');
    if (!t.optOut && (t.closed || t.blocker !== 'not signed in')) {
      const m = currentTeam(),
        f = format === t.format && m.mons.length === FORMATS[t.format] && !teamProblem(m),
        y = el('button', 'primary', a ? 'Replace with the team on screen' : 'Enter the team on screen');
      if (
        ((y.type = 'button'),
        (y.disabled = !f),
        (y.onclick = () =>
          send({
            t: 'champEnter',
            team: teamForServer(m),
          })),
        h.append(y),
        a)
      ) {
        const k = el('button', 'ghost', t.closed ? 'Keep my cut-off team' : 'Use my most-used team');
        ((k.type = 'button'),
          (k.onclick = () =>
            send({
              t: 'champWithdraw',
            })),
          h.append(k));
      }
      (d.push(h),
        f ||
          d.push(
            el(
              'p',
              'muted small',
              format !== t.format
                ? `To enter a team: switch the format above to ${formatName(t.format)} and build a full team.`
                : `To enter this team: ${teamProblem(m) || 'build a full team above'}.`,
            ),
          ));
    }
    if (!t.closed) {
      const m = el('label', 'champok'),
        f = el('input');
      ((f.type = 'checkbox'),
        (f.checked = t.optOut),
        (f.onchange = () =>
          send({
            t: 'champOptOut',
            out: f.checked,
          })),
        m.append(f, el('span', '', ' Keep me out of the championship and its stream (you will not be in the bracket).')),
        d.push(m));
    }
  }
  if (t.closed) {
    const h = el('button', 'primary', '🏆 Open the championship bracket');
    ((h.type = 'button'), (h.onclick = openChampBracket), d.push(h));
  }
  (e.replaceChildren(...d), (e.hidden = false));
}
const CHAMP_CUP_CODE = 'S2';
let champLive = null,
  titleBlinkTimer = null;
function openChampBracket() {
  (unlockAudio(),
    (cupRequested = true),
    send({
      t: 'cupView',
      code: CHAMP_CUP_CODE,
    }));
}
function renderChampBanner() {
  const e = byId('champBanner');
  if (!e) return;
  const t = champLive;
  if (((e.hidden = !t?.lock && !t?.stream), e.hidden)) return;
  const n = el('button', 'primary small', 'Bracket');
  n.onclick = openChampBracket;
  const a = t.lock
    ? [
        el('b', '', `\u{1F3C6} The ${t.name} is live!`),
        el('span', 'grow small', ' Online play is closed until it ends. Practice and the Battle Tower are open.'),
        n,
      ]
    : [el('b', '', `\u{1F3C6} The ${t.name}`), el('span', 'grow small', ' Watch it live on YouTube, with chat betting.'), n];
  if (t.stream) {
    const s = el('a', 'button small', '▶ Watch on YouTube');
    ((s.href = t.stream), (s.target = '_blank'), (s.rel = 'noopener'), a.splice(2, 0, s));
  }
  e.replaceChildren(...a);
}
function onChampCall(e) {
  if (
    (playSfx('ready', 1),
    e.phase === 'calling' && (toast('Your championship match is next! Press Ready.'), game || openChampBracket()),
    !document.hidden || titleBlinkTimer)
  )
    return;
  const t = document.title;
  let n = false;
  titleBlinkTimer = setInterval(() => {
    ((n = !n), (document.title = n ? '🏆 Your match!' : t));
  }, 1e3);
  const a = () => {
    document.hidden ||
      (clearInterval(titleBlinkTimer), (titleBlinkTimer = null), (document.title = t), document.removeEventListener('visibilitychange', a));
  };
  document.addEventListener('visibilitychange', a);
}
const champAdmin = (e, t = {}) =>
    send({
      t: 'adminChampRun',
      token: me.token,
      act: e,
      ...t,
    }),
  groupMinutes = (e) => (e === '3v3' ? 3 : 6);
function renderChampStatus(e) {
  const t = byId('cupMe'),
    n = e.champ,
    a = n.me,
    s = n.group,
    l = [],
    r =
      s && e.state === 'running'
        ? `Group ${s.n} \xB7 ${s.matches.length} match${s.matches.length > 1 ? 'es' : ''} at once \xB7 ${s.phase === 'calling' ? `starting in ${Math.max(0, Math.ceil(((s.callEndsAt || Date.now()) - Date.now()) / 1e3))} s (${s.ready}/${s.of} ready)` : s.phase === 'playing' ? 'playing now' : 'done'}${n.paused ? ' · paused' : ''} \xB7 ${n.playersIn} players left`
        : '';
  if (!n.started)
    l.push(
      el('b', '', e.you >= 0 ? `You're in! Seed #${e.you + 1} of ${e.players.length}.` : `${e.players.length} players qualified.`),
      el(
        'p',
        'muted small',
        `${n.startsAt ? `Starts ${dateTimeText(n.startsAt)}. ` : ''}${e.you >= 0 ? 'Your path is in the bracket below (Find me). Keep this page open when it starts: when your match comes up you hear a sound and get a Ready button. If you are not here, your team fights on auto.' : 'The bracket below is set: see every path to the final. Once it starts, every live match is in it to watch.'}`,
      ),
    );
  else if (e.state === 'done') l.push(el('b', '', `\u{1F3C6} Champion: ${e.champion}`));
  else if (e.you < 0) l.push(el('b', '', "You're watching"), el('p', 'muted small', r));
  else if (a?.out)
    l.push(el('b', '', 'You are out. Thanks for playing!'), el('p', 'muted small', `You can keep watching the matches below. ${r}`));
  else if (a) {
    const d = e.rounds.flat().find((h) => h.mine && h.winner == null && !h.empty),
      c = d && (d.my === 0 ? d.b : d.a),
      p = a.next,
      u = d?.live
        ? 'Your match is on!'
        : p?.groups === 0
          ? p.phase === 'calling'
            ? `Your match is starting${c ? ` vs ${c.name}` : ''}!`
            : 'Your match is starting!'
          : p?.groups === 1
            ? `You're in the next group${c ? ` (vs ${c.name})` : ''}`
            : p
              ? `About ${p.groups} groups until your match (about ${p.groups * groupMinutes(e.format)} min)`
              : 'Waiting…';
    if (
      (l.push(el('b', '', u)),
      l.push(
        el(
          'p',
          'muted small',
          `${a.losses === 1 ? 'Losers bracket: one more loss and you are out. ' : 'Winners bracket. '}Stay on this page: your match starts by itself, and your team fights on auto if you are away. ${r}`,
        ),
      ),
      p && p.groups <= 2 && !d?.live)
    ) {
      const h = el('button', a.ready ? '' : 'primary big', a.ready ? '✓ Ready' : 'Ready');
      ((h.disabled = a.ready),
        (h.onclick = () => {
          (unlockAudio(),
            loadCurrentEngine().catch(() => {}),
            send({
              t: 'champReady',
            }));
        }));
      const m = el('div', 'row wrap');
      (m.append(el('span', 'grow'), h), l.push(m));
    }
  }
  if (
    (n.started &&
      n.paused &&
      n.startsAt > Date.now() &&
      l.unshift(
        el('p', 'champstand', `Paused: it resumes ${dateTimeText(n.startsAt)} from where it left off. The matches already played count.`),
      ),
    n.stream && e.state !== 'done')
  ) {
    const d = el('div', 'row wrap champwatch'),
      c = el('a', 'button primary small', '▶ Watch the stream on YouTube');
    ((c.href = n.stream),
      (c.target = '_blank'),
      (c.rel = 'noopener'),
      d.append(c, el('span', 'muted small', 'Live with chat betting')),
      l.push(d));
  }
  if (n.admin) {
    const d = el('div', 'row wrap champadmin'),
      c = (p, u, h = '') => {
        const m = el('button', h + ' small', p);
        ((m.type = 'button'), (m.onclick = u), d.append(m));
      };
    (d.append(el('span', 'muted small', 'Admin:')),
      n.started
        ? e.state === 'running' && c(n.paused ? 'Resume' : 'Pause', () => champAdmin(n.paused ? 'resume' : 'pause'))
        : c(
            'Start the championship',
            () => confirm(`Start the ${e.name} with ${e.players.length} players now? Online play closes.`) && champAdmin('start'),
            'primary',
          ),
      c(n.lock ? 'Open online play' : 'Close online play', () =>
        champAdmin('lock', {
          on: !n.lock,
        }),
      ),
      c(n.stream ? 'Stream link ✓' : 'Set stream link', () => {
        const p = prompt('YouTube stream link (https://…), empty to clear:', n.stream || '');
        p != null &&
          champAdmin('stream', {
            url: p.trim(),
          });
      }),
      n.started &&
        e.state === 'running' &&
        c(
          '📺 Stream view',
          () => {
            (unlockAudio(),
              multiwatch.open(me.cup, {
                stream: true,
              }));
          },
          'primary',
        ),
      n.recap &&
        (n.recap.held
          ? c(
              '▶ Recap: go on',
              () =>
                champAdmin('recap', {
                  do: 'release',
                }),
              'primary',
            )
          : (c(
              '⏸ Hold recap',
              () =>
                champAdmin('recap', {
                  do: 'hold',
                }),
              'primary',
            ),
            c('+30 s', () =>
              champAdmin('recap', {
                do: 'more',
              }),
            ),
            c('⏭ Skip recap', () =>
              champAdmin('recap', {
                do: 'skip',
              }),
            ))),
      c(`\u{1F3AC} Broadcast: ${n.scene || 'auto'}`, () => {
        const p = prompt('Broadcast scene: auto, soon, break or final', n.scene || 'auto');
        p != null &&
          champAdmin('scene', {
            scene: p.trim().toLowerCase() || 'auto',
          });
      }),
      l.push(d));
  }
  ((t.hidden = false), t.replaceChildren(...l));
}
const unlockProgress = () => ({
  stars: me.stars || 0,
  best: me.best || 'Beginner',
  name: me.name || '',
});
function starsOn(e, t) {
  (e.classList.add('starred'),
    e.append(el('span', `wstars s${t}`, '★'.repeat(t))),
    (e.querySelector('.wstars').title = `${t} win star${t > 1 ? 's' : ''}`));
}
function markMastery(e, t) {
  const n = me.mastery?.[t],
    a = masteryOf(n),
    s = nextMastery(n),
    l = n?.u || 0,
    r = n?.k || 0,
    d = n?.w || 0,
    c = winStars(d),
    p = nextWinStar(d);
  ((e.title = `${displayName(t)}: used ${l}\xD7 \xB7 ${r} KO${r === 1 ? '' : 's'} \xB7 ${d} win${d === 1 ? '' : 's'}${a ? ` \xB7 ${a[0]} mastery` : ''}${s ? ` \xB7 ${s[0]} at ${s[1]} uses and ${s[2]} KOs` : ''}${p ? ` \xB7 ${'★'.repeat(c + 1)} at ${p} wins` : ''}`),
    c && starsOn(e, c),
    a && (e.classList.add('mastered'), e.style.setProperty('--mastery', a[3]), (e.dataset.mastery = a[0])));
}
const unlockText = (e, t) => (e.tier ? `${t ? 'when you reach ' : ''}${e.tier}` : `${t ? 'at ' : ''}${e.stars} \u2605`);
function applyNameColor(e, t) {
  const n = ITEM[t?.color]?.css;
  !n ||
    n === '#ffffff' ||
    (n.startsWith('linear')
      ? ((e.style.background = n), (e.style.webkitBackgroundClip = e.style.backgroundClip = 'text'), (e.style.color = 'transparent'))
      : (e.style.color = n));
}
function applyFrame(e, t) {
  const n = ITEM[t?.frame]?.css;
  !n || n === 'transparent' || (e.classList.add('framed'), e.style.setProperty('--frame', n));
}
function lookSwatch(e) {
  const t = el('span', 'swatch ' + e.kind);
  return (
    e.kind === 'ball'
      ? (t.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/><path d="M2 12a10 10 0 0 1 20 0z" fill="${e.top}" stroke="#0b0d16" stroke-width="1.6"/>${e.accent ? `<rect x="6" y="5" width="3.4" height="3.4" fill="${e.accent}"/><rect x="14.6" y="5" width="3.4" height="3.4" fill="${e.accent}"/>` : ''}<path d="M2 12h20" stroke="${e.band}" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/></svg>`)
      : e.kind === 'win'
        ? (t.textContent = {
            'w-none': '–',
            'w-confetti': '✦',
            'w-stars': '★',
            'w-fireworks': '✺',
            'w-crown': '♛',
          }[e.id])
        : (t.style.background = e.css || 'var(--panel2)'),
    t
  );
}
function makeLooksPicker() {
  const e = el('div', 'looks'),
    t = me.look || DEFAULTS,
    n = unlockProgress();
  for (const d of Object.keys(DEFAULTS)) {
    const c = el('div', 'lookrow');
    c.append(el('span', 'lk', KINDS[d]));
    for (const p of ITEMS.filter((u) => u.kind === d)) {
      const u = unlocked(p, n),
        h = el('button', 'lookopt' + (t[d] === p.id ? ' on' : '') + (u ? '' : ' locked'));
      ((h.type = 'button'),
        (h.title = u ? p.name : `${p.name}: unlocks ${unlockText(p, true)}`),
        h.append(lookSwatch(p)),
        u || h.append(el('small', 'req', unlockText(p))),
        (h.onclick = () => {
          if (!u) {
            toast(`${p.name} unlocks ${unlockText(p, true)}.`);
            return;
          }
          send({
            t: 'equip',
            kind: d,
            id: p.id,
          });
        }),
        c.append(h));
    }
    e.append(c);
  }
  const a = nextReward(n.stars),
    s = el('div', 'roadbar'),
    l = el('i'),
    r = [...ROAD].reverse().find((d) => d.stars <= n.stars)?.stars || 0;
  return (
    (l.style.width = a ? `${((n.stars - r) / (a.stars - r)) * 100}%` : '100%'),
    s.append(l),
    e.prepend(
      el(
        'p',
        'muted small',
        a
          ? `Star Road: ${n.stars} \u2605 \xB7 next at ${a.stars} \u2605: ${KINDS[a.kind]} \xB7 ${a.name}`
          : `Star Road complete: ${n.stars} \u2605`,
      ),
      s,
    ),
    e
  );
}
function showWinEffect(e) {
  const t = byId('endCard');
  if ((t.querySelectorAll('.fx').forEach((s) => s.remove()), !e || e === 'w-none')) return;
  if (e === 'w-crown') {
    t.append(el('div', 'fx crown', '♛'));
    return;
  }
  const n = e === 'w-fireworks' ? 3 : 36,
    a = el('div', 'fx ' + e);
  for (let s = 0; s < n; s++) {
    const l = el('i');
    (l.style.setProperty('--x', `${Math.random() * 100}%`),
      l.style.setProperty('--d', `${Math.random() * 0.8}s`),
      l.style.setProperty('--h', `${Math.floor(Math.random() * 360)}`),
      a.append(l));
  }
  (t.append(a), setTimeout(() => a.remove(), 3500));
}
function renderTrophies() {
  const e = byId('trophyBox'),
    t = me.emblems || [];
  if (
    (e.replaceChildren(
      el('label', '', 'Trophies'),
      el('p', 'muted small', `\u2605 ${me.stars || 0} challenge stars${challenges?.title ? ` \xB7 title: ${challenges.title}` : ''}`),
    ),
    e.append(makeLooksPicker()),
    me.trophies?.length)
  ) {
    const a = el('div', 'emblems');
    for (const s of me.trophies) {
      const l = el('div', 'emb');
      (l.append(
        cupEmblem(s, true),
        el(
          'span',
          'small',
          `${s.name}
${formatName(s.fmt)}`,
        ),
      ),
        a.append(l));
    }
    e.append(a);
  }
  if (me.placings?.length) {
    const a = el('div', 'emblems');
    for (const s of me.placings.slice().reverse()) {
      const l = el('div', 'emb');
      (l.append(
        placingBadge(s, true),
        el(
          'span',
          'small',
          `Season top 3
${seasonLabel(s.season)} \xB7 ${formatName(s.fmt)}`,
        ),
      ),
        a.append(l));
    }
    e.append(a);
  }
  if (!t.length) {
    e.append(
      el('p', 'muted small', 'Season emblems: reach Poké Ball or higher in a season to earn one (handed out when the season ends).'),
    );
    return;
  }
  const n = el('div', 'emblems');
  for (const a of t.slice().reverse()) {
    const s = el('div', 'emb');
    (s.append(
      tierEmblem(a, true),
      el(
        'span',
        'small',
        `${a.tier}
${seasonLabel(a.season)} \xB7 ${formatName(a.fmt)}`,
      ),
    ),
      n.append(s));
  }
  e.append(n);
}
function renderAccount() {
  const e = me.links.map(providerName),
    t = authInfo.providers.filter((s) => !me.links.includes(s.id));
  ((byId('acctBox').hidden = !authInfo.providers.length && !me.links.length),
    (byId('acctText').textContent = e.length
      ? `Signed in with ${e.join(' and ')}.`
      : 'Playing as a guest: this account lives in this browser only. Sign in to keep it on any device.'));
  const n = el('button', 'ghost', 'Sign out');
  ((n.type = 'button'),
    (n.onclick = () => {
      (e.length || confirm('Sign out? A guest account cannot be got back afterwards.')) &&
        send({
          t: 'signout',
        });
    }));
  const a = el('button', 'ghost delacct', 'Delete account');
  ((a.type = 'button'),
    (a.onclick = () => deleteAsk(e)),
    byId('acctBtns').replaceChildren(
      ...t.map((s) => signInButton(s, e.length ? `Also link ${s.name}` : `Sign in with ${s.name}`)),
      ...(e.length ? [n] : []),
      a,
    ),
    byId('acctDel')?.remove());
}
function deleteAsk(e) {
  if (byId('acctDel')) return byId('acctDel').remove();
  const t = el('div', 'acctdel');
  t.id = 'acctDel';
  const n = el('input');
  ((n.placeholder = 'Type DELETE'), (n.autocomplete = 'off'), n.setAttribute('aria-label', 'Type DELETE to confirm'));
  const a = el('button', 'danger', 'Delete my account forever');
  ((a.type = 'button'), (a.disabled = true));
  const s = el('p', 'err');
  ((s.id = 'acctDelErr'), s.setAttribute('role', 'alert'));
  const l = el('button', 'ghost', 'Keep my account');
  ((l.type = 'button'),
    (l.onclick = () => t.remove()),
    (n.oninput = () => {
      a.disabled = n.value.trim() !== 'DELETE';
    }),
    (a.onclick = () => {
      n.value.trim() === 'DELETE' &&
        ((a.disabled = true),
        (a.textContent = 'Deleting…'),
        (s.textContent = ''),
        send({
          t: 'deleteAccount',
          confirm: 'DELETE',
        }) ||
          ((s.textContent = 'Not connected. Try again in a moment.'), (a.disabled = false), (a.textContent = 'Delete my account forever')));
    }));
  const r = el('ul', 'small');
  for (const d of [
    'Your name, ranks and points in every format, Elo and season emblems',
    'Your Pokémon, items, looks, tickets, shinies and trophies',
    'Your teams, friends, Battle Tower runs and Asterra saves',
    e.length ? `Your ${e.join(' and ')} sign-in${e.length > 1 ? 's' : ''}` : 'This guest account in this browser',
    'Your Pixelmon Battle rank role and profile card on Discord, if you linked them',
  ])
    r.append(el('li', '', d));
  (t.append(
    el('p', '', "Delete your account? This can't be undone."),
    el('p', 'muted small', 'Deleted for good:'),
    r,
    el(
      'p',
      'muted small',
      `Battles you played stay in the other players' history as "Deleted player", so their records don't change. Our backups keep a copy for up to 30 days, then it is gone there too.`,
    ),
    n,
    el('div', 'row center-row', ''),
    s,
  ),
    t.querySelector('.row').append(l, a),
    byId('acctBox').append(t),
    n.focus());
}
let playingElsewhere = false,
  accountClosed = false,
  elsewhereTimes = [];
const askForName = () =>
  setTimeout(() => {
    game || (byId('profileBtn').click(), (byId('profErr').textContent = 'Pick your trainer name.'));
  }, 400);
function connect() {
  serverReady = false;
  const e = (socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`));
  ((e.onopen = () =>
    send({
      t: 'hello',
      token: me.token,
      name: me.name,
      trainer: me.trainer,
      signin: justSignedIn || void 0,
    })),
    (e.onmessage = (t) => {
      e === socket && onMessage(JSON.parse(t.data));
    }),
    (e.onclose = () => {
      e !== socket ||
        playingElsewhere ||
        accountClosed ||
        (game && (byId('note').textContent = 'Connection lost, reconnecting…'), setTimeout(connect, 1500));
    }));
}
byId('playHereBtn').onclick = () => {
  ((playingElsewhere = false), show('loading'), connect());
};
const send = (e) =>
    game?.local && LOCAL_MESSAGES.has(e.t) ? handleLocalMessage(e) : socket?.readyState === 1 && (socket.send(JSON.stringify(e)), true),
  LOCAL_MESSAGES = new Set(['input', 'ready', 'hash', 'surrender', 'net', 'resync']);
function handleLocalMessage(e) {
  const t = game;
  if (e.t === 'input' && !t.ended) {
    const { t: n, ...a } = e,
      s = {
        ...a,
        at: (t.b?.frame ?? 0) + 1,
        side: t.side,
      };
    (t.all.push(s), addInput(s));
  }
  return (
    e.t === 'surrender' &&
      t.b &&
      !t.ended &&
      !t.local?.dojo &&
      !(t.local?.adv && !(t.local.wild && e.run)) &&
      endLocalBattle(t, {
        surrender: t.side,
      }),
    e.t === 'ready' &&
      t.startAt == null &&
      (t.local?.plain && t.advBanner && showTrainerBanner(t.advBanner),
      (t.startAt = performance.now() + (t.local?.dojo ? 600 : t.local?.wild ? 0 : t.local?.plain ? 1600 : 3e3)),
      scheduleStart(t)),
    true
  );
}
function ownBattleMons(e) {
  if (!e.dbl) return e.b.teams[e.side]?.mons || [];
  const t = [];
  for (const n of e.b.teams)
    if (n.side === e.side && (e.slots || [0, 1]).includes(n.slot)) for (const a of n.mons || []) a && a.rkI != null && (t[a.rkI] = a);
  return t;
}
function endLocalBattle(e, t = {}) {
  if (e.local.dojo) return dojo.ended(e);
  const n = t.surrender != null ? 1 - t.surrender : (e.b.winner?.side ?? null),
    a = !!e.b.rkTimeout;
  if (e.local.adv) {
    const s = t.surrender != null,
      l = t.caught || (!s && n === e.side),
      r = ownBattleMons(e),
      d = e.teams[e.side]?.monIds || [],
      c = Object.fromEntries(
        r.map((u, h) => [d[h], u.fainted || u.hp <= 0 ? 0 : Math.round((u.hp / u.maxHp) * 1e3) / 1e3]).filter(([u]) => u != null),
      ),
      p = r.map((u, h) => (h === 0 || !u.hidden || u.fainted || u.hp < u.maxHp ? d[h] : null)).filter((u) => u != null);
    document.getElementById('advBattleBar')?.remove();
    for (const u of document.querySelectorAll('.hl-ballpick')) u.remove();
    (window.__advQuit && ((window.__advQuit = null), (window.__advBattle = null)),
      l && !t.caught ? setTimeout(() => areaJingle('victory'), 900) : !l && !s && !t.caught && setTimeout(() => areaJingle('defeat'), 150),
      onGameEnd({
        id: e.id,
        winner: l ? e.side : s ? null : n,
        side: e.side,
        mode: 'adventure',
        timeout: a,
        ...t,
      }),
      adventure?.result({
        id: e.id,
        won: l,
        ran: s,
        caught: !!t.caught,
        hp: c,
        used: p,
        frame: e.b.frame,
        inputs: e.all,
      }));
    return;
  }
  (onGameEnd({
    id: e.id,
    winner: n,
    side: e.side,
    mode: 'tower',
    timeout: a,
    ...t,
  }),
    towerUI.result({
      floor: e.local.floor,
      won: n === e.side,
      frame: e.b.frame,
      inputs: e.all,
    }));
}
function onMessage(e) {
  if (e.t === 'welcome') {
    if (Array.isArray(e.arenas) && e.arenas.length) {
      const a = new Set(e.arenas);
      for (let s = ARENAS.length; s--;) a.has(ARENAS[s].key) || ARENAS.splice(s, 1);
      (arena !== 'random' && !a.has(arena) && (arena = 'random'), bannedArena !== 'none' && !a.has(bannedArena) && (bannedArena = 'none'));
    }
    if (
      ((justSignedIn = false), e.adventure && addAdvButton(), newVersion(e.version), e.bundle && (engineBundle = e.bundle), e.needSignIn)
    ) {
      authRequest.then(() => showWelcome(e.signinError && SIGNIN_ERRORS[e.signinError]));
      return;
    }
    for (
      e.signinError && toast(SIGNIN_ERRORS[e.signinError]),
        e.signedIn &&
          toast(
            e.switched
              ? `Signed in with ${providerName(e.signedIn)}. Welcome back, ${e.name}!`
              : `Signed in with ${providerName(e.signedIn)}.`,
          ),
        e.pickName && askForName(),
        me.discord = e.discord || null,
        me.played = e.played || 0,
        me.discordAsked = !!e.discordAsked,
        me.ytAsked = !!e.ytAsked,
        mergeServerTeams(e.teams, !!e.signedIn),
        discordHash === 'discord-linked' && setTimeout(() => toast('Linked! Your rank now shows on Discord.'), 600),
        discordHash === 'discord-link-error' &&
          setTimeout(() => toast("Linking to Discord didn't go through. Try again from your trainer panel."), 600),
        store.get('pendingDiscord', false) &&
          e.discord?.linkable &&
          !e.pickName &&
          (store.set('pendingDiscord', false), setTimeout(startDiscordLink, 300)),
        me.nicks = e.nicks || {},
        me.skins = e.skins || {},
        me.nickTier = e.nickTier || 'Master',
        me.mastery = e.mastery || {},
        me.showcase = e.showcase || null,
        me.emblems = e.emblems || [],
        me.placings = e.placings || [],
        me.trophies = e.trophies || [],
        me.stars = e.stars || 0,
        me.look = e.look || {
          ...DEFAULTS,
        },
        me.best = e.best || 'Beginner',
        me.token = e.token,
        me.ladder = e.ladder,
        me.name = e.name,
        me.trainer = e.trainer || me.trainer,
        me.links = e.links || [],
        store.set('token', e.token),
        store.set('name', me.name),
        store.set('trainer', me.trainer),
        renderProfileButton(),
        game &&
          !game.ended &&
          !game.local &&
          !e.inMatch &&
          showMatchLost('The match was cut off (the server restarted). It does not count.'),
        towerUI.resend(),
        e.nameTaken && toast(`"${e.nameTaken}" is taken, so you are ${me.name}. Change it from your trainer button.`),
        e.away && showAwayResult(e.away),
        serverReady = true;
      queuedErrors.length;
    )
      send(queuedErrors.shift());
    (send({
      t: 'champ',
    }),
      multiwatch.isOpen() ? multiwatch.reconnected() : game || (renderBuilder(), show('builder')));
    const t = store.get('pendingRoom', null);
    t &&
      (store.set('pendingRoom', null),
      (roomRequested = true),
      send({
        t: 'roomJoin',
        code: t,
      }));
    const n = store.get('pendingCup', null);
    (n
      ? (store.set('pendingCup', null),
        (cupRequested = true),
        send({
          t: 'cupView',
          code: n,
        }))
      : me.cup?.champTour &&
        send({
          t: 'cupView',
          code: me.cup.code,
        }),
      broadcast?.welcome(e),
      stream?.welcome(e));
  }
  if (
    (e.t === 'room' && onRoom(e.room),
    e.t === 'cup' && onCup(e.cup),
    e.t === 'cupPool' && (Object.assign(cupPools, e.pools || {}), document.body.dataset.screen === 'cup' && renderCup()),
    e.t === 'champ' && onChamp(e),
    e.t === 'champCall' && onChampCall(e),
    e.t === 'champLock' && ((champLive = e), renderChampBanner()),
    e.t === 'adminChampRun' && (e.error || e.ok) && toast(e.error || e.ok),
    e.t === 'cupError' && (toast(e.msg), (byId('cupErr').textContent = e.msg)),
    e.t === 'roomError' && (toast(e.msg), (byId('friendErr').textContent = e.msg)),
    e.t === 'profile' &&
      (e.error
        ? ((byId('profErr').textContent = e.error), (byId('profile').hidden = false), profTab('me'), shake(byId('profName')))
        : (byId('profile').hidden = true),
      (me.name = e.name),
      (me.trainer = e.trainer),
      store.set('name', me.name),
      store.set('trainer', me.trainer),
      renderProfileButton()),
    e.t === 'reported' &&
      (e.error
        ? ((byId('repErr').textContent = e.error), (byId('repSend').disabled = false), shake(byId('reportForm')))
        : ((byId('report').hidden = true), (byId('repText').value = ''), toast('Thanks! Your report was sent.'))),
    e.t === 'cut' && e.requeued
      ? (game && !game.local && leaveBattle(), toast(e.msg))
      : e.t === 'cut' && (game && !game.ended && !game.local ? showMatchLost(e.msg, e.title) : game || (toast(e.msg), show('builder'))),
    e.t === 'pickName' && askForName(),
    e.t === 'friends' && ((friends = e.list), renderFriends()),
    e.t === 'discord' && ((me.discord = e), renderDiscordBox(), toast('Unlinked from Discord.')),
    e.t === 'challenges' && ((challenges = e), (me.stars = e.stars), renderChallenges()),
    e.t === 'look' && ((me.look = e.look), renderTrophies()),
    e.t === 'grid' && onGrid(e),
    e.t === 'trophies' && (clearTimeout(trophyLoadTimer), renderTrophyRoom(e.S, e.R)),
    e.t === 'medal' && toast(`Medallion earned: ${e.name} \xB7 ${LEVELS[e.level - 1] || 'Master'}!`),
    e.t === 'legend' && e.key)
  ) {
    const t = (me.legend ||= {})[e.key];
    ((me.legend[e.key] = {
      v: e.v,
      own: !!e.own,
      lit: !!e.lit,
      label: e.label,
      fx: e.fx || null,
      note: e.note || (t?.v === e.v ? t.note : null),
      bd: e.bd || null,
      door: e.door || null,
    }),
      e.say && toast(e.say),
      document.body.dataset.screen === 'builder' && !game && renderRoster(currentTeam(), FORMATS[format]));
  }
  if (
    (e.t === 'chamber' && e.key && onChamber(e),
    e.t === 'rec' && import('/eventrec.js').then((t) => t.setRecording(!!e.on, send)).catch(() => {}),
    e.t === 'evAck' && import('/eventrec.js').then((t) => t.ack(e.q)).catch(() => {}),
    e.t === 'skins')
  ) {
    ((me.skins = e.skins || {}), e.error && toast(e.error), byId('builder').hidden || renderBuilder());
    return;
  }
  if (e.t === 'nicks') {
    ((me.nicks = e.nicks || {}), e.error ? toast(e.error) : toast('Nickname saved.'), byId('myStats').hidden || renderMyStats());
    return;
  }
  if (e.t === 'mastery') {
    const t = me.mastery || {};
    ((me.mastery = e.mastery), byId('myStats').hidden || renderMyStats());
    for (const n of Object.keys(e.mastery)) {
      const a = masteryOf(t[n]),
        s = masteryOf(e.mastery[n]);
      s && s !== a && toast(`${displayName(n)} reached ${s[0]} mastery!`);
    }
  }
  if (
    (e.t === 'challengeDone' &&
      (toast(`Challenge done: ${e.text} \xB7 +${e.stars} \u2605${e.title && e.title !== me.title ? ` \xB7 New title: ${e.title}!` : ''}`),
      (me.title = e.title)),
    e.t === 'friendError' && ((byId('friendErr').textContent = e.msg), toast(e.msg)),
    e.t === 'friendAsked' && toast(`${e.name} wants to be your friend. Open Friends to accept.`),
    e.t === 'partyInvite')
  ) {
    pendingInvite = {
      ...e,
      party: true,
    };
    const t = pendingInvite;
    ((byId('inviteText').textContent = `${e.from} wants to team up for Tag team battles: you'll be partners on the same side.`),
      game ? toast(`${e.from} wants to team up: answer after your battle.`) : ((byId('inviteModal').hidden = false), playSfx('clash', 0.4)),
      setTimeout(() => {
        pendingInvite === t && ((pendingInvite = null), (byId('inviteModal').hidden = true));
      }, 2 * 6e4));
  }
  if ((e.t === 'doll' && ((me.doll = e.doll), (me.sup = e.sup || null), renderProfileButton(), renderDollSettings()), e.t === 'party')) {
    const t = me.party;
    ((me.party = e.partner),
      renderPartyBox(),
      renderFriends(),
      e.partner && !t
        ? (toast(`Teamed up with ${e.partner.name}! Pick Tag team and both press Find battle.`),
          game || ((format = 'tag'), renderBuilder()))
        : !e.partner && t && toast(`You're no longer teamed up with ${t.name}.`));
  }
  if (
    (e.t === 'invite' &&
      ((pendingInvite = e),
      (byId('inviteText').textContent = `${e.from} challenges you to a friendly ${formatName(e.format)} battle.`),
      game
        ? toast(`${e.from} challenged you: answer after your battle (Friends).`)
        : ((byId('inviteModal').hidden = false), playSfx('clash', 0.4)),
      setTimeout(() => {
        pendingInvite === e && ((pendingInvite = null), (byId('inviteModal').hidden = true));
      }, 2 * 6e4)),
    e.t === 'banned' &&
      ((accountClosed = true),
      game && leaveBattle(),
      (byId('profile').hidden = true),
      (byId('bannedWhy').textContent = e.reason ? `Reason: ${e.reason}` : ''),
      show('banned')),
    e.t === 'elsewhere' && isBroadcastPage)
  ) {
    const t = Date.now();
    if (((elsewhereTimes = elsewhereTimes.filter((n) => t - n < 12e4).concat(t)), elsewhereTimes.length < 5)) {
      console.warn('[broadcast] signed in elsewhere: taking the page back');
      return;
    }
  }
  if (
    (e.t === 'elsewhere' && ((playingElsewhere = true), game && leaveBattle(), (byId('profile').hidden = true), show('elsewhere')),
    e.t === 'signedOut' && (store.set('token', null), store.set('name', ''), location.reload()),
    e.t === 'accountDeleted')
  ) {
    if (e.error) {
      const t = byId('acctDelErr');
      t ? (t.textContent = e.error) : toast(e.error);
      const n = byId('acctDel')?.querySelector('.danger');
      n && ((n.disabled = false), (n.textContent = 'Delete my account forever'));
      return;
    }
    ((accountClosed = true), store.set('token', null), store.set('name', ''), alert('Your account has been deleted.'), location.reload());
  }
  if (
    (e.t === 'activity' && renderActivity(e),
    e.t === 'queued' &&
      (game && !game.replay && game.ended && leaveBattle(),
      document.body.dataset.screen !== 'searching' && showSearching(),
      (byId('fullNote').hidden = !e.full && !e.partnerWait && !e.masterOnly),
      e.masterOnly &&
        !e.full &&
        !e.partnerWait &&
        (byId('fullNote').textContent =
          'Master Ball: you only battle other Master Ball players here, no bots, so finding one can take a little longer. After 3 minutes an Ultra Ball player may be matched too (a win counts half, a loss 1.5x).'),
      e.partnerWait &&
        !e.full &&
        (byId('fullNote').textContent =
          `Waiting for ${e.partnerWait} to press Find battle on Tag team (${e.mode === 'casual' ? 'casual' : 'ranked'}). You'll be on the same side.`),
      e.full &&
        (byId('fullNote').textContent = e.update
          ? 'A quick update is coming: battles start again in a minute or two. Stay on this page.'
          : `The server is full right now: you're #${e.position} in line. Your battle starts as soon as one ends.`)),
    e.t === 'unqueued' && !game && show('builder'),
    e.t === 'votes')
  ) {
    if (((votes = e), e.error && toast(e.error), e.voted)) {
      const t = voteCandidates?.find((n) => n.id === e.voted);
      toast(`Voted for ${t?.name || 'it'}! Thanks.`);
    }
    renderVote();
  }
  if (
    (e.t === 'showcase' &&
      (e.error ? toast(e.error) : toast('Your player card is saved.'), (me.showcase = e.showcase), renderShowcasePick()),
    e.t === 'playerCard' && (e.card ? showPlayerCard(e.card) : toast(`No player called ${e.name}.`)),
    e.t === 'partyNudge' &&
      !game &&
      (toast(`${e.name} pressed Find battle for Tag team (${e.mode === 'casual' ? 'casual' : 'ranked'}): press it too to battle together.`),
      document.body.dataset.screen === 'builder' && format !== 'tag' && ((format = 'tag'), renderBuilder())),
    e.t === 'canShare' && onCanShare(e),
    e.t === 'rematchWait' && setRematchNote(`Waiting for ${e.name}\u2026 if they pass, you'll get a new opponent.`, 'wait'),
    e.t === 'rematchAsk' &&
      !byId('endCard').hidden &&
      !byId('askRematchBtn').hidden &&
      (setRematchNote(`${e.name} wants a rematch!`, 'ask'), byId('askRematchBtn').classList.add('beckon'), playSfx('clash', 0.35)),
    e.t === 'rematchGone' &&
      !byId('endCard').hidden &&
      !byId('askRematchBtn').classList.contains('asked') &&
      (setRematchNote('Your opponent moved on.', ''), (byId('askRematchBtn').disabled = true)),
    e.t === 'rematchNo' &&
      (game && !game.replay && leaveBattle(),
      toast(
        e.why === 'often'
          ? 'You two have battled a lot lately: finding someone new.'
          : e.why === 'full'
            ? 'The server is full: finding you a battle as soon as there is room.'
            : 'No rematch this time: finding you a new opponent.',
      )),
    e.t === 'error' && (toast(e.msg), game || (show('builder'), shake(byId('findBtn')))),
    !stream?.onMsg(e))
  ) {
    if (e.t === 'match' && e.multi) {
      multiwatch.add(e);
      return;
    }
    if (
      (e.t === 'match' && !e.multi && e.side >= 0 && legendRoom?.closeRoom(),
      e.t === 'match' && (multiwatch.close(), (teamPreview = null), !e.rejoin && e.side >= 0 && alertBattleFound(), startGame(e)),
      e.t === 'tower' && towerUI.update(e),
      e.t === 'towerLive' && towerUI.live(e.live),
      /^ticket/.test(e.t) && e.on)
    ) {
      const t = JSON.stringify(me.shiny || null);
      ((me.shiny = e.shiny || null), JSON.stringify(me.shiny) !== t && !byId('builder').hidden && renderBuilder());
    }
    if (
      (e.t === 'tickets' && ticketsUI.update(e),
      e.t === 'ticketShinies' && ticketsUI.revealed(e),
      e.t === 'ticketsEarned' && ticketsUI.earned(e),
      e.t === 'ticketRolled' && ticketsUI.rolled(e),
      e.t === 'ticketRolledAll' && ticketsUI.rolledAll(e),
      e.t === 'ticketError' && ticketsUI.error(e),
      e.t === 'adv' || e.t === 'advBattle' || e.t === 'advCatchResult' || e.t === 'advSlots')
    ) {
      if (e.t === 'advBattle')
        try {
          preloadJingles(['victory', 'defeat', 'catch']);
        } catch {}
      (e.t === 'advBattle' &&
        startGame({
          id: e.id,
          side: 0,
          me: 0,
          format: e.format,
          mode: 'adventure',
          arena: e.arena,
          seed: e.seed,
          teams: e.teams,
          bundle: e.bundle,
          startIn: null,
          local: {
            adv: true,
            wild: e.wild,
            trainer: e.trainer,
          },
        }),
        e.t === 'advBattle' && addAdvBattleBar(),
        e.t === 'advCatchResult' && onCatchResult?.(e),
        adventure?.update(e));
    }
    if (
      (e.t === 'towerBattle' &&
        startGame({
          id: e.id,
          side: 0,
          me: 0,
          format: e.format,
          mode: 'tower',
          arena: e.arena,
          seed: e.seed,
          teams: e.teams,
          bundle: e.bundle,
          startIn: null,
          local: {
            floor: e.floor,
            boss: e.boss,
          },
        }),
      e.t === 'preview' && openTeamPreview(e),
      e.t === 'previewReady' && teamPreview && ((teamPreview.oppReady = true), renderTeamPreview()),
      (e.t === 'tick' || e.t === 'end') && e.id && multiwatch.has(e.id))
    ) {
      e.t === 'tick' ? multiwatch.tick(e) : multiwatch.end(e);
      return;
    }
    if (e.t === 'say') {
      onSay(e);
      return;
    }
    if (
      (e.t === 'go' && game?.id === e.id && ((game.startAt = performance.now() + e.startIn), scheduleStart(game)),
      e.t === 'ffaLeft' && game?.id === e.id && byId('menuBtn').onclick(),
      e.t === 'ffaPlaced')
    ) {
      e.ranked && e.format && (me.ladder[e.format] = ladderFields(e));
      const t = byId('awayBox'),
        n = el('button', 'small ghost', 'OK');
      ((n.onclick = () => (t.hidden = true)),
        t.replaceChildren(
          el('b', '', `Your free-for-all ended: you placed ${[, '1st', '2nd', '3rd'][e.place] || `${e.place}th`} of ${e.of}`),
          ...(e.delta != null ? [el('span', e.delta >= 0 ? 'delta up' : 'delta down', `${e.delta >= 0 ? '+' : ''}${e.delta}`)] : []),
          el('span', 'grow'),
          n,
        ),
        (t.hidden = false));
    }
    if (e.t === 'tick' && game && (!e.id || e.id === game.id)) {
      const t = performance.now(),
        n = (game.net ||= {
          n: 0,
          long: 0,
          max: 0,
          slow: 0,
          worst: 0,
        });
      if (game.lastTick && !document.hidden && game.side >= 0) {
        const a = t - game.lastTick;
        (n.n++, a > 250 && n.long++, (n.max = Math.max(n.max, a)));
      }
      for (const a of e.inputs) addInput(a);
      ((game.upTo = e.upTo), (game.lastTick = t));
    }
    (e.t === 'opp' &&
      game &&
      notice(
        e.away ? 'Your opponent disconnected. If they are not back when the battle ends, you win.' : 'Your opponent is back.',
        e.away ? 0 : 3e3,
      ),
      e.t === 'desync' && (sendDesyncSnapshot(e.frame), onDesync(e.frame)),
      e.t === 'end' && !(e.id && e.side === -1 && game?.id !== e.id) && onGameEnd(e),
      e.t === 'history' && renderHistory(e.list),
      e.t === 'board' && renderBoard(e));
  }
}
byId('nameForm').onsubmit = (e) => {
  e.preventDefault();
  const t = squashSpaces(byId('nameInput').value);
  if (!NAME_PATTERN.test(t)) {
    ((byId('nameErr').textContent = 'Use 2 to 16 letters, numbers or spaces.'), shake(byId('nameInput')));
    return;
  }
  ((me.name = t), store.set('name', t), store.set('trainer', me.trainer), renderProfileButton(), show('loading'), connect());
};
const profTab = (e) => {
  if (byId('profTabs')) {
    for (const t of byId('profTabs').children) t.setAttribute('aria-selected', String(t.dataset.tab === e));
    for (const t of byId('profileForm').querySelectorAll('.profpane')) t.hidden = t.dataset.pane !== e;
  }
};
for (const e of byId('profTabs')?.children || []) e.onclick = () => profTab(e.dataset.tab);
byId('profName').addEventListener('invalid', () => profTab('me'));
const navTab = (e) => {
  for (const t of byId('navTabs').children) t.setAttribute('aria-selected', String(t.dataset.nav === e));
  for (const t of document.querySelectorAll('.playnav .navgroup')) t.hidden = t.dataset.nav !== e;
};
for (const e of byId('navTabs')?.children || []) e.onclick = () => navTab(e.dataset.nav);
(byId('navGuide')?.replaceChildren(
  ...Object.entries(WIKI_TOPICS).map(([e, t]) => {
    const n = el('button', 'ghost', t);
    return ((n.type = 'button'), (n.onclick = () => openWiki(e)), n);
  }),
),
  byId('helpGuide') &&
    (byId('helpGuide').onclick = () => {
      (byId('helpOk').click(), openWiki('battle'));
    }),
  (byId('profileBtn').onclick = () => {
    if (game) return;
    profTab('me');
    let e = me.trainer;
    ((byId('profName').value = me.name),
      (byId('profErr').textContent = ''),
      renderAccount(),
      renderTrophies(),
      renderDiscordBox(),
      renderTrainerPick(byId('profTrainers'), e, (t) => (e = t)),
      renderDollSettings(),
      (byId('profAutoAtk').checked = store.get('autoAtk', true)),
      (byId('profNoQueue').checked = isNoQueue()),
      (byId('profQuickChat').checked = isQuickChatOn()),
      paintSayPicks(),
      (byId('profAutoGuard').checked = store.get('autoGuard', true)),
      (byId('profManual').checked = store.get('manualDefault', false)),
      (byId('profCalm').checked = isCalmCamera()),
      (byId('profFull').checked = store.get('autoFull', false)),
      (byId('profFullRow').hidden = !canFullscreen),
      (byId('profQuality').value = store.get('quality', null) || 'auto'),
      renderShowcasePick(),
      (byId('profView').value = wants3d() ? '3d' : '2d'),
      (byId('profCam3d').value = store.get('cam3d', 'chase') === 'broadcast' ? 'broadcast' : 'chase'),
      (byId('profCam3dRow').hidden = !wants3d()),
      (byId('profile').hidden = false),
      byId('profName').focus(),
      (byId('profileForm').onsubmit = (t) => {
        t.preventDefault();
        const n = squashSpaces(byId('profName').value);
        if (!NAME_PATTERN.test(n)) {
          ((byId('profErr').textContent = 'Use 2 to 16 letters, numbers or spaces.'), profTab('me'));
          return;
        }
        send({
          t: 'profile',
          name: n,
          trainer: e,
        });
      }));
  }),
  (byId('profCancel').onclick = () => (byId('profile').hidden = true)),
  (byId('profAutoAtk').onchange = (e) => store.set('autoAtk', e.target.checked)),
  (byId('profQuickChat').onchange = (e) => {
    (store.set('quickChat', e.target.checked), paintSayPicks());
  }));
function paintSayPicks() {
  byId('sayPickBox').classList.toggle('off', !isQuickChatOn());
  for (const [e, t] of [
    ['pre', 'sayPickPre'],
    ['post', 'sayPickPost'],
  ]) {
    const n = sayPicks(store.get('sayPicks', null), e),
      a = byId(t);
    ((byId(t + 'N').textContent = `${n.length} / ${SAY_SLOTS}`),
      a.replaceChildren(
        ...PHRASES[e].map((s, l) => {
          const r = el('button', 'saychip', s),
            d = n.indexOf(l);
          return (
            (r.type = 'button'),
            r.setAttribute('aria-pressed', String(d >= 0)),
            (r.onclick = () => {
              if (d >= 0 ? n.length < 2 : n.length >= SAY_SLOTS) return shake(d >= 0 ? r : byId(t + 'N'));
              const c = d >= 0 ? n.filter((p) => p !== l) : [...n, l];
              (store.set('sayPicks', {
                ...store.get('sayPicks', null),
                [e]: c,
              }),
                paintSayPicks());
            }),
            r
          );
        }),
      ));
  }
}
((byId('profNoQueue').onchange = (e) => store.set('noQueue', e.target.checked)),
  (byId('profAutoGuard').onchange = (e) => store.set('autoGuard', e.target.checked)),
  (byId('profManual').onchange = (e) => store.set('manualDefault', e.target.checked)),
  (byId('profCalm').onchange = (e) => store.set('calmCamera', e.target.checked)),
  (byId('profFull').onchange = (e) => store.set('autoFull', e.target.checked)),
  (byId('profView').onchange = (e) => {
    (store.set('view3d', e.target.value === '3d'),
      (byId('profCam3dRow').hidden = e.target.value !== '3d'),
      game?.b && toast('Saved: it applies from your next battle.'));
  }),
  (byId('profCam3d').onchange = (e) => {
    (store.set('cam3d', e.target.value), game?.b && toast('Saved: it applies from your next battle.'));
  }));
const isCalmCamera = () => store.get('calmCamera', matchMedia('(prefers-reduced-motion: reduce)').matches);
function calmCamera(e) {
  const t = {
      x: e.cam.x,
      y: e.cam.y,
      zoom: e.cam.zoom,
    },
    n = e.step;
  e.step = function (...a) {
    try {
      return n.apply(this, a);
    } finally {
      applyCalmCamera(this, t);
    }
  };
}
function applyCalmCamera(e, t) {
  const n = e.cam;
  isCalmCamera()
    ? Object.assign(n, {
        vzf: t.zoom / (n.z || n.zoom || t.zoom),
        vdx: t.x - n.x,
        vdy: t.y - n.y,
        ox: 0,
        oy: 0,
      })
    : n.vzf != null &&
      Object.assign(n, {
        vzf: 1,
        vdx: 0,
        vdy: 0,
      });
}
(byId('profLang').replaceChildren(...LANG_LIST.map(([e, t]) => new Option(t, e))),
  (byId('profLang').value = lang()),
  (byId('profLang').onchange = (e) => setLang(e.target.value)),
  (byId('profQuality').onchange = (e) => {
    const t = e.target.value;
    (t === 'auto' ? (store.set('quality', null), store.set('autoLite', false)) : store.set('quality', t),
      toast('Saved: it applies from your next battle after a reload.'));
  }));
const deviceLabel = (() => {
  const e = navigator.userAgent,
    t = /iPhone/.test(e)
      ? 'iPhone'
      : /iPad|Macintosh/.test(e) && navigator.maxTouchPoints > 1
        ? 'iPad'
        : /Android/.test(e)
          ? 'Android'
          : /Mac/.test(e)
            ? 'Mac'
            : /Windows/.test(e)
              ? 'Windows'
              : /Linux/.test(e)
                ? 'Linux'
                : 'other',
    n = /Edg\//.test(e)
      ? 'Edge'
      : /OPR\//.test(e)
        ? 'Opera'
        : /Firefox|FxiOS/.test(e)
          ? 'Firefox'
          : /Chrome|CriOS/.test(e)
            ? 'Chrome'
            : /Safari/.test(e)
              ? 'Safari'
              : 'other';
  return `${t} ${n} ${innerWidth}x${innerHeight}`;
})();
let lastMatchId = null,
  serverReady = false;
const queuedErrors = [];
function reportError(e, t) {
  if (!e || /ResizeObserver loop/.test(e)) return;
  const n = {
    t: 'clientError',
    msg: String(e).slice(0, 300),
    where: t ? String(t).slice(0, 200) : void 0,
    match: game?.id || lastMatchId || void 0,
    device: deviceLabel,
  };
  serverReady && socket?.readyState === 1 ? send(n) : queuedErrors.length < 10 && queuedErrors.push(n);
}
(addEventListener('error', (e) => {
  const t = e.filename ? e.filename.split('/').pop() : null;
  (e.filename && !e.filename.split(/[?#]/)[0].split('/').pop() && /Maximum call stack/.test(e.message)) ||
    reportError(
      e.message,
      e.filename
        ? `${t}:${e.lineno}:${e.colno}`
        : e.error?.stack
            ?.split(
              `
`,
            )[1]
            ?.trim(),
    );
}),
  addEventListener('unhandledrejection', (e) =>
    reportError(
      e.reason?.message || String(e.reason),
      e.reason?.stack
        ?.split(
          `
`,
        )[1]
        ?.trim(),
    ),
  ));
function openReport() {
  const e = game?.id || lastMatchId;
  ((byId('repWhat').textContent =
    `Sent to the Pixelmon Battle team on Discord with your name, ${e ? `match ${e}` : 'no match'}, your device (${deviceLabel}) and any errors your page hit.`),
    (byId('repErr').textContent = ''),
    (byId('repSend').disabled = false),
    (byId('report').hidden = false),
    byId('repText').focus());
}
((byId('reportBtn').onclick = byId('reportBtn2').onclick = openReport),
  (byId('repCancel').onclick = () => (byId('report').hidden = true)),
  (byId('reportForm').onsubmit = (e) => {
    e.preventDefault();
    const t = byId('repText').value.trim();
    if (t.length < 5) {
      ((byId('repErr').textContent = 'Tell us a little more (at least a few words).'), shake(byId('repText')));
      return;
    }
    if (socket?.readyState !== 1) {
      byId('repErr').textContent = 'Not connected right now. Try again in a moment.';
      return;
    }
    ((byId('repSend').disabled = true),
      send({
        t: 'report',
        text: t,
        match: game?.id || lastMatchId || void 0,
        device: deviceLabel,
      }));
  }));
function renderNewStrip() {
  const e = Object.keys(NEW),
    t = byId('newStrip');
  if (((t.hidden = !e.length), !e.length)) return;
  const n = el('div', 'newnames');
  for (const d of e) {
    const c = el('button', 'newchip');
    ((c.type = 'button'),
      c.append(monImage(d), el('span', '', displayName(d))),
      (c.onclick = () => {
        const p = byId('search');
        ((p.value = displayName(d)),
          p.dispatchEvent(new Event('input')),
          p.scrollIntoView({
            block: 'center',
            behavior: 'smooth',
          }));
      }),
      n.append(c));
  }
  const a = el('div', 'newhead');
  (a.append(el('b', '', `New: ${e.length} ${e.length === 1 ? 'fighter' : 'fighters'}`), el('span', 'muted', ' just joined the game')),
    t.replaceChildren(a, n));
  const s = byId('newTicker'),
    l = (d) => {
      const c = el('button', 'tkchip');
      return (
        (c.type = 'button'),
        (c.title = `${displayName(d)}: new in the game`),
        c.append(monImage(d), el('span', '', displayName(d))),
        (c.onclick = () => {
          if (document.body.dataset.screen !== 'builder') return;
          const p = byId('search');
          ((p.value = displayName(d)),
            p.dispatchEvent(new Event('input')),
            p.scrollIntoView({
              block: 'center',
              behavior: 'smooth',
            }));
        }),
        c
      );
    },
    r = el('div', 'tktrack');
  (r.append(...e.map(l), ...e.map(l)),
    (r.style.animationDuration = `${Math.max(20, e.length * 4)}s`),
    s.replaceChildren(el('b', 'tktag', 'New'), el('div', 'tkwin')),
    s.querySelector('.tkwin').append(r),
    (s.hidden = false));
}
let roomRequested = false;
((byId('friendBtn').onclick = () => {
  ((byId('friendErr').textContent = ''), (byId('roomCodeIn').value = ''), (byId('friend').hidden = false));
}),
  (byId('friendCancel').onclick = () => (byId('friend').hidden = true)),
  (byId('roomNew').onclick = () => {
    ((roomRequested = true),
      send({
        t: 'roomCreate',
        format: format,
        arena: arena,
      }));
  }),
  (byId('roomArena').onchange = () =>
    send({
      t: 'roomArena',
      arena: byId('roomArena').value,
    })),
  (byId('friendForm').onsubmit = (e) => {
    e.preventDefault();
    const t = byId('roomCodeIn')
      .value.toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (t.length !== 6) {
      ((byId('friendErr').textContent = 'A room code has 6 letters and numbers.'), shake(byId('roomCodeIn')));
      return;
    }
    ((roomRequested = true),
      send({
        t: 'roomJoin',
        code: t,
      }));
  }));
const roomLink = () => `${location.origin}/#room=${me.room.code}`;
((byId('roomCopy').onclick = async () => {
  const e = roomLink();
  if (navigator.share && matchMedia('(hover: none)').matches)
    try {
      await navigator.share({
        title: 'Pixelmon Battle friendly battle',
        text: `Battle me in Pixelmon Battle! Room ${me.room.code}`,
        url: e,
      });
      return;
    } catch {}
  try {
    (await navigator.clipboard.writeText(e), toast('Invite link copied. Send it to a friend!'));
  } catch {
    toast(e);
  }
}),
  (byId('roomLeave').onclick = () =>
    send({
      t: 'roomLeave',
    })));
function onRoom(e) {
  if (((me.room = e), (byId('friend').hidden = true), !e)) {
    !game && document.body.dataset.screen === 'room' ? (renderBuilder(), show('builder')) : renderBuilder();
    return;
  }
  (roomRequested && !game && ((roomRequested = false), show('room')),
    document.body.dataset.screen === 'room' && renderRoom(),
    document.body.dataset.screen === 'builder' && renderBackBar());
}
function renderBackBar() {
  const e = byId('roomBack'),
    t = me.room,
    n = me.cup && (me.cup.state === 'signup' || me.cup.state === 'running') ? me.cup : null;
  if (((e.hidden = !t && !n), !t && !n)) return;
  const a = el('button', 'primary small', t ? 'Back to room' : 'Back to tournament');
  ((a.onclick = () => (t ? (show('room'), renderRoom()) : (show('cup'), renderCup()))),
    e.replaceChildren(
      el(
        'span',
        'grow',
        t
          ? `You're in friendly room ${t.code} (${formatName(t.format)}). Build your team here, then go back to get ready.`
          : `Tournament: ${n.name} (${formatName(n.format)}). ${n.state === 'signup' ? 'Build your team here, then go back to sign up.' : 'It is running.'}`,
      ),
      a,
    ));
}
let cupRequested = false,
  cupRefreshTimer = null;
((byId('cupBtn').onclick = () => {
  ((byId('cupErr').textContent = ''),
    (byId('cupFmt').value = [...byId('cupFmt').options].some((e) => e.value === format) ? format : '3v3'),
    byId('cupStyle').onchange(),
    (byId('cupModal').hidden = false));
}),
  (byId('cupCancel').onclick = () => (byId('cupModal').hidden = true)),
  (byId('cupStyle').onchange = () => {
    const e = byId('cupStyle').value === 'catch',
      t = !e && byId('cupFmt').value === 'ffa',
      n = !t && byId('cupStyle').value === 'robin',
      a = t ? 'pods' : n ? 'robin' : 'bracket',
      s = byId('cupMax');
    ((byId('cupStyle').hidden = t),
      (byId('cupBo').hidden = t || e),
      (byId('cupRounds').hidden = !t),
      (byId('cupFmt').hidden = byId('cupRulesBox').hidden = e),
      (byId('cupCatchNote').hidden = !e));
    for (const l of s.options) {
      const r = l.dataset.only && !l.dataset.only.split(' ').includes(a);
      l.hidden = l.disabled = !!r;
    }
    s.selectedOptions[0]?.disabled && (s.value = n ? '20' : t ? '16' : '32');
  }),
  (byId('cupFmt').onchange = byId('cupStyle').onchange),
  (byId('cupNew').onclick = () => {
    ((cupRequested = true),
      send({
        t: 'cupCreate',
        name: byId('cupNameIn').value,
        format: byId('cupStyle').value === 'catch' ? '3v3' : byId('cupFmt').value,
        max: +byId('cupMax').value,
        style: byId('cupStyle').value,
        bestOf: +byId('cupBo').value,
        rounds: +byId('cupRounds').value,
        arena: byId('cupArena').value,
        rules: readCupRules(),
      }));
  }));
const cupRuleDraft = {
    gens: new Set(),
    types: new Set(),
    bans: [],
  },
  capitalize = (e) => e[0].toUpperCase() + e.slice(1),
  chipButton = (e, t, n, a) => {
    const s = el('button', t ? 'on' : '', e);
    return ((s.type = 'button'), a && s.style.setProperty('--chip', a), (s.onclick = n), s);
  };
function readCupRules() {
  return cleanRules(
    {
      mono: byId('crMono').checked,
      noParadox: byId('crNoParadox').checked,
      noMega: byId('crNoMega').checked,
      noLegend: byId('crNoLegend').checked,
      maxBst: +byId('crBst').value,
      sameType: +byId('crSame').value,
      gens: [...cupRuleDraft.gens],
      types: [...cupRuleDraft.types],
      typeMode: byId('crTypeMode').value,
      bans: cupRuleDraft.bans,
    },
    INFO,
  );
}
function renderCupRules() {
  const e = (n, a) => () => {
    (n.has(a) ? n.delete(a) : n.add(a), renderCupRules());
  };
  (byId('crGens').replaceChildren(
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => chipButton(`Gen ${n}`, cupRuleDraft.gens.has(n), e(cupRuleDraft.gens, n))),
  ),
    byId('crTypes').replaceChildren(
      ...TYPES.map((n) => chipButton(capitalize(n), cupRuleDraft.types.has(n), e(cupRuleDraft.types, n), TYPE_COLORS[n])),
    ),
    byId('crBans').replaceChildren(
      ...cupRuleDraft.bans.map((n) =>
        chipButton(`${INFO[n].name} \u2715`, true, () => {
          ((cupRuleDraft.bans = cupRuleDraft.bans.filter((a) => a !== n)), renderCupRules());
        }),
      ),
    ));
  const t = rulesText(readCupRules(), INFO);
  byId('cupRulesSum').textContent = t.length ? `\xB7 ${t.join(' · ')}` : 'any team';
}
for (const e of ['crMono', 'crNoParadox', 'crNoMega', 'crNoLegend', 'crBst', 'crSame', 'crTypeMode']) byId(e).onchange = renderCupRules;
const ALL_FIGHTERS = [...ROSTER, ...LEGENDS];
(byId('crBanList').replaceChildren(
  ...ALL_FIGHTERS.map((e) => {
    const t = document.createElement('option');
    return ((t.value = INFO[e].name), t);
  }),
),
  (byId('crBanAdd').onclick = () => {
    const e = byId('crBanIn').value.trim().toLowerCase(),
      t = ALL_FIGHTERS.find((n) => INFO[n].name.toLowerCase() === e) || ALL_FIGHTERS.find((n) => INFO[n].name.toLowerCase().startsWith(e));
    if (!e || !t) {
      shake(byId('crBanIn'));
      return;
    }
    (cupRuleDraft.bans.includes(t) || cupRuleDraft.bans.push(t), (byId('crBanIn').value = ''), renderCupRules());
  }),
  (byId('crBanIn').onkeydown = (e) => {
    e.key === 'Enter' && (e.preventDefault(), byId('crBanAdd').click());
  }),
  renderCupRules(),
  (byId('cupForm').onsubmit = (e) => {
    e.preventDefault();
    const t = byId('cupCodeIn')
      .value.toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (t.length !== 6) {
      ((byId('cupErr').textContent = 'A tournament code has 6 letters and numbers.'), shake(byId('cupCodeIn')));
      return;
    }
    ((cupRequested = true),
      send({
        t: 'cupView',
        code: t,
      }));
  }),
  (byId('cupCopy').onclick = async () => {
    const e = me.cup.champTour ? `${location.origin}/#cup=${me.cup.code}` : `${location.origin}/cup/${me.cup.code}`,
      t = rulesText(me.cup.rules, INFO);
    if (navigator.share && matchMedia('(hover: none)').matches)
      try {
        await navigator.share({
          title: me.cup.name,
          text: `Join ${me.cup.name} on Pixelmon Battle!${t.length ? ` Rules: ${t.join(' · ')}.` : ''}`,
          url: e,
        });
        return;
      } catch {}
    try {
      (await navigator.clipboard.writeText(e), toast('Invite link copied.'));
    } catch {
      toast(e);
    }
  }),
  (byId('cupClose').onclick = () => {
    confirm('Close the tournament? Matches being played finish, nothing new starts, and you can host a new one.') &&
      send({
        t: 'cupClose',
      });
  }),
  (byId('cupLeave').onclick = () => {
    const e = me.cup;
    (e &&
      !e.champTour &&
      e.you >= 0 &&
      e.state === 'running' &&
      !e.players[e.you].out &&
      !confirm('Leave the tournament? Your next match is lost.')) ||
      send({
        t: 'cupLeave',
      });
  }));
function onCup(e) {
  if (((me.cup = e), multiwatch.sync(e), broadcast?.onCup(e), !isBroadcastPage)) {
    if (((byId('cupModal').hidden = true), !e)) {
      !game && document.body.dataset.screen === 'cup' && (renderBuilder(), show('builder'));
      return;
    }
    (cupRequested && !game && !multiwatch.isOpen() && ((cupRequested = false), show('cup')),
      document.body.dataset.screen === 'cup' && renderCup(),
      document.body.dataset.screen === 'builder' && renderBackBar());
  }
}
const roundName = (e, t) => (e === t - 1 ? 'Final' : e === t - 2 ? 'Semi-finals' : e === t - 3 ? 'Quarter-finals' : `Round ${e + 1}`);
function cupPartnerPicker(e) {
  const t = e.players[e.you],
    n = el('div', 'cuppartner');
  if (t.mate) {
    const r = el('button', '', 'Split up');
    return (
      (r.onclick = () =>
        send({
          t: 'cupPair',
          name: null,
        })),
      n.append(el('span', 'grow', `\u{1F91D} Partner: ${t.mate}`), r),
      n
    );
  }
  const a = e.players.filter((r, d) => d !== e.you && r.wants === me.name && !r.mate).map((r) => r.name),
    s = e.players.filter((r, d) => d !== e.you && !r.mate).map((r) => r.name),
    l = document.createElement('select');
  return (
    l.append(new Option('Paired at random', ''), ...s.map((r) => new Option(a.includes(r) ? `${r} (wants you!)` : r, r))),
    (l.value = t.wants || ''),
    l.setAttribute('aria-label', 'Partner'),
    (l.onchange = () =>
      send({
        t: 'cupPair',
        name: l.value || null,
      })),
    n.append(
      el('span', '', 'Partner:'),
      l,
      el(
        'span',
        'muted small grow',
        t.wants
          ? `Waiting for ${t.wants} to pick you too.`
          : a.length
            ? `${a.join(', ')} asked to team up with you.`
            : 'Pick someone; you team up once you both pick each other.',
      ),
    ),
    n
  );
}
const cupPools = {};
let ceMovesOpen = null;
const ceMonImage = (e) => {
    const t = monImage(e.key);
    return ((t.title = e.name || ''), t);
  },
  ceStageDots = (e) => el('span', 'cestage', e.stages > 1 ? `${'●'.repeat(e.stage)}${'○'.repeat(Math.max(0, e.stages - e.stage))}` : ''),
  ceMoveChip = (e) => {
    const t = el('span', 'cemove', e.name);
    return (
      t.style.setProperty('--tc', TYPE_COLORS[e.type] || '#888'),
      (t.title = `${e.type} \xB7 ${e.cat === 'status' ? 'status' : `${e.power} power`}`),
      t
    );
  },
  catchEvolveLabel = (e) =>
    e?.mode === 'cup' && me.cup?.catch && Array.isArray(e.teams)
      ? `Catch & Evolve ${Math.max(...e.teams.map((t) => t.mons?.length || 0))}v${Math.max(...e.teams.map((t) => t.mons?.length || 0))}`
      : '',
  secondsLeftText = (e) => `${Math.max(0, Math.ceil((e - Date.now()) / 1e3))} s`;
function ceMe(e, t) {
  const n = e.ce.pick,
    a = e.ce.team,
    s = e.players[e.you]?.out,
    l = e.rounds.flat().find((f) => f.mine && f.winner == null && !f.empty),
    r = l && (l.my === 0 ? l.b : l.a),
    d = !!l?.live,
    c =
      e.state === 'done'
        ? e.champion === me.name
          ? '🏆 You won the tournament!'
          : 'The tournament is over.'
        : s
          ? 'You are out. Thanks for playing!'
          : n
            ? n.step === 'catch'
              ? n.wild
                ? 'A bye! Catch a wild Pokémon'
                : 'You won! Catch one of their Pokémon'
              : 'Now evolve one of your Pokémon'
            : l
              ? d
                ? 'Your match is on!'
                : r
                  ? r.picking
                    ? `Next: you vs ${r.name} (they are still catching and evolving)`
                    : `Next: you vs ${r.name}`
                  : 'Waiting to see who you play next…'
              : 'You are through. Waiting for the others…';
  ceMovesOpen &&
    (ceMovesOpen.code !== e.code || !a[ceMovesOpen.i] || a[ceMovesOpen.i].key !== ceMovesOpen.key || d || s) &&
    (ceMovesOpen = null);
  const p = JSON.stringify([e.code, c, e.ce, ceMovesOpen, ceMovesOpen && !!cupPools[ceMovesOpen.key], l?.waitUntil || 0]);
  if (t._ceSig === p && t.firstChild?.classList.contains('ceme')) {
    for (const f of t.querySelectorAll('[data-until]')) f.textContent = secondsLeftText(+f.dataset.until);
    return;
  }
  t._ceSig = p;
  const u = el('div', 'ceme'),
    h = (f, y, k) => {
      const g = el('p', 'muted small'),
        $ = el('b', '', secondsLeftText(f));
      return (($.dataset.until = f), g.append(y, $, k), g);
    };
  if (
    (u.append(el('b', 'cehead', c)),
    !n && l && !d && l.waitUntil && !s
      ? u.append(h(l.waitUntil, `Starts as soon as ${r?.name} is here (walkover in `, ').'))
      : !n &&
        !s &&
        e.state === 'running' &&
        u.append(
          el(
            'p',
            'muted small',
            d
              ? 'Your team is locked while you battle.'
              : 'Stay on this page: your match starts by itself. Meanwhile you can change your moves and your lead.',
          ),
        ),
    n && !s)
  ) {
    const f = el('div', 'cepick');
    f.append(
      h(
        n.until,
        n.step === 'catch' ? 'Pick one to add to your team. ' : 'Pick one to evolve one stage. ',
        ' left, then one is picked for you.',
      ),
    );
    const y = el('div', 'cecards');
    (n.step === 'catch'
      ? n.from.forEach((k, g) => {
          const $ = el('div', 'cecard');
          ($.append(ceMonImage(k), el('b', '', k.name), ceStageDots(k), el('div', 'cetypes'), el('div', 'cemoves')),
            $.children[3].append(...k.types.map(typeChip)),
            $.children[4].append(...k.moves.map(ceMoveChip)));
          const A = el('button', 'primary', `Catch ${k.name}!`);
          ((A.onclick = () => {
            ((A.disabled = true),
              send({
                t: 'cupCatch',
                i: g,
              }));
          }),
            $.append(A),
            y.append($));
        })
      : a.forEach((k, g) => {
          const $ = n.caughtUid != null && k.uid === n.caughtUid,
            A = $
              ? []
              : k.next.length
                ? k.next.map((x) => [`\u2192 ${x.name}`, x.key])
                : k.gimmicks.map((x) => [`Unlock ${x.label}`, x.form]),
            w = el('div', 'cecard' + (A.length ? '' : ' off'));
          (w.append(ceMonImage(k), el('b', '', k.name), ceStageDots(k)),
            A.length ||
              w.append(el('span', 'muted small', $ ? 'Just caught' : k.gimmick ? `${k.gimmick.label} unlocked` : 'Fully evolved')));
          for (const [x, E] of A) {
            const I = el('button', 'primary', x);
            ((I.onclick = () => {
              ((I.disabled = true),
                send({
                  t: 'cupEvolve',
                  i: g,
                  to: E,
                }));
            }),
              w.append(I));
          }
          y.append(w);
        }),
      f.append(y),
      u.append(f));
  }
  const m = el('div', 'ceteam');
  (m.append(el('b', '', s ? 'Your team' : `Your team (${a.length}) \xB7 the first one leads`)),
    a.forEach((f, y) => {
      const k = el('div', 'cemon'),
        g = el('div', 'cepicw');
      g.append(ceMonImage(f));
      const $ = el('div', 'ceinfo'),
        A = el('div', 'cename');
      if ((A.append(el('b', '', f.name), ceStageDots(f), ...f.types.map(typeChip)), f.gimmick)) {
        const E = el('span', 'cegim' + (f.gimmick.on ? ' on' : ''), `${f.gimmick.on ? '✦' : '○'} ${f.gimmick.label}`);
        ((E.title = f.gimmick.on ? 'Brought into battle' : 'Unlocked, not brought (one per team)'), A.append(E));
      }
      const w = el('div', 'cemoves');
      (w.append(...f.moves.map(ceMoveChip)), $.append(A, w));
      const x = el('div', 'ceact');
      if (!s && !d && e.state === 'running') {
        if (y > 0) {
          const I = el('button', 'small ghost', '▲ Lead');
          ((I.title = 'Move up'),
            (I.onclick = () =>
              send({
                t: 'cupOrder',
                order: a.map((B, O) => O).map((B) => (B === y - 1 ? y : B === y ? y - 1 : B)),
              })),
            x.append(I));
        }
        if (f.gimmick && a.filter((I) => I.gimmick).length > 1) {
          const I = el('button', 'small ghost', f.gimmick.on ? 'Leave it' : 'Bring it');
          ((I.title = 'Which unlocked Mega / G-Max the team brings (one)'),
            (I.onclick = () =>
              send({
                t: 'cupGimmick',
                i: y,
              })),
            x.append(I));
        }
        const E = el('button', 'small', ceMovesOpen?.i === y ? 'Close' : 'Moves');
        ((E.onclick = () => {
          (ceMovesOpen?.i === y
            ? (ceMovesOpen = null)
            : ((ceMovesOpen = {
                code: e.code,
                i: y,
                key: f.key,
                sel: f.moves.map((I) => I.id),
              }),
              cupPools[f.key] ||
                send({
                  t: 'cupPool',
                  keys: [f.key],
                })),
            (t._ceSig = null),
            renderCup());
        }),
          x.append(E));
      }
      if ((k.append(g, $, x), m.append(k), ceMovesOpen?.i === y)) {
        const E = cupPools[f.key],
          I = el('div', 'cepool');
        if (!E) I.append(el('span', 'muted small', 'Loading its moves…'));
        else {
          const B = Math.min(4, E.length),
            O = el('div', 'cepoollist');
          for (const q of [...E].sort((j, T) => (T.cat !== 'status') - (j.cat !== 'status') || T.power - j.power)) {
            const j = ceMovesOpen.sel.includes(q.id),
              T = el('button', 'cemove pick' + (j ? ' on' : ''), `${q.name}${q.cat === 'status' ? '' : ` ${q.power}`}`);
            (T.style.setProperty('--tc', TYPE_COLORS[q.type] || '#888'),
              (T.title = q.desc),
              (T.onclick = () => {
                (j
                  ? (ceMovesOpen.sel = ceMovesOpen.sel.filter((R) => R !== q.id))
                  : ceMovesOpen.sel.length < B
                    ? ceMovesOpen.sel.push(q.id)
                    : shake(T),
                  (t._ceSig = null),
                  renderCup());
              }),
              O.append(T));
          }
          const H = el('button', 'primary', `Save moves (${ceMovesOpen.sel.length}/${B})`);
          ((H.disabled = ceMovesOpen.sel.length !== B),
            (H.onclick = () => {
              (send({
                t: 'cupMoves',
                i: y,
                moves: ceMovesOpen.sel,
              }),
                (ceMovesOpen = null));
            }));
          const ne = el('div', 'row');
          (ne.append(el('span', 'muted small grow', 'Tap moves to pick; the number is its power.'), H), I.append(O, ne));
        }
        m.append(I);
      }
    }),
    u.append(m),
    (t.hidden = false),
    t.replaceChildren(u));
}
function renderCup() {
  const e = me.cup;
  if (!e) return;
  (clearTimeout(cupRefreshTimer), (byId('cupName').textContent = e.name), (byId('cupCode').textContent = e.code));
  const t = e.you >= 0,
    n = e.players.length,
    a = e.catch
      ? `Catch & Evolve \xB7 round 1 is 1v1, one more Pok\xE9mon each round, the final ${e.ce?.finalSize || 3}v${e.ce?.finalSize || 3}`
      : e.pods
        ? `${formatName(e.format)} \xB7 ${e.podRounds} rounds, groups of 4, points by place`
        : `${formatName(e.format)}${e.double ? ' · double elimination' : e.robin ? ' · round robin' : ''}${e.bestOf === 3 ? ' · best of 3' : ''}`;
  ((byId('cupInfo').textContent =
    {
      signup: `${a} \xB7 ${n} / ${e.max} players signed up \xB7 ${e.arena === 'random' ? 'random arenas' : arenaName(e.arena)} \xB7 hosted by ${e.host}. ${e.isHost ? 'Start it when everyone is in.' : 'It starts when the host says so.'}`,
      running: `${a} \xB7 ${n} players \xB7 ${e.arena === 'random' ? 'random arenas' : arenaName(e.arena)} \xB7 live. ${e.pods ? 'A battle starts when its players are here; a player who is not there within a minute sits it out (a bot plays the seat, no points).' : 'Matches start when both players are here; a player who is not there within a minute loses that match.'}`,
      done: `${a} \xB7 ${n} players \xB7 finished.`,
      closed: e.rounds.length ? 'The host closed this tournament.' : 'This tournament was closed before it started.',
    }[e.state] || ''),
    (byId('cupClose').hidden = !(e.isHost && (e.state === 'signup' || e.state === 'running'))),
    e.champTour &&
      (byId('cupInfo').textContent =
        `${formatName(e.format)} \xB7 double elimination: lose twice and you're out \xB7 best of 1, the grand final best of 3 \xB7 ${e.players.length} players \xB7 ${e.state === 'running' ? 'live' : e.state === 'done' ? 'finished' : 'not started yet'}.`),
    (byId('cupLeave').textContent = e.champTour ? 'Back' : 'Leave'));
  const s = rulesText(e.rules, INFO);
  ((byId('cupRules').hidden = !s.length),
    byId('cupRules').replaceChildren(el('span', 'rl', 'Rules:'), ...s.map((f) => el('span', '', f))),
    (byId('cupChamp').hidden = e.state !== 'done'),
    e.state === 'done' && byId('cupChamp').replaceChildren(el('span', '', '🏆 Champion'), el('b', '', e.champion)));
  const l = byId('cupMe'),
    r = (teams[e.format] ||= {
      mons: [],
      gimmick: null,
    });
  if (((r.moves ||= {}), e.champTour)) renderChampStatus(e);
  else if (e.catch && e.state === 'signup') {
    const f = el('div', 'row wrap');
    if ((f.append(el('span', 'grow')), e.isHost)) {
      const y = el('button', 'primary big', n < 2 ? 'Need 2+ players' : `Start with ${n} players`);
      ((y.disabled = n < 2),
        (y.onclick = () => {
          confirm(`Start ${e.name} with ${n} players? Sign-up closes and everyone is dealt their Pok\xE9mon.`) &&
            send({
              t: 'cupStart',
            });
        }),
        f.append(y));
    }
    if (!t) {
      const y = el('button', 'primary big', 'Sign up');
      ((y.disabled = n >= e.max),
        (y.onclick = () => {
          (unlockAudio(),
            send({
              t: 'cupJoin',
            }));
        }),
        f.append(y));
    }
    ((l.hidden = false),
      l.replaceChildren(
        el('b', '', t ? 'You are signed up!' : 'Catch & Evolve'),
        el(
          'p',
          'muted small',
          "No team needed. When it starts everyone is dealt one random unevolved Pokémon (from a line of two or three stages). Win a battle to catch one of your opponent's Pokémon and evolve one of yours. Moves and your lead can be changed between battles.",
        ),
        f,
      ));
  } else if (e.catch && t && e.state !== 'closed' && e.ce?.team) ceMe(e, l);
  else if (e.state === 'signup') {
    const f = !!e.rules?.noMega,
      y =
        teamProblem(r, e.format) ||
        ruleProblem(
          e.rules,
          {
            mons: r.mons,
            gimmick: f ? null : r.gimmick,
          },
          INFO,
        ),
      k = el('div', 'mons');
    for (const B of r.mons) k.append(monImage(B));
    const g = el('button', '', 'Change team');
    g.onclick = () => {
      ((format = e.format), store.set('format', format), renderBuilder(), show('builder'));
    };
    const $ = el('button', 'primary big', t ? 'Update my team' : 'Sign up');
    $.disabled = !!y || (!t && n >= e.max);
    const A = () => {
      (unlockAudio(),
        send({
          t: 'cupJoin',
          team: teamForServer(r, f ? null : r.gimmick),
        }));
    };
    $.onclick = () => (f ? A() : gimmickCheck(r, A));
    const w = el('div', 'row wrap');
    w.append(g, el('span', 'grow'));
    const x = e.tag && (n < 4 || n % 2),
      E = e.pods ? 4 : 2,
      I = e.tag ? (x ? 'Need an even number, 4+' : `Start with ${n / 2} pairs`) : n < E ? `Need ${E}+ players` : `Start with ${n} players`;
    if (e.isHost) {
      const B = el('button', 'primary big', I);
      ((B.disabled = e.tag ? x : n < E),
        (B.onclick = () => {
          confirm(`Start ${e.name} with ${n} players? Sign-up closes.`) &&
            send({
              t: 'cupStart',
            });
        }),
        w.append(B));
    }
    (w.append($),
      (l.hidden = false),
      l.replaceChildren(
        el('b', '', `Your ${formatName(e.format)} team${t ? ' (signed up)' : ''}`),
        k,
        el(
          'p',
          y ? 'err' : 'muted small',
          y || `Your team is locked when the tournament starts.${f && r.gimmick ? ' Megas are off here: it enters without its Mega.' : ''}`,
        ),
        w,
      ),
      e.tag && t && l.append(cupPartnerPicker(e)));
  } else if (t && e.state === 'running' && e.pods) {
    const f = e.rounds.at(-1).find((g) => g.mine),
      y = e.players[e.you].out,
      k = f ? f.pod.filter((g, $) => g.name !== me.name).map((g) => g.name) : [];
    ((l.hidden = false),
      l.replaceChildren(
        el(
          'b',
          '',
          y
            ? 'You left the tournament.'
            : f && !f.done
              ? f.live
                ? 'Your battle is on!'
                : `Round ${e.rounds.length}: you vs ${k.join(', ')}`
              : `Round ${e.rounds.length} played. Waiting for the other groups\u2026`,
        ),
        el(
          'p',
          'muted small',
          y
            ? 'You can keep watching the battles below.'
            : f && !f.done && !f.live && f.waitUntil
              ? `Starts as soon as everyone is here (${Math.max(0, Math.ceil((f.waitUntil - Date.now()) / 1e3))} s).`
              : 'Stay on this page: your battle starts by itself.',
        ),
      ));
  } else if (t && e.state === 'running') {
    const f = e.rounds.flat().find(($) => $.mine && $.winner == null && !$.empty),
      y = e.players[e.you].out,
      k = f && (f.my === 0 ? f.b : f.a),
      g = e.double && !y && f && e.kinds[e.rounds.findIndex(($) => $.includes(f))] === 'L';
    ((l.hidden = false),
      l.replaceChildren(
        el(
          'b',
          '',
          y
            ? 'You are out. Thanks for playing!'
            : f
              ? f.live
                ? 'Your match is on!'
                : k
                  ? `Next: you vs ${k.name}`
                  : 'Waiting to see who you play next…'
              : e.robin
                ? 'All your matches are played. Waiting for the others…'
                : 'You are through to the next round. Waiting for the others…',
        ),
        el(
          'p',
          'muted small',
          y
            ? 'You can keep watching the matches below.'
            : g && !(f.waitUntil && !f.live)
              ? 'You are in the losers bracket: one more loss and you are out. Stay on this page: your match starts by itself.'
              : f && !f.live && f.waitUntil
                ? `Starts as soon as ${k?.name} is here (walkover in ${Math.max(0, Math.ceil((f.waitUntil - Date.now()) / 1e3))} s).`
                : 'Stay on this page: your match starts by itself.',
        ),
      ));
  } else l.hidden = true;
  byId('cupPlayers').replaceChildren(
    ...((e.state === 'signup' && !(e.champTour && e.rounds.length)) || !e.rounds.length
      ? e.players.map((f, y) => {
          const k = el('div', 'cupplayer' + (f.out ? ' out' : '') + (y === e.you ? ' you' : '')),
            g = new Image();
          return (
            (g.src = faceUrl(f.trainer)),
            (g.alt = ''),
            k.append(g, document.createTextNode(f.name + (e.tag && f.mate ? ` \u{1F91D} ${f.mate}` : ''))),
            k
          );
        })
      : []),
  );
  const d = e.state === 'running' ? e.rounds.flat().filter((f) => f.live && !f.mine).length : 0;
  if (((byId('cupLive').hidden = d < 2), d >= 2)) {
    const f = el('button', 'primary', `\u25A6 Watch all ${Math.min(d, MULTI_MAX)} live matches${d > MULTI_MAX ? ` (of ${d})` : ''}`);
    ((f.onclick = () => {
      (unlockAudio(), multiwatch.open(me.cup));
    }),
      byId('cupLive').replaceChildren(f, el('span', 'muted small', 'Side by side; tap one to see it full size.')));
  }
  const c = (f, y) => {
      const k = el('div', 'bround');
      if ((k.append(el('h3', '', y)), e.pods))
        for (const g of f) {
          const $ = el('div', 'bmatch' + (g.mine ? ' mine' : '') + (g.live ? ' live' : '')),
            A = g.pod.map((x, E) => E);
          g.done && A.sort((x, E) => (g.pod[x].place || 9) - (g.pod[E].place || 9));
          for (const x of A) {
            const E = g.pod[x],
              I = el('div', 'bside' + (g.done && E.place === 1 ? ' win' : ''));
            (I.append(
              el('span', 'nm', E.name + (E.absent ? ' (sat out)' : '')),
              el('span', 'sc', g.done && E.place && !E.bot && !E.absent ? `+${[4, 3, 2, 1][E.place - 1]}` : ''),
            ),
              $.append(I));
          }
          const w = el('div', 'bnote');
          if (g.live) {
            if ((w.append(el('span', 'grow', 'Live')), !g.mine)) {
              const x = el('button', '', 'Watch');
              ((x.onclick = () =>
                send({
                  t: 'cupWatch',
                  match: g.live,
                })),
                w.append(x));
            }
          } else
            g.full && !g.done
              ? w.append('Waiting for a free battle slot…')
              : !g.done &&
                g.waitUntil &&
                w.append(`Waiting for players\u2026 ${Math.max(0, Math.ceil((g.waitUntil - Date.now()) / 1e3))} s`);
          (w.childNodes.length && $.append(w), k.append($));
        }
      else
        for (const g of f) {
          if (g.empty) continue;
          const $ = el('div', 'bmatch' + (g.mine ? ' mine' : '') + (g.live ? ' live' : '')),
            A = (x, E) => {
              const I = el('div', 'bside' + (g.winner == null ? '' : g.winner === E ? ' win' : ' lose'));
              if ((I.append(el('span', 'nm', x ? x.name : g.tbd?.[E] ? '…' : 'bye')), x?.mons)) {
                const B = el('span', 'cemons');
                for (const O of x.mons) B.append(ceMonImage(O));
                (x.picking && B.append(el('span', 'cepicking', '…')), I.append(B));
              }
              return (I.append(el('span', 'sc', x && g.a && g.b ? String(g.score[E]) : '')), I);
            };
          $.append(A(g.a, 0), A(g.b, 1));
          const w = el('div', 'bnote');
          if (g.live) {
            if ((w.append(el('span', 'grow', g.need > 1 ? 'Live · best of 3' : 'Live')), !g.mine)) {
              const x = el('button', '', 'Watch');
              ((x.onclick = () =>
                send({
                  t: 'cupWatch',
                  match: g.live,
                })),
                w.append(x));
            }
          } else
            g.full && g.winner == null
              ? w.append('Waiting for a free battle slot…')
              : g.walkover === 'noshow'
                ? w.append('Walkover (did not show up)')
                : g.walkover === 'left'
                  ? w.append('Walkover (left)')
                  : g.winner == null && g.waitUntil
                    ? w.append(`Waiting for a player\u2026 ${Math.max(0, Math.ceil((g.waitUntil - Date.now()) / 1e3))} s`)
                    : g.need > 1 && g.winner == null && w.append('Best of 3');
          if (e.champTour && e.champ?.admin && g.winner == null && g.a && g.b && g.ref && (g.live || g.group))
            for (const x of [0, 1]) {
              const E = el('button', 'small ghost', `${x ? g.b.name : g.a.name} wins`);
              ((E.onclick = () =>
                confirm(`Decide this match by hand: ${x ? g.b.name : g.a.name} wins? (Only for a match that cannot be played.)`) &&
                champAdmin('decide', {
                  ref: g.ref,
                  side: x,
                })),
                w.append(E));
            }
          (w.childNodes.length && $.append(w), k.append($));
        }
      return k;
    },
    p = byId('cupBracket'),
    u = JSON.stringify([e.code, me.name, e.rounds, e.table, e.labels]),
    h = e.rounds.flat().some((f) => f.waitUntil && f.winner == null && !f.live);
  if (
    (e.state === 'running' && (cupRefreshTimer = setTimeout(() => document.body.dataset.screen === 'cup' && renderCup(), 1e3)),
    p._sig === u && !h)
  )
    return;
  const m = p._code === e.code ? [...p.querySelectorAll('.bracket')].map((f) => f.scrollLeft) : [];
  if (((p._sig = u), (p._code = e.code), e.pods && e.table)) {
    const f = el('table', 'table cuptable'),
      y = el('tr');
    for (const g of ['#', 'Player', 'Pts', '1st', 'Played']) y.append(el('th', '', g));
    (f.append(y),
      e.table.forEach((g, $) => {
        const A = el('tr', g.you ? 'you' : ''),
          w = el('td', g.left ? 'muted' : ''),
          x = new Image();
        ((x.src = faceUrl(g.trainer)),
          (x.alt = ''),
          w.append(x, document.createTextNode(g.name + (g.left ? ' (left)' : ''))),
          A.append(
            el('td', '', String($ + 1)),
            w,
            el('td', '', String(g.pts)),
            el('td', '', String(g.firsts)),
            el('td', '', String(g.played)),
          ),
          f.append(A));
      }));
    const k = el('div', 'bracket');
    (k.append(...e.rounds.map((g, $) => c(g, e.labels?.[$] || `Round ${$ + 1}`))),
      (byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(
        el('h2', 'bpart', 'Standings'),
        f,
        el(
          'p',
          'muted small',
          `New groups of four every round, ${e.podRounds} rounds. 1st scores 4, 2nd 3, 3rd 2, 4th 1. Level on points: most 1st places, then most 2nd places.`,
        ),
        el('h2', 'bpart', 'Battles'),
        k,
      ));
  } else if (e.robin && e.table) {
    const f = el('table', 'table cuptable'),
      y = el('tr');
    for (const g of ['#', 'Player', 'Pts', 'Played']) y.append(el('th', '', g));
    (f.append(y),
      e.table.forEach((g, $) => {
        const A = el('tr', (g.you ?? g.name === me.name) ? 'you' : ''),
          w = el('td', g.left ? 'muted' : ''),
          x = new Image();
        ((x.src = faceUrl(g.trainer)),
          (x.alt = ''),
          w.append(x, document.createTextNode(g.name + (g.left ? ' (left)' : ''))),
          A.append(el('td', '', String($ + 1)), w, el('td', '', String(g.w)), el('td', '', String(g.w + g.l))),
          f.append(A));
      }));
    const k = el('div', 'bracket');
    (k.append(...e.rounds.map((g, $) => c(g, e.labels[$]))),
      (byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(
        el('h2', 'bpart', 'Standings'),
        f,
        el('p', 'muted small', 'A win is a point. Level on points: the battles between those players decide, then a tie-break battle.'),
        el('h2', 'bpart', 'Matches'),
        k,
      ));
  } else if (e.double && e.champTour && e.rounds.length) {
    const f = e.rounds.flat().filter((g) => g.group || g.live),
      y = [];
    if (f.length) {
      const g = el('div', 'bracket nowrow');
      (g.append(c(f, f.some(($) => $.live) ? 'Playing now' : 'Next up')), y.push(g));
    }
    const k = p._bkWrap || el('div', 'bkwrap');
    ((p._bkWrap = k),
      drawBracket(k, e, {
        onWatch: (g) =>
          send({
            t: 'cupWatch',
            match: g,
          }),
      }),
      (byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(...y, k));
  } else if (e.double) {
    const f = (y, k) => {
      const g = e.rounds.map((A, w) => (e.kinds[w] === y && A.some((x) => !x.empty) ? c(A, e.labels[w]) : null)).filter(Boolean);
      if (!g.length) return [];
      const $ = el('div', 'bracket');
      return ($.append(...g), [el('h2', 'bpart', k), $]);
    };
    ((byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(...f('W', 'Winners bracket'), ...f('L', 'Losers bracket'), ...f('G', 'Grand final')));
  } else
    ((byId('cupBracket').className = 'bracket'),
      byId('cupBracket').replaceChildren(...e.rounds.map((f, y) => c(f, roundName(y, Math.log2(e.rounds[0].length * 2))))));
  p.querySelectorAll('.bracket').forEach((f, y) => {
    m[y] && (f.scrollLeft = m[y]);
  });
}
function renderRoom() {
  const e = me.room;
  if (!e) return;
  ((byId('roomCode').textContent = e.code),
    (byId('roomInfo').textContent =
      (e.full ? 'The server is full right now: your battle starts as soon as one ends. ' : '') +
      (e.you >= 0
        ? e.format === 'ffa'
          ? 'Free-for-all needs four players: invite three friends with the link. Anyone else who opens it watches.'
          : 'Invite a friend with the link. Anyone else who opens it watches.'
        : "You're watching.") +
      (e.watchers ? ` ${e.watchers} watching now.` : '')),
    byId('roomFormats').replaceChildren(
      ...Object.keys(FORMATS).map((m) => {
        const f = el('button', '', formatName(m));
        return (
          f.setAttribute('role', 'tab'),
          f.setAttribute('aria-selected', String(m === e.format)),
          (f.disabled = !e.isHost || !!e.battle),
          (f.title = e.isHost ? '' : 'The host picks the format'),
          (f.onclick = () =>
            send({
              t: 'roomFormat',
              format: m,
            })),
          f
        );
      }),
    ),
    fillArenaSelect(byId('roomArena'), e.arena || 'random', 'Random each battle'),
    (byId('roomArena').disabled = !e.isHost || !!e.battle),
    (byId('roomArena').title = e.isHost ? '' : 'The host picks the arena'),
    (byId('roomKind').hidden = byId('roomKindLabel').hidden = !e.canRandom),
    byId('roomKind').replaceChildren(
      ...[
        [false, 'Own'],
        [true, 'Random'],
      ].map(([m, f]) => {
        const y = el('button', '', f);
        return (
          y.setAttribute('role', 'tab'),
          y.setAttribute('aria-selected', String(!!e.random === m)),
          (y.disabled = !e.isHost || !!e.battle),
          (y.title = e.isHost
            ? m
              ? 'Every battle deals each player a new random team'
              : 'Everyone brings their own team'
            : 'The host picks'),
          (y.onclick = () =>
            send({
              t: 'roomRandom',
              random: m,
            })),
          y
        );
      }),
    ));
  const t = (m, f) => {
    const y = el('div', 'seat' + (m ? '' : ' empty') + (f === e.you ? ' you' : ''));
    if (!m) {
      if (
        (y.append(
          el('b', '', 'Free seat'),
          el('span', 'small', e.you >= 0 ? (e.format === 'ffa' ? 'Waiting for a friend…' : 'Waiting for your friend…') : 'Nobody here yet'),
        ),
        e.you < 0 && !e.battle)
      ) {
        const $ = el('button', 'small', 'Take this seat');
        (($.onclick = () =>
          send({
            t: 'roomSeat',
          })),
          y.append($));
      }
      return y;
    }
    const k = new Image();
    ((k.src = faceUrl(m.trainer)), (k.className = 'face'), (k.alt = ''), dollFaceOn(k, m.doll));
    const g = m.online
      ? m.ready
        ? ['ready', 'Ready']
        : e.random
          ? ['', 'Not ready']
          : m.hasTeam
            ? ['', 'Team chosen']
            : ['', 'Choosing a team…']
      : ['off', 'Away'];
    return (y.append(k, el('b', '', m.name + (f === e.you ? ' (you)' : '')), el('span', 'st ' + g[0], e.battle ? 'Battling' : g[1])), y);
  };
  if (e.format === 'ffa') byId('roomSeats').replaceChildren(...e.seats.map(t));
  else if (e.seats.length === 4) {
    const m = (f, y) => {
      const k = el('div', 'seatpair');
      return (k.append(t(e.seats[f], f), t(e.seats[y], y)), k);
    };
    byId('roomSeats').replaceChildren(m(0, 2), el('div', 'vsmid', 'VS'), m(1, 3));
  } else byId('roomSeats').replaceChildren(t(e.seats[0], 0), el('div', 'vsmid', 'VS'), t(e.seats[1], 1));
  const n = (m) =>
    e.seats
      .filter((f, y) => f && y % 2 === m)
      .map((f) => f.name)
      .join(' & ');
  ((byId('roomScore').textContent =
    e.format === 'ffa'
      ? e.score.some(Boolean)
        ? 'Wins: ' +
          e.seats
            .map((m, f) => m && `${m.name} ${e.score[f]}`)
            .filter(Boolean)
            .join(' · ')
        : ''
      : e.seats[0] && e.seats[1] && (e.score[0] || e.score[1])
        ? `${n(0)} ${e.score[0]} \u2013 ${e.score[1]} ${n(1)}`
        : ''),
    byId('roomSeats').classList.toggle('ffa4', e.format === 'ffa'),
    (byId('roomWins').textContent = e.wins.length ? `Last battles: ${e.wins.map((m) => `${m.winner} won`).join(' · ')}` : ''));
  const a = byId('roomMe');
  if (e.you < 0) {
    a.replaceChildren(
      el(
        'p',
        'muted',
        e.battle ? 'A battle is on: it shows here as it plays.' : 'You are watching. The next battle starts when every player is ready.',
      ),
    );
    return;
  }
  const s = e.seats[e.you];
  if (e.random) {
    const m = el('button', s.ready ? '' : 'primary big', s.ready ? 'Not ready' : 'Ready');
    ((m.disabled = !!e.battle),
      (m.onclick = () => {
        (s.ready || unlockAudio(),
          send({
            t: 'roomReady',
            ready: !s.ready,
          }));
      }));
    const f = el('div', 'row wrap');
    (f.append(el('span', 'grow'), m),
      a.replaceChildren(
        el('b', '', `Random ${formatName(e.format)} teams`),
        el(
          'p',
          'muted small',
          s.ready
            ? 'Ready. The battle starts when everyone else is ready too.'
            : 'Each battle deals every player a new random team. Press Ready.',
        ),
        f,
      ));
    return;
  }
  const l = (teams[e.format] ||= {
    mons: [],
    gimmick: null,
  });
  l.moves ||= {};
  const r = teamProblem(l, e.format),
    d = e.seats[e.you],
    c = el('div', 'mons');
  for (const m of l.mons) c.append(monImage(m));
  const p = el('button', '', 'Change team');
  p.onclick = () => {
    ((format = e.format), store.set('format', format), renderBuilder(), show('builder'));
  };
  const u = el('button', d.ready ? '' : 'primary big', d.ready ? 'Not ready' : 'Ready');
  ((u.disabled = !!r || !!e.battle),
    (u.onclick = () => {
      if (d.ready)
        return send({
          t: 'roomReady',
          ready: false,
        });
      if (!u.asked)
        return (
          (u.asked = true),
          gimmickCheck(l, () => {
            (u.onclick(), (u.asked = false));
          })
        );
      ((u.asked = false),
        unlockAudio(),
        loadCurrentEngine()
          .then((m) => m.loadRankedAssets(keysWithLooks(l.mons)))
          .catch(() => {}),
        send({
          t: 'roomTeam',
          team: teamForServer(l),
        }),
        send({
          t: 'roomReady',
          ready: true,
        }));
    }));
  const h = el('div', 'row wrap');
  (h.append(p, el('span', 'grow'), u),
    a.replaceChildren(
      el('b', '', `Your ${formatName(e.format)} team`),
      c,
      el(
        'p',
        r ? 'err' : 'muted small',
        r || (d.ready ? 'Ready. The battle starts when everyone else is ready too.' : 'Press Ready when you are happy with it.'),
      ),
      h,
    ));
}
let friends = [],
  pendingInvite = null;
function renderFriends() {
  const e = friends.filter((a) => a.pending === 'in').length,
    t = byId('friendsBadge');
  ((t.hidden = !e), (t.textContent = e));
  const n = byId('friendsList');
  if (!friends.length) {
    n.replaceChildren(el('p', 'muted', 'No friends yet. Add one by their trainer name above.'));
    return;
  }
  n.replaceChildren(
    ...friends.map((a) => {
      const s = el('div', 'friend'),
        l = new Image();
      ((l.src = faceUrl(a.trainer)), (l.alt = ''));
      const r = el('div', 'who');
      r.append(
        el('b', '', a.name),
        el(
          'span',
          `st ${a.pending ? '' : a.status}`,
          a.pending === 'in'
            ? 'wants to be friends'
            : a.pending === 'out'
              ? 'request sent'
              : a.status === 'battling'
                ? 'in a battle'
                : a.status,
        ),
      );
      const d = el('div', 'acts'),
        c = (p, u, h) => {
          const m = el('button', u, p);
          ((m.type = 'button'), (m.onclick = h), d.append(m));
        };
      if (a.pending === 'in')
        (c('Accept', 'primary small', () =>
          send({
            t: 'friendAnswer',
            id: a.id,
            accept: true,
          }),
        ),
          c('Decline', 'ghost small', () =>
            send({
              t: 'friendAnswer',
              id: a.id,
              accept: false,
            }),
          ));
      else if (a.pending === 'out')
        c('Cancel', 'ghost small', () =>
          send({
            t: 'friendRemove',
            id: a.id,
          }),
        );
      else {
        const p = format;
        (a.status === 'battling' &&
          c('👁 Watch', 'small', () => {
            ((byId('friendsModal').hidden = true),
              send({
                t: 'watchFriend',
                id: a.id,
              }));
          }),
          a.status === 'online' &&
            c(`Challenge (${formatName(p)})`, 'primary small', () => {
              ((roomRequested = true),
                (byId('friendsModal').hidden = true),
                send({
                  t: 'friendChallenge',
                  id: a.id,
                  format: p,
                  arena: arena,
                }));
            }),
          me.party?.id === a.id
            ? c('Teamed up ✓', 'small', () =>
                send({
                  t: 'partyLeave',
                }),
              )
            : a.status === 'online' &&
              c('Team up', 'small', () => {
                (send({
                  t: 'partyInvite',
                  id: a.id,
                }),
                  toast(`Asked ${a.name} to team up for Tag team.`));
              }),
          c('Remove', 'ghost small', () => {
            confirm(`Remove ${a.name} from your friends?`) &&
              send({
                t: 'friendRemove',
                id: a.id,
              });
          }));
      }
      return (
        a.pending || (r.classList.add('lb-name'), (r.title = `${a.name}'s player card`), (r.onclick = () => openPlayerCard(a.name))),
        s.append(l, r, d),
        s
      );
    }),
  );
}
((byId('friendsBtn').onclick = () => {
  ((byId('friendErr').textContent = ''), (byId('friendsModal').hidden = false), renderFriends());
}),
  (byId('friendsClose').onclick = () => (byId('friendsModal').hidden = true)),
  (byId('friendsForm').onsubmit = (e) => {
    e.preventDefault();
    const t = byId('friendName').value.trim();
    t &&
      ((byId('friendErr').textContent = ''),
      send({
        t: 'friendAdd',
        name: t,
      }),
      (byId('friendName').value = ''));
  }),
  (byId('inviteYes').onclick = () => {
    if (((byId('inviteModal').hidden = true), !!pendingInvite)) {
      if (pendingInvite.party) {
        (send({
          t: 'partyAnswer',
          accept: true,
        }),
          (pendingInvite = null));
        return;
      }
      if (game) {
        toast('Finish your battle first.');
        return;
      }
      ((roomRequested = true),
        send({
          t: 'inviteAnswer',
          code: pendingInvite.code,
          accept: true,
        }),
        (pendingInvite = null));
    }
  }),
  (byId('inviteNo').onclick = () => {
    ((byId('inviteModal').hidden = true),
      pendingInvite &&
        send(
          pendingInvite.party
            ? {
                t: 'partyAnswer',
                accept: false,
              }
            : {
                t: 'inviteAnswer',
                code: pendingInvite.code,
                accept: false,
              },
        ),
      (pendingInvite = null));
  }));
function renderPartyBox() {
  const e = byId('partyBox'),
    t = me.party;
  if (((e.hidden = !t), !t)) return;
  const n = el('button', 'small ghost', 'Leave team');
  ((n.onclick = () =>
    send({
      t: 'partyLeave',
    })),
    e.replaceChildren(
      el(
        'span',
        'grow',
        `Teamed up with ${t.name} for Tag team: you'll battle on the same side. Both of you pick Tag team and press Find battle.`,
      ),
      n,
    ));
}
let afterHelp = null;
function openHelp(e = null) {
  ((afterHelp = e), renderKeyHints(), (byId('help').hidden = false));
  const t = byId('help').querySelector('.sheet');
  (t && (t.scrollTop = 0),
    byId('helpOk').focus({
      preventScroll: true,
    }));
}
function renderKeyHints() {
  for (const e of document.querySelectorAll('[data-keys]')) {
    const t = keysText(e.dataset.keys.split(' '));
    e.replaceChildren(...(t.length ? [' (', ...t.flatMap((n, a) => [...(a ? [' '] : []), el('kbd', '', n)]), ')'] : []));
  }
}
((byId('controlsBtn').onclick = () => openControls()),
  (byId('helpControls').onclick = () => openControls()),
  (byId('helpBtn').onclick = () => openHelp()),
  (byId('helpBtn2').onclick = () => openHelp()),
  (byId('helpOk').onclick = () => {
    ((byId('help').hidden = true), store.set('seenHelp', true));
    const e = afterHelp;
    ((afterHelp = null), e?.());
  }),
  addEventListener('keydown', (e) => {
    (e.key === 'Escape' &&
      (byId('help').hidden || byId('helpOk').click(),
      (byId('profile').hidden = true),
      (byId('report').hidden = true),
      (byId('practice').hidden = true),
      (byId('friend').hidden = true),
      (byId('cupModal').hidden = true),
      (byId('friendsModal').hidden = true),
      (byId('historyModal').hidden = true),
      (byId('gridPick').hidden = true)),
      e.key === '?' && !e.target.closest?.('input, select, textarea') && openHelp());
  }));
function currentTeam() {
  const e = (teams[format] ||= {
    mons: [],
    gimmick: null,
  });
  return ((e.moves ||= {}), e);
}
const savedMovesOf = (e) => {
    const t = store.get('monMoves', {})[e];
    return Array.isArray(t) && t.length ? currentMoves(e, t) : null;
  },
  saveMovesOf = (e, t) => {
    const n = store.get('monMoves', {});
    ((n[e] = t.slice()), store.set('monMoves', n));
  },
  teamMovesOf = (e, t) => (e.moves[t] = e.moves[t] ? currentMoves(t, e.moves[t]) : savedMovesOf(t) || legalMoves(t, null)).slice(),
  battleMovesOf = (e, t) => legalMoves(t, e.moves[t] || savedMovesOf(t)),
  teamItems = (e, t = e.gimmick) => {
    const n = e.mons.map((a, s) => (t?.mon === s || !HELD[e.items?.[a]] ? null : e.items[a]));
    return n.some(Boolean) ? n : void 0;
  },
  teamForServer = (e, t = e.gimmick) => ({
    mons: e.mons,
    moves: e.mons.map((n) => battleMovesOf(e, n)),
    gimmick: t,
    items: teamItems(e, t),
  });
let editingMon = null,
  peekMon = null,
  peekFormat = null;
const savedTeams = store.get('saved', {}),
  loadedTeamIds = store.get('loaded', {});
function syncTeams() {
  (store.set('teamsAt', Date.now()),
    clearTimeout(teamSyncTimer),
    (teamSyncTimer = setTimeout(
      () =>
        send({
          t: 'teams',
          teams: teams,
          saved: savedTeams,
          at: store.get('teamsAt', 0),
        }),
      1500,
    )));
}
function mergeServerTeams(e, t) {
  const n = store.get('teamsAt', 0),
    a = (s, l) => {
      for (const r of Object.keys(s)) delete s[r];
      Object.assign(s, JSON.parse(JSON.stringify(l || {})));
    };
  if (e && (t || !n)) {
    const s = {
      ...savedTeams,
    };
    for (const [l, r] of Object.entries(e.saved || {}))
      s[l] = [...r, ...(savedTeams[l] || []).filter((d) => !r.some((c) => c.id === d.id))];
    (a(savedTeams, s),
      a(teams, {
        ...teams,
        ...e.teams,
      }));
  } else if (e && e.at > n) (a(savedTeams, e.saved), a(teams, e.teams));
  else if (e && e.at === n) return;
  ((mergingTeams = true), store.set('teams', teams), store.set('saved', savedTeams), (mergingTeams = false), syncTeams(), renderBuilder());
}
const savedTeamsOfFormat = () => (savedTeams[format] ||= []),
  teamSnapshot = (e) => ({
    mons: e.mons.slice(),
    moves: Object.fromEntries(e.mons.map((t) => [t, teamMovesOf(e, t)])),
    gimmick: e.gimmick
      ? {
          ...e.gimmick,
        }
      : null,
    items: Object.fromEntries(e.mons.filter((t) => e.items?.[t]).map((t) => [t, e.items[t]])),
  }),
  isSameTeam = (e, t) =>
    JSON.stringify(teamSnapshot(e)) ===
    JSON.stringify(
      teamSnapshot({
        moves: {},
        ...t,
      }),
    );
let namingTeam = false,
  confirmDeleteTeamId = null;
function saveTeam(e, t) {
  const n = currentTeam(),
    a = savedTeamsOfFormat(),
    s = !e && a.find((l) => l.id === loadedTeamIds[format]);
  if (s) (Object.assign(s, teamSnapshot(n)), toast(`Saved "${s.name}"`));
  else {
    const l = a.find((r) => isSameTeam(n, r));
    if (l) ((loadedTeamIds[format] = l.id), toast(`This team is already saved as "${l.name}"`));
    else {
      let r = (t || '').trim().slice(0, 24) || `Team ${a.length + 1}`;
      for (; a.some((c) => c.name === r);) r = `${r} (2)`;
      const d = {
        id: Math.random().toString(36).slice(2, 10),
        name: r,
        ...teamSnapshot(n),
      };
      (a.push(d), (loadedTeamIds[format] = d.id), toast(`Saved "${r}"`));
    }
  }
  ((namingTeam = false), store.set('saved', savedTeams), store.set('loaded', loadedTeamIds), renderBuilder());
}
function loadSavedTeam(e) {
  ((teams[format] = {
    mons: e.mons.slice(),
    moves: JSON.parse(JSON.stringify(e.moves || {})),
    gimmick: e.gimmick
      ? {
          ...e.gimmick,
        }
      : null,
    items: {
      ...(e.items || {}),
    },
  }),
    (loadedTeamIds[format] = e.id),
    (editingMon = null),
    store.set('loaded', loadedTeamIds),
    renderBuilder());
}
function renderSavedTeams() {
  const e = savedTeamsOfFormat(),
    t = currentTeam(),
    n = e.find((c) => c.id === loadedTeamIds[format]);
  byId('saved').replaceChildren(
    ...e.map((c) => {
      const p = el('div', 'saved' + (c.id === loadedTeamIds[format] ? ' on' : '')),
        u = el('button', 'open'),
        h = el('span', 'sprites');
      for (const k of c.mons) INFO[k] && h.append(monImage(k));
      (u.append(el('b', '', c.name), h), (u.title = 'Load this team'), (u.onclick = () => loadSavedTeam(c)));
      const m = el('button', 'play', 'Battle');
      ((m.title = 'Load it and find a battle'),
        (m.onclick = () => {
          (loadSavedTeam(c), findBattle());
        }));
      const f = confirmDeleteTeamId === c.id,
        y = el('button', 'del' + (f ? ' sure' : ''), f ? 'Delete?' : '×');
      return (
        y.setAttribute('aria-label', f ? `Really delete ${c.name}` : `Delete ${c.name}`),
        (y.onclick = () => {
          if (!f) {
            ((confirmDeleteTeamId = c.id),
              renderSavedTeams(),
              setTimeout(() => {
                confirmDeleteTeamId === c.id && ((confirmDeleteTeamId = null), renderSavedTeams());
              }, 3e3));
            return;
          }
          (e.splice(e.indexOf(c), 1),
            loadedTeamIds[format] === c.id && delete loadedTeamIds[format],
            (confirmDeleteTeamId = null),
            store.set('saved', savedTeams),
            store.set('loaded', loadedTeamIds),
            toast(`Deleted "${c.name}"`),
            renderBuilder());
        }),
        p.append(u, m, y),
        p
      );
    }),
    ...(e.length ? [] : [el('span', 'muted', 'No saved teams yet. Build one below and save it.')]),
  );
  const a = byId('saveBox'),
    s = t.mons.length === FORMATS[format] && !teamProblem(t);
  if (namingTeam) {
    const c = el('input');
    ((c.placeholder = 'Team name'), (c.maxLength = 24), (c.value = `Team ${e.length + 1}`), c.setAttribute('aria-label', 'Team name'));
    const p = el('button', 'small primary', 'Save'),
      u = el('button', 'small ghost', 'Cancel');
    ((p.onclick = () => saveTeam(true, c.value)),
      (u.onclick = () => {
        ((namingTeam = false), renderSavedTeams());
      }),
      (c.onkeydown = (h) => {
        (h.key === 'Enter' && saveTeam(true, c.value), h.key === 'Escape' && ((namingTeam = false), renderSavedTeams()));
      }),
      a.replaceChildren(c, p, u),
      setTimeout(() => c.select(), 0));
    return;
  }
  const l = n && !isSameTeam(t, n);
  if (n && !l) {
    const c = el('button', 'small ghost', 'Save as new');
    ((c.hidden = !s),
      (c.onclick = () => {
        ((namingTeam = true), renderSavedTeams());
      }),
      a.replaceChildren(c, el('span', 'saved-ok', `\u2713 Saved as "${n.name}"`)));
    return;
  }
  const r = el('button', 'small', n ? `Save changes to "${n.name}"` : 'Save team');
  ((r.disabled = !s), (r.onclick = () => (n ? saveTeam(false) : ((namingTeam = true), renderSavedTeams()))));
  const d = el('button', 'small ghost', 'Save as new');
  ((d.hidden = !n || !s),
    (d.onclick = () => {
      ((namingTeam = true), renderSavedTeams());
    }),
    a.replaceChildren(d, r));
}
const base64UrlEncode = (e) =>
    btoa(String.fromCharCode(...e))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, ''),
  base64UrlDecode = (e) => Uint8Array.from(atob(e.replace(/-/g, '+').replace(/_/g, '/')), (t) => t.charCodeAt(0)),
  pipeBytes = async (e, t, n) => new Uint8Array(await new Response(new Blob([e]).stream().pipeThrough(new t(n))).arrayBuffer());
async function encodeTeamCode(e, t) {
  const n = new TextEncoder().encode(
    JSON.stringify({
      f: t,
      m: e.mons,
      v: e.mons.map((a) => teamMovesOf(e, a)),
      g: e.gimmick ? [e.gimmick.mon, e.gimmick.form || 0] : null,
      ...(teamItems(e)
        ? {
            i: teamItems(e),
          }
        : {}),
    }),
  );
  if (typeof CompressionStream == 'function')
    try {
      return 'PBR1.' + base64UrlEncode(await pipeBytes(n, CompressionStream, 'deflate-raw'));
    } catch {}
  return 'PBR0.' + base64UrlEncode(n);
}
async function decodeTeamCode(e) {
  const t = (e || '').trim().replace(/\s+/g, ''),
    n = t.match(/^PBR([01])\.([A-Za-z0-9_-]+)$/);
  if (!n) return null;
  try {
    let a = base64UrlDecode(n[2]);
    n[1] === '1' && (a = await pipeBytes(a, DecompressionStream, 'deflate-raw'));
    const s = JSON.parse(new TextDecoder().decode(a));
    return Array.isArray(s?.m) ? s : null;
  } catch {
    return null;
  }
}
function importTeam(e, t, n, a, s = () => null) {
  const l = FORMATS[e],
    r = [...new Set(t)].filter((p) => INFO[p] && (ROSTER.includes(p) || LEGENDS.includes(p))).slice(0, l),
    d = Object.fromEntries(r.map((p) => [p, legalMoves(p, n(p) || [])])),
    c =
      a && r.includes(t[a[0]])
        ? {
            kind: 'mega',
            mon: r.indexOf(t[a[0]]),
            ...(a[1] === 'alt' || a[1] === 'gmax'
              ? {
                  form: a[1],
                }
              : {}),
          }
        : null;
  teams[e] = {
    mons: r,
    moves: d,
    gimmick: c && canMega(r[c.mon]) ? c : null,
    items: Object.fromEntries(r.map((p) => [p, s(p)]).filter(([, p]) => HELD[p])),
  };
  for (const p of r) saveMovesOf(p, d[p]);
  return {
    kept: r.length,
    dropped: t.length - r.length,
  };
}
function renderTeamTools() {
  const e = byId('teamTools');
  if (!e) return;
  const t = currentTeam(),
    n = [];
  if (randomTeams) {
    e.replaceChildren();
    return;
  }
  const a = el('button', 'small ghost', 'Copy team code');
  ((a.type = 'button'),
    (a.disabled = !t.mons.length),
    (a.title = 'A short code for this team: paste it here, on another device or for a friend'),
    (a.onclick = async () => {
      const r = await encodeTeamCode(t, format);
      try {
        (await navigator.clipboard.writeText(r), toast('Team code copied. Paste it with "Paste a team code".'));
      } catch {
        prompt('Your team code (copy it):', r);
      }
    }));
  const s = el('button', 'small ghost', 'Paste a team code');
  ((s.type = 'button'),
    (s.title = 'Load a team from a code into this format'),
    (s.onclick = async () => {
      let r = '';
      try {
        r = await navigator.clipboard.readText();
      } catch {}
      if ((/^\s*PBR[01]\./.test(r) || (r = prompt('Paste a team code (it starts with PBR):', '') || ''), !r.trim())) return;
      const d = await decodeTeamCode(r);
      if (!d) {
        toast('That is not a team code.');
        return;
      }
      if (t.mons.length && !confirm(`Replace your ${formatName(format)} team with the pasted one?`)) return;
      const c = importTeam(
        format,
        d.m,
        (p) => d.v?.[d.m.indexOf(p)],
        d.g,
        (p) => d.i?.[d.m.indexOf(p)],
      );
      ((editingMon = null),
        delete loadedTeamIds[format],
        store.set('loaded', loadedTeamIds),
        renderBuilder(),
        toast(
          c.dropped
            ? `Team pasted: ${c.kept} fighters (${c.dropped} did not fit ${formatName(format)}).`
            : `Team pasted into ${formatName(format)}.`,
        ));
    }),
    n.push(a, s));
  const l = Object.keys(FORMATS).filter((r) => r !== format && FORMATS[r] > FORMATS[format] && FORMATS[r] > t.mons.length);
  if (t.mons.length && l.length) {
    const r = el('select', 'small');
    (r.setAttribute('aria-label', 'Start a bigger team from this one'),
      r.append(new Option('Use in a bigger format…', ''), ...l.map((d) => new Option(`Start a ${formatName(d)} team from this`, d))),
      (r.onchange = () => {
        const d = r.value;
        if (!d) return;
        const c = teams[d]?.mons?.length;
        if (c && !confirm(`Replace your ${formatName(d)} team (${c} fighters) with these ${t.mons.length}?`)) {
          r.value = '';
          return;
        }
        (importTeam(
          d,
          t.mons,
          (p) => teamMovesOf(t, p),
          t.gimmick ? [t.gimmick.mon, t.gimmick.form || 0] : null,
          (p) => t.items?.[p],
        ),
          (format = d),
          (editingMon = null),
          (namingTeam = false),
          delete loadedTeamIds[d],
          store.set('loaded', loadedTeamIds),
          renderBuilder(),
          toast(`${formatName(d)}: your ${t.mons.length} are in, with their moves. Pick ${FORMATS[d] - t.mons.length} more.`));
      }),
      n.push(r));
  }
  e.replaceChildren(...n);
}
function showAwayResult(e) {
  const t = byId('awayBox'),
    n = el('button', 'small ghost', 'OK');
  (t.replaceChildren(
    el('b', '', `While you were away: ${e.won ? 'Victory' : 'Defeat'} against ${e.opp} (${formatName(e.format)})`),
    el('span', e.delta >= 0 ? 'delta up' : 'delta down', `${e.delta >= 0 ? '+' : ''}${e.delta}`),
    el('span', 'muted', `now ${rankText(e, e.format)}`),
    el('span', 'grow'),
    n,
  ),
    (n.onclick = () => (t.hidden = true)),
    (t.hidden = false),
    (me.ladder[e.format] = ladderFields(e)));
}
function teamProblem(e, t = format) {
  const n = FORMATS[t];
  if (e.mons.length < n) return `Pick ${n - e.mons.length} more ${n - e.mons.length === 1 ? 'fighter' : 'fighters'}`;
  const a = e.mons.find((s) => teamMovesOf(e, s).length < movesWanted(s));
  if (a) return `${displayName(a)} needs ${movesWanted(a)} moves (${teamMovesOf(e, a).length} picked)`;
  if (t === 'mono' && !sharedTypes(e.mons).length) return 'Monotype: all six must share a type';
  {
    const s = extraGimmicks(e.mons);
    if (s) return `Only one legendary or mythical of 600+ per team: ${s.map(displayName).join(' and ')}`;
  }
  return null;
}
let usageTiers = null;
fetch('/api/usage')
  .then((e) => e.json())
  .then((e) => {
    ((usageTiers = Object.fromEntries(
      Object.entries(e.formats)
        .filter(([, t]) => t.enough)
        .map(([t, n]) => [t, Object.fromEntries(n.list.map((a) => [a.key, a.tier]))]),
    )),
      document.body.dataset.screen === 'builder' && renderBuilder());
  })
  .catch(() => {});
const usageTagOf = (e) => {
  const t = usageTiers?.[format]?.[e];
  return t && t !== 'NU' ? t : null;
};
((byId('usageBtn').onclick = () => {
  location.href = `/usage?format=${format}`;
}),
  (byId('tierBtn').onclick = () => {
    location.href = '/tierlist';
  }));
let lastTeamMons = null;
function moveTeamMember(e, t, n) {
  if (t === n || !e.mons[t]) return;
  const a = e.gimmick ? e.mons[e.gimmick.mon] : null,
    [s] = e.mons.splice(t, 1);
  (e.mons.splice(Math.min(n, e.mons.length), 0, s),
    e.gimmick &&
      (e.gimmick = {
        ...e.gimmick,
        mon: e.mons.indexOf(a),
      }),
    renderBuilder());
}
function removeTeamMember(e, t) {
  const n = e.mons[t];
  n &&
    (e.mons.splice(t, 1),
    e.gimmick &&
      (e.gimmick =
        e.gimmick.mon === t
          ? null
          : {
              ...e.gimmick,
              mon: e.gimmick.mon - (e.gimmick.mon > t),
            }),
    editingMon === n && (editingMon = null),
    renderBuilder());
}
function removeButton(e, t, n = 'button') {
  const a = el(n, 'rmx', '×'),
    s = displayName(e.mons[t]);
  return (
    (a.title = `Remove ${s}`),
    a.setAttribute('aria-label', `Remove ${s} from the team`),
    n !== 'button' &&
      (a.setAttribute('role', 'button'),
      (a.tabIndex = 0),
      (a.onkeydown = (l) => {
        (l.key === 'Enter' || l.key === ' ') && (l.preventDefault(), l.stopPropagation(), removeTeamMember(e, t));
      })),
    (a.onpointerdown = (l) => l.stopPropagation()),
    (a.onclick = (l) => {
      (l.preventDefault(), l.stopPropagation(), removeTeamMember(e, t));
    }),
    a
  );
}
function sortable(e, t) {
  let n = null,
    a = 0;
  const s = (u) => [u.left + u.width / 2, u.top + u.height / 2],
    l = () => {
      ((n.on = true),
        n.item.classList.add('dragging'),
        e.classList.add('sorting'),
        navigator.vibrate?.(15),
        (n.items = [...e.querySelectorAll('[data-k]')]),
        (n.slots = n.items.map((u) => u.getBoundingClientRect())),
        (n.from = n.to = n.items.indexOf(n.item)));
      for (const u of n.items) u !== n.item && u.classList.add('shifting');
    },
    r = (u) => {
      ((n.to = u),
        n.items.forEach((h, m) => {
          if (h === n.item) return;
          const f = m - (m > n.from) + (m - (m > n.from) >= u),
            [y, k] = s(n.slots[m]),
            [g, $] = s(n.slots[f]);
          h.style.translate = f === m ? '' : `${g - y}px ${$ - k}px`;
        }));
    },
    d = (u) => {
      for (const h of u.items || []) ((h.style.translate = ''), h.classList.remove('shifting', 'dragging'));
      e.classList.remove('sorting');
    },
    c = (u) => {
      if (!n) return;
      clearTimeout(n.hold);
      const h = n;
      if (((n = null), !h.on)) return;
      a = performance.now() + 120;
      const m = h.item.dataset.k,
        f = h.item.getBoundingClientRect();
      if ((d(h), !u || h.to === h.from)) {
        p(m, f);
        return;
      }
      (t(h.from, h.to), p(m, f));
    },
    p = (u, h) => {
      const m = e.querySelector(`[data-k="${u}"]`);
      if (!m) return;
      const f = m.getBoundingClientRect();
      (m.classList.remove('arrive'),
        m.animate(
          [
            {
              translate: `${h.left - f.left}px ${h.top - f.top}px`,
              scale: 1.06,
            },
            {
              translate: '0 0',
              scale: 1,
            },
          ],
          {
            duration: 220,
            easing: 'cubic-bezier(.2,.9,.3,1.1)',
          },
        ));
    };
  (e.addEventListener(
    'click',
    (u) => {
      performance.now() < a && (u.stopPropagation(), u.preventDefault());
    },
    true,
  ),
    e.addEventListener('pointerdown', (u) => {
      if ((n?.on && c(true), u.button > 0 || n)) return;
      const h = u.target.closest('[data-k]');
      !h ||
        !e.contains(h) ||
        ((n = {
          item: h,
          x: u.clientX,
          y: u.clientY,
          on: false,
          touch: u.pointerType !== 'mouse',
        }),
        n.touch && (n.hold = setTimeout(() => n && !n.on && l(), 280)));
    }),
    addEventListener('pointermove', (u) => {
      if (!n) return;
      const h = u.clientX - n.x,
        m = u.clientY - n.y;
      if (!n.on) {
        if (Math.hypot(h, m) < 8) return;
        if (n.touch) {
          n = null;
          return;
        }
        l();
      }
      n.item.style.translate = `${h}px ${m}px`;
      let f = n.to,
        y = 1 / 0;
      (n.slots.forEach((k, g) => {
        const [$, A] = s(k),
          w = ($ - u.clientX) ** 2 + (A - u.clientY) ** 2;
        w < y && ((y = w), (f = g));
      }),
        f !== n.to && r(f));
    }),
    addEventListener('pointerup', () => c(true)),
    addEventListener('pointercancel', () => c(false)),
    addEventListener('blur', () => c(false)),
    e.addEventListener('dragstart', (u) => u.preventDefault()),
    e.addEventListener(
      'touchmove',
      (u) => {
        n?.on && u.preventDefault();
      },
      {
        passive: false,
      },
    ),
    e.addEventListener('contextmenu', (u) => {
      n && u.preventDefault();
    }));
}
const GIMMICK_NOTE = 'One per battle. Z-Moves and Gigantamax are coming later',
  gimmickTakerText = (e) =>
    `${displayName(e)} is so strong (base stats ${Object.values(INFO[e].stats).reduce((t, n) => t + n, 0)}) that it takes your team's gimmick slot (one per team): ` +
    (INFO[e].mega
      ? `only ${displayName(e)} itself may Mega Evolve, and only when no other legendary or mythical of 600+ is on the team.`
      : 'no Mega Evolution or Battle Bond on a team that brings it.') +
    ' Legendary and mythical Pokémon with base stats of 600 or more take it; everything else is a regular pick.';
function cleanTeamItems(e, t = FORMATS[format]) {
  e.items ||= {};
  const n = heldLimit(t);
  let a = 0;
  for (const l of Object.keys(e.items)) {
    const r = e.mons.indexOf(l);
    (r < 0 || !HELD[e.items[l]] || cantHold(l, r, e.gimmick?.mon ?? null, INFO) || cantUse(l, e.items[l], INFO)) && delete e.items[l];
  }
  const s = new Set();
  for (const l of e.mons) e.items[l] && (s.has(e.items[l]) || ++a > n) ? delete e.items[l] : e.items[l] && s.add(e.items[l]);
}
const heldItemIcon = (e) => {
  const t = HELD[e] || {
      name: String(e || 'Item'),
      text: 'A held item (reload the page for its details).',
    },
    n = new Image();
  return ((n.src = itemIconURL(e)), (n.alt = t.name), (n.title = `${t.name}: ${t.text}`), (n.className = 'helditem'), n);
};
function heldItemPicker(e, t) {
  const n = el('div', 'heldpick'),
    a = heldLimit(FORMATS[format]),
    s = e.mons.indexOf(t),
    l = cantHold(t, s, e.gimmick?.mon ?? null, INFO),
    r = e.mons.filter((h) => h !== t && e.items[h]),
    d = r.length >= a,
    c = e.items[t] || null;
  n.append(
    el('b', '', 'Held item'),
    el('span', 'muted small', ` ${e.mons.filter((h) => e.items[h]).length} / ${a} on this team \xB7 not the gimmick`),
  );
  const p = el(
      'p',
      'small heldnote' + (l ? ' muted' : ''),
      l ||
        (c
          ? `${HELD[c].name}: ${HELD[c].text}`
          : d
            ? `Your team already has ${a === 1 ? 'its item' : `its ${a} items`} (${r.map((h) => `${displayName(h)}: ${HELD[e.items[h]].name}`).join(', ')}). Take one off to give ${displayName(t)} one.`
            : `Tap an item to give it to ${displayName(t)}.`),
    ),
    u = el('div', 'heldgrid');
  for (const h of HELD_KEYS) {
    const m = c === h,
      f = el('button', 'heldbtn' + (m ? ' on' : '')),
      y = !m && e.mons.find(($) => $ !== t && e.items[$] === h),
      k = cantUse(t, h, INFO) || (y ? `${displayName(y)} already holds the ${HELD[h].name}: one of each item a team.` : null);
    ((f.type = 'button'),
      f.setAttribute('aria-pressed', String(m)),
      (f.title = k || `${HELD[h].name}: ${HELD[h].text}`),
      (f.disabled = !!l || !!k || (d && !m)));
    const g = new Image();
    ((g.src = itemIconURL(h)),
      (g.alt = ''),
      f.append(g, el('span', '', HELD[h].name)),
      (f.onmouseenter = f.onfocus =
        () => {
          l || (p.textContent = k || `${HELD[h].name}: ${HELD[h].text}`);
        }),
      (f.onclick = () => {
        (m ? delete e.items[t] : (e.items[t] = h), store.set('teams', teams), renderBuilder());
      }),
      u.append(f));
  }
  return (n.append(u, p), n);
}
function renderBuilder() {
  const e = FORMATS[format],
    t = currentTeam();
  (queueMicrotask(renderChamp),
    (t.mons = t.mons.filter((c) => INFO[c]).slice(0, e)),
    t.gimmick && !canMega(t.mons[t.gimmick.mon]) && (t.gimmick = null));
  const n = gimmickTaker(t.mons);
  (n && !(t.gimmick && megaAllowed(t.mons, t.gimmick.mon)) && (t.gimmick = null),
    cleanTeamItems(t, e),
    t.mons.includes(editingMon) || (editingMon = null),
    (editingMon || peekFormat !== format || !INFO[peekMon] || t.mons.includes(peekMon)) && (peekMon = null),
    store.set('teams', teams),
    store.set('format', format),
    byId('formats').replaceChildren(
      ...Object.keys(FORMATS).map((c) => {
        const p = el('button', '', formatName(c));
        return (
          p.setAttribute('role', 'tab'),
          p.setAttribute('aria-selected', String(c === format)),
          (p.dataset.f = c),
          (p.onclick = () => {
            ((format = c), (editingMon = null), (namingTeam = false), renderBuilder());
          }),
          p
        );
      }),
    ),
    renderFormatCounts(),
    byId('teamKind').replaceChildren(
      ...[false, true].map((c) => {
        const p = el('button', '', c ? 'Random' : 'My team');
        return (
          p.setAttribute('role', 'tab'),
          p.setAttribute('aria-selected', String(c === randomTeams)),
          (p.title = c ? 'Random battle: both sides get a random team, on a ladder of its own' : 'Battle with the team you build'),
          (p.onclick = () => {
            ((randomTeams = c), store.set('random', randomTeams), renderBuilder());
          }),
          p
        );
      }),
    ),
    byId('modes').replaceChildren(
      ...['ranked', 'casual'].map((c) => {
        const p = el('button', '', MODE_NAMES[c]);
        return (
          p.setAttribute('role', 'tab'),
          p.setAttribute('aria-selected', String(c === mode)),
          (p.title = c === 'ranked' ? 'Your rating is on the line' : 'Test teams: nothing counts toward your rating'),
          (p.onclick = () => {
            ((mode = c), store.set('mode', mode), renderBuilder());
          }),
          p
        );
      }),
    ),
    renderRating(),
    (byId('anonRow').hidden = format !== 'ffa'),
    (byId('anonBox').checked = store.get('ffaAnon', false)),
    (byId('fmtNote').hidden = !DOUBLES[format] && !randomTeams),
    (byId('fmtNote').textContent =
      (randomTeams
        ? `Random battle: ${format === 'ffa' ? 'every player gets' : 'you and your opponent each get'} ${FORMATS[format]} random fighters, each with its most-used set (from ranked usage), on the ${formatName(formatKey())} ladder. Your team below isn't used. `
        : '') +
      (format === 'dbl'
        ? 'Double battle: two of your fighters fight at once. Any of your six can go in to either spot.'
        : format === 'ffa'
          ? 'Free-for-all: four players, three fighters each, everyone against everyone. Points for damage dealt, K.O.s, assists and fighter left at the end; most points wins. Press E (or Aim) to pick which foe to hit. Bots fill the empty seats.'
          : format === 'tag'
            ? `Tag team: you and a partner run one fighter each, three each. ${me.party ? `Your partner: ${me.party.name}.` : 'Team up with a friend (Friends), or get a random partner. Bots fill in if nobody is around.'}`
            : '')),
    (byId('findBtn').textContent = (mode === 'ranked' ? 'Find battle' : 'Find unranked battle').replace(
      'battle',
      randomTeams ? 'random battle' : 'battle',
    )),
    (byId('teamCount').textContent = `${t.mons.length} / ${e}`),
    (byId('team').style.gridTemplateColumns = `repeat(${Math.min(e, innerWidth <= 700 ? 3 : 6)}, minmax(0, 1fr))`));
  const a = lastTeamMons;
  ((lastTeamMons = t.mons.slice()),
    byId('team').replaceChildren(
      ...Array.from(
        {
          length: e,
        },
        (c, p) => {
          const u = el('li'),
            h = t.mons[p],
            m = el('button');
          if (((u.dataset.i = p), h && (u.dataset.k = h), h && a && !a.includes(h) && u.classList.add('arrive'), h)) {
            const f = teamMovesOf(t, h),
              y = f.length < movesWanted(h);
            ((u.className = 'filled' + (editingMon === h ? ' editing' : '') + (y ? ' incomplete' : '')),
              m.setAttribute('aria-label', `${displayName(h)}: edit moves`),
              m.append(teamSprite(h, editingMon === h, isShinyOn(h), skinOn(h)), el('div', 'nm', displayName(h))),
              markMastery(m, h),
              p === 0 && m.append(el('div', 'lead', 'Lead')),
              t.items[h] && m.append(heldItemIcon(t.items[h])));
            const k = el('div', 'mlist');
            for (const g of f) k.append(noTranslateEl('span', '', moveName(g)));
            (y && k.append(el('span', 'missing', `${movesWanted(h) - f.length} more move${movesWanted(h) - f.length > 1 ? 's' : ''}`)),
              m.append(k),
              (m.onclick = () => {
                ((editingMon = editingMon === h ? null : h), renderBuilder());
              }));
          } else
            (m.append(el('span', 'add', '+'), el('span', 'empty', p === 0 ? 'Add your lead' : 'Add fighter')),
              (m.onclick = () => {
                (byId('search').scrollIntoView({
                  block: 'center',
                  behavior: 'smooth',
                }),
                  setTimeout(
                    () =>
                      byId('search').focus({
                        preventScroll: true,
                      }),
                    350,
                  ));
              }));
          return (u.append(m), h && (u.append(removeButton(t, p)), (u.title = 'Drag to change the order')), u);
        },
      ),
    ),
    renderEditor(t),
    renderSavedTeams(),
    renderTeamTools());
  const s = (c, p) => canMega(c) && megaAllowed(t.mons, p),
    l = n && t.mons.some(s),
    r = [new Option(n && !l ? `${displayName(n)} is this team's gimmick` : 'None', '')];
  ((byId('gimmick').disabled = !!n && !l), (byId('gimmick').title = n ? gimmickTakerText(n) : GIMMICK_NOTE));
  {
    const c = byId('gimmickNote');
    c && ((c.hidden = !n), (c.textContent = n ? gimmickTakerText(n) : ''));
  }
  (t.mons.forEach((c, p) => {
    s(c, p) &&
      (INFO[c].mega && r.push(new Option(`${megaEvolutionName(c)}: ${displayName(c)}`, String(p))),
      INFO[c].altMega && r.push(new Option(`${gimmickName(c, true, 'Mega Evolution')}: ${displayName(c)}`, `${p}:alt`)),
      INFO[c].gmax && r.push(new Option(`G-Max: ${displayName(c)}`, `${p}:gmax`)));
  }),
    byId('gimmick').replaceChildren(...r),
    (byId('gimmick').value = t.gimmick
      ? `${t.gimmick.mon}${((c) => (c ? ':' + c : ''))(gimmickFormOf(t.mons[t.gimmick.mon], t.gimmick.form))}`
      : ''),
    (byId('gimmick').onchange = () => {
      const c = byId('gimmick').value,
        [p, u] = c.split(':');
      t.gimmick =
        c === ''
          ? null
          : {
              kind: 'mega',
              mon: +p,
              ...(u
                ? {
                    form: u,
                  }
                : {}),
            };
      const h = t.gimmick && t.mons[t.gimmick.mon];
      if (h && t.items?.[h]) {
        (toast(
          `${displayName(h)} ${gimmickFormOf(h, t.gimmick.form) === 'gmax' ? 'Gigantamaxes' : 'Mega Evolves'}, so it gives up its ${HELD[t.items[h]].name}.`,
        ),
          delete t.items[h],
          store.set('teams', teams),
          renderBuilder());
        return;
      }
      (store.set('teams', teams), renderSavedTeams());
    }));
  const d = randomTeams ? null : teamProblem(t);
  ((byId('findBtn').disabled = !!d),
    (byId('teamStatus').textContent = randomTeams
      ? `Ready: ${formatName(formatKey())} \xB7 a random team each battle`
      : d ||
        `Ready: ${formatName(format)}${t.gimmick ? ` \xB7 ${gimmickName(t.mons[t.gimmick.mon], gimmickFormOf(t.mons[t.gimmick.mon], t.gimmick.form), 'Mega')} ${displayName(t.mons[t.gimmick.mon])}` : ''}${
          t.mons.some((c) => t.items[c])
            ? ` \xB7 ${t.mons
                .filter((c) => t.items[c])
                .map((c) => HELD[t.items[c]].name)
                .join(', ')}`
            : ''
        }`),
    (byId('teamStatus').className = 'status' + (d ? '' : ' ready')),
    renderRoster(t, e),
    renderNewStrip(),
    renderBackBar(),
    renderTeamMini(t, e, d));
}
let teamOutOfView = false,
  lastMiniMons = null;
function renderTeamMini(e, t, n) {
  const a = byId('teamMini'),
    s = lastMiniMons || [];
  lastMiniMons = e.mons.slice();
  const l = Array.from(
    {
      length: t,
    },
    (r, d) => {
      const c = e.mons[d],
        p = el('span', 'slot' + (c ? '' : ' empty'));
      return (
        (p.dataset.i = d),
        c &&
          ((p.dataset.k = c),
          p.append(monImage(c, isShinyOn(c), skinOn(c)), removeButton(e, d, 'span')),
          s.includes(c) || p.classList.add('arrive')),
        p
      );
    },
  );
  (a.replaceChildren(
    el('b', '', `Your team ${e.mons.length}/${t}`),
    el('span', 'slots'),
    el('span', 'why ' + (n ? '' : 'ok'), n || 'Ready'),
  ),
    a.querySelector('.slots').append(...l),
    (a.hidden = !teamOutOfView || document.body.dataset.screen !== 'builder'));
}
((byId('teamMini').onclick = () =>
  byId('team').scrollIntoView({
    block: 'center',
    behavior: 'smooth',
  })),
  sortable(byId('team'), (e, t) => moveTeamMember(currentTeam(), e, t)),
  sortable(byId('teamMini'), (e, t) => moveTeamMember(currentTeam(), e, t)));
const setBarHeight = () => document.documentElement.style.setProperty('--barH', `${document.querySelector('.bar').offsetHeight}px`);
(setBarHeight(),
  addEventListener('resize', setBarHeight),
  new IntersectionObserver(
    ([e]) => {
      ((teamOutOfView = !e.isIntersecting && e.boundingClientRect.top < 0),
        (byId('teamMini').hidden = !teamOutOfView || document.body.dataset.screen !== 'builder'));
    },
    {
      rootMargin: `-${(document.querySelector('.bar')?.offsetHeight || 60) + 4}px 0px 0px 0px`,
    },
  ).observe(byId('team')));
const STAT_NAMES = {
  hp: 'HP',
  atk: 'Attack',
  def: 'Defense',
  spa: 'Sp. Atk',
  spd: 'Sp. Def',
  spe: 'Speed',
};
let statsFormShown = '';
const RANGE_NAMES = {
    close: 'Close',
    mid: 'Mid range',
    long: 'Long range',
  },
  RANGE_HINTS = {
    close: 'Close: used from near the target',
    mid: 'Mid range: used from a short way off',
    long: 'Long range: used from across the arena',
  };
function renderEditor(e) {
  const t = byId('editor'),
    n = editingMon || peekMon,
    a = !editingMon && !!peekMon;
  if (((t.hidden = !n), !n)) return;
  t.classList.toggle('peek', a);
  const s = INFO[n],
    l = movesWanted(n),
    r = teamMovesOf(e, n);
  loadCurrentEngine()
    .then((T) =>
      Promise.all([
        T.loadRankedAssets([...keysWithLooks([n]), DUMMY_KEY]),
        T.loadArena(ARENAS[0]?.key),
        T.loadTrainers([me.trainer || 'red', 'red']),
      ]),
    )
    .catch(() => {});
  const d = el('div', 'row wrap'),
    c = el('b', '', `${s.name}`),
    p = el('span', 'types');
  if (
    (s.types.forEach((T) => p.append(typeChip(T))),
    d.append(c, p, el('span', 'muted', `Moves: ${r.length} / ${l} picked`), el('span', 'grow')),
    !a && me.shiny?.own?.includes(n))
  ) {
    const T = isShinyOn(n),
      R = el('button', 'small shinybtn' + (T ? ' on' : ''), T ? '✨ Shiny' : '✨ Shiny: off');
    ((R.type = 'button'),
      R.setAttribute('aria-pressed', String(T)),
      (R.title = T ? `${s.name} battles as its shiny. Tap to use its normal colours.` : `Tap to battle with shiny ${s.name}.`),
      (R.onclick = () => {
        ((R.disabled = true),
          send({
            t: 'ticketShinyLook',
            key: n,
            shiny: !T,
          }));
      }),
      d.append(R));
  }
  if (!a && SKINS[n] && (ROSTER.includes(n) || ownsLegend(n)))
    for (const [T, R] of Object.entries(SKINS[n])) {
      const U = skinOn(n) === T,
        Y = el('button', 'small skinbtn' + (U ? ' on' : ''), U ? `\u{1F6E1} ${R.short}` : `\u{1F6E1} ${R.short}: off`);
      ((Y.type = 'button'),
        Y.setAttribute('aria-pressed', String(U)),
        (Y.title = U
          ? `${s.name} battles as ${R.name}. Same stats and moves. Tap for the normal look.`
          : `Tap to battle as ${R.name}. Only the look changes: same stats, moves and ability.${isShinyOn(n) ? ' (No shiny colours for it: it shows its normal colours.)' : ''}`),
        (Y.onclick = () => {
          ((Y.disabled = true),
            send({
              t: 'skin',
              key: n,
              skin: U ? null : T,
            }));
        }),
        d.append(Y));
    }
  const u = el('button', 'ghost small', 'Make lead'),
    h = el('button', 'ghost small', 'Remove from team');
  if (
    ((u.disabled = e.mons[0] === n),
    (u.onclick = () => {
      const T = e.mons.indexOf(n);
      (e.mons.splice(T, 1),
        e.mons.unshift(n),
        e.gimmick &&
          (e.gimmick = {
            ...e.gimmick,
            mon: e.gimmick.mon === T ? 0 : e.gimmick.mon < T ? e.gimmick.mon + 1 : e.gimmick.mon,
          }),
        renderBuilder());
    }),
    (h.onclick = () => {
      const T = e.mons.indexOf(n);
      (e.mons.splice(T, 1),
        e.gimmick &&
          (e.gimmick =
            e.gimmick.mon === T
              ? null
              : {
                  ...e.gimmick,
                  mon: e.gimmick.mon - (e.gimmick.mon > T),
                }),
        (editingMon = null),
        renderBuilder());
    }),
    a)
  ) {
    const T = FORMATS[format],
      R = el('button', 'small', e.mons.length >= T ? `Team full (${T}/${T})` : 'Add to team'),
      U = el('button', 'ghost small', 'Close');
    ((R.type = U.type = 'button'),
      (R.onclick = () => {
        if (e.mons.length >= T) {
          (toast(`Your team is full (${T}/${T}). Remove a fighter first.`), shake(R));
          return;
        }
        {
          const Y = blocksGimmick(e.mons, n);
          if (Y) {
            (toast(`Only one legendary or mythical of 600+ per team: ${displayName(Y)} is already on it.`), shake(R));
            return;
          }
        }
        (e.mons.push(n),
          (peekMon = null),
          (editingMon = n),
          renderBuilder(),
          toast(`${s.name} joined your team${e.mons.length < T ? ` (${e.mons.length}/${T})` : ''}. Pick its moves below.`));
      }),
      (U.onclick = () => {
        ((peekMon = null), renderBuilder());
      }),
      d.append(R, U));
  } else d.append(u, h);
  const m = [['', 'Base', s.stats, s.types]];
  (s.megaStats && m.push(['mega', megaLabel(s), s.megaStats, s.megaTypes]),
    s.altMegaStats && m.push(['alt', megaLabel(s, true), s.altMegaStats, s.altMegaTypes]));
  const f = el('div', 'statbox'),
    y = el('div', 'stats'),
    k = (T) => {
      const [, , R, U] = m.find((le) => le[0] === T) || m[0],
        Y = s.stats || {};
      (p.replaceChildren(...(U || s.types).map(typeChip)), y.replaceChildren());
      for (const [le, me] of Object.entries(STAT_NAMES)) {
        const Me = R?.[le] ?? 0,
          X = Me - (Y[le] ?? 0),
          Q = el('div', 'stat'),
          Te = el('div', 'sbar'),
          Ht = el('i');
        if (
          ((Ht.style.width = `${Math.min(100, Me / 1.6)}%`),
          (Ht.style.background = Me >= 110 ? 'var(--good)' : Me >= 75 ? 'var(--accent)' : 'var(--bad)'),
          Te.append(Ht),
          Q.append(el('b', '', me), document.createTextNode(String(Me))),
          T && X && Q.append(el('span', 'sdelta ' + (X > 0 ? 'up' : 'down'), (X > 0 ? ' +' : ' ') + X)),
          !T && STAT_BUFF[n]?.[le])
        ) {
          const bn = el('span', 'sdelta buff', ` +${STAT_BUFF[n][le]}`);
          ((bn.title = 'A balance boost on top of the base stat'), Q.append(bn));
        }
        (Q.append(Te), y.append(Q));
      }
      const J = Object.values(R || {}).reduce((le, me) => le + me, 0),
        G = Object.values(Y).reduce((le, me) => le + me, 0);
      y.append(el('div', 'stattot muted', `Total ${J}${T && J !== G ? ` (${J > G ? '+' : ''}${J - G})` : ''}`));
    };
  let g = m.some((T) => T[0] === statsFormShown) ? statsFormShown : '';
  if (m.length > 1) {
    const T = el('div', 'seg statform');
    (T.setAttribute('role', 'tablist'), T.setAttribute('aria-label', 'Stats of'));
    for (const [R, U] of m) {
      const Y = el('button', '', U);
      (Y.setAttribute('role', 'tab'),
        Y.setAttribute('aria-selected', String(R === g)),
        (Y.onclick = () => {
          g = statsFormShown = R;
          for (const J of T.children) J.setAttribute('aria-selected', String(J === Y));
          k(R);
        }),
        T.append(Y));
    }
    f.append(T);
  }
  (f.append(y), k(g));
  const $ = el('div', 'abilities'),
    A = (T, R, U) => {
      if (!R) return;
      const Y = el('div', 'abil'),
        J = abilityText(R);
      (Y.append(el('b', '', `${T}: ${R}`), el('span', J ? '' : 'muted', J || 'No effect in ranked yet.')),
        !J && U && (Y.title = U),
        $.append(Y));
    };
  if (
    (A('Ability', s.ability, s.abilityDesc),
    s.mega && A(`${megaLabel(s)} ability`, s.megaAbility, s.megaAbilityDesc),
    s.altMega && A(`${megaLabel(s, true)} ability`, s.altMegaAbility, s.altMegaAbilityDesc),
    s.gmax &&
      A(
        'G-Max',
        s.gmaxMove,
        `Its gimmick can be G-Max instead of a Mega: press the button in battle and it grows giant with +50% HP. Every move becomes the Max move of its type (its ${s.types[0]} moves: ${s.gmaxMove}), status moves too. After ${GMAX_ATTACKS} attacks it shrinks back. Switched out, it is back to normal, but it keeps the Max attacks it has left and comes back in as the giant.`,
      ),
    s.item)
  ) {
    const T = el('div', 'abil');
    (T.append(el('b', '', `Item: ${s.item}`), el('span', '', s.itemDesc || '')), $.append(T));
  }
  const w = [
      ['', 'All'],
      ['phys', 'Physical'],
      ['spec', 'Special'],
      ['status', 'Status'],
    ],
    x = [
      ['', 'List order'],
      ['pow', 'Strongest first'],
    ],
    E = (T) => (T.cat === 'phys' || T.cat === 'spec' ? T.cat : 'status'),
    I = (T, R, U, Y, J) => {
      const G = el('div', 'seg movesort');
      (G.setAttribute('role', 'tablist'), G.setAttribute('aria-label', Y));
      for (const [le, me] of T) {
        const Me = J?.(le),
          X = el('button', '', Me == null ? me : `${me} ${Me}`);
        (X.setAttribute('role', 'tab'),
          X.setAttribute('aria-selected', String(le === R)),
          Me === 0 && (X.disabled = true),
          (X.onclick = () => {
            (store.set(U, le), renderEditor(e));
          }),
          G.append(X));
      }
      return G;
    },
    B = store.get('mvCat', ''),
    O = store.get('mvOrder', ''),
    H = el('div', 'row wrap movesorts');
  H.append(
    I(w, B, 'mvCat', 'Move category', (T) => (T ? s.pool.filter((R) => E(R) === T).length : null)),
    I(x, O, 'mvOrder', 'Move order'),
  );
  let ne = s.pool.filter((T) => !B || E(T) === B || r.includes(T.id));
  O === 'pow' && (ne = ne.slice().sort((T, R) => (R.power || 0) - (T.power || 0)));
  const q = el('div', 'pool');
  for (const T of ne) {
    const R = r.includes(T.id),
      U = el('button', 'pmove' + (R ? ' on' : ''));
    (U.style.setProperty('--tc', TYPE_COLORS[T.type] || '#888'), U.setAttribute('aria-pressed', String(R)));
    const Y = T.cat === 'phys' ? 'Physical' : T.cat === 'spec' ? 'Special' : 'Status',
      J = el('span', 'meta');
    if ((J.append(el('span', 'mt', T.type), el('span', 'mc', Y)), T.power && J.append(el('span', 'mp', `${T.power} pow`)), T.cd)) {
      const G = el('span', 'ma', `${(T.cd / 60).toFixed(1)} s`);
      ((G.title = 'Cooldown: how long before it can be used again'), J.append(G));
    }
    if (T.reach) {
      const G = el('span', 'ma', RANGE_NAMES[T.reach]);
      ((G.title = RANGE_HINTS[T.reach]), J.append(G));
    }
    (U.append(noTranslateEl('span', 'nm', T.name), J), T.desc && U.append(el('span', 'desc', T.desc)));
    {
      const G = el('span', 'pvbtn', '▶ Preview');
      (G.setAttribute('role', 'button'), (G.tabIndex = 0), (G.title = `Watch ${s.name} use ${T.name} on a training dummy`));
      const le = (me) => {
        (me.stopPropagation(), me.preventDefault(), previewMove(U, n, T.id, T.name, T.cd));
      };
      ((G.onclick = le),
        (G.onkeydown = (me) => {
          (me.key === 'Enter' || me.key === ' ') && le(me);
        }),
        U.append(G));
    }
    ((U.onclick = () => {
      if (a) {
        toast(`Add ${s.name} to your team to pick its moves.`);
        return;
      }
      const G = (e.moves[n] = teamMovesOf(e, n));
      if (G.includes(T.id)) G.splice(G.indexOf(T.id), 1);
      else if (G.length < l) G.push(T.id);
      else {
        (toast(`${s.name} already knows ${l} moves. Tap one of them to drop it first.`), shake(U));
        return;
      }
      (G.length === l && saveMovesOf(n, G), store.set('teams', teams), renderBuilder());
    }),
      q.append(U));
  }
  const j = el(
    'p',
    'muted small',
    a ? `A preview: ${s.name} is not on your team. Add it to pick its moves and item.` : s.mega ? 'Its Mega form keeps these moves.' : '',
  );
  t.replaceChildren(d, $, ...(a ? [] : [heldItemPicker(e, n)]), f, H, q, j);
}
const REGION_NAMES = {
    1: 'Kanto',
    2: 'Johto',
    3: 'Hoenn',
    4: 'Sinnoh',
    5: 'Unova',
    6: 'Kalos',
    7: 'Alola',
    8: 'Galar',
    9: 'Paldea',
  },
  ROMAN_NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
let genFilter = store.get('gen', 0),
  usageFilter = store.get('usageFilter', ''),
  searchText = '',
  typeFilter = []
    .concat(store.get('typeFilter', []))
    .filter((e) => TYPES.includes(e))
    .slice(-2),
  megaOnly = !!store.get('megaOnly', false),
  gmaxOnly = !!store.get('gmaxOnly', false);
const hasMega = (e) => !!INFO[e]?.mega && (!INFO[e].bond || !!INFO[e].altMega),
  passesTypeFilters = (e) =>
    typeFilter.every((t) => INFO[e].types.includes(t)) && (!megaOnly || hasMega(e)) && (!gmaxOnly || !!INFO[e]?.gmax),
  USAGE_TIERS = ['OU', 'UU', 'RU', 'NU'],
  usageTierOf = (e) => usageTiers?.[format]?.[e] || 'NU',
  ownsLegend = (e) => !!me.legend?.[e]?.own;
function legendCard(e) {
  const t = INFO[e],
    n = me.legend?.[e] || {},
    a = el('button', 'card legend' + (n.lit ? ' lit' : ''));
  if (
    (a.append(
      el('span', 'num', `#${String(t.num).padStart(3, '0')}`),
      monImage(e),
      el('div', 'nm', t.name),
      el('small', 'req', n.label || 'Not unlocked yet'),
    ),
    n.fx && ((n.fxAt ??= Date.now()), Date.now() - n.fxAt < 3500 ? a.classList.add('fx-' + n.fx) : (n.fx = n.fxAt = null)),
    n.note && a.append(setBraille(el('div', 'lnote'), n.note)),
    n.door)
  ) {
    const s = currentTeam(),
      l =
        format !== '3v3' ? 'Only three may enter the chamber.' : randomTeams || teamProblem(s) ? 'Pick a full team first.' : n.why || null;
    if (l) a.append(el('small', 'ldoor-why', l));
    else {
      const r = el('span', 'ldoor', n.door.label);
      (r.setAttribute('role', 'button'), (r.tabIndex = 0));
      const d = (c) => {
        (c.stopPropagation(),
          c.preventDefault(),
          unlockAudio(),
          preloadPortrait(e),
          send({
            t: 'chamberEnter',
            key: e,
            format: format,
            team: teamForServer(s),
          }));
      };
      ((r.onclick = d),
        (r.onkeydown = (c) => {
          (c.key === 'Enter' || c.key === ' ') && d(c);
        }),
        a.append(r));
    }
  }
  return (
    (a.onclick = () => {
      (send({
        t: 'legendTap',
        key: e,
      }),
        shake(a));
    }),
    a
  );
}
const preloadPortrait = (e) => {
  const t = INFO[e]?.dex;
  if (!t) return;
  const n = new Image();
  ((n.fetchPriority = 'high'), (n.src = `/assets/portraits/${t}_Normal.png`), (preloadPortrait.keep ||= []).push(n));
};
let legendRoom = null;
function onChamber(e) {
  if (e.room) {
    import('/lroom.js')
      .then((t) => ((legendRoom = t), t.openRoom(e, send)))
      .then((t) => {
        t || toast('That did not open. Try again.');
      })
      .catch(() => toast('That did not open. Try again.'));
    return;
  }
  if (!legendRoom?.onChamber(e) && e.error) {
    const t = me.legend?.[e.key];
    (t &&
      ((t.why = e.error),
      setTimeout(() => {
        t.why === e.error &&
          ((t.why = null), document.body.dataset.screen === 'builder' && !game && renderRoster(currentTeam(), FORMATS[format]));
      }, 4e3)),
      toast(e.error),
      document.body.dataset.screen === 'builder' && !game && renderRoster(currentTeam(), FORMATS[format]));
  }
}
function renderRoster(e, t) {
  const n = [...new Set(ROSTER.map((w) => INFO[w].gen))].sort((w, x) => w - x);
  byId('gens').replaceChildren(
    ...[0, ...n].map((w) => {
      const x = el('button', '', w ? `Gen ${ROMAN_NUMERALS[w]}` : 'All');
      return (
        x.setAttribute('role', 'tab'),
        x.setAttribute('aria-selected', String(w === genFilter)),
        (x.title = w ? `${REGION_NAMES[w]} \xB7 ${ROSTER.filter((E) => INFO[E].gen === w).length} fighters` : `${ROSTER.length} fighters`),
        (x.onclick = () => {
          ((genFilter = w), store.set('gen', w), renderRoster(currentTeam(), FORMATS[format]));
        }),
        x
      );
    }),
  );
  const a = !!usageTiers?.[format],
    s = a && USAGE_TIERS.includes(usageFilter) ? usageFilter : '';
  ((byId('usageTiers').hidden = !a),
    a &&
      byId('usageTiers').replaceChildren(
        ...['', ...USAGE_TIERS].map((w) => {
          const x = el('button', '', w || 'All tiers');
          return (
            x.setAttribute('role', 'tab'),
            x.setAttribute('aria-selected', String(w === s)),
            (x.title = w
              ? `${ROSTER.filter((E) => usageTierOf(E) === w).length} fighters in ${formatName(format)}`
              : `Every fighter, whatever its usage in ${formatName(format)}`),
            (x.onclick = () => {
              ((usageFilter = w), store.set('usageFilter', w), renderRoster(currentTeam(), FORMATS[format]));
            }),
            x
          );
        }),
      ));
  const l = byId('filterCount'),
    r = (genFilter ? 1 : 0) + (s ? 1 : 0) + typeFilter.length + (megaOnly ? 1 : 0) + (gmaxOnly ? 1 : 0);
  l &&
    ((l.hidden = !r),
    (l.textContent = r),
    byId('filterBtn').classList.toggle('on', r > 0),
    (byId('filterBtn').title = r
      ? `${r} filter${r > 1 ? 's' : ''} on: not every fighter is shown`
      : 'Filter by generation, usage tier, type, Mega or G-Max'));
  const d = byId('typeFilters');
  if (d) {
    const w = () => {
        (store.set('typeFilter', typeFilter),
          store.set('megaOnly', megaOnly),
          store.set('gmaxOnly', gmaxOnly),
          renderRoster(currentTeam(), FORMATS[format]));
      },
      x = (B, O) => (B.setAttribute('aria-pressed', String(O)), B),
      E = [
        x(
          chipButton('Has a Mega', megaOnly, () => {
            ((megaOnly = !megaOnly), w());
          }),
          megaOnly,
        ),
        x(
          chipButton('Has G-Max', gmaxOnly, () => {
            ((gmaxOnly = !gmaxOnly), w());
          }),
          gmaxOnly,
        ),
        ...TYPES.map((B) =>
          x(
            chipButton(
              capitalize(B),
              typeFilter.includes(B),
              () => {
                ((typeFilter = typeFilter.includes(B) ? typeFilter.filter((O) => O !== B) : [...typeFilter, B].slice(-2)), w());
              },
              TYPE_COLORS[B],
            ),
            typeFilter.includes(B),
          ),
        ),
      ];
    if (megaOnly || gmaxOnly || typeFilter.length) {
      const B = chipButton('Clear', false, () => {
        ((typeFilter = []), (megaOnly = gmaxOnly = false), w());
      });
      (B.classList.add('tfclear'), B.setAttribute('aria-label', 'Clear the type and Mega filters'), E.push(B));
    }
    const I = d.scrollLeft;
    (d.replaceChildren(...E), (d.scrollLeft = I));
  }
  const c = searchText.trim().toLowerCase(),
    p = c.split(/\s+/).filter(Boolean),
    u = (w) => INFO[w].pool.find((x) => x.name.toLowerCase().includes(c))?.name,
    h = (w) => ROSTER.some((x) => INFO[x].types.some((E) => E.startsWith(w))),
    m = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''),
    f = c.length >= 3 && ROSTER.some((w) => INFO[w].pool.some((x) => m(x.name) === m(c))),
    y = (w) => INFO[w].pool.find((x) => m(x.name) === m(c))?.name,
    k = f || (c.length >= 3 && !p.every(h) && ROSTER.some((w) => u(w)) && !ROSTER.some((w) => INFO[w].name.toLowerCase().includes(c))),
    g = (w) => (f ? y(w) : u(w)),
    $ = ROSTER.filter(
      (w) =>
        (!genFilter || INFO[w].gen === genFilter) &&
        (!s || usageTierOf(w) === s) &&
        passesTypeFilters(w) &&
        (k
          ? !!g(w) || (f && INFO[w].name.toLowerCase().includes(c))
          : p.every(
              (x) =>
                INFO[w].name.toLowerCase().includes(x) ||
                INFO[w].types.some((E) => E.startsWith(x)) ||
                (x.length >= 3 &&
                  !h(x) &&
                  !ROSTER.some((E) => INFO[E].name.toLowerCase().includes(x)) &&
                  INFO[w].pool.some((E) => E.name.toLowerCase().includes(x))),
            )),
    );
  for (const w of LEGENDS)
    (!genFilter || INFO[w].gen === genFilter) &&
      (!s || ownsLegend(w)) &&
      passesTypeFilters(w) &&
      !k &&
      p.every((x) => INFO[w].name.toLowerCase().includes(x) || INFO[w].types.some((E) => E.startsWith(x))) &&
      $.push(w);
  $.sort((w, x) => INFO[w].num - INFO[x].num);
  const A = [];
  for (const w of [...new Set([...n, ...LEGENDS.map((x) => INFO[x].gen)])].sort((x, E) => x - E)) {
    const x = $.filter((B) => INFO[B].gen === w);
    if (!x.length) continue;
    const E = el('section', 'gen');
    E.append(el('h3', '', `Generation ${ROMAN_NUMERALS[w]} \xB7 ${REGION_NAMES[w]}`));
    const I = el('div', 'roster');
    for (const B of x) {
      if (LEGENDS.includes(B) && !ownsLegend(B)) {
        I.append(legendCard(B));
        continue;
      }
      const O = INFO[B],
        H = el('button', 'card' + (e.mons.includes(B) ? ' on' : '') + (peekMon === B ? ' peeking' : ''));
      H.setAttribute('aria-pressed', String(e.mons.includes(B)));
      const ne = el('div', 'types');
      for (const j of O.types) ne.append(typeChip(j));
      (H.append(el('span', 'num', `#${String(O.num).padStart(3, '0')}`), monImage(B, isShinyOn(B), skinOn(B)), el('div', 'nm', O.name), ne),
        isShinyOn(B) && H.append(el('span', 'shinytag', '✨')));
      const q = usageTagOf(B);
      if (
        (q && H.append(el('span', `tiertag t-${q}`, q)),
        B in NEW && H.append(el('span', 'newtag', 'NEW')),
        canMega(B) &&
          H.append(
            el(
              'div',
              'badge',
              [
                INFO[B].mega &&
                  (INFO[B].altMega
                    ? INFO[B].bond
                      ? 'Battle Bond or Mega'
                      : twoMegasText(INFO[B])
                    : INFO[B].bond
                      ? 'Battle Bond'
                      : 'Can Mega Evolve'),
                INFO[B].gmax && (INFO[B].mega ? 'G-Max' : 'Can G-Max'),
              ]
                .filter(Boolean)
                .join(' or '),
            ),
          ),
        k && g(B))
      ) {
        const j = el('div', 'movehit', 'Learns ');
        (j.append(noTranslateEl('span', '', g(B))), H.append(j));
      }
      if ((markMastery(H, B), !e.mons.includes(B))) {
        const j = el('span', 'infobtn' + (peekMon === B ? ' on' : ''), 'i');
        (j.setAttribute('role', 'button'),
          (j.tabIndex = 0),
          j.setAttribute('aria-label', `Preview ${O.name}: moves, stats and ability`),
          (j.title = `Preview ${O.name}`));
        const T = (R) => {
          if ((R.stopPropagation(), R.preventDefault(), peekMon === B)) {
            ((peekMon = null), renderBuilder());
            return;
          }
          ((editingMon = null),
            (peekMon = B),
            (peekFormat = format),
            renderBuilder(),
            byId('editor').scrollIntoView({
              block: 'start',
              behavior: 'smooth',
            }));
        };
        ((j.onclick = T),
          (j.onkeydown = (R) => {
            (R.key === 'Enter' || R.key === ' ') && T(R);
          }),
          H.append(j));
      }
      ((H.onclick = () => {
        if (e.mons.includes(B)) {
          ((editingMon = B),
            renderBuilder(),
            byId('editor').scrollIntoView({
              block: 'nearest',
              behavior: 'smooth',
            }));
          return;
        }
        {
          const j = e.mons.length < t && blocksGimmick(e.mons, B);
          if (j) {
            (toast(`Only one legendary or mythical of 600+ per team: ${displayName(j)} is already on it.`), shake(H));
            return;
          }
        }
        if (e.mons.length < t) {
          ((peekMon = null),
            e.mons.push(B),
            renderBuilder(),
            toast(
              `${O.name} joined your team${e.mons.length < t ? ` (${e.mons.length}/${t})` : ''}. Tap it in your team to change its moves.`,
            ));
          return;
        }
        if (peekMon === B) {
          ((peekMon = null), renderBuilder());
          return;
        }
        ((editingMon = null),
          (peekMon = B),
          (peekFormat = format),
          renderBuilder(),
          byId('editor').scrollIntoView({
            block: 'start',
            behavior: 'smooth',
          }));
      }),
        I.append(H));
    }
    (E.append(I), A.push(E));
  }
  byId('roster').replaceChildren(
    ...(A.length
      ? A
      : [
          el(
            'p',
            'muted',
            megaOnly || gmaxOnly || typeFilter.length
              ? 'No fighters match that search and those filters.'
              : 'No fighters match that search.',
          ),
        ]),
  );
}
byId('search').oninput = (e) => {
  ((searchText = e.target.value),
    byId('newStrip').classList.toggle('searching', !!searchText.trim()),
    renderRoster(currentTeam(), FORMATS[format]));
};
{
  const e = byId('search'),
    t = matchMedia('(pointer: coarse)'),
    n = () => {
      if (!t.matches) return;
      const a = e.getBoundingClientRect(),
        s = byId('teamMini').hidden ? document.querySelector('.bar')?.offsetHeight || 0 : byId('teamMini').getBoundingClientRect().bottom;
      Math.abs(a.top - s - 8) > 12 &&
        scrollBy({
          top: a.top - s - 8,
        });
    };
  (e.addEventListener('focus', () => {
    t.matches && document.body.classList.add('typing');
  }),
    e.addEventListener('blur', () => document.body.classList.remove('typing')),
    e.addEventListener('keydown', (a) => {
      a.key === 'Enter' && (a.preventDefault(), e.blur());
    }),
    e.addEventListener('input', () => {
      t.matches && document.activeElement === e && n();
    }));
}
const setFiltersOpen = (e) => {
  ((byId('filterBox').hidden = !e), byId('filterBtn').setAttribute('aria-expanded', String(e)));
};
byId('filterBtn') &&
  (setFiltersOpen(store.get('filtersOpen', false) === true),
  (byId('filterBtn').onclick = () => {
    const e = byId('filterBox').hidden;
    (store.set('filtersOpen', e), setFiltersOpen(e));
  }));
function megaLabel(e, t = false) {
  return (t ? e?.altMegaLabel : e?.megaLabel) || (!t && e?.bond ? 'Ash-Greninja' : 'Mega');
}
function gimmickName(e, t, n) {
  return t === 'gmax'
    ? 'G-Max'
    : ((t = t === true || t === 'alt'), !t && INFO[e]?.bond ? 'Battle Bond' : megaLabel(INFO[e], t).replace(/^Mega\b/, n));
}
const gimmickFormOf = (e, t) => gimmickForm(e, t, INFO);
function twoMegasText(e) {
  const t = [megaLabel(e), megaLabel(e, true)].map((n) => n.replace(/^Mega ?/, ''));
  return t.every(Boolean) ? `Can Mega Evolve (${t.join(' or ')})` : 'Can Mega Evolve (two forms)';
}
const megaEvolutionName = (e) => gimmickName(e, false, 'Mega Evolution'),
  isGmaxMon = (e) => !!(e?.spec?.rkGmax || e?.rkGmaxLeft != null || /GMX_\d+$/.test(e?.spec?.mega || '')),
  gmaxStatusText = (e, t, n) =>
    t === 'gone'
      ? `G-Max: ${n} fainted`
      : t === 'ready'
        ? `G-Max ${n}`
        : e.gmax17 && e.spec?.rkGmax
          ? e.rkGmaxLeft > 0
            ? `G-Max: ${e.rkGmaxLeft} attack${e.rkGmaxLeft === 1 ? '' : 's'} left`
            : 'G-Max: shrinking back'
          : 'G-Max ✓';
function gimmickCheck(e, t) {
  const n = e.mons.map((r, d) => [r, d]).filter(([r, d]) => canMega(r) && megaAllowed(e.mons, d));
  if (e.gimmick || !n.length || store.get('noGimmickAsk', false)) return t();
  const a = byId('gimmickAsk'),
    s = byId('gimmickOpts');
  byId('gimmickText').textContent =
    `${n.map(([r]) => displayName(r)).join(' and ')} can ${n.length > 1 ? 'each ' : ''}use a gimmick in battle, but none is picked for this team.`;
  const l = (r, d, c, p) => {
    const u = el('button', 'primary', `${c}: ${displayName(r)}`);
    return (
      (u.type = 'button'),
      (u.onclick = () => {
        ((e.gimmick = {
          kind: 'mega',
          mon: d,
          ...(p
            ? {
                form: p,
              }
            : {}),
        }),
          store.set('teams', teams),
          (a.hidden = true),
          renderBuilder(),
          t());
      }),
      u
    );
  };
  (s.replaceChildren(
    ...n.flatMap(([r, d]) => [
      ...(INFO[r].mega ? [l(r, d, gimmickName(r, false, 'Mega Evolve'))] : []),
      ...(INFO[r].altMega ? [l(r, d, gimmickName(r, true, 'Mega Evolve'), 'alt')] : []),
      ...(INFO[r].gmax ? [l(r, d, 'G-Max', 'gmax')] : []),
    ]),
  ),
    (byId('gimmickNo').onclick = () => {
      (byId('gimmickNever').checked && store.set('noGimmickAsk', true), (a.hidden = true), t());
    }),
    (byId('gimmickNever').checked = false),
    (a.hidden = false),
    s.querySelector('button')?.focus());
}
function findBattle(e = false) {
  if (randomTeams) {
    if (!store.get('seenHelp', false)) {
      openHelp(() => findBattle());
      return;
    }
    (unlockAudio(),
      (queuedTeam = null),
      send({
        t: 'queue',
        format: format,
        mode: mode,
        arena: arena,
        ban: bannedArena,
        random: true,
        ...anonOption(format),
      }));
    return;
  }
  const t = currentTeam(),
    n = teamProblem(t);
  if (n) {
    toast(n);
    return;
  }
  if (!store.get('seenHelp', false)) {
    openHelp(() => findBattle());
    return;
  }
  if (e !== true) return gimmickCheck(t, () => findBattle(true));
  (unlockAudio(),
    send({
      t: 'queue',
      format: format,
      mode: mode,
      arena: arena,
      ban: bannedArena,
      ...anonOption(format),
      team: (queuedTeam = teamForServer(t)),
    }),
    loadCurrentEngine()
      .then((a) => a.loadRankedAssets(keysWithLooks(t.mons)))
      .catch(() => {}));
}
const PRACTICE_LEVELS = ['Easy', 'Casual', 'Normal', 'Hard', 'Hardest'];
((byId('practiceBtn').onclick = () => {
  if (randomTeams) {
    (byId('pracLevels').replaceChildren(
      ...PRACTICE_LEVELS.map((n, a) => {
        const s = el('button', '');
        return (
          (s.type = 'button'),
          s.append(el('b', '', String(a + 1)), el('span', '', n)),
          (s.onclick = () => {
            ((byId('practice').hidden = true),
              unlockAudio(),
              (queuedTeam = null),
              send({
                t: 'queue',
                format: format,
                mode: 'practice',
                level: a + 1,
                arena: arena,
                ban: bannedArena,
                random: true,
              }));
          }),
          s
        );
      }),
    ),
      (byId('practice').hidden = false));
    return;
  }
  const e = currentTeam(),
    t = teamProblem(e);
  if (t) {
    (toast(t), shake(byId('practiceBtn')));
    return;
  }
  gimmickCheck(e, () => {
    (byId('pracLevels').replaceChildren(
      ...PRACTICE_LEVELS.map((n, a) => {
        const s = el('button', '');
        return (
          (s.type = 'button'),
          s.append(el('b', '', String(a + 1)), el('span', '', n)),
          (s.onclick = () => {
            ((byId('practice').hidden = true),
              unlockAudio(),
              send({
                t: 'queue',
                format: format,
                mode: 'practice',
                level: a + 1,
                arena: arena,
                ban: bannedArena,
                team: (queuedTeam = teamForServer(e)),
              }),
              loadCurrentEngine()
                .then((l) => l.loadRankedAssets(keysWithLooks(e.mons)))
                .catch(() => {}));
          }),
          s
        );
      }),
    ),
      (byId('practice').hidden = false));
  });
}),
  (byId('pracCancel').onclick = () => (byId('practice').hidden = true)),
  (byId('dojoBtn').onclick = () => dojo.open()),
  (byId('findBtn').onclick = () => findBattle()),
  (byId('cancelBtn').onclick = () =>
    send({
      t: 'cancel',
    })),
  (byId('royaleBtn').onclick = () => {
    location.href = '/royale.html?online=1';
  }),
  (byId('boardBtn').onclick = () =>
    send({
      t: 'board',
      format: formatKey(),
    })));
let grid = null,
  gridHelpOpen = false;
const gridHosts = () => ['gridHost'].map(byId).filter((e) => !e.hidden && !e.closest('[hidden]')),
  gridRarity = (e) => e.picks.reduce((t, n) => t + (n ? n.pct : 100), 0),
  gridRule = (e) => {
    const t = el('div', 'gridrule');
    return (t.append(e.type ? typeChip(e.type) : el('span', '', e.label)), (t.title = e.label), t);
  };
function renderGrid(e) {
  const t = grid;
  if (!t) {
    e.replaceChildren(el('p', 'muted', 'Loading…'));
    return;
  }
  const n = t.picks.filter(Boolean).length,
    a = el('div', 'gridhead');
  a.append(
    el('b', '', `#${t.n}`),
    el('span', 'muted', t.done ? `${n}/9 \xB7 rarity ${gridRarity(t)}` : `${t.left} guess${t.left === 1 ? '' : 'es'} left`),
  );
  const s = el('div', 'grid3');
  s.append(el('div', 'gridcorner', 'PB'));
  for (const d of t.cols) s.append(gridRule(d));
  t.rows.forEach((d, c) => {
    s.append(gridRule(d));
    for (let p = 0; p < 3; p++) {
      const u = c * 3 + p,
        h = t.picks[u],
        m = el('button', 'gridcell' + (h ? ' got' : ''));
      ((m.type = 'button'),
        (m.dataset.cell = u),
        h
          ? (m.append(monImage(h.key), el('span', 'gridname', displayName(h.key)), el('span', 'gridpct', `${h.pct}%`)),
            m.setAttribute('aria-label', `${displayName(h.key)}, picked by ${h.pct}%`))
          : t.done
            ? (m.append(el('span', 'muted small', `${t.answers?.[u]?.n ?? '?'} answers`)),
              m.setAttribute('aria-label', `${d.label} and ${t.cols[p].label}: see the answers`))
            : (m.append(el('span', 'gridplus', '+')), m.setAttribute('aria-label', `${d.label} and ${t.cols[p].label}`)),
        h && !t.done ? (m.disabled = true) : (m.onclick = () => openGridPick(u)),
        s.append(m));
    }
  });
  const l = el('div', 'gridfoot');
  if (t.done) {
    const d = el('button', 'primary', 'Share');
    ((d.type = 'button'),
      (d.onclick = shareGrid),
      l.append(
        el(
          'span',
          'muted small',
          `${t.players} player${t.players === 1 ? '' : 's'} today \xB7 tap a cell for its answers \xB7 a new grid at midnight UTC`,
        ),
        d,
      ));
  } else
    l.append(
      el(
        'span',
        'muted small',
        'Pick a fighter for each cell that fits its row and its column. Each fighter once. The rarer your pick, the better: lower rarity wins.',
      ),
    );
  const r = [a, s, l];
  (gridHelpOpen &&
    e.id === 'gridHost' &&
    r.unshift(
      el(
        'p',
        'gridhelp',
        `Each row and column is a rule. Tap a cell and pick a fighter from the Pixelmon Battle roster that fits both. ${GUESSES} guesses for the day, right or wrong; each fighter in one cell only. The percentage is how many players picked the same one there: your rarity is the sum (an empty cell counts 100), so lower is better. Everyone gets the same grid, and a new one comes at midnight UTC. Usage rules (OU, Wins 50%+) use the usage stats as they were when the day's grid was made, counting fighter with 20 or more battles, so they can differ from the live Usage page.`,
      ),
    ),
    e.replaceChildren(...r));
}
function onGrid(e) {
  const t = grid;
  ((grid = e), e.done && store.set('gridDone', e.day));
  for (const n of gridHosts()) renderGrid(n);
  if (e.last && !e.last.ok) {
    toast(`${displayName(e.last.key)} doesn't fit there.`);
    for (const n of gridHosts()) shake(n.querySelector(`[data-cell="${e.last.cell}"]`));
  }
  e.done && t && !t.done && toast(`Done: ${e.picks.filter(Boolean).length}/9, rarity ${gridRarity(e)}.`);
}
function openGridPick(e) {
  const t = grid;
  if (!t) return;
  const n = t.rows[Math.floor(e / 3)],
    a = t.cols[e % 3];
  byId('gridPickTitle').textContent = `${n.label} + ${a.label}`;
  const s = new Set(t.picks.filter(Boolean).map((d) => d.key)),
    l = t.done ? t.answers?.[e] : null;
  ((byId('gridSearch').hidden = !!l), (byId('gridSearch').value = ''));
  const r = () => {
    const d = byId('gridSearch').value.trim().toLowerCase(),
      c = l ? l.keys : ROSTER.filter((p) => !s.has(p) && (!d || displayName(p).toLowerCase().includes(d)));
    (byId('gridPickList').replaceChildren(
      ...c.slice(0, 60).map((p) => {
        const u = el('button', 'gridopt' + (l && p === l.top ? ' top' : ''));
        return (
          (u.type = 'button'),
          u.append(monImage(p), el('span', '', displayName(p))),
          l
            ? ((u.disabled = true), p === l.top && (u.title = 'Picked most'))
            : (u.onclick = () => {
                ((byId('gridPick').hidden = true),
                  send({
                    t: 'gridPick',
                    cell: e,
                    key: p,
                  }));
              }),
          u
        );
      }),
    ),
      c.length || byId('gridPickList').replaceChildren(el('p', 'muted', 'No fighters by that name.')));
  };
  ((byId('gridSearch').oninput = r),
    r(),
    (byId('gridPick').hidden = false),
    !l && !matchMedia('(pointer: coarse)').matches && byId('gridSearch').focus());
}
async function shareGrid() {
  const e = grid;
  if (!e) return;
  const t = [0, 1, 2].map((a) => [0, 1, 2].map((s) => (e.picks[a * 3 + s] ? '🟩' : '⬛')).join('')).join(`
`),
    n = `PB Grid #${e.n} \xB7 ${e.picks.filter(Boolean).length}/9 \xB7 rarity ${gridRarity(e)}
${t}
${location.origin}`;
  try {
    navigator.share && matchMedia('(pointer: coarse)').matches
      ? await navigator.share({
          text: n,
        })
      : (await navigator.clipboard.writeText(n), toast('Copied: paste it in Discord.'));
  } catch {}
}
const openGrid = (e) => {
  (renderGrid(byId(e)),
    send({
      t: 'grid',
    }));
};
((byId('gridBtn').onclick = () => {
  (show('gridScreen'), openGrid('gridHost'));
}),
  (byId('gridBack').onclick = () => show('builder')),
  (byId('gridHelpBtn').onclick = () => {
    ((gridHelpOpen = !gridHelpOpen), renderGrid(byId('gridHost')));
  }));
const hiLo = createHiLo({
    host: byId('searchHilo'),
    el: el,
    img: monImage,
    INFO: INFO,
    ROSTER: ROSTER,
    store: store,
  }),
  showHiLo = (e) => {
    const t = byId('searchHilo');
    ((t.hidden = !e),
      (byId('searchHiloBtn').textContent = e ? 'Hide Higher or Lower' : hiLo.label()),
      e &&
        (hiLo.start(),
        requestAnimationFrame(() =>
          t.scrollIntoView({
            block: 'nearest',
            behavior: 'smooth',
          }),
        )));
  };
((byId('searchHiloBtn').onclick = () => showHiLo(byId('searchHilo').hidden)),
  (byId('gridPickClose').onclick = () => (byId('gridPick').hidden = true)));
let trophyLoadTimer = null;
((byId('trophyBtn').onclick = () => {
  (byId('trophyHead').replaceChildren(),
    byId('trophyList').replaceChildren(el('p', 'muted', 'Loading…')),
    show('trophies'),
    send({
      t: 'trophies',
    }),
    clearTimeout(trophyLoadTimer),
    (trophyLoadTimer = setTimeout(() => {
      byId('trophyList').textContent === 'Loading…' &&
        byId('trophyList').replaceChildren(el('p', 'err', "The trophy room didn't load. Check your connection, then try again."));
    }, 8e3)));
}),
  (byId('trophyBack').onclick = () => show('builder')));
const MASTERY_TIERS = ['Master', 'Platinum', 'Gold', 'Silver', 'Bronze'];
function renderMyStats() {
  const e = me.mastery || {},
    t = byId('myStatsSort').value,
    n = Object.entries(e)
      .filter(([a, s]) => INFO[a] && s.u > 0)
      .map(([a, s]) => {
        const l = Object.values(s.f || {}).reduce((r, d) => r + d, 0);
        return {
          k: a,
          m: s,
          u: s.u,
          ko: s.k || 0,
          kpb: (s.k || 0) / s.u,
          wr: l ? (s.w || 0) / l : -1,
          since: l,
        };
      });
  if (
    (n.sort(
      (a, s) => (t === 'k' ? s.ko - a.ko : t === 'kpb' ? s.kpb - a.kpb : t === 'wr' ? s.wr - a.wr || s.since - a.since : 0) || s.u - a.u,
    ),
    (byId('myStatsNote').textContent = n.length
      ? `Every battle but practice counts. Wins, formats and moves are counted from 31 October. Reach ${me.nickTier || 'Master'} mastery with a fighter to give it a nickname.`
      : ''),
    !n.length)
  ) {
    byId('myStatsList').replaceChildren(el('p', 'muted', 'Play a battle and your fighters show up here.'));
    return;
  }
  byId('myStatsList').replaceChildren(
    ...n.map((a) => {
      const s = el('div', 'mscard'),
        l = el('div', 'mshead'),
        r = el('span', 'types');
      for (const g of INFO[a.k].types || []) r.append(typeChip(g));
      const d = el('div', 'msname');
      (d.append(el('b', '', me.nicks?.[a.k] ? `${me.nicks[a.k]} (${displayName(a.k)})` : displayName(a.k)), r),
        l.append(monImage(a.k, isShinyOn(a.k), skinOn(a.k)), d),
        markMastery(l, a.k));
      const c = masteryOf(a.m),
        p = !!c && MASTERY_TIERS.indexOf(c[0]) <= MASTERY_TIERS.indexOf(me.nickTier || 'Master'),
        u = shoutOf(a.k);
      if (u) {
        const g = c?.[0] === 'Master' && winStars(a.m.w) >= 3;
        d.append(
          el('div', 'small ' + (g ? 'msshout' : 'muted'), g ? `\u{1F5E3} "${u}"` : '🗣 Send-out shout: unlocks at Master mastery and ★★★'),
        );
      }
      if (p) {
        const g = el('button', 'small msnick', me.nicks?.[a.k] ? '✎ Nickname' : '✎ Give a nickname');
        ((g.onclick = () => {
          const $ = prompt(`A nickname for ${displayName(a.k)} (up to 12 letters; empty to remove it):`, me.nicks?.[a.k] || '');
          $ != null &&
            send({
              t: 'nick',
              key: a.k,
              name: $,
            });
        }),
          d.append(g));
      }
      const h = el('div', 'msnums'),
        m = (g, $) => {
          const A = el('div', 'msnum');
          return (A.append(el('b', '', g), el('span', '', $)), A);
        };
      (h.append(
        m(String(a.u), a.u === 1 ? 'battle' : 'battles'),
        m(a.wr < 0 ? '–' : `${Math.round(a.wr * 100)}%`, 'won'),
        m(String(a.ko), a.ko === 1 ? 'K.O.' : 'K.O.s'),
        m(a.kpb.toFixed(1), 'K.O.s a battle'),
      ),
        s.append(l, h));
      const f = Object.entries(a.m.f || {}).sort((g, $) => $[1] - g[1]);
      f.length && s.append(el('div', 'msfmt', f.map(([g, $]) => `${formatName(g)} ${$}`).join(' · ')));
      const y = Object.entries(a.m.m || {}).sort((g, $) => $[1] - g[1]),
        k = y.reduce((g, [, $]) => g + $, 0);
      if (y.length) {
        const g = el('div', 'msmoves');
        for (const [$, A] of y.slice(0, 4)) {
          const w = el('div', 'msmove'),
            x = el('i');
          ((x.style.width = `${Math.round((100 * A) / k)}%`),
            w.append(noTranslateEl('span', '', $), el('span', 'msbar'), el('em', '', `${Math.round((100 * A) / k)}%`)),
            w.children[1].append(x),
            g.append(w));
        }
        s.append(g);
      }
      return s;
    }),
  );
}
((byId('myStatsBtn').onclick = () => {
  (renderMyStats(), show('myStats'));
}),
  (byId('towerBtn').onclick = () => towerUI.open()));
function addAdvButton() {
  if (document.getElementById('advBtn')) return;
  const e = document.getElementById('soloAdvCta'),
    t = el('button', e ? 'solocta' : 'ghost', e ? 'Play' : 'Adventure');
  ((t.id = 'advBtn'),
    e ? e.replaceWith(t) : byId('towerBtn').after(t),
    (t.onclick = async () => {
      ((adventure ||= (await import('/adventure/ow.js')).createAdventureUI({
        $: byId,
        show: show,
        sendMsg: (n) => send(n),
        toast: toast,
        me: () => me,
        engine: loadCurrentEngine,
        linkDiscord: () => startDiscordLink(),
        trainers: () =>
          TRAINERS.filter((n) => trainerOk(n.key, unlockProgress())).map((n) => ({
            key: n.key,
            name: n.name,
            face: faceUrl(n.key),
          })),
      })),
        adventure.open());
    }));
}
(new URLSearchParams(location.search).get('adventure') === '1' && addAdvButton(),
  byId('ticketsBtn') && (byId('ticketsBtn').onclick = () => ticketsUI.open()));
function playSplit(e) {
  if (!(e !== 'solo' && e !== 'online')) {
    ((byId('builder').dataset.split = e), (byId('soloPane').hidden = e !== 'solo'));
    for (const t of byId('playSplit').querySelectorAll('[data-split]')) t.setAttribute('aria-selected', String(t.dataset.split === e));
    try {
      localStorage.setItem('pbr.split', e);
    } catch {}
  }
}
for (const e of byId('playSplit').querySelectorAll('[data-split]')) e.onclick = () => playSplit(e.dataset.split);
for (const e of byId('soloPane').querySelectorAll('[data-click]')) e.onclick = () => byId(e.dataset.click)?.click();
((byId('soloAdv').onclick = (e) => {
  const t = document.getElementById('advBtn');
  e.target === t || e.target.closest('a') || (t ? t.click() : toast('The Adventure is not open right now.'));
}),
  playSplit(
    new URLSearchParams(location.search).get('adventure') === '1'
      ? 'solo'
      : (() => {
          try {
            return localStorage.getItem('pbr.split');
          } catch {
            return null;
          }
        })() || 'online',
  ),
  (byId('myStatsSort').onchange = renderMyStats),
  (byId('myStatsBack').onclick = () => show('builder')));
let teamPreview = null;
function openTeamPreview(e) {
  (game && leaveBattle(),
    (byId('endCard').hidden = true),
    (teamPreview = {
      ...e,
      chosen: [],
      sent: e.picked,
      ends: performance.now() + e.endsIn,
      oppReady: false,
    }),
    (byId('pvInfo').textContent =
      `${MODE_NAMES[e.mode] || 'Ranked'} ${formatName(e.format)}: you both see each other's six. Bring ${e.bring}; the other trainer doesn't see which until the battle.`),
    (byId('pvTheirName').textContent = `${e.theirs.name}'s team`));
  const t = (n, a) => {
    const s = el('div', 'pvmon'),
      l = el('span', 'pvtx'),
      r = el('div', 'types');
    for (const d of INFO[n]?.types || []) r.append(typeChip(d));
    return (l.append(el('b', '', displayName(n)), r), s.append(monImage(n), l), a && s.append(a), s);
  };
  (byId('pvTheirs').replaceChildren(...e.theirs.mons.map((n) => t(n))),
    byId('pvMine').replaceChildren(
      ...e.mine.mons.map((n, a) => {
        const s = el('button', 'pvmon pick');
        return (
          (s.type = 'button'),
          s.append(...t(n).childNodes, el('span', 'pvnum')),
          e.mine.items?.[a] && s.append(heldItemIcon(e.mine.items[a])),
          markMastery(s, n),
          (s.onclick = () => togglePreviewPick(a)),
          s
        );
      }),
    ),
    show('preview'),
    playSfx('clash', 0.5),
    renderTeamPreview(),
    tickPreviewClock());
}
function togglePreviewPick(e) {
  if (!teamPreview || teamPreview.sent) return;
  const t = teamPreview.chosen.indexOf(e);
  if (t >= 0) teamPreview.chosen.splice(t, 1);
  else if (teamPreview.chosen.length < teamPreview.bring) teamPreview.chosen.push(e);
  else {
    toast(`Bring ${teamPreview.bring}: tap one of your picks to drop it first.`);
    return;
  }
  renderTeamPreview();
}
function renderTeamPreview() {
  const e = teamPreview;
  if (!e) return;
  [...byId('pvMine').children].forEach((a, s) => {
    const l = e.chosen.indexOf(s);
    (a.classList.toggle('on', l >= 0),
      (a.querySelector('.pvnum').textContent = l >= 0 ? String(l + 1) : ''),
      a.querySelector('.pvnum').classList.toggle('lead', l === 0),
      (a.disabled = e.sent));
  });
  const t = e.mine.gimmick,
    n = t && e.chosen.includes(t.mon);
  ((byId('pvMegaRow').hidden = !n),
    n &&
      (byId('pvMegaTxt').textContent =
        `${gimmickName(e.mine.mons[t.mon], gimmickFormOf(e.mine.mons[t.mon], t.form), 'Mega Evolve')}: ${displayName(e.mine.mons[t.mon])}`),
    (byId('pvGo').disabled = e.sent || e.chosen.length !== e.bring),
    (byId('pvGo').textContent = e.sent ? 'Ready ✓' : 'Ready'),
    (byId('pvState').textContent = e.sent
      ? e.oppReady
        ? 'Both ready: starting…'
        : 'Waiting for the other trainer…'
      : e.oppReady
        ? 'The other trainer is ready.'
        : `Pick ${e.bring - e.chosen.length} more`));
}
function tickPreviewClock() {
  const e = teamPreview;
  if (!e || document.body.dataset.screen !== 'preview') return;
  const t = Math.max(0, Math.ceil((e.ends - performance.now()) / 1e3));
  ((byId('pvClock').textContent = `0:${String(t).padStart(2, '0')}`),
    byId('pvClock').classList.toggle('warn', t <= 10),
    t === 0 && !e.sent && ((e.sent = true), renderTeamPreview()),
    setTimeout(tickPreviewClock, 250));
}
byId('pvGo').onclick = () => {
  const e = teamPreview;
  if (!e || e.sent || e.chosen.length !== e.bring) return;
  e.sent = true;
  const t = e.mine.gimmick;
  (send({
    t: 'pick',
    id: e.id,
    mons: e.chosen,
    mega: t && e.chosen.includes(t.mon) && byId('pvMega').checked ? t.mon : null,
  }),
    renderTeamPreview());
};
function medalIcon(e, t) {
  const n = el('span', 'medal' + (e ? '' : ' locked')),
    a = e ? LEVEL_COLORS[Math.min(e, LEVEL_COLORS.length) - 1] : '#3a3766',
    s = `mg${e}`;
  return (
    (n.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="${s}" cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity="${e ? 0.9 : 0.15}"/><stop offset=".38" stop-color="${a}"/><stop offset="1" stop-color="${a}" stop-opacity=".6"/></radialGradient></defs><path d="M13 1h9l-4 17h-9zM26 1h9l3 17h-9z" fill="${e ? '#e3262f' : '#2a2850'}"/><path d="M17 1h5l-4 17h-5z" fill="${e ? '#ff6b72' : '#34315e'}"/><circle cx="24" cy="31" r="16" fill="#0b0a15"/><circle cx="24" cy="31" r="14" fill="url(#${s})"/><circle cx="24" cy="31" r="10" fill="none" stroke="#0b0a15" stroke-opacity=".3" stroke-width="1.5"/><path d="M24 24l2 4.1 4.5.6-3.3 3.1.8 4.5-4-2.1-4 2.1.8-4.5-3.3-3.1 4.5-.6z" fill="${e ? '#fff' : '#4d4a80'}" fill-opacity="${e ? 0.92 : 1}"/></svg>`),
    n
  );
}
function renderTrophyRoom(e, t) {
  const n = Math.floor(completion(e, t) * 1e3) / 10,
    a = el('div', 'ring');
  (a.style.setProperty('--p', n), a.append(el('b', '', `${n}%`), el('span', 'muted small', 'complete')));
  const s = ACHIEVEMENTS.reduce((c, p) => c + progress(p, e, t).level, 0),
    l = ACHIEVEMENTS.reduce((c, p) => c + progress(p, e, t).max, 0),
    r = el('div');
  (r.append(
    el('h2', '', `${s} of ${l} medallions`),
    el('p', 'muted', 'Lifetime goals: they never reset. Every level you earn moves the room closer to 100%.'),
  ),
    byId('trophyHead').replaceChildren(a, r));
  const d = [...new Set(ACHIEVEMENTS.map((c) => c.group))];
  byId('trophyList').replaceChildren(
    ...d.map((c) => {
      const p = el('section', 'tgroup');
      p.append(el('h3', '', c));
      const u = el('div', 'tgrid');
      for (const h of ACHIEVEMENTS.filter((m) => m.group === c)) {
        const m = progress(h, e, t),
          f = el('div', 'tcard' + (m.level === m.max ? ' maxed' : '')),
          y = el('div', 'tbar'),
          k = el('i');
        ((k.style.width = m.next == null ? '100%' : `${Math.min(100, ((m.value - m.prev) / (m.next - m.prev)) * 100)}%`), y.append(k));
        const g = el('div', 'pips');
        for (let A = 0; A < m.max; A++) {
          const w = el('i');
          (A < m.level && (w.style.background = LEVEL_COLORS[Math.min(A, LEVEL_COLORS.length - 1)]), g.append(w));
        }
        const $ = el('div', 'ttxt');
        ($.append(
          el('b', '', h.name),
          el(
            'span',
            'small',
            m.next == null ? `Complete \xB7 ${h.text(m.prev, t)}` : `${m.text} \xB7 ${Math.min(m.value, m.next)}/${m.next}`,
          ),
          y,
          g,
        ),
          f.append(medalIcon(m.level, m.max), $),
          u.append(f));
      }
      return (p.append(u), p);
    }),
  );
}
byId('boardBack').onclick = () => show('builder');
const SEARCH_TIPS = [
  'Your fighters fight on their own. Step in to switch, Mega Evolve or call a move.',
  'A glowing move button is ready and in range: press it (or 1–4) and it fires as soon as the current attack ends.',
  'When a fighter faints you get a moment to pick who comes in next.',
  'Mega Evolution happens once per battle, while the fighter you chose is out.',
  'Near the end of the clock comes sudden death: every hit grows stronger.',
  'New fighters join the game regularly: look for NEW in the team builder.',
  'Saved teams have a Battle button: one tap to queue with them.',
  'Mix move types: a move your opponent resists does little.',
];
let searchStartedAt = 0,
  searchRun = 0;
function showSearching(e) {
  (show('searching'), (searchStartedAt = Date.now()), renderSearching(e), showHiLo(true));
}
function renderSearching(e = currentTeam().mons) {
  const t = ++searchRun;
  (byId('searchTeam').replaceChildren(...e.map((a) => monImage(a, isShinyOn(a), skinOn(a)))),
    (byId('searchTip').textContent = SEARCH_TIPS[Math.floor(Math.random() * SEARCH_TIPS.length)]));
  const n = () => {
    if (byId('searching').hidden || t !== searchRun) return;
    const a = Math.floor((Date.now() - searchStartedAt) / 1e3);
    (byId('searchInfo').replaceChildren(
      el('span', 'schip', formatName(formatKey())),
      el('span', 'schip', mode === 'ranked' ? rankText(me.ladder[formatKey()], formatKey()) || 'Ranked' : 'Unranked'),
      el('b', 'stime', minutesText(a)),
    ),
      a &&
        a % 6 === 0 &&
        (byId('searchTip').textContent = SEARCH_TIPS[(SEARCH_TIPS.indexOf(byId('searchTip').textContent) + 1) % SEARCH_TIPS.length]),
      setTimeout(n, 1e3));
  };
  n();
}
let game = null,
  lastBattleSetup = null,
  queuedTeam = null;
const qualityParam = new URLSearchParams(location.search).get('q');
(qualityParam === 'low' || qualityParam === 'high') && store.set('quality', qualityParam);
let oddFrame = 0,
  liteMode = (() => {
    const e = store.get('quality', null);
    return e
      ? e === 'low'
      : store.get('autoLite', false)
        ? true
        : (navigator.hardwareConcurrency || 8) <= 4 ||
          (navigator.deviceMemory || 8) <= 4 ||
          (/Android/.test(navigator.userAgent) && (navigator.deviceMemory || 8) <= 6);
  })();
const renderScale = () => {
    const e = store.get('quality', null);
    if (e === 'low') return 0.5;
    if (e === 'high') return 1;
    if (store.get('autoLite', false)) return 0.5;
    const t = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4,
      n = Math.min(screen.width, screen.height) * devicePixelRatio < 1300;
    return t || n ? 0.5 : 1;
  },
  TURNED_VIEW_ENABLED = false,
  useTurnedView = () => TURNED_VIEW_ENABLED && innerWidth <= 700 && innerHeight > innerWidth * 1.15;
/[?&]3d=1\b/.test(location.search) && store.set('view3d', true);
const wants3d = () => store.get('view3d', false),
  isOverworld25D = () => {
    try {
      return JSON.parse(localStorage.getItem('pbr.hl25') || 'false');
    } catch {
      return false;
    }
  };
let view3dImport = null,
  view3d = null;
const dispose3dView = () => {
  const e = view3d;
  ((view3d = null), e?.dispose?.());
};
async function start3dView(e, t) {
  const n = (e.tok3d = (e.tok3d || 0) + 1);
  try {
    const a = await (view3dImport ||= import('/view3d/index.js'));
    if (!a.supported()) return;
    const s = await a.make3DView(byId('c'), e.b, e.E, {
      ...t,
      camera: e.cam3d || 'chase',
      cardsOnly: !!e.cards3d,
    });
    if (game !== e || e.tok3d !== n || !e.view3d) {
      (s.dispose(), game === e && e.tok3d === n && setRender(e));
      return;
    }
    (dispose3dView(), (view3d = e.render = s), (window.pb3d = s));
  } catch (a) {
    (console.warn('[3d] back to 2D:', a), game === e && e.tok3d === n && ((e.view3d = false), setRender(e)));
  }
}
const viewModeLabel = (e) => (e.render?.is3d ? `3d-${e.render.camera?.() || 'chase'}` : '2d') + (liteMode ? '-lite' : '');
function unusedNoop() {}
function setRender(e) {
  (e.render?.dispose?.(), dispose3dView(), (e.tok3d = (e.tok3d || 0) + 1));
  const t = e.E,
    n = useTurnedView() && !!t.makeTurnedView,
    a = {
      bannerText: () => e.bannerText,
      viewer: () => (e.replay ? -1 : e.side),
      winner: () => e.ended?.winner,
    },
    s = e.side < 0 ? 0 : e.side;
  ((e.turned = n ? (s === 0 ? -Math.PI / 2 : Math.PI / 2) : 0),
    document.body.classList.toggle('tallplay', n),
    n
      ? (e.render = t.makeTurnedView(byId('c'), e.b, {
          ...a,
          bottom: s,
          height: turnedViewHeight(),
        }))
      : (e.render = t.makeView(byId('c'), e.b, {
          ...a,
          scale: renderScale(),
          plates: () => innerWidth > 700,
        })),
    e.local?.adv && e.view3d === void 0 && ((e.view3d = isOverworld25D()), (e.cards3d = e.view3d), (e.cam3d = 'broadcast')),
    (e.view3d ??= wants3d()),
    (e.cam3d ??= store.get('cam3d', 'chase')),
    !n &&
      !e.dbl &&
      t.makeBridge3D &&
      e.view3d &&
      start3dView(e, {
        ...a,
        scale: renderScale(),
        plates: () => innerWidth > 700,
      }),
    (e.tall = n));
}
const turnedViewHeight = () => {
  const e = byId('stage').clientWidth || innerWidth,
    t = document.querySelector('#battle .stagebar')?.offsetHeight || 40,
    n = byId('controls').hidden ? 0 : byId('controls').offsetHeight,
    a = window.visualViewport?.height || innerHeight,
    s = Math.max(a * 0.4, a - t - n - 2);
  return Math.round((1080 * s) / e);
};
new ResizeObserver(() => {
  const e = game;
  if (e?.tall && e.render?.resize) {
    const t = turnedViewHeight();
    Math.abs(t - byId('c').height) > 4 && e.render.resize(t);
  }
}).observe(byId('controls'));
const onViewportResize = () => {
  const e = game;
  !e?.b ||
    !e.render ||
    (useTurnedView() !== !!e.tall ? (setRender(e), e.side >= 0 && buildBench()) : e.tall && e.render.resize?.(turnedViewHeight()));
};
(addEventListener('resize', onViewportResize), window.visualViewport?.addEventListener('resize', onViewportResize));
const READY_ANYWAY_MS = 3e4;
async function startGame(e, t) {
  game?.audio?.stop();
  const n = game?.id === e.id ? game.resyncs : resyncCount(e.id),
    a =
      game?.id === e.id
        ? {
            view3d: game.view3d,
            cam3d: game.cam3d,
          }
        : {};
  ((lastMatchId = e.id),
    (game = {
      id: e.id,
      side: e.side,
      me: e.me ?? e.side,
      b: null,
      teams: e.teams,
      inputs: new Map(),
      upTo: e.upTo || 0,
      wantSwitch: null,
      wantMega: false,
      ended: null,
      post: 0,
      format: e.format,
      lk: formatKey(e.format, !!e.random),
      resyncs: n,
      ...a,
      quietTo: (e.rejoin && e.upTo) || 0,
      replay: e.replay || null,
      local: e.local || null,
      series: e.series || null,
      all: [],
    }),
    (game.seat = e.me ?? e.side),
    (game.mine = e.side >= 0 ? e.teams[e.me ?? e.side] : null),
    (game.dbl = !!e.teams[0]?.slots),
    (game.ffa = e.format === 'ffa'),
    (game.slots = game.mine?.slots || [0]),
    (game.spot = game.slots[0]),
    (game.aim = {}),
    e.side >= 0 &&
      !e.local &&
      (lastBattleSetup = {
        format: e.format,
        team:
          e.format === 'pick4' && queuedTeam?.mons.length > (game.mine?.mons.length || 0)
            ? queuedTeam
            : e.format === 'pick4' &&
                lastBattleSetup?.format === 'pick4' &&
                lastBattleSetup.team.mons.length > (game.mine?.mons.length || 0)
              ? lastBattleSetup.team
              : game.mine,
        mode: e.mode || 'ranked',
        level: e.mode === 'practice' ? e.teams.find((m) => m.bot)?.level : void 0,
        random: !!e.random,
      }));
  for (const m of e.inputs || []) addInput(m);
  const s = (m, f, y) => (e.local?.adv ? store.get('adv' + m, store.get(f, y)) : store.get(f, y)),
    l = e.local?.adv && game.dbl ? game.slots.slice(0, 1) : game.slots;
  if (e.side >= 0 && !e.replay && !s('AutoAtk', 'autoAtk', true))
    for (const m of l)
      send({
        t: 'input',
        kind: 'autoatk',
        on: false,
        ...(game.dbl
          ? {
              slot: m,
            }
          : {}),
      });
  if (e.side >= 0 && !e.replay && !s('AutoGuard', 'autoGuard', true))
    for (const m of l)
      send({
        t: 'input',
        kind: 'autoguard',
        on: false,
        ...(game.dbl
          ? {
              slot: m,
            }
          : {}),
      });
  if (e.side >= 0 && !e.replay && !e.rejoin && s('Manual', 'manualDefault', false))
    for (const m of l)
      (((game.manualWish ||= {})[game.dbl ? m : 0] = true),
        send({
          t: 'input',
          kind: 'manual',
          on: true,
          ...(game.dbl
            ? {
                slot: m,
              }
            : {}),
        }));
  (document.body.classList.toggle('myfight', game.side >= 0 && !game.replay && !game.ffa),
    document.body.classList.toggle('pair', game.dbl && game.slots.length > 1),
    show('battle'),
    (byId('fsBtn').hidden = !canFullscreen && !needsHomeScreenForFullscreen),
    autoFullscreen(),
    (byId('endCard').hidden = true),
    (byId('surrenderBtn').hidden = true),
    (byId('replayBar').hidden = !e.replay),
    byId('stage').classList.remove('dim'),
    (byId('controls').hidden = e.side < 0),
    (byId('notice').hidden = true),
    (byId('youTag').hidden = true),
    (byId('clock').hidden = true),
    delete byId('clock').dataset.key,
    (byId('fieldFx').hidden = true),
    delete byId('fieldFx').dataset.key,
    byId('moves').replaceChildren(),
    byId('moves').classList.remove('dbl'),
    delete byId('moves').dataset.key,
    byId('bench').replaceChildren(),
    (byId('megaBtn').hidden = true),
    byId('mini').replaceChildren());
  const r = game;
  r.startAt = e.startIn == null ? null : performance.now() + e.startIn;
  const d = e.local?.adv && e.local.trainer,
    c = !!d && MAJOR_TRAINER.test(d.id || '');
  (e.local && (e.local.plain = !!d && !c),
    (e.quiet || e.local?.wild || e.local?.plain) && (byId('vs').hidden = true),
    e.local?.plain ? (game.advBanner = e) : e.rejoin ? ((byId('vs').hidden = true), (byId('reconnect').hidden = false)) : renderVsIntro(e));
  const p = () => {
    game !== r ||
      r.side < 0 ||
      r.replay ||
      r.startAt != null ||
      ((r.readyWanted = true),
      send({
        t: 'ready',
        id: e.id,
      }));
  };
  r.side >= 0 &&
    !r.replay &&
    !e.rejoin &&
    !e.local &&
    ((r.readyEarly = setTimeout(() => {
      game === r &&
        !r.b &&
        !document.hidden &&
        (reportError(`battle still loading after ${READY_ANYWAY_MS / 1e3} s: said ready anyway`), p());
    }, READY_ANYWAY_MS)),
    (r.readyAgain = setInterval(() => {
      if (game !== r || r.startAt != null) {
        clearInterval(r.readyAgain);
        return;
      }
      r.readyWanted && p();
    }, 5e3)));
  let u;
  for (let m = 0; ; m++)
    try {
      ((u = t || (e.bundle ? await loadEngine(e.bundle) : await loadCurrentEngine())),
        await Promise.all([
          u.loadRankedAssets(battleKeysOf(u, e.teams)),
          u.loadTrainers(e.teams.map((f) => (f.doll ? f : f.trainer))),
          u.loadArena(e.arena),
        ]));
      break;
    } catch (f) {
      if (game !== r) return;
      if (m < 2) {
        await new Promise((y) => setTimeout(y, 1500));
        continue;
      }
      if (
        (reportError(
          `battle failed to load: ${f?.message || f}${
            (f?.stack || '')
              .split(
                `
`,
              )
              .map((y) => y.trim())
              .find((y) => /\.js:\d+/.test(y))
              ?.replace(/^at /, ' @ ')
              .slice(0, 140) || ''
          }`,
        ),
        r.replay)
      ) {
        (leaveBattle(), closeReplay(), toast('The replay did not load. Check your connection and try again.'));
        return;
      }
      (notice('Loading the battle failed. Reconnecting…', 0), setTimeout(() => location.reload(), 1500));
      return;
    }
  if (game !== r) return;
  ((r.E = u),
    (r.b = u.createBattle(await u.loadRankedAssets([]), e.seed, e.teams, e.arena)),
    calmCamera(r.b),
    r.local?.dojo && dojo.setup(r));
  try {
    setRender(r);
  } catch (m) {
    reportError(`battle view failed: ${m?.message || m}`);
  }
  if (
    (r.local?.adv && /[?&]advdebug=1/.test(location.search) && (window.__advBattle = r.b),
    r.local?.adv &&
      /[?&]advdebug=1/.test(location.search) &&
      (window.__advQuit = () => {
        game === r &&
          r.b &&
          !r.ended &&
          endLocalBattle(r, {
            surrender: r.side,
          });
      }),
    r.local?.adv &&
      r.local.wild?.kind === 'roam' &&
      setTimeout(() => {
        game === r &&
          r.b &&
          !r.ended &&
          !onCatchResult &&
          (toast(`${r.local.wild.key[0].toUpperCase() + r.local.wild.key.slice(1)} fled!`),
          endLocalBattle(r, {
            surrender: r.side,
          }));
      }, 15e3),
    r.local?.adv)
  ) {
    const m = r.local.trainer,
      f = m?.id || '';
    r.b.advTrack = r.local.wild
      ? ['battle_wild']
      : m?.gym || /^leader_|^elite|^league_|champion/.test(f)
        ? ['battle_leader', 'battle_trainer']
        : /^rival_/.test(f)
          ? ['battle_rival', 'battle_trainer']
          : /^calm_/.test(f)
            ? ['battle_harness', 'battle_trainer']
            : ['battle_trainer'];
  }
  try {
    r.audio = battleAudio(r.b);
  } catch {
    r.audio = {
      startMusic() {},
      update() {},
      ko() {},
      stop() {},
    };
  }
  (clearTimeout(r.readyEarly), r.side >= 0 && !r.replay && p(), scheduleStart(r), (byId('note').textContent = ''));
  const h = byId('youTag');
  ((h.hidden = false),
    (h.className = `youtag ${r.side === 0 ? 'left' : r.side === 1 ? 'right' : 'watch'}`),
    !r.ffa && (r.side === 0 || r.side === 1)
      ? h.replaceChildren(
          r.side === 0 ? '◀ YOU' : 'YOU',
          el('span', 'ytside', r.side === 0 ? ' · left side' : ' · right side'),
          r.side === 1 ? ' ▶' : '',
        )
      : (h.textContent =
          r.ffa && r.side >= 0
            ? `YOU \xB7 ${['red', 'blue', 'green', 'yellow'][e.me ?? 0]}`
            : r.side === 0
              ? '◀ YOU · left side'
              : r.side === 1
                ? 'YOU · right side ▶'
                : r.replay?.preview
                  ? `PREVIEW \xB7 ${r.replay.preview.name}`
                  : `${r.replay ? 'REPLAY' : 'WATCHING'} \xB7 ${sideName(r.teams, 0)} vs ${sideName(r.teams, 1)}`),
    (byId('reconnect').hidden = !e.rejoin),
    r.side >= 0 ? buildBench() : (byId('controls').hidden = true),
    (byId('watchLeave').hidden = !(r.side < 0 && !r.replay)),
    document.body.classList.toggle('sideplay', r.side >= 0 && !r.replay && (!r.dbl || r.ffa)),
    document.body.classList.toggle('ffaplay', !!r.ffa),
    document.body.classList.toggle('watching', r.side < 0 && !r.replay),
    innerWidth <= 700 &&
      innerHeight > innerWidth &&
      !r.turned &&
      !r.ffa &&
      !store.get('rotOk', false) &&
      (byId('rotateHint').hidden = false),
    (lastFrameAt = performance.now()),
    (pendingFrameMs = 0));
}
byId('rotateOk').onclick = () => {
  ((byId('rotateHint').hidden = true), store.set('rotOk', true));
};
const canFullscreen = !!document.fullscreenEnabled;
document.addEventListener('contextmenu', (e) => {
  e.target.closest?.('#controls, #stage, .pad') && e.preventDefault();
});
for (const e of ['gesturestart', 'gesturechange'])
  document.addEventListener(
    e,
    (t) => {
      document.body.dataset.screen === 'battle' && t.preventDefault();
    },
    {
      passive: false,
    },
  );
const needsHomeScreenForFullscreen =
  !canFullscreen &&
  /iP(hone|ad|od)/.test(navigator.userAgent) &&
  !navigator.standalone &&
  !matchMedia('(display-mode: standalone)').matches;
async function enterFullscreen() {
  try {
    (await document.documentElement.requestFullscreen({
      navigationUI: 'hide',
    }),
      await screen.orientation?.lock?.('landscape').catch(() => {}));
  } catch {}
}
const autoFullscreenOn = () => canFullscreen && store.get('autoFull', false);
function autoFullscreen() {
  !autoFullscreenOn() ||
    document.fullscreenElement ||
    document.documentElement
      .requestFullscreen({
        navigationUI: 'hide',
      })
      .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
      .catch(() => {
        if (autoFullscreen.armed) return;
        const e = () => {
          ((autoFullscreen.armed = false),
            removeEventListener('pointerdown', e, true),
            removeEventListener('keydown', e, true),
            game && autoFullscreenOn() && !document.fullscreenElement && enterFullscreen());
        };
        ((autoFullscreen.armed = true), addEventListener('pointerdown', e, true), addEventListener('keydown', e, true));
      });
}
((byId('fsBtn').onclick = () =>
  needsHomeScreenForFullscreen
    ? notice('For full screen on iPhone: tap Share, then "Add to Home Screen", and open Pixelmon Battle from your home screen.', 7e3)
    : document.fullscreenElement
      ? document.exitFullscreen().catch(() => {})
      : enterFullscreen()),
  document.addEventListener('fullscreenchange', () => {
    ((byId('fsBtn').textContent = document.fullscreenElement ? '✕' : '⛶'),
      byId('fsBtn').setAttribute('aria-label', document.fullscreenElement ? 'Leave full screen' : 'Full screen'),
      fitFull());
  }));
function fitFull() {
  if (!document.fullscreenElement) {
    document.body.style.removeProperty('--fsbelow');
    return;
  }
  if (document.body.dataset.screen !== 'battle' || (byId('controls').hidden && byId('replayBar').hidden)) return;
  const e = document.querySelector('main').getBoundingClientRect(),
    t = byId('stage').getBoundingClientRect(),
    n = `${Math.ceil(e.height - t.height) + 2}px`;
  document.body.style.getPropertyValue('--fsbelow') !== n && document.body.style.setProperty('--fsbelow', n);
}
{
  let e = 0;
  const t = new ResizeObserver(() => {
    (cancelAnimationFrame(e), (e = requestAnimationFrame(fitFull)));
  });
  for (const n of ['controls', 'replayBar']) t.observe(byId(n));
  (t.observe(document.querySelector('#battle .stagebar')),
    addEventListener('resize', () => {
      (cancelAnimationFrame(e), (e = requestAnimationFrame(fitFull)));
    }));
}
function scheduleStart(e) {
  if (!e.b || e.startAt == null || e.begun) return;
  e.begun = true;
  const t = () => {
    game === e && ((byId('vs').hidden = true), e.audio.startMusic());
  };
  performance.now() >= e.startAt ? t() : setTimeout(t, e.startAt - performance.now());
}
function seriesScore(e, t, n = '') {
  const a = el('span', t, n);
  return (
    (a.title = `Game ${e.game} of ${e.bestOf} \xB7 games won`),
    a.append(el('b', 's0', String(e.score[0])), '-', el('b', 's1', String(e.score[1]))),
    a
  );
}
function setClock(e, t) {
  const n = game?.series,
    a = n ? `${n.score}|${t}` : t;
  e.dataset.key !== a && ((e.dataset.key = a), n ? e.replaceChildren(seriesScore(n, 'series'), t) : (e.textContent = t));
}
function renderVsIntro(e) {
  const t = byId('vs'),
    n = (r) => {
      const d = e.teams.filter((g, $) => (g.side ?? $) === r && !g.ghost),
        c = r === e.side,
        p = el('div', `iside s${r}`);
      if (!c && d.length >= 1 && d.every((g) => g.boons?.includes('wild')) && (INFO[d[0].mons[0]] || e.local?.adv)) {
        const g = d[0].mons[0],
          $ = monImage(g);
        ($.classList.add('face', 'wildface'), $.tagName === 'IMG' && ($.fetchPriority = 'high'));
        const A = el('div', 'ifaces');
        return (A.append($), p.append(A, el('div', 'iname', INFO[g]?.name || d[0].name || ''), el('div', 'istand', '')), p);
      }
      const h = el('div', 'ifaces');
      for (const g of d) {
        const $ = new Image();
        (($.src = faceUrl(g.trainer || (r ? 'blue' : 'red'))),
          ($.className = 'face'),
          ($.alt = ''),
          applyFrame($, g.look),
          dollFaceOn($, g.doll),
          h.append($));
      }
      d.length === 1 && ITEM[d[0].look?.intro]?.css && (p.style.background = ITEM[d[0].look.intro].css);
      const m = el('div', 'imons');
      for (const g of d)
        (g.intro || g.mons).forEach(($) =>
          m.append(
            c && (g === e.teams[e.me ?? e.side] || d.length > 1)
              ? monImage($, !!g.shiny?.[g.mons.indexOf($)], g.skin?.[g.mons.indexOf($)])
              : el('i', 'ball'),
          ),
        );
      c && p.append(el('span', 'you', d.length > 1 ? 'YOUR TEAM' : 'YOU'));
      const f = c
          ? (me.emblems || []).reduce((g, $) => (!g || TIERS.indexOf($.tier) > TIERS.indexOf(g.tier) ? $ : g), null)
          : e.opp?.emblem,
        y = el('div', 'iname'),
        k = el('span', '', d.map((g) => g.name).join(' & '));
      return (
        d.length === 1 && applyNameColor(k, d[0].look),
        y.append(k),
        appendLeagueTags(y, d),
        d.length === 1 && appendCupEmblems(y, c ? me.trophies : e.opp?.trophies),
        f && d.length === 1 && y.append(tierEmblem(f)),
        p.append(
          h,
          y,
          el(
            'div',
            'istand',
            (e.mode && e.mode !== 'ranked') || d.length > 1
              ? ''
              : rankText(c ? me.ladder[formatKey(e.format, !!e.random)] : e.opp, formatKey(e.format, !!e.random)),
          ),
          m,
        ),
        p
      );
    };
  ((t.className = 'vs intro'), (t.hidden = false));
  const a = el(
    'div',
    'iformat',
    e.local?.dojo
      ? 'Dojo · practice, nothing counts'
      : e.local?.adv
        ? e.local.trainer
          ? `${e.local.trainer.cls ? e.local.trainer.cls + ' ' : ''}${e.local.trainer.name}${e.local.trainer.gym ? ' · Gym battle' : ''}`
          : `Wild ${e.teams[1]?.name?.replace(/^Wild /, '') || ''} \xB7 Lv. ${e.local.wild?.level ?? ''}${e.local.wild?.shiny ? ' · ✨ Shiny!' : ''}`
        : e.local
          ? `Battle Tower \xB7 Floor ${e.local.floor}${e.local.boss ? ' · Boss' : ''} \xB7 ${formatName(e.format)}`
          : `${catchEvolveLabel(e) || `${MODE_NAMES[e.mode] || 'Ranked'} ${formatName(e.format)}`}${e.arena ? ` \xB7 ${arenaName(e.arena)}` : ''}`,
  );
  e.series && a.append(' · ', seriesScore(e.series, 'iseries', `Game ${e.series.game} \xB7 `));
  const s = (r) => {
    const d = e.teams[r],
      c = r === e.me && e.side >= 0,
      p = el('div', `iside iseat q${r}`),
      u = new Image();
    ((u.src = faceUrl(d.trainer || 'red')),
      (u.className = 'face'),
      (u.alt = ''),
      (u.style.borderColor = SEAT_COLORS[r]),
      applyFrame(u, d.look),
      d.anon || dollFaceOn(u, d.doll));
    const h = el('div', 'ifaces');
    h.append(u);
    const m = el('div', 'iname'),
      f = el('span', '', d.name);
    (d.anon || applyNameColor(f, d.look), m.append(f));
    const y = el('div', 'imons');
    return (
      d.mons.forEach((k, g) => y.append(c ? monImage(k, !!d.shiny?.[g], d.skin?.[g]) : el('i', 'ball'))),
      c && p.append(el('span', 'you', 'YOU')),
      p.append(h, m, y),
      p
    );
  };
  (t.classList.toggle('ffa', e.format === 'ffa'),
    e.format === 'ffa'
      ? t.replaceChildren(a, s(0), el('div', 'vsmark', 'VS'), s(1), s(2), s(3), el('div', 'icount', ''))
      : t.replaceChildren(a, n(0), el('div', 'vsmark', 'VS'), n(1), el('div', 'icount', '')),
    canQuickChat(e) && t.append(makeSayBar('pre', e)),
    setTimeout(() => playSfx('clash', 0.7), 450));
  const l = () => {
    if (t.hidden) return;
    const r = game?.startAt,
      d = r == null ? null : Math.ceil((r - performance.now()) / 1e3),
      c = t.querySelector('.icount'),
      p =
        d == null
          ? game?.b
            ? e.teams.some((u) => u.bot) && e.teams.filter((u) => !u.bot).length < 2
              ? 'Get ready…'
              : 'Waiting for everyone to load…'
            : 'Loading…'
          : d >= 1 && d <= 3
            ? String(d)
            : d <= 0
              ? game?.b
                ? 'FIGHT!'
                : 'Get ready…'
              : '';
    (c.classList.toggle('wait', d == null),
      c.textContent !== p && ((c.textContent = p), c.classList.remove('beat'), c.offsetWidth, c.classList.add('beat')),
      setTimeout(l, 50));
  };
  l();
}
const isQuickChatOn = () => store.get('quickChat', true),
  canQuickChat = (e) =>
    isQuickChatOn() &&
    e.side >= 0 &&
    !e.local &&
    !e.replay &&
    sayAllowed(e.mode, e.format) &&
    !e.teams.some((t, n) => (t.side ?? n) !== e.side && t.boons?.includes('wild'));
function makeSayBar(e, t) {
  const n = el('div', 'saybar');
  let a = SAY_MAX;
  return (
    sayPicks(store.get('sayPicks', null), e).forEach((s) => {
      const l = el('button', 'saychip', PHRASES[e][s]);
      ((l.type = 'button'),
        (l.onclick = () => {
          if (!(a <= 0 || game?.id !== t.id)) {
            (a--,
              send({
                t: 'say',
                id: t.id,
                p: s,
              }),
              showSay(
                {
                  from: t.me ?? t.side,
                  phase: e,
                  p: s,
                },
                true,
              ));
            for (const r of n.children) r.disabled = true;
            a > 0 &&
              setTimeout(() => {
                for (const r of n.children) r.disabled = false;
              }, 700);
          }
        }),
        n.append(l));
    }),
    n
  );
}
function showSay(e, t = false) {
  const n = game,
    a = PHRASES[e.phase]?.[e.p],
    s = n?.teams?.[e.from];
  if (!(!n || !a || !s)) {
    if (e.phase === 'pre') {
      const l = byId('vs');
      if (l.hidden || !l.classList.contains('intro')) return;
      const r = l.querySelector(n.format === 'ffa' ? `.iseat.q${e.from}` : `.iside.s${s.side ?? e.from}`);
      if (!r) return;
      r.querySelector('.saybub')?.remove();
      const d = el('div', 'saybub' + (t ? ' own' : ''));
      (n.teams.filter((p, u) => (p.side ?? u) === (s.side ?? e.from) && !p.ghost).length > 1 &&
        n.format !== 'ffa' &&
        d.append(el('b', '', s.name), ' '),
        d.append(el('span', '', a)),
        r.append(d),
        setTimeout(() => d.remove(), 3200));
    } else {
      const l = byId('sayFeed'),
        r = el('div', 'sayline' + (t ? ' own' : ''));
      for (r.append(el('b', '', t ? 'You' : s.name), el('span', '', a)), l.append(r), l.hidden = false; l.children.length > 4;)
        l.firstChild.remove();
      placeEndCard();
    }
    t || playSfx('twinkle', 0.3);
  }
}
function onSay(e) {
  const t = game;
  if (!(!t || t.id !== e.id || t.replay || !isQuickChatOn())) {
    if (e.phase === 'post' && byId('endCard').hidden) {
      (t.sayQ ||= []).push(e);
      return;
    }
    showSay(e);
  }
}
function renderEndSayBar(e, t) {
  const n = byId('sayBar'),
    a = byId('sayFeed');
  if (
    (a.replaceChildren(),
    (a.hidden = true),
    n.replaceChildren(),
    (n.hidden = true),
    !(
      !e ||
      t.replay ||
      t.mode === 'tower' ||
      !canQuickChat({
        ...t,
        id: e.id,
        teams: e.teams,
        format: e.format,
        me: e.me,
        local: e.local,
      })
    ))
  ) {
    n.replaceWith(
      Object.assign(
        makeSayBar('post', {
          id: e.id,
          me: e.me,
          side: t.side,
        }),
        {
          id: 'sayBar',
        },
      ),
    );
    for (const s of e.sayQ || []) showSay(s);
    e.sayQ = [];
  }
}
const MAX_RESYNCS = 2,
  resyncKey = (e) => `pbr.resync.${e}`,
  resyncCount = (e) => {
    try {
      return +(sessionStorage.getItem(resyncKey(e)) || 0);
    } catch {
      return 0;
    }
  },
  battleSnapshot = (e) =>
    e.fighters
      .map(
        (t) =>
          t &&
          `${t.side}:${t.name}|${Math.round(t.hp)}|${t.x.toFixed(1)},${t.y.toFixed(1)}|${t.lastMove?.name || ''}|${t.action ? (t.actionIsMove ? 'm' : 'a') : '-'}|${t.status || ''}|${Object.entries(
            t.stages || {},
          )
            .filter(([, n]) => n)
            .map(([n, a]) => n + a)
            .join(',')}`,
      )
      .join(' ; ') +
    ` | rng ${e.rng.get?.()} vrng ${e.vrng?.get?.()} tick ${e.tick} | teams ${e.teams.map((t) => t.mons.map((n) => `${Math.round(n.hp)},${Math.round(n.x)},${Math.round(n.y)}${n.fainted ? 'x' : ''}`).join(' ')).join(' / ')}`;
function recordSnapshot(e) {
  try {
    ((e.snaps ||= new Map()).set(e.b.frame, battleSnapshot(e.b)), e.snaps.delete(e.b.frame - 1500));
  } catch {}
}
function sendDesyncSnapshot(e) {
  const t = game;
  !t?.b ||
    t.snapSent ||
    t.replay ||
    t.side < 0 ||
    ((t.snapSent = true),
    send({
      t: 'desyncSnap',
      id: t.id,
      frame: e,
      now: t.b.frame,
      snap: String(t.snaps?.get(e) ?? '').slice(0, 3e3),
      dpr: devicePixelRatio,
      w: innerWidth,
      h: innerHeight,
      hidden: document.hidden,
      resyncs: t.resyncs || 0,
    }));
}
function onDesync(e) {
  const t = game;
  if (!(!t?.b || t.ended || t.resyncing || e <= t.quietTo)) {
    if (t.resyncs >= MAX_RESYNCS) {
      t.toldOff || ((t.toldOff = true), notice("Your screen is out of step with the server. The server's battle decides the result.", 6e3));
      return;
    }
    (t.resyncs++, (t.resyncing = true));
    try {
      sessionStorage.setItem(resyncKey(t.id), String(t.resyncs));
    } catch {}
    (console.warn(
      `desync at frame ${e}: ${t.resyncs === 1 ? 'rebuilding the battle' : 'reloading the page'} (${t.resyncs}/${MAX_RESYNCS})`,
    ),
      t.resyncs === 1
        ? send({
            t: 'resync',
            id: t.id,
          })
        : location.reload());
  }
}
window.pbrGame = () => game;
function addInput(e) {
  ((game.inputs.get(e.at) || game.inputs.set(e.at, []).get(e.at)).push(e),
    e.kind === 'manual' &&
      e.quiet &&
      e.side === game.side &&
      !game.replay &&
      (game.manualWish && (game.manualWish[game.dbl ? e.slot : 0] = false),
      notice('Your connection paused, so your fighter went back to Auto. Press Manual to steer again.', 5e3)),
    e.side === game.side &&
      (!game.dbl || game.slots.includes(e.slot)) &&
      (e.kind === 'switch' && (game.wantSwitch = null),
      e.kind === 'mega' && (game.wantMega = false),
      e.kind === 'move' &&
        ((game.calledMove = null),
        (game.cancelMove = null),
        game.calledDbl && (game.calledDbl[e.slot] = null),
        game.cancelDbl && (game.cancelDbl[e.slot] = null))));
}
let noticeTimer = null;
function notice(e, t = 4e3) {
  const n = byId('notice');
  ((n.textContent = e), (n.hidden = false), clearTimeout(noticeTimer), t && (noticeTimer = setTimeout(() => (n.hidden = true), t)));
}
const appendKeyHint = (e, t) => {
    const n = el('kbd');
    ((n.dataset.act = t), e.append(n), paintKeyHint(n));
  },
  paintKeyHint = (e) => {
    const t = e.dataset.act,
      n = usingPad() ? t.replace(/^move([5-8])$/, (l, r) => `move${r - 4}`) : t,
      a = matchMedia('(hover: hover)').matches || usingPad() ? hintFor(n) : '',
      s = a && hintHtml(n);
    (s ? ((e.innerHTML = s), e.classList.add('glyph')) : ((e.textContent = a), e.classList.remove('glyph')), (e.hidden = !a));
  };
onControlsChange(() => {
  for (const e of document.querySelectorAll('kbd[data-act]')) paintKeyHint(e);
  renderKeyHints();
});
const isPlaying = () => game?.b && !game.ended && !game.lost && game.side >= 0,
  isNoQueue = () => store.get('noQueue', false);
function blockedByNoQueue(e, t, n) {
  if (!isNoQueue()) return false;
  const a = e.dbl ? t * 2 + e.side : e.side,
    s = e.b.fighters[a],
    l = e.dbl ? e.b.rk.seats?.[a] : e.b.rk.sides[e.side];
  return !s || s.hidden || s.fainted || l?.choosing
    ? false
    : !!s.action || (n && (e.E.switchReady?.(e.b, e.side, e.dbl ? t : null) ?? 1) < 1);
}
function requestSwitch(e) {
  if (!isPlaying()) return;
  const t = game,
    n = t.dbl ? t.b.rk.seats?.[t.spot * 2 + t.side] : t.b.rk.sides[t.side],
    a = t.wantSwitch != null ? t.wantSwitch : n?.wantSwitch,
    s = a === e;
  if (!s && blockedByNoQueue(t, t.spot, true)) {
    shake(byId('bench'));
    return;
  }
  ((t.wantSwitch = s ? -1 : e),
    send({
      t: 'input',
      kind: 'switch',
      to: s ? -1 : e,
      ...(t.dbl
        ? {
            slot: t.spot,
          }
        : {}),
    }),
    renderControls());
}
function requestMega() {
  const e = game;
  if (isPlaying()) {
    if (e.dbl) {
      const t = seatOf(e)?.gimmick;
      if (!t || t.done) return;
      ((e.wantMega = true),
        send({
          t: 'input',
          kind: 'mega',
          slot: e.slots[0],
        }),
        renderControls());
      return;
    }
    e.b.rk.sides[e.side].megaDone ||
      !e.b.rk.sides[e.side].gimmick ||
      ((e.wantMega = true),
      send({
        t: 'input',
        kind: 'mega',
      }),
      renderControls());
  }
}
function onPress(e, t) {
  ((e.onpointerdown = (n) => {
    n.button > 0 || e.disabled || (n.preventDefault(), t());
  }),
    (e.onclick = (n) => {
      n.detail === 0 && t();
    }));
}
function callMove(e, t) {
  if (!isPlaying()) return;
  const n = game;
  if (n.dbl) {
    const l = n.b.rk.seats?.[t * 2 + n.side],
      r = n.calledDbl?.[t] === e || (l?.wantMove?.name === e && n.cancelDbl?.[t] !== e);
    if (r && performance.now() - (n.calledAt || 0) < 400) return;
    if (r) {
      (((n.calledDbl ||= {})[t] = null),
        ((n.cancelDbl ||= {})[t] = e),
        send({
          t: 'input',
          kind: 'move',
          name: e,
          slot: t,
          cancel: true,
        }),
        renderMoves());
      return;
    }
    if (blockedByNoQueue(n, t, false)) {
      shake(byId('moves'));
      return;
    }
    ((n.calledAt = performance.now()),
      ((n.calledDbl ||= {})[t] = e),
      send({
        t: 'input',
        kind: 'move',
        name: e,
        slot: t,
        ...(n.aim[t] != null
          ? {
              target: n.aim[t],
            }
          : {}),
      }),
      renderMoves());
    return;
  }
  const a = n.b.rk.sides[n.side],
    s = n.calledMove === e || (a?.wantMove?.name === e && n.cancelMove !== e);
  if (!(s && performance.now() - (n.calledAt || 0) < 400)) {
    if (s) {
      ((n.calledMove = null),
        (n.cancelMove = e),
        send({
          t: 'input',
          kind: 'move',
          name: e,
          cancel: true,
        }),
        renderMoves());
      return;
    }
    if (blockedByNoQueue(n, 0, false)) {
      shake(byId('moves'));
      return;
    }
    ((n.calledAt = performance.now()),
      (n.calledMove = e),
      send({
        t: 'input',
        kind: 'move',
        name: e,
      }),
      renderMoves());
  }
}
const sideName = (e, t) => [...new Set(e.filter((n, a) => (n.side ?? a) === t && !n.ghost).map((n) => n.name))].join(' & '),
  seatOf = (e, t = e.slots[0]) => e.b?.rk.seats?.[t * 2 + e.side];
function runAction(e, t = false) {
  if (!isPlaying()) return;
  const n = game;
  if (/^move\d$/.test(e)) {
    const a = +e.slice(4) - 1;
    if (n.dbl) {
      const s = t ? n.spot : n.slots[a >> 2];
      if (s == null || (t && a > 3)) return;
      const l = n.E.moveStatusDbl(n.b, n.side, s).moves[a % 4];
      l && l.charge >= 1 && callMove(l.name, s);
    } else if (a < 4) {
      const s = n.E.moveStatus(n.b, n.side)[a];
      s && s.charge >= 1 && callMove(s.name);
    }
  } else if (/^switch\d$/.test(e)) {
    const a = +e.slice(6) - 1;
    a < n.mine.mons.length && requestSwitch(a);
  } else if (e === 'benchPrev' || e === 'benchNext') {
    const a = [...byId('bench').children],
      s = a.length,
      l = e === 'benchNext' ? 1 : -1;
    for (let r = 1, d = n.benchCursor ?? (l > 0 ? -1 : s); r <= s; r++) {
      const c = (((d + l * r) % s) + s) % s;
      if (!a[c].disabled) {
        n.benchCursor = c;
        break;
      }
    }
    renderControls();
  } else
    e === 'benchGo'
      ? n.benchCursor != null &&
        !byId('bench').children[n.benchCursor]?.disabled &&
        (requestSwitch(n.benchCursor), (n.benchCursor = null), renderControls())
      : e === 'mega'
        ? requestMega()
        : e === 'spot'
          ? n.dbl && n.slots.length > 1 && ((n.spot = n.slots.find((a) => a !== n.spot)), renderControls())
          : e === 'manual'
            ? toggleManual()
            : e === 'aim' && n.dbl
              ? cycleAim(n.slots.includes(n.spot) ? n.spot : n.slots[0])
              : e === 'dodge'
                ? dodge()
                : e === 'guard' && guard();
}
(addEventListener('keydown', (e) => {
  if (!isPlaying() || e.metaKey || e.ctrlKey || e.target.closest?.('input, select, textarea')) return;
  const t = actionOfKey((e.key || '').toLowerCase());
  if (t) {
    if ((usedKeyboard(), STEER.includes(t))) {
      isManual() && (e.preventDefault(), heldSteerKeys.add(t), steerFromKeys());
      return;
    }
    (((t === 'dodge' && isManual()) || t === 'guard') && e.preventDefault(), !e.repeat && runAction(t));
  }
}),
  startPad({
    press: (e) => runAction(e, true),
    steer: (e, t) => {
      isPlaying() && isManual() && ((game.moveTo = null), steer(e * 99, t * 99));
    },
  }));
const heldSteerKeys = new Set(),
  ownSideState = () => {
    const e = game;
    return e?.b ? (e.dbl ? e.b.rk.seats[e.spot * 2 + e.side] : e.b.rk.sides[e.side]) : null;
  },
  isManual = () => {
    const e = game;
    return !!(e?.b && (e.manualWish?.[e.dbl ? e.spot : 0] ?? ownSideState()?.manual));
  };
function toggleManual() {
  const e = game;
  if (!isPlaying()) return;
  const t = !isManual(),
    n = e.dbl ? e.spot : 0;
  (((e.manualWish ||= {})[n] = t),
    (e.lastDir = 0),
    heldSteerKeys.clear(),
    e.local?.adv && store.set('advManual', t),
    send({
      t: 'input',
      kind: 'manual',
      on: t,
      ...(e.dbl
        ? {
            slot: e.spot,
          }
        : {}),
    }),
    renderControls(),
    t &&
      !store.get('manualTold', false) &&
      (store.set('manualTold', true),
      notice(
        usingPad()
          ? 'Manual: move with the left stick. Your fighter only attacks when you press a move.'
          : matchMedia('(pointer: coarse)').matches
            ? 'Manual: drag on the arena to move. Your fighter only attacks when you press a move.'
            : `Manual: move with ${keysText(STEER).join(' ')}. Your fighter only attacks when you press a move.`,
        5e3,
      )));
}
byId('manualBtn').onclick = toggleManual;
function guard() {
  const e = game;
  isPlaying() &&
    (send({
      t: 'input',
      kind: 'guard',
      ...(e.dbl
        ? {
            slot: e.spot,
          }
        : {}),
    }),
    shake(byId('guardBtn')));
}
(byId('guardBtn').addEventListener('pointerdown', (e) => {
  (e.preventDefault(), guard());
}),
  (byId('guardBtn').onclick = (e) => {
    e.detail === 0 && guard();
  }));
function dodge() {
  const e = game;
  !isPlaying() ||
    !isManual() ||
    (send({
      t: 'input',
      kind: 'dodge',
      ...(e.dbl
        ? {
            slot: e.spot,
          }
        : {}),
    }),
    shake(byId('dodgeBtn')));
}
(byId('dodgeBtn').addEventListener('pointerdown', (e) => {
  (e.preventDefault(), dodge());
}),
  (byId('dodgeBtn').onclick = (e) => {
    e.detail === 0 && dodge();
  }));
function sendSteer(e) {
  const t = game;
  (!e && t && (t.held = null),
    !(!isPlaying() || !isManual() || t.lastDir === e) &&
      ((t.lastDir = e),
      send({
        t: 'input',
        kind: 'steer',
        dir: e,
        ...(t.dbl
          ? {
              slot: t.spot,
            }
          : {}),
      })));
}
const steerDirOf = (e, t) => (Math.hypot(e, t) < 14 ? 0 : 1 + ((Math.round(Math.atan2(t, e) / (Math.PI / 4)) + 8) % 8)),
  viewSteerDir = (e, t) => {
    const n = game?.render,
      a = -(game?.turned || 0);
    if (n?.steerDir) {
      const s = n.steerDir(e, t);
      return steerDirOf(s.x, s.y);
    }
    return a ? steerDirOf(e * Math.cos(a) - t * Math.sin(a), e * Math.sin(a) + t * Math.cos(a)) : steerDirOf(e, t);
  };
function steer(e, t) {
  const n = game,
    a = viewSteerDir(e, t);
  (n &&
    (n.held =
      a && n.render?.steerDir
        ? {
            dx: e,
            dy: t,
          }
        : null),
    sendSteer(a));
}
function tapToMove(e, t) {
  const n = game;
  if (!isPlaying() || !isManual() || n.turned) return;
  const a = byId('c').getBoundingClientRect(),
    s = {
      W: 1920,
      H: 1080,
    },
    l = ((e - a.left) * s.W) / a.width,
    r = ((t - a.top) * s.H) / a.height;
  ((n.moveTo = n.render?.courtAt ? n.render.courtAt(l, r) : n.E.courtAt(n.b, l, r)), n.moveTo && showTapMark(e, t));
}
function steerTick() {
  const e = game,
    t = e?.moveTo;
  if (!t) {
    e?.held && isPlaying() && isManual() && sendSteer(viewSteerDir(e.held.dx, e.held.dy));
    return;
  }
  const n = e.dbl ? e.b.fighters[e.spot * 2 + e.side] : e.b.fighters[e.side];
  if (!isPlaying() || !isManual() || !n || n.hidden || n.fainted) {
    e.moveTo = null;
    return;
  }
  const a = t.x - n.x,
    s = t.y - n.y;
  if (Math.hypot(a, s) < 24) {
    ((e.moveTo = null), sendSteer(0));
    return;
  }
  sendSteer(steerDirOf(a * 99, s * 99));
}
function showTapMark(e, t) {
  const n = byId('stage').getBoundingClientRect(),
    a = el('i', 'tapmark');
  ((a.style.left = `${e - n.left}px`), (a.style.top = `${t - n.top}px`), byId('stage').append(a), setTimeout(() => a.remove(), 600));
}
function steerFromKeys() {
  game && (game.moveTo = null);
  const e = (heldSteerKeys.has('right') ? 1 : 0) - (heldSteerKeys.has('left') ? 1 : 0),
    t = (heldSteerKeys.has('down') ? 1 : 0) - (heldSteerKeys.has('up') ? 1 : 0);
  steer(e * 99, t * 99);
}
(addEventListener('keyup', (e) => {
  const t = actionOfKey((e.key || '').toLowerCase());
  t && heldSteerKeys.delete(t) && steerFromKeys();
}),
  addEventListener('blur', () => {
    heldSteerKeys.size && (heldSteerKeys.clear(), sendSteer(0));
  }));
{
  const e = byId('stage'),
    t = byId('stick');
  let n = null,
    a = null,
    s = 0;
  (e.addEventListener('pointerdown', (r) => {
    if (!isManual() || r.target.closest('button')) return;
    ((a = r.pointerId), e.setPointerCapture(a));
    const d = e.getBoundingClientRect();
    ((n = {
      x: r.clientX,
      y: r.clientY,
    }),
      (s = performance.now()),
      (game.moveTo = null),
      (t.style.left = `${r.clientX - d.left}px`),
      (t.style.top = `${r.clientY - d.top}px`),
      (t.hidden = false),
      (t.firstChild.style.transform = ''),
      r.preventDefault());
  }),
    e.addEventListener('pointermove', (r) => {
      if (r.pointerId !== a || !n) return;
      const d = r.clientX - n.x,
        c = r.clientY - n.y,
        p = Math.min(1, Math.hypot(d, c) / 40),
        u = Math.atan2(c, d);
      ((t.firstChild.style.transform = `translate(${Math.cos(u) * p * 22}px, ${Math.sin(u) * p * 22}px)`), steer(d, c));
    }));
  const l = (r) => {
    if (r.pointerId !== a) return;
    const d = r.type === 'pointerup' && performance.now() - s < 300 && Math.hypot(r.clientX - n.x, r.clientY - n.y) < 12;
    ((a = null), (n = null), (t.hidden = true), sendSteer(0), d && tapToMove(r.clientX, r.clientY));
  };
  (e.addEventListener('pointerup', l), e.addEventListener('pointercancel', l));
}
{
  const e = byId('pad'),
    t = e.firstChild;
  let n = null;
  const a = (l) => {
    const r = e.getBoundingClientRect(),
      d = l.clientX - (r.left + r.width / 2),
      c = l.clientY - (r.top + r.height / 2),
      p = Math.min(1, Math.hypot(d, c) / (r.width / 2)),
      u = Math.atan2(c, d);
    ((t.style.transform = `translate(${Math.cos(u) * p * r.width * 0.3}px, ${Math.sin(u) * p * r.width * 0.3}px)`), steer(d, c));
  };
  (e.addEventListener('pointerdown', (l) => {
    isManual() && ((game.moveTo = null), (n = l.pointerId), e.setPointerCapture(n), a(l), l.preventDefault());
  }),
    e.addEventListener('pointermove', (l) => {
      l.pointerId === n && a(l);
    }));
  const s = (l) => {
    l.pointerId === n && ((n = null), (t.style.transform = ''), sendSteer(0));
  };
  (e.addEventListener('pointerup', s), e.addEventListener('pointercancel', s));
}
const phoneLandscape = matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 500px)'),
  phoneUpright = matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 700px)');
function renderManualControls() {
  const e = game,
    t = isManual(),
    n = byId('manualBtn'),
    a = e.dbl && e.slots.length > 1 ? (e.spot === 0 ? 'left' : 'right') : '',
    s = `${t}|${a}`;
  (n.dataset.k !== s &&
    ((n.dataset.k = s),
    n.replaceChildren(el('span', 'swa', 'Auto'), el('span', 'swm', 'Manual'), ...(a ? [el('small', 'swspot', a)] : [])),
    n.setAttribute('aria-label', `${t ? 'Manual' : 'Auto'}${a ? ` (${a})` : ''}`)),
    n.setAttribute('aria-pressed', String(t)),
    n.classList.toggle('on', t));
  const l = byId('dodgeBtn'),
    r = t ? e.E.dodgeReadyIn(e.b, e.side, e.dbl ? e.spot : 0) : 0;
  ((l.hidden = !t), l.classList.toggle('cooling', r > 0), l.style.setProperty('--cd', `${Math.min(1, r / 90) * 100}%`));
  {
    const h = byId('guardBtn'),
      m = Math.min(e.E.guardReadyIn?.(e.b, e.side, e.dbl ? e.spot : 0) ?? 0, 180);
    ((h.hidden = !(e.side >= 0 && !e.replay)), h.classList.toggle('cooling', m > 0), h.style.setProperty('--cd', `${(m / 180) * 100}%`));
  }
  const d = e.side >= 0 && !e.replay,
    c = t && d && (phoneLandscape.matches || (phoneUpright.matches && innerHeight > 640 && !e.ffa)),
    p = byId('pad');
  (byId('stage').classList.toggle('steering', t),
    (p.hidden = !c),
    document.body.classList.toggle('thumbs', t && phoneLandscape.matches),
    document.body.classList.toggle('manualon', t && d),
    document.body.classList.toggle('padon', c));
  const u = ownSideState();
  e.manualWish && u && e.manualWish[e.dbl ? e.spot : 0] === !!u.manual && delete e.manualWish[e.dbl ? e.spot : 0];
}
const statusOf = (e) => (!e || e.fainted || !e.status ? '' : e.toxic ? 'tox' : e.status);
function benchStatus(e, t) {
  const n = e.querySelector('.bst'),
    a = statusOf(t);
  if (!n || n.dataset.st === a) return;
  ((n.dataset.st = a), (n.textContent = a.toUpperCase()), (n.className = 'bst' + (a ? ' st-' + a : '')), (n.hidden = !a));
  const s = e.dataset.nm || '';
  e.setAttribute('aria-label', a ? `Switch to ${s} (${STATUS_NAMES[a] || a})` : `Switch to ${s}`);
}
const STATUS_NAMES = {
  brn: 'burned',
  par: 'paralysed',
  slp: 'asleep',
  psn: 'poisoned',
  tox: 'badly poisoned',
  frz: 'frozen',
};
function buildBench() {
  const e = game,
    t = e.mine;
  (byId('bench').style.setProperty('--bench-cols', String(Math.min(t.mons.length, innerWidth <= 700 && !e.tall ? 3 : 6))),
    byId('bench').replaceChildren(
      ...t.mons.map((n, a) => {
        const s = el('button', 'mon'),
          l = el('div', 'hp');
        l.append(el('i'));
        const r = el('em', 'bst');
        return (
          (r.hidden = true),
          (r.dataset.st = ''),
          s.append(monImage(n, !!t.shiny?.[a], t.skin?.[a]), el('span', '', displayName(n)), l, r),
          (s.dataset.nm = displayName(n)),
          t.items?.[a] && s.append(heldItemIcon(t.items[a])),
          s.setAttribute('aria-label', `Switch to ${displayName(n)}`),
          appendKeyHint(s, `switch${a + 1}`),
          onPress(s, () => requestSwitch(a)),
          s
        );
      }),
    ),
    (byId('megaBtn').hidden = t.gimmick?.kind !== 'mega'),
    onPress(byId('megaBtn'), requestMega));
}
const EFFECTIVENESS = [
    [0, 'No effect'],
    [0.5, 'Not very effective'],
    [1, 'Effective'],
    [99, 'Super effective'],
  ],
  shortEffectiveness = (e) =>
    e === 'Not very effective' && document.body.classList.contains('sideplay') && phoneLandscape.matches ? 'Not very eff.' : e;
function moveButton(e) {
  const t = el('button', 'move' + (LIGHT_TYPES.has(e.type) ? ' light' : ''));
  return (
    t.style.setProperty('--tc', TYPE_COLORS[e.type] || '#888'),
    t.append(el('i', 'cd'), el('span', 'ty', e.type.slice(0, 3)), el('span', 'tx'), el('span', 'pw', e.power ? String(e.power) : '—')),
    t.querySelector('.tx').append(noTranslateEl('span', 'nm', e.name), el('span', 'meta')),
    t.setAttribute('aria-label', `Use ${e.name}`),
    t
  );
}
function setMoveMeta(e, t) {
  const n = t.eff == null ? null : EFFECTIVENESS.find(([a]) => t.eff <= a)[1];
  ((e.querySelector('.meta').textContent =
    t.held === 'gmax'
      ? 'G-Max is over'
      : t.held === 'taunt'
        ? 'Taunted · no status moves'
        : t.held === 'prankster'
          ? 'Prankster · fails on a Dark foe'
          : t.held === 'torment'
            ? 'Tormented · not twice in a row'
            : t.held === 'encore'
              ? `Encore \xB7 only ${t.encore}`
              : t.held === 'choice'
                ? 'Choice item · locked out, switch to reset'
                : t.held === 'vest'
                  ? 'Assault Vest · no status moves'
                  : t.locked
                    ? t.heal || t.battleCap
                      ? 'Used up for this battle'
                      : 'Used up · switch out to reset'
                    : (t.left != null ? `${t.left} use${t.left === 1 ? '' : 's'} left \xB7 ` : '') +
                      (shortEffectiveness(n) || (t.cat === 'status' ? 'Status' : t.type))),
    (e.dataset.eff = t.eff == null ? '' : t.eff > 1 ? 'super' : t.eff === 0 ? 'none' : t.eff < 1 ? 'weak' : ''));
}
function renderMoves() {
  if (game.dbl) return renderDoubleMoves();
  const e = game,
    t = e.E.moveStatus(e.b, e.side),
    n = byId('moves'),
    a = t.map((s) => s.name).join('|') || 'none';
  if (n.dataset.key !== a) {
    if (((n.dataset.key = a), !t.length)) {
      n.replaceChildren(
        ...Array.from(
          {
            length: 4,
          },
          () => {
            const s = el('button', 'move placeholder', '—');
            return ((s.disabled = true), s);
          },
        ),
      );
      return;
    }
    n.replaceChildren(
      ...t.map((s, l) => {
        const r = moveButton(s);
        return (appendKeyHint(r, `move${l + 1}`), onPress(r, () => callMove(s.name)), r);
      }),
    );
  }
  t.length &&
    [...n.children].forEach((s, l) => {
      const r = t[l],
        d = r.charge >= 1;
      ((s.querySelector('.cd').style.width = d ? '0%' : `${(1 - r.charge) * 100}%`),
        s.classList.toggle('ready', d),
        s.classList.toggle('near', r.inRange),
        s.classList.toggle('called', (r.called && e.cancelMove !== r.name) || e.calledMove === r.name),
        (s.disabled = !d && !r.called),
        setMoveMeta(s, r));
    });
}
const minutesText = (e) => `${Math.floor(e / 60)}:${String(e % 60).padStart(2, '0')}`;
function benchWait(e) {
  const t = byId('bench');
  (t.style.setProperty('--wait', String(1 - e)), t.classList.toggle('waiting', e < 1));
}
function renderSeriesClock(e) {
  const t = e.b,
    n = e.E.timeLeft(t),
    a = byId('clock'),
    s = e.E.suddenDeath(t);
  ((a.hidden = t.phase !== 'fight' || t.over),
    setClock(a, s > 1 ? `Sudden death \xB7 hits \xD7${s.toFixed(1)} \xB7 ${minutesText(n)}` : `${minutesText(n)} left`),
    a.classList.toggle('sd', s > 1),
    a.classList.toggle('warn', n <= 30));
}
function renderControls() {
  const e = game;
  if (!e?.b) return;
  if (e.side < 0) {
    e.series && !e.replay && renderSeriesClock(e);
    return;
  }
  if ((renderManualControls(), e.dbl)) return renderDoubleControls();
  renderMoves();
  const t = e.b,
    n = t.teams[e.side],
    a = t.rk.sides[e.side],
    s = t.fighters[e.side],
    l = e.wantSwitch ?? a.wantSwitch;
  (byId('bench').classList.toggle('choosing', !!a.choosing),
    benchWait(e.E.switchReady?.(t, e.side) ?? 1),
    [...byId('bench').children].forEach((m, f) => {
      const y = n.mons[f],
        k = y === s && !y.hidden && !y.fainted;
      (m.classList.toggle('out', k),
        m.classList.toggle('want', l === f),
        m.classList.toggle('cursor', e.benchCursor === f),
        (m.disabled = y.fainted || k),
        benchStatus(m, y),
        m.querySelector('.helditem')?.classList.toggle('gone', !!y.rkItemGone));
      const g = Math.max(0, y.hp / y.maxHp),
        $ = m.querySelector('.hp i');
      (($.style.width = `${g * 100}%`), ($.style.background = g < 0.25 ? 'var(--bad)' : g < 0.5 ? 'var(--accent)' : 'var(--good)'));
    }));
  const r = byId('megaBtn');
  if (a.gimmick) {
    const m = n.mons[a.gimmick.mon],
      f = capitalizeWords(m.name.replace(/^(MEGA|G-MAX) /, '')),
      y = a.megaDone ? 'done' : m.fainted ? 'gone' : 'ready',
      k = !!m.spec?.bond || /^ASH-/.test(m.name);
    (r.replaceChildren(
      isGmaxMon(m)
        ? gmaxStatusText(m, y, f)
        : y === 'done'
          ? k
            ? 'Battle Bond ✓'
            : 'Mega Evolved ✓'
          : y === 'gone'
            ? `${k ? 'Battle Bond' : 'Mega'}: ${f} fainted`
            : k
              ? `Battle Bond: ${f}`
              : `Mega Evolve ${f}`,
    ),
      y === 'ready' && appendKeyHint(r, 'mega'),
      (r.disabled = y !== 'ready'),
      r.classList.toggle('done', y !== 'ready'),
      r.classList.toggle('waiting', y === 'ready' && m !== s),
      r.classList.toggle('want', y === 'ready' && (e.wantMega || a.wantMega)));
  }
  byId('surrenderBtn').hidden = t.phase !== 'fight' || t.over || !!e.ended || !!e.local?.adv || !!e.local?.dojo;
  let d = '';
  const c = byId('choose');
  (a.choosing
    ? ((c.hidden = false),
      (c.innerHTML = ''),
      c.append('Choose your next fighter', el('small', '', `tap one below \xB7 auto-pick in ${Math.ceil((a.chooseLeft || 0) / 60)} s`)))
    : (c.hidden = true),
    a.choosing
      ? (d = '')
      : a.gimmick &&
        !a.megaDone &&
        !n.mons[a.gimmick.mon].fainted &&
        n.mons[a.gimmick.mon] !== s &&
        (e.wantMega || a.wantMega) &&
        (d = `Mega Evolution is queued: it happens as soon as ${capitalizeWords(n.mons[a.gimmick.mon].name)} is out.`),
    !e.ended && byId('note').textContent !== d && !byId('note').textContent.startsWith('Connection') && (byId('note').textContent = d));
  const p = e.E.timeLeft(t),
    u = byId('clock'),
    h = e.E.suddenDeath(t);
  if (
    ((u.hidden = t.phase !== 'fight' || t.over),
    setClock(u, h > 1 ? `Sudden death \xB7 hits \xD7${h.toFixed(1)} \xB7 ${minutesText(p)}` : `${minutesText(p)} left`),
    u.classList.toggle('sd', h > 1),
    u.classList.toggle('warn', p <= 30),
    h > 1 &&
      !e.sdShown &&
      t.phase === 'fight' &&
      !t.over &&
      ((e.sdShown = true), notice('Sudden death! Every hit grows stronger until the clock runs out.', 3500)),
    renderFieldEffects(e, t),
    innerWidth <= 700)
  ) {
    const m = (f) => {
      const y = t.fighters[f],
        k = el('div', 'side' + (f === e.side ? ' you' : '')),
        g = el('div', 'who');
      (g.append(el('span', 'tn', e.teams[f]?.name || '')), appendLeagueTags(g, [e.teams[f]], true));
      const $ = el('span', 'balls');
      for (const B of t.teams[f]?.mons || []) $.append(el('i', B.fainted ? 'out' : statusOf(B) ? 'st-' + statusOf(B) : ''));
      if ((g.append($), k.append(g), !y || y.hidden)) return (k.append(el('div', 'nm', f === e.side ? 'You' : e.teams[f].name)), k);
      const A = el('div', 'hp'),
        w = el('i'),
        x = Math.max(0, y.hp / y.maxHp);
      ((w.style.width = `${x * 100}%`),
        (w.style.background = x < 0.25 ? 'var(--bad)' : x < 0.5 ? 'var(--accent)' : 'var(--good)'),
        A.append(w));
      const E = el('div', 'nm');
      E.append(el('span', '', capitalizeWords(y.name)), el('span', 'muted', `${Math.max(0, Math.ceil(y.hp))} HP`));
      const I = el('div', 'tags');
      ((y.types || []).forEach((B) => I.append(typeChip(B))),
        y.status && I.append(el('span', 'stchip st-' + y.status, y.status.toUpperCase())));
      for (const [B, O] of Object.entries(y.stages || {}))
        O && I.append(el('span', 'stchip ' + (O > 0 ? 'up' : 'down'), `${B.toUpperCase()}${O > 0 ? '+' : ''}${O}`));
      return (k.append(E, I, A), k);
    };
    byId('mini').replaceChildren(m(0), m(1));
  }
}
const spotName = (e) => (e === 0 ? 'left' : 'right'),
  SEAT_COLORS = ['#ff5a5a', '#4aa0ff', '#4cd97b', '#ffd84a'];
function cycleAim(e) {
  const t = game,
    n = t.E.moveStatusDbl(t.b, t.side, e);
  if (n.moves.length === 0) return;
  const a = t.aim[e];
  if (t.ffa) {
    const s = n.foes.filter(Boolean).map((r) => r.fi),
      l = s.indexOf(a);
    t.aim[e] = a == null ? (s[0] ?? null) : l >= 0 && l < s.length - 1 ? s[l + 1] : null;
  } else t.aim[e] = a == null ? 0 : a === 0 ? 1 : null;
  renderDoubleMoves();
}
function renderDoubleMoves() {
  const e = game,
    t = byId('moves'),
    n = e.slots.map((s) => ({
      slot: s,
      st: e.E.moveStatusDbl(e.b, e.side, s),
    })),
    a = n.map((s) => `${s.slot}:${s.st.moves.map((l) => l.name).join('|')}`).join('/');
  (t.classList.add('dbl'),
    t.dataset.key !== a &&
      ((t.dataset.key = a),
      t.replaceChildren(
        ...n.map(({ slot: s, st: l }, r) => {
          const d = el('div', 'spotrow'),
            c = el('div', 'spothead'),
            p = el('button', 'spotname'),
            u = el('button', 'aim small');
          ((p.onclick = () => {
            ((e.spot = s), renderControls());
          }),
            (p.title = 'Switch into this spot'),
            onPress(u, () => cycleAim(s)),
            c.append(p, u));
          const h = el('div', 'moves');
          return (
            h.append(
              ...(l.moves.length
                ? l.moves
                : Array.from(
                    {
                      length: 4,
                    },
                    () => null,
                  )
              ).map((m, f) => {
                if (!m) {
                  const k = el('button', 'move placeholder', '—');
                  return ((k.disabled = true), k);
                }
                const y = moveButton(m);
                return (appendKeyHint(y, `move${r * 4 + f + 1}`), onPress(y, () => callMove(m.name, s)), y);
              }),
            ),
            d.append(c, h),
            d
          );
        }),
      )),
    n.forEach(({ slot: s, st: l }, r) => {
      const d = t.children[r];
      if (!d) return;
      const c = e.b.fighters[s * 2 + e.side],
        p = c && !c.hidden && !c.fainted;
      (d.classList.toggle('picked', e.slots.length > 1 && e.spot === s),
        (d.querySelector('.spotname').textContent =
          `${e.slots.length > 1 ? (s === 0 ? '◀ ' : '▶ ') : ''}${p ? capitalizeWords(c.rkNick || c.name) : '—'}`),
        e.ffa && e.aim[s] != null && !l.foes[e.aim[s]] && (e.aim[s] = null));
      const u = d.querySelector('.aim'),
        h = e.aim[s],
        m = h != null ? l.foes[h] : l.foes[l.target] || l.foes.find(Boolean),
        f = l.moves.length
          ? h == null
            ? `auto${m ? ` (${capitalizeWords(m.name)})` : ''}`
            : m
              ? capitalizeWords(m.name)
              : 'the other foe'
          : 'auto';
      (u.dataset.t !== f && ((u.dataset.t = f), u.replaceChildren(el('span', 'aimlbl', 'Aim: '), f)),
        u.classList.toggle('set', h != null),
        (u.disabled = !l.moves.length));
      const y = m ? (m.fi ?? m.slot * 2 + (1 - e.side)) : null;
      ((u.style.boxShadow = y != null ? `inset 4px 0 0 ${SEAT_COLORS[y]}` : ''),
        [...d.querySelector('.moves').children].forEach((k, g) => {
          const $ = l.moves[g];
          if (!$) return;
          const A = $.charge >= 1;
          ((k.querySelector('.cd').style.width = A ? '0%' : `${(1 - $.charge) * 100}%`),
            k.classList.toggle('ready', A),
            k.classList.toggle('near', $.inRange),
            k.classList.toggle('called', ($.called && e.cancelDbl?.[s] !== $.name) || e.calledDbl?.[s] === $.name),
            (k.disabled = !A && !$.called),
            setMoveMeta(k, $));
        }));
    }));
}
function renderDoubleControls() {
  const e = game,
    t = e.b,
    n = e.slots.map((f) => t.rk.seats[f * 2 + e.side]),
    a = n[0].list,
    s = n.find((f) => f.choosing);
  (s ? (e.spot = s.slot) : e.slots.includes(e.spot) || (e.spot = e.slots[0]), renderDoubleMoves());
  const l = e.slots.map((f) => t.fighters[f * 2 + e.side]);
  (byId('bench').classList.toggle('choosing', !!s),
    benchWait(e.E.switchReady?.(t, e.side, e.spot) ?? 1),
    [...byId('bench').children].forEach((f, y) => {
      const k = a[y],
        g = l.indexOf(k),
        $ = g >= 0 && !k.hidden && !k.fainted;
      (f.classList.toggle('out', $),
        f.classList.toggle('cursor', e.benchCursor === y),
        f.classList.toggle('want', n.some((x) => x.slot === e.spot && x.wantSwitch === y) || e.wantSwitch === y),
        (f.disabled = k.fainted || $ || t.rk.sending.has(k)),
        (f.dataset.spot = $ && e.slots.length > 1 ? (e.slots[g] === 0 ? '◀' : '▶') : ''),
        benchStatus(f, k),
        f.querySelector('.helditem')?.classList.toggle('gone', !!k.rkItemGone));
      const A = Math.max(0, k.hp / k.maxHp),
        w = f.querySelector('.hp i');
      ((w.style.width = `${A * 100}%`), (w.style.background = A < 0.25 ? 'var(--bad)' : A < 0.5 ? 'var(--accent)' : 'var(--good)'));
    }));
  const r = byId('megaBtn'),
    d = n[0].gimmick;
  if (d) {
    const f = d.mon,
      y = capitalizeWords(f.name.replace(/^(MEGA|G-MAX) /, '')),
      k = d.done ? 'done' : f.fainted ? 'gone' : 'ready',
      g = !!f.spec?.bond || /^ASH-/.test(f.name);
    (r.replaceChildren(
      isGmaxMon(f)
        ? gmaxStatusText(f, k, y)
        : k === 'done'
          ? g
            ? 'Battle Bond ✓'
            : 'Mega Evolved ✓'
          : k === 'gone'
            ? `${g ? 'Battle Bond' : 'Mega'}: ${y} fainted`
            : g
              ? `Battle Bond: ${y}`
              : `Mega Evolve ${y}`,
    ),
      k === 'ready' && appendKeyHint(r, 'mega'),
      (r.disabled = k !== 'ready'),
      r.classList.toggle('done', k !== 'ready'),
      r.classList.toggle('waiting', k === 'ready' && !l.includes(f)),
      r.classList.toggle('want', k === 'ready' && (e.wantMega || d.want)));
  }
  const c = byId('choose');
  s
    ? ((c.hidden = false),
      (c.innerHTML = ''),
      c.append(
        e.ffa ? 'Choose who goes in' : `Choose who goes in on the ${spotName(s.slot)}`,
        el('small', '', `tap one below \xB7 auto-pick in ${Math.ceil((s.chooseLeft || 0) / 60)} s`),
      ))
    : (c.hidden = true);
  const p =
    s || e.tall
      ? ''
      : e.slots.length > 1
        ? `Tap a fighter below to send it to the ${spotName(e.spot)} spot (tap a name above to pick the spot).`
        : '';
  (!e.ended && byId('note').textContent !== p && !byId('note').textContent.startsWith('Connection') && (byId('note').textContent = p),
    (byId('surrenderBtn').hidden =
      t.phase !== 'fight' || t.over || !!e.ended || e.format === 'tag' || e.format === 'ffa' || !!e.local?.adv || !!e.local?.dojo));
  const u = e.E.timeLeft(t),
    h = byId('clock'),
    m = e.E.suddenDeath(t);
  if (
    ((h.hidden = t.phase !== 'fight' || t.over),
    setClock(h, m > 1 ? `Sudden death \xB7 hits \xD7${m.toFixed(1)} \xB7 ${minutesText(u)}` : `${minutesText(u)} left`),
    h.classList.toggle('sd', m > 1),
    h.classList.toggle('warn', u <= 30),
    m > 1 &&
      !e.sdShown &&
      t.phase === 'fight' &&
      !t.over &&
      ((e.sdShown = true), notice('Sudden death! Every hit grows stronger until the clock runs out.', 3500)),
    renderFieldEffects(e, t),
    innerWidth <= 700)
  ) {
    const f = (y) => {
      const k = el('div', 'side' + (y === e.side ? ' you' : ''));
      for (const g of [0, 1]) {
        const $ = t.fighters[g * 2 + y];
        if (!$ || $.hidden || $.fainted) continue;
        const A = el('div', 'hp'),
          w = el('i'),
          x = Math.max(0, $.hp / $.maxHp);
        ((w.style.width = `${x * 100}%`),
          (w.style.background = x < 0.25 ? 'var(--bad)' : x < 0.5 ? 'var(--accent)' : 'var(--good)'),
          A.append(w));
        const E = el('div', 'nm');
        (E.append(el('span', '', capitalizeWords($.name)), el('span', 'muted', `${Math.max(0, Math.ceil($.hp))} HP`)), k.append(E, A));
      }
      return k;
    };
    byId('mini').replaceChildren(f(0), f(1));
  }
}
const VICTORY_HOP_FRAMES = 150,
  END_CARD_FRAME = 70,
  FRAME_BUFFER = 4;
let lastFrameAt = 0,
  pendingFrameMs = 0,
  controlsDrawnAt = 0;
function gameLoop(e) {
  requestAnimationFrame(gameLoop);
  const t = game;
  if (!t?.b || t.lost) {
    lastFrameAt = e;
    return;
  }
  (t.net && !document.hidden && e - lastFrameAt > 100 && (t.net.slow++, (t.net.worst = Math.max(t.net.worst, e - lastFrameAt))),
    !liteMode && !t.replay && !document.hidden && t.begun && e - lastFrameAt > 100 && noteSlowFrame(t, e),
    t.local &&
      ((t.lastTick = e),
      (t.upTo = t.startAt != null && e >= t.startAt && !t.ended && !t.advPause && !t.userPause ? t.b.frame + FRAME_BUFFER + 2 : t.b.frame),
      t.b.done && !t.ended && endLocalBattle(t)));
  const n = t.upTo - t.b.frame,
    a = n > 12,
    s = t.replay ? 1 : n < FRAME_BUFFER ? 0.85 : n > FRAME_BUFFER + 5 ? 1.15 : 1;
  ((pendingFrameMs += Math.min(250, e - lastFrameAt) * s), (lastFrameAt = e));
  let l = Math.floor(pendingFrameMs / (1e3 / 60));
  if (((pendingFrameMs -= l * (1e3 / 60)), t.replay)) {
    stepReplay(t, l, e);
    return;
  }
  if (
    (n > 240 ? (l = n - 30) : a && (l += Math.ceil((n - 12) / 4)),
    n < 60 && !byId('reconnect').hidden && (byId('reconnect').hidden = true),
    t.ffa && t.side >= 0 && !t.replay && !t.ended && !t.ffaOut && t.b.royale?.out?.includes(t.seat))
  ) {
    t.ffaOut = true;
    const r = byId('watchLeave');
    ((r.textContent = '✕ Leave'),
      (r.title = 'Your last fighter is down: leave now and keep your place'),
      (r.hidden = false),
      notice('Your last fighter is down. Watch to the end, or Leave: you keep your place.', 5e3));
  }
  (steerTick(),
    !t.local &&
      !t.replay &&
      t.side >= 0 &&
      !t.ended &&
      isManual() &&
      e - (t.aliveAt || 0) > 1e3 &&
      ((t.aliveAt = e),
      send({
        t: 'alive',
      })));
  for (let r = 0; r < l && t.b.frame < t.upTo && !t.b.done; r++) {
    const d = t.b.frame;
    (t.E.stepRanked(t.b, t.local?.dojo ? dojo.step(t, t.inputs.get(d) || []) : t.inputs.get(d) || []),
      t.inputs.delete(d),
      t.b.frame % 300 === 0 &&
        !t.local &&
        (send({
          t: 'hash',
          frame: t.b.frame,
          h: t.E.stateHash(t.b),
          v: viewModeLabel(t),
        }),
        recordSnapshot(t)));
  }
  if (t.b.done && t.ended && !t.local?.dojo)
    for (let r = 0; r < Math.min(l, 3) && t.post < VICTORY_HOP_FRAMES + 600; r++) {
      try {
        t.b.step();
      } catch (c) {
        t.post < END_CARD_FRAME && ((t.post = END_CARD_FRAME - 1), reportError(`after the result: ${c.message}`));
      }
      t.post++;
      const d = t.b.winner;
      (d &&
        !d.fainted &&
        t.post % 46 === 1 &&
        t.post < VICTORY_HOP_FRAMES &&
        (d.face(Math.PI / 2), d.play(d.sp?.anims?.Hop ? 'Hop' : 'Attack'), t.b.sfx('land', 0.45, d.x)),
        t.post === END_CARD_FRAME && showEndCard());
    }
  (t.audio?.update(a),
    (!liteMode || (oddFrame ^= 1)) && t.render(),
    e - controlsDrawnAt > (liteMode ? 150 : 66) && (renderControls(), (controlsDrawnAt = e)));
}
const WEATHER_LABELS = {
    rain: ['🌧️', 'Rain'],
    sun: ['☀️', 'Sun'],
    sand: ['🌪️', 'Sandstorm'],
    hail: ['🌨️', 'Hail'],
  },
  TERRAIN_LABELS = {
    electric: ['⚡', 'Electric Terrain'],
    grassy: ['🌿', 'Grassy Terrain'],
    psychic: ['🔮', 'Psychic Terrain'],
    misty: ['🌸', 'Misty Terrain'],
  };
function renderFieldEffects(e, t) {
  const n = byId('fieldFx'),
    a = [],
    s = (r) => Math.ceil((r - t.tick) / 60);
  if (t.phase === 'fight' && !t.over) {
    const r = t.rk?.weather?.until > t.tick ? t.rk.weather : t.weather14?.until > t.tick ? t.weather14 : null;
    r && WEATHER_LABELS[r.kind] && a.push([`${WEATHER_LABELS[r.kind].join(' ')} ${s(r.until)}s${r.long ? ' ⌛' : ''}`, s(r.until) <= 3]);
    const d = {};
    for (const u of t.rkTerrains || []) u.until > t.tick && TERRAIN_LABELS[u.kind] && !(d[u.kind] > u.until) && (d[u.kind] = u.until);
    for (const [u, h] of Object.entries(d)) a.push([`${TERRAIN_LABELS[u].join(' ')} ${s(h)}s`, s(h) <= 3, 'terrain-' + u]);
    const c = t.rk?.tailwind || t.tailwind14,
      p = (u) => (u === e.side ? 'you' : e.side < 0 ? sideName(e.teams, u) : 'foe');
    (c &&
      [0, 1].forEach((u) => {
        c[u] > t.tick && a.push([`\u{1F343} Tailwind (${p(u)}) ${s(c[u])}s`, s(c[u]) <= 3]);
      }),
      (t.screens || []).forEach((u, h) => {
        if (!u) return;
        const m = t.rkField?.long?.[h] || {},
          f = (y, k, g, $) => a.push([`${y} ${k} (${p(h)}) ${s(g)}s${m[$] ? ' ⌛' : ''}`, s(g) <= 3]);
        u.m8bVeil > t.tick
          ? f('🌌', 'Aurora Veil', u.m8bVeil, 'm8bVeil')
          : (u.reflect > t.tick && f('🛡️', 'Reflect', u.reflect, 'reflect'), u.light > t.tick && f('✨', 'Light Screen', u.light, 'light'));
      }));
  }
  const l = a.map((r) => r.join()).join('|');
  n.dataset.key !== l &&
    ((n.dataset.key = l),
    (n.hidden = !a.length),
    n.replaceChildren(...a.map(([r, d, c]) => el('span', [d ? 'low' : '', c || ''].join(' ').trim(), r))));
}
const anonOption = (e) =>
  e === 'ffa' && store.get('ffaAnon', false)
    ? {
        anon: true,
      }
    : {};
byId('anonBox').onchange = () => store.set('ffaAnon', byId('anonBox').checked);
const ordinal = (e) => ['', '1st', '2nd', '3rd', '4th'][e] || `${e}th`;
function renderFfaTable(e, t) {
  const n = byId('ffaTable');
  n.hidden = false;
  const a = el('tr');
  for (const s of ['', 'Trainer', 'Pts', 'KOs', 'Ast']) a.append(el('th', '', s));
  n.replaceChildren(
    a,
    ...t.table.map((s, l) => {
      const r = el('tr', s.seat === t.me ? 'me' : ''),
        d = el('td'),
        c = el('i', 'sw');
      return (
        (c.style.background = SEAT_COLORS[s.seat]),
        d.append(c, `${s.name}${s.hidden ? ' (was hidden)' : ''}${s.last ? ' · last standing' : ''}${s.gone ? ' · left' : ''}`),
        r.append(
          el('td', '', ordinal(l + 1)),
          d,
          el('td', 'n', String(s.pts)),
          el('td', 'n', String(s.kos)),
          el('td', 'n', String(s.assists)),
        ),
        r
      );
    }),
  );
}
function onGameEnd(e) {
  typeof e.played == 'number' && (me.played = e.played);
  const t = game?.net;
  t?.n > 20 &&
    (send({
      t: 'net',
      id: game.id,
      n: t.n,
      long: t.long,
      max: Math.round(t.max),
      slow: t.slow,
      worst: Math.round(t.worst),
      device: deviceLabel,
    }),
    (game.net = null));
  const n = game;
  if (!n) return;
  ((n.ended = e),
    (byId('controls').hidden = true),
    (byId('surrenderBtn').hidden = true),
    (byId('watchLeave').hidden = true),
    (byId('clock').hidden = true),
    (byId('fieldFx').hidden = true),
    (byId('note').textContent = ''),
    (byId('choose').hidden = true),
    (e.surrender != null || e.caught) &&
      !n.b?.done &&
      setTimeout(() => {
        game === n && byId('endCard').hidden && showEndCard();
      }, 700),
    (n.before = me.ladder[n.lk] || {
      pts: 0,
      tier: 'Beginner',
      rankName: rankOf(0).name,
      games: 0,
      wins: 0,
      losses: 0,
    }),
    (!e.mode || e.mode === 'ranked') && (me.ladder[n.lk] = ladderFields(e)));
  const a = n.b?.winner?.side ?? null;
  e.ffa
    ? e.table?.[0] && (n.bannerText = `${e.table[0].name.toUpperCase()} WINS!`)
    : a !== e.winner &&
      (n.bannerText = `${sideName(n.teams, e.winner).toUpperCase()} WIN${n.teams.filter((s, l) => (s.side ?? l) === e.winner).length > 1 ? '' : 'S'}!`);
}
function noteSlowFrame(e, t) {
  store.get('quality', null) ||
    ((e.slowAt = (e.slowAt || []).filter((n) => t - n < 2e4)),
    e.slowAt.push(t),
    !(e.slowAt.length < 12) &&
      ((liteMode = true),
      store.set('autoLite', true),
      setRender(e),
      notice('Your device was struggling, so the battle switched to light graphics. You can change it in your profile.', 6e3)));
}
let foundBlinkTimer = null;
function alertBattleFound() {
  if (!document.hidden || foundBlinkTimer) return;
  playSfx('ready', 1);
  const e = document.title;
  let t = false;
  foundBlinkTimer = setInterval(() => {
    ((t = !t), (document.title = t ? '⚔ Battle found!' : e));
  }, 1e3);
  const n = () => {
    document.hidden ||
      (clearInterval(foundBlinkTimer), (foundBlinkTimer = null), (document.title = e), document.removeEventListener('visibilitychange', n));
  };
  document.addEventListener('visibilitychange', n);
}
function showMatchLost(e, t = 'Match lost') {
  const n = game;
  if (!n || n.lost) return;
  ((n.lost = true), n.audio?.stop(), (byId('controls').hidden = true), byId('stage').classList.add('dim'));
  const a = byId('endCard');
  ((a.hidden = false),
    (a.className = 'endcard lost'),
    (byId('endTitle').textContent = t),
    (byId('endSub').textContent = e),
    (byId('ratingBox').hidden = true));
}
setInterval(() => {
  const e = game;
  e?.b &&
    !e.local &&
    !e.ended &&
    !e.lost &&
    e.lastTick &&
    performance.now() - e.lastTick > 8e3 &&
    showMatchLost('No word from the server for 8 seconds. It does not count.');
}, 1e3);
function placeEndCard() {
  const e = byId('endCard');
  if (e.hidden) return;
  const t = byId('stage').getBoundingClientRect(),
    n = e.offsetHeight,
    a = 12,
    s = Math.max(n / 2 + a, Math.min(innerHeight - n / 2 - a, t.top + t.height / 2));
  e.style.top = `${Math.round(s)}px`;
}
(addEventListener('resize', placeEndCard),
  addEventListener('scroll', placeEndCard, {
    passive: true,
  }));
let onCatchResult = null;
function addAdvBattleBar(e = 0) {
  const t = game;
  if (document.getElementById('advBattleBar') || t?.ended) return;
  if (!t?.local?.adv || !t.b) {
    e < 150 && setTimeout(() => addAdvBattleBar(e + 1), 300);
    return;
  }
  const n = el('div', 'hl-bbar');
  n.id = 'advBattleBar';
  const a = innerWidth < 900 || matchMedia('(pointer: coarse)').matches,
    s = a && innerWidth > innerHeight;
  Object.assign(
    n.style,
    s
      ? {
          position: 'fixed',
          left: '10px',
          bottom: '10px',
          zIndex: 1500,
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }
      : a
        ? {
            position: 'fixed',
            right: '10px',
            top: '64px',
            zIndex: 1500,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }
        : {
            position: 'fixed',
            right: '18px',
            bottom: '18px',
            zIndex: 1500,
            display: 'flex',
            gap: '10px',
          },
  );
  const l = (d, c) => {
    const p = el('button', 'primary', d);
    return (
      Object.assign(p.style, {
        padding: '10px 18px',
        fontWeight: 900,
      }),
      (p.onclick = c),
      n.append(p),
      p
    );
  };
  t.local.wild &&
    (l('🎒 Ball', () => {
      if (t.ended) return;
      if (t.advPause || !t.b.frame) {
        toast(t.b.frame ? 'Wait for the ball in the air first!' : 'The battle is about to start: throw once it begins!');
        return;
      }
      const d = adventure?.save?.(),
        c = adventure?.items?.() || {},
        p = Object.entries(d?.bag || {}).filter(([m, f]) => f > 0 && (c[m]?.kind === 'ball' || m.endsWith('ball')));
      if (!p.length) {
        toast('You have no Poké Balls!');
        return;
      }
      const u = el('div', 'hl-ballpick');
      Object.assign(u.style, {
        position: 'fixed',
        ...advPickerPosition(),
        zIndex: 1600,
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        background: 'rgba(11,13,22,.92)',
        padding: '10px',
        borderRadius: '12px',
      });
      for (const [m, f] of p) {
        const y = el('button', 'ghost', `${c[m]?.name || m} \xD7${f}`);
        ((y.onclick = () => {
          (u.remove(), throwAdvBall(t, m));
        }),
          u.append(y));
      }
      const h = el('button', 'ghost', 'Cancel');
      ((h.onclick = () => u.remove()), u.append(h), document.body.append(u));
    }),
    l('🏃 Run', () => {
      if (t.ended || t.advPause || t.userPause || !t.b.frame || performance.now() < (t.local.runLock || 0)) return;
      for (const y of document.querySelectorAll('.hl-ballpick')) y.remove();
      const d = (y) => {
          const k = t.b.fighters.filter((g) => g && (y ? g.side === t.side : g.side !== t.side) && !g.fainted);
          return k.find((g) => !g.hidden) || k[0];
        },
        c = d(true),
        p = d(false),
        u = c?.st?.spe || 1,
        h = p?.st?.spe || 1,
        m = (t.local.runTries = (t.local.runTries || 0) + 1),
        f = Math.floor((u * 128) / h) + 30 * (m - 1);
      if (u >= h || Math.random() * 256 < f) {
        send({
          t: 'surrender',
          run: true,
        });
        return;
      }
      ((t.local.runLock = performance.now() + 1500), toast("Can't escape!"));
    }));
  const r = l('⏸ Pause', () => setPaused(t));
  ((r.id = 'advPauseBtn'),
    l('💊 Bag', () => {
      if (t.ended || t.advPause || !t.b.frame || document.querySelector('.hl-ballpick')) return;
      const d = adventure?.save?.(),
        c = adventure?.items?.() || {},
        p = Object.entries(d?.bag || {}).filter(
          ([m, f]) => f > 0 && (c[m]?.heal || c[m]?.kind === 'status') && !c[m]?.revive && !/revive/.test(m),
        );
      if (!p.length) {
        toast('You have no healing items!');
        return;
      }
      const u = el('div', 'hl-ballpick');
      Object.assign(u.style, {
        position: 'fixed',
        ...advPickerPosition(),
        zIndex: 1600,
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        background: 'rgba(11,13,22,.92)',
        padding: '10px',
        borderRadius: '12px',
      });
      for (const [m, f] of p) {
        const y = el('button', 'ghost', `${c[m]?.name || m} \xD7${f}`);
        ((y.onclick = () => {
          u.remove();
          const k = t.b.fighters.find((x) => x && x.side === t.side && !x.hidden && !x.fainted),
            g = c[m]?.cures,
            $ = g && k && k.status && (g.includes('all') || g.includes(k.status));
          if (!k || (g ? !$ : k.hp >= k.maxHp)) {
            toast('It would have no effect.');
            return;
          }
          const A = t.teams[t.side]?.monIds || [],
            w = ownBattleMons(t).indexOf(k);
          (g
            ? (k.status === 'slp' &&
                ((k.sleepT = 0),
                k.play?.('Idle', {
                  loop: true,
                })),
              (k.status = null),
              (k.toxic = false))
            : ((k.hp = Math.min(k.maxHp, k.hp + k.maxHp * (c[m].heal || 0.35))), (k.hpChip = Math.max(k.hpChip ?? k.hp, k.hp))),
            t.b.text?.(k.x, k.y - 40, `${(c[m]?.name || m).toUpperCase()}!`, {
              kind: 'status',
              color: '#7cf08a',
              life: 70,
            }),
            send({
              t: 'advBattleItem',
              id: t.id,
              item: m,
              mon: A[w] ?? null,
            }));
        }),
          u.append(y));
      }
      const h = el('button', 'ghost', 'Cancel');
      ((h.onclick = () => u.remove()), u.append(h), document.body.append(u));
    }),
    document.body.append(n),
    t.local.wild?.shiny && playShinySparkle(t));
}
function advPickerPosition() {
  return (innerWidth < 900 || matchMedia('(pointer: coarse)').matches) && innerWidth > innerHeight
    ? {
        left: '150px',
        bottom: '10px',
      }
    : {
        right: '18px',
        bottom: '72px',
      };
}
async function playShinySparkle(e) {
  for (let t = 0; t < 600 && game === e; t++) {
    const n = e.b?.fighters?.find((a) => a && a.side !== e.side && !a.hidden && !a.fainted && (a.alpha ?? 1) > 0.9);
    if (n && e.b.frame > 0) {
      const { shinySparkle: a } = await import('/adventure/catch.js');
      (e.b.text?.(n.x, n.y - 50, 'SHINY!', {
        kind: 'status',
        color: '#ffe680',
        life: 90,
      }),
        await a({
          canvas: byId('c'),
          b: e.b,
          foe: n,
          W: e.E?.LAYOUT?.W || 1920,
        }));
      return;
    }
    await new Promise((a) => setTimeout(a, 50));
  }
}
async function throwAdvBall(e, t) {
  const n = e.b.fighters.find((l) => l && l.side !== e.side && !l.hidden && !l.fainted);
  if (!n) return;
  e.advPause = true;
  const { throwBall: a } = await import('/adventure/catch.js'),
    s = await a({
      canvas: byId('c'),
      b: e.b,
      foe: n,
      side: e.side,
      W: e.E?.LAYOUT?.W || 1920,
      ball: t,
      name: n.name,
      redraw: () => {
        try {
          e.render?.();
        } catch {}
      },
      ask: () =>
        new Promise((l) => {
          ((onCatchResult = (r) => {
            ((onCatchResult = null), l(r));
          }),
            send({
              t: 'advCatch',
              id: e.id,
              ball: t,
              hp: n.hp / n.maxHp,
              status: n.status || null,
              frame: e.b.frame,
            }),
            setTimeout(
              () =>
                onCatchResult?.({
                  shakes: 0,
                  caught: false,
                }),
              8e3,
            ));
        }),
    });
  game === e &&
    (s.caught
      ? ((e.local.caught = true),
        endLocalBattle(e, {
          caught: true,
        }))
      : (e.advPause = false));
}
const MAJOR_TRAINER = /^(leader_|elite_|champion_|rival_|brain_|calm_(vesk|admins|dree_1|hale_1))/;
function showTrainerBanner(e) {
  const t = e.local.trainer,
    n = e.teams.find((r, d) => (r.side ?? d) !== e.side),
    a = `${t.cls ? t.cls + ' ' : ''}${t.name || n?.name || 'Trainer'}`;
  document.getElementById('advBanner')?.remove();
  const s = el('div', 'adv-banner');
  ((s.id = 'advBanner'),
    Object.assign(s.style, {
      position: 'fixed',
      left: '0',
      right: '0',
      top: '38%',
      zIndex: 1400,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '18px',
      padding: '14px 0',
      background: 'linear-gradient(90deg, rgba(8,10,18,0) 0%, rgba(8,10,18,.92) 18%, rgba(8,10,18,.92) 82%, rgba(8,10,18,0) 100%)',
      color: '#fff',
      font: '900 30px Arial',
      letterSpacing: '1px',
      transform: 'translateX(-100%)',
      transition: 'transform .28s cubic-bezier(.2,.9,.3,1)',
      pointerEvents: 'none',
      borderTop: '3px solid #d6f531',
      borderBottom: '3px solid #d6f531',
    }));
  const l = new Image();
  ((l.src = faceUrl(n?.trainer || 'blue')),
    Object.assign(l.style, {
      width: '72px',
      height: '72px',
      imageRendering: 'pixelated',
      borderRadius: '12px',
      background: 'rgba(255,255,255,.08)',
    }),
    (l.alt = ''),
    s.append(l, el('span', '', `${a} wants to battle!`)),
    document.body.append(s),
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        s.style.transform = 'translateX(0)';
      }),
    ),
    setTimeout(() => {
      ((s.style.transform = 'translateX(100%)'), setTimeout(() => s.remove(), 400));
    }, 1900));
}
function setPaused(e, t = !e.userPause) {
  if (e.ended || !e.b || (t && e.startAt == null)) return;
  e.userPause = t;
  const n = byId('advPauseBtn');
  n && (n.textContent = t ? '▶ Resume' : '⏸ Pause');
  let a = byId('advPauseVeil');
  (t &&
    !a &&
    ((a = el('div')),
    (a.id = 'advPauseVeil'),
    Object.assign(a.style, {
      position: 'fixed',
      inset: '0',
      zIndex: 1450,
      background: 'rgba(8,10,18,.55)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      color: '#fff',
      font: '900 34px Arial',
      letterSpacing: '2px',
      cursor: 'pointer',
    }),
    a.append(
      el('div', '', 'PAUSED'),
      Object.assign(el('div', '', 'P, Esc or tap to go on'), {
        style: 'font: 600 15px Arial; opacity: .8; letter-spacing: 0',
      }),
    ),
    (a.onclick = () => setPaused(e, false)),
    document.body.append(a)),
    t || a?.remove());
  try {
    t ? e.audio?.pauseMusic?.() : e.audio?.resumeMusic?.();
  } catch {}
}
addEventListener('keydown', (e) => {
  const t = game;
  !t?.local?.adv ||
    t.ended ||
    !t.b ||
    document.querySelector('.hl-ballpick') ||
    (e.code === 'KeyP' || (e.code === 'Escape' && t.userPause)
      ? (e.preventDefault(), setPaused(t))
      : e.code === 'Escape' && !t.advPause && (e.preventDefault(), setPaused(t, true)));
});
function renderAdvEnd(e, t, n) {
  const a = e.local.trainer,
    s = e.local.wild,
    l = a ? `${a.cls ? a.cls + ' ' : ''}${a.name}` : `the wild ${(s?.key && e.teams[1]?.name) || ''}`;
  ((byId('endTitle').textContent = t.caught
    ? 'Gotcha!'
    : n
      ? a
        ? `You defeated ${a.name}!`
        : 'You won!'
      : t.surrender != null
        ? 'Got away safely!'
        : 'You lost…'),
    (byId('endSub').textContent = [
      t.timeout ? 'Time ran out: decided on remaining HP' : '',
      a ? l : `${e.teams[1]?.name || ''} Lv. ${s?.level ?? ''}`,
    ]
      .filter(Boolean)
      .join(' · ')));
  for (const r of ['ratingBox', 'askRematchBtn', 'endShareBtn', 'replayBtn', 'rematchNote', 'endOppBtn']) byId(r).hidden = true;
  ((byId('rematchBtn').hidden = true),
    (byId('rematchBtn').textContent = 'Back to the map'),
    (byId('menuBtn').hidden = true),
    placeEndCard(),
    setTimeout(() => {
      game === e && !byId('endCard').hidden && ((byId('menuBtn').hidden = false), byId('rematchBtn').click());
    }, 1400));
}
function renderTowerEnd(e, t, n) {
  const a = e.local;
  ((byId('endTitle').textContent = n ? (a.boss ? 'Boss defeated!' : 'Victory!') : 'Defeat'),
    (byId('endSub').textContent = [
      t.surrender != null ? 'You gave up' : '',
      t.timeout ? 'Time ran out: decided on remaining HP' : '',
      n ? `Floor ${a.floor} cleared!` : `Your run ends on floor ${a.floor}: ${a.floor - 1} cleared`,
    ]
      .filter(Boolean)
      .join(' · ')));
  for (const s of ['ratingBox', 'askRematchBtn', 'endShareBtn', 'replayBtn', 'rematchNote']) byId(s).hidden = true;
  (n && showWinEffect(me.look?.win),
    (byId('rematchBtn').hidden = false),
    (byId('rematchBtn').className = 'primary'),
    (byId('rematchBtn').textContent = n ? 'Choose your reward' : 'See your run'),
    (byId('menuBtn').textContent = 'Main menu'),
    placeEndCard(),
    byId('rematchBtn').focus({
      preventScroll: true,
    }));
}
const DISCORD_ASK_AFTER = 1 / 0;
let discordAskDue = false;
const YOUTUBE_ASK_AFTER = 1 / 0;
let youtubeAskDue = false,
  askedThisVisit = false;
const shouldAskDiscord = () =>
    !me.discordAsked && !store.get('discordAsked', false) && !me.discord?.linked && (me.played || 0) >= DISCORD_ASK_AFTER,
  shouldAskYoutube = () => !me.ytAsked && !store.get('ytAsked', false) && (me.played || 0) >= YOUTUBE_ASK_AFTER;
function planAsk(e) {
  e.replay ||
    e.side === -1 ||
    e.mode === 'adventure' ||
    game?.teams?.some((t) => t?.boons?.includes('wild')) ||
    askedThisVisit ||
    (shouldAskDiscord() ? (discordAskDue = true) : shouldAskYoutube() && (youtubeAskDue = true));
}
function showPlannedAsk() {
  if (!discordAskDue && !youtubeAskDue) return;
  const e = !discordAskDue;
  if (((discordAskDue = youtubeAskDue = false), askedThisVisit || (e ? !shouldAskYoutube() : !shouldAskDiscord()))) return;
  ((askedThisVisit = true),
    e
      ? ((me.ytAsked = true),
        store.set('ytAsked', true),
        send({
          t: 'ytAsked',
        }))
      : ((me.discordAsked = true),
        store.set('discordAsked', true),
        send({
          t: 'discordAsked',
        })));
  const t = e ? 'ytModal' : 'discordModal';
  setTimeout(() => {
    byId(t) && !game && (byId(t).hidden = false);
  }, 700);
}
function renderEndItems(e) {
  let t = byId('endItems');
  t || ((t = el('div', 'enditems')), (t.id = 'endItems'), byId('endSub').after(t));
  const n = e.b,
    a = n?.rkItemLog || [],
    s = [];
  for (const l of n?.teams || [])
    for (const r of l.mons) {
      if (!r?.rkItem || !HELD[r.rkItem] || s.some((h) => h.f === r)) continue;
      const d = a.filter((h) => h.name === r.name && h.side === r.side && h.key === r.rkItem),
        c = d.filter((h) => h.what === 'cost').length,
        p = d.filter((h) => h.what !== 'cost'),
        u =
          r.rkItem === 'lifeorb'
            ? (c ? `${c} hit${c > 1 ? 's' : ''} paid for` : 'not used') + (r.rkItemLost ? ', knocked off' : '')
            : p.length
              ? p
                  .map((h) => h.what.toLowerCase() || 'used')
                  .filter((h, m, f) => f.indexOf(h) === m)
                  .join(', ')
              : r.rkItemGone
                ? 'used'
                : '';
      s.push({
        f: r,
        side: r.side,
        what: u,
      });
    }
  if (((t.hidden = !s.length), !s.length)) {
    t.replaceChildren();
    return;
  }
  t.replaceChildren(
    el('b', 'small', 'Items'),
    ...s.map(({ f: l, side: r, what: d }) => {
      const c = el('span', 'enditem' + (r === e.side ? ' mine' : ''));
      return (
        c.append(
          heldItemIcon(l.rkItem),
          document.createTextNode(` ${capitalizeWords(l.name)}: ${HELD[l.rkItem].name}${d ? ` (${d})` : ''}`),
        ),
        c
      );
    }),
  );
}
function showEndCard() {
  const e = game,
    t = e.ended,
    n = t.ffa ? t.place === 1 : t.winner === t.side,
    a = e.before;
  ((byId('ffaTable').hidden = true),
    e.b?.banner && (e.b.banner.rkHide = true),
    byId('stage').classList.add('dim'),
    (byId('rotateHint').hidden = true),
    renderEndSayBar(e, t));
  const s = byId('endCard');
  ((s.hidden = false), (s.className = 'endcard ' + (n ? 'won' : 'lost')), (byId('ratingBox').hidden = false));
  const l = !t.mode || t.mode === 'ranked',
    r = t.side === -1;
  ((byId('endTitle').textContent = t.ffa
    ? r
      ? `${t.table?.[0]?.name || '?'} wins!`
      : n
        ? 'Victory! 1st place'
        : `${ordinal(t.place)} place`
    : r
      ? `${sideName(e.teams, t.winner)} win${e.teams.filter((h, m) => (h.side ?? m) === t.winner).length > 1 ? '' : 's'}!`
      : n
        ? 'Victory!'
        : 'Defeat'),
    t.ffa && t.table && renderFfaTable(e, t),
    renderEndItems(e),
    t.ffa && !n && !r && (s.className = 'endcard ' + (t.place === 2 ? 'won' : 'lost')));
  const d =
    t.surrender == null
      ? ''
      : r
        ? `${sideName(e.teams, t.surrender)} surrendered`
        : t.surrender === t.side
          ? 'You surrendered'
          : 'Your opponent surrendered';
  ((byId('replayBtn').hidden = !t.num), (byId('replayBtn').textContent = t.replay ? 'Watch again' : 'Watch replay'));
  const c = e.teams.length === 2 && t.replay ? e.teams.findIndex((h) => h.name && h.name === me.name) : -1,
    p = e.teams.length !== 2 ? null : r ? (c >= 0 ? e.teams[1 - c] : null) : e.teams.find((h, m) => (h.side ?? m) !== t.side);
  if (
    ((byId('endOppBtn').hidden = !p || p.bot || !p.name),
    (byId('endOppBtn').onclick = null),
    p &&
      !p.bot &&
      p.name &&
      ((byId('endOppBtn').textContent = `${p.name}'s card`), (byId('endOppBtn').onclick = () => openPlayerCard(p.name))),
    t.replay)
  ) {
    ((byId('endSub').textContent = ['Replay', d, t.timeout ? 'Time ran out: decided on remaining HP' : ''].filter(Boolean).join(' · ')),
      (byId('ratingBox').hidden = true),
      (byId('rematchBtn').hidden = true),
      (byId('menuBtn').textContent = 'Close'),
      placeEndCard(),
      byId('replayBtn').focus({
        preventScroll: true,
      }));
    return;
  }
  if ((planAsk(t), t.mode === 'tower')) {
    renderTowerEnd(e, t, n);
    return;
  }
  if (t.mode === 'adventure') {
    renderAdvEnd(e, t, n);
    return;
  }
  ((byId('endSub').textContent = [
    d,
    t.timeout ? 'Time ran out: decided on remaining HP' : '',
    t.forfeit ? 'You were disconnected' : '',
    t.oppForfeit ? 'Your opponent left the match' : '',
    t.ffa && t.timeout ? 'Time ran out' : '',
    l
      ? `Record ${t.allWins ?? t.wins}W\u2013${t.allLosses ?? t.losses}L (${formatName(e.format)})`
      : `${
          catchEvolveLabel({
            mode: t.mode,
            teams: e.teams,
          }) || `${MODE_NAMES[t.mode]} ${formatName(e.format)}`
        }: no rank points`,
  ]
    .filter(Boolean)
    .join(' · ')),
    (byId('ratingBox').hidden = !l),
    l &&
      animateRank(a, me.ladder[e.lk], {
        ...t,
        format: e.lk,
      }),
    n && !r && showWinEffect(me.look?.win),
    (byId('rematchBtn').hidden = r || t.mode === 'friendly' || t.mode === 'cup'),
    (byId('endShareBtn').hidden = r || !t.num));
  const u = !r && (!t.mode || t.mode === 'ranked' || t.mode === 'casual') && e.teams.length === 2;
  ((byId('askRematchBtn').hidden = !u),
    (byId('askRematchBtn').disabled = false),
    (byId('askRematchBtn').textContent = 'Rematch'),
    byId('askRematchBtn').classList.remove('asked'),
    (byId('rematchBtn').innerHTML = u ? 'Find new opponent' : 'Play again <span class="muted-in">same team</span>'),
    (byId('rematchBtn').className = u ? '' : 'primary'),
    (byId('rematchNote').hidden = true),
    (byId('menuBtn').textContent = me.room ? 'Back to room' : me.cup ? 'Back to tournament' : 'Main menu'),
    placeEndCard(),
    setTimeout(placeEndCard, 2800),
    byId(u ? 'askRematchBtn' : 'rematchBtn').focus({
      preventScroll: true,
    }));
}
const TIER_WHEEL_COLORS = {
    Beginner: ['#8a90a8', '#3a3f52'],
    'Poké Ball': ['#e8341c', '#15151b'],
    'Great Ball': ['#2f6fe0', '#15151b', '#e3262f'],
    'Ultra Ball': ['#22242c', '#15151b', '#ffd21f'],
    'Master Ball': ['#7b3ad0', '#15151b', '#ff7ad1'],
    Champion: ['#f4c94a', '#7a5a0a', '#fff1a8'],
  },
  WHEEL_TICKS = 36;
let wheelGradientCount = 0;
function drawRankWheel(e = byId('rWheel')) {
  if (e.querySelector('svg')) return;
  const t = `wgrad${++wheelGradientCount}`,
    n = Array.from(
      {
        length: WHEEL_TICKS,
      },
      (s, l) => {
        const r = (l / WHEEL_TICKS) * Math.PI * 2 - Math.PI / 2,
          d = Math.cos(r),
          c = Math.sin(r);
        return `<line class="wt" x1="${(60 + d * 53).toFixed(1)}" y1="${(60 + c * 53).toFixed(1)}" x2="${(60 + d * 58).toFixed(1)}" y2="${(60 + c * 58).toFixed(1)}"/>`;
      },
    ).join(''),
    a = Array.from(
      {
        length: 12,
      },
      (s, l) => `<line x1="60" y1="8" x2="60" y2="22" transform="rotate(${l * 30} 60 60)"/>`,
    ).join('');
  e.insertAdjacentHTML(
    'afterbegin',
    `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${t}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--wc, #2f6fe0)"/><stop offset="1" stop-color="#d6f531"/></linearGradient></defs>
    <g class="wticks">${n}</g><circle cx="60" cy="60" r="44" class="wtrack"/><circle cx="60" cy="60" r="44" class="wfill" stroke="url(#${t})" pathLength="100" transform="rotate(-90 60 60)"/>
    <g class="wseps">${a}</g><circle cx="60" cy="60" r="36" class="wcore"/>
    <g class="wemblem"><rect x="41" y="38" width="38" height="38" rx="6" transform="rotate(45 60 57)" class="wdia"/>
      <path class="wtop" d="M47 57a13 13 0 0 1 26 0z"/><path class="wbot" d="M47 57a13 13 0 0 0 26 0z" fill="#f4f4f6"/><rect x="47" y="55.5" width="26" height="3" class="wband"/>
      <rect class="wacc" x="51" y="47" width="5" height="5"/><rect class="wacc" x="64" y="47" width="5" height="5"/><circle cx="60" cy="57" r="4.5" fill="#15151b"/><circle cx="60" cy="57" r="2.6" fill="#f4f4f6"/></g>
    <text x="60" y="94" text-anchor="middle" class="wrank"></text></svg>`,
  );
}
function setRankWheel(e, t, n = byId('rWheel')) {
  const [a, s, l] = TIER_WHEEL_COLORS[t.tier] || TIER_WHEEL_COLORS.Beginner;
  (n.style.setProperty('--wc', a === '#22242c' ? '#ffd21f' : a),
    (n.querySelector('.wfill').style.strokeDasharray = `${Math.max(0, Math.min(100, e * 100)).toFixed(2)} 100`),
    n.querySelector('.wtop').setAttribute('fill', a),
    n.querySelector('.wband').setAttribute('fill', s),
    n.querySelectorAll('.wacc').forEach((d) => {
      d.setAttribute('fill', l || 'none');
    }),
    (n.querySelector('.wrank').textContent = t.rank ? `RANK ${t.rank}` : t.tier === 'Champion' ? 'TOP 5%' : 'MASTER'));
  const r = Math.round(e * WHEEL_TICKS);
  n.querySelectorAll('.wt').forEach((d, c) => d.classList.toggle('on', c < r));
}
function renderRating() {
  const e = byId('rating');
  if (mode !== 'ranked') {
    ((e.className = 'standing'), (e.textContent = 'Unranked: no rating change'));
    return;
  }
  const t = me.ladder[formatKey()] || {
      pts: 0,
      tier: 'Beginner',
    },
    n = t.pts ?? 0,
    a = rankOf(n, t.tier === 'Champion');
  let s = e.querySelector('.rwheel');
  s || ((e.textContent = ''), (s = el('span', 'rwheel mw')), e.append(s, el('span', 'mtx')), drawRankWheel(s));
  const l = !t.games && !n;
  ((e.className = 'standing mstand' + (l ? ' fresh' : '')),
    setRankWheel(l ? 0 : a.hi == null ? 1 : (n - a.lo) / (a.hi - a.lo), a, s),
    l && (s.querySelector('.wrank').textContent = 'NEW'),
    e
      .querySelector('.mtx')
      .replaceChildren(
        el('b', '', l ? 'Unranked' : t.rankName || a.name),
        el('small', '', l ? 'No ranked battles yet' : `${ptsText(n, formatKey())}${a.hi == null ? '' : ` \xB7 ${a.hi - n} to ${a.next}`}`),
      ),
    (e.title = l
      ? `${formatName(formatKey())}: no ranked battles yet this season`
      : `${formatName(formatKey())}: ${t.rankName || a.name}, ${ptsText(n, formatKey())}`));
}
function animateRank(e, t, n) {
  const a = byId('rNum'),
    s = byId('rDelta'),
    l = byId('rTier'),
    r = byId('rRank'),
    d = byId('rNews'),
    c = byId('rDots'),
    p = byId('rNext'),
    u = byId('rWheel'),
    h = byId('rGain');
  drawRankWheel();
  const m = n.delta ?? 0;
  ((s.textContent = `${m >= 0 ? '+' : ''}${m}`),
    (s.className = 'delta ' + (m > 0 ? 'up' : m < 0 ? 'down' : '')),
    (h.textContent = m ? `${m > 0 ? '+' : ''}${m}` : ''),
    (h.className = 'rgain ' + (m > 0 ? 'up' : 'down')),
    (d.textContent = ''),
    (d.className = 'news'),
    (c.hidden = true));
  const f = e.pts ?? 0,
    y = t.pts ?? 0,
    k = t.tier === 'Champion',
    g = rankOf(f).name !== rankOf(y, k).name,
    $ = performance.now() + 500,
    A = g ? 2200 : 1400,
    w = (B) => (B < 0.5 ? 4 * B * B * B : 1 - Math.pow(-2 * B + 2, 3) / 2);
  let x = null;
  const E = (B, O) => {
    ((a.textContent = ptsText(B, n.format || '')),
      (l.textContent = O.tier),
      (l.dataset.tier = O.tier),
      (r.textContent = O.rank ? `Rank ${O.rank}` : O.tier === 'Champion' ? 'Top 5%' : 'Top tier'),
      setRankWheel(O.hi == null ? 1 : (B - O.lo) / (O.hi - O.lo), O),
      (p.textContent =
        O.hi == null
          ? k
            ? 'Champion: the top 5% of Master Ball (at least 3)'
            : 'The top 5% of Master Ball (at least 3) become Champion'
          : `${O.hi - B} to ${O.next}`),
      x && x !== O.name && (u.classList.remove('burst'), u.offsetWidth, u.classList.add(y > f ? 'burst' : 'drop'), playSfx('clash', 0.35)),
      (x = O.name));
  };
  (u.classList.remove('burst', 'drop'), h.classList.remove('go'), E(f, rankOf(f)));
  const I = (B) => {
    const O = Math.max(0, Math.min(1, (B - $) / A)),
      H = Math.round(f + (y - f) * w(O));
    if ((O > 0 && !h.classList.contains('go') && m && h.classList.add('go'), E(H, O < 1 ? rankOf(H) : rankOf(y, k)), O < 1)) {
      requestAnimationFrame(I);
      return;
    }
    const ne = TIERS.indexOf(t.tier) > TIERS.indexOf(e.tier),
      q = t.rankName !== e.rankName && y > f,
      j = t.rankName !== e.rankName && y < f;
    ((d.textContent = ne
      ? `Promoted to ${t.tier}!`
      : q
        ? `Up to ${t.rankName}!`
        : j
          ? `Down to ${t.rankName}`
          : n.bonus
            ? `${t.streak} wins in a row: +${n.bonus} bonus`
            : n.vsBots && n.winner === n.side
              ? m
                ? 'Win against a bot: half points'
                : 'From Master Ball up, only wins against people count'
              : !n.vsBots && n.winner === n.side && m >= 13
                ? 'Beat a stronger player: more points'
                : !n.vsBots && n.winner === n.side && m > 0 && m <= 7
                  ? 'Win against a weaker player: fewer points'
                  : ''),
      d.textContent && (d.className = 'news pop'),
      ne && (u.classList.remove('burst'), u.offsetWidth, u.classList.add('promo')));
  };
  requestAnimationFrame(I);
}
function leaveBattle() {
  (setTimeout(showPlannedAsk, 0),
    (byId('watchLeave').hidden = true),
    document.body.classList.remove('watching'),
    document.fullscreenElement && document.exitFullscreen().catch(() => {}),
    game?.audio?.stop(),
    dispose3dView(),
    (game = null),
    document.body.classList.remove('tallplay', 'sideplay', 'ffaplay', 'portthumbs', 'thumbs', 'myfight', 'manualon', 'padon', 'pair'),
    (byId('pad').hidden = true),
    byId('pad').parentElement !== byId('mini').parentElement && byId('mini').before(byId('pad')),
    (byId('endCard').hidden = true),
    (byId('rotateHint').hidden = true),
    (byId('replayBar').hidden = true));
}
let surrenderArmTimer = null;
byId('surrenderBtn').onclick = () => {
  if (game?.local?.adv) return;
  const e = byId('surrenderBtn');
  if (isPlaying()) {
    if (!e.classList.contains('arm')) {
      (e.classList.add('arm'),
        (e.textContent = 'Tap again to give up'),
        clearTimeout(surrenderArmTimer),
        (surrenderArmTimer = setTimeout(() => {
          (e.classList.remove('arm'), (e.textContent = 'Surrender'));
        }, 3e3)));
      return;
    }
    (clearTimeout(surrenderArmTimer),
      e.classList.remove('arm'),
      (e.textContent = 'Surrender'),
      (e.hidden = true),
      send({
        t: 'surrender',
      }));
  }
};
const DUMMY_KEY = 'magikarpNM',
  PREVIEW_FRAMES = 60 * 30,
  DUMMY_HP = 3e3;
function previewDummyInputs(e, t = []) {
  const n = e.fighters?.find((s) => s && s.side === 1);
  if (!n || n.fainted) return t;
  (n.maxHp < DUMMY_HP && ((n.maxHp = DUMMY_HP), (n.hp = DUMMY_HP)), n.hp < n.maxHp * 0.5 && (n.hp = n.maxHp));
  const a = e.fighters?.find((s) => s && s.side === 0);
  if (!a || a.fainted) return t;
  if (
    (a.hp < a.maxHp * 0.5 && (a.hp = a.maxHp),
    n.rkKey === COUNTER_DUMMY.key && !n.action && !n.hidden && Math.hypot(n.x - a.x, n.y - a.y) > 60)
  ) {
    const s = Math.atan2(n.y - a.y, n.x - a.x);
    ((n.x = a.x + Math.cos(s) * 50), (n.y = a.y + Math.sin(s) * 50));
  }
  return n.rkKey !== COUNTER_DUMMY.key || !a.action || a.action === e.rkPvSeen || n.action || n.hidden
    ? t
    : ((e.rkPvSeen = a.action),
      [
        ...t,
        {
          at: e.frame,
          side: 1,
          kind: 'move',
          name: n.moves?.[0]?.name,
        },
      ]);
}
const REACTIVE_MOVES = new Set([
    'Counter',
    'Mirror Coat',
    'Metal Burst',
    'Sucker Punch',
    'Payback',
    'Avalanche',
    'Revenge',
    'Comeuppance',
    'Bide',
    'Destiny Bond',
    'Protect',
    'Detect',
    'Spiky Shield',
    "King's Shield",
    'Baneful Bunker',
    'Obstruct',
    'Silk Trap',
    'Burning Bulwark',
    'Endure',
    'Mirror Move',
    'Copycat',
    'Me First',
    'Upper Hand',
    'Thunderclap',
  ]),
  COUNTER_DUMMY = {
    key: 'snorlax',
    phys: 'bruteBonnet:Crunch',
    spec: 'kyogre:Ice Beam',
    every: 100,
  },
  needsAttackingDummy = (e, t) => REACTIVE_MOVES.has(e) && !!INFO[COUNTER_DUMMY.key] && t !== COUNTER_DUMMY.key;
function previewSetup(e, t, n) {
  const a = needsAttackingDummy(n, e),
    s = COUNTER_DUMMY,
    l = n === 'Mirror Coat' ? s.spec : s.phys,
    r = a ? s.key : INFO[DUMMY_KEY] ? DUMMY_KEY : ROSTER.find((p) => p !== e),
    d = [];
  for (let p = 0; p < PREVIEW_FRAMES; p += 30)
    (d.push(
      {
        at: p,
        side: 0,
        kind: 'autoatk',
        on: false,
      },
      {
        at: p,
        side: 1,
        kind: 'manual',
        on: true,
      },
      {
        at: p,
        side: 1,
        kind: 'autoatk',
        on: false,
      },
      {
        at: p,
        side: 1,
        kind: 'autoguard',
        on: false,
      },
    ),
      p >= 60 &&
        d.push({
          at: p,
          side: 0,
          kind: 'move',
          name: n,
        }),
      a &&
        p >= 90 &&
        p % s.every < 30 &&
        d.push({
          at: p + 15,
          side: 1,
          kind: 'move',
          name: moveName(l),
        }));
  if (a)
    return {
      dummy: r,
      inputs: d,
      arena: ARENAS[0]?.key || null,
      hits: true,
      teams: [
        previewTeam(e, t),
        {
          name: 'Training dummy',
          trainer: 'red',
          mons: [r],
          moves: [[l, s.phys, s.spec, ...(INFO[r].defaults || [])].filter((p, u, h) => h.indexOf(p) === u).slice(0, 4)],
          gimmick: null,
          bot: false,
        },
      ],
    };
  const c = ARENAS[0]?.key || null;
  return {
    dummy: r,
    inputs: d,
    arena: c,
    teams: [
      previewTeam(e, t),
      {
        name: 'Training dummy',
        trainer: 'red',
        mons: [r],
        moves: [INFO[r].defaults?.length ? INFO[r].defaults.slice(0, 4) : [INFO[r].pool[0].id]],
        gimmick: null,
        bot: false,
      },
    ],
  };
}
function previewTeam(e, t) {
  const n = [t, ...(INFO[e].defaults || []).filter((a) => a !== t), ...INFO[e].pool.map((a) => a.id).filter((a) => a !== t)]
    .filter((a, s, l) => l.indexOf(a) === s)
    .slice(0, 4);
  return {
    name: 'You',
    trainer: me?.trainer || 'red',
    mons: [e],
    moves: [n],
    gimmick: null,
    bot: false,
    ...(isShinyOn(e)
      ? {
          shiny: [true],
        }
      : {}),
    ...(skinOn(e)
      ? {
          skin: [skinOn(e)],
        }
      : {}),
  };
}
function playMovePreview(e, t, n) {
  if (!engineBundle) return toast('Not connected yet. Try again in a moment.');
  const { inputs: a, arena: s, teams: l } = previewSetup(e, t, n);
  playReplay(0, {
    r: {
      num: 0,
      format: '3v3',
      mode: 'preview',
      arena: s,
      seed: 7,
      frame: PREVIEW_FRAMES,
      winner: null,
      bundle: engineBundle,
      inputs: a,
      teams: l,
    },
    at: 0,
    preview: {
      k: e,
      name: n,
    },
    speed: game?.replay?.preview ? game.replay.speed : 1,
  });
}
let cardPreview = null;
function stopCardPreview() {
  const e = cardPreview;
  ((cardPreview = null), e?.stop());
}
async function previewMove(e, t, n, a, s) {
  if (cardPreview?.card === e) return stopCardPreview();
  stopCardPreview();
  const l = {
      card: e,
      speed: 1,
      dead: false,
    },
    r = el('div', 'pvbox'),
    d = el('canvas', 'pvcv'),
    c = el('div', 'pvbar'),
    p = el('span', 'pvnote', 'Loading the preview…');
  for (const O of ['click', 'pointerdown', 'keydown']) r.addEventListener(O, (H) => H.stopPropagation());
  const u = (O, H, ne) => {
    const q = el('span', 'pvctl', O);
    return (
      q.setAttribute('role', 'button'),
      (q.tabIndex = 0),
      (q.title = H),
      q.setAttribute('aria-label', H),
      (q.onclick = (j) => {
        (j.stopPropagation(), ne(q));
      }),
      (q.onkeydown = (j) => {
        (j.key === 'Enter' || j.key === ' ') && (j.preventDefault(), j.stopPropagation(), ne(q));
      }),
      q
    );
  };
  (c.append(
    p,
    el('span', 'grow'),
    u('↺', 'Start over', () => l.restart?.()),
    u('0.5×', 'Slow motion', (O) => {
      ((l.speed = l.speed === 1 ? 0.5 : 1), O.classList.toggle('on', l.speed < 1));
    }),
    u('⛶', 'Full screen', () => {
      (stopCardPreview(), playMovePreview(t, n, a));
    }),
    u('✕', 'Close preview', () => stopCardPreview()),
  ),
    r.append(d, c),
    e.append(r),
    e.classList.add('pvopen'),
    (cardPreview = l),
    (l.stop = () => {
      ((l.dead = true), r.remove(), e.classList.remove('pvopen'));
    }));
  const { dummy: h, inputs: m, arena: f, teams: y } = previewSetup(t, n, a),
    k = new Map();
  for (const O of m) (k.get(O.at) || k.set(O.at, []).get(O.at)).push(O);
  let g, $;
  try {
    ((g = await loadCurrentEngine()),
      await Promise.all([g.loadRankedAssets(battleKeysOf(g, y)), g.loadTrainers(y.map((O) => O.trainer)), g.loadArena(f)]),
      ($ = await g.loadRankedAssets([])));
  } catch {
    p.textContent = 'The preview did not load.';
    return;
  }
  if (l.dead) return;
  const A = Math.round(60 * Math.min(20, Math.max(8, ((s || 180) / 60) * 1.3 + 4)));
  let w,
    x,
    E,
    I = 0;
  l.restart = () => {
    ((w = g.createBattle($, 7, y, f)), calmCamera(w));
    for (let O = 0; w.frame < w.fightStart && !w.done && O < 2e3; O++) g.stepRanked(w, k.get(w.frame) || []);
    ((E = w.frame + A),
      (I = 0),
      (x = g.makeView(d, w, {
        scale: 0.4,
        plates: () => false,
        viewer: () => -1,
      })));
  };
  try {
    l.restart();
  } catch {
    p.textContent = 'The preview did not load.';
    return;
  }
  p.textContent = `${a} \xB7 on a loop`;
  const B = () => {
    if (!l.dead) {
      if (!d.isConnected) {
        cardPreview === l && stopCardPreview();
        return;
      }
      try {
        for (I += l.speed; I >= 1;) {
          if ((I--, w.done || w.frame >= E)) {
            l.restart();
            break;
          }
          g.stepRanked(w, previewDummyInputs(w, k.get(w.frame) || []));
        }
        x();
      } catch {
        p.textContent = 'The preview stopped.';
        return;
      }
      requestAnimationFrame(B);
    }
  };
  requestAnimationFrame(B);
}
async function playReplay(e, t = {}) {
  let n = t.r || null;
  if (!n)
    try {
      n = await fetch(`/api/replay/${e}`).then((s) => (s.ok || s.status === 410 ? s.json() : null));
    } catch {}
  if (n?.gone) return toast('Replays are kept for 24 hours: this one has expired.');
  if (!n) return toast('That battle could not be found.');
  if (!n.bundle) return toast('That battle was played before replays were kept.');
  let a;
  try {
    a = await loadEngine(n.bundle);
  } catch {
    return toast('The replay did not load. Try again in a moment.');
  }
  (leaveBattle(),
    (byId('historyModal').hidden = true),
    setReplaySpeed(1),
    (byId('rpPlay').textContent = '❚❚'),
    byId('rpPlay').setAttribute('aria-label', 'Pause'),
    await startGame(
      {
        id: `replay${e}`,
        side: -1,
        format: n.format,
        mode: n.mode,
        arena: n.arena,
        seed: n.seed,
        teams: n.teams,
        inputs: n.inputs,
        upTo: n.frame,
        startIn: t.at != null ? 0 : 1500,
        quiet: t.at != null,
        replay: {
          num: e,
          end: n.frame,
          winner: n.winner,
          surrender: n.surrender ?? null,
          timeout: !!n.timeout,
          speed: t.speed || 1,
          paused: !!t.paused,
          r: n,
          E: a,
          preview: t.preview || null,
        },
      },
      a,
    ),
    t.at == null
      ? ((byId('rpShare').hidden = true),
        rpNote(false),
        send({
          t: 'canShare',
          num: e,
        }))
      : game?.replay && ((game.replay.canShare = t.canShare), (byId('rpShare').hidden = !t.canShare), await fastForward(game, t.at)),
    (byId('rpLink').hidden = !!t.preview),
    t.preview &&
      (setReplaySpeed(t.speed || 1),
      (byId('rpNote').textContent =
        `Preview: ${t.preview.name} on a training dummy that ${needsAttackingDummy(t.preview.name, t.preview.k) ? 'attacks now and then, so you can see it answer' : 'never fights back'}. It plays on a loop; 0.5\xD7 slows it down.`)));
}
async function fastForward(e, t) {
  const n = e.replay,
    a = e.b,
    s = n.paused;
  ((n.paused = true), (n.seeking = true));
  try {
    for (; a.frame < t && !a.done && game === e;) {
      for (let l = 0; l < 900 && a.frame < t && !a.done; l++) {
        const r = a.frame;
        e.E.stepRanked(a, e.replay?.preview ? previewDummyInputs(a, e.inputs.get(r) || []) : e.inputs.get(r) || []);
      }
      (e.render(), await new Promise((l) => setTimeout(l, 0)));
    }
    e.audio?.update(true);
  } finally {
    ((n.seeking = false), (n.paused = s));
  }
}
let replaySeeking = false;
async function seekReplay(e) {
  const t = game,
    n = t?.replay;
  if (!(!n || !t.b || replaySeeking)) {
    ((e = Math.max(0, Math.min(n.end - 1, Math.round(e)))), (replaySeeking = true));
    try {
      (e >= t.b.frame && !t.ended
        ? await fastForward(t, e)
        : await playReplay(n.num, {
            at: e,
            r: n.r,
            paused: n.paused,
            speed: n.speed,
            canShare: !byId('rpShare').hidden,
          }),
        (byId('rpPlay').textContent = game?.replay?.paused ? '▶' : '❚❚'));
    } finally {
      replaySeeking = false;
    }
  }
}
addEventListener(
  'keydown',
  (e) => {
    !game?.replay ||
      !byId('shareModal').hidden ||
      e.target.closest?.('input, textarea, select') ||
      (e.key === 'ArrowLeft' || e.key === 'ArrowRight'
        ? (e.preventDefault(),
          e.stopPropagation(),
          seekReplay(game.b.frame + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 15 : 5) * 60))
        : e.key === ' ' && (e.preventDefault(), byId('rpPlay').click()));
  },
  true,
);
{
  const e = document.querySelector('.replaybar .rptrack');
  let t = null;
  window.rpDragging = () => t != null;
  const n = (a) => {
    const s = e.getBoundingClientRect();
    return Math.max(0, Math.min(1, (a.clientX - s.left) / s.width));
  };
  (e.addEventListener('pointerdown', (a) => {
    game?.replay && ((t = n(a)), e.setPointerCapture(a.pointerId), (byId('rpFill').style.width = `${t * 100}%`), a.preventDefault());
  }),
    e.addEventListener('pointermove', (a) => {
      const s = game?.replay;
      t == null ||
        !s ||
        ((t = n(a)),
        (byId('rpFill').style.width = `${t * 100}%`),
        (byId('rpTime').textContent = `${minutesText(Math.floor((t * s.end) / 60))} / ${minutesText(Math.floor(s.end / 60))}`));
    }),
    e.addEventListener('pointerup', () => {
      const a = game?.replay,
        s = t;
      ((t = null), a && s != null && seekReplay(s * a.end));
    }),
    e.addEventListener('pointercancel', () => {
      t = null;
    }));
}
function stepReplay(e, t, n) {
  const a = e.replay,
    s = e.b;
  (byId('vs').hidden || (t = 0), a.paused ? (t = 0) : ((a.acc = (a.acc || 0) + t * a.speed), (t = Math.floor(a.acc)), (a.acc -= t)));
  for (let l = 0; l < t && s.frame < a.end && !s.done; l++) {
    const r = s.frame;
    e.E.stepRanked(s, a.preview ? previewDummyInputs(s, e.inputs.get(r) || []) : e.inputs.get(r) || []);
  }
  if (a.preview && !e.ended && (s.done || s.frame >= a.end)) {
    ((e.ended = {
      preview: true,
    }),
      playReplay(0, {
        r: a.r,
        at: 0,
        preview: a.preview,
        speed: a.speed,
        looped: true,
      }));
    return;
  }
  if (
    (!e.ended &&
      (s.done || s.frame >= a.end) &&
      ((a.endedAt = s.frame),
      (e.ended = {
        num: a.num,
        winner: a.winner,
        side: -1,
        replay: true,
        surrender: a.surrender,
        timeout: a.timeout,
      }),
      a.winner != null && (s.winner?.side ?? null) !== a.winner && (e.bannerText = `${sideName(e.teams, a.winner).toUpperCase()} WIN!`),
      s.done || showEndCard()),
    s.done && e.ended)
  )
    for (let l = 0; l < Math.min(t, 3) && e.post < VICTORY_HOP_FRAMES + 600; l++) {
      try {
        s.step();
      } catch {
        e.post < END_CARD_FRAME && (e.post = END_CARD_FRAME - 1);
      }
      e.post++;
      const r = s.winner;
      (r &&
        !r.fainted &&
        e.post % 46 === 1 &&
        e.post < VICTORY_HOP_FRAMES &&
        (r.face(Math.PI / 2), r.play(r.sp?.anims?.Hop ? 'Hop' : 'Attack'), s.sfx('land', 0.45, r.x)),
        e.post === END_CARD_FRAME && showEndCard());
    }
  if (
    (e.audio?.update(a.speed > 1 || a.seeking),
    (!liteMode || (oddFrame ^= 1)) && e.render(),
    n - controlsDrawnAt > 250 && !window.rpDragging?.())
  ) {
    ((controlsDrawnAt = n), renderFieldEffects(e, s));
    const l = Math.min(1, s.frame / a.end);
    ((byId('rpFill').style.width = `${(l * 100).toFixed(1)}%`),
      (byId('rpTime').textContent = `${minutesText(Math.floor(s.frame / 60))} / ${minutesText(Math.floor(a.end / 60))}`));
  }
}
function setReplaySpeed(e) {
  (game?.replay && (game.replay.speed = e),
    byId('rpSpeed')
      .querySelectorAll('button')
      .forEach((t) => t.setAttribute('aria-pressed', String(+t.dataset.s === e))));
}
(byId('rpSpeed')
  .querySelectorAll('button')
  .forEach((e) => (e.onclick = () => setReplaySpeed(+e.dataset.s))),
  (byId('rpPlay').onclick = () => {
    const e = game?.replay;
    e &&
      ((e.paused = !e.paused),
      (byId('rpPlay').textContent = e.paused ? '▶' : '❚❚'),
      byId('rpPlay').setAttribute('aria-label', e.paused ? 'Play' : 'Pause'));
  }),
  (byId('rpAgain').onclick = () => {
    const e = game?.replay;
    e?.preview
      ? playReplay(0, {
          r: e.r,
          at: 0,
          preview: e.preview,
          speed: e.speed,
          looped: true,
        })
      : e && playReplay(e.num);
  }),
  (byId('rpLink').onclick = () => {
    const e = game?.replay;
    if (!e) return;
    const t = `${location.origin}/#replay=${e.num}`;
    (navigator.clipboard?.writeText(t) || Promise.reject()).then(
      () => toast('Link copied: anyone can watch this battle.'),
      () => toast(t),
    );
  }),
  (byId('rpClose').onclick = () => closeReplay()),
  (byId('replayBtn').onclick = () => {
    const e = game?.ended?.num;
    e && playReplay(e);
  }));
function closeReplay() {
  if ((leaveBattle(), renderBuilder(), socket?.readyState === 1 && me.name))
    me.room ? (show('room'), renderRoom()) : me.cup ? (show('cup'), renderCup()) : show('builder');
  else if (!socket || pendingWelcome) {
    const e = pendingWelcome;
    ((pendingWelcome = null), authRequest.then(() => showWelcome(e?.note)));
  } else show('loading');
}
let votes = null,
  voteCandidates = null;
const hoursMinutesLeft = (e) => {
  const t = Math.ceil(Math.max(0, e - Date.now()) / 6e4),
    n = Math.floor(t / 60),
    a = t % 60;
  return n ? `${n} h ${a} min` : `${a} min`;
};
((byId('voteBtn').onclick = async () => {
  if (!voteCandidates)
    try {
      voteCandidates = await fetch('/vote.json').then((e) => e.json());
    } catch {
      toast('The vote did not load. Try again.');
      return;
    }
  (byId('voteGen').options.length === 0 &&
    byId('voteGen').replaceChildren(
      new Option('All generations', ''),
      ...[...new Set(voteCandidates.map((e) => e.gen))].sort((e, t) => e - t).map((e) => new Option(`Generation ${e}`, e)),
    ),
    show('vote'),
    send({
      t: 'votes',
    }),
    renderVote());
}),
  (byId('voteBack').onclick = () => {
    (renderBuilder(), show('builder'));
  }));
for (const e of ['voteSearch', 'voteGen', 'voteSort'])
  byId(e).addEventListener(e === 'voteSearch' ? 'input' : 'change', () => renderVote());
function voteStateText() {
  const e = votes;
  if (!e) return 'Loading the votes…';
  if (!e.canVote) return 'Play one battle first: then you can vote.';
  const t = e.last && voteCandidates?.find((n) => n.id === e.last.mon)?.name;
  return Date.now() < e.next
    ? `You voted for ${t || 'a fighter'}. Your next vote in ${hoursMinutesLeft(e.next)}.`
    : t
      ? `Your vote is ready (last time: ${t}). Pick a fighter below.`
      : 'Your vote is ready: pick a fighter below.';
}
function renderVote() {
  if (!voteCandidates || document.body.dataset.screen !== 'vote') return;
  const e = votes?.tally || {},
    t = votes?.canVote && Date.now() >= (votes?.next || 0);
  ((byId('voteState').textContent = voteStateText()), byId('voteState').classList.toggle('ready', !!t));
  const n = voteCandidates
    .filter((c) => e[c.id] && !c.ranked)
    .sort((c, p) => e[p.id] - e[c.id])
    .slice(0, 5);
  byId('voteTop').replaceChildren(
    ...(n.length
      ? [
          el('b', '', 'Most wanted'),
          ...n.map((c, p) => {
            const u = el('span', 'vt'),
              h = new Image();
            return (
              (h.src = `/extra/vote/${c.id}.png`),
              (h.alt = ''),
              u.append(el('i', '', `#${p + 1}`), h, el('span', '', c.name), el('b', '', String(e[c.id]))),
              u
            );
          }),
        ]
      : [el('span', 'muted small', 'No votes yet: be the first.')]),
  );
  const a = byId('voteSearch').value.trim().toLowerCase(),
    s = byId('voteGen').value,
    l = byId('voteSort').value,
    r = false;
  let d = voteCandidates.filter(
    (c) =>
      (r || !c.ranked) && (!s || String(c.gen) === s) && (!a || c.name.toLowerCase().includes(a) || c.types.some((p) => p.startsWith(a))),
  );
  (l === 'votes'
    ? (d = d.slice().sort((c, p) => (e[p.id] || 0) - (e[c.id] || 0) || c.num - p.num))
    : l === 'name' && (d = d.slice().sort((c, p) => c.name.localeCompare(p.name))),
    byId('voteGrid').replaceChildren(
      ...d.map((c) => {
        const p = el('div', 'vcard' + (c.ranked ? ' inranked' : '') + (votes?.last?.mon === c.id ? ' mine' : '')),
          u = new Image();
        if (
          ((u.src = `/extra/vote/${c.id}.png`),
          (u.alt = ''),
          (u.loading = 'lazy'),
          (u.width = u.height = 96),
          p.append(u, el('b', '', c.name), el('span', 'muted small', `#${String(c.num).padStart(4, '0')} \xB7 ${c.types.join('/')}`)),
          c.ranked)
        )
          p.append(el('span', 'small inr', 'In ranked'));
        else {
          p.append(el('span', 'vcount', `${e[c.id] || 0} vote${e[c.id] === 1 ? '' : 's'}`));
          const h = el('button', t ? 'primary small' : 'small', 'Vote');
          ((h.type = 'button'),
            (h.disabled = !t),
            (h.onclick = () => {
              confirm(`Vote for ${c.name}? Your next vote comes in 24 hours.`) &&
                send({
                  t: 'vote',
                  mon: c.id,
                });
            }),
            p.append(h));
        }
        return p;
      }),
    ));
}
setInterval(() => {
  document.body.dataset.screen === 'vote' && votes && (byId('voteState').textContent = voteStateText());
}, 3e4);
const siteOrigin = location.origin,
  mostUsedMons = () =>
    Object.entries(me.mastery || {})
      .filter(([e, t]) => INFO[e] && t?.u > 0)
      .sort((e, t) => t[1].u - e[1].u || (t[1].k || 0) - (e[1].k || 0) || e[0].localeCompare(t[0]))
      .slice(0, 10)
      .map(([e]) => e);
let showcasePicks = [];
function renderShowcasePick() {
  const e = mostUsedMons(),
    t = byId('showcasePick'),
    n = me.showcase ? [me.showcase.ace, ...(me.showcase.favs || [])].filter((a) => e.includes(a)) : [];
  ((!showcasePicks.length || showcasePicks.some((a) => !e.includes(a))) && (showcasePicks = n.length ? n : e.slice(0, 4)),
    (byId('showcaseNote').textContent = e.length
      ? 'Tap up to four of your ten most-used fighters: the first is your Ace. Others see them on your card.'
      : 'Battle with your fighters first: your ten most-used can go on your card.'),
    t.replaceChildren(
      ...e.map((a) => {
        const s = el('button');
        s.type = 'button';
        const l = showcasePicks.indexOf(a);
        return (
          s.setAttribute('aria-pressed', String(l >= 0)),
          s.append(monImage(a), el('span', '', displayName(a))),
          l >= 0 && s.append(el('i', '', l === 0 ? 'ACE' : String(l + 1))),
          (s.onclick = () => {
            const r = showcasePicks.indexOf(a);
            if (r >= 0) showcasePicks.splice(r, 1);
            else if (showcasePicks.length < 4) showcasePicks.push(a);
            else {
              toast('Four at most: tap one to take it off first.');
              return;
            }
            (renderShowcasePick(),
              showcasePicks.length &&
                send({
                  t: 'showcase',
                  ace: showcasePicks[0],
                  favs: showcasePicks.slice(1),
                }));
          }),
          s
        );
      }),
    ));
}
byId('viewMyCard').onclick = () => openPlayerCard(me.name);
const openPlayerCard = (e) => {
  e &&
    send({
      t: 'playerCard',
      name: e,
    });
};
let shownCard = null;
const STAGE_ORDER = [2, 0, -1, 1, 3];
function cardTrainerSprite(e) {
  const t = document.createElement('canvas');
  t.className = 'pctrainer';
  const n = (a, s) => {
    ((t.width = 32), (t.height = s));
    const l = t.getContext('2d');
    ((l.imageSmoothingEnabled = false), l.drawImage(a, 0, 0, 32, s, 0, 0, 32, s));
  };
  if (e.doll && dollModule.paintDollStrip)
    try {
      const a = document.createElement('canvas');
      return (
        (a.width = dollModule.STRIP_W),
        (a.height = dollModule.STRIP_H),
        a.getContext('2d').putImageData(new ImageData(dollModule.paintDollStrip(e.doll), dollModule.STRIP_W, dollModule.STRIP_H), 0, 0),
        n(a, dollModule.STRIP_H),
        t
      );
    } catch {}
  return (
    loadImage(`/assets/trainers/${e.trainer || 'red'}.png`).then((a) => {
      a && n(a, a.height);
    }),
    t
  );
}
function runConfetti(e) {
  const t = ['#ffcb3d', '#ff5d8f', '#5ab4ff', '#7be07b', '#b98aff', '#ffffff', '#ff8a3d'],
    n = [];
  let a = 0,
    s = 0;
  const l = () => {
      const p = e.getBoundingClientRect(),
        u = Math.min(2, devicePixelRatio || 1);
      ((a = e.width = Math.round(p.width * u)), (s = e.height = Math.round(p.height * u)));
    },
    r = (p) =>
      n.push({
        x: Math.random(),
        y: p ? -Math.random() * 0.2 : Math.random(),
        v: 0.0012 + Math.random() * 0.0016,
        sway: Math.random() * 6.28,
        a: Math.random() * 6.28,
        spin: (Math.random() - 0.5) * 0.2,
        c: t[Math.floor(Math.random() * t.length)],
        w: 4 + Math.random() * 4,
      });
  for (let p = 0; p < 46; p++) r(false);
  const d = e.getContext('2d'),
    c = () => {
      if (!e.isConnected || e.closest('[hidden]')) return;
      (a || l(), d.clearRect(0, 0, a, s));
      const p = a / 600;
      for (const u of n)
        ((u.y += u.v),
          (u.sway += 0.03),
          (u.a += u.spin),
          u.y > 1.05 && ((u.y = -0.05), (u.x = Math.random())),
          d.save(),
          d.translate((u.x + Math.sin(u.sway) * 0.01) * a, u.y * s),
          d.rotate(u.a),
          (d.fillStyle = u.c),
          d.fillRect((-u.w * p) / 2, -u.w * p * 0.35, u.w * p, u.w * p * 0.7 * Math.abs(Math.cos(u.a * 1.7)) + p),
          d.restore());
      requestAnimationFrame(c);
    };
  requestAnimationFrame(() => {
    (l(), c());
  });
}
function cardStage(e) {
  const t = matchMedia('(prefers-reduced-motion: reduce)').matches,
    n = e.mons.filter((d) => INFO[d.key]),
    a = el('div', 'pcstage'),
    s = el('div', 'pcstagerow'),
    l = el('div', 'pcstats');
  if (
    (a.append(el('span', 'pchof', 'HALL OF FAME')),
    STAGE_ORDER.forEach((d, c) => {
      if (d < 0) {
        const m = el('div', 'pcstagetr');
        (m.append(cardTrainerSprite(e)), s.append(m));
        const f = el('div', 'pcstatmid');
        (f.append(e.emblem ? tierEmblem(e.emblem, true) : el('span', 'pcball')), l.append(f));
        return;
      }
      const p = n[d],
        u = el('div', 'pcstagemon'),
        h = el('div', 'pcstat' + (d === 0 ? ' ace' : ''));
      if (p) {
        (u.append(teamSprite(p.key, !t, false, null, c * 260)),
          p.color && h.style.setProperty('--mastery', p.color),
          d === 0 && h.append(el('span', 'lbl', e.chosen ? 'ACE' : 'MOST USED')),
          h.append(el('b', '', displayName(p.key))));
        const m = winStars(p.wins);
        (m && h.append(el('span', `wstars s${m}`, '★'.repeat(m))),
          h.append(
            el('strong', '', p.winRate == null ? 'NEW' : `${p.winRate}% WINS`),
            el('span', 'muted', `${p.uses} battle${p.uses === 1 ? '' : 's'} \xB7 ${p.kos} K.O.${p.kos === 1 ? '' : 's'}`),
            el('span', 'tierlbl', p.tier ? `${p.tier} mastery` : 'No mastery yet'),
          ));
      }
      (s.append(u), l.append(h));
    }),
    !t)
  ) {
    const d = document.createElement('canvas');
    ((d.className = 'pcconfetti'), d.setAttribute('aria-hidden', 'true'), a.prepend(d), runConfetti(d));
  }
  a.append(s);
  const r = document.createDocumentFragment();
  return (r.append(a, n.length ? l : el('p', 'muted center', 'No battles yet.')), r);
}
function showPlayerCard(e) {
  shownCard = e;
  const t = byId('pcard'),
    n = el('div', 'pcplate'),
    a = el('h2'),
    s = el('span', '', e.name);
  (applyNameColor(s, e.look), a.append(s), n.append(a));
  const l = el('div', 'pcwho');
  (appendLeagueTags(l, [e]),
    e.title && l.append(el('span', 'ptitle', e.title)),
    appendCupEmblems(l, e.trophies),
    appendPlacings(l, e.placings),
    l.append(el('span', 'muted small', `${e.battles} battle${e.battles === 1 ? '' : 's'}`)),
    n.append(l),
    e.record &&
      e.record.wins + e.record.losses > 0 &&
      n.append(
        el(
          'div',
          'small pcrec',
          `Ranked, all time: ${e.record.wins}\u2013${e.record.losses} \xB7 ${winPercent(e.record.wins, e.record.losses)}%`,
        ),
      ),
    e.vsYou && e.vsYou.w + e.vsYou.l > 0
      ? n.append(
          el(
            'div',
            'small pcvs',
            `You vs ${e.name}: ${e.vsYou.w} win${e.vsYou.w === 1 ? '' : 's'}, ${e.vsYou.l} loss${e.vsYou.l === 1 ? '' : 'es'}`,
          ),
        )
      : e.vsYou && n.append(el('div', 'muted small pcvs', `You haven't battled ${e.name} yet.`)));
  const r = el('div', 'pcfmts');
  for (const d of e.formats) {
    const c = el('div', 'pcfmt'),
      p = el('span', 'tier', d.rank);
    ((p.dataset.tier = d.tier),
      c.append(el('b', '', formatName(d.format)), p, el('span', 'muted', `${d.wins}\u2013${d.losses}`)),
      r.append(c));
  }
  (e.formats.length || r.append(el('span', 'muted small', 'No ranked battles yet.')),
    t.replaceChildren(cardStage(e), n, r),
    (byId('cardModal').hidden = false),
    byId('pcClose').focus({
      preventScroll: true,
    }));
}
((byId('pcClose').onclick = () => (byId('cardModal').hidden = true)),
  (byId('pcLink').onclick = async () => {
    if (!shownCard) return;
    const e = `${siteOrigin}/p/${encodeURIComponent(shownCard.name)}`;
    try {
      (await navigator.clipboard.writeText(e), toast('Link copied.'));
    } catch {
      prompt("The card's link:", e);
    }
  }));
const loadImage = (e) =>
  new Promise((t) => {
    const n = new Image();
    ((n.onload = () => t(n)), (n.onerror = () => t(null)), (n.src = e));
  });
async function makeCardPicture(e) {
  const a = document.createElement('canvas');
  ((a.width = 1080), (a.height = 1350));
  const s = a.getContext('2d'),
    l = s.createLinearGradient(0, 0, 1080, 1350);
  (l.addColorStop(0, '#22284a'),
    l.addColorStop(1, '#0b0d16'),
    (s.fillStyle = l),
    s.fillRect(0, 0, 1080, 1350),
    (s.imageSmoothingEnabled = false),
    (s.textBaseline = 'alphabetic'));
  const r = (g, $) => `${g} ${$}px Rubik, system-ui, sans-serif`,
    d = await loadImage(e.doll ? dollUrl(e.doll) : faceUrl(e.trainer || 'red'));
  (d && ((s.imageSmoothingEnabled = false), s.drawImage(d, 60, 60, 170, 170)),
    (s.fillStyle = '#ffffff'),
    (s.font = r(900, 76)),
    s.fillText(e.name, 260, 150, 760),
    (s.fillStyle = '#c4cbe4'),
    (s.font = r(500, 34)),
    s.fillText(
      [
        e.title,
        `${e.battles} battle${e.battles === 1 ? '' : 's'}`,
        e.record?.wins + e.record?.losses > 0
          ? `${e.record.wins}\u2013${e.record.losses} ranked (${winPercent(e.record.wins, e.record.losses)}%)`
          : '',
      ]
        .filter(Boolean)
        .join(' · '),
      262,
      205,
      760,
    ));
  let c = 300;
  s.font = r(700, 34);
  for (const g of e.formats.slice(0, 3))
    ((s.fillStyle = '#d6f531'),
      s.fillText(formatName(g.format), 60, c),
      (s.fillStyle = '#ffffff'),
      s.fillText(`${g.rank} \xB7 ${g.wins}\u2013${g.losses}`, 300, c),
      (c += 52));
  const p = Math.max(c + 10, 340),
    u = async (g, $, A, w) => {
      const x = INFO[g.key],
        E = await loadImage(`/assets/portraits/${x.dex}_Normal.png`);
      if (E) {
        s.drawImage(E, $, A, w, w);
        return;
      }
      const I = x.icon && (await loadImage('/' + x.icon.file));
      I && s.drawImage(I, 0, 0, x.icon.w, x.icon.h, $, A, w, w);
    },
    h = (g, $, A, w, x) => {
      ((s.fillStyle = 'rgba(255,255,255,.06)'),
        (s.strokeStyle = x || 'rgba(255,255,255,.15)'),
        (s.lineWidth = 6),
        s.beginPath(),
        s.roundRect(g, $, A, w, 24),
        s.fill(),
        s.stroke());
    },
    m = (g, $, A, w, x) => {
      s.textAlign = x;
      const E = w ? 420 : 255;
      ((s.fillStyle = '#ffffff'),
        (s.font = r(800, w ? 46 : 36)),
        s.fillText(displayName(g.key), $, A, E),
        (s.fillStyle = g.color || '#c4cbe4'),
        (s.font = r(700, w ? 34 : 28)),
        s.fillText(g.tier ? `${g.tier} mastery` : 'No mastery yet', $, A + (w ? 52 : 42), E),
        (s.fillStyle = '#c4cbe4'),
        (s.font = r(500, w ? 30 : 26)),
        s.fillText(`${g.uses} battle${g.uses === 1 ? '' : 's'} \xB7 ${g.kos} K.O.${g.kos === 1 ? '' : 's'}`, $, A + (w ? 96 : 80), E),
        s.fillText(g.winRate == null ? 'Win rate: new' : `${g.winRate}% wins`, $, A + (w ? 136 : 116), E),
        (s.textAlign = 'left'));
    },
    f = (g, $, A, w) => {
      const x = winStars(g.wins);
      x &&
        ((s.textAlign = 'right'),
        (s.font = r(900, w ? 52 : 34)),
        (s.lineWidth = 6),
        (s.strokeStyle = '#3a2a00'),
        s.strokeText('★'.repeat(x), $, A),
        (s.fillStyle = x === 3 ? '#fff1a8' : '#ffd24a'),
        s.fillText('★'.repeat(x), $, A),
        (s.textAlign = 'left'));
    },
    [y, ...k] = e.mons.filter((g) => INFO[g.key]);
  y &&
    (h(60, p, 470, 690, y.color),
    (s.fillStyle = '#d6f531'),
    (s.font = r(900, 30)),
    (s.textAlign = 'center'),
    s.fillText(e.chosen ? 'ACE' : 'MOST USED', 295, p + 48),
    (s.textAlign = 'left'),
    await u(y, 105, p + 70, 380),
    m(y, 295, p + 500, true, 'center'),
    f(y, 508, p + 60, true));
  for (const [g, $] of k.slice(0, 3).entries()) {
    const A = p + g * 275;
    (h(560, A, 460, 255, $.color), await u($, 580, A + 52, 150), m($, 750, A + 70, false, 'left'), f($, 1e3, A + 38, false));
  }
  return (
    (s.fillStyle = '#d6f531'),
    (s.font = r(900, 40)),
    s.fillText('PIXELMON BATTLE', 60, 1280, 400),
    (s.fillStyle = '#c4cbe4'),
    (s.font = r(500, 30)),
    s.fillText(siteOrigin.replace('https://', '') + '/p/' + e.name, 480, 1278),
    new Promise((g) => a.toBlob(g, 'image/png'))
  );
}
byId('pcShare').onclick = async () => {
  if (!shownCard) return;
  const e = await makeCardPicture(shownCard);
  if (!e) {
    toast('The picture could not be made.');
    return;
  }
  const t = new File([e], `${shownCard.name.replace(/[^\w-]+/g, '_')}_PB_Ranked.png`, {
    type: 'image/png',
  });
  if (
    navigator.canShare?.({
      files: [t],
    }) &&
    matchMedia('(pointer: coarse)').matches
  )
    try {
      await navigator.share({
        files: [t],
        title: `${shownCard.name} on Pixelmon Battle`,
      });
      return;
    } catch {}
  const n = document.createElement('a');
  ((n.href = URL.createObjectURL(e)),
    (n.download = t.name),
    document.body.append(n),
    n.click(),
    n.remove(),
    setTimeout(() => URL.revokeObjectURL(n.href), 4e3));
};
{
  const e = new URLSearchParams(location.search).get('p');
  e &&
    fetch(`/api/player/${encodeURIComponent(e)}`)
      .then((t) => (t.ok ? t.json() : null))
      .then((t) => {
        t ? showPlayerCard(t) : toast(`No player called ${e}.`);
      })
      .catch(() => {});
}
const siteHost = location.host,
  MAX_CLIP_SECONDS = 180;
let shareWhenAllowed = false,
  videoJob = null;
const rpNote = (e) => {
  byId('rpNote').textContent = e
    ? '⏳ Replays are deleted 24 hours after the battle. Want to keep this one? Download it with Share video.'
    : 'Replays are deleted 24 hours after the battle.';
};
function onCanShare(e) {
  const t = game?.replay;
  !t ||
    t.num !== e.num ||
    ((byId('rpShare').hidden = !e.ok),
    rpNote(e.ok),
    shareWhenAllowed && ((shareWhenAllowed = false), e.ok ? shareVideo() : toast('Only the players in a battle can make a video of it.')));
}
((byId('rpShare').onclick = () => shareVideo()),
  (byId('endShareBtn').onclick = () => {
    const e = game?.ended?.num;
    e &&
      (byId('askRematchBtn').hidden ||
        send({
          t: 'rematchNo',
        }),
      (shareWhenAllowed = true),
      playReplay(e));
  }));
const segButtons = (e) => byId(e).querySelectorAll('button'),
  segValue = (e) => [...segButtons(e)].find((t) => t.getAttribute('aria-pressed') === 'true')?.dataset.v;
for (const e of ['shShape', 'shPart'])
  segButtons(e).forEach(
    (t) =>
      (t.onclick = () => {
        (segButtons(e).forEach((n) => n.setAttribute('aria-pressed', String(n === t))),
          (byId('shSeg').hidden = segValue('shPart') !== 'seg'),
          byId('shSeg').hidden || buildTimeline());
      }),
  );
function shareVideo() {
  const e = game?.replay;
  if (!e) return;
  const t = Math.ceil(e.end / 60);
  byId('shAllLen').textContent = minutesText(t);
  const n = innerWidth > innerHeight;
  (segButtons('shShape').forEach((a) => a.setAttribute('aria-pressed', String(a.dataset.v === (n ? 'h' : 'v')))),
    timeline.num !== e.num &&
      ((timeline.num = null),
      (timeline.len = t),
      (timeline.a = 0),
      (timeline.z = Math.min(t, 30)),
      (timeline.head = 0),
      byId('tlThumbs').replaceChildren()),
    segButtons('shPart').forEach((a) => a.setAttribute('aria-pressed', String(a.dataset.v === 'all'))),
    (byId('shSeg').hidden = true),
    (byId('shSetup').hidden = false),
    (byId('shWork').hidden = true),
    (byId('shDone').hidden = true),
    (byId('shareModal').hidden = false));
}
((byId('shCancel').onclick = byId('shClose').onclick =
  () => {
    byId('shareModal').hidden = true;
  }),
  (byId('shStop').onclick = () => videoJob?.stop(true)),
  (byId('shGo').onclick = async () => {
    const e = game?.replay;
    if (!e) return;
    const t = segValue('shPart') !== 'seg',
      n = t ? 0 : timeline.a * 60,
      a = t ? 1 / 0 : timeline.z * 60;
    ((byId('shSetup').hidden = true),
      (byId('shWork').hidden = false),
      (byId('shStatus').textContent = 'Getting the battle ready…'),
      (byId('shFill').style.width = '0%'),
      unlockAudio());
    try {
      await recordVideo(e.num, segValue('shShape'), n, a);
    } catch (s) {
      (quietSpeakers(false),
        game?.replay && (game.replay.seeking = false),
        (byId('shareModal').hidden = true),
        toast(`The video could not be made: ${s.message || s}`));
    }
  }));
const timeline = {
    num: null,
    len: 0,
    a: 0,
    z: 30,
    head: 0,
    thumbs: [],
    kos: [],
    every: 2,
  },
  parseClockTime = (e) => {
    const t = /^(\d{1,2}):?(\d{2})$/.exec(String(e).trim()) || /^(\d{1,3})$/.exec(String(e).trim());
    return t ? (t[2] != null ? +t[1] * 60 + +t[2] : +t[1]) : null;
  };
async function buildTimeline() {
  const e = game?.replay;
  if (!e || timeline.num === e.num) return renderTimeline();
  ((byId('tlLoad').hidden = false), byId('tlStrip').classList.add('loading'));
  const t = e.num,
    n = await openReplayAt(t, 0),
    a = n.b,
    s = timeline.every * 60;
  ((n.replay.seeking = true), (timeline.thumbs = []), (timeline.kos = []), frameSource(n));
  const l = () => {
    const d = document.createElement('canvas');
    ((d.width = 320), (d.height = 180), d.getContext('2d').drawImage(frameSource(n), 0, 0, 320, 180), timeline.thumbs.push(d));
  };
  let r = a.fighters.filter((d) => d.fainted).length;
  for (n.render(), l(); a.frame < e.end && !a.done;) {
    for (let d = 0; d < s && a.frame < e.end && !a.done; d++) {
      const c = a.frame;
      n.E.stepRanked(a, n.inputs.get(c) || []);
      const p = a.fighters.filter((u) => u.fainted).length;
      (p > r && timeline.kos.push(a.frame / 60), (r = p));
    }
    (n.render(), l(), timeline.thumbs.length % 10 === 0 && (await nextFrame()));
  }
  (n.audio?.update(true),
    (n.replay.seeking = false),
    await openReplayAt(t, 0),
    (byId('rpPlay').textContent = '▶'),
    byId('rpPlay').setAttribute('aria-label', 'Play'),
    (timeline.num = t),
    (byId('tlLoad').hidden = true),
    byId('tlStrip').classList.remove('loading'),
    byId('tlThumbs').replaceChildren(),
    renderTimeline());
}
const timelineWidth = () => byId('tlStrip').clientWidth;
function renderTimeline() {
  const e = timeline.len || 1,
    t = timelineWidth(),
    n = Math.max(1, Math.floor(t / 64));
  byId('tlThumbs').childElementCount !== n &&
    timeline.thumbs.length &&
    byId('tlThumbs').replaceChildren(
      ...Array.from(
        {
          length: n,
        },
        (c, p) => {
          const u = document.createElement('canvas');
          ((u.width = 160), (u.height = 90));
          const h = timeline.thumbs[Math.min(timeline.thumbs.length - 1, Math.floor((((p + 0.5) / n) * e) / timeline.every))];
          return (h && u.getContext('2d').drawImage(h, 0, 0, 160, 90), u);
        },
      ),
    );
  const a = e > 300 ? 60 : e > 120 ? 30 : 15,
    s = [];
  for (let c = 0; c <= e; c += a) {
    const p = el('span', '', minutesText(c));
    ((p.style.left = `${(c / e) * 100}%`), s.push(p));
  }
  (byId('tlRuler').replaceChildren(...s),
    byId('tlMarks').replaceChildren(
      ...timeline.kos.map((c) => {
        const p = el('i', '', '▼');
        return ((p.style.left = `${(c / e) * 100}%`), (p.title = `Knockout at ${minutesText(Math.floor(c))}`), p);
      }),
    ));
  const l = byId('tlSel');
  ((l.style.left = `${(timeline.a / e) * 100}%`),
    (l.style.width = `${((timeline.z - timeline.a) / e) * 100}%`),
    (byId('tlHead').style.left = `${(timeline.head / e) * 100}%`),
    document.activeElement !== byId('tlStart') && (byId('tlStart').value = minutesText(timeline.a)),
    document.activeElement !== byId('tlEnd') && (byId('tlEnd').value = minutesText(timeline.z)));
  const r = timeline.z - timeline.a;
  ((byId('tlLen').textContent = `${r} s${r > 60 ? ' · too long for Snapchat' : ''}`), byId('tlLen').classList.toggle('warn', r > 60));
  const d = timeline.thumbs[Math.min(timeline.thumbs.length - 1, Math.round(timeline.head / timeline.every))];
  (d && byId('tlPrev').getContext('2d').drawImage(d, 0, 0, 480, 270), (byId('tlAt').textContent = minutesText(Math.floor(timeline.head))));
}
function setClipRange(e, t, n) {
  const a = timeline.len;
  if (((e = Math.round(e)), (t = Math.round(t)), n)) {
    const s = timeline.z - timeline.a;
    ((e = Math.max(0, Math.min(a - s, e))), (t = e + s));
  } else
    ((e = Math.max(0, Math.min(a - 1, e))),
      (t = Math.max(e + 1, Math.min(a, t))),
      t - e > MAX_CLIP_SECONDS && (n === false ? (e = t - MAX_CLIP_SECONDS) : (t = e + MAX_CLIP_SECONDS)));
  ((timeline.a = e), (timeline.z = t), renderTimeline());
}
{
  let e = null;
  const t = (l) => ((l - byId('tlStrip').getBoundingClientRect().left) / timelineWidth()) * timeline.len;
  (byId('tlStrip').addEventListener('pointerdown', (l) => {
    if (!timeline.num) return;
    const r = l.target.closest('.tlh'),
      d = l.target.closest('#tlSel');
    ((e = r
      ? {
          kind: r.classList.contains('l') ? 'a' : 'z',
        }
      : d
        ? {
            kind: 'move',
            off: t(l.clientX) - timeline.a,
          }
        : {
            kind: 'head',
          }),
      e.kind === 'head' && ((timeline.head = Math.max(0, Math.min(timeline.len, t(l.clientX)))), renderTimeline()),
      byId('tlStrip').setPointerCapture(l.pointerId),
      l.preventDefault());
  }),
    byId('tlStrip').addEventListener('pointermove', (l) => {
      if (!e) return;
      const r = t(l.clientX);
      e.kind === 'move'
        ? setClipRange(r - e.off, 0, true)
        : e.kind === 'a'
          ? (setClipRange(r, timeline.z, false), (timeline.head = timeline.a), renderTimeline())
          : e.kind === 'z'
            ? (setClipRange(timeline.a, r), (timeline.head = timeline.z), renderTimeline())
            : ((timeline.head = Math.max(0, Math.min(timeline.len, r))), renderTimeline());
    }));
  const n = () => {
    e = null;
  };
  (byId('tlStrip').addEventListener('pointerup', n), byId('tlStrip').addEventListener('pointercancel', n));
  const a = (l, r) => {
    const d = (l.key === 'ArrowRight' ? 1 : l.key === 'ArrowLeft' ? -1 : 0) * (l.shiftKey ? 5 : 1);
    d &&
      (l.preventDefault(),
      l.stopPropagation(),
      r === 'a'
        ? setClipRange(timeline.a + d, timeline.z, false)
        : r === 'z'
          ? setClipRange(timeline.a, timeline.z + d)
          : setClipRange(timeline.a + d, 0, true));
  };
  byId('tlSel').addEventListener('keydown', (l) =>
    a(l, l.target.classList.contains('l') ? 'a' : l.target.classList.contains('r') ? 'z' : 'move'),
  );
  const s = (l, r) => {
    ((l.onchange = () => {
      const d = parseClockTime(l.value);
      if (d == null) return renderTimeline();
      r === 'a' ? setClipRange(d, Math.max(timeline.z, d + 1)) : setClipRange(timeline.a, d);
    }),
      (l.onkeydown = (d) => {
        d.key === 'Enter' && l.blur();
      }),
      (l.onblur = () => l.onchange()));
  };
  (s(byId('tlStart'), 'a'),
    s(byId('tlEnd'), 'z'),
    addEventListener('resize', () => {
      byId('shSeg').hidden || (byId('tlThumbs').replaceChildren(), renderTimeline());
    }));
}
const frameSource = (e) => (e?.render?.is3d && e.render.still ? e.render.still() : byId('c')),
  videoMimeType = () =>
    ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((e) =>
      window.MediaRecorder?.isTypeSupported?.(e),
    ),
  nextFrame = () => new Promise((e) => requestAnimationFrame(e));
async function openReplayAt(e, t) {
  await playReplay(e);
  for (let l = 0; l < 900 && !(game?.replay?.num === e && game.b && byId('vs').hidden); l++) await nextFrame();
  const n = game;
  if (!n?.b || !byId('vs').hidden) throw new Error('the replay did not load');
  if ((n.view3d ?? wants3d()) && n.E.makeBridge3D && !n.dbl) {
    for (let l = 0; l < 1200 && game === n && !n.render?.is3d; l++) await nextFrame();
    (n.render?.ready && (await Promise.race([n.render.ready(), new Promise((l) => setTimeout(l, 2e4))])), frameSource(n));
  }
  const a = n.replay,
    s = n.b;
  for (a.paused = true, a.speed = 1, setReplaySpeed(1), a.seeking = true; s.frame < Math.min(t, a.end - 1) && !s.done;) {
    for (let l = 0; l < 900 && s.frame < t && !s.done; l++) {
      const r = s.frame;
      n.E.stepRanked(s, n.replay?.preview ? previewDummyInputs(s, n.inputs.get(r) || []) : n.inputs.get(r) || []);
    }
    (n.render(), await nextFrame());
  }
  return (n.audio?.update(true), (a.seeking = false), n);
}
async function recordVideo(e, t, n, a) {
  const s = videoMimeType();
  if (!s) throw new Error('this browser cannot record video (try Chrome or Safari)');
  const l = await openReplayAt(e, n),
    r = l.replay,
    d = l.b,
    c = Math.min(a, r.end),
    p = t === 'v' ? 1080 : 1920,
    u = t === 'v' ? 1920 : 1080,
    h = byId('shCanvas');
  ((h.width = p), (h.height = u));
  const m = h.getContext('2d'),
    f =
      TURNED_VIEW_ENABLED && t === 'v' && l.E.makeTurnedView
        ? (() => {
            const R = document.createElement('canvas');
            return {
              c: R,
              r: l.E.makeTurnedView(R, d, {
                bottom: 0,
                viewer: () => -1,
                winner: () => r.winner,
                bannerText: () => l.bannerText,
              }),
            };
          })()
        : null,
    y = [0, 1].map((R) => sideName(l.teams, R)),
    k = `${y[0]} vs ${y[1]}`,
    g = `${MODE_NAMES[r.r.mode || 'ranked'] || 'Ranked'} ${formatName(l.format)}`,
    $ = audioTap(),
    A = h.captureStream(30);
  $?.stream.getAudioTracks().forEach((R) => A.addTrack(R));
  const w = new MediaRecorder(A, {
      mimeType: s,
      videoBitsPerSecond: 8e6,
    }),
    x = [];
  w.ondataavailable = (R) => R.data.size && x.push(R.data);
  let E = false,
    I = false;
  videoJob = {
    stop: (R) => {
      ((I = !!R), (E = true));
    },
  };
  const B = (R, U, Y) => drawTitleCard(m, p, u, R, U, Y);
  (w.start(500), quietSpeakers(true));
  const O = async (R, U) => {
    const Y = performance.now();
    for (; !E && performance.now() - Y < R;) (U((performance.now() - Y) / R), await nextFrame());
  };
  (await O(1500, (R) => B(k, g, R)), (r.paused = false));
  const H = d.frame,
    ne = (c === 1 / 0 || c >= r.end ? r.end + 300 : c) - H;
  for (; !E;) {
    drawVideoFrame(m, p, u, t, k, g, f);
    const R = d.frame - H;
    if (
      ((byId('shFill').style.width = `${Math.min(100, (R / ne) * 100).toFixed(1)}%`),
      (byId('shStatus').textContent = `Recording ${minutesText(Math.floor(R / 60))} / ${minutesText(Math.ceil(ne / 60))}`),
      d.frame >= c ||
        (c >= r.end && l.ended && (l.post || 0) >= END_CARD_FRAME + 60) ||
        (c >= r.end && d.frame >= r.end && !d.done && l.ended))
    )
      break;
    await nextFrame();
  }
  ((r.paused = true), await O(2500, (R) => B('Play free', siteHost, R)));
  const q = new Promise((R) => (w.onstop = R));
  if ((w.stop(), await q, $?.close(), quietSpeakers(false), (videoJob = null), I)) {
    byId('shareModal').hidden = true;
    return;
  }
  const j = s.includes('mp4') ? 'mp4' : 'webm',
    T = new Blob(x, {
      type: s.split(';')[0],
    });
  offerVideo(
    new File([T], `pb-battle-${e}.${j}`, {
      type: T.type,
    }),
    e,
    k,
  );
}
const logoImage = new Image();
logoImage.src = '/branding/logo_160.png';
function drawVideoFrame(e, t, n, a, s, l, r) {
  if (r) {
    (r.r(), e.drawImage(r.c, 0, 0, t, n));
    return;
  }
  const d = frameSource(game);
  if (a === 'h') {
    e.drawImage(d, 0, 0, t, n);
    const h = n / 1080,
      m = 52 * h,
      f = 26 * h,
      y = n - m - 24 * h;
    (e.save(),
      (e.globalAlpha = 0.7),
      logoImage.complete && e.drawImage(logoImage, f, y, m, m),
      (e.font = `800 ${Math.round(24 * h)}px Barlow, sans-serif`),
      (e.textAlign = 'left'),
      (e.textBaseline = 'middle'),
      (e.lineJoin = 'round'),
      (e.strokeStyle = 'rgba(11,13,22,0.9)'),
      (e.lineWidth = 6 * h),
      e.strokeText(siteHost, f + m + 12 * h, y + m / 2),
      (e.fillStyle = '#fff'),
      e.fillText(siteHost, f + m + 12 * h, y + m / 2),
      e.restore());
    return;
  }
  const c = e.createLinearGradient(0, 0, 0, n);
  (c.addColorStop(0, '#1d1a3c'), c.addColorStop(0.5, '#0b0a15'), c.addColorStop(1, '#1d1a3c'), (e.fillStyle = c), e.fillRect(0, 0, t, n));
  const p = Math.round((t * d.height) / d.width),
    u = Math.round((n - p) / 2);
  ((e.textAlign = 'center'),
    (e.fillStyle = '#d6f531'),
    (e.font = 'italic 800 46px "Barlow Condensed", sans-serif'),
    e.fillText(l.toUpperCase(), t / 2, u - 210),
    drawFittedTitle(e, s.toUpperCase(), t / 2, u - 110, t - 80, 92, '#ffffff'),
    e.drawImage(d, 0, u, t, p),
    (e.fillStyle = '#d6f531'),
    e.fillRect(0, u - 6, t, 6),
    e.fillRect(0, u + p, t, 6),
    logoImage.complete && e.drawImage(logoImage, t / 2 - 60, u + p + 120, 120, 120),
    (e.fillStyle = '#ffffff'),
    (e.font = 'italic 800 64px "Barlow Condensed", sans-serif'),
    e.fillText('PIXELMON BATTLE', t / 2, u + p + 320),
    (e.fillStyle = '#c9c3ef'),
    (e.font = '600 40px Barlow, sans-serif'),
    e.fillText(`Play free: ${siteHost}`, t / 2, u + p + 385));
}
function drawFittedTitle(e, t, n, a, s, l, r) {
  e.font = `italic 900 ${l}px "Barlow Condensed", sans-serif`;
  const d = e.measureText(t).width;
  (d > s && (e.font = `italic 900 ${Math.floor((l * s) / d)}px "Barlow Condensed", sans-serif`),
    (e.fillStyle = r),
    (e.textAlign = 'center'),
    e.fillText(t, n, a));
}
function drawTitleCard(e, t, n, a, s, l) {
  const r = e.createLinearGradient(0, 0, t, n);
  (r.addColorStop(0, '#2c2862'),
    r.addColorStop(1, '#0b0a15'),
    (e.fillStyle = r),
    e.fillRect(0, 0, t, n),
    (e.fillStyle = '#d6f531'),
    e.save(),
    e.translate(t / 2, n / 2),
    e.rotate(-0.05),
    e.fillRect(-t, -6, t * 2, 12),
    e.restore(),
    (e.globalAlpha = Math.min(1, 0.55 + l * 3)));
  const d = Math.min(t, n) / 1080;
  (logoImage.complete && e.drawImage(logoImage, t / 2 - 90 * d, n / 2 - 330 * d, 180 * d, 180 * d),
    drawFittedTitle(e, a.toUpperCase(), t / 2, n / 2 - 40 * d, t - 120, 120 * d, '#ffffff'),
    (e.fillStyle = '#d6f531'),
    (e.font = `italic 800 ${Math.round(56 * d)}px "Barlow Condensed", sans-serif`),
    (e.textAlign = 'center'),
    e.fillText(s, t / 2, n / 2 + 110 * d),
    (e.fillStyle = '#c9c3ef'),
    (e.font = `600 ${Math.round(44 * d)}px Barlow, sans-serif`),
    e.fillText(siteHost, t / 2, n / 2 + 200 * d),
    (e.globalAlpha = 1));
}
function offerVideo(e, t, n) {
  const a = `${location.origin}/#replay=${t}`,
    s = `${n} in Pixelmon Battle \u2694\uFE0F Play free: ${siteHost}`,
    l = byId('shVideo');
  (l.src && URL.revokeObjectURL(l.src),
    (l.src = URL.createObjectURL(e)),
    (byId('shCaption').textContent = s),
    (byId('shDownload').href = l.src),
    (byId('shDownload').download = e.name));
  const r = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${n} in Pixelmon Battle \u2694\uFE0F`)}&url=${encodeURIComponent(a)}`;
  document.querySelectorAll('.shplat .pl').forEach(
    (p) =>
      (p.onclick = () => {
        (byId('shDownload').click(),
          navigator.clipboard?.writeText(s).catch(() => {}),
          window.open(p.dataset.url || r, '_blank', 'noopener'),
          toast(`Video downloaded and caption copied: pick ${e.name} on ${p.textContent} and paste the caption.`));
      }),
  );
  const d = navigator.canShare?.({
      files: [e],
    }),
    c = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  ((byId('shShare').hidden = !d),
    (byId('shShare').textContent = c ? 'Share to TikTok, Instagram, YouTube, Snapchat…' : 'More (AirDrop, Mail…)'),
    (byId('shShare').className = c ? 'primary' : 'ghost'),
    (document.querySelector('.shplat').hidden = c && d),
    (document.querySelector('.shplat-hint').hidden = c && d),
    (byId('shShare').onclick = () =>
      navigator
        .share({
          files: [e],
          title: 'Pixelmon Battle battle',
          text: s,
        })
        .catch(() => {})),
    (byId('shCopy').onclick = () =>
      (navigator.clipboard?.writeText(s) || Promise.reject()).then(
        () => toast('Caption copied.'),
        () => toast(s),
      )),
    (byId('shWork').hidden = true),
    (byId('shDone').hidden = false),
    e.type.includes('webm') && toast('Saved as WebM: Instagram and TikTok want MP4. Chrome (126+) or Safari makes MP4.'));
}
((byId('historyBtn').onclick = () => {
  (byId('historyList').replaceChildren(el('p', 'muted', 'Loading…')),
    (byId('historyModal').hidden = false),
    send({
      t: 'history',
    }));
}),
  (byId('historyClose').onclick = () => (byId('historyModal').hidden = true)));
function renderHistory(e) {
  const t = byId('historyList');
  if (!e.length) {
    t.replaceChildren(el('p', 'muted', 'No finished battles yet.'));
    return;
  }
  t.replaceChildren(
    ...e.map((n) => {
      const a = el('div', 'hrow ' + (n.won ? 'won' : 'lost')),
        s = new Image();
      ((s.src = faceUrl(n.oppTrainer || 'blue')), (s.alt = ''), (s.onerror = () => s.remove()));
      const l = new Date(n.started),
        r =
          l.toDateString() === new Date().toDateString()
            ? l.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })
            : l.toLocaleDateString([], {
                day: 'numeric',
                month: 'short',
              }),
        d = el('div', 'hinfo');
      d.append(
        el('b', '', `${n.won ? 'Won' : 'Lost'} vs ${n.opp || 'Trainer'}`),
        el('span', 'muted small', `${MODE_NAMES[n.mode] || 'Ranked'} ${formatName(n.format)} \xB7 ${r}`),
      );
      const c = el('button', n.replay ? '' : 'ghost', n.replay ? 'Watch' : 'No replay');
      return (
        (c.disabled = !n.replay),
        n.replay ? (c.onclick = () => playReplay(n.num)) : (c.title = 'Played before replays were kept'),
        a.append(s, d, c),
        a
      );
    }),
  );
}
((byId('rematchBtn').onclick = () => {
  if (game?.local?.adv) {
    (leaveBattle(), adventure?.open());
    return;
  }
  if (game?.local) {
    (leaveBattle(), towerUI.open());
    return;
  }
  if (!lastBattleSetup || game?.replay) {
    byId('menuBtn').click();
    return;
  }
  (leaveBattle(),
    unlockAudio(),
    (format = lastBattleSetup.format),
    (randomTeams = !!lastBattleSetup.random),
    lastBattleSetup.mode !== 'practice' && showSearching(randomTeams ? void 0 : lastBattleSetup.team.mons),
    send({
      t: 'queue',
      format: lastBattleSetup.format,
      mode: lastBattleSetup.mode,
      level: lastBattleSetup.level,
      arena: arena,
      ban: bannedArena,
      random: randomTeams,
      ...anonOption(lastBattleSetup.format),
      team: {
        mons: lastBattleSetup.team.mons,
        moves: lastBattleSetup.team.moves,
        gimmick: lastBattleSetup.team.gimmick,
        items: lastBattleSetup.team.items,
      },
    }));
}),
  (byId('askRematchBtn').onclick = () => {
    const e = byId('askRematchBtn');
    e.disabled ||
      ((e.disabled = true),
      e.classList.add('asked'),
      (e.textContent = 'Waiting…'),
      unlockAudio(),
      send({
        t: 'rematch',
        arena: arena,
        ban: bannedArena,
        team: {
          mons: lastBattleSetup.team.mons,
          moves: lastBattleSetup.team.moves,
          gimmick: lastBattleSetup.team.gimmick,
          items: lastBattleSetup.team.items,
        },
      }));
  }));
const setRematchNote = (e, t = '') => {
  const n = byId('rematchNote');
  ((n.textContent = e), (n.className = 'rematchnote ' + t), (n.hidden = !e), placeEndCard());
};
((byId('watchLeave').onclick = () => {
  if (game?.ffaOut && !game.ended) {
    send({
      t: 'ffaLeave',
    });
    return;
  }
  (send({
    t: 'unwatch',
  }),
    byId('menuBtn').onclick());
}),
  (byId('menuBtn').onclick = () => {
    if (game?.replay) return closeReplay();
    (byId('askRematchBtn').hidden ||
      send({
        t: 'rematchNo',
      }),
      leaveBattle(),
      renderBuilder(),
      me.room ? (show('room'), renderRoom()) : me.cup ? (show('cup'), renderCup()) : show('builder'));
  }));
let boardFormat = format;
const winPercent = (e, t) => (e + t > 0 ? Math.round((100 * e) / (e + t)) : null),
  recordCell = (e, t) => {
    const n = el('td', 'brec', `${e}\u2013${t}`),
      a = winPercent(e, t);
    return (a != null && n.append(el('span', 'bdot muted', ' · '), el('span', 'bpct muted', `${a}%`)), n);
  };
function boardTrainer(e, t = '') {
  const n = () => {
    const l = new Image();
    return (
      (l.alt = ''),
      (l.className = t),
      (l.src = faceUrl(e.trainer || 'red')),
      dollFaceOn(l, e.doll),
      (l.onerror = () => l.remove()),
      l
    );
  };
  if (e.doll?.on) return n();
  const a = document.createElement('canvas');
  ((a.className = `trsprite ${t}`.trim()), (a.width = 32), (a.height = 32));
  const s = e.trainer || 'red';
  return (
    trainerSheetCache.has(s) ||
      trainerSheetCache.set(
        s,
        new Promise((l) => {
          const r = new Image();
          ((r.onload = () => l(r)), (r.onerror = () => l(null)), (r.src = `/assets/trainers/${s}.png`));
        }),
      ),
    trainerSheetCache.get(s).then((l) => {
      if (!l || l.width < 7 * 32) {
        a.replaceWith(n());
        return;
      }
      ((a.height = l.height), a.style.setProperty('--trh', l.height / 32));
      const r = a.getContext('2d');
      ((r.imageSmoothingEnabled = false), r.drawImage(l, 6 * 32, 0, 32, l.height, 0, 0, 32, l.height));
    }),
    a
  );
}
const trainerSheetCache = new Map(),
  boardPoints = (e) => (e.pts >= MASTER && boardFormat !== 'royale' ? eloOf(e.pts) : e.pts);
function renderBoard(e) {
  boardFormat = e.format;
  const t = boardFormat[0] === 'r' && !!FORMATS[boardFormat.slice(1)],
    n = t ? boardFormat.slice(1) : boardFormat,
    a = Math.max(0, Math.ceil((e.ends - Date.now()) / 864e5));
  ((byId('boardSeason').textContent = e.season
    ? `Season: ${seasonName(e.season)} \xB7 ends in ${a} day${a === 1 ? '' : 's'} \xB7 everyone starts the next one at Beginner`
    : ''),
    byId('boardFormats').replaceChildren(
      ...[...Object.keys(FORMATS), 'royale'].map((d) => {
        const c = el('button', '', formatName(d));
        return (
          c.setAttribute('role', 'tab'),
          c.setAttribute('aria-selected', String(d === n)),
          (c.onclick = () =>
            send({
              t: 'board',
              format: d === 'royale' ? d : formatKey(d, t),
            })),
          c
        );
      }),
    ),
    (byId('boardKind').hidden = n === 'royale'),
    byId('boardKind').replaceChildren(
      ...[false, true].map((d) => {
        const c = el('button', '', d ? 'Random' : 'Own teams');
        return (
          c.setAttribute('role', 'tab'),
          c.setAttribute('aria-selected', String(d === t)),
          (c.onclick = () =>
            send({
              t: 'board',
              format: formatKey(n, d),
            })),
          c
        );
      }),
    ));
  const s = e.rows.filter((d) => d.rank >= 1 && d.rank <= 3).sort((d, c) => d.rank - c.rank),
    l = byId('boardPodium');
  ((l.hidden = !s.length),
    l.replaceChildren(
      ...[s[1], s[0], s[2]].filter(Boolean).map((d) => {
        const c = el('button', `pspot p${d.rank}${d.you ? ' you' : ''}`);
        ((c.type = 'button'), (c.title = `${d.name}'s player card`), (c.onclick = () => openPlayerCard(d.name)));
        const p = boardTrainer(d, 'pface'),
          u = el('span', 'pname', d.name);
        d.look && applyNameColor(u, d.look);
        const h = leagueTag(d.league, true);
        h && u.append(h);
        const m = el('span', 'tier', d.rankName);
        return (
          (m.dataset.tier = d.tier),
          c.append(
            p,
            u,
            m,
            el('span', 'ppts', String(boardPoints(d))),
            el(
              'span',
              'prec muted',
              `${d.wins}\u2013${d.losses}${winPercent(d.wins, d.losses) != null ? ` \xB7 ${winPercent(d.wins, d.losses)}%` : ''}`,
            ),
            el('span', 'pblock', String(d.rank)),
          ),
          c
        );
      }),
    ));
  const r = s.length ? e.rows.filter((d) => !(d.rank >= 1 && d.rank <= 3)) : e.rows;
  (byId('boardRows').replaceChildren(
    ...(r.length
      ? r
      : s.length
        ? []
        : [
            {
              none: true,
            },
          ]
    ).map((d) => {
      const c = el('tr', d.you ? 'you' : '');
      if (d.none) {
        const y = el('td', 'muted', 'Nobody has played a ranked battle in this format this season yet.');
        return ((y.colSpan = 4), c.append(y), c);
      }
      const p = el('td', 'lb-name'),
        u = boardTrainer(d);
      (p.append(u, d.name + (d.you ? ' (you)' : '')),
        (p.title = `${d.name}'s player card`),
        (p.onclick = () => openPlayerCard(d.name)),
        appendLeagueTags(p, [d]),
        appendCupEmblems(p, d.trophies),
        d.emblem && p.append(tierEmblem(d.emblem)),
        d.title && p.append(el('span', 'ptitle', d.title)),
        applyFrame(u, d.look));
      const h = [...p.childNodes].find((y) => y.nodeType === 3);
      if (h && d.look) {
        const y = el('span', '', h.textContent);
        (applyNameColor(y, d.look), h.replaceWith(y));
      }
      const m = el('td'),
        f = el('span', 'tier', d.rankName);
      return (
        (f.dataset.tier = d.tier),
        m.append(f, el('span', 'bpts', String(boardPoints(d)))),
        c.append(el('td', '', d.rank), p, m, recordCell(d.wins, d.losses)),
        c
      );
    }),
  ),
    show('board'));
}
let muted = store.get('muted', false);
const speakerIcon = (e) =>
    `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${e ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M16 9l5 6M21 9l-5 6"/>'}</svg>`,
  renderMuteButtons = () => {
    for (const e of [byId('muteBtn'), byId('muteBtn2')])
      ((e.innerHTML = speakerIcon(!muted)),
        e.setAttribute('aria-pressed', String(muted)),
        e.setAttribute('aria-label', muted ? 'Sound is off: sound settings' : 'Sound settings'),
        e.setAttribute('aria-haspopup', 'dialog'),
        (e.title = muted ? 'Sound off · music and effects volume' : 'Music and effects volume'));
    setMuted(muted);
  },
  VOLUME_KEYS = {
    music: 'volMusic',
    sfx: 'volSfx',
    cries: 'volCries',
  },
  volumes = {
    music: store.get('volMusic', 100),
    sfx: store.get('volSfx', 100),
    cries: store.get('volCries', 100),
  },
  applyVolumes = () =>
    setLevels({
      music: volumes.music / 100,
      sfx: volumes.sfx / 100,
      cries: volumes.cries / 100,
    });
applyVolumes();
function renderSoundPanel() {
  ((byId('sndToggle').textContent = muted ? 'Sound is off: turn on' : 'Sound on'),
    byId('sndToggle').setAttribute('aria-pressed', String(!muted)),
    byId('sndToggle').classList.toggle('primary', !muted));
  for (const e in VOLUME_KEYS)
    ((byId(`snd_${e}`).value = volumes[e]),
      (byId(`snd_${e}_v`).textContent = volumes[e] ? `${volumes[e]}%` : 'off'),
      (byId(`snd_${e}`).disabled = muted));
}
function openSound(e) {
  const t = byId('soundPanel');
  if (!t.hidden && t.dataset.from === e.id) {
    t.hidden = true;
    return;
  }
  (unlockAudio(), renderSoundPanel(), (t.hidden = false), (t.dataset.from = e.id));
  const n = e.getBoundingClientRect(),
    a = t.offsetWidth;
  ((t.style.top = `${Math.round(n.bottom + 8)}px`),
    (t.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - a - 8, n.right - a)))}px`));
}
(byId('snd_track').replaceChildren(...BATTLE_TRACKS.map(([e, t]) => new Option(t, e))),
  (byId('snd_track').value = store.get('battleMusic', BATTLE_DEFAULT)),
  byId('snd_track').value || (byId('snd_track').value = BATTLE_DEFAULT));
const renderPlayPickButton = () => {
    const e = previewing();
    ((byId('snd_play').textContent = e ? '■' : '▶'), byId('snd_play').setAttribute('aria-label', e ? 'Stop' : 'Play a bit of this theme'));
  },
  playPick = () => {
    if (muted) {
      toast('Sound is off: turn it on to hear the theme.');
      return;
    }
    if (game && !game.ended && !game.replay) {
      toast('Try themes between battles.');
      return;
    }
    unlockAudio();
    let e = byId('snd_track').value;
    if (e === 'random') {
      const t = BATTLE_TRACKS.filter(([n]) => n !== 'random');
      ((e = t[Math.floor(Math.random() * t.length)][0]), toast(`Shuffle, for example: ${BATTLE_TRACKS.find(([n]) => n === e)[1]}`));
    }
    (previewTrack(e, renderPlayPickButton), renderPlayPickButton());
  };
((byId('snd_track').onchange = (e) => {
  (store.set('battleMusic', e.target.value), previewing() ? playPick() : toast('From your next battle. ▶ plays a bit of it.'));
}),
  (byId('snd_play').onclick = (e) => {
    (e.preventDefault(), previewing() ? stopPreview() : playPick(), renderPlayPickButton());
  }),
  new MutationObserver(() => {
    byId('soundPanel').hidden && previewing() && (stopPreview(), renderPlayPickButton());
  }).observe(byId('soundPanel'), {
    attributes: true,
    attributeFilter: ['hidden'],
  }),
  (byId('muteBtn').onclick = (e) => openSound(e.currentTarget)),
  (byId('muteBtn2').onclick = (e) => openSound(e.currentTarget)),
  (byId('sndToggle').onclick = () => {
    ((muted = !muted), store.set('muted', muted), unlockAudio(), renderMuteButtons(), renderSoundPanel());
  }));
for (const e in VOLUME_KEYS)
  byId(`snd_${e}`).oninput = (t) => {
    ((volumes[e] = +t.target.value),
      store.set(VOLUME_KEYS[e], volumes[e]),
      applyVolumes(),
      renderSoundPanel(),
      e === 'sfx' && playSfx('land', 0.6),
      e === 'cries' && playSfx('cry_pikachu', 0.6));
  };
(document.addEventListener('pointerdown', (e) => {
  const t = byId('soundPanel');
  !t.hidden && !t.contains(e.target) && !e.target.closest('#muteBtn, #muteBtn2') && (t.hidden = true);
}),
  addEventListener('keydown', (e) => {
    e.key === 'Escape' && (byId('soundPanel').hidden = true);
  }),
  startI18n(),
  renderMuteButtons(),
  renderProfileButton(),
  requestAnimationFrame(gameLoop),
  signinHash?.[1] && toast(SIGNIN_ERRORS[signinHash[1]] || SIGNIN_ERRORS.provider),
  (justSignedIn || (me.name && NAME_PATTERN.test(me.name))) && connect(),
  moveNotice(),
  justMoved() ? toast("Welcome to Pixelmon Battle's new address. Everything came with you.") : authRequest.then(() => showWelcome()),
  hashReplayId && playReplay(hashReplayId),
  import('/promo.js').then((e) => e.installPromo()).catch(() => {}),
  drawBrailleIn(),
  installPick4Banner({
    onStart: () => {
      ((format = 'pick4'), (mode = 'ranked'), store.set('mode', mode), renderBuilder());
    },
  }),
  setTimeout(
    () =>
      loadCurrentEngine()
        .then((e) =>
          startBackdrop(byId('backdrop'), e, {
            active: () => !game && !multiwatch.isOpen(),
            trainers: TRAINERS.map((t) => t.key),
            scene: () => Object.values(me.legend || {}).find((t) => t.bd)?.bd || null,
          }),
        )
        .catch((e) => console.error('engine failed to load', e)),
    300,
  ));
