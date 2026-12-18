// The site's app: the entry module of src/adventure.html (<script type="module" src="/game/app.js">; it exports nothing). It runs the
// whole page: the welcome screen and sign-in, the team builder and roster, online battles (ranked, casual, practice bots, friendly
// rooms, tournaments, the Season Championship), the Battle Tower, the dojo and the Adventure's battles, replays and battle videos,
// the profile and its settings, looks and trophies, the PB Grid, votes, the leaderboard and the sound. It talks to the server over
// one WebSocket (connect, send, onMessage); battles run in the engine bundle it imports (loadEngine). Several screens are made by
// their own modules (tower.js, dojo.js, tickets.js, multiwatch.js, hilo.js, dolledit.js, ...) from the helpers given here, and on
// /broadcast and /stream the same module runs the championship's broadcast pages (broadcast.js, stream.js).
//
// The parts, in order:
//   imports; moveIn (the move to the new address)
//   DOM helpers (byId, el), the screens (show), the store (localStorage under 'pbr.'), stale page reload, the new version bar
//   fighter pictures (monImage), sprite sheets and the hopping team sprites (teamSprite); type chips, toast
//   the screens other modules make (tower, dojo, tickets, multi-watch) and the battle engine loader (loadEngine)
//   the broadcast pages, the player (me), format, mode, arena and arena ban, who is online
//   the profile button, own portrait, trainer picker, sign-in, the Discord link, the welcome screen
//   emblems and badges, the daily and weekly challenges, the Season Championship (box, live banner, call, admin buttons)
//   unlocks, mastery and win stars, looks, win effects, trophies, the account box and account deletion
//   the connection (connect, send), local battles (tower, dojo, adventure), onMessage: every server message
//   the profile panel and its settings, the play menu tabs, quick chat picks, calm camera, language and quality
//   error reports and the bug report form; the newest fighters strip
//   friendly rooms; tournaments (the new tournament form and its rules, tag-team partners, Catch & Evolve, renderCup); renderRoom
//   friends and party, the help sheet and key hints
//   the team: moves, held items, saved teams and their sync, team codes, team problems, reordering, gimmick and held item pickers
//   the team builder (renderBuilder), the mini team bar, the move editor, the roster and its filters, legends and the chamber
//   Mega and G-Max names, the gimmick check, finding a battle, practice levels
//   the PB Grid, Higher or Lower, my fighters, the Adventure button, Solo / Online, the team preview, the trophy room, searching
//   battles: the game state, quality, the 3D and turned views, startGame, full screen, the VS screen, quick chat, desyncs, inputs
//   battle controls: switch, Mega, moves, actions, steering and manual, the bench, doubles; the game loop, field effects
//   a battle's end: the free-for-all table, onGameEnd, match lost, the adventure battle bar and catches, pause, end cards, the
//     Discord and YouTube asks, held items used, showEndCard, the rank wheel and rating, leaveBattle
//   move previews, replays (play, seek, speed, close), votes, player cards (the Hall of Fame stage, the shareable picture)
//   battle videos (timeline, recording, title cards), the battle history, rematch notes, the leaderboard, the sound and its panel

import './polyfills.js';
import './roundrect.js';
import { rankOf, seasonName, TIERS, ptsText, eloOf, MASTER } from './ranks.js';
import { STAT_BUFF } from './buff1206.js';
import { ACHIEVEMENTS, LEVELS, LEVEL_COLORS, progress, completion } from './achievements.js';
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
} from './cosmetics.js';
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
} from '/shared/roster.js';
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
} from '/shared/audio.js';
import { startBroadcast } from '/online/broadcast.js';
import { startStream } from '/online/stream.js';
import { leagueTag } from '/online/league.js';
import { abilityText } from '/shared/abilities.js';
import { HELD, HELD_KEYS, heldLimit, cantHold, cantUse } from '/shared/helditems.js';
import { itemIconURL } from '/shared/itemicons.js';
import { installPick4Banner } from '/online/pick4hour.js';
import { TYPES, cleanRules, ruleProblem, rulesText } from '/online/cuprules.js';
import { createTowerUI } from '/online/tower.js';
import { createDojo } from './dojo.js';
import { createTicketsUI } from '/online/tickets.js';
import { createMultiwatch, MULTI_MAX } from '/online/multiwatch.js';
import { draw as drawBracket } from '/online/bracketview.js';
import { createHiLo } from './hilo.js';
import { openDollEditor, dollFaceOn, dollUrl } from '/doll/dolledit.js';
import * as dollModule from '/doll/doll.js';
import { PHRASES, SAY_MAX, SAY_SLOTS, sayAllowed, sayPicks } from './phrases.js';
import { shoutOf } from './shouts.js';
import { startI18n, lang, setLang, LANG_LIST } from './i18n.js';
import { startBackdrop } from '/shared/backdrop.js';
import { setBraille, drawBrailleIn } from './braille.js';
import { GUESSES } from './grid.js';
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
} from '/shared/controls.js';
import { moveIn, moveNow, moveNotice, onOldAddress, justMoved } from './move.js';
import { openWiki, WIKI_TOPICS } from './wiki.js';
import { gimmickForm, GMAX_ATTACKS } from '/shared/gmax.js';
import { SKINS, SKIN_MARK, skinOf } from './skins.js';
// On the new address, a page opened by the move (#move=code) claims the moved data and reloads; any other page goes on at once.
await moveIn();
// ---------------------------------------------------------------- DOM helpers and screens
// Short DOM helpers: an element by id, and a new element with an optional class and text (any text but null or undefined).
const byId = (id) => document.getElementById(id),
  el = (tag, className, text) =>
    Object.assign(
      document.createElement(tag),
      className
        ? {
            className: className,
          }
        : {},
      text != null
        ? {
            textContent: text,
          }
        : {},
    ),
  // The ids of the page's screens; show() shows one and hides the others.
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
// The Adventure overworld (adventure/ow.js) once it is opened. NO_MENU_MUSIC_SCREENS: the screens where the menu music stops.
let adventure = null;
const NO_MENU_MUSIC_SCREENS = new Set(['battle', 'multi']),
  /**
   * Switches the page to one screen: shows it, hides the other SCREENS and sets body data-screen. A screen that was not on yet
   * replays its .entering fade (900 ms). Going to the search scrolls to the top, leaving the tower tells the server (towerAway),
   * and the grid's fighter picker closes outside the search and grid screens. The menu music plays except in NO_MENU_MUSIC_SCREENS.
   * @param {string} screenId  one of SCREENS
   */
  show = (screenId) => {
    if (document.body.dataset.screen !== screenId) {
      const screenElement = byId(screenId);
      (screenElement.classList.remove('entering'),
        screenElement.offsetWidth,
        screenElement.classList.add('entering'),
        clearTimeout(screenElement.enterT),
        (screenElement.enterT = setTimeout(() => screenElement.classList.remove('entering'), 900)));
    }
    (screenId === 'searching' && document.body.dataset.screen !== screenId && scrollTo(0, 0),
      document.body.dataset.screen === 'tower' &&
        screenId !== 'tower' &&
        send({
          t: 'towerAway',
        }),
      SCREENS.forEach((otherId) => {
        const otherElement = byId(otherId);
        otherElement && (otherElement.hidden = otherId !== screenId);
      }),
      (document.body.dataset.screen = screenId),
      screenId !== 'searching' && screenId !== 'gridScreen' && (byId('gridPick').hidden = true),
      menuMusic(!NO_MENU_MUSIC_SCREENS.has(screenId)));
  };
// Browsers start sound only after a user gesture: the first tap or key press unlocks the audio and starts the menu music.
for (const eventType of ['pointerdown', 'keydown'])
  addEventListener(
    eventType,
    () => {
      (unlockAudio(), menuMusic(!NO_MENU_MUSIC_SCREENS.has(document.body.dataset.screen)));
    },
    {
      once: true,
      capture: true,
    },
  );
// noTranslateEl: el(), but on a browser that prefers Portuguese the element is marked translate="no" (and .notranslate), so the
// browser's page translator leaves its text alone. shake: replays the .shake animation (reading offsetWidth restarts it).
const isPortugueseBrowser = [...(navigator.languages || []), navigator.language || ''].some((language) => /^pt\b/i.test(language)),
  noTranslateEl = (tag, className, text) => {
    const element = el(tag, className, text);
    return (isPortugueseBrowser && (element.setAttribute('translate', 'no'), element.classList.add('notranslate')), element);
  },
  shake = (element) => {
    element && (element.classList.remove('shake'), element.offsetWidth, element.classList.add('shake'));
  };
// mergingTeams: mergeServerTeams is writing the teams, so store.set does not sync each write. teamSyncTimer: syncTeams' delay.
let mergingTeams = false,
  teamSyncTimer = null;
/**
 * The browser's saved data: localStorage under 'pbr.' + key, as JSON. get(key, fallback) gives fallback when it is missing or
 * unreadable; set(key, value) ignores a full or blocked storage, and setting 'teams' or 'saved' sends the teams to the account
 * (syncTeams) unless mergeServerTeams is writing them.
 */
const store = {
    get(key, fallback) {
      try {
        const json = localStorage.getItem('pbr.' + key);
        return json == null ? fallback : JSON.parse(json);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem('pbr.' + key, JSON.stringify(value));
      } catch {}
      (key === 'teams' || key === 'saved') && !mergingTeams && syncTeams();
    },
  },
  // icon sprite sheet path -> Promise of its Image (null when it fails to load), for monImage
  iconSheetCache = new Map();
// reloadStalePage has run (it reloads once).
let staleReloadQueued = false;
/**
 * The page is older than the data it got (an unknown species, a missing element): reloads it once, 1.5 s from now. It waits while a
 * battle runs (checking every 5 s), and reloads at most once every 10 minutes per tab (sessionStorage 'pbr.stale').
 */
function reloadStalePage() {
  if (staleReloadQueued) return;
  staleReloadQueued = true;
  const tryReload = () => {
    if (game) return setTimeout(tryReload, 5e3);
    try {
      if (Date.now() - (+sessionStorage.getItem('pbr.stale') || 0) < 6e5) return;
      sessionStorage.setItem('pbr.stale', String(Date.now()));
    } catch {
      return;
    }
    location.reload();
  };
  setTimeout(tryReload, 1500);
}
// The version this page was loaded with: the first welcome's.
let loadedVersion = null;
/**
 * The server's version, from each welcome. The first one is the page's own; a different one later shows the #updateBar with
 * Reload (during a battle it waits for the battle's end, checking every 2 s) and Later.
 * @param {string} version
 */
function newVersion(version) {
  if (!version) return;
  if (loadedVersion == null) {
    loadedVersion = version;
    return;
  }
  if (version === loadedVersion || document.getElementById('updateBar')) return;
  const bar = document.createElement('div');
  ((bar.id = 'updateBar'), bar.setAttribute('role', 'status'));
  const reloadButton = document.createElement('button');
  ((reloadButton.className = 'primary'),
    (reloadButton.textContent = 'Reload'),
    (reloadButton.onclick = () => {
      if (game && !game.ended) {
        toast('Reloading when this battle is over.');
        const reloadWhenOver = () => (game && !game.ended ? setTimeout(reloadWhenOver, 2e3) : location.reload());
        reloadWhenOver();
      } else location.reload();
    }));
  const laterButton = document.createElement('button');
  ((laterButton.textContent = 'Later'),
    (laterButton.onclick = () => bar.remove()),
    bar.append(document.createTextNode('A new version of Pixelmon Battle is out.'), reloadButton, laterButton),
    document.body.append(bar));
}
// National dex numbers that the tickets screen counts as legendary.
const LEGENDARY_DEX = new Set([144, 145, 146, 150, 377, 378, 379, 486, 894, 895]),
  // isShinyOn: the player owns this species' shiny and has not switched it off. skinOn: the player's skin for the species when it is
  // valid and the species is in the roster or an owned legend, else null. keysWithLooks: species keys for the engine to load,
  // each with its skin key (key + SKIN_MARK + skin) after it, or as key + '*' for a shiny. battleKeysOf: the species of a battle's
  // teams, from the engine's battleKeys when it has one.
  isShinyOn = (key) => !!me?.shiny?.own?.includes(key) && !me.shiny.off?.includes(key),
  skinOn = (key) => (skinOf(key, me?.skins?.[key]) && (ROSTER.includes(key) || ownsLegend(key)) ? me.skins[key] : null),
  keysWithLooks = (keys) =>
    keys.flatMap((key) => (skinOn(key) ? [key, key + SKIN_MARK + skinOn(key)] : [isShinyOn(key) ? key + '*' : key])),
  battleKeysOf = (engine, battleTeams) => (engine.battleKeys ? engine.battleKeys(battleTeams) : battleTeams.flatMap((team) => team.mons));
// The fetch of /adventure/species.json (species only the Adventure has), made once; dropped when it fails so a later call retries.
let adventureSpeciesRequest = null;
const loadAdventureSpecies = () =>
    (adventureSpeciesRequest ||= fetch('/adventure/species.json')
      .then((response) => response.json())
      .catch(() => ((adventureSpeciesRequest = null), null))),
  /**
   * A species' picture for menus and cards. A species missing from INFO is looked up in /adventure/species.json in the Adventure
   * or a Catch & Evolve cup (its portrait shows once found), else it means the page is stale (reloadStalePage). A skin with its own
   * portraits shows that portrait. A species with a Normal portrait (or no icon) shows its portrait img (shiny: the baked2 shiny
   * one); the others, and skins without portraits, a 56 px canvas with the first frame of the idle sprite cropped to its
   * pixels and fitted in 52 px.
   * @param {string} key  species key
   * @param {boolean} [shiny]
   * @param {string|null} [skin]  one of the species' skins (skins.js)
   * @returns {HTMLImageElement|HTMLCanvasElement}
   */
  monImage = (key, shiny = false, skin = null) => {
    const info = INFO[key];
    if (!info) {
      const mayBeAdventureMon = game?.local?.adv || document.body.dataset.screen === 'adventure' || !!me?.cup?.catch;
      mayBeAdventureMon || reloadStalePage();
      const image = new Image();
      return (
        (image.alt = ''),
        (image.style.visibility = 'hidden'),
        mayBeAdventureMon &&
          loadAdventureSpecies().then((adventureSpecies) => {
            const dex = adventureSpecies?.[key]?.dex;
            dex &&
              ((image.onload = () => (image.style.visibility = '')),
              (image.onerror = null),
              (image.src = shiny ? `/baked2/shiny/portraits/${dex}_Normal.png` : `/assets/portraits/${dex}_Normal.png`),
              shiny && (image.onerror = () => (image.src = `/assets/portraits/${dex}_Normal.png`)));
          }),
        image
      );
    }
    const skinInfo = skinOf(key, skin);
    if (skinInfo?.portraits) {
      const image = new Image();
      return (
        (image.src = `/assets/portraits/${skinInfo.dex}_Normal.png`),
        (image.alt = ''),
        image.classList.add('skinimg'),
        (image.onerror = () => image.replaceWith(monImage(key, shiny))),
        image
      );
    }
    if ((skinInfo && info.icon && (shiny = false), !(skinInfo && info.icon) && (info.faces?.includes('Normal') || !info.icon))) {
      const image = new Image();
      return (
        (image.src = shiny ? `/baked2/shiny/portraits/${info.dex}_Normal.png` : `/assets/portraits/${info.dex}_Normal.png`),
        (image.alt = ''),
        (image.onerror = () => (image.style.visibility = 'hidden')),
        shiny && image.classList.add('shinyimg'),
        image
      );
    }
    const canvas = document.createElement('canvas');
    ((canvas.width = canvas.height = 56), (canvas.className = 'spriteicon'));
    const icon = info.icon,
      drawIcon = (sheet) => {
        const frameCanvas = document.createElement('canvas');
        ((frameCanvas.width = icon.w), (frameCanvas.height = icon.h));
        const frameCtx = frameCanvas.getContext('2d');
        frameCtx.drawImage(sheet, 0, 0, icon.w, icon.h, 0, 0, icon.w, icon.h);
        const pixels = frameCtx.getImageData(0, 0, icon.w, icon.h).data;
        let minX = icon.w,
          minY = icon.h,
          maxX = 0,
          maxY = 0;
        for (let y = 0; y < icon.h; y++)
          for (let x = 0; x < icon.w; x++)
            pixels[(y * icon.w + x) * 4 + 3] > 0 &&
              ((minX = Math.min(minX, x)), (minY = Math.min(minY, y)), (maxX = Math.max(maxX, x)), (maxY = Math.max(maxY, y)));
        if (maxX < minX) return;
        const width = maxX - minX + 1,
          height = maxY - minY + 1,
          scale = Math.min(52 / width, 52 / height),
          ctx = canvas.getContext('2d');
        ((ctx.imageSmoothingEnabled = false),
          ctx.drawImage(
            frameCanvas,
            minX,
            minY,
            width,
            height,
            (56 - width * scale) / 2,
            (56 - height * scale) / 2,
            width * scale,
            height * scale,
          ));
      },
      // the icon's sheet: the skin's sprite folder, the baked shiny sheet, or the icon file itself
      sheetPath = skinInfo
        ? icon.file.replace(`sprites/${info.dex}/`, `sprites/${skinInfo.dex}/`)
        : shiny
          ? `baked2/shiny/${info.dex}/${icon.file.split('/').pop().replace('-Anim.png', '.png')}`
          : icon.file;
    return (
      shiny && canvas.classList.add('shinyimg'),
      iconSheetCache.has(sheetPath) ||
        iconSheetCache.set(
          sheetPath,
          new Promise((resolve) => {
            const image = new Image();
            ((image.onload = () => resolve(image)), (image.onerror = () => resolve(null)), (image.src = '/' + sheetPath));
          }),
        ),
      iconSheetCache.get(sheetPath).then((sheet) => sheet && drawIcon(sheet)),
      canvas
    );
  },
  // ---------------------------------------------------------------- sprite sheets and team sprites
  // Caches: sprite folder -> Promise of its parsed AnimData.xml; '[shiny/]folder/anim' -> Promise of its sheet Image (or null);
  // sprite key ('[shiny/]folder') -> {frames: the cropped frames of its hop animation, A2: that animation}, for teamSprite.
  animDataCache = new Map(),
  sheetCache = new Map(),
  hopFramesCache = new Map(),
  /**
   * A sprite folder's AnimData.xml, cached: anim name -> {w, h: frame size, d: frame durations in 60ths of a second}. An anim that
   * is a CopyOf another gets the other's data plus sheet: the name of the sheet to load. {} when it cannot be loaded.
   * @param {string} folder  a folder of /assets/sprites (the dex number, or a form's folder)
   * @returns {Promise<object>}
   */
  loadAnimData = (folder) => (
    animDataCache.has(folder) ||
      animDataCache.set(
        folder,
        fetch(`/assets/sprites/${folder}/AnimData.xml`)
          .then((response) => (response.ok ? response.text() : ''))
          .then((xml) => {
            const xmlDoc = new DOMParser().parseFromString(xml, 'text/xml'),
              anims = {},
              copies = {};
            for (const animNode of xmlDoc.querySelectorAll('Anim')) {
              const animName = animNode.querySelector('Name')?.textContent,
                copyOf = animNode.querySelector('CopyOf')?.textContent;
              if (animName) {
                if (copyOf) {
                  copies[animName] = copyOf;
                  continue;
                }
                anims[animName] = {
                  w: +animNode.querySelector('FrameWidth')?.textContent || 0,
                  h: +animNode.querySelector('FrameHeight')?.textContent || 0,
                  d: [...animNode.querySelectorAll('Durations > Duration')].map((durationNode) => +durationNode.textContent || 1),
                };
              }
            }
            for (const [copyName, sourceName] of Object.entries(copies))
              anims[sourceName] &&
                (anims[copyName] = {
                  ...anims[sourceName],
                  sheet: anims[sourceName].sheet || sourceName,
                });
            return anims;
          })
          .catch(() => ({})),
      ),
    animDataCache.get(folder)
  ),
  /**
   * An animation's sprite sheet, cached: /baked2/<folder>/<anim>.png, else /assets/sprites/<folder>/<anim>-Anim.png; null when
   * neither loads. Shiny sheets come from loadShinySheet.
   * @returns {Promise<HTMLImageElement|null>}
   */
  loadSheet = (folder, anim, shiny = false) => {
    const cacheKey = `${shiny ? 'shiny/' : ''}${folder}/${anim}`;
    return (
      sheetCache.has(cacheKey) ||
        sheetCache.set(
          cacheKey,
          shiny
            ? loadShinySheet(folder, anim)
            : new Promise((resolve) => {
                const bakedImage = new Image();
                ((bakedImage.onload = () => resolve(bakedImage)),
                  (bakedImage.onerror = () => {
                    const spriteImage = new Image();
                    ((spriteImage.onload = () => resolve(spriteImage)),
                      (spriteImage.onerror = () => resolve(null)),
                      (spriteImage.src = `/assets/sprites/${folder}/${anim}-Anim.png`));
                  }),
                  (bakedImage.src = `/baked2/${folder}/${anim}.png`));
              }),
        ),
      sheetCache.get(cacheKey)
    );
  },
  /** The baked shiny sheet /baked2/shiny/<folder>/<anim>.png, or the normal sheet when it is missing. */
  loadShinySheet = (folder, anim) =>
    new Promise((resolve) => {
      const image = new Image();
      ((image.onload = () => resolve(image)), (image.onerror = () => resolve(null)), (image.src = `/baked2/shiny/${folder}/${anim}.png`));
    }).then((sheet) => sheet || loadSheet(folder, anim)),
  /**
   * Draws one frame of an animation's sheet (frames side by side, anim.w x anim.h each) on its own canvas and finds the box of its
   * visible pixels (alpha above 8).
   * @returns {{t: HTMLCanvasElement, x0: number, y0: number, x1: number, y1: number, ok: boolean}}  ok: the frame is not empty
   */
  cropFrame = (sheet, anim, frameIndex) => {
    const canvas = document.createElement('canvas');
    ((canvas.width = anim.w), (canvas.height = anim.h));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(sheet, frameIndex * anim.w, 0, anim.w, anim.h, 0, 0, anim.w, anim.h);
    const pixels = ctx.getImageData(0, 0, anim.w, anim.h).data;
    let minX = anim.w,
      minY = anim.h,
      maxX = -1,
      maxY = -1;
    for (let y = 0; y < anim.h; y++)
      for (let x = 0; x < anim.w; x++)
        pixels[(y * anim.w + x) * 4 + 3] > 8 &&
          (x < minX && (minX = x), x > maxX && (maxX = x), y < minY && (minY = y), y > maxY && (maxY = y));
    return {
      t: canvas,
      x0: minX,
      y0: minY,
      x1: maxX,
      y1: maxY,
      ok: maxX >= minX,
    };
  };
/**
 * A team card's fighter: a span.tsprite with a canvas of the species' idle sprite, scaled to fit the box (in whole steps from 2x),
 * its feet on a line 12% of the box width above the bottom, and --shw (the shadow's width) set. Falls back to monImage when there
 * is no sprite. With canHop it plays its Hop (or else Attack) animation, then stands 40 ticks, over and over (not with reduced motion).
 * @param {string} key  species key
 * @param {boolean} canHop  play the hop animation
 * @param {boolean} [shiny]
 * @param {string|null} [skin]
 * @param {number} [phaseOffsetMs]  how far into the hop cycle it starts, to stagger several sprites
 * @returns {HTMLSpanElement}
 */
function teamSprite(key, canHop, shiny = false, skin = null, phaseOffsetMs = 0) {
  const info = INFO[key],
    wrapper = el('span', 'tsprite'),
    canvas = document.createElement('canvas');
  if ((wrapper.append(canvas), !info?.dex)) return (wrapper.replaceChildren(monImage(key, shiny, skin)), wrapper);
  const skinInfo = skinOf(key, skin);
  (skinInfo && (shiny = false), shiny && canvas.classList.add('shinyimg'));
  const spriteFolder = skinInfo?.dex || info.icon?.file?.match(/sprites\/([^/]+)\//)?.[1] || info.dex,
    spriteKey = (shiny ? 'shiny/' : '') + spriteFolder,
    animPrefix = (!skinInfo && info.icon?.file?.match(/\/([A-Za-z0-9]+)Idle-Anim\.png$/)?.[1]) || '';
  return (
    (async () => {
      const animData = await loadAnimData(spriteFolder),
        idleAnim =
          animData.Idle ||
          (info.icon && {
            w: info.icon.w,
            h: info.icon.h,
            d: [1],
          }),
        idleSheet = idleAnim && (await loadSheet(spriteFolder, animPrefix + (animData.Idle?.sheet || 'Idle'), shiny));
      if (!idleSheet) {
        wrapper.replaceChildren(monImage(key, shiny));
        return;
      }
      // the box is measured, so it must be in the page: wait one frame when it is not yet, and stop if it still is not
      if ((wrapper.isConnected || (await new Promise((resolve) => requestAnimationFrame(resolve))), !wrapper.isConnected)) return;
      const boxWidth = wrapper.clientWidth || 64,
        pixelRatio = Math.min(3, devicePixelRatio || 1),
        canvasWidth = Math.round(boxWidth * pixelRatio),
        canvasHeight = Math.round(boxWidth * 1.25 * pixelRatio);
      ((canvas.width = canvasWidth), (canvas.height = canvasHeight));
      const idleFrame = cropFrame(idleSheet, idleAnim, 0);
      if (!idleFrame.ok) {
        wrapper.replaceChildren(monImage(key, shiny));
        return;
      }
      const idleWidth = idleFrame.x1 - idleFrame.x0 + 1,
        idleHeight = idleFrame.y1 - idleFrame.y0 + 1,
        groundY = canvasHeight - Math.round(boxWidth * 0.12 * pixelRatio),
        feetBelowCenter = idleFrame.y1 + 1 - idleAnim.h / 2,
        ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      let scale = 1,
        centerX = 0,
        centerY = 0;
      // fitScale: the scale and centre that fit the idle frame and every hop frame (measured from the frame's centre) in the
      // canvas, and the shadow width. drawFrame: draws a cropped frame at that scale and centre.
      const fitScale = (hopFrames, hopAnim) => {
          const croppedFrames = hopFrames.filter((frame) => frame.ok),
            highestTop = Math.min(idleFrame.y0 - idleAnim.h / 2, ...croppedFrames.map((frame) => frame.y0 - hopAnim.h / 2)),
            widestWidth = Math.max(
              idleWidth,
              ...croppedFrames.map((frame) => 2 * Math.max(hopAnim.w / 2 - frame.x0, frame.x1 + 1 - hopAnim.w / 2)),
            );
          ((scale = Math.min(
            (canvasWidth * 0.92) / idleWidth,
            canvasWidth / widestWidth,
            (canvasHeight * 0.68) / idleHeight,
            (groundY - 2) / (feetBelowCenter - highestTop),
            3 * pixelRatio,
          )),
            scale >= 2 && (scale = Math.floor(scale)),
            (centerX = canvasWidth / 2 - ((idleFrame.x0 + idleFrame.x1 + 1) / 2 - idleAnim.w / 2) * scale),
            (centerY = groundY - feetBelowCenter * scale),
            wrapper.style.setProperty('--shw', `${Math.round(Math.min(((idleWidth * scale) / pixelRatio) * 0.9, boxWidth * 0.8))}px`));
        },
        drawFrame = (frame, anim) => {
          (ctx.clearRect(0, 0, canvasWidth, canvasHeight),
            ctx.drawImage(
              frame.t,
              0,
              0,
              anim.w,
              anim.h,
              Math.round(centerX - (anim.w / 2) * scale),
              Math.round(centerY - (anim.h / 2) * scale),
              Math.round(anim.w * scale),
              Math.round(anim.h * scale),
            ));
        },
        cachedHop = hopFramesCache.get(spriteKey);
      (fitScale(cachedHop?.frames || [], cachedHop?.A2 || idleAnim), drawFrame(idleFrame, idleAnim));
      const hopName = animData.Hop ? 'Hop' : animData.Attack ? 'Attack' : null,
        hopAnim = hopName && animData[hopName];
      if (!cachedHop && hopAnim) {
        const hopSheet = await loadSheet(spriteFolder, animPrefix + (hopAnim.sheet || hopName), shiny);
        if (
          !hopSheet ||
          (hopFramesCache.set(spriteKey, {
            frames: hopAnim.d.map((duration, index) => cropFrame(hopSheet, hopAnim, index)),
            A2: hopAnim,
          }),
          !wrapper.isConnected)
        )
          return;
        (fitScale(hopFramesCache.get(spriteKey).frames, hopAnim), drawFrame(idleFrame, idleAnim));
      }
      const hopFrames = hopFramesCache.get(spriteKey)?.frames || [];
      if ((drawFrame(idleFrame, idleAnim), !canHop || !hopFrames.length || matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      // the hop loop, in 60ths of a second: the hop's frames, then restTicks standing
      const hopTicks = hopAnim.d.reduce((total, duration) => total + duration, 0),
        restTicks = 40,
        startedAt = performance.now() - phaseOffsetMs,
        animate = (now) => {
          if (!canvas.isConnected) return;
          let tick = Math.floor((now - startedAt) / (1e3 / 60)) % (hopTicks + restTicks),
            frameIndex = 0;
          if (tick >= hopTicks) drawFrame(idleFrame, idleAnim);
          else {
            for (; tick >= hopAnim.d[frameIndex];) tick -= hopAnim.d[frameIndex++];
            hopFrames[frameIndex]?.ok && drawFrame(hopFrames[frameIndex], hopAnim);
          }
          requestAnimationFrame(animate);
        };
      requestAnimationFrame(animate);
    })(),
    wrapper
  );
}
// ---------------------------------------------------------------- faces, words, type chips, toast
// faceUrl: a trainer's face picture. capitalizeWords: lower-cases a text, then capitalizes each letter after a space, a hyphen or
// the start. TYPE_COLORS: type -> its chip colour; LIGHT_TYPES get dark text (.light).
const faceUrl = (trainer) => `/faces/${trainer}.png`,
  capitalizeWords = (text) => text.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (match, before, letter) => before + letter.toUpperCase()),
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
  /** A type chip: span.type with the type's name, its colour in --tc. */
  typeChip = (type) => {
    const chip = el('span', 'type' + (LIGHT_TYPES.has(type) ? ' light' : ''), type);
    return (chip.style.setProperty('--tc', TYPE_COLORS[type]), chip);
  };
// hides the toast
let toastTimer = null;
/** Shows a short message in #toast for 2.6 s (a new one replaces it). */
function toast(text) {
  const toastElement = byId('toast');
  ((toastElement.textContent = text),
    (toastElement.hidden = false),
    clearTimeout(toastTimer),
    (toastTimer = setTimeout(() => (toastElement.hidden = true), 2600)));
}
// ---------------------------------------------------------------- screens made by other modules
// The Battle Tower (tower.js), the dojo (dojo.js), the tickets screen (tickets.js) and the multi-battle watch (multiwatch.js) are
// built by their own modules from the helpers they are given here.
const towerUI = createTowerUI({
    $: byId,
    el: el,
    show: show,
    sendMsg: (message) => send(message),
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
    // a dojo battle first closes the Adventure's pause veil (when one is left) and unlocks the audio
    startGame: (setup) => (document.getElementById('advPauseVeil')?.remove(), unlockAudio(), startGame(setup)),
    leaveBattle: () => leaveBattle(),
    game: () => game,
    team: () => currentTeam(),
    movesOf: (key) => (currentTeam().mons.includes(key) ? battleMovesOf(currentTeam(), key) : savedMovesOf(key)),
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
    pause: (battle, paused) => setPaused(battle, paused),
  }),
  ticketsUI = createTicketsUI({
    $: byId,
    el: el,
    show: show,
    sendMsg: (message) => send(message),
    toast: toast,
    shake: shake,
    img: monImage,
    name: (key) => displayName(key),
    dexNum: (key) => INFO[key]?.num || 9999,
    legendary: (key) => LEGENDARY_DEX.has(INFO[key]?.num),
    ball: () => ITEM[me.look?.ball] || ITEM[DEFAULTS.ball],
    sfx: (name, volume) => playSfx(name, volume),
    back: () => {
      (show('builder'), renderRoster(currentTeam(), FORMATS[format]));
    },
  }),
  multiwatch = createMultiwatch({
    $: byId,
    el: el,
    show: show,
    sendMsg: (message) => {
      // on the /stream page, stream.wire turns a cupWatch into a streamWatch (and drops it for a replay)
      const wired = stream ? stream.wire(message) : message;
      wired && send(wired);
    },
    toast: toast,
    engineFor: (bundle) => (bundle ? loadEngine(bundle) : loadCurrentEngine()),
    calmCamera: (view) => calmCamera(view),
    lite: () => liteMode,
    fullScale: () => (isBroadcastPage ? 1 : renderScale()),
    sideName: (battleTeams, side) => sideName(battleTeams, side),
    cap: (text) => capitalizeWords(text),
    img: (key) => monImage(key),
    faceUrl: (trainer) => faceUrl(trainer),
    monName: (key) => displayName(key),
    onLeave: () => {
      me.cup ? (show('cup'), renderCup()) : (renderBuilder(), show('builder'));
    },
  });
// ---------------------------------------------------------------- the battle engine
// The engine bundle the server named (in welcome or /api/version); null: the default /engine.bundle.js.
let engineBundle = null;
// versionRequest: /api/version, not cached: the server's current engine bundle. engineImports: bundle -> its import promise.
// importEngine: imports a bundle; a retry adds ?r=<retry> so the browser fetches it again.
const versionRequest = fetch('/api/version', {
    cache: 'no-store',
  })
    .then((response) => response.json())
    .then((versionInfo) => (engineBundle ||= versionInfo.bundle || null))
    .catch(() => null),
  engineImports = {},
  importEngine = (bundle, retry = 0) => import((bundle ? `/bundles/${bundle}.js` : '/engine.bundle.js') + (retry ? `?r=${retry}` : '')),
  // a promise that resolves after ms milliseconds
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  /**
   * Imports an engine bundle once (none: the default engine), trying again after 1 s and after 3 s more. When all three fail the
   * promise is dropped from engineImports, so a later call starts over.
   * @param {string|null} bundle
   * @returns {Promise<object>}  the engine module
   */
  loadEngine = (bundle) =>
    (engineImports[bundle || ''] ||= importEngine(bundle)
      .catch(() => sleep(1e3).then(() => importEngine(bundle, 1)))
      .catch(() => sleep(3e3).then(() => importEngine(bundle, 2)))
      .catch((error) => {
        throw (delete engineImports[bundle || ''], error);
      })),
  // the engine of the server's current bundle (waits for /api/version when no bundle is known yet)
  loadCurrentEngine = async () => loadEngine(engineBundle || (await versionRequest)),
  // a player name: 2 to 16 letters, digits, spaces and . _ ' -; squashSpaces: one space between words, none at the ends
  NAME_PATTERN = /^[\p{L}\p{N} ._'-]{2,16}$/u,
  squashSpaces = (text) => text.replace(/\s+/g, ' ').trim();
// ---------------------------------------------------------------- the player, the broadcast pages, format and arena
// The WebSocket to the server (connect).
let socket = null;
// /broadcast (the championship broadcast overlay) and /stream (the live stream page) run here too. Their address may carry
// ?key=<32 or 48 hex>, the account token to use; their default name is 'PB Broadcast'.
const isStreamPage = location.pathname === '/stream',
  isBroadcastPage = location.pathname === '/broadcast' || isStreamPage;
if (isBroadcastPage) {
  const urlKey = new URLSearchParams(location.search).get('key');
  (urlKey && /^[a-f0-9]{32}$|^[a-f0-9]{48}$/.test(urlKey) && store.set('token', urlKey),
    store.get('name', '') || store.set('name', 'PB Broadcast'));
}
/**
 * The player: token, name and trainer (kept in the store), ladder (format -> rank and points), links (sign-in providers), and
 * everything else the server sends about them (look, stars, shiny, skins, mastery, cup, room, party, doll, ...).
 */
const me = {
    token: store.get('token', null),
    name: store.get('name', ''),
    trainer: store.get('trainer', 'red'),
    ladder: {},
    links: [],
  },
  // the /stream page's stream (stream.js) and the /broadcast page's broadcast (broadcast.js); null on other pages
  stream = isStreamPage
    ? startStream({
        multi: multiwatch,
        el: el,
        img: (key) => monImage(key),
        faceUrl: (trainer) => faceUrl(trainer),
        monName: (key) => displayName(key),
        sideName: (battleTeams, side) => sideName(battleTeams, side),
        sendMsg: (message) => send(message),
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
          img: (key) => monImage(key),
          faceUrl: (trainer) => faceUrl(trainer),
          monName: (key) => displayName(key),
          sideName: (battleTeams, side) => sideName(battleTeams, side),
          sendMsg: (message) => send(message),
          broadcastMix: broadcastMix,
          drawBracket: drawBracket,
          connected: () => socket?.readyState === 1,
        })
      : null;
// The chosen format ('3v3', '6v6', 'tag', ...) and online mode ('ranked' or 'casual'), and whether random teams are on (store
// 'format', 'mode', 'random'). formatKey: a format as the server keys it, 'r' + format for random teams.
let format = store.get('format', '3v3'),
  mode = store.get('mode', 'ranked');
['ranked', 'casual'].includes(mode) || (mode = 'ranked');
let randomTeams = store.get('random', false) === true;
const formatKey = (formatId = format, isRandom = randomTeams) => (isRandom ? 'r' + formatId : formatId);
// The chosen arena (store 'arena'), 'random' unless it is a known one.
let arena = store.get('arena', 'random');
arena !== 'random' && !ARENAS.some((arenaEntry) => arenaEntry.key === arena) && (arena = 'random');
/** Fills an arena select: randomLabel first (value 'random'), then every arena; selects value. */
const fillArenaSelect = (select, value, randomLabel = 'Random arena') => {
  (select.replaceChildren(new Option(randomLabel, 'random'), ...ARENAS.map((arenaEntry) => new Option(arenaEntry.name, arenaEntry.key))),
    (select.value = value));
};
fillArenaSelect(byId('arenaPick'), arena);
// The arena the player bans (store 'arenaBan'): 'none', and never the chosen arena.
let bannedArena = store.get('arenaBan', 'none');
(bannedArena === arena || !ARENAS.some((arenaEntry) => arenaEntry.key === bannedArena)) && (bannedArena = 'none');
// arenaSum: the arena choice and the ban as one line in #arenaSum (behind the Arena button). fillArenaBan: fills the ban select,
// the chosen arena disabled.
const arenaSum = () => {
    const summary = byId('arenaSum');
    summary &&
      (summary.textContent =
        (arena === 'random' ? 'Random' : arenaName(arena)) + (bannedArena !== 'none' ? ` \xB7 no ${arenaName(bannedArena)}` : ''));
  },
  fillArenaBan = () => {
    (byId('arenaBan').replaceChildren(
      new Option('No banned arena', 'none'),
      ...ARENAS.map((arenaEntry) => {
        const option = new Option(`Ban ${arenaEntry.name}`, arenaEntry.key);
        return ((option.disabled = arenaEntry.key === arena), option);
      }),
    ),
      (byId('arenaBan').value = bannedArena),
      arenaSum());
  };
// The Arena button shows or hides #arenaBox. Choosing the banned arena as your arena lifts the ban.
(fillArenaBan(),
  byId('arenaBtn') &&
    (byId('arenaBtn').onclick = () => {
      const wasHidden = byId('arenaBox').hidden;
      ((byId('arenaBox').hidden = !wasHidden), byId('arenaBtn').setAttribute('aria-expanded', String(wasHidden)));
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
// formatName: a format key's name ('Random ...' for a random-teams key). formatCounts: format key -> [playing, in line], from the
// server's activity. formatCount: a format's [playing, in line], its random-teams twin added.
const formatName = (key) =>
  FORMAT_NAME[key] || (key?.[0] === 'r' && FORMAT_NAME[key.slice(1)] ? `Random ${FORMAT_NAME[key.slice(1)]}` : key);
let formatCounts = {};
const formatCount = (key) => [0, 1].map((column) => (formatCounts[key]?.[column] || 0) + (formatCounts['r' + key]?.[column] || 0));
/** The live counts on the format tabs: a small number (.low when 2 or fewer) and a title with who is playing and in line. */
function renderFormatCounts() {
  for (const tab of byId('formats').children) {
    const [playing, waiting] = formatCount(tab.dataset.f),
      total = playing + waiting;
    let badge = tab.querySelector('.cnt');
    if (!total) {
      (badge?.remove(), tab.removeAttribute('title'));
      continue;
    }
    (badge || tab.append((badge = el('small', 'cnt'))),
      (badge.textContent = total),
      (tab.title = `${playing} playing${waiting ? ` \xB7 ${waiting} in line` : ''}`),
      badge.classList.toggle('low', total <= 2));
  }
}
/**
 * Who is online (the server's activity message): "N online" in #activity, a title with each format's counts, then the counts on
 * the format tabs.
 * @param {{online: number, f: object}} activity  f: format key -> [playing, in line]
 */
function renderActivity(activity) {
  const activityLine = byId('activity'),
    counts = (formatCounts = activity.f || {});
  (activityLine.replaceChildren(el('i', 'live', '●'), ` ${activity.online} online`),
    (activityLine.title =
      Object.keys(counts)
        .filter((key) => counts[key][0] + counts[key][1] > 0)
        .map((key) => `${formatName(key)}: ${counts[key][0]} playing${counts[key][1] ? `, ${counts[key][1]} in line` : ''}`)
        .join(' · ') || 'Nobody is in a battle right now'),
    (activityLine.hidden = false),
    renderFormatCounts());
}
// Battle mode -> its name. teams: format -> the team being built for it (store 'teams').
const MODE_NAMES = {
    ranked: 'Ranked',
    casual: 'Unranked',
    practice: 'Practice',
    friendly: 'Friendly',
    cup: 'Tournament',
    tower: 'Battle Tower',
  },
  teams = store.get('teams', {});
// Held items that no longer exist are dropped from the saved teams.
for (const team of Object.values(teams))
  if (team && team.items && typeof team.items == 'object')
    for (const slot of Object.keys(team.items)) HELD[team.items[slot]] || delete team.items[slot];
// rankText: "rank name · points" of a ladder entry ('' without a rank). ladderFields: the rank fields of a ladder entry, to keep in
// me.ladder.
const rankText = (entry, formatId = '') => (entry?.rankName ? `${entry.rankName} \xB7 ${ptsText(entry.pts, formatId)}` : ''),
  ladderFields = (entry) => ({
    pts: entry.pts,
    streak: entry.streak,
    tier: entry.tier,
    rank: entry.rank,
    rankName: entry.rankName,
    lo: entry.lo,
    hi: entry.hi,
    next: entry.next,
    season: entry.season,
    wins: entry.wins,
    losses: entry.losses,
    games: entry.games,
    allWins: entry.allWins,
    allLosses: entry.allLosses,
  });
// ---------------------------------------------------------------- profile button, own portrait, trainer, sign-in, Discord
/** The header's profile button: shown once the player has a name, with the name and the face (supporter look or own portrait when on). */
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
/**
 * The profile's portrait rows: the own portrait (on or off, Create or Edit in the doll editor; saving sends 'doll') and, for a
 * supporter, the supporter look (on or off: 'supLook'). A page without these rows is stale and reloads.
 */
function renderDollSettings() {
  const hasDoll = !!me.doll;
  if (!byId('profDollOn')) return reloadStalePage();
  ((byId('profDollOn').checked = !!me.doll?.on),
    (byId('profDollOn').disabled = !hasDoll),
    (byId('profDollText').textContent = hasDoll ? 'Use my own trainer portrait' : 'Your own trainer portrait: create one'),
    (byId('profDollEdit').textContent = hasDoll ? 'Edit' : 'Create'),
    (byId('profDollFace').hidden = !hasDoll),
    hasDoll && (byId('profDollFace').src = dollUrl(me.doll)),
    (byId('profDollOn').onchange = (event) => {
      me.doll &&
        send({
          t: 'doll',
          doll: {
            ...me.doll,
            on: event.target.checked,
          },
        });
    }));
  const supporter = me.sup,
    supporterRow = byId('profSupRow');
  (supporterRow &&
    ((supporterRow.hidden = !supporter),
    supporter &&
      ((byId('profSupFace').src = dollUrl({
        on: true,
        sup: supporter.id,
      })),
      (byId('profSupText').textContent = `Use my supporter look (${supporter.name})`),
      (byId('profSupOn').checked = !!supporter.on),
      (byId('profSupOn').onchange = (event) =>
        send({
          t: 'supLook',
          on: event.target.checked,
        })))),
    (byId('profDollEdit').onclick = () =>
      openDollEditor({
        doll: me.doll,
        toast: toast,
        onSave: (doll) => {
          (send({
            t: 'doll',
            doll: doll,
          }),
            toast(doll ? 'Saved. Your card, the VS screen and the battle show your trainer.' : 'Portrait deleted.'));
        },
      })));
}
/**
 * Fills a trainer picker: a radio button with the face and name of each trainer. A trainer that must be unlocked shows how (and says
 * so when tapped); one kept for named players (only) is left out unless the player may use it or it is selected. Picking one
 * calls onPick(key) and redraws. The selected trainer is scrolled into view.
 * @param {HTMLElement} container
 * @param {string} selected  the selected trainer's key
 * @param {(key: string) => void} onPick
 */
function renderTrainerPick(container, selected, onPick) {
  (container.replaceChildren(
    ...TRAINERS.filter(
      (trainer) => trainer.key === selected || !LOCKED_TRAINERS[trainer.key]?.only || trainerOk(trainer.key, unlockProgress()),
    ).map((trainer) => {
      const button = el('button', 'trainer');
      ((button.type = 'button'),
        button.setAttribute('role', 'radio'),
        button.setAttribute('aria-checked', String(trainer.key === selected)));
      const face = new Image();
      ((face.src = faceUrl(trainer.key)), (face.alt = ''));
      const lock = trainer.key !== selected && !trainerOk(trainer.key, unlockProgress()) ? LOCKED_TRAINERS[trainer.key] : null;
      return (
        button.append(face, el('span', '', trainer.name)),
        lock && (button.classList.add('locked'), button.append(el('small', 'req', unlockText(lock)))),
        (button.onclick = () => {
          if (lock) {
            (toast(`${trainer.name} unlocks ${unlockText(lock, true)}.`), shake(button));
            return;
          }
          (onPick(trainer.key), renderTrainerPick(container, trainer.key, onPick));
        }),
        button
      );
    }),
  ),
    setTimeout(() => {
      const checked = container.querySelector('[aria-checked=true]');
      checked &&
        checked.offsetTop + checked.offsetHeight > container.clientHeight &&
        (container.scrollTop = checked.offsetTop - container.clientHeight / 2 + checked.offsetHeight / 2);
    }, 0));
}
// The server's sign-in options (/api/auth): providers [{id, name}] and whether guests may play.
let authInfo = {
  providers: [],
  guests: true,
};
// /api/auth, read into authInfo.
const authRequest = fetch('/api/auth')
    .then((response) => response.json())
    .then((info) => (authInfo = info))
    .catch(() => {}),
  // a sign-in provider's name (its id when it is not known)
  providerName = (id) => authInfo.providers.find((provider) => provider.id === id)?.name || id,
  // a sign-in error code (the welcome's signinError) -> its message
  SIGNIN_ERRORS = {
    expired: 'That sign-in took too long. Try again.',
    browser: 'That sign-in was started in another browser. Try again here.',
    cancelled: 'Sign-in was cancelled.',
    provider: 'Sign-in did not go through. Try again in a moment.',
  },
  // The address after a sign-in: #signin (it worked) or #signin-error=code. After the Discord link flow: #link-discord (link once
  // signed in: store 'pendingDiscord'), #discord-linked or #discord-link-error. These hashes are taken off the address.
  signinHash = location.hash.match(/^#signin(?:-error=(\w+))?$/),
  discordHash = location.hash.match(/^#(link-discord|discord-linked|discord-link-error)$/)?.[1];
discordHash &&
  (discordHash === 'link-discord' && store.set('pendingDiscord', true),
  history.replaceState(null, '', location.pathname + location.search));
/** Asks the server for the Discord roles link (/auth/discord-roles/start) and goes there; on the old address it moves first. */
async function startDiscordLink() {
  try {
    if (onOldAddress) return moveNow();
    const response = await fetch('/auth/discord-roles/start', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        token: me.token,
      }),
    });
    if (!response.ok)
      throw new Error(response.status === 401 ? 'Sign in first, then link Discord.' : 'Linking is not available right now.');
    location.href = (await response.json()).url;
  } catch (error) {
    toast(error.message);
  }
}
/** The profile's Discord box (when the account can link): "Link your rank to Discord", or what the link does and Unlink. */
function renderDiscordBox() {
  const box = byId('discordBox'),
    discord = me.discord;
  if (((box.hidden = !discord?.linkable), box.hidden)) return;
  const button = el('button', discord.linked ? 'ghost small' : 'small', discord.linked ? 'Unlink' : 'Link your rank to Discord');
  ((button.type = 'button'),
    (button.onclick = () =>
      discord.linked
        ? send({
            t: 'discordUnlink',
          })
        : startDiscordLink()),
    box.replaceChildren(
      el('label', '', 'Discord'),
      el(
        'p',
        'muted small',
        discord.linked
          ? `Linked${discord.name ? ` to ${discord.name}` : ''}: your rank, wins and medallions show on your Discord profile, and the PB Discord gives roles for them.`
          : 'Show your rank on your Discord profile and get rank roles in the PB Discord.',
      ),
      button,
    ));
}
{
  // #room=CODE or #cup=CODE (6 letters and digits, or the championship's S2): kept as pendingRoom / pendingCup, opened after the
  // welcome, and taken off the address.
  const match = location.hash.match(/^#(room|cup)=([A-Za-z0-9]{6}|S2|s2)$/);
  match &&
    (store.set(match[1] === 'room' ? 'pendingRoom' : 'pendingCup', match[2].toUpperCase()),
    history.replaceState(null, '', location.pathname + location.search));
}
// #replay=N: a replay to play once the page is up. justSignedIn: the page came back from a sign-in that worked (hello says so).
const hashReplayId = +(location.hash.match(/^#replay=(\d{1,9})$/)?.[1] || 0);
hashReplayId && history.replaceState(null, '', location.pathname + location.search);
let justSignedIn = !!signinHash && !signinHash[1];
signinHash && history.replaceState(null, '', location.pathname + location.search);
/** Starts a sign-in with a provider: /auth/start gives the provider's page to go to. On the old address it moves first. */
async function startSignIn(provider) {
  try {
    if (onOldAddress) return moveNow();
    const answer = await (
      await fetch('/auth/start', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          provider: provider,
          token: me.token,
        }),
      })
    ).json();
    if (!answer.url) throw new Error(answer.error);
    location.href = answer.url;
  } catch (error) {
    toast(error.message || 'Sign-in is not available right now.');
  }
}
// a button (its class: the provider's id) that signs in with a provider
const signInButton = (provider, label) => {
  const button = el('button', provider.id, label);
  return ((button.type = 'button'), (button.onclick = () => startSignIn(provider.id)), button);
};
/**
 * The welcome screen's sign-in part: the guest Start button (when guests may play), why to sign in, and a button per provider
 * that keeps the typed name (when valid) and the trainer before it signs in.
 * @param {string} [reason]  the line to show instead of the default one
 */
function renderSignIn(reason = '') {
  ((byId('startBtn').hidden = !authInfo.guests),
    (byId('signinBox').hidden = !authInfo.providers.length),
    (byId('newHere').hidden = authInfo.guests || !authInfo.providers.length),
    (byId('signinWhy').textContent =
      reason ||
      (authInfo.guests
        ? 'Have an account? Sign in to keep your rating on any device.'
        : 'Sign in to play. Already have an account? Sign in with the same Discord or Google and you are back where you left off.')),
    byId('signinBtns').replaceChildren(
      ...authInfo.providers.map((provider) => {
        const button = signInButton(provider, `Sign in with ${provider.name}`);
        return (
          (button.onclick = () => {
            const typedName = squashSpaces(byId('nameInput').value);
            (NAME_PATTERN.test(typedName) ? ((me.name = typedName), store.set('name', typedName)) : ((me.name = ''), store.set('name', '')),
              store.set('trainer', me.trainer),
              startSignIn(provider.id));
          }),
          button
        );
      }),
    ));
}
// A welcome screen held back while a replay plays ({note}); closeReplay shows it.
let pendingWelcome = null;
/**
 * The welcome screen: the name, the trainer picker and the sign-in part. Waits in pendingWelcome while a replay plays.
 * @param {string} [note]  why to sign in (renderSignIn's reason)
 */
function showWelcome(note) {
  if (game?.replay) {
    pendingWelcome = {
      note: note,
    };
    return;
  }
  (show('welcome'),
    renderTrainerPick(byId('trainerPick'), me.trainer, (trainer) => {
      me.trainer = trainer;
    }),
    (byId('nameInput').value = me.name || ''),
    byId('nameInput').focus(),
    renderSignIn(note));
}
// ---------------------------------------------------------------- emblems and badges
// Tier -> [ball colour, the SVG marks drawn on the ball] for the season emblems.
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
  // a season's name (ranks.js)
  seasonLabel = (season) => seasonName(season);
/**
 * A season emblem: the tier's ball as an SVG, titled with the tier, season and format.
 * @param {{tier: string, season: number, fmt: string}} emblem
 * @param {boolean} [big]
 */
function tierEmblem(emblem, big = false) {
  const [ballColor, marks] = TIER_BALLS[emblem.tier] || TIER_BALLS['Poké Ball'],
    badge = el('span', 'emblem' + (big ? ' big' : ''));
  return (
    (badge.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/><path d="M1.6 12a10.4 10.4 0 0 1 20.8 0z" fill="${ballColor}" stroke="#0b0d16" stroke-width="1.6"/>${marks}<path d="M1.6 12h20.8" stroke="#0b0d16" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/></svg>`),
    (badge.title = `${emblem.tier} \xB7 ${seasonLabel(emblem.season)} season \xB7 ${formatName(emblem.fmt)}`),
    badge
  );
}
// Makes the gradient ids in cupEmblem's SVGs unique on the page.
let svgIdCount = 0;
/**
 * A tournament win as an emblem: a golden trophy, or a teal shield for the Asterra cup (kind 'asterra'); titled with the cup's name.
 * @param {{kind?: string, name: string}} win
 * @param {boolean} [big]
 */
function cupEmblem(win, big = false) {
  if (win.kind === 'asterra') {
    const badge = el('span', 'emblem cup' + (big ? ' big' : '')),
      idPrefix = 'hc' + svgIdCount++;
    return (
      (badge.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${idPrefix}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fe0c8"/><stop offset="1" stop-color="#11706a"/></linearGradient><linearGradient id="${idPrefix}s" x1="0" x2="1"><stop offset="0" stop-color="#9aa4b4"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#b8c0cc"/></linearGradient></defs><path d="M16 2 L28 7 V16 C28 23 22 28 16 30 C10 28 4 23 4 16 V7 Z" fill="url(#${idPrefix}g)" stroke="#06302c" stroke-width="1.5"/><path d="M9 20 L10 12 L13.5 15.5 L16 10 L18.5 15.5 L22 12 L23 20 Z" fill="url(#${idPrefix}s)" stroke="#2a3340" stroke-width="1"/><rect x="9" y="20.5" width="14" height="2.4" rx="1" fill="url(#${idPrefix}s)" stroke="#2a3340" stroke-width=".8"/></svg>`),
      (badge.title = win.name),
      badge
    );
  }
  const badge = el('span', 'emblem cup' + (big ? ' big' : '')),
    idPrefix = 'tc' + svgIdCount++;
  return (
    (badge.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${idPrefix}g" x1="0" x2="1"><stop offset="0" stop-color="#a86a00"/><stop offset=".28" stop-color="#ffd84a"/><stop offset=".45" stop-color="#fff3b0"/><stop offset=".62" stop-color="#ffc21a"/><stop offset="1" stop-color="#8f5600"/></linearGradient><linearGradient id="${idPrefix}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf33"/><stop offset="1" stop-color="#b87400"/></linearGradient><linearGradient id="${idPrefix}b" x1="0" x2="1"><stop offset="0" stop-color="#3b1f5c"/><stop offset=".5" stop-color="#6a3aa0"/><stop offset="1" stop-color="#2a1545"/></linearGradient></defs><path d="M8.6 6.2H4.4v2.6c0 3.6 2.6 6 6 6.4" fill="none" stroke="#4a2c00" stroke-width="3.4" stroke-linecap="round"/><path d="M23.4 6.2h4.2v2.6c0 3.6-2.6 6-6 6.4" fill="none" stroke="#4a2c00" stroke-width="3.4" stroke-linecap="round"/><path d="M8.6 6.2H4.4v2.6c0 3.6 2.6 6 6 6.4" fill="none" stroke="url(#${idPrefix}d)" stroke-width="1.8" stroke-linecap="round"/><path d="M23.4 6.2h4.2v2.6c0 3.6-2.6 6-6 6.4" fill="none" stroke="url(#${idPrefix}d)" stroke-width="1.8" stroke-linecap="round"/><path d="M7.6 3.2h16.8v5.6c0 5.6-3.6 9.4-8.4 9.8-4.8-.4-8.4-4.2-8.4-9.8z" fill="url(#${idPrefix}g)" stroke="#4a2c00" stroke-width="1.1" stroke-linejoin="round"/><rect x="7.2" y="2.4" width="17.6" height="2.3" rx="1.1" fill="url(#${idPrefix}d)" stroke="#4a2c00" stroke-width="1"/><path d="M10 6v3c0 3.2 1.4 5.6 3.4 7" fill="none" stroke="#fffbe0" stroke-width="1.2" stroke-linecap="round" opacity=".7"/><path d="m16 6.4 1.25 2.55 2.8.4-2.03 1.98.48 2.8L16 12.8l-2.5 1.33.48-2.8-2.03-1.98 2.8-.4z" fill="#fffbe6" stroke="#a86a00" stroke-width=".6" stroke-linejoin="round"/><path d="M14.2 18.4h3.6l-.5 3.2h-2.6z" fill="url(#${idPrefix}g)" stroke="#4a2c00" stroke-width="1"/><rect x="11.6" y="21.2" width="8.8" height="2" rx=".9" fill="url(#${idPrefix}d)" stroke="#4a2c00" stroke-width="1"/><path d="M9.4 23.6h13.2l1.2 5.6H8.2z" fill="url(#${idPrefix}b)" stroke="#1a0b2e" stroke-width="1" stroke-linejoin="round"/><rect x="12.4" y="25.2" width="7.2" height="2.4" rx=".5" fill="url(#${idPrefix}g)" stroke="#4a2c00" stroke-width=".6"/><rect x="7.4" y="28.8" width="17.2" height="1.8" rx=".8" fill="url(#${idPrefix}d)" stroke="#4a2c00" stroke-width="1"/></svg>`),
    (badge.title = win.name),
    badge
  );
}
// appendLeagueTags: appends the league tag (league.js) of each player that has one, small when asked or when there are several.
// appendCupEmblems: appends a cupEmblem per tournament win. placingBadge: a season placing badge (#1, #2, #3), titled with the
// season and format. appendPlacings: appends the placing badges, newest season first, then best place first.
const appendLeagueTags = (element, players, small = false) => {
    const tags = (players || []).map((player) => leagueTag(player?.league, small || players.length > 1)).filter(Boolean);
    tags.length && element.append(...tags);
  },
  appendCupEmblems = (element, wins) => {
    for (const win of wins || []) element.append(cupEmblem(win));
  },
  placingBadge = (placing, big = false) => {
    const badge = el('span', `placing p${placing.place}${big ? ' big' : ''}`, `#${placing.place}`);
    return ((badge.title = `${seasonLabel(placing.season)} \xB7 ${formatName(placing.fmt)} \xB7 #${placing.place}`), badge);
  },
  appendPlacings = (element, placings) => {
    for (const placing of (placings || []).slice().sort((a, b) => (b.season > a.season) - (b.season < a.season) || a.place - b.place))
      element.append(placingBadge(placing));
  };
// ---------------------------------------------------------------- challenges
// The daily and weekly challenges and the Star Road state, from the server's 'challenges' message.
let challenges = null;
// the time until a moment: "N h", or "N days" from 48 hours
const timeLeftText = (endsAt) => {
  const hours = Math.max(0, Math.round((endsAt - Date.now()) / 36e5));
  return hours >= 48 ? `${Math.round(hours / 24)} days` : `${hours} h`;
};
/**
 * The challenges box (#chBox): a header with the stars and title, and when open (store 'chFolded', folded at first) the next Star
 * Road reward and two columns: today's challenges (1 star each) and this week's (3 stars each), each with its progress bar.
 */
function renderChallenges() {
  const box = byId('chBox');
  if (!challenges) {
    box.hidden = true;
    return;
  }
  const challengeRows = (list, kind) =>
      list.map((challenge) => {
        const row = el('div', 'ch ' + kind + (challenge.done ? ' done' : '')),
          fill = el('i');
        fill.style.width = `${(challenge.n / challenge.goal) * 100}%`;
        const bar = el('span', 'prog');
        return (
          bar.append(fill),
          row.append(el('span', 'txt', challenge.text), el('span', 'cnt', challenge.done ? '✓' : `${challenge.n}/${challenge.goal}`), bar),
          row
        );
      }),
    isFolded = store.get('chFolded', true),
    doneCount = (list) => list.filter((challenge) => challenge.done).length,
    header = el('button', 'chhead');
  if (
    ((header.type = 'button'),
    header.setAttribute('aria-expanded', String(!isFolded)),
    header.append(
      el('b', '', 'Challenges'),
      el('span', 'stars', `\u2605 ${challenges.stars}${challenges.title ? ` \xB7 ${challenges.title}` : ''}`),
      el(
        'span',
        'muted small',
        isFolded
          ? `today ${doneCount(challenges.day.list)}/${challenges.day.list.length} \xB7 week ${doneCount(challenges.week.list)}/${challenges.week.list.length}`
          : challenges.next
            ? `${challenges.next.stars - challenges.stars} \u2605 to ${challenges.next.title}`
            : '',
      ),
      el('span', 'grow'),
      el('span', 'chev', isFolded ? '▸' : '▾'),
    ),
    (header.onclick = () => {
      (store.set('chFolded', !isFolded), renderChallenges());
    }),
    isFolded)
  ) {
    (box.replaceChildren(header), (box.hidden = false));
    return;
  }
  const reward = nextReward(challenges.stars),
    roadLine = el(
      'div',
      'muted small chroad',
      reward
        ? `Next reward at ${reward.stars} \u2605: ${KINDS[reward.kind]} \xB7 ${reward.name} (see your trainer panel)`
        : 'Every Star Road reward unlocked.',
    ),
    dayColumn = el('div', 'chcol'),
    weekColumn = el('div', 'chcol');
  (dayColumn.append(
    el('div', 'chsub', `Today \xB7 new in ${timeLeftText(challenges.day.ends)} \xB7 1 \u2605 each`),
    ...challengeRows(challenges.day.list, 'daily'),
  ),
    weekColumn.append(
      el('div', 'chsub', `This week \xB7 new in ${timeLeftText(challenges.week.ends)} \xB7 3 \u2605 each`),
      ...challengeRows(challenges.week.list, 'weekly'),
    ));
  const columns = el('div', 'chcols');
  (columns.append(dayColumn, weekColumn), box.replaceChildren(header, roadLine, columns), (box.hidden = false));
}
// ---------------------------------------------------------------- the Season Championship
// The player's Season Championship state, from the server's 'champ' message (see renderChamp). dateTimeText: a short local date
// and time (weekday, day, month, hour and minute).
let champ = null;
const dateTimeText = (time) =>
  new Date(time).toLocaleString(void 0, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
/** The server's championship answer: keeps it, shows its error or ok line, redraws, and asks again in 8 s while it is pending. */
function onChamp(message) {
  ((champ = message.champ),
    message.error && toast(message.error),
    message.ok && toast(message.ok),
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
/**
 * The Season Championship box (#champBox), folded or open (store 'champFolded'). The header shows the cup's name, your standing and
 * the next date. Open: how it works, where you stand, the team you would play with (entered, from the cut-off list, or your
 * most-used ranked team), "Enter the team on screen" (champEnter) and back to the most-used one (champWithdraw) while entries are
 * open, the "keep me out" box (champOptOut) before the cut-off, and the bracket button once the list is final.
 */
function renderChamp() {
  const box = byId('champBox');
  if (!champ) {
    box.hidden = true;
    return;
  }
  const state = champ,
    isFolded = store.get('champFolded', false),
    entry = state.entry,
    header = el('button', 'chhead');
  ((header.type = 'button'), header.setAttribute('aria-expanded', String(!isFolded)));
  const standing = state.pending
    ? '…'
    : state.optOut
      ? 'staying out'
      : state.place
        ? `seed #${state.place}${state.closed ? '' : ' right now'}`
        : state.closed
          ? 'not in'
          : 'not in yet';
  if (
    (header.append(
      el('b', '', `\u{1F3C6} ${state.name}`),
      el('span', 'stars', standing),
      el(
        'span',
        'muted small',
        state.closed
          ? state.startsAt
            ? `${state.resumes ? 'resumes' : 'starts'} ${dateTimeText(state.startsAt)}${state.teamsOpen && state.place ? ` \xB7 change your team by ${dateTimeText(state.teamsUntil)}` : ''}`
            : 'list is final'
          : state.cutoff
            ? `lock your team by ${dateTimeText(state.cutoff)}`
            : 'cut-off date coming soon',
      ),
      el('span', 'grow'),
      el('span', 'chev', isFolded ? '▸' : '▾'),
    ),
    (header.onclick = () => {
      (store.set('champFolded', !isFolded), renderChamp());
    }),
    isFolded)
  ) {
    (box.replaceChildren(header), (box.hidden = false));
    return;
  }
  const startText = state.startsAt ? dateTimeText(state.startsAt) : 'date coming soon',
    parts = [
      header,
      el(
        'p',
        'small',
        `The top ${state.size} players of the ${formatName(state.format)} ladder ${state.closed ? 'at the cut-off play' : 'at the cut-off will play'} a live ${state.size}-player double-elimination tournament here on the site (${startText}), streamed on the PB YouTube channel.${state.resumes ? ` It already started: the matches played so far count, and it resumes from where it left off with the same ${state.size} qualified players.` : ''}${state.teamsOpen ? ` Teams are open again: the qualified players can change their team until ${dateTimeText(state.teamsUntil)}. Then teams lock.` : ''} Lose once and you drop to the losers bracket; lose twice and you're out. Have the site open on the day: if you're not there, the bot plays your matches for you. ${state.closed ? (state.place ? `You play with ${state.teamsOpen ? 'the team you enter here before the deadline (first = lead, same team all tournament), or else ' : ''}your team from the cut-off list.` : '') : `You play with your locked team: the one you enter here (first = lead, same team all tournament), or else your most-used ${formatName(state.format)} ranked team this season.`}`,
      ),
    ],
    // why you are not in, by the server's blocker code (a blocker with a '/', games played of games needed, gets its own line)
    blockerTexts = {
      banned: 'This account cannot take part.',
      'not signed in': 'Sign in with Discord or Google to take part.',
      'no team': `Play ${formatName(state.format)} ranked battles this season so you have a team, or enter one below.`,
    },
    standText = state.pending
      ? 'Working out your place…'
      : state.optOut
        ? "You chose to stay out, so you won't be in the bracket."
        : state.closed
          ? state.place
            ? `You're in! Seed #${state.place} of ${state.size}.${state.teamsOpen ? ` You can change your team until ${dateTimeText(state.teamsUntil)}: build it above and press "Enter the team on screen".` : ''}`
            : 'You did not qualify this time.'
          : state.place
            ? `If the list were taken now, you'd be seed #${state.place} of ${state.size}.`
            : state.blocker && state.blocker.includes('/')
              ? `Play ${state.minGames} ${formatName(state.format)} ranked battles this season to qualify (${state.games}/${state.minGames}).`
              : blockerTexts[state.blocker] ||
                `Not in the top ${state.size} right now: keep climbing the ${formatName(state.format)} ladder.`;
  parts.push(el('p', 'champstand', standText));
  const team =
    state.team ||
    (entry && {
      ...entry,
      source: 'entered',
    });
  if (team && !state.optOut) {
    const teamRow = el('div', 'champteam');
    (team.mons.forEach((key, index) => {
      const chip = el('span', 'champmon');
      (chip.append(
        monImage(key),
        el('span', '', `${index === 0 ? 'Lead: ' : ''}${displayName(key)}${team.gimmick?.mon === index ? ' (Mega)' : ''}`),
      ),
        teamRow.append(chip));
    }),
      parts.push(
        el(
          'div',
          'muted small',
          team.source === 'entered'
            ? `Your entered team${entry ? ` (${dateTimeText(entry.at)})` : ''}:`
            : team.source === 'list'
              ? `Your team from the cut-off list${state.teamsOpen ? ' (enter one to change it)' : ''}:`
              : `Your most-used ${formatName(state.format)} ranked team${state.closed ? '' : ' (enter one to choose)'}:`,
        ),
        teamRow,
      ));
  }
  if (!state.closed || (state.teamsOpen && state.place)) {
    const buttonRow = el('div', 'row wrap');
    if (!state.optOut && (state.closed || state.blocker !== 'not signed in')) {
      const screenTeam = currentTeam(),
        canEnter = format === state.format && screenTeam.mons.length === FORMATS[state.format] && !teamProblem(screenTeam),
        enterButton = el('button', 'primary', entry ? 'Replace with the team on screen' : 'Enter the team on screen');
      if (
        ((enterButton.type = 'button'),
        (enterButton.disabled = !canEnter),
        (enterButton.onclick = () =>
          send({
            t: 'champEnter',
            team: teamForServer(screenTeam),
          })),
        buttonRow.append(enterButton),
        entry)
      ) {
        const withdrawButton = el('button', 'ghost', state.closed ? 'Keep my cut-off team' : 'Use my most-used team');
        ((withdrawButton.type = 'button'),
          (withdrawButton.onclick = () =>
            send({
              t: 'champWithdraw',
            })),
          buttonRow.append(withdrawButton));
      }
      (parts.push(buttonRow),
        canEnter ||
          parts.push(
            el(
              'p',
              'muted small',
              format !== state.format
                ? `To enter a team: switch the format above to ${formatName(state.format)} and build a full team.`
                : `To enter this team: ${teamProblem(screenTeam) || 'build a full team above'}.`,
            ),
          ));
    }
    if (!state.closed) {
      const optOutLabel = el('label', 'champok'),
        checkbox = el('input');
      ((checkbox.type = 'checkbox'),
        (checkbox.checked = state.optOut),
        (checkbox.onchange = () =>
          send({
            t: 'champOptOut',
            out: checkbox.checked,
          })),
        optOutLabel.append(checkbox, el('span', '', ' Keep me out of the championship and its stream (you will not be in the bracket).')),
        parts.push(optOutLabel));
    }
  }
  if (state.closed) {
    const bracketButton = el('button', 'primary', '🏆 Open the championship bracket');
    ((bracketButton.type = 'button'), (bracketButton.onclick = openChampBracket), parts.push(bracketButton));
  }
  (box.replaceChildren(...parts), (box.hidden = false));
}
// The championship runs as a tournament with this code. champLive: the server's 'champLock' message (lock: online play is closed,
// stream: the YouTube link, name). titleBlinkTimer: blinks the tab title while your championship match is next.
const CHAMP_CUP_CODE = 'S2';
let champLive = null,
  titleBlinkTimer = null;
/** Opens the championship's bracket (asks for its tournament with cupView). */
function openChampBracket() {
  (unlockAudio(),
    (cupRequested = true),
    send({
      t: 'cupView',
      code: CHAMP_CUP_CODE,
    }));
}
/** The banner shown while the championship is live or streamed: its name, whether online play is closed, Bracket and Watch. */
function renderChampBanner() {
  const banner = byId('champBanner');
  if (!banner) return;
  const live = champLive;
  if (((banner.hidden = !live?.lock && !live?.stream), banner.hidden)) return;
  const bracketButton = el('button', 'primary small', 'Bracket');
  bracketButton.onclick = openChampBracket;
  const parts = live.lock
    ? [
        el('b', '', `\u{1F3C6} The ${live.name} is live!`),
        el('span', 'grow small', ' Online play is closed until it ends. Practice and the Battle Tower are open.'),
        bracketButton,
      ]
    : [el('b', '', `\u{1F3C6} The ${live.name}`), el('span', 'grow small', ' Watch it live on YouTube, with chat betting.'), bracketButton];
  if (live.stream) {
    const watchLink = el('a', 'button small', '▶ Watch on YouTube');
    ((watchLink.href = live.stream), (watchLink.target = '_blank'), (watchLink.rel = 'noopener'), parts.splice(2, 0, watchLink));
  }
  banner.replaceChildren(...parts);
}
/**
 * Your championship match is next (the server's 'champCall'): a sound and, while it is calling, a toast and the bracket (when not
 * in a battle). In a hidden tab the title blinks every second until the tab is shown again.
 */
function onChampCall(message) {
  if (
    (playSfx('ready', 1),
    message.phase === 'calling' && (toast('Your championship match is next! Press Ready.'), game || openChampBracket()),
    !document.hidden || titleBlinkTimer)
  )
    return;
  const originalTitle = document.title;
  let blinkOn = false;
  titleBlinkTimer = setInterval(() => {
    ((blinkOn = !blinkOn), (document.title = blinkOn ? '🏆 Your match!' : originalTitle));
  }, 1e3);
  const stopBlinking = () => {
    document.hidden ||
      (clearInterval(titleBlinkTimer),
      (titleBlinkTimer = null),
      (document.title = originalTitle),
      document.removeEventListener('visibilitychange', stopBlinking));
  };
  document.addEventListener('visibilitychange', stopBlinking);
}
// champAdmin: sends an admin action for the championship (adminChampRun). groupMinutes: about how long a group of matches takes.
const champAdmin = (action, extra = {}) =>
    send({
      t: 'adminChampRun',
      token: me.token,
      act: action,
      ...extra,
    }),
  groupMinutes = (formatId) => (formatId === '3v3' ? 3 : 6);
/**
 * The championship tournament's own box (#cupMe): before the start your seed and what to expect; while it runs your next match
 * (how many groups until it), the Ready button when it is two groups away or less, a pause notice, the stream link; and for
 * admins the start, pause, lock, stream link, stream view, recap and broadcast scene buttons.
 * @param {object} cup  me.cup of a championship tournament (cup.champ: the championship's state)
 */
function renderChampStatus(cup) {
  const box = byId('cupMe'),
    champState = cup.champ,
    myState = champState.me,
    group = champState.group,
    parts = [],
    groupLine =
      group && cup.state === 'running'
        ? `Group ${group.n} \xB7 ${group.matches.length} match${group.matches.length > 1 ? 'es' : ''} at once \xB7 ${group.phase === 'calling' ? `starting in ${Math.max(0, Math.ceil(((group.callEndsAt || Date.now()) - Date.now()) / 1e3))} s (${group.ready}/${group.of} ready)` : group.phase === 'playing' ? 'playing now' : 'done'}${champState.paused ? ' · paused' : ''} \xB7 ${champState.playersIn} players left`
        : '';
  if (!champState.started)
    parts.push(
      el('b', '', cup.you >= 0 ? `You're in! Seed #${cup.you + 1} of ${cup.players.length}.` : `${cup.players.length} players qualified.`),
      el(
        'p',
        'muted small',
        `${champState.startsAt ? `Starts ${dateTimeText(champState.startsAt)}. ` : ''}${cup.you >= 0 ? 'Your path is in the bracket below (Find me). Keep this page open when it starts: when your match comes up you hear a sound and get a Ready button. If you are not here, your team fights on auto.' : 'The bracket below is set: see every path to the final. Once it starts, every live match is in it to watch.'}`,
      ),
    );
  else if (cup.state === 'done') parts.push(el('b', '', `\u{1F3C6} Champion: ${cup.champion}`));
  else if (cup.you < 0) parts.push(el('b', '', "You're watching"), el('p', 'muted small', groupLine));
  else if (myState?.out)
    parts.push(
      el('b', '', 'You are out. Thanks for playing!'),
      el('p', 'muted small', `You can keep watching the matches below. ${groupLine}`),
    );
  else if (myState) {
    const myMatch = cup.rounds.flat().find((match) => match.mine && match.winner == null && !match.empty),
      opponent = myMatch && (myMatch.my === 0 ? myMatch.b : myMatch.a),
      next = myState.next,
      headline = myMatch?.live
        ? 'Your match is on!'
        : next?.groups === 0
          ? next.phase === 'calling'
            ? `Your match is starting${opponent ? ` vs ${opponent.name}` : ''}!`
            : 'Your match is starting!'
          : next?.groups === 1
            ? `You're in the next group${opponent ? ` (vs ${opponent.name})` : ''}`
            : next
              ? `About ${next.groups} groups until your match (about ${next.groups * groupMinutes(cup.format)} min)`
              : 'Waiting…';
    if (
      (parts.push(el('b', '', headline)),
      parts.push(
        el(
          'p',
          'muted small',
          `${myState.losses === 1 ? 'Losers bracket: one more loss and you are out. ' : 'Winners bracket. '}Stay on this page: your match starts by itself, and your team fights on auto if you are away. ${groupLine}`,
        ),
      ),
      next && next.groups <= 2 && !myMatch?.live)
    ) {
      const readyButton = el('button', myState.ready ? '' : 'primary big', myState.ready ? '✓ Ready' : 'Ready');
      ((readyButton.disabled = myState.ready),
        (readyButton.onclick = () => {
          (unlockAudio(),
            loadCurrentEngine().catch(() => {}),
            send({
              t: 'champReady',
            }));
        }));
      const readyRow = el('div', 'row wrap');
      (readyRow.append(el('span', 'grow'), readyButton), parts.push(readyRow));
    }
  }
  if (
    (champState.started &&
      champState.paused &&
      champState.startsAt > Date.now() &&
      parts.unshift(
        el(
          'p',
          'champstand',
          `Paused: it resumes ${dateTimeText(champState.startsAt)} from where it left off. The matches already played count.`,
        ),
      ),
    champState.stream && cup.state !== 'done')
  ) {
    const watchRow = el('div', 'row wrap champwatch'),
      watchLink = el('a', 'button primary small', '▶ Watch the stream on YouTube');
    ((watchLink.href = champState.stream),
      (watchLink.target = '_blank'),
      (watchLink.rel = 'noopener'),
      watchRow.append(watchLink, el('span', 'muted small', 'Live with chat betting')),
      parts.push(watchRow));
  }
  if (champState.admin) {
    const adminRow = el('div', 'row wrap champadmin'),
      // adds a small admin button
      addAdminButton = (label, onClick, className = '') => {
        const button = el('button', className + ' small', label);
        ((button.type = 'button'), (button.onclick = onClick), adminRow.append(button));
      };
    (adminRow.append(el('span', 'muted small', 'Admin:')),
      champState.started
        ? cup.state === 'running' &&
          addAdminButton(champState.paused ? 'Resume' : 'Pause', () => champAdmin(champState.paused ? 'resume' : 'pause'))
        : addAdminButton(
            'Start the championship',
            () => confirm(`Start the ${cup.name} with ${cup.players.length} players now? Online play closes.`) && champAdmin('start'),
            'primary',
          ),
      addAdminButton(champState.lock ? 'Open online play' : 'Close online play', () =>
        champAdmin('lock', {
          on: !champState.lock,
        }),
      ),
      addAdminButton(champState.stream ? 'Stream link ✓' : 'Set stream link', () => {
        const link = prompt('YouTube stream link (https://…), empty to clear:', champState.stream || '');
        link != null &&
          champAdmin('stream', {
            url: link.trim(),
          });
      }),
      champState.started &&
        cup.state === 'running' &&
        addAdminButton(
          '📺 Stream view',
          () => {
            (unlockAudio(),
              multiwatch.open(me.cup, {
                stream: true,
              }));
          },
          'primary',
        ),
      champState.recap &&
        (champState.recap.held
          ? addAdminButton(
              '▶ Recap: go on',
              () =>
                champAdmin('recap', {
                  do: 'release',
                }),
              'primary',
            )
          : (addAdminButton(
              '⏸ Hold recap',
              () =>
                champAdmin('recap', {
                  do: 'hold',
                }),
              'primary',
            ),
            addAdminButton('+30 s', () =>
              champAdmin('recap', {
                do: 'more',
              }),
            ),
            addAdminButton('⏭ Skip recap', () =>
              champAdmin('recap', {
                do: 'skip',
              }),
            ))),
      addAdminButton(`\u{1F3AC} Broadcast: ${champState.scene || 'auto'}`, () => {
        const scene = prompt('Broadcast scene: auto, soon, break or final', champState.scene || 'auto');
        scene != null &&
          champAdmin('scene', {
            scene: scene.trim().toLowerCase() || 'auto',
          });
      }),
      parts.push(adminRow));
  }
  ((box.hidden = false), box.replaceChildren(...parts));
}
// ---------------------------------------------------------------- unlocks, mastery, looks, trophies
// The player's progress as cosmetics.js checks unlocks: stars, best rank reached, name (for items kept for named players).
const unlockProgress = () => ({
  stars: me.stars || 0,
  best: me.best || 'Beginner',
  name: me.name || '',
});
/** Puts a fighter's win stars (1 to 3) on its card, top right. */
function starsOn(card, stars) {
  (card.classList.add('starred'),
    card.append(el('span', `wstars s${stars}`, '★'.repeat(stars))),
    (card.querySelector('.wstars').title = `${stars} win star${stars > 1 ? 's' : ''}`));
}
/**
 * Marks a fighter card with the player's record of the species: a title with its uses, K.O.s, wins, mastery, the next mastery
 * and the next win star; its win stars; and the mastery ring (.mastered, --mastery: the level's colour, data-mastery: its name).
 */
function markMastery(card, key) {
  const record = me.mastery?.[key],
    mastery = masteryOf(record),
    nextLevel = nextMastery(record),
    uses = record?.u || 0,
    knockouts = record?.k || 0,
    wins = record?.w || 0,
    stars = winStars(wins),
    nextStarWins = nextWinStar(wins);
  ((card.title = `${displayName(key)}: used ${uses}\xD7 \xB7 ${knockouts} KO${knockouts === 1 ? '' : 's'} \xB7 ${wins} win${wins === 1 ? '' : 's'}${mastery ? ` \xB7 ${mastery[0]} mastery` : ''}${nextLevel ? ` \xB7 ${nextLevel[0]} at ${nextLevel[1]} uses and ${nextLevel[2]} KOs` : ''}${nextStarWins ? ` \xB7 ${'★'.repeat(stars + 1)} at ${nextStarWins} wins` : ''}`),
    stars && starsOn(card, stars),
    mastery && (card.classList.add('mastered'), card.style.setProperty('--mastery', mastery[3]), (card.dataset.mastery = mastery[0])));
}
// how a lock opens: a tier or a number of stars; inSentence adds "when you reach" / "at"
const unlockText = (unlock, inSentence) =>
  unlock.tier ? `${inSentence ? 'when you reach ' : ''}${unlock.tier}` : `${inSentence ? 'at ' : ''}${unlock.stars} \u2605`;
/** Colours a name with a name colour look: a plain colour, or a gradient painted into the text. White leaves it as it is. */
function applyNameColor(element, look) {
  const css = ITEM[look?.color]?.css;
  !css ||
    css === '#ffffff' ||
    (css.startsWith('linear')
      ? ((element.style.background = css),
        (element.style.webkitBackgroundClip = element.style.backgroundClip = 'text'),
        (element.style.color = 'transparent'))
      : (element.style.color = css));
}
/** Gives a card a frame look (.framed, --frame), unless the look is none. */
function applyFrame(card, look) {
  const css = ITEM[look?.frame]?.css;
  !css || css === 'transparent' || (card.classList.add('framed'), card.style.setProperty('--frame', css));
}
/** A look item's swatch: a ball drawing (its top, band and accent colours), a win effect's sign, or the colour itself. */
function lookSwatch(item) {
  const swatch = el('span', 'swatch ' + item.kind);
  return (
    item.kind === 'ball'
      ? (swatch.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/><path d="M2 12a10 10 0 0 1 20 0z" fill="${item.top}" stroke="#0b0d16" stroke-width="1.6"/>${item.accent ? `<rect x="6" y="5" width="3.4" height="3.4" fill="${item.accent}"/><rect x="14.6" y="5" width="3.4" height="3.4" fill="${item.accent}"/>` : ''}<path d="M2 12h20" stroke="${item.band}" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="#f4f4f6" stroke="#0b0d16" stroke-width="1.6"/></svg>`)
      : item.kind === 'win'
        ? (swatch.textContent = {
            'w-none': '–',
            'w-confetti': '✦',
            'w-stars': '★',
            'w-fireworks': '✺',
            'w-crown': '♛',
          }[item.id])
        : (swatch.style.background = item.css || 'var(--panel2)'),
    swatch
  );
}
/**
 * The looks picker: one row per kind of look with a swatch button per item. The worn one is marked; a locked one says how it
 * unlocks; a tap equips it (equip). Above it, the Star Road line and its bar toward the next reward.
 * @returns {HTMLElement}
 */
function makeLooksPicker() {
  const picker = el('div', 'looks'),
    look = me.look || DEFAULTS,
    playerProgress = unlockProgress();
  for (const kind of Object.keys(DEFAULTS)) {
    const row = el('div', 'lookrow');
    row.append(el('span', 'lk', KINDS[kind]));
    for (const item of ITEMS.filter((candidate) => candidate.kind === kind)) {
      const isUnlocked = unlocked(item, playerProgress),
        button = el('button', 'lookopt' + (look[kind] === item.id ? ' on' : '') + (isUnlocked ? '' : ' locked'));
      ((button.type = 'button'),
        (button.title = isUnlocked ? item.name : `${item.name}: unlocks ${unlockText(item, true)}`),
        button.append(lookSwatch(item)),
        isUnlocked || button.append(el('small', 'req', unlockText(item))),
        (button.onclick = () => {
          if (!isUnlocked) {
            toast(`${item.name} unlocks ${unlockText(item, true)}.`);
            return;
          }
          send({
            t: 'equip',
            kind: kind,
            id: item.id,
          });
        }),
        row.append(button));
    }
    picker.append(row);
  }
  const nextItem = nextReward(playerProgress.stars),
    roadBar = el('div', 'roadbar'),
    fill = el('i'),
    reachedStars = [...ROAD].reverse().find((step) => step.stars <= playerProgress.stars)?.stars || 0;
  return (
    (fill.style.width = nextItem ? `${((playerProgress.stars - reachedStars) / (nextItem.stars - reachedStars)) * 100}%` : '100%'),
    roadBar.append(fill),
    picker.prepend(
      el(
        'p',
        'muted small',
        nextItem
          ? `Star Road: ${playerProgress.stars} \u2605 \xB7 next at ${nextItem.stars} \u2605: ${KINDS[nextItem.kind]} \xB7 ${nextItem.name}`
          : `Star Road complete: ${playerProgress.stars} \u2605`,
      ),
      roadBar,
    ),
    picker
  );
}
/**
 * Plays a win effect on the end card: the crown stays; confetti and stars are 36 falling pieces, fireworks 3, each at a random
 * place, delay and hue, gone after 3.5 s. Any earlier effect is removed first.
 * @param {string} effect  a win effect look id ('w-confetti', 'w-stars', 'w-fireworks', 'w-crown', 'w-none')
 */
function showWinEffect(effect) {
  const card = byId('endCard');
  if ((card.querySelectorAll('.fx').forEach((oldEffect) => oldEffect.remove()), !effect || effect === 'w-none')) return;
  if (effect === 'w-crown') {
    card.append(el('div', 'fx crown', '♛'));
    return;
  }
  const count = effect === 'w-fireworks' ? 3 : 36,
    layer = el('div', 'fx ' + effect);
  for (let i = 0; i < count; i++) {
    const piece = el('i');
    (piece.style.setProperty('--x', `${Math.random() * 100}%`),
      piece.style.setProperty('--d', `${Math.random() * 0.8}s`),
      piece.style.setProperty('--h', `${Math.floor(Math.random() * 360)}`),
      layer.append(piece));
  }
  (card.append(layer), setTimeout(() => layer.remove(), 3500));
}
/** The profile's trophies box: challenge stars and title, the looks picker, tournament wins, season top 3 places, season emblems. */
function renderTrophies() {
  const box = byId('trophyBox'),
    emblems = me.emblems || [];
  if (
    (box.replaceChildren(
      el('label', '', 'Trophies'),
      el('p', 'muted small', `\u2605 ${me.stars || 0} challenge stars${challenges?.title ? ` \xB7 title: ${challenges.title}` : ''}`),
    ),
    box.append(makeLooksPicker()),
    me.trophies?.length)
  ) {
    const list = el('div', 'emblems');
    for (const trophy of me.trophies) {
      const item = el('div', 'emb');
      (item.append(
        cupEmblem(trophy, true),
        el(
          'span',
          'small',
          `${trophy.name}
${formatName(trophy.fmt)}`,
        ),
      ),
        list.append(item));
    }
    box.append(list);
  }
  if (me.placings?.length) {
    const list = el('div', 'emblems');
    for (const placing of me.placings.slice().reverse()) {
      const item = el('div', 'emb');
      (item.append(
        placingBadge(placing, true),
        el(
          'span',
          'small',
          `Season top 3
${seasonLabel(placing.season)} \xB7 ${formatName(placing.fmt)}`,
        ),
      ),
        list.append(item));
    }
    box.append(list);
  }
  if (!emblems.length) {
    box.append(
      el('p', 'muted small', 'Season emblems: reach Poké Ball or higher in a season to earn one (handed out when the season ends).'),
    );
    return;
  }
  const list = el('div', 'emblems');
  for (const emblem of emblems.slice().reverse()) {
    const item = el('div', 'emb');
    (item.append(
      tierEmblem(emblem, true),
      el(
        'span',
        'small',
        `${emblem.tier}
${seasonLabel(emblem.season)} \xB7 ${formatName(emblem.fmt)}`,
      ),
    ),
      list.append(item));
  }
  box.append(list);
}
// ---------------------------------------------------------------- the account
/**
 * The profile's account box: how you signed in, a button per other provider (Sign in with, or Also link), Sign out and Delete
 * account. Sign out shows only for an account with a sign-in, so its warning for guests never shows.
 */
function renderAccount() {
  const linkedNames = me.links.map(providerName),
    unlinked = authInfo.providers.filter((provider) => !me.links.includes(provider.id));
  ((byId('acctBox').hidden = !authInfo.providers.length && !me.links.length),
    (byId('acctText').textContent = linkedNames.length
      ? `Signed in with ${linkedNames.join(' and ')}.`
      : 'Playing as a guest: this account lives in this browser only. Sign in to keep it on any device.'));
  const signOutButton = el('button', 'ghost', 'Sign out');
  ((signOutButton.type = 'button'),
    (signOutButton.onclick = () => {
      (linkedNames.length || confirm('Sign out? A guest account cannot be got back afterwards.')) &&
        send({
          t: 'signout',
        });
    }));
  const deleteButton = el('button', 'ghost delacct', 'Delete account');
  ((deleteButton.type = 'button'),
    (deleteButton.onclick = () => deleteAsk(linkedNames)),
    byId('acctBtns').replaceChildren(
      ...unlinked.map((provider) =>
        signInButton(provider, linkedNames.length ? `Also link ${provider.name}` : `Sign in with ${provider.name}`),
      ),
      ...(linkedNames.length ? [signOutButton] : []),
      deleteButton,
    ),
    byId('acctDel')?.remove());
}
/**
 * Opens (or, when open, closes) the box that deletes the account: what is deleted, a field where the player types DELETE, then
 * deleteAccount. The answer comes back as the server's 'accountDeleted'.
 * @param {string[]} linkedNames  the names of the providers the account signs in with
 */
function deleteAsk(linkedNames) {
  if (byId('acctDel')) return byId('acctDel').remove();
  const box = el('div', 'acctdel');
  box.id = 'acctDel';
  const input = el('input');
  ((input.placeholder = 'Type DELETE'), (input.autocomplete = 'off'), input.setAttribute('aria-label', 'Type DELETE to confirm'));
  const deleteButton = el('button', 'danger', 'Delete my account forever');
  ((deleteButton.type = 'button'), (deleteButton.disabled = true));
  const errorLine = el('p', 'err');
  ((errorLine.id = 'acctDelErr'), errorLine.setAttribute('role', 'alert'));
  const keepButton = el('button', 'ghost', 'Keep my account');
  ((keepButton.type = 'button'),
    (keepButton.onclick = () => box.remove()),
    (input.oninput = () => {
      deleteButton.disabled = input.value.trim() !== 'DELETE';
    }),
    (deleteButton.onclick = () => {
      input.value.trim() === 'DELETE' &&
        ((deleteButton.disabled = true),
        (deleteButton.textContent = 'Deleting…'),
        (errorLine.textContent = ''),
        send({
          t: 'deleteAccount',
          confirm: 'DELETE',
        }) ||
          ((errorLine.textContent = 'Not connected. Try again in a moment.'),
          (deleteButton.disabled = false),
          (deleteButton.textContent = 'Delete my account forever')));
    }));
  const list = el('ul', 'small');
  for (const line of [
    'Your name, ranks and points in every format, Elo and season emblems',
    'Your Pokémon, items, looks, tickets, shinies and trophies',
    'Your teams, friends, Battle Tower runs and Asterra saves',
    linkedNames.length
      ? `Your ${linkedNames.join(' and ')} sign-in${linkedNames.length > 1 ? 's' : ''}`
      : 'This guest account in this browser',
    'Your Pixelmon Battle rank role and profile card on Discord, if you linked them',
  ])
    list.append(el('li', '', line));
  (box.append(
    el('p', '', "Delete your account? This can't be undone."),
    el('p', 'muted small', 'Deleted for good:'),
    list,
    el(
      'p',
      'muted small',
      `Battles you played stay in the other players' history as "Deleted player", so their records don't change. Our backups keep a copy for up to 30 days, then it is gone there too.`,
    ),
    input,
    el('div', 'row center-row', ''),
    errorLine,
  ),
    box.querySelector('.row').append(keepButton, deleteButton),
    byId('acctBox').append(box),
    input.focus());
}
// ---------------------------------------------------------------- the connection and local battles
// playingElsewhere: the account was opened in another tab ('elsewhere'): no reconnecting until Play here. accountClosed: banned or
// deleted: no reconnecting. elsewhereTimes: when a broadcast page was told 'elsewhere' (it takes the page back up to 4 times in 2 min).
let playingElsewhere = false,
  accountClosed = false,
  elsewhereTimes = [];
// Opens the profile (unless in a battle) asking the player to pick a trainer name.
const askForName = () =>
  setTimeout(() => {
    game || (byId('profileBtn').click(), (byId('profErr').textContent = 'Pick your trainer name.'));
  }, 400);
/**
 * Opens the WebSocket to this host and says hello (token, name, trainer, and signin after a sign-in). Each message goes to
 * onMessage. When it closes it reconnects after 1.5 s, unless a newer socket took over, the account plays elsewhere or is closed.
 */
function connect() {
  serverReady = false;
  const connection = (socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`));
  ((connection.onopen = () =>
    send({
      t: 'hello',
      token: me.token,
      name: me.name,
      trainer: me.trainer,
      signin: justSignedIn || void 0,
    })),
    (connection.onmessage = (event) => {
      connection === socket && onMessage(JSON.parse(event.data));
    }),
    (connection.onclose = () => {
      connection !== socket ||
        playingElsewhere ||
        accountClosed ||
        (game && (byId('note').textContent = 'Connection lost, reconnecting…'), setTimeout(connect, 1500));
    }));
}
byId('playHereBtn').onclick = () => {
  ((playingElsewhere = false), show('loading'), connect());
};
/**
 * Sends a message to the server; in a local battle (tower, dojo, adventure) the LOCAL_MESSAGES go to handleLocalMessage instead.
 * @returns {boolean}  sent (false when the socket is not open)
 */
const send = (message) =>
    game?.local && LOCAL_MESSAGES.has(message.t)
      ? handleLocalMessage(message)
      : socket?.readyState === 1 && (socket.send(JSON.stringify(message)), true),
  LOCAL_MESSAGES = new Set(['input', 'ready', 'hash', 'surrender', 'net', 'resync']);
/**
 * A local battle answers its own messages. An input is stamped for the next frame and this side and filed (addInput). A surrender
 * ends the battle, except in the dojo and in an adventure battle (where only running from a wild one ends it). Ready starts the
 * battle: the dojo after 0.6 s, a wild battle at once, a plain trainer after its banner (1.6 s), the rest after 3 s.
 * @returns {true}
 */
function handleLocalMessage(message) {
  const battle = game;
  if (message.t === 'input' && !battle.ended) {
    const { t: type, ...input } = message,
      timedInput = {
        ...input,
        at: (battle.b?.frame ?? 0) + 1,
        side: battle.side,
      };
    (battle.all.push(timedInput), addInput(timedInput));
  }
  return (
    message.t === 'surrender' &&
      battle.b &&
      !battle.ended &&
      !battle.local?.dojo &&
      !(battle.local?.adv && !(battle.local.wild && message.run)) &&
      endLocalBattle(battle, {
        surrender: battle.side,
      }),
    message.t === 'ready' &&
      battle.startAt == null &&
      (battle.local?.plain && battle.advBanner && showTrainerBanner(battle.advBanner),
      (battle.startAt = performance.now() + (battle.local?.dojo ? 600 : battle.local?.wild ? 0 : battle.local?.plain ? 1600 : 3e3)),
      scheduleStart(battle)),
    true
  );
}
/** The player's battle Pokémon in team order; in doubles from the player's slots, placed by their rkI (team index). */
function ownBattleMons(battle) {
  if (!battle.dbl) return battle.b.teams[battle.side]?.mons || [];
  const mons = [];
  for (const team of battle.b.teams)
    if (team.side === battle.side && (battle.slots || [0, 1]).includes(team.slot))
      for (const mon of team.mons || []) mon && mon.rkI != null && (mons[mon.rkI] = mon);
  return mons;
}
/**
 * Ends a local battle. The dojo handles its own end. An adventure battle plays the victory or defeat jingle, shows the result
 * (onGameEnd) and tells the overworld: won, ran, caught, each Pokémon's HP left (0 to 1) and the ones that took part (the lead,
 * any that showed, fainted or were hurt). A tower battle shows the result and tells the tower its floor's result.
 * @param {object} battle  the local game
 * @param {object} [result]  surrender: the side that gave up; caught: a wild Pokémon was caught; more fields for onGameEnd
 */
function endLocalBattle(battle, result = {}) {
  if (battle.local.dojo) return dojo.ended(battle);
  const winnerSide = result.surrender != null ? 1 - result.surrender : (battle.b.winner?.side ?? null),
    timedOut = !!battle.b.rkTimeout;
  if (battle.local.adv) {
    const ran = result.surrender != null,
      won = result.caught || (!ran && winnerSide === battle.side),
      mons = ownBattleMons(battle),
      monIds = battle.teams[battle.side]?.monIds || [],
      hpLeft = Object.fromEntries(
        mons
          .map((mon, index) => [monIds[index], mon.fainted || mon.hp <= 0 ? 0 : Math.round((mon.hp / mon.maxHp) * 1e3) / 1e3])
          .filter(([monId]) => monId != null),
      ),
      used = mons
        .map((mon, index) => (index === 0 || !mon.hidden || mon.fainted || mon.hp < mon.maxHp ? monIds[index] : null))
        .filter((monId) => monId != null);
    document.getElementById('advBattleBar')?.remove();
    for (const picker of document.querySelectorAll('.hl-ballpick')) picker.remove();
    (window.__advQuit && ((window.__advQuit = null), (window.__advBattle = null)),
      won && !result.caught
        ? setTimeout(() => areaJingle('victory'), 900)
        : !won && !ran && !result.caught && setTimeout(() => areaJingle('defeat'), 150),
      onGameEnd({
        id: battle.id,
        winner: won ? battle.side : ran ? null : winnerSide,
        side: battle.side,
        mode: 'adventure',
        timeout: timedOut,
        ...result,
      }),
      adventure?.result({
        id: battle.id,
        won: won,
        ran: ran,
        caught: !!result.caught,
        hp: hpLeft,
        used: used,
        frame: battle.b.frame,
        inputs: battle.all,
      }));
    return;
  }
  (onGameEnd({
    id: battle.id,
    winner: winnerSide,
    side: battle.side,
    mode: 'tower',
    timeout: timedOut,
    ...result,
  }),
    towerUI.result({
      floor: battle.local.floor,
      won: winnerSide === battle.side,
      frame: battle.b.frame,
      inputs: battle.all,
    }));
}
// ---------------------------------------------------------------- server messages
/**
 * Handles every message from the server (message.t is its type). welcome: the player's state after hello, then the errors queued
 * before it, the championship, the builder and any pending room or tournament. The others: rooms, tournaments and the
 * championship; the profile, looks, nicknames, skins, mastery, legends, trophies and challenges; friends, invites and the tag-team
 * party; queueing, rematches and errors; the account (banned, elsewhere, signed out, deleted); and the battles: match, go, tick,
 * opp, desync, say, end, the team preview, the tower, tickets and Adventure messages, the multi-watch's matches, the history and
 * the leaderboard.
 * @param {{t: string}} message
 */
function onMessage(message) {
  if (message.t === 'welcome') {
    if (Array.isArray(message.arenas) && message.arenas.length) {
      // the arenas this server has: the others are dropped, and a chosen or banned arena that is gone falls back
      const arenaKeys = new Set(message.arenas);
      for (let i = ARENAS.length; i--;) arenaKeys.has(ARENAS[i].key) || ARENAS.splice(i, 1);
      (arena !== 'random' && !arenaKeys.has(arena) && (arena = 'random'),
        bannedArena !== 'none' && !arenaKeys.has(bannedArena) && (bannedArena = 'none'));
    }
    if (
      ((justSignedIn = false),
      message.adventure && addAdvButton(),
      newVersion(message.version),
      message.bundle && (engineBundle = message.bundle),
      message.needSignIn)
    ) {
      // this server wants a signed-in account first: the welcome screen
      authRequest.then(() => showWelcome(message.signinError && SIGNIN_ERRORS[message.signinError]));
      return;
    }
    // The welcome's state is taken in this loop's first clause (the minifier's doing); the loop then sends the errors queued
    // before the welcome.
    for (
      message.signinError && toast(SIGNIN_ERRORS[message.signinError]),
        message.signedIn &&
          toast(
            message.switched
              ? `Signed in with ${providerName(message.signedIn)}. Welcome back, ${message.name}!`
              : `Signed in with ${providerName(message.signedIn)}.`,
          ),
        message.pickName && askForName(),
        me.discord = message.discord || null,
        me.played = message.played || 0,
        me.discordAsked = !!message.discordAsked,
        me.ytAsked = !!message.ytAsked,
        mergeServerTeams(message.teams, !!message.signedIn),
        discordHash === 'discord-linked' && setTimeout(() => toast('Linked! Your rank now shows on Discord.'), 600),
        discordHash === 'discord-link-error' &&
          setTimeout(() => toast("Linking to Discord didn't go through. Try again from your trainer panel."), 600),
        store.get('pendingDiscord', false) &&
          message.discord?.linkable &&
          !message.pickName &&
          (store.set('pendingDiscord', false), setTimeout(startDiscordLink, 300)),
        me.nicks = message.nicks || {},
        me.skins = message.skins || {},
        me.nickTier = message.nickTier || 'Master',
        me.mastery = message.mastery || {},
        me.showcase = message.showcase || null,
        me.emblems = message.emblems || [],
        me.placings = message.placings || [],
        me.trophies = message.trophies || [],
        me.stars = message.stars || 0,
        me.look = message.look || {
          ...DEFAULTS,
        },
        me.best = message.best || 'Beginner',
        me.token = message.token,
        me.ladder = message.ladder,
        me.name = message.name,
        me.trainer = message.trainer || me.trainer,
        me.links = message.links || [],
        store.set('token', message.token),
        store.set('name', me.name),
        store.set('trainer', me.trainer),
        renderProfileButton(),
        game &&
          !game.ended &&
          !game.local &&
          !message.inMatch &&
          showMatchLost('The match was cut off (the server restarted). It does not count.'),
        towerUI.resend(),
        message.nameTaken && toast(`"${message.nameTaken}" is taken, so you are ${me.name}. Change it from your trainer button.`),
        message.away && showAwayResult(message.away),
        serverReady = true;
      queuedErrors.length;
    )
      send(queuedErrors.shift());
    (send({
      t: 'champ',
    }),
      multiwatch.isOpen() ? multiwatch.reconnected() : game || (renderBuilder(), show('builder')));
    // a room or tournament from the address (#room= / #cup=) opens now; a championship player reopens its tournament
    const roomCode = store.get('pendingRoom', null);
    roomCode &&
      (store.set('pendingRoom', null),
      (roomRequested = true),
      send({
        t: 'roomJoin',
        code: roomCode,
      }));
    const cupCode = store.get('pendingCup', null);
    (cupCode
      ? (store.set('pendingCup', null),
        (cupRequested = true),
        send({
          t: 'cupView',
          code: cupCode,
        }))
      : me.cup?.champTour &&
        send({
          t: 'cupView',
          code: me.cup.code,
        }),
      broadcast?.welcome(message),
      stream?.welcome(message));
  }
  if (
    (message.t === 'room' && onRoom(message.room),
    message.t === 'cup' && onCup(message.cup),
    message.t === 'cupPool' && (Object.assign(cupPools, message.pools || {}), document.body.dataset.screen === 'cup' && renderCup()),
    message.t === 'champ' && onChamp(message),
    message.t === 'champCall' && onChampCall(message),
    message.t === 'champLock' && ((champLive = message), renderChampBanner()),
    message.t === 'adminChampRun' && (message.error || message.ok) && toast(message.error || message.ok),
    message.t === 'cupError' && (toast(message.msg), (byId('cupErr').textContent = message.msg)),
    message.t === 'roomError' && (toast(message.msg), (byId('friendErr').textContent = message.msg)),
    message.t === 'profile' &&
      (message.error
        ? ((byId('profErr').textContent = message.error), (byId('profile').hidden = false), profTab('me'), shake(byId('profName')))
        : (byId('profile').hidden = true),
      (me.name = message.name),
      (me.trainer = message.trainer),
      store.set('name', me.name),
      store.set('trainer', me.trainer),
      renderProfileButton()),
    message.t === 'reported' &&
      (message.error
        ? ((byId('repErr').textContent = message.error), (byId('repSend').disabled = false), shake(byId('reportForm')))
        : ((byId('report').hidden = true), (byId('repText').value = ''), toast('Thanks! Your report was sent.'))),
    message.t === 'cut' && message.requeued
      ? (game && !game.local && leaveBattle(), toast(message.msg))
      : message.t === 'cut' &&
        (game && !game.ended && !game.local ? showMatchLost(message.msg, message.title) : game || (toast(message.msg), show('builder'))),
    message.t === 'pickName' && askForName(),
    message.t === 'friends' && ((friends = message.list), renderFriends()),
    message.t === 'discord' && ((me.discord = message), renderDiscordBox(), toast('Unlinked from Discord.')),
    message.t === 'challenges' && ((challenges = message), (me.stars = message.stars), renderChallenges()),
    message.t === 'look' && ((me.look = message.look), renderTrophies()),
    message.t === 'grid' && onGrid(message),
    message.t === 'trophies' && (clearTimeout(trophyLoadTimer), renderTrophyRoom(message.S, message.R)),
    message.t === 'medal' && toast(`Medallion earned: ${message.name} \xB7 ${LEVELS[message.level - 1] || 'Master'}!`),
    message.t === 'legend' && message.key)
  ) {
    // a legend's state for its roster card and chamber door; its note is kept while its version (v) stays the same
    const oldLegend = (me.legend ||= {})[message.key];
    ((me.legend[message.key] = {
      v: message.v,
      own: !!message.own,
      lit: !!message.lit,
      label: message.label,
      fx: message.fx || null,
      note: message.note || (oldLegend?.v === message.v ? oldLegend.note : null),
      bd: message.bd || null,
      door: message.door || null,
    }),
      message.say && toast(message.say),
      document.body.dataset.screen === 'builder' && !game && renderRoster(currentTeam(), FORMATS[format]));
  }
  if (
    (message.t === 'chamber' && message.key && onChamber(message),
    // rec and evAck: event recording on or off, and the server's acknowledgements (eventrec.js, loaded when needed)
    message.t === 'rec' && import('/online/eventrec.js').then((eventRecorder) => eventRecorder.setRecording(!!message.on, send)).catch(() => {}),
    message.t === 'evAck' && import('/online/eventrec.js').then((eventRecorder) => eventRecorder.ack(message.q)).catch(() => {}),
    message.t === 'skins')
  ) {
    ((me.skins = message.skins || {}), message.error && toast(message.error), byId('builder').hidden || renderBuilder());
    return;
  }
  if (message.t === 'nicks') {
    ((me.nicks = message.nicks || {}),
      message.error ? toast(message.error) : toast('Nickname saved.'),
      byId('myStats').hidden || renderMyStats());
    return;
  }
  if (message.t === 'mastery') {
    // a toast for each fighter whose mastery level changed
    const oldMastery = me.mastery || {};
    ((me.mastery = message.mastery), byId('myStats').hidden || renderMyStats());
    for (const key of Object.keys(message.mastery)) {
      const before = masteryOf(oldMastery[key]),
        after = masteryOf(message.mastery[key]);
      after && after !== before && toast(`${displayName(key)} reached ${after[0]} mastery!`);
    }
  }
  if (
    (message.t === 'challengeDone' &&
      (toast(
        `Challenge done: ${message.text} \xB7 +${message.stars} \u2605${message.title && message.title !== me.title ? ` \xB7 New title: ${message.title}!` : ''}`,
      ),
      (me.title = message.title)),
    message.t === 'friendError' && ((byId('friendErr').textContent = message.msg), toast(message.msg)),
    message.t === 'friendAsked' && toast(`${message.name} wants to be your friend. Open Friends to accept.`),
    message.t === 'partyInvite')
  ) {
    // a tag-team invite, answered in #inviteModal (after the battle when in one); it lapses after 2 minutes
    pendingInvite = {
      ...message,
      party: true,
    };
    const invite = pendingInvite;
    ((byId('inviteText').textContent = `${message.from} wants to team up for Tag team battles: you'll be partners on the same side.`),
      game
        ? toast(`${message.from} wants to team up: answer after your battle.`)
        : ((byId('inviteModal').hidden = false), playSfx('clash', 0.4)),
      setTimeout(() => {
        pendingInvite === invite && ((pendingInvite = null), (byId('inviteModal').hidden = true));
      }, 2 * 6e4));
  }
  if (
    (message.t === 'doll' && ((me.doll = message.doll), (me.sup = message.sup || null), renderProfileButton(), renderDollSettings()),
    message.t === 'party')
  ) {
    const oldPartner = me.party;
    ((me.party = message.partner),
      renderPartyBox(),
      renderFriends(),
      message.partner && !oldPartner
        ? (toast(`Teamed up with ${message.partner.name}! Pick Tag team and both press Find battle.`),
          game || ((format = 'tag'), renderBuilder()))
        : !message.partner && oldPartner && toast(`You're no longer teamed up with ${oldPartner.name}.`));
  }
  if (
    // invite: a friendly battle challenge, answered the same way (2 minutes)
    (message.t === 'invite' &&
      ((pendingInvite = message),
      (byId('inviteText').textContent = `${message.from} challenges you to a friendly ${formatName(message.format)} battle.`),
      game
        ? toast(`${message.from} challenged you: answer after your battle (Friends).`)
        : ((byId('inviteModal').hidden = false), playSfx('clash', 0.4)),
      setTimeout(() => {
        pendingInvite === message && ((pendingInvite = null), (byId('inviteModal').hidden = true));
      }, 2 * 6e4)),
    message.t === 'banned' &&
      ((accountClosed = true),
      game && leaveBattle(),
      (byId('profile').hidden = true),
      (byId('bannedWhy').textContent = message.reason ? `Reason: ${message.reason}` : ''),
      show('banned')),
    message.t === 'elsewhere' && isBroadcastPage)
  ) {
    // a broadcast page ignores 'elsewhere' (so it still reconnects when its socket closes) unless it is the 5th time in 2 minutes
    const now = Date.now();
    if (((elsewhereTimes = elsewhereTimes.filter((time) => now - time < 12e4).concat(now)), elsewhereTimes.length < 5)) {
      console.warn('[broadcast] signed in elsewhere: taking the page back');
      return;
    }
  }
  if (
    (message.t === 'elsewhere' && ((playingElsewhere = true), game && leaveBattle(), (byId('profile').hidden = true), show('elsewhere')),
    message.t === 'signedOut' && (store.set('token', null), store.set('name', ''), location.reload()),
    message.t === 'accountDeleted')
  ) {
    if (message.error) {
      const errorLine = byId('acctDelErr');
      errorLine ? (errorLine.textContent = message.error) : toast(message.error);
      const deleteButton = byId('acctDel')?.querySelector('.danger');
      deleteButton && ((deleteButton.disabled = false), (deleteButton.textContent = 'Delete my account forever'));
      return;
    }
    ((accountClosed = true), store.set('token', null), store.set('name', ''), alert('Your account has been deleted.'), location.reload());
  }
  if (
    (message.t === 'activity' && renderActivity(message),
    // queued: in line for a battle: the searching screen, with a note when the server is full, an update is coming, a Master
    // Ball search waits for its peers, or the tag-team partner has not pressed Find battle yet
    message.t === 'queued' &&
      (game && !game.replay && game.ended && leaveBattle(),
      document.body.dataset.screen !== 'searching' && showSearching(),
      (byId('fullNote').hidden = !message.full && !message.partnerWait && !message.masterOnly),
      message.masterOnly &&
        !message.full &&
        !message.partnerWait &&
        (byId('fullNote').textContent =
          'Master Ball: you only battle other Master Ball players here, no bots, so finding one can take a little longer. After 3 minutes an Ultra Ball player may be matched too (a win counts half, a loss 1.5x).'),
      message.partnerWait &&
        !message.full &&
        (byId('fullNote').textContent =
          `Waiting for ${message.partnerWait} to press Find battle on Tag team (${message.mode === 'casual' ? 'casual' : 'ranked'}). You'll be on the same side.`),
      message.full &&
        (byId('fullNote').textContent = message.update
          ? 'A quick update is coming: battles start again in a minute or two. Stay on this page.'
          : `The server is full right now: you're #${message.position} in line. Your battle starts as soon as one ends.`)),
    message.t === 'unqueued' && !game && show('builder'),
    message.t === 'votes')
  ) {
    if (((votes = message), message.error && toast(message.error), message.voted)) {
      const voted = voteCandidates?.find((candidate) => candidate.id === message.voted);
      toast(`Voted for ${voted?.name || 'it'}! Thanks.`);
    }
    renderVote();
  }
  if (
    (message.t === 'showcase' &&
      (message.error ? toast(message.error) : toast('Your player card is saved.'), (me.showcase = message.showcase), renderShowcasePick()),
    message.t === 'playerCard' && (message.card ? showPlayerCard(message.card) : toast(`No player called ${message.name}.`)),
    message.t === 'partyNudge' &&
      !game &&
      (toast(
        `${message.name} pressed Find battle for Tag team (${message.mode === 'casual' ? 'casual' : 'ranked'}): press it too to battle together.`,
      ),
      document.body.dataset.screen === 'builder' && format !== 'tag' && ((format = 'tag'), renderBuilder())),
    message.t === 'canShare' && onCanShare(message),
    message.t === 'rematchWait' && setRematchNote(`Waiting for ${message.name}\u2026 if they pass, you'll get a new opponent.`, 'wait'),
    message.t === 'rematchAsk' &&
      !byId('endCard').hidden &&
      !byId('askRematchBtn').hidden &&
      (setRematchNote(`${message.name} wants a rematch!`, 'ask'), byId('askRematchBtn').classList.add('beckon'), playSfx('clash', 0.35)),
    message.t === 'rematchGone' &&
      !byId('endCard').hidden &&
      !byId('askRematchBtn').classList.contains('asked') &&
      (setRematchNote('Your opponent moved on.', ''), (byId('askRematchBtn').disabled = true)),
    message.t === 'rematchNo' &&
      (game && !game.replay && leaveBattle(),
      toast(
        message.why === 'often'
          ? 'You two have battled a lot lately: finding someone new.'
          : message.why === 'full'
            ? 'The server is full: finding you a battle as soon as there is room.'
            : 'No rematch this time: finding you a new opponent.',
      )),
    message.t === 'error' && (toast(message.msg), game || (show('builder'), shake(byId('findBtn')))),
    // the /stream page takes the messages it handles (stream.onMsg); the others go on below
    !stream?.onMsg(message))
  ) {
    if (message.t === 'match' && message.multi) {
      multiwatch.add(message);
      return;
    }
    if (
      (message.t === 'match' && !message.multi && message.side >= 0 && legendRoom?.closeRoom(),
      message.t === 'match' &&
        (multiwatch.close(), (teamPreview = null), !message.rejoin && message.side >= 0 && alertBattleFound(), startGame(message)),
      message.t === 'tower' && towerUI.update(message),
      message.t === 'towerLive' && towerUI.live(message.live),
      /^ticket/.test(message.t) && message.on)
    ) {
      const oldShiny = JSON.stringify(me.shiny || null);
      ((me.shiny = message.shiny || null), JSON.stringify(me.shiny) !== oldShiny && !byId('builder').hidden && renderBuilder());
    }
    if (
      (message.t === 'tickets' && ticketsUI.update(message),
      message.t === 'ticketShinies' && ticketsUI.revealed(message),
      message.t === 'ticketsEarned' && ticketsUI.earned(message),
      message.t === 'ticketRolled' && ticketsUI.rolled(message),
      message.t === 'ticketRolledAll' && ticketsUI.rolledAll(message),
      message.t === 'ticketError' && ticketsUI.error(message),
      // the Adventure's messages go to the overworld (adventure.update); advBattle also starts its battle here as a local battle,
      // with the adventure battle bar
      message.t === 'adv' || message.t === 'advBattle' || message.t === 'advCatchResult' || message.t === 'advSlots')
    ) {
      if (message.t === 'advBattle')
        try {
          preloadJingles(['victory', 'defeat', 'catch']);
        } catch {}
      (message.t === 'advBattle' &&
        startGame({
          id: message.id,
          side: 0,
          me: 0,
          format: message.format,
          mode: 'adventure',
          arena: message.arena,
          seed: message.seed,
          teams: message.teams,
          bundle: message.bundle,
          startIn: null,
          local: {
            adv: true,
            wild: message.wild,
            trainer: message.trainer,
          },
        }),
        message.t === 'advBattle' && addAdvBattleBar(),
        message.t === 'advCatchResult' && onCatchResult?.(message),
        adventure?.update(message));
    }
    if (
      (message.t === 'towerBattle' &&
        startGame({
          id: message.id,
          side: 0,
          me: 0,
          format: message.format,
          mode: 'tower',
          arena: message.arena,
          seed: message.seed,
          teams: message.teams,
          bundle: message.bundle,
          startIn: null,
          local: {
            floor: message.floor,
            boss: message.boss,
          },
        }),
      message.t === 'preview' && openTeamPreview(message),
      message.t === 'previewReady' && teamPreview && ((teamPreview.oppReady = true), renderTeamPreview()),
      (message.t === 'tick' || message.t === 'end') && message.id && multiwatch.has(message.id))
    ) {
      message.t === 'tick' ? multiwatch.tick(message) : multiwatch.end(message);
      return;
    }
    if (message.t === 'say') {
      onSay(message);
      return;
    }
    if (
      (message.t === 'go' && game?.id === message.id && ((game.startAt = performance.now() + message.startIn), scheduleStart(game)),
      message.t === 'ffaLeft' && game?.id === message.id && byId('menuBtn').onclick(),
      message.t === 'ffaPlaced')
    ) {
      message.ranked && message.format && (me.ladder[message.format] = ladderFields(message));
      // a free-for-all the player left has ended: their place and points change
      const box = byId('awayBox'),
        okButton = el('button', 'small ghost', 'OK');
      ((okButton.onclick = () => (box.hidden = true)),
        box.replaceChildren(
          el(
            'b',
            '',
            `Your free-for-all ended: you placed ${[, '1st', '2nd', '3rd'][message.place] || `${message.place}th`} of ${message.of}`,
          ),
          ...(message.delta != null
            ? [el('span', message.delta >= 0 ? 'delta up' : 'delta down', `${message.delta >= 0 ? '+' : ''}${message.delta}`)]
            : []),
          el('span', 'grow'),
          okButton,
        ),
        (box.hidden = false));
    }
    if (message.t === 'tick' && game && (!message.id || message.id === game.id)) {
      // the connection's health in this battle (game.net), while the tab is shown and the player plays: ticks, gaps over
      // 250 ms and the longest gap; then the tick's inputs are filed
      const now = performance.now(),
        net = (game.net ||= {
          n: 0,
          long: 0,
          max: 0,
          slow: 0,
          worst: 0,
        });
      if (game.lastTick && !document.hidden && game.side >= 0) {
        const gap = now - game.lastTick;
        (net.n++, gap > 250 && net.long++, (net.max = Math.max(net.max, gap)));
      }
      for (const input of message.inputs) addInput(input);
      ((game.upTo = message.upTo), (game.lastTick = now));
    }
    // opp: the opponent left (or is back); desync: this battle went out of step with the server's
    (message.t === 'opp' &&
      game &&
      notice(
        message.away ? 'Your opponent disconnected. If they are not back when the battle ends, you win.' : 'Your opponent is back.',
        message.away ? 0 : 3e3,
      ),
      message.t === 'desync' && (sendDesyncSnapshot(message.frame), onDesync(message.frame)),
      message.t === 'end' && !(message.id && message.side === -1 && game?.id !== message.id) && onGameEnd(message),
      message.t === 'history' && renderHistory(message.list),
      message.t === 'board' && renderBoard(message));
  }
}
// The welcome screen's name form: a valid name is kept with the trainer, then the page connects.
byId('nameForm').onsubmit = (event) => {
  event.preventDefault();
  const typedName = squashSpaces(byId('nameInput').value);
  if (!NAME_PATTERN.test(typedName)) {
    ((byId('nameErr').textContent = 'Use 2 to 16 letters, numbers or spaces.'), shake(byId('nameInput')));
    return;
  }
  ((me.name = typedName),
    store.set('name', typedName),
    store.set('trainer', me.trainer),
    renderProfileButton(),
    show('loading'),
    connect());
};
// ---------------------------------------------------------------- the profile panel, the play menu, settings
// profTab: shows one tab of the profile panel and its pane.
const profTab = (tab) => {
  if (byId('profTabs')) {
    for (const tabButton of byId('profTabs').children) tabButton.setAttribute('aria-selected', String(tabButton.dataset.tab === tab));
    for (const pane of byId('profileForm').querySelectorAll('.profpane')) pane.hidden = pane.dataset.pane !== tab;
  }
};
for (const tabButton of byId('profTabs')?.children || []) tabButton.onclick = () => profTab(tabButton.dataset.tab);
byId('profName').addEventListener('invalid', () => profTab('me'));
// navTab: shows one group of the play menu.
const navTab = (group) => {
  for (const tabButton of byId('navTabs').children) tabButton.setAttribute('aria-selected', String(tabButton.dataset.nav === group));
  for (const navGroup of document.querySelectorAll('.playnav .navgroup')) navGroup.hidden = navGroup.dataset.nav !== group;
};
for (const tabButton of byId('navTabs')?.children || []) tabButton.onclick = () => navTab(tabButton.dataset.nav);
// The guide in the play menu: a button per wiki topic. The help sheet's guide button opens the battle topic.
(byId('navGuide')?.replaceChildren(
  ...Object.entries(WIKI_TOPICS).map(([topic, title]) => {
    const button = el('button', 'ghost', title);
    return ((button.type = 'button'), (button.onclick = () => openWiki(topic)), button);
  }),
),
  byId('helpGuide') &&
    (byId('helpGuide').onclick = () => {
      (byId('helpOk').click(), openWiki('battle'));
    }),
  // The profile panel (not during a battle): each setting is filled from the store, and its form sends the name and trainer
  // ('profile').
  (byId('profileBtn').onclick = () => {
    if (game) return;
    profTab('me');
    let chosenTrainer = me.trainer;
    ((byId('profName').value = me.name),
      (byId('profErr').textContent = ''),
      renderAccount(),
      renderTrophies(),
      renderDiscordBox(),
      renderTrainerPick(byId('profTrainers'), chosenTrainer, (trainer) => (chosenTrainer = trainer)),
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
      (byId('profileForm').onsubmit = (event) => {
        event.preventDefault();
        const typedName = squashSpaces(byId('profName').value);
        if (!NAME_PATTERN.test(typedName)) {
          ((byId('profErr').textContent = 'Use 2 to 16 letters, numbers or spaces.'), profTab('me'));
          return;
        }
        send({
          t: 'profile',
          name: typedName,
          trainer: chosenTrainer,
        });
      }));
  }),
  (byId('profCancel').onclick = () => (byId('profile').hidden = true)),
  (byId('profAutoAtk').onchange = (event) => store.set('autoAtk', event.target.checked)),
  (byId('profQuickChat').onchange = (event) => {
    (store.set('quickChat', event.target.checked), paintSayPicks());
  }));
/**
 * The quick chat picker: for each phase (before and after a battle) every phrase as a chip, the picked ones pressed, and the count.
 * A tap picks or drops a phrase (store 'sayPicks'); at least one stays picked and at most SAY_SLOTS. Greyed when quick chat is off.
 */
function paintSayPicks() {
  byId('sayPickBox').classList.toggle('off', !isQuickChatOn());
  for (const [phase, listId] of [
    ['pre', 'sayPickPre'],
    ['post', 'sayPickPost'],
  ]) {
    const picks = sayPicks(store.get('sayPicks', null), phase),
      list = byId(listId);
    ((byId(listId + 'N').textContent = `${picks.length} / ${SAY_SLOTS}`),
      list.replaceChildren(
        ...PHRASES[phase].map((phrase, index) => {
          const chip = el('button', 'saychip', phrase),
            pickIndex = picks.indexOf(index);
          return (
            (chip.type = 'button'),
            chip.setAttribute('aria-pressed', String(pickIndex >= 0)),
            (chip.onclick = () => {
              if (pickIndex >= 0 ? picks.length < 2 : picks.length >= SAY_SLOTS) return shake(pickIndex >= 0 ? chip : byId(listId + 'N'));
              const newPicks = pickIndex >= 0 ? picks.filter((pick) => pick !== index) : [...picks, index];
              (store.set('sayPicks', {
                ...store.get('sayPicks', null),
                [phase]: newPicks,
              }),
                paintSayPicks());
            }),
            chip
          );
        }),
      ));
  }
}
// The settings are saved as they change: noQueue, autoGuard, manualDefault (manual control), calmCamera, autoFull (full screen in
// battle), view3d and cam3d (the 3D camera: chase or broadcast).
((byId('profNoQueue').onchange = (event) => store.set('noQueue', event.target.checked)),
  (byId('profAutoGuard').onchange = (event) => store.set('autoGuard', event.target.checked)),
  (byId('profManual').onchange = (event) => store.set('manualDefault', event.target.checked)),
  (byId('profCalm').onchange = (event) => store.set('calmCamera', event.target.checked)),
  (byId('profFull').onchange = (event) => store.set('autoFull', event.target.checked)),
  (byId('profView').onchange = (event) => {
    (store.set('view3d', event.target.value === '3d'),
      (byId('profCam3dRow').hidden = event.target.value !== '3d'),
      game?.b && toast('Saved: it applies from your next battle.'));
  }),
  (byId('profCam3d').onchange = (event) => {
    (store.set('cam3d', event.target.value), game?.b && toast('Saved: it applies from your next battle.'));
  }));
// The calm camera setting (store 'calmCamera'), on by default when the system asks for reduced motion.
const isCalmCamera = () => store.get('calmCamera', matchMedia('(prefers-reduced-motion: reduce)').matches);
/** Wraps a battle view's step so that after each step applyCalmCamera can hold the camera where it was when this was called. */
function calmCamera(view) {
  const heldCamera = {
      x: view.cam.x,
      y: view.cam.y,
      zoom: view.cam.zoom,
    },
    originalStep = view.step;
  view.step = function (...args) {
    try {
      return originalStep.apply(this, args);
    } finally {
      applyCalmCamera(this, heldCamera);
    }
  };
}
/**
 * After a step: with the calm camera on, sets the view's offsets that undo the camera's moves and zoom since heldCamera (vzf,
 * vdx, vdy; ox and oy to 0); with it off, resets offsets that were set.
 */
function applyCalmCamera(view, heldCamera) {
  const camera = view.cam;
  isCalmCamera()
    ? Object.assign(camera, {
        vzf: heldCamera.zoom / (camera.z || camera.zoom || heldCamera.zoom),
        vdx: heldCamera.x - camera.x,
        vdy: heldCamera.y - camera.y,
        ox: 0,
        oy: 0,
      })
    : camera.vzf != null &&
      Object.assign(camera, {
        vzf: 1,
        vdx: 0,
        vdy: 0,
      });
}
// The language picker (i18n.js), and the graphics quality (store 'quality'; auto stores null and clears 'autoLite').
(byId('profLang').replaceChildren(...LANG_LIST.map(([code, languageName]) => new Option(languageName, code))),
  (byId('profLang').value = lang()),
  (byId('profLang').onchange = (event) => setLang(event.target.value)),
  (byId('profQuality').onchange = (event) => {
    const quality = event.target.value;
    (quality === 'auto' ? (store.set('quality', null), store.set('autoLite', false)) : store.set('quality', quality),
      toast('Saved: it applies from your next battle after a reload.'));
  }));
// ---------------------------------------------------------------- error reports and the bug report form
// "system browser WxH" of this device, sent with error and bug reports.
const deviceLabel = (() => {
  const userAgent = navigator.userAgent,
    system = /iPhone/.test(userAgent)
      ? 'iPhone'
      : /iPad|Macintosh/.test(userAgent) && navigator.maxTouchPoints > 1
        ? 'iPad'
        : /Android/.test(userAgent)
          ? 'Android'
          : /Mac/.test(userAgent)
            ? 'Mac'
            : /Windows/.test(userAgent)
              ? 'Windows'
              : /Linux/.test(userAgent)
                ? 'Linux'
                : 'other',
    browser = /Edg\//.test(userAgent)
      ? 'Edge'
      : /OPR\//.test(userAgent)
        ? 'Opera'
        : /Firefox|FxiOS/.test(userAgent)
          ? 'Firefox'
          : /Chrome|CriOS/.test(userAgent)
            ? 'Chrome'
            : /Safari/.test(userAgent)
              ? 'Safari'
              : 'other';
  return `${system} ${browser} ${innerWidth}x${innerHeight}`;
})();
// lastMatchId: the last battle's id, for reports. serverReady: the server welcomed this connection. queuedErrors: errors waiting
// for the welcome (at most 10).
let lastMatchId = null,
  serverReady = false;
const queuedErrors = [];
/**
 * Sends a page error to the server ('clientError': the message cut to 300 characters, where, the match, the device), or queues it
 * until the welcome. ResizeObserver loop warnings are ignored.
 */
function reportError(message, where) {
  if (!message || /ResizeObserver loop/.test(message)) return;
  const report = {
    t: 'clientError',
    msg: String(message).slice(0, 300),
    where: where ? String(where).slice(0, 200) : void 0,
    match: game?.id || lastMatchId || void 0,
    device: deviceLabel,
  };
  serverReady && socket?.readyState === 1 ? send(report) : queuedErrors.length < 10 && queuedErrors.push(report);
}
// Every uncaught error and rejected promise is reported, with its file:line:column or the first line of its stack. A stack overflow
// in a script whose file name ends in '/' (the page's own inline scripts) is not.
(addEventListener('error', (event) => {
  const file = event.filename ? event.filename.split('/').pop() : null;
  (event.filename && !event.filename.split(/[?#]/)[0].split('/').pop() && /Maximum call stack/.test(event.message)) ||
    reportError(
      event.message,
      event.filename
        ? `${file}:${event.lineno}:${event.colno}`
        : event.error?.stack
            ?.split(
              `
`,
            )[1]
            ?.trim(),
    );
}),
  addEventListener('unhandledrejection', (event) =>
    reportError(
      event.reason?.message || String(event.reason),
      event.reason?.stack
        ?.split(
          `
`,
        )[1]
        ?.trim(),
    ),
  ));
/** Opens the bug report form, saying what is sent with it: the name, the match, the device and the page's errors. */
function openReport() {
  const matchId = game?.id || lastMatchId;
  ((byId('repWhat').textContent =
    `Sent to the Pixelmon Battle team on Discord with your name, ${matchId ? `match ${matchId}` : 'no match'}, your device (${deviceLabel}) and any errors your page hit.`),
    (byId('repErr').textContent = ''),
    (byId('repSend').disabled = false),
    (byId('report').hidden = false),
    byId('repText').focus());
}
// The report form sends 'report' (5 characters at least) with the match and the device; the server answers 'reported'.
((byId('reportBtn').onclick = byId('reportBtn2').onclick = openReport),
  (byId('repCancel').onclick = () => (byId('report').hidden = true)),
  (byId('reportForm').onsubmit = (event) => {
    event.preventDefault();
    const text = byId('repText').value.trim();
    if (text.length < 5) {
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
        text: text,
        match: game?.id || lastMatchId || void 0,
        device: deviceLabel,
      }));
  }));
// ---------------------------------------------------------------- the newest fighters
/**
 * The newest fighters (NEW): the builder's strip and the scrolling #newTicker (the list twice over, 4 s per fighter, 20 s at
 * least). A chip puts the fighter's name in the roster search (the ticker's only on the builder screen).
 */
function renderNewStrip() {
  const newKeys = Object.keys(NEW),
    strip = byId('newStrip');
  if (((strip.hidden = !newKeys.length), !newKeys.length)) return;
  const chips = el('div', 'newnames');
  for (const key of newKeys) {
    const chip = el('button', 'newchip');
    ((chip.type = 'button'),
      chip.append(monImage(key), el('span', '', displayName(key))),
      (chip.onclick = () => {
        const search = byId('search');
        ((search.value = displayName(key)),
          search.dispatchEvent(new Event('input')),
          search.scrollIntoView({
            block: 'center',
            behavior: 'smooth',
          }));
      }),
      chips.append(chip));
  }
  const head = el('div', 'newhead');
  (head.append(
    el('b', '', `New: ${newKeys.length} ${newKeys.length === 1 ? 'fighter' : 'fighters'}`),
    el('span', 'muted', ' just joined the game'),
  ),
    strip.replaceChildren(head, chips));
  const ticker = byId('newTicker'),
    tickerChip = (key) => {
      const chip = el('button', 'tkchip');
      return (
        (chip.type = 'button'),
        (chip.title = `${displayName(key)}: new in the game`),
        chip.append(monImage(key), el('span', '', displayName(key))),
        (chip.onclick = () => {
          if (document.body.dataset.screen !== 'builder') return;
          const search = byId('search');
          ((search.value = displayName(key)),
            search.dispatchEvent(new Event('input')),
            search.scrollIntoView({
              block: 'center',
              behavior: 'smooth',
            }));
        }),
        chip
      );
    },
    track = el('div', 'tktrack');
  (track.append(...newKeys.map(tickerChip), ...newKeys.map(tickerChip)),
    (track.style.animationDuration = `${Math.max(20, newKeys.length * 4)}s`),
    ticker.replaceChildren(el('b', 'tktag', 'New'), el('div', 'tkwin')),
    ticker.querySelector('.tkwin').append(track),
    (ticker.hidden = false));
}
// ---------------------------------------------------------------- friendly rooms
// The player made or joined a room: show it when the server's room state comes.
let roomRequested = false;
// The Friends dialog: make a room (roomCreate with the format and arena) or join one by its 6-character code (roomJoin). The
// room's arena select sends roomArena.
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
  (byId('friendForm').onsubmit = (event) => {
    event.preventDefault();
    const code = byId('roomCodeIn')
      .value.toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) {
      ((byId('friendErr').textContent = 'A room code has 6 letters and numbers.'), shake(byId('roomCodeIn')));
      return;
    }
    ((roomRequested = true),
      send({
        t: 'roomJoin',
        code: code,
      }));
  }));
// The invite link of the player's room. Copy shares it on touch devices, else copies it (or shows it in a toast).
const roomLink = () => `${location.origin}/#room=${me.room.code}`;
((byId('roomCopy').onclick = async () => {
  const link = roomLink();
  if (navigator.share && matchMedia('(hover: none)').matches)
    try {
      await navigator.share({
        title: 'Pixelmon Battle friendly battle',
        text: `Battle me in Pixelmon Battle! Room ${me.room.code}`,
        url: link,
      });
      return;
    } catch {}
  try {
    (await navigator.clipboard.writeText(link), toast('Invite link copied. Send it to a friend!'));
  } catch {
    toast(link);
  }
}),
  (byId('roomLeave').onclick = () =>
    send({
      t: 'roomLeave',
    })));
/** The server's room state (null: no room): keeps it in me.room, shows the room when the player asked for it, redraws. */
function onRoom(room) {
  if (((me.room = room), (byId('friend').hidden = true), !room)) {
    !game && document.body.dataset.screen === 'room' ? (renderBuilder(), show('builder')) : renderBuilder();
    return;
  }
  (roomRequested && !game && ((roomRequested = false), show('room')),
    document.body.dataset.screen === 'room' && renderRoom(),
    document.body.dataset.screen === 'builder' && renderBackBar());
}
/** The builder's bar back to the room, or to the tournament during its sign-up or while it runs. */
function renderBackBar() {
  const bar = byId('roomBack'),
    room = me.room,
    cup = me.cup && (me.cup.state === 'signup' || me.cup.state === 'running') ? me.cup : null;
  if (((bar.hidden = !room && !cup), !room && !cup)) return;
  const backButton = el('button', 'primary small', room ? 'Back to room' : 'Back to tournament');
  ((backButton.onclick = () => (room ? (show('room'), renderRoom()) : (show('cup'), renderCup()))),
    bar.replaceChildren(
      el(
        'span',
        'grow',
        room
          ? `You're in friendly room ${room.code} (${formatName(room.format)}). Build your team here, then go back to get ready.`
          : `Tournament: ${cup.name} (${formatName(cup.format)}). ${cup.state === 'signup' ? 'Build your team here, then go back to sign up.' : 'It is running.'}`,
      ),
      backButton,
    ));
}
// ---------------------------------------------------------------- tournaments
// cupRequested: the player opened a tournament: show it when its state comes. cupRefreshTimer: redraws a running tournament every
// second (its countdowns).
let cupRequested = false,
  cupRefreshTimer = null;
// The new tournament dialog. Its style decides the fields: Catch & Evolve (sent as 3v3; no format or rules fields), pods (the ffa
// format: rounds), round robin, or a bracket (best of). Player counts not meant for the style are hidden; when the chosen one is,
// it becomes 20 (round robin), 16 (pods) or 32 (bracket).
((byId('cupBtn').onclick = () => {
  ((byId('cupErr').textContent = ''),
    (byId('cupFmt').value = [...byId('cupFmt').options].some((option) => option.value === format) ? format : '3v3'),
    byId('cupStyle').onchange(),
    (byId('cupModal').hidden = false));
}),
  (byId('cupCancel').onclick = () => (byId('cupModal').hidden = true)),
  (byId('cupStyle').onchange = () => {
    const isCatch = byId('cupStyle').value === 'catch',
      isFfa = !isCatch && byId('cupFmt').value === 'ffa',
      isRobin = !isFfa && byId('cupStyle').value === 'robin',
      layout = isFfa ? 'pods' : isRobin ? 'robin' : 'bracket',
      sizeSelect = byId('cupMax');
    ((byId('cupStyle').hidden = isFfa),
      (byId('cupBo').hidden = isFfa || isCatch),
      (byId('cupRounds').hidden = !isFfa),
      (byId('cupFmt').hidden = byId('cupRulesBox').hidden = isCatch),
      (byId('cupCatchNote').hidden = !isCatch));
    for (const option of sizeSelect.options) {
      const notForLayout = option.dataset.only && !option.dataset.only.split(' ').includes(layout);
      option.hidden = option.disabled = !!notForLayout;
    }
    sizeSelect.selectedOptions[0]?.disabled && (sizeSelect.value = isRobin ? '20' : isFfa ? '16' : '32');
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
// cupRuleDraft: the new tournament's generations, types and banned fighters (chips; the other rules are form fields).
// capitalize: upper-cases the first letter. chipButton: a toggle chip (.on when on) with an optional colour (--chip).
const cupRuleDraft = {
    gens: new Set(),
    types: new Set(),
    bans: [],
  },
  capitalize = (text) => text[0].toUpperCase() + text.slice(1),
  chipButton = (label, isOn, onClick, color) => {
    const button = el('button', isOn ? 'on' : '', label);
    return ((button.type = 'button'), color && button.style.setProperty('--chip', color), (button.onclick = onClick), button);
  };
/** The new tournament's rules from the form, cleaned (cuprules.js). */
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
/** The rule chips: generations and types (tap to toggle; types in their colours) and bans (tap to lift), then the summary. */
function renderCupRules() {
  const toggler = (set, value) => () => {
    (set.has(value) ? set.delete(value) : set.add(value), renderCupRules());
  };
  (byId('crGens').replaceChildren(
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((gen) => chipButton(`Gen ${gen}`, cupRuleDraft.gens.has(gen), toggler(cupRuleDraft.gens, gen))),
  ),
    byId('crTypes').replaceChildren(
      ...TYPES.map((type) =>
        chipButton(capitalize(type), cupRuleDraft.types.has(type), toggler(cupRuleDraft.types, type), TYPE_COLORS[type]),
      ),
    ),
    byId('crBans').replaceChildren(
      ...cupRuleDraft.bans.map((key) =>
        chipButton(`${INFO[key].name} \u2715`, true, () => {
          ((cupRuleDraft.bans = cupRuleDraft.bans.filter((banned) => banned !== key)), renderCupRules());
        }),
      ),
    ));
  const ruleTexts = rulesText(readCupRules(), INFO);
  byId('cupRulesSum').textContent = ruleTexts.length ? `\xB7 ${ruleTexts.join(' · ')}` : 'any team';
}
for (const id of ['crMono', 'crNoParadox', 'crNoMega', 'crNoLegend', 'crBst', 'crSame', 'crTypeMode']) byId(id).onchange = renderCupRules;
// Every roster fighter and legend, for the tournament ban list.
const ALL_FIGHTERS = [...ROSTER, ...LEGENDS];
// Bans: a list of every fighter's name to pick from; Add (or Enter) bans the fighter of that exact name, else the first whose name
// starts with it. The code form opens a tournament (cupView); Copy shares or copies its invite link (#cup= for the championship,
// /cup/CODE for the others); Close ends it for its host; Leave asks first when it costs your next match.
(byId('crBanList').replaceChildren(
  ...ALL_FIGHTERS.map((key) => {
    const option = document.createElement('option');
    return ((option.value = INFO[key].name), option);
  }),
),
  (byId('crBanAdd').onclick = () => {
    const typed = byId('crBanIn').value.trim().toLowerCase(),
      found =
        ALL_FIGHTERS.find((key) => INFO[key].name.toLowerCase() === typed) ||
        ALL_FIGHTERS.find((key) => INFO[key].name.toLowerCase().startsWith(typed));
    if (!typed || !found) {
      shake(byId('crBanIn'));
      return;
    }
    (cupRuleDraft.bans.includes(found) || cupRuleDraft.bans.push(found), (byId('crBanIn').value = ''), renderCupRules());
  }),
  (byId('crBanIn').onkeydown = (event) => {
    event.key === 'Enter' && (event.preventDefault(), byId('crBanAdd').click());
  }),
  renderCupRules(),
  (byId('cupForm').onsubmit = (event) => {
    event.preventDefault();
    const code = byId('cupCodeIn')
      .value.toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) {
      ((byId('cupErr').textContent = 'A tournament code has 6 letters and numbers.'), shake(byId('cupCodeIn')));
      return;
    }
    ((cupRequested = true),
      send({
        t: 'cupView',
        code: code,
      }));
  }),
  (byId('cupCopy').onclick = async () => {
    const link = me.cup.champTour ? `${location.origin}/#cup=${me.cup.code}` : `${location.origin}/cup/${me.cup.code}`,
      ruleTexts = rulesText(me.cup.rules, INFO);
    if (navigator.share && matchMedia('(hover: none)').matches)
      try {
        await navigator.share({
          title: me.cup.name,
          text: `Join ${me.cup.name} on Pixelmon Battle!${ruleTexts.length ? ` Rules: ${ruleTexts.join(' · ')}.` : ''}`,
          url: link,
        });
        return;
      } catch {}
    try {
      (await navigator.clipboard.writeText(link), toast('Invite link copied.'));
    } catch {
      toast(link);
    }
  }),
  (byId('cupClose').onclick = () => {
    confirm('Close the tournament? Matches being played finish, nothing new starts, and you can host a new one.') &&
      send({
        t: 'cupClose',
      });
  }),
  (byId('cupLeave').onclick = () => {
    const cup = me.cup;
    (cup &&
      !cup.champTour &&
      cup.you >= 0 &&
      cup.state === 'running' &&
      !cup.players[cup.you].out &&
      !confirm('Leave the tournament? Your next match is lost.')) ||
      send({
        t: 'cupLeave',
      });
  }));
/**
 * The server's tournament state (null: none): keeps it in me.cup, gives it to the multi-watch and the broadcast page, and on the
 * other pages shows it when the player asked for it and redraws.
 */
function onCup(cup) {
  if (((me.cup = cup), multiwatch.sync(cup), broadcast?.onCup(cup), !isBroadcastPage)) {
    if (((byId('cupModal').hidden = true), !cup)) {
      !game && document.body.dataset.screen === 'cup' && (renderBuilder(), show('builder'));
      return;
    }
    (cupRequested && !game && !multiwatch.isOpen() && ((cupRequested = false), show('cup')),
      document.body.dataset.screen === 'cup' && renderCup(),
      document.body.dataset.screen === 'builder' && renderBackBar());
  }
}
// a bracket round's name: Final, Semi-finals, Quarter-finals, else Round N
const roundName = (round, roundCount) =>
  round === roundCount - 1
    ? 'Final'
    : round === roundCount - 2
      ? 'Semi-finals'
      : round === roundCount - 3
        ? 'Quarter-finals'
        : `Round ${round + 1}`;
/**
 * The tag-team tournament's partner picker. Paired: the partner and Split up. Not yet: a select of the free players (the ones who
 * picked you marked) and who you are waiting for; you team up once you both pick each other (cupPair).
 */
function cupPartnerPicker(cup) {
  const myPlayer = cup.players[cup.you],
    box = el('div', 'cuppartner');
  if (myPlayer.mate) {
    const splitButton = el('button', '', 'Split up');
    return (
      (splitButton.onclick = () =>
        send({
          t: 'cupPair',
          name: null,
        })),
      box.append(el('span', 'grow', `\u{1F91D} Partner: ${myPlayer.mate}`), splitButton),
      box
    );
  }
  const askers = cup.players
      .filter((player, index) => index !== cup.you && player.wants === me.name && !player.mate)
      .map((player) => player.name),
    candidates = cup.players.filter((player, index) => index !== cup.you && !player.mate).map((player) => player.name),
    select = document.createElement('select');
  return (
    select.append(
      new Option('Paired at random', ''),
      ...candidates.map((playerName) => new Option(askers.includes(playerName) ? `${playerName} (wants you!)` : playerName, playerName)),
    ),
    (select.value = myPlayer.wants || ''),
    select.setAttribute('aria-label', 'Partner'),
    (select.onchange = () =>
      send({
        t: 'cupPair',
        name: select.value || null,
      })),
    box.append(
      el('span', '', 'Partner:'),
      select,
      el(
        'span',
        'muted small grow',
        myPlayer.wants
          ? `Waiting for ${myPlayer.wants} to pick you too.`
          : askers.length
            ? `${askers.join(', ')} asked to team up with you.`
            : 'Pick someone; you team up once you both pick each other.',
      ),
    ),
    box
  );
}
// ---------------------------------------------------------------- Catch & Evolve tournaments
// cupPools: species key -> its Catch & Evolve move pool (the server's 'cupPool'). ceMovesOpen: the move picker that is open:
// {code: the tournament, i: the team index, key: the species, sel: the picked move ids}.
const cupPools = {};
let ceMovesOpen = null;
// ceMonImage: a Catch & Evolve Pokémon's picture, titled with its name. ceStageDots: its evolution stage as dots. ceMoveChip: a
// move in its type's colour, titled with its type and power. catchEvolveLabel: "Catch & Evolve NvN" for a battle of a Catch &
// Evolve tournament, else ''. secondsLeftText: the seconds until a moment.
const ceMonImage = (mon) => {
    const image = monImage(mon.key);
    return ((image.title = mon.name || ''), image);
  },
  ceStageDots = (mon) =>
    el('span', 'cestage', mon.stages > 1 ? `${'●'.repeat(mon.stage)}${'○'.repeat(Math.max(0, mon.stages - mon.stage))}` : ''),
  ceMoveChip = (move) => {
    const chip = el('span', 'cemove', move.name);
    return (
      chip.style.setProperty('--tc', TYPE_COLORS[move.type] || '#888'),
      (chip.title = `${move.type} \xB7 ${move.cat === 'status' ? 'status' : `${move.power} power`}`),
      chip
    );
  },
  catchEvolveLabel = (setup) =>
    setup?.mode === 'cup' && me.cup?.catch && Array.isArray(setup.teams)
      ? `Catch & Evolve ${Math.max(...setup.teams.map((team) => team.mons?.length || 0))}v${Math.max(...setup.teams.map((team) => team.mons?.length || 0))}`
      : '',
  secondsLeftText = (endsAt) => `${Math.max(0, Math.ceil((endsAt - Date.now()) / 1e3))} s`;
/**
 * A Catch & Evolve tournament's own box (#cupMe). A headline (your match, your pick, out or over). When the server offers a pick,
 * its countdown and choices: catch one of the offered Pokémon (cupCatch), or evolve one of yours or unlock its gimmick
 * (cupEvolve). Your team, the lead first: ▲ Lead moves one up a place (cupOrder), which unlocked gimmick to bring (cupGimmick),
 * the move picker (4 moves from the species' pool, or all of a smaller one: cupMoves); not while you battle. It is rebuilt only
 * when what it shows changed (box._ceSig); otherwise only its countdowns are updated.
 * @param {object} cup  me.cup
 * @param {HTMLElement} box
 */
function ceMe(cup, box) {
  const pick = cup.ce.pick,
    team = cup.ce.team,
    isOut = cup.players[cup.you]?.out,
    myMatch = cup.rounds.flat().find((match) => match.mine && match.winner == null && !match.empty),
    opponent = myMatch && (myMatch.my === 0 ? myMatch.b : myMatch.a),
    isLive = !!myMatch?.live,
    headline =
      cup.state === 'done'
        ? cup.champion === me.name
          ? '🏆 You won the tournament!'
          : 'The tournament is over.'
        : isOut
          ? 'You are out. Thanks for playing!'
          : pick
            ? pick.step === 'catch'
              ? pick.wild
                ? 'A bye! Catch a wild Pokémon'
                : 'You won! Catch one of their Pokémon'
              : 'Now evolve one of your Pokémon'
            : myMatch
              ? isLive
                ? 'Your match is on!'
                : opponent
                  ? opponent.picking
                    ? `Next: you vs ${opponent.name} (they are still catching and evolving)`
                    : `Next: you vs ${opponent.name}`
                  : 'Waiting to see who you play next…'
              : 'You are through. Waiting for the others…';
  ceMovesOpen &&
    (ceMovesOpen.code !== cup.code || !team[ceMovesOpen.i] || team[ceMovesOpen.i].key !== ceMovesOpen.key || isLive || isOut) &&
    (ceMovesOpen = null);
  const signature = JSON.stringify([
    cup.code,
    headline,
    cup.ce,
    ceMovesOpen,
    ceMovesOpen && !!cupPools[ceMovesOpen.key],
    myMatch?.waitUntil || 0,
  ]);
  if (box._ceSig === signature && box.firstChild?.classList.contains('ceme')) {
    for (const countdown of box.querySelectorAll('[data-until]')) countdown.textContent = secondsLeftText(+countdown.dataset.until);
    return;
  }
  box._ceSig = signature;
  const panel = el('div', 'ceme'),
    // a line with the seconds left until a moment, between two texts (data-until keeps it counting down)
    countdownLine = (until, before, after) => {
      const line = el('p', 'muted small'),
        seconds = el('b', '', secondsLeftText(until));
      return ((seconds.dataset.until = until), line.append(before, seconds, after), line);
    };
  if (
    (panel.append(el('b', 'cehead', headline)),
    !pick && myMatch && !isLive && myMatch.waitUntil && !isOut
      ? panel.append(countdownLine(myMatch.waitUntil, `Starts as soon as ${opponent?.name} is here (walkover in `, ').'))
      : !pick &&
        !isOut &&
        cup.state === 'running' &&
        panel.append(
          el(
            'p',
            'muted small',
            isLive
              ? 'Your team is locked while you battle.'
              : 'Stay on this page: your match starts by itself. Meanwhile you can change your moves and your lead.',
          ),
        ),
    pick && !isOut)
  ) {
    const pickBox = el('div', 'cepick');
    pickBox.append(
      countdownLine(
        pick.until,
        pick.step === 'catch' ? 'Pick one to add to your team. ' : 'Pick one to evolve one stage. ',
        ' left, then one is picked for you.',
      ),
    );
    const cards = el('div', 'cecards');
    (pick.step === 'catch'
      ? pick.from.forEach((offer, index) => {
          const card = el('div', 'cecard');
          (card.append(ceMonImage(offer), el('b', '', offer.name), ceStageDots(offer), el('div', 'cetypes'), el('div', 'cemoves')),
            card.children[3].append(...offer.types.map(typeChip)),
            card.children[4].append(...offer.moves.map(ceMoveChip)));
          const catchButton = el('button', 'primary', `Catch ${offer.name}!`);
          ((catchButton.onclick = () => {
            ((catchButton.disabled = true),
              send({
                t: 'cupCatch',
                i: index,
              }));
          }),
            card.append(catchButton),
            cards.append(card));
        })
      : team.forEach((mon, index) => {
          const justCaught = pick.caughtUid != null && mon.uid === pick.caughtUid,
            choices = justCaught
              ? []
              : mon.next.length
                ? mon.next.map((evolution) => [`\u2192 ${evolution.name}`, evolution.key])
                : mon.gimmicks.map((gimmick) => [`Unlock ${gimmick.label}`, gimmick.form]),
            card = el('div', 'cecard' + (choices.length ? '' : ' off'));
          (card.append(ceMonImage(mon), el('b', '', mon.name), ceStageDots(mon)),
            choices.length ||
              card.append(
                el('span', 'muted small', justCaught ? 'Just caught' : mon.gimmick ? `${mon.gimmick.label} unlocked` : 'Fully evolved'),
              ));
          for (const [label, target] of choices) {
            const button = el('button', 'primary', label);
            ((button.onclick = () => {
              ((button.disabled = true),
                send({
                  t: 'cupEvolve',
                  i: index,
                  to: target,
                }));
            }),
              card.append(button));
          }
          cards.append(card);
        }),
      pickBox.append(cards),
      panel.append(pickBox));
  }
  const teamBox = el('div', 'ceteam');
  (teamBox.append(el('b', '', isOut ? 'Your team' : `Your team (${team.length}) \xB7 the first one leads`)),
    team.forEach((mon, index) => {
      const row = el('div', 'cemon'),
        pictureBox = el('div', 'cepicw');
      pictureBox.append(ceMonImage(mon));
      const info = el('div', 'ceinfo'),
        nameLine = el('div', 'cename');
      if ((nameLine.append(el('b', '', mon.name), ceStageDots(mon), ...mon.types.map(typeChip)), mon.gimmick)) {
        const gimmickTag = el('span', 'cegim' + (mon.gimmick.on ? ' on' : ''), `${mon.gimmick.on ? '✦' : '○'} ${mon.gimmick.label}`);
        ((gimmickTag.title = mon.gimmick.on ? 'Brought into battle' : 'Unlocked, not brought (one per team)'), nameLine.append(gimmickTag));
      }
      const moves = el('div', 'cemoves');
      (moves.append(...mon.moves.map(ceMoveChip)), info.append(nameLine, moves));
      const actions = el('div', 'ceact');
      if (!isOut && !isLive && cup.state === 'running') {
        if (index > 0) {
          const leadButton = el('button', 'small ghost', '▲ Lead');
          ((leadButton.title = 'Move up'),
            (leadButton.onclick = () =>
              send({
                t: 'cupOrder',
                order: team
                  .map((member, position) => position)
                  .map((position) => (position === index - 1 ? index : position === index ? index - 1 : position)),
              })),
            actions.append(leadButton));
        }
        if (mon.gimmick && team.filter((member) => member.gimmick).length > 1) {
          const gimmickButton = el('button', 'small ghost', mon.gimmick.on ? 'Leave it' : 'Bring it');
          ((gimmickButton.title = 'Which unlocked Mega / G-Max the team brings (one)'),
            (gimmickButton.onclick = () =>
              send({
                t: 'cupGimmick',
                i: index,
              })),
            actions.append(gimmickButton));
        }
        const movesButton = el('button', 'small', ceMovesOpen?.i === index ? 'Close' : 'Moves');
        ((movesButton.onclick = () => {
          (ceMovesOpen?.i === index
            ? (ceMovesOpen = null)
            : ((ceMovesOpen = {
                code: cup.code,
                i: index,
                key: mon.key,
                sel: mon.moves.map((move) => move.id),
              }),
              cupPools[mon.key] ||
                send({
                  t: 'cupPool',
                  keys: [mon.key],
                })),
            (box._ceSig = null),
            renderCup());
        }),
          actions.append(movesButton));
      }
      if ((row.append(pictureBox, info, actions), teamBox.append(row), ceMovesOpen?.i === index)) {
        const pool = cupPools[mon.key],
          poolBox = el('div', 'cepool');
        if (!pool) poolBox.append(el('span', 'muted small', 'Loading its moves…'));
        else {
          const moveCount = Math.min(4, pool.length),
            list = el('div', 'cepoollist');
          for (const move of [...pool].sort((a, b) => (b.cat !== 'status') - (a.cat !== 'status') || b.power - a.power)) {
            const isPicked = ceMovesOpen.sel.includes(move.id),
              button = el(
                'button',
                'cemove pick' + (isPicked ? ' on' : ''),
                `${move.name}${move.cat === 'status' ? '' : ` ${move.power}`}`,
              );
            (button.style.setProperty('--tc', TYPE_COLORS[move.type] || '#888'),
              (button.title = move.desc),
              (button.onclick = () => {
                (isPicked
                  ? (ceMovesOpen.sel = ceMovesOpen.sel.filter((id) => id !== move.id))
                  : ceMovesOpen.sel.length < moveCount
                    ? ceMovesOpen.sel.push(move.id)
                    : shake(button),
                  (box._ceSig = null),
                  renderCup());
              }),
              list.append(button));
          }
          const saveButton = el('button', 'primary', `Save moves (${ceMovesOpen.sel.length}/${moveCount})`);
          ((saveButton.disabled = ceMovesOpen.sel.length !== moveCount),
            (saveButton.onclick = () => {
              (send({
                t: 'cupMoves',
                i: index,
                moves: ceMovesOpen.sel,
              }),
                (ceMovesOpen = null));
            }));
          const footer = el('div', 'row');
          (footer.append(el('span', 'muted small grow', 'Tap moves to pick; the number is its power.'), saveButton),
            poolBox.append(list, footer));
        }
        teamBox.append(poolBox);
      }
    }),
    panel.append(teamBox),
    (box.hidden = false),
    box.replaceChildren(panel));
}
/**
 * The tournament screen: its name, code, info line, rules and champion; your box (#cupMe: the championship's status, Catch &
 * Evolve, the sign-up with your team, or your next match); the players before the first round; "Watch all" when 2 or more other
 * matches are live; and the bracket: standings and battles for free-for-all pods, standings and matches for a round robin, the
 * championship's double-elimination bracket (bracketview.js), the winners, losers and grand final columns of a double
 * elimination, or a single bracket. A running tournament is redrawn every second; its bracket is rebuilt only when it changed
 * or has a countdown, and each bracket keeps its scroll.
 */
function renderCup() {
  const cup = me.cup;
  if (!cup) return;
  (clearTimeout(cupRefreshTimer), (byId('cupName').textContent = cup.name), (byId('cupCode').textContent = cup.code));
  const joined = cup.you >= 0,
    playerCount = cup.players.length,
    styleText = cup.catch
      ? `Catch & Evolve \xB7 round 1 is 1v1, one more Pok\xE9mon each round, the final ${cup.ce?.finalSize || 3}v${cup.ce?.finalSize || 3}`
      : cup.pods
        ? `${formatName(cup.format)} \xB7 ${cup.podRounds} rounds, groups of 4, points by place`
        : `${formatName(cup.format)}${cup.double ? ' · double elimination' : cup.robin ? ' · round robin' : ''}${cup.bestOf === 3 ? ' · best of 3' : ''}`;
  ((byId('cupInfo').textContent =
    {
      signup: `${styleText} \xB7 ${playerCount} / ${cup.max} players signed up \xB7 ${cup.arena === 'random' ? 'random arenas' : arenaName(cup.arena)} \xB7 hosted by ${cup.host}. ${cup.isHost ? 'Start it when everyone is in.' : 'It starts when the host says so.'}`,
      running: `${styleText} \xB7 ${playerCount} players \xB7 ${cup.arena === 'random' ? 'random arenas' : arenaName(cup.arena)} \xB7 live. ${cup.pods ? 'A battle starts when its players are here; a player who is not there within a minute sits it out (a bot plays the seat, no points).' : 'Matches start when both players are here; a player who is not there within a minute loses that match.'}`,
      done: `${styleText} \xB7 ${playerCount} players \xB7 finished.`,
      closed: cup.rounds.length ? 'The host closed this tournament.' : 'This tournament was closed before it started.',
    }[cup.state] || ''),
    (byId('cupClose').hidden = !(cup.isHost && (cup.state === 'signup' || cup.state === 'running'))),
    cup.champTour &&
      (byId('cupInfo').textContent =
        `${formatName(cup.format)} \xB7 double elimination: lose twice and you're out \xB7 best of 1, the grand final best of 3 \xB7 ${cup.players.length} players \xB7 ${cup.state === 'running' ? 'live' : cup.state === 'done' ? 'finished' : 'not started yet'}.`),
    (byId('cupLeave').textContent = cup.champTour ? 'Back' : 'Leave'));
  const ruleTexts = rulesText(cup.rules, INFO);
  ((byId('cupRules').hidden = !ruleTexts.length),
    byId('cupRules').replaceChildren(el('span', 'rl', 'Rules:'), ...ruleTexts.map((text) => el('span', '', text))),
    (byId('cupChamp').hidden = cup.state !== 'done'),
    cup.state === 'done' && byId('cupChamp').replaceChildren(el('span', '', '🏆 Champion'), el('b', '', cup.champion)));
  const myBox = byId('cupMe'),
    team = (teams[cup.format] ||= {
      mons: [],
      gimmick: null,
    });
  if (((team.moves ||= {}), cup.champTour)) renderChampStatus(cup);
  else if (cup.catch && cup.state === 'signup') {
    const buttonRow = el('div', 'row wrap');
    if ((buttonRow.append(el('span', 'grow')), cup.isHost)) {
      const startButton = el('button', 'primary big', playerCount < 2 ? 'Need 2+ players' : `Start with ${playerCount} players`);
      ((startButton.disabled = playerCount < 2),
        (startButton.onclick = () => {
          confirm(`Start ${cup.name} with ${playerCount} players? Sign-up closes and everyone is dealt their Pok\xE9mon.`) &&
            send({
              t: 'cupStart',
            });
        }),
        buttonRow.append(startButton));
    }
    if (!joined) {
      const signUpButton = el('button', 'primary big', 'Sign up');
      ((signUpButton.disabled = playerCount >= cup.max),
        (signUpButton.onclick = () => {
          (unlockAudio(),
            send({
              t: 'cupJoin',
            }));
        }),
        buttonRow.append(signUpButton));
    }
    ((myBox.hidden = false),
      myBox.replaceChildren(
        el('b', '', joined ? 'You are signed up!' : 'Catch & Evolve'),
        el(
          'p',
          'muted small',
          "No team needed. When it starts everyone is dealt one random unevolved Pokémon (from a line of two or three stages). Win a battle to catch one of your opponent's Pokémon and evolve one of yours. Moves and your lead can be changed between battles.",
        ),
        buttonRow,
      ));
  } else if (cup.catch && joined && cup.state !== 'closed' && cup.ce?.team) ceMe(cup, myBox);
  else if (cup.state === 'signup') {
    // under noMega rules the team signs up without its gimmick, and there is no gimmick check
    const noMega = !!cup.rules?.noMega,
      problem =
        teamProblem(team, cup.format) ||
        ruleProblem(
          cup.rules,
          {
            mons: team.mons,
            gimmick: noMega ? null : team.gimmick,
          },
          INFO,
        ),
      monsRow = el('div', 'mons');
    for (const key of team.mons) monsRow.append(monImage(key));
    const changeButton = el('button', '', 'Change team');
    changeButton.onclick = () => {
      ((format = cup.format), store.set('format', format), renderBuilder(), show('builder'));
    };
    const joinButton = el('button', 'primary big', joined ? 'Update my team' : 'Sign up');
    joinButton.disabled = !!problem || (!joined && playerCount >= cup.max);
    const join = () => {
      (unlockAudio(),
        send({
          t: 'cupJoin',
          team: teamForServer(team, noMega ? null : team.gimmick),
        }));
    };
    joinButton.onclick = () => (noMega ? join() : gimmickCheck(team, join));
    const buttonRow = el('div', 'row wrap');
    buttonRow.append(changeButton, el('span', 'grow'));
    // a tag-team tournament needs an even number of players, 4 or more; free-for-all pods need 4, the others 2
    const cannotPair = cup.tag && (playerCount < 4 || playerCount % 2),
      minPlayers = cup.pods ? 4 : 2,
      startLabel = cup.tag
        ? cannotPair
          ? 'Need an even number, 4+'
          : `Start with ${playerCount / 2} pairs`
        : playerCount < minPlayers
          ? `Need ${minPlayers}+ players`
          : `Start with ${playerCount} players`;
    if (cup.isHost) {
      const startButton = el('button', 'primary big', startLabel);
      ((startButton.disabled = cup.tag ? cannotPair : playerCount < minPlayers),
        (startButton.onclick = () => {
          confirm(`Start ${cup.name} with ${playerCount} players? Sign-up closes.`) &&
            send({
              t: 'cupStart',
            });
        }),
        buttonRow.append(startButton));
    }
    (buttonRow.append(joinButton),
      (myBox.hidden = false),
      myBox.replaceChildren(
        el('b', '', `Your ${formatName(cup.format)} team${joined ? ' (signed up)' : ''}`),
        monsRow,
        el(
          'p',
          problem ? 'err' : 'muted small',
          problem ||
            `Your team is locked when the tournament starts.${noMega && team.gimmick ? ' Megas are off here: it enters without its Mega.' : ''}`,
        ),
        buttonRow,
      ),
      cup.tag && joined && myBox.append(cupPartnerPicker(cup)));
  } else if (joined && cup.state === 'running' && cup.pods) {
    const myBattle = cup.rounds.at(-1).find((battle) => battle.mine),
      isOut = cup.players[cup.you].out,
      opponents = myBattle ? myBattle.pod.filter((player, index) => player.name !== me.name).map((player) => player.name) : [];
    ((myBox.hidden = false),
      myBox.replaceChildren(
        el(
          'b',
          '',
          isOut
            ? 'You left the tournament.'
            : myBattle && !myBattle.done
              ? myBattle.live
                ? 'Your battle is on!'
                : `Round ${cup.rounds.length}: you vs ${opponents.join(', ')}`
              : `Round ${cup.rounds.length} played. Waiting for the other groups\u2026`,
        ),
        el(
          'p',
          'muted small',
          isOut
            ? 'You can keep watching the battles below.'
            : myBattle && !myBattle.done && !myBattle.live && myBattle.waitUntil
              ? `Starts as soon as everyone is here (${Math.max(0, Math.ceil((myBattle.waitUntil - Date.now()) / 1e3))} s).`
              : 'Stay on this page: your battle starts by itself.',
        ),
      ));
  } else if (joined && cup.state === 'running') {
    const myMatch = cup.rounds.flat().find((match) => match.mine && match.winner == null && !match.empty),
      isOut = cup.players[cup.you].out,
      opponent = myMatch && (myMatch.my === 0 ? myMatch.b : myMatch.a),
      inLosers = cup.double && !isOut && myMatch && cup.kinds[cup.rounds.findIndex((round) => round.includes(myMatch))] === 'L';
    ((myBox.hidden = false),
      myBox.replaceChildren(
        el(
          'b',
          '',
          isOut
            ? 'You are out. Thanks for playing!'
            : myMatch
              ? myMatch.live
                ? 'Your match is on!'
                : opponent
                  ? `Next: you vs ${opponent.name}`
                  : 'Waiting to see who you play next…'
              : cup.robin
                ? 'All your matches are played. Waiting for the others…'
                : 'You are through to the next round. Waiting for the others…',
        ),
        el(
          'p',
          'muted small',
          isOut
            ? 'You can keep watching the matches below.'
            : inLosers && !(myMatch.waitUntil && !myMatch.live)
              ? 'You are in the losers bracket: one more loss and you are out. Stay on this page: your match starts by itself.'
              : myMatch && !myMatch.live && myMatch.waitUntil
                ? `Starts as soon as ${opponent?.name} is here (walkover in ${Math.max(0, Math.ceil((myMatch.waitUntil - Date.now()) / 1e3))} s).`
                : 'Stay on this page: your match starts by itself.',
        ),
      ));
  } else myBox.hidden = true;
  byId('cupPlayers').replaceChildren(
    ...((cup.state === 'signup' && !(cup.champTour && cup.rounds.length)) || !cup.rounds.length
      ? cup.players.map((player, index) => {
          const row = el('div', 'cupplayer' + (player.out ? ' out' : '') + (index === cup.you ? ' you' : '')),
            face = new Image();
          return (
            (face.src = faceUrl(player.trainer)),
            (face.alt = ''),
            row.append(face, document.createTextNode(player.name + (cup.tag && player.mate ? ` \u{1F91D} ${player.mate}` : ''))),
            row
          );
        })
      : []),
  );
  const liveCount = cup.state === 'running' ? cup.rounds.flat().filter((match) => match.live && !match.mine).length : 0;
  if (((byId('cupLive').hidden = liveCount < 2), liveCount >= 2)) {
    const watchAllButton = el(
      'button',
      'primary',
      `\u25A6 Watch all ${Math.min(liveCount, MULTI_MAX)} live matches${liveCount > MULTI_MAX ? ` (of ${liveCount})` : ''}`,
    );
    ((watchAllButton.onclick = () => {
      (unlockAudio(), multiwatch.open(me.cup));
    }),
      byId('cupLive').replaceChildren(watchAllButton, el('span', 'muted small', 'Side by side; tap one to see it full size.')));
  }
  // A column of the bracket. A free-for-all round: each pod's seats (by place once done, with the points 4, 3, 2, 1, none for
  // a bot or an absent player). Otherwise its matches: both sides (with their Catch & Evolve teams), the score, walkovers,
  // Watch, and for championship admins a button per side to decide a match that cannot be played.
  const roundColumn = (matches, title) => {
      const column = el('div', 'bround');
      if ((column.append(el('h3', '', title)), cup.pods))
        for (const battle of matches) {
          const box = el('div', 'bmatch' + (battle.mine ? ' mine' : '') + (battle.live ? ' live' : '')),
            seatOrder = battle.pod.map((seat, index) => index);
          battle.done && seatOrder.sort((a, b) => (battle.pod[a].place || 9) - (battle.pod[b].place || 9));
          for (const seatIndex of seatOrder) {
            const seat = battle.pod[seatIndex],
              seatRow = el('div', 'bside' + (battle.done && seat.place === 1 ? ' win' : ''));
            (seatRow.append(
              el('span', 'nm', seat.name + (seat.absent ? ' (sat out)' : '')),
              el('span', 'sc', battle.done && seat.place && !seat.bot && !seat.absent ? `+${[4, 3, 2, 1][seat.place - 1]}` : ''),
            ),
              box.append(seatRow));
          }
          const note = el('div', 'bnote');
          if (battle.live) {
            if ((note.append(el('span', 'grow', 'Live')), !battle.mine)) {
              const watchButton = el('button', '', 'Watch');
              ((watchButton.onclick = () =>
                send({
                  t: 'cupWatch',
                  match: battle.live,
                })),
                note.append(watchButton));
            }
          } else
            battle.full && !battle.done
              ? note.append('Waiting for a free battle slot…')
              : !battle.done &&
                battle.waitUntil &&
                note.append(`Waiting for players\u2026 ${Math.max(0, Math.ceil((battle.waitUntil - Date.now()) / 1e3))} s`);
          (note.childNodes.length && box.append(note), column.append(box));
        }
      else
        for (const match of matches) {
          if (match.empty) continue;
          const box = el('div', 'bmatch' + (match.mine ? ' mine' : '') + (match.live ? ' live' : '')),
            sideRow = (player, side) => {
              const row = el('div', 'bside' + (match.winner == null ? '' : match.winner === side ? ' win' : ' lose'));
              if ((row.append(el('span', 'nm', player ? player.name : match.tbd?.[side] ? '…' : 'bye')), player?.mons)) {
                const monsBox = el('span', 'cemons');
                for (const mon of player.mons) monsBox.append(ceMonImage(mon));
                (player.picking && monsBox.append(el('span', 'cepicking', '…')), row.append(monsBox));
              }
              return (row.append(el('span', 'sc', player && match.a && match.b ? String(match.score[side]) : '')), row);
            };
          box.append(sideRow(match.a, 0), sideRow(match.b, 1));
          const note = el('div', 'bnote');
          if (match.live) {
            if ((note.append(el('span', 'grow', match.need > 1 ? 'Live · best of 3' : 'Live')), !match.mine)) {
              const watchButton = el('button', '', 'Watch');
              ((watchButton.onclick = () =>
                send({
                  t: 'cupWatch',
                  match: match.live,
                })),
                note.append(watchButton));
            }
          } else
            match.full && match.winner == null
              ? note.append('Waiting for a free battle slot…')
              : match.walkover === 'noshow'
                ? note.append('Walkover (did not show up)')
                : match.walkover === 'left'
                  ? note.append('Walkover (left)')
                  : match.winner == null && match.waitUntil
                    ? note.append(`Waiting for a player\u2026 ${Math.max(0, Math.ceil((match.waitUntil - Date.now()) / 1e3))} s`)
                    : match.need > 1 && match.winner == null && note.append('Best of 3');
          if (cup.champTour && cup.champ?.admin && match.winner == null && match.a && match.b && match.ref && (match.live || match.group))
            for (const side of [0, 1]) {
              const decideButton = el('button', 'small ghost', `${side ? match.b.name : match.a.name} wins`);
              ((decideButton.onclick = () =>
                confirm(
                  `Decide this match by hand: ${side ? match.b.name : match.a.name} wins? (Only for a match that cannot be played.)`,
                ) &&
                champAdmin('decide', {
                  ref: match.ref,
                  side: side,
                })),
                note.append(decideButton));
            }
          (note.childNodes.length && box.append(note), column.append(box));
        }
      return column;
    },
    bracketBox = byId('cupBracket'),
    signature = JSON.stringify([cup.code, me.name, cup.rounds, cup.table, cup.labels]),
    hasCountdown = cup.rounds.flat().some((match) => match.waitUntil && match.winner == null && !match.live);
  if (
    (cup.state === 'running' && (cupRefreshTimer = setTimeout(() => document.body.dataset.screen === 'cup' && renderCup(), 1e3)),
    bracketBox._sig === signature && !hasCountdown)
  )
    return;
  // each bracket's scroll, kept when the same tournament is drawn again
  const scrollPositions =
    bracketBox._code === cup.code ? [...bracketBox.querySelectorAll('.bracket')].map((bracket) => bracket.scrollLeft) : [];
  if (((bracketBox._sig = signature), (bracketBox._code = cup.code), cup.pods && cup.table)) {
    const table = el('table', 'table cuptable'),
      headRow = el('tr');
    for (const heading of ['#', 'Player', 'Pts', '1st', 'Played']) headRow.append(el('th', '', heading));
    (table.append(headRow),
      cup.table.forEach((entry, index) => {
        const row = el('tr', entry.you ? 'you' : ''),
          nameCell = el('td', entry.left ? 'muted' : ''),
          face = new Image();
        ((face.src = faceUrl(entry.trainer)),
          (face.alt = ''),
          nameCell.append(face, document.createTextNode(entry.name + (entry.left ? ' (left)' : ''))),
          row.append(
            el('td', '', String(index + 1)),
            nameCell,
            el('td', '', String(entry.pts)),
            el('td', '', String(entry.firsts)),
            el('td', '', String(entry.played)),
          ),
          table.append(row));
      }));
    const roundsBox = el('div', 'bracket');
    (roundsBox.append(...cup.rounds.map((round, index) => roundColumn(round, cup.labels?.[index] || `Round ${index + 1}`))),
      (byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(
        el('h2', 'bpart', 'Standings'),
        table,
        el(
          'p',
          'muted small',
          `New groups of four every round, ${cup.podRounds} rounds. 1st scores 4, 2nd 3, 3rd 2, 4th 1. Level on points: most 1st places, then most 2nd places.`,
        ),
        el('h2', 'bpart', 'Battles'),
        roundsBox,
      ));
  } else if (cup.robin && cup.table) {
    const table = el('table', 'table cuptable'),
      headRow = el('tr');
    for (const heading of ['#', 'Player', 'Pts', 'Played']) headRow.append(el('th', '', heading));
    (table.append(headRow),
      cup.table.forEach((entry, index) => {
        const row = el('tr', (entry.you ?? entry.name === me.name) ? 'you' : ''),
          nameCell = el('td', entry.left ? 'muted' : ''),
          face = new Image();
        ((face.src = faceUrl(entry.trainer)),
          (face.alt = ''),
          nameCell.append(face, document.createTextNode(entry.name + (entry.left ? ' (left)' : ''))),
          row.append(el('td', '', String(index + 1)), nameCell, el('td', '', String(entry.w)), el('td', '', String(entry.w + entry.l))),
          table.append(row));
      }));
    const roundsBox = el('div', 'bracket');
    (roundsBox.append(...cup.rounds.map((round, index) => roundColumn(round, cup.labels[index]))),
      (byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(
        el('h2', 'bpart', 'Standings'),
        table,
        el('p', 'muted small', 'A win is a point. Level on points: the battles between those players decide, then a tie-break battle.'),
        el('h2', 'bpart', 'Matches'),
        roundsBox,
      ));
  } else if (cup.double && cup.champTour && cup.rounds.length) {
    const nowMatches = cup.rounds.flat().filter((match) => match.group || match.live),
      parts = [];
    if (nowMatches.length) {
      const nowBox = el('div', 'bracket nowrow');
      (nowBox.append(roundColumn(nowMatches, nowMatches.some((match) => match.live) ? 'Playing now' : 'Next up')), parts.push(nowBox));
    }
    // the championship's bracket (bracketview.js), drawn into the same wrapper each time, under the matches playing now or next
    const bracketWrap = bracketBox._bkWrap || el('div', 'bkwrap');
    ((bracketBox._bkWrap = bracketWrap),
      drawBracket(bracketWrap, cup, {
        onWatch: (matchId) =>
          send({
            t: 'cupWatch',
            match: matchId,
          }),
      }),
      (byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(...parts, bracketWrap));
  } else if (cup.double) {
    // a part of a double elimination: the rounds of one kind (W winners, L losers, G grand final) that have a match
    const bracketPart = (kind, title) => {
      const columns = cup.rounds
        .map((round, index) =>
          cup.kinds[index] === kind && round.some((match) => !match.empty) ? roundColumn(round, cup.labels[index]) : null,
        )
        .filter(Boolean);
      if (!columns.length) return [];
      const box = el('div', 'bracket');
      return (box.append(...columns), [el('h2', 'bpart', title), box]);
    };
    ((byId('cupBracket').className = 'dbracket'),
      byId('cupBracket').replaceChildren(
        ...bracketPart('W', 'Winners bracket'),
        ...bracketPart('L', 'Losers bracket'),
        ...bracketPart('G', 'Grand final'),
      ));
  } else
    ((byId('cupBracket').className = 'bracket'),
      byId('cupBracket').replaceChildren(
        ...cup.rounds.map((round, index) => roundColumn(round, roundName(index, Math.log2(cup.rounds[0].length * 2)))),
      ));
  bracketBox.querySelectorAll('.bracket').forEach((bracket, index) => {
    scrollPositions[index] && (bracket.scrollLeft = scrollPositions[index]);
  });
}
// ---------------------------------------------------------------- the friendly room screen
/**
 * Draws the friendly room screen from me.room, the server's room state (nothing to draw without one): the code, a line on who
 * is invited or watching, the format tabs, the arena and the Own / Random team tabs (only the host may change these, and not
 * while a battle is on), the seats, the score and the last winners, then your own box. A watcher's box is a short note; a
 * player's box has Ready for random teams, else their team for the room's format with Change team and Ready.
 * Sends roomFormat, roomRandom, roomSeat, roomTeam and roomReady (the arena select sends roomArena; it is set up elsewhere).
 */
function renderRoom() {
  const room = me.room;
  if (!room) return;
  ((byId('roomCode').textContent = room.code),
    (byId('roomInfo').textContent =
      (room.full ? 'The server is full right now: your battle starts as soon as one ends. ' : '') +
      (room.you >= 0
        ? room.format === 'ffa'
          ? 'Free-for-all needs four players: invite three friends with the link. Anyone else who opens it watches.'
          : 'Invite a friend with the link. Anyone else who opens it watches.'
        : "You're watching.") +
      (room.watchers ? ` ${room.watchers} watching now.` : '')),
    byId('roomFormats').replaceChildren(
      ...Object.keys(FORMATS).map((formatId) => {
        const tab = el('button', '', formatName(formatId));
        return (
          tab.setAttribute('role', 'tab'),
          tab.setAttribute('aria-selected', String(formatId === room.format)),
          (tab.disabled = !room.isHost || !!room.battle),
          (tab.title = room.isHost ? '' : 'The host picks the format'),
          (tab.onclick = () =>
            send({
              t: 'roomFormat',
              format: formatId,
            })),
          tab
        );
      }),
    ),
    fillArenaSelect(byId('roomArena'), room.arena || 'random', 'Random each battle'),
    (byId('roomArena').disabled = !room.isHost || !!room.battle),
    (byId('roomArena').title = room.isHost ? '' : 'The host picks the arena'),
    (byId('roomKind').hidden = byId('roomKindLabel').hidden = !room.canRandom),
    byId('roomKind').replaceChildren(
      ...[
        [false, 'Own'],
        [true, 'Random'],
      ].map(([isRandom, label]) => {
        const tab = el('button', '', label);
        return (
          tab.setAttribute('role', 'tab'),
          tab.setAttribute('aria-selected', String(!!room.random === isRandom)),
          (tab.disabled = !room.isHost || !!room.battle),
          (tab.title = room.isHost
            ? isRandom
              ? 'Every battle deals each player a new random team'
              : 'Everyone brings their own team'
            : 'The host picks'),
          (tab.onclick = () =>
            send({
              t: 'roomRandom',
              random: isRandom,
            })),
          tab
        );
      }),
    ));
  // One seat: a free seat (a watcher may take it while no battle is on), or the player's face, name and state.
  const seatCard = (seat, seatIndex) => {
    const card = el('div', 'seat' + (seat ? '' : ' empty') + (seatIndex === room.you ? ' you' : ''));
    if (!seat) {
      if (
        (card.append(
          el('b', '', 'Free seat'),
          el(
            'span',
            'small',
            room.you >= 0 ? (room.format === 'ffa' ? 'Waiting for a friend…' : 'Waiting for your friend…') : 'Nobody here yet',
          ),
        ),
        room.you < 0 && !room.battle)
      ) {
        const takeSeatButton = el('button', 'small', 'Take this seat');
        ((takeSeatButton.onclick = () =>
          send({
            t: 'roomSeat',
          })),
          card.append(takeSeatButton));
      }
      return card;
    }
    const face = new Image();
    ((face.src = faceUrl(seat.trainer)), (face.className = 'face'), (face.alt = ''), dollFaceOn(face, seat.doll));
    const seatStatus = seat.online
      ? seat.ready
        ? ['ready', 'Ready']
        : room.random
          ? ['', 'Not ready']
          : seat.hasTeam
            ? ['', 'Team chosen']
            : ['', 'Choosing a team…']
      : ['off', 'Away'];
    return (
      card.append(
        face,
        el('b', '', seat.name + (seatIndex === room.you ? ' (you)' : '')),
        el('span', 'st ' + seatStatus[0], room.battle ? 'Battling' : seatStatus[1]),
      ),
      card
    );
  };
  // Free-for-all: the four seats in a row. Four seats otherwise (Tag team): seats 0 and 2 against 1 and 3. Else seat 0 against 1.
  if (room.format === 'ffa') byId('roomSeats').replaceChildren(...room.seats.map(seatCard));
  else if (room.seats.length === 4) {
    const seatPair = (firstIndex, secondIndex) => {
      const pair = el('div', 'seatpair');
      return (pair.append(seatCard(room.seats[firstIndex], firstIndex), seatCard(room.seats[secondIndex], secondIndex)), pair);
    };
    byId('roomSeats').replaceChildren(seatPair(0, 2), el('div', 'vsmid', 'VS'), seatPair(1, 3));
  } else byId('roomSeats').replaceChildren(seatCard(room.seats[0], 0), el('div', 'vsmid', 'VS'), seatCard(room.seats[1], 1));
  // The names on one side (the seats of even or of odd index) joined with &, for the score line.
  const sideNames = (side) =>
    room.seats
      .filter((seat, seatIndex) => seat && seatIndex % 2 === side)
      .map((seat) => seat.name)
      .join(' & ');
  ((byId('roomScore').textContent =
    room.format === 'ffa'
      ? room.score.some(Boolean)
        ? 'Wins: ' +
          room.seats
            .map((seat, seatIndex) => seat && `${seat.name} ${room.score[seatIndex]}`)
            .filter(Boolean)
            .join(' · ')
        : ''
      : room.seats[0] && room.seats[1] && (room.score[0] || room.score[1])
        ? `${sideNames(0)} ${room.score[0]} \u2013 ${room.score[1]} ${sideNames(1)}`
        : ''),
    byId('roomSeats').classList.toggle('ffa4', room.format === 'ffa'),
    (byId('roomWins').textContent = room.wins.length ? `Last battles: ${room.wins.map((win) => `${win.winner} won`).join(' · ')}` : ''));
  const myBox = byId('roomMe');
  if (room.you < 0) {
    myBox.replaceChildren(
      el(
        'p',
        'muted',
        room.battle ? 'A battle is on: it shows here as it plays.' : 'You are watching. The next battle starts when every player is ready.',
      ),
    );
    return;
  }
  const mySeat = room.seats[room.you];
  if (room.random) {
    const randomReadyButton = el('button', mySeat.ready ? '' : 'primary big', mySeat.ready ? 'Not ready' : 'Ready');
    ((randomReadyButton.disabled = !!room.battle),
      (randomReadyButton.onclick = () => {
        (mySeat.ready || unlockAudio(),
          send({
            t: 'roomReady',
            ready: !mySeat.ready,
          }));
      }));
    const randomButtonRow = el('div', 'row wrap');
    (randomButtonRow.append(el('span', 'grow'), randomReadyButton),
      myBox.replaceChildren(
        el('b', '', `Random ${formatName(room.format)} teams`),
        el(
          'p',
          'muted small',
          mySeat.ready
            ? 'Ready. The battle starts when everyone else is ready too.'
            : 'Each battle deals every player a new random team. Press Ready.',
        ),
        randomButtonRow,
      ));
    return;
  }
  // Own teams: the player's team for the room's format (an empty one is made). ownSeat is the same seat as mySeat.
  const team = (teams[room.format] ||= {
    mons: [],
    gimmick: null,
  });
  team.moves ||= {};
  const problem = teamProblem(team, room.format),
    ownSeat = room.seats[room.you],
    monsRow = el('div', 'mons');
  for (const species of team.mons) monsRow.append(monImage(species));
  const changeTeamButton = el('button', '', 'Change team');
  changeTeamButton.onclick = () => {
    ((format = room.format), store.set('format', format), renderBuilder(), show('builder'));
  };
  const readyButton = el('button', ownSeat.ready ? '' : 'primary big', ownSeat.ready ? 'Not ready' : 'Ready');
  ((readyButton.disabled = !!problem || !!room.battle),
    (readyButton.onclick = () => {
      if (ownSeat.ready)
        return send({
          t: 'roomReady',
          ready: false,
        });
      // The first press runs gimmickCheck, which may ask to pick a gimmick, then presses again (asked marks that second press).
      // Then the battle assets start loading, and the team goes to the server, followed by Ready.
      if (!readyButton.asked)
        return (
          (readyButton.asked = true),
          gimmickCheck(team, () => {
            (readyButton.onclick(), (readyButton.asked = false));
          })
        );
      ((readyButton.asked = false),
        unlockAudio(),
        loadCurrentEngine()
          .then((engine) => engine.loadRankedAssets(keysWithLooks(team.mons)))
          .catch(() => {}),
        send({
          t: 'roomTeam',
          team: teamForServer(team),
        }),
        send({
          t: 'roomReady',
          ready: true,
        }));
    }));
  const buttonRow = el('div', 'row wrap');
  (buttonRow.append(changeTeamButton, el('span', 'grow'), readyButton),
    myBox.replaceChildren(
      el('b', '', `Your ${formatName(room.format)} team`),
      monsRow,
      el(
        'p',
        problem ? 'err' : 'muted small',
        problem ||
          (ownSeat.ready ? 'Ready. The battle starts when everyone else is ready too.' : 'Press Ready when you are happy with it.'),
      ),
      buttonRow,
    ));
}
// ---------------------------------------------------------------- friends and Tag team partners
// friends: the server's friends list ('friends' message): { id, name, trainer, status ('online', 'battling', ...), pending: 'in'
// for a request to you, 'out' for one you sent }. pendingInvite: a battle challenge ('invite') or a Tag team invite
// ('partyInvite', marked party: true) waiting for Yes or No; it is dropped after 2 minutes.
let friends = [],
  pendingInvite = null;
/**
 * Draws the friends badge (how many requests wait for you) and the friends list: each friend's face, name and state, and the
 * buttons that fit: Accept / Decline a request to you, Cancel your own, or for a friend Watch (in a battle), Challenge in the
 * chosen format and Team up (online), Teamed up (leaves the team) and Remove. A friend's name opens their player card.
 */
function renderFriends() {
  const incomingCount = friends.filter((friend) => friend.pending === 'in').length,
    badge = byId('friendsBadge');
  ((badge.hidden = !incomingCount), (badge.textContent = incomingCount));
  const list = byId('friendsList');
  if (!friends.length) {
    list.replaceChildren(el('p', 'muted', 'No friends yet. Add one by their trainer name above.'));
    return;
  }
  list.replaceChildren(
    ...friends.map((friend) => {
      const row = el('div', 'friend'),
        face = new Image();
      ((face.src = faceUrl(friend.trainer)), (face.alt = ''));
      const nameBox = el('div', 'who');
      nameBox.append(
        el('b', '', friend.name),
        el(
          'span',
          `st ${friend.pending ? '' : friend.status}`,
          friend.pending === 'in'
            ? 'wants to be friends'
            : friend.pending === 'out'
              ? 'request sent'
              : friend.status === 'battling'
                ? 'in a battle'
                : friend.status,
        ),
      );
      const actions = el('div', 'acts'),
        addAction = (label, className, onClick) => {
          const button = el('button', className, label);
          ((button.type = 'button'), (button.onclick = onClick), actions.append(button));
        };
      if (friend.pending === 'in')
        (addAction('Accept', 'primary small', () =>
          send({
            t: 'friendAnswer',
            id: friend.id,
            accept: true,
          }),
        ),
          addAction('Decline', 'ghost small', () =>
            send({
              t: 'friendAnswer',
              id: friend.id,
              accept: false,
            }),
          ));
      else if (friend.pending === 'out')
        addAction('Cancel', 'ghost small', () =>
          send({
            t: 'friendRemove',
            id: friend.id,
          }),
        );
      else {
        const challengeFormat = format;
        (friend.status === 'battling' &&
          addAction('👁 Watch', 'small', () => {
            ((byId('friendsModal').hidden = true),
              send({
                t: 'watchFriend',
                id: friend.id,
              }));
          }),
          friend.status === 'online' &&
            addAction(`Challenge (${formatName(challengeFormat)})`, 'primary small', () => {
              ((roomRequested = true),
                (byId('friendsModal').hidden = true),
                send({
                  t: 'friendChallenge',
                  id: friend.id,
                  format: challengeFormat,
                  arena: arena,
                }));
            }),
          me.party?.id === friend.id
            ? addAction('Teamed up ✓', 'small', () =>
                send({
                  t: 'partyLeave',
                }),
              )
            : friend.status === 'online' &&
              addAction('Team up', 'small', () => {
                (send({
                  t: 'partyInvite',
                  id: friend.id,
                }),
                  toast(`Asked ${friend.name} to team up for Tag team.`));
              }),
          addAction('Remove', 'ghost small', () => {
            confirm(`Remove ${friend.name} from your friends?`) &&
              send({
                t: 'friendRemove',
                id: friend.id,
              });
          }));
      }
      return (
        friend.pending ||
          (nameBox.classList.add('lb-name'),
          (nameBox.title = `${friend.name}'s player card`),
          (nameBox.onclick = () => openPlayerCard(friend.name))),
        row.append(face, nameBox, actions),
        row
      );
    }),
  );
}
// The Friends window: open, close, add a friend by trainer name (friendAdd). Yes / No on the pending invite answer it
// (partyAnswer for a Tag team invite, inviteAnswer for a battle challenge). Yes to a challenge during a battle only says to finish it.
((byId('friendsBtn').onclick = () => {
  ((byId('friendErr').textContent = ''), (byId('friendsModal').hidden = false), renderFriends());
}),
  (byId('friendsClose').onclick = () => (byId('friendsModal').hidden = true)),
  (byId('friendsForm').onsubmit = (event) => {
    event.preventDefault();
    const friendName = byId('friendName').value.trim();
    friendName &&
      ((byId('friendErr').textContent = ''),
      send({
        t: 'friendAdd',
        name: friendName,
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
/** The "teamed up with" bar (#partyBox): the Tag team partner (me.party) and Leave team (partyLeave); hidden without a partner. */
function renderPartyBox() {
  const box = byId('partyBox'),
    partner = me.party;
  if (((box.hidden = !partner), !partner)) return;
  const leaveButton = el('button', 'small ghost', 'Leave team');
  ((leaveButton.onclick = () =>
    send({
      t: 'partyLeave',
    })),
    box.replaceChildren(
      el(
        'span',
        'grow',
        `Teamed up with ${partner.name} for Tag team: you'll battle on the same side. Both of you pick Tag team and press Find battle.`,
      ),
      leaveButton,
    ));
}
// ---------------------------------------------------------------- the help sheet
// Runs once when the help sheet is closed (findBattle waits for it the first time), then is cleared.
let afterHelp = null;
/**
 * Opens the help sheet at its top, with the current keys written in.
 * @param {Function|null} onClose  runs when the sheet is closed
 */
function openHelp(onClose = null) {
  ((afterHelp = onClose), renderKeyHints(), (byId('help').hidden = false));
  const sheet = byId('help').querySelector('.sheet');
  (sheet && (sheet.scrollTop = 0),
    byId('helpOk').focus({
      preventScroll: true,
    }));
}
/** Writes the keys of each [data-keys] element's actions (the first key of each) after it as " (<kbd>…)"; nothing if none. */
function renderKeyHints() {
  for (const hint of document.querySelectorAll('[data-keys]')) {
    const keyLabels = keysText(hint.dataset.keys.split(' '));
    hint.replaceChildren(
      ...(keyLabels.length ? [' (', ...keyLabels.flatMap((label, i) => [...(i ? [' '] : []), el('kbd', '', label)]), ')'] : []),
    );
  }
}
// The Controls and help buttons. OK closes the help sheet, notes it was seen (store 'seenHelp') and runs afterHelp. Escape
// closes the help sheet (through OK) and the other windows; "?" opens the help sheet, unless the key goes into a field.
((byId('controlsBtn').onclick = () => openControls()),
  (byId('helpControls').onclick = () => openControls()),
  (byId('helpBtn').onclick = () => openHelp()),
  (byId('helpBtn2').onclick = () => openHelp()),
  (byId('helpOk').onclick = () => {
    ((byId('help').hidden = true), store.set('seenHelp', true));
    const onClose = afterHelp;
    ((afterHelp = null), onClose?.());
  }),
  addEventListener('keydown', (event) => {
    (event.key === 'Escape' &&
      (byId('help').hidden || byId('helpOk').click(),
      (byId('profile').hidden = true),
      (byId('report').hidden = true),
      (byId('practice').hidden = true),
      (byId('friend').hidden = true),
      (byId('cupModal').hidden = true),
      (byId('friendsModal').hidden = true),
      (byId('historyModal').hidden = true),
      (byId('gridPick').hidden = true)),
      event.key === '?' && !event.target.closest?.('input, select, textarea') && openHelp());
  }));
// ---------------------------------------------------------------- teams and their moves
// A team: { mons: species keys, the lead first; moves: species -> move ids; gimmick: { kind: 'mega', mon: the member's index,
// form: 'alt' or 'gmax' for a gimmick that is not the first Mega } or null; items: species -> held item key }. teams keeps one per
// format (store 'teams'); setting 'teams' or 'saved' in the store syncs them to the account.
/** The team being built for the chosen format (an empty one is made). */
function currentTeam() {
  const team = (teams[format] ||= {
    mons: [],
    gimmick: null,
  });
  return ((team.moves ||= {}), team);
}
// The moves last picked for each species, whatever the team or format (store 'monMoves': species -> move ids). savedMovesOf
// gives a species' saved moves made valid by currentMoves, or null. teamMovesOf: a copy of a member's moves (its own, else the
// saved ones, else legalMoves' default set), which are kept on the team. battleMovesOf: the legal moves it battles with.
// teamItems: the held items by team slot (null for the gimmick's member and for unknown items), or undefined when there is none.
// teamForServer: the team as the server takes it (mons, moves, gimmick, items).
const savedMovesOf = (species) => {
    const moves = store.get('monMoves', {})[species];
    return Array.isArray(moves) && moves.length ? currentMoves(species, moves) : null;
  },
  saveMovesOf = (species, moves) => {
    const movesBySpecies = store.get('monMoves', {});
    ((movesBySpecies[species] = moves.slice()), store.set('monMoves', movesBySpecies));
  },
  teamMovesOf = (team, species) =>
    (team.moves[species] = team.moves[species]
      ? currentMoves(species, team.moves[species])
      : savedMovesOf(species) || legalMoves(species, null)).slice(),
  battleMovesOf = (team, species) => legalMoves(species, team.moves[species] || savedMovesOf(species)),
  teamItems = (team, gimmick = team.gimmick) => {
    const items = team.mons.map((species, slot) => (gimmick?.mon === slot || !HELD[team.items?.[species]] ? null : team.items[species]));
    return items.some(Boolean) ? items : void 0;
  },
  teamForServer = (team, gimmick = team.gimmick) => ({
    mons: team.mons,
    moves: team.mons.map((species) => battleMovesOf(team, species)),
    gimmick: gimmick,
    items: teamItems(team, gimmick),
  });
// ---------------------------------------------------------------- saved teams, and syncing the teams with the account
// editingMon: the member whose moves the editor shows. peekMon: a roster fighter shown in the editor without being on the team,
// only in peekFormat (the format it was opened in). savedTeams: format -> the saved teams { id, name, mons, moves, gimmick, items }
// (store 'saved'). loadedTeamIds: format -> the id of the saved team in the builder (store 'loaded').
let editingMon = null,
  peekMon = null,
  peekFormat = null;
const savedTeams = store.get('saved', {}),
  loadedTeamIds = store.get('loaded', {});
/** Notes the time of this change (store 'teamsAt'), and 1.5 s after the last change sends the teams and saved teams ('teams'). */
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
/**
 * Takes the account's copy of the teams from the server's welcome. Right after a sign-in, or when this browser never changed its
 * teams, the two are merged: in each format the account's saved teams come first, then the local ones it lacks (by id), and the
 * account's team wins. Otherwise the newer copy wins by its time ('teamsAt'): the same time changes nothing, and without an
 * account copy the local teams stay. Then stores the result (mergingTeams: no sync per write), sends it (syncTeams) and redraws.
 * @param {{teams: object, saved: object, at: number}|null} accountTeams  the account's copy, if any
 * @param {boolean} signedIn  the player has just signed in
 */
function mergeServerTeams(accountTeams, signedIn) {
  const localAt = store.get('teamsAt', 0),
    // Empties target and fills it with a deep copy of source, so savedTeams and teams stay the same objects.
    replaceContents = (target, source) => {
      for (const key of Object.keys(target)) delete target[key];
      Object.assign(target, JSON.parse(JSON.stringify(source || {})));
    };
  if (accountTeams && (signedIn || !localAt)) {
    const mergedSaved = {
      ...savedTeams,
    };
    for (const [formatId, accountList] of Object.entries(accountTeams.saved || {}))
      mergedSaved[formatId] = [
        ...accountList,
        ...(savedTeams[formatId] || []).filter((localTeam) => !accountList.some((accountTeam) => accountTeam.id === localTeam.id)),
      ];
    (replaceContents(savedTeams, mergedSaved),
      replaceContents(teams, {
        ...teams,
        ...accountTeams.teams,
      }));
  } else if (accountTeams && accountTeams.at > localAt)
    (replaceContents(savedTeams, accountTeams.saved), replaceContents(teams, accountTeams.teams));
  else if (accountTeams && accountTeams.at === localAt) return;
  ((mergingTeams = true), store.set('teams', teams), store.set('saved', savedTeams), (mergingTeams = false), syncTeams(), renderBuilder());
}
// savedTeamsOfFormat: the saved teams of the chosen format (an empty list is made). teamSnapshot: a team's copy for saving, its
// moves filled in. isSameTeam: a team equals a saved team (members in order, moves, gimmick and items).
const savedTeamsOfFormat = () => (savedTeams[format] ||= []),
  teamSnapshot = (team) => ({
    mons: team.mons.slice(),
    moves: Object.fromEntries(team.mons.map((species) => [species, teamMovesOf(team, species)])),
    gimmick: team.gimmick
      ? {
          ...team.gimmick,
        }
      : null,
    items: Object.fromEntries(team.mons.filter((species) => team.items?.[species]).map((species) => [species, team.items[species]])),
  }),
  isSameTeam = (team, savedTeam) =>
    JSON.stringify(teamSnapshot(team)) ===
    JSON.stringify(
      teamSnapshot({
        moves: {},
        ...savedTeam,
      }),
    );
// namingTeam: the "Team name" box of Save as new is open. confirmDeleteTeamId: the saved team whose × asks "Delete?" (for 3 s).
let namingTeam = false,
  confirmDeleteTeamId = null;
/**
 * Saves the chosen format's team: over the loaded saved team, or (asNew, or none loaded) as a new saved team named teamName,
 * cut to 24 characters ("Team N" if empty; " (2)" is added while the name is taken). A team that is already saved is not saved
 * again: that saved team becomes the loaded one.
 */
function saveTeam(asNew, teamName) {
  const team = currentTeam(),
    savedList = savedTeamsOfFormat(),
    loadedTeam = !asNew && savedList.find((savedTeam) => savedTeam.id === loadedTeamIds[format]);
  if (loadedTeam) (Object.assign(loadedTeam, teamSnapshot(team)), toast(`Saved "${loadedTeam.name}"`));
  else {
    const sameTeam = savedList.find((savedTeam) => isSameTeam(team, savedTeam));
    if (sameTeam) ((loadedTeamIds[format] = sameTeam.id), toast(`This team is already saved as "${sameTeam.name}"`));
    else {
      let newName = (teamName || '').trim().slice(0, 24) || `Team ${savedList.length + 1}`;
      for (; savedList.some((savedTeam) => savedTeam.name === newName);) newName = `${newName} (2)`;
      const newTeam = {
        id: Math.random().toString(36).slice(2, 10),
        name: newName,
        ...teamSnapshot(team),
      };
      (savedList.push(newTeam), (loadedTeamIds[format] = newTeam.id), toast(`Saved "${newName}"`));
    }
  }
  ((namingTeam = false), store.set('saved', savedTeams), store.set('loaded', loadedTeamIds), renderBuilder());
}
/** Puts a copy of a saved team in the builder as the chosen format's team, and marks it loaded. */
function loadSavedTeam(savedTeam) {
  ((teams[format] = {
    mons: savedTeam.mons.slice(),
    moves: JSON.parse(JSON.stringify(savedTeam.moves || {})),
    gimmick: savedTeam.gimmick
      ? {
          ...savedTeam.gimmick,
        }
      : null,
    items: {
      ...(savedTeam.items || {}),
    },
  }),
    (loadedTeamIds[format] = savedTeam.id),
    (editingMon = null),
    store.set('loaded', loadedTeamIds),
    renderBuilder());
}
/**
 * Draws the chosen format's saved teams (load, Battle, and × that asks "Delete?" for 3 s), then the save buttons (#saveBox): the
 * Team name box while naming; "Saved as" and Save as new when the loaded team is unchanged; else Save changes (or Save team) and
 * Save as new. Saving needs a full team with no problem.
 */
function renderSavedTeams() {
  const savedList = savedTeamsOfFormat(),
    team = currentTeam(),
    loadedTeam = savedList.find((savedTeam) => savedTeam.id === loadedTeamIds[format]);
  byId('saved').replaceChildren(
    ...savedList.map((savedTeam) => {
      const row = el('div', 'saved' + (savedTeam.id === loadedTeamIds[format] ? ' on' : '')),
        openButton = el('button', 'open'),
        sprites = el('span', 'sprites');
      for (const species of savedTeam.mons) INFO[species] && sprites.append(monImage(species));
      (openButton.append(el('b', '', savedTeam.name), sprites),
        (openButton.title = 'Load this team'),
        (openButton.onclick = () => loadSavedTeam(savedTeam)));
      const battleButton = el('button', 'play', 'Battle');
      ((battleButton.title = 'Load it and find a battle'),
        (battleButton.onclick = () => {
          (loadSavedTeam(savedTeam), findBattle());
        }));
      const isConfirming = confirmDeleteTeamId === savedTeam.id,
        deleteButton = el('button', 'del' + (isConfirming ? ' sure' : ''), isConfirming ? 'Delete?' : '×');
      return (
        deleteButton.setAttribute('aria-label', isConfirming ? `Really delete ${savedTeam.name}` : `Delete ${savedTeam.name}`),
        (deleteButton.onclick = () => {
          if (!isConfirming) {
            ((confirmDeleteTeamId = savedTeam.id),
              renderSavedTeams(),
              setTimeout(() => {
                confirmDeleteTeamId === savedTeam.id && ((confirmDeleteTeamId = null), renderSavedTeams());
              }, 3e3));
            return;
          }
          (savedList.splice(savedList.indexOf(savedTeam), 1),
            loadedTeamIds[format] === savedTeam.id && delete loadedTeamIds[format],
            (confirmDeleteTeamId = null),
            store.set('saved', savedTeams),
            store.set('loaded', loadedTeamIds),
            toast(`Deleted "${savedTeam.name}"`),
            renderBuilder());
        }),
        row.append(openButton, battleButton, deleteButton),
        row
      );
    }),
    ...(savedList.length ? [] : [el('span', 'muted', 'No saved teams yet. Build one below and save it.')]),
  );
  const saveBox = byId('saveBox'),
    canSave = team.mons.length === FORMATS[format] && !teamProblem(team);
  if (namingTeam) {
    const nameInput = el('input');
    ((nameInput.placeholder = 'Team name'),
      (nameInput.maxLength = 24),
      (nameInput.value = `Team ${savedList.length + 1}`),
      nameInput.setAttribute('aria-label', 'Team name'));
    const saveNameButton = el('button', 'small primary', 'Save'),
      cancelNameButton = el('button', 'small ghost', 'Cancel');
    ((saveNameButton.onclick = () => saveTeam(true, nameInput.value)),
      (cancelNameButton.onclick = () => {
        ((namingTeam = false), renderSavedTeams());
      }),
      (nameInput.onkeydown = (event) => {
        (event.key === 'Enter' && saveTeam(true, nameInput.value), event.key === 'Escape' && ((namingTeam = false), renderSavedTeams()));
      }),
      saveBox.replaceChildren(nameInput, saveNameButton, cancelNameButton),
      setTimeout(() => nameInput.select(), 0));
    return;
  }
  const isChanged = loadedTeam && !isSameTeam(team, loadedTeam);
  if (loadedTeam && !isChanged) {
    const asNewButton = el('button', 'small ghost', 'Save as new');
    ((asNewButton.hidden = !canSave),
      (asNewButton.onclick = () => {
        ((namingTeam = true), renderSavedTeams());
      }),
      saveBox.replaceChildren(asNewButton, el('span', 'saved-ok', `\u2713 Saved as "${loadedTeam.name}"`)));
    return;
  }
  const saveButton = el('button', 'small', loadedTeam ? `Save changes to "${loadedTeam.name}"` : 'Save team');
  ((saveButton.disabled = !canSave),
    (saveButton.onclick = () => (loadedTeam ? saveTeam(false) : ((namingTeam = true), renderSavedTeams()))));
  const saveAsNewButton = el('button', 'small ghost', 'Save as new');
  ((saveAsNewButton.hidden = !loadedTeam || !canSave),
    (saveAsNewButton.onclick = () => {
      ((namingTeam = true), renderSavedTeams());
    }),
    saveBox.replaceChildren(saveAsNewButton, saveButton));
}
// ---------------------------------------------------------------- team codes, and the team tools
// Bytes as base64url text and back; pipeBytes runs bytes through a CompressionStream or DecompressionStream.
const base64UrlEncode = (bytes) =>
    btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, ''),
  base64UrlDecode = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0)),
  pipeBytes = async (bytes, streamClass, algorithm) =>
    new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new streamClass(algorithm))).arrayBuffer());
/**
 * A team as a code to copy: the JSON { f: format, m: species, v: moves per member, g: [gimmick member, form or 0] or null, i: items
 * by slot (only when there are any) }, deflated as "PBR1.<base64url>" when the browser can compress, else "PBR0.<base64url>".
 * @returns {Promise<string>}
 */
async function encodeTeamCode(team, teamFormat) {
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      f: teamFormat,
      m: team.mons,
      v: team.mons.map((species) => teamMovesOf(team, species)),
      g: team.gimmick ? [team.gimmick.mon, team.gimmick.form || 0] : null,
      ...(teamItems(team)
        ? {
            i: teamItems(team),
          }
        : {}),
    }),
  );
  if (typeof CompressionStream == 'function')
    try {
      return 'PBR1.' + base64UrlEncode(await pipeBytes(bytes, CompressionStream, 'deflate-raw'));
    } catch {}
  return 'PBR0.' + base64UrlEncode(bytes);
}
/** Reads a PBR0 or PBR1 team code (spaces ignored) back into the JSON encodeTeamCode packed, or null if it is not one. */
async function decodeTeamCode(code) {
  const compactCode = (code || '').trim().replace(/\s+/g, ''),
    match = compactCode.match(/^PBR([01])\.([A-Za-z0-9_-]+)$/);
  if (!match) return null;
  try {
    let bytes = base64UrlDecode(match[2]);
    match[1] === '1' && (bytes = await pipeBytes(bytes, DecompressionStream, 'deflate-raw'));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    return Array.isArray(data?.m) ? data : null;
  } catch {
    return null;
  }
}
/**
 * Sets a format's team from species keys: repeats and keys that are not roster fighters or legends are dropped, and the rest cut
 * to the format's size. Each member gets the legal moves of movesOf(species), saved as its last-picked moves too. The gimmick is
 * kept if its member made it in and can use one; items are kept if they are held items.
 * @param {string} targetFormat
 * @param {string[]} speciesKeys
 * @param {(species: string) => string[]|undefined} movesOf
 * @param {Array|null} gimmickChoice  [index in speciesKeys, form: 'alt', 'gmax' or 0]
 * @param {(species: string) => string|undefined} itemOf
 * @returns {{kept: number, dropped: number}} how many fighters made it in, and how many did not
 */
function importTeam(targetFormat, speciesKeys, movesOf, gimmickChoice, itemOf = () => null) {
  const teamSize = FORMATS[targetFormat],
    mons = [...new Set(speciesKeys)]
      .filter((species) => INFO[species] && (ROSTER.includes(species) || LEGENDS.includes(species)))
      .slice(0, teamSize),
    moves = Object.fromEntries(mons.map((species) => [species, legalMoves(species, movesOf(species) || [])])),
    gimmick =
      gimmickChoice && mons.includes(speciesKeys[gimmickChoice[0]])
        ? {
            kind: 'mega',
            mon: mons.indexOf(speciesKeys[gimmickChoice[0]]),
            ...(gimmickChoice[1] === 'alt' || gimmickChoice[1] === 'gmax'
              ? {
                  form: gimmickChoice[1],
                }
              : {}),
          }
        : null;
  teams[targetFormat] = {
    mons: mons,
    moves: moves,
    gimmick: gimmick && canMega(mons[gimmick.mon]) ? gimmick : null,
    items: Object.fromEntries(mons.map((species) => [species, itemOf(species)]).filter(([, item]) => HELD[item])),
  };
  for (const species of mons) saveMovesOf(species, moves[species]);
  return {
    kept: mons.length,
    dropped: speciesKeys.length - mons.length,
  };
}
/**
 * The team tools (#teamTools; empty with random teams): Copy team code (to the clipboard, else shown in a prompt), Paste a team
 * code (from the clipboard, else asked for) into the chosen format, and a select that starts a bigger format's team from this
 * one, with its moves, gimmick and items. Both ask before they replace a team that has fighters.
 */
function renderTeamTools() {
  const box = byId('teamTools');
  if (!box) return;
  const team = currentTeam(),
    controls = [];
  if (randomTeams) {
    box.replaceChildren();
    return;
  }
  const copyButton = el('button', 'small ghost', 'Copy team code');
  ((copyButton.type = 'button'),
    (copyButton.disabled = !team.mons.length),
    (copyButton.title = 'A short code for this team: paste it here, on another device or for a friend'),
    (copyButton.onclick = async () => {
      const code = await encodeTeamCode(team, format);
      try {
        (await navigator.clipboard.writeText(code), toast('Team code copied. Paste it with "Paste a team code".'));
      } catch {
        prompt('Your team code (copy it):', code);
      }
    }));
  const pasteButton = el('button', 'small ghost', 'Paste a team code');
  ((pasteButton.type = 'button'),
    (pasteButton.title = 'Load a team from a code into this format'),
    (pasteButton.onclick = async () => {
      let code = '';
      try {
        code = await navigator.clipboard.readText();
      } catch {}
      if ((/^\s*PBR[01]\./.test(code) || (code = prompt('Paste a team code (it starts with PBR):', '') || ''), !code.trim())) return;
      const decoded = await decodeTeamCode(code);
      if (!decoded) {
        toast('That is not a team code.');
        return;
      }
      if (team.mons.length && !confirm(`Replace your ${formatName(format)} team with the pasted one?`)) return;
      const result = importTeam(
        format,
        decoded.m,
        (species) => decoded.v?.[decoded.m.indexOf(species)],
        decoded.g,
        (species) => decoded.i?.[decoded.m.indexOf(species)],
      );
      ((editingMon = null),
        delete loadedTeamIds[format],
        store.set('loaded', loadedTeamIds),
        renderBuilder(),
        toast(
          result.dropped
            ? `Team pasted: ${result.kept} fighters (${result.dropped} did not fit ${formatName(format)}).`
            : `Team pasted into ${formatName(format)}.`,
        ));
    }),
    controls.push(copyButton, pasteButton));
  const biggerFormats = Object.keys(FORMATS).filter(
    (formatId) => formatId !== format && FORMATS[formatId] > FORMATS[format] && FORMATS[formatId] > team.mons.length,
  );
  if (team.mons.length && biggerFormats.length) {
    const select = el('select', 'small');
    (select.setAttribute('aria-label', 'Start a bigger team from this one'),
      select.append(
        new Option('Use in a bigger format…', ''),
        ...biggerFormats.map((formatId) => new Option(`Start a ${formatName(formatId)} team from this`, formatId)),
      ),
      (select.onchange = () => {
        const targetFormat = select.value;
        if (!targetFormat) return;
        const existingCount = teams[targetFormat]?.mons?.length;
        if (
          existingCount &&
          !confirm(`Replace your ${formatName(targetFormat)} team (${existingCount} fighters) with these ${team.mons.length}?`)
        ) {
          select.value = '';
          return;
        }
        (importTeam(
          targetFormat,
          team.mons,
          (species) => teamMovesOf(team, species),
          team.gimmick ? [team.gimmick.mon, team.gimmick.form || 0] : null,
          (species) => team.items?.[species],
        ),
          (format = targetFormat),
          (editingMon = null),
          (namingTeam = false),
          delete loadedTeamIds[targetFormat],
          store.set('loaded', loadedTeamIds),
          renderBuilder(),
          toast(
            `${formatName(targetFormat)}: your ${team.mons.length} are in, with their moves. Pick ${FORMATS[targetFormat] - team.mons.length} more.`,
          ));
      }),
      controls.push(select));
  }
  box.replaceChildren(...controls);
}
/** "While you were away" (from the welcome): a battle that ended without you, the rating change and the new rank; updates me.ladder. */
function showAwayResult(result) {
  const box = byId('awayBox'),
    okButton = el('button', 'small ghost', 'OK');
  (box.replaceChildren(
    el('b', '', `While you were away: ${result.won ? 'Victory' : 'Defeat'} against ${result.opp} (${formatName(result.format)})`),
    el('span', result.delta >= 0 ? 'delta up' : 'delta down', `${result.delta >= 0 ? '+' : ''}${result.delta}`),
    el('span', 'muted', `now ${rankText(result, result.format)}`),
    el('span', 'grow'),
    okButton,
  ),
    (okButton.onclick = () => (box.hidden = true)),
    (box.hidden = false),
    (me.ladder[result.format] = ladderFields(result)));
}
/**
 * Why a team cannot battle yet in a format: too few fighters, a fighter short of moves, a Monotype team with no shared type, or
 * more than one legendary or mythical of 600+.
 * @returns {string|null} the reason, or null when it can battle
 */
function teamProblem(team, teamFormat = format) {
  const teamSize = FORMATS[teamFormat];
  if (team.mons.length < teamSize)
    return `Pick ${teamSize - team.mons.length} more ${teamSize - team.mons.length === 1 ? 'fighter' : 'fighters'}`;
  const shortOfMoves = team.mons.find((species) => teamMovesOf(team, species).length < movesWanted(species));
  if (shortOfMoves)
    return `${displayName(shortOfMoves)} needs ${movesWanted(shortOfMoves)} moves (${teamMovesOf(team, shortOfMoves).length} picked)`;
  if (teamFormat === 'mono' && !sharedTypes(team.mons).length) return 'Monotype: all six must share a type';
  {
    const extras = extraGimmicks(team.mons);
    if (extras) return `Only one legendary or mythical of 600+ per team: ${extras.map(displayName).join(' and ')}`;
  }
  return null;
}
// ---------------------------------------------------------------- usage tiers
// From /api/usage: format -> species -> usage tier (OU, UU, RU, NU), for the formats with enough battles; the builder is redrawn
// when it arrives. usageTagOf: a species' tier in the chosen format, or null for NU and unknown ones.
let usageTiers = null;
fetch('/api/usage')
  .then((response) => response.json())
  .then((usage) => {
    ((usageTiers = Object.fromEntries(
      Object.entries(usage.formats)
        .filter(([, formatUsage]) => formatUsage.enough)
        .map(([formatId, formatUsage]) => [formatId, Object.fromEntries(formatUsage.list.map((entry) => [entry.key, entry.tier]))]),
    )),
      document.body.dataset.screen === 'builder' && renderBuilder());
  })
  .catch(() => {});
const usageTagOf = (species) => {
  const tier = usageTiers?.[format]?.[species];
  return tier && tier !== 'NU' ? tier : null;
};
// The usage stats page (of the chosen format) and the tier list.
((byId('usageBtn').onclick = () => {
  location.href = `/usage?format=${format}`;
}),
  (byId('tierBtn').onclick = () => {
    location.href = '/tierlist';
  }));
// ---------------------------------------------------------------- team order: move, remove, drag
// The team as renderBuilder last drew it: a member that was not in it gets the .arrive animation.
let lastTeamMons = null;
/** Moves a team member to another place; the gimmick stays with its member. Redraws the builder. */
function moveTeamMember(team, fromIndex, toIndex) {
  if (fromIndex === toIndex || !team.mons[fromIndex]) return;
  const gimmickMon = team.gimmick ? team.mons[team.gimmick.mon] : null,
    [member] = team.mons.splice(fromIndex, 1);
  (team.mons.splice(Math.min(toIndex, team.mons.length), 0, member),
    team.gimmick &&
      (team.gimmick = {
        ...team.gimmick,
        mon: team.mons.indexOf(gimmickMon),
      }),
    renderBuilder());
}
/** Takes a member off the team: its gimmick goes, or the gimmick's index follows its member. Closes the editor if it was open on it. */
function removeTeamMember(team, index) {
  const species = team.mons[index];
  species &&
    (team.mons.splice(index, 1),
    team.gimmick &&
      (team.gimmick =
        team.gimmick.mon === index
          ? null
          : {
              ...team.gimmick,
              mon: team.gimmick.mon - (team.gimmick.mon > index),
            }),
    editingMon === species && (editingMon = null),
    renderBuilder());
}
/**
 * The × that takes a member off the team. Made as another tag than a button (a span in the mini bar), it acts as one for the
 * keyboard (Enter, Space). Pressing it never starts a drag.
 */
function removeButton(team, index, tag = 'button') {
  const button = el(tag, 'rmx', '×'),
    monName = displayName(team.mons[index]);
  return (
    (button.title = `Remove ${monName}`),
    button.setAttribute('aria-label', `Remove ${monName} from the team`),
    tag !== 'button' &&
      (button.setAttribute('role', 'button'),
      (button.tabIndex = 0),
      (button.onkeydown = (event) => {
        (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), event.stopPropagation(), removeTeamMember(team, index));
      })),
    (button.onpointerdown = (event) => event.stopPropagation()),
    (button.onclick = (event) => {
      (event.preventDefault(), event.stopPropagation(), removeTeamMember(team, index));
    }),
    button
  );
}
/**
 * Lets the [data-k] items of a list be reordered by dragging: with a mouse once it moves 8 px, on touch after a 280 ms hold (a
 * touch that moves first is a scroll). While dragging, the other items slide to show where it will land (the slot whose centre is
 * nearest the pointer). On release onMove(from, to) is called, and the item glides into its new place. Clicks right after a drag
 * are swallowed.
 * @param {HTMLElement} list
 * @param {(fromIndex: number, toIndex: number) => void} onMove  moves the member (and redraws the list)
 */
function sortable(list, onMove) {
  let drag = null,
    ignoreClicksUntil = 0;
  const centerOf = (rect) => [rect.left + rect.width / 2, rect.top + rect.height / 2],
    startDrag = () => {
      ((drag.on = true),
        drag.item.classList.add('dragging'),
        list.classList.add('sorting'),
        navigator.vibrate?.(15),
        (drag.items = [...list.querySelectorAll('[data-k]')]),
        (drag.slots = drag.items.map((item) => item.getBoundingClientRect())),
        (drag.from = drag.to = drag.items.indexOf(drag.item)));
      for (const item of drag.items) item !== drag.item && item.classList.add('shifting');
    },
    // Each other item slides to the slot it will have once the dragged item moves to toIndex.
    previewDrop = (toIndex) => {
      ((drag.to = toIndex),
        drag.items.forEach((item, i) => {
          if (item === drag.item) return;
          const newIndex = i - (i > drag.from) + (i - (i > drag.from) >= toIndex),
            [fromX, fromY] = centerOf(drag.slots[i]),
            [toX, toY] = centerOf(drag.slots[newIndex]);
          item.style.translate = newIndex === i ? '' : `${toX - fromX}px ${toY - fromY}px`;
        }));
    },
    clearDragStyles = (dragState) => {
      for (const item of dragState.items || []) ((item.style.translate = ''), item.classList.remove('shifting', 'dragging'));
      list.classList.remove('sorting');
    },
    // Ends a press or a drag; with commit (a release) a real move calls onMove. Clicks in the next 120 ms are ignored.
    endDrag = (commit) => {
      if (!drag) return;
      clearTimeout(drag.hold);
      const endedDrag = drag;
      if (((drag = null), !endedDrag.on)) return;
      ignoreClicksUntil = performance.now() + 120;
      const key = endedDrag.item.dataset.k,
        rect = endedDrag.item.getBoundingClientRect();
      if ((clearDragStyles(endedDrag), !commit || endedDrag.to === endedDrag.from)) {
        animateArrival(key, rect);
        return;
      }
      (onMove(endedDrag.from, endedDrag.to), animateArrival(key, rect));
    },
    // The item with this data-k (drawn anew by onMove) glides from where it was dropped into its place, in 220 ms.
    animateArrival = (key, fromRect) => {
      const item = list.querySelector(`[data-k="${key}"]`);
      if (!item) return;
      const rect = item.getBoundingClientRect();
      (item.classList.remove('arrive'),
        item.animate(
          [
            {
              translate: `${fromRect.left - rect.left}px ${fromRect.top - rect.top}px`,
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
  (list.addEventListener(
    'click',
    (event) => {
      performance.now() < ignoreClicksUntil && (event.stopPropagation(), event.preventDefault());
    },
    true,
  ),
    list.addEventListener('pointerdown', (event) => {
      if ((drag?.on && endDrag(true), event.button > 0 || drag)) return;
      const item = event.target.closest('[data-k]');
      !item ||
        !list.contains(item) ||
        ((drag = {
          item: item,
          x: event.clientX,
          y: event.clientY,
          on: false,
          touch: event.pointerType !== 'mouse',
        }),
        drag.touch && (drag.hold = setTimeout(() => drag && !drag.on && startDrag(), 280)));
    }),
    addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(dx, dy) < 8) return;
        if (drag.touch) {
          drag = null;
          return;
        }
        startDrag();
      }
      drag.item.style.translate = `${dx}px ${dy}px`;
      let nearest = drag.to,
        nearestDistance = 1 / 0;
      (drag.slots.forEach((slotRect, i) => {
        const [x, y] = centerOf(slotRect),
          distance = (x - event.clientX) ** 2 + (y - event.clientY) ** 2;
        distance < nearestDistance && ((nearestDistance = distance), (nearest = i));
      }),
        nearest !== drag.to && previewDrop(nearest));
    }),
    addEventListener('pointerup', () => endDrag(true)),
    addEventListener('pointercancel', () => endDrag(false)),
    addEventListener('blur', () => endDrag(false)),
    list.addEventListener('dragstart', (event) => event.preventDefault()),
    list.addEventListener(
      'touchmove',
      (event) => {
        drag?.on && event.preventDefault();
      },
      {
        passive: false,
      },
    ),
    list.addEventListener('contextmenu', (event) => {
      drag && event.preventDefault();
    }));
}
// ---------------------------------------------------------------- the gimmick slot and held items
// The gimmick picker's title (out of date: G-Max is in the game). gimmickTakerText: why a 600+ legendary or mythical takes the
// team's gimmick slot, with its base stat total.
const GIMMICK_NOTE = 'One per battle. Z-Moves and Gigantamax are coming later',
  gimmickTakerText = (species) =>
    `${displayName(species)} is so strong (base stats ${Object.values(INFO[species].stats).reduce((total, stat) => total + stat, 0)}) that it takes your team's gimmick slot (one per team): ` +
    (INFO[species].mega
      ? `only ${displayName(species)} itself may Mega Evolve, and only when no other legendary or mythical of 600+ is on the team.`
      : 'no Mega Evolution or Battle Bond on a team that brings it.') +
    ' Legendary and mythical Pokémon with base stats of 600 or more take it; everything else is a regular pick.';
/**
 * Drops the held items a team may not keep: items of non-members, unknown items, items on a member that may hold none (the
 * gimmick's member, or one with its own item) or that do nothing on it, a second copy of an item, and those over the limit
 * (heldLimit: 2 for teams of 6+, else 1).
 */
function cleanTeamItems(team, teamSize = FORMATS[format]) {
  team.items ||= {};
  const limit = heldLimit(teamSize);
  let heldCount = 0;
  for (const species of Object.keys(team.items)) {
    const slot = team.mons.indexOf(species);
    (slot < 0 ||
      !HELD[team.items[species]] ||
      cantHold(species, slot, team.gimmick?.mon ?? null, INFO) ||
      cantUse(species, team.items[species], INFO)) &&
      delete team.items[species];
  }
  const seenItems = new Set();
  for (const species of team.mons)
    team.items[species] && (seenItems.has(team.items[species]) || ++heldCount > limit)
      ? delete team.items[species]
      : team.items[species] && seenItems.add(team.items[species]);
}
/** A held item's icon (img.helditem) with its name and text as its title; an unknown key still gets an icon and a note. */
const heldItemIcon = (itemKey) => {
  const item = HELD[itemKey] || {
      name: String(itemKey || 'Item'),
      text: 'A held item (reload the page for its details).',
    },
    icon = new Image();
  return (
    (icon.src = itemIconURL(itemKey)),
    (icon.alt = item.name),
    (icon.title = `${item.name}: ${item.text}`),
    (icon.className = 'helditem'),
    icon
  );
};
/**
 * The editor's held item grid for one team member: the count against the team's limit, a button per item (HELD_KEYS order) and
 * a note (the item's text on hover or focus). A button is off when the member may hold none (the gimmick's member, or one with
 * its own item), the item does nothing on it, another member holds that item, or the team's limit is reached. Tapping gives the
 * item, or takes it back.
 */
function heldItemPicker(team, species) {
  const picker = el('div', 'heldpick'),
    limit = heldLimit(FORMATS[format]),
    slot = team.mons.indexOf(species),
    holdProblem = cantHold(species, slot, team.gimmick?.mon ?? null, INFO),
    otherHolders = team.mons.filter((member) => member !== species && team.items[member]),
    isFull = otherHolders.length >= limit,
    heldKey = team.items[species] || null;
  picker.append(
    el('b', '', 'Held item'),
    el('span', 'muted small', ` ${team.mons.filter((member) => team.items[member]).length} / ${limit} on this team \xB7 not the gimmick`),
  );
  const note = el(
      'p',
      'small heldnote' + (holdProblem ? ' muted' : ''),
      holdProblem ||
        (heldKey
          ? `${HELD[heldKey].name}: ${HELD[heldKey].text}`
          : isFull
            ? `Your team already has ${limit === 1 ? 'its item' : `its ${limit} items`} (${otherHolders.map((member) => `${displayName(member)}: ${HELD[team.items[member]].name}`).join(', ')}). Take one off to give ${displayName(species)} one.`
            : `Tap an item to give it to ${displayName(species)}.`),
    ),
    itemGrid = el('div', 'heldgrid');
  for (const itemKey of HELD_KEYS) {
    const isHeld = heldKey === itemKey,
      button = el('button', 'heldbtn' + (isHeld ? ' on' : '')),
      holder = !isHeld && team.mons.find((member) => member !== species && team.items[member] === itemKey),
      useProblem =
        cantUse(species, itemKey, INFO) ||
        (holder ? `${displayName(holder)} already holds the ${HELD[itemKey].name}: one of each item a team.` : null);
    ((button.type = 'button'),
      button.setAttribute('aria-pressed', String(isHeld)),
      (button.title = useProblem || `${HELD[itemKey].name}: ${HELD[itemKey].text}`),
      (button.disabled = !!holdProblem || !!useProblem || (isFull && !isHeld)));
    const icon = new Image();
    ((icon.src = itemIconURL(itemKey)),
      (icon.alt = ''),
      button.append(icon, el('span', '', HELD[itemKey].name)),
      (button.onmouseenter = button.onfocus =
        () => {
          holdProblem || (note.textContent = useProblem || `${HELD[itemKey].name}: ${HELD[itemKey].text}`);
        }),
      (button.onclick = () => {
        (isHeld ? delete team.items[species] : (team.items[species] = itemKey), store.set('teams', teams), renderBuilder());
      }),
      itemGrid.append(button));
  }
  return (picker.append(itemGrid, note), picker);
}
// ---------------------------------------------------------------- the team builder
/**
 * Draws the team builder for the chosen format. First tidies the team and stores it: unknown species out, cut to the format's
 * size, a gimmick its member may not use dropped (a 600+ legend may block it), items cleaned, editor and peek closed when they no
 * longer fit. Then the format, team kind and mode tabs, the rank, the format note, the team slots, the editor, the saved teams,
 * the team tools, the gimmick picker and the status line, then the roster, the new fighters strip, the back bar and the mini bar.
 */
function renderBuilder() {
  const teamSize = FORMATS[format],
    team = currentTeam();
  (queueMicrotask(renderChamp),
    (team.mons = team.mons.filter((species) => INFO[species]).slice(0, teamSize)),
    team.gimmick && !canMega(team.mons[team.gimmick.mon]) && (team.gimmick = null));
  const gimmickLegend = gimmickTaker(team.mons);
  (gimmickLegend && !(team.gimmick && megaAllowed(team.mons, team.gimmick.mon)) && (team.gimmick = null),
    cleanTeamItems(team, teamSize),
    team.mons.includes(editingMon) || (editingMon = null),
    (editingMon || peekFormat !== format || !INFO[peekMon] || team.mons.includes(peekMon)) && (peekMon = null),
    store.set('teams', teams),
    store.set('format', format),
    byId('formats').replaceChildren(
      ...Object.keys(FORMATS).map((formatId) => {
        const tab = el('button', '', formatName(formatId));
        return (
          tab.setAttribute('role', 'tab'),
          tab.setAttribute('aria-selected', String(formatId === format)),
          (tab.dataset.f = formatId),
          (tab.onclick = () => {
            ((format = formatId), (editingMon = null), (namingTeam = false), renderBuilder());
          }),
          tab
        );
      }),
    ),
    renderFormatCounts(),
    byId('teamKind').replaceChildren(
      ...[false, true].map((isRandom) => {
        const tab = el('button', '', isRandom ? 'Random' : 'My team');
        return (
          tab.setAttribute('role', 'tab'),
          tab.setAttribute('aria-selected', String(isRandom === randomTeams)),
          (tab.title = isRandom ? 'Random battle: both sides get a random team, on a ladder of its own' : 'Battle with the team you build'),
          (tab.onclick = () => {
            ((randomTeams = isRandom), store.set('random', randomTeams), renderBuilder());
          }),
          tab
        );
      }),
    ),
    byId('modes').replaceChildren(
      ...['ranked', 'casual'].map((modeId) => {
        const tab = el('button', '', MODE_NAMES[modeId]);
        return (
          tab.setAttribute('role', 'tab'),
          tab.setAttribute('aria-selected', String(modeId === mode)),
          (tab.title = modeId === 'ranked' ? 'Your rating is on the line' : 'Test teams: nothing counts toward your rating'),
          (tab.onclick = () => {
            ((mode = modeId), store.set('mode', mode), renderBuilder());
          }),
          tab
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
    (byId('teamCount').textContent = `${team.mons.length} / ${teamSize}`),
    (byId('team').style.gridTemplateColumns = `repeat(${Math.min(teamSize, innerWidth <= 700 ? 3 : 6)}, minmax(0, 1fr))`));
  // The team slots: a member (sprite, name, Lead, held item, its moves or how many are missing; tap to edit its moves, × to
  // remove, drag to reorder) or an empty slot that takes you to the search box.
  const previousMons = lastTeamMons;
  ((lastTeamMons = team.mons.slice()),
    byId('team').replaceChildren(
      ...Array.from(
        {
          length: teamSize,
        },
        (_, slot) => {
          const slotItem = el('li'),
            species = team.mons[slot],
            cardButton = el('button');
          if (
            ((slotItem.dataset.i = slot),
            species && (slotItem.dataset.k = species),
            species && previousMons && !previousMons.includes(species) && slotItem.classList.add('arrive'),
            species)
          ) {
            const moves = teamMovesOf(team, species),
              lacksMoves = moves.length < movesWanted(species);
            ((slotItem.className = 'filled' + (editingMon === species ? ' editing' : '') + (lacksMoves ? ' incomplete' : '')),
              cardButton.setAttribute('aria-label', `${displayName(species)}: edit moves`),
              cardButton.append(
                teamSprite(species, editingMon === species, isShinyOn(species), skinOn(species)),
                el('div', 'nm', displayName(species)),
              ),
              markMastery(cardButton, species),
              slot === 0 && cardButton.append(el('div', 'lead', 'Lead')),
              team.items[species] && cardButton.append(heldItemIcon(team.items[species])));
            const moveList = el('div', 'mlist');
            for (const moveId of moves) moveList.append(noTranslateEl('span', '', moveName(moveId)));
            (lacksMoves &&
              moveList.append(
                el(
                  'span',
                  'missing',
                  `${movesWanted(species) - moves.length} more move${movesWanted(species) - moves.length > 1 ? 's' : ''}`,
                ),
              ),
              cardButton.append(moveList),
              (cardButton.onclick = () => {
                ((editingMon = editingMon === species ? null : species), renderBuilder());
              }));
          } else
            (cardButton.append(el('span', 'add', '+'), el('span', 'empty', slot === 0 ? 'Add your lead' : 'Add fighter')),
              (cardButton.onclick = () => {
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
          return (
            slotItem.append(cardButton),
            species && (slotItem.append(removeButton(team, slot)), (slotItem.title = 'Drag to change the order')),
            slotItem
          );
        },
      ),
    ),
    renderEditor(team),
    renderSavedTeams(),
    renderTeamTools());
  // The gimmick picker: an option per Mega, alt Mega and G-Max a member may use (values 'index', 'index:alt', 'index:gmax').
  // A 600+ legend that keeps the others out disables it. Giving the gimmick to a member that holds an item takes the item off.
  const canUseGimmick = (species, slot) => canMega(species) && megaAllowed(team.mons, slot),
    hasGimmickPick = gimmickLegend && team.mons.some(canUseGimmick),
    options = [new Option(gimmickLegend && !hasGimmickPick ? `${displayName(gimmickLegend)} is this team's gimmick` : 'None', '')];
  ((byId('gimmick').disabled = !!gimmickLegend && !hasGimmickPick),
    (byId('gimmick').title = gimmickLegend ? gimmickTakerText(gimmickLegend) : GIMMICK_NOTE));
  {
    const note = byId('gimmickNote');
    note && ((note.hidden = !gimmickLegend), (note.textContent = gimmickLegend ? gimmickTakerText(gimmickLegend) : ''));
  }
  (team.mons.forEach((species, slot) => {
    canUseGimmick(species, slot) &&
      (INFO[species].mega && options.push(new Option(`${megaEvolutionName(species)}: ${displayName(species)}`, String(slot))),
      INFO[species].altMega &&
        options.push(new Option(`${gimmickName(species, true, 'Mega Evolution')}: ${displayName(species)}`, `${slot}:alt`)),
      INFO[species].gmax && options.push(new Option(`G-Max: ${displayName(species)}`, `${slot}:gmax`)));
  }),
    byId('gimmick').replaceChildren(...options),
    (byId('gimmick').value = team.gimmick
      ? `${team.gimmick.mon}${((form) => (form ? ':' + form : ''))(gimmickFormOf(team.mons[team.gimmick.mon], team.gimmick.form))}`
      : ''),
    (byId('gimmick').onchange = () => {
      const value = byId('gimmick').value,
        [slotText, form] = value.split(':');
      team.gimmick =
        value === ''
          ? null
          : {
              kind: 'mega',
              mon: +slotText,
              ...(form
                ? {
                    form: form,
                  }
                : {}),
            };
      const species = team.gimmick && team.mons[team.gimmick.mon];
      if (species && team.items?.[species]) {
        (toast(
          `${displayName(species)} ${gimmickFormOf(species, team.gimmick.form) === 'gmax' ? 'Gigantamaxes' : 'Mega Evolves'}, so it gives up its ${HELD[team.items[species]].name}.`,
        ),
          delete team.items[species],
          store.set('teams', teams),
          renderBuilder());
        return;
      }
      (store.set('teams', teams), renderSavedTeams());
    }));
  // Find battle is off while the team has a problem; the status line says why, or what is ready (format, gimmick, items).
  const problem = randomTeams ? null : teamProblem(team);
  ((byId('findBtn').disabled = !!problem),
    (byId('teamStatus').textContent = randomTeams
      ? `Ready: ${formatName(formatKey())} \xB7 a random team each battle`
      : problem ||
        `Ready: ${formatName(format)}${team.gimmick ? ` \xB7 ${gimmickName(team.mons[team.gimmick.mon], gimmickFormOf(team.mons[team.gimmick.mon], team.gimmick.form), 'Mega')} ${displayName(team.mons[team.gimmick.mon])}` : ''}${
          team.mons.some((species) => team.items[species])
            ? ` \xB7 ${team.mons
                .filter((species) => team.items[species])
                .map((species) => HELD[team.items[species]].name)
                .join(', ')}`
            : ''
        }`),
    (byId('teamStatus').className = 'status' + (problem ? '' : ' ready')),
    renderRoster(team, teamSize),
    renderNewStrip(),
    renderBackBar(),
    renderTeamMini(team, teamSize, problem));
}
// teamOutOfView: the team list is scrolled up out of view, so the mini team bar shows. lastMiniMons: the mini team as last drawn.
let teamOutOfView = false,
  lastMiniMons = null;
/** The mini team bar under the header (#teamMini): the slots (each with its ×), the count, and Ready or the team's problem. */
function renderTeamMini(team, teamSize, problem) {
  const bar = byId('teamMini'),
    previousMons = lastMiniMons || [];
  lastMiniMons = team.mons.slice();
  const slotChips = Array.from(
    {
      length: teamSize,
    },
    (_, slot) => {
      const species = team.mons[slot],
        slotChip = el('span', 'slot' + (species ? '' : ' empty'));
      return (
        (slotChip.dataset.i = slot),
        species &&
          ((slotChip.dataset.k = species),
          slotChip.append(monImage(species, isShinyOn(species), skinOn(species)), removeButton(team, slot, 'span')),
          previousMons.includes(species) || slotChip.classList.add('arrive')),
        slotChip
      );
    },
  );
  (bar.replaceChildren(
    el('b', '', `Your team ${team.mons.length}/${teamSize}`),
    el('span', 'slots'),
    el('span', 'why ' + (problem ? '' : 'ok'), problem || 'Ready'),
  ),
    bar.querySelector('.slots').append(...slotChips),
    (bar.hidden = !teamOutOfView || document.body.dataset.screen !== 'builder'));
}
// The mini bar scrolls back to the team. Both the team and the mini bar can be reordered by dragging.
((byId('teamMini').onclick = () =>
  byId('team').scrollIntoView({
    block: 'center',
    behavior: 'smooth',
  })),
  sortable(byId('team'), (fromIndex, toIndex) => moveTeamMember(currentTeam(), fromIndex, toIndex)),
  sortable(byId('teamMini'), (fromIndex, toIndex) => moveTeamMember(currentTeam(), fromIndex, toIndex)));
// --barH: the header bar's height, for the CSS. The observer marks the team list out of view once it is scrolled up under the
// header bar.
const setBarHeight = () => document.documentElement.style.setProperty('--barH', `${document.querySelector('.bar').offsetHeight}px`);
(setBarHeight(),
  addEventListener('resize', setBarHeight),
  new IntersectionObserver(
    ([entry]) => {
      ((teamOutOfView = !entry.isIntersecting && entry.boundingClientRect.top < 0),
        (byId('teamMini').hidden = !teamOutOfView || document.body.dataset.screen !== 'builder'));
    },
    {
      rootMargin: `-${(document.querySelector('.bar')?.offsetHeight || 60) + 4}px 0px 0px 0px`,
    },
  ).observe(byId('team')));
// ---------------------------------------------------------------- the move editor
// Stat key -> name. statsFormShown: the stats tab last picked in the editor ('' base, 'mega' or 'alt').
const STAT_NAMES = {
  hp: 'HP',
  atk: 'Attack',
  def: 'Defense',
  spa: 'Sp. Atk',
  spd: 'Sp. Def',
  spe: 'Speed',
};
let statsFormShown = '';
// A move's reach -> its tag in the move pool, and what it means.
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
/**
 * Draws the editor (#editor) of the member being edited, or of the roster fighter being peeked at (.peek: nothing can be picked).
 * The header: name, types, the Shiny switch (a shiny the player owns: ticketShinyLook), a switch per skin ('skin'), and Make lead /
 * Remove from team (or Add to team / Close for a peek). Then the stats, abilities and item, the held item picker (not for a peek),
 * and the move pool with category and order tabs: tap a move to pick or drop it; each has a ▶ Preview on a training dummy.
 * Also starts loading the battle assets of the fighter and the training dummy, the first arena and the trainers, for a preview.
 * @param {object} team  the chosen format's team
 */
function renderEditor(team) {
  const editor = byId('editor'),
    species = editingMon || peekMon,
    isPeek = !editingMon && !!peekMon;
  if (((editor.hidden = !species), !species)) return;
  editor.classList.toggle('peek', isPeek);
  const info = INFO[species],
    movesNeeded = movesWanted(species),
    pickedMoves = teamMovesOf(team, species);
  loadCurrentEngine()
    .then((engine) =>
      Promise.all([
        engine.loadRankedAssets([...keysWithLooks([species]), DUMMY_KEY]),
        engine.loadArena(ARENAS[0]?.key),
        engine.loadTrainers([me.trainer || 'red', 'red']),
      ]),
    )
    .catch(() => {});
  const header = el('div', 'row wrap'),
    title = el('b', '', `${info.name}`),
    typesBox = el('span', 'types');
  if (
    (info.types.forEach((type) => typesBox.append(typeChip(type))),
    header.append(title, typesBox, el('span', 'muted', `Moves: ${pickedMoves.length} / ${movesNeeded} picked`), el('span', 'grow')),
    !isPeek && me.shiny?.own?.includes(species))
  ) {
    const isShiny = isShinyOn(species),
      shinyButton = el('button', 'small shinybtn' + (isShiny ? ' on' : ''), isShiny ? '✨ Shiny' : '✨ Shiny: off');
    ((shinyButton.type = 'button'),
      shinyButton.setAttribute('aria-pressed', String(isShiny)),
      (shinyButton.title = isShiny
        ? `${info.name} battles as its shiny. Tap to use its normal colours.`
        : `Tap to battle with shiny ${info.name}.`),
      (shinyButton.onclick = () => {
        ((shinyButton.disabled = true),
          send({
            t: 'ticketShinyLook',
            key: species,
            shiny: !isShiny,
          }));
      }),
      header.append(shinyButton));
  }
  // Skins only for roster fighters and owned legends; a skin switch sends the skin to wear, or null for the normal look.
  if (!isPeek && SKINS[species] && (ROSTER.includes(species) || ownsLegend(species)))
    for (const [skinKey, skin] of Object.entries(SKINS[species])) {
      const isSkinOn = skinOn(species) === skinKey,
        skinButton = el(
          'button',
          'small skinbtn' + (isSkinOn ? ' on' : ''),
          isSkinOn ? `\u{1F6E1} ${skin.short}` : `\u{1F6E1} ${skin.short}: off`,
        );
      ((skinButton.type = 'button'),
        skinButton.setAttribute('aria-pressed', String(isSkinOn)),
        (skinButton.title = isSkinOn
          ? `${info.name} battles as ${skin.name}. Same stats and moves. Tap for the normal look.`
          : `Tap to battle as ${skin.name}. Only the look changes: same stats, moves and ability.${isShinyOn(species) ? ' (No shiny colours for it: it shows its normal colours.)' : ''}`),
        (skinButton.onclick = () => {
          ((skinButton.disabled = true),
            send({
              t: 'skin',
              key: species,
              skin: isSkinOn ? null : skinKey,
            }));
        }),
        header.append(skinButton));
    }
  // Make lead moves the member to the front, Remove takes it off; the gimmick follows its member (or goes with it).
  const leadButton = el('button', 'ghost small', 'Make lead'),
    removeMonButton = el('button', 'ghost small', 'Remove from team');
  if (
    ((leadButton.disabled = team.mons[0] === species),
    (leadButton.onclick = () => {
      const slot = team.mons.indexOf(species);
      (team.mons.splice(slot, 1),
        team.mons.unshift(species),
        team.gimmick &&
          (team.gimmick = {
            ...team.gimmick,
            mon: team.gimmick.mon === slot ? 0 : team.gimmick.mon < slot ? team.gimmick.mon + 1 : team.gimmick.mon,
          }),
        renderBuilder());
    }),
    (removeMonButton.onclick = () => {
      const slot = team.mons.indexOf(species);
      (team.mons.splice(slot, 1),
        team.gimmick &&
          (team.gimmick =
            team.gimmick.mon === slot
              ? null
              : {
                  ...team.gimmick,
                  mon: team.gimmick.mon - (team.gimmick.mon > slot),
                }),
        (editingMon = null),
        renderBuilder());
    }),
    isPeek)
  ) {
    const teamSize = FORMATS[format],
      addButton = el('button', 'small', team.mons.length >= teamSize ? `Team full (${teamSize}/${teamSize})` : 'Add to team'),
      closeButton = el('button', 'ghost small', 'Close');
    ((addButton.type = closeButton.type = 'button'),
      (addButton.onclick = () => {
        if (team.mons.length >= teamSize) {
          (toast(`Your team is full (${teamSize}/${teamSize}). Remove a fighter first.`), shake(addButton));
          return;
        }
        {
          const blocker = blocksGimmick(team.mons, species);
          if (blocker) {
            (toast(`Only one legendary or mythical of 600+ per team: ${displayName(blocker)} is already on it.`), shake(addButton));
            return;
          }
        }
        (team.mons.push(species),
          (peekMon = null),
          (editingMon = species),
          renderBuilder(),
          toast(
            `${info.name} joined your team${team.mons.length < teamSize ? ` (${team.mons.length}/${teamSize})` : ''}. Pick its moves below.`,
          ));
      }),
      (closeButton.onclick = () => {
        ((peekMon = null), renderBuilder());
      }),
      header.append(addButton, closeButton));
  } else header.append(leadButton, removeMonButton);
  // The stats tabs: [form, label, stats, types] of the base form, and of the Mega and alt Mega if any. showStats draws one form:
  // a bar per stat (full at 160; coloured good from 110, accent from 75, else bad), its change from the base form, the balance
  // boosts (STAT_BUFF, base form only), and the total.
  const statForms = [['', 'Base', info.stats, info.types]];
  (info.megaStats && statForms.push(['mega', megaLabel(info), info.megaStats, info.megaTypes]),
    info.altMegaStats && statForms.push(['alt', megaLabel(info, true), info.altMegaStats, info.altMegaTypes]));
  const statBox = el('div', 'statbox'),
    statsList = el('div', 'stats'),
    showStats = (form) => {
      const [, , formStats, formTypes] = statForms.find((statForm) => statForm[0] === form) || statForms[0],
        baseStats = info.stats || {};
      (typesBox.replaceChildren(...(formTypes || info.types).map(typeChip)), statsList.replaceChildren());
      for (const [statKey, statName] of Object.entries(STAT_NAMES)) {
        const value = formStats?.[statKey] ?? 0,
          delta = value - (baseStats[statKey] ?? 0),
          row = el('div', 'stat'),
          bar = el('div', 'sbar'),
          fill = el('i');
        if (
          ((fill.style.width = `${Math.min(100, value / 1.6)}%`),
          (fill.style.background = value >= 110 ? 'var(--good)' : value >= 75 ? 'var(--accent)' : 'var(--bad)'),
          bar.append(fill),
          row.append(el('b', '', statName), document.createTextNode(String(value))),
          form && delta && row.append(el('span', 'sdelta ' + (delta > 0 ? 'up' : 'down'), (delta > 0 ? ' +' : ' ') + delta)),
          !form && STAT_BUFF[species]?.[statKey])
        ) {
          const buffTag = el('span', 'sdelta buff', ` +${STAT_BUFF[species][statKey]}`);
          ((buffTag.title = 'A balance boost on top of the base stat'), row.append(buffTag));
        }
        (row.append(bar), statsList.append(row));
      }
      const total = Object.values(formStats || {}).reduce((sum, value) => sum + value, 0),
        baseTotal = Object.values(baseStats).reduce((sum, value) => sum + value, 0);
      statsList.append(
        el(
          'div',
          'stattot muted',
          `Total ${total}${form && total !== baseTotal ? ` (${total > baseTotal ? '+' : ''}${total - baseTotal})` : ''}`,
        ),
      );
    };
  let shownForm = statForms.some((statForm) => statForm[0] === statsFormShown) ? statsFormShown : '';
  if (statForms.length > 1) {
    const formTabs = el('div', 'seg statform');
    (formTabs.setAttribute('role', 'tablist'), formTabs.setAttribute('aria-label', 'Stats of'));
    for (const [form, label] of statForms) {
      const tab = el('button', '', label);
      (tab.setAttribute('role', 'tab'),
        tab.setAttribute('aria-selected', String(form === shownForm)),
        (tab.onclick = () => {
          shownForm = statsFormShown = form;
          for (const otherTab of formTabs.children) otherTab.setAttribute('aria-selected', String(otherTab === tab));
          showStats(form);
        }),
        formTabs.append(tab));
    }
    statBox.append(formTabs);
  }
  (statBox.append(statsList), showStats(shownForm));
  // The abilities with what they do in ranked (the game's text as a hint when they do nothing yet), the G-Max move, and the item.
  const abilitiesBox = el('div', 'abilities'),
    addAbility = (label, ability, description) => {
      if (!ability) return;
      const row = el('div', 'abil'),
        rankedEffect = abilityText(ability);
      (row.append(el('b', '', `${label}: ${ability}`), el('span', rankedEffect ? '' : 'muted', rankedEffect || 'No effect in ranked yet.')),
        !rankedEffect && description && (row.title = description),
        abilitiesBox.append(row));
    };
  if (
    (addAbility('Ability', info.ability, info.abilityDesc),
    info.mega && addAbility(`${megaLabel(info)} ability`, info.megaAbility, info.megaAbilityDesc),
    info.altMega && addAbility(`${megaLabel(info, true)} ability`, info.altMegaAbility, info.altMegaAbilityDesc),
    info.gmax &&
      addAbility(
        'G-Max',
        info.gmaxMove,
        `Its gimmick can be G-Max instead of a Mega: press the button in battle and it grows giant with +50% HP. Every move becomes the Max move of its type (its ${info.types[0]} moves: ${info.gmaxMove}), status moves too. After ${GMAX_ATTACKS} attacks it shrinks back. Switched out, it is back to normal, but it keeps the Max attacks it has left and comes back in as the giant.`,
      ),
    info.item)
  ) {
    const itemRow = el('div', 'abil');
    (itemRow.append(el('b', '', `Item: ${info.item}`), el('span', '', info.itemDesc || '')), abilitiesBox.append(itemRow));
  }
  // The move pool's category tabs (store 'mvCat'; each shows its count and is off at 0) and order tabs (store 'mvOrder').
  // Picked moves stay in the list whatever the category.
  const categoryTabs = [
      ['', 'All'],
      ['phys', 'Physical'],
      ['spec', 'Special'],
      ['status', 'Status'],
    ],
    orderTabs = [
      ['', 'List order'],
      ['pow', 'Strongest first'],
    ],
    categoryOf = (move) => (move.cat === 'phys' || move.cat === 'spec' ? move.cat : 'status'),
    sortTabs = (tabs, selected, storeKey, label, countOf) => {
      const group = el('div', 'seg movesort');
      (group.setAttribute('role', 'tablist'), group.setAttribute('aria-label', label));
      for (const [tabValue, tabLabel] of tabs) {
        const count = countOf?.(tabValue),
          button = el('button', '', count == null ? tabLabel : `${tabLabel} ${count}`);
        (button.setAttribute('role', 'tab'),
          button.setAttribute('aria-selected', String(tabValue === selected)),
          count === 0 && (button.disabled = true),
          (button.onclick = () => {
            (store.set(storeKey, tabValue), renderEditor(team));
          }),
          group.append(button));
      }
      return group;
    },
    chosenCategory = store.get('mvCat', ''),
    chosenOrder = store.get('mvOrder', ''),
    sortRow = el('div', 'row wrap movesorts');
  sortRow.append(
    sortTabs(categoryTabs, chosenCategory, 'mvCat', 'Move category', (category) =>
      category ? info.pool.filter((move) => categoryOf(move) === category).length : null,
    ),
    sortTabs(orderTabs, chosenOrder, 'mvOrder', 'Move order'),
  );
  let shownMoves = info.pool.filter((move) => !chosenCategory || categoryOf(move) === chosenCategory || pickedMoves.includes(move.id));
  chosenOrder === 'pow' && (shownMoves = shownMoves.slice().sort((a, b) => (b.power || 0) - (a.power || 0)));
  const poolBox = el('div', 'pool');
  // A button per move: type, category, power, cooldown (cd is in frames, 60 a second), reach, its text and ▶ Preview.
  for (const move of shownMoves) {
    const isPicked = pickedMoves.includes(move.id),
      poolMoveButton = el('button', 'pmove' + (isPicked ? ' on' : ''));
    (poolMoveButton.style.setProperty('--tc', TYPE_COLORS[move.type] || '#888'),
      poolMoveButton.setAttribute('aria-pressed', String(isPicked)));
    const categoryName = move.cat === 'phys' ? 'Physical' : move.cat === 'spec' ? 'Special' : 'Status',
      meta = el('span', 'meta');
    if (
      (meta.append(el('span', 'mt', move.type), el('span', 'mc', categoryName)),
      move.power && meta.append(el('span', 'mp', `${move.power} pow`)),
      move.cd)
    ) {
      const cooldownTag = el('span', 'ma', `${(move.cd / 60).toFixed(1)} s`);
      ((cooldownTag.title = 'Cooldown: how long before it can be used again'), meta.append(cooldownTag));
    }
    if (move.reach) {
      const rangeTag = el('span', 'ma', RANGE_NAMES[move.reach]);
      ((rangeTag.title = RANGE_HINTS[move.reach]), meta.append(rangeTag));
    }
    (poolMoveButton.append(noTranslateEl('span', 'nm', move.name), meta),
      move.desc && poolMoveButton.append(el('span', 'desc', move.desc)));
    {
      const previewButton = el('span', 'pvbtn', '▶ Preview');
      (previewButton.setAttribute('role', 'button'),
        (previewButton.tabIndex = 0),
        (previewButton.title = `Watch ${info.name} use ${move.name} on a training dummy`));
      const startPreview = (event) => {
        (event.stopPropagation(), event.preventDefault(), previewMove(poolMoveButton, species, move.id, move.name, move.cd));
      };
      ((previewButton.onclick = startPreview),
        (previewButton.onkeydown = (event) => {
          (event.key === 'Enter' || event.key === ' ') && startPreview(event);
        }),
        poolMoveButton.append(previewButton));
    }
    ((poolMoveButton.onclick = () => {
      if (isPeek) {
        toast(`Add ${info.name} to your team to pick its moves.`);
        return;
      }
      // Picks or drops the move (up to movesNeeded); a full set is also saved as the species' last-picked moves.
      const teamMoves = (team.moves[species] = teamMovesOf(team, species));
      if (teamMoves.includes(move.id)) teamMoves.splice(teamMoves.indexOf(move.id), 1);
      else if (teamMoves.length < movesNeeded) teamMoves.push(move.id);
      else {
        (toast(`${info.name} already knows ${movesNeeded} moves. Tap one of them to drop it first.`), shake(poolMoveButton));
        return;
      }
      (teamMoves.length === movesNeeded && saveMovesOf(species, teamMoves), store.set('teams', teams), renderBuilder());
    }),
      poolBox.append(poolMoveButton));
  }
  const footNote = el(
    'p',
    'muted small',
    isPeek
      ? `A preview: ${info.name} is not on your team. Add it to pick its moves and item.`
      : info.mega
        ? 'Its Mega form keeps these moves.'
        : '',
  );
  editor.replaceChildren(header, abilitiesBox, ...(isPeek ? [] : [heldItemPicker(team, species)]), statBox, sortRow, poolBox, footNote);
}
// ---------------------------------------------------------------- the roster picker
// Generation -> region name and Roman numeral, for the generation tabs and headings.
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
// The roster filters, each kept in the store: generation (0: all; 'gen'), usage tier ('usageFilter'), up to two types
// ('typeFilter'), only fighters with a Mega ('megaOnly') or a G-Max ('gmaxOnly'). The search text is not kept.
let genFilter = store.get('gen', 0),
  usageFilter = store.get('usageFilter', ''),
  searchText = '',
  typeFilter = []
    .concat(store.get('typeFilter', []))
    .filter((type) => TYPES.includes(type))
    .slice(-2),
  megaOnly = !!store.get('megaOnly', false),
  gmaxOnly = !!store.get('gmaxOnly', false);
// hasMega: a real Mega Evolution (a Battle Bond species counts only with an alt Mega too). passesTypeFilters: the type, Mega and
// G-Max filters. usageTierOf: the tier in the chosen format ('NU' if unknown). ownsLegend: the player has unlocked the legend.
const hasMega = (species) => !!INFO[species]?.mega && (!INFO[species].bond || !!INFO[species].altMega),
  passesTypeFilters = (species) =>
    typeFilter.every((type) => INFO[species].types.includes(type)) &&
    (!megaOnly || hasMega(species)) &&
    (!gmaxOnly || !!INFO[species]?.gmax),
  USAGE_TIERS = ['OU', 'UU', 'RU', 'NU'],
  usageTierOf = (species) => usageTiers?.[format]?.[species] || 'NU',
  ownsLegend = (species) => !!me.legend?.[species]?.own;
/**
 * A locked legend's roster card: number, picture, name and how to unlock it (me.legend), an effect the server asks for (fx, 3.5 s), its
 * note in braille, and when the server shows a door, the chamber door: it enters (chamberEnter) with a ready 3v3 team, else it
 * says why not. Tapping the card sends legendTap.
 */
function legendCard(species) {
  const info = INFO[species],
    legendState = me.legend?.[species] || {},
    card = el('button', 'card legend' + (legendState.lit ? ' lit' : ''));
  if (
    (card.append(
      el('span', 'num', `#${String(info.num).padStart(3, '0')}`),
      monImage(species),
      el('div', 'nm', info.name),
      el('small', 'req', legendState.label || 'Not unlocked yet'),
    ),
    legendState.fx &&
      ((legendState.fxAt ??= Date.now()),
      Date.now() - legendState.fxAt < 3500 ? card.classList.add('fx-' + legendState.fx) : (legendState.fx = legendState.fxAt = null)),
    legendState.note && card.append(setBraille(el('div', 'lnote'), legendState.note)),
    legendState.door)
  ) {
    const team = currentTeam(),
      doorProblem =
        format !== '3v3'
          ? 'Only three may enter the chamber.'
          : randomTeams || teamProblem(team)
            ? 'Pick a full team first.'
            : legendState.why || null;
    if (doorProblem) card.append(el('small', 'ldoor-why', doorProblem));
    else {
      const door = el('span', 'ldoor', legendState.door.label);
      (door.setAttribute('role', 'button'), (door.tabIndex = 0));
      const enterChamber = (event) => {
        (event.stopPropagation(),
          event.preventDefault(),
          unlockAudio(),
          preloadPortrait(species),
          send({
            t: 'chamberEnter',
            key: species,
            format: format,
            team: teamForServer(team),
          }));
      };
      ((door.onclick = enterChamber),
        (door.onkeydown = (event) => {
          (event.key === 'Enter' || event.key === ' ') && enterChamber(event);
        }),
        card.append(door));
    }
  }
  return (
    (card.onclick = () => {
      (send({
        t: 'legendTap',
        key: species,
      }),
        shake(card));
    }),
    card
  );
}
/** Starts loading a species' portrait; the images are kept in preloadPortrait.keep so they are not dropped before use. */
const preloadPortrait = (species) => {
  const dex = INFO[species]?.dex;
  if (!dex) return;
  const image = new Image();
  ((image.fetchPriority = 'high'), (image.src = `/assets/portraits/${dex}_Normal.png`), (preloadPortrait.keep ||= []).push(image));
};
// The chamber puzzles (lroom.js), imported when the server first opens a room.
let legendRoom = null;
/**
 * The server's 'chamber' answer. With a room: imports lroom.js and opens it (a toast if that fails). Otherwise lroom.js takes an
 * answer for its open room; any other error shows as a toast and on the legend's card for 4 s.
 */
function onChamber(answer) {
  if (answer.room) {
    import('/chambers/lroom.js')
      .then((roomModule) => ((legendRoom = roomModule), roomModule.openRoom(answer, send)))
      .then((opened) => {
        opened || toast('That did not open. Try again.');
      })
      .catch(() => toast('That did not open. Try again.'));
    return;
  }
  if (!legendRoom?.onChamber(answer) && answer.error) {
    const legendState = me.legend?.[answer.key];
    (legendState &&
      ((legendState.why = answer.error),
      setTimeout(() => {
        legendState.why === answer.error &&
          ((legendState.why = null), document.body.dataset.screen === 'builder' && !game && renderRoster(currentTeam(), FORMATS[format]));
      }, 4e3)),
      toast(answer.error),
      document.body.dataset.screen === 'builder' && !game && renderRoster(currentTeam(), FORMATS[format]));
  }
}
/**
 * Draws the roster picker: generation tabs, usage tier tabs (when the format has usage), the count of filters on, the type and
 * Mega / G-Max chips, then the fighters that pass the filters and the search, by generation and dex number. Locked legends show
 * as legendCard. A fighter's card adds it to the team, opens its moves if it is on the team, or previews it when the team is full;
 * its "i" previews it.
 * @param {object} team  the chosen format's team
 * @param {number} teamSize  the format's team size
 */
function renderRoster(team, teamSize) {
  const gens = [...new Set(ROSTER.map((species) => INFO[species].gen))].sort((a, b) => a - b);
  byId('gens').replaceChildren(
    ...[0, ...gens].map((gen) => {
      const tab = el('button', '', gen ? `Gen ${ROMAN_NUMERALS[gen]}` : 'All');
      return (
        tab.setAttribute('role', 'tab'),
        tab.setAttribute('aria-selected', String(gen === genFilter)),
        (tab.title = gen
          ? `${REGION_NAMES[gen]} \xB7 ${ROSTER.filter((species) => INFO[species].gen === gen).length} fighters`
          : `${ROSTER.length} fighters`),
        (tab.onclick = () => {
          ((genFilter = gen), store.set('gen', gen), renderRoster(currentTeam(), FORMATS[format]));
        }),
        tab
      );
    }),
  );
  const hasUsage = !!usageTiers?.[format],
    activeTier = hasUsage && USAGE_TIERS.includes(usageFilter) ? usageFilter : '';
  ((byId('usageTiers').hidden = !hasUsage),
    hasUsage &&
      byId('usageTiers').replaceChildren(
        ...['', ...USAGE_TIERS].map((tier) => {
          const tab = el('button', '', tier || 'All tiers');
          return (
            tab.setAttribute('role', 'tab'),
            tab.setAttribute('aria-selected', String(tier === activeTier)),
            (tab.title = tier
              ? `${ROSTER.filter((species) => usageTierOf(species) === tier).length} fighters in ${formatName(format)}`
              : `Every fighter, whatever its usage in ${formatName(format)}`),
            (tab.onclick = () => {
              ((usageFilter = tier), store.set('usageFilter', tier), renderRoster(currentTeam(), FORMATS[format]));
            }),
            tab
          );
        }),
      ));
  const countBadge = byId('filterCount'),
    activeFilterCount = (genFilter ? 1 : 0) + (activeTier ? 1 : 0) + typeFilter.length + (megaOnly ? 1 : 0) + (gmaxOnly ? 1 : 0);
  countBadge &&
    ((countBadge.hidden = !activeFilterCount),
    (countBadge.textContent = activeFilterCount),
    byId('filterBtn').classList.toggle('on', activeFilterCount > 0),
    (byId('filterBtn').title = activeFilterCount
      ? `${activeFilterCount} filter${activeFilterCount > 1 ? 's' : ''} on: not every fighter is shown`
      : 'Filter by generation, usage tier, type, Mega or G-Max'));
  const typeFilterBox = byId('typeFilters');
  if (typeFilterBox) {
    const applyFilters = () => {
        (store.set('typeFilter', typeFilter),
          store.set('megaOnly', megaOnly),
          store.set('gmaxOnly', gmaxOnly),
          renderRoster(currentTeam(), FORMATS[format]));
      },
      markPressed = (button, isPressed) => (button.setAttribute('aria-pressed', String(isPressed)), button),
      chips = [
        markPressed(
          chipButton('Has a Mega', megaOnly, () => {
            ((megaOnly = !megaOnly), applyFilters());
          }),
          megaOnly,
        ),
        markPressed(
          chipButton('Has G-Max', gmaxOnly, () => {
            ((gmaxOnly = !gmaxOnly), applyFilters());
          }),
          gmaxOnly,
        ),
        ...TYPES.map((type) =>
          markPressed(
            chipButton(
              capitalize(type),
              typeFilter.includes(type),
              () => {
                ((typeFilter = typeFilter.includes(type)
                  ? typeFilter.filter((chosen) => chosen !== type)
                  : [...typeFilter, type].slice(-2)),
                  applyFilters());
              },
              TYPE_COLORS[type],
            ),
            typeFilter.includes(type),
          ),
        ),
      ];
    if (megaOnly || gmaxOnly || typeFilter.length) {
      const clearButton = chipButton('Clear', false, () => {
        ((typeFilter = []), (megaOnly = gmaxOnly = false), applyFilters());
      });
      (clearButton.classList.add('tfclear'),
        clearButton.setAttribute('aria-label', 'Clear the type and Mega filters'),
        chips.push(clearButton));
    }
    const scrollPosition = typeFilterBox.scrollLeft;
    (typeFilterBox.replaceChildren(...chips), (typeFilterBox.scrollLeft = scrollPosition));
  }
  // The search. A move search (the query, 3+ letters, is a move's whole name, or is in a move name but in no fighter's name and
  // its words are not all type starts) shows the fighters that learn the move, with a "Learns" line. Otherwise each word must
  // match the fighter's name, the start of one of its types, or (3+ letters that are no type and in no fighter's name) one of its
  // moves. Legends never show in a move search; with a usage tier picked, only owned legends show.
  const query = searchText.trim().toLowerCase(),
    words = query.split(/\s+/).filter(Boolean),
    moveMatchOf = (species) => INFO[species].pool.find((move) => move.name.toLowerCase().includes(query))?.name,
    isTypePrefix = (word) => ROSTER.some((species) => INFO[species].types.some((type) => type.startsWith(word))),
    simplify = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, ''),
    isMoveName = query.length >= 3 && ROSTER.some((species) => INFO[species].pool.some((move) => simplify(move.name) === simplify(query))),
    exactMoveOf = (species) => INFO[species].pool.find((move) => simplify(move.name) === simplify(query))?.name,
    searchesMoves =
      isMoveName ||
      (query.length >= 3 &&
        !words.every(isTypePrefix) &&
        ROSTER.some((species) => moveMatchOf(species)) &&
        !ROSTER.some((species) => INFO[species].name.toLowerCase().includes(query))),
    foundMoveOf = (species) => (isMoveName ? exactMoveOf(species) : moveMatchOf(species)),
    shown = ROSTER.filter(
      (species) =>
        (!genFilter || INFO[species].gen === genFilter) &&
        (!activeTier || usageTierOf(species) === activeTier) &&
        passesTypeFilters(species) &&
        (searchesMoves
          ? !!foundMoveOf(species) || (isMoveName && INFO[species].name.toLowerCase().includes(query))
          : words.every(
              (word) =>
                INFO[species].name.toLowerCase().includes(word) ||
                INFO[species].types.some((type) => type.startsWith(word)) ||
                (word.length >= 3 &&
                  !isTypePrefix(word) &&
                  !ROSTER.some((otherSpecies) => INFO[otherSpecies].name.toLowerCase().includes(word)) &&
                  INFO[species].pool.some((move) => move.name.toLowerCase().includes(word))),
            )),
    );
  for (const legend of LEGENDS)
    (!genFilter || INFO[legend].gen === genFilter) &&
      (!activeTier || ownsLegend(legend)) &&
      passesTypeFilters(legend) &&
      !searchesMoves &&
      words.every((word) => INFO[legend].name.toLowerCase().includes(word) || INFO[legend].types.some((type) => type.startsWith(word))) &&
      shown.push(legend);
  shown.sort((a, b) => INFO[a].num - INFO[b].num);
  const sections = [];
  for (const gen of [...new Set([...gens, ...LEGENDS.map((legend) => INFO[legend].gen)])].sort((a, b) => a - b)) {
    const genMons = shown.filter((species) => INFO[species].gen === gen);
    if (!genMons.length) continue;
    const section = el('section', 'gen');
    section.append(el('h3', '', `Generation ${ROMAN_NUMERALS[gen]} \xB7 ${REGION_NAMES[gen]}`));
    const rosterGrid = el('div', 'roster');
    for (const species of genMons) {
      if (LEGENDS.includes(species) && !ownsLegend(species)) {
        rosterGrid.append(legendCard(species));
        continue;
      }
      const info = INFO[species],
        card = el('button', 'card' + (team.mons.includes(species) ? ' on' : '') + (peekMon === species ? ' peeking' : ''));
      card.setAttribute('aria-pressed', String(team.mons.includes(species)));
      const typesBox = el('div', 'types');
      for (const type of info.types) typesBox.append(typeChip(type));
      (card.append(
        el('span', 'num', `#${String(info.num).padStart(3, '0')}`),
        monImage(species, isShinyOn(species), skinOn(species)),
        el('div', 'nm', info.name),
        typesBox,
      ),
        isShinyOn(species) && card.append(el('span', 'shinytag', '✨')));
      const usageTag = usageTagOf(species);
      if (
        (usageTag && card.append(el('span', `tiertag t-${usageTag}`, usageTag)),
        species in NEW && card.append(el('span', 'newtag', 'NEW')),
        canMega(species) &&
          card.append(
            el(
              'div',
              'badge',
              [
                INFO[species].mega &&
                  (INFO[species].altMega
                    ? INFO[species].bond
                      ? 'Battle Bond or Mega'
                      : twoMegasText(INFO[species])
                    : INFO[species].bond
                      ? 'Battle Bond'
                      : 'Can Mega Evolve'),
                INFO[species].gmax && (INFO[species].mega ? 'G-Max' : 'Can G-Max'),
              ]
                .filter(Boolean)
                .join(' or '),
            ),
          ),
        searchesMoves && foundMoveOf(species))
      ) {
        const learnsTag = el('div', 'movehit', 'Learns ');
        (learnsTag.append(noTranslateEl('span', '', foundMoveOf(species))), card.append(learnsTag));
      }
      if ((markMastery(card, species), !team.mons.includes(species))) {
        const infoButton = el('span', 'infobtn' + (peekMon === species ? ' on' : ''), 'i');
        (infoButton.setAttribute('role', 'button'),
          (infoButton.tabIndex = 0),
          infoButton.setAttribute('aria-label', `Preview ${info.name}: moves, stats and ability`),
          (infoButton.title = `Preview ${info.name}`));
        const togglePeek = (event) => {
          if ((event.stopPropagation(), event.preventDefault(), peekMon === species)) {
            ((peekMon = null), renderBuilder());
            return;
          }
          ((editingMon = null),
            (peekMon = species),
            (peekFormat = format),
            renderBuilder(),
            byId('editor').scrollIntoView({
              block: 'start',
              behavior: 'smooth',
            }));
        };
        ((infoButton.onclick = togglePeek),
          (infoButton.onkeydown = (event) => {
            (event.key === 'Enter' || event.key === ' ') && togglePeek(event);
          }),
          card.append(infoButton));
      }
      ((card.onclick = () => {
        if (team.mons.includes(species)) {
          ((editingMon = species),
            renderBuilder(),
            byId('editor').scrollIntoView({
              block: 'nearest',
              behavior: 'smooth',
            }));
          return;
        }
        {
          const blocker = team.mons.length < teamSize && blocksGimmick(team.mons, species);
          if (blocker) {
            (toast(`Only one legendary or mythical of 600+ per team: ${displayName(blocker)} is already on it.`), shake(card));
            return;
          }
        }
        if (team.mons.length < teamSize) {
          ((peekMon = null),
            team.mons.push(species),
            renderBuilder(),
            toast(
              `${info.name} joined your team${team.mons.length < teamSize ? ` (${team.mons.length}/${teamSize})` : ''}. Tap it in your team to change its moves.`,
            ));
          return;
        }
        if (peekMon === species) {
          ((peekMon = null), renderBuilder());
          return;
        }
        ((editingMon = null),
          (peekMon = species),
          (peekFormat = format),
          renderBuilder(),
          byId('editor').scrollIntoView({
            block: 'start',
            behavior: 'smooth',
          }));
      }),
        rosterGrid.append(card));
    }
    (section.append(rosterGrid), sections.push(section));
  }
  byId('roster').replaceChildren(
    ...(sections.length
      ? sections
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
// The roster follows the search box; the new fighters strip gets .searching while there is text.
byId('search').oninput = (event) => {
  ((searchText = event.target.value),
    byId('newStrip').classList.toggle('searching', !!searchText.trim()),
    renderRoster(currentTeam(), FORMATS[format]));
};
{
  // On touch screens: body.typing while the search box has focus, and while typing the box is scrolled to just under the header
  // (or the mini team bar) so the results have room. Enter closes the keyboard.
  const searchInput = byId('search'),
    coarsePointer = matchMedia('(pointer: coarse)'),
    keepSearchInView = () => {
      if (!coarsePointer.matches) return;
      const rect = searchInput.getBoundingClientRect(),
        coveredTop = byId('teamMini').hidden
          ? document.querySelector('.bar')?.offsetHeight || 0
          : byId('teamMini').getBoundingClientRect().bottom;
      Math.abs(rect.top - coveredTop - 8) > 12 &&
        scrollBy({
          top: rect.top - coveredTop - 8,
        });
    };
  (searchInput.addEventListener('focus', () => {
    coarsePointer.matches && document.body.classList.add('typing');
  }),
    searchInput.addEventListener('blur', () => document.body.classList.remove('typing')),
    searchInput.addEventListener('keydown', (event) => {
      event.key === 'Enter' && (event.preventDefault(), searchInput.blur());
    }),
    searchInput.addEventListener('input', () => {
      coarsePointer.matches && document.activeElement === searchInput && keepSearchInView();
    }));
}
// The filter box opens and closes with the filter button; open or closed is kept (store 'filtersOpen').
const setFiltersOpen = (isOpen) => {
  ((byId('filterBox').hidden = !isOpen), byId('filterBtn').setAttribute('aria-expanded', String(isOpen)));
};
byId('filterBtn') &&
  (setFiltersOpen(store.get('filtersOpen', false) === true),
  (byId('filterBtn').onclick = () => {
    const opening = byId('filterBox').hidden;
    (store.set('filtersOpen', opening), setFiltersOpen(opening));
  }));
// ---------------------------------------------------------------- gimmick names
/** A species' Mega form label (its alt Mega's with isAlt): its own label, else 'Ash-Greninja' for Battle Bond, else 'Mega'. */
function megaLabel(info, isAlt = false) {
  return (isAlt ? info?.altMegaLabel : info?.megaLabel) || (!isAlt && info?.bond ? 'Ash-Greninja' : 'Mega');
}
/**
 * A gimmick's name: 'G-Max' for form 'gmax'; 'Battle Bond' for a Battle Bond species' first form; else its Mega label with a
 * leading "Mega" swapped for megaWord. form 'alt' or true means the alt Mega.
 */
function gimmickName(species, form, megaWord) {
  return form === 'gmax'
    ? 'G-Max'
    : ((form = form === true || form === 'alt'),
      !form && INFO[species]?.bond ? 'Battle Bond' : megaLabel(INFO[species], form).replace(/^Mega\b/, megaWord));
}
// The gimmick form a team member uses (gmax.js gimmickForm, with the roster's INFO).
const gimmickFormOf = (species, form) => gimmickForm(species, form, INFO);
/** "Can Mega Evolve (X or Y)" from the two Mega labels without "Mega", or "(two forms)" when a label is missing. */
function twoMegasText(info) {
  const labels = [megaLabel(info), megaLabel(info, true)].map((label) => label.replace(/^Mega ?/, ''));
  return labels.every(Boolean) ? `Can Mega Evolve (${labels.join(' or ')})` : 'Can Mega Evolve (two forms)';
}
// megaEvolutionName: a species' first gimmick: 'Battle Bond', or its Mega label with "Mega" spelled "Mega Evolution". isGmaxMon:
// a battle Pokémon is Gigantamaxed or can be. gmaxStatusText: the G-Max button's text when the gimmick is 'gone' (fainted),
// 'ready', or used: the attacks left (gmax17), else a tick.
const megaEvolutionName = (species) => gimmickName(species, false, 'Mega Evolution'),
  isGmaxMon = (fighter) => !!(fighter?.spec?.rkGmax || fighter?.rkGmaxLeft != null || /GMX_\d+$/.test(fighter?.spec?.mega || '')),
  gmaxStatusText = (fighter, gimmickState, fighterName) =>
    gimmickState === 'gone'
      ? `G-Max: ${fighterName} fainted`
      : gimmickState === 'ready'
        ? `G-Max ${fighterName}`
        : fighter.gmax17 && fighter.spec?.rkGmax
          ? fighter.rkGmaxLeft > 0
            ? `G-Max: ${fighter.rkGmaxLeft} attack${fighter.rkGmaxLeft === 1 ? '' : 's'} left`
            : 'G-Max: shrinking back'
          : 'G-Max ✓';
// ---------------------------------------------------------------- finding a battle, practice
/**
 * Before a battle: when the team has no gimmick but members that could use one, asks (#gimmickAsk) with a button per gimmick
 * and No ("don't ask again": store 'noGimmickAsk'). Then, or at once when there is nothing to ask, proceed().
 */
function gimmickCheck(team, proceed) {
  const choices = team.mons
    .map((species, slot) => [species, slot])
    .filter(([species, slot]) => canMega(species) && megaAllowed(team.mons, slot));
  if (team.gimmick || !choices.length || store.get('noGimmickAsk', false)) return proceed();
  const askBox = byId('gimmickAsk'),
    optionsBox = byId('gimmickOpts');
  byId('gimmickText').textContent =
    `${choices.map(([species]) => displayName(species)).join(' and ')} can ${choices.length > 1 ? 'each ' : ''}use a gimmick in battle, but none is picked for this team.`;
  const pickButton = (species, slot, label, form) => {
    const button = el('button', 'primary', `${label}: ${displayName(species)}`);
    return (
      (button.type = 'button'),
      (button.onclick = () => {
        ((team.gimmick = {
          kind: 'mega',
          mon: slot,
          ...(form
            ? {
                form: form,
              }
            : {}),
        }),
          store.set('teams', teams),
          (askBox.hidden = true),
          renderBuilder(),
          proceed());
      }),
      button
    );
  };
  (optionsBox.replaceChildren(
    ...choices.flatMap(([species, slot]) => [
      ...(INFO[species].mega ? [pickButton(species, slot, gimmickName(species, false, 'Mega Evolve'))] : []),
      ...(INFO[species].altMega ? [pickButton(species, slot, gimmickName(species, true, 'Mega Evolve'), 'alt')] : []),
      ...(INFO[species].gmax ? [pickButton(species, slot, 'G-Max', 'gmax')] : []),
    ]),
  ),
    (byId('gimmickNo').onclick = () => {
      (byId('gimmickNever').checked && store.set('noGimmickAsk', true), (askBox.hidden = true), proceed());
    }),
    (byId('gimmickNever').checked = false),
    (askBox.hidden = false),
    optionsBox.querySelector('button')?.focus());
}
/**
 * Queues for an online battle in the chosen format, mode and arena ('queue'). Random teams go at once; an own team must have no
 * problem and passes gimmickCheck first, and its battle assets start loading. The first time, the help sheet comes first.
 * @param {boolean} gimmickChecked  gimmickCheck has run (it calls back with true)
 */
function findBattle(gimmickChecked = false) {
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
  const team = currentTeam(),
    problem = teamProblem(team);
  if (problem) {
    toast(problem);
    return;
  }
  if (!store.get('seenHelp', false)) {
    openHelp(() => findBattle());
    return;
  }
  if (gimmickChecked !== true) return gimmickCheck(team, () => findBattle(true));
  (unlockAudio(),
    send({
      t: 'queue',
      format: format,
      mode: mode,
      arena: arena,
      ban: bannedArena,
      ...anonOption(format),
      team: (queuedTeam = teamForServer(team)),
    }),
    loadCurrentEngine()
      .then((engine) => engine.loadRankedAssets(keysWithLooks(team.mons)))
      .catch(() => {}));
}
// Practice: a battle against a bot of the picked level (1-5; 'queue' with mode 'practice'), with a random team or the player's
// own (after gimmickCheck). The two lists of level buttons are built the same way.
const PRACTICE_LEVELS = ['Easy', 'Casual', 'Normal', 'Hard', 'Hardest'];
((byId('practiceBtn').onclick = () => {
  if (randomTeams) {
    (byId('pracLevels').replaceChildren(
      ...PRACTICE_LEVELS.map((levelName, levelIndex) => {
        const button = el('button', '');
        return (
          (button.type = 'button'),
          button.append(el('b', '', String(levelIndex + 1)), el('span', '', levelName)),
          (button.onclick = () => {
            ((byId('practice').hidden = true),
              unlockAudio(),
              (queuedTeam = null),
              send({
                t: 'queue',
                format: format,
                mode: 'practice',
                level: levelIndex + 1,
                arena: arena,
                ban: bannedArena,
                random: true,
              }));
          }),
          button
        );
      }),
    ),
      (byId('practice').hidden = false));
    return;
  }
  const team = currentTeam(),
    problem = teamProblem(team);
  if (problem) {
    (toast(problem), shake(byId('practiceBtn')));
    return;
  }
  gimmickCheck(team, () => {
    (byId('pracLevels').replaceChildren(
      ...PRACTICE_LEVELS.map((levelName, levelIndex) => {
        const button = el('button', '');
        return (
          (button.type = 'button'),
          button.append(el('b', '', String(levelIndex + 1)), el('span', '', levelName)),
          (button.onclick = () => {
            ((byId('practice').hidden = true),
              unlockAudio(),
              send({
                t: 'queue',
                format: format,
                mode: 'practice',
                level: levelIndex + 1,
                arena: arena,
                ban: bannedArena,
                team: (queuedTeam = teamForServer(team)),
              }),
              loadCurrentEngine()
                .then((engine) => engine.loadRankedAssets(keysWithLooks(team.mons)))
                .catch(() => {}));
          }),
          button
        );
      }),
    ),
      (byId('practice').hidden = false));
  });
}),
  // Cancel practice; the dojo; Find battle; cancel the search ('cancel'); Royale; the leaderboard ('board').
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
// ---------------------------------------------------------------- PB Grid (the daily puzzle)
// The server's grid ('grid' message): n (its number), day, rows and cols (the rules: a type, or a label), picks (9 cells, row by
// row: null or {key, pct}), left (guesses left), done, players, answers once done (per cell: n, keys, top) and last (the last guess:
// ok, key, cell). gridHelpOpen: the rules text is shown above the grid.
let grid = null,
  gridHelpOpen = false;
// The grid's hosts that are in view. A list of one: the code is written for several hosts (renderGrid shows the rules only in
// #gridHost), but #gridHost is the only one left. gridRarity: the sum of the pick percentages, an empty cell counting 100.
// gridRule: a row or column header, the type's chip or the rule's label.
const gridHosts = () => ['gridHost'].map(byId).filter((host) => !host.hidden && !host.closest('[hidden]')),
  gridRarity = (gridState) => gridState.picks.reduce((sum, pick) => sum + (pick ? pick.pct : 100), 0),
  gridRule = (rule) => {
    const header = el('div', 'gridrule');
    return (header.append(rule.type ? typeChip(rule.type) : el('span', '', rule.label)), (header.title = rule.label), header);
  };
/**
 * Draws the PB Grid into a host: the header (number, then guesses left or the score and rarity), the 3x3 cells under their rules
 * (a pick with its percentage; once done, how many answers a cell has; else a + to pick) and the footer (how to play, or the
 * player count and Share once done). Shows "Loading…" until the server's grid comes.
 * @param {HTMLElement} host
 */
function renderGrid(host) {
  const gridState = grid;
  if (!gridState) {
    host.replaceChildren(el('p', 'muted', 'Loading…'));
    return;
  }
  const filledCount = gridState.picks.filter(Boolean).length,
    head = el('div', 'gridhead');
  head.append(
    el('b', '', `#${gridState.n}`),
    el(
      'span',
      'muted',
      gridState.done
        ? `${filledCount}/9 \xB7 rarity ${gridRarity(gridState)}`
        : `${gridState.left} guess${gridState.left === 1 ? '' : 'es'} left`,
    ),
  );
  const board = el('div', 'grid3');
  board.append(el('div', 'gridcorner', 'PB'));
  for (const column of gridState.cols) board.append(gridRule(column));
  gridState.rows.forEach((row, rowIndex) => {
    board.append(gridRule(row));
    for (let columnIndex = 0; columnIndex < 3; columnIndex++) {
      const cellIndex = rowIndex * 3 + columnIndex,
        pick = gridState.picks[cellIndex],
        cell = el('button', 'gridcell' + (pick ? ' got' : ''));
      ((cell.type = 'button'),
        (cell.dataset.cell = cellIndex),
        pick
          ? (cell.append(monImage(pick.key), el('span', 'gridname', displayName(pick.key)), el('span', 'gridpct', `${pick.pct}%`)),
            cell.setAttribute('aria-label', `${displayName(pick.key)}, picked by ${pick.pct}%`))
          : gridState.done
            ? (cell.append(el('span', 'muted small', `${gridState.answers?.[cellIndex]?.n ?? '?'} answers`)),
              cell.setAttribute('aria-label', `${row.label} and ${gridState.cols[columnIndex].label}: see the answers`))
            : (cell.append(el('span', 'gridplus', '+')),
              cell.setAttribute('aria-label', `${row.label} and ${gridState.cols[columnIndex].label}`)),
        pick && !gridState.done ? (cell.disabled = true) : (cell.onclick = () => openGridPick(cellIndex)),
        board.append(cell));
    }
  });
  const foot = el('div', 'gridfoot');
  if (gridState.done) {
    const shareButton = el('button', 'primary', 'Share');
    ((shareButton.type = 'button'),
      (shareButton.onclick = shareGrid),
      foot.append(
        el(
          'span',
          'muted small',
          `${gridState.players} player${gridState.players === 1 ? '' : 's'} today \xB7 tap a cell for its answers \xB7 a new grid at midnight UTC`,
        ),
        shareButton,
      ));
  } else
    foot.append(
      el(
        'span',
        'muted small',
        'Pick a fighter for each cell that fits its row and its column. Each fighter once. The rarer your pick, the better: lower rarity wins.',
      ),
    );
  const parts = [head, board, foot];
  (gridHelpOpen &&
    host.id === 'gridHost' &&
    parts.unshift(
      el(
        'p',
        'gridhelp',
        `Each row and column is a rule. Tap a cell and pick a fighter from the Pixelmon Battle roster that fits both. ${GUESSES} guesses for the day, right or wrong; each fighter in one cell only. The percentage is how many players picked the same one there: your rarity is the sum (an empty cell counts 100), so lower is better. Everyone gets the same grid, and a new one comes at midnight UTC. Usage rules (OU, Wins 50%+) use the usage stats as they were when the day's grid was made, counting fighter with 20 or more battles, so they can differ from the live Usage page.`,
      ),
    ),
    host.replaceChildren(...parts));
}
/**
 * The server's 'grid' message: keeps it, redraws every host, shakes the cell of a guess that did not fit, and says the score when
 * this message finishes the grid. The day of a finished grid is stored ('gridDone'; nothing in src/ reads it).
 * @param {object} nextGrid
 */
function onGrid(nextGrid) {
  const previousGrid = grid;
  ((grid = nextGrid), nextGrid.done && store.set('gridDone', nextGrid.day));
  for (const host of gridHosts()) renderGrid(host);
  if (nextGrid.last && !nextGrid.last.ok) {
    toast(`${displayName(nextGrid.last.key)} doesn't fit there.`);
    for (const host of gridHosts()) shake(host.querySelector(`[data-cell="${nextGrid.last.cell}"]`));
  }
  nextGrid.done &&
    previousGrid &&
    !previousGrid.done &&
    toast(`Done: ${nextGrid.picks.filter(Boolean).length}/9, rarity ${gridRarity(nextGrid)}.`);
}
/**
 * Opens the fighter picker (#gridPick) for a cell: the roster fighters not picked yet, filtered by the search box (60 at most);
 * choosing one sends a 'gridPick' message. Once the grid is done it lists the cell's answers instead, the most picked one marked.
 * @param {number} cellIndex  0-8, row by row
 */
function openGridPick(cellIndex) {
  const gridState = grid;
  if (!gridState) return;
  const row = gridState.rows[Math.floor(cellIndex / 3)],
    column = gridState.cols[cellIndex % 3];
  byId('gridPickTitle').textContent = `${row.label} + ${column.label}`;
  const pickedKeys = new Set(gridState.picks.filter(Boolean).map((pick) => pick.key)),
    answers = gridState.done ? gridState.answers?.[cellIndex] : null;
  ((byId('gridSearch').hidden = !!answers), (byId('gridSearch').value = ''));
  const renderList = () => {
    const query = byId('gridSearch').value.trim().toLowerCase(),
      keys = answers
        ? answers.keys
        : ROSTER.filter((key) => !pickedKeys.has(key) && (!query || displayName(key).toLowerCase().includes(query)));
    (byId('gridPickList').replaceChildren(
      ...keys.slice(0, 60).map((key) => {
        const option = el('button', 'gridopt' + (answers && key === answers.top ? ' top' : ''));
        return (
          (option.type = 'button'),
          option.append(monImage(key), el('span', '', displayName(key))),
          answers
            ? ((option.disabled = true), key === answers.top && (option.title = 'Picked most'))
            : (option.onclick = () => {
                ((byId('gridPick').hidden = true),
                  send({
                    t: 'gridPick',
                    cell: cellIndex,
                    key: key,
                  }));
              }),
          option
        );
      }),
    ),
      keys.length || byId('gridPickList').replaceChildren(el('p', 'muted', 'No fighters by that name.')));
  };
  ((byId('gridSearch').oninput = renderList),
    renderList(),
    (byId('gridPick').hidden = false),
    !answers && !matchMedia('(pointer: coarse)').matches && byId('gridSearch').focus());
}
/**
 * Shares the grid result: its number, score and rarity, a green or black square per cell, and the site address. Uses the share
 * sheet on touch devices, else copies it to the clipboard. Errors (a cancelled share) are ignored.
 */
async function shareGrid() {
  const gridState = grid;
  if (!gridState) return;
  const squares = [0, 1, 2].map((row) => [0, 1, 2].map((column) => (gridState.picks[row * 3 + column] ? '🟩' : '⬛')).join('')).join(`
`),
    text = `PB Grid #${gridState.n} \xB7 ${gridState.picks.filter(Boolean).length}/9 \xB7 rarity ${gridRarity(gridState)}
${squares}
${location.origin}`;
  try {
    navigator.share && matchMedia('(pointer: coarse)').matches
      ? await navigator.share({
          text: text,
        })
      : (await navigator.clipboard.writeText(text), toast('Copied: paste it in Discord.'));
  } catch {}
}
/** Draws the grid (or "Loading…") into the host with that id and asks the server for today's grid. */
const openGrid = (hostId) => {
  (renderGrid(byId(hostId)),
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
// ---------------------------------------------------------------- Higher or Lower (on the searching screen), the trophy room button
// The Higher or Lower game (hilo.js) on the searching screen. showHiLo(visible) shows or hides it and scrolls it into view.
const hiLo = createHiLo({
    host: byId('searchHilo'),
    el: el,
    img: monImage,
    INFO: INFO,
    ROSTER: ROSTER,
    store: store,
  }),
  showHiLo = (visible) => {
    const host = byId('searchHilo');
    ((host.hidden = !visible),
      (byId('searchHiloBtn').textContent = visible ? 'Hide Higher or Lower' : hiLo.label()),
      visible &&
        (hiLo.start(),
        requestAnimationFrame(() =>
          host.scrollIntoView({
            block: 'nearest',
            behavior: 'smooth',
          }),
        )));
  };
((byId('searchHiloBtn').onclick = () => showHiLo(byId('searchHilo').hidden)),
  (byId('gridPickClose').onclick = () => (byId('gridPick').hidden = true)));
// The trophy room asks the server ('trophies'; the answer goes to renderTrophyRoom). If the list still says "Loading…" after 8 s,
// an error replaces it.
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
// ---------------------------------------------------------------- my fighters
// Mastery tiers, highest first: a fighter at the server's nickname tier (me.nickTier, else Master) or higher may get a nickname.
const MASTERY_TIERS = ['Master', 'Platinum', 'Gold', 'Silver', 'Bronze'];
/**
 * The "my fighters" screen (#myStatsList), from me.mastery: species -> u (battles), k (K.O.s), w (wins), f (battles by format)
 * and m (uses by move). Sorted by #myStatsSort: k (K.O.s), kpb (K.O.s a battle), wr (win rate), else battles; ties by battles.
 * Each card: picture, name and nickname, types, mastery, the send-out shout (unlocked at Master mastery with three win stars),
 * the nickname button (sends 'nick'), the numbers, the formats played and the four most used moves with their share.
 */
function renderMyStats() {
  const masteryByKey = me.mastery || {},
    sortBy = byId('myStatsSort').value,
    fighters = Object.entries(masteryByKey)
      .filter(([key, stats]) => INFO[key] && stats.u > 0)
      .map(([key, stats]) => {
        // f, w and m are counted only since 31 October, so the win rate is wins over the battles in f (-1: none counted yet).
        const countedBattles = Object.values(stats.f || {}).reduce((sum, count) => sum + count, 0);
        return {
          k: key,
          m: stats,
          u: stats.u,
          ko: stats.k || 0,
          kpb: (stats.k || 0) / stats.u,
          wr: countedBattles ? (stats.w || 0) / countedBattles : -1,
          since: countedBattles,
        };
      });
  if (
    (fighters.sort(
      (a, b) =>
        (sortBy === 'k' ? b.ko - a.ko : sortBy === 'kpb' ? b.kpb - a.kpb : sortBy === 'wr' ? b.wr - a.wr || b.since - a.since : 0) ||
        b.u - a.u,
    ),
    (byId('myStatsNote').textContent = fighters.length
      ? `Every battle but practice counts. Wins, formats and moves are counted from 31 October. Reach ${me.nickTier || 'Master'} mastery with a fighter to give it a nickname.`
      : ''),
    !fighters.length)
  ) {
    byId('myStatsList').replaceChildren(el('p', 'muted', 'Play a battle and your fighters show up here.'));
    return;
  }
  byId('myStatsList').replaceChildren(
    ...fighters.map((fighter) => {
      const card = el('div', 'mscard'),
        head = el('div', 'mshead'),
        typeChips = el('span', 'types');
      for (const type of INFO[fighter.k].types || []) typeChips.append(typeChip(type));
      const nameBox = el('div', 'msname');
      (nameBox.append(
        el('b', '', me.nicks?.[fighter.k] ? `${me.nicks[fighter.k]} (${displayName(fighter.k)})` : displayName(fighter.k)),
        typeChips,
      ),
        head.append(monImage(fighter.k, isShinyOn(fighter.k), skinOn(fighter.k)), nameBox),
        markMastery(head, fighter.k));
      const mastery = masteryOf(fighter.m),
        canNickname = !!mastery && MASTERY_TIERS.indexOf(mastery[0]) <= MASTERY_TIERS.indexOf(me.nickTier || 'Master'),
        shout = shoutOf(fighter.k);
      if (shout) {
        const shoutUnlocked = mastery?.[0] === 'Master' && winStars(fighter.m.w) >= 3;
        nameBox.append(
          el(
            'div',
            'small ' + (shoutUnlocked ? 'msshout' : 'muted'),
            shoutUnlocked ? `\u{1F5E3} "${shout}"` : '🗣 Send-out shout: unlocks at Master mastery and ★★★',
          ),
        );
      }
      if (canNickname) {
        const nickButton = el('button', 'small msnick', me.nicks?.[fighter.k] ? '✎ Nickname' : '✎ Give a nickname');
        ((nickButton.onclick = () => {
          const nickname = prompt(
            `A nickname for ${displayName(fighter.k)} (up to 12 letters; empty to remove it):`,
            me.nicks?.[fighter.k] || '',
          );
          nickname != null &&
            send({
              t: 'nick',
              key: fighter.k,
              name: nickname,
            });
        }),
          nameBox.append(nickButton));
      }
      const numbers = el('div', 'msnums'),
        numberBox = (value, label) => {
          const box = el('div', 'msnum');
          return (box.append(el('b', '', value), el('span', '', label)), box);
        };
      (numbers.append(
        numberBox(String(fighter.u), fighter.u === 1 ? 'battle' : 'battles'),
        numberBox(fighter.wr < 0 ? '–' : `${Math.round(fighter.wr * 100)}%`, 'won'),
        numberBox(String(fighter.ko), fighter.ko === 1 ? 'K.O.' : 'K.O.s'),
        numberBox(fighter.kpb.toFixed(1), 'K.O.s a battle'),
      ),
        card.append(head, numbers));
      const formats = Object.entries(fighter.m.f || {}).sort((a, b) => b[1] - a[1]);
      formats.length && card.append(el('div', 'msfmt', formats.map(([formatId, count]) => `${formatName(formatId)} ${count}`).join(' · ')));
      const moves = Object.entries(fighter.m.m || {}).sort((a, b) => b[1] - a[1]),
        totalUses = moves.reduce((sum, [, count]) => sum + count, 0);
      if (moves.length) {
        const moveList = el('div', 'msmoves');
        for (const [move, uses] of moves.slice(0, 4)) {
          const row = el('div', 'msmove'),
            bar = el('i');
          ((bar.style.width = `${Math.round((100 * uses) / totalUses)}%`),
            row.append(noTranslateEl('span', '', move), el('span', 'msbar'), el('em', '', `${Math.round((100 * uses) / totalUses)}%`)),
            row.children[1].append(bar),
            moveList.append(row));
        }
        card.append(moveList);
      }
      return card;
    }),
  );
}
((byId('myStatsBtn').onclick = () => {
  (renderMyStats(), show('myStats'));
}),
  (byId('towerBtn').onclick = () => towerUI.open()));
// ---------------------------------------------------------------- solo modes: the Adventure button and the play page halves
/**
 * Adds the Adventure button once: in place of the solo page's "Play" label (#soloAdvCta), else after the Battle Tower button.
 * Its first press imports adventure/ow.js and makes the overworld (kept in adventure), then each press opens it. Called on the
 * server's welcome when the Adventure is open to the player, and below for ?adventure=1.
 */
function addAdvButton() {
  if (document.getElementById('advBtn')) return;
  const soloCta = document.getElementById('soloAdvCta'),
    button = el('button', soloCta ? 'solocta' : 'ghost', soloCta ? 'Play' : 'Adventure');
  ((button.id = 'advBtn'),
    soloCta ? soloCta.replaceWith(button) : byId('towerBtn').after(button),
    (button.onclick = async () => {
      ((adventure ||= (await import('/adventure/ow.js')).createAdventureUI({
        $: byId,
        show: show,
        sendMsg: (message) => send(message),
        toast: toast,
        me: () => me,
        engine: loadCurrentEngine,
        linkDiscord: () => startDiscordLink(),
        trainers: () =>
          TRAINERS.filter((trainer) => trainerOk(trainer.key, unlockProgress())).map((trainer) => ({
            key: trainer.key,
            name: trainer.name,
            face: faceUrl(trainer.key),
          })),
      })),
        adventure.open());
    }));
}
(new URLSearchParams(location.search).get('adventure') === '1' && addAdvButton(),
  byId('ticketsBtn') && (byId('ticketsBtn').onclick = () => ticketsUI.open()));
/**
 * Shows the Solo or the Online half of the play page (#builder data-split, #soloPane) and marks its tab; remembered in
 * localStorage 'pbr.split'. Any other value is ignored.
 * @param {string} half  'solo' or 'online'
 */
function playSplit(half) {
  if (!(half !== 'solo' && half !== 'online')) {
    ((byId('builder').dataset.split = half), (byId('soloPane').hidden = half !== 'solo'));
    for (const tab of byId('playSplit').querySelectorAll('[data-split]'))
      tab.setAttribute('aria-selected', String(tab.dataset.split === half));
    try {
      localStorage.setItem('pbr.split', half);
    } catch {}
  }
}
for (const tab of byId('playSplit').querySelectorAll('[data-split]')) tab.onclick = () => playSplit(tab.dataset.split);
// The solo page's cards press the button their data-click names. The Adventure card presses the Adventure button if there is
// one (not when the press was on that button or a link). The page opens on Solo with ?adventure=1, else on the remembered half.
for (const button of byId('soloPane').querySelectorAll('[data-click]')) button.onclick = () => byId(button.dataset.click)?.click();
((byId('soloAdv').onclick = (event) => {
  const advButton = document.getElementById('advBtn');
  event.target === advButton ||
    event.target.closest('a') ||
    (advButton ? advButton.click() : toast('The Adventure is not open right now.'));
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
// ---------------------------------------------------------------- team preview (pick which fighters to bring)
let teamPreview = null;
/**
 * The server's 'preview' message: both trainers see each other's team and pick the ones to bring. Keeps the offer as teamPreview
 * (plus chosen: the picked team indexes in order, sent, ends: when the time runs out, oppReady), leaves any battle and shows the
 * preview screen: their team, and your team as buttons that pick or drop.
 * @param {object} offer  id, mode, format, bring (how many to bring), endsIn (ms), picked (already sent), theirs ({name, mons})
 *   and mine ({mons, items, gimmick})
 */
function openTeamPreview(offer) {
  (game && leaveBattle(),
    (byId('endCard').hidden = true),
    (teamPreview = {
      ...offer,
      chosen: [],
      sent: offer.picked,
      ends: performance.now() + offer.endsIn,
      oppReady: false,
    }),
    (byId('pvInfo').textContent =
      `${MODE_NAMES[offer.mode] || 'Ranked'} ${formatName(offer.format)}: you both see each other's six. Bring ${offer.bring}; the other trainer doesn't see which until the battle.`),
    (byId('pvTheirName').textContent = `${offer.theirs.name}'s team`));
  const monCard = (key, extra) => {
    const card = el('div', 'pvmon'),
      text = el('span', 'pvtx'),
      types = el('div', 'types');
    for (const type of INFO[key]?.types || []) types.append(typeChip(type));
    return (text.append(el('b', '', displayName(key)), types), card.append(monImage(key), text), extra && card.append(extra), card);
  };
  (byId('pvTheirs').replaceChildren(...offer.theirs.mons.map((key) => monCard(key))),
    byId('pvMine').replaceChildren(
      ...offer.mine.mons.map((key, index) => {
        const button = el('button', 'pvmon pick');
        return (
          (button.type = 'button'),
          button.append(...monCard(key).childNodes, el('span', 'pvnum')),
          offer.mine.items?.[index] && button.append(heldItemIcon(offer.mine.items[index])),
          markMastery(button, key),
          (button.onclick = () => togglePreviewPick(index)),
          button
        );
      }),
    ),
    show('preview'),
    playSfx('clash', 0.5),
    renderTeamPreview(),
    tickPreviewClock());
}
/** Picks or drops your team member at an index; when enough are picked, a toast asks to drop one first. */
function togglePreviewPick(index) {
  if (!teamPreview || teamPreview.sent) return;
  const position = teamPreview.chosen.indexOf(index);
  if (position >= 0) teamPreview.chosen.splice(position, 1);
  else if (teamPreview.chosen.length < teamPreview.bring) teamPreview.chosen.push(index);
  else {
    toast(`Bring ${teamPreview.bring}: tap one of your picks to drop it first.`);
    return;
  }
  renderTeamPreview();
}
/** The preview's picks (numbered, the first one leads), the gimmick row when its member is picked, Ready and the status line. */
function renderTeamPreview() {
  const preview = teamPreview;
  if (!preview) return;
  [...byId('pvMine').children].forEach((button, index) => {
    const order = preview.chosen.indexOf(index);
    (button.classList.toggle('on', order >= 0),
      (button.querySelector('.pvnum').textContent = order >= 0 ? String(order + 1) : ''),
      button.querySelector('.pvnum').classList.toggle('lead', order === 0),
      (button.disabled = preview.sent));
  });
  const gimmick = preview.mine.gimmick,
    gimmickBrought = gimmick && preview.chosen.includes(gimmick.mon);
  ((byId('pvMegaRow').hidden = !gimmickBrought),
    gimmickBrought &&
      (byId('pvMegaTxt').textContent =
        `${gimmickName(preview.mine.mons[gimmick.mon], gimmickFormOf(preview.mine.mons[gimmick.mon], gimmick.form), 'Mega Evolve')}: ${displayName(preview.mine.mons[gimmick.mon])}`),
    (byId('pvGo').disabled = preview.sent || preview.chosen.length !== preview.bring),
    (byId('pvGo').textContent = preview.sent ? 'Ready ✓' : 'Ready'),
    (byId('pvState').textContent = preview.sent
      ? preview.oppReady
        ? 'Both ready: starting…'
        : 'Waiting for the other trainer…'
      : preview.oppReady
        ? 'The other trainer is ready.'
        : `Pick ${preview.bring - preview.chosen.length} more`));
}
/** The preview's countdown, every 250 ms while the preview screen shows. At 0 it locks the picks (sent) but sends nothing. */
function tickPreviewClock() {
  const preview = teamPreview;
  if (!preview || document.body.dataset.screen !== 'preview') return;
  const secondsLeft = Math.max(0, Math.ceil((preview.ends - performance.now()) / 1e3));
  ((byId('pvClock').textContent = `0:${String(secondsLeft).padStart(2, '0')}`),
    byId('pvClock').classList.toggle('warn', secondsLeft <= 10),
    secondsLeft === 0 && !preview.sent && ((preview.sent = true), renderTeamPreview()),
    setTimeout(tickPreviewClock, 250));
}
// Ready: sends 'pick' with the chosen team indexes (in order) and the gimmick member's index if it is brought and the box is ticked.
byId('pvGo').onclick = () => {
  const preview = teamPreview;
  if (!preview || preview.sent || preview.chosen.length !== preview.bring) return;
  preview.sent = true;
  const gimmick = preview.mine.gimmick;
  (send({
    t: 'pick',
    id: preview.id,
    mons: preview.chosen,
    mega: gimmick && preview.chosen.includes(gimmick.mon) && byId('pvMega').checked ? gimmick.mon : null,
  }),
    renderTeamPreview());
};
// ---------------------------------------------------------------- trophy room (medallions)
/**
 * A medallion drawing (SVG) in its level's colour, grey when locked. maxLevel is not used. Medallions of one level share their
 * gradient id (mg + level); the gradients are the same, so it does no harm.
 * @param {number} level  0 (locked) to the medallion's highest level
 * @param {number} maxLevel
 * @returns {HTMLElement}
 */
function medalIcon(level, maxLevel) {
  const medal = el('span', 'medal' + (level ? '' : ' locked')),
    color = level ? LEVEL_COLORS[Math.min(level, LEVEL_COLORS.length) - 1] : '#3a3766',
    gradientId = `mg${level}`;
  return (
    (medal.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="${gradientId}" cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity="${level ? 0.9 : 0.15}"/><stop offset=".38" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity=".6"/></radialGradient></defs><path d="M13 1h9l-4 17h-9zM26 1h9l3 17h-9z" fill="${level ? '#e3262f' : '#2a2850'}"/><path d="M17 1h5l-4 17h-5z" fill="${level ? '#ff6b72' : '#34315e'}"/><circle cx="24" cy="31" r="16" fill="#0b0a15"/><circle cx="24" cy="31" r="14" fill="url(#${gradientId})"/><circle cx="24" cy="31" r="10" fill="none" stroke="#0b0a15" stroke-opacity=".3" stroke-width="1.5"/><path d="M24 24l2 4.1 4.5.6-3.3 3.1.8 4.5-4-2.1-4 2.1.8-4.5-3.3-3.1 4.5-.6z" fill="${level ? '#fff' : '#4d4a80'}" fill-opacity="${level ? 0.92 : 1}"/></svg>`),
    medal
  );
}
/**
 * The server's 'trophies' answer: the trophy room. The completion ring and the medallion count on top, then the medallions by
 * group, each with its level pips, a bar to the next step and the next goal (or "Complete").
 * @param {object} stats  the player's lifetime stats (achievements.js reads them)
 * @param {number} fighterCount  some medallion steps depend on how many fighters the game has
 */
function renderTrophyRoom(stats, fighterCount) {
  const percent = Math.floor(completion(stats, fighterCount) * 1e3) / 10,
    ring = el('div', 'ring');
  (ring.style.setProperty('--p', percent), ring.append(el('b', '', `${percent}%`), el('span', 'muted small', 'complete')));
  const levels = ACHIEVEMENTS.reduce((sum, achievement) => sum + progress(achievement, stats, fighterCount).level, 0),
    maxLevels = ACHIEVEMENTS.reduce((sum, achievement) => sum + progress(achievement, stats, fighterCount).max, 0),
    summary = el('div');
  (summary.append(
    el('h2', '', `${levels} of ${maxLevels} medallions`),
    el('p', 'muted', 'Lifetime goals: they never reset. Every level you earn moves the room closer to 100%.'),
  ),
    byId('trophyHead').replaceChildren(ring, summary));
  const groups = [...new Set(ACHIEVEMENTS.map((achievement) => achievement.group))];
  byId('trophyList').replaceChildren(
    ...groups.map((group) => {
      const section = el('section', 'tgroup');
      section.append(el('h3', '', group));
      const cardGrid = el('div', 'tgrid');
      for (const achievement of ACHIEVEMENTS.filter((entry) => entry.group === group)) {
        const result = progress(achievement, stats, fighterCount),
          card = el('div', 'tcard' + (result.level === result.max ? ' maxed' : '')),
          bar = el('div', 'tbar'),
          fill = el('i');
        ((fill.style.width =
          result.next == null ? '100%' : `${Math.min(100, ((result.value - result.prev) / (result.next - result.prev)) * 100)}%`),
          bar.append(fill));
        const pips = el('div', 'pips');
        for (let i = 0; i < result.max; i++) {
          const pip = el('i');
          (i < result.level && (pip.style.background = LEVEL_COLORS[Math.min(i, LEVEL_COLORS.length - 1)]), pips.append(pip));
        }
        const textBox = el('div', 'ttxt');
        (textBox.append(
          el('b', '', achievement.name),
          el(
            'span',
            'small',
            result.next == null
              ? `Complete \xB7 ${achievement.text(result.prev, fighterCount)}`
              : `${result.text} \xB7 ${Math.min(result.value, result.next)}/${result.next}`,
          ),
          bar,
          pips,
        ),
          card.append(medalIcon(result.level, result.max), textBox),
          cardGrid.append(card));
      }
      return (section.append(cardGrid), section);
    }),
  );
}
byId('boardBack').onclick = () => show('builder');
// ---------------------------------------------------------------- searching for a battle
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
/** Shows the searching screen (with Higher or Lower) for a team's species keys (default: the team being built). */
function showSearching(mons) {
  (show('searching'), (searchStartedAt = Date.now()), renderSearching(mons), showHiLo(true));
}
/** The searching screen's team pictures, a random tip, then each second the format, the rank and the time searching. */
function renderSearching(mons = currentTeam().mons) {
  const run = ++searchRun;
  (byId('searchTeam').replaceChildren(...mons.map((key) => monImage(key, isShinyOn(key), skinOn(key)))),
    (byId('searchTip').textContent = SEARCH_TIPS[Math.floor(Math.random() * SEARCH_TIPS.length)]));
  // stops when the screen is hidden or a newer search started; a new tip every 6 s
  const tick = () => {
    if (byId('searching').hidden || run !== searchRun) return;
    const seconds = Math.floor((Date.now() - searchStartedAt) / 1e3);
    (byId('searchInfo').replaceChildren(
      el('span', 'schip', formatName(formatKey())),
      el('span', 'schip', mode === 'ranked' ? rankText(me.ladder[formatKey()], formatKey()) || 'Ranked' : 'Unranked'),
      el('b', 'stime', minutesText(seconds)),
    ),
      seconds &&
        seconds % 6 === 0 &&
        (byId('searchTip').textContent = SEARCH_TIPS[(SEARCH_TIPS.indexOf(byId('searchTip').textContent) + 1) % SEARCH_TIPS.length]),
      setTimeout(tick, 1e3));
  };
  tick();
}
// ---------------------------------------------------------------- the battle view: quality, 2D, 3D and the turned view
let game = null,
  lastBattleSetup = null,
  queuedTeam = null;
// ?q=low or ?q=high in the address sets the graphics quality (store 'quality'). Without a setting, light graphics (liteMode) are
// guessed: 'autoLite' (set after slow frames, see noteSlowFrame), else 4 cores or less, 4 GB or less, or Android with 6 GB or less.
const qualityParam = new URLSearchParams(location.search).get('q');
(qualityParam === 'low' || qualityParam === 'high') && store.set('quality', qualityParam);
let oddFrame = 0,
  liteMode = (() => {
    const quality = store.get('quality', null);
    return quality
      ? quality === 'low'
      : store.get('autoLite', false)
        ? true
        : (navigator.hardwareConcurrency || 8) <= 4 ||
          (navigator.deviceMemory || 8) <= 4 ||
          (/Android/.test(navigator.userAgent) && (navigator.deviceMemory || 8) <= 6);
  })();
// renderScale: the 2D view's drawing scale. useTurnedView: the turned view for upright phones (never: TURNED_VIEW_ENABLED is false,
// so setRender's makeTurnedView branch, turnedViewHeight and the turned half of onViewportResize never run).
const renderScale = () => {
    const quality = store.get('quality', null);
    if (quality === 'low') return 0.5;
    if (quality === 'high') return 1;
    if (store.get('autoLite', false)) return 0.5;
    const weakDevice = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4,
      smallScreen = Math.min(screen.width, screen.height) * devicePixelRatio < 1300;
    return weakDevice || smallScreen ? 0.5 : 1;
  },
  TURNED_VIEW_ENABLED = false,
  useTurnedView = () => TURNED_VIEW_ENABLED && innerWidth <= 700 && innerHeight > innerWidth * 1.15;
// ?3d=1 in the address turns the 3D view on (store 'view3d'). isOverworld25D: the adventure's 2.5D look (localStorage 'pbr.hl25').
/[?&]3d=1\b/.test(location.search) && store.set('view3d', true);
const wants3d = () => store.get('view3d', false),
  isOverworld25D = () => {
    try {
      return JSON.parse(localStorage.getItem('pbr.hl25') || 'false');
    } catch {
      return false;
    }
  };
// view3dImport: the import of view3d/index.js. view3d: the 3D view on screen (also window.pb3d, for debugging).
let view3dImport = null,
  view3d = null;
const dispose3dView = () => {
  const oldView = view3d;
  ((view3d = null), oldView?.dispose?.());
};
/**
 * Loads view3d/index.js and puts a 3D view over the battle canvas. match.tok3d counts view changes: a view that finishes loading
 * after another change, or for a battle no longer on screen, is thrown away. If it fails, the battle goes back to 2D.
 * @param {object} match  the battle being played or watched (game)
 * @param {object} viewOptions  the view's options (banner text, viewer, winner, scale, plates)
 */
async function start3dView(match, viewOptions) {
  const token = (match.tok3d = (match.tok3d || 0) + 1);
  try {
    const view3dModule = await (view3dImport ||= import('/view3d/index.js'));
    if (!view3dModule.supported()) return;
    const view = await view3dModule.make3DView(byId('c'), match.b, match.E, {
      ...viewOptions,
      camera: match.cam3d || 'chase',
      cardsOnly: !!match.cards3d,
    });
    if (game !== match || match.tok3d !== token || !match.view3d) {
      (view.dispose(), game === match && match.tok3d === token && setRender(match));
      return;
    }
    (dispose3dView(), (view3d = match.render = view), (window.pb3d = view));
  } catch (error) {
    (console.warn('[3d] back to 2D:', error), game === match && match.tok3d === token && ((match.view3d = false), setRender(match)));
  }
}
// The battle's view as text ('2d' or '3d-<camera>', '-lite' on light graphics); sent with the 'hash' checks.
const viewModeLabel = (match) => (match.render?.is3d ? `3d-${match.render.camera?.() || 'chase'}` : '2d') + (liteMode ? '-lite' : '');
// An empty function that nothing calls.
function unusedNoop() {}
/**
 * Makes the battle's view on #c: the turned view on upright phones (never, see useTurnedView), else the 2D view, then a 3D view
 * over it if wanted and the engine can (not in doubles). Adventure battles use 3D when the overworld's 2.5D look is on (cards
 * only), with the broadcast camera; other battles use store 'view3d' and 'cam3d' (default chase).
 * @param {object} match
 */
function setRender(match) {
  (match.render?.dispose?.(), dispose3dView(), (match.tok3d = (match.tok3d || 0) + 1));
  const engine = match.E,
    turned = useTurnedView() && !!engine.makeTurnedView,
    viewOptions = {
      bannerText: () => match.bannerText,
      viewer: () => (match.replay ? -1 : match.side),
      winner: () => match.ended?.winner,
    },
    bottomSide = match.side < 0 ? 0 : match.side;
  ((match.turned = turned ? (bottomSide === 0 ? -Math.PI / 2 : Math.PI / 2) : 0),
    document.body.classList.toggle('tallplay', turned),
    turned
      ? (match.render = engine.makeTurnedView(byId('c'), match.b, {
          ...viewOptions,
          bottom: bottomSide,
          height: turnedViewHeight(),
        }))
      : (match.render = engine.makeView(byId('c'), match.b, {
          ...viewOptions,
          scale: renderScale(),
          plates: () => innerWidth > 700,
        })),
    match.local?.adv &&
      match.view3d === void 0 &&
      ((match.view3d = isOverworld25D()), (match.cards3d = match.view3d), (match.cam3d = 'broadcast')),
    (match.view3d ??= wants3d()),
    (match.cam3d ??= store.get('cam3d', 'chase')),
    !turned &&
      !match.dbl &&
      engine.makeBridge3D &&
      match.view3d &&
      start3dView(match, {
        ...viewOptions,
        scale: renderScale(),
        plates: () => innerWidth > 700,
      }),
    (match.tall = turned));
}
// The turned view's canvas height (in its 1080-wide drawing space) that fits between the stage bar and the controls: at least 40%
// of the screen. The observer below and onViewportResize keep it fitted; onViewportResize also switches between the views.
const turnedViewHeight = () => {
  const stageWidth = byId('stage').clientWidth || innerWidth,
    barHeight = document.querySelector('#battle .stagebar')?.offsetHeight || 40,
    controlsHeight = byId('controls').hidden ? 0 : byId('controls').offsetHeight,
    viewportHeight = window.visualViewport?.height || innerHeight,
    canvasHeight = Math.max(viewportHeight * 0.4, viewportHeight - barHeight - controlsHeight - 2);
  return Math.round((1080 * canvasHeight) / stageWidth);
};
new ResizeObserver(() => {
  const match = game;
  if (match?.tall && match.render?.resize) {
    const height = turnedViewHeight();
    Math.abs(height - byId('c').height) > 4 && match.render.resize(height);
  }
}).observe(byId('controls'));
const onViewportResize = () => {
  const match = game;
  !match?.b ||
    !match.render ||
    (useTurnedView() !== !!match.tall
      ? (setRender(match), match.side >= 0 && buildBench())
      : match.tall && match.render.resize?.(turnedViewHeight()));
};
(addEventListener('resize', onViewportResize), window.visualViewport?.addEventListener('resize', onViewportResize));
// ---------------------------------------------------------------- starting a battle
const READY_ANYWAY_MS = 3e4;
/**
 * Starts a battle: online (the server's 'match'), local (tower, dojo, adventure) or a replay. Makes the game object (id, side: -1
 * when watching, me: own seat, teams, inputs by frame, upTo: the frame the server has reached, the wishes not yet confirmed,
 * ended, resyncs, ...), sends the player's settings that differ from the defaults (auto-attack off, auto-guard off, manual on),
 * shows the battle screen and the VS screen,
 * says 'ready' to the server, loads the engine and assets (3 tries), builds the battle, its view and its sound, and the YOU tag.
 * @param {object} setup  the match message: id, side, me, teams, format, mode, arena, seed, inputs, upTo, startIn, rejoin, replay,
 *   local, series, bundle, random, quiet
 * @param {object} [preloadedEngine]  an engine already loaded (replays)
 */
async function startGame(setup, preloadedEngine) {
  game?.audio?.stop();
  const resyncs = game?.id === setup.id ? game.resyncs : resyncCount(setup.id),
    keptView =
      game?.id === setup.id
        ? {
            view3d: game.view3d,
            cam3d: game.cam3d,
          }
        : {};
  ((lastMatchId = setup.id),
    (game = {
      id: setup.id,
      side: setup.side,
      me: setup.me ?? setup.side,
      b: null,
      teams: setup.teams,
      inputs: new Map(),
      upTo: setup.upTo || 0,
      wantSwitch: null,
      wantMega: false,
      ended: null,
      post: 0,
      format: setup.format,
      lk: formatKey(setup.format, !!setup.random),
      resyncs: resyncs,
      ...keptView,
      // after a rejoin, desyncs up to the frame the battle was at are ignored (onDesync)
      quietTo: (setup.rejoin && setup.upTo) || 0,
      replay: setup.replay || null,
      local: setup.local || null,
      series: setup.series || null,
      // every input of a local battle (handleLocalMessage), handed on with the result (endLocalBattle)
      all: [],
    }),
    (game.seat = setup.me ?? setup.side),
    (game.mine = setup.side >= 0 ? setup.teams[setup.me ?? setup.side] : null),
    (game.dbl = !!setup.teams[0]?.slots),
    (game.ffa = setup.format === 'ffa'),
    (game.slots = game.mine?.slots || [0]),
    (game.spot = game.slots[0]),
    (game.aim = {}),
    setup.side >= 0 &&
      !setup.local &&
      // kept for "play again"; Pick 4 keeps the whole team that was queued, not the four that were brought
      (lastBattleSetup = {
        format: setup.format,
        team:
          setup.format === 'pick4' && queuedTeam?.mons.length > (game.mine?.mons.length || 0)
            ? queuedTeam
            : setup.format === 'pick4' &&
                lastBattleSetup?.format === 'pick4' &&
                lastBattleSetup.team.mons.length > (game.mine?.mons.length || 0)
              ? lastBattleSetup.team
              : game.mine,
        mode: setup.mode || 'ranked',
        level: setup.mode === 'practice' ? setup.teams.find((team) => team.bot)?.level : void 0,
        random: !!setup.random,
      }));
  for (const input of setup.inputs || []) addInput(input);
  // The adventure has its own auto-attack, auto-guard and manual settings ('advAutoAtk', ...), falling back to the main ones.
  // In adventure doubles they are sent for the first slot only.
  const setting = (advKey, key, fallback) =>
      setup.local?.adv ? store.get('adv' + advKey, store.get(key, fallback)) : store.get(key, fallback),
    settingSlots = setup.local?.adv && game.dbl ? game.slots.slice(0, 1) : game.slots;
  if (setup.side >= 0 && !setup.replay && !setting('AutoAtk', 'autoAtk', true))
    for (const slot of settingSlots)
      send({
        t: 'input',
        kind: 'autoatk',
        on: false,
        ...(game.dbl
          ? {
              slot: slot,
            }
          : {}),
      });
  if (setup.side >= 0 && !setup.replay && !setting('AutoGuard', 'autoGuard', true))
    for (const slot of settingSlots)
      send({
        t: 'input',
        kind: 'autoguard',
        on: false,
        ...(game.dbl
          ? {
              slot: slot,
            }
          : {}),
      });
  if (setup.side >= 0 && !setup.replay && !setup.rejoin && setting('Manual', 'manualDefault', false))
    for (const slot of settingSlots)
      (((game.manualWish ||= {})[game.dbl ? slot : 0] = true),
        send({
          t: 'input',
          kind: 'manual',
          on: true,
          ...(game.dbl
            ? {
                slot: slot,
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
    (byId('replayBar').hidden = !setup.replay),
    byId('stage').classList.remove('dim'),
    (byId('controls').hidden = setup.side < 0),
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
  const match = game;
  match.startAt = setup.startIn == null ? null : performance.now() + setup.startIn;
  // Adventure trainers not in MAJOR_TRAINER are "plain": no VS screen, a banner when the battle is ready (advBanner).
  // Wild battles, plain trainers and quiet starts hide the VS screen; a rejoin shows "reconnecting" instead.
  const advTrainer = setup.local?.adv && setup.local.trainer,
    isMajorTrainer = !!advTrainer && MAJOR_TRAINER.test(advTrainer.id || '');
  (setup.local && (setup.local.plain = !!advTrainer && !isMajorTrainer),
    (setup.quiet || setup.local?.wild || setup.local?.plain) && (byId('vs').hidden = true),
    setup.local?.plain
      ? (game.advBanner = setup)
      : setup.rejoin
        ? ((byId('vs').hidden = true), (byId('reconnect').hidden = false))
        : renderVsIntro(setup));
  // 'ready' is sent once the battle is loaded, and again every 5 s until the server sends the start time ('go' sets startAt).
  // A battle still loading after READY_ANYWAY_MS in a visible tab says ready anyway, and reports it.
  const sayReady = () => {
    game !== match ||
      match.side < 0 ||
      match.replay ||
      match.startAt != null ||
      ((match.readyWanted = true),
      send({
        t: 'ready',
        id: setup.id,
      }));
  };
  match.side >= 0 &&
    !match.replay &&
    !setup.rejoin &&
    !setup.local &&
    ((match.readyEarly = setTimeout(() => {
      game === match &&
        !match.b &&
        !document.hidden &&
        (reportError(`battle still loading after ${READY_ANYWAY_MS / 1e3} s: said ready anyway`), sayReady());
    }, READY_ANYWAY_MS)),
    (match.readyAgain = setInterval(() => {
      if (game !== match || match.startAt != null) {
        clearInterval(match.readyAgain);
        return;
      }
      match.readyWanted && sayReady();
    }, 5e3)));
  // Loads the engine and the battle's assets, trying 3 times 1.5 s apart. Then it reports the error (with the first file:line of
  // the stack): a replay closes, a battle reloads the page.
  let engine;
  for (let attempt = 0; ; attempt++)
    try {
      ((engine = preloadedEngine || (setup.bundle ? await loadEngine(setup.bundle) : await loadCurrentEngine())),
        await Promise.all([
          engine.loadRankedAssets(battleKeysOf(engine, setup.teams)),
          engine.loadTrainers(setup.teams.map((team) => (team.doll ? team : team.trainer))),
          engine.loadArena(setup.arena),
        ]));
      break;
    } catch (error) {
      if (game !== match) return;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
      if (
        (reportError(
          `battle failed to load: ${error?.message || error}${
            (error?.stack || '')
              .split(
                `
`,
              )
              .map((line) => line.trim())
              .find((line) => /\.js:\d+/.test(line))
              ?.replace(/^at /, ' @ ')
              .slice(0, 140) || ''
          }`,
        ),
        match.replay)
      ) {
        (leaveBattle(), closeReplay(), toast('The replay did not load. Check your connection and try again.'));
        return;
      }
      (notice('Loading the battle failed. Reconnecting…', 0), setTimeout(() => location.reload(), 1500));
      return;
    }
  if (game !== match) return;
  ((match.E = engine),
    (match.b = engine.createBattle(await engine.loadRankedAssets([]), setup.seed, setup.teams, setup.arena)),
    calmCamera(match.b),
    match.local?.dojo && dojo.setup(match));
  try {
    setRender(match);
  } catch (error) {
    reportError(`battle view failed: ${error?.message || error}`);
  }
  if (
    // ?advdebug=1: window.__advBattle is the adventure battle and window.__advQuit() gives it up. A roaming legend flees after 15 s
    // unless a ball is in the air (onCatchResult).
    (match.local?.adv && /[?&]advdebug=1/.test(location.search) && (window.__advBattle = match.b),
    match.local?.adv &&
      /[?&]advdebug=1/.test(location.search) &&
      (window.__advQuit = () => {
        game === match &&
          match.b &&
          !match.ended &&
          endLocalBattle(match, {
            surrender: match.side,
          });
      }),
    match.local?.adv &&
      match.local.wild?.kind === 'roam' &&
      setTimeout(() => {
        game === match &&
          match.b &&
          !match.ended &&
          !onCatchResult &&
          (toast(`${match.local.wild.key[0].toUpperCase() + match.local.wild.key.slice(1)} fled!`),
          endLocalBattle(match, {
            surrender: match.side,
          }));
      }, 15e3),
    match.local?.adv)
  ) {
    const trainer = match.local.trainer,
      trainerId = trainer?.id || '';
    // the adventure music, the first track that exists: wild, gym or league, rival, calm trainers, else the trainer theme
    match.b.advTrack = match.local.wild
      ? ['battle_wild']
      : trainer?.gym || /^leader_|^elite|^league_|champion/.test(trainerId)
        ? ['battle_leader', 'battle_trainer']
        : /^rival_/.test(trainerId)
          ? ['battle_rival', 'battle_trainer']
          : /^calm_/.test(trainerId)
            ? ['battle_harness', 'battle_trainer']
            : ['battle_trainer'];
  }
  try {
    match.audio = battleAudio(match.b);
  } catch {
    match.audio = {
      startMusic() {},
      update() {},
      ko() {},
      stop() {},
    };
  }
  (clearTimeout(match.readyEarly), match.side >= 0 && !match.replay && sayReady(), scheduleStart(match), (byId('note').textContent = ''));
  // The YOU tag: your side (or seat colour in a free-for-all), else PREVIEW, REPLAY or WATCHING with the trainer names. Phones held
  // upright get the "turn your phone" hint until it is dismissed ('rotOk').
  const youTag = byId('youTag');
  ((youTag.hidden = false),
    (youTag.className = `youtag ${match.side === 0 ? 'left' : match.side === 1 ? 'right' : 'watch'}`),
    !match.ffa && (match.side === 0 || match.side === 1)
      ? youTag.replaceChildren(
          match.side === 0 ? '◀ YOU' : 'YOU',
          el('span', 'ytside', match.side === 0 ? ' · left side' : ' · right side'),
          match.side === 1 ? ' ▶' : '',
        )
      : (youTag.textContent =
          match.ffa && match.side >= 0
            ? `YOU \xB7 ${['red', 'blue', 'green', 'yellow'][setup.me ?? 0]}`
            : match.side === 0
              ? '◀ YOU · left side'
              : match.side === 1
                ? 'YOU · right side ▶'
                : match.replay?.preview
                  ? `PREVIEW \xB7 ${match.replay.preview.name}`
                  : `${match.replay ? 'REPLAY' : 'WATCHING'} \xB7 ${sideName(match.teams, 0)} vs ${sideName(match.teams, 1)}`),
    (byId('reconnect').hidden = !setup.rejoin),
    match.side >= 0 ? buildBench() : (byId('controls').hidden = true),
    (byId('watchLeave').hidden = !(match.side < 0 && !match.replay)),
    document.body.classList.toggle('sideplay', match.side >= 0 && !match.replay && (!match.dbl || match.ffa)),
    document.body.classList.toggle('ffaplay', !!match.ffa),
    document.body.classList.toggle('watching', match.side < 0 && !match.replay),
    innerWidth <= 700 &&
      innerHeight > innerWidth &&
      !match.turned &&
      !match.ffa &&
      !store.get('rotOk', false) &&
      (byId('rotateHint').hidden = false),
    (lastFrameAt = performance.now()),
    (pendingFrameMs = 0));
}
byId('rotateOk').onclick = () => {
  ((byId('rotateHint').hidden = true), store.set('rotOk', true));
};
// ---------------------------------------------------------------- full screen
// No long-press menu on the battle controls and court, and no pinch gestures on the battle screen (Safari's gesture events).
const canFullscreen = !!document.fullscreenEnabled;
document.addEventListener('contextmenu', (event) => {
  event.target.closest?.('#controls, #stage, .pad') && event.preventDefault();
});
for (const gesture of ['gesturestart', 'gesturechange'])
  document.addEventListener(
    gesture,
    (event) => {
      document.body.dataset.screen === 'battle' && event.preventDefault();
    },
    {
      passive: false,
    },
  );
// iPhone Safari has no full screen API: full screen only from an app on the home screen.
const needsHomeScreenForFullscreen =
  !canFullscreen &&
  /iP(hone|ad|od)/.test(navigator.userAgent) &&
  !navigator.standalone &&
  !matchMedia('(display-mode: standalone)').matches;
/** Goes full screen and locks the screen sideways where the browser can; failures are ignored. */
async function enterFullscreen() {
  try {
    (await document.documentElement.requestFullscreen({
      navigationUI: 'hide',
    }),
      await screen.orientation?.lock?.('landscape').catch(() => {}));
  } catch {}
}
const autoFullscreenOn = () => canFullscreen && store.get('autoFull', false);
/**
 * With the "full screen in battle" setting ('autoFull'), goes full screen for a battle. A browser that needs a user gesture
 * refuses; then the first tap or key press (once, autoFullscreen.armed) goes full screen if a battle is still on.
 */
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
        const enterOnInput = () => {
          ((autoFullscreen.armed = false),
            removeEventListener('pointerdown', enterOnInput, true),
            removeEventListener('keydown', enterOnInput, true),
            game && autoFullscreenOn() && !document.fullscreenElement && enterFullscreen());
        };
        ((autoFullscreen.armed = true),
          addEventListener('pointerdown', enterOnInput, true),
          addEventListener('keydown', enterOnInput, true));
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
/** In full screen: --fsbelow, the height the controls and replay bar take under the court; removed outside full screen. */
function fitFull() {
  if (!document.fullscreenElement) {
    document.body.style.removeProperty('--fsbelow');
    return;
  }
  if (document.body.dataset.screen !== 'battle' || (byId('controls').hidden && byId('replayBar').hidden)) return;
  const mainBox = document.querySelector('main').getBoundingClientRect(),
    stageBox = byId('stage').getBoundingClientRect(),
    below = `${Math.ceil(mainBox.height - stageBox.height) + 2}px`;
  document.body.style.getPropertyValue('--fsbelow') !== below && document.body.style.setProperty('--fsbelow', below);
}
// fitFull runs (at most once a frame) when the controls, the replay bar, the stage bar or the window change size.
{
  let frameRequest = 0;
  const observer = new ResizeObserver(() => {
    (cancelAnimationFrame(frameRequest), (frameRequest = requestAnimationFrame(fitFull)));
  });
  for (const id of ['controls', 'replayBar']) observer.observe(byId(id));
  (observer.observe(document.querySelector('#battle .stagebar')),
    addEventListener('resize', () => {
      (cancelAnimationFrame(frameRequest), (frameRequest = requestAnimationFrame(fitFull)));
    }));
}
// ---------------------------------------------------------------- the start, the clock and the VS screen
/** Once the battle is built and its start time known (startAt), hides the VS screen and starts the music at that time (once). */
function scheduleStart(match) {
  if (!match.b || match.startAt == null || match.begun) return;
  match.begun = true;
  const begin = () => {
    game === match && ((byId('vs').hidden = true), match.audio.startMusic());
  };
  performance.now() >= match.startAt ? begin() : setTimeout(begin, match.startAt - performance.now());
}
/**
 * A best of 3's score: games won by each side ("1-0"), titled with the game number.
 * @param {object} series  game, bestOf, score: [side 0, side 1]
 * @param {string} className
 * @param {string} [prefix]  text before the score
 * @returns {HTMLElement}
 */
function seriesScore(series, className, prefix = '') {
  const score = el('span', className, prefix);
  return (
    (score.title = `Game ${series.game} of ${series.bestOf} \xB7 games won`),
    score.append(el('b', 's0', String(series.score[0])), '-', el('b', 's1', String(series.score[1]))),
    score
  );
}
/** Sets a clock element's text (only when it changes), with the series score in front in a best of 3. */
function setClock(clock, text) {
  const series = game?.series,
    key = series ? `${series.score}|${text}` : text;
  clock.dataset.key !== key &&
    ((clock.dataset.key = key), series ? clock.replaceChildren(seriesScore(series, 'series'), text) : (clock.textContent = text));
}
/**
 * The VS screen before a battle: each side's trainer faces (or the wild Pokémon), names with league tags, cup and season emblems,
 * rank, and team (your own team's pictures; the others as balls). A free-for-all shows four seats. Then the format line, the quick
 * chat bar, a clash sound and a countdown (Loading… / Waiting for everyone / 3, 2, 1 / FIGHT!) updated every 50 ms.
 * @param {object} setup  the match message (see startGame)
 */
function renderVsIntro(setup) {
  const vsScreen = byId('vs'),
    sideBox = (side) => {
      const sideTeams = setup.teams.filter((team, index) => (team.side ?? index) === side && !team.ghost),
        isMine = side === setup.side,
        box = el('div', `iside s${side}`);
      if (
        !isMine &&
        sideTeams.length >= 1 &&
        sideTeams.every((team) => team.boons?.includes('wild')) &&
        (INFO[sideTeams[0].mons[0]] || setup.local?.adv)
      ) {
        const wildKey = sideTeams[0].mons[0],
          picture = monImage(wildKey);
        (picture.classList.add('face', 'wildface'), picture.tagName === 'IMG' && (picture.fetchPriority = 'high'));
        const wildFaces = el('div', 'ifaces');
        return (
          wildFaces.append(picture),
          box.append(wildFaces, el('div', 'iname', INFO[wildKey]?.name || sideTeams[0].name || ''), el('div', 'istand', '')),
          box
        );
      }
      const faces = el('div', 'ifaces');
      for (const team of sideTeams) {
        const face = new Image();
        ((face.src = faceUrl(team.trainer || (side ? 'blue' : 'red'))),
          (face.className = 'face'),
          (face.alt = ''),
          applyFrame(face, team.look),
          dollFaceOn(face, team.doll),
          faces.append(face));
      }
      sideTeams.length === 1 && ITEM[sideTeams[0].look?.intro]?.css && (box.style.background = ITEM[sideTeams[0].look.intro].css);
      const monRow = el('div', 'imons');
      for (const team of sideTeams)
        (team.intro || team.mons).forEach((key) =>
          monRow.append(
            isMine && (team === setup.teams[setup.me ?? setup.side] || sideTeams.length > 1)
              ? monImage(key, !!team.shiny?.[team.mons.indexOf(key)], team.skin?.[team.mons.indexOf(key)])
              : el('i', 'ball'),
          ),
        );
      isMine && box.append(el('span', 'you', sideTeams.length > 1 ? 'YOUR TEAM' : 'YOU'));
      // your best season emblem (the highest tier), or the one the server sends for the opponent
      const emblem = isMine
          ? (me.emblems || []).reduce(
              (best, candidate) => (!best || TIERS.indexOf(candidate.tier) > TIERS.indexOf(best.tier) ? candidate : best),
              null,
            )
          : setup.opp?.emblem,
        nameBox = el('div', 'iname'),
        names = el('span', '', sideTeams.map((team) => team.name).join(' & '));
      return (
        sideTeams.length === 1 && applyNameColor(names, sideTeams[0].look),
        nameBox.append(names),
        appendLeagueTags(nameBox, sideTeams),
        sideTeams.length === 1 && appendCupEmblems(nameBox, isMine ? me.trophies : setup.opp?.trophies),
        emblem && sideTeams.length === 1 && nameBox.append(tierEmblem(emblem)),
        box.append(
          faces,
          nameBox,
          el(
            'div',
            'istand',
            (setup.mode && setup.mode !== 'ranked') || sideTeams.length > 1
              ? ''
              : rankText(isMine ? me.ladder[formatKey(setup.format, !!setup.random)] : setup.opp, formatKey(setup.format, !!setup.random)),
          ),
          monRow,
        ),
        box
      );
    };
  ((vsScreen.className = 'vs intro'), (vsScreen.hidden = false));
  const formatLine = el(
    'div',
    'iformat',
    setup.local?.dojo
      ? 'Dojo · practice, nothing counts'
      : setup.local?.adv
        ? setup.local.trainer
          ? `${setup.local.trainer.cls ? setup.local.trainer.cls + ' ' : ''}${setup.local.trainer.name}${setup.local.trainer.gym ? ' · Gym battle' : ''}`
          : `Wild ${setup.teams[1]?.name?.replace(/^Wild /, '') || ''} \xB7 Lv. ${setup.local.wild?.level ?? ''}${setup.local.wild?.shiny ? ' · ✨ Shiny!' : ''}`
        : setup.local
          ? `Battle Tower \xB7 Floor ${setup.local.floor}${setup.local.boss ? ' · Boss' : ''} \xB7 ${formatName(setup.format)}`
          : `${catchEvolveLabel(setup) || `${MODE_NAMES[setup.mode] || 'Ranked'} ${formatName(setup.format)}`}${setup.arena ? ` \xB7 ${arenaName(setup.arena)}` : ''}`,
  );
  setup.series && formatLine.append(' · ', seriesScore(setup.series, 'iseries', `Game ${setup.series.game} \xB7 `));
  // a free-for-all seat: face framed in the seat's colour, name and team (an anonymous player shows no own portrait or name colour)
  const seatBox = (seat) => {
    const team = setup.teams[seat],
      isMine = seat === setup.me && setup.side >= 0,
      box = el('div', `iside iseat q${seat}`),
      face = new Image();
    ((face.src = faceUrl(team.trainer || 'red')),
      (face.className = 'face'),
      (face.alt = ''),
      (face.style.borderColor = SEAT_COLORS[seat]),
      applyFrame(face, team.look),
      team.anon || dollFaceOn(face, team.doll));
    const faces = el('div', 'ifaces');
    faces.append(face);
    const nameBox = el('div', 'iname'),
      name = el('span', '', team.name);
    (team.anon || applyNameColor(name, team.look), nameBox.append(name));
    const monRow = el('div', 'imons');
    return (
      team.mons.forEach((key, index) => monRow.append(isMine ? monImage(key, !!team.shiny?.[index], team.skin?.[index]) : el('i', 'ball'))),
      isMine && box.append(el('span', 'you', 'YOU')),
      box.append(faces, nameBox, monRow),
      box
    );
  };
  (vsScreen.classList.toggle('ffa', setup.format === 'ffa'),
    setup.format === 'ffa'
      ? vsScreen.replaceChildren(
          formatLine,
          seatBox(0),
          el('div', 'vsmark', 'VS'),
          seatBox(1),
          seatBox(2),
          seatBox(3),
          el('div', 'icount', ''),
        )
      : vsScreen.replaceChildren(formatLine, sideBox(0), el('div', 'vsmark', 'VS'), sideBox(1), el('div', 'icount', '')),
    canQuickChat(setup) && vsScreen.append(makeSayBar('pre', setup)),
    setTimeout(() => playSfx('clash', 0.7), 450));
  // the countdown, every 50 ms while the VS screen shows; reading offsetWidth restarts the 'beat' animation on each new text
  const tickCountdown = () => {
    if (vsScreen.hidden) return;
    const startAt = game?.startAt,
      secondsLeft = startAt == null ? null : Math.ceil((startAt - performance.now()) / 1e3),
      countdown = vsScreen.querySelector('.icount'),
      text =
        secondsLeft == null
          ? game?.b
            ? setup.teams.some((team) => team.bot) && setup.teams.filter((team) => !team.bot).length < 2
              ? 'Get ready…'
              : 'Waiting for everyone to load…'
            : 'Loading…'
          : secondsLeft >= 1 && secondsLeft <= 3
            ? String(secondsLeft)
            : secondsLeft <= 0
              ? game?.b
                ? 'FIGHT!'
                : 'Get ready…'
              : '';
    (countdown.classList.toggle('wait', secondsLeft == null),
      countdown.textContent !== text &&
        ((countdown.textContent = text), countdown.classList.remove('beat'), countdown.offsetWidth, countdown.classList.add('beat')),
      setTimeout(tickCountdown, 50));
  };
  tickCountdown();
}
// ---------------------------------------------------------------- quick chat (phrases before and after a battle)
// canQuickChat: the setting is on, the player takes part, online (not local, not a replay), the mode and format allow it, and the
// other side is not wild.
const isQuickChatOn = () => store.get('quickChat', true),
  canQuickChat = (setup) =>
    isQuickChatOn() &&
    setup.side >= 0 &&
    !setup.local &&
    !setup.replay &&
    sayAllowed(setup.mode, setup.format) &&
    !setup.teams.some((team, index) => (team.side ?? index) !== setup.side && team.boons?.includes('wild'));
/**
 * The quick chat buttons of a phase: the player's picked phrases (store 'sayPicks'). A press sends 'say' (the phrase's index) and
 * shows it as your own. SAY_MAX presses per phase; after each, the buttons wait 700 ms.
 * @param {string} phase  'pre' or 'post'
 * @param {object} setup  the battle (id, side, me)
 * @returns {HTMLElement}
 */
function makeSayBar(phase, setup) {
  const bar = el('div', 'saybar');
  let sendsLeft = SAY_MAX;
  return (
    sayPicks(store.get('sayPicks', null), phase).forEach((phraseIndex) => {
      const chip = el('button', 'saychip', PHRASES[phase][phraseIndex]);
      ((chip.type = 'button'),
        (chip.onclick = () => {
          if (!(sendsLeft <= 0 || game?.id !== setup.id)) {
            (sendsLeft--,
              send({
                t: 'say',
                id: setup.id,
                p: phraseIndex,
              }),
              showSay(
                {
                  from: setup.me ?? setup.side,
                  phase: phase,
                  p: phraseIndex,
                },
                true,
              ));
            for (const barButton of bar.children) barButton.disabled = true;
            sendsLeft > 0 &&
              setTimeout(() => {
                for (const barButton of bar.children) barButton.disabled = false;
              }, 700);
          }
        }),
        bar.append(chip));
    }),
    bar
  );
}
/**
 * Shows a quick chat phrase. Before the battle: a bubble for 3.2 s over the sender's side on the VS screen (with the name when the
 * side has several trainers). After it: a line in #sayFeed (the last 4 stay). Others' phrases make a sound.
 * @param {object} say  phase, p (the phrase's index), from (the sender's team index)
 * @param {boolean} [isOwn]
 */
function showSay(say, isOwn = false) {
  const match = game,
    phrase = PHRASES[say.phase]?.[say.p],
    team = match?.teams?.[say.from];
  if (!(!match || !phrase || !team)) {
    if (say.phase === 'pre') {
      const vsScreen = byId('vs');
      if (vsScreen.hidden || !vsScreen.classList.contains('intro')) return;
      const sideBox = vsScreen.querySelector(match.format === 'ffa' ? `.iseat.q${say.from}` : `.iside.s${team.side ?? say.from}`);
      if (!sideBox) return;
      sideBox.querySelector('.saybub')?.remove();
      const bubble = el('div', 'saybub' + (isOwn ? ' own' : ''));
      (match.teams.filter((sideTeam, index) => (sideTeam.side ?? index) === (team.side ?? say.from) && !sideTeam.ghost).length > 1 &&
        match.format !== 'ffa' &&
        bubble.append(el('b', '', team.name), ' '),
        bubble.append(el('span', '', phrase)),
        sideBox.append(bubble),
        setTimeout(() => bubble.remove(), 3200));
    } else {
      const feed = byId('sayFeed'),
        line = el('div', 'sayline' + (isOwn ? ' own' : ''));
      for (
        line.append(el('b', '', isOwn ? 'You' : team.name), el('span', '', phrase)), feed.append(line), feed.hidden = false;
        feed.children.length > 4;
      )
        feed.firstChild.remove();
      placeEndCard();
    }
    isOwn || playSfx('twinkle', 0.3);
  }
}
/** The server's 'say': ignored for another battle, a replay, or with quick chat off. After-battle phrases wait for the end card (sayQ). */
function onSay(say) {
  const match = game;
  if (!(!match || match.id !== say.id || match.replay || !isQuickChatOn())) {
    if (say.phase === 'post' && byId('endCard').hidden) {
      (match.sayQ ||= []).push(say);
      return;
    }
    showSay(say);
  }
}
/**
 * The end card's quick chat: clears the feed, then (unless the result is from a replay or the tower, or quick chat is not allowed)
 * puts the after-battle phrase bar in #sayBar's place and shows the phrases that waited.
 * @param {object} match
 * @param {object} result  the battle's result (match.ended)
 */
function renderEndSayBar(match, result) {
  const sayBar = byId('sayBar'),
    sayFeed = byId('sayFeed');
  if (
    (sayFeed.replaceChildren(),
    (sayFeed.hidden = true),
    sayBar.replaceChildren(),
    (sayBar.hidden = true),
    !(
      !match ||
      result.replay ||
      result.mode === 'tower' ||
      !canQuickChat({
        ...result,
        id: match.id,
        teams: match.teams,
        format: match.format,
        me: match.me,
        local: match.local,
      })
    ))
  ) {
    sayBar.replaceWith(
      Object.assign(
        makeSayBar('post', {
          id: match.id,
          me: match.me,
          side: result.side,
        }),
        {
          id: 'sayBar',
        },
      ),
    );
    for (const say of match.sayQ || []) showSay(say);
    match.sayQ = [];
  }
}
// ---------------------------------------------------------------- out of step with the server (desync)
// A desync is fixed by rebuilding the battle (a 'resync' request) the first time, then by reloading the page; after MAX_RESYNCS the
// server's battle decides. The count is kept per battle in sessionStorage ('pbr.resync.<id>'), so it survives the reload.
// battleSnapshot: a battle's state as text (each fighter, the random number states, the tick, each team's Pokémon), to compare.
const MAX_RESYNCS = 2,
  resyncKey = (matchId) => `pbr.resync.${matchId}`,
  resyncCount = (matchId) => {
    try {
      return +(sessionStorage.getItem(resyncKey(matchId)) || 0);
    } catch {
      return 0;
    }
  },
  battleSnapshot = (battle) =>
    battle.fighters
      .map(
        (fighter) =>
          fighter &&
          `${fighter.side}:${fighter.name}|${Math.round(fighter.hp)}|${fighter.x.toFixed(1)},${fighter.y.toFixed(1)}|${fighter.lastMove?.name || ''}|${fighter.action ? (fighter.actionIsMove ? 'm' : 'a') : '-'}|${fighter.status || ''}|${Object.entries(
            fighter.stages || {},
          )
            .filter(([, stage]) => stage)
            .map(([stat, stage]) => stat + stage)
            .join(',')}`,
      )
      .join(' ; ') +
    ` | rng ${battle.rng.get?.()} vrng ${battle.vrng?.get?.()} tick ${battle.tick} | teams ${battle.teams.map((team) => team.mons.map((mon) => `${Math.round(mon.hp)},${Math.round(mon.x)},${Math.round(mon.y)}${mon.fainted ? 'x' : ''}`).join(' ')).join(' / ')}`;
/** Keeps the snapshot of the battle's current frame; snapshots older than 1500 frames are dropped. */
function recordSnapshot(match) {
  try {
    ((match.snaps ||= new Map()).set(match.b.frame, battleSnapshot(match.b)), match.snaps.delete(match.b.frame - 1500));
  } catch {}
}
/**
 * The server saw a desync at a frame: sends our snapshot of that frame ('desyncSnap', at most 3000 characters) with our frame,
 * screen and resync count. Once per battle, players only.
 * @param {number} frame
 */
function sendDesyncSnapshot(frame) {
  const match = game;
  !match?.b ||
    match.snapSent ||
    match.replay ||
    match.side < 0 ||
    ((match.snapSent = true),
    send({
      t: 'desyncSnap',
      id: match.id,
      frame: frame,
      now: match.b.frame,
      snap: String(match.snaps?.get(frame) ?? '').slice(0, 3e3),
      dpr: devicePixelRatio,
      w: innerWidth,
      h: innerHeight,
      hidden: document.hidden,
      resyncs: match.resyncs || 0,
    }));
}
/**
 * The server says we are out of step at a frame: rebuild the battle, then reload, then a notice that the server's battle decides.
 * Ignored after the end, while a rebuild runs, or for frames up to quietTo (a rejoin's catch-up).
 * @param {number} frame
 */
function onDesync(frame) {
  const match = game;
  if (!(!match?.b || match.ended || match.resyncing || frame <= match.quietTo)) {
    if (match.resyncs >= MAX_RESYNCS) {
      match.toldOff ||
        ((match.toldOff = true), notice("Your screen is out of step with the server. The server's battle decides the result.", 6e3));
      return;
    }
    (match.resyncs++, (match.resyncing = true));
    try {
      sessionStorage.setItem(resyncKey(match.id), String(match.resyncs));
    } catch {}
    (console.warn(
      `desync at frame ${frame}: ${match.resyncs === 1 ? 'rebuilding the battle' : 'reloading the page'} (${match.resyncs}/${MAX_RESYNCS})`,
    ),
      match.resyncs === 1
        ? send({
            t: 'resync',
            id: match.id,
          })
        : location.reload());
  }
}
// debugging: the current battle
window.pbrGame = () => game;
/**
 * Files an input (from the server, or a local battle) under its frame. One of your own inputs clears the matching wish (switch,
 * Mega, called or cancelled move). A quiet 'manual' input for your side means the server put your fighter back on Auto.
 * @param {object} input  at (frame), side, kind, slot, ...
 */
function addInput(input) {
  ((game.inputs.get(input.at) || game.inputs.set(input.at, []).get(input.at)).push(input),
    input.kind === 'manual' &&
      input.quiet &&
      input.side === game.side &&
      !game.replay &&
      (game.manualWish && (game.manualWish[game.dbl ? input.slot : 0] = false),
      notice('Your connection paused, so your fighter went back to Auto. Press Manual to steer again.', 5e3)),
    input.side === game.side &&
      (!game.dbl || game.slots.includes(input.slot)) &&
      (input.kind === 'switch' && (game.wantSwitch = null),
      input.kind === 'mega' && (game.wantMega = false),
      input.kind === 'move' &&
        ((game.calledMove = null),
        (game.cancelMove = null),
        game.calledDbl && (game.calledDbl[input.slot] = null),
        game.cancelDbl && (game.cancelDbl[input.slot] = null))));
}
// ---------------------------------------------------------------- battle notices and key hints
let noticeTimer = null;
/** Shows a message over the battle (#notice) for a while; 0 keeps it up. */
function notice(text, durationMs = 4e3) {
  const box = byId('notice');
  ((box.textContent = text),
    (box.hidden = false),
    clearTimeout(noticeTimer),
    durationMs && (noticeTimer = setTimeout(() => (box.hidden = true), durationMs)));
}
// Key hints: a kbd per controls action (data-act), showing its key or the pad button's glyph. Hints show only with a hover pointer
// (a mouse) or a pad. On a pad the second spot's moves (move5-8) use the same buttons as move1-4. Redrawn when the bindings change.
const appendKeyHint = (parent, action) => {
    const hint = el('kbd');
    ((hint.dataset.act = action), parent.append(hint), paintKeyHint(hint));
  },
  paintKeyHint = (hint) => {
    const action = hint.dataset.act,
      shownAction = usingPad() ? action.replace(/^move([5-8])$/, (whole, number) => `move${number - 4}`) : action,
      label = matchMedia('(hover: hover)').matches || usingPad() ? hintFor(shownAction) : '',
      glyphHtml = label && hintHtml(shownAction);
    (glyphHtml ? ((hint.innerHTML = glyphHtml), hint.classList.add('glyph')) : ((hint.textContent = label), hint.classList.remove('glyph')),
      (hint.hidden = !label));
  };
onControlsChange(() => {
  for (const hint of document.querySelectorAll('kbd[data-act]')) paintKeyHint(hint);
  renderKeyHints();
});
// ---------------------------------------------------------------- battle input: switch, Mega, moves, controls actions
// isNoQueue: the "no queued actions" setting ('noQueue').
const isPlaying = () => game?.b && !game.ended && !game.lost && game.side >= 0,
  isNoQueue = () => store.get('noQueue', false);
/**
 * With "no queued actions" on, a move or switch is refused while the fighter is busy (an action running), and a switch also while
 * switching is not ready. Never blocked when the fighter is out of play or the side must choose who comes in.
 * @param {object} match
 * @param {number} spot  the doubles spot (0 in singles)
 * @param {boolean} isSwitch
 * @returns {boolean}
 */
function blockedByNoQueue(match, spot, isSwitch) {
  if (!isNoQueue()) return false;
  const fighterIndex = match.dbl ? spot * 2 + match.side : match.side,
    fighter = match.b.fighters[fighterIndex],
    sideState = match.dbl ? match.b.rk.seats?.[fighterIndex] : match.b.rk.sides[match.side];
  return !fighter || fighter.hidden || fighter.fainted || sideState?.choosing
    ? false
    : !!fighter.action || (isSwitch && (match.E.switchReady?.(match.b, match.side, match.dbl ? spot : null) ?? 1) < 1);
}
/** Asks to switch to a team member (in doubles, into the chosen spot); asking for the one already wanted cancels (-1). */
function requestSwitch(benchIndex) {
  if (!isPlaying()) return;
  const match = game,
    sideState = match.dbl ? match.b.rk.seats?.[match.spot * 2 + match.side] : match.b.rk.sides[match.side],
    wanted = match.wantSwitch != null ? match.wantSwitch : sideState?.wantSwitch,
    isCancel = wanted === benchIndex;
  if (!isCancel && blockedByNoQueue(match, match.spot, true)) {
    shake(byId('bench'));
    return;
  }
  ((match.wantSwitch = isCancel ? -1 : benchIndex),
    send({
      t: 'input',
      kind: 'switch',
      to: isCancel ? -1 : benchIndex,
      ...(match.dbl
        ? {
            slot: match.spot,
          }
        : {}),
    }),
    renderControls());
}
/** Asks to use the gimmick (Mega, Battle Bond, G-Max) if the side or seat still has it. */
function requestMega() {
  const match = game;
  if (isPlaying()) {
    if (match.dbl) {
      const gimmick = seatOf(match)?.gimmick;
      if (!gimmick || gimmick.done) return;
      ((match.wantMega = true),
        send({
          t: 'input',
          kind: 'mega',
          slot: match.slots[0],
        }),
        renderControls());
      return;
    }
    match.b.rk.sides[match.side].megaDone ||
      !match.b.rk.sides[match.side].gimmick ||
      ((match.wantMega = true),
      send({
        t: 'input',
        kind: 'mega',
      }),
      renderControls());
  }
}
/** Runs action on pointer down (main button, not disabled) and on a keyboard click, so battle buttons act at once. */
function onPress(button, action) {
  ((button.onpointerdown = (event) => {
    event.button > 0 || button.disabled || (event.preventDefault(), action());
  }),
    (button.onclick = (event) => {
      event.detail === 0 && action();
    }));
}
/**
 * Calls a move (in doubles for a spot, at its aim). Pressing a called move again cancels it; a second press within 400 ms of
 * the call is ignored, so a double tap does not cancel.
 * @param {string} name  the move's name
 * @param {number} [spot]  the doubles spot
 */
function callMove(name, spot) {
  if (!isPlaying()) return;
  const match = game;
  if (match.dbl) {
    const seat = match.b.rk.seats?.[spot * 2 + match.side],
      isCancel = match.calledDbl?.[spot] === name || (seat?.wantMove?.name === name && match.cancelDbl?.[spot] !== name);
    if (isCancel && performance.now() - (match.calledAt || 0) < 400) return;
    if (isCancel) {
      (((match.calledDbl ||= {})[spot] = null),
        ((match.cancelDbl ||= {})[spot] = name),
        send({
          t: 'input',
          kind: 'move',
          name: name,
          slot: spot,
          cancel: true,
        }),
        renderMoves());
      return;
    }
    if (blockedByNoQueue(match, spot, false)) {
      shake(byId('moves'));
      return;
    }
    ((match.calledAt = performance.now()),
      ((match.calledDbl ||= {})[spot] = name),
      send({
        t: 'input',
        kind: 'move',
        name: name,
        slot: spot,
        ...(match.aim[spot] != null
          ? {
              target: match.aim[spot],
            }
          : {}),
      }),
      renderMoves());
    return;
  }
  const sideState = match.b.rk.sides[match.side],
    isCancel = match.calledMove === name || (sideState?.wantMove?.name === name && match.cancelMove !== name);
  if (!(isCancel && performance.now() - (match.calledAt || 0) < 400)) {
    if (isCancel) {
      ((match.calledMove = null),
        (match.cancelMove = name),
        send({
          t: 'input',
          kind: 'move',
          name: name,
          cancel: true,
        }),
        renderMoves());
      return;
    }
    if (blockedByNoQueue(match, 0, false)) {
      shake(byId('moves'));
      return;
    }
    ((match.calledAt = performance.now()),
      (match.calledMove = name),
      send({
        t: 'input',
        kind: 'move',
        name: name,
      }),
      renderMoves());
  }
}
// sideName: the trainer names of one side, joined with &. seatOf: the engine's seat state of a spot of the player's (doubles).
const sideName = (battleTeams, side) =>
    [...new Set(battleTeams.filter((team, index) => (team.side ?? index) === side && !team.ghost).map((team) => team.name))].join(' & '),
  seatOf = (match, spot = match.slots[0]) => match.b?.rk.seats?.[spot * 2 + match.side];
/**
 * Runs a controls action: move1-8 (charged moves only; in doubles move1-4 for the first slot and move5-8 for the second, but a
 * pad's move1-4 go to the chosen spot), switchN, benchPrev / benchNext (a cursor over the bench buttons that can be pressed)
 * and benchGo, mega, spot (the other spot), manual, aim, dodge and guard.
 * @param {string} action
 * @param {boolean} [fromPad]  the action came from a game controller
 */
function runAction(action, fromPad = false) {
  if (!isPlaying()) return;
  const match = game;
  if (/^move\d$/.test(action)) {
    const moveIndex = +action.slice(4) - 1;
    if (match.dbl) {
      const spot = fromPad ? match.spot : match.slots[moveIndex >> 2];
      if (spot == null || (fromPad && moveIndex > 3)) return;
      const move = match.E.moveStatusDbl(match.b, match.side, spot).moves[moveIndex % 4];
      move && move.charge >= 1 && callMove(move.name, spot);
    } else if (moveIndex < 4) {
      const move = match.E.moveStatus(match.b, match.side)[moveIndex];
      move && move.charge >= 1 && callMove(move.name);
    }
  } else if (/^switch\d$/.test(action)) {
    const benchIndex = +action.slice(6) - 1;
    benchIndex < match.mine.mons.length && requestSwitch(benchIndex);
  } else if (action === 'benchPrev' || action === 'benchNext') {
    const buttons = [...byId('bench').children],
      count = buttons.length,
      step = action === 'benchNext' ? 1 : -1;
    for (let offset = 1, startIndex = match.benchCursor ?? (step > 0 ? -1 : count); offset <= count; offset++) {
      const index = (((startIndex + step * offset) % count) + count) % count;
      if (!buttons[index].disabled) {
        match.benchCursor = index;
        break;
      }
    }
    renderControls();
  } else
    action === 'benchGo'
      ? match.benchCursor != null &&
        !byId('bench').children[match.benchCursor]?.disabled &&
        (requestSwitch(match.benchCursor), (match.benchCursor = null), renderControls())
      : action === 'mega'
        ? requestMega()
        : action === 'spot'
          ? match.dbl && match.slots.length > 1 && ((match.spot = match.slots.find((slot) => slot !== match.spot)), renderControls())
          : action === 'manual'
            ? toggleManual()
            : action === 'aim' && match.dbl
              ? cycleAim(match.slots.includes(match.spot) ? match.spot : match.slots[0])
              : action === 'dodge'
                ? dodge()
                : action === 'guard' && guard();
}
// Keys in a battle (not while typing, not with Ctrl or Cmd): steering keys are held while on manual, other actions run once per
// press. A game controller's buttons run actions too, and its stick steers.
(addEventListener('keydown', (event) => {
  if (!isPlaying() || event.metaKey || event.ctrlKey || event.target.closest?.('input, select, textarea')) return;
  const action = actionOfKey((event.key || '').toLowerCase());
  if (action) {
    if ((usedKeyboard(), STEER.includes(action))) {
      isManual() && (event.preventDefault(), heldSteerKeys.add(action), steerFromKeys());
      return;
    }
    (((action === 'dodge' && isManual()) || action === 'guard') && event.preventDefault(), !event.repeat && runAction(action));
  }
}),
  startPad({
    press: (action) => runAction(action, true),
    steer: (x, y) => {
      isPlaying() && isManual() && ((game.moveTo = null), steer(x * 99, y * 99));
    },
  }));
// ---------------------------------------------------------------- manual play: Auto/Manual, guard, dodge, steering
// ownSideState: the engine's state of the player's side (singles) or of the chosen spot's seat (doubles). isManual: the player's
// last wish (manualWish) until the engine agrees (renderManualControls then drops the wish), else the engine's state.
const heldSteerKeys = new Set(),
  ownSideState = () => {
    const match = game;
    return match?.b ? (match.dbl ? match.b.rk.seats[match.spot * 2 + match.side] : match.b.rk.sides[match.side]) : null;
  },
  isManual = () => {
    const match = game;
    return !!(match?.b && (match.manualWish?.[match.dbl ? match.spot : 0] ?? ownSideState()?.manual));
  };
/** Switches the player's fighter between Auto and Manual (the adventure remembers it: 'advManual'); the first time, says how to steer. */
function toggleManual() {
  const match = game;
  if (!isPlaying()) return;
  const manualOn = !isManual(),
    slotKey = match.dbl ? match.spot : 0;
  (((match.manualWish ||= {})[slotKey] = manualOn),
    (match.lastDir = 0),
    heldSteerKeys.clear(),
    match.local?.adv && store.set('advManual', manualOn),
    send({
      t: 'input',
      kind: 'manual',
      on: manualOn,
      ...(match.dbl
        ? {
            slot: match.spot,
          }
        : {}),
    }),
    renderControls(),
    manualOn &&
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
/** Guards (any mode); the button acts on pointer down or a keyboard click. */
function guard() {
  const match = game;
  isPlaying() &&
    (send({
      t: 'input',
      kind: 'guard',
      ...(match.dbl
        ? {
            slot: match.spot,
          }
        : {}),
    }),
    shake(byId('guardBtn')));
}
(byId('guardBtn').addEventListener('pointerdown', (event) => {
  (event.preventDefault(), guard());
}),
  (byId('guardBtn').onclick = (event) => {
    event.detail === 0 && guard();
  }));
/** Dodges (manual only); the button acts on pointer down or a keyboard click. */
function dodge() {
  const match = game;
  !isPlaying() ||
    !isManual() ||
    (send({
      t: 'input',
      kind: 'dodge',
      ...(match.dbl
        ? {
            slot: match.spot,
          }
        : {}),
    }),
    shake(byId('dodgeBtn')));
}
(byId('dodgeBtn').addEventListener('pointerdown', (event) => {
  (event.preventDefault(), dodge());
}),
  (byId('dodgeBtn').onclick = (event) => {
    event.detail === 0 && dodge();
  }));
/**
 * Sends a steer direction when it changes, while playing on manual. 0 stops (and drops the held 3D vector).
 * @param {number} direction  0 or 1-8 (see steerDirOf)
 */
function sendSteer(direction) {
  const match = game;
  (!direction && match && (match.held = null),
    !(!isPlaying() || !isManual() || match.lastDir === direction) &&
      ((match.lastDir = direction),
      send({
        t: 'input',
        kind: 'steer',
        dir: direction,
        ...(match.dbl
          ? {
              slot: match.spot,
            }
          : {}),
      })));
}
// steerDirOf: a vector as a steer direction: 0 when shorter than 14, else 1-8 by eighths of a turn: 1 right, 3 down, 5 left, 7 up.
// viewSteerDir: a screen vector as a direction on the court, through the 3D view's camera or turned back for the turned view.
const steerDirOf = (x, y) => (Math.hypot(x, y) < 14 ? 0 : 1 + ((Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8)),
  viewSteerDir = (x, y) => {
    const view = game?.render,
      angle = -(game?.turned || 0);
    if (view?.steerDir) {
      const courtVector = view.steerDir(x, y);
      return steerDirOf(courtVector.x, courtVector.y);
    }
    return angle ? steerDirOf(x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)) : steerDirOf(x, y);
  };
/** Steers along a screen vector. With a 3D view the vector is kept (held), so steerTick turns it with the camera. */
function steer(dx, dy) {
  const match = game,
    direction = viewSteerDir(dx, dy);
  (match &&
    (match.held =
      direction && match.render?.steerDir
        ? {
            dx: dx,
            dy: dy,
          }
        : null),
    sendSteer(direction));
}
/** Manual: a tap on the court picks the spot the fighter walks to (in the view's 1920x1080 drawing space, then on the court). */
function tapToMove(clientX, clientY) {
  const match = game;
  if (!isPlaying() || !isManual() || match.turned) return;
  const canvasBox = byId('c').getBoundingClientRect(),
    viewSize = {
      W: 1920,
      H: 1080,
    },
    viewX = ((clientX - canvasBox.left) * viewSize.W) / canvasBox.width,
    viewY = ((clientY - canvasBox.top) * viewSize.H) / canvasBox.height;
  ((match.moveTo = match.render?.courtAt ? match.render.courtAt(viewX, viewY) : match.E.courtAt(match.b, viewX, viewY)),
    match.moveTo && showTapMark(clientX, clientY));
}
/** Each frame: walks toward the tapped spot (stops within 24), or sends a held 3D vector again as the camera turns. */
function steerTick() {
  const match = game,
    target = match?.moveTo;
  if (!target) {
    match?.held && isPlaying() && isManual() && sendSteer(viewSteerDir(match.held.dx, match.held.dy));
    return;
  }
  const fighter = match.dbl ? match.b.fighters[match.spot * 2 + match.side] : match.b.fighters[match.side];
  if (!isPlaying() || !isManual() || !fighter || fighter.hidden || fighter.fainted) {
    match.moveTo = null;
    return;
  }
  const dx = target.x - fighter.x,
    dy = target.y - fighter.y;
  if (Math.hypot(dx, dy) < 24) {
    ((match.moveTo = null), sendSteer(0));
    return;
  }
  sendSteer(steerDirOf(dx * 99, dy * 99));
}
/** A mark for 600 ms where the court was tapped. */
function showTapMark(clientX, clientY) {
  const stageBox = byId('stage').getBoundingClientRect(),
    mark = el('i', 'tapmark');
  ((mark.style.left = `${clientX - stageBox.left}px`),
    (mark.style.top = `${clientY - stageBox.top}px`),
    byId('stage').append(mark),
    setTimeout(() => mark.remove(), 600));
}
/** Steers by the held arrow (steering) keys. */
function steerFromKeys() {
  game && (game.moveTo = null);
  const dx = (heldSteerKeys.has('right') ? 1 : 0) - (heldSteerKeys.has('left') ? 1 : 0),
    dy = (heldSteerKeys.has('down') ? 1 : 0) - (heldSteerKeys.has('up') ? 1 : 0);
  steer(dx * 99, dy * 99);
}
(addEventListener('keyup', (event) => {
  const action = actionOfKey((event.key || '').toLowerCase());
  action && heldSteerKeys.delete(action) && steerFromKeys();
}),
  addEventListener('blur', () => {
    heldSteerKeys.size && (heldSteerKeys.clear(), sendSteer(0));
  }));
// On manual, dragging on the court (not on a button) shows a stick under the finger and steers; the knob moves up to
// 22 px, a full pull at 40 px. A short tap (under 300 ms, moved under 12 px) walks to that spot instead.
{
  const stage = byId('stage'),
    stick = byId('stick');
  let dragStart = null,
    pointerId = null,
    pressedAt = 0;
  (stage.addEventListener('pointerdown', (event) => {
    if (!isManual() || event.target.closest('button')) return;
    ((pointerId = event.pointerId), stage.setPointerCapture(pointerId));
    const stageBox = stage.getBoundingClientRect();
    ((dragStart = {
      x: event.clientX,
      y: event.clientY,
    }),
      (pressedAt = performance.now()),
      (game.moveTo = null),
      (stick.style.left = `${event.clientX - stageBox.left}px`),
      (stick.style.top = `${event.clientY - stageBox.top}px`),
      (stick.hidden = false),
      (stick.firstChild.style.transform = ''),
      event.preventDefault());
  }),
    stage.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointerId || !dragStart) return;
      const dx = event.clientX - dragStart.x,
        dy = event.clientY - dragStart.y,
        pull = Math.min(1, Math.hypot(dx, dy) / 40),
        angle = Math.atan2(dy, dx);
      ((stick.firstChild.style.transform = `translate(${Math.cos(angle) * pull * 22}px, ${Math.sin(angle) * pull * 22}px)`), steer(dx, dy));
    }));
  const endDrag = (event) => {
    if (event.pointerId !== pointerId) return;
    const isTap =
      event.type === 'pointerup' &&
      performance.now() - pressedAt < 300 &&
      Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) < 12;
    ((pointerId = null), (dragStart = null), (stick.hidden = true), sendSteer(0), isTap && tapToMove(event.clientX, event.clientY));
  };
  (stage.addEventListener('pointerup', endDrag), stage.addEventListener('pointercancel', endDrag));
}
// The on-screen pad (phones): steers by the touch's offset from its centre; the knob moves up to 30% of the pad's width.
{
  const pad = byId('pad'),
    knob = pad.firstChild;
  let pointerId = null;
  const steerToward = (event) => {
    const padBox = pad.getBoundingClientRect(),
      dx = event.clientX - (padBox.left + padBox.width / 2),
      dy = event.clientY - (padBox.top + padBox.height / 2),
      pull = Math.min(1, Math.hypot(dx, dy) / (padBox.width / 2)),
      angle = Math.atan2(dy, dx);
    ((knob.style.transform = `translate(${Math.cos(angle) * pull * padBox.width * 0.3}px, ${Math.sin(angle) * pull * padBox.width * 0.3}px)`),
      steer(dx, dy));
  };
  (pad.addEventListener('pointerdown', (event) => {
    isManual() &&
      ((game.moveTo = null), (pointerId = event.pointerId), pad.setPointerCapture(pointerId), steerToward(event), event.preventDefault());
  }),
    pad.addEventListener('pointermove', (event) => {
      event.pointerId === pointerId && steerToward(event);
    }));
  const release = (event) => {
    event.pointerId === pointerId && ((pointerId = null), (knob.style.transform = ''), sendSteer(0));
  };
  (pad.addEventListener('pointerup', release), pad.addEventListener('pointercancel', release));
}
// ---------------------------------------------------------------- battle controls
const phoneLandscape = matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 500px)'),
  phoneUpright = matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 700px)');
/**
 * The Auto/Manual switch (with the spot in doubles), the dodge button (manual only) and the guard button with their cooldowns
 * (--cd: the share still cooling, of 90 and 180), and the on-screen pad: on a phone held sideways, or upright when tall enough
 * (not in a free-for-all). Drops the manual wish once the engine agrees.
 */
function renderManualControls() {
  const match = game,
    manualOn = isManual(),
    manualButton = byId('manualBtn'),
    spotLabel = match.dbl && match.slots.length > 1 ? (match.spot === 0 ? 'left' : 'right') : '',
    key = `${manualOn}|${spotLabel}`;
  (manualButton.dataset.k !== key &&
    ((manualButton.dataset.k = key),
    manualButton.replaceChildren(
      el('span', 'swa', 'Auto'),
      el('span', 'swm', 'Manual'),
      ...(spotLabel ? [el('small', 'swspot', spotLabel)] : []),
    ),
    manualButton.setAttribute('aria-label', `${manualOn ? 'Manual' : 'Auto'}${spotLabel ? ` (${spotLabel})` : ''}`)),
    manualButton.setAttribute('aria-pressed', String(manualOn)),
    manualButton.classList.toggle('on', manualOn));
  const dodgeButton = byId('dodgeBtn'),
    dodgeReadyIn = manualOn ? match.E.dodgeReadyIn(match.b, match.side, match.dbl ? match.spot : 0) : 0;
  ((dodgeButton.hidden = !manualOn),
    dodgeButton.classList.toggle('cooling', dodgeReadyIn > 0),
    dodgeButton.style.setProperty('--cd', `${Math.min(1, dodgeReadyIn / 90) * 100}%`));
  {
    const guardButton = byId('guardBtn'),
      guardReadyIn = Math.min(match.E.guardReadyIn?.(match.b, match.side, match.dbl ? match.spot : 0) ?? 0, 180);
    ((guardButton.hidden = !(match.side >= 0 && !match.replay)),
      guardButton.classList.toggle('cooling', guardReadyIn > 0),
      guardButton.style.setProperty('--cd', `${(guardReadyIn / 180) * 100}%`));
  }
  const takesPart = match.side >= 0 && !match.replay,
    showPad = manualOn && takesPart && (phoneLandscape.matches || (phoneUpright.matches && innerHeight > 640 && !match.ffa)),
    pad = byId('pad');
  (byId('stage').classList.toggle('steering', manualOn),
    (pad.hidden = !showPad),
    document.body.classList.toggle('thumbs', manualOn && phoneLandscape.matches),
    document.body.classList.toggle('manualon', manualOn && takesPart),
    document.body.classList.toggle('padon', showPad));
  const sideState = ownSideState();
  match.manualWish &&
    sideState &&
    match.manualWish[match.dbl ? match.spot : 0] === !!sideState.manual &&
    delete match.manualWish[match.dbl ? match.spot : 0];
}
const statusOf = (mon) => (!mon || mon.fainted || !mon.status ? '' : mon.toxic ? 'tox' : mon.status);
/** A bench button's status tag and its label ("Switch to X (burned)"), updated only when the status changes. */
function benchStatus(button, mon) {
  const tag = button.querySelector('.bst'),
    status = statusOf(mon);
  if (!tag || tag.dataset.st === status) return;
  ((tag.dataset.st = status),
    (tag.textContent = status.toUpperCase()),
    (tag.className = 'bst' + (status ? ' st-' + status : '')),
    (tag.hidden = !status));
  const name = button.dataset.nm || '';
  button.setAttribute('aria-label', status ? `Switch to ${name} (${STATUS_NAMES[status] || status})` : `Switch to ${name}`);
}
const STATUS_NAMES = {
  brn: 'burned',
  par: 'paralysed',
  slp: 'asleep',
  psn: 'poisoned',
  tox: 'badly poisoned',
  frz: 'frozen',
};
/**
 * The bench: a switch button per team member (picture, name, HP bar, status tag, held item, key hint), 3 columns on narrow
 * screens, else up to 6. The Mega button shows only for a Mega gimmick.
 */
function buildBench() {
  const match = game,
    team = match.mine;
  (byId('bench').style.setProperty('--bench-cols', String(Math.min(team.mons.length, innerWidth <= 700 && !match.tall ? 3 : 6))),
    byId('bench').replaceChildren(
      ...team.mons.map((key, index) => {
        const button = el('button', 'mon'),
          hpBar = el('div', 'hp');
        hpBar.append(el('i'));
        const statusTag = el('em', 'bst');
        return (
          (statusTag.hidden = true),
          (statusTag.dataset.st = ''),
          button.append(monImage(key, !!team.shiny?.[index], team.skin?.[index]), el('span', '', displayName(key)), hpBar, statusTag),
          (button.dataset.nm = displayName(key)),
          team.items?.[index] && button.append(heldItemIcon(team.items[index])),
          button.setAttribute('aria-label', `Switch to ${displayName(key)}`),
          appendKeyHint(button, `switch${index + 1}`),
          onPress(button, () => requestSwitch(index)),
          button
        );
      }),
    ),
    (byId('megaBtn').hidden = team.gimmick?.kind !== 'mega'),
    onPress(byId('megaBtn'), requestMega));
}
// [highest multiplier, words] of type effectiveness: the first entry the multiplier does not pass
const EFFECTIVENESS = [
    [0, 'No effect'],
    [0.5, 'Not very effective'],
    [1, 'Effective'],
    [99, 'Super effective'],
  ],
  shortEffectiveness = (text) =>
    text === 'Not very effective' && document.body.classList.contains('sideplay') && phoneLandscape.matches ? 'Not very eff.' : text;
/** A battle move button: type colour, type (3 letters), name, a meta line and power. */
function moveButton(move) {
  const button = el('button', 'move' + (LIGHT_TYPES.has(move.type) ? ' light' : ''));
  return (
    button.style.setProperty('--tc', TYPE_COLORS[move.type] || '#888'),
    button.append(
      el('i', 'cd'),
      el('span', 'ty', move.type.slice(0, 3)),
      el('span', 'tx'),
      el('span', 'pw', move.power ? String(move.power) : '—'),
    ),
    button.querySelector('.tx').append(noTranslateEl('span', 'nm', move.name), el('span', 'meta')),
    button.setAttribute('aria-label', `Use ${move.name}`),
    button
  );
}
/**
 * A move button's line under the name: why the move is held (G-Max over, Taunt, Prankster, Torment, Encore, Choice item, Assault
 * Vest, used up), else uses left and effectiveness (or Status, or the type); data-eff: super, weak, none or ''.
 * @param {HTMLElement} button
 * @param {object} move  the engine's move status
 */
function setMoveMeta(button, move) {
  const effectiveness = move.eff == null ? null : EFFECTIVENESS.find(([bound]) => move.eff <= bound)[1];
  ((button.querySelector('.meta').textContent =
    move.held === 'gmax'
      ? 'G-Max is over'
      : move.held === 'taunt'
        ? 'Taunted · no status moves'
        : move.held === 'prankster'
          ? 'Prankster · fails on a Dark foe'
          : move.held === 'torment'
            ? 'Tormented · not twice in a row'
            : move.held === 'encore'
              ? `Encore \xB7 only ${move.encore}`
              : move.held === 'choice'
                ? 'Choice item · locked out, switch to reset'
                : move.held === 'vest'
                  ? 'Assault Vest · no status moves'
                  : move.locked
                    ? move.heal || move.battleCap
                      ? 'Used up for this battle'
                      : 'Used up · switch out to reset'
                    : (move.left != null ? `${move.left} use${move.left === 1 ? '' : 's'} left \xB7 ` : '') +
                      (shortEffectiveness(effectiveness) || (move.cat === 'status' ? 'Status' : move.type))),
    (button.dataset.eff = move.eff == null ? '' : move.eff > 1 ? 'super' : move.eff === 0 ? 'none' : move.eff < 1 ? 'weak' : ''));
}
/**
 * The single battle's move buttons: rebuilt only when the moves change (data-key; placeholders when there are none), then each
 * time their charge bar, ready, in range (near), called and the meta line.
 */
function renderMoves() {
  if (game.dbl) return renderDoubleMoves();
  const match = game,
    moves = match.E.moveStatus(match.b, match.side),
    movesBox = byId('moves'),
    key = moves.map((move) => move.name).join('|') || 'none';
  if (movesBox.dataset.key !== key) {
    if (((movesBox.dataset.key = key), !moves.length)) {
      movesBox.replaceChildren(
        ...Array.from(
          {
            length: 4,
          },
          () => {
            const placeholder = el('button', 'move placeholder', '—');
            return ((placeholder.disabled = true), placeholder);
          },
        ),
      );
      return;
    }
    movesBox.replaceChildren(
      ...moves.map((move, index) => {
        const button = moveButton(move);
        return (appendKeyHint(button, `move${index + 1}`), onPress(button, () => callMove(move.name)), button);
      }),
    );
  }
  moves.length &&
    [...movesBox.children].forEach((button, index) => {
      const move = moves[index],
        isCharged = move.charge >= 1;
      ((button.querySelector('.cd').style.width = isCharged ? '0%' : `${(1 - move.charge) * 100}%`),
        button.classList.toggle('ready', isCharged),
        button.classList.toggle('near', move.inRange),
        button.classList.toggle('called', (move.called && match.cancelMove !== move.name) || match.calledMove === move.name),
        (button.disabled = !isCharged && !move.called),
        setMoveMeta(button, move));
    });
}
const minutesText = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
/** The shade over the bench while switching is not ready (readiness 0-1). */
function benchWait(readiness) {
  const bench = byId('bench');
  (bench.style.setProperty('--wait', String(1 - readiness)), bench.classList.toggle('waiting', readiness < 1));
}
/** A watcher's clock in a best of 3 (renderControls draws the players' clock). */
function renderSeriesClock(match) {
  const battle = match.b,
    secondsLeft = match.E.timeLeft(battle),
    clock = byId('clock'),
    suddenDeath = match.E.suddenDeath(battle);
  ((clock.hidden = battle.phase !== 'fight' || battle.over),
    setClock(
      clock,
      suddenDeath > 1
        ? `Sudden death \xB7 hits \xD7${suddenDeath.toFixed(1)} \xB7 ${minutesText(secondsLeft)}`
        : `${minutesText(secondsLeft)} left`,
    ),
    clock.classList.toggle('sd', suddenDeath > 1),
    clock.classList.toggle('warn', secondsLeft <= 30));
}
/**
 * The battle controls, from the engine's state (runs from the game loop): manual controls, then the singles move buttons, bench
 * (out, wanted, cursor, fainted, HP, items), Mega button, Surrender (not in the adventure or the dojo), the "choose your next
 * fighter" prompt, the note about a queued Mega, the clock with sudden death, the field effects, and on phones (700 px or less)
 * the mini bars of both sides. Doubles go to renderDoubleControls.
 */
function renderControls() {
  const match = game;
  if (!match?.b) return;
  if (match.side < 0) {
    match.series && !match.replay && renderSeriesClock(match);
    return;
  }
  if ((renderManualControls(), match.dbl)) return renderDoubleControls();
  renderMoves();
  const battle = match.b,
    team = battle.teams[match.side],
    sideState = battle.rk.sides[match.side],
    activeFighter = battle.fighters[match.side],
    wantedSwitch = match.wantSwitch ?? sideState.wantSwitch;
  (byId('bench').classList.toggle('choosing', !!sideState.choosing),
    benchWait(match.E.switchReady?.(battle, match.side) ?? 1),
    [...byId('bench').children].forEach((button, index) => {
      const mon = team.mons[index],
        isOut = mon === activeFighter && !mon.hidden && !mon.fainted;
      (button.classList.toggle('out', isOut),
        button.classList.toggle('want', wantedSwitch === index),
        button.classList.toggle('cursor', match.benchCursor === index),
        (button.disabled = mon.fainted || isOut),
        benchStatus(button, mon),
        button.querySelector('.helditem')?.classList.toggle('gone', !!mon.rkItemGone));
      const hpShare = Math.max(0, mon.hp / mon.maxHp),
        hpFill = button.querySelector('.hp i');
      ((hpFill.style.width = `${hpShare * 100}%`),
        (hpFill.style.background = hpShare < 0.25 ? 'var(--bad)' : hpShare < 0.5 ? 'var(--accent)' : 'var(--good)'));
    }));
  const megaButton = byId('megaBtn');
  if (sideState.gimmick) {
    const gimmickMon = team.mons[sideState.gimmick.mon],
      name = capitalizeWords(gimmickMon.name.replace(/^(MEGA|G-MAX) /, '')),
      state = sideState.megaDone ? 'done' : gimmickMon.fainted ? 'gone' : 'ready',
      isBond = !!gimmickMon.spec?.bond || /^ASH-/.test(gimmickMon.name);
    (megaButton.replaceChildren(
      isGmaxMon(gimmickMon)
        ? gmaxStatusText(gimmickMon, state, name)
        : state === 'done'
          ? isBond
            ? 'Battle Bond ✓'
            : 'Mega Evolved ✓'
          : state === 'gone'
            ? `${isBond ? 'Battle Bond' : 'Mega'}: ${name} fainted`
            : isBond
              ? `Battle Bond: ${name}`
              : `Mega Evolve ${name}`,
    ),
      state === 'ready' && appendKeyHint(megaButton, 'mega'),
      (megaButton.disabled = state !== 'ready'),
      megaButton.classList.toggle('done', state !== 'ready'),
      megaButton.classList.toggle('waiting', state === 'ready' && gimmickMon !== activeFighter),
      megaButton.classList.toggle('want', state === 'ready' && (match.wantMega || sideState.wantMega)));
  }
  byId('surrenderBtn').hidden = battle.phase !== 'fight' || battle.over || !!match.ended || !!match.local?.adv || !!match.local?.dojo;
  let note = '';
  // chooseLeft is in frames (60 a second)
  const choosePrompt = byId('choose');
  (sideState.choosing
    ? ((choosePrompt.hidden = false),
      (choosePrompt.innerHTML = ''),
      choosePrompt.append(
        'Choose your next fighter',
        el('small', '', `tap one below \xB7 auto-pick in ${Math.ceil((sideState.chooseLeft || 0) / 60)} s`),
      ))
    : (choosePrompt.hidden = true),
    sideState.choosing
      ? (note = '')
      : sideState.gimmick &&
        !sideState.megaDone &&
        !team.mons[sideState.gimmick.mon].fainted &&
        team.mons[sideState.gimmick.mon] !== activeFighter &&
        (match.wantMega || sideState.wantMega) &&
        (note = `Mega Evolution is queued: it happens as soon as ${capitalizeWords(team.mons[sideState.gimmick.mon].name)} is out.`),
    !match.ended &&
      byId('note').textContent !== note &&
      !byId('note').textContent.startsWith('Connection') &&
      (byId('note').textContent = note));
  const secondsLeft = match.E.timeLeft(battle),
    clock = byId('clock'),
    suddenDeath = match.E.suddenDeath(battle);
  if (
    ((clock.hidden = battle.phase !== 'fight' || battle.over),
    setClock(
      clock,
      suddenDeath > 1
        ? `Sudden death \xB7 hits \xD7${suddenDeath.toFixed(1)} \xB7 ${minutesText(secondsLeft)}`
        : `${minutesText(secondsLeft)} left`,
    ),
    clock.classList.toggle('sd', suddenDeath > 1),
    clock.classList.toggle('warn', secondsLeft <= 30),
    suddenDeath > 1 &&
      !match.sdShown &&
      battle.phase === 'fight' &&
      !battle.over &&
      ((match.sdShown = true), notice('Sudden death! Every hit grows stronger until the clock runs out.', 3500)),
    renderFieldEffects(match, battle),
    innerWidth <= 700)
  ) {
    const miniSide = (side) => {
      const fighter = battle.fighters[side],
        box = el('div', 'side' + (side === match.side ? ' you' : '')),
        who = el('div', 'who');
      (who.append(el('span', 'tn', match.teams[side]?.name || '')), appendLeagueTags(who, [match.teams[side]], true));
      const balls = el('span', 'balls');
      for (const mon of battle.teams[side]?.mons || [])
        balls.append(el('i', mon.fainted ? 'out' : statusOf(mon) ? 'st-' + statusOf(mon) : ''));
      if ((who.append(balls), box.append(who), !fighter || fighter.hidden))
        return (box.append(el('div', 'nm', side === match.side ? 'You' : match.teams[side].name)), box);
      const hpBar = el('div', 'hp'),
        hpFill = el('i'),
        hpShare = Math.max(0, fighter.hp / fighter.maxHp);
      ((hpFill.style.width = `${hpShare * 100}%`),
        (hpFill.style.background = hpShare < 0.25 ? 'var(--bad)' : hpShare < 0.5 ? 'var(--accent)' : 'var(--good)'),
        hpBar.append(hpFill));
      const nameRow = el('div', 'nm');
      nameRow.append(el('span', '', capitalizeWords(fighter.name)), el('span', 'muted', `${Math.max(0, Math.ceil(fighter.hp))} HP`));
      const tags = el('div', 'tags');
      ((fighter.types || []).forEach((type) => tags.append(typeChip(type))),
        fighter.status && tags.append(el('span', 'stchip st-' + fighter.status, fighter.status.toUpperCase())));
      for (const [stat, stage] of Object.entries(fighter.stages || {}))
        stage && tags.append(el('span', 'stchip ' + (stage > 0 ? 'up' : 'down'), `${stat.toUpperCase()}${stage > 0 ? '+' : ''}${stage}`));
      return (box.append(nameRow, tags, hpBar), box);
    };
    byId('mini').replaceChildren(miniSide(0), miniSide(1));
  }
}
// ---------------------------------------------------------------- doubles controls
// SEAT_COLORS: the free-for-all seats' colours (red, blue, green, yellow).
const spotName = (spot) => (spot === 0 ? 'left' : 'right'),
  SEAT_COLORS = ['#ff5a5a', '#4aa0ff', '#4cd97b', '#ffd84a'];
/** The next target of a doubles spot: auto, then each foe in turn (free-for-all: each foe seat still in), then auto again. */
function cycleAim(spot) {
  const match = game,
    spotStatus = match.E.moveStatusDbl(match.b, match.side, spot);
  if (spotStatus.moves.length === 0) return;
  const aim = match.aim[spot];
  if (match.ffa) {
    const foeSeats = spotStatus.foes.filter(Boolean).map((foe) => foe.fi),
      position = foeSeats.indexOf(aim);
    match.aim[spot] = aim == null ? (foeSeats[0] ?? null) : position >= 0 && position < foeSeats.length - 1 ? foeSeats[position + 1] : null;
  } else match.aim[spot] = aim == null ? 0 : aim === 0 ? 1 : null;
  renderDoubleMoves();
}
/**
 * The doubles move rows, one per own spot: the spot's name button (picks the spot), the aim button and the move buttons. Rebuilt
 * only when the moves change; then each time the spot's fighter, the aim (an aim at a foe that is gone goes back to auto), and the
 * move buttons' state.
 */
function renderDoubleMoves() {
  const match = game,
    movesBox = byId('moves'),
    spots = match.slots.map((slot) => ({
      slot: slot,
      st: match.E.moveStatusDbl(match.b, match.side, slot),
    })),
    key = spots.map((spot) => `${spot.slot}:${spot.st.moves.map((move) => move.name).join('|')}`).join('/');
  (movesBox.classList.add('dbl'),
    movesBox.dataset.key !== key &&
      ((movesBox.dataset.key = key),
      movesBox.replaceChildren(
        ...spots.map(({ slot: slot, st: spotStatus }, rowIndex) => {
          const row = el('div', 'spotrow'),
            head = el('div', 'spothead'),
            spotButton = el('button', 'spotname'),
            aimButton = el('button', 'aim small');
          ((spotButton.onclick = () => {
            ((match.spot = slot), renderControls());
          }),
            (spotButton.title = 'Switch into this spot'),
            onPress(aimButton, () => cycleAim(slot)),
            head.append(spotButton, aimButton));
          const moveList = el('div', 'moves');
          return (
            moveList.append(
              ...(spotStatus.moves.length
                ? spotStatus.moves
                : Array.from(
                    {
                      length: 4,
                    },
                    () => null,
                  )
              ).map((move, index) => {
                if (!move) {
                  const placeholder = el('button', 'move placeholder', '—');
                  return ((placeholder.disabled = true), placeholder);
                }
                const button = moveButton(move);
                return (appendKeyHint(button, `move${rowIndex * 4 + index + 1}`), onPress(button, () => callMove(move.name, slot)), button);
              }),
            ),
            row.append(head, moveList),
            row
          );
        }),
      )),
    spots.forEach(({ slot: slot, st: spotStatus }, rowIndex) => {
      const row = movesBox.children[rowIndex];
      if (!row) return;
      const fighter = match.b.fighters[slot * 2 + match.side],
        isOut = fighter && !fighter.hidden && !fighter.fainted;
      (row.classList.toggle('picked', match.slots.length > 1 && match.spot === slot),
        (row.querySelector('.spotname').textContent =
          `${match.slots.length > 1 ? (slot === 0 ? '◀ ' : '▶ ') : ''}${isOut ? capitalizeWords(fighter.rkNick || fighter.name) : '—'}`),
        match.ffa && match.aim[slot] != null && !spotStatus.foes[match.aim[slot]] && (match.aim[slot] = null));
      const aimButton = row.querySelector('.aim'),
        aim = match.aim[slot],
        target = aim != null ? spotStatus.foes[aim] : spotStatus.foes[spotStatus.target] || spotStatus.foes.find(Boolean),
        label = spotStatus.moves.length
          ? aim == null
            ? `auto${target ? ` (${capitalizeWords(target.name)})` : ''}`
            : target
              ? capitalizeWords(target.name)
              : 'the other foe'
          : 'auto';
      (aimButton.dataset.t !== label && ((aimButton.dataset.t = label), aimButton.replaceChildren(el('span', 'aimlbl', 'Aim: '), label)),
        aimButton.classList.toggle('set', aim != null),
        (aimButton.disabled = !spotStatus.moves.length));
      const targetSeat = target ? (target.fi ?? target.slot * 2 + (1 - match.side)) : null;
      ((aimButton.style.boxShadow = targetSeat != null ? `inset 4px 0 0 ${SEAT_COLORS[targetSeat]}` : ''),
        [...row.querySelector('.moves').children].forEach((button, index) => {
          const move = spotStatus.moves[index];
          if (!move) return;
          const isCharged = move.charge >= 1;
          ((button.querySelector('.cd').style.width = isCharged ? '0%' : `${(1 - move.charge) * 100}%`),
            button.classList.toggle('ready', isCharged),
            button.classList.toggle('near', move.inRange),
            button.classList.toggle(
              'called',
              (move.called && match.cancelDbl?.[slot] !== move.name) || match.calledDbl?.[slot] === move.name,
            ),
            (button.disabled = !isCharged && !move.called),
            setMoveMeta(button, move));
        }));
    }));
}
/**
 * The doubles controls: the chosen spot (the one that must choose who comes in, else kept), the move rows, the bench, the Mega
 * button, the prompt and note, Surrender (not in tag, free-for-all, adventure or dojo), the clock and on phones the mini bars.
 */
function renderDoubleControls() {
  const match = game,
    battle = match.b,
    seats = match.slots.map((slot) => battle.rk.seats[slot * 2 + match.side]),
    teamMons = seats[0].list,
    choosingSeat = seats.find((seat) => seat.choosing);
  (choosingSeat ? (match.spot = choosingSeat.slot) : match.slots.includes(match.spot) || (match.spot = match.slots[0]),
    renderDoubleMoves());
  const activeFighters = match.slots.map((slot) => battle.fighters[slot * 2 + match.side]);
  (byId('bench').classList.toggle('choosing', !!choosingSeat),
    benchWait(match.E.switchReady?.(battle, match.side, match.spot) ?? 1),
    [...byId('bench').children].forEach((button, index) => {
      const mon = teamMons[index],
        spotIndex = activeFighters.indexOf(mon),
        isOut = spotIndex >= 0 && !mon.hidden && !mon.fainted;
      (button.classList.toggle('out', isOut),
        button.classList.toggle('cursor', match.benchCursor === index),
        button.classList.toggle(
          'want',
          seats.some((seat) => seat.slot === match.spot && seat.wantSwitch === index) || match.wantSwitch === index,
        ),
        (button.disabled = mon.fainted || isOut || battle.rk.sending.has(mon)),
        (button.dataset.spot = isOut && match.slots.length > 1 ? (match.slots[spotIndex] === 0 ? '◀' : '▶') : ''),
        benchStatus(button, mon),
        button.querySelector('.helditem')?.classList.toggle('gone', !!mon.rkItemGone));
      const hpShare = Math.max(0, mon.hp / mon.maxHp),
        hpFill = button.querySelector('.hp i');
      ((hpFill.style.width = `${hpShare * 100}%`),
        (hpFill.style.background = hpShare < 0.25 ? 'var(--bad)' : hpShare < 0.5 ? 'var(--accent)' : 'var(--good)'));
    }));
  const megaButton = byId('megaBtn'),
    gimmick = seats[0].gimmick;
  if (gimmick) {
    const gimmickMon = gimmick.mon,
      name = capitalizeWords(gimmickMon.name.replace(/^(MEGA|G-MAX) /, '')),
      state = gimmick.done ? 'done' : gimmickMon.fainted ? 'gone' : 'ready',
      isBond = !!gimmickMon.spec?.bond || /^ASH-/.test(gimmickMon.name);
    (megaButton.replaceChildren(
      isGmaxMon(gimmickMon)
        ? gmaxStatusText(gimmickMon, state, name)
        : state === 'done'
          ? isBond
            ? 'Battle Bond ✓'
            : 'Mega Evolved ✓'
          : state === 'gone'
            ? `${isBond ? 'Battle Bond' : 'Mega'}: ${name} fainted`
            : isBond
              ? `Battle Bond: ${name}`
              : `Mega Evolve ${name}`,
    ),
      state === 'ready' && appendKeyHint(megaButton, 'mega'),
      (megaButton.disabled = state !== 'ready'),
      megaButton.classList.toggle('done', state !== 'ready'),
      megaButton.classList.toggle('waiting', state === 'ready' && !activeFighters.includes(gimmickMon)),
      megaButton.classList.toggle('want', state === 'ready' && (match.wantMega || gimmick.want)));
  }
  const choosePrompt = byId('choose');
  choosingSeat
    ? ((choosePrompt.hidden = false),
      (choosePrompt.innerHTML = ''),
      choosePrompt.append(
        match.ffa ? 'Choose who goes in' : `Choose who goes in on the ${spotName(choosingSeat.slot)}`,
        el('small', '', `tap one below \xB7 auto-pick in ${Math.ceil((choosingSeat.chooseLeft || 0) / 60)} s`),
      ))
    : (choosePrompt.hidden = true);
  const note =
    choosingSeat || match.tall
      ? ''
      : match.slots.length > 1
        ? `Tap a fighter below to send it to the ${spotName(match.spot)} spot (tap a name above to pick the spot).`
        : '';
  (!match.ended &&
    byId('note').textContent !== note &&
    !byId('note').textContent.startsWith('Connection') &&
    (byId('note').textContent = note),
    (byId('surrenderBtn').hidden =
      battle.phase !== 'fight' ||
      battle.over ||
      !!match.ended ||
      match.format === 'tag' ||
      match.format === 'ffa' ||
      !!match.local?.adv ||
      !!match.local?.dojo));
  const secondsLeft = match.E.timeLeft(battle),
    clock = byId('clock'),
    suddenDeath = match.E.suddenDeath(battle);
  if (
    ((clock.hidden = battle.phase !== 'fight' || battle.over),
    setClock(
      clock,
      suddenDeath > 1
        ? `Sudden death \xB7 hits \xD7${suddenDeath.toFixed(1)} \xB7 ${minutesText(secondsLeft)}`
        : `${minutesText(secondsLeft)} left`,
    ),
    clock.classList.toggle('sd', suddenDeath > 1),
    clock.classList.toggle('warn', secondsLeft <= 30),
    suddenDeath > 1 &&
      !match.sdShown &&
      battle.phase === 'fight' &&
      !battle.over &&
      ((match.sdShown = true), notice('Sudden death! Every hit grows stronger until the clock runs out.', 3500)),
    renderFieldEffects(match, battle),
    innerWidth <= 700)
  ) {
    const miniSide = (side) => {
      const box = el('div', 'side' + (side === match.side ? ' you' : ''));
      for (const slot of [0, 1]) {
        const fighter = battle.fighters[slot * 2 + side];
        if (!fighter || fighter.hidden || fighter.fainted) continue;
        const hpBar = el('div', 'hp'),
          hpFill = el('i'),
          hpShare = Math.max(0, fighter.hp / fighter.maxHp);
        ((hpFill.style.width = `${hpShare * 100}%`),
          (hpFill.style.background = hpShare < 0.25 ? 'var(--bad)' : hpShare < 0.5 ? 'var(--accent)' : 'var(--good)'),
          hpBar.append(hpFill));
        const nameRow = el('div', 'nm');
        (nameRow.append(el('span', '', capitalizeWords(fighter.name)), el('span', 'muted', `${Math.max(0, Math.ceil(fighter.hp))} HP`)),
          box.append(nameRow, hpBar));
      }
      return box;
    };
    byId('mini').replaceChildren(miniSide(0), miniSide(1));
  }
}
// ---------------------------------------------------------------- the game loop
// The battle runs at 60 frames a second. lastFrameAt: the last animation frame's time; pendingFrameMs: time not yet stepped.
const VICTORY_HOP_FRAMES = 150,
  END_CARD_FRAME = 70,
  FRAME_BUFFER = 4;
let lastFrameAt = 0,
  pendingFrameMs = 0,
  controlsDrawnAt = 0;
/**
 * Each animation frame: steps the battle toward the server's frame (upTo), keeping FRAME_BUFFER frames behind it: a bit slower
 * when closer, faster when further; far behind it skips ahead. Local battles set upTo themselves. Then the end hops and the end
 * card after the result, the view, the sound and the controls. Replays go to stepReplay.
 * @param {number} now  the animation frame's time (ms)
 */
function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  const match = game;
  if (!match?.b || match.lost) {
    lastFrameAt = now;
    return;
  }
  // Frames over 100 ms count as slow (the connection stats, noteSlowFrame). A local battle has no server: once started and not
  // paused, the loop lets it run FRAME_BUFFER + 2 frames ahead, and ends it when the engine is done.
  (match.net &&
    !document.hidden &&
    now - lastFrameAt > 100 &&
    (match.net.slow++, (match.net.worst = Math.max(match.net.worst, now - lastFrameAt))),
    !liteMode && !match.replay && !document.hidden && match.begun && now - lastFrameAt > 100 && noteSlowFrame(match, now),
    match.local &&
      ((match.lastTick = now),
      (match.upTo =
        match.startAt != null && now >= match.startAt && !match.ended && !match.advPause && !match.userPause
          ? match.b.frame + FRAME_BUFFER + 2
          : match.b.frame),
      match.b.done && !match.ended && endLocalBattle(match)));
  // Speed: 0.85 closer than FRAME_BUFFER, 1.15 further than FRAME_BUFFER + 5 (at most 250 ms of time per animation frame). Over
  // 240 frames behind it jumps to 30 behind; over 12 behind it adds a quarter of the extra frames, and the sound skips late
  // effects. Under 60 behind the "reconnecting" note goes. In a free-for-all, Leave shows once your last fighter is down.
  const framesBehind = match.upTo - match.b.frame,
    catchingUp = framesBehind > 12,
    speed = match.replay ? 1 : framesBehind < FRAME_BUFFER ? 0.85 : framesBehind > FRAME_BUFFER + 5 ? 1.15 : 1;
  ((pendingFrameMs += Math.min(250, now - lastFrameAt) * speed), (lastFrameAt = now));
  let framesToStep = Math.floor(pendingFrameMs / (1e3 / 60));
  if (((pendingFrameMs -= framesToStep * (1e3 / 60)), match.replay)) {
    stepReplay(match, framesToStep, now);
    return;
  }
  if (
    (framesBehind > 240 ? (framesToStep = framesBehind - 30) : catchingUp && (framesToStep += Math.ceil((framesBehind - 12) / 4)),
    framesBehind < 60 && !byId('reconnect').hidden && (byId('reconnect').hidden = true),
    match.ffa && match.side >= 0 && !match.replay && !match.ended && !match.ffaOut && match.b.royale?.out?.includes(match.seat))
  ) {
    match.ffaOut = true;
    const leaveButton = byId('watchLeave');
    ((leaveButton.textContent = '✕ Leave'),
      (leaveButton.title = 'Your last fighter is down: leave now and keep your place'),
      (leaveButton.hidden = false),
      notice('Your last fighter is down. Watch to the end, or Leave: you keep your place.', 5e3));
  }
  // while on manual, online battles send 'alive' every second
  (steerTick(),
    !match.local &&
      !match.replay &&
      match.side >= 0 &&
      !match.ended &&
      isManual() &&
      now - (match.aliveAt || 0) > 1e3 &&
      ((match.aliveAt = now),
      send({
        t: 'alive',
      })));
  // each frame's inputs (the dojo's step may change them); every 300 frames (5 s) online battles send a 'hash' to check they are in step
  for (let i = 0; i < framesToStep && match.b.frame < match.upTo && !match.b.done; i++) {
    const frame = match.b.frame;
    (match.E.stepRanked(match.b, match.local?.dojo ? dojo.step(match, match.inputs.get(frame) || []) : match.inputs.get(frame) || []),
      match.inputs.delete(frame),
      match.b.frame % 300 === 0 &&
        !match.local &&
        (send({
          t: 'hash',
          frame: match.b.frame,
          h: match.E.stateHash(match.b),
          v: viewModeLabel(match),
        }),
        recordSnapshot(match)));
  }
  // After the result (match.post counts its frames): the battle keeps stepping, 3 frames at most per animation frame, up to
  // VICTORY_HOP_FRAMES + 600; the winner hops every 46 frames until VICTORY_HOP_FRAMES, and the end card comes at END_CARD_FRAME
  // (at once after an error before it, which is reported).
  if (match.b.done && match.ended && !match.local?.dojo)
    for (let i = 0; i < Math.min(framesToStep, 3) && match.post < VICTORY_HOP_FRAMES + 600; i++) {
      try {
        match.b.step();
      } catch (error) {
        match.post < END_CARD_FRAME && ((match.post = END_CARD_FRAME - 1), reportError(`after the result: ${error.message}`));
      }
      match.post++;
      const winner = match.b.winner;
      (winner &&
        !winner.fainted &&
        match.post % 46 === 1 &&
        match.post < VICTORY_HOP_FRAMES &&
        (winner.face(Math.PI / 2), winner.play(winner.sp?.anims?.Hop ? 'Hop' : 'Attack'), match.b.sfx('land', 0.45, winner.x)),
        match.post === END_CARD_FRAME && showEndCard());
    }
  // light graphics draw every other frame; the controls are redrawn every 66 ms (150 ms on light graphics)
  (match.audio?.update(catchingUp),
    (!liteMode || (oddFrame ^= 1)) && match.render(),
    now - controlsDrawnAt > (liteMode ? 150 : 66) && (renderControls(), (controlsDrawnAt = now)));
}
// ---------------------------------------------------------------- field effects
// weather and terrain -> [icon, name]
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
/**
 * The field effects line (#fieldFx): weather, terrains, tailwind and screens (Aurora Veil, else Reflect and Light Screen) per side,
 * each with its seconds left (60 ticks a second), 'low' at 3 s or less, an hourglass when extended. Redrawn only when it changes.
 * Weather and tailwind come from battle.rk, else weather14 and tailwind14; terrains keep the latest end of each kind.
 * @param {object} match
 * @param {object} battle  the engine's battle (match.b)
 */
function renderFieldEffects(match, battle) {
  const box = byId('fieldFx'),
    chips = [],
    secondsUntil = (tick) => Math.ceil((tick - battle.tick) / 60);
  if (battle.phase === 'fight' && !battle.over) {
    const weather =
      battle.rk?.weather?.until > battle.tick ? battle.rk.weather : battle.weather14?.until > battle.tick ? battle.weather14 : null;
    weather &&
      WEATHER_LABELS[weather.kind] &&
      chips.push([
        `${WEATHER_LABELS[weather.kind].join(' ')} ${secondsUntil(weather.until)}s${weather.long ? ' ⌛' : ''}`,
        secondsUntil(weather.until) <= 3,
      ]);
    const terrainEnds = {};
    for (const terrain of battle.rkTerrains || [])
      terrain.until > battle.tick &&
        TERRAIN_LABELS[terrain.kind] &&
        !(terrainEnds[terrain.kind] > terrain.until) &&
        (terrainEnds[terrain.kind] = terrain.until);
    for (const [kind, until] of Object.entries(terrainEnds))
      chips.push([`${TERRAIN_LABELS[kind].join(' ')} ${secondsUntil(until)}s`, secondsUntil(until) <= 3, 'terrain-' + kind]);
    const tailwind = battle.rk?.tailwind || battle.tailwind14,
      sideLabel = (side) => (side === match.side ? 'you' : match.side < 0 ? sideName(match.teams, side) : 'foe');
    (tailwind &&
      [0, 1].forEach((side) => {
        tailwind[side] > battle.tick &&
          chips.push([`\u{1F343} Tailwind (${sideLabel(side)}) ${secondsUntil(tailwind[side])}s`, secondsUntil(tailwind[side]) <= 3]);
      }),
      (battle.screens || []).forEach((sideScreens, side) => {
        if (!sideScreens) return;
        const longScreens = battle.rkField?.long?.[side] || {},
          addScreen = (icon, name, until, key) =>
            chips.push([
              `${icon} ${name} (${sideLabel(side)}) ${secondsUntil(until)}s${longScreens[key] ? ' ⌛' : ''}`,
              secondsUntil(until) <= 3,
            ]);
        sideScreens.m8bVeil > battle.tick
          ? addScreen('🌌', 'Aurora Veil', sideScreens.m8bVeil, 'm8bVeil')
          : (sideScreens.reflect > battle.tick && addScreen('🛡️', 'Reflect', sideScreens.reflect, 'reflect'),
            sideScreens.light > battle.tick && addScreen('✨', 'Light Screen', sideScreens.light, 'light'));
      }));
  }
  const key = chips.map((chip) => chip.join()).join('|');
  box.dataset.key !== key &&
    ((box.dataset.key = key),
    (box.hidden = !chips.length),
    box.replaceChildren(
      ...chips.map(([text, isLow, className]) => el('span', [isLow ? 'low' : '', className || ''].join(' ').trim(), text)),
    ));
}
// ---------------------------------------------------------------- results
// anonOption: {anon: true} for a free-for-all with "hide my name" ('ffaAnon') on, added to the queue request.
const anonOption = (battleFormat) =>
  battleFormat === 'ffa' && store.get('ffaAnon', false)
    ? {
        anon: true,
      }
    : {};
byId('anonBox').onchange = () => store.set('ffaAnon', byId('anonBox').checked);
const ordinal = (place) => ['', '1st', '2nd', '3rd', '4th'][place] || `${place}th`;
/**
 * The free-for-all result table: place, seat colour and name (hidden, last standing, left), points, K.O.s and assists; your
 * row marked. match is not used.
 * @param {object} match
 * @param {object} result  the result: table, me
 */
function renderFfaTable(match, result) {
  const table = byId('ffaTable');
  table.hidden = false;
  const headRow = el('tr');
  for (const heading of ['', 'Trainer', 'Pts', 'KOs', 'Ast']) headRow.append(el('th', '', heading));
  table.replaceChildren(
    headRow,
    ...result.table.map((entry, index) => {
      const row = el('tr', entry.seat === result.me ? 'me' : ''),
        nameCell = el('td'),
        swatch = el('i', 'sw');
      return (
        (swatch.style.background = SEAT_COLORS[entry.seat]),
        nameCell.append(
          swatch,
          `${entry.name}${entry.hidden ? ' (was hidden)' : ''}${entry.last ? ' · last standing' : ''}${entry.gone ? ' · left' : ''}`,
        ),
        row.append(
          el('td', '', ordinal(index + 1)),
          nameCell,
          el('td', 'n', String(entry.pts)),
          el('td', 'n', String(entry.kos)),
          el('td', 'n', String(entry.assists)),
        ),
        row
      );
    }),
  );
}
/**
 * The battle's result (the server's 'end', or a local battle's): sends the connection stats ('net') after more than 20 ticks,
 * hides the controls, keeps the ladder entry from before (for the end card's rating) and takes the new one (ranked), and sets
 * the banner when the server's winner is not the one the view shows. After a surrender or a catch the end card comes in 700 ms
 * (the game loop brings it otherwise).
 * @param {object} result  winner, surrender, caught, mode, ffa, table, played and the ladder fields
 */
function onGameEnd(result) {
  typeof result.played == 'number' && (me.played = result.played);
  const netStats = game?.net;
  netStats?.n > 20 &&
    (send({
      t: 'net',
      id: game.id,
      n: netStats.n,
      long: netStats.long,
      max: Math.round(netStats.max),
      slow: netStats.slow,
      worst: Math.round(netStats.worst),
      device: deviceLabel,
    }),
    (game.net = null));
  const match = game;
  if (!match) return;
  ((match.ended = result),
    (byId('controls').hidden = true),
    (byId('surrenderBtn').hidden = true),
    (byId('watchLeave').hidden = true),
    (byId('clock').hidden = true),
    (byId('fieldFx').hidden = true),
    (byId('note').textContent = ''),
    (byId('choose').hidden = true),
    (result.surrender != null || result.caught) &&
      !match.b?.done &&
      setTimeout(() => {
        game === match && byId('endCard').hidden && showEndCard();
      }, 700),
    (match.before = me.ladder[match.lk] || {
      pts: 0,
      tier: 'Beginner',
      rankName: rankOf(0).name,
      games: 0,
      wins: 0,
      losses: 0,
    }),
    (!result.mode || result.mode === 'ranked') && (me.ladder[match.lk] = ladderFields(result)));
  const shownWinner = match.b?.winner?.side ?? null;
  result.ffa
    ? result.table?.[0] && (match.bannerText = `${result.table[0].name.toUpperCase()} WINS!`)
    : shownWinner !== result.winner &&
      (match.bannerText = `${sideName(match.teams, result.winner).toUpperCase()} WIN${match.teams.filter((team, index) => (team.side ?? index) === result.winner).length > 1 ? '' : 'S'}!`);
}
/** A slow frame: 12 within 20 s switch to light graphics ('autoLite'), unless the quality was set by hand. */
function noteSlowFrame(match, now) {
  store.get('quality', null) ||
    ((match.slowAt = (match.slowAt || []).filter((time) => now - time < 2e4)),
    match.slowAt.push(now),
    !(match.slowAt.length < 12) &&
      ((liteMode = true),
      store.set('autoLite', true),
      setRender(match),
      notice('Your device was struggling, so the battle switched to light graphics. You can change it in your profile.', 6e3)));
}
let foundBlinkTimer = null;
/** A battle was found while the tab is hidden: a sound and a blinking tab title until the tab is shown again. */
function alertBattleFound() {
  if (!document.hidden || foundBlinkTimer) return;
  playSfx('ready', 1);
  const oldTitle = document.title;
  let blinkOn = false;
  foundBlinkTimer = setInterval(() => {
    ((blinkOn = !blinkOn), (document.title = blinkOn ? '⚔ Battle found!' : oldTitle));
  }, 1e3);
  const stopBlink = () => {
    document.hidden ||
      (clearInterval(foundBlinkTimer),
      (foundBlinkTimer = null),
      (document.title = oldTitle),
      document.removeEventListener('visibilitychange', stopBlink));
  };
  document.addEventListener('visibilitychange', stopBlink);
}
/** The "Match lost" end card (cut off, no server): stops the battle's sound and controls. */
function showMatchLost(text, title = 'Match lost') {
  const match = game;
  if (!match || match.lost) return;
  ((match.lost = true), match.audio?.stop(), (byId('controls').hidden = true), byId('stage').classList.add('dim'));
  const endCard = byId('endCard');
  ((endCard.hidden = false),
    (endCard.className = 'endcard lost'),
    (byId('endTitle').textContent = title),
    (byId('endSub').textContent = text),
    (byId('ratingBox').hidden = true));
}
// An online battle with no word from the server ('tick') for 8 s is lost.
setInterval(() => {
  const match = game;
  match?.b &&
    !match.local &&
    !match.ended &&
    !match.lost &&
    match.lastTick &&
    performance.now() - match.lastTick > 8e3 &&
    showMatchLost('No word from the server for 8 seconds. It does not count.');
}, 1e3);
/** Keeps the end card centred on the court, 12 px inside the window. */
function placeEndCard() {
  const endCard = byId('endCard');
  if (endCard.hidden) return;
  const stageBox = byId('stage').getBoundingClientRect(),
    height = endCard.offsetHeight,
    margin = 12,
    centerY = Math.max(height / 2 + margin, Math.min(innerHeight - height / 2 - margin, stageBox.top + stageBox.height / 2));
  endCard.style.top = `${Math.round(centerY)}px`;
}
(addEventListener('resize', placeEndCard),
  addEventListener('scroll', placeEndCard, {
    passive: true,
  }));
// ---------------------------------------------------------------- adventure battles
let onCatchResult = null;
/**
 * The adventure battle's bar: Ball and Run in wild battles, Pause, and Bag. Waits for the battle (every 300 ms, 150 tries). Placed
 * on the left of a phone held sideways, on the right of a small or touch screen, else in a row at the bottom right.
 * @param {number} [attempt]
 */
function addAdvBattleBar(attempt = 0) {
  const match = game;
  if (document.getElementById('advBattleBar') || match?.ended) return;
  if (!match?.local?.adv || !match.b) {
    attempt < 150 && setTimeout(() => addAdvBattleBar(attempt + 1), 300);
    return;
  }
  const bar = el('div', 'hl-bbar');
  bar.id = 'advBattleBar';
  const compact = innerWidth < 900 || matchMedia('(pointer: coarse)').matches,
    sideways = compact && innerWidth > innerHeight;
  Object.assign(
    bar.style,
    sideways
      ? {
          position: 'fixed',
          left: '10px',
          bottom: '10px',
          zIndex: 1500,
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }
      : compact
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
  const addButton = (label, onClick) => {
    const button = el('button', 'primary', label);
    return (
      Object.assign(button.style, {
        padding: '10px 18px',
        fontWeight: 900,
      }),
      (button.onclick = onClick),
      bar.append(button),
      button
    );
  };
  match.local.wild &&
    (addButton('🎒 Ball', () => {
      if (match.ended) return;
      if (match.advPause || !match.b.frame) {
        toast(match.b.frame ? 'Wait for the ball in the air first!' : 'The battle is about to start: throw once it begins!');
        return;
      }
      const save = adventure?.save?.(),
        itemData = adventure?.items?.() || {},
        balls = Object.entries(save?.bag || {}).filter(
          ([itemKey, count]) => count > 0 && (itemData[itemKey]?.kind === 'ball' || itemKey.endsWith('ball')),
        );
      if (!balls.length) {
        toast('You have no Poké Balls!');
        return;
      }
      const picker = el('div', 'hl-ballpick');
      Object.assign(picker.style, {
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
      for (const [itemKey, count] of balls) {
        const button = el('button', 'ghost', `${itemData[itemKey]?.name || itemKey} \xD7${count}`);
        ((button.onclick = () => {
          (picker.remove(), throwAdvBall(match, itemKey));
        }),
          picker.append(button));
      }
      const cancelButton = el('button', 'ghost', 'Cancel');
      ((cancelButton.onclick = () => picker.remove()), picker.append(cancelButton), document.body.append(picker));
    }),
    addButton('🏃 Run', () => {
      if (match.ended || match.advPause || match.userPause || !match.b.frame || performance.now() < (match.local.runLock || 0)) return;
      for (const openPicker of document.querySelectorAll('.hl-ballpick')) openPicker.remove();
      // The main games' escape rule: a lead at least as fast as the foe's always escapes, else the odds out of 256 are
      // own speed * 128 / foe speed, plus 30 for each earlier try. A failed run waits 1.5 s.
      const leadOf = (ownSide) => {
          const fighters = match.b.fighters.filter(
            (fighter) => fighter && (ownSide ? fighter.side === match.side : fighter.side !== match.side) && !fighter.fainted,
          );
          return fighters.find((fighter) => !fighter.hidden) || fighters[0];
        },
        ownLead = leadOf(true),
        foeLead = leadOf(false),
        ownSpeed = ownLead?.st?.spe || 1,
        foeSpeed = foeLead?.st?.spe || 1,
        tries = (match.local.runTries = (match.local.runTries || 0) + 1),
        escapeOdds = Math.floor((ownSpeed * 128) / foeSpeed) + 30 * (tries - 1);
      if (ownSpeed >= foeSpeed || Math.random() * 256 < escapeOdds) {
        send({
          t: 'surrender',
          run: true,
        });
        return;
      }
      ((match.local.runLock = performance.now() + 1500), toast("Can't escape!"));
    }));
  const pauseButton = addButton('⏸ Pause', () => setPaused(match));
  ((pauseButton.id = 'advPauseBtn'),
    addButton('💊 Bag', () => {
      if (match.ended || match.advPause || !match.b.frame || document.querySelector('.hl-ballpick')) return;
      const save = adventure?.save?.(),
        itemData = adventure?.items?.() || {},
        healingItems = Object.entries(save?.bag || {}).filter(
          ([itemKey, count]) =>
            count > 0 &&
            (itemData[itemKey]?.heal || itemData[itemKey]?.kind === 'status') &&
            !itemData[itemKey]?.revive &&
            !/revive/.test(itemKey),
        );
      if (!healingItems.length) {
        toast('You have no healing items!');
        return;
      }
      const picker = el('div', 'hl-ballpick');
      Object.assign(picker.style, {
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
      for (const [itemKey, count] of healingItems) {
        const button = el('button', 'ghost', `${itemData[itemKey]?.name || itemKey} \xD7${count}`);
        ((button.onclick = () => {
          picker.remove();
          const fighter = match.b.fighters.find(
              (candidate) => candidate && candidate.side === match.side && !candidate.hidden && !candidate.fainted,
            ),
            cures = itemData[itemKey]?.cures,
            curesStatus = cures && fighter && fighter.status && (cures.includes('all') || cures.includes(fighter.status));
          if (!fighter || (cures ? !curesStatus : fighter.hp >= fighter.maxHp)) {
            toast('It would have no effect.');
            return;
          }
          // the item works on the fighter now; 'advBattleItem' (battle id, item, the Pokémon's id) takes one from the bag
          const monIds = match.teams[match.side]?.monIds || [],
            monIndex = ownBattleMons(match).indexOf(fighter);
          (cures
            ? (fighter.status === 'slp' &&
                ((fighter.sleepT = 0),
                fighter.play?.('Idle', {
                  loop: true,
                })),
              (fighter.status = null),
              (fighter.toxic = false))
            : ((fighter.hp = Math.min(fighter.maxHp, fighter.hp + fighter.maxHp * (itemData[itemKey].heal || 0.35))),
              (fighter.hpChip = Math.max(fighter.hpChip ?? fighter.hp, fighter.hp))),
            match.b.text?.(fighter.x, fighter.y - 40, `${(itemData[itemKey]?.name || itemKey).toUpperCase()}!`, {
              kind: 'status',
              color: '#7cf08a',
              life: 70,
            }),
            send({
              t: 'advBattleItem',
              id: match.id,
              item: itemKey,
              mon: monIds[monIndex] ?? null,
            }));
        }),
          picker.append(button));
      }
      const cancelButton = el('button', 'ghost', 'Cancel');
      ((cancelButton.onclick = () => picker.remove()), picker.append(cancelButton), document.body.append(picker));
    }),
    document.body.append(bar),
    match.local.wild?.shiny && playShinySparkle(match));
}
/**
 * CSS position of the adventure's ball and bag pickers: bottom left (150 px in) on a small or touch screen held sideways, else bottom
 * right.
 */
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
/**
 * A wild shiny's entrance: once the foe is in view (shown, not fainted, almost opaque, after frame 0), "SHINY!" over it and the
 * sparkle of adventure/catch.js. Looks every 50 ms for up to 30 s (600 tries) and gives up if another battle takes over.
 * @param {object} advGame  the adventure battle (game)
 */
async function playShinySparkle(advGame) {
  for (let attempt = 0; attempt < 600 && game === advGame; attempt++) {
    const foe = advGame.b?.fighters?.find(
      (fighter) => fighter && fighter.side !== advGame.side && !fighter.hidden && !fighter.fainted && (fighter.alpha ?? 1) > 0.9,
    );
    if (foe && advGame.b.frame > 0) {
      const { shinySparkle: shinySparkle } = await import('/adventure/catch.js');
      (advGame.b.text?.(foe.x, foe.y - 50, 'SHINY!', {
        kind: 'status',
        color: '#ffe680',
        life: 90,
      }),
        await shinySparkle({
          canvas: byId('c'),
          b: advGame.b,
          foe: foe,
          W: advGame.E?.LAYOUT?.W || 1920,
        }));
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
/**
 * Throws a ball at the wild Pokémon; adventure/catch.js plays the throw and the shakes. The battle holds (advPause) meanwhile. The
 * server decides the catch: 'advCatch' with the foe's HP fraction and status, answered by 'advCatchResult' (through onCatchResult);
 * no answer in 8 s counts as a miss. Caught: the battle ends as caught; missed: it goes on.
 * @param {object} advGame  the adventure battle (game)
 * @param {string} ball  the ball's item key in the bag
 */
async function throwAdvBall(advGame, ball) {
  const foe = advGame.b.fighters.find((fighter) => fighter && fighter.side !== advGame.side && !fighter.hidden && !fighter.fainted);
  if (!foe) return;
  advGame.advPause = true;
  const { throwBall: throwBall } = await import('/adventure/catch.js'),
    throwResult = await throwBall({
      canvas: byId('c'),
      b: advGame.b,
      foe: foe,
      side: advGame.side,
      W: advGame.E?.LAYOUT?.W || 1920,
      ball: ball,
      name: foe.name,
      redraw: () => {
        try {
          advGame.render?.();
        } catch {}
      },
      ask: () =>
        new Promise((resolve) => {
          ((onCatchResult = (catchResult) => {
            ((onCatchResult = null), resolve(catchResult));
          }),
            send({
              t: 'advCatch',
              id: advGame.id,
              ball: ball,
              hp: foe.hp / foe.maxHp,
              status: foe.status || null,
              frame: advGame.b.frame,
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
  game === advGame &&
    (throwResult.caught
      ? ((advGame.local.caught = true),
        endLocalBattle(advGame, {
          caught: true,
        }))
      : (advGame.advPause = false));
}
// The adventure trainers who get the VS intro (startGame): the leader_, elite_, champion_, rival_ and brain_ trainers and four
// calm_ ones. The other trainers are "plain" and get showTrainerBanner instead. adventure/ow.js keeps the same list (MAJOR).
const MAJOR_TRAINER = /^(leader_|elite_|champion_|rival_|brain_|calm_(vesk|admins|dree_1|hale_1))/;
/**
 * The "<class> <name> wants to battle!" banner for a plain adventure trainer: it slides in from the left with the foe trainer's face,
 * stays 1.9 s, then slides out to the right and is removed.
 * @param {object} matchInfo  the battle as startGame got it (kept in game.advBanner until the battle is ready): local.trainer, teams, side
 */
function showTrainerBanner(matchInfo) {
  const trainer = matchInfo.local.trainer,
    foeTeam = matchInfo.teams.find((team, index) => (team.side ?? index) !== matchInfo.side),
    trainerTitle = `${trainer.cls ? trainer.cls + ' ' : ''}${trainer.name || foeTeam?.name || 'Trainer'}`;
  document.getElementById('advBanner')?.remove();
  const banner = el('div', 'adv-banner');
  ((banner.id = 'advBanner'),
    Object.assign(banner.style, {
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
  const face = new Image();
  ((face.src = faceUrl(foeTeam?.trainer || 'blue')),
    Object.assign(face.style, {
      width: '72px',
      height: '72px',
      imageRendering: 'pixelated',
      borderRadius: '12px',
      background: 'rgba(255,255,255,.08)',
    }),
    (face.alt = ''),
    banner.append(face, el('span', '', `${trainerTitle} wants to battle!`)),
    document.body.append(banner),
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        banner.style.transform = 'translateX(0)';
      }),
    ),
    setTimeout(() => {
      ((banner.style.transform = 'translateX(100%)'), setTimeout(() => banner.remove(), 400));
    }, 1900));
}
/**
 * Pauses or resumes a local battle (adventure, dojo): the userPause flag that gameLoop obeys, the text of #advPauseBtn, a dark
 * "PAUSED" veil (a tap on it resumes) and the music. A battle can only be paused once it has started (startAt is set).
 * @param {object} localGame  the local battle (game)
 * @param {boolean} [paused]  pause or resume; toggles by default
 */
function setPaused(localGame, paused = !localGame.userPause) {
  if (localGame.ended || !localGame.b || (paused && localGame.startAt == null)) return;
  localGame.userPause = paused;
  const pauseButton = byId('advPauseBtn');
  pauseButton && (pauseButton.textContent = paused ? '▶ Resume' : '⏸ Pause');
  let veil = byId('advPauseVeil');
  (paused &&
    !veil &&
    ((veil = el('div')),
    (veil.id = 'advPauseVeil'),
    Object.assign(veil.style, {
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
    veil.append(
      el('div', '', 'PAUSED'),
      Object.assign(el('div', '', 'P, Esc or tap to go on'), {
        style: 'font: 600 15px Arial; opacity: .8; letter-spacing: 0',
      }),
    ),
    (veil.onclick = () => setPaused(localGame, false)),
    document.body.append(veil)),
    paused || veil?.remove());
  try {
    paused ? localGame.audio?.pauseMusic?.() : localGame.audio?.resumeMusic?.();
  } catch {}
}
// Adventure battle keys: P pauses or resumes; Esc resumes, or pauses unless a ball is in the air. Not while the ball picker is open.
addEventListener('keydown', (event) => {
  const currentGame = game;
  !currentGame?.local?.adv ||
    currentGame.ended ||
    !currentGame.b ||
    document.querySelector('.hl-ballpick') ||
    (event.code === 'KeyP' || (event.code === 'Escape' && currentGame.userPause)
      ? (event.preventDefault(), setPaused(currentGame))
      : event.code === 'Escape' && !currentGame.advPause && (event.preventDefault(), setPaused(currentGame, true)));
});
// ---------------------------------------------------------------- the end card
/**
 * The end card of an adventure battle: Gotcha!, a win, "Got away safely!" (the player ran) or a loss, and the foe, with no buttons.
 * 1.4 s later, if the card is still up, it shows the menu button and presses "Back to the map" (#rematchBtn) by itself.
 * @param {object} advGame  the ended battle (game)
 * @param {object} result  game.ended: caught, surrender, timeout
 * @param {boolean} won  the player won
 */
function renderAdvEnd(advGame, result, won) {
  const trainer = advGame.local.trainer,
    wild = advGame.local.wild,
    foeName = trainer
      ? `${trainer.cls ? trainer.cls + ' ' : ''}${trainer.name}`
      : `the wild ${(wild?.key && advGame.teams[1]?.name) || ''}`;
  ((byId('endTitle').textContent = result.caught
    ? 'Gotcha!'
    : won
      ? trainer
        ? `You defeated ${trainer.name}!`
        : 'You won!'
      : result.surrender != null
        ? 'Got away safely!'
        : 'You lost…'),
    (byId('endSub').textContent = [
      result.timeout ? 'Time ran out: decided on remaining HP' : '',
      trainer ? foeName : `${advGame.teams[1]?.name || ''} Lv. ${wild?.level ?? ''}`,
    ]
      .filter(Boolean)
      .join(' · ')));
  for (const id of ['ratingBox', 'askRematchBtn', 'endShareBtn', 'replayBtn', 'rematchNote', 'endOppBtn']) byId(id).hidden = true;
  ((byId('rematchBtn').hidden = true),
    (byId('rematchBtn').textContent = 'Back to the map'),
    (byId('menuBtn').hidden = true),
    placeEndCard(),
    setTimeout(() => {
      game === advGame && !byId('endCard').hidden && ((byId('menuBtn').hidden = false), byId('rematchBtn').click());
    }, 1400));
}
/**
 * The end card of a Battle Tower battle: Victory (Boss defeated!) or Defeat with the floor, the win effect on a win, and one button:
 * "Choose your reward" after a win, "See your run" after a loss.
 * @param {object} towerGame  the ended battle (game); its local holds floor and boss
 * @param {object} result  game.ended: surrender, timeout
 * @param {boolean} won  the player won
 */
function renderTowerEnd(towerGame, result, won) {
  const towerRun = towerGame.local;
  ((byId('endTitle').textContent = won ? (towerRun.boss ? 'Boss defeated!' : 'Victory!') : 'Defeat'),
    (byId('endSub').textContent = [
      result.surrender != null ? 'You gave up' : '',
      result.timeout ? 'Time ran out: decided on remaining HP' : '',
      won ? `Floor ${towerRun.floor} cleared!` : `Your run ends on floor ${towerRun.floor}: ${towerRun.floor - 1} cleared`,
    ]
      .filter(Boolean)
      .join(' · ')));
  for (const id of ['ratingBox', 'askRematchBtn', 'endShareBtn', 'replayBtn', 'rematchNote']) byId(id).hidden = true;
  (won && showWinEffect(me.look?.win),
    (byId('rematchBtn').hidden = false),
    (byId('rematchBtn').className = 'primary'),
    (byId('rematchBtn').textContent = won ? 'Choose your reward' : 'See your run'),
    (byId('menuBtn').textContent = 'Main menu'),
    placeEndCard(),
    byId('rematchBtn').focus({
      preventScroll: true,
    }));
}
// ---------------------------------------------------------------- asks after a battle: link Discord, follow on YouTube
// Both asks are switched off: 1 / 0 is Infinity, so nobody has played enough battles. planAsk plans an ask after a battle and
// showPlannedAsk shows it when the battle is left, at most once a page visit (askedThisVisit).
const DISCORD_ASK_AFTER = 1 / 0;
let discordAskDue = false;
const YOUTUBE_ASK_AFTER = 1 / 0;
let youtubeAskDue = false,
  askedThisVisit = false;
// Due: never asked (on the account, or in this browser: store 'discordAsked' / 'ytAsked'), Discord not linked yet, enough battles.
const shouldAskDiscord = () =>
    !me.discordAsked && !store.get('discordAsked', false) && !me.discord?.linked && (me.played || 0) >= DISCORD_ASK_AFTER,
  shouldAskYoutube = () => !me.ytAsked && !store.get('ytAsked', false) && (me.played || 0) >= YOUTUBE_ASK_AFTER;
/**
 * After a battle: plans the Discord ask, else the YouTube ask, when one is due. Never after a replay, when watching, after an adventure
 * battle or a battle with the 'wild' boon, or when an ask was shown on this page already.
 * @param {object} result  game.ended
 */
function planAsk(result) {
  result.replay ||
    result.side === -1 ||
    result.mode === 'adventure' ||
    game?.teams?.some((team) => team?.boons?.includes('wild')) ||
    askedThisVisit ||
    (shouldAskDiscord() ? (discordAskDue = true) : shouldAskYoutube() && (youtubeAskDue = true));
}
/**
 * Shows the planned ask if it is still due: marks it asked (account, this browser, server) and opens #ytModal or #discordModal 0.7 s
 * later, unless a battle has started by then.
 */
function showPlannedAsk() {
  if (!discordAskDue && !youtubeAskDue) return;
  const askYoutube = !discordAskDue;
  if (((discordAskDue = youtubeAskDue = false), askedThisVisit || (askYoutube ? !shouldAskYoutube() : !shouldAskDiscord()))) return;
  ((askedThisVisit = true),
    askYoutube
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
  const modalId = askYoutube ? 'ytModal' : 'discordModal';
  setTimeout(() => {
    byId(modalId) && !game && (byId(modalId).hidden = false);
  }, 700);
}
/**
 * The end card's held items (#endItems, made once under #endSub): a chip per fighter with a known held item and what it did, from the
 * battle's item log (rkItemLog). A Life Orb counts the hits it took HP for (log entries 'cost') and says when it was knocked off;
 * other items list what they did. Hidden when nobody held an item. The player's own chips get the class mine.
 * @param {object} endedGame  the ended battle (game)
 */
function renderEndItems(endedGame) {
  let box = byId('endItems');
  box || ((box = el('div', 'enditems')), (box.id = 'endItems'), byId('endSub').after(box));
  const battle = endedGame.b,
    itemLog = battle?.rkItemLog || [],
    rows = [];
  for (const team of battle?.teams || [])
    for (const fighter of team.mons) {
      if (!fighter?.rkItem || !HELD[fighter.rkItem] || rows.some((row) => row.f === fighter)) continue;
      const uses = itemLog.filter((entry) => entry.name === fighter.name && entry.side === fighter.side && entry.key === fighter.rkItem),
        hitsPaid = uses.filter((entry) => entry.what === 'cost').length,
        effects = uses.filter((entry) => entry.what !== 'cost'),
        summary =
          fighter.rkItem === 'lifeorb'
            ? (hitsPaid ? `${hitsPaid} hit${hitsPaid > 1 ? 's' : ''} paid for` : 'not used') + (fighter.rkItemLost ? ', knocked off' : '')
            : effects.length
              ? effects
                  .map((entry) => entry.what.toLowerCase() || 'used')
                  .filter((effect, index, list) => list.indexOf(effect) === index)
                  .join(', ')
              : fighter.rkItemGone
                ? 'used'
                : '';
      rows.push({
        f: fighter,
        side: fighter.side,
        what: summary,
      });
    }
  if (((box.hidden = !rows.length), !rows.length)) {
    box.replaceChildren();
    return;
  }
  box.replaceChildren(
    el('b', 'small', 'Items'),
    ...rows.map(({ f: fighter, side: side, what: summary }) => {
      const chip = el('span', 'enditem' + (side === endedGame.side ? ' mine' : ''));
      return (
        chip.append(
          heldItemIcon(fighter.rkItem),
          document.createTextNode(` ${capitalizeWords(fighter.name)}: ${HELD[fighter.rkItem].name}${summary ? ` (${summary})` : ''}`),
        ),
        chip
      );
    }),
  );
}
/**
 * The end card of the battle that just ended (game.ended): the title (victory, defeat, a free-for-all place, or who won for a
 * spectator), surrender and timeout notes, held items, and the opponent's card button. A replay stops there. Then an ask may be
 * planned (planAsk); the Tower and the adventure have their own cards; other battles get the record, the rating (the rank animation
 * when ranked), the win effect, and the rematch, new opponent, share and menu buttons.
 */
function showEndCard() {
  const endedGame = game,
    result = endedGame.ended,
    won = result.ffa ? result.place === 1 : result.winner === result.side,
    ratingBefore = endedGame.before;
  ((byId('ffaTable').hidden = true),
    endedGame.b?.banner && (endedGame.b.banner.rkHide = true),
    byId('stage').classList.add('dim'),
    (byId('rotateHint').hidden = true),
    renderEndSayBar(endedGame, result));
  const card = byId('endCard');
  ((card.hidden = false), (card.className = 'endcard ' + (won ? 'won' : 'lost')), (byId('ratingBox').hidden = false));
  const ranked = !result.mode || result.mode === 'ranked',
    spectator = result.side === -1;
  ((byId('endTitle').textContent = result.ffa
    ? spectator
      ? `${result.table?.[0]?.name || '?'} wins!`
      : won
        ? 'Victory! 1st place'
        : `${ordinal(result.place)} place`
    : spectator
      ? `${sideName(endedGame.teams, result.winner)} win${endedGame.teams.filter((team, index) => (team.side ?? index) === result.winner).length > 1 ? '' : 's'}!`
      : won
        ? 'Victory!'
        : 'Defeat'),
    result.ffa && result.table && renderFfaTable(endedGame, result),
    renderEndItems(endedGame),
    result.ffa && !won && !spectator && (card.className = 'endcard ' + (result.place === 2 ? 'won' : 'lost')));
  const surrenderText =
    result.surrender == null
      ? ''
      : spectator
        ? `${sideName(endedGame.teams, result.surrender)} surrendered`
        : result.surrender === result.side
          ? 'You surrendered'
          : 'Your opponent surrendered';
  ((byId('replayBtn').hidden = !result.num), (byId('replayBtn').textContent = result.replay ? 'Watch again' : 'Watch replay'));
  // The opponent for the card button: in a two-team battle the other side. A spectator (side -1) gets one only in a replay of a
  // battle they played in.
  const myIndex =
      endedGame.teams.length === 2 && result.replay ? endedGame.teams.findIndex((team) => team.name && team.name === me.name) : -1,
    opponent =
      endedGame.teams.length !== 2
        ? null
        : spectator
          ? myIndex >= 0
            ? endedGame.teams[1 - myIndex]
            : null
          : endedGame.teams.find((team, index) => (team.side ?? index) !== result.side);
  if (
    ((byId('endOppBtn').hidden = !opponent || opponent.bot || !opponent.name),
    (byId('endOppBtn').onclick = null),
    opponent &&
      !opponent.bot &&
      opponent.name &&
      ((byId('endOppBtn').textContent = `${opponent.name}'s card`), (byId('endOppBtn').onclick = () => openPlayerCard(opponent.name))),
    result.replay)
  ) {
    ((byId('endSub').textContent = ['Replay', surrenderText, result.timeout ? 'Time ran out: decided on remaining HP' : '']
      .filter(Boolean)
      .join(' · ')),
      (byId('ratingBox').hidden = true),
      (byId('rematchBtn').hidden = true),
      (byId('menuBtn').textContent = 'Close'),
      placeEndCard(),
      byId('replayBtn').focus({
        preventScroll: true,
      }));
    return;
  }
  if ((planAsk(result), result.mode === 'tower')) {
    renderTowerEnd(endedGame, result, won);
    return;
  }
  if (result.mode === 'adventure') {
    renderAdvEnd(endedGame, result, won);
    return;
  }
  ((byId('endSub').textContent = [
    surrenderText,
    result.timeout ? 'Time ran out: decided on remaining HP' : '',
    result.forfeit ? 'You were disconnected' : '',
    result.oppForfeit ? 'Your opponent left the match' : '',
    result.ffa && result.timeout ? 'Time ran out' : '',
    ranked
      ? `Record ${result.allWins ?? result.wins}W\u2013${result.allLosses ?? result.losses}L (${formatName(endedGame.format)})`
      : `${
          catchEvolveLabel({
            mode: result.mode,
            teams: endedGame.teams,
          }) || `${MODE_NAMES[result.mode]} ${formatName(endedGame.format)}`
        }: no rank points`,
  ]
    .filter(Boolean)
    .join(' · ')),
    (byId('ratingBox').hidden = !ranked),
    ranked &&
      animateRank(ratingBefore, me.ladder[endedGame.lk], {
        ...result,
        format: endedGame.lk,
      }),
    won && !spectator && showWinEffect(me.look?.win),
    (byId('rematchBtn').hidden = spectator || result.mode === 'friendly' || result.mode === 'cup'),
    (byId('endShareBtn').hidden = spectator || !result.num));
  const canAskRematch =
    !spectator && (!result.mode || result.mode === 'ranked' || result.mode === 'casual') && endedGame.teams.length === 2;
  ((byId('askRematchBtn').hidden = !canAskRematch),
    (byId('askRematchBtn').disabled = false),
    (byId('askRematchBtn').textContent = 'Rematch'),
    byId('askRematchBtn').classList.remove('asked'),
    (byId('rematchBtn').innerHTML = canAskRematch ? 'Find new opponent' : 'Play again <span class="muted-in">same team</span>'),
    (byId('rematchBtn').className = canAskRematch ? '' : 'primary'),
    (byId('rematchNote').hidden = true),
    (byId('menuBtn').textContent = me.room ? 'Back to room' : me.cup ? 'Back to tournament' : 'Main menu'),
    placeEndCard(),
    setTimeout(placeEndCard, 2800),
    byId(canAskRematch ? 'askRematchBtn' : 'rematchBtn').focus({
      preventScroll: true,
    }));
}
// ---------------------------------------------------------------- the rank wheel and the rating
// TIER_WHEEL_COLORS: tier -> the wheel's ball colours [top half, band, the two small accent squares (none for Beginner and Poké
// Ball)]. WHEEL_TICKS: the ticks around the wheel, lit up to the fill.
const TIER_WHEEL_COLORS = {
    Beginner: ['#8a90a8', '#3a3f52'],
    'Poké Ball': ['#e8341c', '#15151b'],
    'Great Ball': ['#2f6fe0', '#15151b', '#e3262f'],
    'Ultra Ball': ['#22242c', '#15151b', '#ffd21f'],
    'Master Ball': ['#7b3ad0', '#15151b', '#ff7ad1'],
    Champion: ['#f4c94a', '#7a5a0a', '#fff1a8'],
  },
  WHEEL_TICKS = 36;
// Each wheel's SVG gradient needs an id of its own: the page can have two wheels (the setup panel's and the end card's).
let wheelGradientCount = 0;
/**
 * Draws the rank wheel's SVG into an element, once: 36 ticks around, a track and a fill ring (pathLength 100, so its dash is a
 * percentage), 12 separators, a Poké Ball emblem on a diamond, and the rank text. setRankWheel colours and fills it.
 * @param {HTMLElement} [box]  the wheel's element (#rWheel, the end card's, by default)
 */
function drawRankWheel(box = byId('rWheel')) {
  if (box.querySelector('svg')) return;
  const gradientId = `wgrad${++wheelGradientCount}`,
    ticks = Array.from(
      {
        length: WHEEL_TICKS,
      },
      (unused, i) => {
        const angle = (i / WHEEL_TICKS) * Math.PI * 2 - Math.PI / 2,
          dx = Math.cos(angle),
          dy = Math.sin(angle);
        return `<line class="wt" x1="${(60 + dx * 53).toFixed(1)}" y1="${(60 + dy * 53).toFixed(1)}" x2="${(60 + dx * 58).toFixed(1)}" y2="${(60 + dy * 58).toFixed(1)}"/>`;
      },
    ).join(''),
    separators = Array.from(
      {
        length: 12,
      },
      (unused, i) => `<line x1="60" y1="8" x2="60" y2="22" transform="rotate(${i * 30} 60 60)"/>`,
    ).join('');
  box.insertAdjacentHTML(
    'afterbegin',
    `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--wc, #2f6fe0)"/><stop offset="1" stop-color="#d6f531"/></linearGradient></defs>
    <g class="wticks">${ticks}</g><circle cx="60" cy="60" r="44" class="wtrack"/><circle cx="60" cy="60" r="44" class="wfill" stroke="url(#${gradientId})" pathLength="100" transform="rotate(-90 60 60)"/>
    <g class="wseps">${separators}</g><circle cx="60" cy="60" r="36" class="wcore"/>
    <g class="wemblem"><rect x="41" y="38" width="38" height="38" rx="6" transform="rotate(45 60 57)" class="wdia"/>
      <path class="wtop" d="M47 57a13 13 0 0 1 26 0z"/><path class="wbot" d="M47 57a13 13 0 0 0 26 0z" fill="#f4f4f6"/><rect x="47" y="55.5" width="26" height="3" class="wband"/>
      <rect class="wacc" x="51" y="47" width="5" height="5"/><rect class="wacc" x="64" y="47" width="5" height="5"/><circle cx="60" cy="57" r="4.5" fill="#15151b"/><circle cx="60" cy="57" r="2.6" fill="#f4f4f6"/></g>
    <text x="60" y="94" text-anchor="middle" class="wrank"></text></svg>`,
  );
}
/**
 * Fills a rank wheel: the ring and the lit ticks to a fraction, the ball in the tier's colours, and "RANK n" (when there is no rank
 * number: "TOP 5%" for Champion, else "MASTER").
 * @param {number} fraction  how far through the rank, 0-1
 * @param {object} rank  rankOf(): tier and rank
 * @param {HTMLElement} [box]  the wheel's element (#rWheel by default)
 */
function setRankWheel(fraction, rank, box = byId('rWheel')) {
  const [topColor, bandColor, accentColor] = TIER_WHEEL_COLORS[rank.tier] || TIER_WHEEL_COLORS.Beginner;
  // --wc starts the fill's gradient: the ball's top colour, but the Ultra Ball's yellow for its dark top
  (box.style.setProperty('--wc', topColor === '#22242c' ? '#ffd21f' : topColor),
    (box.querySelector('.wfill').style.strokeDasharray = `${Math.max(0, Math.min(100, fraction * 100)).toFixed(2)} 100`),
    box.querySelector('.wtop').setAttribute('fill', topColor),
    box.querySelector('.wband').setAttribute('fill', bandColor),
    box.querySelectorAll('.wacc').forEach((accent) => {
      accent.setAttribute('fill', accentColor || 'none');
    }),
    (box.querySelector('.wrank').textContent = rank.rank ? `RANK ${rank.rank}` : rank.tier === 'Champion' ? 'TOP 5%' : 'MASTER'));
  const litTicks = Math.round(fraction * WHEEL_TICKS);
  box.querySelectorAll('.wt').forEach((tick, i) => tick.classList.toggle('on', i < litTicks));
}
/**
 * The setup panel's rank (#rating) in the chosen format: a small wheel, the rank's name, the points and how many are left to the next
 * rank. Before the first ranked battle: "Unranked" with an empty wheel that reads NEW. In casual mode only a line.
 */
function renderRating() {
  const box = byId('rating');
  if (mode !== 'ranked') {
    ((box.className = 'standing'), (box.textContent = 'Unranked: no rating change'));
    return;
  }
  const standing = me.ladder[formatKey()] || {
      pts: 0,
      tier: 'Beginner',
    },
    points = standing.pts ?? 0,
    rank = rankOf(points, standing.tier === 'Champion');
  let wheel = box.querySelector('.rwheel');
  wheel || ((box.textContent = ''), (wheel = el('span', 'rwheel mw')), box.append(wheel, el('span', 'mtx')), drawRankWheel(wheel));
  const unranked = !standing.games && !points;
  ((box.className = 'standing mstand' + (unranked ? ' fresh' : '')),
    setRankWheel(unranked ? 0 : rank.hi == null ? 1 : (points - rank.lo) / (rank.hi - rank.lo), rank, wheel),
    unranked && (wheel.querySelector('.wrank').textContent = 'NEW'),
    box
      .querySelector('.mtx')
      .replaceChildren(
        el('b', '', unranked ? 'Unranked' : standing.rankName || rank.name),
        el(
          'small',
          '',
          unranked
            ? 'No ranked battles yet'
            : `${ptsText(points, formatKey())}${rank.hi == null ? '' : ` \xB7 ${rank.hi - points} to ${rank.next}`}`,
        ),
      ),
    (box.title = unranked
      ? `${formatName(formatKey())}: no ranked battles yet this season`
      : `${formatName(formatKey())}: ${standing.rankName || rank.name}, ${ptsText(points, formatKey())}`));
}
/**
 * The end card's rating: the change (+n) at once, then from 0.5 s on the points count from before to after (1.4 s, or 2.2 s when the
 * rank changes; eased in and out) with the tier, rank, wheel and what is left to the next rank. The wheel bursts (up) or drops
 * (down) with a sound each time the rank changes on the way. At the end a news line says why: promotion, rank up or down, a win
 * streak bonus, bots, or a stronger or weaker opponent.
 * @param {object} before  the ladder entry before the battle (game.before): pts, tier, rankName
 * @param {object} after  the ladder entry now (me.ladder[format]): pts, tier, rankName, streak
 * @param {object} result  game.ended with the ladder's format: delta, bonus, vsBots, winner, side
 */
function animateRank(before, after, result) {
  const pointsLabel = byId('rNum'),
    deltaLabel = byId('rDelta'),
    tierLabel = byId('rTier'),
    rankLabel = byId('rRank'),
    news = byId('rNews'),
    dots = byId('rDots'),
    nextLabel = byId('rNext'),
    wheel = byId('rWheel'),
    gainLabel = byId('rGain');
  drawRankWheel();
  const delta = result.delta ?? 0;
  ((deltaLabel.textContent = `${delta >= 0 ? '+' : ''}${delta}`),
    (deltaLabel.className = 'delta ' + (delta > 0 ? 'up' : delta < 0 ? 'down' : '')),
    (gainLabel.textContent = delta ? `${delta > 0 ? '+' : ''}${delta}` : ''),
    (gainLabel.className = 'rgain ' + (delta > 0 ? 'up' : 'down')),
    (news.textContent = ''),
    (news.className = 'news'),
    (dots.hidden = true));
  const fromPoints = before.pts ?? 0,
    toPoints = after.pts ?? 0,
    isChampion = after.tier === 'Champion',
    rankChanges = rankOf(fromPoints).name !== rankOf(toPoints, isChampion).name,
    startTime = performance.now() + 500,
    duration = rankChanges ? 2200 : 1400,
    ease = (fraction) => (fraction < 0.5 ? 4 * fraction * fraction * fraction : 1 - Math.pow(-2 * fraction + 2, 3) / 2);
  let shownRankName = null;
  // Shows a points value with its rank. Reading wheel.offsetWidth between removing and adding a class restarts its CSS animation.
  const showPoints = (points, rank) => {
    ((pointsLabel.textContent = ptsText(points, result.format || '')),
      (tierLabel.textContent = rank.tier),
      (tierLabel.dataset.tier = rank.tier),
      (rankLabel.textContent = rank.rank ? `Rank ${rank.rank}` : rank.tier === 'Champion' ? 'Top 5%' : 'Top tier'),
      setRankWheel(rank.hi == null ? 1 : (points - rank.lo) / (rank.hi - rank.lo), rank),
      (nextLabel.textContent =
        rank.hi == null
          ? isChampion
            ? 'Champion: the top 5% of Master Ball (at least 3)'
            : 'The top 5% of Master Ball (at least 3) become Champion'
          : `${rank.hi - points} to ${rank.next}`),
      shownRankName &&
        shownRankName !== rank.name &&
        (wheel.classList.remove('burst'),
        wheel.offsetWidth,
        wheel.classList.add(toPoints > fromPoints ? 'burst' : 'drop'),
        playSfx('clash', 0.35)),
      (shownRankName = rank.name));
  };
  (wheel.classList.remove('burst', 'drop'), gainLabel.classList.remove('go'), showPoints(fromPoints, rankOf(fromPoints)));
  const step = (now) => {
    const fraction = Math.max(0, Math.min(1, (now - startTime) / duration)),
      points = Math.round(fromPoints + (toPoints - fromPoints) * ease(fraction));
    if (
      (fraction > 0 && !gainLabel.classList.contains('go') && delta && gainLabel.classList.add('go'),
      showPoints(points, fraction < 1 ? rankOf(points) : rankOf(toPoints, isChampion)),
      fraction < 1)
    ) {
      requestAnimationFrame(step);
      return;
    }
    // The count is done: the news line. A win worth 13 points or more reads "a stronger player", 1 to 7 "a weaker player".
    const promoted = TIERS.indexOf(after.tier) > TIERS.indexOf(before.tier),
      rankedUp = after.rankName !== before.rankName && toPoints > fromPoints,
      rankedDown = after.rankName !== before.rankName && toPoints < fromPoints;
    ((news.textContent = promoted
      ? `Promoted to ${after.tier}!`
      : rankedUp
        ? `Up to ${after.rankName}!`
        : rankedDown
          ? `Down to ${after.rankName}`
          : result.bonus
            ? `${after.streak} wins in a row: +${result.bonus} bonus`
            : result.vsBots && result.winner === result.side
              ? delta
                ? 'Win against a bot: half points'
                : 'From Master Ball up, only wins against people count'
              : !result.vsBots && result.winner === result.side && delta >= 13
                ? 'Beat a stronger player: more points'
                : !result.vsBots && result.winner === result.side && delta > 0 && delta <= 7
                  ? 'Win against a weaker player: fewer points'
                  : ''),
      news.textContent && (news.className = 'news pop'),
      promoted && (wheel.classList.remove('burst'), wheel.offsetWidth, wheel.classList.add('promo')));
  };
  requestAnimationFrame(step);
}
/**
 * Leaves the battle screen: shows a planned ask, leaves full screen, stops the battle's audio, drops the 3D view, clears game and the
 * battle's body classes, puts the pad back before #mini, and hides the end card and the replay bar.
 */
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
// Surrender takes two taps within 3 s: the first one arms the button ("Tap again to give up"). Adventure battles have their own Run.
let surrenderArmTimer = null;
byId('surrenderBtn').onclick = () => {
  if (game?.local?.adv) return;
  const button = byId('surrenderBtn');
  if (isPlaying()) {
    if (!button.classList.contains('arm')) {
      (button.classList.add('arm'),
        (button.textContent = 'Tap again to give up'),
        clearTimeout(surrenderArmTimer),
        (surrenderArmTimer = setTimeout(() => {
          (button.classList.remove('arm'), (button.textContent = 'Surrender'));
        }, 3e3)));
      return;
    }
    (clearTimeout(surrenderArmTimer),
      button.classList.remove('arm'),
      (button.textContent = 'Surrender'),
      (button.hidden = true),
      send({
        t: 'surrender',
      }));
  }
};
// ---------------------------------------------------------------- move previews
// A move preview is a short battle run on this device: the fighter uses the move again and again on a training dummy (DUMMY_KEY)
// that never runs out of HP. PREVIEW_FRAMES: 30 s at 60 frames a second.
const DUMMY_KEY = 'magikarpNM',
  PREVIEW_FRAMES = 60 * 30,
  DUMMY_HP = 3e3;
/**
 * Runs before each preview frame: keeps the dummy (side 1) at DUMMY_HP or more, and heals it and the fighter (side 0) to full when
 * below half. A COUNTER_DUMMY that stands idle over 60 px away is put 50 px from the fighter, and it answers each new action of the
 * fighter with its first move (battle.rkPvSeen holds the action already answered).
 * @param {object} battle  the preview's battle
 * @param {object[]} inputs  this frame's inputs
 * @returns {object[]} the inputs, plus the dummy's move when it answers
 */
function previewDummyInputs(battle, inputs = []) {
  const dummy = battle.fighters?.find((fighter) => fighter && fighter.side === 1);
  if (!dummy || dummy.fainted) return inputs;
  (dummy.maxHp < DUMMY_HP && ((dummy.maxHp = DUMMY_HP), (dummy.hp = DUMMY_HP)), dummy.hp < dummy.maxHp * 0.5 && (dummy.hp = dummy.maxHp));
  const user = battle.fighters?.find((fighter) => fighter && fighter.side === 0);
  if (!user || user.fainted) return inputs;
  if (
    (user.hp < user.maxHp * 0.5 && (user.hp = user.maxHp),
    dummy.rkKey === COUNTER_DUMMY.key && !dummy.action && !dummy.hidden && Math.hypot(dummy.x - user.x, dummy.y - user.y) > 60)
  ) {
    const angle = Math.atan2(dummy.y - user.y, dummy.x - user.x);
    ((dummy.x = user.x + Math.cos(angle) * 50), (dummy.y = user.y + Math.sin(angle) * 50));
  }
  return dummy.rkKey !== COUNTER_DUMMY.key || !user.action || user.action === battle.rkPvSeen || dummy.action || dummy.hidden
    ? inputs
    : ((battle.rkPvSeen = user.action),
      [
        ...inputs,
        {
          at: battle.frame,
          side: 1,
          kind: 'move',
          name: dummy.moves?.[0]?.name,
        },
      ]);
}
// Moves that only show against a foe that attacks (counters, protections, copies). Their preview uses COUNTER_DUMMY: a Snorlax that
// attacks about every 100 frames, with a special move against Mirror Coat and a physical one otherwise.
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
  // a reactive move, the dummy's species exists, and the fighter is not that species
  needsAttackingDummy = (moveLabel, speciesKey) =>
    REACTIVE_MOVES.has(moveLabel) && !!INFO[COUNTER_DUMMY.key] && speciesKey !== COUNTER_DUMMY.key;
/**
 * The preview battle's setup. Every half second (30 frames) the fighter's auto attack is set off and the dummy is held still (manual,
 * no auto attack or guard); from frame 60 on the fighter uses the move. With the attacking dummy the dummy is COUNTER_DUMMY (its
 * answering move first) and attacks about every "every" frames from frame 90; otherwise the dummy is DUMMY_KEY (or another species
 * if that one is missing) with its default moves. Always on the first arena.
 * @param {string} speciesKey  the fighter
 * @param {string} moveId  the move's id
 * @param {string} moveLabel  the move's name (the engine's move inputs name the move)
 * @returns {{dummy: string, inputs: object[], arena: string|null, teams: object[], hits?: boolean}} (hits: true with the attacking
 *   dummy; nothing in this file reads it)
 */
function previewSetup(speciesKey, moveId, moveLabel) {
  const withAttacker = needsAttackingDummy(moveLabel, speciesKey),
    counter = COUNTER_DUMMY,
    counterMove = moveLabel === 'Mirror Coat' ? counter.spec : counter.phys,
    dummyKey = withAttacker ? counter.key : INFO[DUMMY_KEY] ? DUMMY_KEY : ROSTER.find((key) => key !== speciesKey),
    inputs = [];
  for (let frame = 0; frame < PREVIEW_FRAMES; frame += 30)
    (inputs.push(
      {
        at: frame,
        side: 0,
        kind: 'autoatk',
        on: false,
      },
      {
        at: frame,
        side: 1,
        kind: 'manual',
        on: true,
      },
      {
        at: frame,
        side: 1,
        kind: 'autoatk',
        on: false,
      },
      {
        at: frame,
        side: 1,
        kind: 'autoguard',
        on: false,
      },
    ),
      frame >= 60 &&
        inputs.push({
          at: frame,
          side: 0,
          kind: 'move',
          name: moveLabel,
        }),
      withAttacker &&
        frame >= 90 &&
        frame % counter.every < 30 &&
        inputs.push({
          at: frame + 15,
          side: 1,
          kind: 'move',
          name: moveName(counterMove),
        }));
  if (withAttacker)
    return {
      dummy: dummyKey,
      inputs: inputs,
      arena: ARENAS[0]?.key || null,
      hits: true,
      teams: [
        previewTeam(speciesKey, moveId),
        {
          name: 'Training dummy',
          trainer: 'red',
          mons: [dummyKey],
          moves: [
            [counterMove, counter.phys, counter.spec, ...(INFO[dummyKey].defaults || [])]
              .filter((entry, index, list) => list.indexOf(entry) === index)
              .slice(0, 4),
          ],
          gimmick: null,
          bot: false,
        },
      ],
    };
  const arenaKey = ARENAS[0]?.key || null;
  return {
    dummy: dummyKey,
    inputs: inputs,
    arena: arenaKey,
    teams: [
      previewTeam(speciesKey, moveId),
      {
        name: 'Training dummy',
        trainer: 'red',
        mons: [dummyKey],
        moves: [INFO[dummyKey].defaults?.length ? INFO[dummyKey].defaults.slice(0, 4) : [INFO[dummyKey].pool[0].id]],
        gimmick: null,
        bot: false,
      },
    ],
  };
}
/**
 * The player's side of a preview: the species alone (with its shiny and skin if on), and its moves: the move first, then its default
 * and pool moves, four in all.
 */
function previewTeam(speciesKey, moveId) {
  const moves = [
    moveId,
    ...(INFO[speciesKey].defaults || []).filter((move) => move !== moveId),
    ...INFO[speciesKey].pool.map((move) => move.id).filter((move) => move !== moveId),
  ]
    .filter((move, index, list) => list.indexOf(move) === index)
    .slice(0, 4);
  return {
    name: 'You',
    trainer: me?.trainer || 'red',
    mons: [speciesKey],
    moves: [moves],
    gimmick: null,
    bot: false,
    ...(isShinyOn(speciesKey)
      ? {
          shiny: [true],
        }
      : {}),
    ...(skinOn(speciesKey)
      ? {
          skin: [skinOn(speciesKey)],
        }
      : {}),
  };
}
/**
 * Plays a move preview full size on the battle screen, as replay 0 (mode 'preview', PREVIEW_FRAMES long) on the server's engine
 * bundle; keeps the speed of a preview already playing.
 * @param {string} speciesKey  the fighter
 * @param {string} moveId  the move's id
 * @param {string} moveLabel  the move's name
 */
function playMovePreview(speciesKey, moveId, moveLabel) {
  if (!engineBundle) return toast('Not connected yet. Try again in a moment.');
  const { inputs: inputs, arena: arenaKey, teams: battleTeams } = previewSetup(speciesKey, moveId, moveLabel);
  playReplay(0, {
    r: {
      num: 0,
      format: '3v3',
      mode: 'preview',
      arena: arenaKey,
      seed: 7,
      frame: PREVIEW_FRAMES,
      winner: null,
      bundle: engineBundle,
      inputs: inputs,
      teams: battleTeams,
    },
    at: 0,
    preview: {
      k: speciesKey,
      name: moveLabel,
    },
    speed: game?.replay?.preview ? game.replay.speed : 1,
  });
}
// The move preview playing in a move card: { card, speed, dead, stop(), restart() }.
let cardPreview = null;
/** Stops the move card's preview and takes it out of the card. */
function stopCardPreview() {
  const preview = cardPreview;
  ((cardPreview = null), preview?.stop());
}
/**
 * A move card's ▶ Preview: the fighter uses the move on a training dummy in a small canvas inside the card, on a loop, with Start over,
 * 0.5×, Full screen (playMovePreview) and Close. Pressing it again on the same card closes it. Clicks and keys inside it stay in it.
 * (The dummy key from previewSetup is not used here.)
 * @param {HTMLElement} card  the move card
 * @param {string} speciesKey  the fighter
 * @param {string} moveId  the move's id
 * @param {string} moveLabel  the move's name
 * @param {number} [cooldown]  the move's cooldown in frames (180 if not given): a loop lasts its seconds × 1.3 + 4, from 8 to 20 s
 */
async function previewMove(card, speciesKey, moveId, moveLabel, cooldown) {
  if (cardPreview?.card === card) return stopCardPreview();
  stopCardPreview();
  const preview = {
      card: card,
      speed: 1,
      dead: false,
    },
    box = el('div', 'pvbox'),
    canvas = el('canvas', 'pvcv'),
    bar = el('div', 'pvbar'),
    note = el('span', 'pvnote', 'Loading the preview…');
  for (const eventType of ['click', 'pointerdown', 'keydown']) box.addEventListener(eventType, (event) => event.stopPropagation());
  // A small control: a span that acts as a button (Enter and Space press it too).
  const makeControl = (label, title, onActivate) => {
    const control = el('span', 'pvctl', label);
    return (
      control.setAttribute('role', 'button'),
      (control.tabIndex = 0),
      (control.title = title),
      control.setAttribute('aria-label', title),
      (control.onclick = (event) => {
        (event.stopPropagation(), onActivate(control));
      }),
      (control.onkeydown = (event) => {
        (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), event.stopPropagation(), onActivate(control));
      }),
      control
    );
  };
  (bar.append(
    note,
    el('span', 'grow'),
    makeControl('↺', 'Start over', () => preview.restart?.()),
    makeControl('0.5×', 'Slow motion', (control) => {
      ((preview.speed = preview.speed === 1 ? 0.5 : 1), control.classList.toggle('on', preview.speed < 1));
    }),
    makeControl('⛶', 'Full screen', () => {
      (stopCardPreview(), playMovePreview(speciesKey, moveId, moveLabel));
    }),
    makeControl('✕', 'Close preview', () => stopCardPreview()),
  ),
    box.append(canvas, bar),
    card.append(box),
    card.classList.add('pvopen'),
    (cardPreview = preview),
    (preview.stop = () => {
      ((preview.dead = true), box.remove(), card.classList.remove('pvopen'));
    }));
  const { dummy: dummy, inputs: inputs, arena: arenaKey, teams: battleTeams } = previewSetup(speciesKey, moveId, moveLabel),
    inputsByFrame = new Map();
  for (const input of inputs) (inputsByFrame.get(input.at) || inputsByFrame.set(input.at, []).get(input.at)).push(input);
  let engine, assets;
  try {
    ((engine = await loadCurrentEngine()),
      await Promise.all([
        engine.loadRankedAssets(battleKeysOf(engine, battleTeams)),
        engine.loadTrainers(battleTeams.map((team) => team.trainer)),
        engine.loadArena(arenaKey),
      ]),
      (assets = await engine.loadRankedAssets([])));
  } catch {
    note.textContent = 'The preview did not load.';
    return;
  }
  if (preview.dead) return;
  const loopFrames = Math.round(60 * Math.min(20, Math.max(8, ((cooldown || 180) / 60) * 1.3 + 4)));
  let battle,
    drawView,
    endFrame,
    stepsOwed = 0;
  // (Re)starts the loop: a new battle, stepped to its fight start (at most 2000 frames), drawn at 0.4 scale with no name plates.
  preview.restart = () => {
    ((battle = engine.createBattle(assets, 7, battleTeams, arenaKey)), calmCamera(battle));
    for (let i = 0; battle.frame < battle.fightStart && !battle.done && i < 2e3; i++)
      engine.stepRanked(battle, inputsByFrame.get(battle.frame) || []);
    ((endFrame = battle.frame + loopFrames),
      (stepsOwed = 0),
      (drawView = engine.makeView(canvas, battle, {
        scale: 0.4,
        plates: () => false,
        viewer: () => -1,
      })));
  };
  try {
    preview.restart();
  } catch {
    note.textContent = 'The preview did not load.';
    return;
  }
  note.textContent = `${moveLabel} \xB7 on a loop`;
  // Each animation frame: steps by the speed (at 0.5× every other frame), starts over at the loop's end, stops when the card is gone.
  const animate = () => {
    if (!preview.dead) {
      if (!canvas.isConnected) {
        cardPreview === preview && stopCardPreview();
        return;
      }
      try {
        for (stepsOwed += preview.speed; stepsOwed >= 1;) {
          if ((stepsOwed--, battle.done || battle.frame >= endFrame)) {
            preview.restart();
            break;
          }
          engine.stepRanked(battle, previewDummyInputs(battle, inputsByFrame.get(battle.frame) || []));
        }
        drawView();
      } catch {
        note.textContent = 'The preview stopped.';
        return;
      }
      requestAnimationFrame(animate);
    }
  };
  requestAnimationFrame(animate);
}
// ---------------------------------------------------------------- replays
/**
 * Plays a replay on the battle screen with the replay bar: fetched by number (/api/replay/<num>; 410: expired), or given. Loads the
 * battle's engine bundle and starts it as a spectator (side -1). Without options.at: the VS intro, and the server is asked if this
 * player may share it ('canShare'); with it: no intro, straight to that frame.
 * @param {number} num  the replay's number (0 for a move preview)
 * @param {object} [options]  r: the replay itself; at: a frame to start at; speed; paused; canShare; preview: the move preview's
 *   { k: species, name: move }. Some callers pass looped: true, which nothing reads.
 */
async function playReplay(num, options = {}) {
  let replay = options.r || null;
  if (!replay)
    try {
      replay = await fetch(`/api/replay/${num}`).then((response) => (response.ok || response.status === 410 ? response.json() : null));
    } catch {}
  if (replay?.gone) return toast('Replays are kept for 24 hours: this one has expired.');
  if (!replay) return toast('That battle could not be found.');
  if (!replay.bundle) return toast('That battle was played before replays were kept.');
  let engine;
  try {
    engine = await loadEngine(replay.bundle);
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
        id: `replay${num}`,
        side: -1,
        format: replay.format,
        mode: replay.mode,
        arena: replay.arena,
        seed: replay.seed,
        teams: replay.teams,
        inputs: replay.inputs,
        upTo: replay.frame,
        startIn: options.at != null ? 0 : 1500,
        quiet: options.at != null,
        replay: {
          num: num,
          end: replay.frame,
          winner: replay.winner,
          surrender: replay.surrender ?? null,
          timeout: !!replay.timeout,
          speed: options.speed || 1,
          paused: !!options.paused,
          r: replay,
          E: engine,
          preview: options.preview || null,
        },
      },
      engine,
    ),
    options.at == null
      ? ((byId('rpShare').hidden = true),
        rpNote(false),
        send({
          t: 'canShare',
          num: num,
        }))
      : game?.replay &&
        ((game.replay.canShare = options.canShare), (byId('rpShare').hidden = !options.canShare), await fastForward(game, options.at)),
    (byId('rpLink').hidden = !!options.preview),
    options.preview &&
      (setReplaySpeed(options.speed || 1),
      (byId('rpNote').textContent =
        `Preview: ${options.preview.name} on a training dummy that ${needsAttackingDummy(options.preview.name, options.preview.k) ? 'attacks now and then, so you can see it answer' : 'never fights back'}. It plays on a loop; 0.5\xD7 slows it down.`)));
}
/**
 * Steps a replay to a frame as fast as it can: 900 frames at a time, drawing and letting the page breathe in between. The replay is
 * paused and marked seeking meanwhile. Stops if another battle takes over.
 * @param {object} replayGame  the replay (game)
 * @param {number} toFrame  the frame to reach
 */
async function fastForward(replayGame, toFrame) {
  const replay = replayGame.replay,
    battle = replayGame.b,
    wasPaused = replay.paused;
  ((replay.paused = true), (replay.seeking = true));
  try {
    for (; battle.frame < toFrame && !battle.done && game === replayGame;) {
      for (let i = 0; i < 900 && battle.frame < toFrame && !battle.done; i++) {
        const frame = battle.frame;
        replayGame.E.stepRanked(
          battle,
          replayGame.replay?.preview ? previewDummyInputs(battle, replayGame.inputs.get(frame) || []) : replayGame.inputs.get(frame) || [],
        );
      }
      (replayGame.render(), await new Promise((resolve) => setTimeout(resolve, 0)));
    }
    replayGame.audio?.update(true);
  } finally {
    ((replay.seeking = false), (replay.paused = wasPaused));
  }
}
let replaySeeking = false;
/**
 * Jumps the replay on screen to a frame (kept inside the replay): forward by stepping (fastForward), back by loading it again at that
 * frame with the same pause, speed and Share button. One seek at a time.
 * @param {number} frame
 */
async function seekReplay(frame) {
  const replayGame = game,
    replay = replayGame?.replay;
  if (!(!replay || !replayGame.b || replaySeeking)) {
    ((frame = Math.max(0, Math.min(replay.end - 1, Math.round(frame)))), (replaySeeking = true));
    try {
      (frame >= replayGame.b.frame && !replayGame.ended
        ? await fastForward(replayGame, frame)
        : await playReplay(replay.num, {
            at: frame,
            r: replay.r,
            paused: replay.paused,
            speed: replay.speed,
            canShare: !byId('rpShare').hidden,
          }),
        (byId('rpPlay').textContent = game?.replay?.paused ? '▶' : '❚❚'));
    } finally {
      replaySeeking = false;
    }
  }
}
// Replay keys, before other key handlers (capture): ← / → go 5 s back or on (15 s with Shift), Space plays or pauses. Not while the
// share dialog is open or while typing.
addEventListener(
  'keydown',
  (event) => {
    !game?.replay ||
      !byId('shareModal').hidden ||
      event.target.closest?.('input, textarea, select') ||
      (event.key === 'ArrowLeft' || event.key === 'ArrowRight'
        ? (event.preventDefault(),
          event.stopPropagation(),
          seekReplay(game.b.frame + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 15 : 5) * 60))
        : event.key === ' ' && (event.preventDefault(), byId('rpPlay').click()));
  },
  true,
);
// Dragging on the replay bar's track: the bar and the time follow the pointer, the seek happens on release. window.rpDragging tells
// stepReplay not to redraw the bar meanwhile.
{
  const track = document.querySelector('.replaybar .rptrack');
  let dragFraction = null;
  window.rpDragging = () => dragFraction != null;
  const fractionAt = (event) => {
    const rect = track.getBoundingClientRect();
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  };
  (track.addEventListener('pointerdown', (event) => {
    game?.replay &&
      ((dragFraction = fractionAt(event)),
      track.setPointerCapture(event.pointerId),
      (byId('rpFill').style.width = `${dragFraction * 100}%`),
      event.preventDefault());
  }),
    track.addEventListener('pointermove', (event) => {
      const replay = game?.replay;
      dragFraction == null ||
        !replay ||
        ((dragFraction = fractionAt(event)),
        (byId('rpFill').style.width = `${dragFraction * 100}%`),
        (byId('rpTime').textContent =
          `${minutesText(Math.floor((dragFraction * replay.end) / 60))} / ${minutesText(Math.floor(replay.end / 60))}`));
    }),
    track.addEventListener('pointerup', () => {
      const replay = game?.replay,
        fraction = dragFraction;
      ((dragFraction = null), replay && fraction != null && seekReplay(fraction * replay.end));
    }),
    track.addEventListener('pointercancel', () => {
      dragFraction = null;
    }));
}
/**
 * A replay's animation frame (from gameLoop): steps the battle at the replay's speed (not while paused or during the VS intro), starts
 * a move preview over at its end, ends with the recorded result, lets the winner hop and shows the end card, draws, and updates the
 * replay bar every 250 ms. When the recorded winner is not the replayed one, the banner names the recorded winner. (replay.endedAt
 * is set here but read nowhere.)
 * @param {object} replayGame  the replay (game)
 * @param {number} frames  the frames due at normal speed
 * @param {number} now  the animation frame's time (ms)
 */
function stepReplay(replayGame, frames, now) {
  const replay = replayGame.replay,
    battle = replayGame.b;
  // Half frames (at 0.5×) add up in replay.acc.
  (byId('vs').hidden || (frames = 0),
    replay.paused
      ? (frames = 0)
      : ((replay.acc = (replay.acc || 0) + frames * replay.speed), (frames = Math.floor(replay.acc)), (replay.acc -= frames)));
  for (let i = 0; i < frames && battle.frame < replay.end && !battle.done; i++) {
    const frame = battle.frame;
    replayGame.E.stepRanked(
      battle,
      replay.preview ? previewDummyInputs(battle, replayGame.inputs.get(frame) || []) : replayGame.inputs.get(frame) || [],
    );
  }
  if (replay.preview && !replayGame.ended && (battle.done || battle.frame >= replay.end)) {
    ((replayGame.ended = {
      preview: true,
    }),
      playReplay(0, {
        r: replay.r,
        at: 0,
        preview: replay.preview,
        speed: replay.speed,
        looped: true,
      }));
    return;
  }
  if (
    (!replayGame.ended &&
      (battle.done || battle.frame >= replay.end) &&
      ((replay.endedAt = battle.frame),
      (replayGame.ended = {
        num: replay.num,
        winner: replay.winner,
        side: -1,
        replay: true,
        surrender: replay.surrender,
        timeout: replay.timeout,
      }),
      replay.winner != null &&
        (battle.winner?.side ?? null) !== replay.winner &&
        (replayGame.bannerText = `${sideName(replayGame.teams, replay.winner).toUpperCase()} WIN!`),
      battle.done || showEndCard()),
    battle.done && replayGame.ended)
  )
    // After the result, up to 3 frames a call: the winner hops every 46 frames, the end card comes at END_CARD_FRAME.
    for (let i = 0; i < Math.min(frames, 3) && replayGame.post < VICTORY_HOP_FRAMES + 600; i++) {
      try {
        battle.step();
      } catch {
        replayGame.post < END_CARD_FRAME && (replayGame.post = END_CARD_FRAME - 1);
      }
      replayGame.post++;
      const winner = battle.winner;
      (winner &&
        !winner.fainted &&
        replayGame.post % 46 === 1 &&
        replayGame.post < VICTORY_HOP_FRAMES &&
        (winner.face(Math.PI / 2), winner.play(winner.sp?.anims?.Hop ? 'Hop' : 'Attack'), battle.sfx('land', 0.45, winner.x)),
        replayGame.post === END_CARD_FRAME && showEndCard());
    }
  if (
    (replayGame.audio?.update(replay.speed > 1 || replay.seeking),
    (!liteMode || (oddFrame ^= 1)) && replayGame.render(),
    now - controlsDrawnAt > 250 && !window.rpDragging?.())
  ) {
    ((controlsDrawnAt = now), renderFieldEffects(replayGame, battle));
    const fraction = Math.min(1, battle.frame / replay.end);
    ((byId('rpFill').style.width = `${(fraction * 100).toFixed(1)}%`),
      (byId('rpTime').textContent = `${minutesText(Math.floor(battle.frame / 60))} / ${minutesText(Math.floor(replay.end / 60))}`));
  }
}
/** Sets the speed of the replay on screen and presses its button in #rpSpeed (data-s). */
function setReplaySpeed(speed) {
  (game?.replay && (game.replay.speed = speed),
    byId('rpSpeed')
      .querySelectorAll('button')
      .forEach((button) => button.setAttribute('aria-pressed', String(+button.dataset.s === speed))));
}
// The replay bar: speed buttons, play / pause, start over (a move preview starts over as a preview), copy the link, close; and the
// end card's Watch replay.
(byId('rpSpeed')
  .querySelectorAll('button')
  .forEach((button) => (button.onclick = () => setReplaySpeed(+button.dataset.s))),
  (byId('rpPlay').onclick = () => {
    const replay = game?.replay;
    replay &&
      ((replay.paused = !replay.paused),
      (byId('rpPlay').textContent = replay.paused ? '▶' : '❚❚'),
      byId('rpPlay').setAttribute('aria-label', replay.paused ? 'Play' : 'Pause'));
  }),
  (byId('rpAgain').onclick = () => {
    const replay = game?.replay;
    replay?.preview
      ? playReplay(0, {
          r: replay.r,
          at: 0,
          preview: replay.preview,
          speed: replay.speed,
          looped: true,
        })
      : replay && playReplay(replay.num);
  }),
  (byId('rpLink').onclick = () => {
    const replay = game?.replay;
    if (!replay) return;
    const link = `${location.origin}/#replay=${replay.num}`;
    (navigator.clipboard?.writeText(link) || Promise.reject()).then(
      () => toast('Link copied: anyone can watch this battle.'),
      () => toast(link),
    );
  }),
  (byId('rpClose').onclick = () => closeReplay()),
  (byId('replayBtn').onclick = () => {
    const num = game?.ended?.num;
    num && playReplay(num);
  }));
/**
 * Leaves a replay for where the player was: the room, the tournament or the builder when connected with a name; the welcome screen
 * (once sign-in is known) when not connected or a welcome waited for the replay; else the loading screen.
 */
function closeReplay() {
  if ((leaveBattle(), renderBuilder(), socket?.readyState === 1 && me.name))
    me.room ? (show('room'), renderRoom()) : me.cup ? (show('cup'), renderCup()) : show('builder');
  else if (!socket || pendingWelcome) {
    const welcome = pendingWelcome;
    ((pendingWelcome = null), authRequest.then(() => showWelcome(welcome?.note)));
  } else show('loading');
}
// ---------------------------------------------------------------- vote for the next Pokémon
// One vote every 24 hours, once the player has played a battle. votes comes from the server ('votes': tally, canVote, next, last);
// the candidates from /vote.json (id, name, num, gen, types, ranked).
let votes = null,
  voteCandidates = null;
/** The time until a moment (ms, as Date.now()) as "h min", or "min" under an hour, rounded up to the minute. */
const hoursMinutesLeft = (endTime) => {
  const totalMinutes = Math.ceil(Math.max(0, endTime - Date.now()) / 6e4),
    hours = Math.floor(totalMinutes / 60),
    minutes = totalMinutes % 60;
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`;
};
// The Vote button: loads the candidates and fills the generation filter (once), opens the vote screen and asks for the votes.
((byId('voteBtn').onclick = async () => {
  if (!voteCandidates)
    try {
      voteCandidates = await fetch('/vote.json').then((response) => response.json());
    } catch {
      toast('The vote did not load. Try again.');
      return;
    }
  (byId('voteGen').options.length === 0 &&
    byId('voteGen').replaceChildren(
      new Option('All generations', ''),
      ...[...new Set(voteCandidates.map((candidate) => candidate.gen))]
        .sort((a, b) => a - b)
        .map((gen) => new Option(`Generation ${gen}`, gen)),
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
// The filters redraw the cards as they change.
for (const id of ['voteSearch', 'voteGen', 'voteSort'])
  byId(id).addEventListener(id === 'voteSearch' ? 'input' : 'change', () => renderVote());
/** The vote screen's line: loading, play a battle first, voted (and when the next vote comes), or ready (with the last pick). */
function voteStateText() {
  const state = votes;
  if (!state) return 'Loading the votes…';
  if (!state.canVote) return 'Play one battle first: then you can vote.';
  const votedName = state.last && voteCandidates?.find((candidate) => candidate.id === state.last.mon)?.name;
  return Date.now() < state.next
    ? `You voted for ${votedName || 'a fighter'}. Your next vote in ${hoursMinutesLeft(state.next)}.`
    : votedName
      ? `Your vote is ready (last time: ${votedName}). Pick a fighter below.`
      : 'Your vote is ready: pick a fighter below.';
}
/**
 * The vote screen, when it is on screen: the line, the five most wanted fighters, and the cards filtered by name or type and by
 * generation, sorted by votes or by name (else in the file's order), each with its votes and a Vote button (confirmed, then 'vote').
 * Fighters already in ranked would show "In ranked" instead, but the filter always hides them (showRanked).
 */
function renderVote() {
  if (!voteCandidates || document.body.dataset.screen !== 'vote') return;
  const tally = votes?.tally || {},
    canVoteNow = votes?.canVote && Date.now() >= (votes?.next || 0);
  ((byId('voteState').textContent = voteStateText()), byId('voteState').classList.toggle('ready', !!canVoteNow));
  const mostWanted = voteCandidates
    .filter((candidate) => tally[candidate.id] && !candidate.ranked)
    .sort((a, b) => tally[b.id] - tally[a.id])
    .slice(0, 5);
  byId('voteTop').replaceChildren(
    ...(mostWanted.length
      ? [
          el('b', '', 'Most wanted'),
          ...mostWanted.map((candidate, index) => {
            const item = el('span', 'vt'),
              picture = new Image();
            return (
              (picture.src = `/extra/vote/${candidate.id}.png`),
              (picture.alt = ''),
              item.append(el('i', '', `#${index + 1}`), picture, el('span', '', candidate.name), el('b', '', String(tally[candidate.id]))),
              item
            );
          }),
        ]
      : [el('span', 'muted small', 'No votes yet: be the first.')]),
  );
  const query = byId('voteSearch').value.trim().toLowerCase(),
    gen = byId('voteGen').value,
    sortBy = byId('voteSort').value,
    // a switched-off option: fighters already in ranked stay hidden
    showRanked = false;
  let shown = voteCandidates.filter(
    (candidate) =>
      (showRanked || !candidate.ranked) &&
      (!gen || String(candidate.gen) === gen) &&
      (!query || candidate.name.toLowerCase().includes(query) || candidate.types.some((type) => type.startsWith(query))),
  );
  (sortBy === 'votes'
    ? (shown = shown.slice().sort((a, b) => (tally[b.id] || 0) - (tally[a.id] || 0) || a.num - b.num))
    : sortBy === 'name' && (shown = shown.slice().sort((a, b) => a.name.localeCompare(b.name))),
    byId('voteGrid').replaceChildren(
      ...shown.map((candidate) => {
        const card = el('div', 'vcard' + (candidate.ranked ? ' inranked' : '') + (votes?.last?.mon === candidate.id ? ' mine' : '')),
          picture = new Image();
        if (
          ((picture.src = `/extra/vote/${candidate.id}.png`),
          (picture.alt = ''),
          (picture.loading = 'lazy'),
          (picture.width = picture.height = 96),
          card.append(
            picture,
            el('b', '', candidate.name),
            el('span', 'muted small', `#${String(candidate.num).padStart(4, '0')} \xB7 ${candidate.types.join('/')}`),
          ),
          candidate.ranked)
        )
          card.append(el('span', 'small inr', 'In ranked'));
        else {
          card.append(el('span', 'vcount', `${tally[candidate.id] || 0} vote${tally[candidate.id] === 1 ? '' : 's'}`));
          const button = el('button', canVoteNow ? 'primary small' : 'small', 'Vote');
          ((button.type = 'button'),
            (button.disabled = !canVoteNow),
            (button.onclick = () => {
              confirm(`Vote for ${candidate.name}? Your next vote comes in 24 hours.`) &&
                send({
                  t: 'vote',
                  mon: candidate.id,
                });
            }),
            card.append(button));
        }
        return card;
      }),
    ));
}
// Keeps the countdown in the vote line fresh (every 30 s) while the vote screen is open.
setInterval(() => {
  document.body.dataset.screen === 'vote' && votes && (byId('voteState').textContent = voteStateText());
}, 3e4);
// ---------------------------------------------------------------- public profiles: the player card
// The card shows an Ace and three favourites picked from the player's ten most-used fighters (me.mastery: u uses, k K.O.s).
const siteOrigin = location.origin,
  // the ten fighters used most (then most K.O.s, then by key)
  mostUsedMons = () =>
    Object.entries(me.mastery || {})
      .filter(([key, stats]) => INFO[key] && stats?.u > 0)
      .sort((a, b) => b[1].u - a[1].u || (b[1].k || 0) - (a[1].k || 0) || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([key]) => key);
let showcasePicks = [];
/**
 * The profile's picker for the player card: the ten most-used fighters as buttons, the picked ones numbered (ACE first). The picks
 * start from the saved showcase (or the first four); a tap adds or removes one (four at most) and sends the picks ('showcase').
 */
function renderShowcasePick() {
  const mostUsed = mostUsedMons(),
    box = byId('showcasePick'),
    saved = me.showcase ? [me.showcase.ace, ...(me.showcase.favs || [])].filter((key) => mostUsed.includes(key)) : [];
  ((!showcasePicks.length || showcasePicks.some((key) => !mostUsed.includes(key))) &&
    (showcasePicks = saved.length ? saved : mostUsed.slice(0, 4)),
    (byId('showcaseNote').textContent = mostUsed.length
      ? 'Tap up to four of your ten most-used fighters: the first is your Ace. Others see them on your card.'
      : 'Battle with your fighters first: your ten most-used can go on your card.'),
    box.replaceChildren(
      ...mostUsed.map((key) => {
        const button = el('button');
        button.type = 'button';
        const pickIndex = showcasePicks.indexOf(key);
        return (
          button.setAttribute('aria-pressed', String(pickIndex >= 0)),
          button.append(monImage(key), el('span', '', displayName(key))),
          pickIndex >= 0 && button.append(el('i', '', pickIndex === 0 ? 'ACE' : String(pickIndex + 1))),
          (button.onclick = () => {
            const index = showcasePicks.indexOf(key);
            if (index >= 0) showcasePicks.splice(index, 1);
            else if (showcasePicks.length < 4) showcasePicks.push(key);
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
          button
        );
      }),
    ));
}
byId('viewMyCard').onclick = () => openPlayerCard(me.name);
/** Asks the server for a player's card ('playerCard'); its answer opens it (showPlayerCard). */
const openPlayerCard = (playerName) => {
  playerName &&
    send({
      t: 'playerCard',
      name: playerName,
    });
};
let shownCard = null;
// The Hall of Fame stage, left to right: indexes into the card's fighters (0: the Ace), -1 for the trainer in the middle.
const STAGE_ORDER = [2, 0, -1, 1, 3];
/**
 * The card's trainer as its in-game sprite: a canvas 32 px wide with the first 32-px column of the trainer's sprite sheet (its full
 * height), or of the walking strip of the player's own portrait doll when they have one. A sheet is drawn once it has loaded.
 * @param {object} player  the card: trainer, doll
 * @returns {HTMLCanvasElement}
 */
function cardTrainerSprite(player) {
  const canvas = document.createElement('canvas');
  canvas.className = 'pctrainer';
  const drawSheet = (sheet, height) => {
    ((canvas.width = 32), (canvas.height = height));
    const ctx = canvas.getContext('2d');
    ((ctx.imageSmoothingEnabled = false), ctx.drawImage(sheet, 0, 0, 32, height, 0, 0, 32, height));
  };
  if (player.doll && dollModule.paintDollStrip)
    try {
      const strip = document.createElement('canvas');
      return (
        (strip.width = dollModule.STRIP_W),
        (strip.height = dollModule.STRIP_H),
        strip
          .getContext('2d')
          .putImageData(new ImageData(dollModule.paintDollStrip(player.doll), dollModule.STRIP_W, dollModule.STRIP_H), 0, 0),
        drawSheet(strip, dollModule.STRIP_H),
        canvas
      );
    } catch {}
  return (
    loadImage(`/assets/trainers/${player.trainer || 'red'}.png`).then((sheet) => {
      sheet && drawSheet(sheet, sheet.height);
    }),
    canvas
  );
}
/**
 * Falling confetti on a canvas (46 pieces in seven colours, at up to 2× pixel density) for as long as the canvas is on the page and not
 * hidden. Positions are fractions of the canvas; sizes scale with its width.
 * @param {HTMLCanvasElement} canvas
 */
function runConfetti(canvas) {
  const colors = ['#ffcb3d', '#ff5d8f', '#5ab4ff', '#7be07b', '#b98aff', '#ffffff', '#ff8a3d'],
    pieces = [];
  let width = 0,
    height = 0;
  const resize = () => {
      const rect = canvas.getBoundingClientRect(),
        scale = Math.min(2, devicePixelRatio || 1);
      ((width = canvas.width = Math.round(rect.width * scale)), (height = canvas.height = Math.round(rect.height * scale)));
    },
    addPiece = (fromTop) =>
      pieces.push({
        x: Math.random(),
        y: fromTop ? -Math.random() * 0.2 : Math.random(),
        v: 0.0012 + Math.random() * 0.0016,
        sway: Math.random() * 6.28,
        a: Math.random() * 6.28,
        spin: (Math.random() - 0.5) * 0.2,
        c: colors[Math.floor(Math.random() * colors.length)],
        w: 4 + Math.random() * 4,
      });
  // (addPiece(true) would start a piece above the top; only false is used: the pieces start all over the canvas)
  for (let i = 0; i < 46; i++) addPiece(false);
  const ctx = canvas.getContext('2d'),
    draw = () => {
      if (!canvas.isConnected || canvas.closest('[hidden]')) return;
      (width || resize(), ctx.clearRect(0, 0, width, height));
      const unit = width / 600;
      for (const piece of pieces)
        ((piece.y += piece.v),
          (piece.sway += 0.03),
          (piece.a += piece.spin),
          piece.y > 1.05 && ((piece.y = -0.05), (piece.x = Math.random())),
          ctx.save(),
          ctx.translate((piece.x + Math.sin(piece.sway) * 0.01) * width, piece.y * height),
          ctx.rotate(piece.a),
          (ctx.fillStyle = piece.c),
          ctx.fillRect(
            (-piece.w * unit) / 2,
            -piece.w * unit * 0.35,
            piece.w * unit,
            piece.w * unit * 0.7 * Math.abs(Math.cos(piece.a * 1.7)) + unit,
          ),
          ctx.restore());
      requestAnimationFrame(draw);
    };
  requestAnimationFrame(() => {
    (resize(), draw());
  });
}
/**
 * The player card's Hall of Fame stage: the trainer in the middle with a past season's emblem (or a ball) under it, the four fighters
 * around it (STAGE_ORDER) with their mastery, win stars, win rate, battles and K.O.s. Unless the player wants less motion: confetti,
 * and the sprites move (each 260 ms behind the one before).
 * @param {object} card  the player card from the server
 * @returns {DocumentFragment} the stage and the row of stats (or "No battles yet.")
 */
function cardStage(card) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches,
    mons = card.mons.filter((mon) => INFO[mon.key]),
    stage = el('div', 'pcstage'),
    row = el('div', 'pcstagerow'),
    stats = el('div', 'pcstats');
  if (
    (stage.append(el('span', 'pchof', 'HALL OF FAME')),
    STAGE_ORDER.forEach((monIndex, place) => {
      if (monIndex < 0) {
        const trainerSpot = el('div', 'pcstagetr');
        (trainerSpot.append(cardTrainerSprite(card)), row.append(trainerSpot));
        const emblemSpot = el('div', 'pcstatmid');
        (emblemSpot.append(card.emblem ? tierEmblem(card.emblem, true) : el('span', 'pcball')), stats.append(emblemSpot));
        return;
      }
      const mon = mons[monIndex],
        spot = el('div', 'pcstagemon'),
        stat = el('div', 'pcstat' + (monIndex === 0 ? ' ace' : ''));
      if (mon) {
        (spot.append(teamSprite(mon.key, !reducedMotion, false, null, place * 260)),
          mon.color && stat.style.setProperty('--mastery', mon.color),
          monIndex === 0 && stat.append(el('span', 'lbl', card.chosen ? 'ACE' : 'MOST USED')),
          stat.append(el('b', '', displayName(mon.key))));
        const stars = winStars(mon.wins);
        (stars && stat.append(el('span', `wstars s${stars}`, '★'.repeat(stars))),
          stat.append(
            el('strong', '', mon.winRate == null ? 'NEW' : `${mon.winRate}% WINS`),
            el('span', 'muted', `${mon.uses} battle${mon.uses === 1 ? '' : 's'} \xB7 ${mon.kos} K.O.${mon.kos === 1 ? '' : 's'}`),
            el('span', 'tierlbl', mon.tier ? `${mon.tier} mastery` : 'No mastery yet'),
          ));
      }
      (row.append(spot), stats.append(stat));
    }),
    !reducedMotion)
  ) {
    const confetti = document.createElement('canvas');
    ((confetti.className = 'pcconfetti'), confetti.setAttribute('aria-hidden', 'true'), stage.prepend(confetti), runConfetti(confetti));
  }
  stage.append(row);
  const fragment = document.createDocumentFragment();
  return (fragment.append(stage, mons.length ? stats : el('p', 'muted center', 'No battles yet.')), fragment);
}
/**
 * Opens the player card modal: the stage, the name in its colour with league tags, title, cup wins, placings and battles, the all-time
 * ranked record, the record against you, and the rank in each format.
 * @param {object} card  the player card from the server ('playerCard', or /api/player/<name>)
 */
function showPlayerCard(card) {
  shownCard = card;
  const box = byId('pcard'),
    plate = el('div', 'pcplate'),
    heading = el('h2'),
    nameTag = el('span', '', card.name);
  (applyNameColor(nameTag, card.look), heading.append(nameTag), plate.append(heading));
  const badges = el('div', 'pcwho');
  (appendLeagueTags(badges, [card]),
    card.title && badges.append(el('span', 'ptitle', card.title)),
    appendCupEmblems(badges, card.trophies),
    appendPlacings(badges, card.placings),
    badges.append(el('span', 'muted small', `${card.battles} battle${card.battles === 1 ? '' : 's'}`)),
    plate.append(badges),
    card.record &&
      card.record.wins + card.record.losses > 0 &&
      plate.append(
        el(
          'div',
          'small pcrec',
          `Ranked, all time: ${card.record.wins}\u2013${card.record.losses} \xB7 ${winPercent(card.record.wins, card.record.losses)}%`,
        ),
      ),
    card.vsYou && card.vsYou.w + card.vsYou.l > 0
      ? plate.append(
          el(
            'div',
            'small pcvs',
            `You vs ${card.name}: ${card.vsYou.w} win${card.vsYou.w === 1 ? '' : 's'}, ${card.vsYou.l} loss${card.vsYou.l === 1 ? '' : 'es'}`,
          ),
        )
      : card.vsYou && plate.append(el('div', 'muted small pcvs', `You haven't battled ${card.name} yet.`)));
  const formatList = el('div', 'pcfmts');
  for (const standing of card.formats) {
    const row = el('div', 'pcfmt'),
      tierTag = el('span', 'tier', standing.rank);
    ((tierTag.dataset.tier = standing.tier),
      row.append(el('b', '', formatName(standing.format)), tierTag, el('span', 'muted', `${standing.wins}\u2013${standing.losses}`)),
      formatList.append(row));
  }
  (card.formats.length || formatList.append(el('span', 'muted small', 'No ranked battles yet.')),
    box.replaceChildren(cardStage(card), plate, formatList),
    (byId('cardModal').hidden = false),
    byId('pcClose').focus({
      preventScroll: true,
    }));
}
// Close, and Copy link: the card's address /p/<name> (shown in a prompt when the clipboard fails).
((byId('pcClose').onclick = () => (byId('cardModal').hidden = true)),
  (byId('pcLink').onclick = async () => {
    if (!shownCard) return;
    const link = `${siteOrigin}/p/${encodeURIComponent(shownCard.name)}`;
    try {
      (await navigator.clipboard.writeText(link), toast('Link copied.'));
    } catch {
      prompt("The card's link:", link);
    }
  }));
/** An image loaded from a URL, or null if it fails. */
const loadImage = (src) =>
  new Promise((resolve) => {
    const image = new Image();
    ((image.onload = () => resolve(image)), (image.onerror = () => resolve(null)), (image.src = src));
  });
/**
 * The player card as a 1080×1350 PNG to share: face or doll, name, title, battles and ranked record, up to three formats, the Ace
 * large on the left and up to three more on the right (picture, mastery, battles, K.O.s, win rate, win stars), and the card's address.
 * @param {object} card  the player card
 * @returns {Promise<Blob|null>} the PNG
 */
async function makeCardPicture(card) {
  const canvas = document.createElement('canvas');
  ((canvas.width = 1080), (canvas.height = 1350));
  const ctx = canvas.getContext('2d'),
    gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  (gradient.addColorStop(0, '#22284a'),
    gradient.addColorStop(1, '#0b0d16'),
    (ctx.fillStyle = gradient),
    ctx.fillRect(0, 0, 1080, 1350),
    (ctx.imageSmoothingEnabled = false),
    (ctx.textBaseline = 'alphabetic'));
  const font = (weight, size) => `${weight} ${size}px Rubik, system-ui, sans-serif`,
    face = await loadImage(card.doll ? dollUrl(card.doll) : faceUrl(card.trainer || 'red'));
  (face && ((ctx.imageSmoothingEnabled = false), ctx.drawImage(face, 60, 60, 170, 170)),
    (ctx.fillStyle = '#ffffff'),
    (ctx.font = font(900, 76)),
    ctx.fillText(card.name, 260, 150, 760),
    (ctx.fillStyle = '#c4cbe4'),
    (ctx.font = font(500, 34)),
    ctx.fillText(
      [
        card.title,
        `${card.battles} battle${card.battles === 1 ? '' : 's'}`,
        card.record?.wins + card.record?.losses > 0
          ? `${card.record.wins}\u2013${card.record.losses} ranked (${winPercent(card.record.wins, card.record.losses)}%)`
          : '',
      ]
        .filter(Boolean)
        .join(' · '),
      262,
      205,
      760,
    ));
  let rowY = 300;
  ctx.font = font(700, 34);
  for (const standing of card.formats.slice(0, 3))
    ((ctx.fillStyle = '#d6f531'),
      ctx.fillText(formatName(standing.format), 60, rowY),
      (ctx.fillStyle = '#ffffff'),
      ctx.fillText(`${standing.rank} \xB7 ${standing.wins}\u2013${standing.losses}`, 300, rowY),
      (rowY += 52));
  const monsY = Math.max(rowY + 10, 340),
    // a fighter's picture: its portrait, else the first frame of its icon sheet
    drawPortrait = async (mon, x, y, size) => {
      const info = INFO[mon.key],
        portrait = await loadImage(`/assets/portraits/${info.dex}_Normal.png`);
      if (portrait) {
        ctx.drawImage(portrait, x, y, size, size);
        return;
      }
      const icon = info.icon && (await loadImage('/' + info.icon.file));
      icon && ctx.drawImage(icon, 0, 0, info.icon.w, info.icon.h, x, y, size, size);
    },
    drawPanel = (x, y, width, height, border) => {
      ((ctx.fillStyle = 'rgba(255,255,255,.06)'),
        (ctx.strokeStyle = border || 'rgba(255,255,255,.15)'),
        (ctx.lineWidth = 6),
        ctx.beginPath(),
        ctx.roundRect(x, y, width, height, 24),
        ctx.fill(),
        ctx.stroke());
    },
    drawMonText = (mon, x, y, big, align) => {
      ctx.textAlign = align;
      const maxWidth = big ? 420 : 255;
      ((ctx.fillStyle = '#ffffff'),
        (ctx.font = font(800, big ? 46 : 36)),
        ctx.fillText(displayName(mon.key), x, y, maxWidth),
        (ctx.fillStyle = mon.color || '#c4cbe4'),
        (ctx.font = font(700, big ? 34 : 28)),
        ctx.fillText(mon.tier ? `${mon.tier} mastery` : 'No mastery yet', x, y + (big ? 52 : 42), maxWidth),
        (ctx.fillStyle = '#c4cbe4'),
        (ctx.font = font(500, big ? 30 : 26)),
        ctx.fillText(
          `${mon.uses} battle${mon.uses === 1 ? '' : 's'} \xB7 ${mon.kos} K.O.${mon.kos === 1 ? '' : 's'}`,
          x,
          y + (big ? 96 : 80),
          maxWidth,
        ),
        ctx.fillText(mon.winRate == null ? 'Win rate: new' : `${mon.winRate}% wins`, x, y + (big ? 136 : 116), maxWidth),
        (ctx.textAlign = 'left'));
    },
    drawStars = (mon, x, y, big) => {
      const stars = winStars(mon.wins);
      stars &&
        ((ctx.textAlign = 'right'),
        (ctx.font = font(900, big ? 52 : 34)),
        (ctx.lineWidth = 6),
        (ctx.strokeStyle = '#3a2a00'),
        ctx.strokeText('★'.repeat(stars), x, y),
        (ctx.fillStyle = stars === 3 ? '#fff1a8' : '#ffd24a'),
        ctx.fillText('★'.repeat(stars), x, y),
        (ctx.textAlign = 'left'));
    },
    [ace, ...favourites] = card.mons.filter((mon) => INFO[mon.key]);
  ace &&
    (drawPanel(60, monsY, 470, 690, ace.color),
    (ctx.fillStyle = '#d6f531'),
    (ctx.font = font(900, 30)),
    (ctx.textAlign = 'center'),
    ctx.fillText(card.chosen ? 'ACE' : 'MOST USED', 295, monsY + 48),
    (ctx.textAlign = 'left'),
    await drawPortrait(ace, 105, monsY + 70, 380),
    drawMonText(ace, 295, monsY + 500, true, 'center'),
    drawStars(ace, 508, monsY + 60, true));
  for (const [i, mon] of favourites.slice(0, 3).entries()) {
    const panelY = monsY + i * 275;
    (drawPanel(560, panelY, 460, 255, mon.color),
      await drawPortrait(mon, 580, panelY + 52, 150),
      drawMonText(mon, 750, panelY + 70, false, 'left'),
      drawStars(mon, 1e3, panelY + 38, false));
  }
  return (
    (ctx.fillStyle = '#d6f531'),
    (ctx.font = font(900, 40)),
    ctx.fillText('PIXELMON BATTLE', 60, 1280, 400),
    (ctx.fillStyle = '#c4cbe4'),
    (ctx.font = font(500, 30)),
    ctx.fillText(siteOrigin.replace('https://', '') + '/p/' + card.name, 480, 1278),
    new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  );
}
// Share picture: the system share sheet on a touch device that can share files, else a download.
byId('pcShare').onclick = async () => {
  if (!shownCard) return;
  const blob = await makeCardPicture(shownCard);
  if (!blob) {
    toast('The picture could not be made.');
    return;
  }
  const file = new File([blob], `${shownCard.name.replace(/[^\w-]+/g, '_')}_PB_Ranked.png`, {
    type: 'image/png',
  });
  if (
    navigator.canShare?.({
      files: [file],
    }) &&
    matchMedia('(pointer: coarse)').matches
  )
    try {
      await navigator.share({
        files: [file],
        title: `${shownCard.name} on Pixelmon Battle`,
      });
      return;
    } catch {}
  const link = document.createElement('a');
  ((link.href = URL.createObjectURL(blob)),
    (link.download = file.name),
    document.body.append(link),
    link.click(),
    link.remove(),
    setTimeout(() => URL.revokeObjectURL(link.href), 4e3));
};
// An address with ?p=<name> opens that player's card (from /api/player/<name>).
{
  const playerName = new URLSearchParams(location.search).get('p');
  playerName &&
    fetch(`/api/player/${encodeURIComponent(playerName)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((card) => {
        card ? showPlayerCard(card) : toast(`No player called ${playerName}.`);
      })
      .catch(() => {});
}
// ---------------------------------------------------------------- share a replay as a video
// Only the players in a battle may make a video of it (the server answers 'canShare'). The video is made on this device: the replay
// plays again into a canvas that a MediaRecorder records, with the game sound.
const siteHost = location.host,
  MAX_CLIP_SECONDS = 180;
let shareWhenAllowed = false,
  videoJob = null;
/** The replay bar's note: replays are deleted 24 hours after the battle (for a player who may share: keep it with Share video). */
const rpNote = (canShare) => {
  byId('rpNote').textContent = canShare
    ? '⏳ Replays are deleted 24 hours after the battle. Want to keep this one? Download it with Share video.'
    : 'Replays are deleted 24 hours after the battle.';
};
/**
 * The server's answer to 'canShare' for the replay on screen: shows Share video and the note, and opens the dialog if the end card's
 * Share video waits for it (or says why not).
 * @param {object} message  num, ok
 */
function onCanShare(message) {
  const replay = game?.replay;
  !replay ||
    replay.num !== message.num ||
    ((byId('rpShare').hidden = !message.ok),
    rpNote(message.ok),
    shareWhenAllowed &&
      ((shareWhenAllowed = false), message.ok ? shareVideo() : toast('Only the players in a battle can make a video of it.')));
}
// Share video on the replay bar; the end card's one turns down a rematch offer, plays the replay and opens the dialog once the
// server allows it.
((byId('rpShare').onclick = () => shareVideo()),
  (byId('endShareBtn').onclick = () => {
    const num = game?.ended?.num;
    num &&
      (byId('askRematchBtn').hidden ||
        send({
          t: 'rematchNo',
        }),
      (shareWhenAllowed = true),
      playReplay(num));
  }));
// Segmented choices (#shShape: v or h, #shPart: all or seg): buttons with aria-pressed and data-v.
const segButtons = (id) => byId(id).querySelectorAll('button'),
  segValue = (id) => [...segButtons(id)].find((button) => button.getAttribute('aria-pressed') === 'true')?.dataset.v;
// A press picks one; choosing a part of the battle shows the part picker (#shSeg) and builds its timeline.
for (const id of ['shShape', 'shPart'])
  segButtons(id).forEach(
    (button) =>
      (button.onclick = () => {
        (segButtons(id).forEach((other) => other.setAttribute('aria-pressed', String(other === button))),
          (byId('shSeg').hidden = segValue('shPart') !== 'seg'),
          byId('shSeg').hidden || buildTimeline());
      }),
  );
/**
 * Opens the "Share this battle" dialog for the replay on screen: the whole battle chosen, the shape from the screen (sideways: h), and
 * for a new replay a fresh timeline with the first 30 s chosen.
 */
function shareVideo() {
  const replay = game?.replay;
  if (!replay) return;
  const seconds = Math.ceil(replay.end / 60);
  byId('shAllLen').textContent = minutesText(seconds);
  const landscape = innerWidth > innerHeight;
  (segButtons('shShape').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.v === (landscape ? 'h' : 'v')))),
    timeline.num !== replay.num &&
      ((timeline.num = null),
      (timeline.len = seconds),
      (timeline.a = 0),
      (timeline.z = Math.min(seconds, 30)),
      (timeline.head = 0),
      byId('tlThumbs').replaceChildren()),
    segButtons('shPart').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.v === 'all'))),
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
  // Make video: the whole battle or the chosen part (seconds to frames); a failure closes the dialog with the reason.
  (byId('shGo').onclick = async () => {
    const replay = game?.replay;
    if (!replay) return;
    const whole = segValue('shPart') !== 'seg',
      fromFrame = whole ? 0 : timeline.a * 60,
      toFrame = whole ? 1 / 0 : timeline.z * 60;
    ((byId('shSetup').hidden = true),
      (byId('shWork').hidden = false),
      (byId('shStatus').textContent = 'Getting the battle ready…'),
      (byId('shFill').style.width = '0%'),
      unlockAudio());
    try {
      await recordVideo(replay.num, segValue('shShape'), fromFrame, toFrame);
    } catch (error) {
      (quietSpeakers(false),
        game?.replay && (game.replay.seeking = false),
        (byId('shareModal').hidden = true),
        toast(`The video could not be made: ${error.message || error}`));
    }
  }));
// The part picker's state: num of the replay its thumbnails belong to, len (s), the part from a to z (s), the playhead (s), thumbs
// (a picture every "every" seconds) and kos (knockout times, s).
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
  // "m:ss" or "mss" (1:30 or 130 is 90 s), or one or two digits as seconds; null if neither
  parseClockTime = (text) => {
    const match = /^(\d{1,2}):?(\d{2})$/.exec(String(text).trim()) || /^(\d{1,3})$/.exec(String(text).trim());
    return match ? (match[2] != null ? +match[1] * 60 + +match[2] : +match[1]) : null;
  };
/**
 * Builds the part picker's thumbnails for the replay on screen, once per replay: plays it through from the start, keeping a 320×180
 * picture every "every" seconds and the time of each knockout, then opens it again paused at the start and draws the timeline.
 * (frameSource is called once before the run without using its picture.)
 */
async function buildTimeline() {
  const replay = game?.replay;
  if (!replay || timeline.num === replay.num) return renderTimeline();
  ((byId('tlLoad').hidden = false), byId('tlStrip').classList.add('loading'));
  const num = replay.num,
    replayGame = await openReplayAt(num, 0),
    battle = replayGame.b,
    framesPerThumb = timeline.every * 60;
  ((replayGame.replay.seeking = true), (timeline.thumbs = []), (timeline.kos = []), frameSource(replayGame));
  const addThumb = () => {
    const thumb = document.createElement('canvas');
    ((thumb.width = 320),
      (thumb.height = 180),
      thumb.getContext('2d').drawImage(frameSource(replayGame), 0, 0, 320, 180),
      timeline.thumbs.push(thumb));
  };
  let faintedCount = battle.fighters.filter((fighter) => fighter.fainted).length;
  for (replayGame.render(), addThumb(); battle.frame < replay.end && !battle.done;) {
    for (let i = 0; i < framesPerThumb && battle.frame < replay.end && !battle.done; i++) {
      const frame = battle.frame;
      replayGame.E.stepRanked(battle, replayGame.inputs.get(frame) || []);
      const faintedNow = battle.fighters.filter((fighter) => fighter.fainted).length;
      (faintedNow > faintedCount && timeline.kos.push(battle.frame / 60), (faintedCount = faintedNow));
    }
    (replayGame.render(), addThumb(), timeline.thumbs.length % 10 === 0 && (await nextFrame()));
  }
  (replayGame.audio?.update(true),
    (replayGame.replay.seeking = false),
    await openReplayAt(num, 0),
    (byId('rpPlay').textContent = '▶'),
    byId('rpPlay').setAttribute('aria-label', 'Play'),
    (timeline.num = num),
    (byId('tlLoad').hidden = true),
    byId('tlStrip').classList.remove('loading'),
    byId('tlThumbs').replaceChildren(),
    renderTimeline());
}
const timelineWidth = () => byId('tlStrip').clientWidth;
/**
 * Draws the timeline: a thumbnail per 64 px of strip, a ruler (a mark every 15, 30 or 60 s by length), knockout marks, the chosen part,
 * the playhead and its picture, the start and end fields (not while typed in) and the part's length (a warning over 60 s).
 */
function renderTimeline() {
  const totalSeconds = timeline.len || 1,
    width = timelineWidth(),
    thumbCount = Math.max(1, Math.floor(width / 64));
  byId('tlThumbs').childElementCount !== thumbCount &&
    timeline.thumbs.length &&
    byId('tlThumbs').replaceChildren(
      ...Array.from(
        {
          length: thumbCount,
        },
        (unused, i) => {
          const thumb = document.createElement('canvas');
          ((thumb.width = 160), (thumb.height = 90));
          const source =
            timeline.thumbs[Math.min(timeline.thumbs.length - 1, Math.floor((((i + 0.5) / thumbCount) * totalSeconds) / timeline.every))];
          return (source && thumb.getContext('2d').drawImage(source, 0, 0, 160, 90), thumb);
        },
      ),
    );
  const tickSeconds = totalSeconds > 300 ? 60 : totalSeconds > 120 ? 30 : 15,
    ticks = [];
  for (let second = 0; second <= totalSeconds; second += tickSeconds) {
    const tick = el('span', '', minutesText(second));
    ((tick.style.left = `${(second / totalSeconds) * 100}%`), ticks.push(tick));
  }
  (byId('tlRuler').replaceChildren(...ticks),
    byId('tlMarks').replaceChildren(
      ...timeline.kos.map((second) => {
        const mark = el('i', '', '▼');
        return (
          (mark.style.left = `${(second / totalSeconds) * 100}%`),
          (mark.title = `Knockout at ${minutesText(Math.floor(second))}`),
          mark
        );
      }),
    ));
  const selection = byId('tlSel');
  ((selection.style.left = `${(timeline.a / totalSeconds) * 100}%`),
    (selection.style.width = `${((timeline.z - timeline.a) / totalSeconds) * 100}%`),
    (byId('tlHead').style.left = `${(timeline.head / totalSeconds) * 100}%`),
    document.activeElement !== byId('tlStart') && (byId('tlStart').value = minutesText(timeline.a)),
    document.activeElement !== byId('tlEnd') && (byId('tlEnd').value = minutesText(timeline.z)));
  const clipSeconds = timeline.z - timeline.a;
  ((byId('tlLen').textContent = `${clipSeconds} s${clipSeconds > 60 ? ' · too long for Snapchat' : ''}`),
    byId('tlLen').classList.toggle('warn', clipSeconds > 60));
  const headThumb = timeline.thumbs[Math.min(timeline.thumbs.length - 1, Math.round(timeline.head / timeline.every))];
  (headThumb && byId('tlPrev').getContext('2d').drawImage(headThumb, 0, 0, 480, 270),
    (byId('tlAt').textContent = minutesText(Math.floor(timeline.head))));
}
/**
 * Sets the chosen part in whole seconds and redraws. Sliding moves the part whole, keeping its length. Otherwise the part stays inside
 * the battle and lasts at least 1 s; past MAX_CLIP_SECONDS the start is pulled in when slide is false, else the end.
 * @param {number} start  seconds
 * @param {number} end  seconds (not used when sliding)
 * @param {boolean} [slide]  true: slide the part; false: the start was moved; undefined: the end (or a field) was moved
 */
function setClipRange(start, end, slide) {
  const totalSeconds = timeline.len;
  if (((start = Math.round(start)), (end = Math.round(end)), slide)) {
    const clipSeconds = timeline.z - timeline.a;
    ((start = Math.max(0, Math.min(totalSeconds - clipSeconds, start))), (end = start + clipSeconds));
  } else
    ((start = Math.max(0, Math.min(totalSeconds - 1, start))),
      (end = Math.max(start + 1, Math.min(totalSeconds, end))),
      end - start > MAX_CLIP_SECONDS && (slide === false ? (start = end - MAX_CLIP_SECONDS) : (end = start + MAX_CLIP_SECONDS)));
  ((timeline.a = start), (timeline.z = end), renderTimeline());
}
// The timeline by pointer: a handle trims the part, the box slides it, elsewhere moves the playhead. By keys on the box: ← / → move
// the focused handle or the box 1 s (5 s with Shift). The start and end fields take m:ss and apply on Enter or when left.
{
  let drag = null;
  const secondsAt = (clientX) => ((clientX - byId('tlStrip').getBoundingClientRect().left) / timelineWidth()) * timeline.len;
  (byId('tlStrip').addEventListener('pointerdown', (event) => {
    if (!timeline.num) return;
    const handle = event.target.closest('.tlh'),
      selection = event.target.closest('#tlSel');
    ((drag = handle
      ? {
          kind: handle.classList.contains('l') ? 'a' : 'z',
        }
      : selection
        ? {
            kind: 'move',
            off: secondsAt(event.clientX) - timeline.a,
          }
        : {
            kind: 'head',
          }),
      drag.kind === 'head' && ((timeline.head = Math.max(0, Math.min(timeline.len, secondsAt(event.clientX)))), renderTimeline()),
      byId('tlStrip').setPointerCapture(event.pointerId),
      event.preventDefault());
  }),
    byId('tlStrip').addEventListener('pointermove', (event) => {
      if (!drag) return;
      const seconds = secondsAt(event.clientX);
      drag.kind === 'move'
        ? setClipRange(seconds - drag.off, 0, true)
        : drag.kind === 'a'
          ? (setClipRange(seconds, timeline.z, false), (timeline.head = timeline.a), renderTimeline())
          : drag.kind === 'z'
            ? (setClipRange(timeline.a, seconds), (timeline.head = timeline.z), renderTimeline())
            : ((timeline.head = Math.max(0, Math.min(timeline.len, seconds))), renderTimeline());
    }));
  const endDrag = () => {
    drag = null;
  };
  (byId('tlStrip').addEventListener('pointerup', endDrag), byId('tlStrip').addEventListener('pointercancel', endDrag));
  const nudge = (event, part) => {
    const step = (event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0) * (event.shiftKey ? 5 : 1);
    step &&
      (event.preventDefault(),
      event.stopPropagation(),
      part === 'a'
        ? setClipRange(timeline.a + step, timeline.z, false)
        : part === 'z'
          ? setClipRange(timeline.a, timeline.z + step)
          : setClipRange(timeline.a + step, 0, true));
  };
  byId('tlSel').addEventListener('keydown', (event) =>
    nudge(event, event.target.classList.contains('l') ? 'a' : event.target.classList.contains('r') ? 'z' : 'move'),
  );
  const bindTimeInput = (input, edge) => {
    ((input.onchange = () => {
      const seconds = parseClockTime(input.value);
      if (seconds == null) return renderTimeline();
      edge === 'a' ? setClipRange(seconds, Math.max(timeline.z, seconds + 1)) : setClipRange(timeline.a, seconds);
    }),
      (input.onkeydown = (event) => {
        event.key === 'Enter' && input.blur();
      }),
      (input.onblur = () => input.onchange()));
  };
  (bindTimeInput(byId('tlStart'), 'a'),
    bindTimeInput(byId('tlEnd'), 'z'),
    addEventListener('resize', () => {
      byId('shSeg').hidden || (byId('tlThumbs').replaceChildren(), renderTimeline());
    }));
}
// What a video frame is copied from: the 3D view's still picture when the 3D view is on, else the battle canvas (#c).
const frameSource = (replayGame) => (replayGame?.render?.is3d && replayGame.render.still ? replayGame.render.still() : byId('c')),
  // the first video type this browser can record: MP4 (H.264 and AAC), MP4, WebM (VP9 and Opus), WebM
  videoMimeType = () =>
    ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((type) =>
      window.MediaRecorder?.isTypeSupported?.(type),
    ),
  nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
/**
 * Plays a replay and gets it ready for a video: waits for it to load and its VS intro to end (up to 900 frames), for the 3D view when
 * it is used (up to 1200 frames, and its ready() up to 20 s), then pauses it at speed 1 and steps it to the frame.
 * @param {number} num  the replay's number
 * @param {number} toFrame  the frame to stop at
 * @returns {Promise<object>} the replay (game); throws if it did not load
 */
async function openReplayAt(num, toFrame) {
  await playReplay(num);
  for (let i = 0; i < 900 && !(game?.replay?.num === num && game.b && byId('vs').hidden); i++) await nextFrame();
  const replayGame = game;
  if (!replayGame?.b || !byId('vs').hidden) throw new Error('the replay did not load');
  if ((replayGame.view3d ?? wants3d()) && replayGame.E.makeBridge3D && !replayGame.dbl) {
    for (let i = 0; i < 1200 && game === replayGame && !replayGame.render?.is3d; i++) await nextFrame();
    (replayGame.render?.ready && (await Promise.race([replayGame.render.ready(), new Promise((resolve) => setTimeout(resolve, 2e4))])),
      frameSource(replayGame));
  }
  const replay = replayGame.replay,
    battle = replayGame.b;
  for (
    replay.paused = true, replay.speed = 1, setReplaySpeed(1), replay.seeking = true;
    battle.frame < Math.min(toFrame, replay.end - 1) && !battle.done;
  ) {
    for (let i = 0; i < 900 && battle.frame < toFrame && !battle.done; i++) {
      const frame = battle.frame;
      replayGame.E.stepRanked(
        battle,
        replayGame.replay?.preview ? previewDummyInputs(battle, replayGame.inputs.get(frame) || []) : replayGame.inputs.get(frame) || [],
      );
    }
    (replayGame.render(), await nextFrame());
  }
  return (replayGame.audio?.update(true), (replay.seeking = false), replayGame);
}
/**
 * Records a part of a replay as a video in #shCanvas, 1080×1920 (shape v) or 1920×1080 (h), 30 frames a second at 8 Mbit/s, with the
 * game sound (the speakers stay quiet meanwhile): a 1.5 s title card ("A vs B", mode and format), the battle from fromFrame to
 * toFrame, a 2.5 s closing card, then offerVideo. #shStop cancels it (videoJob.stop(true)): no video.
 * @param {number} num  the replay's number
 * @param {string} shape  'v' (upright) or 'h' (landscape)
 * @param {number} fromFrame
 * @param {number} toFrame  Infinity for the whole battle: then up to its end card
 * @throws when the browser cannot record video or the replay does not load
 */
async function recordVideo(num, shape, fromFrame, toFrame) {
  const mimeType = videoMimeType();
  if (!mimeType) throw new Error('this browser cannot record video (try Chrome or Safari)');
  const replayGame = await openReplayAt(num, fromFrame),
    replay = replayGame.replay,
    battle = replayGame.b,
    endFrame = Math.min(toFrame, replay.end),
    width = shape === 'v' ? 1080 : 1920,
    height = shape === 'v' ? 1920 : 1080,
    canvas = byId('shCanvas');
  ((canvas.width = width), (canvas.height = height));
  const ctx = canvas.getContext('2d'),
    // the turned view for upright phones: never, TURNED_VIEW_ENABLED is false
    turnedView =
      TURNED_VIEW_ENABLED && shape === 'v' && replayGame.E.makeTurnedView
        ? (() => {
            const turnedCanvas = document.createElement('canvas');
            return {
              c: turnedCanvas,
              r: replayGame.E.makeTurnedView(turnedCanvas, battle, {
                bottom: 0,
                viewer: () => -1,
                winner: () => replay.winner,
                bannerText: () => replayGame.bannerText,
              }),
            };
          })()
        : null,
    sideNames = [0, 1].map((side) => sideName(replayGame.teams, side)),
    title = `${sideNames[0]} vs ${sideNames[1]}`,
    subtitle = `${MODE_NAMES[replay.r.mode || 'ranked'] || 'Ranked'} ${formatName(replayGame.format)}`,
    soundTap = audioTap(),
    canvasStream = canvas.captureStream(30);
  soundTap?.stream.getAudioTracks().forEach((track) => canvasStream.addTrack(track));
  const recorder = new MediaRecorder(canvasStream, {
      mimeType: mimeType,
      videoBitsPerSecond: 8e6,
    }),
    chunks = [];
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
  let stopRequested = false,
    cancelled = false;
  videoJob = {
    stop: (cancel) => {
      ((cancelled = !!cancel), (stopRequested = true));
    },
  };
  const drawCard = (cardTitle, cardSubtitle, fraction) => drawTitleCard(ctx, width, height, cardTitle, cardSubtitle, fraction);
  (recorder.start(500), quietSpeakers(true));
  const runFor = async (duration, drawStep) => {
    const startTime = performance.now();
    for (; !stopRequested && performance.now() - startTime < duration;)
      (drawStep((performance.now() - startTime) / duration), await nextFrame());
  };
  (await runFor(1500, (fraction) => drawCard(title, subtitle, fraction)), (replay.paused = false));
  const startFrame = battle.frame,
    // the length for the progress bar; the whole battle counts 300 frames more for its end card
    clipFrames = (endFrame === 1 / 0 || endFrame >= replay.end ? replay.end + 300 : endFrame) - startFrame;
  // Records until toFrame; for the whole battle until the end card has been up 60 frames, or until the replay's end when the battle
  // did not finish.
  for (; !stopRequested;) {
    drawVideoFrame(ctx, width, height, shape, title, subtitle, turnedView);
    const elapsed = battle.frame - startFrame;
    if (
      ((byId('shFill').style.width = `${Math.min(100, (elapsed / clipFrames) * 100).toFixed(1)}%`),
      (byId('shStatus').textContent = `Recording ${minutesText(Math.floor(elapsed / 60))} / ${minutesText(Math.ceil(clipFrames / 60))}`),
      battle.frame >= endFrame ||
        (endFrame >= replay.end && replayGame.ended && (replayGame.post || 0) >= END_CARD_FRAME + 60) ||
        (endFrame >= replay.end && battle.frame >= replay.end && !battle.done && replayGame.ended))
    )
      break;
    await nextFrame();
  }
  ((replay.paused = true), await runFor(2500, (fraction) => drawCard('Play free', siteHost, fraction)));
  const recorderStopped = new Promise((resolve) => (recorder.onstop = resolve));
  if ((recorder.stop(), await recorderStopped, soundTap?.close(), quietSpeakers(false), (videoJob = null), cancelled)) {
    byId('shareModal').hidden = true;
    return;
  }
  const extension = mimeType.includes('mp4') ? 'mp4' : 'webm',
    blob = new Blob(chunks, {
      type: mimeType.split(';')[0],
    });
  offerVideo(
    new File([blob], `pb-battle-${num}.${extension}`, {
      type: blob.type,
    }),
    num,
    title,
  );
}
// The PB logo drawn on the videos.
const logoImage = new Image();
logoImage.src = '/branding/logo_160.png';
/**
 * Draws one video frame from the battle on screen. Landscape (h): the battle full size with the logo and the site's host at the bottom
 * left. Upright (v): the battle across the middle between lime lines, the subtitle and the title above it, and the logo, PIXELMON
 * BATTLE and "Play free" below.
 * @param {CanvasRenderingContext2D} ctx  the video canvas
 * @param {number} width
 * @param {number} height
 * @param {string} shape  'v' or 'h'
 * @param {string} title  "A vs B"
 * @param {string} subtitle  mode and format
 * @param {object|null} turnedView  the turned view (never: TURNED_VIEW_ENABLED is false)
 */
function drawVideoFrame(ctx, width, height, shape, title, subtitle, turnedView) {
  if (turnedView) {
    (turnedView.r(), ctx.drawImage(turnedView.c, 0, 0, width, height));
    return;
  }
  const source = frameSource(game);
  if (shape === 'h') {
    ctx.drawImage(source, 0, 0, width, height);
    const scale = height / 1080,
      logoSize = 52 * scale,
      margin = 26 * scale,
      logoY = height - logoSize - 24 * scale;
    (ctx.save(),
      (ctx.globalAlpha = 0.7),
      logoImage.complete && ctx.drawImage(logoImage, margin, logoY, logoSize, logoSize),
      (ctx.font = `800 ${Math.round(24 * scale)}px Barlow, sans-serif`),
      (ctx.textAlign = 'left'),
      (ctx.textBaseline = 'middle'),
      (ctx.lineJoin = 'round'),
      (ctx.strokeStyle = 'rgba(11,13,22,0.9)'),
      (ctx.lineWidth = 6 * scale),
      ctx.strokeText(siteHost, margin + logoSize + 12 * scale, logoY + logoSize / 2),
      (ctx.fillStyle = '#fff'),
      ctx.fillText(siteHost, margin + logoSize + 12 * scale, logoY + logoSize / 2),
      ctx.restore());
    return;
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  (gradient.addColorStop(0, '#1d1a3c'),
    gradient.addColorStop(0.5, '#0b0a15'),
    gradient.addColorStop(1, '#1d1a3c'),
    (ctx.fillStyle = gradient),
    ctx.fillRect(0, 0, width, height));
  const battleHeight = Math.round((width * source.height) / source.width),
    battleY = Math.round((height - battleHeight) / 2);
  ((ctx.textAlign = 'center'),
    (ctx.fillStyle = '#d6f531'),
    (ctx.font = 'italic 800 46px "Barlow Condensed", sans-serif'),
    ctx.fillText(subtitle.toUpperCase(), width / 2, battleY - 210),
    drawFittedTitle(ctx, title.toUpperCase(), width / 2, battleY - 110, width - 80, 92, '#ffffff'),
    ctx.drawImage(source, 0, battleY, width, battleHeight),
    (ctx.fillStyle = '#d6f531'),
    ctx.fillRect(0, battleY - 6, width, 6),
    ctx.fillRect(0, battleY + battleHeight, width, 6),
    logoImage.complete && ctx.drawImage(logoImage, width / 2 - 60, battleY + battleHeight + 120, 120, 120),
    (ctx.fillStyle = '#ffffff'),
    (ctx.font = 'italic 800 64px "Barlow Condensed", sans-serif'),
    ctx.fillText('PIXELMON BATTLE', width / 2, battleY + battleHeight + 320),
    (ctx.fillStyle = '#c9c3ef'),
    (ctx.font = '600 40px Barlow, sans-serif'),
    ctx.fillText(`Play free: ${siteHost}`, width / 2, battleY + battleHeight + 385));
}
/** Heavy italic text centred on (x, y), its font shrunk from size px when the text is wider than maxWidth. */
function drawFittedTitle(ctx, text, x, y, maxWidth, size, color) {
  ctx.font = `italic 900 ${size}px "Barlow Condensed", sans-serif`;
  const textWidth = ctx.measureText(text).width;
  (textWidth > maxWidth && (ctx.font = `italic 900 ${Math.floor((size * maxWidth) / textWidth)}px "Barlow Condensed", sans-serif`),
    (ctx.fillStyle = color),
    (ctx.textAlign = 'center'),
    ctx.fillText(text, x, y));
}
/**
 * The video's opening and closing card: a purple gradient with a tilted lime band, the logo, the title, the subtitle and the site's
 * host. It fades in over the first 15% of its time (fraction: how far through the card, 0-1).
 */
function drawTitleCard(ctx, width, height, title, subtitle, fraction) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  (gradient.addColorStop(0, '#2c2862'),
    gradient.addColorStop(1, '#0b0a15'),
    (ctx.fillStyle = gradient),
    ctx.fillRect(0, 0, width, height),
    (ctx.fillStyle = '#d6f531'),
    ctx.save(),
    ctx.translate(width / 2, height / 2),
    ctx.rotate(-0.05),
    ctx.fillRect(-width, -6, width * 2, 12),
    ctx.restore(),
    (ctx.globalAlpha = Math.min(1, 0.55 + fraction * 3)));
  const scale = Math.min(width, height) / 1080;
  (logoImage.complete && ctx.drawImage(logoImage, width / 2 - 90 * scale, height / 2 - 330 * scale, 180 * scale, 180 * scale),
    drawFittedTitle(ctx, title.toUpperCase(), width / 2, height / 2 - 40 * scale, width - 120, 120 * scale, '#ffffff'),
    (ctx.fillStyle = '#d6f531'),
    (ctx.font = `italic 800 ${Math.round(56 * scale)}px "Barlow Condensed", sans-serif`),
    (ctx.textAlign = 'center'),
    ctx.fillText(subtitle, width / 2, height / 2 + 110 * scale),
    (ctx.fillStyle = '#c9c3ef'),
    (ctx.font = `600 ${Math.round(44 * scale)}px Barlow, sans-serif`),
    ctx.fillText(siteHost, width / 2, height / 2 + 200 * scale),
    (ctx.globalAlpha = 1));
}
/**
 * The finished video in the dialog: a preview, Download, the caption, a button per platform (it downloads, copies the caption and
 * opens the platform: its data-url, else an X post with the replay's link), and Share where the device can share files. On a
 * touch-only device that can, Share is the main button and the platform buttons are hidden. A WebM file gets a warning: Instagram and
 * TikTok want MP4.
 * @param {File} file  the video
 * @param {number} num  the replay's number (for the link)
 * @param {string} title  "A vs B"
 */
function offerVideo(file, num, title) {
  const replayLink = `${location.origin}/#replay=${num}`,
    caption = `${title} in Pixelmon Battle \u2694\uFE0F Play free: ${siteHost}`,
    video = byId('shVideo');
  (video.src && URL.revokeObjectURL(video.src),
    (video.src = URL.createObjectURL(file)),
    (byId('shCaption').textContent = caption),
    (byId('shDownload').href = video.src),
    (byId('shDownload').download = file.name));
  const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${title} in Pixelmon Battle \u2694\uFE0F`)}&url=${encodeURIComponent(replayLink)}`;
  document.querySelectorAll('.shplat .pl').forEach(
    (platform) =>
      (platform.onclick = () => {
        (byId('shDownload').click(),
          navigator.clipboard?.writeText(caption).catch(() => {}),
          window.open(platform.dataset.url || tweetUrl, '_blank', 'noopener'),
          toast(`Video downloaded and caption copied: pick ${file.name} on ${platform.textContent} and paste the caption.`));
      }),
  );
  const canShareFile = navigator.canShare?.({
      files: [file],
    }),
    touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  ((byId('shShare').hidden = !canShareFile),
    (byId('shShare').textContent = touchOnly ? 'Share to TikTok, Instagram, YouTube, Snapchat…' : 'More (AirDrop, Mail…)'),
    (byId('shShare').className = touchOnly ? 'primary' : 'ghost'),
    (document.querySelector('.shplat').hidden = touchOnly && canShareFile),
    (document.querySelector('.shplat-hint').hidden = touchOnly && canShareFile),
    (byId('shShare').onclick = () =>
      navigator
        .share({
          files: [file],
          title: 'Pixelmon Battle battle',
          text: caption,
        })
        .catch(() => {})),
    (byId('shCopy').onclick = () =>
      (navigator.clipboard?.writeText(caption) || Promise.reject()).then(
        () => toast('Caption copied.'),
        () => toast(caption),
      )),
    (byId('shWork').hidden = true),
    (byId('shDone').hidden = false),
    file.type.includes('webm') && toast('Saved as WebM: Instagram and TikTok want MP4. Chrome (126+) or Safari makes MP4.'));
}
// ---------------------------------------------------------------- the last battles
// History asks the server ('history'); renderHistory draws its answer.
((byId('historyBtn').onclick = () => {
  (byId('historyList').replaceChildren(el('p', 'muted', 'Loading…')),
    (byId('historyModal').hidden = false),
    send({
      t: 'history',
    }));
}),
  (byId('historyClose').onclick = () => (byId('historyModal').hidden = true)));
/**
 * The last battles list (#historyList): won or lost against whom (with their face), mode, format, and the time (today) or the date,
 * with Watch for the battles whose replay is kept.
 * @param {object[]} battles  from the server: won, opp, oppTrainer, mode, format, started, replay, num
 */
function renderHistory(battles) {
  const list = byId('historyList');
  if (!battles.length) {
    list.replaceChildren(el('p', 'muted', 'No finished battles yet.'));
    return;
  }
  list.replaceChildren(
    ...battles.map((entry) => {
      const row = el('div', 'hrow ' + (entry.won ? 'won' : 'lost')),
        face = new Image();
      ((face.src = faceUrl(entry.oppTrainer || 'blue')), (face.alt = ''), (face.onerror = () => face.remove()));
      const started = new Date(entry.started),
        when =
          started.toDateString() === new Date().toDateString()
            ? started.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })
            : started.toLocaleDateString([], {
                day: 'numeric',
                month: 'short',
              }),
        info = el('div', 'hinfo');
      info.append(
        el('b', '', `${entry.won ? 'Won' : 'Lost'} vs ${entry.opp || 'Trainer'}`),
        el('span', 'muted small', `${MODE_NAMES[entry.mode] || 'Ranked'} ${formatName(entry.format)} \xB7 ${when}`),
      );
      const button = el('button', entry.replay ? '' : 'ghost', entry.replay ? 'Watch' : 'No replay');
      return (
        (button.disabled = !entry.replay),
        entry.replay ? (button.onclick = () => playReplay(entry.num)) : (button.title = 'Played before replays were kept'),
        row.append(face, info, button),
        row
      );
    }),
  );
}
// ---------------------------------------------------------------- end card buttons: rematch, new opponent, leave
// rematchBtn: an adventure battle goes back to the map, another local battle to the Tower screen, a replay (or no last setup) to the
// menu; else the same online battle again (lastBattleSetup) against a new opponent. askRematchBtn asks this opponent for a rematch.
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
    const button = byId('askRematchBtn');
    button.disabled ||
      ((button.disabled = true),
      button.classList.add('asked'),
      (button.textContent = 'Waiting…'),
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
/** The note under the end card's buttons; kind ('wait', 'ask') styles it, no text hides it. */
const setRematchNote = (text, kind = '') => {
  const note = byId('rematchNote');
  ((note.textContent = text), (note.className = 'rematchnote ' + kind), (note.hidden = !text), placeEndCard());
};
// Leave while watching: a player out of a running free-for-all leaves it ('ffaLeave'); others stop watching ('unwatch'). The menu
// button closes a replay, or turns down a rematch offer and goes back to the room, the tournament or the builder.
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
// ---------------------------------------------------------------- the leaderboard
let boardFormat = format;
const winPercent = (wins, losses) => (wins + losses > 0 ? Math.round((100 * wins) / (wins + losses)) : null),
  recordCell = (wins, losses) => {
    const cell = el('td', 'brec', `${wins}\u2013${losses}`),
      percent = winPercent(wins, losses);
    return (percent != null && cell.append(el('span', 'bdot muted', ' · '), el('span', 'bpct muted', `${percent}%`)), cell);
  };
/**
 * A trainer for the leaderboard: the in-game sprite (the seventh 32-px column of the sprite sheet, the front frame, full height; the
 * sheets are kept in trainerSheetCache), or the face picture for an own portrait doll and for a sheet that fails or is too narrow.
 * @param {object} player  a board row: trainer, doll
 * @param {string} [className]
 * @returns {HTMLElement} a canvas or an image
 */
function boardTrainer(player, className = '') {
  const makeFace = () => {
    const face = new Image();
    return (
      (face.alt = ''),
      (face.className = className),
      (face.src = faceUrl(player.trainer || 'red')),
      dollFaceOn(face, player.doll),
      (face.onerror = () => face.remove()),
      face
    );
  };
  if (player.doll?.on) return makeFace();
  const canvas = document.createElement('canvas');
  ((canvas.className = `trsprite ${className}`.trim()), (canvas.width = 32), (canvas.height = 32));
  const trainerKey = player.trainer || 'red';
  return (
    trainerSheetCache.has(trainerKey) ||
      trainerSheetCache.set(
        trainerKey,
        new Promise((resolve) => {
          const image = new Image();
          ((image.onload = () => resolve(image)),
            (image.onerror = () => resolve(null)),
            (image.src = `/assets/trainers/${trainerKey}.png`));
        }),
      ),
    trainerSheetCache.get(trainerKey).then((sheet) => {
      if (!sheet || sheet.width < 7 * 32) {
        canvas.replaceWith(makeFace());
        return;
      }
      ((canvas.height = sheet.height), canvas.style.setProperty('--trh', sheet.height / 32));
      const ctx = canvas.getContext('2d');
      ((ctx.imageSmoothingEnabled = false), ctx.drawImage(sheet, 6 * 32, 0, 32, sheet.height, 0, 0, 32, sheet.height));
    }),
    canvas
  );
}
const trainerSheetCache = new Map(),
  // the points a row shows: the Elo from Master Ball up (not in royale)
  boardPoints = (row) => (row.pts >= MASTER && boardFormat !== 'royale' ? eloOf(row.pts) : row.pts);
/**
 * The leaderboard screen from the server's 'board': the season and the days left, a tab per format (and royale), own or random teams,
 * the podium (ranks 1-3, laid out 2-1-3) and a table of the other rows (all rows when there is no podium). Names open player cards.
 * @param {object} board  format (its key: 'r' + format for random teams), season, ends (ms), rows
 */
function renderBoard(board) {
  boardFormat = board.format;
  const randomBoard = boardFormat[0] === 'r' && !!FORMATS[boardFormat.slice(1)],
    baseFormat = randomBoard ? boardFormat.slice(1) : boardFormat,
    daysLeft = Math.max(0, Math.ceil((board.ends - Date.now()) / 864e5));
  ((byId('boardSeason').textContent = board.season
    ? `Season: ${seasonName(board.season)} \xB7 ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'} \xB7 everyone starts the next one at Beginner`
    : ''),
    byId('boardFormats').replaceChildren(
      ...[...Object.keys(FORMATS), 'royale'].map((formatId) => {
        const tab = el('button', '', formatName(formatId));
        return (
          tab.setAttribute('role', 'tab'),
          tab.setAttribute('aria-selected', String(formatId === baseFormat)),
          (tab.onclick = () =>
            send({
              t: 'board',
              format: formatId === 'royale' ? formatId : formatKey(formatId, randomBoard),
            })),
          tab
        );
      }),
    ),
    (byId('boardKind').hidden = baseFormat === 'royale'),
    byId('boardKind').replaceChildren(
      ...[false, true].map((random) => {
        const tab = el('button', '', random ? 'Random' : 'Own teams');
        return (
          tab.setAttribute('role', 'tab'),
          tab.setAttribute('aria-selected', String(random === randomBoard)),
          (tab.onclick = () =>
            send({
              t: 'board',
              format: formatKey(baseFormat, random),
            })),
          tab
        );
      }),
    ));
  const podium = board.rows.filter((row) => row.rank >= 1 && row.rank <= 3).sort((a, b) => a.rank - b.rank),
    podiumBox = byId('boardPodium');
  ((podiumBox.hidden = !podium.length),
    podiumBox.replaceChildren(
      ...[podium[1], podium[0], podium[2]].filter(Boolean).map((row) => {
        const spot = el('button', `pspot p${row.rank}${row.you ? ' you' : ''}`);
        ((spot.type = 'button'), (spot.title = `${row.name}'s player card`), (spot.onclick = () => openPlayerCard(row.name)));
        const face = boardTrainer(row, 'pface'),
          nameTag = el('span', 'pname', row.name);
        row.look && applyNameColor(nameTag, row.look);
        const league = leagueTag(row.league, true);
        league && nameTag.append(league);
        const tierTag = el('span', 'tier', row.rankName);
        return (
          (tierTag.dataset.tier = row.tier),
          spot.append(
            face,
            nameTag,
            tierTag,
            el('span', 'ppts', String(boardPoints(row))),
            el(
              'span',
              'prec muted',
              `${row.wins}\u2013${row.losses}${winPercent(row.wins, row.losses) != null ? ` \xB7 ${winPercent(row.wins, row.losses)}%` : ''}`,
            ),
            el('span', 'pblock', String(row.rank)),
          ),
          spot
        );
      }),
    ));
  const rest = podium.length ? board.rows.filter((row) => !(row.rank >= 1 && row.rank <= 3)) : board.rows;
  (byId('boardRows').replaceChildren(
    ...(rest.length
      ? rest
      : podium.length
        ? []
        : [
            {
              none: true,
            },
          ]
    ).map((row) => {
      const tableRow = el('tr', row.you ? 'you' : '');
      if (row.none) {
        const cell = el('td', 'muted', 'Nobody has played a ranked battle in this format this season yet.');
        return ((cell.colSpan = 4), tableRow.append(cell), tableRow);
      }
      const nameCell = el('td', 'lb-name'),
        face = boardTrainer(row);
      (nameCell.append(face, row.name + (row.you ? ' (you)' : '')),
        (nameCell.title = `${row.name}'s player card`),
        (nameCell.onclick = () => openPlayerCard(row.name)),
        appendLeagueTags(nameCell, [row]),
        appendCupEmblems(nameCell, row.trophies),
        row.emblem && nameCell.append(tierEmblem(row.emblem)),
        row.title && nameCell.append(el('span', 'ptitle', row.title)),
        applyFrame(face, row.look));
      // the name's text node, in the player's name colour
      const nameText = [...nameCell.childNodes].find((node) => node.nodeType === 3);
      if (nameText && row.look) {
        const coloredName = el('span', '', nameText.textContent);
        (applyNameColor(coloredName, row.look), nameText.replaceWith(coloredName));
      }
      const pointsCell = el('td'),
        tierTag = el('span', 'tier', row.rankName);
      return (
        (tierTag.dataset.tier = row.tier),
        pointsCell.append(tierTag, el('span', 'bpts', String(boardPoints(row)))),
        tableRow.append(el('td', '', row.rank), nameCell, pointsCell, recordCell(row.wins, row.losses)),
        tableRow
      );
    }),
  ),
    show('board'));
}
// ---------------------------------------------------------------- sound settings
let muted = store.get('muted', false);
/** The speaker icon's SVG: with sound waves, or crossed out. */
const speakerIcon = (soundOn) =>
    `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${soundOn ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M16 9l5 6M21 9l-5 6"/>'}</svg>`,
  // the two speaker buttons (#muteBtn, #muteBtn2): icon and labels; also mutes or unmutes the audio
  renderMuteButtons = () => {
    for (const button of [byId('muteBtn'), byId('muteBtn2')])
      ((button.innerHTML = speakerIcon(!muted)),
        button.setAttribute('aria-pressed', String(muted)),
        button.setAttribute('aria-label', muted ? 'Sound is off: sound settings' : 'Sound settings'),
        button.setAttribute('aria-haspopup', 'dialog'),
        (button.title = muted ? 'Sound off · music and effects volume' : 'Music and effects volume'));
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
/** The Sound panel: the on/off button and a slider per kind of sound with its value (0: off); the sliders are off while muted. */
function renderSoundPanel() {
  ((byId('sndToggle').textContent = muted ? 'Sound is off: turn on' : 'Sound on'),
    byId('sndToggle').setAttribute('aria-pressed', String(!muted)),
    byId('sndToggle').classList.toggle('primary', !muted));
  for (const kind in VOLUME_KEYS)
    ((byId(`snd_${kind}`).value = volumes[kind]),
      (byId(`snd_${kind}_v`).textContent = volumes[kind] ? `${volumes[kind]}%` : 'off'),
      (byId(`snd_${kind}`).disabled = muted));
}
/** Opens the Sound panel under a speaker button, right-aligned to it and 8 px inside the window; the same button again closes it. */
function openSound(button) {
  const panel = byId('soundPanel');
  if (!panel.hidden && panel.dataset.from === button.id) {
    panel.hidden = true;
    return;
  }
  (unlockAudio(), renderSoundPanel(), (panel.hidden = false), (panel.dataset.from = button.id));
  const rect = button.getBoundingClientRect(),
    panelWidth = panel.offsetWidth;
  ((panel.style.top = `${Math.round(rect.bottom + 8)}px`),
    (panel.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - panelWidth - 8, rect.right - panelWidth)))}px`));
}
// The battle theme picker (store 'battleMusic'; 'random' shuffles).
(byId('snd_track').replaceChildren(...BATTLE_TRACKS.map(([trackId, trackName]) => new Option(trackName, trackId))),
  (byId('snd_track').value = store.get('battleMusic', BATTLE_DEFAULT)),
  byId('snd_track').value || (byId('snd_track').value = BATTLE_DEFAULT));
const renderPlayPickButton = () => {
    const playing = previewing();
    ((byId('snd_play').textContent = playing ? '■' : '▶'),
      byId('snd_play').setAttribute('aria-label', playing ? 'Stop' : 'Play a bit of this theme'));
  },
  // plays a bit of the chosen theme (for shuffle a random one, named in a toast); not while muted or in a battle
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
    let trackId = byId('snd_track').value;
    if (trackId === 'random') {
      const tracks = BATTLE_TRACKS.filter(([id]) => id !== 'random');
      ((trackId = tracks[Math.floor(Math.random() * tracks.length)][0]),
        toast(`Shuffle, for example: ${BATTLE_TRACKS.find(([id]) => id === trackId)[1]}`));
    }
    (previewTrack(trackId, renderPlayPickButton), renderPlayPickButton());
  };
// The theme picker, ▶ / ■, the preview stops when the panel closes, the speaker buttons open the panel, sound on / off.
((byId('snd_track').onchange = (event) => {
  (store.set('battleMusic', event.target.value), previewing() ? playPick() : toast('From your next battle. ▶ plays a bit of it.'));
}),
  (byId('snd_play').onclick = (event) => {
    (event.preventDefault(), previewing() ? stopPreview() : playPick(), renderPlayPickButton());
  }),
  new MutationObserver(() => {
    byId('soundPanel').hidden && previewing() && (stopPreview(), renderPlayPickButton());
  }).observe(byId('soundPanel'), {
    attributes: true,
    attributeFilter: ['hidden'],
  }),
  (byId('muteBtn').onclick = (event) => openSound(event.currentTarget)),
  (byId('muteBtn2').onclick = (event) => openSound(event.currentTarget)),
  (byId('sndToggle').onclick = () => {
    ((muted = !muted), store.set('muted', muted), unlockAudio(), renderMuteButtons(), renderSoundPanel());
  }));
// A volume slider: saves and applies the volume, and plays a sample (an effect or a cry).
for (const kind in VOLUME_KEYS)
  byId(`snd_${kind}`).oninput = (event) => {
    ((volumes[kind] = +event.target.value),
      store.set(VOLUME_KEYS[kind], volumes[kind]),
      applyVolumes(),
      renderSoundPanel(),
      kind === 'sfx' && playSfx('land', 0.6),
      kind === 'cries' && playSfx('cry_pikachu', 0.6));
  };
// The Sound panel closes on a press outside it and its buttons, and on Esc. Then the page starts.
(document.addEventListener('pointerdown', (event) => {
  const panel = byId('soundPanel');
  !panel.hidden && !panel.contains(event.target) && !event.target.closest('#muteBtn, #muteBtn2') && (panel.hidden = true);
}),
  addEventListener('keydown', (event) => {
    event.key === 'Escape' && (byId('soundPanel').hidden = true);
  }),
  // The page starts: translation, the speaker and profile buttons, the game loop, a sign-in error, connecting (just signed in, or a
  // valid saved name), the "we moved" notice (after a move a toast, else the welcome screen), a #replay= address, promo.js, braille,
  // the Pick 4 hour banner, and 0.3 s later the battle behind the menus (backdrop.js; its scene: a legend's backdrop, if one is set).
  startI18n(),
  renderMuteButtons(),
  renderProfileButton(),
  requestAnimationFrame(gameLoop),
  signinHash?.[1] && toast(SIGNIN_ERRORS[signinHash[1]] || SIGNIN_ERRORS.provider),
  (justSignedIn || (me.name && NAME_PATTERN.test(me.name))) && connect(),
  moveNotice(),
  justMoved() ? toast("Welcome to Pixelmon Battle's new address. Everything came with you.") : authRequest.then(() => showWelcome()),
  hashReplayId && playReplay(hashReplayId),
  import('/online/promo.js').then((promo) => promo.installPromo()).catch(() => {}),
  drawBrailleIn(),
  installPick4Banner({
    onStart: () => {
      ((format = 'pick4'), (mode = 'ranked'), store.set('mode', mode), renderBuilder());
    },
  }),
  setTimeout(
    () =>
      loadCurrentEngine()
        .then((engine) =>
          startBackdrop(byId('backdrop'), engine, {
            active: () => !game && !multiwatch.isOpen(),
            trainers: TRAINERS.map((trainer) => trainer.key),
            scene: () => Object.values(me.legend || {}).find((entry) => entry.bd)?.bd || null,
          }),
        )
        .catch((error) => console.error('engine failed to load', error)),
    300,
  ));
