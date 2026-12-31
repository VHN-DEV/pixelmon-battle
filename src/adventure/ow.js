// The adventure's overworld (docs/ADVENTURE.md, docs/adventure/CONTRACT.md): walking round the region in the battle camera's
// own view. Opened from app.js with ?adventure=1 only; the server (server/adventure.mjs) answers allowed, signed-in accounts.
//
// The camera is the battle's: an orthographic view of 1 world pixel = 1 art pixel, scaled by ZOOM on the same 1920 x 1080
// canvas the battles draw on (Route 30's battle framing is zoom 3.57), with the trainer's own 32 x 32 walking strip from the
// battles. Free walking (Sondre 2026-11-26): any direction, pixel by pixel; collision on the 16 px tiles underneath (a small box
// round the feet slides along walls). People and trainers stand on the map (trainer strips too), trainers see along a line and
// walk up to battle; wild Pokémon live in tall grass, caves, water (surfing), kelp (diving) and cloud banks (the sky route).
// Battles are real ranked battles in this page (app.js startGame with local.adv); their end brings the player back here.

import { MAPS } from '/adventure/maps.js';
import { paintMap, T, WORLD_STATE, ART_LOST, dropSprites, spritesLost } from '/adventure/paint.js';
import { pushTarget } from '/adventure/push.js';
import { BRAND } from '/adventure/brand.js';
import { scrollCue } from '/adventure/scrollcue.js'; // (a list that runs on past its box says so)
import * as CTL from '/adventure/controls.js'; // key bindings and the run mode (Options)
import { makeHookRun } from '/adventure/hookrun.js'; // the area hooks (docs/adventure/HOOKS.md)
import * as HOOKS from '/adventure/hooks.js';
import { undone as threadUndone, unfinishedMaps } from '/adventure/secrets.js'; // the quiet signs (the post-game plan, part 3)
import { CAPS, capMaps } from '/adventure/cap.js'; // (the members playtest: open up to Gym 3)
import { STARTER_LINES, PARTY_MAX, addEarlyMoves, levelOf, movesAt, relearnable, xpForLevel } from '/adventure/data.js';
import { advPoolFix } from '/adventure/legalfix.js'; // the adventure's legal moves (the server's own pools: see rosterP)
import { tierOf, TIER_NAME } from '/adventure/rematch.js'; // every trainer, four rematch tiers (the post-game plan's r_rematch)
import '/adventure/uiskin.js'; // (the one panel frame, the lime ring, the gold titles)
import { menuMusic, playSfx, areaMusic, areaJingle, uiBlip } from '/shared/audio.js';
import { DEXNAV } from '/adventure/dexnav.js'; // the DexNav (Sondre 2026-12-19): search an area, sneak up, the chain
import { createTutorial } from '/adventure/tutorial.js'; // the story tutorial, asked at the end of a new game's welcome

const ZOOM_OUT = 3.6,
  CH = 1080;
let CW = 1920; // (CW: 1920, wider on a screen wider than 16:9, see fitWide: a phone's picture fills its width)
// (a room fills the screen at a whole-number scale, not a small box in a dark one: 6x a 9-high house, 5x a Center, a Mart or the
//  lab; the blind visual review and its re-judge, 2026-12-06: 'a quarter of the screen')
// (a room is drawn at the scale of the world outside it, the nearest whole number: it used to be blown up to fill the screen, 6 against
//  the world's 3.6, so the same player was nearly twice the size indoors. The blind judges, 2026-12-06 round 4. One number to turn back.)
const ROOM_ZOOM = 4,
  zoomFor = (map) => (map.room ? ROOM_ZOOM : ZOOM_OUT);
let ZOOM = ZOOM_OUT;
const WALK = 1.05,
  RUN = 2.0,
  SURF = 1.5; // world px per frame (walking ~ one tile in 15 frames, as the games)
const FOOT = { w: 5, up: 5, down: 1 }; // the feet's box round the foot point: half width, above, below
const STRIP = { right: 0, left: 3, down: 6, up: 9 }; // trainer strips: 0-2 right, 3-5 left, 6-8 front, 9-11 back
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const GRASS_STEP = 16,
  SAFE_STEPS = 4; // one "step" in tall grass per 16 px walked in it; none in the first steps after a battle
const ENC_TILE = { g: 'grass', y: 'grass', Y: 'grass', a: 'grass', u: 'cave', K: 'dive', Z: 'sky' };
const WATER = new Set(['w', 'q', 'h']);
const MAJOR = /^(leader_|elite_|champion_|rival_|brain_|calm_(vesk|admins|dree_1|hale_1))/; // (the trainers who get the grand way in and the VS screen; app.js has the same list)

/**
 * Builds the adventure's screen in the page's #adventure element (its canvases, text box, choice list, HUD and touch pad) and
 * runs the overworld in it. app.js calls it once, the first time the Adventure is opened, and hands it the server's messages.
 * @param {object} page  what the page lends it
 * @param {(id: string) => HTMLElement} page.$  an element of the page by id
 * @param {(screen: string) => void} page.show  shows one of the page's screens ('adventure', or 'builder' to leave)
 * @param {(message: object) => void} page.sendMsg  sends a message to the server
 * @param {(text: string) => void} page.toast  a short notice
 * @param {() => object} page.me  the signed-in account (its name, its trainer, its Discord link)
 * @param {() => Array<{ key: string, name: string, face: string }>} page.trainers  the trainers a new file may look like
 * @param {() => void} page.linkDiscord  starts linking a Discord account (the locked screen's button)
 * @param {(match: object) => boolean} [page.practice]  starts the tutorial's practice match (app.js startAdvPractice); false if it cannot
 * @returns {{ open: Function, update: Function, result: Function, practiceDone: Function, save: Function, items: Function }} open()
 *   shows the screen, update(message) takes a server message, result(r) sends the end of a battle (advResult), practiceDone(r)
 *   ends the practice match, save() and items() read the save and the item table
 */
export function createAdventureUI({ $, show, sendMsg, toast, me, trainers, linkDiscord, practice }) {
  const root = $('adventure');
  document.body.append(root); // (out of the page's main column: its screen-entering animation would make a fixed layer scroll with it)
  root.innerHTML = `<div class="hl-wrap"><canvas id="advCanvas25" class="hl-c25" hidden></canvas><canvas id="advCanvas" width="${CW}" height="${CH}"></canvas><button id="adv25Btn" class="hl-25btn" title="2D / 2.5D (V)">2.5D</button>
    <div id="advName" class="hl-name" hidden></div><div id="advGoal" class="hl-goal" hidden></div><div id="advDn" class="hl-dn" hidden></div><div class="hl-tr"><div id="advParty" class="hl-party"></div><div id="advNz" class="hl-nz" hidden></div></div>
    <div id="advText" class="hl-text" hidden><b class="hl-who" hidden></b><span></span><i>▼</i></div>
    <div id="advChoice" class="hl-choice" hidden></div>
    <div id="advMenuHost" class="hl-menuhost"></div>
    <button id="advMenuBtn" class="hl-menubtn" title="Menu (Esc)">☰</button>
    <button id="advFlyBtn" class="hl-flybtn" title="Fly to a town you have visited (F)" hidden>✈</button>
    <button id="advExit" class="hl-exit" title="Back to the menus">✕</button>
    <div class="hl-rotate">⟳ Turn your phone sideways for a bigger view</div>
    <div class="hl-pad" id="advPad"><div class="hl-stick" id="advStick"><i></i></div>
      <div class="hl-ab"><button data-k="b">B</button><button data-k="a">A</button></div></div></div>`;
  addStyle();
  const canvas = $('advCanvas'),
    ctx = canvas.getContext('2d');
  // A screen wider than 16:9 (a phone held sideways) gets a wider picture of the same height, up to 22:9, so the world runs to both
  // edges and the stick, the buttons and the HUD sit on the picture. The blind judges, 2026-12-06: black bars at both sides with the
  // controls half on them. --hl-ar: the picture's shape, for the CSS that sizes it and for the title's side fade.
  const fitWide = () => {
    const aspect = innerWidth / Math.max(1, innerHeight),
      wantWidth = aspect > 16 / 9 + 0.01 ? Math.min(2640, Math.round((CH * aspect) / 2) * 2) : 1920;
    if (wantWidth !== CW) {
      CW = wantWidth;
      canvas.width = CW;
    }
    root.style.setProperty('--hl-ar', (CW / CH).toFixed(4));
  };
  fitWide();
  addEventListener('resize', fitWide);
  // The screen's state. world: world.js and side.js merged (areas, items, people, trainers; SIDE: side.js itself); menu:
  // menu.js's menus once loaded; save: the save as the server last sent it; map, art: the map walked on and its painted pictures;
  // player: the walker on it; raf: the animation frame asked for; frame: frames run; busy: what holds the controls (a fade, a
  // battle's flash, a wait for a scene or the server); text: the text box's lines; choice: the open choice list's key handler
  let world = {},
    menu = null,
    save = null,
    map = null,
    art = null,
    player = null,
    raf = 0,
    frame = 0,
    busy = null,
    text = null,
    choice = null;
  let vista = null; // (the title's backdrop is up: the camera drifts over Brackwater, see vistaOn)
  let nzMeta = null; // (the server's word on the Nuzlocke slot, sent with the adventure save: its default rules and the saved run)
  let idleFrames = 0; // (frames the overworld has been calm: nickDue)
  let runOn = false; // (Options → Running: Toggle, flipped by the run key)
  // running: Hold (the run key or B held), Toggle (the run key flips it; B held still runs), Always (holding them walks)
  // (Always: only the run key walks. The stick pushed all the way counts as holding run, so on a phone a full push walked: "he
  //  doesn't want to run half the time with running set to always", Discord 2026-12-15)
  const wantRun = () => {
    const mode = CTL.runMode(),
      isHeld = held.has('run') || !!stick?.run;
    return mode === 'always' ? !held.has('run') : mode === 'toggle' ? runOn || isHeld : isHeld;
  };
  const nickDue = () =>
    save?.mode === 'nuzlocke' &&
    save.nz?.rules?.nick &&
    !document.querySelector('.hl-choice.am-nick') &&
    [...(save.party || []), ...(save.box || [])].find((mon) => !mon.nick);
  // lastShown: the id of the battle result last told (save.last); grassSteps: steps in grass (one per GRASS_STEP px walked in
  // it), back to 0 at each battle; grassDist: the px towards the next; distSinceSave: px walked since the last save; nameT:
  // frames the map's name stays up; people: who stands on this map now; playTimeStart: when play time was last added to the save
  let lastShown = null,
    grassSteps = SAFE_STEPS,
    grassDist = 0,
    distSinceSave = 0,
    nameT = 0,
    people = [],
    playTimeStart = performance.now();
  // input: held = the control actions whose keys are down (controls.js: the directions, 'run'), pressA / pressB = A or B
  // pressed since the last frame, stick = the touch stick's way ({ x, y, run }) while it is held
  const held = new Set();
  let pressA = false,
    pressB = false,
    stick = null;
  // strips: the trainers' walking strips by sprite key (an Image; null while loading); roster: every species by key
  const strips = {};
  let roster = null;
  // the lead Pokémon walks behind the player in its own PMD sheet (8 directions, the battle's scale): it treads the player's path
  const FOLLOW_GAP = 18,
    PMD_DIR = ['down', 'downright', 'right', 'upright', 'up', 'upleft', 'left', 'downleft'];
  // anims: the Pokémon sheets by dex (the two anims.json); follow: the follower's trail of the player's spots, its feet (x, y),
  // its PMD row (dir), its clock (t), its species (key, dex) and its loaded Walk and Idle sheets
  let anims = null,
    follow = { trail: [], x: 0, y: 0, dir: 0, t: 0, key: null, walk: null, idle: null, moving: false };
  // the engine's sheets plus the adventure's own species (web/adventure/anims.json: first and middle stages), so a Pidove follows too
  // (seat overrides, Sondre 2026-12-20: "an agent that individually judges each trainer and pokemon ride position": where the
  //  judges found the computed seat wrong, web/adventure/rideseats.json moves it for that mount, facing and look ("*": every look):
  //  dx along, dy down (sinks), order 'rider' or 'mount' drawn first. A pairing without an entry sits where rideSeat puts it)
  let SEATS = {};
  fetch('/adventure/rideseats.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : {}))
    .then((j) => {
      SEATS = j?.seats || {};
    })
    .catch(() => {});
  // the back of every mount, marked (Sondre 2026-12-20: "All pokemon should have their back positioned and marked and the trainer
  // should be place on top of that"): web/adventure/rideanchors.json, made by tools/rideanchors.mjs and checked frame by frame by
  // the judges. anchors["<key>:<anim>"] = { faces: { down: row, ... }, rows: { <row>: [[x, y, x0, x1] per frame] } } in the
  // sheet's own pixels: (x, y) the seat on top of the back, x0..x1 the stretch of back it spans. The rider's hips go there.
  let ANCH = {},
    noAnchor = /[?&]noanchor=1/.test(location.search);
  fetch('/adventure/rideanchors.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : {}))
    .then((j) => {
      ANCH = j?.anchors || {};
    })
    .catch(() => {}); // (?noanchor=1: the old pixel-searched seats, to compare)
  const anchorKey = (A) => `${String(A?.key || '').replace(/~fly$/, '')}:${A?.anim || 'Walk'}`;
  const anchorOf = (A, row, fi) => (noAnchor ? null : ANCH[anchorKey(A)]?.rows?.[row]?.[fi] || null);
  let lastGeo = null;
  const lookOf = (img) =>
    decodeURIComponent(
      String(img?.src || '')
        .split('/')
        .pop()
        .split('?')[0],
    ).replace(/\.png$/, '');
  const seatFix = (A, img, face) => SEATS[`${A?.key}:${face}:${lookOf(img)}`] || SEATS[`${A?.key}:${face}:*`] || null;
  Promise.all([
    fetch('assets/sprites/anims.json').then((response) => response.json()),
    fetch('/adventure/anims.json')
      .then((response) => response.json())
      .catch(() => ({})),
  ])
    .then(([engineAnims, advAnims]) => {
      anims = { ...advAnims, ...engineAnims };
    })
    .catch(() => {});
  // a ranked fighter drawn as its shiny (dex '<n>s', Gyarados): on the map its normal colours are the engine's plain '<n>' sheets, unless it is a shiny
  const ownDex = (dex, shiny) => (dex && /s$/.test(dex) && !shiny && anims?.[dex.slice(0, -1)] ? dex.slice(0, -1) : dex);
  // How far from the player it keeps, by where it is ((dx, dy): from the player to it). The two pictures must not sit in each other
  // (the blind judges, round 4): above the player on the screen its feet clear the player's cap; below, its own head stays under
  // the player's feet; beside, the two bodies are apart. A tall one stays a little further back, a small one closes up.
  function followGap(dx, dy) {
    let height = 22,
      width = 18;
    try {
      const animSheet = follow.walk || follow.idle;
      if (animSheet?.img) {
        const row = follow.dir || 0,
          feet = feetY(animSheet, row);
        height = feet - (headOf(animSheet)[row] ?? feet * 0.4);
        width = wideOf(animSheet)[row] ?? 18;
      }
    } catch {}
    const dist = Math.hypot(dx, dy) || 1,
      unitX = dx / dist,
      unitY = dy / dist,
      gapY = unitY > 0 ? Math.max(FOLLOW_GAP, Math.min(30, height - 1)) : 26,
      gapX = Math.max(FOLLOW_GAP, Math.min(28, 10 + width / 2));
    return 1 / Math.hypot(unitX / gapX, unitY / gapY);
  }
  let evoHold = {}; // party id -> the species it was, while its evolution scene is still to come (afterBattle)
  /** Loads the Walk and Idle sheets of the party's first Pokémon that can fight, whenever that Pokémon changes (every frame). */
  function loadFollowerSheets() {
    if (!anims) return; // (the sheet list is still on its way: ask again next frame. It used to note the lead as done and never load its sheets, so on a slow start no Pokémon followed for the whole session. Found in the round 4 browser check)
    const lead = (save?.party || []).find((mon) => mon.hp > 0);
    const key = (lead && evoHold[lead.id]) || lead?.key || null,
      dex = ownDex(roster?.[key]?.dex, lead?.shiny);
    if (key === follow.key && dex === follow.dex && !!lead?.shiny === follow.shiny) return;
    follow.key = key;
    follow.dex = dex;
    follow.shiny = !!lead?.shiny;
    follow.walk = follow.idle = null;
    if (!dex || !anims?.[dex]) return;
    const monAnims = anims[dex].anims,
      walkInfo = monAnims.Walk,
      idleInfo = monAnims.Idle || monAnims.Walk;
    // (a shiny walks in its shiny colours, baked2/shiny/<dex> (the same frames as the engine's sheet), else the plain sheet: a shiny
    //  Gyarados followed blue, 2026-12-18; a reversed sheet (Magearna) the other way round, as iconOf)
    const rd = roster?.[key]?.dex,
      sheetOf = (a) =>
        shinyRev
          .then((rev) =>
            rd && rev.has(rd) !== !!lead?.shiny ? loadImg(`baked2/shiny/${rd}/${a.file.replace('-Anim.png', '.png')}`) : null,
          )
          .then((img) => img || loadImg(`assets/sprites/${dex}/${a.file}`));
    if (walkInfo)
      sheetOf(walkInfo).then((img) => {
        if (follow.key === key) follow.walk = { img, ...walkInfo };
      });
    if (idleInfo)
      sheetOf(idleInfo).then((img) => {
        if (follow.key === key) follow.idle = { img, ...idleInfo };
      });
  }
  /**
   * One frame of the follower: it treads the player's trail, followGap behind. With reset (a new map, a warp) or no trail yet it
   * is placed again: behind the player, beside them, or one tile behind (with no free tile, unseen until the player walks).
   */
  function followStep(reset) {
    if (reset || !follow.trail.length) {
      // (put somewhere: it stands on the free tile behind the player, or beside them. With no such tile it waits unseen until the player has walked a step; it used to start inside the player, its ears out of their cap. The blind judges, 2026-12-06)
      const [faceX, faceY] = DIRV[player.face] || [0, 1];
      let startX = player.x,
        startY = player.y - 1;
      follow.away = true;
      // (round 4: one tile behind, it still stood in the player's picture: "stacked on top of the player's head, like a hat" after Fly,
      //  "over the player's lower body" in the Mart. It keeps followGap now, clear of the player, where the ground that far is free;
      //  else beside the player; else one tile behind, as before)
      const isFreeSpot = (ox, oy, gap) => {
        try {
          return (
            !blockedTile(tileOf(player.x) + ox, tileOf(player.y) + oy) &&
            !blockedTile(tileOf(player.x + ox * gap), tileOf(player.y + oy * gap))
          );
        } catch {
          return false;
        }
      };
      if (map)
        for (const [ox, oy, oneTile] of [
          [-faceX, -faceY],
          [-faceY, faceX],
          [faceY, -faceX],
          [-faceX, -faceY, 1],
        ]) {
          const gap = oneTile ? T : followGap(ox, oy);
          if (isFreeSpot(ox, oy, gap)) {
            startX = player.x + ox * gap;
            startY = player.y + oy * gap;
            follow.away = false;
            follow.dir = (Math.round(Math.atan2(-ox, -oy) / (Math.PI / 4)) + 8) % 8;
            break;
          }
        }
      follow.trail = [{ x: startX, y: startY }];
      follow.x = startX;
      follow.y = startY;
      follow.moving = false;
      return;
    }
    const lastPoint = follow.trail[follow.trail.length - 1];
    if (Math.hypot(player.x - lastPoint.x, player.y - lastPoint.y) > 0.5) follow.trail.push({ x: player.x, y: player.y });
    // walk back along the trail FOLLOW_GAP px from the player
    let remaining = followGap(follow.x - player.x, follow.y - player.y),
      px = player.x,
      py = player.y,
      tx = follow.x,
      ty = follow.y;
    for (let i = follow.trail.length - 1; i >= 0; i--) {
      const point = follow.trail[i],
        dist = Math.hypot(px - point.x, py - point.y);
      if (dist >= remaining) {
        const fraction = remaining / dist;
        tx = px + (point.x - px) * fraction;
        ty = py + (point.y - py) * fraction;
        follow.trail.splice(0, Math.max(0, i - 1));
        break;
      }
      remaining -= dist;
      px = point.x;
      py = point.y;
    }
    const dx = tx - follow.x,
      dy = ty - follow.y,
      moved = Math.hypot(dx, dy);
    follow.moving = moved > 0.05;
    if (follow.moving) {
      follow.away = false;
      follow.dir = (Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8;
      follow.x = tx;
      follow.y = ty;
    }
    // PMD rows: down, down-right, right, up-right, up, up-left, left, down-left; atan2(dx, dy): 0 = down, +90deg = right
    follow.t++;
  }
  const monSheets = {};
  // where a sheet's feet are: per row (direction), the lowest opaque pixel over its frames, measured once. Frames pad their feet
  // differently from species to species; a fixed 75% of the frame left some (Mudkip) floating above their shadow
  const feetOf = (animSheet) => {
    if (animSheet.feet) return animSheet.feet;
    try {
      const scratch = document.createElement('canvas');
      scratch.width = animSheet.img.width;
      scratch.height = animSheet.img.height;
      const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
      scratchCtx.drawImage(animSheet.img, 0, 0);
      const pixels = scratchCtx.getImageData(0, 0, scratch.width, scratch.height).data,
        rows = Math.max(1, Math.round(animSheet.img.height / animSheet.h)),
        feet = [];
      for (let row = 0; row < rows; row++) {
        let lowest = -1;
        for (let y = animSheet.h - 1; y >= 0 && lowest < 0; y--)
          for (let x = 0; x < scratch.width; x++)
            if (pixels[((row * animSheet.h + y) * scratch.width + x) * 4 + 3] > 40) {
              lowest = y;
              break;
            }
        feet.push(lowest < 0 ? animSheet.h * 0.75 : lowest + 1);
      }
      return (animSheet.feet = feet);
    } catch {
      return (animSheet.feet = []);
    }
  };
  const feetY = (animSheet, row) => feetOf(animSheet)[row] ?? animSheet.h * 0.75;
  // (the highest drawn pixel of each row of a sheet: how tall the Pokémon stands, for whoever rides it)
  const headOf = (animSheet) => {
    if (animSheet.heads) return animSheet.heads;
    try {
      const scratch = document.createElement('canvas');
      scratch.width = animSheet.img.width;
      scratch.height = animSheet.img.height;
      const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
      scratchCtx.drawImage(animSheet.img, 0, 0);
      const pixels = scratchCtx.getImageData(0, 0, scratch.width, scratch.height).data,
        rows = Math.max(1, Math.round(animSheet.img.height / animSheet.h)),
        heads = [];
      for (let row = 0; row < rows; row++) {
        let highest = -1;
        for (let y = 0; y < animSheet.h && highest < 0; y++)
          for (let x = 0; x < animSheet.w; x++)
            if (pixels[((row * animSheet.h + y) * scratch.width + x) * 4 + 3] > 40) {
              highest = y;
              break;
            }
        heads.push(highest < 0 ? animSheet.h * 0.3 : highest);
      }
      return (animSheet.heads = heads);
    } catch {
      return (animSheet.heads = []);
    }
  };
  // (the blind judges, 2026-12-06: the Pikachu walking behind the player "lying sideways in mid-air". Some Idle sheets are a little
  //  show after their first frame, a hop or a roll: measured once, such a sheet keeps its first frame while standing on the map)
  const calmOf = (animSheet) => {
    if (animSheet.calm != null) return animSheet.calm;
    try {
      const scratch = document.createElement('canvas');
      scratch.width = animSheet.img.width;
      scratch.height = animSheet.img.height;
      const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
      scratchCtx.drawImage(animSheet.img, 0, 0);
      const pixels = scratchCtx.getImageData(0, 0, scratch.width, scratch.height).data,
        rows = Math.max(1, Math.round(animSheet.img.height / animSheet.h)),
        frameCount = Math.max(1, Math.round(animSheet.img.width / animSheet.w));
      let isCalm = true;
      for (let row = 0; row < rows && isCalm; row++) {
        let firstSpan = null;
        for (let frameIndex = 0; frameIndex < frameCount && isCalm; frameIndex++) {
          let top = -1,
            low = -1;
          for (let y = 0; y < animSheet.h; y++)
            for (let x = 0; x < animSheet.w; x++)
              if (pixels[((row * animSheet.h + y) * scratch.width + frameIndex * animSheet.w + x) * 4 + 3] > 40) {
                if (top < 0) top = y;
                low = y;
                break;
              }
          if (top < 0) continue;
          if (!firstSpan) firstSpan = [top, low];
          else if (
            Math.abs(low - firstSpan[1]) > 3 ||
            Math.abs(low - top - (firstSpan[1] - firstSpan[0])) > Math.max(3, (firstSpan[1] - firstSpan[0]) * 0.25)
          )
            isCalm = false;
        }
      }
      return (animSheet.calm = isCalm);
    } catch {
      return (animSheet.calm = true);
    }
  };
  function drawMonAt(context, key, x, y, dir, time, anim = 'Idle') {
    // a Pokémon on the map (a legendary waiting, a wild one walking): its sheet, facing dir (PMD rows)
    const dex = ownDex(roster?.[key]?.dex);
    if (!dex || !anims?.[dex]) return;
    const sheetKey = key + ':' + anim;
    if (!(sheetKey in monSheets)) {
      monSheets[sheetKey] = null;
      const animInfo = anims[dex].anims[anim] || anims[dex].anims.Idle || anims[dex].anims.Walk;
      loadImg(`assets/sprites/${dex}/${animInfo.file}`).then((img) => {
        monSheets[sheetKey] = { img, ...animInfo };
      });
    }
    const animSheet = monSheets[sheetKey];
    if (!animSheet?.img) return;
    const total = animSheet.durations.reduce((sum, duration) => sum + duration, 0);
    let left = (time * 0.6) % total,
      frameIndex = 0;
    while (left >= animSheet.durations[frameIndex]) {
      left -= animSheet.durations[frameIndex];
      frameIndex++;
    }
    if (anim === 'Idle' && !calmOf(animSheet)) frameIndex = 0;
    context.fillStyle = 'rgba(24,40,32,0.3)';
    context.beginPath();
    context.ellipse(x, y, animSheet.w * 0.25, 3, 0, 0, Math.PI * 2);
    context.fill();
    context.drawImage(
      animSheet.img,
      frameIndex * animSheet.w,
      dir * animSheet.h,
      animSheet.w,
      animSheet.h,
      Math.round(x - animSheet.w / 2),
      Math.round(y + 1 - feetY(animSheet, dir)),
      animSheet.w,
      animSheet.h,
    );
  }
  let hidA = 0,
    hidCv = null; // (the player behind something tall: drawTick's pale shape)
  function drawFollower(context) {
    const animSheet = follow.moving ? follow.walk : follow.idle || follow.walk;
    if (!animSheet?.img) return;
    const total = animSheet.durations.reduce((sum, duration) => sum + duration, 0);
    let left = (follow.t * (follow.moving ? 1 : 0.6)) % total,
      frameIndex = 0;
    while (left >= animSheet.durations[frameIndex]) {
      left -= animSheet.durations[frameIndex];
      frameIndex++;
    }
    const row = [0, 1, 2, 3, 4, 5, 6, 7][follow.dir];
    if (!follow.moving && animSheet === follow.idle && !calmOf(animSheet)) frameIndex = 0;
    context.fillStyle = 'rgba(24,60,32,0.26)';
    context.beginPath();
    context.ellipse(follow.x, follow.y, Math.max(5, animSheet.w * 0.18), 2.4, 0, 0, Math.PI * 2);
    context.fill();
    context.drawImage(
      animSheet.img,
      frameIndex * animSheet.w,
      row * animSheet.h,
      animSheet.w,
      animSheet.h,
      Math.round(follow.x - animSheet.w / 2),
      Math.round(follow.y + 1 - feetY(animSheet, row)),
      animSheet.w,
      animSheet.h,
    );
  }

  // ---------------------------------------------------------------- pictures and data
  // an image by URL: resolves with it, or with null when it fails to load
  const loadImg = (src) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  // stripOf(key): starts loading a trainer's strip (assets/trainers/<key>.png) into strips, once; returns that load's promise
  const stripLoads = {},
    stripOf = (key) => {
      if (!(key in strips)) {
        strips[key] = null;
        stripLoads[key] = loadImg(`assets/trainers/${key}.png`)
          .then((img) => {
            strips[key] = img;
          })
          .catch(() => {});
      }
      return stripLoads[key];
    };
  const peopleReady = () =>
    Promise.race([
      Promise.all(people.map((person) => !person.legend && stripLoads[person.sprite]).filter(Boolean)),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]); // (a scene starts once its people can be seen)
  // the ranked roster plus the adventure's own species (first and middle stages: web/adventure/species.json)
  const rosterP = Promise.all([
    fetch('/roster.json').then((response) => response.json()),
    fetch('/adventure/species.json')
      .then((response) => response.json())
      .catch(() => ({})),
  ])
    .then(([ranked, advSpecies]) => {
      const advList = Array.isArray(advSpecies) ? advSpecies : Object.values(advSpecies);
      // (built as the server builds its own: the early moves, then the legal-move fixes. Without them the menus offered moves the
      //  server refuses: a TM said "Wimpod learned X-Scissor!" and it kept Mud Shot, Discord 2026-12-16)
      roster = advPoolFix({
        ...addEarlyMoves(Object.fromEntries(advList.map((species) => [species.key, species]))),
        ...Object.fromEntries(ranked.map((species) => [species.key, species])),
      });
    })
    .catch(() => {});
  const worldP = Promise.all([import('/adventure/world.js'), import('/adventure/side.js')])
    .then(([worldModule, sideModule]) => {
      world = {
        ...worldModule,
        ITEMS: { ...worldModule.ITEMS, ...sideModule.ITEMS, ...HOOKS.ITEMS },
        NPCS: { ...worldModule.NPCS, ...sideModule.NPCS, ...HOOKS.NPCS },
        SIDE: sideModule,
      };
    })
    .catch(() => {});
  const menuP = import('/adventure/menu.js').then((menuModule) => menuModule).catch(() => null);
  const icons = {};
  // (shiny: the shiny's own colours, where the game has them, as its battles draw it. A shiny Gyarados was blue in the party and red
  //  in battle, 2 reports 2026-12-16..18: the menus always drew the normal look, and Gyarados's normal look is the "shiny" sheet)
  //  (a ranked fighter drawn as its shiny, web/shiny.json "reversed" (Magearna): its normal colours are the "shiny" sheet, as server/adventure.mjs looks())
  const shinyRev = fetch('/shiny.json')
    .then((r) => r.json())
    .then(
      (j) =>
        new Set(
          Object.entries(j.dex || {})
            .filter(([, e]) => e.reversed)
            .map(([d]) => d),
        ),
    )
    .catch(() => new Set());
  const iconOf = (key, shiny = false) => {
    const species = roster?.[key];
    if (!species?.icon) return Promise.resolve(null);
    const alt = `baked2/shiny/${species.dex}/${species.icon.file.split('/').pop().replace('-Anim.png', '.png')}`;
    return (icons[key + (shiny ? '*' : '')] ||= shinyRev.then((rev) =>
      rev.has(species.dex) !== !!shiny ? loadImg(alt).then((img) => img || loadImg(species.icon.file)) : loadImg(species.icon.file),
    ));
  }; // (a ranked fighter drawn as its shiny, dex '<n>s' as Gyarados: its normal colours are the "shiny" sheet, as app.js img(); server/adventure.mjs looks())
  const nameOf = (key) => roster?.[key]?.name || key;
  const monName = (mon) => mon?.nick || nameOf(mon?.key);
  const typeCap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : ''),
    typeList = (ts) => (ts || []).map(typeCap).join(' / '); // (roster types are lowercase: "Grass / Poison")
  // a move's shown name: its id after the first ':' (the whole id when there is none)
  const moveName = (id) =>
    String(id || '')
      .split(':')
      .slice(1)
      .join(':') || id;
  // whether the roster knows this species
  const inRoster = (key) => !!roster?.[key];

  // ---------------------------------------------------------------- maps and the people on them
  // a world position (px) to its tile
  const tileOf = (coord) => Math.floor(coord / T);
  // the music of a place (web/adventure/audio): a map's own (map.music), else by its kind and biome
  const TOWN_MUSIC = {
    corriden: 'town_corriden',
    fenmoor: 'town_fenmoor',
    saltreach: 'town_saltreach',
    pearlcove: 'town_pearlcove',
    thornwick: 'town_thornwick',
    emberfall: 'town_emberfall',
    ironvale: 'town_ironvale',
    mistral: 'town_mistral',
  }; // towns with a theme of their own (tools/buildadvmusic.mjs); the rest share 'town'
  const TYPE_HOMES = new Set(['sparkfield', 'duskhollow', 'sourmire', 'wyrmscale', 'breakstone', 'mirrormere', 'glimmerglade']);
  function themeOf(place) {
    if (place.music) return place.music;
    if (TOWN_MUSIC[place.id]) return TOWN_MUSIC[place.id];
    if (place.id === 'route4') return save?.beaten?.calm_dree_1 ? 'marsh' : 'calm'; // (the silent marsh: Team Harness's theme until Sable is beaten, then the marsh sings)
    if (/_gym($|_)/.test(place.id)) return 'gym'; // (every floor of a gym: corriden_gym_2f, fenmoor_gym_canopy)
    if (/^league_|^crownspire|^victoryroad/.test(place.id)) return place.id === 'victoryroad' ? 'cave' : 'league';
    if (/_(center|mart)$/.test(place.id)) return 'center';
    const biome = place.biome || '';
    if (biome === 'cave') return 'cave';
    if (biome === 'sky') return 'sky';
    if (biome === 'underwater') return 'water';
    if (biome === 'snow') return 'snow';
    if (biome === 'volcano') return 'volcano';
    if (biome === 'desert') return /^route/.test(place.id) || place.id === 'duneruins' ? 'desert' : 'town';
    if (/^route/.test(place.id)) return biome === 'woods' ? 'woods' : biome === 'beach' || biome === 'rain' ? 'water' : 'route';
    if (biome === 'woods' && place.id === 'mossgrove') return 'woods';
    if (TYPE_HOMES.has(place.id)) return biome === 'woods' ? 'woods' : biome === 'rain' ? 'water' : 'route'; // (the wild type homes sound like the wild, not a town)
    return 'town';
  }
  let sceneMusic = null;
  // wild Pokémon you can see (side.js VISIBLE_WILD): a few from the area's grass list wander; walk into one to battle that one
  // the story's silent places (REGION step 6): no wild Pokémon until the trainer named is beaten
  const silent = () => {
    const rule = world.SILENT?.[map?.area];
    return !!rule && (rule.flag ? !save?.flags?.[rule.flag] : !save?.beaten?.[rule.until]);
  };
  // the Lure Pylon (REGION step 8): humming until its grunts are beaten, then its big red switch; off, the desert comes back
  function pylonSign(sign) {
    if (save.flags.pylonOff)
      return say(['The pylon is silent. Its big red switch is down.', 'Somewhere out in the dunes, a Pokémon calls.']);
    if (!save.beaten?.calm_grunt_d2) return say(sign.text);
    busy = { kind: 'wait' };
    yesNo('A big red switch on the pylon. Flip it?').then(async (agreed) => {
      busy = null;
      if (!agreed) return;
      setFlag('pylonOff');
      flash(10);
      cue?.('thunder');
      await sayP([
        'Click. The hum winds down... and stops.',
        "One by one, Pokémon cries rise from the dunes. The desert's Pokémon are heading home to the oasis.",
      ]);
      spawnWild();
    });
  }
  /**
   * Puts the visible wild Pokémon of this map (side.js VISIBLE_WILD: how many) on free tiles at least 7 tiles from the player,
   * each species picked by the area's grass weights; 300 tries at most. None in a silent place or before the first partner.
   */
  function spawnWild() {
    if (silent()) return;
    const count = world.SIDE?.VISIBLE_WILD?.[map.id],
      area = world.AREAS?.[map.area];
    if (!count || !area?.grass?.length || !save?.starter) return;
    const list = area.grass
        .map((entry) => ({ ...entry, k: roster?.[entry.key] ? entry.key : roster?.[entry.alt] ? entry.alt : null }))
        .filter((entry) => entry.k),
      totalWeight = list.reduce((sum, entry) => sum + (entry.w || 1), 0);
    for (let i = 0, tries = 0; i < count && tries < 300; tries++) {
      const x = 2 + Math.floor(Math.random() * (map.w - 4)),
        y = 2 + Math.floor(Math.random() * (map.h - 4));
      if (
        map.solid(x, y) ||
        'wqhl%'.includes(map.at(x, y)) ||
        map.warpAt(x, y) ||
        personAt(x, y) ||
        Math.abs(x - tileOf(player.x)) + Math.abs(y - tileOf(player.y)) < 7
      )
        continue;
      let roll = Math.random() * totalWeight,
        pick = list[0];
      for (const entry of list) {
        if ((roll -= entry.w || 1) < 0) {
          pick = entry;
          break;
        }
      }
      people.push({
        id: 'wild' + i,
        wildMon: pick.k,
        D: { walk: 'wander' },
        walk: 'wander',
        px: x * T + T / 2,
        py: y * T + T - 3,
        face: 'down',
        home: [x, y],
        t: Math.floor(Math.random() * 150),
      });
      i++;
    }
  }
  // ---------------------------------------------------------------- the DexNav (web/adventure/dexnav.js; Sondre 2026-12-19)
  // A search (menu.js dexnavScreen) hides the species a few tiles off on ground of its kind: rustling grass, a ripple on the water,
  // dust in a cave. Walk to it: within DEXNAV.sneak tiles walking slows to a creep, and running or riding within DEXNAV.scare scares
  // it off (the chain breaks); left too long it moves away. Reached: the battle, with the server's chain bonuses (server/adventure.mjs).
  let dnHide = null;
  const DN_TILE = {
    grass: (ch) => ENC_TILE[ch] === 'grass',
    cave: (ch) => ENC_TILE[ch] === 'cave',
    sky: (ch) => ENC_TILE[ch] === 'sky',
    dive: (ch) => ENC_TILE[ch] === 'dive',
    surf: (ch) => WATER.has(ch),
  };
  const DN_GROUND = { grass: 'tall grass', cave: 'open cave floor', surf: 'open water', sky: 'cloud', dive: 'seabed' };
  function dnTiles(kind) {
    const c = (map._dn ||= {});
    if (c[kind]) return c[kind];
    const f = DN_TILE[kind],
      out = [];
    if (f) for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (f(map.at(x, y))) out.push([x, y]);
    return (c[kind] = out);
  }
  function dnKindsHere() {
    const k = new Set();
    if (!map?.area || game) return k;
    if (player.surf) return k.add('surf');
    for (const kind of ['grass', 'cave', 'sky', 'dive']) if (dnTiles(kind).length) k.add(kind);
    return k;
  }
  const dnDist = () => (dnHide ? Math.hypot(player.x - (dnHide.tx * T + T / 2), player.y - (dnHide.ty * T + T - 3)) / T : Infinity);
  function dnHud() {
    const e = $('advDn');
    if (!e) return;
    const C = save?.dexnav;
    if (dnHide) {
      e.className = 'hl-dn hunt';
      e.innerHTML = '';
      e.append('DexNav: ', Object.assign(document.createElement('b'), { textContent: nameOf(dnHide.key) }), ' is nearby. Sneak up slowly!');
      e.hidden = false;
    } else if (C?.chain > 0 && C.key && map?.area === C.area) {
      e.className = 'hl-dn';
      e.innerHTML = '';
      e.append('⛓ Chain ', Object.assign(document.createElement('b'), { textContent: String(C.chain) }), ` · ${nameOf(C.key)}`);
      e.hidden = false;
    } else e.hidden = true;
  }
  async function dnStart(key, kind) {
    if (busy || text || !map?.area || !(save?.bag?.dexnav > 0)) return;
    if (!healthy().length) return say(['Your Pokémon are too tired to battle. Heal them first!']);
    if (silent()) return say(['The DexNav found nothing. It is far too quiet here...']);
    const me = [tileOf(player.x), tileOf(player.y)],
      [lo, hi] = DEXNAV.near;
    const spots = dnTiles(kind).filter(([x, y]) => {
      const d = Math.hypot(x - me[0], y - me[1]);
      return d >= lo && d <= hi && !map.solid(x, y) && !map.warpAt(x, y) && !personAt(x, y);
    });
    if (!spots.length)
      return say([`The DexNav couldn't find ${nameOf(key)} close by.`, `Search from somewhere with more ${DN_GROUND[kind]} around you.`]);
    busy = { kind: 'wait' };
    sendMsg({ t: 'advDexNav', op: 'search', key, kind, area: map.area });
    await waitSave();
    if (busy?.kind === 'wait') busy = null;
    if (save.dexnav?.search?.key !== key) {
      toast('The DexNav lost the signal. Try again.');
      return;
    }
    const [tx, ty] = spots[Math.floor(Math.random() * spots.length)];
    dnHide = { key, kind, tx, ty, f: 0, mapId: map.id, area: map.area };
    try {
      playSfx('e18_chime', 0.3);
    } catch {}
    toast(`${nameOf(key)} is hiding nearby! Sneak up on it slowly.`, 3500);
    dnHud();
  }
  function dnFlee(line) {
    const had = save?.dexnav?.chain > 0;
    dnHide = null;
    sendMsg({ t: 'advDexNav', op: 'flee' });
    dnHud();
    say([line, ...(had ? ['The chain was broken.'] : [])]);
  }
  function dnStep() {
    // (each frame the player is free to walk)
    if (!dnHide) return;
    if (dnHide.mapId !== map.id) {
      dnHide = null;
      dnHud();
      return;
    }
    const d = dnDist();
    if (++dnHide.f > (DEXNAV.lastMs / 1000) * 60) return dnFlee(`${nameOf(dnHide.key)} moved away...`);
    if (player.moving && d <= DEXNAV.scare && (player.wantSp || 0) > 1.05)
      return dnFlee(`${nameOf(dnHide.key)} heard you coming and fled!`);
    if (d < 0.8) {
      const k = dnHide;
      dnHide = null;
      dnHud();
      grassSteps = 0;
      grassDist = 0;
      persist();
      busy = { kind: 'flash', t: 0, area: map.area, enc: k.kind, want: k.key, dexnav: true, asked: false };
    }
  }
  // (drawn with the map's things, ow.js dynItems: rustling grass, a ripple, a puff of dust or cloud, bubbles)
  function drawDn(c) {
    const H = dnHide,
      x = H.tx * T + T / 2,
      y = H.ty * T + T - 2,
      f = frame,
      k = H.kind,
      near = dnDist() <= DEXNAV.sneak,
      j = (f >> 2) % 2 ? 1 : -1;
    if (k === 'grass') {
      // (a clump that shakes in bursts, as the games' rustling grass, and throws leaves up: closer, faster)
      const per = near ? 30 : 48,
        ph = f % per,
        burst = ph < 18,
        amp = burst ? (near ? 3 : 2.2) : 0.6;
      c.fillStyle = 'rgba(16,40,18,.45)';
      c.beginPath();
      c.ellipse(x, y, 11, 3.5, 0, 0, Math.PI * 2);
      c.fill();
      for (let i = -2; i <= 2; i++) {
        const sw = Math.round(Math.sin(f * 0.9 + i * 1.7) * amp),
          bx = x + i * 4,
          ht = 17 - Math.abs(i) * 2,
          lean = i * 1.5;
        c.fillStyle = '#163d1a';
        c.beginPath();
        c.moveTo(bx - 3, y);
        c.lineTo(bx + 3, y);
        c.lineTo(bx + lean + sw + 1, y - ht - 1);
        c.lineTo(bx + lean + sw - 1, y - ht - 1);
        c.closePath();
        c.fill();
        c.fillStyle = i % 2 ? '#74d457' : '#9ae66c';
        c.beginPath();
        c.moveTo(bx - 2, y - 1);
        c.lineTo(bx + 2, y - 1);
        c.lineTo(bx + lean + sw, y - ht);
        c.closePath();
        c.fill();
        c.fillStyle = '#c6f29a';
        c.fillRect(Math.round(bx + lean + sw), y - ht, 1, 2);
      }
      if (burst)
        for (let i = 0; i < 4; i++) {
          const t = ph / 18,
            lx = x + (i - 1.5) * 6 + Math.sin(ph * 0.5 + i) * 2,
            ly = y - 14 - t * 12 - (i % 2) * 3;
          c.fillStyle = `rgba(150,230,100,${1 - t})`;
          c.fillRect(Math.round(lx), Math.round(ly), 3, 2);
          c.fillStyle = `rgba(40,110,40,${1 - t})`;
          c.fillRect(Math.round(lx) + 1, Math.round(ly) + 1, 1, 1);
        }
      return;
    }
    if (k === 'surf' || k === 'dive') {
      for (let r = 0; r < 3; r++) {
        const t = ((f + r * 20) % 60) / 60,
          rad = 2 + t * 9;
        c.strokeStyle = `rgba(230,246,255,${(1 - t) * 0.9})`;
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(x, y - 3, rad, rad * 0.45, 0, 0, Math.PI * 2);
        c.stroke();
      }
      if (k === 'dive') {
        c.fillStyle = 'rgba(220,240,255,.85)';
        c.fillRect(x - 1 + j, y - 8 - ((f >> 1) % 10), 2, 2);
      }
      return;
    }
    const col = k === 'sky' ? '255,255,255' : '176,160,128'; // (a cave's dust, a cloud's puff)
    for (let i = 0; i < 4; i++) {
      const t = ((f + i * 15) % 60) / 60,
        ox = Math.sin(i * 2.1 + f / 9) * 6,
        r = 2 + t * 4;
      c.fillStyle = `rgba(${col},${(1 - t) * 0.8})`;
      c.beginPath();
      c.arc(x + ox, y - 3 - t * 8, r, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the Pokédex's area map: the places a species lives that the player has been to (townmap.js dex)
  const dnVisited = () => {
    const v = new Set(Object.keys(save?.visited || {}));
    if (map) v.add(map.id);
    return v;
  };
  const dnVisitedAreas = () => {
    const out = new Set();
    for (const id of dnVisited()) if (MAPS[id]?.area) out.add(MAPS[id].area);
    return out;
  };
  async function dnAreaMap(key) {
    const { areasOf } = await import('/adventure/dexnav.js'),
      been = dnVisited(),
      areas = new Set(areasOf(key, world.AREAS, { champion: !!save?.beaten?.champion_calder }).map((x) => x.area));
    const ids = new Set(
      Object.values(MAPS)
        .filter((m) => m.area && areas.has(m.area) && been.has(m.id))
        .map((m) => m.id),
    );
    const { buildRegion } = await import('/adventure/regionmap.js'),
      G = (dnAreaMap.G ||= buildRegion(MAPS)),
      nodes = new Set();
    for (const n of G.nodes) if (ids.has(n.id) || [...ids].some((id) => n.door && id !== n.door && id.startsWith(n.id))) nodes.add(n.id); // (a cave's floors: marked at its door)
    const { openTownMap } = await import('/adventure/townmap.js'),
      was = busy;
    busy = { kind: 'wait' };
    try {
      await openTownMap({
        mode: 'look',
        mapId: map.id,
        tile: [tileOf(player.x), tileOf(player.y)],
        outside: lastOutside,
        MAPS,
        gyms: world.GYMS || {},
        dex: { name: nameOf(key), nodes },
        visited: (id) => id === 'brackwater' || been.has(id) || !!save.flags['visit:' + id],
        flyable: () => false,
        closed: (id) => capped(id),
      });
    } finally {
      busy = was?.kind === 'wait' ? null : was;
    }
    (await ensureMenu())?.open?.('dex');
  }
  /** Walking into a visible wild Pokémon (near, or one within 18 px) starts its battle; true when one was there. */
  function touchWild(near = null) {
    if (soar && !near) return false; // (flying freely: the wild Pokémon below don't reach you)
    const wild = near || people.find((person) => person.wildMon && Math.hypot(person.px - player.x, person.py - player.y) < 18);
    if (!wild) return false;
    if (!healthy().length) {
      if (!save.party?.length) noPokemon();
      else if (player.told !== 'wildtired') {
        player.told = 'wildtired';
        say(['Your Pokémon are too tired to battle. Heal them first!']);
      }
      return true;
    } // (no battle with nobody to send out: it went black and dropped you back)
    people = people.filter((person) => person !== wild);
    grassSteps = 0;
    grassDist = 0;
    persist();
    busy = { kind: 'flash', t: 0, area: map.area, enc: 'grass', want: wild.wildMon, asked: false };
    return true;
  }
  // fishing: face water with a rod in the bag
  async function fish() {
    const rod = (world.SIDE?.RODS || []).find((rodId) => save.bag?.[rodId] > 0);
    if (!healthy().length)
      return say(
        save.party?.length
          ? ['Your Pokémon are too tired to battle. Heal them before you fish!']
          : [
              'You have no Pokémon to battle with yet!',
              "Whatever bites would get away. Professor Alden's lab is in the south of Brackwater.",
            ],
      ); // (a bite with no Pokémon went black and dropped you back)
    busy = { kind: 'wait' };
    await sayP([`{player} used the ${world.ITEMS?.[rod]?.name || 'rod'}!`]);
    player.rod = { t0: frame, bite: false };
    try {
      playSfx('e18_chime', 0.3);
    } catch {}
    try {
      await wait(20);
      await emote(player, '...', 50 + Math.floor(Math.random() * 70));
      if (silent()) {
        await sayP(['Not even a nibble. The water is completely still.']);
        busy = null;
        return;
      } // (the silent marsh)
      // a bite: 75% with the Old Rod, 85% with the Good Rod, 92% with any other
      if (Math.random() < (rod === 'oldrod' ? 0.75 : rod === 'goodrod' ? 0.85 : 0.92)) {
        player.rod.bite = true;
        await emote(player, '!', 30);
        await sayP(['Oh! A bite!']);
        player.rod = null;
        grassSteps = 0;
        persist();
        busy = { kind: 'flash', t: 0, area: map.area, enc: 'fish', asked: false };
      } else {
        await sayP(['Not even a nibble...']);
        busy = null;
      }
    } finally {
      player.rod = null;
    }
  }
  // a berry tree (side.js BERRY_TREES): ripe once a day
  // a tree's daily flag, as the server keeps it: by the tree's place in side.js BERRY_TREES (before a spaced-out map moved it,
  // docs/adventure/SPACING.md). The sign is where the map put it now, so the two differed on spaced maps and a picked tree
  // still showed its berries (Sondre 2026-11-29)
  const berryFlag = (sign) => {
    const tree = (world.SIDE?.BERRY_TREES || []).find((candidate) => {
      if (candidate.map !== map.id) return false;
      const [x, y] = map.pt ? map.pt(candidate.x, candidate.y) : [candidate.x, candidate.y];
      return x === sign.x && y === sign.y;
    });
    return `berry:${map.id}:${tree ? tree.x : sign.x}:${tree ? tree.y : sign.y}`;
  };
  async function berryTree(sign) {
    const flag = berryFlag(sign),
      ripe = save.flags?.[flag] !== world.SIDE.berryDay(),
      name = world.ITEMS?.[sign.berry]?.name || 'berries';
    if (!ripe)
      return say([`It's ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name} tree.`, 'There are no ripe berries yet. Come back tomorrow!']);
    busy = { kind: 'wait' };
    await sayP([`It's ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name} tree. Its berries are ripe!`]);
    if (await yesNo('Pick the berries?')) {
      // (advBerry: the server picks the tree; the save it sends back has the tree's flag set to today when it did)
      sendMsg({ t: 'advBerry', map: map.id, x: sign.x, y: sign.y });
      await waitSave();
      if (save.flags?.[flag] === world.SIDE.berryDay()) {
        areaJingle('item');
        await sayP([`{player} picked some ${/berries$/i.test(name) ? name : /y$/.test(name) ? name.slice(0, -1) + 'ies' : name + 's'}!`]);
      }
    }
    busy = null;
  }
  // the Day-Care: leave one Pokémon, take it back
  async function daycare(person, who) {
    const boarded = save.daycare,
      fees = world.SIDE.DAYCARE;
    if (!boarded) {
      await sayP(person.D.lines, who);
      if (save.party.length < 2) return sayP(["You only have one Pokémon with you. You'd have none left to travel with!"], who);
      if (!(await yesNo('Should I raise one of your Pokémon?'))) return sayP(['Come back any time.'], who);
      const pick = await choose(
        [
          ...save.party.map((partyMon) => ({ label: `${monName(partyMon)} Lv. ${partyMon.level}`, icon: partyMon.key })),
          { label: 'Cancel' },
        ],
        'Which one?',
      );
      if (pick == null || pick >= save.party.length) return sayP(['Come back any time.'], who);
      const mon = save.party[pick];
      // (advDaycare: 'leave' hands the Pokémon over, 'take' takes it back for the fee; the save that comes back tells)
      sendMsg({ t: 'advDaycare', op: 'leave', id: mon.id });
      await waitSave();
      if (save.daycare)
        await sayP(
          [`Fine, I'll raise your ${monName(mon)} for a while.`, 'Come back for it later. Each step you take helps it grow!'],
          who,
        );
      return;
    }
    const steps = Math.max(0, (save.steps || 0) - boarded.steps);
    await sayP(
      [
        `Ah, it's you! Your ${monName(boarded.mon)} is doing well.`,
        steps > 0 ? `You've walked ${steps} step${steps === 1 ? '' : 's'} since you left it.` : 'You only just left it with me!',
      ],
      who,
    );
    // (a full party or too little money, told before the question: after a yes nothing seemed to happen. The fee is the server's sum:
    //  advDaycare in adventure-offline.js)
    if (save.party.length >= PARTY_MAX)
      return sayP(
        [
          `But you already have six Pokémon with you, so there is no room for ${monName(boarded.mon)}.`,
          "Put one in a box at a Pokémon Center's PC, then come back. I'll keep raising yours until then!",
        ],
        who,
      );
    const levelCap = save.levelCap || 100,
      xp = Math.min((boarded.mon.xp ?? xpForLevel(boarded.mon.level)) + steps * fees.xpPerStep, xpForLevel(levelCap)),
      level = Math.max(boarded.mon.level, Math.min(levelCap, levelOf(xp))),
      fee = fees.base + fees.perLevel * (level - boarded.mon.level);
    if (save.money < fee)
      return sayP(
        [
          `Taking it back costs ₽${fee}, and you only have ₽${save.money}.`,
          "Come back when you have enough. I'll take good care of it until then!",
        ],
        who,
      );
    if (!(await yesNo(`Take back your ${monName(boarded.mon)}? It costs ₽${fee}.`))) return sayP(["It's in good hands."], who);
    sendMsg({ t: 'advDaycare', op: 'take' });
    await waitSave();
    const back = save.party.find((mon) => mon.id === boarded.mon.id);
    if (back) {
      areaJingle('item');
      await sayP(
        [
          `{player} got ${monName(back)} back!`,
          back.level > boarded.mon.level ? `${monName(back)} grew to Lv. ${back.level}!` : 'It looks well rested.',
        ],
        who,
      );
    }
  }

  const playTheme = () => {
    if (!root.hidden && map) areaMusic(sceneMusic || themeOf(map));
  };
  const foughtHere = new Set(); // trainers rematched on this visit to the map
  const ropeMap = (m) => m?.biome === 'cave' || !!m?.rope; // (an Escape Rope works in a cave, and in a map marked rope: Mt. Cinderhorn is a volcano, so it said "You can only use that in a cave" there, forum 2026-12-20)
  let caveExit = null,
    lastOutside = null,
    silentTold = false; // (lastOutside: the last outdoor spot, for the Town Map when you are indoors)   // where an Escape Rope takes you: the spot you stood on before walking into the cave
  /**
   * Goes onto map id at tile (tx, ty), facing face: paints the map once, notes the way back for an Escape Rope and the Town Map,
   * sets the gym puzzles as each map starts them, puts up its people and wild Pokémon, shows its name, plays its music and runs
   * its onEnter scene. A solid tile there moves the player to the nearest open one.
   */
  function enter(id, tx, ty, face) {
    const wasVista = !!vista;
    vista = null; // (from the title's backdrop: no map was "left")
    try {
      autoWalk = null;
    } catch {} // (a click's walk ends at the door: its path was the old map's tiles, and went on walking on the new one, "my character walks on its own after leaving the lab", 2026-12-17)
    const from = wasVista ? null : map,
      fromAt = player && !wasVista ? [tileOf(player.x), tileOf(player.y), player.face] : null;
    map = MAPS[id] || MAPS.home || MAPS.brackwater;
    art = map.art ||= paintMap(map);
    ZOOM = zoomFor(map);
    if (from?.id !== map.id) foughtHere.clear(); // (rematches: a trainer is ready again once you have left their area and come back)
    if (from && !from.indoor && fromAt) lastOutside = { id: from.id, tile: fromAt.slice(0, 2) };
    if (ropeMap(map) && from && !ropeMap(from) && fromAt)
      caveExit = {
        map: from.id,
        x: fromAt[0],
        y: fromAt[1],
        face: { up: 'down', down: 'up', left: 'right', right: 'left' }[fromAt[2]] || 'down',
      };
    else if (!ropeMap(map)) caveExit = null;
    if (map.solid(tx, ty) && !WATER.has(map.at(tx, ty))) {
      // (never stuck inside something: the nearest open tile, e.g. an old save on a moved table)
      let best = null;
      for (let radius = 1; radius < 6 && !best; radius++)
        for (let dy = -radius; dy <= radius && !best; dy++)
          for (let dx = -radius; dx <= radius && !best; dx++) {
            const x = tx + dx,
              y = ty + dy;
            if (x >= 0 && y >= 0 && x < map.w && y < map.h && !map.solid(x, y)) best = [x, y];
          }
      if (best) [tx, ty] = best;
    }
    player = {
      x: tx * T + T / 2,
      y: ty * T + T - 3,
      face: face || 'down',
      dist: 0,
      moving: false,
      tile: [tx, ty],
      told: null,
      surf: WATER.has(map.at(tx, ty)),
    };
    fanOn = {};
    for (const [fanId, fan] of Object.entries(map.fans || {})) fanOn[fanId] = !!fan.on; // (Corriden Gym's fans start as the hall was left by its keeper, every visit)
    vineOn = {};
    for (const [vineId, vine] of Object.entries(map.vines || {})) vineOn[vineId] = !!vine.green;
    poolHigh = {};
    poolLift = {};
    for (const [poolId, pool] of Object.entries(map.pools || {})) {
      poolHigh[poolId] = !!pool.high;
      poolLift[poolId] = pool.high ? 1 : 0;
    } // (Saltreach Gym's water: as Maris left it, every visit)
    if ((map.stones || map.switches) && save && from && from.id !== map.id && from.id !== map.fallTo)
      for (const flag of Object.keys(save.flags))
        if (flag.startsWith(map.id + ':stone') || flag.startsWith(map.id + ':switch')) save.flags[flag] = false; // (Thornwick Gym: in from outside, the stones as Thorne left them; from the floor below or a reload, as you left them)
    bridgeLift = bridgeUp() ? 1 : 0;
    boulders = new Set((map.boulders || []).map((boulder) => `${boulder.x},${boulder.y}`));
    player.pushT = 0; // (Strength: as the map was made, every visit)   // (Fenmoor Gym's vines too: as Bram left them, every climb)
    // a puzzle gym opened from a save (a reload, a new session): its water, fans and vines are back as the leader left them, so the
    // spot you saved on can be cut off (Ghost2662 2026-12-07: Saltreach Gym after Maris, on a walkway with every way off it drowned).
    // No way from there to a door or stairs: back to the gym's entrance.
    if (!from && map.gymStart && (map.pools || map.fans || map.vines || map.stones) && !gymWayOut(tx, ty)) {
      [tx, ty] = map.gymStart;
      Object.assign(player, { x: tx * T + T / 2, y: ty * T + T - 3, tile: [tx, ty], face: 'up', surf: false });
    }
    people = (map.npcs || []).filter(personHere).map(makePerson);
    silentTold = false;
    nameT = 150;
    $('advName').textContent = fill(map.name);
    $('advName').hidden = false;
    followStep(true);
    if (save) showGoal();
    if (map.fly && save && !save.flags['visit:' + map.id]) {
      save.flags['visit:' + map.id] = true;
    }
    $('advFlyBtn').hidden = !canField('fly');
    spawnWild();
    if (dnHide && dnHide.mapId !== map.id) dnHide = null; // (the DexNav: its hidden Pokémon stays on its own map; leaving the area ends the chain)
    if (save?.dexnav?.area && map.area !== save.dexnav.area && (save.dexnav.chain > 0 || save.dexnav.search))
      sendMsg({ t: 'advDexNav', op: 'leave' });
    dnHud();
    sceneMusic = null;
    playTheme();
    // (and after it, a trainer who already sees you comes over: Sable ends the Weather Tower's scene four tiles from the door, in her
    //  sight, but sight() only looked on a step, so she stood and waited: "a trainer stops you but the battle never starts", 2026-12-17)
    if (save && !map.indoor && save.badges?.includes('emberfall') && !save.flags?.['gift:got_keystone'] && !(save.bag?.keystone > 0))
      // Dr. Sefa's Key Stone, after Gym 5 (an older save: its next outdoor map)
      setTimeout(() => {
        if (!vista && !busy && !text && !choice && !game) runScene('keystone').catch(() => {});
      }, 700);
    if (map.onEnter)
      setTimeout(() => {
        if (!vista)
          Promise.resolve(runScene(map.onEnter))
            .then(() => {
              if (!busy && !text && !choice && !game) sight();
            })
            .catch(() => {});
      }, 50); // (not under the title: the file's own place is entered again when it is chosen)
  }
  // can you walk from (x0, y0) to any warp on this map, as its puzzles stand now? (people ignored: they step aside or battle you)
  function gymWayOut(x0, y0) {
    const savedPos = { x: player.x, y: player.y },
      savedPeople = people;
    people = [];
    try {
      const seen = new Set([`${x0},${y0}`]),
        queue = [[x0, y0]];
      while (queue.length) {
        const [x, y] = queue.shift(),
          w = map.warpAt(x, y);
        if (w && !beatenShut(w)) return true; // (a warp still shut before its battle is no way out, 2026-12-18)
        player.x = x * T + T / 2;
        player.y = y * T + T - 3; // (Saltreach's water steps depend on where you step from)
        for (const [dx, dy] of [
          [0, 1],
          [-1, 0],
          [1, 0],
          [0, -1],
        ]) {
          const nx = x + dx,
            ny = y + dy,
            tileKey = `${nx},${ny}`;
          if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || seen.has(tileKey)) continue;
          if (!map.warpAt(nx, ny) && blockedTile(nx, ny)) continue;
          seen.add(tileKey);
          queue.push([nx, ny]);
        }
      }
      return false;
    } catch {
      return true;
    } finally {
      player.x = savedPos.x;
      player.y = savedPos.y;
      people = savedPeople;
    }
  }
  // who stands on a map now (flags and beaten trainers), and the person object for a map's entry
  // the Hall of Fame is owed after a win over Calder: the first, or a League rerun's (the server counts those in flags.leagueAgain).
  // Alden stood in the Champion's room from the first win on, so on a rerun you could walk past Calder to him and have the Hall of
  // Fame again with no battle (forum 2026-12-20, Nacho: "If you dodge the champion and talk to the professor, you can pass the league")
  // a warp shut until its battle is won (w.beaten). On a League rerun (after the Hall of Fame) the Elite Four's doors want this round's
  // win (league2:<id>, the server's), not the first one: the halls stood open on a rerun, so you could walk past the Four to Calder,
  // who only battles after all four this round, and the Champion's room has no way back (forum 2026-12-20/21, ~15 players stuck)
  const LEAGUE_IDS = ['elite_petra', 'elite_morrow', 'elite_bryn', 'elite_ottilie', 'champion_calder'];
  const beatenShut = (w) =>
    !!w.beaten &&
    []
      .concat(w.beaten)
      .some((id) => !save?.beaten?.[id] || (!!save?.flags?.hallOfFame && LEAGUE_IDS.includes(id) && !save.flags['league2:' + id]));
  const hofDue = () =>
    !!save?.beaten?.champion_calder &&
    !Object.keys(save.flags || {}).some((k) => k.startsWith('league2:')) &&
    (!save.flags?.hallOfFame || (+save.flags.hofRound || 0) < (+save.flags.leagueAgain || 0)); // (league2: a rerun round under way, Calder still to beat)
  const personHere = (npc) =>
    !(npc.scene === 'hof' && !hofDue()) &&
    !(npc.hideFlag && save?.flags?.[npc.hideFlag]) &&
    !(npc.showCaught && npc.showCaught.some((speciesKey) => !save?.dex?.caught?.[speciesKey])) &&
    !(npc.showFlag && !save?.flags?.[npc.showFlag]) &&
    !(npc.hideBeaten && save?.beaten?.[npc.id]) &&
    !(npc.showBeaten && !save?.beaten?.[npc.showBeaten]) &&
    !(npc.hideWhenBeaten && save?.beaten?.[npc.hideWhenBeaten]) &&
    !(npc.caravan && HOOKS.caravanRoute() !== map?.id); // (caravan: the travelling caravan's people, only on today's route, hooks.js)
  function makePerson(npc) {
    const data = npc.trainer ? world.TRAINERS?.[npc.id] : world.NPCS?.[npc.id];
    const sprite = npc.sprite || data?.sprite || 'npc_youngster';
    if (!npc.monKey) stripOf(sprite); // (a Pokémon on the map has no trainer strip)
    const { x: _x, y: _y, face: _face, id: _id, trainer: _trainer, ...inline } = npc; // (a map may give a person's lines, name, heal/shop/... itself)
    return {
      ...npc,
      D: { ...(data || {}), ...inline },
      sprite,
      px: npc.x * T + T / 2,
      py: npc.y * T + T - 3,
      face: npc.face || 'down',
      home: [npc.x, npc.y],
      t: Math.floor(Math.random() * 200),
    };
  }
  // after a battle the map's people follow at once (Prof. Alden appears when Calder falls; before, only on entering the room again, and
  // the Champion's room has no way out): the ones already here stay where they are, scene people (Wren) and wild ones are kept
  function refreshPeople() {
    if (!map) return;
    const ids = new Set((map.npcs || []).map((npc) => npc.id)),
      standing = (map.npcs || []).filter(personHere),
      present = new Set(people.map((person) => person.id));
    people = [
      ...people.filter((person) => !ids.has(person.id) || standing.some((npc) => npc.id === person.id)),
      ...standing.filter((npc) => !present.has(npc.id)).map(makePerson),
    ];
  }
  const personAt = (tx, ty) => people.find((person) => tileOf(person.px) === tx && tileOf(person.py) === ty);
  // a map item's id in the save's 'pick:' flags: '<map>:<item id>', or '<map>:<x>,<y>' for one without an id
  const pickId = (item) => `${map.id}:${item.id || `${item.x},${item.y}`}`;
  const HOOK_IMG = {},
    hookImg = (name) => (HOOK_IMG[name] ||= Object.assign(new Image(), { src: '/adventure/kit/hooks/' + name + '.png' })); // (the hooks' own sprites, web/adventure/kit/hooks)
  // '<name>#dim': the same sprite switched off (darkened and greyed, made once from the loaded image; Sparkfield's dead generators)
  // things the hooks draw in code (hooks.js props with code: ['frog', colour, size]): Sourmire's singing frogs, in the bog's own frogs' style
  const FROG_COLORS = {
    green: ['#1e5a24', '#3f8a40', '#7cc65a'],
    orange: ['#7a2c0a', '#d0601e', '#f5a050'],
    blue: ['#1a3a78', '#3a70c8', '#8ab8f0'],
    purple: ['#3c1a5a', '#7a3cb0', '#b88ae0'],
    gold: ['#6a4a08', '#c89a20', '#f0d070'],
  };
  function drawFrog(context, cx, by, color, scale, puff) {
    // a frog sitting, bottom-centred at (cx, by); puff: croaking (throat out, a little hop)
    const palette = FROG_COLORS[color] || FROG_COLORS.green,
      y = by - (puff ? 2 : 0),
      w = 7 * scale,
      h = 4.6 * scale,
      ink = '#141418';
    context.fillStyle = 'rgba(10,30,20,0.35)';
    context.beginPath();
    context.ellipse(cx, by, w, 2 * scale, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = ink;
    context.beginPath();
    context.ellipse(cx, y - h, w + 1, h + 1, 0, 0, Math.PI * 2);
    context.fill();
    for (const side of [-1, 1]) {
      context.beginPath();
      context.arc(cx + side * w * 0.55, y - h * 1.75, 2.2 * scale + 1, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = palette[1];
    context.beginPath();
    context.ellipse(cx, y - h, w, h, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = palette[2];
    context.beginPath();
    context.ellipse(cx - w * 0.3, y - h * 1.3, w * 0.45, h * 0.4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = palette[0];
    context.fillRect(Math.round(cx - w), Math.round(y - 2), Math.round(3 * scale), 2);
    context.fillRect(Math.round(cx + w - 3 * scale), Math.round(y - 2), Math.round(3 * scale), 2);
    for (const side of [-1, 1]) {
      context.fillStyle = palette[2];
      context.beginPath();
      context.arc(cx + side * w * 0.55, y - h * 1.75, 2.2 * scale, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = ink;
      context.fillRect(
        Math.round(cx + side * w * 0.55 - 0.5),
        Math.round(y - h * 1.75 - 1),
        Math.max(1, Math.round(scale)),
        Math.max(2, Math.round(1.6 * scale)),
      );
    }
    if (puff) {
      context.fillStyle = ink;
      context.beginPath();
      context.arc(cx, y - h * 0.45, 3.2 * scale + 1, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#f4ecd0';
      context.beginPath();
      context.arc(cx, y - h * 0.45, 3.2 * scale, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.8)';
      context.lineWidth = 1;
      for (const side of [-1, 1]) {
        context.beginPath();
        context.moveTo(cx + side * (w + 3), y - h * 2.2);
        context.lineTo(cx + side * (w + 6), y - h * 2.6);
        context.stroke();
      }
    } else {
      context.fillStyle = palette[0];
      context.fillRect(Math.round(cx - 2 * scale), Math.round(y - h * 0.5), Math.round(4 * scale), 1);
    }
  }
  function drawPad(context, cx, cy, scale = 1) {
    // a lily pad lying on the water, with its notch
    if (scale <= 0) return;
    const rx = 7.5 * scale,
      ry = 4.5 * scale;
    context.fillStyle = '#12301a';
    context.beginPath();
    context.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3f8a40';
    context.beginPath();
    context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6cb05a';
    context.beginPath();
    context.ellipse(cx - rx * 0.25, cy - ry * 0.3, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#12301a';
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx + rx + 1, cy - ry * 0.5);
    context.lineTo(cx + rx + 1, cy + ry * 0.3);
    context.closePath();
    context.fill();
  }
  /**
   * A prop the hooks draw in code (hooks.js props, code: ['frog', colour, scale]), added to the frame's draw list. A frog croaks
   * while its pad's note sounds (HOOKS.ctx.sing); the big frog (boss) through any song and 200 ms after it, and on a beat of 22
   * frames in every 150, as does a frog off the pads.
   */
  function codeProp(items, prop) {
    const [kind, color, scale] = prop.code,
      cx = (prop.x + prop.w / 2) * T,
      by = (prop.y + 1) * T - 3,
      padIndex = HOOKS.FROGS.pads.findIndex((pad) => pad.x === prop.x && pad.y === prop.y);
    if (kind !== 'frog') return;
    const sing = HOOKS.ctx.sing,
      now = performance.now(),
      puff = prop.boss
        ? !!(sing && now < sing.until + 200) || frame % 150 < 22
        : (sing && sing.i === padIndex && padIndex >= 0 && now < sing.until) || (padIndex < 0 && frame % 150 < 22);
    items.push({ y: by, x: cx, h: 14 * scale, draw: (context) => drawFrog(context, cx, by - (prop.pad ? 2 : 0), color, scale, puff) });
  }
  function floatNotes(items) {
    // a note floating up from a ringing chime (or the great bell), fading as it rises (HOOKS.ctx.notes)
    const now = performance.now(),
      notes = HOOKS.ctx.notes;
    for (let i = notes.length - 1; i >= 0; i--)
      if (now - notes[i].t0 > 1500 || (notes[i].map && notes[i].map !== map.id)) notes.splice(i, 1);
    items.push({
      y: 1e6,
      draw: (context) => {
        for (const note of notes) {
          const life = (now - note.t0) / 1500,
            fontSize = note.big ? 22 : 15,
            x = note.x * T + 8 + Math.sin(life * 7) * 3,
            y = note.y * T - 2 - life * 22;
          context.globalAlpha = Math.min(1, (1 - life) * 2.5);
          context.font = `bold ${fontSize}px sans-serif`;
          context.textAlign = 'center';
          context.lineWidth = 4;
          context.strokeStyle = '#141420';
          context.strokeText('♪', x, y);
          context.fillStyle = note.col;
          context.fillText('♪', x, y);
        }
        context.globalAlpha = 1;
      },
    });
  }
  function frogPads(items) {
    // the singers' pads, and the hidden path once it has risen (one pad after another, with a ripple)
    const frogs = HOOKS.FROGS,
      isRaised = !!save?.flags?.['hook:frogpath'],
      raisedAt = HOOKS.ctx.raise,
      now = performance.now();
    items.push({
      y: -0.4,
      draw: (context) => {
        for (const pad of frogs.pads) drawPad(context, pad.x * T + 8, pad.y * T + 11, 1.3);
        drawPad(context, frogs.king[0] * T + 8, frogs.king[1] * T + 10, 2.1); // (the giant pad the big frog sits on)
        if (isRaised)
          frogs.path.forEach(([x, y], step) => {
            // (each pad of the path comes up 180 ms after the one before and grows in over 260 ms; its ripple is gone by 650 ms)
            const progress = raisedAt ? (now - raisedAt - step * 180) / 260 : 1;
            if (progress <= 0) return;
            const scale = Math.min(1, progress),
              cx = x * T + 8,
              cy = y * T + 9;
            if (progress < 2.5) {
              context.strokeStyle = `rgba(220,255,230,${0.6 * (1 - progress / 2.5)})`;
              context.lineWidth = 1;
              context.beginPath();
              context.ellipse(cx, cy, 6 + progress * 5, 3 + progress * 2.5, 0, 0, Math.PI * 2);
              context.stroke();
            }
            drawPad(context, cx, cy, scale < 1 ? scale * 1.15 : 1);
          });
      },
    });
  }
  const hookDim = (name) =>
    (HOOK_IMG[name] ||= (() => {
      const base = hookImg(name.slice(0, -4)),
        dimCanvas = document.createElement('canvas'),
        dimmed = { complete: false, cv: dimCanvas };
      const paintDimmed = () => {
        dimCanvas.width = base.width;
        dimCanvas.height = base.height;
        const dimCtx = dimCanvas.getContext('2d');
        dimCtx.drawImage(base, 0, 0);
        const imageData = dimCtx.getImageData(0, 0, dimCanvas.width, dimCanvas.height),
          pixels = imageData.data;
        for (let i = 0; i < pixels.length; i += 4) {
          // grey by the usual luminance weights, darkened to 55%; red and green keep a fifth of their colour, blue a quarter
          const gray = (pixels[i] * 0.3 + pixels[i + 1] * 0.59 + pixels[i + 2] * 0.11) * 0.55;
          pixels[i] = pixels[i] * 0.2 + gray * 0.8;
          pixels[i + 1] = pixels[i + 1] * 0.2 + gray * 0.8;
          pixels[i + 2] = pixels[i + 2] * 0.25 + gray * 0.85;
        }
        dimCtx.putImageData(imageData, 0, 0);
        dimmed.complete = true;
      };
      if (base.complete && base.width) paintDimmed();
      else base.addEventListener('load', paintDimmed);
      return dimmed;
    })());
  const picked = (item) => {
    const flagValue = save?.flags?.['pick:' + pickId(item)];
    return item.daily ? flagValue === HOOKS.today() : !!flagValue;
  }; // (an area hook's daily find: its flag is the day it was taken)
  const itemAt = (tx, ty) => (map.items || []).find((item) => item.x === tx && item.y === ty && !picked(item));
  /** Saves the player's spot, steps, flags, play time and Repel to the server (advSave); not while the title's backdrop is up. */
  function persist() {
    if (!save || !player || vista) return;
    distSinceSave = 0; // (vista: the title's backdrop is not where the player stands)
    const now = performance.now();
    save.playMs = (save.playMs || 0) + (now - playTimeStart);
    playTimeStart = now;
    sendMsg({
      t: 'advSave',
      save: {
        map: map.id,
        x: tileOf(player.x),
        y: tileOf(player.y),
        face: player.face,
        steps: save.steps,
        flags: save.flags,
        playMs: save.playMs,
        ...(save.repel != null ? { repel: save.repel } : {}),
      },
    });
  }
  const setFlag = (flag) => {
    save.flags[flag] = true;
    persist();
  };

  // ---------------------------------------------------------------- text box and choices
  /**
   * Opens the text box on lines (a string or a list; {player}, {rival} and {starter} filled in), with who's name tag if given.
   * then() runs once the last line is passed (at once when there are none). sayP is the same as a promise.
   */
  function say(lines, then, who) {
    lines = (Array.isArray(lines) ? lines : [lines]).filter(Boolean).map((line) => fill(String(line)));
    if (!lines.length) {
      then?.();
      return;
    }
    text = { lines, i: 0, then, at: frame };
    $('advText').hidden = false;
    $('advText').querySelector('span').textContent = lines[0];
    const whoTag = $('advText').querySelector('.hl-who');
    whoTag.hidden = !who;
    whoTag.textContent = who ? fill(who) : '';
  }
  const sayP = (lines, who) => new Promise((resolve) => say(lines, resolve, who));
  // the hero (or a file's trainer) facing the camera on a 32 x 32 canvas (the title's file cards, the trainer card)
  const heroFace = (faceCanvas, key, tries = 0) => {
    key ||= heroKey();
    stripOf(key).then(() => {
      const img = strips[key];
      if (!img?.width) {
        if (tries < 12) setTimeout(() => heroFace(faceCanvas, key, tries + 1), 500);
        return;
      }
      const faceCtx = faceCanvas.getContext('2d');
      faceCtx.imageSmoothingEnabled = false;
      faceCtx.drawImage(img, STRIP.down * 32, 0, 32, 32, 0, 1, 32, 32);
    });
  };
  // a Pokémon's picture on a 32 x 32 canvas, filling it: the sheet's frame is mostly air, so the drawn part is found and shown as
  // big as whole pixels allow (the title's file cards, the healing card)
  const fitIcon = (iconCanvas, key, tries = 0) => {
    iconOf(key).then((img) => {
      const icon = roster?.[key]?.icon;
      if (!img || !icon) {
        if (tries < 12) setTimeout(() => fitIcon(iconCanvas, key, tries + 1), 500);
        return;
      }
      const iconCtx = iconCanvas.getContext('2d');
      iconCtx.imageSmoothingEnabled = false;
      let x0 = 0,
        y0 = 0,
        w = icon.w,
        h = icon.h;
      try {
        const scratch = document.createElement('canvas');
        scratch.width = icon.w;
        scratch.height = icon.h;
        const scratchCtx = scratch.getContext('2d');
        scratchCtx.drawImage(img, 0, 0, icon.w, icon.h, 0, 0, icon.w, icon.h);
        const pixels = scratchCtx.getImageData(0, 0, icon.w, icon.h).data;
        let minX = icon.w,
          minY = icon.h,
          maxX = -1,
          maxY = -1;
        for (let y = 0; y < icon.h; y++)
          for (let x = 0; x < icon.w; x++)
            if (pixels[(y * icon.w + x) * 4 + 3] > 40) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
        if (maxX >= minX) {
          x0 = minX;
          y0 = minY;
          w = maxX - minX + 1;
          h = maxY - minY + 1;
        }
      } catch {}
      const fit = Math.min(32 / w, 32 / h),
        scale = fit >= 1 ? Math.floor(fit) : fit;
      iconCtx.drawImage(img, x0, y0, w, h, Math.round((32 - w * scale) / 2), Math.round((32 - h * scale) / 2), w * scale, h * scale);
    });
  };
  // healing is seen, not only told: the party as it was, each Pokémon's bar filling in turn (a fainted one wakes), then all six
  // lit. healCard(partySnap()) -> a function that takes the card away; its .done resolves when the last bar is full.
  const partySnap = () =>
    (save?.party || []).map((mon) => ({ key: mon.key, hp: Math.max(0, Math.min(1, +mon.hp || 0)), name: monName(mon) }));
  function healCard(before) {
    const card = document.createElement('div');
    card.className = 'hl-heal';
    const slots = [];
    for (const mon of before) {
      const slot = document.createElement('div');
      slot.className = 'hl-heal-mon' + (mon.hp <= 0 ? ' fnt' : '');
      const iconCanvas = document.createElement('canvas');
      iconCanvas.width = iconCanvas.height = 32;
      fitIcon(iconCanvas, mon.key);
      const bar = document.createElement('i');
      bar.style.setProperty('--k', mon.hp);
      bar.style.setProperty('--c', mon.hp > 0.5 ? '#3fd06a' : mon.hp > 0.2 ? '#f3c63a' : '#f04a3a');
      slot.append(iconCanvas, Object.assign(document.createElement('b'), { textContent: mon.name }), bar);
      card.append(slot);
      slots.push([slot, bar]);
    }
    $('advText').parentNode.append(card);
    requestAnimationFrame(() => card.classList.add('on'));
    root.classList.add('hl-healing'); // (the HUD's own chips step away: two sets of bars said two things)
    const hideCard = () => {
      card.classList.remove('on');
      root.classList.remove('hl-healing');
      partyBox();
      setTimeout(() => card.remove(), 180);
    };
    hideCard.done = new Promise((resolve) => {
      slots.forEach(([slot, bar], i) =>
        setTimeout(
          () => {
            slot.classList.remove('fnt');
            slot.classList.add('full');
            bar.style.setProperty('--k', 1);
            bar.style.setProperty('--c', '#3fd06a');
            try {
              uiBlip();
            } catch {}
          },
          350 + i * 230,
        ),
      );
      setTimeout(resolve, 350 + slots.length * 230 + 750);
    });
    return hideCard;
  }
  // an item comes into the Bag: its picture, its name and its pocket on a small card over the text box, for as long as its line is
  // up (web/adventure/itemicons.js). Returns the function that takes the card away.
  // the XP a battle gave, exactly (each foe gives its own note: summed per Pokémon), one line per amount, the biggest first:
  // "Pip gained 98 XP." / "Pip and Rattata gained 98 XP." / "The rest of your party gained 49 XP." / "Your whole party gained 98 XP."
  function gained(notes) {
    const got = new Map();
    for (const n of notes || []) if (n.kind === 'xp') got.set(n.id, (got.get(n.id) || 0) + (n.xp || 0));
    if (!got.size) return [];
    const mons = [...got].map(([id, xp]) => ({ p: (save?.party || []).find((x) => x.id === id), xp })).filter((m) => m.p);
    if (mons.length && mons.every((m) => m.xp <= 0))
      return save?.levelCap ? [`Your Pokémon are at the level cap (Lv. ${save.levelCap}), so they gained no XP.`] : [];
    const groups = new Map();
    for (const m of mons) if (m.xp > 0) (groups.get(m.xp) || groups.set(m.xp, []).get(m.xp)).push(m.p);
    const order = [...groups].sort((a, b) => b[0] - a[0]),
      all = (save?.party || []).length,
      out = [];
    let told = 0; // (all: the whole party, a fainted one, which gets nothing, included)
    const list = (ns) => (ns.length < 3 ? ns.join(' and ') : ns.slice(0, -1).join(', ') + ' and ' + ns.at(-1));
    order.forEach(([xp, ps], i) => {
      const n = xp.toLocaleString('en-US');
      if (ps.length === all && all > 1) out.push(`Your whole party gained ${n} XP.`);
      else if (i > 0 && i === order.length - 1 && ps.length > 2 && told + ps.length === all)
        out.push(`The rest of your party gained ${n} XP.`);
      else out.push(`${list(ps.map((p) => monName(p)))} gained ${n} XP.`);
      told += ps.length;
    });
    return out;
  }
  const POCKET_OF = { ball: 'Balls', heal: 'Medicine', status: 'Medicine', key: 'Key items', tm: 'TMs' };
  function gotCard(id, count = 1) {
    const item = world.ITEMS?.[id];
    if (!item) return () => {};
    const card = document.createElement('div');
    card.className = 'hl-got';
    const pic = document.createElement('div');
    pic.className = 'hl-got-pic';
    const caption = document.createElement('div');
    caption.className = 'hl-got-tx';
    const itemName = document.createElement('b');
    itemName.textContent = (item.name || id) + (count > 1 ? ` ×${count}` : '');
    const pocket = document.createElement('span');
    pocket.textContent = `${POCKET_OF[item.kind] || 'Items'} pocket`;
    caption.append(itemName, pocket);
    card.append(pic, caption);
    import('/adventure/itemicons.js').then(({ itemCanvas }) => pic.append(itemCanvas(id, item))).catch(() => {});
    $('advText').parentNode.append(card);
    requestAnimationFrame(() => {
      const textBox = $('advText'),
        wrapRect = card.parentNode?.getBoundingClientRect();
      if (!wrapRect) return;
      if (!textBox.hidden) card.style.bottom = Math.round(wrapRect.bottom - textBox.getBoundingClientRect().top + 12) + 'px';
      card.classList.add('on');
    });
    return () => {
      card.classList.remove('on');
      setTimeout(() => card.remove(), 180);
    };
  }
  let lastSaid = null; // (the frame the text box last closed: a choice opened right after it keeps that line on screen)
  function sayNext() {
    if (!text) return;
    try {
      uiBlip();
    } catch {}
    text.i++; // (a pip as you move on through the text, Sondre 2026-11-30)
    if (text.i >= text.lines.length) {
      const then = text.then;
      lastSaid = { at: frame };
      text = null;
      $('advText').hidden = true;
      then?.();
      return;
    }
    $('advText').querySelector('span').textContent = text.lines[text.i];
    text.at = frame;
  }
  // {player}, {rival}, {starter} in a line
  // (the save's own name and rival, chosen in Prof. Alden's welcome: Sondre 2026-11-30; "Wren" in any line becomes the rival's name)
  const heroName = () => save?.hero?.name || me()?.name || 'Trainer',
    rivalName = () => save?.rival || 'Wren',
    heroKey = () => save?.hero?.trainer || me()?.trainer || 'red';
  const fill = (line) => {
    line = line
      .replace(/\{player\}/g, heroName())
      .replace(/\{rival\}/g, rivalName())
      .replace(/\{starter\}/g, save?.starter ? nameOf(save.starter) : 'your partner');
    return save?.rival ? line.replace(/\bWren\b/g, save.rival).replace(/\bWREN\b/g, save.rival.toUpperCase()) : line;
  };
  // a list to pick from: [{ label, sub?, icon?, off? }] -> Promise<index | null (B)>
  function choose(options, title, start) {
    const box = $('advChoice');
    box.replaceChildren();
    box.hidden = false;
    // (the question and its answers together: "Rest for a while?" used to vanish as Yes / No came up)
    const textBox = $('advText'),
      keepLine = !title && !text && lastSaid && frame - lastSaid.at < 3;
    lastSaid = null;
    if (keepLine) {
      textBox.hidden = false;
      textBox.classList.add('held');
    }
    if (keepLine) root.style.setProperty('--hl-tb', textBox.offsetHeight + 14 + 'px');
    else if (options.length <= 3) root.style.removeProperty('--hl-tb');
    else root.style.setProperty('--hl-tb', '0px'); // (a short choice has one home, above the speech box's place at its right end, box or no box; a long list takes the height. Round 4)
    box.classList.toggle('yn', !title);
    if (title) box.append(Object.assign(document.createElement('div'), { className: 'hl-ctitle', textContent: title }));
    const list = document.createElement('div');
    list.className = 'hl-clist' + (options.length > 6 ? ' grid' : '');
    box.append(list);
    return new Promise((resolve) => {
      let selected = start ?? options.findIndex((option) => !option.off);
      if (selected < 0) selected = 0;
      const finish = (index) => {
        box.hidden = true;
        choice = null;
        box.__cueUpd?.();
        if (keepLine) {
          textBox.classList.remove('held');
          if (!text) textBox.hidden = true;
        }
        if (index != null)
          try {
            uiBlip();
          } catch {}
        resolve(index);
      };
      const buttons = options.map((option, index) => {
        const button = document.createElement('button');
        button.className = 'hl-copt' + (option.off ? ' off' : '') + (option.danger ? ' danger' : '');
        if (option.icon) {
          const iconCanvas = document.createElement('canvas');
          iconCanvas.width = 40;
          iconCanvas.height = 40;
          button.append(iconCanvas);
          iconOf(option.icon).then((img) => {
            if (!img) return;
            const icon = roster[option.icon].icon,
              iconCtx = iconCanvas.getContext('2d'),
              scale = Math.min(1.25, 40 / icon.w, 40 / icon.h);
            iconCtx.imageSmoothingEnabled = false;
            if (option.off) iconCtx.filter = 'grayscale(1) brightness(.5)';
            iconCtx.drawImage(img, 0, 0, icon.w, icon.h, (40 - icon.w * scale) / 2, 40 - icon.h * scale, icon.w * scale, icon.h * scale);
          });
        }
        if (option.img) {
          const faceCanvas = document.createElement('canvas');
          faceCanvas.width = faceCanvas.height = 44;
          faceCanvas.style.cssText = 'width:40px;height:40px;image-rendering:pixelated';
          button.append(faceCanvas); // (a picture: a trainer's face, cut out of its square like the rest: some came cut out and some on sky blue. Round 4)
          loadImg(option.img).then((picture) => {
            if (!picture?.width) return;
            const faceCtx = faceCanvas.getContext('2d', { willReadFrequently: true }),
              scale = Math.min(44 / picture.width, 44 / picture.height);
            faceCtx.imageSmoothingEnabled = false;
            faceCtx.drawImage(
              picture,
              (44 - picture.width * scale) / 2,
              44 - picture.height * scale,
              picture.width * scale,
              picture.height * scale,
            );
            cutFlat(faceCtx, 44, 44);
          });
        }
        const label = document.createElement('span');
        label.innerHTML = '<b></b><small></small>';
        label.firstChild.textContent = option.label;
        label.lastChild.textContent = option.sub || '';
        button.append(label);
        button.onclick = () => {
          if (!option.off) finish(index);
        };
        list.append(button);
        return button;
      });
      const markSelected = () => buttons.forEach((button, index) => button.classList.toggle('sel', index === selected));
      markSelected();
      scrollCue(box);
      choice = {
        key: (key) => {
          const columns = options.length > 6 ? Math.max(1, Math.round(list.clientWidth / (buttons[0]?.offsetWidth || 1))) : 1;
          if (key === 'up') selected = (selected - columns + options.length) % options.length;
          if (key === 'down') selected = (selected + columns) % options.length;
          if (key === 'left') selected = (selected - 1 + options.length) % options.length;
          if (key === 'right') selected = (selected + 1) % options.length;
          if (key === 'a' && !options[selected].off) return finish(selected);
          if (key === 'b') return finish(null);
          markSelected();
          buttons[selected]?.scrollIntoView({ block: 'nearest' });
        },
      };
    });
  }
  const yesNo = async (question, danger) => {
    if (question) await sayP(question);
    return (await choose([{ label: 'Yes', danger }, { label: 'No' }])) === 0;
  };

  // ---------------------------------------------------------------- moving
  /**
   * The way the player steers this frame: the touch stick, else the held keys (a unit vector), else the next step of a
   * click-to-walk path; null for none. Steering by hand drops the path.
   */
  function wantedDirection() {
    if (stick) {
      autoWalk = null;
      return stick;
    }
    const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
      y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    const length = Math.hypot(x, y);
    if (length) {
      autoWalk = null;
      return { x: x / length, y: y / length };
    }
    return autoWalk ? autoStep() : null;
  }
  // Clicking with the mouse (Sondre 2026-11-30: "I should be able to use my mouse to interact with npcs, items etc by clicking on
  // them"): a person, an item, a sign or anything A works on: walk to the nearest tile beside it (across a counter too), face it and
  // press A; open ground or a door: walk there. Shortest path over the tiles; the keys or the stick take over at once.
  let autoWalk = null; // { path: [[tx, ty]...], i, face, act, still }
  /**
   * The next step of a click-to-walk path: straight towards its next tile. At its end the player faces the target and presses
   * A on it; 40 frames without moving give up. Nothing while busy, talking or choosing.
   */
  function autoStep() {
    if (busy || text || choice) return null;
    if (autoWalk.going) {
      if (autoWalk.n-- <= 0) {
        autoWalk = null;
        return null;
      }
      return { x: { west: -1, east: 1 }[autoWalk.off] || 0, y: { north: -1, south: 1 }[autoWalk.off] || 0 };
    } // (enter() ends the walk on the next map)
    const [tx, ty] = autoWalk.path[autoWalk.i],
      dx = tx * T + T / 2 - player.x,
      dy = ty * T + T - 3 - player.y;
    if (Math.abs(dx) < 1.6 && Math.abs(dy) < 1.6) {
      if (++autoWalk.i >= autoWalk.path.length) {
        if (autoWalk.off) {
          autoWalk.going = true;
          return autoStep();
        } // (on through the edge, below)
        const finished = autoWalk;
        autoWalk = null;
        if (finished.face) player.face = finished.face;
        if (finished.act) pressA = true;
        return null;
      }
      return autoStep();
    }
    const spotKey = `${Math.round(player.x)},${Math.round(player.y)}`;
    if (spotKey === autoWalk.last) {
      if (++autoWalk.still > 40) {
        autoWalk = null;
        return null;
      }
    } else {
      autoWalk.last = spotKey;
      autoWalk.still = 0;
    } // (stuck: someone in the way)
    return Math.abs(dx) >= 1.6 ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  }
  /** What a click at world (wx, wy) is on: a person (by body), an item, a sign, a bell, a wheel, a tree or a rock; else null. */
  function clickTarget(wx, wy) {
    const tx = Math.floor(wx / T),
      ty = Math.floor(wy / T);
    const person = people.find((candidate) => Math.abs(wx - candidate.px) < 10 && wy > candidate.py - 28 && wy < candidate.py + 5);
    if (person) return { tx: tileOf(person.px), ty: tileOf(person.py), person: person };
    const item = (map.items || []).find((candidate) => !candidate.hidden && candidate.x === tx && candidate.y === ty && !picked(candidate));
    if (item) return { tx, ty };
    if (
      map.signAt(tx, ty) ||
      (map.bells || []).some((bell) => bell.x === tx && bell.y === ty) ||
      (map.wheels || []).some((wheel) => wheel.x === tx && wheel.y === ty) ||
      'tR'.includes(map.at(tx, ty))
    )
      return { tx, ty };
    return null;
  }
  /**
   * Plans a click-to-walk path (autoWalk), breadth-first over free tiles, to a clicked tile or to a tile beside a clicked target
   * (two away across a counter, three at a shop or a nurse's); a warp only as the goal. False when there is no way.
   */
  function clickWalk(wx, wy) {
    const tx2 = Math.floor(wx / T),
      ty2 = Math.floor(wy / T),
      target = clickTarget(wx, wy),
      sx = tileOf(player.x),
      sy = tileOf(player.y - 3);
    const canStand = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && !blockedTile(x, y) && !personAt(x, y);
    const goals = new Map(); // "x,y" -> the way to face from there
    if (target) {
      for (const [dir, [ddx, ddy]] of Object.entries(DIRV)) {
        for (const reach of target.person?.D?.shop || target.person?.D?.heal ? [1, 2, 3] : [1, 2]) {
          const gx = target.tx - ddx * reach,
            gy = target.ty - ddy * reach;
          if (
            reach > 1 &&
            !Array.from({ length: reach - 1 }, (_, step) => blockedTile(target.tx - ddx * (step + 1), target.ty - ddy * (step + 1))).every(
              Boolean,
            )
          )
            continue;
          /* (3: across the Mart's two-tile counter) */ if (canStand(gx, gy) || (gx === sx && gy === sy)) goals.set(`${gx},${gy}`, dir);
        }
      }
    }
    // (a click at or past a map's edge walks on through it to the next map: the walk stopped on the last row and the edge never
    //  fired, "a laptop can't pass" route1 (25,73) and route2 (64,13), forum 2026-12-18; keys and a phone's stick push on through)
    const side = !target && (tx2 <= 0 ? 'west' : tx2 >= map.w - 1 ? 'east' : ty2 <= 0 ? 'north' : ty2 >= map.h - 1 ? 'south' : null),
      off = side && map[side] && !Array.isArray(map[side]) ? side : null;
    const tx = Math.max(0, Math.min(map.w - 1, tx2)),
      ty = Math.max(0, Math.min(map.h - 1, ty2));
    if (!target && (canStand(tx, ty) || map.warpAt(tx, ty))) goals.set(`${tx},${ty}`, null);
    if (!goals.size) return false;
    const cameFrom = new Map([[`${sx},${sy}`, null]]),
      queue = [[sx, sy]];
    let end = null;
    while (queue.length && !end) {
      const [x, y] = queue.shift();
      if (goals.has(`${x},${y}`)) {
        end = [x, y];
        break;
      }
      for (const [ddx, ddy] of Object.values(DIRV)) {
        const nx = x + ddx,
          ny = y + ddy,
          tileKey = `${nx},${ny}`;
        if (cameFrom.has(tileKey)) continue;
        if (!(canStand(nx, ny) || (goals.has(tileKey) && map.warpAt(nx, ny)))) continue;
        if (map.warpAt(nx, ny) && !goals.has(tileKey)) continue;
        cameFrom.set(tileKey, `${x},${y}`);
        queue.push([nx, ny]);
      }
    }
    if (!end) return false;
    const path = [];
    for (let tileKey = `${end[0]},${end[1]}`; tileKey; tileKey = cameFrom.get(tileKey)) path.unshift(tileKey.split(',').map(Number));
    autoWalk = {
      path: path.length > 1 ? path.slice(1) : path,
      i: 0,
      face: goals.get(`${end[0]},${end[1]}`),
      act: !!target,
      still: 0,
      off,
      n: 30,
    };
    return true;
  }
  const FIELD_ITEM = {
    surf: 'surfsaddle',
    dive: 'divemask',
    fly: 'skysaddle',
    cut: 'leafcutter',
    smash: 'smashglove',
    flash: 'glowlantern',
  }; // (the region's key items for the field moves)
  // a field move works with its key item AND its gym's badge (docs/adventure/REGION.md); Surf and Dive ride a Water-type in the
  // party, the sky a Flying-type
  const FIELD_BADGE = { cut: 1, smash: 2, surf: 3, flash: 4, dive: 5, fly: 7 },
    FIELD_TYPE = { surf: 'water', dive: 'water', fly: 'flying' };
  // has the badge of the gym with this number in the gyms' order
  const hasBadge = (order) => (save?.badges || []).some((id) => (world.GYMS?.[id]?.order || 0) === order);
  // (itemAndBadgeOnly: whether or not a Pokémon of the right type is along)
  const canField = (fieldMove, itemAndBadgeOnly) => {
    if (!save) return false;
    if (save.flags['field:' + fieldMove]) return true;
    if (!Object.keys(save.bag || {}).some((itemId) => world.ITEMS?.[itemId]?.field === fieldMove || FIELD_ITEM[fieldMove] === itemId))
      return false;
    if (FIELD_BADGE[fieldMove] && !hasBadge(FIELD_BADGE[fieldMove])) return false;
    if (
      FIELD_TYPE[fieldMove] &&
      !itemAndBadgeOnly &&
      !save.party.some((mon) => mon.hp > 0 && roster?.[mon.key]?.types?.includes(FIELD_TYPE[fieldMove]))
    )
      return false;
    return true;
  };
  // A Nuzlocke with no Flying-type left, in the party, the boxes or the Day-Care, and every area's one encounter spent, could never leave
  // Mistral Heights: the Cloudway's edge, and the spire's jump after it, then let the player over on the small cloud the sky route draws for
  // one without a Flying-type. The Sky Saddle and its badge are still needed, and flying to towns stays shut.
  const isLentCloud = () =>
    !!save?.nz &&
    save.mode === 'nuzlocke' &&
    canField('fly', true) &&
    ![...save.party, ...(save.box || []), ...(save.daycare ? [save.daycare.mon] : [])].some((mon) =>
      roster?.[mon.key]?.types?.includes('flying'),
    );
  const isLockedDoor = (x, y) =>
    (map.objects || []).some(
      (mapObject) => mapObject.door != null && x === mapObject.x + mapObject.door && y === mapObject.y + mapObject.h - 1,
    ) && !map.warpAt(x, y);
  let fanOn = {}; // Corriden Gym: which fans run (map.fans / map.vents, web/adventure/maps.js)
  let vineOn = {}; // Fenmoor Gym: which vines are green (map.vines / map.bells)
  let poolHigh = {},
    poolLift = {}; // Saltreach Gym: which basins are full (map.pools / map.wheels), and how far each one's water has risen (0-1, drawn)
  // Thornwick Gym (map.stones / map.switches / map.fallTo, web/adventure/maps.js): the pressure stones that have opened their pits and
  // the switch-stones that have taken, kept in the save (<map>:stone<i>, <map>:switch<i>) while you are in the gym, on either floor and
  // over a reload; in through the front door they stand as Thorne left them (enter())
  const stoneOpen = (i) => !!save?.flags?.[`${map.id}:stone${i}`];
  const switchesDown = () => {
    let count = 0;
    while (map.switches && count < map.switches.length && save?.flags?.[`${map.id}:switch${count}`]) count++;
    return count;
  };
  // (and for good once the gym's leader is beaten: the leader's platform is reached over the bridge, and a save that lost its switch
  //  flags left the winner on the platform with the bridge sunk, "cant get out of gym after beating leader", malfak 2026-12-19)
  const leaderDone = () => {
    const g = world.GYMS?.[map.id.replace(/_gym.*$/, '')];
    return !!(g && save?.beaten?.[g.leader]);
  };
  const bridgeUp = () => !!map.switches && (switchesDown() === map.switches.length || leaderDone());
  const pitOpenAt = (x, y) => {
    const stoneIndex = map.pitTiles?.get(`${x},${y}`);
    return stoneIndex != null && stoneOpen(stoneIndex);
  };
  let bridgeLift = 0; // (how far the bridge has risen, 0-1, drawn)
  const laneDir = (tx, ty) => {
    const lane = map.laneTiles?.get(`${tx},${ty}`);
    return lane && fanOn[lane.fan] ? lane.dir : null;
  };
  let bikeOff = false; // (got off the Bicycle in the Bag: running is on foot until it is used again. With Running set to Always, running was the bike, so 'You got off' changed nothing: "can't get off the bike", Sparkfield, forum 2026-12-18)
  let riding = false;
  const bikeOk = () => !map.indoor && !['cave', 'sky', 'underwater'].includes(map.biome); // (on the Bicycle: menu Use, useField)
  const cleared = new Set(); // small trees cut and boulders smashed (for this session: they are back next time the game is opened)
  let boulders = new Set(); // Strength boulders (map.boulders): where each stands now; back in place every time the map is entered
  /**
   * Whether tile (tx, ty) stops the player now: a boulder, the sunk bridge, open sky off a running lane, a Saltreach water step,
   * water unless surfing, solid ground, a sign that blocks, a locked door, an item or a person. Each case says why below.
   */
  const blockedTile = (tx, ty) => {
    const tileChar = map.at(tx, ty);
    if (boulders.has(`${tx},${ty}`)) return true;
    if (map.bridgeTiles?.has(`${tx},${ty}`) && !bridgeUp()) return true; // (Thornwick Gym: the bridge's deck lies sunk in the sand until the last switch-stone takes)
    if (tileChar === 'V') return !laneDir(tx, ty); // open sky: only a running fan's lane holds you
    if (
      map.pools &&
      !map.poolStep(tileOf(player.x), tileOf(player.y), tx, ty, poolHigh) &&
      !(tileOf(player.x) === tx && tileOf(player.y) === ty)
    )
      return true; // (Saltreach Gym: a drowned walkway, or a drop between the rim and a dry walkway)
    if (cleared.has(`${map.id}:${tx},${ty}`)) return !!personAt(tx, ty);
    if (WATER.has(tileChar)) return !player.surf && !HOOKS.frogWalk(map.id, tx, ty, save?.flags); // water: only while surfing (or on Sourmire's risen lily pads, hooks.js FROGS)
    if (player.surf && !WATER.has(tileChar) && 'VL'.includes(tileChar)) return true; // (from the water: onto any ground you could have surfed off, not open sky or a ledge; only sand, paths and open ground before, which left 22 waters on 13 maps you could surf into and never leave, Sourmire's south channel reported twice 2026-12-01/02: tools/advsurfexit.mjs)
    if (map.solid(tx, ty) || !!map.signAt(tx, ty)?.bump || isLockedDoor(tx, ty)) return true;
    if (itemAt(tx, ty) && !itemAt(tx, ty).hidden) return true;
    return !!personAt(tx, ty);
  };
  // people block by their body, not just their tile (from below the tile let you stand inside someone): 11 px each side, 13 above
  // their feet, 12 below, so two sprites never overlap
  const inBody = (x, y, person) => Math.abs(x - person.px) < 11 && y > person.py - 13 && y < person.py + 12;
  const personHit = (x, y) =>
    people.some(
      (person) => inBody(x, y, person) && Math.hypot(x - person.px, y - person.py) < Math.hypot(player.x - person.px, player.y - person.py),
    ); // (stepping away from someone you overlap is always allowed)
  /** Whether the feet's box (FOOT) at (x, y) is on a blocked tile, or the feet are in someone's body (personHit). */
  const blockedAt = (x, y) => {
    if (personHit(x, y)) return true;
    for (const [dx, dy] of [
      [-FOOT.w, -FOOT.up],
      [FOOT.w, -FOOT.up],
      [-FOOT.w, FOOT.down],
      [FOOT.w, FOOT.down],
      [0, -FOOT.up],
      [0, FOOT.down],
    ])
      if (blockedTile(tileOf(x + dx), tileOf(y + dy))) return true;
    return false;
  };
  const PUSH = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }; // wind lanes and conveyor belts carry you
  // a safety net: the feet stand on a tile something now blocks (a person who walked up, a wild Pokemon wandering in), so no step
  // could ever be taken: to the nearest tile where you can stand (after every battle, and after a second of trying to walk)
  const feetBlocked = () =>
    [
      [-FOOT.w, -FOOT.up],
      [FOOT.w, -FOOT.up],
      [-FOOT.w, FOOT.down],
      [FOOT.w, FOOT.down],
    ].some(([dx, dy]) => blockedTile(tileOf(player.x + dx), tileOf(player.y + dy)));
  function unstick() {
    if (!player || !map || !feetBlocked()) return false;
    const x0 = tileOf(player.x),
      y0 = tileOf(player.y),
      seen = new Set([`${x0},${y0}`]),
      queue = [[x0, y0]];
    while (queue.length) {
      const [x, y] = queue.shift();
      if (Math.abs(x - x0) + Math.abs(y - y0) > 8) continue;
      const cx = x * T + T / 2,
        cy = y * T + T - 3;
      if (!map.warpAt(x, y) && !blockedAt(cx, cy) && !people.some((person) => inBody(cx, cy, person))) {
        player.x = cx;
        player.y = cy;
        player.tile = [x, y];
        player.stuckT = 0;
        return true;
      }
      for (const [ddx, ddy] of [
        [0, 1],
        [-1, 0],
        [1, 0],
        [0, -1],
      ]) {
        const nx = x + ddx,
          ny = y + ddy,
          tileKey = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || seen.has(tileKey)) continue;
        seen.add(tileKey);
        queue.push([nx, ny]);
      }
    }
    return false;
  }
  // Route 8's steam vents (hooks.js STEAM): stand on one while it blasts and the steam throws you across the lava to the ledge (and back)
  function steamJump() {
    const tx = tileOf(player.x),
      ty = tileOf(player.y),
      vent = HOOKS.steamVentAt(map.id, tx, ty);
    if (!vent) {
      player.steamTold = null;
      return false;
    }
    if (!HOOKS.ventBlasting(vent)) {
      if (HOOKS.ventRumbling(vent) && player.steamTold !== 'rumble') {
        player.steamTold = 'rumble';
        shakeT = Math.max(shakeT, 4);
      }
      return false;
    }
    player.slide = null;
    player.moving = false;
    shakeT = Math.max(shakeT, 10);
    try {
      playSfx('e18_whoosh', 0.5);
    } catch {}
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        player.x = vent.to[0] * T + T / 2;
        player.y = vent.to[1] * T + T - 3;
        player.tile = [vent.to[0], vent.to[1]];
        player.face = vent.face || 'down';
        followStep(true);
        persist();
      },
    };
    const lines = player.steamSeen
      ? ['WHOOSH!']
      : ['FWOOOSH! The vent blasts {player} high into the air...', '...and down on the far side of the lava!'];
    player.steamSeen = true;
    setTimeout(() => say(lines), 500);
    return true;
  }
  // ---- F6 mini-games (docs/adventure/HOOKS.md): one at a time. For now Route 6's buoy race (hooks.js BUOYS, hookrun.js buoyMarshal).
  // The clock counts the frames you could move in (the game moves a set distance a frame), shown as seconds at 60 a second. While
  // one runs: no wild Pokémon, no trainers spotting you, no diving.
  let game = null,
    gameCard = null;
  function buoyRace() {
    return new Promise((done) => {
      const course = HOOKS.BUOYS;
      busy = {
        kind: 'fade',
        t: 0,
        then: () => {
          const [x, y] = course.start;
          player.x = x * T + T / 2;
          player.y = y * T + T - 3;
          player.tile = [x, y];
          player.face = 'up';
          player.surf = true;
          player.slide = null;
          player.told = null;
          riding = false;
          followStep(true);
          game = { kind: 'buoy', map: map.id, f: 0, count: course.count, next: 0, of: course.buoys.length + 1, done };
        },
      };
    });
  }
  function endGame(outcome, lines) {
    const race = game;
    game = null;
    if (lines) say(lines);
    race.done(outcome);
  }
  function stepGame() {
    // a frame you could move in
    const race = game,
      course = HOOKS.BUOYS;
    if (map.id !== race.map || !player.surf) return endGame(null, ['{player} left the course. The race is off!']);
    if (race.count > 0) {
      if (--race.count % 50 === 0)
        try {
          uiBlip(race.count ? 0.6 : 1);
        } catch {}
      return;
    }
    race.f++;
    if (HOOKS.buoyReached(race.next, tileOf(player.x), tileOf(player.y))) {
      race.next++;
      race.hit = frame;
      try {
        uiBlip(0.8);
      } catch {}
      if (race.next === race.of) return endGame({ frames: race.f });
    }
    if (race.f > course.limit) endGame(null, ["Time's up! The race is over.", 'Talk to Marisol to try again.']);
  }
  function drawGameMarks() {
    // in the world: a ring round the next mark, and an arrow by the player pointing to it
    const mark = HOOKS.buoyMark(game.next),
      mx = (mark[0] + 0.5) * T,
      my = (mark[1] + 0.5) * T,
      pulse = 0.5 + 0.5 * Math.sin(frame * 0.15);
    ctx.save();
    ctx.strokeStyle = `rgba(255,236,120,${0.55 + 0.4 * pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, 13 + 3 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    const angle = Math.atan2(my - (player.y - 8), mx - player.x),
      dist = Math.hypot(mx - player.x, my - (player.y - 8));
    if (dist > 40) {
      ctx.translate(player.x + Math.cos(angle) * 24, player.y - 8 + Math.sin(angle) * 24);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(255,236,120,0.9)';
      ctx.strokeStyle = '#3a2a10';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-5, -4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawGameHud() {
    // on the screen: the clock and the count, the countdown, then the result card
    const drawPanel = (x, y, w, h) => {
      ctx.fillStyle = 'rgba(12,16,30,0.78)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,236,120,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (game) {
      const race = game,
        course = HOOKS.BUOYS,
        framesLeft = course.limit - race.f;
      const clockX = CW - 710; // (the clock stands in the top right, where the party's chips step away for the race: in the middle it hid the next buoy's ring when the buoy lay north. Round 4)
      drawPanel(clockX - 230, 28, 460, 112);
      ctx.fillStyle = framesLeft < 600 && Math.floor(frame / 15) % 2 ? '#ff8a7a' : '#fff';
      ctx.font = 'bold 60px Nunito, sans-serif';
      ctx.fillText(HOOKS.raceTime(race.f), clockX, 70);
      ctx.fillStyle = frame - (race.hit || -99) < 30 ? '#ffe878' : '#c8d0e8';
      ctx.font = 'bold 30px Nunito, sans-serif';
      ctx.fillText(
        race.next < course.buoys.length ? `Buoy ${race.next + 1} of ${course.buoys.length}` : 'Back through the gate!',
        clockX,
        118,
      );
      if (race.count > 0 || race.f < 40) {
        const countdown = Math.ceil(race.count / 50),
          label = race.count > 0 ? String(countdown) : 'GO!',
          p = race.count > 0 ? (race.count % 50 || 50) / 50 : 1 - race.f / 40; // (p: 1 when a number shows, 0 when it goes)
        ctx.globalAlpha = Math.min(1, p * 4);
        ctx.font = `bold ${Math.round(250 + 60 * (1 - p))}px Nunito, sans-serif`;
        ctx.lineWidth = 16;
        ctx.strokeStyle = '#14182a';
        ctx.strokeText(label, CW / 2, CH * 0.27);
        ctx.fillStyle = race.count > 0 ? '#fff' : '#ffe878';
        ctx.fillText(label, CW / 2, CH * 0.27);
        /* (large and above the rider, not on their head. Round 4) */ ctx.globalAlpha = 1;
      }
    }
    if (gameCard && !game) {
      const card = gameCard,
        alpha = Math.min(1, card.t / 12, (330 - card.t) / 20),
        tier = HOOKS.BUOYS.tiers[card.tier],
        color = ['#ffd84a', '#d8e2f0', '#e09a5a'][card.tier] || '#9aa4bc'; // (about five seconds, over Marisol's words)
      if (++card.t > 330) gameCard = null;
      ctx.globalAlpha = Math.max(0, alpha);
      drawPanel(CW / 2 - 300, 150, 600, 230);
      ctx.fillStyle = '#c8d0e8';
      ctx.font = 'bold 30px Nunito, sans-serif';
      ctx.fillText('ROUTE 6 BUOY RACE', CW / 2, 192);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 76px Nunito, sans-serif';
      ctx.fillText(HOOKS.raceTime(card.frames), CW / 2, 262);
      ctx.fillStyle = color;
      ctx.font = 'bold 40px Nunito, sans-serif';
      ctx.fillText(tier ? `★ ${tier.name.toUpperCase()} ★` : 'NO MEDAL', CW / 2, card.best ? 318 : 330);
      if (card.best) {
        ctx.fillStyle = '#ffe878';
        ctx.font = 'bold 26px Nunito, sans-serif';
        ctx.fillText('NEW BEST!', CW / 2, 362);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  // Corriden's cat (hooks.js CAT): once talked to, it leads along CAT.path while you keep up (looking back while you lag); lose it
  // and it goes home to its lane. At the end of the path it slips under the garden door (hookrun.js catArrive).
  let catRun = null;
  function stepCat() {
    const catPlan = HOOKS.CAT,
      cat = personById('hook_cat');
    if (map.id !== catPlan.map || !cat) {
      catRun = null;
      return;
    }
    if (cat.goal) return;
    const tilesAway = Math.hypot(cat.px - player.x, cat.py - player.y) / T,
      lookBack = () => {
        const toPlayerX = player.x - cat.px,
          toPlayerY = player.y - cat.py;
        cat.face = Math.abs(toPlayerX) > Math.abs(toPlayerY) ? (toPlayerX > 0 ? 'right' : 'left') : toPlayerY > 0 ? 'down' : 'up';
      };
    if (tilesAway > catPlan.lost) {
      catRun = null;
      cat.px = catPlan.home[0] * T + T / 2;
      cat.py = catPlan.home[1] * T + T - 3;
      cat.face = 'down';
      return say(['The Meowth gave up waiting and wandered back to its lane.']);
    }
    if (tilesAway > catPlan.near + (catRun.i >= catPlan.path.length ? 1 : 0)) return lookBack();
    if (catRun.i >= catPlan.path.length) {
      catRun = null;
      lookBack();
      busy = { kind: 'wait' };
      Promise.resolve(hooks.run('catArrive')).finally(() => {
        if (save.flags?.['hook:cat']) people = people.filter((person) => person.id !== 'hook_cat');
        if (busy?.kind === 'wait') busy = null;
      });
      return;
    }
    const [x, y] = catPlan.path[catRun.i++],
      gx = x * T + T / 2,
      gy = y * T + T - 3,
      dx = gx - cat.px,
      dy = gy - cat.py;
    cat.goal = [gx, gy];
    cat.sp = catPlan.sp;
    cat.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  }
  /**
   * One frame of the player's own moving: carried by a lane or a belt, sliding on ice, or steered (wantedDirection). It also
   * crosses map edges, takes warps, hops ledges, pushes boulders, offers to surf and dive, counts steps and starts wild battles.
   */
  function stepPlayer() {
    if (soar) {
      const v = wantedDirection();
      player.moving = false;
      if (v && !soar.busy) soarStep(v);
      return;
    }
    if (steamJump()) return;
    const under = laneDir(tileOf(player.x), tileOf(player.y)) || map.at(tileOf(player.x), tileOf(player.y));
    if (PUSH[under] && !(under === 'v' && !laneDir(tileOf(player.x), tileOf(player.y)))) {
      // (a 'v' tile is Cinderhorn's and Highcrest's ground, not a belt: it carried you south)   // carried along: no steering until the lane ends or something stops you
      const [dx, dy] = PUSH[under],
        speed = 1.8,
        nx = player.x + dx * speed,
        ny = player.y + dy * speed;
      if (!blockedAt(nx, ny)) {
        player.x = nx;
        player.y = ny;
        player.moving = true;
        player.dist += speed;
        player.face = dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down';
        afterMove();
        return;
      }
    }
    const onIce = under === 'i';
    if (onIce && player.slide) {
      // sliding on ice: no steering until it ends
      const slideX = player.x + player.slide.x * 2.2,
        slideY = player.y + player.slide.y * 2.2;
      if (!blockedAt(slideX, slideY)) {
        player.x = slideX;
        player.y = slideY;
        player.moving = true;
        player.dist += 2.2;
        const tile = [tileOf(player.x), tileOf(player.y)];
        if (tile[0] !== player.tile[0] || tile[1] !== player.tile[1]) {
          player.tile = tile;
          const warp = map.warpAt(tile[0], tile[1]);
          if (warp) {
            player.slide = null;
            return warpTo(warp.to, warp.tx, warp.ty, warp.face);
          }
        }
        return;
      }
      player.slide = null;
    }
    if (!onIce) player.slide = null;
    const steer = wantedDirection();
    player.moving = false;
    if (!steer) return;
    if (onIce && !player.slide) {
      const alongX = Math.abs(steer.x) > Math.abs(steer.y);
      player.slide = alongX ? { x: Math.sign(steer.x), y: 0 } : { x: 0, y: Math.sign(steer.y) };
    }
    const canBike = save.bag?.bicycle > 0 && bikeOk();
    if (riding && (!canBike || player.surf)) riding = false; // (off the bike indoors, in a cave, on the water)   // (the Bicycle: running is twice as fast outdoors)
    // (riding a Pokémon, Sondre 2026-12-19: "Movement speed based on the pokemon's speed": from the species' base Speed, so a run
    //  goes the same every time; land and the Cloudway 2.0 (running) at 50 or less up to 3.5 at 130, the bike being 3.2; the water 1.5 to 2.4)
    const landKey = mountKey('land'),
      flyKey = map.biome === 'sky' && rideArt && rideSheet(carrier('flying')) ? carrier('flying') : null,
      swimKey = player.surf && rideArt && rideSheet(carrier('water')) ? carrier('water') : null;
    const sp0 =
      (player.surf
        ? swimKey
          ? rideSpeed(swimKey, SURF, 2.4)
          : SURF
        : flyKey
          ? rideSpeed(flyKey, RUN, 3.5)
          : landKey
            ? rideSpeed(landKey, RUN, 3.5)
            : riding && canBike
              ? RUN * 1.6
              : wantRun()
                ? canBike && !bikeOff
                  ? RUN * 1.6
                  : RUN
                : WALK) * Math.min(1, Math.hypot(steer.x, steer.y));
    player.wantSp = sp0 / (player.surf ? SURF : WALK);
    const speed = dnHide && player.wantSp <= 1.05 && dnDist() <= DEXNAV.sneak ? sp0 * 0.5 : sp0; // (the DexNav: near its hidden Pokémon walking slows to a creep)   // (riding: Use the Bicycle in the bag; Discord 2026-12-02, TheSwift: the bike seemed not to work, it only sped up a held Run)
    player.face = Math.abs(steer.x) > Math.abs(steer.y) * 1.05 ? (steer.x > 0 ? 'right' : 'left') : steer.y > 0 ? 'down' : 'up';
    // off an edge: the next map (map.north/south/east/west), or lines saying why not
    // (the feet's box, not the foot point, meets the edge: with the point the box hit the border first and no edge was ever crossed on foot)
    const aheadY = player.y + steer.y * speed,
      aheadX = player.x + steer.x * speed;
    const edge =
      steer.y < 0 && aheadY - FOOT.up < 1
        ? 'north'
        : steer.y > 0 && aheadY + FOOT.down > map.h * T - 1
          ? 'south'
          : steer.x < 0 && aheadX - FOOT.w < 1
            ? 'west'
            : steer.x > 0 && aheadX + FOOT.w > map.w * T - 1
              ? 'east'
              : null;
    if (edge && map[edge]) {
      const link = map[edge];
      if (Array.isArray(link)) {
        if (player.told !== edge) {
          player.told = edge;
          say(link);
        }
        return;
      }
      if (link.needStarter && !save.starter) {
        noPokemon();
        return;
      } // (the road out of town: not without a Pokémon)
      // an edge that needs something: a field move (the Sky Saddle off Mistral's cliff) or badges (the Victory Road gate)
      const onLentCloud = link.needs === 'fly' && !canField('fly') && isLentCloud(),
        isLacking = (link.needs && !canField(link.needs) && !onLentCloud) || (link.badges && (save.badges?.length || 0) < link.badges);
      if (isLacking) {
        if (player.told !== edge) {
          player.told = edge;
          say(link.lines || ["You can't go that way yet."]);
        }
        return;
      }
      if (link.beaten && [].concat(link.beaten).some((id) => !save.beaten?.[id])) {
        if (player.told !== edge) {
          player.told = edge;
          say(link.notYet || ["You can't go that way yet."]);
        }
        return;
      } // (an edge after a battle: Wren before the Cloudway)
      if (capped(link.to)) {
        if (player.told !== edge) {
          player.told = edge;
          capSay();
        }
        return;
      } // (the playtest's cap)
      if (onLentCloud) {
        busy = { kind: 'wait' };
        sayP([
          'No Flying-type travels with you any more...',
          "The Sky Saddle stirs in the wind. A small cloud drifts up to the cliff's edge and waits.",
          '{player} climbed onto the cloud!',
        ]).then(() => {
          busy = null;
          goEdge(edge, link);
        });
        return;
      }
      return goEdge(edge, link);
    }
    const fromX = player.x,
      fromY = player.y;
    const nx = player.x + steer.x * speed;
    if (!blockedAt(nx, player.y)) player.x = nx;
    else if (!steer.y) nudge('y', Math.sign(steer.x), speed);
    const ny = player.y + steer.y * speed;
    if (!blockedAt(player.x, ny)) player.y = ny;
    else if (!steer.x) nudge('x', Math.sign(steer.y), speed);
    const moved = Math.hypot(player.x - fromX, player.y - fromY);
    player.moving = moved > 0.05;
    player.dist += moved;
    distSinceSave += moved;
    player.stuckT = player.moving ? 0 : (player.stuckT || 0) + 1;
    if (player.stuckT > 60 && feetBlocked()) unstick();
    if (!player.moving) {
      const [dx, dy] = DIRV[player.face],
        tx = tileOf(player.x + dx * (FOOT.w + 3)),
        ty = tileOf(player.y + dy * (dy < 0 ? FOOT.up + 3 : FOOT.down + 3)),
        tileChar = map.at(tx, ty),
        sign = map.signAt(tx, ty);
      if (sign && isLockedDoor(tx, ty) && player.told !== `${tx},${ty}`) {
        player.told = `${tx},${ty}`;
        say(sign.text);
      } else if (WATER.has(tileChar) && !player.surf && player.told !== 'water') {
        player.told = 'water';
        if (canField('surf') && healthy().length) {
          busy = { kind: 'wait' };
          yesNo('The water is calm and deep. Surf on it?').then((agreed) => {
            busy = null;
            if (agreed) {
              player.surf = true;
              player.x += dx * 12;
              player.y += dy * 12;
            }
          });
        } else if (save.bag?.surfsaddle > 0 && hasBadge(FIELD_BADGE.surf)) {
          busy = { kind: 'wait' };
          sayP(['The water is calm and deep.', 'A Water-type partner that can still battle could Surf across it.']).then(() => {
            busy = null;
          });
        }
      } // (said, not silent: a player on the far side of Sparkfield's river with no Water-type left was stuck with no word why, forum 2026-12-18)
      else if (tileChar === 'L' && dy > 0) {
        player.y += T + 4;
        player.dist += 16;
      } // a ledge: hop down
      else if (boulders.has(`${tx},${ty}`)) {
        // Strength: lean on a boulder a moment and it moves (the Smash Glove with the Thicket Badge)
        if (!canField('smash')) {
          if (player.told !== 'boulder') {
            player.told = 'boulder';
            say(['A huge boulder. If only you were strong enough to push it...']);
          }
        } else if (++player.pushT > 14) {
          player.pushT = 0;
          const to = pushTarget(map, boulders, tx, ty, dx, dy, (x, y) => !!personAt(x, y) || !!itemAt(x, y));
          if (to) {
            boulders.delete(`${tx},${ty}`);
            boulders.add(`${to[0]},${to[1]}`);
            shakeT = Math.max(shakeT, 6);
            try {
              playSfx('og11_thud', 0.5);
            } catch {}
          }
        }
      }
      return;
    }
    if (
      player.told === 'water'
        ? moved > 0 && !WATER.has(map.at(tileOf(player.x + DIRV[player.face][0] * 10), tileOf(player.y + DIRV[player.face][1] * 8)))
        : (player.told && !String(player.told).match(/^(north|south|east|west)$/)) ||
          (player.told && moved > 0 && player.y > 20 && player.y < map.h * T - 20 && player.x > 20 && player.x < map.w * T - 20)
    )
      player.told = null;
    const tile = [tileOf(player.x), tileOf(player.y)];
    if (tile[0] !== player.tile[0] || tile[1] !== player.tile[1]) {
      player.tile = tile;
      save.steps++;
      if (save.repel > 0 && !--save.repel) {
        persist();
        say(["The Repel's effect wore off."]);
      }
      if (player.padLock && player.padLock !== `${tile[0]},${tile[1]}`) player.padLock = null;
      if (player.surf && !WATER.has(map.at(tile[0], tile[1]))) player.surf = false; // stepped ashore
      ventSwitch(tile);
      stageStep(tile);
      stoneStep(tile);
      if (vineSnap(tile)) return;
      if (padStep(tile)) return;
      const warp = map.warpAt(tile[0], tile[1]);
      if (
        warp &&
        ((warp.needs && !canField(warp.needs) && !(warp.needs === 'fly' && isLentCloud())) ||
          (warp.badges && (save.badges?.length || 0) < warp.badges) ||
          beatenShut(warp) ||
          (warp.flag && !save.flags?.[warp.flag]))
      ) {
        player.y -= DIRV[player.face][1] * 6;
        player.x -= DIRV[player.face][0] * 6;
        return say(warp.lines || ["You can't go that way yet."]);
      }
      if (warp && (warp.mound || warp.ladder)) {
        try {
          playSfx(warp.mound ? 'aa12pc_lift_rumble' : 'e18_whoosh', 0.4);
        } catch {}
        setTimeout(
          () =>
            say(
              warp.mound
                ? ['{player} burrowed into the dig mound... and came up through the sand on a ledge above!']
                : ["{player} climbed Dale's rope ladder up to the ledge above!"],
            ),
          500,
        );
      } // (Thornwick Gym: a dig mound lifts you to a fixed spot above)
      if (warp) return warpTo(warp.to, warp.tx, warp.ty, warp.face);
      if (map.at(tile[0], tile[1]) === 'h' && player.surf && !game && canField('dive') && map.dive) {
        busy = { kind: 'wait' };
        yesNo('The sea is dark and deep here. Dive?').then((agreed) => {
          busy = null;
          if (agreed) {
            const dk = (MAPS[map.dive.to]?.scaledBy || 1) / (map.scaledBy || 1);
            warpTo(map.dive.to, map.dive.tx ?? Math.floor(tile[0] * dk), map.dive.ty ?? Math.floor(tile[1] * dk), 'down');
          }
        });
        return;
      } // (dk: Route 6 is spaced out 1.25x, the reef below is not: the same spot, in the reef's tiles)
      if (!game && sight()) return; // (no trainer spots you mid-race)
      const stepHook = hooks.stepAt(map, tile[0], tile[1]);
      if (stepHook && !player.surf) {
        busy = { kind: 'wait' };
        Promise.resolve(hooks.step(stepHook)).finally(() => {
          if (busy?.kind === 'wait') busy = null;
        });
        return;
      } // (the mushroom ring: stepping in runs it, hookrun.js)
    }
    const kind = game ? null : player.surf ? 'surf' : ENC_TILE[map.at(tile[0], tile[1])]; // (no wild Pokémon mid-race)
    if (ventCheck()) return;
    if (kind && map.area) {
      grassDist += moved;
      if (grassDist >= GRASS_STEP) {
        grassDist -= GRASS_STEP;
        grassSteps++;
        if (!save.party.length && kind === 'grass') return noPokemon();
        const area = world.AREAS?.[map.area],
          mirror = kind === 'grass' && HOOKS.mirrorOn(save.flags, map.id),
          rate = (area?.rate ?? 0.1) * (mirror ? HOOKS.RING.rate : 1); // (mirror: Glimmer Glade's mirror side, hooks.js RING)
        if (silent()) {
          if (!silentTold) {
            silentTold = true;
            return say(world.SILENT[map.area].lines);
          }
        } else if (
          area?.[kind]?.length &&
          grassSteps > SAFE_STEPS &&
          !(save.repel > 0) &&
          Math.random() < rate * (kind === 'surf' ? 0.6 : 1) &&
          healthy().length
        ) {
          if (mirror) {
            grassSteps = 0;
            grassDist = 0;
            busy = { kind: 'wait' };
            Promise.resolve(hooks.mirrorWild()).then((ok) => {
              if (busy?.kind === 'wait') busy = null;
              if (!ok && !busy) encounter(map.area, kind);
            });
            return;
          } // (one of its rare Fairies, the server checks)
          return encounter(map.area, kind);
        } // (a Repel keeps the hidden ones away)
      }
    }
    if (distSinceSave >= 16 * T) persist();
  }
  // fire vents ('!', Emberfall's gym): each row flares on its own beat; stepping on a burning one sends you back to the door
  const ventHot = (tx, ty) => map.at(tx, ty) === '!' && Math.floor((frame + ty * 37) / 80) % 2 === 0;
  /**
   * After a step: a fall through swirling sand or an open pit (to the floor below), or a trap tile or a burning vent (back to the
   * start of the stage, else the door). True when it took over.
   */
  function ventCheck() {
    if (map.fallTo && !busy && (map.at(tileOf(player.x), tileOf(player.y)) === '%' || pitOpenAt(tileOf(player.x), tileOf(player.y))))
      return sinkFall(tileOf(player.x), tileOf(player.y)); // (Thornwick Gym: down to the floor below)
    const trap = map.at(tileOf(player.x), tileOf(player.y)) === '%'; // a snapping vine (Fenmoor) or swirling sand (Thornwick): down and back to the door
    if ((!trap && !ventHot(tileOf(player.x), tileOf(player.y))) || busy) return false;
    // the soft fail (POST_GYM3.md section 4): back to the start of the stage you are in, else to the door
    const gymStage = stageAt(tileOf(player.x), tileOf(player.y)),
      door = (map.warps || []).find((warp) => map.at(warp.x, warp.y) === 'D'),
      to = gymStage ? gymStage.start : door && [door.x, door.y - 1];
    player.slide = null;
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        if (to) {
          player.x = to[0] * T + T / 2;
          player.y = to[1] * T + T - 3;
          player.tile = [to[0], to[1]];
          player.face = 'up';
          followStep(true);
        }
      },
    };
    setTimeout(
      () =>
        say(
          trap
            ? map.trapLines || ['Whoa! You fell through to the floor below!']
            : gymStage
              ? ['Ouch! The flames pushed you back!']
              : ['Ouch! The flames pushed you back to the door!'],
        ),
      500,
    );
    return true;
  }
  // a gym's stages: the one a tile is in, and the furthest reached (a save flag, for the guide's hints)
  const stageAt = (x, y) =>
    (map.stages || []).find(
      (gymStage) => x >= gymStage.x && x < gymStage.x + gymStage.w && y >= gymStage.y && y < gymStage.y + gymStage.h,
    ) || null;
  const stageReached = () => +(save?.flags?.['stage:' + map.id] || 0);
  function stageStep([x, y]) {
    if (!map.stages) return;
    const stageIndex = map.stages.indexOf(stageAt(x, y));
    if (stageIndex > 0 && stageIndex > stageReached()) {
      save.flags['stage:' + map.id] = stageIndex;
      persist();
    }
  }
  /** After being carried (a lane or a belt): what a new tile does (a stage, a warp, a vent, a pad) and whether a trainer sees you. */
  function afterMove() {
    const tile = [tileOf(player.x), tileOf(player.y)];
    if (tile[0] === player.tile[0] && tile[1] === player.tile[1]) return;
    player.tile = tile;
    stageStep(tile);
    const warp = map.warpAt(tile[0], tile[1]);
    if (warp) return warpTo(warp.to, warp.tx, warp.ty, warp.face);
    ventSwitch(tile);
    padStep(tile);
    sight();
  }
  // Fenmoor Gym (map.vines, web/adventure/maps.js): a brown vine snaps under you and you drop to the same spot on the floor below
  function vineSnap([tx, ty]) {
    const vineId = map.vineTiles?.get(`${tx},${ty}`);
    if (!vineId || vineOn[vineId] || busy) return false;
    const to = map.fallTo,
      lines = map.fallLines || ['SNAP! The vine gave way!'];
    player.slide = null;
    shakeT = Math.max(shakeT, 12);
    try {
      playSfx('aa12b_jaw_snap', 0.5);
    } catch {}
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        enter(to, tx, ty, 'down');
        persist();
      },
    };
    setTimeout(() => say(lines), 500);
    return true;
  }
  // Thornwick Gym: swirling sand ('%', or a pit a pressure stone opened) swallows you and drops you to the same spot on map.fallTo
  function sinkFall(tx, ty) {
    const lines = map.fallLines || ['The sand swirled and swallowed you!'];
    player.slide = null;
    player.sink = frame;
    shakeT = Math.max(shakeT, 10);
    try {
      playSfx('aa12b_sand_funnel', 0.5);
    } catch {}
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        enter(map.fallTo, tx, ty, 'down');
        persist();
      },
    };
    setTimeout(() => say(lines), 500);
    return true;
  }
  // a pressure stone (map.stones) opens its pits the first time it is stepped on; a switch-stone (map.switches) takes only when the one
  // before it has, and the last raises the bridge
  const MARKS = ['one mark', 'two marks', 'three marks', 'four marks'];
  function stoneStep([tx, ty]) {
    const stoneIndex = (map.stones || []).findIndex((stone) => stone.x === tx && stone.y === ty);
    if (stoneIndex >= 0) {
      if (stoneOpen(stoneIndex)) return;
      save.flags[`${map.id}:stone${stoneIndex}`] = true;
      map.stones[stoneIndex].opened = frame;
      shakeT = Math.max(shakeT, 14);
      persist();
      try {
        playSfx('og11_thud', 0.5);
        setTimeout(() => playSfx('ap28mb_rc_crumble', 0.45), 350);
      } catch {}
      say(['Clunk! The plain stone sank under your feet...', 'Somewhere in the gym, the sand began to swirl!']);
      return;
    }
    const switchIndex = (map.switches || []).findIndex((plate) => plate.x === tx && plate.y === ty),
      downCount = switchesDown();
    if (switchIndex < 0 || switchIndex < downCount) return;
    try {
      playSfx('og11_thud', 0.5);
    } catch {}
    const plateText = map.switchText; // (Ironvale Gym: blue plates and a drawbridge, map.switchText; Thornwick's switch-stones otherwise)
    if (switchIndex > downCount) {
      map.switches[switchIndex].bounced = frame;
      say([
        plateText
          ? `Click... Plate ${plateText.marks[switchIndex]} ${plateText.bounce}.`
          : `Clunk... The stone with ${MARKS[switchIndex]} sank, then rose right back up.`,
        'It must not be its turn yet.',
      ]);
      return;
    }
    save.flags[`${map.id}:switch${switchIndex}`] = true;
    map.switches[switchIndex].pressed = frame;
    shakeT = Math.max(shakeT, 8);
    persist();
    const took = plateText
      ? `Click! Plate ${plateText.marks[switchIndex]} ${plateText.stay}.`
      : `Clunk! The stone with ${MARKS[switchIndex]} sank into the ledge and stayed down.`;
    if (switchIndex < map.switches.length - 1) return say([took, `(${switchIndex + 1} of ${map.switches.length})`]);
    shakeT = Math.max(shakeT, 40);
    try {
      setTimeout(() => playSfx('d18th_rock_rise', 0.6), 300);
    } catch {}
    say([took, plateText ? plateText.last : 'RUMBLE... The stone bridge rose up out of the sand!']);
  }
  // a bell flower (map.bells): ringing it swaps the colours of the vines it names
  function ringBell(bell) {
    for (const vineId of bell.swap) vineOn[vineId] = !vineOn[vineId];
    bell.rang = frame;
    shakeT = Math.max(shakeT, 6);
    try {
      playSfx('e18_chime', 0.5);
    } catch {}
  }
  // a sluice wheel (Saltreach Gym, map.wheels): turning it fills the basins it names that are low and drains the ones that are high
  function turnWheel(wheel) {
    for (const poolId of wheel.pools) poolHigh[poolId] = !poolHigh[poolId];
    wheel.turned = frame;
    shakeT = Math.max(shakeT, 8);
    try {
      playSfx('og11_thud', 0.4);
    } catch {}
    say([
      `{player} turned the ${wheel.great ? 'great valve' : 'sluice wheel'}!`,
      ...wheel.pools.map((poolId) => `The ${poolId} basin ${poolHigh[poolId] ? 'is filling up to the brim!' : 'is draining away!'}`),
    ]);
  }
  // a vent in the clouds (map.vents): stepping on it flips the fans it points at
  function ventSwitch([tx, ty]) {
    const vent = (map.vents || []).find((candidate) => candidate.x === tx && candidate.y === ty);
    if (!vent) return;
    for (const fanId of vent.flip) fanOn[fanId] = !fanOn[fanId];
    shakeT = Math.max(shakeT, 10);
    try {
      playSfx('aa12pb_sky_boom', 0.25);
    } catch {}
  }
  // a teleport pad (map.pads [{ x, y, tx, ty }]): a flash and you stand on its partner
  function padStep([tx, ty]) {
    const pad = (map.pads || []).find((candidate) => candidate.x === tx && candidate.y === ty);
    if (!pad || player.padLock === `${tx},${ty}`) return false;
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        player.x = pad.tx * T + T / 2;
        player.y = pad.ty * T + T - 3;
        player.tile = [pad.tx, pad.ty];
        player.padLock = `${pad.tx},${pad.ty}`;
        followStep(true);
      },
    };
    return true;
  }
  /**
   * Blocked going straight: slips up to 1 px a frame along axis towards a gap within 6 px (the + side tried first), so the
   * corner of a wall does not stop the feet.
   */
  function nudge(axis, dir, speed) {
    for (const side of [1, -1])
      for (let step = 1; step <= 6; step++) {
        const x = axis === 'y' ? player.x + dir * speed : player.x + side * step,
          y = axis === 'y' ? player.y + side * step : player.y + dir * speed;
        if (!blockedAt(x, y)) {
          if (axis === 'y') player.y += side * Math.min(speed, 1);
          else player.x += side * Math.min(speed, 1);
          return;
        }
      }
  }
  // the playtest's cap (web/adventure/cap.js): the server names it; a map past it is closed (a warp, an edge, Fly)
  let capName = null,
    capSet = null;
  const capped = (to) => {
    if (!capName) return false;
    capSet ||= capMaps(MAPS, capName);
    return !!capSet && !capSet.has(to);
  };
  const capSay = () => say(CAPS[capName]?.closed || ['The way on is closed for now.']);
  /** Fades out, enters map to at (tx, ty) and saves; a map past the playtest's cap stays closed. */
  function warpTo(to, tx, ty, face) {
    if (capped(to)) {
      capSay();
      return;
    }
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        enter(to, tx, ty, face);
        persist();
      },
    };
  }
  function goEdge(edge, link) {
    // walk off one edge onto the matching edge of the next map
    const nextMap = MAPS[link.to];
    if (!nextMap) return;
    const tx = tileOf(player.x),
      ty = tileOf(player.y);
    let nx = edge === 'east' ? 0 : edge === 'west' ? nextMap.w - 1 : Math.max(0, Math.min(nextMap.w - 1, tx + (link.dx || 0)));
    let ny = edge === 'south' ? 0 : edge === 'north' ? nextMap.h - 1 : Math.max(0, Math.min(nextMap.h - 1, ty + (link.dy || 0)));
    // (a wider opening on this side than on the next map's, e.g. a spaced-out map beside one that isn't: land on the nearest
    // open tile of the next map's edge, however far along it is, never inside a tree)
    const cannotLand = (x, y) => nextMap.solid(x, y) || (WATER.has(nextMap.at(x, y)) && !player.surf); // (never into water on foot: Rustvein's west edge landed in Ironvale's river with no way ashore, found by the playthrough 2026-11-30)
    if (cannotLand(nx, ny)) {
      const isAlongX = edge === 'north' || edge === 'south',
        length = isAlongX ? nextMap.w : nextMap.h,
        origin = isAlongX ? nx : ny;
      for (let offset = 1; offset < length; offset++) {
        const before = origin - offset,
          after = origin + offset;
        if (before >= 0 && !cannotLand(isAlongX ? before : nx, isAlongX ? ny : before)) {
          if (isAlongX) nx = before;
          else ny = before;
          break;
        }
        if (after < length && !cannotLand(isAlongX ? after : nx, isAlongX ? ny : after)) {
          if (isAlongX) nx = after;
          else ny = after;
          break;
        }
      }
    }
    warpTo(link.to, nx, ny, player.face);
  }
  const healthy = () => (save?.party || []).filter((mon) => mon.hp > 0);

  // ---------------------------------------------------------------- talking, trainers, scenes
  /**
   * A pressed, the first that applies: talk to the person in front (or across a counter), pick up an item, a word with the
   * follower, an area hook's spot, a bell, a wheel, a sign, fishing, or cutting a tree or smashing a rock.
   */
  function interact() {
    if (soar) {
      land();
      return;
    } // (flying freely: A comes down)
    const [dx, dy] = DIRV[player.face],
      tx = tileOf(player.x + dx * 11),
      ty = tileOf(player.y - 3 + dy * 11);
    // the nearest person in front of you by body, not by tile: people block by their body (11 px each side, 13 above, 12 below), so
    // you stop 22-25 px away, and a tile test a fixed 11 px ahead missed them whenever a tile edge fell in between (often side-on, or a
    // wanderer between tiles): A did nothing
    const ahead = people
      .map((person) => {
        const toX = person.px - player.x,
          toY = person.py - player.y,
          along = toX * dx + toY * dy,
          across = Math.abs(toX * dy) + Math.abs(toY * dx);
        return { q: person, along, across };
      })
      .filter((entry) => entry.along > 2 && entry.along < 31 && entry.across < 16)
      .sort((a, b) => a.along - b.along)[0]?.q;
    const far = personAt(tileOf(player.x + dx * 43), tileOf(player.y - 3 + dy * 43)); // (a clerk or nurse behind a two-tile-deep counter: the Mart's)
    const person =
      ahead ||
      personAt(tx, ty) ||
      personAt(tileOf(player.x + dx * 27), tileOf(player.y - 3 + dy * 27)) ||
      (far?.D?.shop || far?.D?.heal || far?.D?.bpShop || far?.D?.frontier ? far : null); // (across a counter; the Frontier's desks too)
    if (person?.wildMon) return void touchWild(person);
    if (person) return talk(person);
    const item = itemAt(tx, ty) || itemAt(tileOf(player.x), tileOf(player.y));
    if (item) {
      busy = { kind: 'wait' };
      // (advPickup: the server puts the item in the bag; the save that comes back has it picked)
      sendMsg({ t: 'advPickup', id: pickId(item), item: item.item, n: item.n || 1 });
      waitSave().then(() => {
        busy = null;
        if (picked(item))
          gotItem(
            item.item,
            item.n || 1,
            `{player} found ${world.ITEMS?.[item.item]?.name || item.item}${(item.n || 1) > 1 ? ` ×${item.n}` : ''}!`,
          );
      });
      return;
    }
    if (follow.key && Math.hypot(follow.x - (player.x + dx * 12), follow.y - (player.y + dy * 12)) < 10) {
      const followerMon = (save.party || []).find((mon) => mon.key === follow.key);
      return say([
        [
          `${monName(followerMon)} is happy to be walking with you!`,
          `${monName(followerMon)} sniffs the air. It looks excited!`,
          `${monName(followerMon)} gives you a big smile.`,
          `${monName(followerMon)} is keeping a close eye on the tall grass.`,
        ][Math.floor(Math.random() * 4)],
      ]);
    }
    const hookSpot = hooks.spotAt(map, tx, ty);
    if (hookSpot) {
      busy = { kind: 'wait' };
      Promise.resolve(hooks.spot(hookSpot)).finally(() => {
        if (busy?.kind === 'wait') busy = null;
      });
      return;
    } // (an area hook: hookrun.js)
    const bell = (map.bells || []).find((spot) => spot.x === tx && spot.y === ty);
    if (bell) return ringBell(bell);
    const wheel = (map.wheels || []).find((spot) => spot.x === tx && spot.y === ty);
    if (wheel) return turnWheel(wheel);
    const sign = map.signAt(tx, ty);
    if (sign) {
      if (sign.berry) return berryTree(sign);
      if (sign.heal) return homeHeal(sign);
      if (sign.pc) return pcBox(sign);
      if (sign.pylon) return pylonSign(sign);
      return say(sign.text);
    }
    const tileChar = map.at(tx, ty),
      key = `${map.id}:${tx},${ty}`;
    if (
      'wqh'.includes(tileChar) &&
      !player.surf &&
      map.biome !== 'underwater' &&
      (world.SIDE?.RODS || []).some((rodId) => save.bag?.[rodId] > 0)
    )
      return fish();
    if ((tileChar === 't' || tileChar === 'R') && !cleared.has(key)) {
      const fieldMove = tileChar === 't' ? 'cut' : 'smash',
        what = tileChar === 't' ? 'This tree looks like it can be cut down.' : 'A big boulder. It looks like it could be smashed.';
      if (!canField(fieldMove))
        return say([
          what,
          tileChar === 't' ? 'If only you had something sharp, like a Leaf Cutter...' : 'If only you had a Smash Glove...',
        ]);
      busy = { kind: 'wait' };
      yesNo(`${what} Use the ${tileChar === 't' ? 'Leaf Cutter' : 'Smash Glove'}?`).then((agreed) => {
        busy = null;
        if (agreed) {
          cleared.add(key);
          art.items = art.items.filter((artItem) => !(artItem.tile === key));
        }
      });
    }
  }
  // lines that change with the story (docs/adventure/WORLD_LIFE.md): D.says [{ if: { badges, flag, not, beaten, has }, lines }],
  // the last entry that matches wins; a show-me quest's need (D.give.need: { mon | type }) is checked against the party
  const meets = (condition) =>
    !condition ||
    ((condition.badges == null || (save.badges?.length || 0) >= condition.badges) &&
      (!condition.flag || save.flags?.[condition.flag]) &&
      (!condition.not || !save.flags?.[condition.not]) &&
      (!condition.beaten || save.beaten?.[condition.beaten]) &&
      (!condition.has || save.bag?.[condition.has] > 0) &&
      (!condition.undone || threadUndone(save.flags, condition.undone)) &&
      (!condition.symbol || hasSymbol())); // (undone: 'pylons' | 'stones' | 'caravan' still unfinished: rumours, secrets.js)
  const hasSymbol = () => Object.keys(save?.flags || {}).some((flag) => flag.startsWith('symbol:')); // (a Frontier symbol: server/frontier.mjs)
  const linesFor = (data) => {
    let lines = data.lines;
    for (const variant of data.says || []) if (meets(variant.if)) lines = variant.lines;
    return lines;
  };
  const hasNeed = (need) =>
    !need ||
    (((!need.mon && !need.type) ||
      (save.party || []).some(
        (mon) =>
          (need.mon && (mon.key === need.mon || mon.key.replace(/[A-Z].*$/, '') === need.mon)) ||
          (need.type && roster?.[mon.key]?.types?.includes(need.type)),
      )) &&
      (!need.beaten || !!save.beaten?.[need.beaten]) &&
      (!need.item || save.bag?.[need.item] > 0) &&
      (!need.symbol || hasSymbol()) &&
      (!need.badge || !!save.badges?.includes(need.badge))); // (also: a trainer beaten first, an item carried)
  /**
   * Talking to a person, by what their data offers, the first that applies: a trainer (a battle, a rematch, the League again), a
   * scene, a legendary, a nurse, a clerk, the ferry, the Frontier's desks and Exchange, an area hook, a move tutor, the Day-Care,
   * a gym guide, else their lines and their gift.
   */
  async function talk(person) {
    person.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[player.face];
    const data = person.D,
      who = person.trainer ? `${data.cls || ''} ${data.name || ''}`.trim() : data.name || null;
    busy = { kind: 'wait' };
    try {
      if (person.trainer) {
        // after the Hall of Fame, a gym leader offers a rematch with a far stronger team (POST_GYM3.md step 11)
        // and the Elite Four and the Champion again, in order, ten levels up (the server keeps the round)
        const LEAGUE = ['elite_petra', 'elite_morrow', 'elite_bryn', 'elite_ottilie', 'champion_calder'],
          leagueIndex = LEAGUE.indexOf(person.id);
        if (save.beaten[person.id] && save.flags.hallOfFame && leagueIndex >= 0) {
          if (save.flags['league2:' + person.id]) {
            await sayP(data.after || ['Go on. The next room is waiting.'], who);
            return;
          }
          if (LEAGUE.slice(0, leagueIndex).some((id) => !save.flags['league2:' + id])) {
            // (skipped someone this round: back to the lobby, never stuck in a hall with no way out)
            await sayP(
              [
                leagueIndex === 4
                  ? 'A Champion faces the Elite Four first. Every time.'
                  : 'The League is fought in order, Champion. Start with Petra.',
                'The guards will see you back down to the lobby.',
              ],
              who,
            );
            warpTo('crownspire', 15, 3, 'down');
            return;
          }
          await sayP(
            [
              leagueIndex === 4
                ? 'You came back through all four of them. Good.'
                : 'Back again, Champion? We have trained since you passed.',
              'This time, we hold nothing back.',
            ],
            who,
          );
          if (await yesNo('Battle again?')) {
            if (!healthy().length) {
              await sayP(['You have no Pokémon that can fight! Come back later.'], who);
              return;
            }
            await sayP(['Back for more? Here I come!'], who);
            persist();
            busy = { kind: 'flash', t: 0, trainer: person.id, rematch: true, asked: false };
          }
          return;
        }
        // any other beaten trainer, from Gym 3 on: again, as often as you like, once you have left and come back (web/adventure/rematch.js)
        const tier = tierOf(save),
          leader = Object.values(world.GYMS || {}).some((gym) => gym.leader === person.id);
        if (save.beaten[person.id] && tier >= 1 && leagueIndex < 0 && !data.partner) {
          if (foughtHere.has(person.id)) {
            await sayP(
              [...(data.after || data.lose || ['...']).slice(0, 1), "Let me rest up. Come back another time and we'll go again!"],
              who,
            );
            return;
          }
          const greeting =
            tier === 4 && leader
              ? ["The Champion, back in my gym! I've been training too.", "How about it? A rematch, with everything I've got?"]
              : leader
                ? ['Back for another go? My team has grown since our last battle.', 'Want to see?']
                : [`Hey, it's you again! My team is ${TIER_NAME[tier]} now.`, 'How about a rematch?'];
          await sayP(greeting, who);
          if (await yesNo('Battle again?')) {
            if (!healthy().length) {
              await sayP(['You have no Pokémon that can fight! Come back later.'], who);
              return;
            }
            await sayP(['Back for more? Here I come!'], who);
            foughtHere.add(person.id);
            persist();
            busy = { kind: 'flash', t: 0, trainer: person.id, rematch: true, asked: false };
          }
          return;
        }
        if (save.beaten[person.id]) await sayP(data.after || data.lose || ['...'], who);
        else await trainerBattle(person);
        return;
      }
      if (person.scene) {
        busy = null;
        await runScene(person.scene, person);
        return;
      }
      if (person.legend) {
        await sayP(person.lines || [`${nameOf(person.legend.key)} looks at you. The air crackles with power!`], null);
        if (!healthy().length) {
          await sayP(['...But your Pokémon are in no shape to battle.']);
          return;
        }
        busy = null;
        persist();
        busy = { kind: 'flash', t: 0, legend: person.id, asked: false };
        return;
      }
      if (data.heal) {
        await sayP(linesFor(data) || ['Welcome to the Pokémon Center!', 'Let me heal your Pokémon.'], who);
        const before = partySnap();
        sendMsg({ t: 'advHeal', at: { map: map.id, x: tileOf(player.x), y: tileOf(player.y) } });
        await waitSave();
        const hideCard = healCard(before);
        areaJingle('heal');
        await hideCard.done;
        await sayP(['Your Pokémon are fighting fit!', 'We hope to see you again!'], who);
        hideCard();
        return;
      }
      if (data.shop) {
        await sayP(data.lines || ['Welcome! How may I help you?'], who);
        await ensureMenu();
        if (menu?.shop) await menu.shop(data.shop);
        else toast('The shop is not open yet.');
        return;
      }
      // the Battle Frontier on Farwind Isle (server/frontier.mjs): the ferry both ways, the Tower's desk, the Exchange (BP)
      if (data.ferry) {
        await sayP(linesFor(data), who);
        if (data.ferry.need && !save.flags?.[data.ferry.need]) return;
        if (!(await yesNo(data.ferry.ask || 'Set sail?'))) return;
        const destMap = MAPS[data.ferry.to],
          ferryNpc = destMap?.npcs?.find((npc) => npc.id === data.ferry.at);
        if (!destMap) return;
        await sayP(['All aboard! The sails fill with wind...']);
        busy = null;
        warpTo(destMap.id, ferryNpc ? ferryNpc.x - 1 : (destMap.fly?.x ?? 1), ferryNpc ? ferryNpc.y : (destMap.fly?.y ?? 1), 'left');
        return;
      }
      if (data.frontier) {
        await towerDesk(who, data.frontier);
        return;
      }
      if (data.bpShop) {
        await sayP(data.lines || ['Welcome to the Exchange!'], who);
        await ensureMenu();
        if (menu?.shop) await menu.shop(data.bpShop, { bp: true });
        return;
      }
      if (data.hook) return await hooks.npc(person, who); // (an area hook's person: hookrun.js)
      if (data.tutor) return await tutor(person, who);
      if (data.relearn) return await relearner(person, who);
      if (data.daycare) return await daycare(person, who);
      if (person.stageLines?.length) {
        await sayP(person.stageLines[Math.min(stageReached(), person.stageLines.length - 1)], who);
        return;
      } // (a gym guide: a hint for the stage you have reached)
      const alreadyGiven = data.give && save.flags['gift:' + (data.give.flag || person.id)];
      await sayP(alreadyGiven && data.after ? linesFor({ lines: data.after, says: data.afterSays }) : linesFor(data) || ['...'], who); // (afterSays: story lines once the gift is given)
      if (data.give && !alreadyGiven && !hasNeed(data.give.need)) {
        if (data.need) await sayP(data.need, who);
        return;
      }
      if (data.give && !alreadyGiven) {
        // (advTalk: the server hands over the person's gift and sets its 'gift:' flag)
        sendMsg({ t: 'advTalk', npc: person.id });
        await waitSave();
        if (!save.flags['gift:' + (data.give.flag || person.id)]) return;
        const gift = data.give,
          giftName = gift.item
            ? `${world.ITEMS?.[gift.item]?.name || gift.item}${(gift.n || 1) > 1 ? ` ×${gift.n}` : ''}`
            : gift.mon
              ? nameOf(gift.mon.key)
              : gift.money
                ? `₽${gift.money}`
                : '';
        if (gift.item) await gotItem(gift.item, gift.n || 1, `{player} received ${giftName}!`);
        else {
          areaJingle('item');
          await sayP([`{player} received ${giftName}!`]);
        }
        if (data.giveScene) await runScene(data.giveScene, person);
        else if (data.after) await sayP(data.after, who); // (a gift with its own scene: the Smash Glove)
      }
    } finally {
      if (busy?.kind === 'wait') busy = null;
    }
  }
  async function tutor(person, who) {
    const data = person.D,
      offer = data.tutor;
    await sayP(data.lines || ['I can teach your Pokémon a move!'], who);
    const options = offer.moves.map((id) => ({ label: moveName(id), sub: offer.price ? `₽${offer.price}` : 'Free' }));
    options.push({ label: 'No thanks' });
    const pick = await choose(options, 'Teach which move?');
    if (pick == null || pick >= offer.moves.length) return;
    // (by name, as the server teaches it: each species has its own version of a move)
    const moveId = offer.moves[pick],
      wantedName = moveId.split(':')[1],
      learners = save.party.filter(
        (partyMon) =>
          roster?.[partyMon.key]?.pool?.some((entry) => entry.id === moveId || entry.name === wantedName) &&
          !partyMon.moves.some((id) => id === moveId || id.split(':')[1] === wantedName),
      );
    if (!learners.length) {
      await sayP(["None of your Pokémon can learn that one, I'm afraid."], who);
      return;
    }
    const monPick = await choose(
      learners.map((partyMon) => ({ label: monName(partyMon), sub: `Lv. ${partyMon.level}`, icon: partyMon.key })),
      'Teach which Pokémon?',
    );
    if (monPick == null) return;
    const mon = learners[monPick];
    let forget = null;
    if (mon.moves.length >= 4) {
      forget = await pickForget(mon, moveId);
      if (forget == null) return;
    }
    // (advTutor: the server teaches the move to the Pokémon id, in place of the move forget picked when it knows four)
    sendMsg({ t: 'advTutor', npc: person.id, move: moveId, id: mon.id, forget });
    await waitSave();
    // (said only once the save shows it: "said he learned it but the move doesn't show", "coins taken but the move stayed", 2026-12-15..18)
    const now = save.party.find((p) => p.id === mon.id);
    if (!now?.moves?.some((x) => x === moveId || x.split(':')[1] === wantedName)) {
      await sayP([`Hm... ${monName(mon)} didn't take to ${moveName(moveId)}. Its moves are as they were.`], who);
      return;
    }
    await sayP([`${monName(mon)} learned ${moveName(moveId)}!`]);
  }
  // the Move Relearner (every Center, Sondre 2026-12-18): a Pokémon, then a move of its own level-up list at or below its level
  async function relearner(n, who) {
    const D = n.D;
    await sayP(D.lines || ['I can remind your Pokémon of a move it forgot.'], who);
    const can = (p) => relearnable(roster?.[p.key]?.pool || [], p.level || 1, p.moves || []),
      fits = save.party.filter((p) => can(p).length);
    if (!fits.length) {
      await sayP(["Your Pokémon remember everything they can for now. Come back when they've grown!"], who);
      return;
    }
    const j = await choose(
      [...fits.map((p) => ({ label: monName(p), sub: `Lv. ${p.level}`, icon: p.key })), { label: 'No thanks' }],
      'Which Pokémon?',
    );
    if (j == null || j >= fits.length) return;
    const mon = fits[j],
      list = can(mon);
    const i = await choose([...list.map((id) => ({ label: moveName(id) })), { label: 'Never mind' }], 'Remember which move?');
    if (i == null || i >= list.length) return;
    const mv = list[i];
    let forget = null;
    if (mon.moves.length >= 4) {
      forget = await pickForget(mon, mv);
      if (forget == null) return;
    }
    sendMsg({ t: 'advRelearn', move: mv, id: mon.id, forget });
    await waitSave();
    const now = save.party.find((p) => p.id === mon.id);
    if (!now?.moves?.some((id) => moveName(id) === moveName(mv))) {
      // (by name: the server keeps its own id for the move)
      await sayP([`Hm... ${monName(mon)} couldn't remember it. Its moves are as they were.`], who);
      return;
    }
    await sayP([`${monName(mon)} remembered ${moveName(mv)}!`]);
  }
  async function pickForget(mon, moveId) {
    await ensureMenu();
    if (menu?.forgetMove) return menu.forgetMove(mon, moveId);
    await sayP([`${monName(mon)} wants to learn ${moveName(moveId)}, but it already knows four moves.`]);
    const pick = await choose(
      [...mon.moves.map((id) => ({ label: moveName(id) })), { label: `Don't learn ${moveName(moveId)}` }],
      'Forget which move?',
    );
    return pick == null || pick >= 4 ? null : pick;
  }
  // a trainer sees the player: "!", walks up, talks, battles
  function sight() {
    if (soar) return false; // (no trainer sees you up there)
    for (const trainer of people) {
      if (
        !trainer.trainer ||
        save.beaten[trainer.id] ||
        trainer.walking ||
        (trainer.D.needsBeaten && [].concat(trainer.D.needsBeaten).some((id) => !save.beaten[id]))
      )
        continue; // (a boss after another waits: talk to it for its line)
      const [dx, dy] = DIRV[trainer.face],
        tx = tileOf(player.x),
        ty = tileOf(player.y),
        nx = tileOf(trainer.px),
        ny = tileOf(trainer.py),
        range = trainer.D.sight ?? 3;
      const wideRows = trainer.wide ?? trainer.D.wide ?? 0; // (wide: the rows either side count too, for a trainer holding a gate wider than one row: Wren in Corriden)
      const along = dx
        ? Math.abs(ty - ny) <= wideRows && Math.sign(tx - nx) === dx
          ? Math.abs(tx - nx)
          : 0
        : Math.abs(tx - nx) <= wideRows && Math.sign(ty - ny) === dy
          ? Math.abs(ty - ny)
          : 0;
      if (!along || along > range) continue;
      let isClear = true;
      for (let k = 1; k < along; k++) if (map.solid(nx + dx * k, ny + dy * k)) isClear = false;
      if (!isClear) continue;
      busy = { kind: 'wait' };
      player.moving = false;
      (async () => {
        await emote(trainer, '!', 50);
        // where the trainer stops: the first tile clear of the player's feet, not just the tile next to their centre (Discord 2026-12-01
        // "Bug Lock": with the feet near that edge the trainer stopped on a tile the feet's box reached into, and every step was blocked)
        const feetTile =
          dx > 0
            ? tileOf(player.x - FOOT.w)
            : dx < 0
              ? tileOf(player.x + FOOT.w)
              : dy > 0
                ? tileOf(player.y - FOOT.up)
                : tileOf(player.y + FOOT.down);
        const stopTx = dx > 0 ? Math.max(nx, feetTile - 1) : dx < 0 ? Math.min(nx, feetTile + 1) : tx,
          stopTy = dy > 0 ? Math.max(ny, feetTile - 1) : dy < 0 ? Math.min(ny, feetTile + 1) : ty;
        trainer.walking = true;
        const gx = stopTx * T + T / 2,
          gy = stopTy * T + T - 3;
        while (Math.hypot(trainer.px - gx, trainer.py - gy) > 1) {
          trainer.px += Math.sign(gx - trainer.px) * Math.min(1.2, Math.abs(gx - trainer.px));
          trainer.py += Math.sign(gy - trainer.py) * Math.min(1.2, Math.abs(gy - trainer.py));
          trainer.walkT = (trainer.walkT || 0) + 1;
          await wait(1);
        }
        trainer.walking = false;
        player.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[trainer.face];
        busy = null;
        await trainerBattle(trainer);
      })();
      return true;
    }
    return false;
  }
  // a promise that resolves once frames more frames have run (checked every 16 ms; at once when the screen is hidden)
  const wait = (frames) =>
    new Promise((resolve) => {
      const until = frame + frames;
      const check = () => (frame >= until || root.hidden ? resolve() : setTimeout(check, 16));
      check();
    });
  // the Windward Tower's desk: a run waiting (its streak), or a new one: three Pokémon from the party, then the first battle
  // the Frontier's halls on Farwind Isle (server/frontier.mjs): the desk and what comes after a battle, one for all four
  const HALL = {
    tower: { name: 'the Windward Tower', desk: 'Tower Receptionist', set: 7 },
    rental: { name: 'the Rental Hall', desk: 'Rental Clerk', set: 7 },
    longroad: { name: 'the Long Road', desk: 'Road Warden', set: 5 },
    mirror: { name: 'the Mirror Hall', desk: 'Mirror Attendant', set: 7 },
  };
  // hallRun: a hall's run in the save (save.frontier[hall]: its streak, best, Pokémon...); goHall: the hall's next battle, asked
  // of the server after the flash (advTower op 'start' or 'next'); percent: an HP fraction as '75%' (none: 100%)
  const hallRun = (hall) => save.frontier?.[hall] || {};
  const goHall = (hall, op, more = {}) => {
    persist();
    busy = { kind: 'flash', t: 0, tower: op, fac: hall, asked: false, ...more };
  };
  const percent = (fraction) => `${Math.round((fraction ?? 1) * 100)}%`;
  // the Long Road, between battles: one berry on one of your three
  async function roadBerry(who) {
    const run = hallRun('longroad'),
      hp = run.hp || {},
      mons = (run.ids || []).map((id) => (save.party || []).find((mon) => mon.id === id)).filter(Boolean);
    if (!mons.length || run.berry || !(run.streak % 5)) return;
    await sayP(
      [
        `Next: Road ${Math.floor(run.streak / 5) + 1}, battle ${(run.streak % 5) + 1} of 5. No healing on the road.`,
        `Your team: ${mons.map((mon) => `${monName(mon)} ${hp[mon.id] === 0 ? 'fainted' : percent(hp[mon.id]) + ' HP'}`).join(', ')}.`,
        'You may take one berry for the road.',
      ],
      who,
    );
    const berryPick = await choose(
      [
        { label: 'Sitrus Berry', sub: 'One Pokémon gets back half its HP' },
        { label: 'Revival Herb', sub: 'A fainted Pokémon gets up with a third of its HP' },
        { label: 'No berry' },
      ],
      'Take a berry?',
    );
    if (berryPick == null || berryPick === 2) return;
    const kind = berryPick === 0 ? 'sitrus' : 'revive',
      canTake = (mon) => (kind === 'sitrus' ? (hp[mon.id] ?? 1) > 0 && (hp[mon.id] ?? 1) < 1 : hp[mon.id] === 0);
    const options = mons.map((mon) => ({
      label: monName(mon),
      sub: hp[mon.id] === 0 ? 'Fainted' : `HP ${percent(hp[mon.id])}`,
      off: !canTake(mon),
    }));
    if (!options.some((option) => !option.off)) {
      await sayP([kind === 'sitrus' ? 'None of them needs a Sitrus Berry.' : 'None of them has fainted.'], who);
      return;
    }
    const monPick = await choose(options, kind === 'sitrus' ? 'Give the Sitrus Berry to?' : 'Use the Revival Herb on?');
    if (monPick == null) return;
    // (advTower: the Frontier's ops; 'berry' uses the chosen berry on one of the road's three)
    sendMsg({ t: 'advTower', fac: 'longroad', op: 'berry', berry: kind, id: mons[monPick].id });
    await waitSave();
  }
  // the Rental Hall, after a win: one of yours for one of the beaten trainer's
  async function rentalSwap(who) {
    const run = hallRun('rental');
    if (!run.offer?.length || !run.team?.length) return;
    const takePick = await choose(
      [...run.offer.map((entry) => ({ label: nameOf(entry.key), sub: 'Theirs' })), { label: 'Keep my team' }],
      'Swap in one of theirs?',
    );
    if (takePick == null || takePick >= run.offer.length) {
      sendMsg({ t: 'advTower', fac: 'rental', op: 'swap' });
      await waitSave();
      return;
    }
    const givePick = await choose(
      [...run.team.map((entry) => ({ label: nameOf(entry.key), sub: 'Yours' })), { label: 'Cancel' }],
      `Give up which one for ${nameOf(run.offer[takePick].key)}?`,
    );
    if (givePick == null || givePick >= run.team.length) {
      sendMsg({ t: 'advTower', fac: 'rental', op: 'swap' });
      await waitSave();
      return;
    }
    sendMsg({ t: 'advTower', fac: 'rental', op: 'swap', give: givePick, take: takePick });
    await waitSave();
    await sayP([`${nameOf(run.offer[takePick].key)} joins your rentals in place of ${nameOf(run.team[givePick].key)}.`], who);
  }
  async function towerDesk(who, hall = 'tower') {
    // (hallInfo is never used in this function)
    const run = hallRun(hall),
      hallInfo = HALL[hall];
    if (run.ids) {
      await sayP([`Welcome back! Your streak stands at ${run.streak}.`], who);
      if (hall === 'rental') await rentalSwap(who);
      const pick = await choose([{ label: `Battle ${run.streak + 1}` }, { label: 'Retire', danger: true }, { label: 'Not now' }]);
      if (pick === 0) {
        if (hall === 'longroad') await roadBerry(who);
        goHall(hall, 'next');
      } else if (pick === 1 && (await yesNo(`Retire? Your streak of ${run.streak} ends here.`, true))) {
        sendMsg({ t: 'advTower', fac: hall, op: 'retire' });
        await waitSave();
        await sayP(['Your run is over. Come back any time!'], who);
      }
      return;
    }
    const best = run.best ? ` Your best streak: ${run.best}.` : '';
    const intro = {
      tower: [
        'Welcome to the Windward Tower!',
        'Choose three Pokémon from your party. Every Pokémon here fights at Lv. 50, healed before each battle.',
        `Win seven in a row to clear a set. Every win earns BP.${best}`,
      ],
      rental: [
        'Welcome to the Rental Hall!',
        'Here you battle with Pokémon you rent from us: pick three of six. Every Pokémon fights at Lv. 50.',
        `After each win you may swap one of yours for one of your opponent's. Seven wins clear a set.${best}`,
      ],
      longroad: [
        'This is the Long Road.',
        'Choose three Pokémon. A road is five battles in a row, and nothing heals between them: HP and fainted Pokémon carry over.',
        `You may take one berry between battles. Clear a road and you are healed for the next.${best}`,
      ],
      mirror: [
        'Welcome to the Mirror Hall!',
        'Here you face real teams that Pixelmon Battle players have used in ranked battles, under their names. Every Pokémon fights at Lv. 50.',
        `Choose three Pokémon. Seven wins clear a set.${best}`,
      ],
    }[hall];
    await sayP(intro, who);
    if (hall === 'rental') {
      if (!(await yesNo('Take the challenge?'))) return;
      sendMsg({ t: 'advTower', fac: 'rental', op: 'rent' });
      await waitSave();
      const six = hallRun('rental').offer6 || [];
      if (six.length < 3) return;
      const picks = [];
      for (let k = 0; k < 3; k++) {
        const pick = await choose(
          six.map((entry, index) => ({ label: nameOf(entry.key), sub: typeList(roster?.[entry.key]?.types), off: picks.includes(index) })),
          `Rent Pokémon ${k + 1} of 3`,
        );
        if (pick == null) {
          await sayP(["Come back when you're ready. The six rentals will wait for you."], who);
          return;
        }
        picks.push(pick);
      }
      await sayP([`${picks.map((index) => nameOf(six[index].key)).join(', ')}. Right this way, and good luck!`], who);
      goHall(hall, 'start', { picks });
      return;
    }
    if ((save.party || []).length < 3) {
      await sayP(['You need at least three Pokémon in your party to enter.'], who);
      return;
    }
    if (!(await yesNo('Take the challenge?'))) return;
    await ensureMenu();
    const ids = [];
    for (let k = 0; k < 3; k++) {
      const mon = await menu.chooseMon(`Choose Pokémon ${k + 1} of 3.`, (candidate) => !ids.includes(candidate.id));
      if (!mon) {
        await sayP(["Come back when you're ready."], who);
        return;
      }
      ids.push(mon.id);
    }
    await sayP([`${ids.map((id) => monName(save.party.find((mon) => mon.id === id))).join(', ')}. Right this way, and good luck!`], who);
    goHall(hall, 'start', { ids });
  }
  // after a Frontier battle (save.last.tower): the streak, BP, the Brain's symbol; the hall's own step; then the next battle, or rest
  async function towerAfter(lastBattle) {
    const run = lastBattle.tower || {},
      hall = HALL[run.hall] ? run.hall : 'tower',
      hallInfo = HALL[hall],
      who = hallInfo.desk;
    busy = { kind: 'wait' };
    if (!lastBattle.won) {
      await sayP(
        [
          lastBattle.ran ? 'You left the battle.' : 'Your three Pokémon were beaten.',
          `Your streak ended at ${run.streak}. Best: ${run.best}.`,
          hall === 'rental'
            ? 'Your rentals go back to the hall. Come back any time!'
            : 'Your Pokémon are as they were before. Come back any time!',
        ],
        who,
      );
      busy = null;
      return;
    }
    const lines = [`Battle ${run.n} won! You earned ${run.bp} BP (you have ${run.purse}).`];
    const symbolName = { tower: 'Tower', rental: 'Rental', longroad: 'Road', mirror: 'Mirror' }[hall];
    if (run.symbol)
      lines.unshift(
        run.symbol === 'gold'
          ? `The Brain bows. "That was everything I had." The Gold ${symbolName} Symbol is yours!`
          : `The Brain smiles. "Not bad at all." You earned the Silver ${symbolName} Symbol!`,
      );
    if (run.band)
      lines.splice(
        1,
        0,
        '"Take this as well. A Dynamax Band: in your hands, a Pokémon with the G-Max Factor can Gigantamax."',
        '"Max Soup gives it that Factor. The Exchange keeps a pot on."',
      );
    if (run.setDone)
      lines.push(
        hall === 'longroad'
          ? `Road ${run.streak / 5} cleared! Your Pokémon are healed for the next road.`
          : `That's a set of seven! Your streak: ${run.streak}.`,
      );
    if (run.nextBrain) lines.push('Word from the hall: the Brain is waiting for your next battle.');
    await sayP(lines, who);
    if (hall === 'rental') await rentalSwap(who);
    const pick = await choose([{ label: `Battle ${run.streak + 1}` }, { label: 'Rest', sub: 'Your run waits at the desk' }]);
    if (pick === 0) {
      if (hall === 'longroad') await roadBerry(who);
      goHall(hall, 'next');
      return;
    }
    busy = null;
  }
  /**
   * A trainer's battle: not before the trainer they wait for is beaten, and a gym's leader only in badge order; Vesk gets the
   * camera and the thunder first. The battle is asked of the server after the flash (stepBusy).
   */
  async function trainerBattle(trainer) {
    const data = trainer.D,
      who = `${data.cls || ''} ${data.name || ''}`.trim();
    busy = { kind: 'wait' };
    if (data.needsBeaten && [].concat(data.needsBeaten).some((id) => !save.beaten?.[id])) {
      await sayP(data.notYet || ['Not yet.'], who);
      busy = null;
      return;
    } // (a boss after another: Corran after the admins)
    const gym = Object.values(world.GYMS || {}).find((candidate) => candidate.leader === trainer.id),
      badgesNeeded = gym ? gym.order - 1 : 0; // gyms in order (GYM3_RELEASE.md)
    if (badgesNeeded > (save.badges?.length || 0)) {
      await sayP(
        [
          `Welcome, challenger! But this is Gym ${gym.order}.`,
          `Come back when you have ${badgesNeeded === 1 ? 'a badge' : `${badgesNeeded} badges`} from the gyms before mine.`,
        ],
        who,
      );
      busy = null;
      return;
    }
    if (/^calm_/.test(trainer.id)) cue('tension');
    if (trainer.id === 'calm_vesk') {
      await camTo(tileOf(trainer.px), tileOf(trainer.py) + 1, 60);
      cue('thunder');
      flash(8);
      await emote(trainer, '...', 60);
    }
    await sayP(data.before || ["Let's battle!"], who);
    if (trainer.id === 'calm_vesk') await camBack(40);
    if (!healthy().length) {
      await sayP(['...You have no Pokémon that can fight! Come back later.'], who);
      busy = null;
      return;
    }
    persist();
    busy = { kind: 'flash', t: 0, trainer: trainer.id, asked: false };
  }
  function noPokemon() {
    // into the tall grass with no Pokémon: someone calls you back (the games' classic)
    busy = { kind: 'wait' };
    player.y += 12;
    grassSteps = 0;
    say(
      map.noPokemon || [
        "Wait! Don't go into the tall grass!",
        'Wild Pokémon live there. You need a Pokémon of your own first!',
        "Come to my lab in the south of town and I'll give you one!",
      ],
      () => {
        busy = null;
      },
      'Prof. Alden',
    );
  }
  async function pcBox(sign) {
    // the PC in a Pokémon Center: the box
    busy = { kind: 'wait' };
    await sayP(sign.text || ['{player} turned on the PC.', 'Accessed the Pokémon Storage System.']);
    await ensureMenu();
    if (menu?.box) await menu.box();
    else toast('The PC is not ready yet.');
    busy = null;
  }
  async function homeHeal(sign) {
    busy = { kind: 'wait' };
    await sayP(sign.text);
    // (advHeal: the server heals the party; at: where it happened)
    const before = partySnap();
    sendMsg({ t: 'advHeal', at: { map: map.id, x: tileOf(player.x), y: tileOf(player.y) } });
    await waitSave();
    const hideCard = healCard(before);
    areaJingle('heal');
    await hideCard.done;
    await sayP(['You took a short rest. Your Pokémon are fully healed!']);
    hideCard();
    busy = null;
  }
  // waitSave(): the next save from the server (update() resolves saveWaiters when it comes), or 4 s at most. lastNote: what
  // the server said about the last ask (hookrun.js reads it)
  let saveWaiters = [],
    lastNote = null;
  const waitSave = () =>
    new Promise((resolve) => {
      saveWaiters.push(resolve);
      setTimeout(resolve, 4000);
    });

  // ---- scene tools: emotes over heads, camera moves, a shake, a flash, music cues
  // camOv: a scene's camera move over n frames, from (x0, y0) to (x1, y1) or back to the player; shakeT, flashT: frames left of
  // the screen shake and of the white flash
  let camOv = null,
    shakeT = 0,
    flashT = 0;
  function emote(who, kind = '!', frames = 60) {
    who.emote = { kind, t: frames, n: frames };
    return wait(frames);
  } // who: a person, or the player
  function camTo(tx, ty, frames = 60) {
    const cam = camera();
    camOv = { x0: cam.cx, y0: cam.cy, x1: tx * T + T / 2 - cam.vw / 2, y1: ty * T - 12 - cam.vh / 2, t: 0, n: frames };
    return wait(frames + 2);
  }
  async function camBack(frames = 45) {
    if (!camOv) return;
    const cam = camera();
    camOv = { x0: cam.cx, y0: cam.cy, back: true, t: 0, n: frames };
    await wait(frames + 2);
    camOv = null;
  }
  const shake = (frames = 30) => {
    shakeT = frames;
  };
  const flash = (frames = 14) => {
    flashT = frames;
  };
  // the area hooks (hookrun.js): what they may do here. ?advhour=22 pins the game clock for tests (hooks.js gameHour otherwise).
  const TEST_HOUR = (() => {
    const match = /[?&]advhour=([\d.]+)/.exec(location.search);
    return match ? +match[1] : null;
  })();
  const timezoneMinutes = () => (TEST_HOUR != null ? 0 : new Date().getTimezoneOffset());
  const hourNow = () => (TEST_HOUR != null ? TEST_HOUR : HOOKS.gameHour(Date.now(), timezoneMinutes()));
  let bursts = []; // (a few screen effects the hooks start: bats bursting out of a cave)
  const hooks = makeHookRun({
    persist,
    sayP,
    yesNo,
    choose,
    emote,
    shake,
    flash,
    cue: (name) => cue(name),
    areaJingle,
    sendMsg,
    waitSave,
    note: () => lastNote,
    save: () => save,
    items: () => world.ITEMS,
    P: () => player,
    hasType: (type) =>
      (save?.party || []).some(
        (mon) => mon.hp > 0 && (roster?.[mon.key]?.types || []).map((monType) => String(monType).toLowerCase()).includes(type),
      ),
    tz: () => (TEST_HOUR != null ? null : timezoneMinutes()),
    hour: hourNow,
    map: () => map?.id,
    canField: (fieldMove) => canField(fieldMove),
    buoyRace: () => buoyRace(),
    tone: (sound, volume, pitch) => {
      try {
        playSfx(sound, volume, pitch);
      } catch {}
    },
    catGo: () => {
      catRun ||= { i: 0 };
    },
    heal: () => {
      sendMsg({ t: 'advHeal' });
      return waitSave();
    },
    gameResult: (outcome) => {
      gameCard = { ...outcome, t: 0 };
    },
    battle: (id) => {
      if (!healthy().length) return sayP(['...But your Pokémon are in no shape to battle.']);
      persist();
      busy = { kind: 'flash', t: 0, hook: id, asked: false };
    },
    burst: (kind) => {
      for (let i = 0; i < 18; i++)
        bursts.push({
          kind,
          x: player.x + (Math.random() - 0.5) * 30,
          y: player.y - 30 - Math.random() * 20,
          vx: (Math.random() - 0.5) * 3,
          vy: -1.5 - Math.random() * 2,
          t: 0,
          n: 70 + Math.random() * 40,
        });
    },
  });
  function cue(name) {
    // music and sound cues (the adventure has no music of its own yet: the menu loop fades for tension)
    try {
      if (name === 'tension') {
        sceneMusic = 'calm';
        playTheme();
      } else if (name === 'calm') {
        sceneMusic = null;
        playTheme();
      } else if (name === 'thunder') playSfx('aa12pb_sky_boom', 0.8);
      else if (name === 'boom') playSfx('aa12k_final_boom', 0.7);
    } catch {}
  }
  /** Walks a person to tile (tx, ty), speed px a frame on each axis, facing the way it goes most. */
  async function walkPerson(person, tx, ty, speed = 1.2) {
    person.walking = true;
    const gx = tx * T + T / 2,
      gy = ty * T + T - 3;
    while (Math.hypot(person.px - gx, person.py - gy) > 1) {
      const dx = gx - person.px,
        dy = gy - person.py;
      person.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      person.px += Math.sign(dx) * Math.min(speed, Math.abs(dx));
      person.py += Math.sign(dy) * Math.min(speed, Math.abs(dy));
      person.walkT = (person.walkT || 0) + 1;
      await wait(1);
    }
    person.px = gx;
    person.py = gy;
    person.walking = false;
  }
  const personById = (id) => people.find((person) => person.id === id);
  function drawEmote(context, x, y, bubble) {
    // a speech bubble over the head: ! ? ... ♪ anger heart
    const pop = bubble.n - bubble.t < 6 ? (bubble.n - bubble.t) / 6 : 1,
      bx = Math.round(x - 6),
      by = Math.round(y - 47 + (1 - pop) * 4);
    context.fillStyle = '#15151b';
    context.fillRect(bx, by - 1, 12, 14);
    context.fillRect(bx - 1, by, 14, 12);
    context.fillRect(bx + 4, by + 13, 4, 2); // (a bubble with its corners stepped off, not a square)
    context.fillStyle = '#fff';
    context.fillRect(bx + 1, by, 10, 12);
    context.fillRect(bx, by + 1, 12, 10);
    context.fillRect(bx + 5, by + 12, 2, 2);
    // fills the bubble's pixels in one colour: [x, y, w, h] from its top left
    const drawPixels = (color, pixels) => {
      context.fillStyle = color;
      for (const [dx, dy, w = 1, h = 1] of pixels) context.fillRect(bx + dx, by + dy, w, h);
    };
    if (bubble.kind === '!')
      drawPixels('#e8341c', [
        [5, 2, 2, 6],
        [5, 9, 2, 2],
      ]);
    else if (bubble.kind === '?')
      drawPixels('#3a6ae8', [
        [4, 2, 4, 1],
        [3, 3, 2, 1],
        [7, 3, 2, 2],
        [6, 5, 2, 1],
        [5, 6, 2, 2],
        [5, 9, 2, 2],
      ]);
    else if (bubble.kind === '...') {
      const dotCount = Math.min(3, 1 + Math.floor((bubble.n - bubble.t) / 12));
      for (let i = 0; i < dotCount; i++) drawPixels('#15151b', [[2 + i * 3, 7, 2, 2]]);
    } else if (bubble.kind === '♪')
      drawPixels('#2f9a4a', [
        [6, 2, 1, 7],
        [7, 2, 3, 1],
        [9, 3, 1, 2],
        [4, 8, 3, 2],
      ]);
    else if (bubble.kind === 'anger')
      drawPixels('#e8341c', [
        [3, 3, 2, 1],
        [3, 4, 1, 1],
        [7, 3, 2, 1],
        [8, 4, 1, 1],
        [3, 7, 1, 1],
        [3, 8, 2, 1],
        [8, 7, 1, 1],
        [7, 8, 2, 1],
      ]);
    else if (bubble.kind === 'heart')
      drawPixels('#f05aa0', [
        [3, 3, 2, 2],
        [7, 3, 2, 2],
        [2, 4, 8, 2],
        [3, 6, 6, 1],
        [4, 7, 4, 1],
        [5, 8, 2, 1],
      ]);
  }

  // story scenes (data in maps.js: map.onEnter / npc.scene): a scene is a name handled here
  async function runScene(name, person) {
    if (!person && busy?.kind !== 'wait') {
      const before = busy;
      busy = { kind: 'wait' };
      await peopleReady();
      if (busy?.kind === 'wait') busy = before;
    }
    if (name === 'lab') return labScene(person);
    if (name === 'labEnter' && !save.starter && !save.flags.metAlden) {
      busy = { kind: 'wait' };
      await sayP(
        [
          'Ah, {player}! There you are!',
          'Today is the day. You get to choose your very first Pokémon partner!',
          'Come and talk to me by the table.',
        ],
        'Prof. Alden',
      );
      setFlag('metAlden');
      busy = null;
    }
    if (name === 'calmWindmill' && !save.flags.calmWindmill && !save.beaten.calm_grunt_w1) {
      // Team Harness, the first time: two grunts at the windmill's heart
      busy = { kind: 'wait' };
      setFlag('calmWindmill');
      const grunt1 = personById('calm_grunt_w1'),
        grunt2 = personById('calm_grunt_w2');
      cue('tension');
      await emote(player, '!', 40);
      if (grunt1) {
        await camTo(tileOf(grunt1.px), tileOf(grunt1.py) + 1, 50);
        await emote(grunt2 || grunt1, '...', 50);
      }
      await sayP(["It's so quiet... The sails have stopped turning."], '{player}');
      if (grunt2) {
        grunt2.face = 'down';
        await emote(grunt2, '?', 40);
      }
      await sayP(
        [
          'Hm? A kid? Who let a kid in here?',
          'We are Team Harness. Every Pokémon has a job, and every windmill pays the Director!',
          'This Harness Clamp locks the great wheel. Corriden can buy its power from us now.',
        ],
        'Team Harness Grunt',
      );
      if (grunt1) await emote(grunt1, 'anger', 40);
      await sayP(["Don't just stand there. Go home! ...Or do you want a job too?"], 'Team Harness Grunt');
      await camBack(40);
      cue('calm');
      busy = null;
    }
    // Team Harness's arc (story rework 2026-11-27): each step of their plan gets its moment
    const calmOnce = async (flag, beatenId, body) => {
      if (save.flags[flag] || save.beaten[beatenId]) return;
      busy = { kind: 'wait' };
      setFlag(flag);
      try {
        cue('tension');
        await body();
      } finally {
        busy = null;
      }
    };
    if (name === 'calmTower')
      await calmOnce('calmTower', 'calm_dree_1', async () => {
        const sable = personById('calm_dree_1');
        await emote(player, '!', 35);
        await sayP(['Crates line the walls, stacked to the ceiling. Tympole, Lotad and Croagunk peer out between the slats.']);
        if (sable) {
          await camTo(tileOf(sable.px), tileOf(sable.py) + 1, 45);
          await emote(sable, '...', 50);
        }
        await sayP(
          ['Forty crates full. The marsh is almost empty. The Engine will be pleased.', 'Hm? Who let a child into my weather tower?'],
          'Admin Sable',
        );
        if (sable) {
          sable.face = 'down';
          await emote(sable, 'anger', 35);
        }
        await sayP(
          [
            'I am Sable, of Team Harness. Wild Pokémon waste their strength. We put it to work for all of Asterra.',
            "You won't stop that. Not you, not anyone.",
          ],
          'Admin Sable',
        );
        await camBack(40);
      });
    if (name === 'calmCrater')
      await calmOnce('calmCrater', 'calm_hale_1', async () => {
        const rusk = personById('calm_hale_1');
        shake(45);
        cue('boom');
        flash(10);
        await wait(30);
        await sayP(['The mountain rumbles. High in the crater, grunts are pushing crates of Slugma and Numel towards a waiting airship.']);
        if (rusk) {
          await camTo(tileOf(rusk.px), tileOf(rusk.py) + 2, 70);
          await emote(rusk, '!', 35);
        }
        await sayP(
          ["Faster! The Engine's boilers need every Fire type on this mountain!", 'Load them up and get them to Ironvale. Move!'],
          'Admin Rusk',
        );
        await camBack(55);
        await emote(player, '!', 30);
      });
    if (name === 'calmFoundry')
      await calmOnce('calmFoundry', 'calm_grunt_i2', async () => {
        shake(70);
        cue('boom');
        await wait(40);
        await sayP([
          'The floor shakes. Through the open roof, a huge grey machine lifts into the sky on roaring fans.',
          'It turns east, towards the clouds over Highcrest Spire.',
        ]);
        const grunt = personById('calm_grunt_i2');
        if (grunt) {
          await camTo(tileOf(grunt.px), tileOf(grunt.py) + 1, 40);
          await emote(grunt, '♪', 40);
        }
        await sayP(
          [
            "There it goes! The Harness Engine! Built with Ironvale's own steel. Ha!",
            'Director Corran will switch it on at the top of the spire, and all of Asterra will run on Team Harness power.',
          ],
          'Team Harness Grunt',
        );
        await camBack(40);
      });
    if (name === 'calmSpire')
      await calmOnce('calmSpire', 'calm_vesk', async () => {
        await camTo(19, 6, 90);
        cue('thunder');
        flash(12);
        shake(30);
        await wait(30);
        await sayP([
          'At the top of the spire, a giant machine hums. Around it, crates from every corner of Asterra, stacked high and rattling.',
        ]);
        await camBack(60);
        const wrenSprite = world.TRAINERS?.rival_1?.sprite || 'npc_youngster';
        stripOf(wrenSprite);
        await wait(20);
        const wren = {
          id: 'scene_wren',
          sprite: wrenSprite,
          D: { name: 'Wren' },
          walk: 'still',
          px: player.x - 40,
          py: player.y,
          face: 'right',
          home: [0, 0],
          t: 0,
        };
        people.push(wren);
        await walkPerson(wren, tileOf(player.x) - 1, tileOf(player.y), 1.4);
        wren.face = 'right';
        player.face = 'left';
        await emote(wren, '!', 35);
        await sayP(
          [
            '{player}! I saw the airship land from Mistral and flew straight here!',
            "They've got Pokémon from every town up there. Rusk and Sable are guarding the stairs.",
            "We go up together. I'll take the left, you take the right. Let's finish this!",
          ],
          'Wren',
        );
        await emote(player, '♪', 30);
        await walkPerson(wren, tileOf(player.x) + 2, tileOf(player.y) - 1, 1.4);
        people = people.filter((other) => other !== wren);
      });
    if (name === 'keystone' && !save.flags['gift:got_keystone'] && !(save.bag?.keystone > 0) && save.badges?.includes('emberfall')) {
      // Mega in the main game (Sondre 2026-12-19): Dr. Sefa and the Key Stone, after Gym 5
      busy = { kind: 'wait' };
      try {
        const D = world.NPCS?.emberfall_sefa;
        if (!D) return;
        stripOf(D.sprite);
        await wait(20);
        const from = [1, -1]
          .map((dx) => [tileOf(player.x) + dx * 4, tileOf(player.y)])
          .find(([x, y]) => x > 0 && x < map.w - 1 && !map.solid(x, y)) || [tileOf(player.x) + 4, tileOf(player.y)];
        const side = Math.sign(from[0] - tileOf(player.x)) || 1;
        const sefa = {
          id: 'scene_sefa',
          sprite: D.sprite,
          D: { name: D.name },
          walk: 'still',
          px: from[0] * T + T / 2,
          py: from[1] * T + T - 3,
          face: side > 0 ? 'left' : 'right',
          home: [0, 0],
          t: 0,
        };
        people.push(sefa);
        await sayP(['"{player}! Wait! Wait up!"']);
        await walkPerson(sefa, tileOf(player.x) + side, tileOf(player.y), 1.6);
        sefa.face = side > 0 ? 'left' : 'right';
        player.face = side > 0 ? 'right' : 'left';
        await emote(sefa, '!', 35);
        await sayP(D.lines, D.name);
        sendMsg({ t: 'advTalk', npc: 'emberfall_sefa' });
        await waitSave();
        if (save.flags['gift:got_keystone']) {
          flash(8);
          await gotItem('keystone', 1, '{player} received the Key Stone!');
          await sayP(D.after, D.name);
        }
        await emote(sefa, '♪', 30);
        await walkPerson(sefa, tileOf(player.x) + side * 5, tileOf(player.y), 1.6);
        people = people.filter((q) => q !== sefa);
      } finally {
        busy = null;
      }
      return;
    }
    if (name === 'smashGlove' && person) {
      // GYM3_RELEASE.md (still open): Hiker Moss shows what the Smash Glove does on Fenmoor's cracked rock, then walks back
      busy = { kind: 'wait' };
      const rocks = [];
      for (let y = 0; y < map.h; y++)
        for (let x = 0; x < map.w; x++) if (map.at(x, y) === 'R' && !cleared.has(`${map.id}:${x},${y}`)) rocks.push([x, y]);
      const hikerX = tileOf(person.px),
        hikerY = tileOf(person.py);
      rocks.sort((a, b) => Math.hypot(a[0] - hikerX, a[1] - hikerY) - Math.hypot(b[0] - hikerX, b[1] - hikerY));
      const canWalk = (x, y) =>
        x >= 0 &&
        y >= 0 &&
        x < map.w &&
        y < map.h &&
        !map.solid(x, y) &&
        !WATER.has(map.at(x, y)) &&
        !map.warpAt(x, y) &&
        !(tileOf(player.x) === x && tileOf(player.y) === y);
      const findRoute = (fromX, fromY, goals) => {
        // the hiker's way round houses and water: a shortest path to a tile beside the rock
        const cellOf = (x, y) => y * map.w + x,
          cameFrom = new Map([[cellOf(fromX, fromY), null]]),
          queue = [[fromX, fromY]];
        while (queue.length) {
          const [x, y] = queue.shift();
          if (goals.some((spot) => spot[0] === x && spot[1] === y)) {
            const steps = [];
            for (let cell = [x, y]; cell; cell = cameFrom.get(cellOf(cell[0], cell[1]))) steps.unshift(cell);
            return steps;
          }
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nx = x + dx,
              ny = y + dy;
            if (!cameFrom.has(cellOf(nx, ny)) && canWalk(nx, ny)) {
              cameFrom.set(cellOf(nx, ny), [x, y]);
              queue.push([nx, ny]);
            }
          }
        }
        return null;
      };
      let rock = null,
        path = null;
      for (const candidate of rocks.slice(0, 4)) {
        path = findRoute(
          hikerX,
          hikerY,
          [
            [candidate[0], candidate[1] + 1],
            [candidate[0] - 1, candidate[1]],
            [candidate[0] + 1, candidate[1]],
            [candidate[0], candidate[1] - 1],
          ].filter((spot) => canWalk(...spot)),
        );
        if (path && path.length < 40) {
          rock = candidate;
          break;
        }
      }
      await sayP(["Never used one? Watch close. There's a cracked rock just over here."], 'Hiker Moss');
      if (rock) {
        const saved = { walk: person.walk };
        person.walk = 'still';
        await camTo(rock[0], rock[1], 45);
        for (const [x, y] of path.slice(1)) await walkPerson(person, x, y, 1.3);
        const standAt = path[path.length - 1];
        person.face = rock[0] > standAt[0] ? 'right' : rock[0] < standAt[0] ? 'left' : rock[1] > standAt[1] ? 'down' : 'up';
        await emote(person, '!', 25);
        shake(18);
        try {
          playSfx('og11_thud', 0.9);
        } catch {}
        await wait(8);
        const key = `${map.id}:${rock[0]},${rock[1]}`;
        cleared.add(key);
        art.items = art.items.filter((artItem) => artItem.tile !== key);
        await wait(30);
        await sayP(
          [
            'Hah! Still got it.',
            'Cracked rocks like that block paths all over Asterra. Rainmere Marsh, south of here, has a few on its dry path.',
            'Your turn now. Walk up to one and give it a whack!',
          ],
          'Hiker Moss',
        );
        for (const [x, y] of path.slice(0, -1).reverse()) await walkPerson(person, x, y, 1.3);
        person.face = 'down';
        person.walk = saved.walk;
        await camBack(45);
      } else await sayP(person.D.after || [], 'Hiker Moss');
      busy = null;
      return;
    }
    if (name === 'hof') {
      // the Hall of Fame (POST_GYM3.md): Alden, the team that won, the credits' word, then home to Mom
      if (!hofDue()) return; // (only after a win over Calder: hofDue above)
      busy = { kind: 'wait' };
      await sayP(
        [
          '{player}! You did it. You are the Champion of Asterra!',
          'Come. The Hall of Fame keeps the names of every Champion, and of the Pokémon who stood beside them.',
        ],
        'Prof. Alden',
      );
      const team = (save.party || []).map((mon) => `${mon.nick || nameOf(mon.key)}, Lv. ${mon.level}`);
      // (the Hall of Fame has a screen of its own: web/adventure/halloffame.js; the old lines are the fallback)
      let shown = false;
      try {
        const { playHallOfFame } = await import('/adventure/halloffame.js'),
          ms = Math.max(0, save.playMs || 0);
        await playHallOfFame({
          host: $('advText').parentNode,
          name: heroName(),
          hero: (faceCanvas) => heroFace(faceCanvas),
          icon: fitIcon,
          party: (save.party || []).map((mon) => ({ key: mon.key, name: monName(mon), level: mon.level })),
          time: `${Math.floor(ms / 3600000)}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`,
          badges: (save.badges || []).length,
          sfx: () => areaJingle('badge'),
          blip: () => {
            try {
              uiBlip();
            } catch {}
          },
          lines: [
            'ASTERRA ADVENTURE',
            '',
            '#CHAMPION',
            heroName(),
            '',
            '#THE TEAM',
            ...team,
            '',
            'Partners, never engines.',
            '',
            'Thank you for playing!',
            'Asterra still has secrets to find.',
          ],
        });
        shown = true;
      } catch {}
      if (!shown) {
        flash(20);
        areaJingle('badge');
        await wait(40);
        await sayP(['HALL OF FAME', `Champion: {player}`, ...team.map((entry, i) => `${i + 1}. ${entry}`), 'Partners, never engines.']);
      }
      save.flags.hofRound = +save.flags.leagueAgain || 0;
      setFlag('hallOfFame');
      persist(); // (hofRound: this Hall of Fame is for that round's win)
      await sayP(["Your mom will want to hear all about it. Let's get you home."], 'Prof. Alden');
      busy = null;
      warpTo('home', 4, 6, 'up');
      return;
    }
    if (name === 'mom') {
      busy = { kind: 'wait' };
      if (!save.starter)
        await sayP(['Good morning, sweetie!', "Professor Alden called. He's waiting for you at his lab, in the south of town!"], 'Mom');
      else {
        await sayP(world.NPCS?.brackwater_mom?.lines || ['Oh, you look tired, sweetie. Have a rest.'], 'Mom');
        const before = partySnap();
        sendMsg({ t: 'advHeal', at: { map: map.id, x: tileOf(player.x), y: tileOf(player.y) } });
        await waitSave();
        const hideCard = healCard(before);
        areaJingle('heal');
        await hideCard.done;
        hideCard();
      }
      const mom = world.NPCS?.brackwater_mom; // the Town Map (REGION step 1), once: on the first morning, or the next visit home of an older save
      if (mom?.give && !save.flags['gift:' + mom.give.flag]) {
        await sayP(mom.gift, 'Mom');
        sendMsg({ t: 'advTalk', npc: 'brackwater_mom' });
        await waitSave();
        if (save.flags['gift:' + mom.give.flag]) await gotItem('townmap', 1, '{player} received the Town Map!');
      }
      busy = null;
    }
  }
  // the story's peak: Director Corran beaten at the top of Highcrest Spire, the Engine breaks and the crates spring open
  async function climax() {
    busy = { kind: 'wait' };
    try {
      cue('tension');
      await wait(20);
      await sayP(['No... the Engine is overloading!', "They're pulling against it... all of them at once..."], 'Corran');
      shake(60);
      cue('thunder');
      flash(16);
      await wait(40);
      flash(12);
      cue('boom');
      await wait(30);
      const spot = [tileOf(player.x), tileOf(player.y), player.face];
      enter(map.id, spot[0], spot[1], spot[2]); // (the scene's people: Corran gone, the Professor)
      const alden = personById('stormcrest_alden');
      await peopleReady();
      await camTo(19, 6, 70);
      shake(40);
      cue('boom');
      flash(10);
      await wait(30);
      await emote(player, '!', 40);
      await sayP([
        'Every crate bursts open at once!',
        'Pokémon pour out across the terrace: marsh Pokémon, desert Pokémon, Fire types from the crater. They leap, glide and fly for home.',
      ]);
      if (alden) {
        await camTo(tileOf(alden.px), tileOf(alden.py) + 1, 45);
        await emote(alden, '!', 30);
        await sayP(
          [
            '{player}! Are you all right?',
            'I came as fast as I could. Look at them all, going home!',
            'The marsh will sing again, and the windmills will turn. You and your partners did that, together.',
            'That is what Asterra was built on, you know. Partners. Never engines.',
          ],
          'Prof. Alden',
        );
      }
      await camBack(50);
      cue('calm');
    } finally {
      busy = null;
    }
  }
  async function labScene() {
    busy = { kind: 'wait' };
    try {
      // the DexNav (Sondre 2026-12-19): told of with the starter; handed over once DEXNAV.gift species are caught
      if (save.starter && !(save.bag?.dexnav > 0) && Object.keys(save.dex?.caught || {}).length >= DEXNAV.gift) {
        await sayP(
          [
            'Oh! Look at your Pokédex. You have caught ' + Object.keys(save.dex.caught).length + ' kinds of Pokémon already!',
            'As I promised, here is something special. I built it myself.',
          ],
          'Prof. Alden',
        );
        sendMsg({ t: 'advDexNav', op: 'gift' });
        await waitSave();
        if (save.bag?.dexnav > 0) {
          await gotItem('dexnav', 1, '{player} received the DexNav!');
          await sayP(
            [
              'The DexNav shows every Pokémon of the place you are in. The ones you have caught there, and how many. The ones you have only met. And black shadows for the ones still hiding from you.',
              'Choose one you have met there and the DexNav will find it nearby, hiding in the grass. Or the water, or a cave.',
              'Then sneak up on it, slowly! Run, and it will be gone.',
              'Find the same Pokémon again and again and you make a chain. A long chain brings rare finds: held items, moves from later... and, they say, shiny Pokémon.',
              'You will find it in your menu and your Bag. Good luck!',
            ],
            'Prof. Alden',
          );
        }
        return;
      }
      if (save.starter && save.flags.hallOfFame) {
        // the post-game (POST_GYM3.md step 11): another first partner, one a day
        const left = STARTER_LINES.filter(
          (evoLine) => evoLine[0] && inRoster(evoLine[0]) && evoLine[0] !== save.starter && !save.flags['aldengift:' + evoLine[0]],
        );
        if (!left.length) {
          await sayP(
            ['Every partner in my lab has found a trainer, thanks to you.', 'The Pokédex looks wonderful, Champion!'],
            'Prof. Alden',
          );
          return;
        }
        if (save.flags.aldenDay === world.SIDE?.berryDay?.()) {
          await sayP(['The others are still settling in. Come back tomorrow!'], 'Prof. Alden');
          return;
        }
        await sayP(
          [
            'Champion! The partners here have been asking about you.',
            'Would you take one more of them along? They would love to see the world with you.',
          ],
          'Prof. Alden',
        );
        const options = left.map((evoLine) => ({ label: nameOf(evoLine[0]), sub: typeList(roster[evoLine[0]].types), icon: evoLine[0] }));
        const pick = await choose(options, 'Choose another partner!');
        if (pick == null) {
          await sayP(['Come back whenever you like.'], 'Prof. Alden');
          return;
        }
        const key = left[pick][0];
        // (advStarterGift: the post-game's extra partner; the save that comes back has its 'aldengift:' flag)
        sendMsg({ t: 'advStarterGift', key });
        await waitSave();
        if (save.flags['aldengift:' + key]) {
          areaJingle('item');
          await sayP([
            `{player} received ${nameOf(key)}!`,
            ...(save.party.some((mon) => mon.key === key) ? [] : ['It was sent to the PC box.']),
          ]);
        }
        return;
      }
      if (save.starter) {
        const n = Object.keys(save.dex?.caught || {}).length;
        await sayP(
          [
            'Take good care of your partner!',
            'The Pokédex fills as you meet Pokémon. Try to see them all!',
            ...(save.bag?.dexnav > 0
              ? []
              : [`Catch ${DEXNAV.gift} kinds of Pokémon and come back. I'll have something for you! (So far: ${n} of ${DEXNAV.gift})`]),
          ],
          'Prof. Alden',
        );
        return;
      }
      await sayP(
        [
          'Welcome to my lab!',
          'Under these glass domes wait first partners from regions all over the world.',
          'Every one of them is waiting for someone like you. Choose one!',
        ],
        'Prof. Alden',
      );
      for (;;) {
        const starterLines = STARTER_LINES.filter((evoLine) => evoLine[0]);
        const options = starterLines.map((evoLine) => ({
          label: nameOf(evoLine[0]),
          sub: inRoster(evoLine[0]) ? typeList(roster[evoLine[0]].types) : 'coming soon',
          icon: evoLine[0],
          off: !inRoster(evoLine[0]),
        }));
        // (a screen of its own, web/adventure/starterpick.js: the one you look at big, its types, what it grows into, all of them in a grid. The old list is the fallback.)
        let key;
        try {
          const { pickStarter } = await import('/adventure/starterpick.js'),
            wasBusy = busy;
          busy = { kind: 'wait' };
          try {
            key = await pickStarter({
              host: momentHost(),
              cells: STARTER_LINES.map((evoLine) => (evoLine[0] ? { key: evoLine[0], off: !inRoster(evoLine[0]) } : null)),
              nameOf,
              typesOf: (speciesKey) => roster[speciesKey]?.types || [],
              icon: async (speciesKey) =>
                inRoster(speciesKey) ? { img: await iconOf(speciesKey), w: roster[speciesKey].icon.w, h: roster[speciesKey].icon.h } : null,
              sheet,
              portrait: (speciesKey) => `assets/portraits/${roster[speciesKey]?.dex}_Normal.png`,
              lineOf: (speciesKey) => (STARTER_LINES.find((evoLine) => evoLine[0] === speciesKey) || []).filter(inRoster),
              blip: () => {
                try {
                  uiBlip();
                } catch {}
              },
            });
          } finally {
            busy = wasBusy;
          }
        } catch {
          const pick = await choose(options, 'Choose your partner!');
          key = pick == null ? null : starterLines[pick][0];
        }
        if (key == null) {
          await sayP(['Take your time. It is a big choice!'], 'Prof. Alden');
          return;
        }
        if (await yesNo(`So you want ${nameOf(key)}, the ${typeCap((roster[key].types || [])[0])}-type Pokémon?`)) {
          // (advStarter: the server gives the chosen first partner; the save that comes back has save.starter)
          sendMsg({ t: 'advStarter', key });
          await waitSave();
          if (!save.starter) {
            // (it ended without a word: "I press the button and it won't go through", Discord 2026-12-15)
            await sayP(['...Hmm, the lab lost its connection for a moment.', 'Try choosing again in a few seconds!'], 'Prof. Alden');
            return;
          }
          if (save.starter) {
            await sayP([`{player} received ${nameOf(key)}!`, 'It looks happy to meet you!']);
            await sayP(
              [
                'Here, take these too: your Pokédex, and five Poké Balls.',
                'Weaken a wild Pokémon, then throw a ball at it to catch it!',
                `Oh, and once you have caught ${DEXNAV.gift} kinds of Pokémon, come back and see me. I'll have something special for you!`,
              ],
              'Prof. Alden',
            );
            const spot = [tileOf(player.x), tileOf(player.y), player.face];
            enter(map.id, ...spot);
            player.face = spot[2];
          } // (the people again: Wren comes in)
          return;
        }
      }
    } finally {
      busy = null;
    }
  }

  // ---------------------------------------------------------------- the wild encounter
  function encounter(area, kind) {
    grassSteps = 0;
    grassDist = 0;
    persist();
    busy = { kind: 'flash', t: 0, area, enc: kind, asked: false };
  }

  // ---------------------------------------------------------------- the loop
  // a phone can drop a canvas's pixels while the game is in the background (Latin02b 2026-12-06, Samsung Internet: "logged off my
  // cell, logged back in and the screen went black again": the people and props drawn, the ground gone). The map's ground is opaque
  // everywhere, so a clear pixel there means it was lost: every map's art is painted again (each map's on its next visit)
  // (a lost map picture: Chrome's 'contextlost' on any map canvas (paint.js ART_LOST), a lost 2D context, or a see-through pixel
  //  anywhere on a 3x3 grid of the ground, which is painted fully opaque. Before 2026-12-09 only all of three points blank
  //  counted, so a picture lost in patches (Zale, route 3 at night) stayed broken)
  let artLostSeen = 0;
  function artLost() {
    try {
      if (ART_LOST.n !== artLostSeen) {
        artLostSeen = ART_LOST.n;
        return true;
      }
      if (spritesLost()) return true; // (the trees' and props' own pictures can go while the ground stays: 'trees vanish after a battle', forum 2026-12-18)
      const ground = art?.ground;
      if (!ground?.width) return false;
      const groundCtx = ground.getContext('2d');
      if (groundCtx.isContextLost?.()) return true;
      for (const fracX of [0.17, 0.5, 0.83])
        for (const fracY of [0.17, 0.5, 0.83])
          if (groundCtx.getImageData(Math.floor(ground.width * fracX), Math.floor(ground.height * fracY), 1, 1).data[3] === 0) return true;
      return false;
    } catch {
      return false;
    }
  }
  function artCheck() {
    if (!map || !artLost()) return;
    dropSprites();
    for (const place of Object.values(MAPS)) delete place.art;
    art = map.art = paintMap(map);
  }
  canvas.addEventListener('contextrestored', () => {
    dropSprites();
    for (const place of Object.values(MAPS)) delete place.art;
    if (map) art = map.art = paintMap(map);
  }); // (the screen's own canvas came back: everything cached may be gone with it)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) setTimeout(artCheck, 250);
  });
  window.addEventListener('pageshow', () => setTimeout(artCheck, 250));
  // The overworld runs 60 steps a second whatever the screen's refresh: one step a frame walked at half speed on a phone at 30 fps
  // (Low Power Mode, a busy Android: "he glides really slow") and ran twice as fast on a 120 Hz screen (Discord 2026-12-15).
  // Several steps after a slow frame, at most 4 (a stall is not caught up all at once), and the picture drawn once.
  const STEP_MS = 1000 / 60;
  let tickAt = 0,
    tickBacklog = 0;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (root.hidden) {
      stop();
      return;
    }
    const elapsed = tickAt ? Math.min(now - tickAt, 4 * STEP_MS) : STEP_MS;
    tickAt = now;
    tickBacklog += elapsed;
    if (tickBacklog < STEP_MS - 1) return; // (a 120 Hz screen: every other frame has nothing new to show)
    const steps = Math.min(4, Math.floor((tickBacklog + 1) / STEP_MS));
    tickBacklog = Math.max(0, tickBacklog - steps * STEP_MS);
    for (let i = 0; i < steps; i++) frameStep(i < steps - 1);
  }
  // A game controller on the map and in its menus (2 reports 2026-12-16..18: "the gamepad works in battles but not for walking"; only
  // the battle screen read it, web/controls.js startPad). Its stick, D-pad and buttons are pressed as the keys bound to them (Options
  // → Controls), so walking, talking, menus and choices all take them: A / B as A / B, Start or Y as the menu.
  const PAD_ACTS = { 0: 'a', 1: 'b', 3: 'menu', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
    padWas = {};
  function gamepadStep() {
    let gps;
    try {
      gps = [...(navigator.getGamepads?.() || [])].filter(Boolean);
    } catch {
      return;
    }
    if (!gps.length) return;
    const on = {};
    for (const gp of gps) {
      const b = gp.buttons || [],
        ax = gp.axes?.[0] || 0,
        ay = gp.axes?.[1] || 0;
      for (const [i, a] of Object.entries(PAD_ACTS)) if (b[i]?.pressed || b[i]?.value > 0.5) on[a] = true;
      if (ax < -0.5) on.left = true;
      if (ax > 0.5) on.right = true;
      if (ay < -0.5) on.up = true;
      if (ay > 0.5) on.down = true;
    }
    for (const a of new Set([...Object.values(PAD_ACTS), ...Object.keys(padWas)])) {
      if (!!on[a] === !!padWas[a]) continue;
      padWas[a] = !!on[a];
      const code = CTL.bindings()[a]?.find(Boolean) || { a: 'Enter', b: 'Escape' }[a];
      if (!code) continue;
      dispatchEvent(new KeyboardEvent(on[a] ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
    }
  }
  /**
   * One frame: the HUD's classes; then the text box, a busy step, the race's countdown or a Nuzlocke nickname, else the player
   * moves and acts; then the timers, the follower, the cat, the people and the picture (not on a catch-up step: skipDraw).
   */
  function frameStep(skipDraw = false) {
    frame++;
    if (skipDraw !== 'nodraw') gamepadStep();
    // (one owner per part of the screen: a menu hides the HUD under it, a race has the top to itself, and on a touch screen the
    //  stick and A/B step aside for speech and choices, which a tap answers)
    root.classList.toggle('hl-inmenu', !!menu?.isOpen?.());
    root.classList.toggle('hl-talk', !!(text || choice || busy?.kind === 'wait'));
    root.classList.toggle('hl-race', !!(game || gameCard));
    root.classList.toggle('hl-titling', !!vista);
    if (!map) {
      drawWait();
      return;
    }
    if (ART_LOST.n !== artLostSeen || frame % 600 === 0) artCheck(); // (and every ten seconds, for a canvas lost while the page stayed in front)
    if (menu?.isOpen?.() || choice) player.moving = false;
    else if (text) {
      player.moving = false;
      idleFrames = 0;
      if ((pressA || pressB) && frame - (text.at || 0) > 12) sayNext();
    } // (a line shows at least 12 frames before a press moves on)
    else if (busy) {
      player.moving = false;
      idleFrames = 0;
      stepBusy();
    } else if (game?.count > 0) {
      player.moving = false;
      stepGame();
    } // (the race's 3-2-1: no moving yet)
    else if (++idleFrames > 30 && nickDue()) {
      player.moving = false;
      idleFrames = 0;
      nickAsk(nickDue());
    } // (a Nuzlocke names every Pokémon it gets: catches, gifts, the starter; once the overworld has been calm for half a second)
    else {
      stepPlayer();
      if (game && !busy && !text) stepGame();
      if (!busy && !text && !game) dnStep();
      if (game) {
      } else if (!busy && player.moving && touchWild()) {
      } else if (pressA && !text && !busy) interact();
    }
    pressA = pressB = false;
    if (camOv && camOv.t < camOv.n) camOv.t++;
    if (shakeT > 0) shakeT--;
    if (flashT > 0) flashT--;
    for (const actor of [player, ...people]) if (actor.emote && --actor.emote.t <= 0) actor.emote = null;
    loadFollowerSheets();
    followStep(false);
    if (catRun && !busy && !text) stepCat();
    stepPeople();
    if (!skipDraw) draw();
  }
  // Glimmer Glade's mushroom ring (hooks.js RING): an original pale toadstool, a little different each (i)
  function drawToadstool(context, x, y, i) {
    const w = 4 + (i % 3),
      h = 4 + ((i * 7) % 3),
      capColors = ['#e8d6f4', '#f4c8e6', '#d8c8fa'],
      capColor = capColors[i % 3];
    context.fillStyle = 'rgba(24,60,32,0.28)';
    context.beginPath();
    context.ellipse(x + 1, y, w + 1, 1.6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2a1e30';
    context.fillRect(x - 2, y - h - 1, 4, h + 1);
    context.fillStyle = '#f2ead8';
    context.fillRect(x - 1, y - h, 2, h); // (the stem)
    context.fillStyle = '#2a1e30';
    context.fillRect(x - w - 1, y - h - 4, 2 * w + 2, 4);
    context.fillRect(x - w + 1, y - h - 6, 2 * w - 2, 2); // (the cap's ink: a little dome)
    context.fillStyle = capColor;
    context.fillRect(x - w, y - h - 4, 2 * w, 3);
    context.fillRect(x - w + 2, y - h - 5, 2 * w - 4, 1);
    context.fillStyle = '#fff6ff';
    context.fillRect(x - w + 2, y - h - 4, 1, 1);
    context.fillRect(x + 1, y - h - 3, 1, 1);
    if (w > 4) context.fillRect(x + w - 2, y - h - 4, 1, 1);
    context.fillStyle = 'rgba(120,70,140,0.6)';
    context.fillRect(x - w, y - h - 2, 2 * w, 1);
  }
  // the glade's mirror side: the scene reflected over itself, the colours turned, drifting motes; eases in and out
  function drawMirror() {
    const endsAt = +save.flags['hook:mirror'],
      msLeft = endsAt - Date.now(),
      amount = Math.max(0, Math.min(1, (HOOKS.RING.ms - msLeft) / 1200, msLeft / 2500));
    ctx.save();
    ctx.filter = `hue-rotate(${Math.round(125 * amount)}deg) saturate(${1 + 0.5 * amount}) brightness(${1 + 0.35 * amount})`;
    ctx.drawImage(canvas, 0, 0, CW, CH);
    ctx.restore(); // (colours turned to the other side: green grass pink, blue water gold)
    ctx.save();
    ctx.globalAlpha = 0.2 * amount;
    ctx.translate(CW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0, CW, CH);
    ctx.restore(); // (the reflection)
    const vignette = ctx.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * 0.3, CW / 2, CH / 2, Math.max(CW, CH) * 0.7);
    vignette.addColorStop(0, 'rgba(255,170,240,0)');
    vignette.addColorStop(1, `rgba(255,170,240,${0.35 * amount})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 40; i++) {
      const x = (i * 97 + frame * (0.3 + (i % 5) * 0.1)) % CW,
        y = CH - ((i * 53 + frame * (0.5 + (i % 3) * 0.2)) % CH),
        alpha = amount * (0.4 + 0.4 * Math.sin(frame * 0.07 + i));
      ctx.fillStyle = `rgba(255,225,255,${alpha})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  /**
   * One frame of what holds the controls. A fade switches at frame 14 and ends at 28. A battle's flash asks the server at frame
   * 50 (advTower, advHook, advLegend, advTrainer or advEncounter, by what started it) and gives up after 400 frames unanswered.
   */
  function stepBusy() {
    const task = busy;
    if (task.kind === 'wait') return;
    task.t++;
    if (task.kind === 'fade' && task.t === 14) task.then();
    if (task.kind === 'fade' && task.t >= 28) busy = null;
    if (task.kind === 'flash' && task.t === 50 && !task.asked) {
      task.asked = true;
      sendMsg(
        task.tower
          ? { t: 'advTower', op: task.tower, fac: task.fac || 'tower', ids: task.ids, picks: task.picks }
          : task.hook
            ? { t: 'advHook', id: task.hook, act: 'battle' }
            : task.legend
              ? { t: 'advLegend', id: task.legend }
              : task.trainer
                ? { t: 'advTrainer', id: task.trainer, map: map.id, ...(task.rematch ? { rematch: true } : {}) }
                : {
                    t: 'advEncounter',
                    area: task.area,
                    kind: task.enc,
                    want: task.want,
                    map: map.id,
                    ...(task.dexnav ? { dexnav: true } : {}),
                  },
      );
    }
    if (task.kind === 'flash' && task.t > 50 * 8) {
      busy = null;
      toast('No answer from the server for the battle.');
    }
  }
  /**
   * The people's own life by their walk mode ('turn' by default, 'still' for trainers): 'turn' looks round every 180 frames,
   * 'wander' steps to a tile within 2 of home every 150, and anyone with a goal walks to it (sp, else 0.8 px a frame). They wait
   * while talking, and while busy unless under the title.
   */
  function stepPeople() {
    for (const person of people) {
      if (person.walking || (busy && !vista) || text) continue; // (the title's town goes on living under the logo)
      person.t++;
      const mode = person.walk || person.D.walk || (person.trainer ? 'still' : 'turn');
      if (mode === 'turn' && person.t % 180 === 0) person.face = ['down', 'left', 'right', 'up'][Math.floor(Math.random() * 4)];
      if (mode === 'wander' && person.t % 150 === 0) {
        const dir = ['down', 'left', 'right', 'up'][Math.floor(Math.random() * 4)],
          [dx, dy] = DIRV[dir];
        person.face = dir;
        const tx = tileOf(person.px) + dx,
          ty = tileOf(person.py) + dy;
        if (
          Math.abs(tx - person.home[0]) <= 2 &&
          Math.abs(ty - person.home[1]) <= 2 &&
          !map.solid(tx, ty) &&
          !(tx === tileOf(player.x) && ty === tileOf(player.y)) &&
          !personAt(tx, ty)
        )
          person.goal = [tx * T + T / 2, ty * T + T - 3];
      }
      if (person.goal) {
        const [gx, gy] = person.goal;
        person.px += Math.sign(gx - person.px) * Math.min(person.sp || 0.8, Math.abs(gx - person.px));
        person.py += Math.sign(gy - person.py) * Math.min(person.sp || 0.8, Math.abs(gy - person.py));
        person.walkT = (person.walkT || 0) + 1;
        if (person.px === gx && person.py === gy) person.goal = null;
      }
    }
  }
  // start: the frame loop, the play clock and the music; stop: the loop, the held keys, the stick and the music
  function start() {
    if (!raf) {
      tickAt = 0;
      tickBacklog = 0;
      raf = requestAnimationFrame(tick);
    }
    playTimeStart = performance.now();
    playTheme();
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    held.clear();
    stick = null;
    areaMusic(null);
  }

  // ---------------------------------------------------------------- drawing
  /**
   * The camera: the top-left corner (cx, cy) and the size (vw, vh) of the view, in world pixels, cx and cy rounded to whole screen
   * pixels. On the title it drifts over the town; else it follows the player and stays inside the map, then a scene's camera move
   * (camOv) and the screen shake are added. isFree leaves those two out; no caller passes it.
   */
  function camera(isFree = false) {
    const viewW = CW / ZOOM,
      viewH = CH / ZOOM;
    if (vista) {
      // the title: a slow drift from the lighthouse and the sea up to the houses and back, eased at both ends
      // (2400 frames each way: from 89% to 20% of the free width, and from 92% to 15% of the free height)
      const halfPeriod = 2400,
        phase = ((frame - vista.t0) % (2 * halfPeriod)) / halfPeriod,
        sweep = phase < 1 ? phase : 2 - phase,
        eased = sweep * sweep * (3 - 2 * sweep),
        rangeX = art.W - viewW,
        rangeY = art.H - viewH;
      const cx = rangeX <= 0 ? rangeX / 2 : rangeX * (0.89 - 0.69 * eased),
        cy = rangeY <= 0 ? rangeY / 2 : rangeY * (0.92 - 0.77 * eased); // (it starts with the lighthouse to the right of the logo and the sea along the bottom)
      return { cx: Math.round(cx * ZOOM) / ZOOM, cy: Math.round(cy * ZOOM) / ZOOM, vw: viewW, vh: viewH };
    }
    let cx = player.x - viewW / 2,
      cy = player.y - 12 - viewH / 2;
    cx = art.W <= viewW ? (art.W - viewW) / 2 : Math.max(0, Math.min(art.W - viewW, cx));
    cy = art.H <= viewH ? (art.H - viewH) / 2 : Math.max(0, Math.min(art.H - viewH, cy));
    if (camOv && !isFree) {
      const progress = camOv.t / camOv.n,
        eased = progress < 0.5 ? 2 * progress * progress : 1 - (2 - 2 * progress) ** 2 / 2; // (a scene's camera move, eased)
      const target = camOv.back ? { x: cx, y: cy } : { x: camOv.x1, y: camOv.y1 };
      cx = camOv.x0 + (target.x - camOv.x0) * eased;
      cy = camOv.y0 + (target.y - camOv.y0) * eased;
      cx = art.W <= viewW ? (art.W - viewW) / 2 : Math.max(0, Math.min(art.W - viewW, cx));
      cy = art.H <= viewH ? (art.H - viewH) / 2 : Math.max(0, Math.min(art.H - viewH, cy));
    }
    if (shakeT > 0 && !isFree) {
      cx += (Math.random() - 0.5) * 3;
      cy += (Math.random() - 0.5) * 3;
    }
    return { cx: Math.round(cx * ZOOM) / ZOOM, cy: Math.round(cy * ZOOM) / ZOOM, vw: viewW, vh: viewH };
  }
  // Corriden Gym: wind streaks along every running lane in its fan's colour, the vents with the colours they flip, and the
  // weathervanes on the north wall (one per fan: spinning while it runs)
  function drawFans(context, view) {
    // Corriden Gym in Gemini's look (research/advstyle/pieces/gym_1_corriden): running lanes are glowing cyan swooshes with a
    // thread in their fan's colour, a lane at rest is a faint dashed trace; vents are blue pads with gold rims and a dot per
    // fan they flip; the fans in the walls, pillars and the turbine spin while they run; weathervanes swing in the wind.
    const lanes = [];
    for (const [fanId, fan] of Object.entries(map.fans))
      for (const [dir, x, y, w = 1, h = 1] of fan.lanes)
        lanes.push({ f: fanId, d: dir, x, y, w, h, on: fanOn[fanId], col: fan.color || '#fff' });
    for (const lane of lanes) {
      const [dx, dy] = PUSH[lane.d],
        isHorizontal = !!dx,
        len = (isHorizontal ? lane.w : lane.h) * T,
        x0 = lane.x * T,
        y0 = lane.y * T;
      if (x0 > view.x1 || x0 + lane.w * T < view.x0 || y0 > view.y1 || y0 + lane.h * T < view.y0) continue;
      const pointAt = (along, offset) =>
        isHorizontal ? [x0 + (dx > 0 ? along : len - along), y0 + 8 + offset] : [x0 + 8 + offset, y0 + (dy > 0 ? along : len - along)];
      if (!lane.on) {
        context.fillStyle = 'rgba(220,236,255,0.35)';
        // (frame * 0 is always 0: the dashes of a lane at rest stand still)
        for (let along = (frame * 0) % 8; along < len; along += 8) {
          const [px, py] = pointAt(along, 0);
          context.fillRect(px - 1, py, 3, 1);
        }
        continue;
      }
      for (let k = 0; k < 3; k++) {
        const offset = (k - 1) * 4,
          phase = frame * 0.06 + k * 2.1;
        context.lineCap = 'round';
        context.beginPath();
        for (let along = 0; along <= len; along += 2) {
          const wave = Math.sin(along * 0.09 + phase) * 2.2,
            [px, py] = pointAt(along, offset + wave);
          if (along === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        }
        context.strokeStyle = 'rgba(120,230,255,0.35)';
        context.lineWidth = 4;
        context.stroke();
        context.strokeStyle = k === 1 ? lane.col : 'rgba(240,252,255,0.95)';
        context.lineWidth = k === 1 ? 1.4 : 1.1;
        context.stroke();
      }
      for (let i = 0; i < Math.max(2, len / 24); i++) {
        const along = (frame * 1.6 + i * 37) % len,
          [px, py] = pointAt(along, Math.sin(i * 1.7) * 4);
        context.fillStyle = 'rgba(255,255,255,0.9)';
        context.fillRect(px - 2, py, 4, 1);
      }
    }
    for (const vent of map.vents || []) {
      const x = vent.x * T + 8,
        y = vent.y * T + 9;
      context.fillStyle = 'rgba(20,40,80,0.25)';
      context.beginPath();
      context.ellipse(x, y + 2, 8, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#7a5a20';
      context.beginPath();
      context.ellipse(x, y, 8, 5.5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e0b850';
      context.beginPath();
      context.ellipse(x, y - 0.5, 7.2, 4.8, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#2c58a8';
      context.beginPath();
      context.ellipse(x, y - 0.5, 5.6, 3.6, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#6a9ae4';
      context.beginPath();
      context.ellipse(x - 1, y - 1.6, 3.4, 1.6, 0, 0, Math.PI * 2);
      context.fill();
      vent.flip.forEach((fanId, i) => {
        const px = x + (i - (vent.flip.length - 1) / 2) * 4.5;
        context.fillStyle = '#1c2230';
        context.beginPath();
        context.arc(px, y - 0.5, 2.2, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = map.fans[fanId].color;
        context.beginPath();
        context.arc(px, y - 0.5, 1.6, 0, Math.PI * 2);
        context.fill();
      });
    }
    // spinning blades in the fans' housings (the housings are painted, web/adventure/paint.js)
    for (const housing of map.objects || []) {
      if (!['wallfan', 'fanpillar', 'turbine'].includes(housing.kind)) continue;
      const isRunning = !!(housing.fan && fanOn[housing.fan]),
        widthPx = housing.w * T,
        heightPx = housing.h * T; // (a fan with no lane stands still)

      const cx = housing.x * T + widthPx / 2,
        cy = housing.kind === 'fanpillar' ? housing.y * T + Math.min(widthPx, heightPx) * 0.42 : housing.y * T + heightPx / 2,
        radius = housing.kind === 'fanpillar' ? Math.min(widthPx, heightPx) * 0.34 : Math.min(widthPx, heightPx) * 0.36;
      if (cx + radius < view.x0 || cx - radius > view.x1 || cy + radius < view.y0 || cy - radius > view.y1) continue;
      const angle = isRunning ? frame * 0.22 : 0.3,
        bladeCount = housing.kind === 'turbine' ? 8 : 6;
      context.fillStyle = '#2a3040';
      context.beginPath();
      context.arc(cx, cy, radius + 1, 0, Math.PI * 2);
      context.fill();
      for (let k = 0; k < bladeCount; k++) {
        const bladeAngle = angle + (k * Math.PI * 2) / bladeCount;
        context.beginPath();
        context.moveTo(cx, cy);
        context.quadraticCurveTo(
          cx + Math.cos(bladeAngle + 0.5) * radius * 0.7,
          cy + Math.sin(bladeAngle + 0.5) * radius * 0.7,
          cx + Math.cos(bladeAngle + 0.25) * radius,
          cy + Math.sin(bladeAngle + 0.25) * radius,
        );
        context.lineTo(cx + Math.cos(bladeAngle - 0.1) * radius, cy + Math.sin(bladeAngle - 0.1) * radius);
        context.closePath();
        context.fillStyle = k % 2 ? '#d8d0b8' : '#c4bca4';
        context.fill();
        context.strokeStyle = '#5a5444';
        context.lineWidth = 0.8;
        context.stroke();
      }
      context.fillStyle = '#b08a30';
      context.beginPath();
      context.arc(cx, cy, radius * 0.2 + 1, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#f0d070';
      context.beginPath();
      context.arc(cx - 0.5, cy - 0.5, radius * 0.12 + 0.5, 0, Math.PI * 2);
      context.fill();
      if (isRunning) {
        context.fillStyle = 'rgba(160,240,255,0.18)';
        context.beginPath();
        context.arc(cx, cy, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    // weathervanes (objects of kind 'vane' with a fan): the arrow swings round while its fan runs; a vane with no fan stays still
    for (const vane of map.objects || []) {
      if (vane.kind !== 'vane') continue;
      const fanId = vane.fan && map.fans[vane.fan] ? vane.fan : null,
        x = vane.x * T + 8,
        y = vane.y * T + 4,
        isSpinning = fanId && fanOn[fanId];
      const angle = isSpinning ? Math.sin(frame * 0.05 + vane.x) * 0.5 + frame * 0.03 : 0;
      context.fillStyle = 'rgba(20,30,60,0.25)';
      context.beginPath();
      context.ellipse(x, y + 18, 5, 2, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#2a2e38';
      context.fillRect(x - 1, y - 6, 2, 24);
      context.fillRect(x - 7, y + 4, 14, 1.5);
      context.fillRect(x - 1.5, y + 16, 3, 2);
      context.save();
      context.translate(x, y - 6);
      context.rotate(angle);
      context.fillStyle = '#2a2e38';
      context.fillRect(-9, -1, 18, 2);
      context.beginPath();
      context.moveTo(9, -4);
      context.lineTo(14, 0);
      context.lineTo(9, 4);
      context.fill();
      context.fillStyle = fanId ? map.fans[fanId].color : '#8a90a0';
      context.fillRect(-12, -3, 4, 6);
      context.restore();
      context.fillStyle = isSpinning ? map.fans[fanId].color : '#3a4050';
      context.beginPath();
      context.arc(x, y - 9, 2.2, 0, Math.PI * 2);
      context.fill();
    }
  }
  // Fenmoor Gym in Gemini's look (research/advstyle/pieces/gym_2_fenmoor): a vine bridge is a woven band between wooden posts,
  // bright leafy green while it holds and dry twisted brown while it would snap; each post wears its vine's tag colour, and the
  // bell flowers carry a dot for every vine they swap. A rung bell glows and sways.
  function drawVines(context, view) {
    for (const [vineId, vine] of Object.entries(map.vines)) {
      const vinePoints = vine.pts.map(([x, y]) => [x * T, y * T]),
        bandWidth = (vine.w || 2) * T * 0.82,
        isHolding = vineOn[vineId];
      const xs = vinePoints.map((point) => point[0]),
        ys = vinePoints.map((point) => point[1]);
      if (
        Math.max(...xs) + bandWidth < view.x0 ||
        Math.min(...xs) - bandWidth > view.x1 ||
        Math.max(...ys) + bandWidth < view.y0 ||
        Math.min(...ys) - bandWidth > view.y1
      )
        continue;
      for (let i = 1; i < vinePoints.length; i++) {
        const [ax, ay] = vinePoints[i - 1],
          [bx, by] = vinePoints[i],
          len = Math.hypot(bx - ax, by - ay),
          ux = (bx - ax) / len,
          uy = (by - ay) / len,
          nx = -uy,
          ny = ux;
        const pointAt = (along, across) => [ax + ux * along + nx * across, ay + uy * along + ny * across];
        // the shadow it casts on the dark below, the band, then the strands woven along it
        context.fillStyle = 'rgba(0,0,0,0.35)';
        context.beginPath();
        for (const [along, across] of [
          [0, -bandWidth / 2],
          [len, -bandWidth / 2],
          [len, bandWidth / 2],
          [0, bandWidth / 2],
        ]) {
          const [x, y] = pointAt(along, across);
          context.lineTo(x + 3, y + 7);
        }
        context.fill();
        const polyline = (points, color, lineWidth) => {
          context.strokeStyle = color;
          context.lineWidth = lineWidth;
          context.beginPath();
          points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
          context.stroke();
        };
        if (isHolding) {
          // green: a thick woven band of living vines with leaves
          context.fillStyle = '#2f7a22';
          context.beginPath();
          for (const [along, across] of [
            [0, -bandWidth / 2],
            [len, -bandWidth / 2],
            [len, bandWidth / 2],
            [0, bandWidth / 2],
          ]) {
            const [x, y] = pointAt(along, across);
            context.lineTo(x, y);
          }
          context.fill();
          const strands = ['#4fae32', '#7fd44a', '#3a9028', '#9be05a'];
          for (let k = 0; k < 7; k++) {
            const baseAcross = (k / 6 - 0.5) * bandWidth * 0.86,
              points = [];
            for (let along = 0; along <= len; along += 3) points.push(pointAt(along, baseAcross + Math.sin(along * 0.22 + k * 1.7) * 2.2));
            polyline(points, strands[k % 4], 2.6);
          }
          for (let along = 6; along < len - 4; along += 9) {
            const [x, y] = pointAt(along, Math.sin(along * 0.7) * bandWidth * 0.32);
            context.fillStyle = '#a6e46a';
            context.beginPath();
            context.ellipse(x, y, 2.6, 1.4, along, 0, Math.PI * 2);
            context.fill();
          } // leaves
          for (const side of [-1, 1]) {
            const points = [];
            for (let along = 0; along <= len; along += 4) points.push(pointAt(along, (side * bandWidth) / 2 + Math.sin(along * 0.3) * 0.8));
            polyline(points, '#1e5416', 1.6);
          }
        } else {
          // brown: a dry net of twisted twigs, the dark showing through
          for (let twigStart = -bandWidth; twigStart < len; twigStart += 9)
            for (const side of [-1, 1]) {
              const twigFrom = Math.max(0, twigStart),
                twigTo = Math.min(len, twigStart + bandWidth),
                points = [];
              for (let along = twigFrom; along <= twigTo; along += 2)
                points.push(pointAt(along, side * ((along - twigStart) / bandWidth - 0.5) * bandWidth + Math.sin(along * 0.8) * 0.8));
              if (points.length > 1) {
                polyline(points, '#3a2410', 2.6);
                polyline(points, side > 0 ? '#8a5a30' : '#7a5232', 1.4);
              }
            }
          for (const railSide of [-1, -0.35, 0.35, 1]) {
            const points = [];
            for (let along = 0; along <= len; along += 3)
              points.push(pointAt(along, (railSide * bandWidth) / 2 + Math.sin(along * 0.4 + railSide * 3) * 1.1));
            const isEdge = Math.abs(railSide) === 1;
            polyline(points, '#2a1808', isEdge ? 4.4 : 3);
            polyline(points, isEdge ? '#a8784a' : '#8a5a30', isEdge ? 2.6 : 1.6);
          } // the twisted rails and runners
        }
        // posts at both ends, tied with the vine's tag colour
        for (const along of [0, len])
          for (const side of [-1, 1]) {
            const [x, y] = pointAt(along, (side * bandWidth) / 2);
            context.fillStyle = '#3a2412';
            context.fillRect(x - 3, y - 9, 6, 11);
            context.fillStyle = '#8a6038';
            context.fillRect(x - 2, y - 9, 4, 10);
            context.fillStyle = '#b08050';
            context.fillRect(x - 2, y - 9, 4, 2);
            context.fillStyle = vine.tag || '#fff';
            context.fillRect(x - 3, y - 5, 6, 2);
          }
      }
    }
  }
  function drawBell(context, bell) {
    const x = bell.x * T + 8,
      y = bell.y * T + 14,
      age = bell.rang != null ? frame - bell.rang : 999,
      sway = age < 60 ? Math.sin(age * 0.4) * (1 - age / 60) * 0.5 : Math.sin(frame * 0.03 + bell.x) * 0.05;
    const isPink = bell.color === 'pink',
      glow = isPink ? [255, 190, 200] : [170, 240, 235],
      bodyShades = isPink ? ['#f6d6dc', '#f0b6c4', '#d48aa0'] : ['#e6fbf6', '#b6ece4', '#7cc8c0'];
    const glowAlpha = 0.35 + 0.15 * Math.sin(frame * 0.05 + bell.x) + (age < 60 ? 0.5 * (1 - age / 60) : 0);
    const glowGradient = context.createRadialGradient(x, y - 16, 2, x, y - 16, 26);
    glowGradient.addColorStop(0, `rgba(${glow},${glowAlpha})`);
    glowGradient.addColorStop(1, `rgba(${glow},0)`);
    context.fillStyle = glowGradient;
    context.fillRect(x - 26, y - 42, 52, 52);
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(x + 1, y, 9, 3, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2e6a28';
    for (const side of [-1, 1]) {
      context.beginPath();
      context.ellipse(x + side * 6, y - 3, 7, 3, side * 0.5, 0, Math.PI * 2);
      context.fill();
    } // leaves at its foot
    context.strokeStyle = '#3a8a2e';
    context.lineWidth = 2.4;
    context.beginPath();
    context.moveTo(x - 2, y - 2);
    context.quadraticCurveTo(x - 6, y - 26, x + 3, y - 30);
    context.stroke(); // the stem, arching over
    context.save();
    context.translate(x + 3, y - 29);
    context.rotate(sway);
    context.fillStyle = '#3f9a30';
    context.beginPath();
    context.ellipse(0, 1, 5, 2.4, 0, 0, Math.PI * 2);
    context.fill(); // the calyx
    context.fillStyle = bodyShades[2];
    context.beginPath();
    context.moveTo(-5, 2);
    context.quadraticCurveTo(-7, 12, -10, 17);
    context.lineTo(10, 17);
    context.quadraticCurveTo(7, 12, 5, 2);
    context.closePath();
    context.fill();
    context.fillStyle = bodyShades[1];
    context.beginPath();
    context.moveTo(-4, 2);
    context.quadraticCurveTo(-5, 12, -8, 16);
    context.lineTo(6, 16);
    context.quadraticCurveTo(4, 12, 3, 2);
    context.closePath();
    context.fill();
    context.fillStyle = bodyShades[0];
    context.beginPath();
    context.moveTo(-3, 3);
    context.quadraticCurveTo(-3, 10, -5, 14);
    context.lineTo(-1, 14);
    context.quadraticCurveTo(-1, 8, 0, 3);
    context.closePath();
    context.fill();
    context.fillStyle = bodyShades[2];
    for (const scallopX of [-8, -3, 3, 8]) {
      context.beginPath();
      context.arc(scallopX, 17, 2.6, 0, Math.PI);
      context.fill();
    } // the scalloped rim
    context.fillStyle = '#f8f0a0';
    context.fillRect(-1, 15, 2, 4);
    context.restore(); // the clapper
    bell.swap.forEach((vineId, i) => {
      const px = x + (i - (bell.swap.length - 1) / 2) * 6;
      context.fillStyle = '#1a1a14';
      context.beginPath();
      context.arc(px, y + 4, 2.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = map.vines[vineId]?.tag || '#fff';
      context.beginPath();
      context.arc(px, y + 4, 1.9, 0, Math.PI * 2);
      context.fill();
    });
  }
  // Saltreach Gym in Gemini's look (research/advstyle/pieces/gym_3_saltreach): the painter draws the basins low (dry brick floors,
  // teal puddles, the walkways, a mooring ring for each crate); the water is drawn here as it rises and falls. Full: clear blue over
  // the bricks, the walkways faint under it, the north faces drowned to near the coping, glints, and the crates afloat on their rings.
  // The basin tiles of a pool gym, worked out once per map: each tile's place, pool and letter, whether it is a north face (an 'x'
  // or '=' in its pool's first two rows), and the sides that border a tile outside the pools.
  const poolList = (gymMap) =>
    (gymMap._poolList ||= [...gymMap.poolTiles].map(([tileKey, poolId]) => {
      const [x, y] = tileKey.split(',').map(Number),
        tileChar = gymMap.at(x, y),
        area = gymMap.pools[poolId].area;
      return {
        x,
        y,
        p: poolId,
        ch: tileChar,
        face: (tileChar === 'x' || tileChar === '=') && y < area[1] + 2,
        edge: [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ].filter(([dx, dy]) => !gymMap.poolTiles.has(`${x + dx},${y + dy}`)),
      };
    }));
  // a repeatable number in [0, 1) for a tile and a seed (an integer hash): each glint keeps its place from frame to frame
  const glint = (x, y, seed) => {
    let hash = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
  };
  function drawPools(context, view) {
    // (each basin's water moves towards full or empty by 0.013 a frame: about 77 frames)
    for (const poolId of Object.keys(map.pools)) {
      const target = poolHigh[poolId] ? 1 : 0;
      poolLift[poolId] += Math.max(-0.013, Math.min(0.013, target - poolLift[poolId]));
    }
    for (const tile of poolList(map)) {
      const lift = poolLift[tile.p];
      if (lift <= 0.01) continue;
      const X = tile.x * T,
        Y = tile.y * T;
      if (X > view.x1 || X + T < view.x0 || Y > view.y1 || Y + T < view.y0) continue;
      if (tile.face) {
        const area = map.pools[tile.p].area,
          top = area[1] * T,
          waterline = top + 2 * T - lift * (2 * T - 7),
          y0 = Math.max(Y, waterline);
        if (y0 >= Y + T) continue;
        context.fillStyle = `rgba(52,118,184,${0.82 * Math.min(1, lift * 1.4)})`;
        context.fillRect(X, y0, T, Y + T - y0);
        if (waterline >= Y && waterline < Y + T) {
          context.fillStyle = `rgba(210,240,255,${0.75 * lift})`;
          context.fillRect(X, Math.round(waterline), T, 1);
          context.fillStyle = `rgba(150,206,240,${0.5 * lift})`;
          context.fillRect(X, Math.round(waterline) + 1, T, 1);
        }
        continue;
      }
      context.fillStyle =
        tile.ch === '&'
          ? `rgba(84,150,206,${0.55 * lift})`
          : tile.ch === '='
            ? `rgba(70,140,200,${0.5 * lift})`
            : `rgba(44,110,182,${0.84 * lift})`;
      context.fillRect(X, Y, T, T);
      for (const [dx, dy] of tile.edge) {
        context.fillStyle = `rgba(214,242,255,${0.55 * lift})`;
        if (dx) context.fillRect(dx > 0 ? X + T - 1 : X, Y, 1, T);
        else if (dy > 0) context.fillRect(X, Y + T - 1, T, 1);
      }
      for (let i = 0; i < 2; i++) {
        const shine = (Math.sin(frame * 0.035 + glint(tile.x, tile.y, i) * 6.28) + 1) / 2;
        if (shine < 0.72) continue; // glints on the water
        const gx = X + Math.floor(glint(tile.x, tile.y, 10 + i) * 13),
          gy = Y + Math.floor(glint(tile.x, tile.y, 20 + i) * 14);
        context.fillStyle = `rgba(240,250,255,${(shine - 0.72) * 3 * lift})`;
        context.fillRect(gx, gy, 3, 1);
        if (shine > 0.9) context.fillRect(gx + 1, gy - 1, 1, 3);
      }
    }
    // the round well stands up out of the water: its rim of blue coping, the top of its brick side (the walkway still goes in under it)
    if (map.well && poolLift[map.poolTiles.get(`${Math.floor(map.well[0])},${Math.floor(map.well[1])}`)] > 0.01) {
      const [cx, cy, rx, ry] = map.well.map((tiles) => tiles * T),
        lift = poolLift[map.poolTiles.get(`${Math.floor(map.well[0])},${Math.floor(map.well[1])}`)];
      context.save();
      context.beginPath();
      context.rect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 14);
      for (const tile of poolList(map))
        if (tile.ch === '&' && Math.abs(tile.x * T + 8 - cx) < rx && Math.abs(tile.y * T + 8 - cy) < ry + 10)
          context.rect(tile.x * T + T, tile.y * T, -T, T);
      context.clip('evenodd');
      context.fillStyle = '#7e6c58';
      context.beginPath();
      context.ellipse(cx, cy + 8 - 5 * lift, rx, ry, 0, 0, Math.PI);
      context.fill(); // the side, drowning as the water rises
      context.fillStyle = '#3c80c4';
      context.beginPath();
      context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      context.fill(); // the well's own water
      context.fillStyle = '#4a72b8';
      context.beginPath();
      context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      context.ellipse(cx, cy, rx - 9, ry - 8, 0, 0, Math.PI * 2);
      context.fill('evenodd');
      context.strokeStyle = '#1e2e58';
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(cx, cy, rx - 0.5, ry - 0.5, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = '#8eb0e6';
      context.beginPath();
      context.ellipse(cx, cy, rx - 2, ry - 2, 0, Math.PI, Math.PI * 2);
      context.stroke();
      context.strokeStyle = '#2a4280';
      for (let i = 0; i < 22; i++) {
        const angle = (i / 22) * Math.PI * 2;
        context.beginPath();
        context.moveTo(cx + Math.cos(angle) * (rx - 9), cy + Math.sin(angle) * (ry - 8));
        context.lineTo(cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry);
        context.stroke();
      } // the blocks' joints
      context.restore();
    }
    // the crates, riding up on their ropes as the water comes in
    for (const tileKey of map.crateAt) {
      const [tx, ty] = tileKey.split(',').map(Number),
        lift = poolLift[map.poolTiles.get(tileKey)];
      if (lift < 0.5) continue;
      const x = tx * T + 1,
        y = ty * T - 1 + Math.round((1 - lift) * 10 + Math.sin(frame * 0.05 + tx * 1.7 + ty) * 0.8),
        alpha = Math.min(1, (lift - 0.5) * 4);
      context.globalAlpha = alpha;
      context.fillStyle = 'rgba(20,50,90,0.45)';
      context.fillRect(x + 1, y + 13, 14, 3); // its wet shadow on the water
      context.fillStyle = '#3a2414';
      context.fillRect(x, y, 14, 15);
      context.fillStyle = '#8a5a30';
      context.fillRect(x + 1, y + 1, 12, 9);
      context.fillStyle = '#6a4224';
      context.fillRect(x + 1, y + 10, 12, 4); // the lid, the front
      context.fillStyle = '#b07a44';
      context.fillRect(x + 1, y + 1, 12, 1);
      context.fillRect(x + 1, y + 5, 12, 1);
      context.fillStyle = '#5a3a1e';
      context.fillRect(x + 1, y + 4, 12, 1);
      context.fillRect(x + 1, y + 8, 12, 1); // planks
      context.fillStyle = '#c89a5a';
      for (let i = 0; i < 9; i++) context.fillRect(x + 2 + i, y + 8 - Math.round(i * 0.75), 2, 1); // the brace across the lid
      context.fillStyle = '#4a2c16';
      context.fillRect(x + 1, y + 12, 12, 1);
      context.fillStyle = 'rgba(200,236,255,0.6)';
      context.fillRect(x - 1, y + 14, 16, 1); // the waterline on its side
      context.globalAlpha = 1;
    }
  }
  // a sluice wheel on its wooden frame: a brass-bound wheel with six spokes and handles, its hub in the colours of the basins it
  // turns; it spins for a moment after a turn
  function drawWheel(context, wheel) {
    const cx = wheel.x * T + 8,
      cy = wheel.y * T - 3,
      age = frame - (wheel.turned ?? -999);
    if (age < 60) wheel.ang = (wheel.ang || 0) + 0.16 * (1 - age / 60);
    context.fillStyle = 'rgba(30,24,16,0.3)';
    context.beginPath();
    context.ellipse(cx + 1, wheel.y * T + 15, 15, 3, 0, 0, Math.PI * 2);
    context.fill();
    for (const side of [-1, 1]) {
      context.fillStyle = '#3a2412';
      context.fillRect(cx + side * 13 - 3, cy - 4, 6, wheel.y * T + 16 - cy + 4);
      context.fillStyle = '#8a5a30';
      context.fillRect(cx + side * 13 - 2, cy - 3, 4, wheel.y * T + 15 - cy + 3);
      context.fillStyle = '#b07a44';
      context.fillRect(cx + side * 13 - 2, cy - 3, 1, wheel.y * T + 15 - cy + 3);
    } // the posts
    context.fillStyle = '#3a2412';
    context.fillRect(cx - 16, cy + 7, 32, 6);
    context.fillStyle = '#8a5a30';
    context.fillRect(cx - 15, cy + 8, 30, 4);
    context.fillStyle = '#b07a44';
    context.fillRect(cx - 15, cy + 8, 30, 1); // the beam
    context.fillStyle = '#5a6068';
    context.fillRect(cx - 2, cy, 4, 9);
    context.fillStyle = '#9aa2ac';
    context.fillRect(cx - 1, cy, 1, 9); // the spindle
    context.save();
    context.translate(cx, cy);
    context.rotate(wheel.ang || 0);
    context.strokeStyle = '#3a2410';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(0, 0, 10, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = '#c8903c';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, 10, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = '#e8b860';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(0, 0, 10, Math.PI * 1.1, Math.PI * 1.6);
    context.stroke();
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      context.strokeStyle = '#7a4c22';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(Math.cos(angle) * 3, Math.sin(angle) * 3);
      context.lineTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
      context.stroke();
      context.fillStyle = '#3a2410';
      context.beginPath();
      context.arc(Math.cos(angle) * 13, Math.sin(angle) * 13, 2.2, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8a050';
      context.beginPath();
      context.arc(Math.cos(angle) * 13, Math.sin(angle) * 13, 1.3, 0, Math.PI * 2);
      context.fill();
    } // spokes, handles
    wheel.pools.forEach((poolId, i) => {
      context.fillStyle = map.pools[poolId].color;
      context.beginPath();
      context.arc(0, 0, 4, (i / wheel.pools.length) * Math.PI * 2, ((i + 1) / wheel.pools.length) * Math.PI * 2);
      context.lineTo(0, 0);
      context.fill();
    });
    context.fillStyle = '#20242a';
    context.beginPath();
    context.arc(0, 0, 1.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
  // Thornwick Gym in Gemini's look (research/advstyle/pieces/gym_4_thornwick): the painter draws the ledges, the pit, the breaks and
  // the deck sunk in the sand; here the vortices turn (a stone's new pit opens and spins up, a closed one is a hairline crack), grains
  // of sand stream down the breaks, the plain stones and the switch-stones sit in the ledges (sunk once pressed; a switch-stone's
  // marks lit once it has taken) and the bridge's deck rises. Below, sand pours from the ceiling onto the piles under open swirls.
  // The swirls of the sand gym, worked out once per map: each group of touching pit tiles of one kind ('%', or the stone that opens
  // it, map.pitTiles) with its tiles, its stone (null for '%'), whether it is a chute (over 4 tiles), its centre and radius (px).
  const sinkSwirls = (gymMap) =>
    (gymMap._sinkSwirls ||= (() => {
      const swirls = [],
        seen = new Set(),
        kindOf = (x, y) => (gymMap.at(x, y) === '%' ? '%' : gymMap.pitTiles?.has(`${x},${y}`) ? gymMap.pitTiles.get(`${x},${y}`) : null);
      for (let y = 0; y < gymMap.h; y++)
        for (let x = 0; x < gymMap.w; x++) {
          const kind = kindOf(x, y);
          if (kind == null || seen.has(`${x},${y}`)) continue;
          const group = [],
            stack = [[x, y]];
          seen.add(`${x},${y}`);
          while (stack.length) {
            const [tx, ty] = stack.pop();
            group.push([tx, ty]);
            for (const [dx, dy] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              const neighbourKey = `${tx + dx},${ty + dy}`;
              if (!seen.has(neighbourKey) && kindOf(tx + dx, ty + dy) === kind) {
                seen.add(neighbourKey);
                stack.push([tx + dx, ty + dy]);
              }
            }
          }
          const xs = group.map((tile) => tile[0]),
            ys = group.map((tile) => tile[1]);
          swirls.push({
            tiles: group,
            stone: kind === '%' ? null : kind,
            chute: group.length > 4,
            cx: ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * T,
            cy: ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * T,
            r: ((Math.max(...xs) - Math.min(...xs) + 1) * T) / 2 + 2,
          });
        }
      return swirls;
    })());
  // The sand piles under the swirls, grouped once per map: touching piles fed from the same place (from, stone) make one group,
  // with its centre (px) and whether it is a chute (over 4 tiles).
  const pileGroups = (gymMap) =>
    (gymMap._pileGroups ||= (() => {
      const groups = [];
      for (const pile of gymMap.sandPiles || []) {
        const group = groups.find(
          (candidate) =>
            candidate.from === pile.from &&
            candidate.stone === pile.stone &&
            candidate.tiles.some(([tx, ty]) => Math.abs(tx - pile.x) + Math.abs(ty - pile.y) <= 1),
        );
        if (group) group.tiles.push([pile.x, pile.y]);
        else groups.push({ from: pile.from, stone: pile.stone, tiles: [[pile.x, pile.y]] });
      }
      for (const group of groups) {
        group.cx = (group.tiles.reduce((sum, tile) => sum + tile[0], 0) / group.tiles.length) * T + 8;
        group.cy = (group.tiles.reduce((sum, tile) => sum + tile[1], 0) / group.tiles.length) * T + 8;
        group.chute = group.tiles.length > 4;
      }
      return groups;
    })());
  function drawSink(context, view) {
    const inView = (x, y, margin = 24) => x > view.x0 - margin && x < view.x1 + margin && y > view.y0 - margin && y < view.y1 + margin;
    // (three kinds of map come here: the floor with the sand piles draws the falling sand only; Ironvale Gym (map.plates) its
    //  drawbridge and plates; the rest, Thornwick Gym, its swirls, the bridge's deck and the stones)
    if (map.sandPiles) {
      for (const pile of pileGroups(map)) {
        if (!inView(pile.cx, pile.cy, 60) || (pile.stone != null && !save.flags[`${pile.from}:stone${pile.stone}`])) continue; // sand pouring down onto a pile
        for (const [tx, ty] of pile.chute ? pile.tiles.filter((_, i) => i % 2 === 0) : [[pile.cx / T - 0.5, pile.cy / T - 0.5]]) {
          const x0 = tx * T + 8,
            y1 = ty * T + 8,
            y0 = Math.max(view.y0 - 8, y1 - (pile.chute ? 30 : 90)),
            w = pile.chute ? 8 : 7;
          if (!pile.chute) {
            const gradient = context.createLinearGradient(0, y0, 0, y1);
            gradient.addColorStop(0, 'rgba(240,200,120,0)');
            gradient.addColorStop(0.3, 'rgba(240,200,120,0.32)');
            gradient.addColorStop(1, 'rgba(255,220,140,0.55)');
            context.fillStyle = gradient;
            context.fillRect(x0 - w / 2, y0, w, y1 - y0);
          }
          for (let i = 0; i < (pile.chute ? 2 : 6); i++) {
            const drop = (frame * 2.2 + i * 37 + tx * 13) % (y1 - y0),
              grainX = x0 - w / 2 + ((i * 5 + tx) % w);
            context.fillStyle = 'rgba(255,236,170,0.85)';
            context.fillRect(grainX, y0 + drop, 1, 2);
          }
        }
      }
      return;
    }
    if (map.plates) {
      // (Ironvale Gym: the drawbridge comes down on its chains once plate III takes; the blue plates, their numerals lit once taken)
      bridgeLift += Math.max(-0.02, Math.min(0.02, (bridgeUp() ? 1 : 0) - bridgeLift));
      const tiles = [...map.bridgeTiles].map((tileKey) => tileKey.split(',').map(Number)),
        x0 = Math.min(...tiles.map((tile) => tile[0])) * T,
        x1 = (Math.max(...tiles.map((tile) => tile[0])) + 1) * T,
        y0 = Math.min(...tiles.map((tile) => tile[1])) * T,
        y1 = (Math.max(...tiles.map((tile) => tile[1])) + 1) * T;
      if (inView(x0, y0, 80)) {
        const len = (y1 - y0) * bridgeLift; // the deck swings down from the platform's edge: drawn from the top, as long as it has come down
        context.fillStyle = '#2a2a30';
        context.fillRect(x0 - 2, y0, 2, y1 - y0);
        context.fillRect(x1, y0, 2, y1 - y0);
        if (len > 1) {
          context.fillStyle = '#3c3e46';
          context.fillRect(x0, y0, x1 - x0, len);
          context.fillStyle = '#7a7e88';
          context.fillRect(x0 + 1, y0, x1 - x0 - 2, len - 1);
          context.fillStyle = '#5e626c';
          for (let yy = y0 + 6; yy < y0 + len; yy += 8) context.fillRect(x0 + 1, yy, x1 - x0 - 2, 1);
          context.fillStyle = '#9ea2ac';
          for (let xx = x0 + 4; xx < x1 - 2; xx += 8) for (let yy = y0 + 3; yy < y0 + len - 2; yy += 8) context.fillRect(xx, yy, 1, 1);
        }
        context.strokeStyle = '#8a8a90';
        context.lineWidth = 1;
        for (const chainX of [x0 + 1, x1 - 1]) {
          context.beginPath();
          context.moveTo(chainX, y0 - 10);
          context.lineTo(chainX + (chainX < (x0 + x1) / 2 ? 2 : -2), y0 + len);
          context.stroke();
        }
      } // the chains
      const downCount = switchesDown(),
        switchText = map.switchText;
      (map.switches || []).forEach((plate, k) => {
        const x = plate.x * T,
          y = plate.y * T,
          sinceBounce = frame - (plate.bounced ?? -999),
          isSunk = k < downCount || sinceBounce < 20;
        if (!inView(x, y)) return;
        context.fillStyle = '#26282e';
        context.fillRect(x + 1, y + 2, 14, 13);
        context.fillStyle = isSunk ? '#2a5ab4' : '#3c78e0';
        context.fillRect(x + 2, y + (isSunk ? 4 : 3), 12, 10);
        context.fillStyle = isSunk ? '#3c6ec8' : '#6aa0f4';
        context.fillRect(x + 2, y + (isSunk ? 4 : 3), 12, 2);
        const isLit = k < downCount,
          label = switchText?.marks?.[k] || String(k + 1);
        context.fillStyle = isLit ? '#ffd86a' : '#14203c';
        for (let i = 0; i < label.length; i++) context.fillRect(x + 8 - label.length * 1.5 + i * 3, y + (isSunk ? 7 : 6), 1, 5);
      });
      return;
    }
    // the swirls: vortices turning, the breaks streaming, a stone's pit opening
    for (const swirl of sinkSwirls(map)) {
      if (!inView(swirl.cx, swirl.cy, swirl.r + 30)) continue;
      if (swirl.chute) {
        for (const [tx, ty] of swirl.tiles)
          for (let i = 0; i < 2; i++) {
            const drop = (frame * 1.4 + i * 8 + tx * 5 + ty * 3) % T,
              grainX = tx * T + 3 + ((tx * 7 + i * 5 + ty) % 10);
            context.fillStyle = 'rgba(250,222,156,0.8)';
            context.fillRect(grainX, ty * T + drop, 1, 2);
          }
        continue;
      }
      const isOpen = swirl.stone == null || stoneOpen(swirl.stone),
        age = swirl.stone == null ? 999 : frame - (map.stones[swirl.stone].opened ?? -999),
        grow = isOpen ? (age < 70 ? Math.max(0, age / 70) : 1) : 0;
      if (!isOpen || grow < 1) {
        context.strokeStyle = 'rgba(90,60,30,0.7)';
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(swirl.cx - 9, swirl.cy - 2);
        context.lineTo(swirl.cx - 3, swirl.cy + 1);
        context.lineTo(swirl.cx + 2, swirl.cy - 1);
        context.lineTo(swirl.cx + 9, swirl.cy + 3);
        context.moveTo(swirl.cx - 3, swirl.cy + 1);
        context.lineTo(swirl.cx - 1, swirl.cy + 6);
        context.stroke();
      } // a hairline crack in the ground
      if (grow <= 0) continue;
      const radius = swirl.r * grow,
        squash = 0.78;
      context.save();
      context.beginPath();
      context.ellipse(swirl.cx, swirl.cy, radius, radius * squash, 0, 0, Math.PI * 2);
      context.clip();
      const gradient = context.createRadialGradient(swirl.cx, swirl.cy, 0, swirl.cx, swirl.cy, radius);
      gradient.addColorStop(0, 'rgba(60,36,16,0.95)');
      gradient.addColorStop(0.35, 'rgba(150,104,56,0.75)');
      gradient.addColorStop(1, 'rgba(226,186,120,0.15)');
      context.fillStyle = gradient;
      context.fillRect(swirl.cx - radius, swirl.cy - radius, radius * 2, radius * 2);
      for (let k = 0; k < 4; k++) {
        context.strokeStyle = k % 2 ? 'rgba(120,80,40,0.65)' : 'rgba(252,232,178,0.75)';
        context.lineWidth = 1.4;
        context.beginPath();
        for (let progress = 0; progress <= 1.001; progress += 0.06) {
          const armRadius = radius * (1 - progress) + 1,
            angle = frame * 0.07 + (k * Math.PI) / 2 + progress * 5.2,
            x = swirl.cx + Math.cos(angle) * armRadius,
            y = swirl.cy + Math.sin(angle) * armRadius * squash;
          if (progress === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }
      context.restore();
    }
    // the bridge's deck: sunk in the sand, it rises once the last switch-stone has taken
    if (map.bridgeTiles) {
      bridgeLift += Math.max(-0.01, Math.min(0.01, (bridgeUp() ? 1 : 0) - bridgeLift));
      const axis = (map._bridgeAxis ||= (() => {
        const tiles = [...map.bridgeTiles].map((tileKey) => tileKey.split(',').map(Number)),
          x0 = Math.min(...tiles.map((tile) => tile[0])),
          x1 = Math.max(...tiles.map((tile) => tile[0])),
          endPoint = (column) => {
            const columnTiles = tiles.filter((tile) => tile[0] === column);
            return [(column + 1) * T, (columnTiles.reduce((sum, tile) => sum + tile[1], 0) / columnTiles.length + 0.5) * T];
          };
        const [ax, ay] = endPoint(x0),
          [bx, by] = endPoint(x1);
        return { ax, ay, L: Math.hypot(bx - ax, by - ay), ang: Math.atan2(by - ay, bx - ax) };
      })()); // (as the painter: a straight span over the stair-stepped tiles)
      if (bridgeLift > 0.01 && inView(axis.ax, axis.ay, axis.L + 40)) {
        context.save();
        context.translate(axis.ax, axis.ay + Math.round((1 - bridgeLift) * 9));
        context.rotate(axis.ang);
        context.globalAlpha = Math.min(1, bridgeLift * 1.6);
        context.fillStyle = '#5e574c';
        context.fillRect(-10, -12, axis.L + 18, 25);
        context.fillStyle = '#bcb4a2';
        context.fillRect(-10, -12, axis.L + 18, 23); // the deck's slabs
        context.fillStyle = '#8c8472';
        for (let slabX = -10; slabX < axis.L + 8; slabX += 12) context.fillRect(slabX, -12, 1, 23);
        context.fillRect(-10, -1, axis.L + 18, 1);
        for (let seamX = -4; seamX < axis.L + 8; seamX += 12) context.fillRect(seamX, -12, 1, 11);
        context.fillStyle = '#ddd6c4';
        context.fillRect(-10, -12, axis.L + 18, 1);
        context.globalAlpha = 1;
        context.restore();
      }
    }
    // the stones: a plain round stone, or a switch-stone with its marks
    const drawStone = (stone, isSunk, marks, isLit, bounce) => {
      const x = stone.x * T + 8,
        y = stone.y * T + 9 + (isSunk ? 2 : 0) + bounce;
      if (!inView(x, y)) return;
      context.fillStyle = 'rgba(60,40,20,0.35)';
      context.beginPath();
      context.ellipse(x + 1, stone.y * T + 13, 8, 3, 0, 0, Math.PI * 2);
      context.fill();
      if (!isSunk) {
        context.fillStyle = '#5a554e';
        context.beginPath();
        context.ellipse(x, y + 1, 7.5, 4.6, 0, 0, Math.PI * 2);
        context.fill();
      } // its side
      context.fillStyle = '#3e3a34';
      context.beginPath();
      context.ellipse(x, y - 1, 7.5, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = isSunk ? '#8e8a82' : '#aaa69c';
      context.beginPath();
      context.ellipse(x, y - 1.5, 6.5, 4, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = isSunk ? '#a29e96' : '#cac6bc';
      context.beginPath();
      context.ellipse(x - 1.5, y - 2.5, 3.5, 1.8, 0, 0, Math.PI * 2);
      context.fill();
      if (marks)
        for (let i = 0; i < marks; i++) {
          const markX = x + (i - (marks - 1) / 2) * 3.2,
            markY = y - 1.5;
          if (isLit) {
            context.fillStyle = 'rgba(255,190,80,0.35)';
            context.beginPath();
            context.arc(markX, markY, 2.6, 0, Math.PI * 2);
            context.fill();
          }
          context.fillStyle = isLit ? '#ffcc5a' : '#4a4640';
          context.fillRect(Math.round(markX) - 1, Math.round(markY) - 1, 2, 2);
        }
    };
    (map.stones || []).forEach((stone, i) => drawStone(stone, stoneOpen(i), 0, false, 0));
    const downCount = switchesDown();
    (map.switches || []).forEach((plate, k) => {
      const sinceBounce = frame - (plate.bounced ?? -999);
      drawStone(plate, k < downCount, k + 1, k < downCount, sinceBounce < 24 ? Math.round(Math.sin((sinceBounce / 24) * Math.PI) * 2) : 0);
    });
  }
  // the three gauge tanks over the dais (the painter draws the panel and the glass): each tube shows its basin's water
  function drawTanks(context, panel) {
    const left = panel.x * T,
      top = panel.y * T,
      widthPx = panel.w * T,
      heightPx = panel.h * T,
      poolIds = Object.keys(map.pools),
      tubeTop = top + 18,
      tubeBottom = top + heightPx - 26;
    poolIds.forEach((poolId, i) => {
      const cx = Math.round(left + (widthPx * (i + 1)) / (poolIds.length + 1)),
        level = tubeBottom - (tubeBottom - tubeTop) * (0.12 + 0.82 * poolLift[poolId]),
        color = map.pools[poolId].color;
      context.fillStyle = color;
      context.fillRect(cx - 6, Math.round(level), 12, Math.round(tubeBottom - level));
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.fillRect(cx - 6, Math.round(level), 12, 2);
      context.fillRect(cx - 4, Math.round(level) + 3, 2, Math.max(0, Math.round(tubeBottom - level) - 5));
      for (let k = 0; k < 2; k++) {
        const bubbleY = tubeBottom - ((frame * 0.4 + k * 23 + i * 11) % Math.max(1, tubeBottom - level));
        if (bubbleY > level + 2) {
          context.fillStyle = 'rgba(255,255,255,0.5)';
          context.fillRect(cx - 1 + k * 3, Math.round(bubbleY), 2, 2);
        }
      }
    }); // (bubbles rising)
  }
  // ---------------------------------------------------------------- the 2.5D view (web/adventure/ow25.js, a look test, 2026-12-11)
  // Only the picture changes: the 2D art stood up in depth under the battle camera; the same walking, tiles, warps and battles.
  // Its own setting ('pbr.hl25'), off by default; the V key or the 2.5D button. The 2D canvas stays on top, transparent, for the
  // speech bubbles, fades, flashes and the battle transitions. Not yet in 2.5D (they stay 2D): dark caves, the sky, under the sea, rooms.
  // (on: the setting; view: the ow25.js view once it is made; loading: its import; map, art, n: what the view was built from;
  //  failed: no WebGL, or it was lost: 2D from then on; nt: night25's canvases)
  const mode25 = { on: store25(), view: null, loading: null, map: null, failed: false };
  /** The 2.5D setting in localStorage ('pbr.hl25'): read when called with no argument, else written. */
  function store25(isOn) {
    try {
      if (isOn === undefined) return JSON.parse(localStorage.getItem('pbr.hl25') || 'false');
      localStorage.setItem('pbr.hl25', JSON.stringify(isOn));
    } catch {
      return false;
    }
  }
  function set25(isOn) {
    mode25.on = isOn;
    store25(isOn);
    const button = $('adv25Btn');
    if (button) {
      button.textContent = isOn ? '2.5D on' : '2.5D';
      button.setAttribute('aria-pressed', String(isOn));
    }
    if (!isOn) $('advCanvas25').hidden = true;
  }
  // (the puzzle gyms stay 2D: their live layers (wind lanes and fans, vines, pools, the sinking sand) are drawn in 2D only, and their side
  //  walls lay flat in 2.5D: "first gym in 2.5D: wind tunnels missing, side walls flat on the floor, turbines stop", forum 2026-12-18)
  const canUse25 = () => !vista && !(map?.laneTiles || map?.vineTiles || map?.pools || map?.stones || map?.switches || map?.sandPiles);
  /**
   * Draws the frame in 2.5D, then on the 2D canvas over it: the weather, a dark cave's circle of sight, the speech bubbles and
   * drawScreen(). Returns false while ow25.js is loading or after it failed; draw() then draws the frame in 2D.
   */
  function draw25(cam, view) {
    if (!mode25.view) {
      if (!mode25.loading && !mode25.failed)
        mode25.loading = import('/adventure/ow25.js')
          .then((ow25Module) => {
            if (!ow25Module.supported()) throw new Error('no WebGL');
            mode25.view = ow25Module.createOW25($('advCanvas25'), () => {
              console.warn('[adv25] WebGL lost: back to 2D');
              mode25.view = null;
              mode25.map = null;
              mode25.failed = true;
              $('advCanvas25').hidden = true;
            });
          })
          .catch((error) => {
            console.warn('[adv25] back to 2D:', error);
            mode25.failed = true;
            set25(false);
          });
      return false;
    }
    if (mode25.map !== map || mode25.art !== art || mode25.n !== art.items.length) {
      mode25.view.setMap(map, art);
      mode25.map = map;
      mode25.art = art;
      mode25.n = art.items.length;
    } // (n: a tree cut or a rock smashed takes its item out: the map is stood up again)
    const items = dynItems([], view);
    mode25.view.render({ C: cam, items, frame, V: view, cw: CW, ch: CH, night: night25() });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    if (map.weather && !map.indoor) {
      ctx.setTransform(ZOOM, 0, 0, ZOOM, -cam.cx * ZOOM, -cam.cy * ZOOM);
      try {
        art.sky(ctx, frame, view);
      } catch {}
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } // (rain, snow, sand, ash: over the picture, as in 2D)
    if (map.dark) {
      // a dark cave: the same small circle of sight as in 2D (wide with the Glow Lantern), round where the camera sees the player
      const sightRadius = (canField('flash') ? 7.5 : 2.2) * T,
        playerOnScreen = mode25.view.project(player.x, player.y, 8),
        edgeOnScreen = mode25.view.project(player.x + sightRadius, player.y, 8);
      if (playerOnScreen.ok) {
        const radius = Math.max(20, Math.hypot(edgeOnScreen.x - playerOnScreen.x, edgeOnScreen.y - playerOnScreen.y)),
          gradient = ctx.createRadialGradient(
            playerOnScreen.x,
            playerOnScreen.y,
            radius * 0.55,
            playerOnScreen.x,
            playerOnScreen.y,
            radius,
          );
        gradient.addColorStop(0, 'rgba(4,3,8,0)');
        gradient.addColorStop(1, 'rgba(4,3,8,0.94)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CW, CH);
      }
    }
    $('advCanvas25').hidden = false;
    for (const actor of [player, ...people])
      if (actor.emote) {
        // the speech bubbles, over the heads where the camera sees them (as big as in 2D)
        const x = actor === player ? player.x : actor.px,
          y = (actor === player ? player.y : actor.py) - (actor.legend ? 20 : 0),
          screenPos = mode25.view.project(x, y, 0);
        if (screenPos.ok) {
          ctx.setTransform(ZOOM, 0, 0, ZOOM, screenPos.x - x * ZOOM, screenPos.y - y * ZOOM);
          drawEmote(ctx, x, y, actor.emote);
        }
      }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawScreen();
    return true;
  }
  // the night in 2.5D: the same lights as the 2D night (layLights), over the whole map, every few frames: mul darkens the ground
  // (the 2D night sheet), add lays each light on in its own colour, tint is the night colour the standing cards take
  function night25() {
    if (map.indoor || map.dark || ['cave', 'underwater'].includes(map.biome)) return null;
    const darkness = HOOKS.darkness(hourNow());
    if (darkness <= 0) return null;
    const nightStrength = Math.min(1, darkness / 0.4),
      deep = Math.min(1, darkness / 0.66),
      artW = art.W,
      artH = art.H,
      gain = Math.max(0.6, Math.min(1.15, 100 / groundBrightness(art))) * 1.2;
    const nightColor = NIGHT.map((channel) => Math.round(255 + (Math.min(255, channel * gain) - 255) * deep));
    const sheets = (mode25.nt ||= { mul: document.createElement('canvas'), add: document.createElement('canvas'), at: -99, art: null });
    let dirty = false;
    // (the sheets are drawn again every 4 frames, and at once for a new map)
    if (sheets.art !== art || frame - sheets.at >= 4) {
      for (const sheetCanvas of [sheets.mul, sheets.add])
        if (sheetCanvas.width !== artW || sheetCanvas.height !== artH) {
          sheetCanvas.width = artW;
          sheetCanvas.height = artH;
        }
      const lights = darkness > 0.1 ? nightLights() : [],
        mulCtx = sheets.mul.getContext('2d'),
        addCtx = sheets.add.getContext('2d');
      mulCtx.globalCompositeOperation = 'source-over';
      mulCtx.globalAlpha = 1;
      mulCtx.fillStyle = `rgb(${nightColor})`;
      mulCtx.fillRect(0, 0, artW, artH);
      layLights(mulCtx, lights, 0, 0, 0.95, false, nightStrength);
      addCtx.clearRect(0, 0, artW, artH);
      layLights(addCtx, lights, 0, 0, 0.7, true, nightStrength); // (stronger than the 2D night's 0.46: seen at a slant the pools read weaker)
      sheets.at = frame;
      sheets.art = art;
      dirty = true;
    }
    return { mul: sheets.mul, add: sheets.add, tint: nightColor, dirty };
  }
  // the things drawn over the ground that change as you play (the player, people, the follower, pickups, the hooks' props): the 2D
  // view sorts them in with the painter's own (art.items); the 2.5D view (ow25.js) stands each on a card at x (h, w: its box)
  // (view is not used here: everything is added, on screen or not)
  function dynItems(items, view) {
    const up = soar || flyLift;
    if (up && !player.hide) items.push({ y: player.y - 0.2, x: player.x, h: 8, w: 72, flat: true, draw: (c) => airShadow(c, up.h) }); // (on the ground, under the trees)
    items.push({
      y: player.y,
      x: player.x,
      h: up ? 40 + 200 : 40,
      w: up ? 132 : 40, // (Rayquaza stretched out is 142 px long; a card is 12 px wider than this)
      me: !up,
      top: !!up,
      draw: (context) => drawPlayer(context),
    }); // (top: up in the air, over the trees and roofs)
    if (player.rod && !player.hide)
      items.push({ y: player.y + (player.face === 'up' ? -0.5 : 0.5), x: player.x, h: 40, w: 64, draw: (context) => drawRod(context) }); // (fishing: the rod and its float, behind the player when facing the water up)
    if (
      !player.hide &&
      !player.surf &&
      !soar &&
      follow.key &&
      !follow.away &&
      !map.noFollow &&
      map.biome !== 'sky' &&
      map.biome !== 'underwater' &&
      !people.some((person) => Math.abs(person.px - follow.x) < 13 && Math.abs(person.py - follow.y) < 13)
    )
      items.push({ y: follow.y, x: follow.x, h: 56, w: 56, draw: (context) => drawFollower(context) }); // (never drawn into a person: "Pikachu ears on the Old Fisher")
    for (const person of people)
      items.push({
        y: person.py,
        x: person.px,
        h: person.legend ? 140 : 44,
        w: person.legend ? 150 : 40,
        person: person,
        draw: (context) => drawPerson(context, person),
      });
    if (dnHide && dnHide.mapId === map.id)
      items.push({ y: dnHide.ty * T + T - 2, x: dnHide.tx * T + T / 2, h: 24, w: 24, draw: (c) => drawDn(c) }); // (the DexNav's hidden Pokémon)
    for (const item of map.items || []) {
      if (item.hidden || picked(item)) continue;
      const x = item.x * T + 8,
        y = item.y * T + 12;
      items.push({
        y,
        x,
        h: 16,
        w: 16,
        draw: (context) => {
          context.fillStyle = 'rgba(24,60,32,0.3)';
          context.beginPath();
          context.ellipse(x + 1, y + 1, 5, 2, 0, 0, Math.PI * 2);
          context.fill();
          // (an original pickup, not a Poké Ball: Sondre 2026-11-29, the overworld stays free of the games' designs) a small tied
          // canvas satchel with a brass clasp, glinting now and then
          if (BRAND.pokeBalls) {
            context.fillStyle = '#15151b';
            context.beginPath();
            context.arc(x, y - 5, 5, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = '#e0302a';
            context.beginPath();
            context.arc(x, y - 5, 4, Math.PI, 0);
            context.fill();
            context.fillStyle = '#f4f4f6';
            context.beginPath();
            context.arc(x, y - 5, 4, 0, Math.PI);
            context.fill();
            context.fillStyle = '#15151b';
            context.fillRect(x - 4, y - 6, 8, 1);
            context.fillRect(x - 2, y - 7, 4, 3);
            context.fillStyle = '#fff';
            context.fillRect(x - 1, y - 6, 2, 1);
            if ((frame >> 5) % 4 === 0) context.fillRect(x - 2, y - 8, 1, 1);
            return;
          } // (BRAND: a Poké Ball in this build, web/adventure/brand.js)
          context.fillStyle = '#15151b';
          context.fillRect(x - 5, y - 8, 10, 8);
          context.fillRect(x - 4, y - 9, 8, 1);
          context.fillRect(x - 2, y - 11, 4, 2);
          context.fillStyle = '#b8874e';
          context.fillRect(x - 4, y - 7, 8, 6);
          context.fillStyle = '#d4a868';
          context.fillRect(x - 4, y - 7, 8, 2);
          context.fillStyle = '#8a5e32';
          context.fillRect(x - 4, y - 2, 8, 1);
          context.fillStyle = '#5a3a1e';
          context.fillRect(x - 1, y - 10, 2, 3);
          context.fillStyle = '#f2c94c';
          context.fillRect(x - 1, y - 5, 2, 2);
          if ((frame >> 5) % 4 === 0) {
            context.fillStyle = '#fff';
            context.fillRect(x + 2, y - 8, 1, 1);
            context.fillRect(x - 3, y - 11, 1, 1);
          }
        },
      });
    }
    const BERRY_COLORS = {
      oranberry: '#3a6ae8',
      sitrusberry: '#f3c63a',
      pechaberry: '#f58ab8',
      cheriberry: '#e8341c',
      rawstberry: '#5ac878',
      chestoberry: '#7a4ad0',
      aspearberry: '#f0e070',
    };
    for (const sign of map.signs || []) {
      if (!sign.berry) continue;
      const x = sign.x * T + 8,
        y = sign.y * T + 14,
        isRipe = save.flags?.[berryFlag(sign)] !== world.SIDE?.berryDay?.();
      items.push({
        y,
        x,
        h: 30,
        w: 24,
        draw: (context) => {
          context.fillStyle = 'rgba(24,60,32,0.3)';
          context.beginPath();
          context.ellipse(x + 1, y, 9, 3, 0, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#2a1c10';
          context.fillRect(x - 2, y - 9, 5, 9);
          context.fillStyle = '#7a5030';
          context.fillRect(x - 1, y - 9, 3, 9);
          context.fillStyle = '#a06a3c';
          context.fillRect(x - 1, y - 9, 1, 9); /* (polish: an inked berry tree in the trees' style) */
          for (const [radius, color, ox, oy] of [
            [9, '#1e3a1c', 0, 0],
            [8, '#2e6a30', 0, 0],
            [6, '#3f8a40', -1, -1],
            [4, '#62aa52', -2, -3],
            [1.5, '#9ed27a', -3, -4],
          ]) {
            context.fillStyle = color;
            context.beginPath();
            context.arc(x + ox, y - 15 + oy, radius, 0, Math.PI * 2);
            context.fill();
          }
          if (isRipe)
            for (const [ox, oy] of [
              [-5, -13],
              [3, -17],
              [2, -10],
              [-2, -19],
              [5, -12],
            ]) {
              context.fillStyle = '#1a1a22';
              context.fillRect(x + ox - 1, y + oy - 1, 4, 4);
              context.fillStyle = BERRY_COLORS[sign.berry] || '#e8341c';
              context.fillRect(x + ox, y + oy, 2, 2);
              context.fillStyle = '#fff';
              context.fillRect(x + ox, y + oy, 1, 1);
            }
        },
      });
    }
    for (const item of map.items || []) {
      if (!item.hidden || picked(item)) continue;
      const phase = (frame + item.x * 37 + item.y * 53) % 300;
      if (phase > 14) continue; // (a hidden item glints now and then)
      const x = item.x * T + 8,
        y = item.y * T + 9,
        shine = Math.sin((phase / 14) * Math.PI);
      items.push({
        y: y + 4,
        draw: (context) => {
          context.fillStyle = `rgba(255,255,230,${0.9 * shine})`;
          context.fillRect(x - 3 * shine, y, 6 * shine + 1, 1);
          context.fillRect(x, y - 3 * shine, 1, 6 * shine + 1);
        },
      });
    }
    HOOKS.ctx.flags = save?.flags || null;
    HOOKS.ctx.hour = hourNow();
    if (map.id === HOOKS.FROGS.map) frogPads(items);
    if (HOOKS.ctx.notes.length) floatNotes(items); // (Mistral's bell tune: a ♪ rising from each chime as it rings)   // (Sourmire's frog chorus: the singers' pads and the risen path)
    for (const prop of map.hookProps || []) {
      if (!HOOKS.propHere(prop)) continue;
      if (prop.code) {
        codeProp(items, prop);
        continue;
      }
      const name = prop.img(save?.flags),
        isDim = name.endsWith('#dim'),
        image = isDim ? hookDim(name) : hookImg(name),
        size = HOOKS.HOOK_SPRITES[isDim ? name.slice(0, -4) : name];
      if (!size) continue; // (the threads' pylons, stones and caravan, hooks.js propsOn)
      const centerX = (prop.x + prop.w / 2) * T,
        baseY = (prop.y + 1) * T,
        x = Math.round(centerX - size[0] / 2),
        y = baseY - size[1] + (prop.bob ? Math.round(Math.sin(frame * 0.07 + prop.x * 1.7) * 1.5) + 2 : 0); // (bob: a buoy riding the swell, a little sunk in)
      items.push({
        y: baseY - 1,
        x: centerX,
        h: size[1],
        draw: (context) => {
          if (!prop.bob) {
            context.fillStyle = 'rgba(24,60,32,0.3)';
            context.beginPath();
            context.ellipse(centerX + 1, baseY - 2, Math.max(5, size[0] * 0.42), 3, 0, 0, Math.PI * 2);
            context.fill();
          }
          // (naturalWidth: a broken picture is 'complete' too; one that failed to load threw every frame, live 2026-12-15)
          if (image.complete && (image.cv || image.naturalWidth)) context.drawImage(image.cv || image, x, y);
        },
      });
    }
    if (map.id === HOOKS.RING.map) {
      const ring = HOOKS.RING,
        cx = ring.x * T + T / 2,
        cy = ring.y * T + T / 2; // Glimmer Glade's mushroom ring (hooks.js RING): pale toadstools, drawn in code
      ring.caps.forEach(([ox, oy], i) =>
        items.push({ y: cy + oy, x: cx + ox, h: 16, w: 16, draw: (context) => drawToadstool(context, cx + ox, cy + oy, i) }),
      );
    }
    for (const bell of map.bells || [])
      items.push({ y: bell.y * T + 14, x: bell.x * T + 8, h: 30, draw: (context) => drawBell(context, bell) });
    for (const wheel of map.wheels || [])
      items.push({ y: wheel.y * T + 15, x: wheel.x * T + 8, h: 34, draw: (context) => drawWheel(context, wheel) });
    if (map.pools)
      for (const tanks of map.objects)
        if (tanks.kind === 'salttanks') items.push({ y: -0.5, draw: (context) => drawTanks(context, tanks) });
    for (const boulderKey of boulders) {
      const [bx, by] = boulderKey.split(',').map(Number),
        x = bx * T + 8,
        y = by * T + 15; // a Strength boulder: a round grey rock with a lit top
      items.push({
        y,
        x,
        h: 18,
        draw: (context) => {
          context.fillStyle = 'rgba(20,20,24,0.35)';
          context.beginPath();
          context.ellipse(x + 1, y, 8, 3, 0, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#2c2a2e';
          context.beginPath();
          context.ellipse(x, y - 7, 8.5, 8, 0, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#6e6a70';
          context.beginPath();
          context.ellipse(x, y - 7.5, 7.5, 7, 0, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#9a959c';
          context.beginPath();
          context.ellipse(x - 2, y - 10, 4.5, 3.5, -0.4, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#c8c3ca';
          context.fillRect(x - 4, y - 12, 2, 1);
          context.fillStyle = '#4a464c';
          context.fillRect(x + 2, y - 5, 3, 1);
          context.fillRect(x - 1, y - 3, 2, 1);
        },
      });
    }
    return items;
  }
  function draw() {
    // view: the part of the world on the screen (world px), so that what is off screen can be skipped
    const cam = camera(),
      view = { x0: cam.cx, y0: cam.cy, x1: cam.cx + cam.vw, y1: cam.cy + cam.vh };
    if (mode25.on && canUse25() && draw25(cam, view)) return;
    $('advCanvas25').hidden = true;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    WORLD_STATE.sailsStill = !!save && !save.beaten?.calm_grunt_w2; // (REGION step 4: the windmills stand still until the clamp's grunts are beaten)
    ctx.fillStyle = map.indoor
      ? map.room
        ? '#0c0a09'
        : '#000'
      : map.biome === 'sky'
        ? '#7ec0f0'
        : map.biome === 'underwater'
          ? '#0e2a4a'
          : map.biome === 'cave'
            ? '#14100c'
            : '#17401f';
    ctx.fillRect(0, 0, CW, CH);
    ctx.setTransform(ZOOM, 0, 0, ZOOM, -cam.cx * ZOOM, -cam.cy * ZOOM);
    if (map.room) {
      // (a room stands in its outer wall with a soft shadow round it, and a threshold at the door: it used to be a bare rectangle on black)
      const w = map.w * T,
        h = map.h * T;
      const wallThickness = 10; // (the outer wall has a thickness, lit along its top and left, in shade along its bottom and right: a building cut open, not a thin frame on black. Round 4)
      for (let k = 5; k >= 1; k--) {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(
          -wallThickness - 1 - k * 2,
          -wallThickness + 1 - k * 2,
          w + wallThickness * 2 + 2 + k * 4,
          h + wallThickness * 2 + 2 + k * 4,
        );
      }
      ctx.fillStyle = '#120c08';
      ctx.fillRect(-wallThickness - 1, -wallThickness - 1, w + wallThickness * 2 + 2, h + wallThickness * 2 + 2);
      ctx.fillStyle = '#4c3826';
      ctx.fillRect(-wallThickness, -wallThickness, w + wallThickness * 2, h + wallThickness * 2);
      ctx.fillStyle = '#6a5038';
      ctx.fillRect(-wallThickness, -wallThickness, w + wallThickness * 2, 2);
      ctx.fillStyle = '#5a442e';
      ctx.fillRect(-wallThickness, -wallThickness + 2, 1, h + wallThickness * 2 - 2);
      ctx.fillStyle = '#382818';
      ctx.fillRect(-wallThickness, h + wallThickness - 2, w + wallThickness * 2, 2);
      ctx.fillRect(w + wallThickness - 1, -wallThickness + 2, 1, h + wallThickness * 2 - 2);
      ctx.fillStyle = '#2c2016';
      ctx.fillRect(-2, -2, w + 4, h + 4);
      for (let tx = 0; tx < map.w; tx++)
        if (map.at(tx, map.h - 1) === 'D') {
          ctx.fillStyle = '#8a7458';
          ctx.fillRect(tx * T - 1, h, T + 2, wallThickness + 1);
          ctx.fillStyle = '#a89070';
          ctx.fillRect(tx * T - 1, h, T + 2, 1);
          ctx.fillStyle = '#6a5840';
          ctx.fillRect(tx * T - 1, h + wallThickness, T + 2, 1);
        }
    }
    ctx.drawImage(art.ground, 0, 0);
    art.under(ctx, frame, view);
    if (map.vineTiles) drawVines(ctx, view);
    if (map.pools) drawPools(ctx, view);
    if (map.stones || map.switches || map.sandPiles) drawSink(ctx, view);
    const shadow = (x, y) => {
      ctx.fillStyle = 'rgba(24,60,32,0.26)';
      ctx.beginPath();
      ctx.ellipse(x + 1, y, 7, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    if (!player.surf && !player.hide && !soar && !flyLift) shadow(player.x, player.y);
    for (const person of people) shadow(person.px, person.py);
    const items = art.items.filter(
      (item) =>
        item.y < 0 ||
        (item.y > view.y0 - 4 && item.y - (item.h || 80) < view.y1 && (item.x == null || (item.x > view.x0 - 60 && item.x < view.x1 + 60))),
    ); // (y < 0: flat things on the ground, drawn first)
    dynItems(items, view);
    items.sort((a, b) => (a.top ? 1 : 0) - (b.top ? 1 : 0) || a.y - b.y);
    // behind something tall (a well, a pillar, a palm) the player is hidden, and shows through as a soft pale shape, only where they
    // are covered. The thing itself stays whole: it used to fade to half, which read as a ghost of a prop (the blind judges, 2026-12-06).
    const px0 = player.x - 9,
      px1 = player.x + 9,
      py0 = player.y - 30,
      py1 = player.y + 1,
      covering = [];
    for (const item of items) {
      if (!player.hide && !soar && item.y > player.y + 1 && (item.oh || item.h || 0) > 18 && item.x != null) {
        const halfW = (item.w || 28) / 2,
          top = item.y - (item.oh || item.h),
          overlap = Math.min(py1, item.y) - Math.max(py0, top);
        if (item.x + halfW > px0 + 3 && item.x - halfW < px1 - 3 && overlap > 6) covering.push(item);
      } /* (a real overlap: more than 6 px of the player hidden) */
      item.draw(ctx, frame, view);
    }
    hidA += ((covering.length ? 1 : 0) - hidA) * 0.2;
    if (covering.length && hidA > 0.03) {
      try {
        // (two 72 px canvases round the player: the player's figure, and what covers it, which cuts the figure down to the
        //  covered part)
        const size = 72,
          ox = Math.round(player.x) - size / 2,
          oy = Math.round(player.y) - size + 14;
        hidCv ||= [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: size, height: size }));
        const [shapeCtx, maskCtx] = hidCv.map((layer) => layer.getContext('2d'));
        for (const layerCtx of [shapeCtx, maskCtx]) {
          layerCtx.setTransform(1, 0, 0, 1, 0, 0);
          layerCtx.globalCompositeOperation = 'source-over';
          layerCtx.globalAlpha = 1;
          layerCtx.clearRect(0, 0, size, size);
          layerCtx.imageSmoothingEnabled = false;
          layerCtx.translate(-ox, -oy);
        }
        drawPlayer(shapeCtx);
        for (const item of covering) item.draw(maskCtx, frame, view);
        shapeCtx.setTransform(1, 0, 0, 1, 0, 0);
        shapeCtx.globalCompositeOperation = 'source-in';
        shapeCtx.fillStyle = '#eaf2ff';
        shapeCtx.fillRect(0, 0, size, size); // (the player's shape, pale)
        shapeCtx.globalCompositeOperation = 'destination-in';
        shapeCtx.drawImage(hidCv[1], 0, 0); // (only where the thing in front covers them)
        ctx.save();
        ctx.globalAlpha = 0.4 * hidA;
        ctx.drawImage(hidCv[0], ox, oy);
        ctx.restore();
      } catch {}
    }
    if (map.indoor)
      for (let ty = Math.max(0, Math.floor(view.y0 / T)); ty < Math.min(map.h, Math.ceil(view.y1 / T)); ty++)
        for (let tx = 0; tx < map.w; tx++)
          if (map.at(tx, ty) === '!') {
            const isHot = ventHot(tx, ty),
              x = tx * T,
              y = ty * T;
            if (isHot) {
              for (let i = 0; i < 4; i++) {
                const flameH = 6 + ((frame * 3 + i * 7 + tx * 5) % 8);
                ctx.fillStyle = i % 2 ? 'rgba(255,200,60,0.85)' : 'rgba(240,90,30,0.8)';
                ctx.fillRect(x + 2 + i * 3, y + T - flameH - 2, 3, flameH);
              }
            } else {
              ctx.fillStyle = 'rgba(255,120,40,0.25)';
              ctx.fillRect(x + 3, y + 9, 10, 3);
            }
          }
    if (map.laneTiles) drawFans(ctx, view);
    if (map._wx === undefined) map._wx = map.weather || null; // (Route 4's endless rain, paint.js weather: off once the player stops Team Harness's cloud tanks, hooks.js TANKS)
    map.weather = map._wx === 'rain' && map.biome === 'rain' && save?.flags?.['hook:rainstop'] ? null : map._wx;
    if (map.indoor) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, map.w * T, map.h * T);
      ctx.clip();
      art.sky(ctx, frame, view);
      ctx.restore();
    } // (a room's light shafts stay in the room: the sunken wreck's used to run over the black outside it)
    else art.sky(ctx, frame, view);
    for (const actor of [player, ...people])
      if (actor.emote)
        drawEmote(
          ctx,
          actor === player ? player.x : actor.px,
          (actor === player ? player.y : actor.py) - (actor.legend ? 20 : 0),
          actor.emote,
        );
    if (map.dark) {
      // a dark cave (map.dark: Rustvein, Victory Road): a small circle of sight, wide with the Glow Lantern (Flash; POST_GYM3.md)
      const sightRadius = (canField('flash') ? 7.5 : 2.2) * T,
        gradient = ctx.createRadialGradient(player.x, player.y - 8, sightRadius * 0.55, player.x, player.y - 8, sightRadius);
      gradient.addColorStop(0, 'rgba(4,3,8,0)');
      gradient.addColorStop(1, 'rgba(4,3,8,0.94)');
      ctx.fillStyle = gradient;
      ctx.fillRect(view.x0 - T, view.y0 - T, view.x1 - view.x0 + 2 * T, view.y1 - view.y0 + 2 * T);
    }
    for (const burst of bursts)
      if (burst.kind === 'motes') {
        burst.t++;
        burst.x += burst.vx * 0.4 + Math.sin((burst.t + burst.n) / 9) * 0.6;
        burst.y += burst.vy * 0.5;
        const alpha = Math.sin((Math.PI * burst.t) / burst.n); // (the mushroom ring: glowing motes drifting up)
        ctx.fillStyle = `rgba(255,190,245,${alpha})`;
        ctx.fillRect(burst.x - 1, burst.y, 3, 1);
        ctx.fillRect(burst.x, burst.y - 1, 1, 3);
      }
    for (const burst of bursts)
      if (burst.kind !== 'motes') {
        burst.t++;
        burst.x += burst.vx + Math.sin((burst.t + burst.y) / 6);
        burst.y += burst.vy;
        const flap = (burst.t >> 2) % 2,
          alpha = 1 - burst.t / burst.n; // (bats: little dark wings flapping away)
        ctx.fillStyle = `rgba(28,20,40,${alpha})`;
        ctx.fillRect(burst.x - 1, burst.y - 1, 3, 2);
        ctx.fillRect(burst.x - 4, burst.y - (flap ? 3 : 0), 3, 2);
        ctx.fillRect(burst.x + 2, burst.y - (flap ? 3 : 0), 3, 2);
      }
    bursts = bursts.filter((burst) => burst.t < burst.n);
    if (!map.indoor && !map.dark && !['cave', 'underwater'].includes(map.biome)) {
      // the time of day (hooks.js): dusk, night and dawn darken the outdoors
      // (the blind judges, 2026-12-06: "no single night grade: near-black purple, milky hazy, white-bloomed", "lamp light is a large
      //  soft saturated green-yellow halo". The dark now MULTIPLIES the picture, so contrast stays and a bright map is not veiled, by
      //  one blue for every map, scaled once per map by how bright its ground is: sand, snow, brick and grass come out about as dark.
      //  Light is drawn into that same sheet in whole map pixels: stepped pools, a patch on the ground under a lit window, a beam)
      // (round 4, the score fell: "every town is graded differently: lavender sand, muddy olive desert, neon violet bog", "light pools
      //  keep changing colour, lime to cream to orange, and change partway across one pool where grass meets stone", "window light
      //  as hard stacked trapezoids", "a flat lime cut-out beam". Three things changed. A thin veil of the one night blue goes on
      //  before the multiply, so every ground leans the same way. Light is LAID ON in its own warm colour, the same on grass and on
      //  stone; the ground's day colour is let through only a little under it. A house throws one low pool at its foot, and the
      //  beam is three wedges that fade along their length)
      const darkness = HOOKS.darkness(hourNow());
      if (darkness > 0) {
        const x0 = Math.floor(view.x0) - T,
          y0 = Math.floor(view.y0) - T,
          w = Math.ceil(view.x1 - view.x0) + 2 * T,
          h = Math.ceil(view.y1 - view.y0) + 2 * T,
          nightStrength = Math.min(1, darkness / 0.4),
          deep = Math.min(1, darkness / 0.66);
        const lights =
          darkness > 0.1
            ? nightLights().filter(
                (light) => light.x + light.r > x0 && light.x - light.r < x0 + w && light.y + light.r > y0 && light.y - light.r < y0 + h,
              )
            : [];
        if (!nightCv) {
          nightCv = document.createElement('canvas');
          veilCv = document.createElement('canvas');
        }
        for (const sheetCanvas of [nightCv, veilCv])
          if (sheetCanvas.width !== w || sheetCanvas.height !== h) {
            sheetCanvas.width = w;
            sheetCanvas.height = h;
          }
        const nightCtx = nightCv.getContext('2d'),
          veilCtx = veilCv.getContext('2d'),
          gain = Math.max(0.6, Math.min(1.15, 100 / groundBrightness(art))) * 1.2,
          nightColor = NIGHT.map((channel) => Math.round(255 + (Math.min(255, channel * gain) - 255) * deep));
        nightCtx.globalCompositeOperation = 'source-over';
        nightCtx.globalAlpha = 1;
        nightCtx.fillStyle = `rgb(${nightColor})`;
        nightCtx.fillRect(0, 0, w, h);
        veilCtx.globalCompositeOperation = 'source-over';
        veilCtx.globalAlpha = 1;
        veilCtx.clearRect(0, 0, w, h);
        veilCtx.fillStyle = `rgba(${VEIL},${(0.36 * deep).toFixed(3)})`;
        veilCtx.fillRect(0, 0, w, h);
        veilCtx.globalCompositeOperation = 'destination-out';
        const lay = (c, ox, oy, k, own) => layLights(c, lights, ox, oy, k, own, nightStrength);
        lay(veilCtx, x0, y0, 1.2, false);
        lay(nightCtx, x0, y0, 0.55, false);
        ctx.drawImage(veilCv, x0, y0);
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(nightCv, x0, y0);
        ctx.globalCompositeOperation = 'source-over';
        lay(ctx, 0, 0, 0.46, true);
      }
    }
    if (map._wx === 'rain' && save?.flags?.['hook:rainstop'] && HOOKS.darkness(hourNow()) < 0.3) {
      // Route 4's rain stopped (hooks.js TANKS): a rainbow over the route
      const cx = (view.x0 + view.x1) / 2,
        cy = view.y1 + (view.y1 - view.y0) * 0.15,
        radius = (view.x1 - view.x0) * 0.62;
      ['255,80,80', '255,160,60', '255,230,90', '110,220,110', '90,160,255', '160,110,240'].forEach((rgb, i) => {
        ctx.strokeStyle = `rgba(${rgb},0.16)`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, radius - i * 5, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      });
    }
    if (map.hookProps) {
      const darkness = !map.indoor && !map.dark && !['cave', 'underwater'].includes(map.biome) ? HOOKS.darkness(hourNow()) : 0;
      for (const prop of map.hookProps || []) {
        const glow = HOOKS.propHere(prop) && prop.glow?.(save?.flags);
        if (!glow) continue; // (their lamps, fires and lit stones glow, more as it gets dark)
        const gx = (prop.x + prop.w / 2) * T + glow[0],
          gy = (prop.y + 1) * T + glow[1],
          brightness = (0.25 + darkness * 1.1) * (0.85 + 0.15 * Math.sin(frame * 0.12 + prop.x)),
          sprite = poolSprite(Math.round(glow[2]), Math.round(glow[2]), glow[3]);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.85, 0.6 * brightness);
        ctx.drawImage(sprite, Math.round(gx) - (sprite.width >> 1), Math.round(gy) - (sprite.height >> 1));
        ctx.restore();
      }
    }
    if (map.id === HOOKS.RING.map && HOOKS.isNight(HOOKS.phaseOf(hourNow()))) {
      const ring = HOOKS.RING,
        cx = ring.x * T + T / 2,
        cy = ring.y * T + T / 2,
        sprite = poolSprite(10, 10, '230,170,255'); // (the ring's toadstools glow at night)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [ox, oy] of ring.caps) {
        ctx.globalAlpha = 0.42 * (0.75 + 0.25 * Math.sin(frame * 0.08 + ox));
        ctx.drawImage(sprite, Math.round(cx + ox) - 10, Math.round(cy + oy - 4) - 10);
      }
      ctx.restore();
    }
    if (game && game.count <= 0) drawGameMarks();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawScreen();
  }
  // over the picture, in screen pixels: the mirror, the game HUD, the flashes and fades, the battle transitions (2D and 2.5D alike)
  function drawScreen() {
    if (HOOKS.mirrorOn(save?.flags, map.id)) drawMirror();
    if (game || gameCard) drawGameHud(); // (Glimmer Glade's mirror side, hooks.js RING)
    if (flashT > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, flashT / 10) * 0.85})`;
      ctx.fillRect(0, 0, CW, CH);
    }
    if (busy?.kind === 'fade') {
      ctx.fillStyle = `rgba(0,0,0,${1 - Math.abs(busy.t - 14) / 14})`;
      ctx.fillRect(0, 0, CW, CH);
    }
    if (busy?.kind === 'flash') {
      // into a battle (Sondre 2026-11-29: "a better trainer battle initiation animation ... more similar to main like pokemon games")
      // (elapsed: frames since the battle was found. First the flashes, 14 frames for a trainer and 32 for a wild one, then the
      //  wild bars (18 frames), a trainer's spiral (34), or a major trainer's slash (22, then 12 to close))
      const elapsed = busy.t,
        transition = busy,
        isMajor = transition.trainer && MAJOR.test(transition.trainer),
        flashes = transition.trainer ? 14 : 32;
      if (elapsed < flashes) {
        ctx.fillStyle = Math.floor(elapsed / 4) % 2 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, 0, CW, CH);
      } else if (!transition.trainer) {
        const progress = Math.min(1, (elapsed - 32) / 18);
        ctx.fillStyle = '#000';
        for (let i = 0; i < 8; i++)
          (ctx.fillRect(0, (i * CH) / 8, CW * progress, CH / 16),
            ctx.fillRect(CW * (1 - progress), (i * CH) / 8 + CH / 16, CW * progress, CH / 16));
      } // (wild: the bars)
      else if (!isMajor) {
        // an ordinary trainer: the screen closes in a spiral of black squares, from the edge to the middle
        const cols = 12,
          rows = Math.ceil((cols * CH) / CW),
          cellW = CW / cols,
          cellH = CH / rows,
          order = spiralOrder(cols, rows),
          progress = Math.min(1, (elapsed - flashes) / 34),
          upTo = Math.floor(progress * order.length);
        ctx.fillStyle = '#05060c';
        for (let i = 0; i < upTo; i++) {
          const [x, y] = order[i];
          ctx.fillRect(Math.floor(x * cellW), Math.floor(y * cellH), Math.ceil(cellW) + 1, Math.ceil(cellH) + 1);
        }
      } else {
        // a leader, a rival, a boss: two black halves slash in on the diagonal, a bright seam between them, then they close
        const progress = Math.min(1, (elapsed - flashes) / 22),
          eased = 1 - (1 - progress) ** 3,
          closing = Math.min(1, Math.max(0, (elapsed - flashes - 22) / 12));
        ctx.save();
        ctx.fillStyle = '#05060c';
        const leftTop = (0.575 * eased + 0.425 * closing) * CW,
          leftBottom = (0.425 * eased + 0.575 * closing) * CW,
          rightTop = CW - 0.425 * eased * CW,
          rightBottom = CW - 0.575 * eased * CW; // (the halves meet on the seam (0.575, 0)-(0.425, 1), then the left one covers all)
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(leftTop, 0);
        ctx.lineTo(leftBottom, CH);
        ctx.lineTo(0, CH);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(CW, 0);
        ctx.lineTo(rightTop, 0);
        ctx.lineTo(rightBottom, CH);
        ctx.lineTo(CW, CH);
        ctx.closePath();
        ctx.fill();
        if (progress >= 1 && closing < 1) {
          ctx.strokeStyle = `rgba(214,245,49,${1 - closing})`;
          ctx.lineWidth = 6 * (1 - closing) + 1;
          ctx.beginPath();
          ctx.moveTo(CW * 0.575, 0);
          ctx.lineTo(CW * 0.425, CH);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    if (nameT > 0) {
      nameT--;
      if (!nameT) $('advName').hidden = true;
    }
  }
  // squares of a grid in spiral order, outside in (the trainer transition)
  const spirals = {};
  function spiralOrder(cols, rows) {
    const key = cols + 'x' + rows;
    if (spirals[key]) return spirals[key];
    const squares = [];
    let x0 = 0,
      y0 = 0,
      x1 = cols - 1,
      y1 = rows - 1;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) squares.push([x, y0]);
      for (let y = y0 + 1; y <= y1; y++) squares.push([x1, y]);
      if (y0 < y1) for (let x = x1 - 1; x >= x0; x--) squares.push([x, y1]);
      if (x0 < x1) for (let y = y1 - 1; y > y0; y--) squares.push([x0, y]);
      x0++;
      y0++;
      x1--;
      y1--;
    }
    return (spirals[key] = squares);
  }
  // ---- the night's lights: where a lamp, a fire, a lighthouse or a lit window stands on this map (art pixels). The lit spot is
  // read off the picture itself (its warm bright pixels: a lamp's panes, a window), so a new lamp or house needs nothing here.
  const LAMP_REACH = {
    lantern: 50,
    streetlamp: 58,
    twinlamp: 58,
    stonelantern: 34,
    emberlantern: 46,
    lighthouse: 130,
    sparkfire: 56,
    boglamp: 44,
    wyrmbrazier: 50,
    brklantern: 46,
    mmlamp: 46,
    gllamp: 46,
    gllights: 44,
  };
  const LAMP_COLOR = {
    lighthouse: '255,236,184',
    sparkfire: '255,170,80',
    wyrmbrazier: '255,160,80',
    boglamp: '190,255,170',
    gllamp: '255,190,240',
    gllights: '255,190,240',
  }; // (round 4: every town's lamps and windows are the one warm colour; only a fire, the bog's marsh lights and the glade's fairy lights keep their own)
  const LIT_HOUSE_KIND = /^(house|bighouse|center|mart|gym|lab|duskcottage|witchcottage|glcottage)/;
  let nightLightCache = null,
    nightCv = null,
    veilCv = null;
  const litCache = new WeakMap();
  // (the night's one blue, and the colour of light let through it; how bright a map's ground is, measured once; a pool of light as
  //  a picture: three flat steps with dithered edges, in whole map pixels; a triangle filled row by row, for the lighthouse's beam)
  const NIGHT = [84, 98, 168],
    VEIL = '40,52,110',
    LIGHT = '255,200,128',
    BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
    lightPoolCache = new Map();
  // (the ground's mean brightness, 0-255, from a 32 x 32 copy: at least 30, and 100 if it cannot be read; kept on the map art)
  const groundBrightness = (mapArt) => {
    if (mapArt.lum != null) return mapArt.lum;
    try {
      const scratch = document.createElement('canvas');
      scratch.width = scratch.height = 32;
      const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
      scratchCtx.drawImage(mapArt.ground, 0, 0, 32, 32);
      const pixels = scratchCtx.getImageData(0, 0, 32, 32).data;
      let sum = 0,
        count = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i + 3] > 0) {
          sum += 0.3 * pixels[i] + 0.59 * pixels[i + 1] + 0.11 * pixels[i + 2];
          count++;
        }
      mapArt.lum = count ? Math.max(30, sum / count) : 100;
    } catch {
      mapArt.lum = 100;
    }
    return mapArt.lum;
  };
  function poolSprite(rx, ry, rgb) {
    const cacheKey = rx + ':' + ry + ':' + rgb;
    if (lightPoolCache.has(cacheKey)) return lightPoolCache.get(cacheKey);
    const w = rx * 2 + 1,
      h = ry * 2 + 1,
      sprite = document.createElement('canvas');
    sprite.width = w;
    sprite.height = h;
    const spriteCtx = sprite.getContext('2d'),
      imageData = spriteCtx.createImageData(w, h),
      [red, green, blue] = rgb.split(',').map(Number);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dist = Math.hypot((x - rx) / (rx + 0.5), (y - ry) / (ry + 0.5)) + (BAYER4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.13,
          alpha = dist < 0.36 ? 0.8 : dist < 0.66 ? 0.48 : dist < 0.97 ? 0.22 : 0;
        if (!alpha) continue;
        const index = (y * w + x) * 4;
        imageData.data[index] = red;
        imageData.data[index + 1] = green;
        imageData.data[index + 2] = blue;
        imageData.data[index + 3] = Math.round(alpha * 255);
      }
    spriteCtx.putImageData(imageData, 0, 0);
    lightPoolCache.set(cacheKey, sprite);
    return sprite;
  }
  function fillTriangle(context, ax, ay, bx, by, cx, cy) {
    const corners = [
        [ax, ay],
        [bx, by],
        [cx, cy],
      ],
      y0 = Math.floor(Math.min(ay, by, cy)),
      y1 = Math.ceil(Math.max(ay, by, cy));
    for (let y = y0; y <= y1; y++) {
      let left = Infinity,
        right = -Infinity;
      for (let i = 0; i < 3; i++) {
        const [x1, yA] = corners[i],
          [x2, yB] = corners[(i + 1) % 3];
        if ((yA <= y && yB >= y) || (yB <= y && yA >= y)) {
          const x = yA === yB ? x1 : x1 + ((x2 - x1) * (y - yA)) / (yB - yA);
          left = Math.min(left, x, yA === yB ? x2 : x);
          right = Math.max(right, x, yA === yB ? x2 : x);
        }
      }
      if (right >= left) context.fillRect(Math.round(left), y, Math.max(1, Math.round(right) - Math.round(left)), 1);
    }
  }
  function litSpots(image) {
    // { cx, cy, cells: [[x, y, n]] } of an image's lit pixels, or null while it loads
    if (!(image.width || image.naturalWidth) || image.complete === false) return null;
    if (litCache.has(image)) return litCache.get(image);
    const w = image.width,
      h = image.height,
      scratch = document.createElement('canvas');
    scratch.width = w;
    scratch.height = h;
    const scratchCtx = scratch.getContext('2d');
    scratchCtx.drawImage(image, 0, 0);
    let spots = { cx: w / 2, cy: h * 0.22, n: 0, cells: [] };
    try {
      const pixels = scratchCtx.getImageData(0, 0, w, h).data,
        cellSums = new Map();
      let sumX = 0,
        sumY = 0,
        count = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            red = pixels[i],
            green = pixels[i + 1],
            blue = pixels[i + 2];
          // (a lit pixel is opaque, bright and warm. They are summed in 8 x 8 cells; the 12 biggest cells of 6 or more are kept)
          if (pixels[i + 3] < 200 || red < 222 || green < 168 || blue > red * 0.72 || red - blue < 64) continue;
          sumX += x;
          sumY += y;
          count++;
          const cellKey = (x >> 3) + (y >> 3) * 1000,
            sums = cellSums.get(cellKey) || [0, 0, 0];
          sums[0] += x;
          sums[1] += y;
          sums[2]++;
          cellSums.set(cellKey, sums);
        }
      const cells = [...cellSums.values()]
        .filter((sums) => sums[2] >= 6)
        .sort((a, b) => b[2] - a[2])
        .slice(0, 12)
        .map((sums) => [sums[0] / sums[2], sums[1] / sums[2], sums[2]]);
      if (count >= 3) spots = { cx: sumX / count, cy: sumY / count, n: count, cells };
    } catch {}
    litCache.set(image, spots);
    return spots;
  }
  // every light's shape into c, k times as strong: in its own colour (own), or as the light let through (the 2D night and the 2.5D one)
  function layLights(c, lights, ox, oy, k, own, nightStrength) {
    const flicker = (light) => (light.fire ? 0.82 + 0.18 * Math.sin(frame * 0.21 + light.x) : 1);
    for (const light of lights) {
      const alpha = k * light.a * nightStrength * flicker(light),
        color = own ? light.col : LIGHT; // (every light's shape into c, k times as strong: in its own colour, or as the light let through)
      if (light.beam) {
        const beamAngle = frame * 0.011;
        c.fillStyle = `rgb(${color})`;
        for (const side of [0, Math.PI])
          for (const [spread, reach, alphaScale] of [
            [0.2, 1, 0.13],
            [0.15, 0.66, 0.15],
            [0.1, 0.36, 0.2],
          ]) {
            c.globalAlpha = Math.min(1, alpha * alphaScale);
            fillTriangle(
              c,
              light.x - ox,
              light.y - oy,
              light.x - ox + Math.cos(beamAngle + side - spread) * light.r * reach,
              light.y - oy + Math.sin(beamAngle + side - spread) * light.r * reach * 0.6,
              light.x - ox + Math.cos(beamAngle + side + spread) * light.r * reach,
              light.y - oy + Math.sin(beamAngle + side + spread) * light.r * reach * 0.6,
            );
          }
      } else {
        c.globalAlpha = Math.min(1, alpha);
        const sprite = poolSprite(Math.round(light.r), Math.round(light.ry || light.r * (light.flat ? 0.58 : 1)), color);
        c.drawImage(sprite, Math.round(light.x - ox) - (sprite.width >> 1), Math.round(light.y - oy) - (sprite.height >> 1));
      }
    }
    c.globalAlpha = 1;
  }
  function nightLights() {
    // (the list is kept for the same map art: for good once every picture has loaded, else it is made again after 45 frames)
    if (nightLightCache && nightLightCache.art === art && (nightLightCache.done || frame - nightLightCache.at < 45))
      return nightLightCache.list;
    const lights = [];
    let allLoaded = true;
    for (const item of art.items) {
      const mapObject = item.oi != null && item.im ? map.objects?.[item.oi] : null;
      if (!mapObject) continue;
      const reach = LAMP_REACH[mapObject.kind],
        isHouse = !reach && LIT_HOUSE_KIND.test(mapObject.kind);
      if (!reach && !isHouse) continue;
      const spots = litSpots(item.im);
      if (!spots) {
        allLoaded = false;
        continue;
      }
      const imageW = item.im.width,
        toMapX = (x) => item.ix + (item.ifl ? imageW - x : x),
        color = LAMP_COLOR[mapObject.kind] || '255,196,112';
      if (reach) {
        const isFire = mapObject.kind === 'sparkfire' || mapObject.kind === 'wyrmbrazier',
          lampX = toMapX(spots.cx),
          lampY = item.iy + spots.cy;
        if (mapObject.kind === 'lighthouse') {
          lights.push({ x: lampX, y: lampY, r: 13, a: 1, col: color }, { x: lampX, y: lampY, r: 150, a: 1, col: color, beam: true });
          continue;
        } // (its lamp room, and the beam going round)
        lights.push(
          { x: lampX, y: lampY, r: Math.max(7, Math.round(reach * 0.17)), a: 0.9, col: color, fire: isFire },
          { x: item.x, y: item.y - 2, r: Math.round(reach * 0.62), a: 0.85, col: color, fire: isFire, flat: true },
        );
      } // (the lamp's own glow, small, so the post under it is still seen ("two stacked ghost circles", Frostmere), and its pool on the ground: flat, as the ground is seen from above)
      else {
        const imageH = item.im.height,
          footY = item.iy + imageH - 3;
        let minX = Infinity,
          maxX = -Infinity; // (a house: each lit window glows, and its ground-floor windows together throw ONE low pool at the house's foot. Only what is on the wall counts: a bright sign on a roof is not a window ("a light floating on the roof", Thornwick), and a house with no lit window throws nothing)
        for (const [x, y, pixelCount] of spots.cells.slice(0, 8)) {
          if (y < imageH * 0.42) continue;
          lights.push({ x: toMapX(x), y: item.iy + y, r: 8 + Math.min(5, Math.round(pixelCount / 10)), a: 0.9, col: color });
          if (y > imageH * 0.5) {
            minX = Math.min(minX, toMapX(x));
            maxX = Math.max(maxX, toMapX(x));
          }
        }
        if (maxX >= minX)
          lights.push({ x: (minX + maxX) / 2, y: footY + 4, r: Math.round((maxX - minX) / 2) + 15, ry: 9, a: 0.8, col: color });
      }
    }
    nightLightCache = { art, list: lights, done: allLoaded, at: frame };
    return lights;
  }
  function drawStrip(context, img, face, step, x, y) {
    if (img?.width) context.drawImage(img, (STRIP[face] + step) * 32, 0, 32, 32, Math.round(x - 16), Math.round(y - 30), 32, 32);
  }
  // fishing (Sondre 2026-11-29: "we need a fishing animation"): the rod held out, the line cast in an arc, the float bobbing on the
  // water with rings; on a bite it plunges and splashes, and the rod bends
  function drawRod(context) {
    const rod = player.rod,
      [dx, dy] = DIRV[player.face],
      sinceCast = frame - rod.t0,
      side = dx || (player.face === 'down' ? 1 : -1);
    const handX = player.x + (dx ? dx * 5 : side * 6),
      handY = player.y - 12,
      bend = rod.bite ? 3 + Math.sin(frame * 0.9) * 2 : 0;
    const tipX = handX + dx * 12 + (dx ? 0 : side * 3),
      tipY = handY - 10 + dy * 6 + bend;
    const landX = player.x + dx * 34,
      landY = player.y + dy * 30 - 2,
      castProgress = Math.min(1, sinceCast / 14); // (cast: 14 frames to land)
    const floatX = tipX + (landX - tipX) * castProgress,
      floatY = tipY + (landY - tipY) * castProgress - Math.sin(castProgress * Math.PI) * 14;
    const bob = castProgress < 1 ? 0 : rod.bite ? 3 + Math.sin(frame * 1.1) * 1.5 : Math.sin(frame * 0.12) * 1.2;
    context.strokeStyle = '#5b3a1e';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(handX, handY);
    context.quadraticCurveTo((handX + tipX) / 2, (handY + tipY) / 2 - 2 + bend, tipX, tipY);
    context.stroke();
    context.strokeStyle = 'rgba(240,240,240,0.85)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(tipX, tipY);
    context.quadraticCurveTo((tipX + floatX) / 2, Math.max(tipY, floatY + bob) + (rod.bite ? 0 : 6), floatX, floatY + bob);
    context.stroke();
    if (castProgress >= 1) {
      const ripple = (frame % 50) / 50,
        rippleR = rod.bite ? 9 : 4 + ripple * 7;
      context.strokeStyle = `rgba(255,255,255,${rod.bite ? 0.7 : 0.5 * (1 - ripple)})`;
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(floatX, landY + 2, rippleR, rippleR * 0.4, 0, 0, Math.PI * 2);
      context.stroke();
      if (rod.bite) {
        context.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 4; i++)
          context.fillRect(Math.round(floatX - 6 + i * 4), Math.round(landY - 3 - ((frame * 0.7 + i * 5) % 7)), 2, 2);
      }
    }
    if (!(rod.bite && Math.floor(frame / 4) % 2)) {
      context.fillStyle = '#e8341c';
      context.beginPath();
      context.arc(floatX, floatY + bob - 1, 2.6, Math.PI, 0);
      context.fill();
      context.fillStyle = '#fff';
      context.beginPath();
      context.arc(floatX, floatY + bob - 1, 2.6, 0, Math.PI);
      context.fill();
    }
  }
  // What the player rides is seen (the blind visual review, 2026-12-06): on the water the party's own Water-type swims under them,
  // on the sky route its Flying-type carries them (the Pokémon canField asks for), and the Bicycle is a bicycle (rideart.js).
  // (rideArt: the rideart.js module once it is in: the bicycle, the spare raft and cloud, the mounts' sizes. isOnBike: the player
  //  was running at their last step: running with a Bicycle in the Bag rides it, where a bike can go)
  let rideArt = null,
    isOnBike = false;
  import('/adventure/rideart.js')
    .then((rideModule) => {
      rideArt = rideModule;
    })
    .catch(() => {});
  let rideForce = null; // (debug, tools/ridesheet.mjs: { surf, fly, land } species keys that carry the player whatever the party)
  const rideSpeed = (key, lo, hi) => lo + (hi - lo) * Math.max(0, Math.min(1, ((roster?.[key]?.stats?.spe ?? 50) - 50) / 80));
  // (a mount too big to carry anyone on screen, Wailord: its sheet is several screens tall; the raft instead)
  // (and one with no back to sit on, all head: too small to ride, Sondre 2026-12-20: "If that's the case then the pokemon is most likely too small";
  //  the next fitting party member carries the player, or the raft / cloud as for Wailord)
  const NOBACK = new Set([
      'noibat',
      'oshawott',
      'lombre',
      'ludicoloNM', // (and all head or a ball, or the rider would cover it, Sondre 2026-12-20: "All")
      'poliwag',
      'poliwhirl',
      'panpour',
      'piplup',
      'tympole',
      'spheal',
      'fletchling',
      'starly',
      'togetic',
      'shellos',
      'masquerain',
      'surskit',
      'drakloak',
      'froakie',
      'pichu',
      'mudkip',
      'carvanha',
      'wishiwashi',
      'barboach',
      'corvisquire',
    ]),
    NORIDE = new Set(['wailord', ...NOBACK]);
  const rideSheet = (key) => {
    if (NOBACK.has(key)) return null;
    const A = key && mountSheet(key);
    if (!A) return null;
    const R = rideOf(A, true);
    return Math.max(...R.boxes.map((b) => b.h)) * R.s <= 160 ? A : null;
  }; // (Wailord 292 px; the next tallest, Gyarados, 107)
  const airSheet = (key) => {
    if (NOBACK.has(key)) return null;
    const A = key && flySheet(key);
    if (!A) return null;
    const R = rideOf(A, true);
    return Math.max(...R.boxes.map((b) => b.h)) * R.s <= 160 ? A : rideSheet(key);
  }; // (the flyer as drawn in the air)
  let rideAir = false; // (drawRide: in the air the wings beat with time, not with the ground covered)
  const mountKey = (kind) =>
    kind === 'land' && rideForce?.land && !player.surf && map?.biome !== 'sky' && bikeOk() && rideArt && rideSheet(rideForce.land)
      ? rideForce.land
      : null; // (for now only the debug ride; the Ride Saddle comes with the rest)
  let flyLift = null; // (Fly: the flyer climbing out of sight, then coming down in the town: { h } px above the ground)
  // (flying: one with a flight pose first, Sondre 2026-12-20: "free flight uses the next party member with a flight pose"; the rest still Fly to towns)
  const carrier = (type) =>
    (type === 'water' ? rideForce?.surf : type === 'flying' ? rideForce?.fly : null) ||
    (type === 'flying' && healthy().find((p) => roster?.[p.key]?.types?.includes(type) && flyPose(p.key) && !NORIDE.has(p.key))?.key) ||
    healthy().find((p) => roster?.[p.key]?.types?.includes(type) && !NORIDE.has(p.key))?.key ||
    healthy().find((mon) => roster?.[mon.key]?.types?.includes(type))?.key ||
    null; // (one that fits first; else the first, drawn as the raft / cloud)   // (only one that can still go: "the player rides Crobat while its party chip shows it fainted", the blind judges, round 4. With none left the raft or the cloud carries the player, who is already out there)
  // a mount's Walk sheet (its Idle one if it has none), loaded on the first ask; null until it is in
  const mountSheet = (key) => {
    const dex = ownDex(roster?.[key]?.dex);
    if (!dex || !anims?.[dex]) return null;
    const sheetKey = key + ':Walk';
    if (!(sheetKey in monSheets)) {
      monSheets[sheetKey] = null;
      const an = anims[dex].anims.Walk ? 'Walk' : 'Idle',
        animSheet = anims[dex].anims[an];
      if (animSheet)
        loadImg(`assets/sprites/${dex}/${animSheet.file}`).then((img) => {
          monSheets[sheetKey] = { img, ...animSheet, key, anim: an };
        });
    }
    return monSheets[sheetKey]?.img ? monSheets[sheetKey] : null;
  };
  // (the row of a PMD sheet that faces each way)
  const FACE_ROW = { down: 0, right: 2, up: 4, left: 6 };
  // in the air (Sondre 2026-12-20, free flight: "looks very poor with the trainer and pokemon sprite"): the flyer in a flying pose,
  // its own animation where the sheet has one (Hover, FlapAround's first two frames per row; a few species name theirs, FLY_ANIM), or its walk where it flies when it walks (AIRWALK); none else. The seat
  // overrides for it go by "<key>~fly" (web/adventure/rideseats.json), and "<key>~fly" { anim } there names another animation
  const FLY_ANIM = { dragonite: 'Special0', dragoniteL: 'Special0', salamence: 'Float', talonflame: 'Walk', rayquaza: 'Fly' }; // (Talonflame's Hover spins it round in every row, its Walk already flies; Salamence's Float glides, wings out; Pikachu's and Delibird's lie in water, so Float is not taken by default)
  // (these fly when they walk: their walk is their flight. The rest without a flight animation get no flying pose, and no fake one)
  const AIRWALK = new Set([
    'crobat',
    'golbat',
    'zubat',
    'articunoRG',
    'articunoGRG',
    'moltresRG',
    'moltresGRG',
    'pelipperNM',
    'sigilyph',
    'hydreigon',
    'volcarona',
    'dragapultL',
    'ironJugulis',
    'raichuAlola',
    'rayquaza',
    'vibrava',
    'flygonNM',
  ]);
  const flyPose = (key) => {
    const dex = ownDex(roster?.[key]?.dex),
      an = anims?.[dex]?.anims;
    return !!an && (AIRWALK.has(key) || [SEATS[`${key}~fly`]?.anim, FLY_ANIM[key], 'Hover', 'FlapAround'].some((n) => n && an[n]));
  };
  // (one sheet from two animations, Sondre 2026-12-20 for Salamence: "Use Hop's airborne frames (1–4) for the front and back flying
  //  views, and Float for the sides": Float glides side-on in every row, Hop spreads the wings in all eight. Float's frames as they
  //  are; Hop's airborne ones in the down and up rows, centred and standing on the line Float's body ends on, so it does not jump)
  const FLY_MIX = { salamence: { side: 'Float', ends: 'Hop', frames: [1, 2, 3, 4] } };
  const mixSheet = (key, dex, an) => {
    const X = FLY_MIX[key],
      S = an[X.side],
      E = an[X.ends],
      ck = key + ':' + X.side + X.ends;
    if (!S || !E) return null;
    if (!(ck in monSheets)) {
      monSheets[ck] = null;
      Promise.all([loadImg(`assets/sprites/${dex}/${S.file}`), loadImg(`assets/sprites/${dex}/${E.file}`)]).then(([si, ei]) => {
        const n = S.durations.length,
          W = Math.max(S.w, E.w),
          H = Math.max(S.h, E.h),
          cv = Object.assign(document.createElement('canvas'), { width: W * n, height: H * 8 }),
          g = cv.getContext('2d');
        const box = (img, sx, sy, fw, fh) => {
          const t = Object.assign(document.createElement('canvas'), { width: fw, height: fh }),
            tg = t.getContext('2d', { willReadFrequently: true });
          tg.drawImage(img, sx, sy, fw, fh, 0, 0, fw, fh);
          const d = tg.getImageData(0, 0, fw, fh).data;
          let x0 = fw,
            y0 = fh,
            x1 = -1,
            y1 = -1;
          for (let y = 0; y < fh; y++)
            for (let x = 0; x < fw; x++)
              if (d[(y * fw + x) * 4 + 3] > 0) {
                x0 = Math.min(x0, x);
                x1 = Math.max(x1, x);
                y0 = Math.min(y0, y);
                y1 = Math.max(y1, y);
              }
          return x1 < 0 ? null : { t, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
        };
        const ox = Math.floor((W - S.w) / 2),
          oy = Math.floor((H - S.h) / 2),
          b0 = box(si, 0, 0, S.w, S.h),
          floor = oy + (b0 ? b0.y0 + b0.h : S.h);
        for (let r = 0; r < 8; r++)
          for (let f = 0; f < n; f++) {
            if (r !== 0 && r !== 4) {
              g.drawImage(si, f * S.w, r * S.h, S.w, S.h, f * W + ox, r * H + oy, S.w, S.h);
              continue;
            }
            const b = box(ei, X.frames[f % X.frames.length] * E.w, r * E.h, E.w, E.h);
            if (b) g.drawImage(b.t, b.x0, b.y0, b.w, b.h, f * W + Math.round((W - b.w) / 2), r * H + Math.max(0, floor - b.h), b.w, b.h);
          }
        monSheets[ck] = { img: cv, w: W, h: H, durations: S.durations, key: key + '~fly', anim: X.side + X.ends };
      });
    }
    return monSheets[ck]?.img ? monSheets[ck] : null;
  };
  const flySheet = (key) => {
    const dex = ownDex(roster?.[key]?.dex);
    if (!dex || !anims?.[dex]) return null;
    const an = anims[dex].anims;
    if (FLY_MIX[key]) return mixSheet(key, dex, an);
    const name = [SEATS[`${key}~fly`]?.anim, FLY_ANIM[key], 'Hover', 'FlapAround'].find((n) => n && an[n]);
    if (!name) return AIRWALK.has(key) ? mountSheet(key) : null;
    const ck = key + ':' + name;
    // (FlapAround turns on the spot, wings folded then spread, two frames per direction from the row's own: those first two are a flap
    //  facing that row's way, Pidgeot's only flight in the sprite set)
    if (!(ck in monSheets)) {
      monSheets[ck] = null;
      const A = name === 'FlapAround' ? { ...an[name], durations: [6, 6] } : an[name];
      loadImg(`assets/sprites/${dex}/${A.file}`).then((img) => {
        monSheets[ck] = { img, ...A, key: key + '~fly', anim: name };
      });
    }
    return monSheets[ck]?.img ? monSheets[ck] : null;
  };
  // (the blind judges, 2026-12-06: the surf mount "a tiny icon-sized sprite at the player's waist", the flyer "a tan oval". A mount is
  //  drawn at the size that carries a person and the rider sits on it: the numbers are rideart.js ridePlan, seen offline first)
  const wideOf = (animSheet) => {
    if (animSheet.wide) return animSheet.wide;
    try {
      const scratch = document.createElement('canvas');
      scratch.width = animSheet.w;
      scratch.height = animSheet.img.height;
      const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
      scratchCtx.drawImage(animSheet.img, 0, 0);
      const pixels = scratchCtx.getImageData(0, 0, animSheet.w, scratch.height).data,
        rows = Math.max(1, Math.round(animSheet.img.height / animSheet.h)),
        widths = [];
      for (let row = 0; row < rows; row++) {
        let left = animSheet.w,
          right = -1;
        for (let y = 0; y < animSheet.h; y++)
          for (let x = 0; x < animSheet.w; x++)
            if (pixels[((row * animSheet.h + y) * animSheet.w + x) * 4 + 3] > 40) {
              if (x < left) left = x;
              if (x > right) right = x;
            }
        widths.push(right < 0 ? Math.round(animSheet.w * 0.6) : right - left + 1);
      }
      return (animSheet.wide = widths);
    } catch {
      return (animSheet.wide = []);
    }
  };
  // (the blind judges, round 4: "Starmie collapses into a thin sliver", "rider and Crobat merge into a purple tangle". The line of a
  //  mount's back, per row and column of its sheet: the lowest its outline's top comes over every step of its walk, so the rider
  //  sits on the body, not on a wing that beats. -1: nothing there in some step. rideart.js picks the rows and the seat from it)
  const backOf = (animSheet) => {
    if (animSheet.backs) return animSheet.backs;
    try {
      const scratch = document.createElement('canvas');
      scratch.width = animSheet.img.width;
      scratch.height = animSheet.img.height;
      const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
      scratchCtx.drawImage(animSheet.img, 0, 0);
      const pixels = scratchCtx.getImageData(0, 0, scratch.width, scratch.height).data,
        rows = Math.max(1, Math.round(animSheet.img.height / animSheet.h)),
        frameCount = Math.max(1, Math.round(animSheet.img.width / animSheet.w)),
        backs = [];
      for (let row = 0; row < rows; row++) {
        const rowTops = [];
        for (let x = 0; x < animSheet.w; x++) {
          let worst = -1;
          for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
            let top = -1;
            for (let y = 0; y < animSheet.h; y++)
              if (pixels[((row * animSheet.h + y) * scratch.width + frameIndex * animSheet.w + x) * 4 + 3] > 40) {
                top = y;
                break;
              }
            if (top < 0) {
              worst = -1;
              break;
            }
            worst = Math.max(worst, top);
          }
          rowTops.push(worst);
        }
        backs.push(rowTops);
      }
      return (animSheet.backs = backs);
    } catch {
      return (animSheet.backs = []);
    }
  };
  let rideStep = null; // (debug, tools/ridesheet.mjs: which step of its walk a mount shows)
  // (each facing row of a mount's sheet as a box: its width, height, feet and back line; rideart.js picks the rows a rider
  //  uses and the scale. Kept on the sheet)
  const rideOf = (animSheet, land = false) => {
    const rk = land ? 'rideL' : 'ride';
    if (animSheet[rk]) return animSheet[rk];
    const allRows = [0, 1, 2, 3, 4, 5, 6, 7].map((row) => {
      const feetAt = feetY(animSheet, row);
      return {
        w: wideOf(animSheet)[row] ?? Math.round(animSheet.w * 0.6),
        h: Math.max(4, feetAt - (headOf(animSheet)[row] ?? feetAt * 0.4)),
        row: row,
        cw: animSheet.w,
        feet: feetAt,
        tops: backOf(animSheet)[row],
      };
    });
    const boxes = rideArt.rideRows(allRows).map((row) => allRows[row]);
    return (animSheet[rk] = { s: rideArt.rideScale(boxes, land), boxes });
  };
  // Seating the rider (Sondre 2026-12-20: "no clear gaps between the pokemon and the trainer sprite"): from the pixels of both
  // sprites, frame by frame. The rider's hip columns (32 x 32 strip, feet on row 30; rows HIP_V-3..HIP_V) each come down onto the
  // mount's own outline in that column, 2 px into it; where along the back is chosen once per mount and facing over its whole walk,
  // on the flattest stretch (least of the rider sunk into a raised head or neck) near the usual seat behind the shoulders.
  const HIP_V = 26,
    SINK_IN = 1,
    FACE_V = 18; // (FACE_V: rows 0-17 of the rider, the face and the collar, always show facing down; counted from the head's top it was mostly hair on a tall hairdo, Lillie on Arcanine)
  const CANON_SIDE = [12, 13, 14, 15, 16, 17, 18, 19].map((u) => ({ u, low: 26 })),
    CANON_BACK = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map((u) => ({ u, low: 26 })); // (a standard rider's hips)
  let lastSeat = null,
    rideOnly = null; // (rideOnly: tools/ridecheck.mjs draws the two apart)
  const alphaOf = (im) => {
    if (im._al) return im._al;
    try {
      const cv = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }),
        g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data,
        a = new Uint8Array(cv.width * cv.height);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 100 ? 1 : 0;
      return (im._al = { a, w: cv.width });
    } catch {
      return (im._al = { a: new Uint8Array(0), w: 0 });
    }
  };
  // (the columns that must come down onto the mount: sitting, those with something at the hips; coming towards the camera, from
  //  behind its head, every column of the body below the chin, down to its lowest pixel; and the top row of the rider, for the head)
  const riderHips = (im, face) => {
    const k = '_hip_' + face;
    if (im[k]) return im[k];
    const { a, w } = alphaOf(im),
      x0 = (STRIP[face] || 0) * 32,
      cols = [],
      front = face === 'down',
      bot = front ? 30 : HIP_V;
    for (let u = 0; u < 32; u++) {
      let low = -1;
      for (let v = bot; v >= 0; v--)
        if (a[v * w + x0 + u]) {
          low = v;
          break;
        }
      if (front ? low >= 20 : low >= HIP_V - 3) cols.push({ u, low });
    }
    // (side and back: only the columns over the rider's own legs; a cape or long hair hanging behind (Lance, Lysandre, Cynthia) took
    //  the seat back towards the tail, the pilot judge 2026-12-20)
    if (!front) {
      let f0 = 99,
        f1 = -1;
      for (let u = 0; u < 32; u++)
        for (let v = HIP_V + 2; v < 32; v++)
          if (a[v * w + x0 + u]) {
            f0 = Math.min(f0, u);
            f1 = Math.max(f1, u);
            break;
          }
      if (f1 >= 0) {
        const keep = cols.filter((c) => c.u >= f0 - 1 && c.u <= f1 + 1);
        if (keep.length) return (im[k] = keep);
      }
    }
    return (im[k] = cols);
  };
  const riderTop = (im) => {
    if (im._rtop != null) return im._rtop;
    const { a, w } = alphaOf(im),
      x0 = STRIP.down * 32;
    for (let v = 0; v < 32; v++) for (let u = 0; u < 32; u++) if (a[v * w + x0 + u]) return (im._rtop = v);
    return (im._rtop = 8);
  };
  // (the outline as it is drawn, scaled: measured from a drawing of the frame, as the browser samples it, not worked out)
  const drawnTops = (A, row, fi, s) => {
    const k = `${row}:${fi}:${s}`;
    A._dtops ||= {};
    if (A._dtops[k]) return A._dtops[k];
    const dw = Math.round(A.w * s),
      dh = Math.round(A.h * s),
      t = new Int16Array(dw).fill(-1);
    try {
      const cv = Object.assign(document.createElement('canvas'), { width: dw, height: dh }),
        g = cv.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      g.drawImage(A.img, fi * A.w, row * A.h, A.w, A.h, 0, 0, A.w * s, A.h * s);
      const d = g.getImageData(0, 0, dw, dh).data;
      for (let x = 0; x < dw; x++)
        for (let y = 0; y < dh; y++)
          if (d[(y * dw + x) * 4 + 3] > 100) {
            t[x] = y;
            break;
          }
    } catch {}
    return (A._dtops[k] = t);
  };
  const mountTops = (A, row, fi) => {
    const k = row * 64 + fi;
    A._tops ||= {};
    if (A._tops[k]) return A._tops[k];
    const { a, w } = alphaOf(A.img),
      t = new Int16Array(A.w).fill(-1);
    for (let sx = 0; sx < A.w; sx++)
      for (let sy = 0; sy < A.h; sy++)
        if (a[(row * A.h + sy) * w + fi * A.w + sx]) {
          t[sx] = sy;
          break;
        }
    return (A._tops[k] = t);
  };
  let rideCv = null;
  const rideTmp = (w, h) => {
    rideCv ||= document.createElement('canvas');
    if (rideCv.width < w || rideCv.height < h) {
      rideCv.width = Math.max(rideCv.width, w);
      rideCv.height = Math.max(rideCv.height, h);
    }
    return rideCv.getContext('2d');
  };
  function rideSeat(A, img2, img, fi, x, y, water, s, left, top, PL) {
    const face = player.face,
      dir = face === 'right' ? 1 : face === 'left' ? -1 : 0,
      side = !!dir,
      hips = img2?.width ? riderHips(img2, face) : [];
    const an = anchorOf(A, img, fi);
    if (an) {
      // the marked back: the hips (row HIP_V of the rider) on it, 1 px into it; no search
      const fx = seatFix(A, img2, face),
        rx = left + an[0] * s + (fx?.dx || 0);
      let ry = Math.round(top + an[1] * s) - HIP_V + 30 + SINK_IN + (fx?.dy || 0);
      if (!PL.first) return { rx, ry, legs: side && !water, order: fx?.order, anchor: an };
      // (towards the camera, Sondre 2026-12-20: "behind the pokemon head and infront of the tail": the rider sits on the back behind
      //  the head, and the head, marked per frame as the box an[4..6] = [top row, first column, last column], is drawn over them;
      //  only the top of the hat may show. No face rule)
      const head = an.length >= 7 ? { y: an[4], x0: an[5], x1: an[6] } : { y: 0, x0: 0, x1: A.w - 1 };
      return { rx, ry, legs: false, order: fx?.order, anchor: an, head };
    }
    const mt = (f, mx) => {
      const T = drawnTops(A, img, f, s),
        i = mx - left;
      if (i < 0 || i >= T.length || T[i] < 0) return null;
      const yy = top + T[i];
      return water && yy > Math.round(y) + 1 ? null : yy;
    };
    const seat = (f, rx, H = hips) => {
      let ry = -1e9,
        miss = 0;
      const need = [];
      for (const { u, low } of H) {
        const m = mt(f, Math.round(rx) - 16 + u);
        if (m == null) {
          miss++;
          continue;
        }
        const n = Math.ceil(m - low + 30 + SINK_IN);
        need.push(n);
        if (n > ry) ry = n;
      }
      let depth = 0;
      for (const n of need) depth += ry - n;
      return { ry, miss, depth, n: need.length };
    };
    if (PL.first) {
      // (towards the camera: where it was, the head and shoulders over the mount's head; each column ends where the mount begins)
      const rx = x,
        sp = alphaOf(img2),
        x0 = STRIP.down * 32,
        on = (u, v) => v >= 0 && v < 32 && sp.a[v * sp.w + x0 + u],
        ms = [];
      for (let u = 0; u < 32; u++) ms[u] = mt(fi, Math.round(rx) - 16 + u);
      // (each column is drawn down to where the mount begins; it must end there, not above it with the background between: so the
      //  rider sinks until none does, the head still 3 px clear of the top of its head)
      const bad = (ry) => {
        let n = 0;
        for (let u = 0; u < 32; u++) {
          const m = ms[u];
          if (m == null) {
            for (let v = 0; v <= HIP_V; v++)
              if (on(u, v)) {
                n++;
                break;
              }
            continue;
          }
          const r = m - (ry - 30);
          if (r < 0) continue;
          let low = -1;
          for (let v = Math.min(31, r); v >= 0; v--)
            if (on(u, v)) {
              low = v;
              break;
            }
          if (low >= 0 && low < r - 1) n++;
        }
        return n;
      };
      // (the face and collar always show over its head, in every frame: a head that rises with the wing beat (Charizard) lifts the
      //  rider with it that frame; it hid all but the hair, the pilot judge 2026-12-20. Measured over the rider's head columns)
      const rt = riderTop(img2),
        headCols = [];
      for (let u = 0; u < 32; u++)
        for (let v = rt; v < rt + 10; v++)
          if (on(u, v)) {
            headCols.push(u);
            break;
          }
      const hm = headCols.map((u) => ms[u]).filter((m) => m != null),
        mc = hm.length ? Math.min(...hm) : (ms[16] ?? Math.round(y - PL.vis));
      const ry0 = Math.round(y - PL.feet),
        cap = mc - Math.max(FACE_V, rt + 17) + 30;
      let ry = ry0,
        best = bad(ry0); // (or 17 rows below a tall hairdo's top)
      for (let t = ry0 + 1; t <= cap && best; t++) {
        const b = bad(t);
        if (b < best) {
          best = b;
          ry = t;
        }
      }
      if (ry > cap) ry = cap; // (a mount far taller than the rider, Wailord: raised until the head shows over it)
      const fx = seatFix(A, img2, face);
      if (fx) {
        ry += fx.dy || 0;
        if (fx.dx) {
          for (let u = 0; u < 32; u++) ms[u] = mt(fi, Math.round(rx + fx.dx) - 16 + u);
        }
      }
      const cut = ms.map((m) => (m == null ? Math.max(0, HIP_V + 1 - (fx?.trim || 0)) : Math.max(0, Math.min(32, m - (ry - 30) + 1)))); // (trim: the columns hanging beside the mount, with nothing under them, end that many rows higher)
      return { rx: rx + (fx?.dx || 0), ry, cut, legs: false, order: fx?.order, float: fx ? null : bad(ry) }; // (float: columns ending in the air, for tools/ridereview.mjs)
    }
    // (where along the body: one place per mount and facing, found with a standard rider's hips, so every look sits in the same
    //  spot; the look's own hips then set only the height there. Each look's hips chose the place before, and on Luxray some sat
    //  in the hollow behind the mane and others up on the mane, the judges' sheets 2026-12-20)
    const n = A.durations.length,
      pk = `${img}:${face}:${Math.round(x - left)}:${water ? 1 : 0}`,
      key = `${pk}:${img2?.src || ''}`,
      CH = side ? CANON_SIDE : CANON_BACK;
    A._seatDx ||= {};
    let dx = A._seatDx[pk];
    if (dx == null) {
      const def = -dir * PL.back,
        R = Math.max(3, Math.round(PL.half * (side ? 0.4 : 0.2)));
      let best = 1e9;
      dx = def; // (R: in the middle of the body; the outline alone does not tell a low neck or tail from the saddle)
      const u0 = Math.min(...CH.map((h) => h.u)),
        u1 = Math.max(...CH.map((h) => h.u)),
        M = side ? 5 : 2; // (and the back goes on a little either side of the hips: not on the edge of the rump or the tail)
      for (let d = -R; d <= R; d++) {
        let cost = Math.abs(d - def) * 1.5;
        for (let f = 0; f < n; f++) {
          const q = seat(f, x + d, CH);
          cost += q.miss * 400 + q.depth * 0.5 + (q.n ? 0 : 400) + (q.n ? (y - q.ry) * 1.5 : 0); // (the low of the back, the saddle, over a raised neck or mane)
          for (const u of [u0 - M, u0 - 2, u1 + 2, u1 + M]) if (mt(f, Math.round(x + d) - 16 + u) == null) cost += 60;
        }
        if (cost < best) {
          best = cost;
          dx = d;
        }
      }
      A._seatDx[pk] = dx;
    }
    // (a wing that beats up, or a step that lifts the back, raises the rider at most 2 px over the walk's steadiest seat: it never
    //  rides up onto a raised wing. Lower is always fine, sinking in a little more leaves no gap)
    A._seatLow ||= {};
    let low = A._seatLow[key];
    if (low == null) {
      low = -1e9;
      for (let f = 0; f < n; f++) {
        const r = seat(f, x + dx);
        if (r.n) low = Math.max(low, r.ry);
      }
      low -= y;
      A._seatLow[key] = low;
    }
    low += y; // (kept against y: in the air y rises, and a seat kept from the ground left the rider standing there)
    const q = seat(fi, x + dx),
      fx = seatFix(A, img2, face);
    return {
      rx: x + dx + (fx?.dx || 0),
      ry: (q.n ? Math.max(q.ry, low - 2) : Math.round(y - PL.feet)) + (fx?.dy || 0),
      legs: side && !water,
      miss: q.miss,
      order: fx?.order,
    };
  }
  // the player on a Pokémon, the line it stands (or floats) on at y; returns the plan (half its width, for the foam and the shadow)
  function drawRide(context, animSheet, img, x, y, isWater, still = false, land = false) {
    const ride = rideOf(animSheet, land),
      box = ride.boxes[(FACE_ROW[player.face] ?? 0) / 2],
      row = box.row,
      scale = ride.s,
      plan = rideArt.ridePlan(box, player.face, isWater, scale),
      total = animSheet.durations.reduce((sum, duration) => sum + duration, 0);
    let animTime = rideAir
        ? (frame * 0.5) % total
        : !still && (player.moving || !isWater)
          ? (isWater || !player.moving ? frame * 0.6 : player.dist * 0.9) % total
          : 0,
      frameIndex = 0; // (on land its feet go with the ground covered)
    while (animTime >= animSheet.durations[frameIndex]) {
      animTime -= animSheet.durations[frameIndex];
      frameIndex++;
    }
    if (rideStep != null) frameIndex = rideStep % animSheet.durations.length;
    const drawW = animSheet.w * scale,
      drawH = animSheet.h * scale,
      left = Math.round(x - drawW / 2),
      top = Math.round(y + 1 + plan.sink - feetY(animSheet, row) * scale);
    const drawMount = () => {
      context.save();
      if (isWater) {
        context.beginPath();
        context.rect(left - 1, top - 1, drawW + 2, Math.max(0, Math.round(y) + 2 - top));
        context.clip();
      }
      context.drawImage(animSheet.img, frameIndex * animSheet.w, row * animSheet.h, animSheet.w, animSheet.h, left, top, drawW, drawH);
      context.restore();
    };
    const S = rideSeat(animSheet, img, row, frameIndex, x, y, isWater, scale, left, top, plan),
      sx0 = (STRIP[player.face] || 0) * 32;
    lastGeo = { left, top, s: scale, row, fi: frameIndex, frames: animSheet.durations.length };
    const drawRider = () => {
      if (!img?.width) return;
      const riderY = Math.round(S.rx),
        riderX = S.ry;
      if (S.head) {
        context.drawImage(img, sx0, 0, 32, HIP_V + 1, riderY - 16, riderX - 30, 32, HIP_V + 1);
        return;
      } // (sitting behind its head: down to the hips)
      if (plan.first) {
        // (coming towards the camera: behind its head, each column cut where the mount's outline begins, so nothing of the rider hangs in the air)
        for (let u = 0; u < 32; u++) {
          const cut = S.cut[u];
          if (cut <= 0) continue;
          context.drawImage(img, sx0 + u, 0, 1, cut, riderY - 16 + u, riderX - 30, 1, cut);
        }
        return;
      }
      context.drawImage(img, sx0, 0, 32, HIP_V + 1, riderY - 16, riderX - 30, 32, HIP_V + 1); // (sitting: down to the hips, which sink into the back)
      if (S.legs) {
        // (from the side the near leg goes down over its flank, never past its outline: the player straddles it)
        const g = rideTmp(drawW, drawH);
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, drawW, drawH);
        g.drawImage(animSheet.img, frameIndex * animSheet.w, row * animSheet.h, animSheet.w, animSheet.h, 0, 0, drawW, drawH);
        g.globalCompositeOperation = 'source-in';
        g.drawImage(img, sx0, HIP_V + 1, 32, 31 - HIP_V, riderY - 16 - left, riderX - 30 + HIP_V + 1 - top, 32, 31 - HIP_V);
        g.globalCompositeOperation = 'source-over';
        context.drawImage(g.canvas, left, top);
      }
    };
    // (facing down on a marked back: the mount without its head, the rider, then its head over the rider)
    const headBox = () => {
      const H = S.head;
      return [left + H.x0 * scale, top + H.y * scale, (H.x1 - H.x0 + 1) * scale, drawH - H.y * scale];
    };
    const part = (front) => {
      context.save();
      context.beginPath();
      const [hx, hy, hw, hh] = headBox();
      if (front) context.rect(hx, hy, hw, hh);
      else {
        context.rect(left - 2, top - 2, drawW + 4, drawH + 4);
        context.rect(hx, hy, hw, hh);
      }
      context.clip(front ? 'nonzero' : 'evenodd');
      drawMount();
      context.restore();
    };
    if (S.head && !rideOnly) {
      part(false);
      drawRider();
      part(true);
    } else if (rideOnly === 'mount') drawMount();
    else if (rideOnly === 'rider') {
      const L = S.legs;
      S.legs = false;
      drawRider();
      S.legs = L;
    } else if (S.order === 'rider' || (plan.first && S.order !== 'mount')) {
      drawRider();
      drawMount();
    } else {
      drawMount();
      drawRider();
    }
    lastSeat = S;
    return plan;
  }
  function drawPlayer(context) {
    if (player.hide) return; // (tools/advtiles.mjs: layout pieces without the player)
    // (the trainer can change after the start: this browser's stored one first, 'red' where none was stored, then the account's own from
    //  the server. Its picture is loaded when it is first wanted; red stood in for good before. Forum 2026-12, PuppyDougan7: red on the phone)
    const hk = heroKey();
    if (!(hk in strips)) stripOf(hk);
    const img = strips[hk] || strips.red;
    const lift = flyLift || soar;
    if (lift) {
      const FA = rideArt && airSheet(carrier('flying')),
        h = lift.h; // (its shadow is drawn on the ground on its own: airShadow, dynItems)
      if (FA) {
        rideAir = true;
        try {
          drawRide(context, FA, img, player.x, player.y - 4 - h, false, false, true);
        } finally {
          rideAir = false;
        }
        return;
      }
      if (soar) {
        const B = rideArt && rideArt.spareCanvas('cloud');
        if (B) context.drawImage(B, Math.round(player.x - B.width / 2), Math.round(player.y + 3 - h - B.height));
        drawStrip(context, img, player.face, 0, player.x, player.y - 4 - h);
        return;
      }
    }
    if (map.biome === 'sky') {
      // riding a flying Pokémon on the sky route: the party's own Flying-type, its shadow on the cloud below
      const bob = Math.round(Math.sin(frame * 0.08) * 2),
        flyerSheet = rideArt && airSheet(carrier('flying')),
        shadow = (radiusX) => {
          context.fillStyle = 'rgba(40,70,120,0.25)';
          context.beginPath();
          context.ellipse(player.x + 4, player.y + 10, radiusX, 4, 0, 0, Math.PI * 2);
          context.fill();
        };
      if (flyerSheet) {
        shadow(Math.min(30, rideOf(flyerSheet, true).boxes[(FACE_ROW[player.face] ?? 0) / 2].w * rideOf(flyerSheet, true).s * 0.5));
        rideAir = true;
        try {
          drawRide(context, flyerSheet, img, player.x, player.y - 4 + bob, false, false, true);
        } finally {
          rideAir = false;
        }
        return;
      }
      shadow(14);
      if (rideArt) {
        const cloud = rideArt.spareCanvas('cloud');
        context.drawImage(cloud, Math.round(player.x - cloud.width / 2), Math.round(player.y + 3 + bob - cloud.height));
      } // (until its sheet is in, or with no Flying-type along: a small cloud carries the player)
      context.save();
      context.beginPath();
      context.rect(Math.round(player.x - 16), Math.round(player.y - 40 + bob), 32, 33);
      context.clip();
      drawStrip(context, img, player.face, 0, player.x, player.y - 4 + bob);
      context.restore();
      return;
    }
    if (map.biome === 'underwater') {
      // diving: the player swims, bubbles rise
      const bob = Math.round(Math.sin(frame * 0.07) * 2);
      drawStrip(context, img, player.face, Math.floor(frame / 12) % 3, player.x, player.y + bob);
      context.fillStyle = 'rgba(220,245,255,0.8)';
      for (let i = 0; i < 3; i++) {
        const rise = (frame + i * 20) % 60;
        context.fillRect(Math.round(player.x + 4 + Math.sin((frame + i * 9) * 0.2) * 2), Math.round(player.y - 30 - rise * 0.6), 2, 2);
      }
      return;
    }
    if (player.surf) {
      // riding the water: the party's own Water-type, a third of it under the surface, foam where it breaks it, a wake behind
      const bob = Math.round(Math.sin(frame * 0.12)),
        swimmerSheet = rideArt && rideSheet(carrier('water')),
        DIRS = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] },
        [ux, uy] = DIRS[player.face] || [0, 1];
      const foam = (half) => {
        context.fillStyle = 'rgba(255,255,255,0.9)';
        for (let i = -half; i <= half; i += 4)
          context.fillRect(Math.round(player.x + i + (((frame >> 3) + i) & 1)), Math.round(player.y + 1 + bob), 3, 1);
        if (player.moving)
          for (let step = 1; step <= 3; step++) {
            const behind = step * 6 + ((frame >> 2) % 6),
              spread = (uy ? half * 0.6 : 3) + behind * 0.45;
            context.fillStyle = `rgba(255,255,255,${0.75 - step * 0.18})`; // (the wake: two lines of foam opening out behind)
            for (const side of [-1, 1])
              context.fillRect(
                Math.round(player.x - ux * (half * (ux ? 1 : 0) + behind) + (ux ? 0 : side * spread) - 1),
                Math.round(player.y + 1 - uy * behind * 0.6 + (ux ? side * spread * 0.5 : 0)),
                ux ? 3 : 2,
                1,
              );
          }
      };
      if (swimmerSheet) {
        const half = Math.max(
          10,
          Math.round((rideOf(swimmerSheet).boxes[(FACE_ROW[player.face] ?? 0) / 2].w * rideOf(swimmerSheet).s) / 2),
        );
        context.fillStyle = 'rgba(255,255,255,0.5)';
        context.beginPath();
        context.ellipse(player.x, player.y + 1, half + 3, 4, 0, 0, Math.PI * 2);
        context.fill();
        drawRide(context, swimmerSheet, img, player.x, player.y + bob, true);
        foam(half);
        return;
      }
      context.fillStyle = 'rgba(255,255,255,0.5)';
      context.beginPath();
      context.ellipse(player.x, player.y + 1, 18, 4, 0, 0, Math.PI * 2);
      context.fill(); // (until its sheet is in: a plank raft)
      if (rideArt) {
        const raft = rideArt.spareCanvas('raft');
        context.drawImage(raft, Math.round(player.x - raft.width / 2), Math.round(player.y + 3 + bob - raft.height));
      }
      drawStrip(context, img, player.face, 0, player.x, player.y - 4 + bob);
      foam(15);
      return;
    }
    // riding a Pokémon on land (Sondre 2026-12-19: "ride land based pokemon around the region"): it walks as the ground goes by,
    // and stands still when the player does
    {
      const LA = mountKey('land') && rideSheet(mountKey('land'));
      if (LA) {
        context.fillStyle = 'rgba(24,60,32,0.26)';
        context.beginPath();
        context.ellipse(
          player.x,
          player.y,
          Math.min(30, rideOf(LA, true).boxes[(FACE_ROW[player.face] ?? 0) / 2].w * rideOf(LA, true).s * 0.45),
          3.5,
          0,
          0,
          Math.PI * 2,
        );
        context.fill();
        drawRide(context, LA, img, player.x, player.y, false, !player.moving, true);
        return;
      }
    }
    // on the Bicycle (Use in the Bag, or Run with one in the Bag: the same speed, so the same sight). Standing still keeps what was
    // last seen, so the bike does not come and go with every stop; walking a step gets off it.
    if (player.moving) isOnBike = wantRun() && !bikeOff;
    if (rideArt && save?.bag?.bicycle > 0 && bikeOk() && (riding || isOnBike)) {
      const view = player.face === 'down' ? 'front' : player.face === 'up' ? 'back' : 'side',
        bike = rideArt.bikeCanvas(view, player.moving ? Math.floor(player.dist / 5) % 2 : 0, player.face === 'left');
      drawStrip(context, img, player.face, 0, player.x, player.y - (view === 'side' ? 8 : 7)); // (seated: the standing frame, up on the saddle, the face clear of the handlebars)
      context.drawImage(bike, Math.round(player.x - bike.width / 2), Math.round(player.y + 2 - bike.height));
      return; // (the bike over the legs)
    }
    drawStrip(context, img, player.face, player.moving ? [1, 0, 2, 0][Math.floor(player.dist / 7) % 4] : 0, player.x, player.y);
  }
  function drawPerson(context, person) {
    if (person.monKey) {
      // a Pokémon standing on the map (maps.js npcs monKey), in a Team Harness crate while caged
      drawMonAt(
        context,
        person.monKey,
        person.px,
        person.py,
        { down: 0, right: 2, up: 4, left: 6 }[person.face] ?? 0,
        frame + person.t,
        person.goal ? 'Walk' : 'Idle',
      );
      if (person.caged && map.room === 'tower') {
        const x = Math.round(person.px - 10),
          y = Math.round(person.py - 10);
        for (let k = 0; k < 3; k++) {
          context.fillStyle = '#7a5030';
          context.fillRect(x, y + k * 4, 20, 3);
          context.fillStyle = '#9a6c40';
          context.fillRect(x, y + k * 4, 20, 1);
        }
      } // (the Weather Tower's slatted crates, Gemini's: the slats across the Pokémon's front)
      else if (person.caged) {
        const x = Math.round(person.px - 12),
          y = Math.round(person.py - 26);
        context.fillStyle = 'rgba(40,28,18,0.25)';
        context.fillRect(x, y, 24, 28);
        context.strokeStyle = '#4a3220';
        context.lineWidth = 2;
        context.strokeRect(x, y, 24, 28);
        context.fillStyle = '#6b4a2c';
        context.fillRect(x - 1, y - 2, 26, 4);
        context.fillRect(x - 1, y + 26, 26, 4);
        context.fillStyle = '#9aa0a8';
        for (let k = 1; k < 6; k++) context.fillRect(x + k * 4, y + 2, 1, 24);
        context.fillStyle = '#c03a2a';
        context.fillRect(x + 6, y - 2, 12, 3);
      } // (the Harness red band)
      return;
    }
    if (person.legend) {
      drawMonAt(context, person.legend.key, person.px, person.py, 0, frame);
      return;
    }
    if (person.wildMon) {
      drawMonAt(
        context,
        person.wildMon,
        person.px,
        person.py,
        { down: 0, right: 2, up: 4, left: 6 }[person.face] ?? 0,
        frame + person.t,
        person.goal ? 'Walk' : 'Idle',
      );
      return;
    }
    // (a nurse or a clerk right behind a counter stands on a step: the counter used to hide all but a cap or a sliver of hair)
    if (person.lift === undefined) {
      const counterIndex =
          person.home && map.room
            ? (map.objects || []).findIndex(
                (mapObject) =>
                  mapObject.kind === 'counter' &&
                  person.home[0] >= mapObject.x &&
                  person.home[0] < mapObject.x + (mapObject.w || 1) &&
                  mapObject.y === person.home[1] + 1,
              )
            : -1,
        counterH = counterIndex < 0 ? 0 : art.items.find((item) => item.oi === counterIndex && item.y >= 0)?.h || 34;
      person.lift = counterIndex < 0 || (map.objects[counterIndex].h || 1) > 1 ? 0 : Math.max(8, Math.min(16, counterH - 26));
    } // (behind a two-tile-deep counter, the Mart's, they already stand clear of it)   // (head and shoulders over the counter's top, whatever its height)
    drawStrip(
      context,
      strips[person.sprite],
      person.face,
      person.walking || person.goal ? [1, 0, 2, 0][Math.floor((person.walkT || 0) / 8) % 4] : 0,
      person.px,
      person.py - person.lift,
    );
  }
  function drawWait() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0d16';
    ctx.fillRect(0, 0, CW, CH);
    ctx.fillStyle = '#8890a8';
    ctx.font = '48px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Loading the adventure…', CW / 2, CH / 2);
  }

  // the way to each gym, in order (the goal line, and the menu's Journey page)
  const GYM_WAY = [
    'Go north on Route 1, then east on Route 2.',
    'Go east from Corriden through Breezeway Fields and Mossgrove Woods.',
    'Go south from Fenmoor through Rainmere Marsh and along the coast.',
    'Cross the Sunscour Desert north-east of Saltreach.',
    'Climb Scorch Ridge north of Thornwick.',
    'Go west from Emberfall through Rustvein Mine.',
    'Climb the Gale Cliffs north of Ironvale.',
    'From Highcrest Spire, glide down to Route 11 and go south.',
  ];
  // the whole road, for the menu's Journey page (the blind visual review, 2026-12-06: "nowhere says what is next"): what to do now
  // (the goal line), then every step from the first partner to the League, each done, next or still ahead
  function journey() {
    if (!save) return { now: '', steps: [] }; // (the menu opened before the save is back: an empty road, not a crash, live 2026-12-15)
    const hasBeaten = (id) => !!save.beaten?.[id],
      badges = new Set(save.badges || []),
      steps = [];
    steps.push({
      title: 'A first partner',
      sub: "Professor Alden's lab, in the south of Brackwater",
      done: !!save.starter,
      way: 'Talk to Professor Alden and choose your first partner.',
    });
    steps.push({
      title: "Wren's first battle",
      sub: 'In the lab',
      done: hasBeaten('rival_1'),
      way: 'Wren wants to battle before you leave the lab!',
    });
    for (const [id, gym] of Object.entries(world.GYMS || {}).sort((a, b) => a[1].order - b[1].order)) {
      if (gym.order === 8)
        steps.push({
          title: 'Team Harness at Highcrest Spire',
          sub: 'Up the Cloudway, east of Mistral Heights',
          done: hasBeaten('calm_vesk'),
          way: 'Fly the Cloudway east from Mistral Heights and stop Team Harness at Highcrest Spire.',
          closed: capped('mistral'),
        });
      const town = fill(MAPS[gym.town || id]?.name || gym.town || id);
      steps.push({
        gym: id,
        title: `${town} Gym`,
        sub: `Leader ${world.TRAINERS?.[gym.leader]?.name || '?'} · ${(gym.type || '').replace(/^./, (firstChar) => firstChar.toUpperCase())} type · ${gym.badge || 'Badge'}`,
        done: badges.has(id),
        way: GYM_WAY[(gym.order || 1) - 1] || '',
        closed: capped(gym.town || id),
      });
    }
    steps.push({
      title: 'The Pokémon League',
      sub: 'Through Victory Road to the Crown Spire',
      done: hasBeaten('champion_calder'),
      way: 'Go west from Frostmere through Victory Road to the Crown Spire. The League awaits!',
      closed: capped('frostmere'),
    });
    const nextStep = steps.find((step) => !step.done);
    if (nextStep) nextStep.next = true;
    return {
      now: goal(),
      steps: steps.map((s) => ({ ...s, title: fill(s.title || ''), sub: s.sub && fill(s.sub), way: s.way && fill(s.way) })),
    }; // (a renamed rival: dialog review 2026-12-16)
  }
  // where to go next (always shown, small): from the starter, the rival, the badges and the story
  function goal() {
    return fill(goalRaw() || '');
  } // (through fill: a renamed rival is not "Wren" here either)
  function goalRaw() {
    if (!save) return '';
    const badgeCount = save.badges?.length || 0,
      hasBeaten = (id) => !!save.beaten?.[id];
    if (!save.starter)
      return map?.id === 'lab'
        ? 'Talk to Professor Alden and choose your first partner.'
        : "Visit Professor Alden's lab in the south of Brackwater.";
    if (!hasBeaten('rival_1')) return 'Wren wants to battle before you leave the lab!';
    const gyms = Object.entries(world.GYMS || {}).sort((a, b) => a[1].order - b[1].order),
      next = gyms.find(([id]) => !save.badges.includes(id));
    if (badgeCount >= 7 && !hasBeaten('calm_vesk'))
      return 'Fly the Cloudway east from Mistral Heights and stop Team Harness at Highcrest Spire.';
    if (next) {
      const [id, gym] = next,
        leader = world.TRAINERS?.[gym.leader],
        town = MAPS[gym.town || id]?.name || gym.town;
      const way = GYM_WAY[(gym.order || 1) - 1] || '';
      const calmHint = badgeCount === 1 && !hasBeaten('calm_grunt_w2') ? ' Something is wrong at the Big Windmill on Route 3...' : '';
      return `${way} Next: the ${town} Gym (Leader ${leader?.name || '?'}${gym.type ? `, ${typeCap(gym.type)} type` : ''}).${calmHint}`;
    }
    if (!hasBeaten('champion_calder')) return 'Go west from Frostmere through Victory Road to the Crown Spire. The League awaits!';
    const legendsLeft = ['legend_ember', 'legend_storm', 'legend_frost'].filter((key) => !save.flags['legend:' + key]);
    const WING_AT = { legend_ember: 'Cinderhorn', legend_storm: 'Highcrest', legend_frost: 'Hoarfrost' },
      at = legendsLeft.map((k) => WING_AT[k]);
    if (legendsLeft.length)
      return `You are the Champion! Rumour says a rare Pokémon waits in ${at.length > 1 ? at.slice(0, -1).join(', ') + ' and ' + at.at(-1) : at[0]}.`; // (only where one still waits)
    if (!save.flags['legend:legend_sky'] && ['moltresRG', 'zapdosRG', 'articunoRG'].every((k) => save.dex?.caught?.[k]))
      return "They say the sky over Highcrest Spire answers whoever has caught all three birds. And three beasts are said to run across Asterra's routes."; // (only once all three are caught, as Rayquaza needs: server LEGENDS.legend_sky.caught)
    if (!save.flags['legend:legend_sky']) return "Three beasts are said to run across Asterra's routes.";
    return ['roam_raikou', 'roam_entei', 'roam_suicune'].some((key) => !save.flags['legend:' + key])
      ? "Three beasts still run across Asterra's routes. Keep walking the grass!"
      : 'You are the Champion of Asterra. Try to fill the Pokédex!';
  }
  const hintsOn = () => {
    try {
      return JSON.parse(localStorage.getItem('pbr.advHints')) === true;
    } catch {
      return false;
    }
  }; // (Options: "Where to go next", off by default, Sondre 2026-11-30)
  const showGoal = () => {
    const goalText = goal(),
      goalLine = $('advGoal');
    goalLine.textContent = goalText;
    goalLine.hidden = !goalText || !hintsOn() || (map?.indoor && !map.id.startsWith('lab'));
    // a Nuzlocke run's badge on the HUD (docs/adventure/NUZLOCKE.md)
    const nzBadge = $('advNz'); // (in the top-right column, under the party chips: it used to sit on top of them)
    if (!nzBadge) return; // (gone from the page once: partyBox stopped here at every save, before it had drawn the party)
    const areas = Object.values(save?.nz?.areas || {});
    nzBadge.hidden = !save?.nz;
    nzBadge.innerHTML = save?.nz
      ? `<span class="hl-nzt${save.mode === 'nuzlocke' ? '' : ' lost'}">${save.mode === 'nuzlocke' ? 'Nuzlocke' : 'Nuzlocke lost'}</span><span class="hl-nzc">Encounters ${areas.length} · Fallen ${(save.nz.fallen || []).length}</span>`
      : '';
  };
  function partyBox() {
    showGoal();
    const box = $('advParty');
    box.replaceChildren();
    for (const mon of save?.party || []) {
      const species = roster?.[mon.key],
        row = document.createElement('div');
      row.className = 'hl-mon' + (mon.hp <= 0 ? ' fnt' : '');
      const icon = document.createElement('canvas');
      icon.width = 64;
      icon.height = 64; // (two canvas pixels to a CSS pixel; the drawn part of the frame alone, as large as fits in half steps: the whole frame at 1x left a 14-pixel speck in the chip. Round 4)
      iconOf(mon.key, !!mon.shiny).then((img) => {
        if (!img) return;
        const w = species.icon.w,
          h = species.icon.h,
          scratch = document.createElement('canvas');
        scratch.width = w;
        scratch.height = h;
        const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
        scratchCtx.drawImage(img, 0, 0, w, h, 0, 0, w, h);
        let x0 = w,
          y0 = h,
          x1 = -1,
          y1 = -1;
        try {
          const pixels = scratchCtx.getImageData(0, 0, w, h).data;
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++)
              if (pixels[(y * w + x) * 4 + 3] > 8) {
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
              }
        } catch {}
        if (x1 < 0) {
          x0 = y0 = 0;
          x1 = w - 1;
          y1 = h - 1;
        }
        const cropW = x1 - x0 + 1,
          cropH = y1 - y0 + 1,
          scale = Math.max(0.5, Math.floor(Math.min(64 / cropW, 64 / cropH) * 2) / 2);
        const iconCtx = icon.getContext('2d');
        iconCtx.imageSmoothingEnabled = false;
        iconCtx.drawImage(
          scratch,
          x0,
          y0,
          cropW,
          cropH,
          Math.round((64 - cropW * scale) / 2),
          Math.round(64 - cropH * scale),
          cropW * scale,
          cropH * scale,
        );
      });
      row.append(
        icon,
        Object.assign(document.createElement('b'), { textContent: `${monName(mon)}${mon.shiny ? ' ✨' : ''}` }),
        Object.assign(document.createElement('span'), { textContent: `Lv. ${mon.level}` }),
      );
      const bar = document.createElement('i');
      bar.style.setProperty('--k', Math.max(0, mon.hp));
      bar.style.setProperty('--c', mon.hp > 0.5 ? '#3fd06a' : mon.hp > 0.2 ? '#f3c63a' : '#f04a3a');
      row.append(bar);
      box.append(row);
    }
  }

  // ---------------------------------------------------------------- input (only while this screen is up)
  // (the keys are the player's own, Options → Controls: web/adventure/controls.js; Enter and Escape always work)
  // (the actions that last while their key is down: the four directions and run)
  const HELD_ACTIONS = ['up', 'down', 'left', 'right', 'run'],
    heldOf = (actions) => HELD_ACTIONS.find((action) => actions.includes(action));
  addEventListener('keydown', (event) => {
    if (event.key === 'F8' && !root.hidden && !document.getElementById('advBug')) {
      event.preventDefault();
      bugReport();
      return;
    } // (F8: Report a bug)
    // (only a field you type in keeps the keys, and only while it is on screen: a hidden Sound slider kept the focus after Esc and took every
    //  arrow key, "keyboard doesn't move me on the map, only in battle", forum 2026-12-18; a slider or a box ticked a moment ago lets go)
    const tg = event.target;
    if (root.hidden) return;
    if (tg?.tagName === 'INPUT' || tg?.tagName === 'TEXTAREA' || tg?.isContentEditable) {
      if (tg.offsetParent && !/^(range|checkbox|radio|button)$/.test(tg.type || '')) return;
      tg.blur?.();
    }
    if (menu?.isOpen?.()) {
      if (menu.key(event)) event.preventDefault();
      return;
    }
    if (event.code === 'KeyV' && !CTL.actionsOf(event.code).length && !event.repeat && !busy && !choice && $('advText').hidden) {
      set25(!mode25.on);
      event.preventDefault();
      return;
    } // (V: 2D / 2.5D)
    const actions = CTL.actionsOf(event.code),
      heldAction = heldOf(actions),
      isA = actions.includes('a'),
      isB = actions.includes('b');
    if (choice) {
      const choiceKey = heldAction && heldAction !== 'run' ? heldAction : isA ? 'a' : isB ? 'b' : null;
      if (choiceKey) {
        event.preventDefault();
        choice.key(choiceKey);
      }
      return;
    }
    if (heldAction === 'run' && CTL.runMode() === 'toggle') {
      event.preventDefault();
      if (!event.repeat) {
        runOn = !runOn;
        toast(runOn ? 'Running: on' : 'Running: off');
      }
    } // (Options → Running: Toggle)
    else if (heldAction) {
      held.add(heldAction);
      event.preventDefault();
    }
    // (a held key repeats: only a fresh press is a press. Holding B to run made every repeat skip a line of text at once, so the
    // text box flashed by unseen: Sondre 2026-11-29, "There is definetly no dialogue boxes showing")
    if (isA) {
      if (!event.repeat) pressA = true;
      event.preventDefault();
    }
    if (isB) {
      if (!event.repeat) pressB = true;
      if (event.code !== 'Escape') held.add('run');
    }
    if (actions.includes('menu') && !text && !busy) openMenu();
    if (actions.includes('fly') && !text && !busy) flyMenu();
  });
  addEventListener('keyup', (event) => {
    const actions = CTL.actionsOf(event.code),
      heldAction = heldOf(actions);
    if (heldAction) held.delete(heldAction);
    if (actions.includes('b')) held.delete('run');
  });
  addEventListener('blur', () => held.clear());
  {
    // the touch stick: the knob follows the finger, and past the rim the centre is dragged along. 8 directions, none in the
    // inner fifth of the radius; past 95% of it the player runs
    const stickBase = $('advStick'),
      knob = stickBase.firstChild;
    let pointerId = null,
      center = null;
    const moveKnob = (event) => {
      let dx = event.clientX - center.x,
        dy = event.clientY - center.y;
      const radius = stickBase.offsetWidth / 2,
        dist = Math.hypot(dx, dy);
      if (dist > radius) {
        center.x += dx - (dx / dist) * radius;
        center.y += dy - (dy / dist) * radius;
        dx = (dx / dist) * radius;
        dy = (dy / dist) * radius;
      }
      const absX = Math.abs(dx),
        absY = Math.abs(dy),
        shouldRun = dist > radius * 0.95,
        isDiagonal = Math.min(absX, absY) > Math.max(absX, absY) * Math.tan(Math.PI / 6);
      stick =
        Math.hypot(dx, dy) < radius * 0.2
          ? null
          : isDiagonal
            ? { x: Math.sign(dx) * Math.SQRT1_2, y: Math.sign(dy) * Math.SQRT1_2, run: shouldRun }
            : absX > absY
              ? { x: Math.sign(dx), y: 0, run: shouldRun }
              : { x: 0, y: Math.sign(dy), run: shouldRun };
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    stickBase.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      pointerId = event.pointerId;
      stickBase.setPointerCapture(pointerId);
      center = { x: event.clientX, y: event.clientY };
      moveKnob(event);
    });
    stickBase.addEventListener('pointermove', (event) => {
      if (event.pointerId === pointerId) moveKnob(event);
    });
    const release = (event) => {
      if (event.pointerId !== pointerId) return;
      pointerId = null;
      stick = null;
      knob.style.transform = '';
    };
    stickBase.addEventListener('pointerup', release);
    stickBase.addEventListener('pointercancel', release);
    stickBase.addEventListener('lostpointercapture', release);
  }
  for (const button of root.querySelectorAll('.hl-ab button')) {
    const key = button.dataset.k;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (choice) return choice.key(key);
      if (key === 'a') pressA = true;
      else {
        pressB = true;
        held.add('run');
        // (Toggle on a phone: B flips it, as the run key does; there was no way to, Discord 2026-12-15)
        if (CTL.runMode() === 'toggle' && !text && !busy && !menu?.isOpen?.()) {
          runOn = !runOn;
          toast(runOn ? 'Running: on' : 'Running: off');
        }
      }
    });
    for (const eventType of ['pointerup', 'pointercancel', 'pointerleave'])
      button.addEventListener(eventType, () => {
        if (key === 'b') held.delete('run');
      });
  }
  $('advText').addEventListener('pointerdown', () => {
    pressA = true;
  });
  // the world point (px) under a pointer
  const worldAt = (event) => {
    const rect = canvas.getBoundingClientRect(),
      cam = camera();
    return [
      cam.cx + (((event.clientX - rect.left) / rect.width) * CW) / ZOOM,
      cam.cy + (((event.clientY - rect.top) / rect.height) * CH) / ZOOM,
    ];
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !map || !save) return;
    if (text) {
      pressA = true;
      return;
    }
    if (busy || choice || menu?.isOpen?.()) return;
    clickWalk(...worldAt(event));
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!map || !save || text || busy) {
      canvas.style.cursor = '';
      return;
    }
    canvas.style.cursor = clickTarget(...worldAt(event)) ? 'pointer' : '';
  });
  $('advExit').onclick = () => {
    persist();
    stop();
    show('builder');
  };
  $('advMenuBtn').onclick = () => {
    if (!text && !busy) openMenu();
  };
  $('advFlyBtn').onclick = () => flyMenu();
  async function flyMenu() {
    if (soar) return land();
    if (text || busy || !canField('fly') || map.indoor || map.biome === 'cave' || map.biome === 'underwater') return;
    if (freeFly()) {
      busy = { kind: 'wait' };
      const i = await choose(
        [{ label: 'Fly freely', sub: 'Over the whole region; land where you could walk' }, { label: 'Fly to a town' }, { label: 'Cancel' }],
        'Fly',
      );
      busy = null;
      if (i === 0) return takeOff();
      if (i !== 1) return;
    }
    const towns = Object.values(MAPS).filter((mapDef) => mapDef.fly && save.flags['visit:' + mapDef.id] && !capped(mapDef.id));
    if (!towns.length) return say(['There is nowhere to fly to yet.']);
    busy = { kind: 'wait' };
    // (Fly is chosen on the map: web/adventure/townmap.js; if that page fails to load, the list of towns as before)
    let mapPick;
    try {
      mapPick = await regionMap('fly');
    } catch {
      const pickedIndex = await choose([...towns.map((town) => ({ label: town.name })), { label: 'Cancel' }], 'Fly where?');
      mapPick = pickedIndex == null || pickedIndex >= towns.length ? null : { fly: towns[pickedIndex].id };
    }
    busy = null;
    const destination = mapPick?.fly && MAPS[mapPick.fly];
    if (destination?.fly) flyTo(destination);
  }
  // (Sondre 2026-12-19, "fly around": the flyer takes off with the player on its back, climbs out of sight, and comes down in the town)
  // Free flight (Sondre 2026-12-20: "Free flight over the whole map should be unlocked when beating the champion"): up over
  // everything, walls and water, across the map edges onto the next outdoor map; nothing happens below (no wild Pokémon, no doors,
  // no trainer sees you). You come down only where you could have walked to: a tile reached on foot (or on the water) from the
  // map's own ways in (its Fly spot, its doors, its open edges, where you took off), so no gate, puzzle or locked part of a map is
  // skipped, and never in a wall, the water, a doorway or a trap. Old files with the Champion beaten have it at once.
  let soar = null; // { h, busy }
  const SOAR_H = 46;
  const freeFly = () => !!save?.beaten?.champion_calder && canField('fly') && !!carrier('flying') && flyPose(carrier('flying')); // (only on one with a flight pose)
  const soarMapOk = (m) => !!m && !m.indoor && !['cave', 'underwater'].includes(m.biome) && !capped(m.id);
  async function takeOff() {
    for (let i = 0; i < 30 && carrier('flying') && !airSheet(carrier('flying')); i++) await new Promise((r) => setTimeout(r, 50));
    const tick = () => new Promise((r) => requestAnimationFrame(r));
    busy = { kind: 'wait' };
    player.surf = false;
    riding = false;
    soar = { h: 0, busy: true, from: [map.id, tileOf(player.x), tileOf(player.y)] };
    for (let i = 1; i <= 50; i++) {
      soar.h = SOAR_H * ease(i / 50);
      await tick();
    }
    soar.busy = false;
    busy = null;
    toast('Flying freely. Press A (or Fly) to land.', 2600);
  }
  // where you may come down on this map: every tile walked (or surfed) to from its ways in
  function landable() {
    const m = map,
      key = `${m.id}`,
      ok = new Uint8Array(m.w * m.h),
      q = [],
      surf = canField('surf'),
      cut = canField('cut'),
      smash = canField('smash'),
      walkable = (x, y) =>
        x >= 0 &&
        y >= 0 &&
        x < m.w &&
        y < m.h &&
        (!blockedTile(x, y) ||
          (surf && WATER.has(m.at(x, y)) && !boulders.has(`${x},${y}`)) ||
          (m.at(x, y) === 't' && cut) ||
          (m.at(x, y) === 'R' && smash)); // (a tree you could cut, a rock you could smash: walked through)
    const seed = (x, y) => {
      if (walkable(x, y) && !ok[y * m.w + x]) {
        ok[y * m.w + x] = 1;
        q.push([x, y]);
      }
    };
    if (m.fly) seed(m.fly.x, m.fly.y);
    for (const w of m.warps || [])
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
        [0, 0],
      ])
        seed(w.x + dx, w.y + dy);
    for (const e of ['north', 'south', 'east', 'west'])
      if (m[e] && !Array.isArray(m[e])) {
        const n = e === 'north' || e === 'south' ? m.w : m.h;
        for (let i = 0; i < n; i++) seed(e === 'west' ? 0 : e === 'east' ? m.w - 1 : i, e === 'north' ? 0 : e === 'south' ? m.h - 1 : i);
      }
    if (soar?.from?.[0] === m.id) seed(soar.from[1], soar.from[2]);
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        seed(x + dx, y + dy);
      if (m.at(x, y + 1) === 'L') seed(x, y + 2);
    } // (and down over a ledge, as on foot)
    return (x, y) =>
      x >= 0 &&
      y >= 0 &&
      x < m.w &&
      y < m.h &&
      ok[y * m.w + x] &&
      !WATER.has(m.at(x, y)) &&
      !blockedTile(x, y) &&
      !m.warpAt(x, y) &&
      !'L%!hVtR'.includes(m.at(x, y));
  }
  async function land() {
    if (!soar || soar.busy) return;
    const can = landable(),
      x0 = tileOf(player.x),
      y0 = tileOf(player.y);
    let spot = null;
    for (let r = 0; r <= 3 && !spot; r++)
      for (let dy = -r; dy <= r && !spot; dy++)
        for (let dx = -r; dx <= r; dx++)
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && can(x0 + dx, y0 + dy)) {
            spot = [x0 + dx, y0 + dy];
            break;
          }
    if (!spot) {
      toast('Nowhere to land here.', 1600);
      return;
    }
    const tick = () => new Promise((r) => requestAnimationFrame(r)),
      sx = player.x,
      sy = player.y,
      gx = spot[0] * T + T / 2,
      gy = spot[1] * T + T - 3;
    soar.busy = true;
    busy = { kind: 'wait' };
    for (let i = 1; i <= 46; i++) {
      const k = ease(i / 46);
      player.x = sx + (gx - sx) * k;
      player.y = sy + (gy - sy) * k;
      soar.h = SOAR_H * (1 - k);
      await tick();
    }
    player.x = gx;
    player.y = gy;
    player.tile = [spot[0], spot[1]];
    soar = null;
    busy = null;
    followStep(true);
    persist();
  }
  function soarStep(v) {
    const key = carrier('flying'),
      sp = (key ? rideSpeed(key, RUN, 3.5) : RUN) * Math.min(1, Math.hypot(v.x, v.y));
    player.face = Math.abs(v.x) > Math.abs(v.y) * 1.05 ? (v.x > 0 ? 'right' : 'left') : v.y > 0 ? 'down' : 'up';
    let nx = player.x + v.x * sp,
      ny = player.y + v.y * sp;
    const edge =
        v.y < 0 && ny < 14
          ? 'north'
          : v.y > 0 && ny > map.h * T - 2
            ? 'south'
            : v.x < 0 && nx < 8
              ? 'west'
              : v.x > 0 && nx > map.w * T - 8
                ? 'east'
                : null,
      E = edge && map[edge]; // (the same margins it is held inside)
    const open =
      E &&
      !Array.isArray(E) &&
      soarMapOk(MAPS[E.to]) &&
      !(E.needs && !canField(E.needs)) &&
      !(E.badges && (save.badges?.length || 0) < E.badges) &&
      !(E.beaten && [].concat(E.beaten).some((id) => !save.beaten?.[id])); // (the same as walking off it)
    if (open) return goEdge(edge, E); // (over the edge onto the next outdoor map; never into a cave, a building, or a place still shut)
    nx = Math.max(8, Math.min(map.w * T - 8, nx));
    ny = Math.max(14, Math.min(map.h * T - 2, ny));
    const moved = Math.hypot(nx - player.x, ny - player.y);
    player.x = nx;
    player.y = ny;
    player.moving = moved > 0.05;
    player.dist += moved;
    player.tile = [tileOf(player.x), tileOf(player.y)];
  }
  // the flyer's shadow on the ground: smaller and fainter the higher it is
  function airShadow(c, h) {
    const FA = rideArt && airSheet(carrier('flying')),
      w = FA ? Math.min(34, rideOf(FA, true).boxes[(FACE_ROW[player.face] ?? 0) / 2].w * rideOf(FA, true).s * 0.55) : 14,
      k = Math.max(0, Math.min(1, h / 120));
    c.fillStyle = `rgba(20,30,40,${0.32 - 0.2 * k})`;
    c.beginPath();
    c.ellipse(player.x, player.y, Math.max(5, w * (1 - 0.55 * k)), Math.max(2, 4 * (1 - 0.4 * k)), 0, 0, Math.PI * 2);
    c.fill();
  }
  const ease = (t) => t * t * (3 - 2 * t); // (smoothstep: starts and ends gently)
  async function flyTo(to) {
    for (let i = 0; i < 30 && rideArt && carrier('flying') && !airSheet(carrier('flying')); i++)
      await new Promise((r) => setTimeout(r, 50)); // (its sheet may still be loading)
    if (!(rideArt && airSheet(carrier('flying')))) return warpTo(to.id, to.fly.x, to.fly.y, 'down');
    const tick = () => new Promise((r) => requestAnimationFrame(r)),
      N = 70;
    busy = { kind: 'wait' };
    flyLift = { h: 0 };
    for (let i = 1; i <= N; i++) {
      flyLift.h = 220 * ease(i / N) ** 1.6;
      await tick();
    }
    busy = null;
    warpTo(to.id, to.fly.x, to.fly.y, 'down');
    while (busy) await tick();
    busy = { kind: 'wait' };
    player.face = 'down';
    for (let i = N - 1; i >= 0; i--) {
      flyLift.h = 220 * ease(i / N) ** 1.6;
      await tick();
    }
    flyLift = null;
    busy = null;
  }
  // the region map (the Town Map item, the menu's Town Map, Fly): -> null | { fly: id }
  async function regionMap(mode) {
    const { openTownMap } = await import('/adventure/townmap.js'),
      canFly = canField('fly') && !map.indoor && map.biome !== 'cave' && map.biome !== 'underwater';
    return openTownMap({
      mode,
      mapId: map.id,
      tile: [tileOf(player.x), tileOf(player.y)],
      outside: lastOutside,
      nz: save.mode === 'nuzlocke' ? save.nz?.areas : null,
      MAPS,
      gyms: world.GYMS || {},
      marks: unfinishedMaps(save.flags, MAPS), // (after the League: a faint mark where something still waits, never what)
      visited: (id) => id === 'brackwater' || !!save.flags['visit:' + id],
      flyable: (id) => canFly && !!MAPS[id]?.fly && !!save.flags['visit:' + id] && !capped(id),
      closed: (id) => capped(id),
    });
  }
  async function ensureMenu() {
    if (menu) return menu;
    const menuModule = await menuP;
    if (!menuModule?.createMenu) return null;
    menu = menuModule.createMenu({
      host: $('advMenuHost'),
      getSave: () => ({ ...save, name: heroName() }),
      world: world,
      roster: roster || {},
      iconOf,
      send: (msg) => sendMsg(msg),
      onClose: () => partyBox(),
      onField: useField,
      onBug: () => bugReport(),
      journey: () => journey(),
      hero: (faceCanvas) => heroFace(faceCanvas),
      dexnav: {
        here: () => ({
          area: map?.area || null,
          name: (world.AREAS?.[map?.area]?.name || map?.name || '').replace(/ ".*"$/, ''),
          kinds: dnKindsHere(),
        }),
        search: (k, kind) => dnStart(k, kind),
        visitedAreas: dnVisitedAreas,
        areaMap: (k) => dnAreaMap(k),
      },
    });
    return menu;
  }
  // a field item from the bag (menu.js FIELD): a Repel counts down steps (save.repel, the server keeps it); an Escape Rope walks you out of a cave
  async function useField(id) {
    if ((world.SIDE?.RODS || []).includes(id)) {
      // a rod from the Bag: fish if you face water (A at the water's edge does the same; it had no Use: "Old Rod not working",
      // Discord 2026-12-15)
      const [dx, dy] = DIRV[player.face],
        tileChar = map.at(tileOf(player.x + dx * 11), tileOf(player.y - 3 + dy * 11));
      if (!'wqh'.includes(tileChar) || player.surf || map.biome === 'underwater')
        return "Face some water, then use the rod. (Or just press A at the water's edge.)";
      setTimeout(() => {
        if (!busy) fish();
      }, 60);
      return 'close';
    }
    if (id === 'healparty') {
      // the menu's Heal party (Sondre 2026-12-16): the server heals as a Center does (not mid-battle; the blackout point stays the last Center)
      if (busy || !save?.party?.length) return;
      const was = partySnap();
      if (was.every((p) => p.hp >= 1)) {
        toast('Your Pokémon are already fighting fit!');
        return;
      }
      busy = { kind: 'wait' };
      sendMsg({ t: 'advHeal', menu: true });
      await waitSave();
      busy = null;
      if (!(save?.party || []).every((p) => p.hp >= 1)) return; // (refused: the server's note says why)
      const off = healCard(was);
      areaJingle('heal');
      await off.done;
      off();
      toast('Your Pokémon are fighting fit!');
      return;
    }
    if (id === 'bicycle') {
      // on and off the Bicycle (riding: the bike's speed without holding Run; off again indoors, in caves and on the water)
      if (riding && !bikeOk()) riding = false; // (already off: walked indoors or into a cave)
      if (riding || (isOnBike && !bikeOff)) {
        riding = false;
        isOnBike = false;
        bikeOff = true;
        return 'You got off the Bicycle.';
      }
      if (!bikeOk() || player.surf) return 'There is no room to ride a Bicycle here.';
      riding = true;
      bikeOff = false;
      return 'You got on the Bicycle! Use it again in the Bag to get off.';
    }
    if (id === 'townmap') {
      // the Town Map (web/adventure/townmap.js)
      let mapPick = null;
      try {
        busy = { kind: 'wait' };
        mapPick = await regionMap('look');
      } catch {
        toast('The map is not ready yet.');
      }
      busy = null;
      const destination = mapPick?.fly && MAPS[mapPick.fly];
      if (destination?.fly) flyTo(destination); // (a town you can fly to, picked on the map)
      return 'close';
    }
    if (id === 'escaperope') {
      if (!ropeMap(map)) return 'You can only use that in a cave.';
      sendMsg({ t: 'advField', item: id });
      await waitSave();
      const exit = caveExit || save.lastCenter;
      caveExit = null;
      flash?.(6);
      warpTo(exit.map, exit.x, exit.y, exit.face || 'down');
      return 'close';
    }
    if (save.repel > 0) return 'The last Repel is still working.';
    sendMsg({ t: 'advField', item: id });
    await waitSave();
    return save.repel > 0 ? `${world.ITEMS?.[id]?.name || 'Repel'} sprayed! Wild Pokémon will keep away for ${save.repel} steps.` : null;
  }
  async function openMenu() {
    if (!save) {
      toast('Still loading your save…'); // (an empty Bag and 0 money while the save had not come yet, Discord 2026-12-15)
      return;
    }
    if (!(await ensureMenu())) {
      toast('The menu is not ready yet.');
      return;
    }
    menu.open('main');
  }

  // ---------------------------------------------------------------- after a battle or a server change: tell what happened
  // the evolution scene (web/adventure/evolve.js): the two Pokémon's first Idle frame
  const sheet = async (key) => {
    const dex = roster?.[key]?.dex,
      animSet = anims?.[dex]?.anims,
      firstAnim = animSet?.Idle || animSet?.Walk;
    return firstAnim ? { img: await loadImg(`assets/sprites/${dex}/${firstAnim.file}`), w: firstAnim.w, h: firstAnim.h } : null;
  };
  async function evolveScene(from, to, oldName) {
    try {
      const [{ playEvolution }, fromSheet, toSheet] = await Promise.all([import('/adventure/evolve.js'), sheet(from), sheet(to)]);
      busy = { kind: 'wait' };
      await playEvolution({
        from: fromSheet,
        to: toSheet,
        names: { from: oldName || nameOf(from), to: nameOf(to) },
        sfx: () => areaJingle('levelup'),
      });
    } catch {}
    busy = null;
  }
  // a badge is won: the game stops for it (web/adventure/badgemoment.js): the badge big, who it was won from, what it opens in the
  // world, and its place in the row of eight. false = it could not be shown, and the line is said instead.
  const FIELD_DOES = {
    cut: 'cuts down small trees',
    smash: 'smashes cracked rocks and pushes boulders',
    surf: 'carries you across water',
    flash: 'lights up dark caves',
    dive: 'takes you under dark water',
    fly: 'flies you to towns you have visited',
  };
  const momentHost = () => $('advText').parentNode;
  // a Pokémon is caught: it stands there big, with whether it is new to the Pokédex, its level and where it was met, and where it
  // went (the party, or the PC box). The catch jingle plays with it.
  const TYPE_TINT = {
    fire: '#ff9440',
    water: '#62b0f4',
    grass: '#9bdc5c',
    electric: '#f6d44a',
    ice: '#a4e6f6',
    flying: '#8fd0ff',
    bug: '#c2d84a',
    poison: '#c88ae0',
    ground: '#f2c868',
    rock: '#d0b684',
    psychic: '#ff8ab0',
    ghost: '#a48ae0',
    dragon: '#8a7af4',
    dark: '#9a94a8',
    steel: '#c2cde0',
    fairy: '#ffb0d8',
    fighting: '#f08a6a',
    normal: '#d8d4b8',
  };
  async function catchScene(lastBattle) {
    try {
      const key = lastBattle.wild.key,
        [{ playMoment }, idleSheet] = await Promise.all([import('/adventure/badgemoment.js'), sheet(key)]);
      if (!idleSheet?.img?.width) return false;
      // (the frame is mostly air: the drawn part alone, so the Pokémon fills its place)
      const scratch = document.createElement('canvas');
      scratch.width = idleSheet.w;
      scratch.height = idleSheet.h;
      const scratchCtx = scratch.getContext('2d');
      scratchCtx.drawImage(idleSheet.img, 0, 0, idleSheet.w, idleSheet.h, 0, 0, idleSheet.w, idleSheet.h);
      let minX = idleSheet.w,
        minY = idleSheet.h,
        maxX = -1,
        maxY = -1;
      const pixels = scratchCtx.getImageData(0, 0, idleSheet.w, idleSheet.h).data;
      for (let y = 0; y < idleSheet.h; y++)
        for (let x = 0; x < idleSheet.w; x++)
          if (pixels[(y * idleSheet.w + x) * 4 + 3] > 40) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
      if (maxX < minX) return false;
      const body = document.createElement('canvas');
      body.width = maxX - minX + 1;
      body.height = maxY - minY + 1;
      body.getContext('2d').drawImage(scratch, minX, minY, body.width, body.height, 0, 0, body.width, body.height);
      // (its face in a frame, the whole Pokémon standing at the frame's corner, both at their own pixels: the little walking picture alone,
      //  blown up to fill the screen, was a few giant squares. The blind judges, 2026-12-06)
      let picture = body;
      const dexId = roster?.[key]?.dex,
        face = (await loadImg(`assets/portraits/${dexId}_Happy.png`)) || (await loadImg(`assets/portraits/${dexId}_Normal.png`));
      // (side by side on one floor line, a gap between them: the Pokémon stood half over the frame's corner, which read as an overlap bug. Round 4)
      if (face?.width) {
        const frameSize = face.width + 4,
          bodyX = frameSize + 5,
          height = Math.max(frameSize, body.height) + 2,
          frameY = height - 2 - frameSize,
          bodyY = height - 2 - body.height;
        picture = document.createElement('canvas');
        picture.width = bodyX + body.width;
        picture.height = height;
        const pictureCtx = picture.getContext('2d');
        pictureCtx.fillStyle = '#161830';
        pictureCtx.fillRect(0, frameY, frameSize, frameSize);
        pictureCtx.fillStyle = '#fff6e0';
        pictureCtx.fillRect(1, frameY + 1, frameSize - 2, frameSize - 2);
        pictureCtx.fillStyle = '#2a3458';
        pictureCtx.fillRect(2, frameY + 2, frameSize - 4, frameSize - 4);
        pictureCtx.drawImage(face, 2, frameY + 2);
        pictureCtx.fillStyle = 'rgba(10,12,30,0.45)';
        pictureCtx.fillRect(bodyX + 2, bodyY + body.height - 2, body.width - 4, 3);
        pictureCtx.fillRect(bodyX + 4, bodyY + body.height + 1, body.width - 8, 1);
        pictureCtx.drawImage(body, bodyX, bodyY);
      }
      const where = lastBattle.where || (save.party.some((mon) => mon.key === key) ? 'party' : 'box'),
        place = world.AREAS?.[lastBattle.wild.area]?.name || MAPS[lastBattle.wild.area]?.name || map?.name || '';
      busy = { kind: 'wait' };
      await playMoment({
        host: momentHost(),
        art: picture,
        tint: TYPE_TINT[roster?.[key]?.types?.[0]] || '#ffd34d',
        roomy: true,
        kick: lastBattle.dexNew ? 'NEW IN THE POKÉDEX' : 'CAUGHT',
        name: nameOf(key) + (lastBattle.wild.shiny ? ' ✨' : ''),
        label: `${nameOf(key)} caught`,
        from: [`Lv. ${lastBattle.wild.level}`, fill(place)].filter(Boolean).join(' · '),
        note:
          where === 'box'
            ? { tag: 'PC BOX', text: 'Your party is full, so it went to the PC box. Swap it in at the PC in any Pokémon Center.' }
            : { tag: 'PARTY', text: 'It joined your party.' },
        sfx: () => areaJingle('catch'),
      });
      busy = null;
      return true;
    } catch {
      busy = null;
      return false;
    }
  }
  // an item received: a key item gets its own moment, anything else its card over its line
  async function itemScene(id) {
    try {
      const item = world.ITEMS[id],
        [{ playMoment }, { itemCanvasBig }] = await Promise.all([import('/adventure/badgemoment.js'), import('/adventure/itemicons.js')]);
      busy = { kind: 'wait' };
      await playMoment({
        host: momentHost(),
        art: await itemCanvasBig(id, item),
        kick: 'KEY ITEM',
        name: item.name || id,
        label: `${item.name || id} received`,
        from: 'It went into the Key items pocket.',
        note: item.desc ? { tag: 'USE', text: item.desc } : null,
        sfx: () => areaJingle('item'),
      });
      busy = null;
      return true;
    } catch {
      busy = null;
      return false;
    }
  }
  async function gotItem(id, count, line) {
    if (world.ITEMS?.[id]?.kind === 'key' && (await itemScene(id))) return;
    const hideCard = gotCard(id, count);
    areaJingle('item');
    await sayP([line]);
    hideCard();
  }
  async function badgeScene(badge) {
    try {
      const { playBadge } = await import('/adventure/badgemoment.js'),
        gym = world.GYMS?.[badge.gym] || {};
      const gymIds = Object.entries(world.GYMS || {})
        .sort((a, b) => (a[1].order || 99) - (b[1].order || 99))
        .map(([id]) => id)
        .slice(0, 8);
      const field = Object.keys(FIELD_BADGE).find((key) => FIELD_BADGE[key] === gym.order),
        itemName = field && world.ITEMS?.[FIELD_ITEM[field]]?.name;
      busy = { kind: 'wait' };
      await playBadge({
        host: momentHost(),
        id: badge.gym,
        name: badge.name,
        order: gym.order,
        total: gymIds.length || 8,
        gym: gym.name,
        leader: world.TRAINERS?.[gym.leader]?.name,
        unlock: itemName ? `The ${itemName} will now work: it ${FIELD_DOES[field]}.` : null,
        ids: gymIds,
        have: [...new Set([...(save.badges || []), badge.gym])],
        sfx: () => areaJingle('badge'),
        blip: () => {
          try {
            uiBlip();
          } catch {}
        },
      });
      busy = null;
      return true;
    } catch {
      busy = null;
      return false;
    }
  }
  /**
   * Tells what the last battle left (save.last): how it ended, XP, money, a badge, items, level ups, new moves, evolutions, the
   * fallen, a blackout. A line that is an object gets its own scene (a catch, a badge, an item, an evolution, a level-up card).
   * Then whenDone: a Nuzlocke's end, the playtest's end, a nickname, moves waiting to be learned, the story's climax.
   */
  function tellNotes(lastBattle) {
    const lines = [],
      trainer = lastBattle.trainer,
      wildName = lastBattle.wild ? nameOf(lastBattle.wild.key) : '';
    if (lastBattle.caught)
      lines.push({
        caught: lastBattle,
        text: `${wildName} was added to your ${(lastBattle.where ? lastBattle.where === 'party' : save.party.some((mon) => mon.key === lastBattle.wild.key)) ? 'party' : 'PC box'}!`,
      }); // (its own moment: catchScene; the text is the fallback)
    else if (lastBattle.won && trainer)
      lines.push(...(world.TRAINERS?.[trainer.id]?.lose || []), `You defeated ${trainer.cls ? trainer.cls + ' ' : ''}${trainer.name}!`);
    else if (lastBattle.won) lines.push(`The wild ${wildName} fainted!`);
    else if (lastBattle.ran) lines.push('Got away safely!');
    if (lastBattle.won || lastBattle.caught) lines.push(...gained(lastBattle.notes));
    if (lastBattle.money) lines.push(`You got ₽${lastBattle.money} for winning!`);
    if (lastBattle.badge) lines.push({ badge: lastBattle.badge, text: `{player} received the ${lastBattle.badge.name}!` }); // (its own moment: badgeScene; the text is the fallback)
    if (lastBattle.reward)
      lines.push({ got: lastBattle.reward, text: `{player} received ${world.ITEMS?.[lastBattle.reward]?.name || lastBattle.reward}!` }); // (with its card: gotCard)
    if (lastBattle.gift)
      lines.push(
        `${trainer?.name || 'The Leader'}: And this. A Mega Stone from deep in the crater. It answers only a Camerupt... and a Key Stone, which I don't have.`,
        { got: lastBattle.gift, text: `{player} received the ${world.ITEMS?.[lastBattle.gift]?.name || lastBattle.gift}!` },
      ); // (Ashby's Cameruptite, 2026-12-19)
    for (const toolId of lastBattle.tools || [])
      lines.push(`${trainer?.name || 'The Leader'}: You'll need this too. Take it!`, {
        got: toolId,
        text: `{player} received the ${world.ITEMS?.[toolId]?.name || toolId}!`,
      }); // (a badge's own key item, if you never met its giver: server toolsUp)
    const preEvolution = {};
    for (const note of lastBattle.notes || []) if (note.kind === 'evolve') preEvolution[note.id] = note.from; // (before its evolution line, it still has its old name)
    evoHold = { ...preEvolution }; // (and on the map it follows as what it was until its scene: "the evolved Pokémon walks behind me before the evolution", 2026-12-17)
    for (const note of lastBattle.notes || []) {
      if (note.kind === 'evolve') delete preEvolution[note.id];
      const mon = [...save.party, ...save.box].find((candidate) => candidate.id === note.id),
        monLabel = mon ? mon.nick || (preEvolution[note.id] ? nameOf(preEvolution[note.id]) : monName(mon)) : '?';
      // (a level up and a new move: cards with the Pokémon on them, menu.js levelUp / learned; the text is the fallback)
      if (note.kind === 'xp' && note.to > note.from)
        lines.push(
          mon
            ? { lvl: note, mon: { ...mon, key: preEvolution[note.id] || mon.key }, text: `${monLabel} grew to Lv. ${note.to}!` }
            : `${monLabel} grew to Lv. ${note.to}!`,
        );
      if (note.kind === 'learn')
        lines.push(
          mon
            ? { learn: note, mon: { ...mon, key: preEvolution[note.id] || mon.key }, text: `${monLabel} learned ${moveName(note.move)}!` }
            : `${monLabel} learned ${moveName(note.move)}!`,
        );
      if (note.kind === 'evolve')
        lines.push(
          `What? ${nameOf(note.from)} is evolving!`,
          { evolve: note },
          `Congratulations! Your ${nameOf(note.from)} evolved into ${nameOf(note.to)}!`,
        ); // (the scene between: evolve.js)
      if (note.kind === 'shedinja')
        lines.push('Something is left in the old shell...', `${nameOf(note.key)} joined your party! (a Poké Ball was used)`); // (server giveXp: Nincada's other half)
      if (note.kind === 'fallen')
        lines.push(`${note.nick || nameOf(note.key)} has fallen.`, 'Its journey ends here. It rests in your Memorial.');
    }
    if (lastBattle.firstLoss)
      lines.push(
        'Wren: Ha! I won! Our first battle, and I won!',
        "Wren: Don't worry, you'll get stronger. See you out there, {player}!",
        'Your Pokémon were healed.',
      );
    if (lastBattle.blackout)
      lines.push(
        'You have no more Pokémon that can fight!',
        ...(lastBattle.blackout.lost > 0 ? [`You dropped ₽${lastBattle.blackout.lost} in panic...`] : []),
        '... ... ...',
        lastBattle.blackout.boxed
          ? `You hurried back to safety. ${lastBattle.blackout.boxed} Pokémon from your box joined your party.`
          : 'You hurried back to safety. Your Pokémon were healed.',
      );
    if (lastBattle.nzOver) lines.push('Your last Pokémon has fallen...', 'The Nuzlocke run is over.');
    if (lastBattle.won && trainer) {
      foughtHere.add(trainer.id);
      refreshPeople();
    } // (a trainer just beaten waits for your next visit before a rematch: "the trainer wants to battle again right after the battle", Parkulchet 2026-12-20)
    const whenDone = () => {
      evoHold = {};
      if (lastBattle.nzOver) return runOver();
      if (lastBattle.won && trainer && capName && trainer.id === CAPS[capName]?.leader) return toBeContinued();
      if (lastBattle.caught && save.nz?.rules?.nick && save.mode === 'nuzlocke') nickAsk();
      learnQueue();
      if (lastBattle.won && trainer?.id === 'calm_vesk' && !save.flags.climax) {
        setFlag('climax');
        climax();
      }
    };
    if (lines.some((line) => typeof line !== 'string'))
      (async () => {
        // an evolution: the lines before it, the scene, then the rest
        let batch = [];
        for (const line of lines) {
          if (typeof line === 'string') {
            batch.push(line);
            continue;
          }
          if (batch.length) await sayP(batch);
          batch = [];
          if (line.evolve) {
            await evolveScene(line.evolve.from, line.evolve.to);
            delete evoHold[line.evolve.id];
            continue;
          }
          if (line.got) {
            await gotItem(line.got, 1, line.text);
            continue;
          }
          if (line.caught) {
            if (!(await catchScene(line.caught))) {
              areaJingle('catch');
              await sayP([line.text]);
            }
            continue;
          } // (the jingles play with their moments: a badge, a catch, a level up's card)
          if (line.badge) {
            if (!(await badgeScene(line.badge))) {
              areaJingle('badge');
              await sayP([line.text]);
            }
            continue;
          }
          busy = { kind: 'wait' };
          await ensureMenu();
          if (line.lvl && menu?.levelUp) {
            areaJingle('levelup');
            await menu.levelUp(line.mon, line.lvl.from, line.lvl.to);
          } else if (line.learn && menu?.learned) await menu.learned(line.mon, line.learn.move);
          else await sayP([line.text]);
          busy = null;
        }
        if (batch.length) say(batch, whenDone);
        else whenDone();
      })();
    else if (lines.length) say(lines, whenDone);
    else whenDone();
  }
  // Nuzlocke (docs/adventure/NUZLOCKE.md): a nickname for every catch; the end of a run
  function nickAsk(
    mon = [...save.party, ...save.box].reduce((newest, candidate) => (!newest || candidate.id > newest.id ? candidate : newest), null),
  ) {
    if (!mon || mon.nick || document.querySelector('.hl-choice.am-nick')) return;
    busy = { kind: 'wait' };
    const box = document.createElement('div');
    box.className = 'hl-choice am-nick';
    box.style.cssText =
      'display:flex;flex-direction:column;gap:10px;padding:18px 22px;left:50%;top:40%;right:auto;bottom:auto;transform:translate(-50%,-50%);width:min(440px,92vw);box-sizing:border-box';
    box.innerHTML = `<b style="font-size:22px">Give ${nameOf(mon.key)} a nickname</b><div class="hl-inrow"><input maxlength="12" placeholder="${nameOf(mon.key)}"><button type="button" class="hl-btn primary">OK</button></div><span class="hl-hint">Nuzlocke: every Pokémon gets a name.</span>`;
    const dimmer = document.createElement('div');
    dimmer.className = 'hl-dimmer';
    $('advChoice').parentNode.append(dimmer, box);
    const input = box.querySelector('input');
    input.placeholder = 'Type a name';
    input.focus(); // (the hint says what to do: the Pokémon's own name in grey read as neither a value nor a hint. A name is still required. Round 4)
    box.querySelector('button').onclick = () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key !== 'Enter') return;
      const nick = input.value
        .replace(/[^\p{L}\p{N} '.-]/gu, '')
        .trim()
        .slice(0, 12);
      if (!nick) {
        input.value = '';
        input.focus();
        return;
      } // (a name is required: the same letters the server keeps)
      box.remove();
      dimmer.remove();
      busy = null;
      mon.nick = nick;
      sendMsg({ t: 'advNick', id: mon.id, nick });
      learnQueue();
    });
  }
  async function runOver() {
    busy = { kind: 'wait' };
    const fallen = save.nz?.fallen || [];
    await sayP([
      `Badges: ${save.badges.length}. Fallen: ${fallen.length}.${fallen.length ? ` Rest well, ${((ns) => (ns.length > 1 ? ns.slice(0, -1).join(', ') + ' and ' + ns.at(-1) : ns[0]))([...fallen.slice(-6).map((mon) => mon.nick || nameOf(mon.key)), ...(fallen.length > 6 ? ['the others'] : [])])}.` : ''}`,
    ]);
    const pick = await choose(
      [
        { label: 'Start a new run', sub: 'A fresh Nuzlocke in this file' },
        { label: 'Keep playing (casual)', sub: 'This file goes on without the rules' },
        { label: 'Back to the title', sub: 'Your other files' },
      ],
      'The run is over',
    );
    if (pick !== 0 && pick !== 1) {
      busy = null;
      return title();
    }
    sendMsg(
      pick === 0
        ? { t: 'advSlot', slot: save.slot || '1', fresh: true, mode: 'nuzlocke', rules: save.nz?.rules }
        : { t: 'advMode', mode: 'casual' },
    );
    await waitSave();
    busy = null;
    enter(save.map, save.x, save.y, save.face);
    partyBox();
    if (pick === 0 && !save.flags.intro) await intro();
  }
  async function learnQueue() {
    // moves waiting after a level up with four moves known
    const pending = save.learn?.[0];
    if (!pending) return;
    const mon = save.party.find((partyMon) => partyMon.id === pending.id);
    if (!mon) return;
    busy = { kind: 'wait' };
    const oldMoves = [...mon.moves],
      forget = await pickForget(mon, pending.move);
    sendMsg({ t: 'advLearn', id: pending.id, move: pending.move, forget });
    await waitSave();
    await sayP(
      forget == null
        ? [`${monName(mon)} did not learn ${moveName(pending.move)}.`]
        : ['1, 2, and... Poof!', `${monName(mon)} forgot ${moveName(oldMoves[forget])}... and learned ${moveName(pending.move)}!`],
    );
    busy = null;
    learnQueue();
  }

  // ---------------------------------------------------------------- what app.js calls
  // shows the adventure: asks the server for the save the first time (advLoad), else tells what a new last battle left
  async function open() {
    show('adventure');
    busy = null;
    try {
      const f = document.activeElement;
      if (f && f !== document.body && !root.contains(f)) f.blur();
    } catch {} // (a control left focused elsewhere kept the keys)
    stripOf(heroKey());
    stripOf('red');
    await Promise.all([rosterP, worldP]);
    if (!world.AREAS) world = await import(`/adventure/world.js?t=${Date.now()}`).catch(() => world); // (it failed to load: try again)
    if (!save) {
      map = null;
      sendMsg({ t: 'advLoad' });
    } else if (save.last && save.last.id !== lastShown) handleLast();
    start();
  }
  // (each last battle is told once: lastShown keeps its id)
  function handleLast() {
    const lastBattle = save.last;
    lastShown = lastBattle.id;
    if (lastBattle.kind === 'tower' && lastBattle.tower) {
      unstick();
      towerAfter(lastBattle);
      return;
    } // (the Windward Tower: its own words, then the next battle)
    if (lastBattle.blackout) enter(save.map, save.x, save.y, 'down');
    else unstick();
    setTimeout(artCheck, 250); // (a battle's pictures can push a phone's GPU over and drop the map's: looked at as soon as the map is back, 2026-12-18)
    if (lastBattle.dexnav) {
      const D = lastBattle.dexnav,
        dn = lastBattle.wild?.dn; // (the DexNav: the chain, and what the caught one brought: web/adventure/dexnav.js bonuses)
      const bits = D.chain > 0 ? [`DexNav chain: ${D.chain}!`] : D.broke > 0 ? ['The DexNav chain was broken.'] : [];
      if (lastBattle.caught && dn?.item)
        bits.push(
          `It was holding ${/^[aeiou]/i.test(world.ITEMS?.[dn.item]?.name || '') ? 'an' : 'a'} ${world.ITEMS?.[dn.item]?.name || dn.item}!`,
        );
      if (lastBattle.caught && dn?.move) bits.push(`It already knows ${moveName(dn.move)}!`);
      if (bits.length) setTimeout(() => toast(bits.join(' '), 4000), 900);
    }
    tellNotes(lastBattle);
  }
  /**
   * A server message for the adventure, passed on by app.js: advBattle (a battle is starting), advCatchResult (the save after a
   * catch), advSlots (the title's save files), adv (the save, or why the adventure is not open). Others are ignored.
   */
  function update(msg) {
    if (msg.t === 'advBattle') {
      busy = null;
      return;
    } // (the battle screen takes over: app.js startGame)
    if (msg.t === 'advCatchResult') {
      if (msg.save) {
        save = msg.save;
        partyBox();
      }
      return;
    }
    if (msg.t === 'advSlots') {
      const waiter = slotWaiter;
      slotWaiter = null;
      waiter?.(msg);
      return;
    }
    if (msg.t !== 'adv') return;
    if (!msg.on) {
      show('builder');
      stop();
      if (msg.locked) lockedScreen(msg.locked);
      else toast('The adventure is not open for this account.');
      return;
    }
    if (msg.needSignIn) {
      toast('Sign in to play the adventure: your journey is saved to your account.');
      show('builder');
      stop();
      return;
    }
    const isFirst = !save;
    save = msg.save;
    if (msg.nz) nzMeta = msg.nz;
    // (an evolution still to be told keeps its old species on the map from the moment the save says so, not only once the notes are
    //  read out: the battle screen and its result card run first, and the evolved one walked beside the trainer. Forum 2026-12-18)
    if (!isFirst && save?.last && save.last.id !== lastShown)
      for (const n of save.last.notes || []) if (n.kind === 'evolve') evoHold[n.id] = n.from;
    if ('cap' in msg && msg.cap !== capName) {
      capName = msg.cap || null;
      capSet = null;
    }
    if (isFirst || !map) {
      enter(save.map, save.x, save.y, save.face);
      if (isFirst && (!/[?&]advdebug=1/.test(location.search) || /[?&]advtitle=1/.test(location.search))) {
        vistaOn();
        setTimeout(title, 60);
      }
    } // (the title's town at once: no glimpse of the bedroom first)
    partyBox();
    menu?.refresh?.();
    dnHud();
    if (msg.note && typeof msg.note === 'string') toast(msg.note);
    lastNote = msg.note && typeof msg.note === 'object' ? msg.note : null; // (what the server said about the last ask: hookrun.js reads it)
    const waiters = saveWaiters;
    saveWaiters = [];
    waiters.forEach((resolve) => resolve());
    if (save.last && save.last.id !== lastShown) {
      if (isFirst || vista) lastShown = save.last.id;
      else if (!root.hidden) handleLast();
    } // (vista: a file picked on the title starts like a fresh page, nothing re-told)
  }
  // a finished battle's result, for the server (advResult)
  function result(battleResult) {
    sendMsg({ t: 'advResult', ...battleResult });
  }
  // the end of the playtest (web/adventure/cap.js): after the cap's leader, a few lines and a card; the game goes on inside the cap
  async function toBeContinued() {
    busy = { kind: 'wait' };
    await sayP([
      'The Tide Badge shines in the sea breeze.',
      'Beyond Saltreach, the roads wind on: to the desert, the volcano, the cities in the clouds...',
      '...but that part of Asterra is still being built.',
    ]);
    const box = document.createElement('div');
    box.id = 'advTbc';
    box.style.cssText =
      'position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:rgba(5,7,14,.62)';
    box.innerHTML = `<div class="hl-panel" style="max-width:560px;margin:16px;padding:28px 30px;color:#fff;text-align:center;font:17px/1.5 Nunito,system-ui,sans-serif">
      <div class="hl-gold" style="font:900 34px Nunito,system-ui,sans-serif">To be continued</div>
      <p style="margin:12px 0 6px">You have reached the end of the members playtest: three badges, and the Tide Badge in your bag.</p>
      <p style="margin:0 0 18px;opacity:.85">Thank you for playing! Your save is kept for the full game. Until then you can keep exploring, training and catching up to Saltreach, and report bugs from the menu${matchMedia('(pointer: coarse)').matches ? '' : ' (F8)'}.</p>
      <button class="primary" style="padding:10px 22px">Keep playing</button></div>`;
    box.querySelector('button').onclick = () => {
      box.remove();
      busy = null;
      learnQueue();
    };
    box.classList.add('hl-ov');
    root.append(box);
  }
  // Report a bug (Sondre 2026-11-30: "click report bug, and a forum thread will be created in discord about the bug with a screenshot
  // of the current screen"): the game screen is taken first (before the box covers it), downscaled to 1280 x 720 JPEG; the player
  // writes a title and what happened, bug or idea; our server posts it (server/advbug.mjs), never the page itself
  async function bugReport() {
    if (document.getElementById('advBug')) return;
    let screenshot = null;
    try {
      const shotCanvas = document.createElement('canvas');
      shotCanvas.width = 1280;
      shotCanvas.height = 720;
      const shotCtx = shotCanvas.getContext('2d');
      shotCtx.imageSmoothingEnabled = true;
      shotCtx.drawImage(canvas, 0, 0, 1280, 720);
      screenshot = shotCanvas.toDataURL('image/jpeg', 0.85);
    } catch {}
    const wasBusy = busy,
      mine = { kind: 'wait' };
    busy = mine;
    const box = document.createElement('div');
    box.id = 'advBug';
    box.className = 'hl-ov';
    box.style.cssText =
      'position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:rgba(5,7,14,.62)';
    box.innerHTML = `<form class="hl-panel" style="width:min(560px,94vw);max-height:calc(100dvh - 16px);box-sizing:border-box;overflow:auto;padding:18px 22px;color:#fff;font:16px/1.4 Nunito,system-ui,sans-serif;display:flex;flex-direction:column;gap:10px">
      <b class="hl-gold" style="font-size:22px;align-self:flex-start">Report a bug</b>
      <img alt="" class="hl-bugshot" style="width:100%;max-height:min(30vh,240px);object-fit:contain;background:#000;border-radius:8px;border:1px solid #333">
      <div class="kind" style="display:flex;gap:8px"><button type="button" data-k="bug" class="primary">Bug</button><button type="button" data-k="idea" class="ghost">Idea</button></div>
      <input name="t" maxlength="90" placeholder="Short title (what went wrong?)" style="font:inherit;padding:8px 10px;border-radius:8px;border:1px solid #444;background:#0c0f17;color:#fff">
       <textarea name="x" maxlength="1500" rows="4" placeholder="What happened? What did you expect?" style="font:inherit;padding:8px 10px;border-radius:8px;border:1px solid #444;background:#0c0f17;color:#fff;resize:vertical"></textarea>
      <small style="opacity:.7">Sends this screenshot, your text and where you are in the game to the Pixelmon Battle Discord (#asterra-adventure-bugs).</small>
      <div class="msg" style="min-height:1.2em"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="ghost">Cancel</button><button type="submit" class="primary">Send report</button></div></form>`;
    const form = box.querySelector('form'),
      statusLine = box.querySelector('.msg'),
      [cancelButton, sendButton] = box.querySelectorAll('form > div:last-child button');
    let kind = 'bug';
    for (const button of box.querySelectorAll('.kind button'))
      button.onclick = () => {
        kind = button.dataset.k;
        for (const other of box.querySelectorAll('.kind button')) other.className = other === button ? 'primary' : 'ghost';
      };
    if (screenshot) box.querySelector('img').src = screenshot;
    else box.querySelector('img').remove();
    const close = () => {
      box.remove();
      if (busy === mine) busy = wasBusy;
    }; // (only if nothing else took over meanwhile: a scene that ended while the report was open cleared its wait, and putting it back froze the player for good)
    cancelButton.onclick = close;
    box.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') close();
    });
    form.onsubmit = async (event) => {
      event.preventDefault();
      sendButton.disabled = true;
      statusLine.textContent = 'Sending...';
      statusLine.style.color = '';
      try {
        // (server/advbug.mjs posts it to the Discord forum; its reply has ok, queued, url and error)
        const response = await fetch('/api/advbug', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            token: me()?.token,
            title: form.t.value,
            text: form.x.value,
            kind,
            img: screenshot,
            ctx: {
              where: map ? `${map.id} (${tileOf(player.x)}, ${tileOf(player.y)})` : '',
              version: document.querySelector('meta[name=version]')?.content || '',
              ua: navigator.userAgent,
              screen: `${innerWidth}x${innerHeight} @${devicePixelRatio || 1}`,
            },
          }),
        });
        const reply = await response.json().catch(() => ({}));
        if (!response.ok || !reply.ok) throw new Error(reply.error || 'The report could not be sent.');
        form.innerHTML = `<b style="font-size:22px;color:#d6f531">Thanks!</b><div>${reply.queued ? 'Discord is busy, so your report is queued and will be posted in a minute or two.' : 'Your report is posted in the Pixelmon Battle Discord.'}</div><div style="display:flex;gap:10px;justify-content:flex-end"></div>`;
        const row = form.lastElementChild;
        if (reply.url && /^https:\/\/discord\.com\//.test(reply.url)) {
          const link = document.createElement('a');
          link.href = reply.url;
          link.target = '_blank';
          link.rel = 'noopener';
          link.className = 'primary';
          link.textContent = 'Open the thread';
          link.style.cssText = 'padding:8px 14px;text-decoration:none';
          row.append(link);
        }
        const backButton = document.createElement('button');
        backButton.type = 'button';
        backButton.className = 'ghost';
        backButton.textContent = 'Back to the game';
        backButton.onclick = close;
        row.append(backButton);
      } catch (error) {
        statusLine.textContent = error.message;
        statusLine.style.color = '#ff8a7a';
        sendButton.disabled = false;
      }
    };
    root.append(box);
    form.t.focus();
  }
  // The playtest's door (Sondre 2026-11-30: YouTube channel members only; the server checks the linked Discord's "YouTube Member"
  // role, server/adventure.mjs gated): what is missing, Join (the channel's membership page), Link Discord, and how members get the role
  // (Sondre 2026-12-02: "change it all to be referencing joining discord to find out how to become a playtester": no YouTube members
  // wording; who gets in is still the server's call, server/adventure.mjs gated)

  function lockedScreen(why) {
    document.getElementById('advLocked')?.remove();
    // (Teffsman 2026-12-06, "discord linked, youtube linked, subs paid, no access": Discord was linked on his other account. The
    //  account's name is said, and a missing role says where the role comes from)
    const accountLabel = me()?.name ? `This account (${me().name})` : 'This account';
    // (by the reason the server gives: msg.locked)
    const REASON_TEXT = {
      nolink: `${accountLabel} isn't linked to Discord yet. If you linked Discord on another Pixelmon Battle account, sign in to that one, or link this one too.`,
      notinserver: "Your linked Discord account isn't in the Pixelmon Battle Discord server yet.",
      notmember: `${accountLabel} is linked to Discord, but that Discord account doesn't have the YouTube Member role yet. Discord gives it once your YouTube account is connected under Discord's Settings > Connections; it can take a few minutes after you join.`,
      error: "We couldn't check just now. Try again in a minute.",
      off: 'Playtester checks are not set up on this server.',
    };
    const box = document.createElement('div');
    box.id = 'advLocked';
    box.style.cssText =
      'position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:rgba(5,7,14,.62)';
    box.innerHTML = `<div class="hl-panel" style="max-width:520px;margin:16px;padding:24px 26px;color:#fff;font:16px/1.45 Nunito,system-ui,sans-serif">
      <div class="hl-gold" style="font:900 24px Nunito,system-ui,sans-serif;margin-bottom:8px;display:inline-block">Asterra Adventure playtest</div>
      <p class="why" style="margin:0 0 10px"></p>
      <p style="margin:0 0 16px;opacity:.8;font-size:14px">Want to become a playtester? Join the Pixelmon Battle Discord to find out how. Already a playtester there? Link your Discord account here and press Play again.</p>
      <div class="lk-row" style="display:flex;flex-wrap:wrap;gap:12px"></div></div>`;
    box.querySelector('.why').textContent = REASON_TEXT[why] || REASON_TEXT.notmember;
    const row = box.querySelector('.lk-row'),
      addButton = (label, isPrimary, onClick) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.style.cssText = `all:unset;box-sizing:border-box;min-height:44px;padding:8px 20px;border-radius:10px;border:3px solid transparent;background:${isPrimary ? '#d6f531' : '#2a3044'};color:${isPrimary ? '#151a06' : '#fff'};font:800 16px Nunito,system-ui,sans-serif;box-shadow:0 3px 0 ${isPrimary ? '#7f930f' : 'rgba(0,0,0,.35)'};cursor:pointer;text-align:center`;
        button.onclick = onClick;
        row.append(button);
      }; // (Asterra's own buttons: this box sits over the site's page, whose buttons are slanted)

    // (both buttons pass isPrimary false: the lime style is not used now)
    if (why === 'nolink' || !me()?.discord?.linked)
      addButton('Link Discord', false, () => {
        box.remove();
        linkDiscord?.();
      });
    addButton('Close', false, () => box.remove());
    document.body.append(box);
  }
  // The title (Sondre 2026-11-30): three save files, shown when the adventure opens. A file in use: Continue, or New Game over it.
  // A new game first commits the file to Adventure or Nuzlocke (it can't switch later), then Prof. Alden's welcome.
  let slotWaiter = null;
  // the save files from the server (advSlots), or null after 5 s with no answer
  const slotsNow = () =>
    new Promise((resolve) => {
      slotWaiter = resolve;
      sendMsg({ t: 'advSlots' });
      setTimeout(() => {
        if (slotWaiter === resolve) {
          slotWaiter = null;
          resolve(null);
        }
      }, 5000);
    });
  // play time as h:mm
  const formatPlayTime = (ms) => {
    const minutes = Math.floor((ms || 0) / 60000);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
  };
  const badgeCountText = (count) => `${count} badge${count === 1 ? '' : 's'}`;
  // (the title screen, 2026-12-06: the logo over the living town, "press start", then the files as cards: web/adventure/title.js.
  //  If that page fails to load, the files are the plain list they were.)
  // The backdrop: the camera drifts over Brackwater (camera()), its people about, the hour's light on it. Nothing of the save is
  // touched: the map, the player and the people here are set aside, and enter() brings the file's own place back.
  let titleScreen = null,
    titleSeen = false;
  function vistaOn() {
    const town = MAPS.brackwater;
    if (vista || !town) return;
    vista = { t0: frame };
    map = town;
    art = map.art ||= paintMap(map);
    ZOOM = 4;
    player = { x: 0, y: 0, face: 'down', dist: 0, moving: false, tile: [0, 0], told: null, surf: false, hide: true };
    people = (map.npcs || []).filter((npc) => !npc.trainer && personHere(npc)).map(makePerson);
    boulders = new Set();
    nameT = 0;
    $('advName').hidden = true;
    sceneMusic = null;
    playTheme();
  }
  const titleView = async () => {
    if (titleScreen) return titleScreen;
    try {
      const { createTitle } = await import('/adventure/title.js');
      titleScreen = createTitle({
        host: $('advText').parentNode,
        before: $('advText'),
        mapName: (id) => fill(MAPS[id]?.name || id || ''),
        blip: () => {
          try {
            uiBlip();
          } catch {}
        },
        hero: heroFace,
        icon: fitIcon,
      });
    } catch {
      titleScreen = null;
    }
    return titleScreen;
  };
  const titleClose = async () => {
    const screen = titleScreen;
    titleScreen = null;
    if (screen) {
      await screen.cover();
      screen.close();
    }
  }; // (to black, and the black lifts off whatever comes next)
  async function title() {
    busy = { kind: 'wait' };
    stage(null);
    vistaOn();
    const screen = await titleView();
    if (!screen) stage('dark');
    if (screen && !titleSeen) {
      choice = { key: (key) => screen.key(key) };
      await screen.press();
      choice = null;
      titleSeen = true;
    }
    const slotList = await slotsNow();
    if (!slotList) {
      await titleClose();
      stage(null);
      if (vista && save) enter(save.map, save.x, save.y, save.face);
      busy = null;
      toast('The save files could not be loaded. Try again.');
      return;
    }
    const options = slotList.slots.map((file) =>
      file.empty
        ? { label: `File ${file.slot}: empty`, sub: 'New Game' }
        : {
            label: `File ${file.slot}: ${file.name || me()?.name || 'Trainer'} · ${file.mode === 'nuzlocke' ? (file.lost ? 'Nuzlocke, lost' : 'Nuzlocke') : 'Adventure'}`,
            sub: `${fill(MAPS[file.map]?.name || file.map || '')} · ${badgeCountText(file.badges)} · ${formatPlayTime(file.playMs)}${file.mode === 'nuzlocke' ? ` · ${file.fallen} fallen` : ''}`,
          },
    );
    const startIndex = Math.max(
      0,
      slotList.slots.findIndex((file) => file.active && !file.empty),
    );
    let fileIndex;
    if (screen) {
      choice = { key: (key) => screen.key(key) };
      fileIndex = await screen.files(
        slotList.slots.map((file) => (file.empty ? file : { ...file, name: file.name || me()?.name || 'Trainer' })),
        startIndex,
      );
      choice = null;
      if (fileIndex == null) {
        titleSeen = false;
        return title();
      }
    } // (B: back to the logo)
    else {
      fileIndex = await choose(options, 'Asterra Adventure', startIndex);
      if (fileIndex == null) return title();
    }
    const chosenFile = slotList.slots[fileIndex];
    if (!chosenFile.empty) {
      screen?.dim(true);
      const action = await choose(
        [
          { label: 'Continue', sub: options[fileIndex].sub },
          { label: 'New Game', sub: 'Erase this file and start again', danger: true },
          { label: 'Back' },
        ],
        `File ${chosenFile.slot}`,
      );
      if (action === 0) {
        sendMsg({ t: 'advSlot', slot: chosenFile.slot });
        await waitSave();
        await titleClose();
        enter(save.map, save.x, save.y, save.face);
        partyBox();
        stage(null);
        busy = null;
        if (save.nz && save.mode === 'nuzlocke' && save.nz.over) return runOver();
        if (!save.flags.intro) await intro();
        return;
      }
      if (action !== 1) return title();
      screen?.bare(true);
      if (!(await yesNo(`Erase File ${chosenFile.slot} and start a new game? It can't be undone.`, true))) return title();
    }
    screen?.bare(true);
    return newGame(chosenFile.slot, slotList.defaults);
  }
  async function newGame(slot, defaults) {
    const kind = await choose(
      [
        { label: 'Adventure', sub: 'The full journey. If your whole team faints, you wake up at the last Pokémon Center.' },
        { label: 'Nuzlocke', sub: 'One catch per area. Fainted Pokémon are gone for good.' },
        { label: 'Back' },
      ],
      `File ${slot}: what kind of game?`,
    );
    if (kind == null || kind === 2) return title();
    const mode = kind === 1 ? 'nuzlocke' : 'adventure';
    if (
      !(await yesNo(
        `Start ${mode === 'nuzlocke' ? 'a Nuzlocke' : 'an Adventure'} in File ${slot}? You can't turn a file into a Nuzlocke later.`,
      ))
    )
      return newGame(slot, defaults);
    const rules = mode === 'nuzlocke' ? await nzRules(defaults) : null;
    if (mode === 'nuzlocke' && !rules) return newGame(slot, defaults);
    sendMsg({ t: 'advSlot', slot, fresh: true, mode, ...(rules ? { rules } : {}) });
    await waitSave();
    await titleClose();
    enter(save.map, save.x, save.y, save.face);
    partyBox();
    await intro();
  }
  // "Nuzlocke rules...": the three clauses as toggles (their defaults the server's NUZLOCKE table), then Start; B goes back
  async function nzRules(defaults) {
    const rules = { dupes: true, shiny: true, cap: true, ...(nzMeta?.defaults || {}), ...(defaults || {}) };
    const CLAUSES = [
      ['dupes', 'Dupes clause', 'A species line you already own does not use up an area.'],
      ['shiny', 'Shiny clause', 'A shiny can always be caught, and does not use up the area.'],
    ]; // (the level cap is not a choice: always on in a Nuzlocke, Sondre 2026-11-30)
    for (let cursor = 0; ;) {
      const pickedIndex = await choose(
        [
          ...CLAUSES.map(([key, label, sub]) => ({ label: `${label}: ${rules[key] ? 'ON' : 'OFF'}`, sub })),
          {
            label: 'Start the run',
            sub: "One catch per area. Fainted Pokémon are gone for good. No Pokémon levels past the next leader's ace.",
          },
        ],
        'Nuzlocke rules',
        cursor,
      );
      if (pickedIndex == null) return null;
      if (pickedIndex === CLAUSES.length) return { ...rules, cap: true };
      rules[CLAUSES[pickedIndex][0]] = !rules[CLAUSES[pickedIndex][0]];
      cursor = pickedIndex;
    }
  }
  // the welcome's stage: a dark backdrop with one trainer standing in it, big ('dark': the backdrop alone; null: gone)
  let stageEl = null,
    stageSeq = 0;
  // a picture's flat backdrop (a trainer's face on its sky-blue square), flooded away from the edges in
  function cutFlat(imageCtx, w, h) {
    try {
      const imageData = imageCtx.getImageData(0, 0, w, h),
        pixels = imageData.data;
      if (pixels[3] < 255) return;
      const backdrop = [pixels[0], pixels[1], pixels[2]],
        isBackdrop = (i) => pixels[i + 3] && pixels[i] === backdrop[0] && pixels[i + 1] === backdrop[1] && pixels[i + 2] === backdrop[2],
        stack = [];
      for (let k = 0; k < w; k++) stack.push(k, k + (h - 1) * w);
      for (let k = 0; k < h; k++) stack.push(k * w, k * w + w - 1);
      while (stack.length) {
        const pixelIndex = stack.pop(),
          i = pixelIndex * 4;
        if (!isBackdrop(i)) continue;
        pixels[i + 3] = 0;
        const x = pixelIndex % w;
        if (x) stack.push(pixelIndex - 1);
        if (x < w - 1) stack.push(pixelIndex + 1);
        if (pixelIndex >= w) stack.push(pixelIndex - w);
        if (pixelIndex < (h - 1) * w) stack.push(pixelIndex + w);
      }
      imageCtx.putImageData(imageData, 0, 0);
    } catch {}
  }
  async function stage(key, noFace) {
    // (noFace: the walking figure alone, larger)
    if (!key) {
      stageEl?.remove();
      stageEl = null;
      return;
    }
    // (2026-12-06, the blind judges: the little walking picture blown up six to ten times on an empty gradient "reads as a placeholder
    //  for a key story moment". Now: the person's face, drawn at 44 pixels, big in a frame; the whole figure standing beside it at a
    //  modest size on a lit floor; flat bands of light behind, no smooth gradient.)
    const scale = innerHeight <= 520 ? 3 : 4;
    if (!stageEl) {
      stageEl = document.createElement('div');
      stageEl.style.cssText =
        'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 38%,#34446c 0 16%,#2a3859 16% 30%,#202c48 30% 46%,#172036 46% 64%,#0f1524 64% 82%,#0a0d17 82%)';
      const holder = document.createElement('div');
      holder.style.cssText = 'position:absolute;left:50%;top:37%;transform:translate(-50%,-50%);display:flex;align-items:flex-end';
      const floor = document.createElement('div');
      floor.style.cssText = `position:absolute;left:50%;bottom:${-3 * scale}px;width:${96 * scale}px;height:${9 * scale}px;transform:translateX(-50%);border-radius:50%;background:rgba(150,180,230,.16);box-shadow:0 0 0 ${scale}px rgba(150,180,230,.07)`;
      const newFace = document.createElement('canvas');
      newFace.className = 'st-face';
      newFace.width = newFace.height = 44;
      newFace.style.cssText = `position:relative;width:${44 * scale}px;height:${44 * scale}px;image-rendering:pixelated;border:${scale}px solid #4a5a8c;outline:${scale}px solid #0c1020;background:linear-gradient(#2c3a66,#182040)`; // (a navy card in the menus' hand, the portrait cut out of its sky-blue square: 'a screenshot thumbnail', the blind judges, round 4)
      const newBody = document.createElement('canvas');
      newBody.className = 'st-body';
      newBody.width = 32;
      newBody.height = 32;
      newBody.style.cssText = `position:relative;width:${32 * (scale - 1)}px;height:${32 * (scale - 1)}px;margin-left:${3 * scale}px;margin-bottom:${-2 * scale}px;image-rendering:pixelated;filter:drop-shadow(0 ${scale}px 0 rgba(0,0,0,.35))`;
      holder.append(floor, newFace, newBody);
      stageEl.append(holder);
      const textBox = $('advText');
      textBox.parentNode.insertBefore(stageEl, textBox);
    }
    const bodyCanvas = stageEl.querySelector('.st-body'),
      bodyCtx = bodyCanvas.getContext('2d'),
      faceCanvas = stageEl.querySelector('.st-face'),
      faceCtx = faceCanvas.getContext('2d');
    bodyCtx.clearRect(0, 0, 32, 32);
    faceCtx.clearRect(0, 0, 44, 44);
    stageEl.firstChild.style.visibility = key === 'dark' ? 'hidden' : '';
    if (key === 'dark') return;
    const seq = ++stageSeq,
      [face] = await Promise.all([noFace ? null : loadImg(`assets/trainers/${key}_face.png`), stripOf(key)]);
    const img = strips[key];
    if (!stageEl || seq !== stageSeq) return;
    faceCanvas.style.display = face ? '' : 'none';
    bodyCanvas.style.width = bodyCanvas.style.height = 32 * (face ? scale - 1 : scale + 2) + 'px';
    bodyCanvas.style.marginLeft = face ? 3 * scale + 'px' : '0'; // (no face on file: the figure alone, larger)
    if (face) {
      faceCtx.imageSmoothingEnabled = false;
      faceCtx.drawImage(face, 0, 0, 44, 44);
      cutFlat(faceCtx, 44, 44);
    }
    if (img) {
      bodyCtx.imageSmoothingEnabled = false;
      bodyCtx.drawImage(img, STRIP.down * 32, 0, 32, 32, 0, 0, 32, 32);
    }
  }
  // a line of text typed in (a name): Enter takes it, Esc gives '' back
  function askText(question, placeholder) {
    return new Promise((resolve) => {
      const box = document.createElement('div');
      box.className = 'hl-choice';
      box.style.cssText =
        'display:flex;flex-direction:column;gap:10px;padding:18px 22px;left:50%;top:62%;right:auto;bottom:auto;transform:translate(-50%,-50%);width:min(440px,92vw);box-sizing:border-box';
      box.innerHTML = `<b style="font-size:22px"></b><div class="hl-inrow"><input maxlength="12"><button type="button" class="hl-btn primary">OK</button><button type="button" class="hl-btn">Back</button></div>`;
      box.querySelector('b').textContent = question;
      const input = box.querySelector('input');
      input.placeholder = placeholder || '';
      $('advChoice').parentNode.append(box);
      input.focus();
      {
        const [okButton, backButton] = box.querySelectorAll('button');
        okButton.onclick = () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        backButton.onclick = () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      }
      input.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        const value =
          event.key === 'Enter'
            ? input.value
                .replace(/[^\p{L}\p{N} '.-]/gu, '')
                .trim()
                .slice(0, 12)
            : '';
        box.remove();
        try {
          uiBlip();
        } catch {}
        resolve(value);
      });
    });
  }
  // Prof. Alden's welcome (Sondre 2026-11-30: "an intro sequence with the professor ... players get to choose their character and
  // name, it will have the option to default to their pixelmon battle character. They will get to name their rival if they want")
  async function intro() {
    busy = { kind: 'wait' };
    const ownLook = me()?.trainer || 'red',
      ownName = me()?.name || 'Trainer';
    await stage('turo', true); // (the Professor as he walks about his lab: the portrait on file is another man, grey and bearded, and the two stood side by side. The blind judges, round 4)
    await sayP(
      [
        'Ah, there you are! Welcome to Asterra.',
        'My name is Alden. Around here, people call me the Professor.',
        'Asterra is a land of reed marshes and windy fields, deserts and volcanoes, and cities up in the clouds.',
        'People and Pokémon live side by side here. Some of them battle together, faster than you can blink!',
        'Battles in Asterra are fought in real time, as in the Pixelmon Battle arenas: your partners move the moment you call.',
        'Eight Gym Leaders guard their badges, and the Pokémon League waits for whoever earns all eight.',
        'But first, tell me a little about yourself.',
      ],
      'Prof. Alden',
    );
    let chosenLook = null;
    for (;;) {
      await stage(chosenLook || ownLook);
      const answer = await choose(
        [
          { label: 'This is me', sub: 'My Pixelmon Battle trainer' },
          { label: 'Someone else', sub: 'Pick another look' },
        ],
        'What do you look like?',
      );
      if (answer !== 1) break;
      const looks = (typeof trainers === 'function' ? trainers() : []) || [];
      if (!looks.length) break;
      const pickedIndex = await choose(
        looks.map((look) => ({ label: look.name, img: look.face })),
        'Pick your look',
        Math.max(
          0,
          looks.findIndex((look) => look.key === (chosenLook || ownLook)),
        ),
      );
      if (pickedIndex == null) continue;
      chosenLook = looks[pickedIndex].key === ownLook ? null : looks[pickedIndex].key;
      await stage(chosenLook || ownLook);
      if (await yesNo('Is this you?')) break;
    }
    let name = null;
    for (;;) {
      const answer = await choose(
        [
          { label: ownName, sub: 'My Pixelmon Battle name' },
          { label: 'Another name', sub: 'Type it in' },
        ],
        'And what is your name?',
      );
      if (answer !== 1) {
        name = null;
        break;
      }
      const typed = await askText('Your name?', ownName);
      if (typed) {
        name = typed;
        break;
      }
    }
    await sayP([`${name || ownName}, is it? A fine name!`], 'Prof. Alden');
    await stage('calem');
    await sayP(
      ['And this is your neighbour. You two have been rivals since you could both walk.', '...Erm, what was their name again?'],
      'Prof. Alden',
    );
    let rival = null;
    for (;;) {
      const answer = await choose([{ label: 'Wren' }, { label: 'Another name', sub: 'Type it in' }], "Your rival's name?");
      if (answer !== 1) {
        rival = null;
        break;
      }
      const typed = await askText("Your rival's name?", 'Wren');
      if (typed) {
        rival = typed === 'Wren' ? null : typed;
        break;
      }
    }
    sendMsg({ t: 'advHero', name, trainer: chosenLook, rival });
    await waitSave();
    await sayP(["That's right! {rival}! I remember now."], 'Prof. Alden');
    await stage(heroKey());
    await sayP(
      [
        '{player}! Your own journey with Pokémon is about to begin.',
        'Come and see me at my lab when you are ready. Your very first partner is waiting!',
      ],
      'Prof. Alden',
    );
    await tut.offer(); // (a new game only: Maren's guided first day, yes or no)
    stage(null);
    save.flags.intro = true;
    persist();
    busy = null;
    say(['...', 'You wake up in your room in Brackwater. Mom is downstairs.']);
  }
  // the story tutorial (web/adventure/tutorial.js): what it reads of the overworld, and what it may do
  const tut = createTutorial({
    practice: () => startPractice(),
    get save() {
      return save;
    },
    get map() {
      return map;
    },
    get P() {
      return player;
    },
    T,
    sayP,
    stage,
    choose,
    persist,
    wait,
    emote,
    walkPerson,
    stripOf,
    tileOf,
    toast,
    addPerson: (n) => people.push(n),
    removePerson: (n) => {
      people = people.filter((q) => q !== n);
    },
    blocked: (x, y) => blockedTile(x, y),
    isFree: () => !busy && !text && !choice && !root.hidden && !menu?.isOpen?.() && !vista,
    setBusy: (b) => {
      busy = b;
    },
    menuOpen: () => !!menu?.isOpen?.(),
    titling: () => !!vista,
    host: () => $('advText').parentNode,
  });
  $('adv25Btn').onclick = (event) => {
    set25(!mode25.on);
    event.currentTarget.blur();
  };
  set25(mode25.on);
  addEventListener('hl25', (event) => set25(!!event.detail)); // (Options → View)
  // (?advdebug=1: window.__adv, a handle for the browser tests and the probes)
  if (/[?&]advdebug=1/.test(location.search))
    window.__adv = {
      get P() {
        return player;
      },
      get lastSeat() {
        return lastSeat;
      },
      rideAs: (f) => {
        rideForce = f;
      },
      flyTo: (id) => flyTo(MAPS[id]),
      get W() {
        return world;
      },
      MAPS,
      takeOff: () => takeOff(),
      land: () => land(),
      get soar() {
        return soar;
      },
      freeFly: () => freeFly(),
      landable: () => {
        const f = landable();
        return (x, y) => f(x, y);
      },
      bike: (on) => {
        riding = !!on;
        bikeOff = !on;
      },
      get flying() {
        return !!flyLift;
      },
      mountReady: (k) => !!mountSheet(k),
      seatSet: (j) => {
        SEATS = { ...(j || {}) };
      },
      loadLook: async (l) => {
        await stripOf(l);
        return !!strips[l]?.width;
      },
      // (tools/ridereview.mjs: one rider on one mount drawn by drawRide into the given context, its feet line at (x, y))
      rideDraw: ({ g, kind, key, face, look, step = 0, x = 144, y = 260, only = null }) => {
        const A = kind === 'air' ? airSheet(key) : mountSheet(key),
          img = strips[look];
        if (!A || !rideArt || !img?.width) return null;
        const keep = { face: player.face, dist: player.dist, moving: player.moving };
        Object.assign(player, { face, dist: 0, moving: true });
        rideStep = step;
        rideOnly = only;
        try {
          if (kind === 'surf') drawRide(g, A, img, x, y, true);
          else drawRide(g, A, img, x, y, false, false, true);
        } finally {
          rideOnly = null;
          Object.assign(player, keep);
          rideStep = null;
        }
        return { ...lastSeat, frames: A.durations.length };
      },
      get seats() {
        return SEATS;
      },
      rideSize: (k) => {
        const A = mountSheet(k);
        if (!A) return null;
        const R = rideOf(A, true);
        return Math.max(...R.boxes.map((b) => b.h)) * R.s;
      },
      // (tools/rideanchors.mjs: the backs marked. anchorSeed: a first guess from the old pixel seat, for the judges to check)
      anchorSet: (j) => {
        ANCH = { ...(j || {}) };
      },
      get anchors() {
        return ANCH;
      },
      anchorSeed: async ({ kind, key }) => {
        await stripOf('red');
        const getA = () => (kind === 'air' ? flySheet(key) : mountSheet(key));
        for (let i = 0; i < 80 && !getA(); i++) await new Promise((r) => setTimeout(r, 50));
        const A = getA(),
          img = strips.red;
        if (!A || !rideArt || !img?.width) return { err: 'no sheet' };
        if (kind === 'air' && !String(A.key).endsWith('~fly') && !AIRWALK.has(key)) return { err: 'no flying pose' };
        const keep = { face: player.face, dist: player.dist, moving: player.moving },
          g = document.createElement('canvas').getContext('2d'),
          out = { key: anchorKey(A), anim: A.anim || 'Walk', w: A.w, h: A.h, frames: A.durations.length, faces: {}, rows: {} };
        noAnchor = true;
        rideOnly = 'mount';
        try {
          for (const face of ['down', 'right', 'up', 'left']) {
            Object.assign(player, { face, dist: 0, moving: true });
            for (let fi = 0; fi < A.durations.length; fi++) {
              rideStep = fi;
              drawRide(g, A, img, 144, 260, kind === 'surf', false, kind !== 'surf');
              const S = lastSeat,
                G = lastGeo;
              out.faces[face] = G.row;
              const r2 = (v) => Math.round(v * 2) / 2,
                ax = r2((S.rx - G.left) / G.s),
                ay = r2((S.ry - 30 + HIP_V - SINK_IN - G.top) / G.s),
                T = mountTops(A, G.row, fi);
              let x0 = Math.round(ax),
                x1 = x0;
              const ok = (x) => x >= 0 && x < A.w && T[x] >= 0 && Math.abs(T[x] - ay) <= 2.5;
              if (ok(x0)) {
                while (ok(x0 - 1)) x0--;
                while (ok(x1 + 1)) x1++;
              }
              (out.rows[G.row] ||= [])[fi] = [ax, ay, x0, x1];
            }
          }
        } finally {
          noAnchor = false;
          rideOnly = null;
          rideStep = null;
          Object.assign(player, keep);
        }
        return out;
      },
      // (facing down, a first guess for the judges: the seat behind the head, low enough that only the top of the hat shows over it,
      //  and the head box the whole frame: everything of the mount in front of the rider)
      anchorSeedDown: async ({ kind, key }) => {
        await stripOf('red');
        const getA = () => (kind === 'air' ? flySheet(key) : mountSheet(key));
        for (let i = 0; i < 80 && !getA(); i++) await new Promise((r) => setTimeout(r, 50));
        const A = getA(),
          E = A && ANCH[anchorKey(A)];
        if (!E) return { err: 'not marked' };
        const row = E.faces.down,
          s0 = rideOf(A, kind !== 'surf').s,
          rt = riderTop(strips.red);
        return {
          key: anchorKey(A),
          row,
          frames: E.rows[row].map((a, fi) => {
            const T = mountTops(A, row, fi),
              x = Math.round(a[0]);
            let t = 1e9;
            for (let u = x - 3; u <= x + 3; u++) if (T[u] >= 0) t = Math.min(t, T[u]);
            if (t > 1e8) t = a[1];
            const ay = Math.round((t + (HIP_V - rt - 4) / s0) * 2) / 2;
            return [a[0], ay, a[2], a[3], 0, 0, A.w - 1];
          }),
        };
      },
      // (before / after, for the worst-20 sheet: the old pixel-searched seat against the marked back, per facing and frame, red)
      anchorDiff: async ({ kind, key }) => {
        await stripOf('red');
        const getA = () => (kind === 'air' ? flySheet(key) : mountSheet(key));
        for (let i = 0; i < 80 && !getA(); i++) await new Promise((r) => setTimeout(r, 50));
        const A = getA(),
          img = strips.red;
        if (!A || !rideArt || !ANCH[anchorKey(A)]) return { err: 'not marked' };
        const keep = { face: player.face, dist: player.dist, moving: player.moving },
          g = document.createElement('canvas').getContext('2d'),
          out = [];
        try {
          for (const face of ['down', 'right', 'up', 'left']) {
            Object.assign(player, { face, dist: 0, moving: true });
            for (let fi = 0; fi < A.durations.length; fi++) {
              rideStep = fi;
              rideOnly = 'mount';
              noAnchor = true;
              drawRide(g, A, img, 144, 260, kind === 'surf', false, kind !== 'surf');
              const o = { ...lastSeat };
              noAnchor = false;
              drawRide(g, A, img, 144, 260, kind === 'surf', false, kind !== 'surf');
              const n = lastSeat;
              out.push({ face, fi, d: Math.abs(o.rx - n.rx) + Math.abs(o.ry - n.ry) });
            }
          }
        } finally {
          noAnchor = false;
          rideOnly = null;
          rideStep = null;
          Object.assign(player, keep);
        }
        return { key: anchorKey(A), cells: out };
      },
      anchorPair: async ({ kind, key, face, fi, look = 'red', k = 3 }) => {
        await stripOf(look);
        const getA = () => (kind === 'air' ? flySheet(key) : mountSheet(key));
        for (let i = 0; i < 80 && !getA(); i++) await new Promise((r) => setTimeout(r, 50));
        const A = getA(),
          img = strips[look];
        if (!A || !rideArt) return null;
        const s0 = rideOf(A, kind !== 'surf').s,
          gw = Math.ceil(A.w * s0) + 24,
          gh = Math.ceil(A.h * s0) + 40,
          keep = { face: player.face, dist: player.dist, moving: player.moving };
        const out = Object.assign(document.createElement('canvas'), { width: gw * k * 2 + 6, height: gh * k }),
          og = out.getContext('2d');
        og.imageSmoothingEnabled = false;
        og.fillStyle = '#1a1d2a';
        og.fillRect(0, 0, out.width, out.height);
        const tmp = Object.assign(document.createElement('canvas'), { width: gw, height: gh }),
          tg = tmp.getContext('2d');
        try {
          Object.assign(player, { face, dist: 0, moving: true });
          rideStep = fi;
          [true, false].forEach((old, i) => {
            noAnchor = old;
            tg.clearRect(0, 0, gw, gh);
            tg.imageSmoothingEnabled = false;
            drawRide(tg, A, img, gw / 2, gh - 14, kind === 'surf', false, kind !== 'surf');
            og.fillStyle = kind === 'surf' ? '#5a8fd0' : '#c4c9d4';
            og.fillRect(i * (gw * k + 6), 0, gw * k, gh * k);
            og.drawImage(tmp, i * (gw * k + 6), 0, gw * k, gh * k);
          });
        } finally {
          noAnchor = false;
          rideStep = null;
          Object.assign(player, keep);
        }
        return out.toDataURL();
      },
      // (one sheet: rows = facings, columns = frames; marks: the mount with its back marked; seated: the rider on it; looks: one frame, many riders)
      anchorSheet: async ({ kind, key, mode = 'marks', look = 'red', looks = [], title = '' }) => {
        const L = mode === 'looks' ? looks : [look];
        await Promise.all(L.map((l) => stripOf(l)));
        const getA = () => (kind === 'air' ? flySheet(key) : mountSheet(key));
        for (let i = 0; i < 80 && !getA(); i++) await new Promise((r) => setTimeout(r, 50));
        const A = getA();
        if (!A || !rideArt) return { err: 'no sheet' };
        if (kind === 'air' && !String(A.key).endsWith('~fly') && !AIRWALK.has(key)) return { err: 'no flying pose' };
        const s0 = rideOf(A, kind !== 'surf').s,
          n = mode === 'looks' ? L.length : A.durations.length;
        const gw = Math.ceil(A.w * s0) + 24,
          gh = Math.ceil(A.h * s0) + 40,
          k = Math.max(2, Math.min(5, Math.floor(Math.min(190, 2200 / n) / gw))),
          cw = gw * k,
          chh = gh * k + 16,
          HD = 70;
        const sheet = Object.assign(document.createElement('canvas'), { width: cw * n + HD, height: chh * 4 + 30 }),
          sg = sheet.getContext('2d');
        sg.imageSmoothingEnabled = false;
        sg.fillStyle = '#1a1d2a';
        sg.fillRect(0, 0, sheet.width, sheet.height);
        sg.fillStyle = '#e8ecf4';
        sg.font = 'bold 14px sans-serif';
        sg.fillText(
          `${kind}: ${key}  ${A.anim || 'Walk'}  ${mode}  ${k * s0}x  red dot = seat, cyan = back span${title ? '  ' + title : ''}`,
          6,
          19,
        );
        const keep = { face: player.face, dist: player.dist, moving: player.moving },
          tmp = Object.assign(document.createElement('canvas'), { width: gw, height: gh }),
          tg = tmp.getContext('2d'),
          miss = [];
        try {
          ['down', 'right', 'up', 'left'].forEach((face, fr) => {
            Object.assign(player, { face, dist: 0, moving: true });
            const Y = 30 + fr * chh;
            sg.fillStyle = '#9aa4bc';
            sg.font = 'bold 13px sans-serif';
            sg.fillText(face, 6, Y + chh / 2);
            for (let c = 0; c < n; c++) {
              const fi = mode === 'looks' ? 0 : c,
                lk = L[mode === 'looks' ? c : 0],
                img = strips[lk];
              rideStep = fi;
              rideOnly = mode === 'marks' ? 'mount' : null;
              tg.setTransform(1, 0, 0, 1, 0, 0);
              tg.clearRect(0, 0, gw, gh);
              tg.imageSmoothingEnabled = false;
              drawRide(tg, A, img, gw / 2, gh - 14, kind === 'surf', false, kind !== 'surf');
              const G = lastGeo,
                S = lastSeat;
              const X = HD + c * cw;
              sg.fillStyle = kind === 'surf' ? '#5a8fd0' : '#c4c9d4';
              sg.fillRect(X + 1, Y + 16, cw - 2, chh - 18);
              if (mode === 'marks') {
                sg.save();
                sg.beginPath();
                sg.rect(X + 1, Y + 16, cw - 2, chh - 18);
                sg.clip();
                sg.font = '9px sans-serif'; // (the sheet's own pixels: a line every 4, numbered every 8, for the judges' points)
                for (let q = 0; q <= Math.max(A.w, A.h); q += 4) {
                  const gx = X + (G.left + q * G.s) * k,
                    gy = Y + 16 + (G.top + q * G.s) * k,
                    big = q % 8 === 0;
                  sg.fillStyle = big ? 'rgba(40,50,80,0.28)' : 'rgba(40,50,80,0.12)';
                  if (q <= A.w) {
                    sg.fillRect(gx, Y + 16, 1, chh - 18);
                    if (big) {
                      sg.fillStyle = '#3a4660';
                      sg.fillText(q, gx + 1, Y + 26);
                    }
                  }
                  sg.fillStyle = big ? 'rgba(40,50,80,0.28)' : 'rgba(40,50,80,0.12)';
                  if (q <= A.h) {
                    sg.fillRect(X + 1, gy, cw - 2, 1);
                    if (big) {
                      sg.fillStyle = '#3a4660';
                      sg.fillText(q, X + 3, gy - 1);
                    }
                  }
                }
                sg.restore();
              }
              sg.drawImage(tmp, X, Y + 16, cw, gh * k);
              const an = ANCH[anchorKey(A)]?.rows?.[G.row]?.[fi];
              sg.fillStyle = '#e8ecf4';
              sg.font = 'bold 12px sans-serif';
              sg.fillText(`${face[0].toUpperCase()}${c}${mode === 'looks' ? ' ' + lk : ''}`, X + 4, Y + 12);
              if (!an) {
                miss.push(face[0].toUpperCase() + c);
                sg.fillStyle = '#ff5050';
                sg.fillText('no mark', X + 4, Y + 30);
                continue;
              }
              if (mode === 'marks') {
                const px = X + (G.left + an[0] * G.s) * k,
                  py = Y + 16 + (G.top + an[1] * G.s) * k;
                sg.strokeStyle = '#00e5ff';
                sg.lineWidth = 2;
                sg.beginPath();
                sg.moveTo(X + (G.left + an[2] * G.s) * k, py);
                sg.lineTo(X + (G.left + (an[3] + 1) * G.s) * k, py);
                sg.stroke();
                if (face === 'down' && mode === 'marks') {
                  const H = an.length >= 7 ? an.slice(4, 7) : [0, 0, A.w - 1];
                  sg.strokeStyle = '#ff40ff';
                  sg.lineWidth = 2;
                  sg.setLineDash([6, 3]);
                  sg.strokeRect(
                    X + (G.left + H[1] * G.s) * k,
                    Y + 16 + (G.top + H[0] * G.s) * k,
                    (H[2] - H[1] + 1) * G.s * k,
                    (A.h - H[0]) * G.s * k,
                  );
                  sg.setLineDash([]);
                }
                sg.fillStyle = '#ff2030';
                sg.strokeStyle = '#fff';
                sg.lineWidth = 1.5;
                sg.beginPath();
                sg.arc(px, py, mode === 'marks' ? 4 : 2.5, 0, Math.PI * 2);
                sg.fill();
                sg.stroke();
              }
            }
          });
        } finally {
          rideOnly = null;
          rideStep = null;
          Object.assign(player, keep);
        }
        return { url: sheet.toDataURL(), miss, key: anchorKey(A), frames: A.durations.length };
      },
      // (tools/ridesheet.mjs: one rider on one mount, drawn as the map draws it, at 1:1 on a 112 x 104 canvas; kind land | surf | fly)
      hipGroups: async (looks) => {
        await Promise.all(looks.map((l) => stripOf(l)));
        const ok = looks.filter((l) => strips[l]?.width === 384 && strips[l]?.height === 32),
          out = {};
        for (const face of ['down', 'right', 'up', 'left']) {
          const g = new Map();
          for (const l of ok) {
            const sig = JSON.stringify(riderHips(strips[l], face));
            if (!g.has(sig)) g.set(sig, []);
            g.get(sig).push(l);
          }
          out[face] = [...g.values()].map((v) => [v[0], v]);
        }
        return out;
      },
      rideCheck: async ({ kind, key, face, look, step = 0 }) => {
        await stripOf(look);
        const getA = () => (kind === 'air' ? flySheet(key) && airSheet(key) : mountSheet(key));
        for (let i = 0; i < 80 && !getA(); i++) await new Promise((r) => setTimeout(r, 50));
        const A = getA(),
          img = strips[look];
        if (!A || !rideArt || !img?.width) return { err: 'no sheet' };
        if (NOBACK.has(key)) return { err: 'no back' };
        if (kind !== 'air' && !rideSheet(key)) return { err: 'too big' };
        if (kind === 'air' && !String(A.key).endsWith('~fly')) return { err: 'no flying pose', anim: null };
        const keep = { face: player.face, dist: player.dist, moving: player.moving };
        Object.assign(player, { face, dist: 0, moving: true });
        rideStep = step;
        const W = 288,
          H = 288,
          put = (only) => {
            const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }),
              g = cv.getContext('2d', { willReadFrequently: true });
            g.imageSmoothingEnabled = false;
            rideOnly = only;
            if (kind === 'surf') drawRide(g, A, img, 144, 260, true);
            else if (kind === 'fly' || kind === 'air') drawRide(g, A, img, 144, 256, false, false, true);
            else drawRide(g, A, img, 144, 264, false, false, true); // (room for the biggest, Wailord)
            rideOnly = null;
            const d = g.getImageData(0, 0, W, H).data,
              a = new Uint8Array(W * H);
            for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 100 ? 1 : 0;
            return a;
          };
        const M = put('mount'),
          Rr = put('rider'),
          S = lastSeat,
          frames = A.durations.length;
        Object.assign(player, keep);
        rideStep = null;
        const gaps = [],
          hips = riderHips(img, face);
        let overlap = 0;
        for (let i = 0; i < M.length; i++) if (M[i] && Rr[i]) overlap++;
        for (const { u } of hips) {
          const cx = Math.round(S.rx) - 16 + u;
          if (cx < 0 || cx >= W) continue;
          let yl = -1,
            mt = -1;
          for (let yy = H - 1; yy >= 0; yy--)
            if (Rr[yy * W + cx]) {
              yl = yy;
              break;
            }
          if (yl < 0) continue;
          for (let yy = 0; yy < H; yy++)
            if (M[yy * W + cx]) {
              mt = yy;
              break;
            }
          if (mt < 0 || mt > yl + 1) gaps.push({ col: u, gap: mt < 0 ? 'no mount below' : mt - yl - 1 });
        }
        const col = {};
        for (const { u, low } of hips) {
          const cx = Math.round(S.rx) - 16 + u;
          let mt = -1;
          for (let yy = 0; yy < H; yy++)
            if (M[yy * W + cx]) {
              mt = yy;
              break;
            }
          col[u] = [low, mt, S.ry - 30 + low];
        }
        let ma = 0,
          ra = 0;
        for (let i = 0; i < M.length; i++) {
          ma += M[i];
          ra += Rr[i];
        } // (the mount's size against the rider's: too small to carry anyone?)
        return { frames, overlap, gaps, seat: { rx: S.rx, ry: S.ry }, col, anim: A.anim || 'Walk', area: { mount: ma, rider: ra } };
      },
      rideShot: async ({ kind, key, face, dist = 0, moving = false, look, step = null }) => {
        await stripOf(look);
        const getA = () => (kind === 'air' ? flySheet(key) && airSheet(key) : mountSheet(key));
        for (let i = 0; i < 80 && !getA(); i++) await new Promise((r) => setTimeout(r, 50));
        const A = getA(),
          img = strips[look];
        if (!A || !rideArt || !img?.width) return null;
        const keep = { face: player.face, dist: player.dist, moving: player.moving };
        Object.assign(player, { face, dist, moving });
        rideStep = step;
        const cv = Object.assign(document.createElement('canvas'), { width: 112, height: 120 }),
          g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.fillStyle = kind === 'surf' ? '#3a78c8' : kind === 'fly' ? '#bcd8f4' : kind === 'air' ? '#8cc070' : '#8cc070';
        g.fillRect(0, 0, 112, 120);
        if (kind === 'surf') {
          g.fillStyle = 'rgba(255,255,255,0.5)';
          g.beginPath();
          g.ellipse(56, 105, 26, 4, 0, 0, Math.PI * 2);
          g.fill();
          drawRide(g, A, img, 56, 104, true);
        } else if (kind === 'fly') {
          g.fillStyle = 'rgba(40,70,120,0.25)';
          g.beginPath();
          g.ellipse(60, 114, 22, 4, 0, 0, Math.PI * 2);
          g.fill();
          drawRide(g, A, img, 56, 100, false, false, true);
        } else if (kind === 'air') {
          g.fillStyle = 'rgba(20,30,40,0.2)';
          g.beginPath();
          g.ellipse(56, 114, 16, 3, 0, 0, Math.PI * 2);
          g.fill();
          drawRide(g, A, img, 56, 92, false, false, true);
        } else {
          g.fillStyle = 'rgba(24,60,32,0.26)';
          g.beginPath();
          g.ellipse(56, 108, 26, 3.5, 0, 0, Math.PI * 2);
          g.fill();
          drawRide(g, A, img, 56, 108, false, !moving, true);
        }
        Object.assign(player, keep);
        rideStep = null;
        return cv.toDataURL();
      },
      cam: () => ({ ...camera(), zoom: ZOOM, T }),
      artItems: () => art.items.map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.oh || o.h })),
      get dn() {
        return dnHide;
      },
      dnStart: (k, kind) => dnStart(k, kind),
      dnAreaMap: (k) => dnAreaMap(k),
      lab: () => labScene(),
      get follow() {
        return follow;
      },
      get menu() {
        return menu;
      },
      ensureMenu: () => ensureMenu(),
      xpLines: (n) => gained(n),
      encounter: (a, k) => encounter(a, k),
      set25,
      ready25: () => !!mode25.view && mode25.map === map,
      build25: () => mode25.view?.buildMs,
      shot25: () => $('advCanvas25').toDataURL('image/jpeg', 0.9),
      shot2d: () => canvas.toDataURL('image/jpeg', 0.9),
      openMenu: async (page) => {
        await ensureMenu();
        menu.open(page);
      },
      regionMap,
      get game() {
        return game;
      },
      get catRun() {
        return catRun;
      },
      get gameCard() {
        return gameCard;
      },
      get stick() {
        return stick;
      },
      get menuOpen() {
        return !!menu?.isOpen?.();
      },
      get fans() {
        return fanOn;
      },
      get vines() {
        return vineOn;
      },
      get pools() {
        return poolHigh;
      },
      get sink() {
        return { stones: (map.stones || []).map((_, i) => stoneOpen(i)), switches: switchesDown(), bridge: bridgeUp() };
      },
      blocked: (x, y) => blockedTile(x, y),
      sight: () => sight(),
      unstick: () => unstick(),
      feetBlocked: () => feetBlocked(),
      field: (id) => useField(id),
      get riding() {
        return riding;
      },
      badge: (badge) => badgeScene(badge),
      idle: () => {
        busy = null;
        text = null;
        $('advText').hidden = true;
      },
      get save() {
        return save;
      },
      get frame() {
        return frame;
      },
      get busy() {
        return busy;
      },
      held,
      get text() {
        return text;
      },
      get choice() {
        return choice;
      },
      get people() {
        return people;
      },
      get map() {
        return map;
      },
      tile: () => [tileOf(player.x), tileOf(player.y), player.face],
      place: (tx, ty, face) => {
        player.x = tx * T + T / 2;
        player.y = ty * T + T - 3;
        player.face = face || player.face;
        player.tile = [tx, ty];
        followStep(true);
      },
      go: (id, tx, ty) => enter(id, tx, ty, 'down'),
      scene: (name) => (name === 'climax' ? climax() : runScene(name)),
      send: (msg) => sendMsg(msg),
      title: () => title(),
      tbc: () => toBeContinued(),
      get cap() {
        return capName;
      },
      step: (count) => {
        for (let i = 0; i < count; i++) frameStep();
      },
      press: (key) => {
        if (menu?.isOpen?.()) {
          menu.key({ code: key === 'a' ? 'KeyZ' : 'KeyX', key: '' });
          return;
        }
        if (choice) choice.key(key);
        else if (key === 'a') pressA = true;
        else pressB = true;
      },
    }; // (tests: an open menu box, a level-up card, takes the press too)
  // the tutorial's practice match with Maren (web/adventure/tutorial.js): run by the page alone (app.js startAdvPractice), nothing sent
  let practiceWaiter = null;
  function startPractice() {
    return new Promise((res) => {
      const party = (save?.party || []).filter((p) => p && !p.egg),
        lv = Math.max(2, Math.min(...party.map((p) => p.level || 5)) - 1);
      const keys = ['skitty', 'pidgey'].filter(inRoster);
      if (!party.length || !keys.length || !practice) {
        res(null);
        return;
      }
      const foe = {
        name: 'Maren',
        trainer: 'npc_school_kid_f',
        mons: keys,
        moves: keys.map((k) => movesAt(roster[k].pool || [], lv)),
        gimmick: null,
        bot: true,
        level: 1,
        monBoons: keys.map(() => [`lv:${lv}`]),
      };
      practiceWaiter = res;
      busy = null;
      if (
        !practice({
          foe,
          trainer: { id: 'tut_maren', name: 'Maren', cls: 'Lab Aide', practice: true },
          arena: 'route103',
          party,
          hero: save.hero,
        })
      ) {
        practiceWaiter = null;
        res(null);
      }
    });
  }
  function practiceDone(r) {
    const f = practiceWaiter;
    practiceWaiter = null;
    f?.(r);
  }
  return { open, update, result, practiceDone, save: () => save, items: () => world.ITEMS || {} };
}

/** The adventure's CSS, added to the page once (style#advStyle). */
function addStyle() {
  if (document.getElementById('advStyle')) return;
  const style = document.createElement('style');
  style.id = 'advStyle';
  style.textContent = `
  #adventure { position: fixed; inset: 0; background: #000; z-index: 1000; }
  /* (the page under the adventure never scrolls: on an iPhone a drag on the map scrolled it, and the game slid up off the screen,
     Discord 2026-12-15 "Mobile issues") */
  html:has(body[data-screen="adventure"]), body[data-screen="adventure"] { overflow: hidden; overscroll-behavior: none; }
  #adventure { overscroll-behavior: none; }
  #advCanvas, .hl-c25 { touch-action: none; }
  #adventure.entering, #adventure.entering > * { animation: none !important; }
  .hl-wrap { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
  .hl-c25 { position: absolute; width: min(100vw, calc(100vh * var(--hl-ar, 1.7778))); height: min(100vh, calc(100vw / var(--hl-ar, 1.7778))); image-rendering: pixelated; display: block; }
  .hl-c25[hidden] { display: none; }
  #advCanvas { position: relative; }
  .hl-25btn { position: absolute; left: 12px; bottom: 12px; height: 34px; padding: 0 10px; border-radius: 9px; border: 0; background: rgba(11,13,22,.78); color: #fff; font: 800 13px sans-serif; cursor: pointer; z-index: 3; }
  .hl-25btn[aria-pressed="true"] { background: #3a6ae8; }
  #advCanvas { width: min(100vw, calc(100vh * var(--hl-ar, 1.7778))); height: min(100vh, calc(100vw / var(--hl-ar, 1.7778))); image-rendering: pixelated; display: block; }
  .hl-name { position: absolute; top: 18px; left: 18px; padding: 8px 18px; background: rgba(11,13,22,.82); color: #fff; font: 800 20px Nunito, sans-serif; border-radius: 10px; border-left: 4px solid #e8341c; }
  .hl-goal { position: absolute; top: 64px; left: 18px; max-width: min(460px, 60vw); padding: 6px 12px; background: rgba(11,13,22,.72); color: #d6f531; font: 700 14px Nunito, sans-serif; border-radius: 8px; pointer-events: none; }
  .hl-goal::before { content: '➤ '; }
  .hl-dn { position: absolute; top: 100px; left: 18px; max-width: min(420px, 60vw); padding: 5px 12px; background: rgba(11,13,22,.78); color: #ffd24a; font: 800 14px Nunito, sans-serif; border-radius: 8px; pointer-events: none; border: 2px solid #5a4a14; }
  .hl-dn.hunt { color: #fff; border-color: #d6f531; } .hl-dn b { color: #ffe27a; } .hl-dn[hidden] { display: none; }
  /* the site's look slants and italicises every button; the adventure has its own, one style everywhere */
  /* (two ids on purpose: the look's pill rule carries an id and twenty classes, and has to lose here) */
  #adventure#adventure button { clip-path: none; border-radius: 10px; padding: 6px 14px; font-style: normal; text-transform: none; letter-spacing: 0; font-family: Nunito, system-ui, sans-serif; }
  #adventure#adventure :is(.hl-btn, .hl-ov button) { min-height: 44px; padding: 8px 20px; border: 3px solid transparent; border-radius: 10px; background: #2a3044; color: #fff; font: 800 16px Nunito, system-ui, sans-serif; box-shadow: 0 3px 0 rgba(0,0,0,.35); cursor: pointer; }
  #adventure#adventure :is(.hl-btn, .hl-ov button).primary { background: #d6f531; color: #151a06; box-shadow: 0 3px 0 #7f930f; }   /* (the go-ahead is lime; red is for what destroys) */
  #adventure#adventure :is(.hl-btn, .hl-ov button).danger { background: #a8211a; }
  #adventure#adventure :is(.hl-btn, .hl-ov button):focus-visible { outline: none; border-color: #d6f531; }
  #adventure#adventure :is(.hl-btn, .hl-ov button).primary:focus-visible { border-color: #fff; }
  .hl-inrow { display: flex; gap: 8px; align-items: stretch; } .hl-inrow input { flex: 1; min-width: 0; font: 800 22px Nunito, system-ui, sans-serif; padding: 6px 12px; border-radius: 10px; border: 3px solid #3a4160; background: #0c0f17; color: #fff; outline: none; }
  .hl-inrow input:focus { border-color: #d6f531; } .hl-hint { color: #aab; font-size: 14px; font-weight: 700; }
  @media (max-height: 520px) { .hl-ov .hl-bugshot { display: none; } }
  .hl-tr { position: absolute; top: 18px; right: 158px; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; max-width: 60vw; pointer-events: none; }
  .hl-party { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
  .hl-nz { display: flex; gap: 8px; align-items: center; font: 800 13px Nunito, system-ui, sans-serif; color: #fff; } .hl-nz[hidden] { display: none; }
  .hl-nzt { background: #a8211a; padding: 4px 12px; border-radius: 9px; } .hl-nzt.lost { background: #555; } .hl-nzc { background: rgba(11,13,22,.82); padding: 4px 10px; border-radius: 9px; }
  #adventure.hl-inmenu :is(.hl-tr, .hl-name, .hl-goal, .hl-dn, .hl-menubtn, .hl-flybtn, .hl-exit, .hl-pad), #adventure.hl-race .hl-tr { visibility: hidden; }
  /* (one rule for every box that takes the screen: the world dims to the same level and the HUD steps away. The blind judges, round 4: 'some dim the map, some don't; some hide the HUD, some keep it') */
  body:has(#advLocked, #advBug, #advTbc, .hl-dimmer) #adventure :is(.hl-tr, .hl-name, .hl-goal, .hl-menubtn, .hl-flybtn, .hl-exit, .hl-pad) { visibility: hidden; }
  .hl-dimmer { position: absolute; inset: 0; z-index: 3; background: rgba(5,7,14,.62); }
  .hl-mon { display: grid; grid-template-columns: 32px auto; grid-template-rows: auto auto 4px; column-gap: 8px; align-items: center; padding: 6px 10px; background: rgba(11,13,22,.94); color: #fff; border-radius: 10px; font: 700 13px Nunito, sans-serif; }
  .hl-mon.fnt { color: #8d92aa; } .hl-mon.fnt canvas { filter: grayscale(1) brightness(.9) opacity(.8); } .hl-mon.fnt i { background: #a8211a; }   /* (a fainted one is grey and solid: half see-through, the sea's wave marks ran through its name) */
  .hl-mon canvas { grid-row: 1 / 4; width: 32px; height: 32px; image-rendering: pixelated; }
  .hl-mon span { color: #aab; font-size: 12px; }
  .hl-mon i { height: 4px; background: #333a50; border-radius: 2px; position: relative; overflow: hidden; }
  .hl-mon i::after { content: ''; position: absolute; inset: 0; width: calc(var(--k) * 100%); background: var(--c, #3fd06a); }
  #adventure#adventure .hl-exit, #adventure#adventure .hl-menubtn, #adventure#adventure .hl-flybtn { position: absolute; top: 18px; right: 18px; width: 40px; height: 40px; min-height: 0; padding: 0; display: grid; place-items: center; border-radius: 10px; border: 0; background: rgba(11,13,22,.82); color: #fff; font-size: 18px; line-height: 1; box-shadow: none; cursor: pointer; }
  #adventure#adventure .hl-flybtn[hidden] { display: none; }
  #adventure#adventure .hl-menubtn { right: 64px; font-size: 20px; }
  #adventure#adventure .hl-flybtn { right: 110px; }
  .hl-menuhost { position: absolute; inset: 0; pointer-events: none; z-index: 5; }
  .hl-menuhost > * { pointer-events: auto; }
  .hl-text { position: absolute; left: 50%; bottom: 4vh; transform: translateX(-50%); width: min(900px, 92vw); min-height: calc(2.75em + 36px); padding: 18px 26px; box-sizing: border-box; z-index: 3;   /* (always two lines tall: the box and its name tag used to jump between a one-line page and a two-line page. Round 4) */
    color: #fff; font: 800 clamp(16px, 2.2vw, 24px) Nunito, sans-serif; }   /* (the frame and fill: uiskin.js) */
  .hl-who { position: absolute; top: -20px; left: 14px; background: #fff6dc; color: #181b3a; font-size: 15px; padding: 2px 12px; border-radius: 0; box-shadow: 0 -2px 0 #04050c, 0 2px 0 #04050c, -2px 0 0 #04050c, 2px 0 0 #04050c; }   /* (the speaker: the logo's cream, in a pixel line) */
  .hl-text.held i { display: none; }
  .hl-got { position: absolute; left: 50%; bottom: calc(4vh + 120px); z-index: 3; display: flex; align-items: center; gap: 14px; padding: 10px 20px 10px 10px; border-radius: 14px; background: rgba(13,16,29,.95); box-shadow: inset 0 0 0 3px #2f3757, 0 5px 0 rgba(4,6,14,.5); color: #fff; font-family: Nunito, system-ui, sans-serif; opacity: 0; transform: translate(-50%, 10px); transition: opacity .16s, transform .16s; pointer-events: none; white-space: nowrap; }
  .hl-got.on { opacity: 1; transform: translate(-50%, 0); }
  .hl-heal { position: absolute; left: 50%; top: 22%; z-index: 3; display: flex; gap: 8px; padding: 10px; border-radius: 14px; background: rgba(13,16,29,.95); box-shadow: inset 0 0 0 3px #2f3757, 0 5px 0 rgba(4,6,14,.5); color: #fff; font-family: Nunito, system-ui, sans-serif; opacity: 0; transform: translate(-50%, calc(-50% + 10px)); transition: opacity .16s, transform .16s; pointer-events: none; }
  .hl-heal.on { opacity: 1; transform: translate(-50%, -50%); }
  .hl-heal-mon { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 80px; box-sizing: border-box; padding: 8px 8px 9px; border-radius: 10px; background: #10142a; box-shadow: inset 0 2px 0 rgba(0,0,0,.45); transition: box-shadow .3s, background .3s; }
  .hl-heal-mon canvas { width: 64px; height: 64px; image-rendering: pixelated; transition: filter .4s; } .hl-heal-mon.fnt canvas { filter: grayscale(1) brightness(.55); }
  .hl-heal-mon b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 800; font-size: 12px; }
  .hl-heal-mon i { align-self: stretch; height: 6px; border-radius: 3px; background: #333a50; position: relative; overflow: hidden; }
  .hl-heal-mon i::after { content: ''; position: absolute; inset: 0; width: calc(var(--k) * 100%); background: var(--c, #3fd06a); transition: width .65s cubic-bezier(.3, .7, .3, 1), background .3s; }
  .hl-heal-mon.full { background: #13203a; box-shadow: inset 0 0 0 2px #3fd06a, inset 0 2px 0 rgba(0,0,0,.45); }
  #adventure.hl-healing .hl-tr { visibility: hidden; }   /* (the Nuzlocke pill too: the heal panel lay over it. Round 4) */
  @media (max-height: 520px), (max-width: 700px) { .hl-heal { gap: 5px; padding: 7px; top: 19%; } .hl-heal-mon { width: 48px; padding: 5px 4px 6px; gap: 4px; } .hl-heal-mon canvas { width: 32px; height: 32px; } .hl-heal-mon b { display: none; } }
  .hl-got-pic { width: 72px; height: 72px; padding: 6px; border-radius: 10px; background: #10142a; box-shadow: inset 0 2px 0 rgba(0,0,0,.45); }
  .hl-got-pic canvas { display: block; width: 72px; height: 72px; image-rendering: pixelated; }
  .hl-got-tx { display: flex; flex-direction: column; gap: 2px; } .hl-got-tx b { font-weight: 900; font-size: 22px; } .hl-got-tx span { font-weight: 800; font-size: 14px; color: #8f98b8; }
  @media (max-height: 520px) { .hl-got { padding: 6px 14px 6px 6px; gap: 10px; } .hl-got-pic { width: 48px; height: 48px; padding: 4px; } .hl-got-pic canvas { width: 48px; height: 48px; } .hl-got-tx b { font-size: 18px; } .hl-got-tx span { font-size: 12px; } }
  .hl-text i { position: absolute; right: 16px; bottom: 8px; font-style: normal; font-size: 14px; color: #ffd24a; animation: advBob 0.8s infinite; }
  @keyframes advBob { 50% { transform: translateY(3px); } }
  .hl-choice { position: absolute; right: max(4vw, calc(50vw - 450px)); bottom: calc(4vh + var(--hl-tb, calc(2.75 * clamp(16px, 2.2vw, 24px) + 50px))); z-index: 4; max-width: min(760px, 92vw); max-height: 70vh; overflow: auto; padding: 12px; background: rgba(11,13,22,.94); border-radius: 14px; border: 3px solid #2a2e3c; color: #fff; font: 800 18px Nunito, sans-serif; }
  .hl-ctitle { padding: 2px 6px 10px; color: #ffe27a; }
  .hl-clist { display: flex; flex-direction: column; gap: 6px; }
  .hl-clist.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
  /* a short sideways phone: the choice sits above the speech box (or in the corner), never over the top bar; the party chips shrink to icons */
  @media (max-height: 520px) { .hl-choice { right: 12px; bottom: calc(12px + var(--hl-tb, calc(2.75 * clamp(16px, 2.2vw, 24px) + 34px))); max-height: calc(100dvh - 24px - var(--hl-tb, 0px)); max-width: min(560px, 72vw); font-size: 15px; padding: 8px; } .hl-goal { font-size: 13px; max-width: 46vw; }
    .hl-text { bottom: 8px; padding: 12px 18px; min-height: calc(2.75em + 24px); } .hl-ctitle { padding: 0 6px 6px; }
    #adventure.hl-talk .hl-tr { visibility: hidden; } }
  @media (max-height: 520px), (max-width: 1000px) { .hl-mon { grid-template-columns: 28px; grid-template-rows: 28px 4px; row-gap: 3px; padding: 5px 6px; } .hl-mon b, .hl-mon span { display: none; } .hl-mon canvas { grid-row: 1; width: 28px; height: 28px; } .hl-tr { top: 12px; } }
  #adventure#adventure .hl-copt { display: flex; align-items: center; gap: 8px; text-align: left; min-height: 44px; padding: 6px 14px; border-radius: 10px; border: 3px solid transparent; background: rgba(255,255,255,.07); color: #fff; font: inherit; box-shadow: none; cursor: pointer; }
  .hl-copt canvas { image-rendering: pixelated; flex: none; }
  .hl-copt span { display: flex; flex-direction: column; } .hl-copt small { color: #b8bdd2; font-size: 13px; font-weight: 700; } .hl-copt small:empty { display: none; }
  #adventure#adventure .hl-copt.sel { border-color: #d6f531; background: rgba(214,245,49,.16); }
  #adventure#adventure .hl-copt.danger.sel { border-color: #ff6a4a; background: #a8211a; }   /* (a choice that destroys: the one red fill) */
  .hl-copt.off { opacity: .45; cursor: default; }
  .hl-pad { position: absolute; inset: auto 0 0 0; display: none; justify-content: space-between; align-items: flex-end; padding: 0 22px 22px; pointer-events: none; z-index: 2; }
  .hl-pad button { pointer-events: auto; touch-action: none; }
  .hl-stick { position: relative; width: 150px; height: 150px; border-radius: 50%; background: rgba(255,255,255,.14); border: 2px solid rgba(255,255,255,.28); pointer-events: auto; touch-action: none; }
  .hl-stick i { position: absolute; left: 45px; top: 45px; width: 60px; height: 60px; border-radius: 50%; background: rgba(255,255,255,.5); }
  .hl-ab { display: flex; gap: 14px; align-items: flex-end; }
  #adventure#adventure .hl-ab button { width: 64px; height: 64px; min-height: 0; padding: 0; border-radius: 50%; border: 0; background: rgba(232,52,28,.75); color: #fff; font: 900 22px Nunito, sans-serif; box-shadow: none; }
  #adventure#adventure .hl-ab button[data-k="b"] { background: rgba(60,70,100,.8); margin-bottom: 30px; }
  @media (pointer: coarse) { .hl-pad { display: flex; } #adventure.hl-talk .hl-pad { visibility: hidden; } }
  /* (a phone: the stick further in from the edge, and the 2.5D button above it, not under its lower-left: "walking left or down is
     hard", "the joystick overlaps the 2.5D button", 2 reports 2026-12-16..18) */
  @media (pointer: coarse) { .hl-pad { padding: 0 max(34px, env(safe-area-inset-right)) max(30px, env(safe-area-inset-bottom)) max(34px, env(safe-area-inset-left)); } .hl-25btn { bottom: calc(max(30px, env(safe-area-inset-bottom)) + 162px); left: max(34px, env(safe-area-inset-left)); } }
  .hl-rotate { display: none; position: absolute; left: 50%; top: 22%; transform: translateX(-50%); padding: 10px 18px; border-radius: 999px; background: rgba(11,13,22,.86); color: #fff; font: 800 15px Nunito, sans-serif; white-space: nowrap; pointer-events: none; }
  @media (pointer: coarse) and (orientation: portrait) { .hl-rotate { display: block; } }
  @media (max-width: 700px) { .hl-party { display: none; } }
  `;
  document.head.append(style);
}
