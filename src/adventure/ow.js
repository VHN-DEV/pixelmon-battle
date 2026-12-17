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
import { paintMap, T, WORLD_STATE, ART_LOST } from '/adventure/paint.js';
import { pushTarget } from '/adventure/push.js';
import { BRAND } from '/adventure/brand.js';
import { scrollCue } from '/adventure/scrollcue.js'; // (a list that runs on past its box says so)
import * as CTL from '/adventure/controls.js'; // key bindings and the run mode (Options)
import { makeHookRun } from '/adventure/hookrun.js'; // the area hooks (docs/adventure/HOOKS.md)
import * as HOOKS from '/adventure/hooks.js';
import { undone as threadUndone, unfinishedMaps } from '/adventure/secrets.js'; // the quiet signs (the post-game plan, part 3)
import { CAPS, capMaps } from '/adventure/cap.js'; // (the members playtest: open up to Gym 3)
import { STARTER_LINES, PARTY_MAX } from '/adventure/data.js';
import { tierOf, TIER_NAME } from '/adventure/rematch.js'; // every trainer, four rematch tiers (the post-game plan's r_rematch)
import '/adventure/uiskin.js'; // (the one panel frame, the lime ring, the gold titles)
import { menuMusic, playSfx, areaMusic, areaJingle, uiBlip } from '/audio.js';

const ZOOM_OUT = 3.6,
  CH = 1080;
let CW = 1920; // (CW: 1920, wider on a screen wider than 16:9, see fitWide: a phone's picture fills its width)
// (a room fills the screen at a whole-number scale, not a small box in a dark one: 6x a 9-high house, 5x a Center, a Mart or the
//  lab; the blind visual review and its re-judge, 2026-12-06: 'a quarter of the screen')
// (a room is drawn at the scale of the world outside it, the nearest whole number: it used to be blown up to fill the screen, 6 against
//  the world's 3.6, so the same player was nearly twice the size indoors. The blind judges, 2026-12-06 round 4. One number to turn back.)
const ROOM_ZOOM = 4,
  zoomFor = (m) => (m.room ? ROOM_ZOOM : ZOOM_OUT);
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

export function createAdventureUI({ $, show, sendMsg, toast, me, trainers, linkDiscord }) {
  const root = $('adventure');
  document.body.append(root); // (out of the page's main column: its screen-entering animation would make a fixed layer scroll with it)
  root.innerHTML = `<div class="hl-wrap"><canvas id="advCanvas25" class="hl-c25" hidden></canvas><canvas id="advCanvas" width="${CW}" height="${CH}"></canvas><button id="adv25Btn" class="hl-25btn" title="2D / 2.5D (V)">2.5D</button>
    <div id="advName" class="hl-name" hidden></div><div id="advGoal" class="hl-goal" hidden></div><div class="hl-tr"><div id="advParty" class="hl-party"></div><div id="advNz" class="hl-nz" hidden></div></div>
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
  const cv = $('advCanvas'),
    ctx = cv.getContext('2d');
  // A screen wider than 16:9 (a phone held sideways) gets a wider picture of the same height, up to 22:9, so the world runs to both
  // edges and the stick, the buttons and the HUD sit on the picture. The blind judges, 2026-12-06: black bars at both sides with the
  // controls half on them. --hl-ar: the picture's shape, for the CSS that sizes it and for the title's side fade.
  const fitWide = () => {
    const a = innerWidth / Math.max(1, innerHeight),
      want = a > 16 / 9 + 0.01 ? Math.min(2640, Math.round((CH * a) / 2) * 2) : 1920;
    if (want !== CW) {
      CW = want;
      cv.width = CW;
    }
    root.style.setProperty('--hl-ar', (CW / CH).toFixed(4));
  };
  fitWide();
  addEventListener('resize', fitWide);
  let W = {},
    menu = null,
    save = null,
    map = null,
    art = null,
    P = null,
    raf = 0,
    frame = 0,
    busy = null,
    text = null,
    choice = null;
  let vista = null; // (the title's backdrop is up: the camera drifts over Brackwater, see vistaOn)
  let nzMeta = null; // (the server's word on the Nuzlocke slot, sent with the adventure save: its default rules and the saved run)
  let idleF = 0; // (frames the overworld has been calm: nickDue)
  let runOn = false; // (Options → Running: Toggle, flipped by the run key)
  // running: Hold (the run key or B held), Toggle (the run key flips it; B held still runs), Always (holding them walks)
  const wantRun = () => {
    const m = CTL.runMode(),
      h = held.has('run') || !!stick?.run;
    return m === 'always' ? !h : m === 'toggle' ? runOn || h : h;
  };
  const nickDue = () =>
    save?.mode === 'nuzlocke' &&
    save.nz?.rules?.nick &&
    !document.querySelector('.hl-choice.am-nick') &&
    [...(save.party || []), ...(save.box || [])].find((p) => !p.nick);
  let lastShown = null,
    grassSteps = SAFE_STEPS,
    grassDist = 0,
    distSinceSave = 0,
    nameT = 0,
    people = [],
    playT0 = performance.now();
  const held = new Set();
  let pressA = false,
    pressB = false,
    stick = null;
  const strips = {};
  let roster = null;
  // the lead Pokémon walks behind the player in its own PMD sheet (8 directions, the battle's scale): it treads the player's path
  const FOLLOW_GAP = 18,
    PMD_DIR = ['down', 'downright', 'right', 'upright', 'up', 'upleft', 'left', 'downleft'];
  let anims = null,
    follow = { trail: [], x: 0, y: 0, dir: 0, t: 0, key: null, walk: null, idle: null, moving: false };
  // the engine's sheets plus the adventure's own species (web/adventure/anims.json: first and middle stages), so a Pidove follows too
  Promise.all([
    fetch('assets/sprites/anims.json').then((r) => r.json()),
    fetch('/adventure/anims.json')
      .then((r) => r.json())
      .catch(() => ({})),
  ])
    .then(([a, b]) => {
      anims = { ...b, ...a };
    })
    .catch(() => {});
  // a ranked fighter drawn as its shiny (dex '<n>s', Gyarados): on the map its normal colours are the engine's plain '<n>' sheets, unless it is a shiny
  const ownDex = (dex, shiny) => (dex && /s$/.test(dex) && !shiny && anims?.[dex.slice(0, -1)] ? dex.slice(0, -1) : dex);
  // How far from the player it keeps, by where it is ((dx, dy): from the player to it). The two pictures must not sit in each other
  // (the blind judges, round 4): above the player on the screen its feet clear the player's cap; below, its own head stays under
  // the player's feet; beside, the two bodies are apart. A tall one stays a little further back, a small one closes up.
  function followGap(dx, dy) {
    let h = 22,
      w = 18;
    try {
      const A = follow.walk || follow.idle;
      if (A?.img) {
        const r = follow.dir || 0,
          fy = feetY(A, r);
        h = fy - (headOf(A)[r] ?? fy * 0.4);
        w = wideOf(A)[r] ?? 18;
      }
    } catch {}
    const d = Math.hypot(dx, dy) || 1,
      ux = dx / d,
      uy = dy / d,
      gv = uy > 0 ? Math.max(FOLLOW_GAP, Math.min(30, h - 1)) : 26,
      gh = Math.max(FOLLOW_GAP, Math.min(28, 10 + w / 2));
    return 1 / Math.hypot(ux / gh, uy / gv);
  }
  function followerFor() {
    if (!anims) return; // (the sheet list is still on its way: ask again next frame. It used to note the lead as done and never load its sheets, so on a slow start no Pokémon followed for the whole session. Found in the round 4 browser check)
    const lead = (save?.party || []).find((p) => p.hp > 0);
    const key = lead?.key || null,
      dex = ownDex(roster?.[key]?.dex, lead?.shiny);
    if (key === follow.key && dex === follow.dex) return;
    follow.key = key;
    follow.dex = dex;
    follow.walk = follow.idle = null;
    if (!dex || !anims?.[dex]) return;
    const A = anims[dex].anims,
      w = A.Walk,
      i = A.Idle || A.Walk;
    if (w)
      loadImg(`assets/sprites/${dex}/${w.file}`).then((img) => {
        if (follow.key === key) follow.walk = { img, ...w };
      });
    if (i)
      loadImg(`assets/sprites/${dex}/${i.file}`).then((img) => {
        if (follow.key === key) follow.idle = { img, ...i };
      });
  }
  function followStep(reset) {
    if (reset || !follow.trail.length) {
      // (put somewhere: it stands on the free tile behind the player, or beside them. With no such tile it waits unseen until the player has walked a step; it used to start inside the player, its ears out of their cap. The blind judges, 2026-12-06)
      const [fx, fy] = DIRV[P.face] || [0, 1];
      let bx = P.x,
        by = P.y - 1;
      follow.away = true;
      // (round 4: one tile behind, it still stood in the player's picture: "stacked on top of the player's head, like a hat" after Fly,
      //  "over the player's lower body" in the Mart. It keeps followGap now, clear of the player, where the ground that far is free;
      //  else beside the player; else one tile behind, as before)
      const spot = (ox, oy, g) => {
        try {
          return !blockedTile(tileOf(P.x) + ox, tileOf(P.y) + oy) && !blockedTile(tileOf(P.x + ox * g), tileOf(P.y + oy * g));
        } catch {
          return false;
        }
      };
      if (map)
        for (const [ox, oy, near] of [
          [-fx, -fy],
          [-fy, fx],
          [fy, -fx],
          [-fx, -fy, 1],
        ]) {
          const g = near ? T : followGap(ox, oy);
          if (spot(ox, oy, g)) {
            bx = P.x + ox * g;
            by = P.y + oy * g;
            follow.away = false;
            follow.dir = (Math.round(Math.atan2(-ox, -oy) / (Math.PI / 4)) + 8) % 8;
            break;
          }
        }
      follow.trail = [{ x: bx, y: by }];
      follow.x = bx;
      follow.y = by;
      follow.moving = false;
      return;
    }
    const last = follow.trail[follow.trail.length - 1];
    if (Math.hypot(P.x - last.x, P.y - last.y) > 0.5) follow.trail.push({ x: P.x, y: P.y });
    // walk back along the trail FOLLOW_GAP px from the player
    let need = followGap(follow.x - P.x, follow.y - P.y),
      px = P.x,
      py = P.y,
      tx = follow.x,
      ty = follow.y;
    for (let i = follow.trail.length - 1; i >= 0; i--) {
      const q = follow.trail[i],
        d = Math.hypot(px - q.x, py - q.y);
      if (d >= need) {
        const k = need / d;
        tx = px + (q.x - px) * k;
        ty = py + (q.y - py) * k;
        follow.trail.splice(0, Math.max(0, i - 1));
        break;
      }
      need -= d;
      px = q.x;
      py = q.y;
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
  const feetOf = (A) => {
    if (A.feet) return A.feet;
    try {
      const cv = document.createElement('canvas');
      cv.width = A.img.width;
      cv.height = A.img.height;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(A.img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data,
        rows = Math.max(1, Math.round(A.img.height / A.h)),
        out = [];
      for (let r = 0; r < rows; r++) {
        let low = -1;
        for (let y = A.h - 1; y >= 0 && low < 0; y--)
          for (let x = 0; x < cv.width; x++)
            if (d[((r * A.h + y) * cv.width + x) * 4 + 3] > 40) {
              low = y;
              break;
            }
        out.push(low < 0 ? A.h * 0.75 : low + 1);
      }
      return (A.feet = out);
    } catch {
      return (A.feet = []);
    }
  };
  const feetY = (A, row) => feetOf(A)[row] ?? A.h * 0.75;
  // (the highest drawn pixel of each row of a sheet: how tall the Pokémon stands, for whoever rides it)
  const headOf = (A) => {
    if (A.heads) return A.heads;
    try {
      const cv = document.createElement('canvas');
      cv.width = A.img.width;
      cv.height = A.img.height;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(A.img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data,
        rows = Math.max(1, Math.round(A.img.height / A.h)),
        out = [];
      for (let r = 0; r < rows; r++) {
        let top = -1;
        for (let y = 0; y < A.h && top < 0; y++)
          for (let x = 0; x < A.w; x++)
            if (d[((r * A.h + y) * cv.width + x) * 4 + 3] > 40) {
              top = y;
              break;
            }
        out.push(top < 0 ? A.h * 0.3 : top);
      }
      return (A.heads = out);
    } catch {
      return (A.heads = []);
    }
  };
  // (the blind judges, 2026-12-06: the Pikachu walking behind the player "lying sideways in mid-air". Some Idle sheets are a little
  //  show after their first frame, a hop or a roll: measured once, such a sheet keeps its first frame while standing on the map)
  const calmOf = (A) => {
    if (A.calm != null) return A.calm;
    try {
      const cv = document.createElement('canvas');
      cv.width = A.img.width;
      cv.height = A.img.height;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(A.img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data,
        rows = Math.max(1, Math.round(A.img.height / A.h)),
        n = Math.max(1, Math.round(A.img.width / A.w));
      let calm = true;
      for (let r = 0; r < rows && calm; r++) {
        let b0 = null;
        for (let f = 0; f < n && calm; f++) {
          let top = -1,
            low = -1;
          for (let y = 0; y < A.h; y++)
            for (let x = 0; x < A.w; x++)
              if (d[((r * A.h + y) * cv.width + f * A.w + x) * 4 + 3] > 40) {
                if (top < 0) top = y;
                low = y;
                break;
              }
          if (top < 0) continue;
          if (!b0) b0 = [top, low];
          else if (Math.abs(low - b0[1]) > 3 || Math.abs(low - top - (b0[1] - b0[0])) > Math.max(3, (b0[1] - b0[0]) * 0.25)) calm = false;
        }
      }
      return (A.calm = calm);
    } catch {
      return (A.calm = true);
    }
  };
  function drawMonAt(c, key, x, y, dir, t, anim = 'Idle') {
    // a Pokémon on the map (a legendary waiting, a wild one walking): its sheet, facing dir (PMD rows)
    const dex = ownDex(roster?.[key]?.dex);
    if (!dex || !anims?.[dex]) return;
    const ck = key + ':' + anim;
    if (!(ck in monSheets)) {
      monSheets[ck] = null;
      const A = anims[dex].anims[anim] || anims[dex].anims.Idle || anims[dex].anims.Walk;
      loadImg(`assets/sprites/${dex}/${A.file}`).then((img) => {
        monSheets[ck] = { img, ...A };
      });
    }
    const A = monSheets[ck];
    if (!A?.img) return;
    const total = A.durations.reduce((a, b) => a + b, 0);
    let k = (t * 0.6) % total,
      fi = 0;
    while (k >= A.durations[fi]) {
      k -= A.durations[fi];
      fi++;
    }
    if (anim === 'Idle' && !calmOf(A)) fi = 0;
    c.fillStyle = 'rgba(24,40,32,0.3)';
    c.beginPath();
    c.ellipse(x, y, A.w * 0.25, 3, 0, 0, Math.PI * 2);
    c.fill();
    c.drawImage(A.img, fi * A.w, dir * A.h, A.w, A.h, Math.round(x - A.w / 2), Math.round(y + 1 - feetY(A, dir)), A.w, A.h);
  }
  let hidA = 0,
    hidCv = null; // (the player behind something tall: drawTick's pale shape)
  function drawFollower(c) {
    const A = follow.moving ? follow.walk : follow.idle || follow.walk;
    if (!A?.img) return;
    const total = A.durations.reduce((a, b) => a + b, 0);
    let t = (follow.t * (follow.moving ? 1 : 0.6)) % total,
      fi = 0;
    while (t >= A.durations[fi]) {
      t -= A.durations[fi];
      fi++;
    }
    const row = [0, 1, 2, 3, 4, 5, 6, 7][follow.dir];
    if (!follow.moving && A === follow.idle && !calmOf(A)) fi = 0;
    c.fillStyle = 'rgba(24,60,32,0.26)';
    c.beginPath();
    c.ellipse(follow.x, follow.y, Math.max(5, A.w * 0.18), 2.4, 0, 0, Math.PI * 2);
    c.fill();
    c.drawImage(A.img, fi * A.w, row * A.h, A.w, A.h, Math.round(follow.x - A.w / 2), Math.round(follow.y + 1 - feetY(A, row)), A.w, A.h);
  }

  // ---------------------------------------------------------------- pictures and data
  const loadImg = (src) =>
    new Promise((r) => {
      const i = new Image();
      i.onload = () => r(i);
      i.onerror = () => r(null);
      i.src = src;
    });
  const stripLoads = {},
    stripOf = (key) => {
      if (!(key in strips)) {
        strips[key] = null;
        stripLoads[key] = loadImg(`assets/trainers/${key}.png`)
          .then((i) => {
            strips[key] = i;
          })
          .catch(() => {});
      }
      return stripLoads[key];
    };
  const peopleReady = () =>
    Promise.race([
      Promise.all(people.map((n) => !n.legend && stripLoads[n.sprite]).filter(Boolean)),
      new Promise((r) => setTimeout(r, 3000)),
    ]); // (a scene starts once its people can be seen)
  // the ranked roster plus the adventure's own species (first and middle stages: web/adventure/species.json)
  const rosterP = Promise.all([
    fetch('/roster.json').then((r) => r.json()),
    fetch('/adventure/species.json')
      .then((r) => r.json())
      .catch(() => ({})),
  ])
    .then(([a, adv]) => {
      const advL = Array.isArray(adv) ? adv : Object.values(adv);
      roster = Object.fromEntries([...advL, ...a].map((x) => [x.key, x]));
    })
    .catch(() => {});
  const worldP = Promise.all([import('/adventure/world.js'), import('/adventure/side.js')])
    .then(([m, S]) => {
      W = { ...m, ITEMS: { ...m.ITEMS, ...S.ITEMS, ...HOOKS.ITEMS }, NPCS: { ...m.NPCS, ...S.NPCS, ...HOOKS.NPCS }, SIDE: S };
    })
    .catch(() => {});
  const menuP = import('/adventure/menu.js').then((m) => m).catch(() => null);
  const icons = {};
  const iconOf = (key) => {
    const r = roster?.[key];
    if (!r?.icon) return Promise.resolve(null);
    return (icons[key] ||= /s$/.test(r.dex || '')
      ? loadImg(`baked2/shiny/${r.dex}/${r.icon.file.split('/').pop().replace('-Anim.png', '.png')}`).then((i) => i || loadImg(r.icon.file))
      : loadImg(r.icon.file));
  }; // (a ranked fighter drawn as its shiny, dex '<n>s' as Gyarados: its normal colours are the "shiny" sheet, as app.js img(); server/adventure.mjs looks())
  const nameOf = (key) => roster?.[key]?.name || key;
  const monName = (p) => p?.nick || nameOf(p?.key);
  const moveName = (id) =>
    String(id || '')
      .split(':')
      .slice(1)
      .join(':') || id;
  const have = (key) => !!roster?.[key];

  // ---------------------------------------------------------------- maps and the people on them
  const tileOf = (v) => Math.floor(v / T);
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
  function themeOf(m) {
    if (m.music) return m.music;
    if (TOWN_MUSIC[m.id]) return TOWN_MUSIC[m.id];
    if (m.id === 'route4') return save?.beaten?.calm_dree_1 ? 'marsh' : 'calm'; // (the silent marsh: Team Harness's theme until Sable is beaten, then the marsh sings)
    if (/_gym($|_)/.test(m.id)) return 'gym'; // (every floor of a gym: corriden_gym_2f, fenmoor_gym_canopy)
    if (/^league_|^crownspire|^victoryroad/.test(m.id)) return m.id === 'victoryroad' ? 'cave' : 'league';
    if (/_(center|mart)$/.test(m.id)) return 'center';
    const B = m.biome || '';
    if (B === 'cave') return 'cave';
    if (B === 'sky') return 'sky';
    if (B === 'underwater') return 'water';
    if (B === 'snow') return 'snow';
    if (B === 'volcano') return 'volcano';
    if (B === 'desert') return /^route/.test(m.id) || m.id === 'duneruins' ? 'desert' : 'town';
    if (/^route/.test(m.id)) return B === 'woods' ? 'woods' : B === 'beach' || B === 'rain' ? 'water' : 'route';
    if (B === 'woods' && m.id === 'mossgrove') return 'woods';
    if (TYPE_HOMES.has(m.id)) return B === 'woods' ? 'woods' : B === 'rain' ? 'water' : 'route'; // (the wild type homes sound like the wild, not a town)
    return 'town';
  }
  let sceneMusic = null;
  // wild Pokémon you can see (side.js VISIBLE_WILD): a few from the area's grass list wander; walk into one to battle that one
  // the story's silent places (REGION step 6): no wild Pokémon until the trainer named is beaten
  const silent = () => {
    const T = W.SILENT?.[map?.area];
    return !!T && (T.flag ? !save?.flags?.[T.flag] : !save?.beaten?.[T.until]);
  };
  // the Lure Pylon (REGION step 8): humming until its grunts are beaten, then its big red switch; off, the desert comes back
  function pylonSign(s) {
    if (save.flags.pylonOff)
      return say(['The pylon is silent. Its big red switch is down.', 'Somewhere out in the dunes, a Pokémon calls.']);
    if (!save.beaten?.calm_grunt_d2) return say(s.text);
    busy = { kind: 'wait' };
    yesNo('A big red switch on the pylon. Flip it?').then(async (y) => {
      busy = null;
      if (!y) return;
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
  function spawnWild() {
    if (silent()) return;
    const n = W.SIDE?.VISIBLE_WILD?.[map.id],
      A = W.AREAS?.[map.area];
    if (!n || !A?.grass?.length || !save?.starter) return;
    const list = A.grass.map((e) => ({ ...e, k: roster?.[e.key] ? e.key : roster?.[e.alt] ? e.alt : null })).filter((e) => e.k),
      tot = list.reduce((a, e) => a + (e.w || 1), 0);
    for (let i = 0, tries = 0; i < n && tries < 300; tries++) {
      const x = 2 + Math.floor(Math.random() * (map.w - 4)),
        y = 2 + Math.floor(Math.random() * (map.h - 4));
      if (
        map.solid(x, y) ||
        'wqhl%'.includes(map.at(x, y)) ||
        map.warpAt(x, y) ||
        personAt(x, y) ||
        Math.abs(x - tileOf(P.x)) + Math.abs(y - tileOf(P.y)) < 7
      )
        continue;
      let r = Math.random() * tot,
        e = list[0];
      for (const q of list) {
        if ((r -= q.w || 1) < 0) {
          e = q;
          break;
        }
      }
      people.push({
        id: 'wild' + i,
        wildMon: e.k,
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
  function touchWild(near = null) {
    const n = near || people.find((q) => q.wildMon && Math.hypot(q.px - P.x, q.py - P.y) < 18);
    if (!n) return false;
    if (!healthy().length) {
      if (!save.party?.length) noPokemon();
      else if (P.told !== 'wildtired') {
        P.told = 'wildtired';
        say(['Your Pokémon are too tired to battle. Heal them first!']);
      }
      return true;
    } // (no battle with nobody to send out: it went black and dropped you back)
    people = people.filter((q) => q !== n);
    grassSteps = 0;
    grassDist = 0;
    persist();
    busy = { kind: 'flash', t: 0, area: map.area, enc: 'grass', want: n.wildMon, asked: false };
    return true;
  }
  // fishing: face water with a rod in the bag
  async function fish() {
    const rod = (W.SIDE?.RODS || []).find((r) => save.bag?.[r] > 0);
    if (!healthy().length)
      return say(
        save.party?.length
          ? ['Your Pokémon are too tired to battle. Heal them first before you fish!']
          : [
              'You have no Pokémon to battle with yet!',
              "Whatever bites would get away. Professor Alden's lab is in the south of Brackwater.",
            ],
      ); // (a bite with no Pokémon went black and dropped you back)
    busy = { kind: 'wait' };
    await sayP([`{player} used the ${W.ITEMS?.[rod]?.name || 'rod'}!`]);
    P.rod = { t0: frame, bite: false };
    try {
      playSfx('e18_chime', 0.3);
    } catch {}
    try {
      await wait(20);
      await emote(P, '...', 50 + Math.floor(Math.random() * 70));
      if (silent()) {
        await sayP(['Not even a nibble. The water is completely still.']);
        busy = null;
        return;
      } // (the silent marsh)
      if (Math.random() < (rod === 'oldrod' ? 0.75 : rod === 'goodrod' ? 0.85 : 0.92)) {
        P.rod.bite = true;
        await emote(P, '!', 30);
        await sayP(['Oh! A bite!']);
        P.rod = null;
        grassSteps = 0;
        persist();
        busy = { kind: 'flash', t: 0, area: map.area, enc: 'fish', asked: false };
      } else {
        await sayP(['Not even a nibble...']);
        busy = null;
      }
    } finally {
      P.rod = null;
    }
  }
  // a berry tree (side.js BERRY_TREES): ripe once a day
  // a tree's daily flag, as the server keeps it: by the tree's place in side.js BERRY_TREES (before a spaced-out map moved it,
  // docs/adventure/SPACING.md). The sign is where the map put it now, so the two differed on spaced maps and a picked tree
  // still showed its berries (Sondre 2026-11-29)
  const berryFlag = (sg) => {
    const B = (W.SIDE?.BERRY_TREES || []).find((b) => {
      if (b.map !== map.id) return false;
      const [x, y] = map.pt ? map.pt(b.x, b.y) : [b.x, b.y];
      return x === sg.x && y === sg.y;
    });
    return `berry:${map.id}:${B ? B.x : sg.x}:${B ? B.y : sg.y}`;
  };
  async function berryTree(sg) {
    const flag = berryFlag(sg),
      ripe = save.flags?.[flag] !== W.SIDE.berryDay(),
      name = W.ITEMS?.[sg.berry]?.name || 'berries';
    if (!ripe)
      return say([`It's ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name} tree.`, 'There are no ripe berries yet. Come back tomorrow!']);
    busy = { kind: 'wait' };
    await sayP([`It's ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name} tree. Its berries are ripe!`]);
    if (await yesNo('Pick the berries?')) {
      sendMsg({ t: 'advBerry', map: map.id, x: sg.x, y: sg.y });
      await waitSave();
      if (save.flags?.[flag] === W.SIDE.berryDay()) {
        areaJingle('item');
        await sayP([`{player} picked some ${name}s!`]);
      }
    }
    busy = null;
  }
  // the Day-Care: leave one Pokémon, take it back
  async function daycare(n, who) {
    const D = save.daycare,
      DC = W.SIDE.DAYCARE;
    if (!D) {
      await sayP(n.D.lines, who);
      if (save.party.length < 2) return sayP(['You only have one Pokémon with you. It would be lonely without you!'], who);
      if (!(await yesNo('Should I raise one of your Pokémon?'))) return sayP(['Come back any time.'], who);
      const i = await choose(
        [...save.party.map((p) => ({ label: `${monName(p)} Lv. ${p.level}`, icon: p.key })), { label: 'Cancel' }],
        'Which one?',
      );
      if (i == null || i >= save.party.length) return sayP(['Come back any time.'], who);
      const mon = save.party[i];
      sendMsg({ t: 'advDaycare', op: 'leave', id: mon.id });
      await waitSave();
      if (save.daycare)
        await sayP(
          [`Fine, I'll raise your ${monName(mon)} for a while.`, 'Come back for it later. Each step you take helps it grow!'],
          who,
        );
      return;
    }
    const steps = Math.max(0, (save.steps || 0) - D.steps),
      est = D.mon.level + (steps > 0 ? 1 : 0);
    await sayP(
      [
        `Ah, it's you! Your ${monName(D.mon)} is doing well.`,
        steps > 0 ? `It has grown a bit since you left it (${steps} steps).` : 'You only just left it with me!',
      ],
      who,
    );
    if (!(await yesNo(`Take back your ${monName(D.mon)}? It costs ₽${DC.base} plus ₽${DC.perLevel} for each level it gained.`)))
      return sayP(["It's in good hands."], who);
    sendMsg({ t: 'advDaycare', op: 'take' });
    await waitSave();
    const back = save.party.find((p) => p.id === D.mon.id);
    if (back) {
      areaJingle('item');
      await sayP(
        [
          `{player} got ${monName(back)} back!`,
          back.level > D.mon.level ? `${monName(back)} grew to Lv. ${back.level}!` : 'It looks well rested.',
        ],
        who,
      );
    }
    void est;
  }

  const playTheme = () => {
    if (!root.hidden && map) areaMusic(sceneMusic || themeOf(map));
  };
  const foughtHere = new Set(); // trainers rematched on this visit to the map
  let caveExit = null,
    lastOutside = null,
    silentTold = false; // (lastOutside: the last outdoor spot, for the Town Map when you are indoors)   // where an Escape Rope takes you: the spot you stood on before walking into the cave
  function enter(id, tx, ty, face) {
    const wasVista = !!vista;
    vista = null; // (from the title's backdrop: no map was "left")
    const from = wasVista ? null : map,
      fromAt = P && !wasVista ? [tileOf(P.x), tileOf(P.y), P.face] : null;
    map = MAPS[id] || MAPS.home || MAPS.brackwater;
    art = map.art ||= paintMap(map);
    ZOOM = zoomFor(map);
    if (from?.id !== map.id) foughtHere.clear(); // (rematches: a trainer is ready again once you have left their area and come back)
    if (from && !from.indoor && fromAt) lastOutside = { id: from.id, tile: fromAt.slice(0, 2) };
    if (map.biome === 'cave' && from && from.biome !== 'cave' && fromAt)
      caveExit = {
        map: from.id,
        x: fromAt[0],
        y: fromAt[1],
        face: { up: 'down', down: 'up', left: 'right', right: 'left' }[fromAt[2]] || 'down',
      };
    else if (map.biome !== 'cave') caveExit = null;
    if (map.solid(tx, ty) && !WATER.has(map.at(tx, ty))) {
      // (never stuck inside something: the nearest open tile, e.g. an old save on a moved table)
      let best = null;
      for (let r = 1; r < 6 && !best; r++)
        for (let dy = -r; dy <= r && !best; dy++)
          for (let dx = -r; dx <= r && !best; dx++) {
            const x = tx + dx,
              y = ty + dy;
            if (x >= 0 && y >= 0 && x < map.w && y < map.h && !map.solid(x, y)) best = [x, y];
          }
      if (best) [tx, ty] = best;
    }
    P = {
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
    for (const [f, F] of Object.entries(map.fans || {})) fanOn[f] = !!F.on; // (Corriden Gym's fans start as the hall was left by its keeper, every visit)
    vineOn = {};
    for (const [v, Vn] of Object.entries(map.vines || {})) vineOn[v] = !!Vn.green;
    poolHigh = {};
    poolLift = {};
    for (const [p, Pl] of Object.entries(map.pools || {})) {
      poolHigh[p] = !!Pl.high;
      poolLift[p] = Pl.high ? 1 : 0;
    } // (Saltreach Gym's water: as Maris left it, every visit)
    if ((map.stones || map.switches) && save && from && from.id !== map.id && from.id !== map.fallTo)
      for (const k of Object.keys(save.flags))
        if (k.startsWith(map.id + ':stone') || k.startsWith(map.id + ':switch')) save.flags[k] = false; // (Thornwick Gym: in from outside, the stones as Thorne left them; from the floor below or a reload, as you left them)
    bridgeLift = bridgeUp() ? 1 : 0;
    boulders = new Set((map.boulders || []).map((b) => `${b.x},${b.y}`));
    P.pushT = 0; // (Strength: as the map was made, every visit)   // (Fenmoor Gym's vines too: as Bram left them, every climb)
    // a puzzle gym opened from a save (a reload, a new session): its water, fans and vines are back as the leader left them, so the
    // spot you saved on can be cut off (Ghost2662 2026-12-07: Saltreach Gym after Maris, on a walkway with every way off it drowned).
    // No way from there to a door or stairs: back to the gym's entrance.
    if (!from && map.gymStart && (map.pools || map.fans || map.vines || map.stones) && !gymWayOut(tx, ty)) {
      [tx, ty] = map.gymStart;
      Object.assign(P, { x: tx * T + T / 2, y: ty * T + T - 3, tile: [tx, ty], face: 'up', surf: false });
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
    sceneMusic = null;
    playTheme();
    if (map.onEnter)
      setTimeout(() => {
        if (!vista) runScene(map.onEnter);
      }, 50); // (not under the title: the file's own place is entered again when it is chosen)
  }
  // can you walk from (x0, y0) to any warp on this map, as its puzzles stand now? (people ignored: they step aside or battle you)
  function gymWayOut(x0, y0) {
    const keep = { x: P.x, y: P.y },
      was = people;
    people = [];
    try {
      const seen = new Set([`${x0},${y0}`]),
        q = [[x0, y0]];
      while (q.length) {
        const [x, y] = q.shift();
        if (map.warpAt(x, y)) return true;
        P.x = x * T + T / 2;
        P.y = y * T + T - 3; // (Saltreach's water steps depend on where you step from)
        for (const [dx, dy] of [
          [0, 1],
          [-1, 0],
          [1, 0],
          [0, -1],
        ]) {
          const nx = x + dx,
            ny = y + dy,
            k = `${nx},${ny}`;
          if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || seen.has(k)) continue;
          if (!map.warpAt(nx, ny) && blockedTile(nx, ny)) continue;
          seen.add(k);
          q.push([nx, ny]);
        }
      }
      return false;
    } catch {
      return true;
    } finally {
      P.x = keep.x;
      P.y = keep.y;
      people = was;
    }
  }
  // who stands on a map now (flags and beaten trainers), and the person object for a map's entry
  const personHere = (n) =>
    !(n.hideFlag && save?.flags?.[n.hideFlag]) &&
    !(n.showCaught && n.showCaught.some((k) => !save?.dex?.caught?.[k])) &&
    !(n.showFlag && !save?.flags?.[n.showFlag]) &&
    !(n.hideBeaten && save?.beaten?.[n.id]) &&
    !(n.showBeaten && !save?.beaten?.[n.showBeaten]) &&
    !(n.hideWhenBeaten && save?.beaten?.[n.hideWhenBeaten]) &&
    !(n.caravan && HOOKS.caravanRoute() !== map?.id); // (caravan: the travelling caravan's people, only on today's route, hooks.js)
  function makePerson(n) {
    const D = n.trainer ? W.TRAINERS?.[n.id] : W.NPCS?.[n.id];
    const sprite = n.sprite || D?.sprite || 'npc_youngster';
    if (!n.monKey) stripOf(sprite); // (a Pokémon on the map has no trainer strip)
    const { x: _x, y: _y, face: _f, id: _i, trainer: _t, ...inline } = n; // (a map may give a person's lines, name, heal/shop/... itself)
    return {
      ...n,
      D: { ...(D || {}), ...inline },
      sprite,
      px: n.x * T + T / 2,
      py: n.y * T + T - 3,
      face: n.face || 'down',
      home: [n.x, n.y],
      t: Math.floor(Math.random() * 200),
    };
  }
  // after a battle the map's people follow at once (Prof. Alden appears when Calder falls; before, only on entering the room again, and
  // the Champion's room has no way out): the ones already here stay where they are, scene people (Wren) and wild ones are kept
  function refreshPeople() {
    if (!map) return;
    const ids = new Set((map.npcs || []).map((n) => n.id)),
      want = (map.npcs || []).filter(personHere),
      have = new Set(people.map((q) => q.id));
    people = [
      ...people.filter((q) => !ids.has(q.id) || want.some((n) => n.id === q.id)),
      ...want.filter((n) => !have.has(n.id)).map(makePerson),
    ];
  }
  const personAt = (tx, ty) => people.find((n) => tileOf(n.px) === tx && tileOf(n.py) === ty);
  const pickId = (it) => `${map.id}:${it.id || `${it.x},${it.y}`}`;
  const HOOK_IMG = {},
    hookImg = (n) => (HOOK_IMG[n] ||= Object.assign(new Image(), { src: '/adventure/kit/hooks/' + n + '.png' })); // (the hooks' own sprites, web/adventure/kit/hooks)
  // '<name>#dim': the same sprite switched off (darkened and greyed, made once from the loaded image; Sparkfield's dead generators)
  // things the hooks draw in code (hooks.js props with code: ['frog', colour, size]): Sourmire's singing frogs, in the bog's own frogs' style
  const FROG_COL = {
    green: ['#1e5a24', '#3f8a40', '#7cc65a'],
    orange: ['#7a2c0a', '#d0601e', '#f5a050'],
    blue: ['#1a3a78', '#3a70c8', '#8ab8f0'],
    purple: ['#3c1a5a', '#7a3cb0', '#b88ae0'],
    gold: ['#6a4a08', '#c89a20', '#f0d070'],
  };
  function drawFrogC(c, cx, by, col, k, puff) {
    // a frog sitting, bottom-centred at (cx, by); puff: croaking (throat out, a little hop)
    const C = FROG_COL[col] || FROG_COL.green,
      y = by - (puff ? 2 : 0),
      w = 7 * k,
      h = 4.6 * k,
      ink = '#141418';
    c.fillStyle = 'rgba(10,30,20,0.35)';
    c.beginPath();
    c.ellipse(cx, by, w, 2 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = ink;
    c.beginPath();
    c.ellipse(cx, y - h, w + 1, h + 1, 0, 0, Math.PI * 2);
    c.fill();
    for (const ex of [-1, 1]) {
      c.beginPath();
      c.arc(cx + ex * w * 0.55, y - h * 1.75, 2.2 * k + 1, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = C[1];
    c.beginPath();
    c.ellipse(cx, y - h, w, h, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = C[2];
    c.beginPath();
    c.ellipse(cx - w * 0.3, y - h * 1.3, w * 0.45, h * 0.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = C[0];
    c.fillRect(Math.round(cx - w), Math.round(y - 2), Math.round(3 * k), 2);
    c.fillRect(Math.round(cx + w - 3 * k), Math.round(y - 2), Math.round(3 * k), 2);
    for (const ex of [-1, 1]) {
      c.fillStyle = C[2];
      c.beginPath();
      c.arc(cx + ex * w * 0.55, y - h * 1.75, 2.2 * k, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ink;
      c.fillRect(
        Math.round(cx + ex * w * 0.55 - 0.5),
        Math.round(y - h * 1.75 - 1),
        Math.max(1, Math.round(k)),
        Math.max(2, Math.round(1.6 * k)),
      );
    }
    if (puff) {
      c.fillStyle = ink;
      c.beginPath();
      c.arc(cx, y - h * 0.45, 3.2 * k + 1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f4ecd0';
      c.beginPath();
      c.arc(cx, y - h * 0.45, 3.2 * k, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.8)';
      c.lineWidth = 1;
      for (const ex of [-1, 1]) {
        c.beginPath();
        c.moveTo(cx + ex * (w + 3), y - h * 2.2);
        c.lineTo(cx + ex * (w + 6), y - h * 2.6);
        c.stroke();
      }
    } else {
      c.fillStyle = C[0];
      c.fillRect(Math.round(cx - 2 * k), Math.round(y - h * 0.5), Math.round(4 * k), 1);
    }
  }
  function drawPad(c, cx, cy, s = 1) {
    // a lily pad lying on the water, with its notch
    if (s <= 0) return;
    const rx = 7.5 * s,
      ry = 4.5 * s;
    c.fillStyle = '#12301a';
    c.beginPath();
    c.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3f8a40';
    c.beginPath();
    c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#6cb05a';
    c.beginPath();
    c.ellipse(cx - rx * 0.25, cy - ry * 0.3, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#12301a';
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + rx + 1, cy - ry * 0.5);
    c.lineTo(cx + rx + 1, cy + ry * 0.3);
    c.closePath();
    c.fill();
  }
  function codeProp(items, p) {
    const [kind, col, k] = p.code,
      cx = (p.x + p.w / 2) * T,
      by = (p.y + 1) * T - 3,
      i = HOOKS.FROGS.pads.findIndex((q) => q.x === p.x && q.y === p.y);
    if (kind !== 'frog') return;
    const sing = HOOKS.ctx.sing,
      now = performance.now(),
      puff = p.boss
        ? !!(sing && now < sing.until + 200) || frame % 150 < 22
        : (sing && sing.i === i && i >= 0 && now < sing.until) || (i < 0 && frame % 150 < 22);
    items.push({ y: by, x: cx, h: 14 * k, draw: (c) => drawFrogC(c, cx, by - (p.pad ? 2 : 0), col, k, puff) });
  }
  function floatNotes(items) {
    // a note floating up from a ringing chime (or the great bell), fading as it rises (HOOKS.ctx.notes)
    const now = performance.now(),
      L = HOOKS.ctx.notes;
    for (let i = L.length - 1; i >= 0; i--) if (now - L[i].t0 > 1500 || (L[i].map && L[i].map !== map.id)) L.splice(i, 1);
    items.push({
      y: 1e6,
      draw: (c) => {
        for (const q of L) {
          const t = (now - q.t0) / 1500,
            s = q.big ? 22 : 15,
            x = q.x * T + 8 + Math.sin(t * 7) * 3,
            y = q.y * T - 2 - t * 22;
          c.globalAlpha = Math.min(1, (1 - t) * 2.5);
          c.font = `bold ${s}px sans-serif`;
          c.textAlign = 'center';
          c.lineWidth = 4;
          c.strokeStyle = '#141420';
          c.strokeText('♪', x, y);
          c.fillStyle = q.col;
          c.fillText('♪', x, y);
        }
        c.globalAlpha = 1;
      },
    });
  }
  function frogPads(items) {
    // the singers' pads, and the hidden path once it has risen (one pad after another, with a ripple)
    const F = HOOKS.FROGS,
      up = !!save?.flags?.['hook:frogpath'],
      t0 = HOOKS.ctx.raise,
      now = performance.now();
    items.push({
      y: -0.4,
      draw: (c) => {
        for (const p of F.pads) drawPad(c, p.x * T + 8, p.y * T + 11, 1.3);
        drawPad(c, F.king[0] * T + 8, F.king[1] * T + 10, 2.1); // (the giant pad the big frog sits on)
        if (up)
          F.path.forEach(([x, y], j) => {
            const t = t0 ? (now - t0 - j * 180) / 260 : 1;
            if (t <= 0) return;
            const s = Math.min(1, t),
              cx = x * T + 8,
              cy = y * T + 9;
            if (t < 2.5) {
              c.strokeStyle = `rgba(220,255,230,${0.6 * (1 - t / 2.5)})`;
              c.lineWidth = 1;
              c.beginPath();
              c.ellipse(cx, cy, 6 + t * 5, 3 + t * 2.5, 0, 0, Math.PI * 2);
              c.stroke();
            }
            drawPad(c, cx, cy, s < 1 ? s * 1.15 : 1);
          });
      },
    });
  }
  const hookDim = (n) =>
    (HOOK_IMG[n] ||= (() => {
      const base = hookImg(n.slice(0, -4)),
        cv = document.createElement('canvas'),
        out = { complete: false, cv };
      const make = () => {
        cv.width = base.width;
        cv.height = base.height;
        const c = cv.getContext('2d');
        c.drawImage(base, 0, 0);
        const d = c.getImageData(0, 0, cv.width, cv.height),
          p = d.data;
        for (let i = 0; i < p.length; i += 4) {
          const g = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) * 0.55;
          p[i] = p[i] * 0.2 + g * 0.8;
          p[i + 1] = p[i + 1] * 0.2 + g * 0.8;
          p[i + 2] = p[i + 2] * 0.25 + g * 0.85;
        }
        c.putImageData(d, 0, 0);
        out.complete = true;
      };
      if (base.complete && base.width) make();
      else base.addEventListener('load', make);
      return out;
    })());
  const picked = (it) => {
    const v = save?.flags?.['pick:' + pickId(it)];
    return it.daily ? v === HOOKS.today() : !!v;
  }; // (an area hook's daily find: its flag is the day it was taken)
  const itemAt = (tx, ty) => (map.items || []).find((it) => it.x === tx && it.y === ty && !picked(it));
  function persist() {
    if (!save || !P || vista) return;
    distSinceSave = 0; // (vista: the title's backdrop is not where the player stands)
    const now = performance.now();
    save.playMs = (save.playMs || 0) + (now - playT0);
    playT0 = now;
    sendMsg({
      t: 'advSave',
      save: {
        map: map.id,
        x: tileOf(P.x),
        y: tileOf(P.y),
        face: P.face,
        steps: save.steps,
        flags: save.flags,
        playMs: save.playMs,
        ...(save.repel != null ? { repel: save.repel } : {}),
      },
    });
  }
  const setFlag = (f) => {
    save.flags[f] = true;
    persist();
  };

  // ---------------------------------------------------------------- text box and choices
  function say(lines, then, who) {
    lines = (Array.isArray(lines) ? lines : [lines]).filter(Boolean).map((l) => fill(String(l)));
    if (!lines.length) {
      then?.();
      return;
    }
    text = { lines, i: 0, then, at: frame };
    $('advText').hidden = false;
    $('advText').querySelector('span').textContent = lines[0];
    const w = $('advText').querySelector('.hl-who');
    w.hidden = !who;
    w.textContent = who ? fill(who) : '';
  }
  const sayP = (lines, who) => new Promise((r) => say(lines, r, who));
  // the hero (or a file's trainer) facing the camera on a 32 x 32 canvas (the title's file cards, the trainer card)
  const heroFace = (c, key, n = 0) => {
    key ||= heroKey();
    stripOf(key).then(() => {
      const img = strips[key];
      if (!img?.width) {
        if (n < 12) setTimeout(() => heroFace(c, key, n + 1), 500);
        return;
      }
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, STRIP.down * 32, 0, 32, 32, 0, 1, 32, 32);
    });
  };
  // a Pokémon's picture on a 32 x 32 canvas, filling it: the sheet's frame is mostly air, so the drawn part is found and shown as
  // big as whole pixels allow (the title's file cards, the healing card)
  const fitIcon = (c, key, n = 0) => {
    iconOf(key).then((img) => {
      const r = roster?.[key]?.icon;
      if (!img || !r) {
        if (n < 12) setTimeout(() => fitIcon(c, key, n + 1), 500);
        return;
      }
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      let x0 = 0,
        y0 = 0,
        w = r.w,
        h = r.h;
      try {
        const t = document.createElement('canvas');
        t.width = r.w;
        t.height = r.h;
        const tg = t.getContext('2d');
        tg.drawImage(img, 0, 0, r.w, r.h, 0, 0, r.w, r.h);
        const d = tg.getImageData(0, 0, r.w, r.h).data;
        let ax = r.w,
          ay = r.h,
          bx = -1,
          by = -1;
        for (let y = 0; y < r.h; y++)
          for (let x = 0; x < r.w; x++)
            if (d[(y * r.w + x) * 4 + 3] > 40) {
              if (x < ax) ax = x;
              if (x > bx) bx = x;
              if (y < ay) ay = y;
              if (y > by) by = y;
            }
        if (bx >= ax) {
          x0 = ax;
          y0 = ay;
          w = bx - ax + 1;
          h = by - ay + 1;
        }
      } catch {}
      const f = Math.min(32 / w, 32 / h),
        k = f >= 1 ? Math.floor(f) : f;
      g.drawImage(img, x0, y0, w, h, Math.round((32 - w * k) / 2), Math.round((32 - h * k) / 2), w * k, h * k);
    });
  };
  // healing is seen, not only told: the party as it was, each Pokémon's bar filling in turn (a fainted one wakes), then all six
  // lit. healCard(partySnap()) -> a function that takes the card away; its .done resolves when the last bar is full.
  const partySnap = () => (save?.party || []).map((p) => ({ key: p.key, hp: Math.max(0, Math.min(1, +p.hp || 0)), name: monName(p) }));
  function healCard(was) {
    const c = document.createElement('div');
    c.className = 'hl-heal';
    const mons = [];
    for (const p of was) {
      const m = document.createElement('div');
      m.className = 'hl-heal-mon' + (p.hp <= 0 ? ' fnt' : '');
      const cv = document.createElement('canvas');
      cv.width = cv.height = 32;
      fitIcon(cv, p.key);
      const bar = document.createElement('i');
      bar.style.setProperty('--k', p.hp);
      bar.style.setProperty('--c', p.hp > 0.5 ? '#3fd06a' : p.hp > 0.2 ? '#f3c63a' : '#f04a3a');
      m.append(cv, Object.assign(document.createElement('b'), { textContent: p.name }), bar);
      c.append(m);
      mons.push([m, bar]);
    }
    $('advText').parentNode.append(c);
    requestAnimationFrame(() => c.classList.add('on'));
    root.classList.add('hl-healing'); // (the HUD's own chips step away: two sets of bars said two things)
    const off = () => {
      c.classList.remove('on');
      root.classList.remove('hl-healing');
      partyBox();
      setTimeout(() => c.remove(), 180);
    };
    off.done = new Promise((r) => {
      mons.forEach(([m, bar], i) =>
        setTimeout(
          () => {
            m.classList.remove('fnt');
            m.classList.add('full');
            bar.style.setProperty('--k', 1);
            bar.style.setProperty('--c', '#3fd06a');
            try {
              uiBlip();
            } catch {}
          },
          350 + i * 230,
        ),
      );
      setTimeout(r, 350 + mons.length * 230 + 750);
    });
    return off;
  }
  // an item comes into the Bag: its picture, its name and its pocket on a small card over the text box, for as long as its line is
  // up (web/adventure/itemicons.js). Returns the function that takes the card away.
  const POCKET_OF = { ball: 'Balls', heal: 'Medicine', status: 'Medicine', key: 'Key items', tm: 'TMs' };
  function gotCard(id, n = 1) {
    const it = W.ITEMS?.[id];
    if (!it) return () => {};
    const c = document.createElement('div');
    c.className = 'hl-got';
    const pic = document.createElement('div');
    pic.className = 'hl-got-pic';
    const tx = document.createElement('div');
    tx.className = 'hl-got-tx';
    const b = document.createElement('b');
    b.textContent = (it.name || id) + (n > 1 ? ` ×${n}` : '');
    const s = document.createElement('span');
    s.textContent = `${POCKET_OF[it.kind] || 'Items'} pocket`;
    tx.append(b, s);
    c.append(pic, tx);
    import('/adventure/itemicons.js').then(({ itemCanvas }) => pic.append(itemCanvas(id, it))).catch(() => {});
    $('advText').parentNode.append(c);
    requestAnimationFrame(() => {
      const t = $('advText'),
        wr = c.parentNode?.getBoundingClientRect();
      if (!wr) return;
      if (!t.hidden) c.style.bottom = Math.round(wr.bottom - t.getBoundingClientRect().top + 12) + 'px';
      c.classList.add('on');
    });
    return () => {
      c.classList.remove('on');
      setTimeout(() => c.remove(), 180);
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
      const f = text.then;
      lastSaid = { at: frame };
      text = null;
      $('advText').hidden = true;
      f?.();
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
  const fill = (s) => {
    s = s
      .replace(/\{player\}/g, heroName())
      .replace(/\{rival\}/g, rivalName())
      .replace(/\{starter\}/g, save?.starter ? nameOf(save.starter) : 'your partner');
    return save?.rival ? s.replace(/\bWren\b/g, save.rival).replace(/\bWREN\b/g, save.rival.toUpperCase()) : s;
  };
  // a list to pick from: [{ label, sub?, icon?, off? }] -> Promise<index | null (B)>
  function choose(options, title, start) {
    const box = $('advChoice');
    box.replaceChildren();
    box.hidden = false;
    // (the question and its answers together: "Rest for a while?" used to vanish as Yes / No came up)
    const tb = $('advText'),
      keep = !title && !text && lastSaid && frame - lastSaid.at < 3;
    lastSaid = null;
    if (keep) {
      tb.hidden = false;
      tb.classList.add('held');
    }
    if (keep) root.style.setProperty('--hl-tb', tb.offsetHeight + 14 + 'px');
    else if (options.length <= 3) root.style.removeProperty('--hl-tb');
    else root.style.setProperty('--hl-tb', '0px'); // (a short choice has one home, above the speech box's place at its right end, box or no box; a long list takes the height. Round 4)
    box.classList.toggle('yn', !title);
    if (title) box.append(Object.assign(document.createElement('div'), { className: 'hl-ctitle', textContent: title }));
    const list = document.createElement('div');
    list.className = 'hl-clist' + (options.length > 6 ? ' grid' : '');
    box.append(list);
    return new Promise((res) => {
      let sel = start ?? options.findIndex((o) => !o.off);
      if (sel < 0) sel = 0;
      const done = (i) => {
        box.hidden = true;
        choice = null;
        box.__cueUpd?.();
        if (keep) {
          tb.classList.remove('held');
          if (!text) tb.hidden = true;
        }
        if (i != null)
          try {
            uiBlip();
          } catch {}
        res(i);
      };
      const els = options.map((o, i) => {
        const b = document.createElement('button');
        b.className = 'hl-copt' + (o.off ? ' off' : '') + (o.danger ? ' danger' : '');
        if (o.icon) {
          const c = document.createElement('canvas');
          c.width = 40;
          c.height = 40;
          b.append(c);
          iconOf(o.icon).then((img) => {
            if (!img) return;
            const r = roster[o.icon].icon,
              g = c.getContext('2d'),
              k = Math.min(1.25, 40 / r.w, 40 / r.h);
            g.imageSmoothingEnabled = false;
            if (o.off) g.filter = 'grayscale(1) brightness(.5)';
            g.drawImage(img, 0, 0, r.w, r.h, (40 - r.w * k) / 2, 40 - r.h * k, r.w * k, r.h * k);
          });
        }
        if (o.img) {
          const c = document.createElement('canvas');
          c.width = c.height = 44;
          c.style.cssText = 'width:40px;height:40px;image-rendering:pixelated';
          b.append(c); // (a picture: a trainer's face, cut out of its square like the rest: some came cut out and some on sky blue. Round 4)
          loadImg(o.img).then((im) => {
            if (!im?.width) return;
            const g = c.getContext('2d', { willReadFrequently: true }),
              k = Math.min(44 / im.width, 44 / im.height);
            g.imageSmoothingEnabled = false;
            g.drawImage(im, (44 - im.width * k) / 2, 44 - im.height * k, im.width * k, im.height * k);
            cutFlat(g, 44, 44);
          });
        }
        const t = document.createElement('span');
        t.innerHTML = '<b></b><small></small>';
        t.firstChild.textContent = o.label;
        t.lastChild.textContent = o.sub || '';
        b.append(t);
        b.onclick = () => {
          if (!o.off) done(i);
        };
        list.append(b);
        return b;
      });
      const mark = () => els.forEach((e, i) => e.classList.toggle('sel', i === sel));
      mark();
      scrollCue(box);
      choice = {
        key: (k) => {
          const cols = options.length > 6 ? Math.max(1, Math.round(list.clientWidth / (els[0]?.offsetWidth || 1))) : 1;
          if (k === 'up') sel = (sel - cols + options.length) % options.length;
          if (k === 'down') sel = (sel + cols) % options.length;
          if (k === 'left') sel = (sel - 1 + options.length) % options.length;
          if (k === 'right') sel = (sel + 1) % options.length;
          if (k === 'a' && !options[sel].off) return done(sel);
          if (k === 'b') return done(null);
          mark();
          els[sel]?.scrollIntoView({ block: 'nearest' });
        },
      };
    });
  }
  const yesNo = async (q, danger) => {
    if (q) await sayP(q);
    return (await choose([{ label: 'Yes', danger }, { label: 'No' }])) === 0;
  };

  // ---------------------------------------------------------------- moving
  function wish() {
    if (stick) {
      auto = null;
      return stick;
    }
    const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
      y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    const n = Math.hypot(x, y);
    if (n) {
      auto = null;
      return { x: x / n, y: y / n };
    }
    return auto ? autoStep() : null;
  }
  // Clicking with the mouse (Sondre 2026-11-30: "I should be able to use my mouse to interact with npcs, items etc by clicking on
  // them"): a person, an item, a sign or anything A works on: walk to the nearest tile beside it (across a counter too), face it and
  // press A; open ground or a door: walk there. Shortest path over the tiles; the keys or the stick take over at once.
  let auto = null; // { path: [[tx, ty]...], i, face, act, still }
  function autoStep() {
    if (busy || text || choice) return null;
    const [tx, ty] = auto.path[auto.i],
      dx = tx * T + T / 2 - P.x,
      dy = ty * T + T - 3 - P.y;
    if (Math.abs(dx) < 1.6 && Math.abs(dy) < 1.6) {
      if (++auto.i >= auto.path.length) {
        const A = auto;
        auto = null;
        if (A.face) P.face = A.face;
        if (A.act) pressA = true;
        return null;
      }
      return autoStep();
    }
    const k = `${Math.round(P.x)},${Math.round(P.y)}`;
    if (k === auto.last) {
      if (++auto.still > 40) {
        auto = null;
        return null;
      }
    } else {
      auto.last = k;
      auto.still = 0;
    } // (stuck: someone in the way)
    return Math.abs(dx) >= 1.6 ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  }
  function clickTarget(wx, wy) {
    const tx = Math.floor(wx / T),
      ty = Math.floor(wy / T);
    const q = people.find((n) => Math.abs(wx - n.px) < 10 && wy > n.py - 28 && wy < n.py + 5);
    if (q) return { tx: tileOf(q.px), ty: tileOf(q.py), person: q };
    const it = (map.items || []).find((i) => !i.hidden && i.x === tx && i.y === ty && !picked(i));
    if (it) return { tx, ty };
    if (
      map.signAt(tx, ty) ||
      (map.bells || []).some((b) => b.x === tx && b.y === ty) ||
      (map.wheels || []).some((b) => b.x === tx && b.y === ty) ||
      'tR'.includes(map.at(tx, ty))
    )
      return { tx, ty };
    return null;
  }
  function clickWalk(wx, wy) {
    const tx = Math.floor(wx / T),
      ty = Math.floor(wy / T),
      tgt = clickTarget(wx, wy),
      sx = tileOf(P.x),
      sy = tileOf(P.y - 3);
    const open = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && !blockedTile(x, y) && !personAt(x, y);
    const goals = new Map(); // "x,y" -> the way to face from there
    if (tgt) {
      for (const [d, [ddx, ddy]] of Object.entries(DIRV)) {
        for (const r of tgt.person?.D?.shop || tgt.person?.D?.heal ? [1, 2, 3] : [1, 2]) {
          const gx = tgt.tx - ddx * r,
            gy = tgt.ty - ddy * r;
          if (r > 1 && !Array.from({ length: r - 1 }, (_, k) => blockedTile(tgt.tx - ddx * (k + 1), tgt.ty - ddy * (k + 1))).every(Boolean))
            continue;
          /* (3: across the Mart's two-tile counter) */ if (open(gx, gy) || (gx === sx && gy === sy)) goals.set(`${gx},${gy}`, d);
        }
      }
    } else if (open(tx, ty) || map.warpAt(tx, ty)) goals.set(`${tx},${ty}`, null);
    if (!goals.size) return false;
    const prev = new Map([[`${sx},${sy}`, null]]),
      q = [[sx, sy]];
    let end = null;
    while (q.length && !end) {
      const [x, y] = q.shift();
      if (goals.has(`${x},${y}`)) {
        end = [x, y];
        break;
      }
      for (const [ddx, ddy] of Object.values(DIRV)) {
        const nx = x + ddx,
          ny = y + ddy,
          k = `${nx},${ny}`;
        if (prev.has(k)) continue;
        if (!(open(nx, ny) || (goals.has(k) && map.warpAt(nx, ny)))) continue;
        if (map.warpAt(nx, ny) && !goals.has(k)) continue;
        prev.set(k, `${x},${y}`);
        q.push([nx, ny]);
      }
    }
    if (!end) return false;
    const path = [];
    for (let k = `${end[0]},${end[1]}`; k; k = prev.get(k)) path.unshift(k.split(',').map(Number));
    auto = { path: path.length > 1 ? path.slice(1) : path, i: 0, face: goals.get(`${end[0]},${end[1]}`), act: !!tgt, still: 0 };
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
  const hasBadge = (n) => (save?.badges || []).some((id) => (W.GYMS?.[id]?.order || 0) === n);
  const canField = (f) => {
    if (!save) return false;
    if (save.flags['field:' + f]) return true;
    if (!Object.keys(save.bag || {}).some((k) => W.ITEMS?.[k]?.field === f || FIELD_ITEM[f] === k)) return false;
    if (FIELD_BADGE[f] && !hasBadge(FIELD_BADGE[f])) return false;
    if (FIELD_TYPE[f] && !save.party.some((p) => p.hp > 0 && roster?.[p.key]?.types?.includes(FIELD_TYPE[f]))) return false;
    return true;
  };
  const isLockedDoor = (x, y) =>
    (map.objects || []).some((o) => o.door != null && x === o.x + o.door && y === o.y + o.h - 1) && !map.warpAt(x, y);
  let fanOn = {}; // Corriden Gym: which fans run (map.fans / map.vents, web/adventure/maps.js)
  let vineOn = {}; // Fenmoor Gym: which vines are green (map.vines / map.bells)
  let poolHigh = {},
    poolLift = {}; // Saltreach Gym: which basins are full (map.pools / map.wheels), and how far each one's water has risen (0-1, drawn)
  // Thornwick Gym (map.stones / map.switches / map.fallTo, web/adventure/maps.js): the pressure stones that have opened their pits and
  // the switch-stones that have taken, kept in the save (<map>:stone<i>, <map>:switch<i>) while you are in the gym, on either floor and
  // over a reload; in through the front door they stand as Thorne left them (enter())
  const stoneOpen = (i) => !!save?.flags?.[`${map.id}:stone${i}`];
  const switchesDown = () => {
    let n = 0;
    while (map.switches && n < map.switches.length && save?.flags?.[`${map.id}:switch${n}`]) n++;
    return n;
  };
  const bridgeUp = () => !!map.switches && switchesDown() === map.switches.length;
  const pitOpenAt = (x, y) => {
    const i = map.pitTiles?.get(`${x},${y}`);
    return i != null && stoneOpen(i);
  };
  let bridgeLift = 0; // (how far the bridge has risen, 0-1, drawn)
  const laneDir = (tx, ty) => {
    const L = map.laneTiles?.get(`${tx},${ty}`);
    return L && fanOn[L.fan] ? L.dir : null;
  };
  let riding = false;
  const bikeOk = () => !map.indoor && !['cave', 'sky', 'underwater'].includes(map.biome); // (on the Bicycle: menu Use, useField)
  const cleared = new Set(); // small trees cut and boulders smashed (for this session: they are back next time the game is opened)
  let boulders = new Set(); // Strength boulders (map.boulders): where each stands now; back in place every time the map is entered
  const blockedTile = (tx, ty) => {
    const ch = map.at(tx, ty);
    if (boulders.has(`${tx},${ty}`)) return true;
    if (map.bridgeTiles?.has(`${tx},${ty}`) && !bridgeUp()) return true; // (Thornwick Gym: the bridge's deck lies sunk in the sand until the last switch-stone takes)
    if (ch === 'V') return !laneDir(tx, ty); // open sky: only a running fan's lane holds you
    if (map.pools && !map.poolStep(tileOf(P.x), tileOf(P.y), tx, ty, poolHigh) && !(tileOf(P.x) === tx && tileOf(P.y) === ty)) return true; // (Saltreach Gym: a drowned walkway, or a drop between the rim and a dry walkway)
    if (cleared.has(`${map.id}:${tx},${ty}`)) return !!personAt(tx, ty);
    if (WATER.has(ch)) return !P.surf && !HOOKS.frogWalk(map.id, tx, ty, save?.flags); // water: only while surfing (or on Sourmire's risen lily pads, hooks.js FROGS)
    if (P.surf && !WATER.has(ch) && 'VL'.includes(ch)) return true; // (from the water: onto any ground you could have surfed off, not open sky or a ledge; only sand, paths and open ground before, which left 22 waters on 13 maps you could surf into and never leave, Sourmire's south channel reported twice 2026-12-01/02: tools/advsurfexit.mjs)
    if (map.solid(tx, ty) || !!map.signAt(tx, ty)?.bump || isLockedDoor(tx, ty)) return true;
    if (itemAt(tx, ty) && !itemAt(tx, ty).hidden) return true;
    return !!personAt(tx, ty);
  };
  // people block by their body, not just their tile (from below the tile let you stand inside someone): 11 px each side, 13 above
  // their feet, 12 below, so two sprites never overlap
  const inBody = (x, y, n) => Math.abs(x - n.px) < 11 && y > n.py - 13 && y < n.py + 12;
  const personHit = (x, y) => people.some((n) => inBody(x, y, n) && Math.hypot(x - n.px, y - n.py) < Math.hypot(P.x - n.px, P.y - n.py)); // (stepping away from someone you overlap is always allowed)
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
    ].some(([a, b]) => blockedTile(tileOf(P.x + a), tileOf(P.y + b)));
  function unstick() {
    if (!P || !map || !feetBlocked()) return false;
    const x0 = tileOf(P.x),
      y0 = tileOf(P.y),
      seen = new Set([`${x0},${y0}`]),
      q = [[x0, y0]];
    while (q.length) {
      const [x, y] = q.shift();
      if (Math.abs(x - x0) + Math.abs(y - y0) > 8) continue;
      const cx = x * T + T / 2,
        cy = y * T + T - 3;
      if (!map.warpAt(x, y) && !blockedAt(cx, cy) && !people.some((n) => inBody(cx, cy, n))) {
        P.x = cx;
        P.y = cy;
        P.tile = [x, y];
        P.stuckT = 0;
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
          k = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || seen.has(k)) continue;
        seen.add(k);
        q.push([nx, ny]);
      }
    }
    return false;
  }
  // Route 8's steam vents (hooks.js STEAM): stand on one while it blasts and the steam throws you across the lava to the ledge (and back)
  function steamJump() {
    const tx = tileOf(P.x),
      ty = tileOf(P.y),
      v = HOOKS.steamVentAt(map.id, tx, ty);
    if (!v) {
      P.steamTold = null;
      return false;
    }
    if (!HOOKS.ventBlasting(v)) {
      if (HOOKS.ventRumbling(v) && P.steamTold !== 'rumble') {
        P.steamTold = 'rumble';
        shakeT = Math.max(shakeT, 4);
      }
      return false;
    }
    P.slide = null;
    P.moving = false;
    shakeT = Math.max(shakeT, 10);
    try {
      playSfx('e18_whoosh', 0.5);
    } catch {}
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        P.x = v.to[0] * T + T / 2;
        P.y = v.to[1] * T + T - 3;
        P.tile = [v.to[0], v.to[1]];
        P.face = v.face || 'down';
        followStep(true);
        persist();
      },
    };
    const lines = P.steamSeen
      ? ['WHOOSH!']
      : ['FWOOOSH! The vent blasts {player} high into the air...', '...and down on the far side of the lava!'];
    P.steamSeen = true;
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
      const B = HOOKS.BUOYS;
      busy = {
        kind: 'fade',
        t: 0,
        then: () => {
          const [x, y] = B.start;
          P.x = x * T + T / 2;
          P.y = y * T + T - 3;
          P.tile = [x, y];
          P.face = 'up';
          P.surf = true;
          P.slide = null;
          P.told = null;
          riding = false;
          followStep(true);
          game = { kind: 'buoy', map: map.id, f: 0, count: B.count, next: 0, of: B.buoys.length + 1, done };
        },
      };
    });
  }
  function endGame(r, lines) {
    const g = game;
    game = null;
    if (lines) say(lines);
    g.done(r);
  }
  function stepGame() {
    // a frame you could move in
    const g = game,
      B = HOOKS.BUOYS;
    if (map.id !== g.map || !P.surf) return endGame(null, ['{player} left the course. The race is off!']);
    if (g.count > 0) {
      if (--g.count % 50 === 0)
        try {
          uiBlip(g.count ? 0.6 : 1);
        } catch {}
      return;
    }
    g.f++;
    if (HOOKS.buoyReached(g.next, tileOf(P.x), tileOf(P.y))) {
      g.next++;
      g.hit = frame;
      try {
        uiBlip(0.8);
      } catch {}
      if (g.next === g.of) return endGame({ frames: g.f });
    }
    if (g.f > B.limit) endGame(null, ["Time's up! The race is over.", 'Talk to Marisol to try again.']);
  }
  function drawGameMarks() {
    // in the world: a ring round the next mark, and an arrow by the player pointing to it
    const m = HOOKS.buoyMark(game.next),
      mx = (m[0] + 0.5) * T,
      my = (m[1] + 0.5) * T,
      k = 0.5 + 0.5 * Math.sin(frame * 0.15);
    ctx.save();
    ctx.strokeStyle = `rgba(255,236,120,${0.55 + 0.4 * k})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, 13 + 3 * k, 0, Math.PI * 2);
    ctx.stroke();
    const a = Math.atan2(my - (P.y - 8), mx - P.x),
      d = Math.hypot(mx - P.x, my - (P.y - 8));
    if (d > 40) {
      ctx.translate(P.x + Math.cos(a) * 24, P.y - 8 + Math.sin(a) * 24);
      ctx.rotate(a);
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
    const box = (x, y, w, h) => {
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
      const g = game,
        B = HOOKS.BUOYS,
        left = B.limit - g.f;
      const TX = CW - 710; // (the clock stands in the top right, where the party's chips step away for the race: in the middle it hid the next buoy's ring when the buoy lay north. Round 4)
      box(TX - 230, 28, 460, 112);
      ctx.fillStyle = left < 600 && Math.floor(frame / 15) % 2 ? '#ff8a7a' : '#fff';
      ctx.font = 'bold 60px Nunito, sans-serif';
      ctx.fillText(HOOKS.raceTime(g.f), TX, 70);
      ctx.fillStyle = frame - (g.hit || -99) < 30 ? '#ffe878' : '#c8d0e8';
      ctx.font = 'bold 30px Nunito, sans-serif';
      ctx.fillText(g.next < B.buoys.length ? `Buoy ${g.next + 1} of ${B.buoys.length}` : 'Back through the gate!', TX, 118);
      if (g.count > 0 || g.f < 40) {
        const n = Math.ceil(g.count / 50),
          s = g.count > 0 ? String(n) : 'GO!',
          p = g.count > 0 ? (g.count % 50 || 50) / 50 : 1 - g.f / 40; // (p: 1 when a number shows, 0 when it goes)
        ctx.globalAlpha = Math.min(1, p * 4);
        ctx.font = `bold ${Math.round(250 + 60 * (1 - p))}px Nunito, sans-serif`;
        ctx.lineWidth = 16;
        ctx.strokeStyle = '#14182a';
        ctx.strokeText(s, CW / 2, CH * 0.27);
        ctx.fillStyle = g.count > 0 ? '#fff' : '#ffe878';
        ctx.fillText(s, CW / 2, CH * 0.27);
        /* (large and above the rider, not on their head. Round 4) */ ctx.globalAlpha = 1;
      }
    }
    if (gameCard && !game) {
      const c = gameCard,
        a = Math.min(1, c.t / 12, (330 - c.t) / 20),
        tier = HOOKS.BUOYS.tiers[c.tier],
        col = ['#ffd84a', '#d8e2f0', '#e09a5a'][c.tier] || '#9aa4bc'; // (about five seconds, over Marisol's words)
      if (++c.t > 330) gameCard = null;
      ctx.globalAlpha = Math.max(0, a);
      box(CW / 2 - 300, 150, 600, 230);
      ctx.fillStyle = '#c8d0e8';
      ctx.font = 'bold 30px Nunito, sans-serif';
      ctx.fillText('ROUTE 6 BUOY RACE', CW / 2, 192);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 76px Nunito, sans-serif';
      ctx.fillText(HOOKS.raceTime(c.frames), CW / 2, 262);
      ctx.fillStyle = col;
      ctx.font = 'bold 40px Nunito, sans-serif';
      ctx.fillText(tier ? `★ ${tier.name.toUpperCase()} ★` : 'NO MEDAL', CW / 2, c.best ? 318 : 330);
      if (c.best) {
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
    const C = HOOKS.CAT,
      n = personById('hook_cat');
    if (map.id !== C.map || !n) {
      catRun = null;
      return;
    }
    if (n.goal) return;
    const d = Math.hypot(n.px - P.x, n.py - P.y) / T,
      look = () => {
        const ax = P.x - n.px,
          ay = P.y - n.py;
        n.face = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : ay > 0 ? 'down' : 'up';
      };
    if (d > C.lost) {
      catRun = null;
      n.px = C.home[0] * T + T / 2;
      n.py = C.home[1] * T + T - 3;
      n.face = 'down';
      return say(['The Meowth gave up waiting and wandered back to its lane.']);
    }
    if (d > C.near + (catRun.i >= C.path.length ? 1 : 0)) return look();
    if (catRun.i >= C.path.length) {
      catRun = null;
      look();
      busy = { kind: 'wait' };
      Promise.resolve(hooks.run('catArrive')).finally(() => {
        if (save.flags?.['hook:cat']) people = people.filter((q) => q.id !== 'hook_cat');
        if (busy?.kind === 'wait') busy = null;
      });
      return;
    }
    const [x, y] = C.path[catRun.i++],
      gx = x * T + T / 2,
      gy = y * T + T - 3,
      ax = gx - n.px,
      ay = gy - n.py;
    n.goal = [gx, gy];
    n.sp = C.sp;
    n.face = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : ay > 0 ? 'down' : 'up';
  }
  function walk() {
    if (steamJump()) return;
    const under = laneDir(tileOf(P.x), tileOf(P.y)) || map.at(tileOf(P.x), tileOf(P.y));
    if (PUSH[under] && !(under === 'v' && !laneDir(tileOf(P.x), tileOf(P.y)))) {
      // (a 'v' tile is Cinderhorn's and Highcrest's ground, not a belt: it carried you south)   // carried along: no steering until the lane ends or something stops you
      const [dx, dy] = PUSH[under],
        sp = 1.8,
        nx = P.x + dx * sp,
        ny = P.y + dy * sp;
      if (!blockedAt(nx, ny)) {
        P.x = nx;
        P.y = ny;
        P.moving = true;
        P.dist += sp;
        P.face = dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down';
        afterMove();
        return;
      }
    }
    const onIce = under === 'i';
    if (onIce && P.slide) {
      // sliding on ice: no steering until it ends
      const sx = P.x + P.slide.x * 2.2,
        sy = P.y + P.slide.y * 2.2;
      if (!blockedAt(sx, sy)) {
        P.x = sx;
        P.y = sy;
        P.moving = true;
        P.dist += 2.2;
        const t = [tileOf(P.x), tileOf(P.y)];
        if (t[0] !== P.tile[0] || t[1] !== P.tile[1]) {
          P.tile = t;
          const w = map.warpAt(t[0], t[1]);
          if (w) {
            P.slide = null;
            return warpTo(w.to, w.tx, w.ty, w.face);
          }
        }
        return;
      }
      P.slide = null;
    }
    if (!onIce) P.slide = null;
    const v = wish();
    P.moving = false;
    if (!v) return;
    if (onIce && !P.slide) {
      const ax = Math.abs(v.x) > Math.abs(v.y);
      P.slide = ax ? { x: Math.sign(v.x), y: 0 } : { x: 0, y: Math.sign(v.y) };
    }
    const bike = save.bag?.bicycle > 0 && bikeOk();
    if (riding && (!bike || P.surf)) riding = false; // (off the bike indoors, in a cave, on the water)   // (the Bicycle: running is twice as fast outdoors)
    const sp =
      (P.surf ? SURF : riding && bike ? RUN * 1.6 : wantRun() ? (bike ? RUN * 1.6 : RUN) : WALK) * Math.min(1, Math.hypot(v.x, v.y)); // (riding: Use the Bicycle in the bag; Discord 2026-12-02, TheSwift: the bike seemed not to work, it only sped up a held Run)
    P.face = Math.abs(v.x) > Math.abs(v.y) * 1.05 ? (v.x > 0 ? 'right' : 'left') : v.y > 0 ? 'down' : 'up';
    // off an edge: the next map (map.north/south/east/west), or lines saying why not
    // (the feet's box, not the foot point, meets the edge: with the point the box hit the border first and no edge was ever crossed on foot)
    const fy = P.y + v.y * sp,
      fx = P.x + v.x * sp;
    const edge =
      v.y < 0 && fy - FOOT.up < 1
        ? 'north'
        : v.y > 0 && fy + FOOT.down > map.h * T - 1
          ? 'south'
          : v.x < 0 && fx - FOOT.w < 1
            ? 'west'
            : v.x > 0 && fx + FOOT.w > map.w * T - 1
              ? 'east'
              : null;
    if (edge && map[edge]) {
      const E = map[edge];
      if (Array.isArray(E)) {
        if (P.told !== edge) {
          P.told = edge;
          say(E);
        }
        return;
      }
      if (E.needStarter && !save.starter) {
        noPokemon();
        return;
      } // (the road out of town: not without a Pokémon)
      // an edge that needs something: a field move (the Sky Saddle off Mistral's cliff) or badges (the Victory Road gate)
      const lacks = (E.needs && !canField(E.needs)) || (E.badges && (save.badges?.length || 0) < E.badges);
      if (lacks) {
        if (P.told !== edge) {
          P.told = edge;
          say(E.lines || ["You can't go that way yet."]);
        }
        return;
      }
      if (E.beaten && [].concat(E.beaten).some((id) => !save.beaten?.[id])) {
        if (P.told !== edge) {
          P.told = edge;
          say(E.notYet || ["You can't go that way yet."]);
        }
        return;
      } // (an edge after a battle: Wren before the Cloudway)
      if (capped(E.to)) {
        if (P.told !== edge) {
          P.told = edge;
          capSay();
        }
        return;
      } // (the playtest's cap)
      return goEdge(edge, E);
    }
    const ox = P.x,
      oy = P.y;
    const nx = P.x + v.x * sp;
    if (!blockedAt(nx, P.y)) P.x = nx;
    else if (!v.y) nudge('y', Math.sign(v.x), sp);
    const ny = P.y + v.y * sp;
    if (!blockedAt(P.x, ny)) P.y = ny;
    else if (!v.x) nudge('x', Math.sign(v.y), sp);
    const moved = Math.hypot(P.x - ox, P.y - oy);
    P.moving = moved > 0.05;
    P.dist += moved;
    distSinceSave += moved;
    P.stuckT = P.moving ? 0 : (P.stuckT || 0) + 1;
    if (P.stuckT > 60 && feetBlocked()) unstick();
    if (!P.moving) {
      const [dx, dy] = DIRV[P.face],
        tx = tileOf(P.x + dx * (FOOT.w + 3)),
        ty = tileOf(P.y + dy * (dy < 0 ? FOOT.up + 3 : FOOT.down + 3)),
        ch = map.at(tx, ty),
        s = map.signAt(tx, ty);
      if (s && isLockedDoor(tx, ty) && P.told !== `${tx},${ty}`) {
        P.told = `${tx},${ty}`;
        say(s.text);
      } else if (WATER.has(ch) && !P.surf && P.told !== 'water') {
        P.told = 'water';
        if (canField('surf') && healthy().length) {
          busy = { kind: 'wait' };
          yesNo('The water is calm and deep. Surf on it?').then((y) => {
            busy = null;
            if (y) {
              P.surf = true;
              P.x += dx * 12;
              P.y += dy * 12;
            }
          });
        }
      } else if (ch === 'L' && dy > 0) {
        P.y += T + 4;
        P.dist += 16;
      } // a ledge: hop down
      else if (boulders.has(`${tx},${ty}`)) {
        // Strength: lean on a boulder a moment and it moves (the Smash Glove with the Thicket Badge)
        if (!canField('smash')) {
          if (P.told !== 'boulder') {
            P.told = 'boulder';
            say(['A huge boulder. If only you were strong enough to push it...']);
          }
        } else if (++P.pushT > 14) {
          P.pushT = 0;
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
      P.told === 'water'
        ? moved > 0 && !WATER.has(map.at(tileOf(P.x + DIRV[P.face][0] * 10), tileOf(P.y + DIRV[P.face][1] * 8)))
        : (P.told && !String(P.told).match(/^(north|south|east|west)$/)) ||
          (P.told && moved > 0 && P.y > 20 && P.y < map.h * T - 20 && P.x > 20 && P.x < map.w * T - 20)
    )
      P.told = null;
    const t = [tileOf(P.x), tileOf(P.y)];
    if (t[0] !== P.tile[0] || t[1] !== P.tile[1]) {
      P.tile = t;
      save.steps++;
      if (save.repel > 0 && !--save.repel) {
        persist();
        say(["The Repel's effect wore off."]);
      }
      if (P.padLock && P.padLock !== `${t[0]},${t[1]}`) P.padLock = null;
      if (P.surf && !WATER.has(map.at(t[0], t[1]))) P.surf = false; // stepped ashore
      ventSwitch(t);
      stageStep(t);
      stoneStep(t);
      if (vineSnap(t)) return;
      if (padAt(t)) return;
      const w = map.warpAt(t[0], t[1]);
      if (
        w &&
        ((w.needs && !canField(w.needs)) ||
          (w.badges && (save.badges?.length || 0) < w.badges) ||
          (w.beaten && [].concat(w.beaten).some((id) => !save.beaten?.[id])) ||
          (w.flag && !save.flags?.[w.flag]))
      ) {
        P.y -= DIRV[P.face][1] * 6;
        P.x -= DIRV[P.face][0] * 6;
        return say(w.lines || ["You can't go that way yet."]);
      }
      if (w && (w.mound || w.ladder)) {
        try {
          playSfx(w.mound ? 'aa12pc_lift_rumble' : 'e18_whoosh', 0.4);
        } catch {}
        setTimeout(
          () =>
            say(
              w.mound
                ? ['{player} burrowed into the dig mound... and came up through the sand on a ledge above!']
                : ["{player} climbed Dale's rope ladder up to the ledge above!"],
            ),
          500,
        );
      } // (Thornwick Gym: a dig mound lifts you to a fixed spot above)
      if (w) return warpTo(w.to, w.tx, w.ty, w.face);
      if (map.at(t[0], t[1]) === 'h' && P.surf && !game && canField('dive') && map.dive) {
        busy = { kind: 'wait' };
        yesNo('The sea is dark and deep here. Dive?').then((y) => {
          busy = null;
          if (y) {
            const dk = (MAPS[map.dive.to]?.scaledBy || 1) / (map.scaledBy || 1);
            warpTo(map.dive.to, map.dive.tx ?? Math.floor(t[0] * dk), map.dive.ty ?? Math.floor(t[1] * dk), 'down');
          }
        });
        return;
      } // (dk: Route 6 is spaced out 1.25x, the reef below is not: the same spot, in the reef's tiles)
      if (!game && sight()) return; // (no trainer spots you mid-race)
      const rs = hooks.stepAt(map, t[0], t[1]);
      if (rs && !P.surf) {
        busy = { kind: 'wait' };
        Promise.resolve(hooks.step(rs)).finally(() => {
          if (busy?.kind === 'wait') busy = null;
        });
        return;
      } // (the mushroom ring: stepping in runs it, hookrun.js)
    }
    const kind = game ? null : P.surf ? 'surf' : ENC_TILE[map.at(t[0], t[1])]; // (no wild Pokémon mid-race)
    if (ventCheck()) return;
    if (kind && map.area) {
      grassDist += moved;
      if (grassDist >= GRASS_STEP) {
        grassDist -= GRASS_STEP;
        grassSteps++;
        if (!save.party.length && kind === 'grass') return noPokemon();
        const A = W.AREAS?.[map.area],
          mirror = kind === 'grass' && HOOKS.mirrorOn(save.flags, map.id),
          rate = (A?.rate ?? 0.1) * (mirror ? HOOKS.RING.rate : 1); // (mirror: Glimmer Glade's mirror side, hooks.js RING)
        if (silent()) {
          if (!silentTold) {
            silentTold = true;
            return say(W.SILENT[map.area].lines);
          }
        } else if (
          A?.[kind]?.length &&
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
  function ventCheck() {
    if (map.fallTo && !busy && (map.at(tileOf(P.x), tileOf(P.y)) === '%' || pitOpenAt(tileOf(P.x), tileOf(P.y))))
      return sinkFall(tileOf(P.x), tileOf(P.y)); // (Thornwick Gym: down to the floor below)
    const trap = map.at(tileOf(P.x), tileOf(P.y)) === '%'; // a snapping vine (Fenmoor) or swirling sand (Thornwick): down and back to the door
    if ((!trap && !ventHot(tileOf(P.x), tileOf(P.y))) || busy) return false;
    // the soft fail (POST_GYM3.md section 4): back to the start of the stage you are in, else to the door
    const st = stageAt(tileOf(P.x), tileOf(P.y)),
      door = (map.warps || []).find((w) => map.at(w.x, w.y) === 'D'),
      to = st ? st.start : door && [door.x, door.y - 1];
    P.slide = null;
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        if (to) {
          P.x = to[0] * T + T / 2;
          P.y = to[1] * T + T - 3;
          P.tile = [to[0], to[1]];
          P.face = 'up';
          followStep(true);
        }
      },
    };
    setTimeout(
      () =>
        say(
          trap
            ? map.trapLines || ['Whoa! You fell through to the floor below!']
            : st
              ? ['Ouch! The flames pushed you back!']
              : ['Ouch! The flames pushed you back to the door!'],
        ),
      500,
    );
    return true;
  }
  // a gym's stages: the one a tile is in, and the furthest reached (a save flag, for the guide's hints)
  const stageAt = (x, y) => (map.stages || []).find((st) => x >= st.x && x < st.x + st.w && y >= st.y && y < st.y + st.h) || null;
  const stageReached = () => +(save?.flags?.['stage:' + map.id] || 0);
  function stageStep([x, y]) {
    if (!map.stages) return;
    const i = map.stages.indexOf(stageAt(x, y));
    if (i > 0 && i > stageReached()) {
      save.flags['stage:' + map.id] = i;
      persist();
    }
  }
  function afterMove() {
    const t = [tileOf(P.x), tileOf(P.y)];
    if (t[0] === P.tile[0] && t[1] === P.tile[1]) return;
    P.tile = t;
    stageStep(t);
    const w = map.warpAt(t[0], t[1]);
    if (w) return warpTo(w.to, w.tx, w.ty, w.face);
    ventSwitch(t);
    padAt(t);
    sight();
  }
  // Fenmoor Gym (map.vines, web/adventure/maps.js): a brown vine snaps under you and you drop to the same spot on the floor below
  function vineSnap([tx, ty]) {
    const v = map.vineTiles?.get(`${tx},${ty}`);
    if (!v || vineOn[v] || busy) return false;
    const to = map.fallTo,
      lines = map.fallLines || ['SNAP! The vine gave way!'];
    P.slide = null;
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
    P.slide = null;
    P.sink = frame;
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
    const si = (map.stones || []).findIndex((q) => q.x === tx && q.y === ty);
    if (si >= 0) {
      if (stoneOpen(si)) return;
      save.flags[`${map.id}:stone${si}`] = true;
      map.stones[si].opened = frame;
      shakeT = Math.max(shakeT, 14);
      persist();
      try {
        playSfx('og11_thud', 0.5);
        setTimeout(() => playSfx('ap28mb_rc_crumble', 0.45), 350);
      } catch {}
      say(['Clunk! The plain stone sank under your feet...', 'Somewhere in the gym, the sand began to swirl!']);
      return;
    }
    const k = (map.switches || []).findIndex((q) => q.x === tx && q.y === ty),
      n = switchesDown();
    if (k < 0 || k < n) return;
    try {
      playSfx('og11_thud', 0.5);
    } catch {}
    const SW = map.switchText; // (Ironvale Gym: blue plates and a drawbridge, map.switchText; Thornwick's switch-stones otherwise)
    if (k > n) {
      map.switches[k].bounced = frame;
      say([
        SW ? `Click... Plate ${SW.marks[k]} ${SW.bounce}.` : `Clunk... The stone with ${MARKS[k]} sank, then rose right back up.`,
        'It must not be its turn yet.',
      ]);
      return;
    }
    save.flags[`${map.id}:switch${k}`] = true;
    map.switches[k].pressed = frame;
    shakeT = Math.max(shakeT, 8);
    persist();
    const took = SW ? `Click! Plate ${SW.marks[k]} ${SW.stay}.` : `Clunk! The stone with ${MARKS[k]} sank into the ledge and stayed down.`;
    if (k < map.switches.length - 1) return say([took, `(${k + 1} of ${map.switches.length})`]);
    shakeT = Math.max(shakeT, 40);
    try {
      setTimeout(() => playSfx('d18th_rock_rise', 0.6), 300);
    } catch {}
    say([took, SW ? SW.last : 'RUMBLE... The stone bridge rose up out of the sand!']);
  }
  // a bell flower (map.bells): ringing it swaps the colours of the vines it names
  function ringBell(b) {
    for (const v of b.swap) vineOn[v] = !vineOn[v];
    b.rang = frame;
    shakeT = Math.max(shakeT, 6);
    try {
      playSfx('e18_chime', 0.5);
    } catch {}
  }
  // a sluice wheel (Saltreach Gym, map.wheels): turning it fills the basins it names that are low and drains the ones that are high
  function turnWheel(w) {
    for (const p of w.pools) poolHigh[p] = !poolHigh[p];
    w.turned = frame;
    shakeT = Math.max(shakeT, 8);
    try {
      playSfx('og11_thud', 0.4);
    } catch {}
    say([
      `{player} turned the ${w.great ? 'great valve' : 'sluice wheel'}!`,
      ...w.pools.map((p) => `The ${p} basin ${poolHigh[p] ? 'is filling up to the brim!' : 'is draining away!'}`),
    ]);
  }
  // a vent in the clouds (map.vents): stepping on it flips the fans it points at
  function ventSwitch([tx, ty]) {
    const v = (map.vents || []).find((q) => q.x === tx && q.y === ty);
    if (!v) return;
    for (const f of v.flip) fanOn[f] = !fanOn[f];
    shakeT = Math.max(shakeT, 10);
    try {
      playSfx('aa12pb_sky_boom', 0.25);
    } catch {}
  }
  // a teleport pad (map.pads [{ x, y, tx, ty }]): a flash and you stand on its partner
  function padAt([tx, ty]) {
    const pd = (map.pads || []).find((q) => q.x === tx && q.y === ty);
    if (!pd || P.padLock === `${tx},${ty}`) return false;
    busy = {
      kind: 'fade',
      t: 0,
      then: () => {
        P.x = pd.tx * T + T / 2;
        P.y = pd.ty * T + T - 3;
        P.tile = [pd.tx, pd.ty];
        P.padLock = `${pd.tx},${pd.ty}`;
        followStep(true);
      },
    };
    return true;
  }
  function nudge(axis, dir, sp) {
    for (const s of [1, -1])
      for (let k = 1; k <= 6; k++) {
        const x = axis === 'y' ? P.x + dir * sp : P.x + s * k,
          y = axis === 'y' ? P.y + s * k : P.y + dir * sp;
        if (!blockedAt(x, y)) {
          if (axis === 'y') P.y += s * Math.min(sp, 1);
          else P.x += s * Math.min(sp, 1);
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
  function goEdge(edge, E) {
    // walk off one edge onto the matching edge of the next map
    const N = MAPS[E.to];
    if (!N) return;
    const tx = tileOf(P.x),
      ty = tileOf(P.y);
    let nx = edge === 'east' ? 0 : edge === 'west' ? N.w - 1 : Math.max(0, Math.min(N.w - 1, tx + (E.dx || 0)));
    let ny = edge === 'south' ? 0 : edge === 'north' ? N.h - 1 : Math.max(0, Math.min(N.h - 1, ty + (E.dy || 0)));
    // (a wider opening on this side than on the next map's, e.g. a spaced-out map beside one that isn't: land on the nearest
    // open tile of the next map's edge, however far along it is, never inside a tree)
    const bad = (x, y) => N.solid(x, y) || (WATER.has(N.at(x, y)) && !P.surf); // (never into water on foot: Rustvein's west edge landed in Ironvale's river with no way ashore, found by the playthrough 2026-11-30)
    if (bad(nx, ny)) {
      const along = edge === 'north' || edge === 'south',
        n = along ? N.w : N.h,
        at = along ? nx : ny;
      for (let d = 1; d < n; d++) {
        const a = at - d,
          b = at + d;
        if (a >= 0 && !bad(along ? a : nx, along ? ny : a)) {
          if (along) nx = a;
          else ny = a;
          break;
        }
        if (b < n && !bad(along ? b : nx, along ? ny : b)) {
          if (along) nx = b;
          else ny = b;
          break;
        }
      }
    }
    warpTo(E.to, nx, ny, P.face);
  }
  const healthy = () => (save?.party || []).filter((p) => p.hp > 0);

  // ---------------------------------------------------------------- talking, trainers, scenes
  function interact() {
    const [dx, dy] = DIRV[P.face],
      tx = tileOf(P.x + dx * 11),
      ty = tileOf(P.y - 3 + dy * 11);
    // the nearest person in front of you by body, not by tile: people block by their body (11 px each side, 13 above, 12 below), so
    // you stop 22-25 px away, and a tile test a fixed 11 px ahead missed them whenever a tile edge fell in between (often side-on, or a
    // wanderer between tiles): A did nothing
    const ahead = people
      .map((q) => {
        const ax = q.px - P.x,
          ay = q.py - P.y,
          along = ax * dx + ay * dy,
          across = Math.abs(ax * dy) + Math.abs(ay * dx);
        return { q, along, across };
      })
      .filter((o) => o.along > 2 && o.along < 31 && o.across < 16)
      .sort((a, b) => a.along - b.along)[0]?.q;
    const far = personAt(tileOf(P.x + dx * 43), tileOf(P.y - 3 + dy * 43)); // (a clerk or nurse behind a two-tile-deep counter: the Mart's)
    const n =
      ahead ||
      personAt(tx, ty) ||
      personAt(tileOf(P.x + dx * 27), tileOf(P.y - 3 + dy * 27)) ||
      (far?.D?.shop || far?.D?.heal || far?.D?.bpShop || far?.D?.frontier ? far : null); // (across a counter; the Frontier's desks too)
    if (n?.wildMon) return void touchWild(n);
    if (n) return talk(n);
    const it = itemAt(tx, ty) || itemAt(tileOf(P.x), tileOf(P.y));
    if (it) {
      busy = { kind: 'wait' };
      sendMsg({ t: 'advPickup', id: pickId(it), item: it.item, n: it.n || 1 });
      waitSave().then(() => {
        busy = null;
        if (picked(it))
          gotItem(it.item, it.n || 1, `{player} found ${W.ITEMS?.[it.item]?.name || it.item}${(it.n || 1) > 1 ? ` ×${it.n}` : ''}!`);
      });
      return;
    }
    if (follow.key && Math.hypot(follow.x - (P.x + dx * 12), follow.y - (P.y + dy * 12)) < 10) {
      const p = (save.party || []).find((q) => q.key === follow.key);
      return say([
        [
          `${monName(p)} is happy to be walking with you!`,
          `${monName(p)} sniffs the air. It looks excited!`,
          `${monName(p)} gives you a big smile.`,
          `${monName(p)} is keeping a close eye on the tall grass.`,
        ][Math.floor(Math.random() * 4)],
      ]);
    }
    const hs = hooks.spotAt(map, tx, ty);
    if (hs) {
      busy = { kind: 'wait' };
      Promise.resolve(hooks.spot(hs)).finally(() => {
        if (busy?.kind === 'wait') busy = null;
      });
      return;
    } // (an area hook: hookrun.js)
    const bl = (map.bells || []).find((b) => b.x === tx && b.y === ty);
    if (bl) return ringBell(bl);
    const wh = (map.wheels || []).find((b) => b.x === tx && b.y === ty);
    if (wh) return turnWheel(wh);
    const s = map.signAt(tx, ty);
    if (s) {
      if (s.berry) return berryTree(s);
      if (s.heal) return homeHeal(s);
      if (s.pc) return pcBox(s);
      if (s.pylon) return pylonSign(s);
      return say(s.text);
    }
    const ch = map.at(tx, ty),
      key = `${map.id}:${tx},${ty}`;
    if ('wqh'.includes(ch) && !P.surf && map.biome !== 'underwater' && (W.SIDE?.RODS || []).some((r) => save.bag?.[r] > 0)) return fish();
    if ((ch === 't' || ch === 'R') && !cleared.has(key)) {
      const f = ch === 't' ? 'cut' : 'smash',
        what = ch === 't' ? 'This tree looks like it can be cut down.' : 'A big boulder. It looks like it could be smashed.';
      if (!canField(f))
        return say([what, ch === 't' ? 'If only you had something sharp, like a Leaf Cutter...' : 'If only you had a Smash Glove...']);
      busy = { kind: 'wait' };
      yesNo(`${what} Use the ${ch === 't' ? 'Leaf Cutter' : 'Smash Glove'}?`).then((y) => {
        busy = null;
        if (y) {
          cleared.add(key);
          art.items = art.items.filter((o) => !(o.tile === key));
        }
      });
    }
  }
  // lines that change with the story (docs/adventure/WORLD_LIFE.md): D.says [{ if: { badges, flag, not, beaten, has }, lines }],
  // the last entry that matches wins; a show-me quest's need (D.give.need: { mon | type }) is checked against the party
  const meets = (c) =>
    !c ||
    ((c.badges == null || (save.badges?.length || 0) >= c.badges) &&
      (!c.flag || save.flags?.[c.flag]) &&
      (!c.not || !save.flags?.[c.not]) &&
      (!c.beaten || save.beaten?.[c.beaten]) &&
      (!c.has || save.bag?.[c.has] > 0) &&
      (!c.undone || threadUndone(save.flags, c.undone)) &&
      (!c.symbol || hasSymbol())); // (undone: 'pylons' | 'stones' | 'caravan' still unfinished: rumours, secrets.js)
  const hasSymbol = () => Object.keys(save?.flags || {}).some((k) => k.startsWith('symbol:')); // (a Frontier symbol: server/frontier.mjs)
  const sayFor = (D) => {
    let L = D.lines;
    for (const x of D.says || []) if (meets(x.if)) L = x.lines;
    return L;
  };
  const hasNeed = (need) =>
    !need ||
    (((!need.mon && !need.type) ||
      (save.party || []).some(
        (p) =>
          (need.mon && (p.key === need.mon || p.key.replace(/[A-Z].*$/, '') === need.mon)) ||
          (need.type && roster?.[p.key]?.types?.includes(need.type)),
      )) &&
      (!need.beaten || !!save.beaten?.[need.beaten]) &&
      (!need.item || save.bag?.[need.item] > 0) &&
      (!need.symbol || hasSymbol())); // (also: a trainer beaten first, an item carried)
  async function talk(n) {
    n.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[P.face];
    const D = n.D,
      who = n.trainer ? `${D.cls || ''} ${D.name || ''}`.trim() : D.name || null;
    busy = { kind: 'wait' };
    try {
      if (n.trainer) {
        // after the Hall of Fame, a gym leader offers a rematch with a far stronger team (POST_GYM3.md step 11)
        // and the Elite Four and the Champion again, in order, ten levels up (the server keeps the round)
        const LEAGUE = ['elite_petra', 'elite_morrow', 'elite_bryn', 'elite_ottilie', 'champion_calder'],
          li = LEAGUE.indexOf(n.id);
        if (save.beaten[n.id] && save.flags.hallOfFame && li >= 0) {
          if (save.flags['league2:' + n.id]) {
            await sayP(D.after || ['Go on. The next room is waiting.'], who);
            return;
          }
          if (LEAGUE.slice(0, li).some((id) => !save.flags['league2:' + id])) {
            await sayP(
              [
                li === 4
                  ? 'A Champion faces the Elite Four first. Every time.'
                  : 'The League is fought in order, Champion. Start with Petra.',
              ],
              who,
            );
            return;
          }
          await sayP(
            [
              li === 4 ? 'You came back through all four of them. Good.' : 'Back again, Champion? We have trained since you passed.',
              'This time, we hold nothing back.',
            ],
            who,
          );
          if (await yesNo('Battle again?')) {
            await sayP(D.before || ['Here I come!'], who);
            if (!healthy().length) {
              await sayP(['...You have no Pokémon that can fight! Come back later.'], who);
              return;
            }
            persist();
            busy = { kind: 'flash', t: 0, trainer: n.id, rematch: true, asked: false };
          }
          return;
        }
        // any other beaten trainer, from Gym 3 on: again, as often as you like, once you have left and come back (web/adventure/rematch.js)
        const tier = tierOf(save),
          leader = Object.values(W.GYMS || {}).some((g) => g.leader === n.id);
        if (save.beaten[n.id] && tier >= 1 && li < 0 && !D.partner) {
          if (foughtHere.has(n.id)) {
            await sayP([...(D.after || D.lose || ['...']).slice(0, 1), "Let me rest up. Come back another time and we'll go again!"], who);
            return;
          }
          const hi =
            tier === 4 && leader
              ? ["The Champion, back in my gym! I've been training too.", "How about it? A rematch, with everything I've got?"]
              : leader
                ? ['Back for another go? My team has grown since our last battle.', 'Want to see?']
                : [`Hey, it's you again! My team is ${TIER_NAME[tier]} now.`, 'How about a rematch?'];
          await sayP(hi, who);
          if (await yesNo('Battle again?')) {
            await sayP(D.before || ['Here I come!'], who);
            if (!healthy().length) {
              await sayP(['...You have no Pokémon that can fight! Come back later.'], who);
              return;
            }
            foughtHere.add(n.id);
            persist();
            busy = { kind: 'flash', t: 0, trainer: n.id, rematch: true, asked: false };
          }
          return;
        }
        if (save.beaten[n.id]) await sayP(D.after || D.lose || ['...'], who);
        else await trainerBattle(n);
        return;
      }
      if (n.scene) {
        busy = null;
        await runScene(n.scene, n);
        return;
      }
      if (n.legend) {
        await sayP(n.lines || [`${nameOf(n.legend.key)} looks at you. The air crackles with power!`], null);
        if (!healthy().length) {
          await sayP(['...But your Pokémon are in no shape to battle.']);
          return;
        }
        busy = null;
        persist();
        busy = { kind: 'flash', t: 0, legend: n.id, asked: false };
        return;
      }
      if (D.heal) {
        await sayP(sayFor(D) || ['Welcome to the Pokémon Center!', 'Shall I heal your Pokémon?'], who);
        const was = partySnap();
        sendMsg({ t: 'advHeal', at: { map: map.id, x: tileOf(P.x), y: tileOf(P.y) } });
        await waitSave();
        const off = healCard(was);
        areaJingle('heal');
        await off.done;
        await sayP(['Your Pokémon are fighting fit!', 'We hope to see you again!'], who);
        off();
        return;
      }
      if (D.shop) {
        await sayP(D.lines || ['Welcome! How may I help you?'], who);
        await ensureMenu();
        if (menu?.shop) await menu.shop(D.shop);
        else toast('The shop is not open yet.');
        return;
      }
      // the Battle Frontier on Farwind Isle (server/frontier.mjs): the ferry both ways, the Tower's desk, the Exchange (BP)
      if (D.ferry) {
        await sayP(sayFor(D), who);
        if (D.ferry.need && !save.flags?.[D.ferry.need]) return;
        if (!(await yesNo(D.ferry.ask || 'Set sail?'))) return;
        const to = MAPS[D.ferry.to],
          at = to?.npcs?.find((x) => x.id === D.ferry.at);
        if (!to) return;
        await sayP(['All aboard! The sails fill with wind...']);
        busy = null;
        warpTo(to.id, at ? at.x - 1 : (to.fly?.x ?? 1), at ? at.y : (to.fly?.y ?? 1), 'left');
        return;
      }
      if (D.frontier) {
        await towerDesk(who, D.frontier);
        return;
      }
      if (D.bpShop) {
        await sayP(D.lines || ['Welcome to the Exchange!'], who);
        await ensureMenu();
        if (menu?.shop) await menu.shop(D.bpShop, { bp: true });
        return;
      }
      if (D.hook) return await hooks.npc(n, who); // (an area hook's person: hookrun.js)
      if (D.tutor) return await tutor(n, who);
      if (D.daycare) return await daycare(n, who);
      if (n.stageLines?.length) {
        await sayP(n.stageLines[Math.min(stageReached(), n.stageLines.length - 1)], who);
        return;
      } // (a gym guide: a hint for the stage you have reached)
      const gave = D.give && save.flags['gift:' + (D.give.flag || n.id)];
      await sayP(gave && D.after ? sayFor({ lines: D.after, says: D.afterSays }) : sayFor(D) || ['...'], who); // (afterSays: story lines once the gift is given)
      if (D.give && !gave && !hasNeed(D.give.need)) {
        if (D.need) await sayP(D.need, who);
        return;
      }
      if (D.give && !gave) {
        sendMsg({ t: 'advTalk', npc: n.id });
        await waitSave();
        if (!save.flags['gift:' + (D.give.flag || n.id)]) return;
        const g = D.give,
          got = g.item
            ? `${W.ITEMS?.[g.item]?.name || g.item}${(g.n || 1) > 1 ? ` ×${g.n}` : ''}`
            : g.mon
              ? nameOf(g.mon.key)
              : g.money
                ? `₽${g.money}`
                : '';
        if (g.item) await gotItem(g.item, g.n || 1, `{player} received ${got}!`);
        else {
          areaJingle('item');
          await sayP([`{player} received ${got}!`]);
        }
        if (D.giveScene) await runScene(D.giveScene, n);
        else if (D.after) await sayP(D.after, who); // (a gift with its own scene: the Smash Glove)
      }
    } finally {
      if (busy?.kind === 'wait') busy = null;
    }
  }
  async function tutor(n, who) {
    const D = n.D,
      TU = D.tutor;
    await sayP(D.lines || ['I can teach your Pokémon a move!'], who);
    const opts = TU.moves.map((id) => ({ label: moveName(id), sub: TU.price ? `₽${TU.price}` : 'Free' }));
    opts.push({ label: 'No thanks' });
    const i = await choose(opts, 'Teach which move?');
    if (i == null || i >= TU.moves.length) return;
    const mv = TU.moves[i],
      fits = save.party.filter((p) => roster?.[p.key]?.pool?.some((x) => x.id === mv) && !p.moves.includes(mv));
    if (!fits.length) {
      await sayP(["None of your Pokémon can learn that one, I'm afraid."], who);
      return;
    }
    const j = await choose(
      fits.map((p) => ({ label: monName(p), sub: `Lv. ${p.level}`, icon: p.key })),
      'Teach which Pokémon?',
    );
    if (j == null) return;
    const mon = fits[j];
    let forget = null;
    if (mon.moves.length >= 4) {
      forget = await pickForget(mon, mv);
      if (forget == null) return;
    }
    sendMsg({ t: 'advTutor', npc: n.id, move: mv, id: mon.id, forget });
    await waitSave();
    await sayP([`${monName(mon)} learned ${moveName(mv)}!`]);
  }
  async function pickForget(mon, mv) {
    await ensureMenu();
    if (menu?.forgetMove) return menu.forgetMove(mon, mv);
    await sayP([`${monName(mon)} wants to learn ${moveName(mv)}, but it already knows four moves.`]);
    const k = await choose(
      [...mon.moves.map((id) => ({ label: moveName(id) })), { label: `Don't learn ${moveName(mv)}` }],
      'Forget which move?',
    );
    return k == null || k >= 4 ? null : k;
  }
  // a trainer sees the player: "!", walks up, talks, battles
  function sight() {
    for (const n of people) {
      if (!n.trainer || save.beaten[n.id] || n.walking || (n.D.needsBeaten && [].concat(n.D.needsBeaten).some((id) => !save.beaten[id])))
        continue; // (a boss after another waits: talk to it for its line)
      const [dx, dy] = DIRV[n.face],
        tx = tileOf(P.x),
        ty = tileOf(P.y),
        nx = tileOf(n.px),
        ny = tileOf(n.py),
        R = n.D.sight ?? 3;
      const Wd = n.wide ?? n.D.wide ?? 0; // (wide: the rows either side count too, for a trainer holding a gate wider than one row: Wren in Corriden)
      const along = dx
        ? Math.abs(ty - ny) <= Wd && Math.sign(tx - nx) === dx
          ? Math.abs(tx - nx)
          : 0
        : Math.abs(tx - nx) <= Wd && Math.sign(ty - ny) === dy
          ? Math.abs(ty - ny)
          : 0;
      if (!along || along > R) continue;
      let clear = true;
      for (let k = 1; k < along; k++) if (map.solid(nx + dx * k, ny + dy * k)) clear = false;
      if (!clear) continue;
      busy = { kind: 'wait' };
      P.moving = false;
      (async () => {
        await emote(n, '!', 50);
        // where the trainer stops: the first tile clear of the player's feet, not just the tile next to their centre (Discord 2026-12-01
        // "Bug Lock": with the feet near that edge the trainer stopped on a tile the feet's box reached into, and every step was blocked)
        const ft = dx > 0 ? tileOf(P.x - FOOT.w) : dx < 0 ? tileOf(P.x + FOOT.w) : dy > 0 ? tileOf(P.y - FOOT.up) : tileOf(P.y + FOOT.down);
        const sx = dx > 0 ? Math.max(nx, ft - 1) : dx < 0 ? Math.min(nx, ft + 1) : tx,
          sy = dy > 0 ? Math.max(ny, ft - 1) : dy < 0 ? Math.min(ny, ft + 1) : ty;
        n.walking = true;
        const gx = sx * T + T / 2,
          gy = sy * T + T - 3;
        while (Math.hypot(n.px - gx, n.py - gy) > 1) {
          n.px += Math.sign(gx - n.px) * Math.min(1.2, Math.abs(gx - n.px));
          n.py += Math.sign(gy - n.py) * Math.min(1.2, Math.abs(gy - n.py));
          n.walkT = (n.walkT || 0) + 1;
          await wait(1);
        }
        n.walking = false;
        P.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[n.face];
        busy = null;
        await trainerBattle(n);
      })();
      return true;
    }
    return false;
  }
  const wait = (frames) =>
    new Promise((r) => {
      const until = frame + frames;
      const f = () => (frame >= until || root.hidden ? r() : setTimeout(f, 16));
      f();
    });
  // the Windward Tower's desk: a run waiting (its streak), or a new one: three Pokémon from the party, then the first battle
  // the Frontier's halls on Farwind Isle (server/frontier.mjs): the desk and what comes after a battle, one for all four
  const HALL = {
    tower: { name: 'the Windward Tower', desk: 'Tower Receptionist', set: 7 },
    rental: { name: 'the Rental Hall', desk: 'Rental Clerk', set: 7 },
    longroad: { name: 'the Long Road', desk: 'Road Warden', set: 5 },
    mirror: { name: 'the Mirror Hall', desk: 'Mirror Attendant', set: 7 },
  };
  const hallT = (h) => save.frontier?.[h] || {};
  const goHall = (h, op, more = {}) => {
    persist();
    busy = { kind: 'flash', t: 0, tower: op, fac: h, asked: false, ...more };
  };
  const pct = (x) => `${Math.round((x ?? 1) * 100)}%`;
  // the Long Road, between battles: one berry on one of your three
  async function roadBerry(who) {
    const T = hallT('longroad'),
      hp = T.hp || {},
      mons = (T.ids || []).map((id) => (save.party || []).find((p) => p.id === id)).filter(Boolean);
    if (!mons.length || T.berry || !(T.streak % 5)) return;
    await sayP(
      [
        `Road ${Math.floor(T.streak / 5) + 1}, battle ${(T.streak % 5) + 1} of 5 next. No healing on the road: ${mons.map((m) => `${monName(m)} ${hp[m.id] === 0 ? 'fainted' : pct(hp[m.id])}`).join(', ')}.`,
        'You may take one berry for the road.',
      ],
      who,
    );
    const b = await choose(
      [
        { label: 'Sitrus Berry', sub: 'One Pokémon gets back half its HP' },
        { label: 'Revival Herb', sub: 'A fainted Pokémon gets up with a third of its HP' },
        { label: 'No berry' },
      ],
      'Take a berry?',
    );
    if (b == null || b === 2) return;
    const kind = b === 0 ? 'sitrus' : 'revive',
      fits = (m) => (kind === 'sitrus' ? (hp[m.id] ?? 1) > 0 && (hp[m.id] ?? 1) < 1 : hp[m.id] === 0);
    const opts = mons.map((m) => ({ label: monName(m), sub: hp[m.id] === 0 ? 'Fainted' : `HP ${pct(hp[m.id])}`, off: !fits(m) }));
    if (!opts.some((o) => !o.off)) {
      await sayP([kind === 'sitrus' ? 'None of them needs a Sitrus Berry.' : 'None of them has fainted.'], who);
      return;
    }
    const i = await choose(opts, kind === 'sitrus' ? 'Give the Sitrus Berry to?' : 'Use the Revival Herb on?');
    if (i == null) return;
    sendMsg({ t: 'advTower', fac: 'longroad', op: 'berry', berry: kind, id: mons[i].id });
    await waitSave();
  }
  // the Rental Hall, after a win: one of yours for one of the beaten trainer's
  async function rentalSwap(who) {
    const T = hallT('rental');
    if (!T.offer?.length || !T.team?.length) return;
    const j = await choose(
      [...T.offer.map((r) => ({ label: nameOf(r.key), sub: 'Theirs' })), { label: 'Keep my team' }],
      'Swap in one of theirs?',
    );
    if (j == null || j >= T.offer.length) {
      sendMsg({ t: 'advTower', fac: 'rental', op: 'swap' });
      await waitSave();
      return;
    }
    const i = await choose(
      [...T.team.map((r) => ({ label: nameOf(r.key), sub: 'Yours' })), { label: 'Cancel' }],
      `Give up which one for ${nameOf(T.offer[j].key)}?`,
    );
    if (i == null || i >= T.team.length) {
      sendMsg({ t: 'advTower', fac: 'rental', op: 'swap' });
      await waitSave();
      return;
    }
    sendMsg({ t: 'advTower', fac: 'rental', op: 'swap', give: i, take: j });
    await waitSave();
    await sayP([`${nameOf(T.offer[j].key)} joins your rentals in place of ${nameOf(T.team[i].key)}.`], who);
  }
  async function towerDesk(who, h = 'tower') {
    const T = hallT(h),
      H = HALL[h];
    if (T.ids) {
      await sayP([`Welcome back! Your streak stands at ${T.streak}.`], who);
      if (h === 'rental') await rentalSwap(who);
      const i = await choose([{ label: `Battle ${T.streak + 1}` }, { label: 'Retire', danger: true }, { label: 'Not now' }]);
      if (i === 0) {
        if (h === 'longroad') await roadBerry(who);
        goHall(h, 'next');
      } else if (i === 1 && (await yesNo(`Retire? Your streak of ${T.streak} ends here.`, true))) {
        sendMsg({ t: 'advTower', fac: h, op: 'retire' });
        await waitSave();
        await sayP(['Your run is over. Come back any time!'], who);
      }
      return;
    }
    const best = T.best ? ` Your best streak: ${T.best}.` : '';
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
    }[h];
    await sayP(intro, who);
    if (h === 'rental') {
      if (!(await yesNo('Take the challenge?'))) return;
      sendMsg({ t: 'advTower', fac: 'rental', op: 'rent' });
      await waitSave();
      const six = hallT('rental').offer6 || [];
      if (six.length < 3) return;
      const picks = [];
      for (let k = 0; k < 3; k++) {
        const i = await choose(
          six.map((r, j) => ({ label: nameOf(r.key), sub: (roster?.[r.key]?.types || []).join(' / '), off: picks.includes(j) })),
          `Rent Pokémon ${k + 1} of 3`,
        );
        if (i == null) {
          await sayP(["Come back when you're ready. Your six will wait."], who);
          return;
        }
        picks.push(i);
      }
      await sayP([`${picks.map((i) => nameOf(six[i].key)).join(', ')}. Right this way, and good luck!`], who);
      goHall(h, 'start', { picks });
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
      const m = await menu.chooseMon(`Choose Pokémon ${k + 1} of 3.`, (p) => !ids.includes(p.id));
      if (!m) {
        await sayP(["Come back when you're ready."], who);
        return;
      }
      ids.push(m.id);
    }
    await sayP([`${ids.map((id) => monName(save.party.find((p) => p.id === id))).join(', ')}. Right this way, and good luck!`], who);
    goHall(h, 'start', { ids });
  }
  // after a Frontier battle (save.last.tower): the streak, BP, the Brain's symbol; the hall's own step; then the next battle, or rest
  async function towerAfter(L) {
    const R = L.tower || {},
      h = HALL[R.hall] ? R.hall : 'tower',
      H = HALL[h],
      who = H.desk;
    busy = { kind: 'wait' };
    if (!L.won) {
      await sayP(
        [
          L.ran ? 'You left the battle.' : 'Your three Pokémon were beaten.',
          `Your streak ended at ${R.streak}. Best: ${R.best}.`,
          h === 'rental'
            ? 'Your rentals go back to the hall. Come back any time!'
            : 'Your Pokémon are as they were before. Come back any time!',
        ],
        who,
      );
      busy = null;
      return;
    }
    const lines = [`Battle ${R.n} won! You earned ${R.bp} BP (you have ${R.purse}).`];
    const sym = { tower: 'Tower', rental: 'Rental', longroad: 'Road', mirror: 'Mirror' }[h];
    if (R.symbol)
      lines.unshift(
        R.symbol === 'gold'
          ? `The Brain bows. "That was everything I had." The Gold ${sym} Symbol is yours!`
          : `The Brain smiles. "Not bad at all." You earned the Silver ${sym} Symbol!`,
      );
    if (R.band)
      lines.splice(
        1,
        0,
        '"Take this as well. A Dynamax Band: in your hands, a Pokémon with the G-Max Factor can Gigantamax."',
        '"Max Soup gives it that Factor. The Exchange keeps a pot on."',
      );
    if (R.setDone)
      lines.push(
        h === 'longroad'
          ? `Road ${R.streak / 5} cleared! Your Pokémon are healed for the next road.`
          : `That's a set of seven! Your streak: ${R.streak}.`,
      );
    if (R.nextBrain) lines.push('Word from the hall: the Brain is waiting for your next battle.');
    await sayP(lines, who);
    if (h === 'rental') await rentalSwap(who);
    const i = await choose([{ label: `Battle ${R.streak + 1}` }, { label: 'Rest', sub: 'Your run waits at the desk' }]);
    if (i === 0) {
      if (h === 'longroad') await roadBerry(who);
      goHall(h, 'next');
      return;
    }
    busy = null;
  }
  async function trainerBattle(n) {
    const D = n.D,
      who = `${D.cls || ''} ${D.name || ''}`.trim();
    busy = { kind: 'wait' };
    if (D.needsBeaten && [].concat(D.needsBeaten).some((id) => !save.beaten?.[id])) {
      await sayP(D.notYet || ['Not yet.'], who);
      busy = null;
      return;
    } // (a boss after another: Corran after the admins)
    const G = Object.values(W.GYMS || {}).find((g) => g.leader === n.id),
      need = G ? G.order - 1 : 0; // gyms in order (GYM3_RELEASE.md)
    if (need > (save.badges?.length || 0)) {
      await sayP(
        [
          `Welcome, challenger! But this is Gym ${G.order}.`,
          `Come back when you have ${need === 1 ? 'a badge' : `${need} badges`} from the gyms before mine.`,
        ],
        who,
      );
      busy = null;
      return;
    }
    if (/^calm_/.test(n.id)) cue('tension');
    if (n.id === 'calm_vesk') {
      await camTo(tileOf(n.px), tileOf(n.py) + 1, 60);
      cue('thunder');
      flash(8);
      await emote(n, '...', 60);
    }
    await sayP(D.before || ["Let's battle!"], who);
    if (n.id === 'calm_vesk') await camBack(40);
    if (!healthy().length) {
      await sayP(['...You have no Pokémon that can fight! Come back later.'], who);
      busy = null;
      return;
    }
    persist();
    busy = { kind: 'flash', t: 0, trainer: n.id, asked: false };
  }
  function noPokemon() {
    // into the tall grass with no Pokémon: someone calls you back (the games' classic)
    busy = { kind: 'wait' };
    P.y += 12;
    grassSteps = 0;
    say(
      map.noPokemon || [
        "Wait! Don't go into the tall grass!",
        'Wild Pokémon live there. You need a Pokémon of your own first!',
        "Professor Alden's lab is in the south of town.",
      ],
      () => {
        busy = null;
      },
      'Prof. Alden',
    );
  }
  async function pcBox(s) {
    // the PC in a Pokémon Center: the box
    busy = { kind: 'wait' };
    await sayP(s.text || ['{player} turned on the PC.', 'Accessed the Pokémon Storage System.']);
    await ensureMenu();
    if (menu?.box) await menu.box();
    else toast('The PC is not ready yet.');
    busy = null;
  }
  async function homeHeal(s) {
    busy = { kind: 'wait' };
    await sayP(s.text);
    const was = partySnap();
    sendMsg({ t: 'advHeal', at: { map: map.id, x: tileOf(P.x), y: tileOf(P.y) } });
    await waitSave();
    const off = healCard(was);
    areaJingle('heal');
    await off.done;
    await sayP(['You took a short rest. Your Pokémon are fully healed!']);
    off();
    busy = null;
  }
  let saveWaiters = [],
    lastNote = null;
  const waitSave = () =>
    new Promise((r) => {
      saveWaiters.push(r);
      setTimeout(r, 4000);
    });

  // ---- scene tools: emotes over heads, camera moves, a shake, a flash, music cues
  let camOv = null,
    shakeT = 0,
    flashT = 0;
  function emote(who, kind = '!', frames = 60) {
    who.emote = { kind, t: frames, n: frames };
    return wait(frames);
  } // who: a person, or P
  function camTo(tx, ty, frames = 60) {
    const C = camera();
    camOv = { x0: C.cx, y0: C.cy, x1: tx * T + T / 2 - C.vw / 2, y1: ty * T - 12 - C.vh / 2, t: 0, n: frames };
    return wait(frames + 2);
  }
  async function camBack(frames = 45) {
    if (!camOv) return;
    const C = camera();
    camOv = { x0: C.cx, y0: C.cy, back: true, t: 0, n: frames };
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
  const HOUR = (() => {
    const q = /[?&]advhour=([\d.]+)/.exec(location.search);
    return q ? +q[1] : null;
  })();
  const tzMin = () => (HOUR != null ? 0 : new Date().getTimezoneOffset());
  const hourNow = () => (HOUR != null ? HOUR : HOOKS.gameHour(Date.now(), tzMin()));
  let bursts = []; // (a few screen effects the hooks start: bats bursting out of a cave)
  const hooks = makeHookRun({
    persist,
    sayP,
    yesNo,
    choose,
    emote,
    shake,
    flash,
    cue: (n) => cue(n),
    areaJingle,
    sendMsg,
    waitSave,
    note: () => lastNote,
    save: () => save,
    items: () => W.ITEMS,
    P: () => P,
    hasType: (t) =>
      (save?.party || []).some((p) => p.hp > 0 && (roster?.[p.key]?.types || []).map((x) => String(x).toLowerCase()).includes(t)),
    tz: () => (HOUR != null ? null : tzMin()),
    hour: hourNow,
    map: () => map?.id,
    canField: (f) => canField(f),
    buoyRace: () => buoyRace(),
    tone: (n, v, p) => {
      try {
        playSfx(n, v, p);
      } catch {}
    },
    catGo: () => {
      catRun ||= { i: 0 };
    },
    heal: () => {
      sendMsg({ t: 'advHeal' });
      return waitSave();
    },
    gameResult: (r) => {
      gameCard = { ...r, t: 0 };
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
          x: P.x + (Math.random() - 0.5) * 30,
          y: P.y - 30 - Math.random() * 20,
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
  async function walkPerson(n, tx, ty, sp = 1.2) {
    n.walking = true;
    const gx = tx * T + T / 2,
      gy = ty * T + T - 3;
    while (Math.hypot(n.px - gx, n.py - gy) > 1) {
      const dx = gx - n.px,
        dy = gy - n.py;
      n.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      n.px += Math.sign(dx) * Math.min(sp, Math.abs(dx));
      n.py += Math.sign(dy) * Math.min(sp, Math.abs(dy));
      n.walkT = (n.walkT || 0) + 1;
      await wait(1);
    }
    n.px = gx;
    n.py = gy;
    n.walking = false;
  }
  const personById = (id) => people.find((n) => n.id === id);
  function drawEmote(c, x, y, E) {
    // a speech bubble over the head: ! ? ... ♪ anger heart
    const pop = E.n - E.t < 6 ? (E.n - E.t) / 6 : 1,
      bx = Math.round(x - 6),
      by = Math.round(y - 47 + (1 - pop) * 4);
    c.fillStyle = '#15151b';
    c.fillRect(bx, by - 1, 12, 14);
    c.fillRect(bx - 1, by, 14, 12);
    c.fillRect(bx + 4, by + 13, 4, 2); // (a bubble with its corners stepped off, not a square)
    c.fillStyle = '#fff';
    c.fillRect(bx + 1, by, 10, 12);
    c.fillRect(bx, by + 1, 12, 10);
    c.fillRect(bx + 5, by + 12, 2, 2);
    const px = (col, pts) => {
      c.fillStyle = col;
      for (const [a, b, w = 1, h = 1] of pts) c.fillRect(bx + a, by + b, w, h);
    };
    if (E.kind === '!')
      px('#e8341c', [
        [5, 2, 2, 6],
        [5, 9, 2, 2],
      ]);
    else if (E.kind === '?')
      px('#3a6ae8', [
        [4, 2, 4, 1],
        [3, 3, 2, 1],
        [7, 3, 2, 2],
        [6, 5, 2, 1],
        [5, 6, 2, 2],
        [5, 9, 2, 2],
      ]);
    else if (E.kind === '...') {
      const k = Math.min(3, 1 + Math.floor((E.n - E.t) / 12));
      for (let i = 0; i < k; i++) px('#15151b', [[2 + i * 3, 7, 2, 2]]);
    } else if (E.kind === '♪')
      px('#2f9a4a', [
        [6, 2, 1, 7],
        [7, 2, 3, 1],
        [9, 3, 1, 2],
        [4, 8, 3, 2],
      ]);
    else if (E.kind === 'anger')
      px('#e8341c', [
        [3, 3, 2, 1],
        [3, 4, 1, 1],
        [7, 3, 2, 1],
        [8, 4, 1, 1],
        [3, 7, 1, 1],
        [3, 8, 2, 1],
        [8, 7, 1, 1],
        [7, 8, 2, 1],
      ]);
    else if (E.kind === 'heart')
      px('#f05aa0', [
        [3, 3, 2, 2],
        [7, 3, 2, 2],
        [2, 4, 8, 2],
        [3, 6, 6, 1],
        [4, 7, 4, 1],
        [5, 8, 2, 1],
      ]);
  }

  // story scenes (data in maps.js: map.onEnter / npc.scene): a scene is a name handled here
  async function runScene(name, n) {
    if (!n && busy?.kind !== 'wait') {
      const was = busy;
      busy = { kind: 'wait' };
      await peopleReady();
      if (busy?.kind === 'wait') busy = was;
    }
    if (name === 'lab') return labScene(n);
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
      const g1 = personById('calm_grunt_w1'),
        g2 = personById('calm_grunt_w2');
      cue('tension');
      await emote(P, '!', 40);
      if (g1) {
        await camTo(tileOf(g1.px), tileOf(g1.py) + 1, 50);
        await emote(g2 || g1, '...', 50);
      }
      await sayP(["It's so quiet... The sails have stopped turning."], '{player}');
      if (g2) {
        g2.face = 'down';
        await emote(g2, '?', 40);
      }
      await sayP(
        [
          'Hm? A kid? Who let a kid in here?',
          'We are Team Harness. Every Pokémon has a job, and every windmill pays the Director!',
          'This Harness Clamp locks the great wheel. Corriden can buy its power from us now.',
        ],
        'Team Harness Grunt',
      );
      if (g1) await emote(g1, 'anger', 40);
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
        const D = personById('calm_dree_1');
        await emote(P, '!', 35);
        await sayP(['Crates line the walls, stacked to the ceiling. Tympole, Lotad and Croagunk peer out between the slats.']);
        if (D) {
          await camTo(tileOf(D.px), tileOf(D.py) + 1, 45);
          await emote(D, '...', 50);
        }
        await sayP(
          ['Forty crates full. The marsh is almost empty. The Engine will be pleased.', 'Hm? Who let a child into my weather tower?'],
          'Admin Sable',
        );
        if (D) {
          D.face = 'down';
          await emote(D, 'anger', 35);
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
        const H = personById('calm_hale_1');
        shake(45);
        cue('boom');
        flash(10);
        await wait(30);
        await sayP(['The mountain rumbles. High in the crater, grunts are pushing crates of Slugma and Numel towards a waiting airship.']);
        if (H) {
          await camTo(tileOf(H.px), tileOf(H.py) + 2, 70);
          await emote(H, '!', 35);
        }
        await sayP(
          ["Faster! The Engine's boilers need every Fire type on this mountain!", 'Load them up and get them to Ironvale. Move!'],
          'Admin Rusk',
        );
        await camBack(55);
        await emote(P, '!', 30);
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
        const G = personById('calm_grunt_i2');
        if (G) {
          await camTo(tileOf(G.px), tileOf(G.py) + 1, 40);
          await emote(G, '♪', 40);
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
        const sp = W.TRAINERS?.rival_1?.sprite || 'npc_youngster';
        stripOf(sp);
        await wait(20);
        const wren = {
          id: 'scene_wren',
          sprite: sp,
          D: { name: 'Wren' },
          walk: 'still',
          px: P.x - 40,
          py: P.y,
          face: 'right',
          home: [0, 0],
          t: 0,
        };
        people.push(wren);
        await walkPerson(wren, tileOf(P.x) - 1, tileOf(P.y), 1.4);
        wren.face = 'right';
        P.face = 'left';
        await emote(wren, '!', 35);
        await sayP(
          [
            '{player}! I saw the airship land from Mistral and flew straight here!',
            "They've got Pokémon from every town up there. Rusk and Sable are guarding the stairs.",
            "We go up together. I'll take the left, you take the right. Let's finish this!",
          ],
          'Wren',
        );
        await emote(P, '♪', 30);
        await walkPerson(wren, tileOf(P.x) + 2, tileOf(P.y) - 1, 1.4);
        people = people.filter((q) => q !== wren);
      });
    if (name === 'smashGlove' && n) {
      // GYM3_RELEASE.md (still open): Hiker Moss shows what the Smash Glove does on Fenmoor's cracked rock, then walks back
      busy = { kind: 'wait' };
      const rocks = [];
      for (let y = 0; y < map.h; y++)
        for (let x = 0; x < map.w; x++) if (map.at(x, y) === 'R' && !cleared.has(`${map.id}:${x},${y}`)) rocks.push([x, y]);
      const hx = tileOf(n.px),
        hy = tileOf(n.py);
      rocks.sort((a, b) => Math.hypot(a[0] - hx, a[1] - hy) - Math.hypot(b[0] - hx, b[1] - hy));
      const free = (x, y) =>
        x >= 0 &&
        y >= 0 &&
        x < map.w &&
        y < map.h &&
        !map.solid(x, y) &&
        !WATER.has(map.at(x, y)) &&
        !map.warpAt(x, y) &&
        !(tileOf(P.x) === x && tileOf(P.y) === y);
      const route = (fx, fy, goals) => {
        // the hiker's way round houses and water: a shortest path to a tile beside the rock
        const k = (x, y) => y * map.w + x,
          prev = new Map([[k(fx, fy), null]]),
          q = [[fx, fy]];
        while (q.length) {
          const [x, y] = q.shift();
          if (goals.some((g) => g[0] === x && g[1] === y)) {
            const out = [];
            for (let c = [x, y]; c; c = prev.get(k(c[0], c[1]))) out.unshift(c);
            return out;
          }
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nx = x + dx,
              ny = y + dy;
            if (!prev.has(k(nx, ny)) && free(nx, ny)) {
              prev.set(k(nx, ny), [x, y]);
              q.push([nx, ny]);
            }
          }
        }
        return null;
      };
      let R = null,
        path = null;
      for (const r of rocks.slice(0, 4)) {
        path = route(
          hx,
          hy,
          [
            [r[0], r[1] + 1],
            [r[0] - 1, r[1]],
            [r[0] + 1, r[1]],
            [r[0], r[1] - 1],
          ].filter((g) => free(...g)),
        );
        if (path && path.length < 40) {
          R = r;
          break;
        }
      }
      await sayP(["Never used one? Watch close. There's a cracked rock just over here."], 'Hiker Moss');
      if (R) {
        const was = { walk: n.walk };
        n.walk = 'still';
        await camTo(R[0], R[1], 45);
        for (const [x, y] of path.slice(1)) await walkPerson(n, x, y, 1.3);
        const at = path[path.length - 1];
        n.face = R[0] > at[0] ? 'right' : R[0] < at[0] ? 'left' : R[1] > at[1] ? 'down' : 'up';
        await emote(n, '!', 25);
        shake(18);
        try {
          playSfx('og11_thud', 0.9);
        } catch {}
        await wait(8);
        const key = `${map.id}:${R[0]},${R[1]}`;
        cleared.add(key);
        art.items = art.items.filter((o) => o.tile !== key);
        await wait(30);
        await sayP(
          [
            'Hah! Still got it.',
            'Cracked rocks like that block paths all over Asterra. Rainmere Marsh, south of here, has a few on its dry path.',
            'Your turn now. Walk up to one and give it a whack!',
          ],
          'Hiker Moss',
        );
        for (const [x, y] of path.slice(0, -1).reverse()) await walkPerson(n, x, y, 1.3);
        n.face = 'down';
        n.walk = was.walk;
        await camBack(45);
      } else await sayP(n.D.after || [], 'Hiker Moss');
      busy = null;
      return;
    }
    if (name === 'hof') {
      // the Hall of Fame (POST_GYM3.md): Alden, the team that won, the credits' word, then home to Mom
      busy = { kind: 'wait' };
      await sayP(
        [
          '{player}! You did it. You are the Champion of Asterra!',
          'Come. The Hall of Fame keeps the names of every Champion, and of the Pokémon who stood beside them.',
        ],
        'Prof. Alden',
      );
      const team = (save.party || []).map((p) => `${p.nick || nameOf(p.key)}, Lv. ${p.level}`);
      // (the Hall of Fame has a screen of its own: web/adventure/halloffame.js; the old lines are the fallback)
      let shown = false;
      try {
        const { playHallOfFame } = await import('/adventure/halloffame.js'),
          ms = Math.max(0, save.playMs || 0);
        await playHallOfFame({
          host: $('advText').parentNode,
          name: heroName(),
          hero: (c) => heroFace(c),
          icon: fitIcon,
          party: (save.party || []).map((p) => ({ key: p.key, name: monName(p), level: p.level })),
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
            'Thank you for playing this look at Asterra.',
            'More of the region is on its way!',
          ],
        });
        shown = true;
      } catch {}
      if (!shown) {
        flash(20);
        areaJingle('badge');
        await wait(40);
        await sayP(['HALL OF FAME', `Champion: {player}`, ...team.map((t, i) => `${i + 1}. ${t}`), 'Partners, never engines.']);
      }
      setFlag('hallOfFame');
      persist();
      await sayP(
        [
          "Your Mom will want to hear all about it. Let's get you home.",
          'Thank you for playing this look at Asterra. More of the region is on its way!',
        ],
        'Prof. Alden',
      );
      busy = null;
      warpTo('home', 4, 6, 'up');
      return;
    }
    if (name === 'mom') {
      busy = { kind: 'wait' };
      if (!save.starter)
        await sayP(['Good morning, sweetie!', "Professor Alden called. He's waiting for you at his lab, in the south of town!"], 'Mom');
      else {
        await sayP(W.NPCS?.brackwater_mom?.lines || ['Oh, you look tired, sweetie. Have a rest.'], 'Mom');
        const was = partySnap();
        sendMsg({ t: 'advHeal', at: { map: map.id, x: tileOf(P.x), y: tileOf(P.y) } });
        await waitSave();
        const off = healCard(was);
        areaJingle('heal');
        await off.done;
        off();
      }
      const M = W.NPCS?.brackwater_mom; // the Town Map (REGION step 1), once: on the first morning, or the next visit home of an older save
      if (M?.give && !save.flags['gift:' + M.give.flag]) {
        await sayP(M.gift, 'Mom');
        sendMsg({ t: 'advTalk', npc: 'brackwater_mom' });
        await waitSave();
        if (save.flags['gift:' + M.give.flag]) await gotItem('townmap', 1, '{player} received the Town Map!');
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
      const at = [tileOf(P.x), tileOf(P.y), P.face];
      enter(map.id, at[0], at[1], at[2]); // (the scene's people: Corran gone, the Professor)
      const A = personById('stormcrest_alden');
      await peopleReady();
      await camTo(19, 6, 70);
      shake(40);
      cue('boom');
      flash(10);
      await wait(30);
      await emote(P, '!', 40);
      await sayP([
        'Every crate bursts open at once!',
        'Pokémon pour out across the terrace: marsh Pokémon, desert Pokémon, Fire types from the crater. They leap, glide and fly for home.',
      ]);
      if (A) {
        await camTo(tileOf(A.px), tileOf(A.py) + 1, 45);
        await emote(A, '!', 30);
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
      if (save.starter && save.flags.hallOfFame) {
        // the post-game (POST_GYM3.md step 11): another first partner, one a day
        const left = STARTER_LINES.filter((L) => L[0] && have(L[0]) && L[0] !== save.starter && !save.flags['aldengift:' + L[0]]);
        if (!left.length) {
          await sayP(
            ['Every partner in my lab has found a trainer, thanks to you.', 'The Pokédex looks wonderful, Champion!'],
            'Prof. Alden',
          );
          return;
        }
        if (save.flags.aldenDay === W.SIDE?.berryDay?.()) {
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
        const opts = left.map((L) => ({ label: nameOf(L[0]), sub: (roster[L[0]].types || []).join(' / '), icon: L[0] }));
        const i = await choose(opts, 'Choose another partner!');
        if (i == null) {
          await sayP(['Come back whenever you like.'], 'Prof. Alden');
          return;
        }
        const key = left[i][0];
        sendMsg({ t: 'advStarterGift', key });
        await waitSave();
        if (save.flags['aldengift:' + key]) {
          areaJingle('item');
          await sayP([
            `{player} received ${nameOf(key)}!`,
            ...(save.party.some((p) => p.key === key) ? [] : ['It was sent to the PC box.']),
          ]);
        }
        return;
      }
      if (save.starter) {
        await sayP(['Take good care of your partner!', 'The Pokédex fills as you meet Pokémon. Try to see them all!'], 'Prof. Alden');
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
        const lines = STARTER_LINES.filter((L) => L[0]);
        const opts = lines.map((L) => ({
          label: nameOf(L[0]),
          sub: have(L[0]) ? (roster[L[0]].types || []).join(' / ') : 'coming soon',
          icon: L[0],
          off: !have(L[0]),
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
              cells: STARTER_LINES.map((L) => (L[0] ? { key: L[0], off: !have(L[0]) } : null)),
              nameOf,
              typesOf: (k) => roster[k]?.types || [],
              icon: async (k) => (have(k) ? { img: await iconOf(k), w: roster[k].icon.w, h: roster[k].icon.h } : null),
              sheet,
              portrait: (k) => `assets/portraits/${roster[k]?.dex}_Normal.png`,
              lineOf: (k) => (STARTER_LINES.find((L) => L[0] === k) || []).filter(have),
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
          const i = await choose(opts, 'Choose your partner!');
          key = i == null ? null : lines[i][0];
        }
        if (key == null) {
          await sayP(['Take your time. It is a big choice!'], 'Prof. Alden');
          return;
        }
        if (await yesNo(`So you want ${nameOf(key)}, the ${(roster[key].types || [])[0]}-type Pokémon?`)) {
          sendMsg({ t: 'advStarter', key });
          await waitSave();
          if (save.starter) {
            await sayP([`{player} received ${nameOf(key)}!`, 'It looks happy to meet you!']);
            await sayP(
              ['Here, take these too: your Pokédex, and five Poké Balls.', 'Weaken a wild Pokémon, then throw a ball at it to catch it!'],
              'Prof. Alden',
            );
            const at = [tileOf(P.x), tileOf(P.y), P.face];
            enter(map.id, ...at);
            P.face = at[2];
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
      const c = art?.ground;
      if (!c?.width) return false;
      const g = c.getContext('2d');
      if (g.isContextLost?.()) return true;
      for (const u of [0.17, 0.5, 0.83])
        for (const v of [0.17, 0.5, 0.83])
          if (g.getImageData(Math.floor(c.width * u), Math.floor(c.height * v), 1, 1).data[3] === 0) return true;
      return false;
    } catch {
      return false;
    }
  }
  function artCheck() {
    if (!map || !artLost()) return;
    for (const m of Object.values(MAPS)) delete m.art;
    art = map.art = paintMap(map);
  }
  cv.addEventListener('contextrestored', () => {
    for (const m of Object.values(MAPS)) delete m.art;
    if (map) art = map.art = paintMap(map);
  }); // (the screen's own canvas came back: everything cached may be gone with it)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) setTimeout(artCheck, 250);
  });
  window.addEventListener('pageshow', () => setTimeout(artCheck, 250));
  function tick() {
    raf = requestAnimationFrame(tick);
    if (root.hidden) {
      stop();
      return;
    }
    frameStep();
  }
  function frameStep() {
    frame++;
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
    if (menu?.isOpen?.() || choice) P.moving = false;
    else if (text) {
      P.moving = false;
      idleF = 0;
      if ((pressA || pressB) && frame - (text.at || 0) > 12) sayNext();
    } // (a line shows at least 12 frames before a press moves on)
    else if (busy) {
      P.moving = false;
      idleF = 0;
      stepBusy();
    } else if (game?.count > 0) {
      P.moving = false;
      stepGame();
    } // (the race's 3-2-1: no moving yet)
    else if (++idleF > 30 && nickDue()) {
      P.moving = false;
      idleF = 0;
      nickAsk(nickDue());
    } // (a Nuzlocke names every Pokémon it gets: catches, gifts, the starter; once the overworld has been calm for half a second)
    else {
      walk();
      if (game && !busy && !text) stepGame();
      if (game) {
      } else if (!busy && P.moving && touchWild()) {
      } else if (pressA && !text && !busy) interact();
    }
    pressA = pressB = false;
    if (camOv && camOv.t < camOv.n) camOv.t++;
    if (shakeT > 0) shakeT--;
    if (flashT > 0) flashT--;
    for (const o of [P, ...people]) if (o.emote && --o.emote.t <= 0) o.emote = null;
    followerFor();
    followStep(false);
    if (catRun && !busy && !text) stepCat();
    stepPeople();
    draw();
  }
  // Glimmer Glade's mushroom ring (hooks.js RING): an original pale toadstool, a little different each (i)
  function drawToadstool(c, x, y, i) {
    const w = 4 + (i % 3),
      h = 4 + ((i * 7) % 3),
      caps = ['#e8d6f4', '#f4c8e6', '#d8c8fa'],
      cap = caps[i % 3];
    c.fillStyle = 'rgba(24,60,32,0.28)';
    c.beginPath();
    c.ellipse(x + 1, y, w + 1, 1.6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2a1e30';
    c.fillRect(x - 2, y - h - 1, 4, h + 1);
    c.fillStyle = '#f2ead8';
    c.fillRect(x - 1, y - h, 2, h); // (the stem)
    c.fillStyle = '#2a1e30';
    c.fillRect(x - w - 1, y - h - 4, 2 * w + 2, 4);
    c.fillRect(x - w + 1, y - h - 6, 2 * w - 2, 2); // (the cap's ink: a little dome)
    c.fillStyle = cap;
    c.fillRect(x - w, y - h - 4, 2 * w, 3);
    c.fillRect(x - w + 2, y - h - 5, 2 * w - 4, 1);
    c.fillStyle = '#fff6ff';
    c.fillRect(x - w + 2, y - h - 4, 1, 1);
    c.fillRect(x + 1, y - h - 3, 1, 1);
    if (w > 4) c.fillRect(x + w - 2, y - h - 4, 1, 1);
    c.fillStyle = 'rgba(120,70,140,0.6)';
    c.fillRect(x - w, y - h - 2, 2 * w, 1);
  }
  // the glade's mirror side: the scene reflected over itself, the colours turned, drifting motes; eases in and out
  function drawMirror() {
    const end = +save.flags['hook:mirror'],
      left = end - Date.now(),
      k = Math.max(0, Math.min(1, (HOOKS.RING.ms - left) / 1200, left / 2500));
    ctx.save();
    ctx.filter = `hue-rotate(${Math.round(125 * k)}deg) saturate(${1 + 0.5 * k}) brightness(${1 + 0.35 * k})`;
    ctx.drawImage(cv, 0, 0, CW, CH);
    ctx.restore(); // (colours turned to the other side: green grass pink, blue water gold)
    ctx.save();
    ctx.globalAlpha = 0.2 * k;
    ctx.translate(CW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(cv, 0, 0, CW, CH);
    ctx.restore(); // (the reflection)
    const g = ctx.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * 0.3, CW / 2, CH / 2, Math.max(CW, CH) * 0.7);
    g.addColorStop(0, 'rgba(255,170,240,0)');
    g.addColorStop(1, `rgba(255,170,240,${0.35 * k})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 40; i++) {
      const x = (i * 97 + frame * (0.3 + (i % 5) * 0.1)) % CW,
        y = CH - ((i * 53 + frame * (0.5 + (i % 3) * 0.2)) % CH),
        a = k * (0.4 + 0.4 * Math.sin(frame * 0.07 + i));
      ctx.fillStyle = `rgba(255,225,255,${a})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  function stepBusy() {
    const B = busy;
    if (B.kind === 'wait') return;
    B.t++;
    if (B.kind === 'fade' && B.t === 14) B.then();
    if (B.kind === 'fade' && B.t >= 28) busy = null;
    if (B.kind === 'flash' && B.t === 50 && !B.asked) {
      B.asked = true;
      sendMsg(
        B.tower
          ? { t: 'advTower', op: B.tower, fac: B.fac || 'tower', ids: B.ids, picks: B.picks }
          : B.hook
            ? { t: 'advHook', id: B.hook, act: 'battle' }
            : B.legend
              ? { t: 'advLegend', id: B.legend }
              : B.trainer
                ? { t: 'advTrainer', id: B.trainer, map: map.id, ...(B.rematch ? { rematch: true } : {}) }
                : { t: 'advEncounter', area: B.area, kind: B.enc, want: B.want, map: map.id },
      );
    }
    if (B.kind === 'flash' && B.t > 50 * 8) {
      busy = null;
      toast('No answer from the server for the battle.');
    }
  }
  function stepPeople() {
    for (const n of people) {
      if (n.walking || (busy && !vista) || text) continue; // (the title's town goes on living under the logo)
      n.t++;
      const mode = n.walk || n.D.walk || (n.trainer ? 'still' : 'turn');
      if (mode === 'turn' && n.t % 180 === 0) n.face = ['down', 'left', 'right', 'up'][Math.floor(Math.random() * 4)];
      if (mode === 'wander' && n.t % 150 === 0) {
        const d = ['down', 'left', 'right', 'up'][Math.floor(Math.random() * 4)],
          [dx, dy] = DIRV[d];
        n.face = d;
        const tx = tileOf(n.px) + dx,
          ty = tileOf(n.py) + dy;
        if (
          Math.abs(tx - n.home[0]) <= 2 &&
          Math.abs(ty - n.home[1]) <= 2 &&
          !map.solid(tx, ty) &&
          !(tx === tileOf(P.x) && ty === tileOf(P.y)) &&
          !personAt(tx, ty)
        )
          n.goal = [tx * T + T / 2, ty * T + T - 3];
      }
      if (n.goal) {
        const [gx, gy] = n.goal;
        n.px += Math.sign(gx - n.px) * Math.min(n.sp || 0.8, Math.abs(gx - n.px));
        n.py += Math.sign(gy - n.py) * Math.min(n.sp || 0.8, Math.abs(gy - n.py));
        n.walkT = (n.walkT || 0) + 1;
        if (n.px === gx && n.py === gy) n.goal = null;
      }
    }
  }
  function start() {
    if (!raf) raf = requestAnimationFrame(tick);
    playT0 = performance.now();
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
  function camera(free = false) {
    const vw = CW / ZOOM,
      vh = CH / ZOOM;
    if (vista) {
      // the title: a slow drift from the lighthouse and the sea up to the houses and back, eased at both ends
      const N = 2400,
        u = ((frame - vista.t0) % (2 * N)) / N,
        tri = u < 1 ? u : 2 - u,
        e = tri * tri * (3 - 2 * tri),
        ax = art.W - vw,
        ay = art.H - vh;
      const cx = ax <= 0 ? ax / 2 : ax * (0.89 - 0.69 * e),
        cy = ay <= 0 ? ay / 2 : ay * (0.92 - 0.77 * e); // (it starts with the lighthouse to the right of the logo and the sea along the bottom)
      return { cx: Math.round(cx * ZOOM) / ZOOM, cy: Math.round(cy * ZOOM) / ZOOM, vw, vh };
    }
    let cx = P.x - vw / 2,
      cy = P.y - 12 - vh / 2;
    cx = art.W <= vw ? (art.W - vw) / 2 : Math.max(0, Math.min(art.W - vw, cx));
    cy = art.H <= vh ? (art.H - vh) / 2 : Math.max(0, Math.min(art.H - vh, cy));
    if (camOv && !free) {
      const u = camOv.t / camOv.n,
        e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; // (a scene's camera move, eased)
      const to = camOv.back ? { x: cx, y: cy } : { x: camOv.x1, y: camOv.y1 };
      cx = camOv.x0 + (to.x - camOv.x0) * e;
      cy = camOv.y0 + (to.y - camOv.y0) * e;
      cx = art.W <= vw ? (art.W - vw) / 2 : Math.max(0, Math.min(art.W - vw, cx));
      cy = art.H <= vh ? (art.H - vh) / 2 : Math.max(0, Math.min(art.H - vh, cy));
    }
    if (shakeT > 0 && !free) {
      cx += (Math.random() - 0.5) * 3;
      cy += (Math.random() - 0.5) * 3;
    }
    return { cx: Math.round(cx * ZOOM) / ZOOM, cy: Math.round(cy * ZOOM) / ZOOM, vw, vh };
  }
  // Corriden Gym: wind streaks along every running lane in its fan's colour, the vents with the colours they flip, and the
  // weathervanes on the north wall (one per fan: spinning while it runs)
  function drawFans(c, V) {
    // Corriden Gym in Gemini's look (research/advstyle/pieces/gym_1_corriden): running lanes are glowing cyan swooshes with a
    // thread in their fan's colour, a lane at rest is a faint dashed trace; vents are blue pads with gold rims and a dot per
    // fan they flip; the fans in the walls, pillars and the turbine spin while they run; weathervanes swing in the wind.
    const lanes = [];
    for (const [f, F] of Object.entries(map.fans))
      for (const [d, x, y, w = 1, h = 1] of F.lanes) lanes.push({ f, d, x, y, w, h, on: fanOn[f], col: F.color || '#fff' });
    for (const L of lanes) {
      const [dx, dy] = PUSH[L.d],
        horiz = !!dx,
        len = (horiz ? L.w : L.h) * T,
        x0 = L.x * T,
        y0 = L.y * T;
      if (x0 > V.x1 || x0 + L.w * T < V.x0 || y0 > V.y1 || y0 + L.h * T < V.y0) continue;
      const at = (u, off) => (horiz ? [x0 + (dx > 0 ? u : len - u), y0 + 8 + off] : [x0 + 8 + off, y0 + (dy > 0 ? u : len - u)]);
      if (!L.on) {
        c.fillStyle = 'rgba(220,236,255,0.35)';
        for (let u = (frame * 0) % 8; u < len; u += 8) {
          const [px, py] = at(u, 0);
          c.fillRect(px - 1, py, 3, 1);
        }
        continue;
      }
      for (let k = 0; k < 3; k++) {
        const off = (k - 1) * 4,
          ph = frame * 0.06 + k * 2.1;
        c.lineCap = 'round';
        c.beginPath();
        for (let u = 0; u <= len; u += 2) {
          const w = Math.sin(u * 0.09 + ph) * 2.2,
            [px, py] = at(u, off + w);
          if (u === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.strokeStyle = 'rgba(120,230,255,0.35)';
        c.lineWidth = 4;
        c.stroke();
        c.strokeStyle = k === 1 ? L.col : 'rgba(240,252,255,0.95)';
        c.lineWidth = k === 1 ? 1.4 : 1.1;
        c.stroke();
      }
      for (let i = 0; i < Math.max(2, len / 24); i++) {
        const u = (frame * 1.6 + i * 37) % len,
          [px, py] = at(u, Math.sin(i * 1.7) * 4);
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.fillRect(px - 2, py, 4, 1);
      }
    }
    for (const v of map.vents || []) {
      const x = v.x * T + 8,
        y = v.y * T + 9;
      c.fillStyle = 'rgba(20,40,80,0.25)';
      c.beginPath();
      c.ellipse(x, y + 2, 8, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#7a5a20';
      c.beginPath();
      c.ellipse(x, y, 8, 5.5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e0b850';
      c.beginPath();
      c.ellipse(x, y - 0.5, 7.2, 4.8, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#2c58a8';
      c.beginPath();
      c.ellipse(x, y - 0.5, 5.6, 3.6, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#6a9ae4';
      c.beginPath();
      c.ellipse(x - 1, y - 1.6, 3.4, 1.6, 0, 0, Math.PI * 2);
      c.fill();
      v.flip.forEach((f, i) => {
        const px = x + (i - (v.flip.length - 1) / 2) * 4.5;
        c.fillStyle = '#1c2230';
        c.beginPath();
        c.arc(px, y - 0.5, 2.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = map.fans[f].color;
        c.beginPath();
        c.arc(px, y - 0.5, 1.6, 0, Math.PI * 2);
        c.fill();
      });
    }
    // spinning blades in the fans' housings (the housings are painted, web/adventure/paint.js)
    for (const o of map.objects || []) {
      if (!['wallfan', 'fanpillar', 'turbine'].includes(o.kind)) continue;
      const on = !!(o.fan && fanOn[o.fan]),
        W = o.w * T,
        H = o.h * T; // (a fan with no lane stands still)

      const cx = o.x * T + W / 2,
        cy = o.kind === 'fanpillar' ? o.y * T + Math.min(W, H) * 0.42 : o.y * T + H / 2,
        R = o.kind === 'fanpillar' ? Math.min(W, H) * 0.34 : Math.min(W, H) * 0.36;
      if (cx + R < V.x0 || cx - R > V.x1 || cy + R < V.y0 || cy - R > V.y1) continue;
      const a = on ? frame * 0.22 : 0.3,
        n = o.kind === 'turbine' ? 8 : 6;
      c.fillStyle = '#2a3040';
      c.beginPath();
      c.arc(cx, cy, R + 1, 0, Math.PI * 2);
      c.fill();
      for (let k = 0; k < n; k++) {
        const b = a + (k * Math.PI * 2) / n;
        c.beginPath();
        c.moveTo(cx, cy);
        c.quadraticCurveTo(
          cx + Math.cos(b + 0.5) * R * 0.7,
          cy + Math.sin(b + 0.5) * R * 0.7,
          cx + Math.cos(b + 0.25) * R,
          cy + Math.sin(b + 0.25) * R,
        );
        c.lineTo(cx + Math.cos(b - 0.1) * R, cy + Math.sin(b - 0.1) * R);
        c.closePath();
        c.fillStyle = k % 2 ? '#d8d0b8' : '#c4bca4';
        c.fill();
        c.strokeStyle = '#5a5444';
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.fillStyle = '#b08a30';
      c.beginPath();
      c.arc(cx, cy, R * 0.2 + 1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f0d070';
      c.beginPath();
      c.arc(cx - 0.5, cy - 0.5, R * 0.12 + 0.5, 0, Math.PI * 2);
      c.fill();
      if (on) {
        c.fillStyle = 'rgba(160,240,255,0.18)';
        c.beginPath();
        c.arc(cx, cy, R, 0, Math.PI * 2);
        c.fill();
      }
    }
    // weathervanes (objects of kind 'vane' with a fan): the arrow swings round while its fan runs; a vane with no fan stays still
    for (const o of map.objects || []) {
      if (o.kind !== 'vane') continue;
      const f = o.fan && map.fans[o.fan] ? o.fan : null,
        x = o.x * T + 8,
        y = o.y * T + 4,
        on = f && fanOn[f];
      const a = on ? Math.sin(frame * 0.05 + o.x) * 0.5 + frame * 0.03 : 0;
      c.fillStyle = 'rgba(20,30,60,0.25)';
      c.beginPath();
      c.ellipse(x, y + 18, 5, 2, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#2a2e38';
      c.fillRect(x - 1, y - 6, 2, 24);
      c.fillRect(x - 7, y + 4, 14, 1.5);
      c.fillRect(x - 1.5, y + 16, 3, 2);
      c.save();
      c.translate(x, y - 6);
      c.rotate(a);
      c.fillStyle = '#2a2e38';
      c.fillRect(-9, -1, 18, 2);
      c.beginPath();
      c.moveTo(9, -4);
      c.lineTo(14, 0);
      c.lineTo(9, 4);
      c.fill();
      c.fillStyle = f ? map.fans[f].color : '#8a90a0';
      c.fillRect(-12, -3, 4, 6);
      c.restore();
      c.fillStyle = on ? map.fans[f].color : '#3a4050';
      c.beginPath();
      c.arc(x, y - 9, 2.2, 0, Math.PI * 2);
      c.fill();
    }
  }
  // Fenmoor Gym in Gemini's look (research/advstyle/pieces/gym_2_fenmoor): a vine bridge is a woven band between wooden posts,
  // bright leafy green while it holds and dry twisted brown while it would snap; each post wears its vine's tag colour, and the
  // bell flowers carry a dot for every vine they swap. A rung bell glows and sways.
  function drawVines(c, V) {
    for (const [v, Vn] of Object.entries(map.vines)) {
      const p = Vn.pts.map(([x, y]) => [x * T, y * T]),
        w = (Vn.w || 2) * T * 0.82,
        on = vineOn[v];
      const xs = p.map((q) => q[0]),
        ys = p.map((q) => q[1]);
      if (Math.max(...xs) + w < V.x0 || Math.min(...xs) - w > V.x1 || Math.max(...ys) + w < V.y0 || Math.min(...ys) - w > V.y1) continue;
      for (let i = 1; i < p.length; i++) {
        const [ax, ay] = p[i - 1],
          [bx, by] = p[i],
          len = Math.hypot(bx - ax, by - ay),
          ux = (bx - ax) / len,
          uy = (by - ay) / len,
          nx = -uy,
          ny = ux;
        const pt = (u, o) => [ax + ux * u + nx * o, ay + uy * u + ny * o];
        // the shadow it casts on the dark below, the band, then the strands woven along it
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.beginPath();
        for (const [u, o] of [
          [0, -w / 2],
          [len, -w / 2],
          [len, w / 2],
          [0, w / 2],
        ]) {
          const [x, y] = pt(u, o);
          c.lineTo(x + 3, y + 7);
        }
        c.fill();
        const line = (pts, col, lw) => {
          c.strokeStyle = col;
          c.lineWidth = lw;
          c.beginPath();
          pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.stroke();
        };
        if (on) {
          // green: a thick woven band of living vines with leaves
          c.fillStyle = '#2f7a22';
          c.beginPath();
          for (const [u, o] of [
            [0, -w / 2],
            [len, -w / 2],
            [len, w / 2],
            [0, w / 2],
          ]) {
            const [x, y] = pt(u, o);
            c.lineTo(x, y);
          }
          c.fill();
          const strands = ['#4fae32', '#7fd44a', '#3a9028', '#9be05a'];
          for (let k = 0; k < 7; k++) {
            const o0 = (k / 6 - 0.5) * w * 0.86,
              q = [];
            for (let u = 0; u <= len; u += 3) q.push(pt(u, o0 + Math.sin(u * 0.22 + k * 1.7) * 2.2));
            line(q, strands[k % 4], 2.6);
          }
          for (let u = 6; u < len - 4; u += 9) {
            const [x, y] = pt(u, Math.sin(u * 0.7) * w * 0.32);
            c.fillStyle = '#a6e46a';
            c.beginPath();
            c.ellipse(x, y, 2.6, 1.4, u, 0, Math.PI * 2);
            c.fill();
          } // leaves
          for (const s of [-1, 1]) {
            const q = [];
            for (let u = 0; u <= len; u += 4) q.push(pt(u, (s * w) / 2 + Math.sin(u * 0.3) * 0.8));
            line(q, '#1e5416', 1.6);
          }
        } else {
          // brown: a dry net of twisted twigs, the dark showing through
          for (let u = -w; u < len; u += 9)
            for (const s of [-1, 1]) {
              const a0 = Math.max(0, u),
                a1 = Math.min(len, u + w),
                q = [];
              for (let t = a0; t <= a1; t += 2) q.push(pt(t, s * ((t - u) / w - 0.5) * w + Math.sin(t * 0.8) * 0.8));
              if (q.length > 1) {
                line(q, '#3a2410', 2.6);
                line(q, s > 0 ? '#8a5a30' : '#7a5232', 1.4);
              }
            }
          for (const s of [-1, -0.35, 0.35, 1]) {
            const q = [];
            for (let u = 0; u <= len; u += 3) q.push(pt(u, (s * w) / 2 + Math.sin(u * 0.4 + s * 3) * 1.1));
            const edge = Math.abs(s) === 1;
            line(q, '#2a1808', edge ? 4.4 : 3);
            line(q, edge ? '#a8784a' : '#8a5a30', edge ? 2.6 : 1.6);
          } // the twisted rails and runners
        }
        // posts at both ends, tied with the vine's tag colour
        for (const u of [0, len])
          for (const s of [-1, 1]) {
            const [x, y] = pt(u, (s * w) / 2);
            c.fillStyle = '#3a2412';
            c.fillRect(x - 3, y - 9, 6, 11);
            c.fillStyle = '#8a6038';
            c.fillRect(x - 2, y - 9, 4, 10);
            c.fillStyle = '#b08050';
            c.fillRect(x - 2, y - 9, 4, 2);
            c.fillStyle = Vn.tag || '#fff';
            c.fillRect(x - 3, y - 5, 6, 2);
          }
      }
    }
  }
  function drawBell(c, b) {
    const x = b.x * T + 8,
      y = b.y * T + 14,
      age = b.rang != null ? frame - b.rang : 999,
      sway = age < 60 ? Math.sin(age * 0.4) * (1 - age / 60) * 0.5 : Math.sin(frame * 0.03 + b.x) * 0.05;
    const pink = b.color === 'pink',
      glow = pink ? [255, 190, 200] : [170, 240, 235],
      body = pink ? ['#f6d6dc', '#f0b6c4', '#d48aa0'] : ['#e6fbf6', '#b6ece4', '#7cc8c0'];
    const g = 0.35 + 0.15 * Math.sin(frame * 0.05 + b.x) + (age < 60 ? 0.5 * (1 - age / 60) : 0);
    const rg = c.createRadialGradient(x, y - 16, 2, x, y - 16, 26);
    rg.addColorStop(0, `rgba(${glow},${g})`);
    rg.addColorStop(1, `rgba(${glow},0)`);
    c.fillStyle = rg;
    c.fillRect(x - 26, y - 42, 52, 52);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(x + 1, y, 9, 3, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2e6a28';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(x + s * 6, y - 3, 7, 3, s * 0.5, 0, Math.PI * 2);
      c.fill();
    } // leaves at its foot
    c.strokeStyle = '#3a8a2e';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(x - 2, y - 2);
    c.quadraticCurveTo(x - 6, y - 26, x + 3, y - 30);
    c.stroke(); // the stem, arching over
    c.save();
    c.translate(x + 3, y - 29);
    c.rotate(sway);
    c.fillStyle = '#3f9a30';
    c.beginPath();
    c.ellipse(0, 1, 5, 2.4, 0, 0, Math.PI * 2);
    c.fill(); // the calyx
    c.fillStyle = body[2];
    c.beginPath();
    c.moveTo(-5, 2);
    c.quadraticCurveTo(-7, 12, -10, 17);
    c.lineTo(10, 17);
    c.quadraticCurveTo(7, 12, 5, 2);
    c.closePath();
    c.fill();
    c.fillStyle = body[1];
    c.beginPath();
    c.moveTo(-4, 2);
    c.quadraticCurveTo(-5, 12, -8, 16);
    c.lineTo(6, 16);
    c.quadraticCurveTo(4, 12, 3, 2);
    c.closePath();
    c.fill();
    c.fillStyle = body[0];
    c.beginPath();
    c.moveTo(-3, 3);
    c.quadraticCurveTo(-3, 10, -5, 14);
    c.lineTo(-1, 14);
    c.quadraticCurveTo(-1, 8, 0, 3);
    c.closePath();
    c.fill();
    c.fillStyle = body[2];
    for (const s of [-8, -3, 3, 8]) {
      c.beginPath();
      c.arc(s, 17, 2.6, 0, Math.PI);
      c.fill();
    } // the scalloped rim
    c.fillStyle = '#f8f0a0';
    c.fillRect(-1, 15, 2, 4);
    c.restore(); // the clapper
    b.swap.forEach((v, i) => {
      const px = x + (i - (b.swap.length - 1) / 2) * 6;
      c.fillStyle = '#1a1a14';
      c.beginPath();
      c.arc(px, y + 4, 2.6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = map.vines[v]?.tag || '#fff';
      c.beginPath();
      c.arc(px, y + 4, 1.9, 0, Math.PI * 2);
      c.fill();
    });
  }
  // Saltreach Gym in Gemini's look (research/advstyle/pieces/gym_3_saltreach): the painter draws the basins low (dry brick floors,
  // teal puddles, the walkways, a mooring ring for each crate); the water is drawn here as it rises and falls. Full: clear blue over
  // the bricks, the walkways faint under it, the north faces drowned to near the coping, glints, and the crates afloat on their rings.
  const poolList = (m) =>
    (m._poolList ||= [...m.poolTiles].map(([k, p]) => {
      const [x, y] = k.split(',').map(Number),
        ch = m.at(x, y),
        A = m.pools[p].area;
      return {
        x,
        y,
        p,
        ch,
        face: (ch === 'x' || ch === '=') && y < A[1] + 2,
        edge: [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ].filter(([dx, dy]) => !m.poolTiles.has(`${x + dx},${y + dy}`)),
      };
    }));
  const glint = (x, y, k) => {
    let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  function drawPools(c, V) {
    for (const p of Object.keys(map.pools)) {
      const to = poolHigh[p] ? 1 : 0;
      poolLift[p] += Math.max(-0.013, Math.min(0.013, to - poolLift[p]));
    }
    for (const t of poolList(map)) {
      const L = poolLift[t.p];
      if (L <= 0.01) continue;
      const X = t.x * T,
        Y = t.y * T;
      if (X > V.x1 || X + T < V.x0 || Y > V.y1 || Y + T < V.y0) continue;
      if (t.face) {
        const A = map.pools[t.p].area,
          top = A[1] * T,
          line = top + 2 * T - L * (2 * T - 7),
          y0 = Math.max(Y, line);
        if (y0 >= Y + T) continue;
        c.fillStyle = `rgba(52,118,184,${0.82 * Math.min(1, L * 1.4)})`;
        c.fillRect(X, y0, T, Y + T - y0);
        if (line >= Y && line < Y + T) {
          c.fillStyle = `rgba(210,240,255,${0.75 * L})`;
          c.fillRect(X, Math.round(line), T, 1);
          c.fillStyle = `rgba(150,206,240,${0.5 * L})`;
          c.fillRect(X, Math.round(line) + 1, T, 1);
        }
        continue;
      }
      c.fillStyle =
        t.ch === '&' ? `rgba(84,150,206,${0.55 * L})` : t.ch === '=' ? `rgba(70,140,200,${0.5 * L})` : `rgba(44,110,182,${0.84 * L})`;
      c.fillRect(X, Y, T, T);
      for (const [dx, dy] of t.edge) {
        c.fillStyle = `rgba(214,242,255,${0.55 * L})`;
        if (dx) c.fillRect(dx > 0 ? X + T - 1 : X, Y, 1, T);
        else if (dy > 0) c.fillRect(X, Y + T - 1, T, 1);
      }
      for (let i = 0; i < 2; i++) {
        const k = (Math.sin(frame * 0.035 + glint(t.x, t.y, i) * 6.28) + 1) / 2;
        if (k < 0.72) continue; // glints on the water
        const gx = X + Math.floor(glint(t.x, t.y, 10 + i) * 13),
          gy = Y + Math.floor(glint(t.x, t.y, 20 + i) * 14);
        c.fillStyle = `rgba(240,250,255,${(k - 0.72) * 3 * L})`;
        c.fillRect(gx, gy, 3, 1);
        if (k > 0.9) c.fillRect(gx + 1, gy - 1, 1, 3);
      }
    }
    // the round well stands up out of the water: its rim of blue coping, the top of its brick side (the walkway still goes in under it)
    if (map.well && poolLift[map.poolTiles.get(`${Math.floor(map.well[0])},${Math.floor(map.well[1])}`)] > 0.01) {
      const [cx, cy, rx, ry] = map.well.map((v) => v * T),
        L = poolLift[map.poolTiles.get(`${Math.floor(map.well[0])},${Math.floor(map.well[1])}`)];
      c.save();
      c.beginPath();
      c.rect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 14);
      for (const t of poolList(map))
        if (t.ch === '&' && Math.abs(t.x * T + 8 - cx) < rx && Math.abs(t.y * T + 8 - cy) < ry + 10) c.rect(t.x * T + T, t.y * T, -T, T);
      c.clip('evenodd');
      c.fillStyle = '#7e6c58';
      c.beginPath();
      c.ellipse(cx, cy + 8 - 5 * L, rx, ry, 0, 0, Math.PI);
      c.fill(); // the side, drowning as the water rises
      c.fillStyle = '#3c80c4';
      c.beginPath();
      c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      c.fill(); // the well's own water
      c.fillStyle = '#4a72b8';
      c.beginPath();
      c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      c.ellipse(cx, cy, rx - 9, ry - 8, 0, 0, Math.PI * 2);
      c.fill('evenodd');
      c.strokeStyle = '#1e2e58';
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(cx, cy, rx - 0.5, ry - 0.5, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#8eb0e6';
      c.beginPath();
      c.ellipse(cx, cy, rx - 2, ry - 2, 0, Math.PI, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#2a4280';
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * (rx - 9), cy + Math.sin(a) * (ry - 8));
        c.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
        c.stroke();
      } // the blocks' joints
      c.restore();
    }
    // the crates, riding up on their ropes as the water comes in
    for (const k of map.crateAt) {
      const [tx, ty] = k.split(',').map(Number),
        L = poolLift[map.poolTiles.get(k)];
      if (L < 0.5) continue;
      const x = tx * T + 1,
        y = ty * T - 1 + Math.round((1 - L) * 10 + Math.sin(frame * 0.05 + tx * 1.7 + ty) * 0.8),
        a = Math.min(1, (L - 0.5) * 4);
      c.globalAlpha = a;
      c.fillStyle = 'rgba(20,50,90,0.45)';
      c.fillRect(x + 1, y + 13, 14, 3); // its wet shadow on the water
      c.fillStyle = '#3a2414';
      c.fillRect(x, y, 14, 15);
      c.fillStyle = '#8a5a30';
      c.fillRect(x + 1, y + 1, 12, 9);
      c.fillStyle = '#6a4224';
      c.fillRect(x + 1, y + 10, 12, 4); // the lid, the front
      c.fillStyle = '#b07a44';
      c.fillRect(x + 1, y + 1, 12, 1);
      c.fillRect(x + 1, y + 5, 12, 1);
      c.fillStyle = '#5a3a1e';
      c.fillRect(x + 1, y + 4, 12, 1);
      c.fillRect(x + 1, y + 8, 12, 1); // planks
      c.fillStyle = '#c89a5a';
      for (let i = 0; i < 9; i++) c.fillRect(x + 2 + i, y + 8 - Math.round(i * 0.75), 2, 1); // the brace across the lid
      c.fillStyle = '#4a2c16';
      c.fillRect(x + 1, y + 12, 12, 1);
      c.fillStyle = 'rgba(200,236,255,0.6)';
      c.fillRect(x - 1, y + 14, 16, 1); // the waterline on its side
      c.globalAlpha = 1;
    }
  }
  // a sluice wheel on its wooden frame: a brass-bound wheel with six spokes and handles, its hub in the colours of the basins it
  // turns; it spins for a moment after a turn
  function drawWheel(c, w) {
    const cx = w.x * T + 8,
      cy = w.y * T - 3,
      age = frame - (w.turned ?? -999);
    if (age < 60) w.ang = (w.ang || 0) + 0.16 * (1 - age / 60);
    c.fillStyle = 'rgba(30,24,16,0.3)';
    c.beginPath();
    c.ellipse(cx + 1, w.y * T + 15, 15, 3, 0, 0, Math.PI * 2);
    c.fill();
    for (const s of [-1, 1]) {
      c.fillStyle = '#3a2412';
      c.fillRect(cx + s * 13 - 3, cy - 4, 6, w.y * T + 16 - cy + 4);
      c.fillStyle = '#8a5a30';
      c.fillRect(cx + s * 13 - 2, cy - 3, 4, w.y * T + 15 - cy + 3);
      c.fillStyle = '#b07a44';
      c.fillRect(cx + s * 13 - 2, cy - 3, 1, w.y * T + 15 - cy + 3);
    } // the posts
    c.fillStyle = '#3a2412';
    c.fillRect(cx - 16, cy + 7, 32, 6);
    c.fillStyle = '#8a5a30';
    c.fillRect(cx - 15, cy + 8, 30, 4);
    c.fillStyle = '#b07a44';
    c.fillRect(cx - 15, cy + 8, 30, 1); // the beam
    c.fillStyle = '#5a6068';
    c.fillRect(cx - 2, cy, 4, 9);
    c.fillStyle = '#9aa2ac';
    c.fillRect(cx - 1, cy, 1, 9); // the spindle
    c.save();
    c.translate(cx, cy);
    c.rotate(w.ang || 0);
    c.strokeStyle = '#3a2410';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, 10, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#c8903c';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 10, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#e8b860';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0, 0, 10, Math.PI * 1.1, Math.PI * 1.6);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      c.strokeStyle = '#7a4c22';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
      c.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
      c.stroke();
      c.fillStyle = '#3a2410';
      c.beginPath();
      c.arc(Math.cos(a) * 13, Math.sin(a) * 13, 2.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#d8a050';
      c.beginPath();
      c.arc(Math.cos(a) * 13, Math.sin(a) * 13, 1.3, 0, Math.PI * 2);
      c.fill();
    } // spokes, handles
    w.pools.forEach((p, i) => {
      c.fillStyle = map.pools[p].color;
      c.beginPath();
      c.arc(0, 0, 4, (i / w.pools.length) * Math.PI * 2, ((i + 1) / w.pools.length) * Math.PI * 2);
      c.lineTo(0, 0);
      c.fill();
    });
    c.fillStyle = '#20242a';
    c.beginPath();
    c.arc(0, 0, 1.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // Thornwick Gym in Gemini's look (research/advstyle/pieces/gym_4_thornwick): the painter draws the ledges, the pit, the breaks and
  // the deck sunk in the sand; here the vortices turn (a stone's new pit opens and spins up, a closed one is a hairline crack), grains
  // of sand stream down the breaks, the plain stones and the switch-stones sit in the ledges (sunk once pressed; a switch-stone's
  // marks lit once it has taken) and the bridge's deck rises. Below, sand pours from the ceiling onto the piles under open swirls.
  const sinkSwirls = (m) =>
    (m._sinkSwirls ||= (() => {
      const out = [],
        seen = new Set(),
        kindOf = (x, y) => (m.at(x, y) === '%' ? '%' : m.pitTiles?.has(`${x},${y}`) ? m.pitTiles.get(`${x},${y}`) : null);
      for (let y = 0; y < m.h; y++)
        for (let x = 0; x < m.w; x++) {
          const k = kindOf(x, y);
          if (k == null || seen.has(`${x},${y}`)) continue;
          const g = [],
            q = [[x, y]];
          seen.add(`${x},${y}`);
          while (q.length) {
            const [a, b] = q.pop();
            g.push([a, b]);
            for (const [dx, dy] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              const kk = `${a + dx},${b + dy}`;
              if (!seen.has(kk) && kindOf(a + dx, b + dy) === k) {
                seen.add(kk);
                q.push([a + dx, b + dy]);
              }
            }
          }
          const xs = g.map((p) => p[0]),
            ys = g.map((p) => p[1]);
          out.push({
            tiles: g,
            stone: k === '%' ? null : k,
            chute: g.length > 4,
            cx: ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * T,
            cy: ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * T,
            r: ((Math.max(...xs) - Math.min(...xs) + 1) * T) / 2 + 2,
          });
        }
      return out;
    })());
  const pileGroups = (m) =>
    (m._pileGroups ||= (() => {
      const out = [];
      for (const p of m.sandPiles || []) {
        const g = out.find(
          (o) => o.from === p.from && o.stone === p.stone && o.tiles.some(([a, b]) => Math.abs(a - p.x) + Math.abs(b - p.y) <= 1),
        );
        if (g) g.tiles.push([p.x, p.y]);
        else out.push({ from: p.from, stone: p.stone, tiles: [[p.x, p.y]] });
      }
      for (const o of out) {
        o.cx = (o.tiles.reduce((a, t) => a + t[0], 0) / o.tiles.length) * T + 8;
        o.cy = (o.tiles.reduce((a, t) => a + t[1], 0) / o.tiles.length) * T + 8;
        o.chute = o.tiles.length > 4;
      }
      return out;
    })());
  function drawSink(c, V) {
    const inV = (x, y, r = 24) => x > V.x0 - r && x < V.x1 + r && y > V.y0 - r && y < V.y1 + r;
    if (map.sandPiles) {
      for (const g of pileGroups(map)) {
        if (!inV(g.cx, g.cy, 60) || (g.stone != null && !save.flags[`${g.from}:stone${g.stone}`])) continue; // sand pouring down onto a pile
        for (const [tx, ty] of g.chute ? g.tiles.filter((_, i) => i % 2 === 0) : [[g.cx / T - 0.5, g.cy / T - 0.5]]) {
          const x0 = tx * T + 8,
            y1 = ty * T + 8,
            y0 = Math.max(V.y0 - 8, y1 - (g.chute ? 30 : 90)),
            w = g.chute ? 8 : 7;
          if (!g.chute) {
            const gr = c.createLinearGradient(0, y0, 0, y1);
            gr.addColorStop(0, 'rgba(240,200,120,0)');
            gr.addColorStop(0.3, 'rgba(240,200,120,0.32)');
            gr.addColorStop(1, 'rgba(255,220,140,0.55)');
            c.fillStyle = gr;
            c.fillRect(x0 - w / 2, y0, w, y1 - y0);
          }
          for (let i = 0; i < (g.chute ? 2 : 6); i++) {
            const t = (frame * 2.2 + i * 37 + tx * 13) % (y1 - y0),
              gx = x0 - w / 2 + ((i * 5 + tx) % w);
            c.fillStyle = 'rgba(255,236,170,0.85)';
            c.fillRect(gx, y0 + t, 1, 2);
          }
        }
      }
      return;
    }
    if (map.plates) {
      // (Ironvale Gym: the drawbridge comes down on its chains once plate III takes; the blue plates, their numerals lit once taken)
      bridgeLift += Math.max(-0.02, Math.min(0.02, (bridgeUp() ? 1 : 0) - bridgeLift));
      const d = [...map.bridgeTiles].map((k) => k.split(',').map(Number)),
        x0 = Math.min(...d.map((p) => p[0])) * T,
        x1 = (Math.max(...d.map((p) => p[0])) + 1) * T,
        y0 = Math.min(...d.map((p) => p[1])) * T,
        y1 = (Math.max(...d.map((p) => p[1])) + 1) * T;
      if (inV(x0, y0, 80)) {
        const len = (y1 - y0) * bridgeLift; // the deck swings down from the platform's edge: drawn from the top, as long as it has come down
        c.fillStyle = '#2a2a30';
        c.fillRect(x0 - 2, y0, 2, y1 - y0);
        c.fillRect(x1, y0, 2, y1 - y0);
        if (len > 1) {
          c.fillStyle = '#3c3e46';
          c.fillRect(x0, y0, x1 - x0, len);
          c.fillStyle = '#7a7e88';
          c.fillRect(x0 + 1, y0, x1 - x0 - 2, len - 1);
          c.fillStyle = '#5e626c';
          for (let yy = y0 + 6; yy < y0 + len; yy += 8) c.fillRect(x0 + 1, yy, x1 - x0 - 2, 1);
          c.fillStyle = '#9ea2ac';
          for (let xx = x0 + 4; xx < x1 - 2; xx += 8) for (let yy = y0 + 3; yy < y0 + len - 2; yy += 8) c.fillRect(xx, yy, 1, 1);
        }
        c.strokeStyle = '#8a8a90';
        c.lineWidth = 1;
        for (const cx of [x0 + 1, x1 - 1]) {
          c.beginPath();
          c.moveTo(cx, y0 - 10);
          c.lineTo(cx + (cx < (x0 + x1) / 2 ? 2 : -2), y0 + len);
          c.stroke();
        }
      } // the chains
      const n = switchesDown(),
        SW = map.switchText;
      (map.switches || []).forEach((q, k) => {
        const x = q.x * T,
          y = q.y * T,
          b = frame - (q.bounced ?? -999),
          sunk = k < n || b < 20;
        if (!inV(x, y)) return;
        c.fillStyle = '#26282e';
        c.fillRect(x + 1, y + 2, 14, 13);
        c.fillStyle = sunk ? '#2a5ab4' : '#3c78e0';
        c.fillRect(x + 2, y + (sunk ? 4 : 3), 12, 10);
        c.fillStyle = sunk ? '#3c6ec8' : '#6aa0f4';
        c.fillRect(x + 2, y + (sunk ? 4 : 3), 12, 2);
        const lit = k < n,
          txt = SW?.marks?.[k] || String(k + 1);
        c.fillStyle = lit ? '#ffd86a' : '#14203c';
        for (let i = 0; i < txt.length; i++) c.fillRect(x + 8 - txt.length * 1.5 + i * 3, y + (sunk ? 7 : 6), 1, 5);
      });
      return;
    }
    // the swirls: vortices turning, the breaks streaming, a stone's pit opening
    for (const g of sinkSwirls(map)) {
      if (!inV(g.cx, g.cy, g.r + 30)) continue;
      if (g.chute) {
        for (const [tx, ty] of g.tiles)
          for (let i = 0; i < 2; i++) {
            const t = (frame * 1.4 + i * 8 + tx * 5 + ty * 3) % T,
              gx = tx * T + 3 + ((tx * 7 + i * 5 + ty) % 10);
            c.fillStyle = 'rgba(250,222,156,0.8)';
            c.fillRect(gx, ty * T + t, 1, 2);
          }
        continue;
      }
      const open = g.stone == null || stoneOpen(g.stone),
        age = g.stone == null ? 999 : frame - (map.stones[g.stone].opened ?? -999),
        grow = open ? (age < 70 ? Math.max(0, age / 70) : 1) : 0;
      if (!open || grow < 1) {
        c.strokeStyle = 'rgba(90,60,30,0.7)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(g.cx - 9, g.cy - 2);
        c.lineTo(g.cx - 3, g.cy + 1);
        c.lineTo(g.cx + 2, g.cy - 1);
        c.lineTo(g.cx + 9, g.cy + 3);
        c.moveTo(g.cx - 3, g.cy + 1);
        c.lineTo(g.cx - 1, g.cy + 6);
        c.stroke();
      } // a hairline crack in the ground
      if (grow <= 0) continue;
      const R = g.r * grow,
        ry = 0.78;
      c.save();
      c.beginPath();
      c.ellipse(g.cx, g.cy, R, R * ry, 0, 0, Math.PI * 2);
      c.clip();
      const gr = c.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, R);
      gr.addColorStop(0, 'rgba(60,36,16,0.95)');
      gr.addColorStop(0.35, 'rgba(150,104,56,0.75)');
      gr.addColorStop(1, 'rgba(226,186,120,0.15)');
      c.fillStyle = gr;
      c.fillRect(g.cx - R, g.cy - R, R * 2, R * 2);
      for (let k = 0; k < 4; k++) {
        c.strokeStyle = k % 2 ? 'rgba(120,80,40,0.65)' : 'rgba(252,232,178,0.75)';
        c.lineWidth = 1.4;
        c.beginPath();
        for (let t = 0; t <= 1.001; t += 0.06) {
          const r = R * (1 - t) + 1,
            a = frame * 0.07 + (k * Math.PI) / 2 + t * 5.2,
            x = g.cx + Math.cos(a) * r,
            y = g.cy + Math.sin(a) * r * ry;
          if (t === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.restore();
    }
    // the bridge's deck: sunk in the sand, it rises once the last switch-stone has taken
    if (map.bridgeTiles) {
      bridgeLift += Math.max(-0.01, Math.min(0.01, (bridgeUp() ? 1 : 0) - bridgeLift));
      const A = (map._bridgeAxis ||= (() => {
        const d = [...map.bridgeTiles].map((k) => k.split(',').map(Number)),
          x0 = Math.min(...d.map((p) => p[0])),
          x1 = Math.max(...d.map((p) => p[0])),
          end = (xx) => {
            const t = d.filter((p) => p[0] === xx);
            return [(xx + 1) * T, (t.reduce((a, p) => a + p[1], 0) / t.length + 0.5) * T];
          };
        const [ax, ay] = end(x0),
          [bx, by] = end(x1);
        return { ax, ay, L: Math.hypot(bx - ax, by - ay), ang: Math.atan2(by - ay, bx - ax) };
      })()); // (as the painter: a straight span over the stair-stepped tiles)
      if (bridgeLift > 0.01 && inV(A.ax, A.ay, A.L + 40)) {
        c.save();
        c.translate(A.ax, A.ay + Math.round((1 - bridgeLift) * 9));
        c.rotate(A.ang);
        c.globalAlpha = Math.min(1, bridgeLift * 1.6);
        c.fillStyle = '#5e574c';
        c.fillRect(-10, -12, A.L + 18, 25);
        c.fillStyle = '#bcb4a2';
        c.fillRect(-10, -12, A.L + 18, 23); // the deck's slabs
        c.fillStyle = '#8c8472';
        for (let u = -10; u < A.L + 8; u += 12) c.fillRect(u, -12, 1, 23);
        c.fillRect(-10, -1, A.L + 18, 1);
        for (let u = -4; u < A.L + 8; u += 12) c.fillRect(u, -12, 1, 11);
        c.fillStyle = '#ddd6c4';
        c.fillRect(-10, -12, A.L + 18, 1);
        c.globalAlpha = 1;
        c.restore();
      }
    }
    // the stones: a plain round stone, or a switch-stone with its marks
    const disc = (q, sunk, marks, lit, bounce) => {
      const x = q.x * T + 8,
        y = q.y * T + 9 + (sunk ? 2 : 0) + bounce;
      if (!inV(x, y)) return;
      c.fillStyle = 'rgba(60,40,20,0.35)';
      c.beginPath();
      c.ellipse(x + 1, q.y * T + 13, 8, 3, 0, 0, Math.PI * 2);
      c.fill();
      if (!sunk) {
        c.fillStyle = '#5a554e';
        c.beginPath();
        c.ellipse(x, y + 1, 7.5, 4.6, 0, 0, Math.PI * 2);
        c.fill();
      } // its side
      c.fillStyle = '#3e3a34';
      c.beginPath();
      c.ellipse(x, y - 1, 7.5, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = sunk ? '#8e8a82' : '#aaa69c';
      c.beginPath();
      c.ellipse(x, y - 1.5, 6.5, 4, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = sunk ? '#a29e96' : '#cac6bc';
      c.beginPath();
      c.ellipse(x - 1.5, y - 2.5, 3.5, 1.8, 0, 0, Math.PI * 2);
      c.fill();
      if (marks)
        for (let i = 0; i < marks; i++) {
          const mx = x + (i - (marks - 1) / 2) * 3.2,
            my = y - 1.5;
          if (lit) {
            c.fillStyle = 'rgba(255,190,80,0.35)';
            c.beginPath();
            c.arc(mx, my, 2.6, 0, Math.PI * 2);
            c.fill();
          }
          c.fillStyle = lit ? '#ffcc5a' : '#4a4640';
          c.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
        }
    };
    (map.stones || []).forEach((q, i) => disc(q, stoneOpen(i), 0, false, 0));
    const n = switchesDown();
    (map.switches || []).forEach((q, k) => {
      const b = frame - (q.bounced ?? -999);
      disc(q, k < n, k + 1, k < n, b < 24 ? Math.round(Math.sin((b / 24) * Math.PI) * 2) : 0);
    });
  }
  // the three gauge tanks over the dais (the painter draws the panel and the glass): each tube shows its basin's water
  function drawTanks(c, o) {
    const X0 = o.x * T,
      Y0 = o.y * T,
      Wp = o.w * T,
      Hp = o.h * T,
      ps = Object.keys(map.pools),
      t0 = Y0 + 18,
      t1 = Y0 + Hp - 26;
    ps.forEach((p, i) => {
      const cx = Math.round(X0 + (Wp * (i + 1)) / (ps.length + 1)),
        lv = t1 - (t1 - t0) * (0.12 + 0.82 * poolLift[p]),
        col = map.pools[p].color;
      c.fillStyle = col;
      c.fillRect(cx - 6, Math.round(lv), 12, Math.round(t1 - lv));
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(cx - 6, Math.round(lv), 12, 2);
      c.fillRect(cx - 4, Math.round(lv) + 3, 2, Math.max(0, Math.round(t1 - lv) - 5));
      for (let k = 0; k < 2; k++) {
        const by = t1 - ((frame * 0.4 + k * 23 + i * 11) % Math.max(1, t1 - lv));
        if (by > lv + 2) {
          c.fillStyle = 'rgba(255,255,255,0.5)';
          c.fillRect(cx - 1 + k * 3, Math.round(by), 2, 2);
        }
      }
    }); // (bubbles rising)
  }
  // ---------------------------------------------------------------- the 2.5D view (web/adventure/ow25.js, a look test, 2026-12-11)
  // Only the picture changes: the 2D art stood up in depth under the battle camera; the same walking, tiles, warps and battles.
  // Its own setting ('pbr.hl25'), off by default; the V key or the 2.5D button. The 2D canvas stays on top, transparent, for the
  // speech bubbles, fades, flashes and the battle transitions. Not yet in 2.5D (they stay 2D): dark caves, the sky, under the sea, rooms.
  const v25 = { on: store25(), view: null, loading: null, map: null, failed: false };
  function store25(on) {
    try {
      if (on === undefined) return JSON.parse(localStorage.getItem('pbr.hl25') || 'false');
      localStorage.setItem('pbr.hl25', JSON.stringify(on));
    } catch {
      return false;
    }
  }
  function set25(on) {
    v25.on = on;
    store25(on);
    const b = $('adv25Btn');
    if (b) {
      b.textContent = on ? '2.5D on' : '2.5D';
      b.setAttribute('aria-pressed', String(on));
    }
    if (!on) $('advCanvas25').hidden = true;
  }
  const v25ok = () => !vista;
  function draw25(C, V) {
    if (!v25.view) {
      if (!v25.loading && !v25.failed)
        v25.loading = import('/adventure/ow25.js')
          .then((M) => {
            if (!M.supported()) throw new Error('no WebGL');
            v25.view = M.createOW25($('advCanvas25'), () => {
              console.warn('[adv25] WebGL lost: back to 2D');
              v25.view = null;
              v25.map = null;
              v25.failed = true;
              $('advCanvas25').hidden = true;
            });
          })
          .catch((e) => {
            console.warn('[adv25] back to 2D:', e);
            v25.failed = true;
            set25(false);
          });
      return false;
    }
    if (v25.map !== map || v25.art !== art || v25.n !== art.items.length) {
      v25.view.setMap(map, art);
      v25.map = map;
      v25.art = art;
      v25.n = art.items.length;
    } // (n: a tree cut or a rock smashed takes its item out: the map is stood up again)
    const items = dynItems([], V);
    v25.view.render({ C, items, frame, V, cw: CW, ch: CH, night: night25() });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    if (map.weather && !map.indoor) {
      ctx.setTransform(ZOOM, 0, 0, ZOOM, -C.cx * ZOOM, -C.cy * ZOOM);
      try {
        art.sky(ctx, frame, V);
      } catch {}
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } // (rain, snow, sand, ash: over the picture, as in 2D)
    if (map.dark) {
      // a dark cave: the same small circle of sight as in 2D (wide with the Glow Lantern), round where the camera sees the player
      const R = (canField('flash') ? 7.5 : 2.2) * T,
        a = v25.view.project(P.x, P.y, 8),
        b = v25.view.project(P.x + R, P.y, 8);
      if (a.ok) {
        const r = Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)),
          g = ctx.createRadialGradient(a.x, a.y, r * 0.55, a.x, a.y, r);
        g.addColorStop(0, 'rgba(4,3,8,0)');
        g.addColorStop(1, 'rgba(4,3,8,0.94)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, CW, CH);
      }
    }
    $('advCanvas25').hidden = false;
    for (const o of [P, ...people])
      if (o.emote) {
        // the speech bubbles, over the heads where the camera sees them (as big as in 2D)
        const x = o === P ? P.x : o.px,
          y = (o === P ? P.y : o.py) - (o.legend ? 20 : 0),
          s = v25.view.project(x, y, 0);
        if (s.ok) {
          ctx.setTransform(ZOOM, 0, 0, ZOOM, s.x - x * ZOOM, s.y - y * ZOOM);
          drawEmote(ctx, x, y, o.emote);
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
    const d = HOOKS.darkness(hourNow());
    if (d <= 0) return null;
    const on = Math.min(1, d / 0.4),
      deep = Math.min(1, d / 0.66),
      W = art.W,
      H = art.H,
      gain = Math.max(0.6, Math.min(1.15, 100 / lumOf(art))) * 1.2;
    const NC = NIGHT.map((c) => Math.round(255 + (Math.min(255, c * gain) - 255) * deep));
    const N = (v25.nt ||= { mul: document.createElement('canvas'), add: document.createElement('canvas'), at: -99, art: null });
    let dirty = false;
    if (N.art !== art || frame - N.at >= 4) {
      for (const cv of [N.mul, N.add])
        if (cv.width !== W || cv.height !== H) {
          cv.width = W;
          cv.height = H;
        }
      const L = d > 0.1 ? nightLights() : [],
        m = N.mul.getContext('2d'),
        a = N.add.getContext('2d');
      m.globalCompositeOperation = 'source-over';
      m.globalAlpha = 1;
      m.fillStyle = `rgb(${NC})`;
      m.fillRect(0, 0, W, H);
      layLights(m, L, 0, 0, 0.95, false, on);
      a.clearRect(0, 0, W, H);
      layLights(a, L, 0, 0, 0.7, true, on); // (stronger than the 2D night's 0.46: seen at a slant the pools read weaker)
      N.at = frame;
      N.art = art;
      dirty = true;
    }
    return { mul: N.mul, add: N.add, tint: NC, dirty };
  }
  // the things drawn over the ground that change as you play (the player, people, the follower, pickups, the hooks' props): the 2D
  // view sorts them in with the painter's own (art.items); the 2.5D view (ow25.js) stands each on a card at x (h, w: its box)
  function dynItems(items, V) {
    items.push({ y: P.y, x: P.x, h: 40, w: 40, me: true, draw: (c) => drawPlayer(c) });
    if (P.rod && !P.hide) items.push({ y: P.y + (P.face === 'up' ? -0.5 : 0.5), x: P.x, h: 40, w: 64, draw: (c) => drawRod(c) }); // (fishing: the rod and its float, behind the player when facing the water up)
    if (
      !P.hide &&
      !P.surf &&
      follow.key &&
      !follow.away &&
      !map.noFollow &&
      map.biome !== 'sky' &&
      map.biome !== 'underwater' &&
      !people.some((n) => Math.abs(n.px - follow.x) < 13 && Math.abs(n.py - follow.y) < 13)
    )
      items.push({ y: follow.y, x: follow.x, h: 56, w: 56, draw: (c) => drawFollower(c) }); // (never drawn into a person: "Pikachu ears on the Old Fisher")
    for (const n of people)
      items.push({ y: n.py, x: n.px, h: n.legend ? 140 : 44, w: n.legend ? 150 : 40, person: n, draw: (c) => drawPerson(c, n) });
    for (const it of map.items || []) {
      if (it.hidden || picked(it)) continue;
      const x = it.x * T + 8,
        y = it.y * T + 12;
      items.push({
        y,
        x,
        h: 16,
        w: 16,
        draw: (c) => {
          c.fillStyle = 'rgba(24,60,32,0.3)';
          c.beginPath();
          c.ellipse(x + 1, y + 1, 5, 2, 0, 0, Math.PI * 2);
          c.fill();
          // (an original pickup, not a Poké Ball: Sondre 2026-11-29, the overworld stays free of the games' designs) a small tied
          // canvas satchel with a brass clasp, glinting now and then
          if (BRAND.pokeBalls) {
            c.fillStyle = '#15151b';
            c.beginPath();
            c.arc(x, y - 5, 5, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = '#e0302a';
            c.beginPath();
            c.arc(x, y - 5, 4, Math.PI, 0);
            c.fill();
            c.fillStyle = '#f4f4f6';
            c.beginPath();
            c.arc(x, y - 5, 4, 0, Math.PI);
            c.fill();
            c.fillStyle = '#15151b';
            c.fillRect(x - 4, y - 6, 8, 1);
            c.fillRect(x - 2, y - 7, 4, 3);
            c.fillStyle = '#fff';
            c.fillRect(x - 1, y - 6, 2, 1);
            if ((frame >> 5) % 4 === 0) c.fillRect(x - 2, y - 8, 1, 1);
            return;
          } // (BRAND: a Poké Ball in this build, web/adventure/brand.js)
          c.fillStyle = '#15151b';
          c.fillRect(x - 5, y - 8, 10, 8);
          c.fillRect(x - 4, y - 9, 8, 1);
          c.fillRect(x - 2, y - 11, 4, 2);
          c.fillStyle = '#b8874e';
          c.fillRect(x - 4, y - 7, 8, 6);
          c.fillStyle = '#d4a868';
          c.fillRect(x - 4, y - 7, 8, 2);
          c.fillStyle = '#8a5e32';
          c.fillRect(x - 4, y - 2, 8, 1);
          c.fillStyle = '#5a3a1e';
          c.fillRect(x - 1, y - 10, 2, 3);
          c.fillStyle = '#f2c94c';
          c.fillRect(x - 1, y - 5, 2, 2);
          if ((frame >> 5) % 4 === 0) {
            c.fillStyle = '#fff';
            c.fillRect(x + 2, y - 8, 1, 1);
            c.fillRect(x - 3, y - 11, 1, 1);
          }
        },
      });
    }
    const BERRY_COL = {
      oranberry: '#3a6ae8',
      sitrusberry: '#f3c63a',
      pechaberry: '#f58ab8',
      cheriberry: '#e8341c',
      rawstberry: '#5ac878',
      chestoberry: '#7a4ad0',
      aspearberry: '#f0e070',
    };
    for (const sg of map.signs || []) {
      if (!sg.berry) continue;
      const x = sg.x * T + 8,
        y = sg.y * T + 14,
        ripe = save.flags?.[berryFlag(sg)] !== W.SIDE?.berryDay?.();
      items.push({
        y,
        x,
        h: 30,
        w: 24,
        draw: (c) => {
          c.fillStyle = 'rgba(24,60,32,0.3)';
          c.beginPath();
          c.ellipse(x + 1, y, 9, 3, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#2a1c10';
          c.fillRect(x - 2, y - 9, 5, 9);
          c.fillStyle = '#7a5030';
          c.fillRect(x - 1, y - 9, 3, 9);
          c.fillStyle = '#a06a3c';
          c.fillRect(x - 1, y - 9, 1, 9); /* (polish: an inked berry tree in the trees' style) */
          for (const [r0, col, dx0, dy0] of [
            [9, '#1e3a1c', 0, 0],
            [8, '#2e6a30', 0, 0],
            [6, '#3f8a40', -1, -1],
            [4, '#62aa52', -2, -3],
            [1.5, '#9ed27a', -3, -4],
          ]) {
            c.fillStyle = col;
            c.beginPath();
            c.arc(x + dx0, y - 15 + dy0, r0, 0, Math.PI * 2);
            c.fill();
          }
          if (ripe)
            for (const [a, b] of [
              [-5, -13],
              [3, -17],
              [2, -10],
              [-2, -19],
              [5, -12],
            ]) {
              c.fillStyle = '#1a1a22';
              c.fillRect(x + a - 1, y + b - 1, 4, 4);
              c.fillStyle = BERRY_COL[sg.berry] || '#e8341c';
              c.fillRect(x + a, y + b, 2, 2);
              c.fillStyle = '#fff';
              c.fillRect(x + a, y + b, 1, 1);
            }
        },
      });
    }
    for (const it of map.items || []) {
      if (!it.hidden || picked(it)) continue;
      const ph = (frame + it.x * 37 + it.y * 53) % 300;
      if (ph > 14) continue; // (a hidden item glints now and then)
      const x = it.x * T + 8,
        y = it.y * T + 9,
        k = Math.sin((ph / 14) * Math.PI);
      items.push({
        y: y + 4,
        draw: (c) => {
          c.fillStyle = `rgba(255,255,230,${0.9 * k})`;
          c.fillRect(x - 3 * k, y, 6 * k + 1, 1);
          c.fillRect(x, y - 3 * k, 1, 6 * k + 1);
        },
      });
    }
    HOOKS.ctx.flags = save?.flags || null;
    HOOKS.ctx.hour = hourNow();
    if (map.id === HOOKS.FROGS.map) frogPads(items);
    if (HOOKS.ctx.notes.length) floatNotes(items); // (Mistral's bell tune: a ♪ rising from each chime as it rings)   // (Sourmire's frog chorus: the singers' pads and the risen path)
    for (const p of map.hookProps || []) {
      if (!HOOKS.propHere(p)) continue;
      if (p.code) {
        codeProp(items, p);
        continue;
      }
      const name = p.img(save?.flags),
        dim = name.endsWith('#dim'),
        im = dim ? hookDim(name) : hookImg(name),
        sz = HOOKS.HOOK_SPRITES[dim ? name.slice(0, -4) : name];
      if (!sz) continue; // (the threads' pylons, stones and caravan, hooks.js propsOn)
      const fx = (p.x + p.w / 2) * T,
        by = (p.y + 1) * T,
        x = Math.round(fx - sz[0] / 2),
        y = by - sz[1] + (p.bob ? Math.round(Math.sin(frame * 0.07 + p.x * 1.7) * 1.5) + 2 : 0); // (bob: a buoy riding the swell, a little sunk in)
      items.push({
        y: by - 1,
        x: fx,
        h: sz[1],
        draw: (c) => {
          if (!p.bob) {
            c.fillStyle = 'rgba(24,60,32,0.3)';
            c.beginPath();
            c.ellipse(fx + 1, by - 2, Math.max(5, sz[0] * 0.42), 3, 0, 0, Math.PI * 2);
            c.fill();
          }
          if (im.complete) c.drawImage(im.cv || im, x, y);
        },
      });
    }
    if (map.id === HOOKS.RING.map) {
      const R = HOOKS.RING,
        cx = R.x * T + T / 2,
        cy = R.y * T + T / 2; // Glimmer Glade's mushroom ring (hooks.js RING): pale toadstools, drawn in code
      R.caps.forEach(([ox, oy], i) =>
        items.push({ y: cy + oy, x: cx + ox, h: 16, w: 16, draw: (c) => drawToadstool(c, cx + ox, cy + oy, i) }),
      );
    }
    for (const b of map.bells || []) items.push({ y: b.y * T + 14, x: b.x * T + 8, h: 30, draw: (c) => drawBell(c, b) });
    for (const w of map.wheels || []) items.push({ y: w.y * T + 15, x: w.x * T + 8, h: 34, draw: (c) => drawWheel(c, w) });
    if (map.pools) for (const o of map.objects) if (o.kind === 'salttanks') items.push({ y: -0.5, draw: (c) => drawTanks(c, o) });
    for (const k of boulders) {
      const [bx, by] = k.split(',').map(Number),
        x = bx * T + 8,
        y = by * T + 15; // a Strength boulder: a round grey rock with a lit top
      items.push({
        y,
        x,
        h: 18,
        draw: (c) => {
          c.fillStyle = 'rgba(20,20,24,0.35)';
          c.beginPath();
          c.ellipse(x + 1, y, 8, 3, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#2c2a2e';
          c.beginPath();
          c.ellipse(x, y - 7, 8.5, 8, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#6e6a70';
          c.beginPath();
          c.ellipse(x, y - 7.5, 7.5, 7, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#9a959c';
          c.beginPath();
          c.ellipse(x - 2, y - 10, 4.5, 3.5, -0.4, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#c8c3ca';
          c.fillRect(x - 4, y - 12, 2, 1);
          c.fillStyle = '#4a464c';
          c.fillRect(x + 2, y - 5, 3, 1);
          c.fillRect(x - 1, y - 3, 2, 1);
        },
      });
    }
    return items;
  }
  function draw() {
    const C = camera(),
      V = { x0: C.cx, y0: C.cy, x1: C.cx + C.vw, y1: C.cy + C.vh };
    if (v25.on && v25ok() && draw25(C, V)) return;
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
    ctx.setTransform(ZOOM, 0, 0, ZOOM, -C.cx * ZOOM, -C.cy * ZOOM);
    if (map.room) {
      // (a room stands in its outer wall with a soft shadow round it, and a threshold at the door: it used to be a bare rectangle on black)
      const w = map.w * T,
        h = map.h * T;
      const WL = 10; // (the outer wall has a thickness, lit along its top and left, in shade along its bottom and right: a building cut open, not a thin frame on black. Round 4)
      for (let k = 5; k >= 1; k--) {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(-WL - 1 - k * 2, -WL + 1 - k * 2, w + WL * 2 + 2 + k * 4, h + WL * 2 + 2 + k * 4);
      }
      ctx.fillStyle = '#120c08';
      ctx.fillRect(-WL - 1, -WL - 1, w + WL * 2 + 2, h + WL * 2 + 2);
      ctx.fillStyle = '#4c3826';
      ctx.fillRect(-WL, -WL, w + WL * 2, h + WL * 2);
      ctx.fillStyle = '#6a5038';
      ctx.fillRect(-WL, -WL, w + WL * 2, 2);
      ctx.fillStyle = '#5a442e';
      ctx.fillRect(-WL, -WL + 2, 1, h + WL * 2 - 2);
      ctx.fillStyle = '#382818';
      ctx.fillRect(-WL, h + WL - 2, w + WL * 2, 2);
      ctx.fillRect(w + WL - 1, -WL + 2, 1, h + WL * 2 - 2);
      ctx.fillStyle = '#2c2016';
      ctx.fillRect(-2, -2, w + 4, h + 4);
      for (let tx = 0; tx < map.w; tx++)
        if (map.at(tx, map.h - 1) === 'D') {
          ctx.fillStyle = '#8a7458';
          ctx.fillRect(tx * T - 1, h, T + 2, WL + 1);
          ctx.fillStyle = '#a89070';
          ctx.fillRect(tx * T - 1, h, T + 2, 1);
          ctx.fillStyle = '#6a5840';
          ctx.fillRect(tx * T - 1, h + WL, T + 2, 1);
        }
    }
    ctx.drawImage(art.ground, 0, 0);
    art.under(ctx, frame, V);
    if (map.vineTiles) drawVines(ctx, V);
    if (map.pools) drawPools(ctx, V);
    if (map.stones || map.switches || map.sandPiles) drawSink(ctx, V);
    const shadow = (x, y) => {
      ctx.fillStyle = 'rgba(24,60,32,0.26)';
      ctx.beginPath();
      ctx.ellipse(x + 1, y, 7, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    if (!P.surf && !P.hide) shadow(P.x, P.y);
    for (const n of people) shadow(n.px, n.py);
    const items = art.items.filter(
      (o) => o.y < 0 || (o.y > V.y0 - 4 && o.y - (o.h || 80) < V.y1 && (o.x == null || (o.x > V.x0 - 60 && o.x < V.x1 + 60))),
    ); // (y < 0: flat things on the ground, drawn first)
    dynItems(items, V);
    items.sort((a, b) => a.y - b.y);
    // behind something tall (a well, a pillar, a palm) the player is hidden, and shows through as a soft pale shape, only where they
    // are covered. The thing itself stays whole: it used to fade to half, which read as a ghost of a prop (the blind judges, 2026-12-06).
    const px0 = P.x - 9,
      px1 = P.x + 9,
      py0 = P.y - 30,
      py1 = P.y + 1,
      over = [];
    for (const o of items) {
      if (!P.hide && o.y > P.y + 1 && (o.oh || o.h || 0) > 18 && o.x != null) {
        const hw = (o.w || 28) / 2,
          top = o.y - (o.oh || o.h),
          ov = Math.min(py1, o.y) - Math.max(py0, top);
        if (o.x + hw > px0 + 3 && o.x - hw < px1 - 3 && ov > 6) over.push(o);
      } /* (a real overlap: more than 6 px of the player hidden) */
      o.draw(ctx, frame, V);
    }
    hidA += ((over.length ? 1 : 0) - hidA) * 0.2;
    if (over.length && hidA > 0.03) {
      try {
        const N = 72,
          ox = Math.round(P.x) - N / 2,
          oy = Math.round(P.y) - N + 14;
        hidCv ||= [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: N, height: N }));
        const [g, m] = hidCv.map((cv) => cv.getContext('2d'));
        for (const q of [g, m]) {
          q.setTransform(1, 0, 0, 1, 0, 0);
          q.globalCompositeOperation = 'source-over';
          q.globalAlpha = 1;
          q.clearRect(0, 0, N, N);
          q.imageSmoothingEnabled = false;
          q.translate(-ox, -oy);
        }
        drawPlayer(g);
        for (const o of over) o.draw(m, frame, V);
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#eaf2ff';
        g.fillRect(0, 0, N, N); // (the player's shape, pale)
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(hidCv[1], 0, 0); // (only where the thing in front covers them)
        ctx.save();
        ctx.globalAlpha = 0.4 * hidA;
        ctx.drawImage(hidCv[0], ox, oy);
        ctx.restore();
      } catch {}
    }
    if (map.indoor)
      for (let ty = Math.max(0, Math.floor(V.y0 / T)); ty < Math.min(map.h, Math.ceil(V.y1 / T)); ty++)
        for (let tx = 0; tx < map.w; tx++)
          if (map.at(tx, ty) === '!') {
            const hot = ventHot(tx, ty),
              x = tx * T,
              y = ty * T;
            if (hot) {
              for (let i = 0; i < 4; i++) {
                const h = 6 + ((frame * 3 + i * 7 + tx * 5) % 8);
                ctx.fillStyle = i % 2 ? 'rgba(255,200,60,0.85)' : 'rgba(240,90,30,0.8)';
                ctx.fillRect(x + 2 + i * 3, y + T - h - 2, 3, h);
              }
            } else {
              ctx.fillStyle = 'rgba(255,120,40,0.25)';
              ctx.fillRect(x + 3, y + 9, 10, 3);
            }
          }
    if (map.laneTiles) drawFans(ctx, V);
    if (map._wx === undefined) map._wx = map.weather || null; // (Route 4's endless rain, paint.js weather: off once the player stops Team Harness's cloud tanks, hooks.js TANKS)
    map.weather = map._wx === 'rain' && map.biome === 'rain' && save?.flags?.['hook:rainstop'] ? null : map._wx;
    if (map.indoor) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, map.w * T, map.h * T);
      ctx.clip();
      art.sky(ctx, frame, V);
      ctx.restore();
    } // (a room's light shafts stay in the room: the sunken wreck's used to run over the black outside it)
    else art.sky(ctx, frame, V);
    for (const o of [P, ...people])
      if (o.emote) drawEmote(ctx, o === P ? P.x : o.px, (o === P ? P.y : o.py) - (o.legend ? 20 : 0), o.emote);
    if (map.dark) {
      // a dark cave (map.dark: Rustvein, Victory Road): a small circle of sight, wide with the Glow Lantern (Flash; POST_GYM3.md)
      const R = (canField('flash') ? 7.5 : 2.2) * T,
        g = ctx.createRadialGradient(P.x, P.y - 8, R * 0.55, P.x, P.y - 8, R);
      g.addColorStop(0, 'rgba(4,3,8,0)');
      g.addColorStop(1, 'rgba(4,3,8,0.94)');
      ctx.fillStyle = g;
      ctx.fillRect(V.x0 - T, V.y0 - T, V.x1 - V.x0 + 2 * T, V.y1 - V.y0 + 2 * T);
    }
    for (const b of bursts)
      if (b.kind === 'motes') {
        b.t++;
        b.x += b.vx * 0.4 + Math.sin((b.t + b.n) / 9) * 0.6;
        b.y += b.vy * 0.5;
        const a = Math.sin((Math.PI * b.t) / b.n); // (the mushroom ring: glowing motes drifting up)
        ctx.fillStyle = `rgba(255,190,245,${a})`;
        ctx.fillRect(b.x - 1, b.y, 3, 1);
        ctx.fillRect(b.x, b.y - 1, 1, 3);
      }
    for (const b of bursts)
      if (b.kind !== 'motes') {
        b.t++;
        b.x += b.vx + Math.sin((b.t + b.y) / 6);
        b.y += b.vy;
        const flap = (b.t >> 2) % 2,
          a = 1 - b.t / b.n; // (bats: little dark wings flapping away)
        ctx.fillStyle = `rgba(28,20,40,${a})`;
        ctx.fillRect(b.x - 1, b.y - 1, 3, 2);
        ctx.fillRect(b.x - 4, b.y - (flap ? 3 : 0), 3, 2);
        ctx.fillRect(b.x + 2, b.y - (flap ? 3 : 0), 3, 2);
      }
    bursts = bursts.filter((b) => b.t < b.n);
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
      const d = HOOKS.darkness(hourNow());
      if (d > 0) {
        const x0 = Math.floor(V.x0) - T,
          y0 = Math.floor(V.y0) - T,
          w = Math.ceil(V.x1 - V.x0) + 2 * T,
          h = Math.ceil(V.y1 - V.y0) + 2 * T,
          on = Math.min(1, d / 0.4),
          deep = Math.min(1, d / 0.66);
        const L = d > 0.1 ? nightLights().filter((l) => l.x + l.r > x0 && l.x - l.r < x0 + w && l.y + l.r > y0 && l.y - l.r < y0 + h) : [];
        if (!nightCv) {
          nightCv = document.createElement('canvas');
          veilCv = document.createElement('canvas');
        }
        for (const cv of [nightCv, veilCv])
          if (cv.width !== w || cv.height !== h) {
            cv.width = w;
            cv.height = h;
          }
        const n = nightCv.getContext('2d'),
          v = veilCv.getContext('2d'),
          gain = Math.max(0.6, Math.min(1.15, 100 / lumOf(art))) * 1.2,
          NC = NIGHT.map((c) => Math.round(255 + (Math.min(255, c * gain) - 255) * deep));
        n.globalCompositeOperation = 'source-over';
        n.globalAlpha = 1;
        n.fillStyle = `rgb(${NC})`;
        n.fillRect(0, 0, w, h);
        v.globalCompositeOperation = 'source-over';
        v.globalAlpha = 1;
        v.clearRect(0, 0, w, h);
        v.fillStyle = `rgba(${VEIL},${(0.36 * deep).toFixed(3)})`;
        v.fillRect(0, 0, w, h);
        v.globalCompositeOperation = 'destination-out';
        const lay = (c, ox, oy, k, own) => layLights(c, L, ox, oy, k, own, on);
        lay(v, x0, y0, 1.2, false);
        lay(n, x0, y0, 0.55, false);
        ctx.drawImage(veilCv, x0, y0);
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(nightCv, x0, y0);
        ctx.globalCompositeOperation = 'source-over';
        lay(ctx, 0, 0, 0.46, true);
      }
    }
    if (map._wx === 'rain' && save?.flags?.['hook:rainstop'] && HOOKS.darkness(hourNow()) < 0.3) {
      // Route 4's rain stopped (hooks.js TANKS): a rainbow over the route
      const cx = (V.x0 + V.x1) / 2,
        cy = V.y1 + (V.y1 - V.y0) * 0.15,
        R = (V.x1 - V.x0) * 0.62;
      ['255,80,80', '255,160,60', '255,230,90', '110,220,110', '90,160,255', '160,110,240'].forEach((c, i) => {
        ctx.strokeStyle = `rgba(${c},0.16)`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, R - i * 5, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      });
    }
    if (map.hookProps) {
      const d = !map.indoor && !map.dark && !['cave', 'underwater'].includes(map.biome) ? HOOKS.darkness(hourNow()) : 0;
      for (const p of map.hookProps || []) {
        const g = HOOKS.propHere(p) && p.glow?.(save?.flags);
        if (!g) continue; // (their lamps, fires and lit stones glow, more as it gets dark)
        const gx = (p.x + p.w / 2) * T + g[0],
          gy = (p.y + 1) * T + g[1],
          k = (0.25 + d * 1.1) * (0.85 + 0.15 * Math.sin(frame * 0.12 + p.x)),
          S = poolSprite(Math.round(g[2]), Math.round(g[2]), g[3]);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.85, 0.6 * k);
        ctx.drawImage(S, Math.round(gx) - (S.width >> 1), Math.round(gy) - (S.height >> 1));
        ctx.restore();
      }
    }
    if (map.id === HOOKS.RING.map && HOOKS.isNight(HOOKS.phaseOf(hourNow()))) {
      const R = HOOKS.RING,
        cx = R.x * T + T / 2,
        cy = R.y * T + T / 2,
        S = poolSprite(10, 10, '230,170,255'); // (the ring's toadstools glow at night)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [ox, oy] of R.caps) {
        ctx.globalAlpha = 0.42 * (0.75 + 0.25 * Math.sin(frame * 0.08 + ox));
        ctx.drawImage(S, Math.round(cx + ox) - 10, Math.round(cy + oy - 4) - 10);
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
      const t = busy.t,
        B = busy,
        major = B.trainer && MAJOR.test(B.trainer),
        flashes = B.trainer ? 14 : 32;
      if (t < flashes) {
        ctx.fillStyle = Math.floor(t / 4) % 2 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, 0, CW, CH);
      } else if (!B.trainer) {
        const k = Math.min(1, (t - 32) / 18);
        ctx.fillStyle = '#000';
        for (let i = 0; i < 8; i++)
          (ctx.fillRect(0, (i * CH) / 8, CW * k, CH / 16), ctx.fillRect(CW * (1 - k), (i * CH) / 8 + CH / 16, CW * k, CH / 16));
      } // (wild: the bars)
      else if (!major) {
        // an ordinary trainer: the screen closes in a spiral of black squares, from the edge to the middle
        const n = 12,
          m = Math.ceil((n * CH) / CW),
          cw = CW / n,
          ch = CH / m,
          order = spiralOrder(n, m),
          k = Math.min(1, (t - flashes) / 34),
          upTo = Math.floor(k * order.length);
        ctx.fillStyle = '#05060c';
        for (let i = 0; i < upTo; i++) {
          const [x, y] = order[i];
          ctx.fillRect(Math.floor(x * cw), Math.floor(y * ch), Math.ceil(cw) + 1, Math.ceil(ch) + 1);
        }
      } else {
        // a leader, a rival, a boss: two black halves slash in on the diagonal, a bright seam between them, then they close
        const k = Math.min(1, (t - flashes) / 22),
          e = 1 - (1 - k) ** 3,
          close = Math.min(1, Math.max(0, (t - flashes - 22) / 12));
        ctx.save();
        ctx.fillStyle = '#05060c';
        const lt = (0.575 * e + 0.425 * close) * CW,
          lb = (0.425 * e + 0.575 * close) * CW,
          rt = CW - 0.425 * e * CW,
          rb = CW - 0.575 * e * CW; // (the halves meet on the seam (0.575, 0)-(0.425, 1), then the left one covers all)
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(lt, 0);
        ctx.lineTo(lb, CH);
        ctx.lineTo(0, CH);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(CW, 0);
        ctx.lineTo(rt, 0);
        ctx.lineTo(rb, CH);
        ctx.lineTo(CW, CH);
        ctx.closePath();
        ctx.fill();
        if (k >= 1 && close < 1) {
          ctx.strokeStyle = `rgba(214,245,49,${1 - close})`;
          ctx.lineWidth = 6 * (1 - close) + 1;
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
  function spiralOrder(n, m) {
    const key = n + 'x' + m;
    if (spirals[key]) return spirals[key];
    const out = [];
    let x0 = 0,
      y0 = 0,
      x1 = n - 1,
      y1 = m - 1;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) out.push([x, y0]);
      for (let y = y0 + 1; y <= y1; y++) out.push([x1, y]);
      if (y0 < y1) for (let x = x1 - 1; x >= x0; x--) out.push([x, y1]);
      if (x0 < x1) for (let y = y1 - 1; y > y0; y--) out.push([x0, y]);
      x0++;
      y0++;
      x1--;
      y1--;
    }
    return (spirals[key] = out);
  }
  // ---- the night's lights: where a lamp, a fire, a lighthouse or a lit window stands on this map (art pixels). The lit spot is
  // read off the picture itself (its warm bright pixels: a lamp's panes, a window), so a new lamp or house needs nothing here.
  const LIT = {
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
  const LITCOL = {
    lighthouse: '255,236,184',
    sparkfire: '255,170,80',
    wyrmbrazier: '255,160,80',
    boglamp: '190,255,170',
    gllamp: '255,190,240',
    gllights: '255,190,240',
  }; // (round 4: every town's lamps and windows are the one warm colour; only a fire, the bog's marsh lights and the glade's fairy lights keep their own)
  const LITHOUSE = /^(house|bighouse|center|mart|gym|lab|duskcottage|witchcottage|glcottage)/;
  let nightL = null,
    nightCv = null,
    veilCv = null;
  const litCache = new WeakMap();
  // (the night's one blue, and the colour of light let through it; how bright a map's ground is, measured once; a pool of light as
  //  a picture: three flat steps with dithered edges, in whole map pixels; a triangle filled row by row, for the lighthouse's beam)
  const NIGHT = [84, 98, 168],
    VEIL = '40,52,110',
    LIGHT = '255,200,128',
    BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
    pools = new Map();
  const lumOf = (A) => {
    if (A.lum != null) return A.lum;
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(A.ground, 0, 0, 32, 32);
      const D = g.getImageData(0, 0, 32, 32).data;
      let sum = 0,
        n = 0;
      for (let i = 0; i < D.length; i += 4)
        if (D[i + 3] > 0) {
          sum += 0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2];
          n++;
        }
      A.lum = n ? Math.max(30, sum / n) : 100;
    } catch {
      A.lum = 100;
    }
    return A.lum;
  };
  function poolSprite(rx, ry, col) {
    const k = rx + ':' + ry + ':' + col;
    if (pools.has(k)) return pools.get(k);
    const w = rx * 2 + 1,
      h = ry * 2 + 1,
      c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d'),
      im = g.createImageData(w, h),
      [R, G, B] = col.split(',').map(Number);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const q = Math.hypot((x - rx) / (rx + 0.5), (y - ry) / (ry + 0.5)) + (BAYER4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.13,
          a = q < 0.36 ? 0.8 : q < 0.66 ? 0.48 : q < 0.97 ? 0.22 : 0;
        if (!a) continue;
        const o = (y * w + x) * 4;
        im.data[o] = R;
        im.data[o + 1] = G;
        im.data[o + 2] = B;
        im.data[o + 3] = Math.round(a * 255);
      }
    g.putImageData(im, 0, 0);
    pools.set(k, c);
    return c;
  }
  function triFill(c, ax, ay, bx, by, cx, cy) {
    const P3 = [
        [ax, ay],
        [bx, by],
        [cx, cy],
      ],
      y0 = Math.floor(Math.min(ay, by, cy)),
      y1 = Math.ceil(Math.max(ay, by, cy));
    for (let y = y0; y <= y1; y++) {
      let l = Infinity,
        r = -Infinity;
      for (let i = 0; i < 3; i++) {
        const [x1, yA] = P3[i],
          [x2, yB] = P3[(i + 1) % 3];
        if ((yA <= y && yB >= y) || (yB <= y && yA >= y)) {
          const x = yA === yB ? x1 : x1 + ((x2 - x1) * (y - yA)) / (yB - yA);
          l = Math.min(l, x, yA === yB ? x2 : x);
          r = Math.max(r, x, yA === yB ? x2 : x);
        }
      }
      if (r >= l) c.fillRect(Math.round(l), y, Math.max(1, Math.round(r) - Math.round(l)), 1);
    }
  }
  function litSpots(im) {
    // { cx, cy, cells: [[x, y, n]] } of an image's lit pixels, or null while it loads
    if (!(im.width || im.naturalWidth) || im.complete === false) return null;
    if (litCache.has(im)) return litCache.get(im);
    const w = im.width,
      h = im.height,
      c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    let out = { cx: w / 2, cy: h * 0.22, n: 0, cells: [] };
    try {
      const D = g.getImageData(0, 0, w, h).data,
        cell = new Map();
      let sx = 0,
        sy = 0,
        n = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            R = D[i],
            G = D[i + 1],
            B = D[i + 2];
          if (D[i + 3] < 200 || R < 222 || G < 168 || B > R * 0.72 || R - B < 64) continue;
          sx += x;
          sy += y;
          n++;
          const k = (x >> 3) + (y >> 3) * 1000,
            e = cell.get(k) || [0, 0, 0];
          e[0] += x;
          e[1] += y;
          e[2]++;
          cell.set(k, e);
        }
      const cells = [...cell.values()]
        .filter((e) => e[2] >= 6)
        .sort((a, b) => b[2] - a[2])
        .slice(0, 12)
        .map((e) => [e[0] / e[2], e[1] / e[2], e[2]]);
      if (n >= 3) out = { cx: sx / n, cy: sy / n, n, cells };
    } catch {}
    litCache.set(im, out);
    return out;
  }
  // every light's shape into c, k times as strong: in its own colour (own), or as the light let through (the 2D night and the 2.5D one)
  function layLights(c, L, ox, oy, k, own, on) {
    const fl = (l) => (l.fire ? 0.82 + 0.18 * Math.sin(frame * 0.21 + l.x) : 1);
    for (const l of L) {
      const A = k * l.a * on * fl(l),
        col = own ? l.col : LIGHT; // (every light's shape into c, k times as strong: in its own colour, or as the light let through)
      if (l.beam) {
        const a = frame * 0.011;
        c.fillStyle = `rgb(${col})`;
        for (const side of [0, Math.PI])
          for (const [wd, len, q] of [
            [0.2, 1, 0.13],
            [0.15, 0.66, 0.15],
            [0.1, 0.36, 0.2],
          ]) {
            c.globalAlpha = Math.min(1, A * q);
            triFill(
              c,
              l.x - ox,
              l.y - oy,
              l.x - ox + Math.cos(a + side - wd) * l.r * len,
              l.y - oy + Math.sin(a + side - wd) * l.r * len * 0.6,
              l.x - ox + Math.cos(a + side + wd) * l.r * len,
              l.y - oy + Math.sin(a + side + wd) * l.r * len * 0.6,
            );
          }
      } else {
        c.globalAlpha = Math.min(1, A);
        const S = poolSprite(Math.round(l.r), Math.round(l.ry || l.r * (l.flat ? 0.58 : 1)), col);
        c.drawImage(S, Math.round(l.x - ox) - (S.width >> 1), Math.round(l.y - oy) - (S.height >> 1));
      }
    }
    c.globalAlpha = 1;
  }
  function nightLights() {
    if (nightL && nightL.art === art && (nightL.done || frame - nightL.at < 45)) return nightL.list;
    const list = [];
    let done = true;
    for (const it of art.items) {
      const o = it.oi != null && it.im ? map.objects?.[it.oi] : null;
      if (!o) continue;
      const R = LIT[o.kind],
        house = !R && LITHOUSE.test(o.kind);
      if (!R && !house) continue;
      const S = litSpots(it.im);
      if (!S) {
        done = false;
        continue;
      }
      const W = it.im.width,
        X = (x) => it.ix + (it.ifl ? W - x : x),
        col = LITCOL[o.kind] || '255,196,112';
      if (R) {
        const fire = o.kind === 'sparkfire' || o.kind === 'wyrmbrazier',
          lx = X(S.cx),
          ly = it.iy + S.cy;
        if (o.kind === 'lighthouse') {
          list.push({ x: lx, y: ly, r: 13, a: 1, col }, { x: lx, y: ly, r: 150, a: 1, col, beam: true });
          continue;
        } // (its lamp room, and the beam going round)
        list.push(
          { x: lx, y: ly, r: Math.max(7, Math.round(R * 0.17)), a: 0.9, col, fire },
          { x: it.x, y: it.y - 2, r: Math.round(R * 0.62), a: 0.85, col, fire, flat: true },
        );
      } // (the lamp's own glow, small, so the post under it is still seen ("two stacked ghost circles", Frostmere), and its pool on the ground: flat, as the ground is seen from above)
      else {
        const H = it.im.height,
          foot = it.iy + H - 3;
        let lo = Infinity,
          hi = -Infinity; // (a house: each lit window glows, and its ground-floor windows together throw ONE low pool at the house's foot. Only what is on the wall counts: a bright sign on a roof is not a window ("a light floating on the roof", Thornwick), and a house with no lit window throws nothing)
        for (const [x, y, n] of S.cells.slice(0, 8)) {
          if (y < H * 0.42) continue;
          list.push({ x: X(x), y: it.iy + y, r: 8 + Math.min(5, Math.round(n / 10)), a: 0.9, col });
          if (y > H * 0.5) {
            lo = Math.min(lo, X(x));
            hi = Math.max(hi, X(x));
          }
        }
        if (hi >= lo) list.push({ x: (lo + hi) / 2, y: foot + 4, r: Math.round((hi - lo) / 2) + 15, ry: 9, a: 0.8, col });
      }
    }
    nightL = { art, list, done, at: frame };
    return list;
  }
  function drawStrip(c, img, face, step, x, y) {
    if (img?.width) c.drawImage(img, (STRIP[face] + step) * 32, 0, 32, 32, Math.round(x - 16), Math.round(y - 30), 32, 32);
  }
  // fishing (Sondre 2026-11-29: "we need a fishing animation"): the rod held out, the line cast in an arc, the float bobbing on the
  // water with rings; on a bite it plunges and splashes, and the rod bends
  function drawRod(c) {
    const R = P.rod,
      [dx, dy] = DIRV[P.face],
      t = frame - R.t0,
      side = dx || (P.face === 'down' ? 1 : -1);
    const hx = P.x + (dx ? dx * 5 : side * 6),
      hy = P.y - 12,
      bend = R.bite ? 3 + Math.sin(frame * 0.9) * 2 : 0;
    const tipx = hx + dx * 12 + (dx ? 0 : side * 3),
      tipy = hy - 10 + dy * 6 + bend;
    const fx0 = P.x + dx * 34,
      fy0 = P.y + dy * 30 - 2,
      k = Math.min(1, t / 14); // (cast: 14 frames to land)
    const fx = tipx + (fx0 - tipx) * k,
      fy = tipy + (fy0 - tipy) * k - Math.sin(k * Math.PI) * 14;
    const bob = k < 1 ? 0 : R.bite ? 3 + Math.sin(frame * 1.1) * 1.5 : Math.sin(frame * 0.12) * 1.2;
    c.strokeStyle = '#5b3a1e';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(hx, hy);
    c.quadraticCurveTo((hx + tipx) / 2, (hy + tipy) / 2 - 2 + bend, tipx, tipy);
    c.stroke();
    c.strokeStyle = 'rgba(240,240,240,0.85)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(tipx, tipy);
    c.quadraticCurveTo((tipx + fx) / 2, Math.max(tipy, fy + bob) + (R.bite ? 0 : 6), fx, fy + bob);
    c.stroke();
    if (k >= 1) {
      const r = (frame % 50) / 50,
        rr = R.bite ? 9 : 4 + r * 7;
      c.strokeStyle = `rgba(255,255,255,${R.bite ? 0.7 : 0.5 * (1 - r)})`;
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(fx, fy0 + 2, rr, rr * 0.4, 0, 0, Math.PI * 2);
      c.stroke();
      if (R.bite) {
        c.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 4; i++) c.fillRect(Math.round(fx - 6 + i * 4), Math.round(fy0 - 3 - ((frame * 0.7 + i * 5) % 7)), 2, 2);
      }
    }
    if (!(R.bite && Math.floor(frame / 4) % 2)) {
      c.fillStyle = '#e8341c';
      c.beginPath();
      c.arc(fx, fy + bob - 1, 2.6, Math.PI, 0);
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(fx, fy + bob - 1, 2.6, 0, Math.PI);
      c.fill();
    }
  }
  // What the player rides is seen (the blind visual review, 2026-12-06): on the water the party's own Water-type swims under them,
  // on the sky route its Flying-type carries them (the Pokémon canField asks for), and the Bicycle is a bicycle (rideart.js).
  let RIDE = null,
    onBike = false;
  import('/adventure/rideart.js')
    .then((m) => {
      RIDE = m;
    })
    .catch(() => {});
  const carrier = (type) => healthy().find((p) => roster?.[p.key]?.types?.includes(type))?.key || null; // (only one that can still go: "the player rides Crobat while its party chip shows it fainted", the blind judges, round 4. With none left the raft or the cloud carries the player, who is already out there)
  const mountSheet = (key) => {
    const dex = ownDex(roster?.[key]?.dex);
    if (!dex || !anims?.[dex]) return null;
    const ck = key + ':Walk';
    if (!(ck in monSheets)) {
      monSheets[ck] = null;
      const A = anims[dex].anims.Walk || anims[dex].anims.Idle;
      if (A)
        loadImg(`assets/sprites/${dex}/${A.file}`).then((img) => {
          monSheets[ck] = { img, ...A };
        });
    }
    return monSheets[ck]?.img ? monSheets[ck] : null;
  };
  const FACE_ROW = { down: 0, right: 2, up: 4, left: 6 };
  // (the blind judges, 2026-12-06: the surf mount "a tiny icon-sized sprite at the player's waist", the flyer "a tan oval". A mount is
  //  drawn at the size that carries a person and the rider sits on it: the numbers are rideart.js ridePlan, seen offline first)
  const wideOf = (A) => {
    if (A.wide) return A.wide;
    try {
      const cv = document.createElement('canvas');
      cv.width = A.w;
      cv.height = A.img.height;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(A.img, 0, 0);
      const d = g.getImageData(0, 0, A.w, cv.height).data,
        rows = Math.max(1, Math.round(A.img.height / A.h)),
        out = [];
      for (let r = 0; r < rows; r++) {
        let l = A.w,
          rr = -1;
        for (let y = 0; y < A.h; y++)
          for (let x = 0; x < A.w; x++)
            if (d[((r * A.h + y) * A.w + x) * 4 + 3] > 40) {
              if (x < l) l = x;
              if (x > rr) rr = x;
            }
        out.push(rr < 0 ? Math.round(A.w * 0.6) : rr - l + 1);
      }
      return (A.wide = out);
    } catch {
      return (A.wide = []);
    }
  };
  // (the blind judges, round 4: "Starmie collapses into a thin sliver", "rider and Crobat merge into a purple tangle". The line of a
  //  mount's back, per row and column of its sheet: the lowest its outline's top comes over every step of its walk, so the rider
  //  sits on the body, not on a wing that beats. -1: nothing there in some step. rideart.js picks the rows and the seat from it)
  const backOf = (A) => {
    if (A.backs) return A.backs;
    try {
      const cv = document.createElement('canvas');
      cv.width = A.img.width;
      cv.height = A.img.height;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(A.img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data,
        rows = Math.max(1, Math.round(A.img.height / A.h)),
        n = Math.max(1, Math.round(A.img.width / A.w)),
        out = [];
      for (let r = 0; r < rows; r++) {
        const t = [];
        for (let x = 0; x < A.w; x++) {
          let worst = -1;
          for (let f = 0; f < n; f++) {
            let top = -1;
            for (let y = 0; y < A.h; y++)
              if (d[((r * A.h + y) * cv.width + f * A.w + x) * 4 + 3] > 40) {
                top = y;
                break;
              }
            if (top < 0) {
              worst = -1;
              break;
            }
            worst = Math.max(worst, top);
          }
          t.push(worst);
        }
        out.push(t);
      }
      return (A.backs = out);
    } catch {
      return (A.backs = []);
    }
  };
  const rideOf = (A) => {
    if (A.ride) return A.ride;
    const all = [0, 1, 2, 3, 4, 5, 6, 7].map((r) => {
      const fy = feetY(A, r);
      return {
        w: wideOf(A)[r] ?? Math.round(A.w * 0.6),
        h: Math.max(4, fy - (headOf(A)[r] ?? fy * 0.4)),
        row: r,
        cw: A.w,
        feet: fy,
        tops: backOf(A)[r],
      };
    });
    const boxes = RIDE.rideRows(all).map((r) => all[r]);
    return (A.ride = { s: RIDE.rideScale(boxes), boxes });
  };
  // the player on a Pokémon, the line it stands (or floats) on at y; returns the plan (half its width, for the foam and the shadow)
  function drawRide(c, A, img, x, y, water) {
    const R = rideOf(A),
      B = R.boxes[(FACE_ROW[P.face] ?? 0) / 2],
      row = B.row,
      s = R.s,
      PL = RIDE.ridePlan(B, P.face, water, s),
      total = A.durations.reduce((a, b) => a + b, 0);
    let k = P.moving || !water ? (frame * 0.6) % total : 0,
      fi = 0;
    while (k >= A.durations[fi]) {
      k -= A.durations[fi];
      fi++;
    }
    const dw = A.w * s,
      dh = A.h * s,
      left = Math.round(x - dw / 2),
      top = Math.round(y + 1 + PL.sink - feetY(A, row) * s);
    const mount = () => {
      c.save();
      if (water) {
        c.beginPath();
        c.rect(left - 1, top - 1, dw + 2, Math.max(0, Math.round(y) + 2 - top));
        c.clip();
      }
      c.drawImage(A.img, fi * A.w, row * A.h, A.w, A.h, left, top, dw, dh);
      c.restore();
    };
    const rider = () => {
      const ry = Math.round(y - PL.feet),
        rx = x - (P.face === 'right' ? PL.back : P.face === 'left' ? -PL.back : 0),
        low = PL.first ? Math.round(y - PL.vis + 6) : ry - PL.cut + 1; // (seated: the legs are not seen; coming towards the camera, what is behind the mount's head is not either)
      c.save();
      c.beginPath();
      c.rect(Math.round(rx - 16), ry - 32, 32, Math.max(0, low - (ry - 32)));
      c.clip();
      drawStrip(c, img, P.face, 0, rx, ry);
      c.restore();
    };
    if (PL.first) {
      rider();
      mount();
    } else {
      mount();
      rider();
    }
    return PL;
  }
  function drawPlayer(c) {
    if (P.hide) return; // (tools/advtiles.mjs: layout pieces without the player)
    const img = strips[heroKey()] || strips.red;
    if (map.biome === 'sky') {
      // riding a flying Pokémon on the sky route: the party's own Flying-type, its shadow on the cloud below
      const bob = Math.round(Math.sin(frame * 0.08) * 2),
        FA = RIDE && mountSheet(carrier('flying')),
        sh = (w) => {
          c.fillStyle = 'rgba(40,70,120,0.25)';
          c.beginPath();
          c.ellipse(P.x + 4, P.y + 10, w, 4, 0, 0, Math.PI * 2);
          c.fill();
        };
      if (FA) {
        sh(Math.min(26, rideOf(FA).boxes[(FACE_ROW[P.face] ?? 0) / 2].w * rideOf(FA).s * 0.5));
        drawRide(c, FA, img, P.x, P.y - 4 + bob, false);
        return;
      }
      sh(14);
      if (RIDE) {
        const B = RIDE.spareCanvas('cloud');
        c.drawImage(B, Math.round(P.x - B.width / 2), Math.round(P.y + 3 + bob - B.height));
      } // (until its sheet is in, or with no Flying-type along: a small cloud carries the player)
      c.save();
      c.beginPath();
      c.rect(Math.round(P.x - 16), Math.round(P.y - 40 + bob), 32, 33);
      c.clip();
      drawStrip(c, img, P.face, 0, P.x, P.y - 4 + bob);
      c.restore();
      return;
    }
    if (map.biome === 'underwater') {
      // diving: the player swims, bubbles rise
      const bob = Math.round(Math.sin(frame * 0.07) * 2);
      drawStrip(c, img, P.face, Math.floor(frame / 12) % 3, P.x, P.y + bob);
      c.fillStyle = 'rgba(220,245,255,0.8)';
      for (let i = 0; i < 3; i++) {
        const t = (frame + i * 20) % 60;
        c.fillRect(Math.round(P.x + 4 + Math.sin((frame + i * 9) * 0.2) * 2), Math.round(P.y - 30 - t * 0.6), 2, 2);
      }
      return;
    }
    if (P.surf) {
      // riding the water: the party's own Water-type, a third of it under the surface, foam where it breaks it, a wake behind
      const bob = Math.round(Math.sin(frame * 0.12)),
        SA = RIDE && mountSheet(carrier('water')),
        DIRS = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] },
        [ux, uy] = DIRS[P.face] || [0, 1];
      const foam = (half) => {
        c.fillStyle = 'rgba(255,255,255,0.9)';
        for (let i = -half; i <= half; i += 4) c.fillRect(Math.round(P.x + i + (((frame >> 3) + i) & 1)), Math.round(P.y + 1 + bob), 3, 1);
        if (P.moving)
          for (let q = 1; q <= 3; q++) {
            const t = q * 6 + ((frame >> 2) % 6),
              sp = (uy ? half * 0.6 : 3) + t * 0.45;
            c.fillStyle = `rgba(255,255,255,${0.75 - q * 0.18})`; // (the wake: two lines of foam opening out behind)
            for (const sd of [-1, 1])
              c.fillRect(
                Math.round(P.x - ux * (half * (ux ? 1 : 0) + t) + (ux ? 0 : sd * sp) - 1),
                Math.round(P.y + 1 - uy * t * 0.6 + (ux ? sd * sp * 0.5 : 0)),
                ux ? 3 : 2,
                1,
              );
          }
      };
      if (SA) {
        const half = Math.max(10, Math.round((rideOf(SA).boxes[(FACE_ROW[P.face] ?? 0) / 2].w * rideOf(SA).s) / 2));
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath();
        c.ellipse(P.x, P.y + 1, half + 3, 4, 0, 0, Math.PI * 2);
        c.fill();
        drawRide(c, SA, img, P.x, P.y + bob, true);
        foam(half);
        return;
      }
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.ellipse(P.x, P.y + 1, 18, 4, 0, 0, Math.PI * 2);
      c.fill(); // (until its sheet is in: a plank raft)
      if (RIDE) {
        const B = RIDE.spareCanvas('raft');
        c.drawImage(B, Math.round(P.x - B.width / 2), Math.round(P.y + 3 + bob - B.height));
      }
      drawStrip(c, img, P.face, 0, P.x, P.y - 4 + bob);
      foam(15);
      return;
    }
    // on the Bicycle (Use in the Bag, or Run with one in the Bag: the same speed, so the same sight). Standing still keeps what was
    // last seen, so the bike does not come and go with every stop; walking a step gets off it.
    if (P.moving) onBike = wantRun();
    if (RIDE && save?.bag?.bicycle > 0 && bikeOk() && (riding || onBike)) {
      const view = P.face === 'down' ? 'front' : P.face === 'up' ? 'back' : 'side',
        B = RIDE.bikeCanvas(view, P.moving ? Math.floor(P.dist / 5) % 2 : 0, P.face === 'left');
      drawStrip(c, img, P.face, 0, P.x, P.y - (view === 'side' ? 8 : 7)); // (seated: the standing frame, up on the saddle, the face clear of the handlebars)
      c.drawImage(B, Math.round(P.x - B.width / 2), Math.round(P.y + 2 - B.height));
      return; // (the bike over the legs)
    }
    drawStrip(c, img, P.face, P.moving ? [1, 0, 2, 0][Math.floor(P.dist / 7) % 4] : 0, P.x, P.y);
  }
  function drawPerson(c, n) {
    if (n.monKey) {
      // a Pokémon standing on the map (maps.js npcs monKey), in a Team Harness crate while caged
      drawMonAt(c, n.monKey, n.px, n.py, { down: 0, right: 2, up: 4, left: 6 }[n.face] ?? 0, frame + n.t, n.goal ? 'Walk' : 'Idle');
      if (n.caged && map.room === 'tower') {
        const x = Math.round(n.px - 10),
          y = Math.round(n.py - 10);
        for (let k = 0; k < 3; k++) {
          c.fillStyle = '#7a5030';
          c.fillRect(x, y + k * 4, 20, 3);
          c.fillStyle = '#9a6c40';
          c.fillRect(x, y + k * 4, 20, 1);
        }
      } // (the Weather Tower's slatted crates, Gemini's: the slats across the Pokémon's front)
      else if (n.caged) {
        const x = Math.round(n.px - 12),
          y = Math.round(n.py - 26);
        c.fillStyle = 'rgba(40,28,18,0.25)';
        c.fillRect(x, y, 24, 28);
        c.strokeStyle = '#4a3220';
        c.lineWidth = 2;
        c.strokeRect(x, y, 24, 28);
        c.fillStyle = '#6b4a2c';
        c.fillRect(x - 1, y - 2, 26, 4);
        c.fillRect(x - 1, y + 26, 26, 4);
        c.fillStyle = '#9aa0a8';
        for (let k = 1; k < 6; k++) c.fillRect(x + k * 4, y + 2, 1, 24);
        c.fillStyle = '#c03a2a';
        c.fillRect(x + 6, y - 2, 12, 3);
      } // (the Harness red band)
      return;
    }
    if (n.legend) {
      drawMonAt(c, n.legend.key, n.px, n.py, 0, frame);
      return;
    }
    if (n.wildMon) {
      drawMonAt(c, n.wildMon, n.px, n.py, { down: 0, right: 2, up: 4, left: 6 }[n.face] ?? 0, frame + n.t, n.goal ? 'Walk' : 'Idle');
      return;
    }
    // (a nurse or a clerk right behind a counter stands on a step: the counter used to hide all but a cap or a sliver of hair)
    if (n.lift === undefined) {
      const oi =
          n.home && map.room
            ? (map.objects || []).findIndex(
                (o) => o.kind === 'counter' && n.home[0] >= o.x && n.home[0] < o.x + (o.w || 1) && o.y === n.home[1] + 1,
              )
            : -1,
        H = oi < 0 ? 0 : art.items.find((it) => it.oi === oi && it.y >= 0)?.h || 34;
      n.lift = oi < 0 || (map.objects[oi].h || 1) > 1 ? 0 : Math.max(8, Math.min(16, H - 26));
    } // (behind a two-tile-deep counter, the Mart's, they already stand clear of it)   // (head and shoulders over the counter's top, whatever its height)
    drawStrip(c, strips[n.sprite], n.face, n.walking || n.goal ? [1, 0, 2, 0][Math.floor((n.walkT || 0) / 8) % 4] : 0, n.px, n.py - n.lift);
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
    const beat = (id) => !!save.beaten?.[id],
      have = new Set(save.badges || []),
      steps = [];
    steps.push({
      title: 'A first partner',
      sub: "Professor Alden's lab, in the south of Brackwater",
      done: !!save.starter,
      way: 'Talk to Professor Alden and choose your first partner.',
    });
    steps.push({
      title: "Wren's first battle",
      sub: 'Outside the lab',
      done: beat('rival_1'),
      way: 'Leave the lab: Wren wants to battle!',
    });
    for (const [id, g] of Object.entries(W.GYMS || {}).sort((a, b) => a[1].order - b[1].order)) {
      if (g.order === 8)
        steps.push({
          title: 'Team Harness at Highcrest Spire',
          sub: 'Up the Cloudway, east of Mistral Heights',
          done: beat('calm_vesk'),
          way: 'Fly the Cloudway east from Mistral Heights and stop Team Harness at Highcrest Spire.',
          closed: capped('mistral'),
        });
      const town = fill(MAPS[g.town || id]?.name || g.town || id);
      steps.push({
        gym: id,
        title: `${town} Gym`,
        sub: `Leader ${W.TRAINERS?.[g.leader]?.name || '?'} · ${(g.type || '').replace(/^./, (c) => c.toUpperCase())} type · ${g.badge || 'Badge'}`,
        done: have.has(id),
        way: GYM_WAY[(g.order || 1) - 1] || '',
        closed: capped(g.town || id),
      });
    }
    steps.push({
      title: 'The Pokémon League',
      sub: 'Through Victory Road to the Crown Spire',
      done: beat('champion_calder'),
      way: 'Go west from Frostmere through Victory Road to the Crown Spire. The League awaits!',
      closed: capped('frostmere'),
    });
    const nx = steps.find((s) => !s.done);
    if (nx) nx.next = true;
    return { now: goal(), steps };
  }
  // where to go next (always shown, small): from the starter, the rival, the badges and the story
  function goal() {
    if (!save) return '';
    const B = save.badges?.length || 0,
      beat = (id) => !!save.beaten?.[id];
    if (!save.starter)
      return map?.id === 'lab'
        ? 'Talk to Professor Alden and choose your first partner.'
        : "Visit Professor Alden's lab in the south of Brackwater.";
    if (!beat('rival_1')) return 'Leave the lab: Wren wants to battle!';
    const gyms = Object.entries(W.GYMS || {}).sort((a, b) => a[1].order - b[1].order),
      next = gyms.find(([id]) => !save.badges.includes(id));
    if (B >= 7 && !beat('calm_vesk')) return 'Fly the Cloudway east from Mistral Heights and stop Team Harness at Highcrest Spire.';
    if (next) {
      const [id, g] = next,
        T = W.TRAINERS?.[g.leader],
        town = MAPS[g.town || id]?.name || g.town;
      const WAY = GYM_WAY[(g.order || 1) - 1] || '';
      const calm = B === 1 && !beat('calm_grunt_w2') ? ' Something is wrong at the Big Windmill on Route 3...' : '';
      return `${WAY} Next: the ${town} Gym (Leader ${T?.name || '?'}, ${g.type || ''}).${calm}`;
    }
    if (!beat('champion_calder')) return 'Go west from Frostmere through Victory Road to the Crown Spire. The League awaits!';
    const wings = ['legend_ember', 'legend_storm', 'legend_frost'].filter((k) => !save.flags['legend:' + k]);
    if (wings.length) return 'You are the Champion! Rumour says rare Pokémon wait in Cinderhorn, Highcrest and Hoarfrost.';
    if (!save.flags['legend:legend_sky'])
      return "They say the sky over Highcrest Spire answers whoever has caught all three birds. And three beasts are said to run across Asterra's routes.";
    return ['roam_raikou', 'roam_entei', 'roam_suicune'].some((k) => !save.flags['legend:' + k])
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
    const g = goal(),
      el = $('advGoal');
    el.textContent = g;
    el.hidden = !g || !hintsOn() || (map?.indoor && !map.id.startsWith('lab'));
    // a Nuzlocke run's badge on the HUD (docs/adventure/NUZLOCKE.md)
    const nz = $('advNz'); // (in the top-right column, under the party chips: it used to sit on top of them)
    const A = Object.values(save?.nz?.areas || {});
    nz.hidden = !save?.nz;
    nz.innerHTML = save?.nz
      ? `<span class="hl-nzt${save.mode === 'nuzlocke' ? '' : ' lost'}">${save.mode === 'nuzlocke' ? 'Nuzlocke' : 'Nuzlocke lost'}</span><span class="hl-nzc">Encounters ${A.length} · Fallen ${(save.nz.fallen || []).length}</span>`
      : '';
  };
  function partyBox() {
    showGoal();
    const box = $('advParty');
    box.replaceChildren();
    for (const p of save?.party || []) {
      const r = roster?.[p.key],
        row = document.createElement('div');
      row.className = 'hl-mon' + (p.hp <= 0 ? ' fnt' : '');
      const ic = document.createElement('canvas');
      ic.width = 64;
      ic.height = 64; // (two canvas pixels to a CSS pixel; the drawn part of the frame alone, as large as fits in half steps: the whole frame at 1x left a 14-pixel speck in the chip. Round 4)
      iconOf(p.key).then((img) => {
        if (!img) return;
        const w = r.icon.w,
          h = r.icon.h,
          t = document.createElement('canvas');
        t.width = w;
        t.height = h;
        const tg = t.getContext('2d', { willReadFrequently: true });
        tg.drawImage(img, 0, 0, w, h, 0, 0, w, h);
        let x0 = w,
          y0 = h,
          x1 = -1,
          y1 = -1;
        try {
          const d = tg.getImageData(0, 0, w, h).data;
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++)
              if (d[(y * w + x) * 4 + 3] > 8) {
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
        const cw = x1 - x0 + 1,
          ch = y1 - y0 + 1,
          k = Math.max(0.5, Math.floor(Math.min(64 / cw, 64 / ch) * 2) / 2);
        const g = ic.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(t, x0, y0, cw, ch, Math.round((64 - cw * k) / 2), Math.round(64 - ch * k), cw * k, ch * k);
      });
      row.append(
        ic,
        Object.assign(document.createElement('b'), { textContent: `${monName(p)}${p.shiny ? ' ✨' : ''}` }),
        Object.assign(document.createElement('span'), { textContent: `Lv. ${p.level}` }),
      );
      const bar = document.createElement('i');
      bar.style.setProperty('--k', Math.max(0, p.hp));
      bar.style.setProperty('--c', p.hp > 0.5 ? '#3fd06a' : p.hp > 0.2 ? '#f3c63a' : '#f04a3a');
      row.append(bar);
      box.append(row);
    }
  }

  // ---------------------------------------------------------------- input (only while this screen is up)
  // (the keys are the player's own, Options → Controls: web/adventure/controls.js; Enter and Escape always work)
  const DIRK = ['up', 'down', 'left', 'right', 'run'],
    heldOf = (acts) => DIRK.find((a) => acts.includes(a));
  addEventListener('keydown', (e) => {
    if (e.key === 'F8' && !root.hidden && !document.getElementById('advBug')) {
      e.preventDefault();
      bugReport();
      return;
    } // (F8: Report a bug)
    if (root.hidden || e.target?.tagName === 'INPUT') return;
    if (menu?.isOpen?.()) {
      if (menu.key(e)) e.preventDefault();
      return;
    }
    if (e.code === 'KeyV' && !CTL.actionsOf(e.code).length && !e.repeat && !busy && !choice && $('advText').hidden) {
      set25(!v25.on);
      e.preventDefault();
      return;
    } // (V: 2D / 2.5D)
    const acts = CTL.actionsOf(e.code),
      k = heldOf(acts),
      isA = acts.includes('a'),
      isB = acts.includes('b');
    if (choice) {
      const d = k && k !== 'run' ? k : isA ? 'a' : isB ? 'b' : null;
      if (d) {
        e.preventDefault();
        choice.key(d);
      }
      return;
    }
    if (k === 'run' && CTL.runMode() === 'toggle') {
      e.preventDefault();
      if (!e.repeat) {
        runOn = !runOn;
        toast(runOn ? 'Running: on' : 'Running: off');
      }
    } // (Options → Running: Toggle)
    else if (k) {
      held.add(k);
      e.preventDefault();
    }
    // (a held key repeats: only a fresh press is a press. Holding B to run made every repeat skip a line of text at once, so the
    // text box flashed by unseen: Sondre 2026-11-29, "There is definetly no dialogue boxes showing")
    if (isA) {
      if (!e.repeat) pressA = true;
      e.preventDefault();
    }
    if (isB) {
      if (!e.repeat) pressB = true;
      if (e.code !== 'Escape') held.add('run');
    }
    if (acts.includes('menu') && !text && !busy) openMenu();
    if (acts.includes('fly') && !text && !busy) flyMenu();
  });
  addEventListener('keyup', (e) => {
    const acts = CTL.actionsOf(e.code),
      k = heldOf(acts);
    if (k) held.delete(k);
    if (acts.includes('b')) held.delete('run');
  });
  addEventListener('blur', () => held.clear());
  {
    const el = $('advStick'),
      knob = el.firstChild;
    let id = null,
      c0 = null;
    const move = (e) => {
      let dx = e.clientX - c0.x,
        dy = e.clientY - c0.y;
      const R = el.offsetWidth / 2,
        n = Math.hypot(dx, dy);
      if (n > R) {
        c0.x += dx - (dx / n) * R;
        c0.y += dy - (dy / n) * R;
        dx = (dx / n) * R;
        dy = (dy / n) * R;
      }
      const ax = Math.abs(dx),
        ay = Math.abs(dy),
        run = n > R * 0.95,
        diag = Math.min(ax, ay) > Math.max(ax, ay) * Math.tan(Math.PI / 6);
      stick =
        Math.hypot(dx, dy) < R * 0.2
          ? null
          : diag
            ? { x: Math.sign(dx) * Math.SQRT1_2, y: Math.sign(dy) * Math.SQRT1_2, run }
            : ax > ay
              ? { x: Math.sign(dx), y: 0, run }
              : { x: 0, y: Math.sign(dy), run };
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      id = e.pointerId;
      el.setPointerCapture(id);
      c0 = { x: e.clientX, y: e.clientY };
      move(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) move(e);
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      stick = null;
      knob.style.transform = '';
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }
  for (const b of root.querySelectorAll('.hl-ab button')) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (choice) return choice.key(k);
      if (k === 'a') pressA = true;
      else {
        pressB = true;
        held.add('run');
      }
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'])
      b.addEventListener(ev, () => {
        if (k === 'b') held.delete('run');
      });
  }
  $('advText').addEventListener('pointerdown', () => {
    pressA = true;
  });
  const worldAt = (e) => {
    const r = cv.getBoundingClientRect(),
      C = camera();
    return [C.cx + (((e.clientX - r.left) / r.width) * CW) / ZOOM, C.cy + (((e.clientY - r.top) / r.height) * CH) / ZOOM];
  };
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !map || !save) return;
    if (text) {
      pressA = true;
      return;
    }
    if (busy || choice || menu?.isOpen?.()) return;
    clickWalk(...worldAt(e));
  });
  cv.addEventListener('pointermove', (e) => {
    if (!map || !save || text || busy) {
      cv.style.cursor = '';
      return;
    }
    cv.style.cursor = clickTarget(...worldAt(e)) ? 'pointer' : '';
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
    if (text || busy || !canField('fly') || map.indoor || map.biome === 'cave' || map.biome === 'underwater') return;
    const towns = Object.values(MAPS).filter((m) => m.fly && save.flags['visit:' + m.id] && !capped(m.id));
    if (!towns.length) return say(['There is nowhere to fly to yet.']);
    busy = { kind: 'wait' };
    // (Fly is chosen on the map: web/adventure/townmap.js; if that page fails to load, the list of towns as before)
    let res;
    try {
      res = await regionMap('fly');
    } catch {
      const i = await choose([...towns.map((m) => ({ label: m.name })), { label: 'Cancel' }], 'Fly where?');
      res = i == null || i >= towns.length ? null : { fly: towns[i].id };
    }
    busy = null;
    const to = res?.fly && MAPS[res.fly];
    if (to?.fly) warpTo(to.id, to.fly.x, to.fly.y, 'down');
  }
  // the region map (the Town Map item, the menu's Town Map, Fly): -> null | { fly: id }
  async function regionMap(mode) {
    const { openTownMap } = await import('/adventure/townmap.js'),
      air = canField('fly') && !map.indoor && map.biome !== 'cave' && map.biome !== 'underwater';
    return openTownMap({
      mode,
      mapId: map.id,
      tile: [tileOf(P.x), tileOf(P.y)],
      outside: lastOutside,
      nz: save.mode === 'nuzlocke' ? save.nz?.areas : null,
      MAPS,
      gyms: W.GYMS || {},
      marks: unfinishedMaps(save.flags, MAPS), // (after the League: a faint mark where something still waits, never what)
      visited: (id) => id === 'brackwater' || !!save.flags['visit:' + id],
      flyable: (id) => air && !!MAPS[id]?.fly && !!save.flags['visit:' + id] && !capped(id),
      closed: (id) => capped(id),
    });
  }
  async function ensureMenu() {
    if (menu) return menu;
    const M = await menuP;
    if (!M?.createMenu) return null;
    menu = M.createMenu({
      host: $('advMenuHost'),
      getSave: () => ({ ...save, name: heroName() }),
      world: W,
      roster: roster || {},
      iconOf,
      send: (m) => sendMsg(m),
      onClose: () => partyBox(),
      onField: useField,
      onBug: () => bugReport(),
      journey: () => journey(),
      hero: (c) => heroFace(c),
    });
    return menu;
  }
  // a field item from the bag (menu.js FIELD): a Repel counts down steps (save.repel, the server keeps it); an Escape Rope walks you out of a cave
  async function useField(id) {
    if (id === 'bicycle') {
      // on and off the Bicycle (riding: the bike's speed without holding Run; off again indoors, in caves and on the water)
      if (riding && !bikeOk()) riding = false; // (already off: walked indoors or into a cave)
      if (riding) {
        riding = false;
        return 'You got off the Bicycle.';
      }
      if (!bikeOk() || P.surf) return 'There is no room to ride a Bicycle here.';
      riding = true;
      return 'You got on the Bicycle! Use it again in the Bag to get off.';
    }
    if (id === 'townmap') {
      // the Town Map (web/adventure/townmap.js)
      let res = null;
      try {
        busy = { kind: 'wait' };
        res = await regionMap('look');
      } catch {
        toast('The map is not ready yet.');
      }
      busy = null;
      const to = res?.fly && MAPS[res.fly];
      if (to?.fly) warpTo(to.id, to.fly.x, to.fly.y, 'down'); // (a town you can fly to, picked on the map)
      return 'close';
    }
    if (id === 'escaperope') {
      if (map.biome !== 'cave') return 'You can only use that in a cave.';
      sendMsg({ t: 'advField', item: id });
      await waitSave();
      const to = caveExit || save.lastCenter;
      caveExit = null;
      flash?.(6);
      warpTo(to.map, to.x, to.y, to.face || 'down');
      return 'close';
    }
    if (save.repel > 0) return 'The last Repel is still working.';
    sendMsg({ t: 'advField', item: id });
    await waitSave();
    return save.repel > 0 ? `${W.ITEMS?.[id]?.name || 'Repel'} sprayed! Wild Pokémon will keep away for ${save.repel} steps.` : null;
  }
  async function openMenu() {
    if (!(await ensureMenu())) {
      toast('The menu is not ready yet.');
      return;
    }
    menu.open('main');
  }

  // ---------------------------------------------------------------- after a battle or a server change: tell what happened
  // the evolution scene (web/adventure/evolve.js): the two Pokémon's first Idle frame
  const sheet = async (k) => {
    const dex = roster?.[k]?.dex,
      a = anims?.[dex]?.anims,
      I = a?.Idle || a?.Walk;
    return I ? { img: await loadImg(`assets/sprites/${dex}/${I.file}`), w: I.w, h: I.h } : null;
  };
  async function evolveScene(from, to, was) {
    try {
      const [{ playEvolution }, A, B] = await Promise.all([import('/adventure/evolve.js'), sheet(from), sheet(to)]);
      busy = { kind: 'wait' };
      await playEvolution({ from: A, to: B, names: { from: was || nameOf(from), to: nameOf(to) }, sfx: () => areaJingle('levelup') });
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
  async function catchScene(L) {
    try {
      const k = L.wild.key,
        [{ playMoment }, sh] = await Promise.all([import('/adventure/badgemoment.js'), sheet(k)]);
      if (!sh?.img?.width) return false;
      // (the frame is mostly air: the drawn part alone, so the Pokémon fills its place)
      const t = document.createElement('canvas');
      t.width = sh.w;
      t.height = sh.h;
      const tg = t.getContext('2d');
      tg.drawImage(sh.img, 0, 0, sh.w, sh.h, 0, 0, sh.w, sh.h);
      let ax = sh.w,
        ay = sh.h,
        bx = -1,
        by = -1;
      const d = tg.getImageData(0, 0, sh.w, sh.h).data;
      for (let y = 0; y < sh.h; y++)
        for (let x = 0; x < sh.w; x++)
          if (d[(y * sh.w + x) * 4 + 3] > 40) {
            if (x < ax) ax = x;
            if (x > bx) bx = x;
            if (y < ay) ay = y;
            if (y > by) by = y;
          }
      if (bx < ax) return false;
      const body = document.createElement('canvas');
      body.width = bx - ax + 1;
      body.height = by - ay + 1;
      body.getContext('2d').drawImage(t, ax, ay, body.width, body.height, 0, 0, body.width, body.height);
      // (its face in a frame, the whole Pokémon standing at the frame's corner, both at their own pixels: the little walking picture alone,
      //  blown up to fill the screen, was a few giant squares. The blind judges, 2026-12-06)
      let art = body;
      const dexId = roster?.[k]?.dex,
        face = (await loadImg(`assets/portraits/${dexId}_Happy.png`)) || (await loadImg(`assets/portraits/${dexId}_Normal.png`));
      // (side by side on one floor line, a gap between them: the Pokémon stood half over the frame's corner, which read as an overlap bug. Round 4)
      if (face?.width) {
        const F = face.width + 4,
          px = F + 5,
          Hh = Math.max(F, body.height) + 2,
          fy = Hh - 2 - F,
          py = Hh - 2 - body.height;
        art = document.createElement('canvas');
        art.width = px + body.width;
        art.height = Hh;
        const g = art.getContext('2d');
        g.fillStyle = '#161830';
        g.fillRect(0, fy, F, F);
        g.fillStyle = '#fff6e0';
        g.fillRect(1, fy + 1, F - 2, F - 2);
        g.fillStyle = '#2a3458';
        g.fillRect(2, fy + 2, F - 4, F - 4);
        g.drawImage(face, 2, fy + 2);
        g.fillStyle = 'rgba(10,12,30,0.45)';
        g.fillRect(px + 2, py + body.height - 2, body.width - 4, 3);
        g.fillRect(px + 4, py + body.height + 1, body.width - 8, 1);
        g.drawImage(body, px, py);
      }
      const where = L.where || (save.party.some((p) => p.key === k) ? 'party' : 'box'),
        place = W.AREAS?.[L.wild.area]?.name || MAPS[L.wild.area]?.name || map?.name || '';
      busy = { kind: 'wait' };
      await playMoment({
        host: momentHost(),
        art,
        tint: TYPE_TINT[roster?.[k]?.types?.[0]] || '#ffd34d',
        roomy: true,
        kick: L.dexNew ? 'NEW IN THE POKÉDEX' : 'CAUGHT',
        name: nameOf(k) + (L.wild.shiny ? ' ✨' : ''),
        label: `${nameOf(k)} caught`,
        from: [`Lv. ${L.wild.level}`, fill(place)].filter(Boolean).join(' · '),
        note:
          where === 'box'
            ? { tag: 'PC BOX', text: 'Your party is full, so it went to the PC box.' }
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
      const it = W.ITEMS[id],
        [{ playMoment }, { itemCanvasBig }] = await Promise.all([import('/adventure/badgemoment.js'), import('/adventure/itemicons.js')]);
      busy = { kind: 'wait' };
      await playMoment({
        host: momentHost(),
        art: itemCanvasBig(id, it),
        kick: 'KEY ITEM',
        name: it.name || id,
        label: `${it.name || id} received`,
        from: 'It went into the Key items pocket.',
        note: it.desc ? { tag: 'USE', text: it.desc } : null,
        sfx: () => areaJingle('item'),
      });
      busy = null;
      return true;
    } catch {
      busy = null;
      return false;
    }
  }
  async function gotItem(id, n, line) {
    if (W.ITEMS?.[id]?.kind === 'key' && (await itemScene(id))) return;
    const off = gotCard(id, n);
    areaJingle('item');
    await sayP([line]);
    off();
  }
  async function badgeScene(B) {
    try {
      const { playBadge } = await import('/adventure/badgemoment.js'),
        G = W.GYMS?.[B.gym] || {};
      const ids = Object.entries(W.GYMS || {})
        .sort((a, b) => (a[1].order || 99) - (b[1].order || 99))
        .map(([id]) => id)
        .slice(0, 8);
      const f = Object.keys(FIELD_BADGE).find((k) => FIELD_BADGE[k] === G.order),
        item = f && W.ITEMS?.[FIELD_ITEM[f]]?.name;
      busy = { kind: 'wait' };
      await playBadge({
        host: momentHost(),
        id: B.gym,
        name: B.name,
        order: G.order,
        total: ids.length || 8,
        gym: G.name,
        leader: W.TRAINERS?.[G.leader]?.name,
        unlock: item ? `The ${item} will now work: it ${FIELD_DOES[f]}.` : null,
        ids,
        have: [...new Set([...(save.badges || []), B.gym])],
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
  function tellNotes(L) {
    const lines = [],
      TR = L.trainer,
      wildName = L.wild ? nameOf(L.wild.key) : '';
    if (L.caught)
      lines.push({
        caught: L,
        text: `${wildName} was added to your ${(L.where ? L.where === 'party' : save.party.some((p) => p.key === L.wild.key)) ? 'party' : 'PC box'}!`,
      }); // (its own moment: catchScene; the text is the fallback)
    else if (L.won && TR) lines.push(...(W.TRAINERS?.[TR.id]?.lose || []), `You defeated ${TR.cls ? TR.cls + ' ' : ''}${TR.name}!`);
    else if (L.won) lines.push(`The wild ${wildName} fainted!`);
    else if (L.ran) lines.push('Got away safely!');
    const gained = (L.notes || []).filter((n) => n.kind === 'xp');
    if (gained.length && (L.won || L.caught)) lines.push(`Your Pokémon gained up to ${Math.max(...gained.map((g) => g.xp))} XP.`);
    if (L.money) lines.push(`You got ₽${L.money} for winning!`);
    if (L.badge) lines.push({ badge: L.badge, text: `{player} received the ${L.badge.name}!` }); // (its own moment: badgeScene; the text is the fallback)
    if (L.reward) lines.push({ got: L.reward, text: `{player} received ${W.ITEMS?.[L.reward]?.name || L.reward}!` }); // (with its card: gotCard)
    for (const t of L.tools || [])
      lines.push(`${TR?.name || 'The Leader'}: You'll need this too. Take it!`, {
        got: t,
        text: `{player} received the ${W.ITEMS?.[t]?.name || t}!`,
      }); // (a badge's own key item, if you never met its giver: server toolsUp)
    const pre = {};
    for (const n of L.notes || []) if (n.kind === 'evolve') pre[n.id] = n.from; // (before its evolution line, it still has its old name)
    for (const n of L.notes || []) {
      if (n.kind === 'evolve') delete pre[n.id];
      const p = [...save.party, ...save.box].find((x) => x.id === n.id),
        nm = p ? p.nick || (pre[n.id] ? nameOf(pre[n.id]) : monName(p)) : '?';
      // (a level up and a new move: cards with the Pokémon on them, menu.js levelUp / learned; the text is the fallback)
      if (n.kind === 'xp' && n.to > n.from)
        lines.push(
          p ? { lvl: n, mon: { ...p, key: pre[n.id] || p.key }, text: `${nm} grew to Lv. ${n.to}!` } : `${nm} grew to Lv. ${n.to}!`,
        );
      if (n.kind === 'learn')
        lines.push(
          p
            ? { learn: n, mon: { ...p, key: pre[n.id] || p.key }, text: `${nm} learned ${moveName(n.move)}!` }
            : `${nm} learned ${moveName(n.move)}!`,
        );
      if (n.kind === 'evolve')
        lines.push(
          `What? ${nameOf(n.from)} is evolving!`,
          { evolve: n },
          `Congratulations! Your ${nameOf(n.from)} evolved into ${nameOf(n.to)}!`,
        ); // (the scene between: evolve.js)
      if (n.kind === 'fallen') lines.push(`${n.nick || nameOf(n.key)} has fallen.`, 'Its journey ends here. It rests in your Memorial.');
    }
    if (L.firstLoss)
      lines.push(
        'Wren: Ha! I won! Our first battle, and I won!',
        "Wren: Don't worry, you'll get stronger. See you out there, {player}!",
        'Your Pokémon were healed.',
      );
    if (L.blackout)
      lines.push(
        'You have no more Pokémon that can fight!',
        `You dropped ₽${L.blackout.lost} in panic...`,
        '... ... ...',
        L.blackout.boxed
          ? `You hurried back to safety. ${L.blackout.boxed} Pokémon from your box joined your party.`
          : 'You hurried back to safety. Your Pokémon were healed.',
      );
    if (L.nzOver) lines.push('Your last Pokémon has fallen...', 'The Nuzlocke run is over.');
    if (L.won && TR) refreshPeople();
    const after = () => {
      if (L.nzOver) return runOver();
      if (L.won && TR && capName && TR.id === CAPS[capName]?.leader) return toBeContinued();
      if (L.caught && save.nz?.rules?.nick && save.mode === 'nuzlocke') nickAsk();
      learnQueue();
      if (L.won && TR?.id === 'calm_vesk' && !save.flags.climax) {
        setFlag('climax');
        climax();
      }
    };
    if (lines.some((x) => typeof x !== 'string'))
      (async () => {
        // an evolution: the lines before it, the scene, then the rest
        let part = [];
        for (const x of lines) {
          if (typeof x === 'string') {
            part.push(x);
            continue;
          }
          if (part.length) await sayP(part);
          part = [];
          if (x.evolve) {
            await evolveScene(x.evolve.from, x.evolve.to);
            continue;
          }
          if (x.got) {
            await gotItem(x.got, 1, x.text);
            continue;
          }
          if (x.caught) {
            if (!(await catchScene(x.caught))) {
              areaJingle('catch');
              await sayP([x.text]);
            }
            continue;
          } // (the jingles play with their moments: a badge, a catch, a level up's card)
          if (x.badge) {
            if (!(await badgeScene(x.badge))) {
              areaJingle('badge');
              await sayP([x.text]);
            }
            continue;
          }
          busy = { kind: 'wait' };
          await ensureMenu();
          if (x.lvl && menu?.levelUp) {
            areaJingle('levelup');
            await menu.levelUp(x.mon, x.lvl.from, x.lvl.to);
          } else if (x.learn && menu?.learned) await menu.learned(x.mon, x.learn.move);
          else await sayP([x.text]);
          busy = null;
        }
        if (part.length) say(part, after);
        else after();
      })();
    else if (lines.length) say(lines, after);
    else after();
  }
  // Nuzlocke (docs/adventure/NUZLOCKE.md): a nickname for every catch; the end of a run
  function nickAsk(mon = [...save.party, ...save.box].reduce((a, p) => (!a || p.id > a.id ? p : a), null)) {
    if (!mon || mon.nick || document.querySelector('.hl-choice.am-nick')) return;
    busy = { kind: 'wait' };
    const box = document.createElement('div');
    box.className = 'hl-choice am-nick';
    box.style.cssText =
      'display:flex;flex-direction:column;gap:10px;padding:18px 22px;left:50%;top:40%;right:auto;bottom:auto;transform:translate(-50%,-50%);width:min(440px,92vw);box-sizing:border-box';
    box.innerHTML = `<b style="font-size:22px">Give ${nameOf(mon.key)} a nickname</b><div class="hl-inrow"><input maxlength="12" placeholder="${nameOf(mon.key)}"><button type="button" class="hl-btn primary">OK</button></div><span class="hl-hint">Nuzlocke: every Pokémon gets a name.</span>`;
    const dim = document.createElement('div');
    dim.className = 'hl-dimmer';
    $('advChoice').parentNode.append(dim, box);
    const inp = box.querySelector('input');
    inp.placeholder = 'Type a name';
    inp.focus(); // (the hint says what to do: the Pokémon's own name in grey read as neither a value nor a hint. A name is still required. Round 4)
    box.querySelector('button').onclick = () => inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key !== 'Enter') return;
      const nick = inp.value
        .replace(/[^\p{L}\p{N} '.-]/gu, '')
        .trim()
        .slice(0, 12);
      if (!nick) {
        inp.value = '';
        inp.focus();
        return;
      } // (a name is required: the same letters the server keeps)
      box.remove();
      dim.remove();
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
      `Badges: ${save.badges.length}. Fallen: ${fallen.length}. ${fallen
        .slice(-6)
        .map((f) => f.nick || nameOf(f.key))
        .join(', ')}${fallen.length ? '... rest well.' : ''}`,
    ]);
    const i = await choose(
      [
        { label: 'Start a new run', sub: 'A fresh Nuzlocke in this file' },
        { label: 'Keep playing (casual)', sub: 'This file goes on without the rules' },
        { label: 'Back to the title', sub: 'Your other files' },
      ],
      'The run is over',
    );
    if (i !== 0 && i !== 1) {
      busy = null;
      return title();
    }
    sendMsg(
      i === 0
        ? { t: 'advSlot', slot: save.slot || '1', fresh: true, mode: 'nuzlocke', rules: save.nz?.rules }
        : { t: 'advMode', mode: 'casual' },
    );
    await waitSave();
    busy = null;
    enter(save.map, save.x, save.y, save.face);
    partyBox();
    if (i === 0 && !save.flags.intro) await intro();
  }
  async function learnQueue() {
    // moves waiting after a level up with four moves known
    const q = save.learn?.[0];
    if (!q) return;
    const mon = save.party.find((p) => p.id === q.id);
    if (!mon) return;
    busy = { kind: 'wait' };
    const old = [...mon.moves],
      forget = await pickForget(mon, q.move);
    sendMsg({ t: 'advLearn', id: q.id, move: q.move, forget });
    await waitSave();
    await sayP(
      forget == null
        ? [`${monName(mon)} did not learn ${moveName(q.move)}.`]
        : ['1, 2, and... Poof!', `${monName(mon)} forgot ${moveName(old[forget])}... and learned ${moveName(q.move)}!`],
    );
    busy = null;
    learnQueue();
  }

  // ---------------------------------------------------------------- what app.js calls
  async function open() {
    show('adventure');
    busy = null;
    stripOf(heroKey());
    stripOf('red');
    await Promise.all([rosterP, worldP]);
    if (!W.AREAS) W = await import(`/adventure/world.js?t=${Date.now()}`).catch(() => W); // (it failed to load: try again)
    if (!save) {
      map = null;
      sendMsg({ t: 'advLoad' });
    } else if (save.last && save.last.id !== lastShown) handleLast();
    start();
  }
  function handleLast() {
    const L = save.last;
    lastShown = L.id;
    if (L.kind === 'tower' && L.tower) {
      unstick();
      towerAfter(L);
      return;
    } // (the Windward Tower: its own words, then the next battle)
    if (L.blackout) enter(save.map, save.x, save.y, 'down');
    else unstick();
    tellNotes(L);
  }
  function update(m) {
    if (m.t === 'advBattle') {
      busy = null;
      return;
    } // (the battle screen takes over: app.js startGame)
    if (m.t === 'advCatchResult') {
      if (m.save) {
        save = m.save;
        partyBox();
      }
      return;
    }
    if (m.t === 'advSlots') {
      const f = slotWaiter;
      slotWaiter = null;
      f?.(m);
      return;
    }
    if (m.t !== 'adv') return;
    if (!m.on) {
      show('builder');
      stop();
      if (m.locked) lockedScreen(m.locked);
      else toast('The adventure is not open for this account.');
      return;
    }
    if (m.needSignIn) {
      toast('Sign in to play the adventure: your journey is saved to your account.');
      show('builder');
      stop();
      return;
    }
    const first = !save;
    save = m.save;
    if (m.nz) nzMeta = m.nz;
    if ('cap' in m && m.cap !== capName) {
      capName = m.cap || null;
      capSet = null;
    }
    if (first || !map) {
      enter(save.map, save.x, save.y, save.face);
      if (first && (!/[?&]advdebug=1/.test(location.search) || /[?&]advtitle=1/.test(location.search))) {
        vistaOn();
        setTimeout(title, 60);
      }
    } // (the title's town at once: no glimpse of the bedroom first)
    partyBox();
    menu?.refresh?.();
    if (m.note && typeof m.note === 'string') toast(m.note);
    lastNote = m.note && typeof m.note === 'object' ? m.note : null; // (what the server said about the last ask: hookrun.js reads it)
    const ws = saveWaiters;
    saveWaiters = [];
    ws.forEach((r) => r());
    if (save.last && save.last.id !== lastShown) {
      if (first || vista) lastShown = save.last.id;
      else if (!root.hidden) handleLast();
    } // (vista: a file picked on the title starts like a fresh page, nothing re-told)
  }
  function result(r) {
    sendMsg({ t: 'advResult', ...r });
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
    let img = null;
    try {
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 720;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.drawImage(cv, 0, 0, 1280, 720);
      img = c.toDataURL('image/jpeg', 0.85);
    } catch {}
    const was = busy;
    busy = { kind: 'wait' };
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
    const f = box.querySelector('form'),
      msg = box.querySelector('.msg'),
      [cancel, sendB] = box.querySelectorAll('form > div:last-child button');
    let kind = 'bug';
    for (const b of box.querySelectorAll('.kind button'))
      b.onclick = () => {
        kind = b.dataset.k;
        for (const o of box.querySelectorAll('.kind button')) o.className = o === b ? 'primary' : 'ghost';
      };
    if (img) box.querySelector('img').src = img;
    else box.querySelector('img').remove();
    const done = () => {
      box.remove();
      busy = was;
    };
    cancel.onclick = done;
    box.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') done();
    });
    f.onsubmit = async (e) => {
      e.preventDefault();
      sendB.disabled = true;
      msg.textContent = 'Sending...';
      msg.style.color = '';
      try {
        const r = await fetch('/api/advbug', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            token: me()?.token,
            title: f.t.value,
            text: f.x.value,
            kind,
            img,
            ctx: {
              where: map ? `${map.id} (${tileOf(P.x)}, ${tileOf(P.y)})` : '',
              version: document.querySelector('meta[name=version]')?.content || '',
              ua: navigator.userAgent,
              screen: `${innerWidth}x${innerHeight} @${devicePixelRatio || 1}`,
            },
          }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.error || 'The report could not be sent.');
        f.innerHTML = `<b style="font-size:22px;color:#d6f531">Thanks!</b><div>${j.queued ? 'Discord is busy, so your report is queued and will be posted in a minute or two.' : 'Your report is posted in the Pixelmon Battle Discord.'}</div><div style="display:flex;gap:10px;justify-content:flex-end"></div>`;
        const row = f.lastElementChild;
        if (j.url && /^https:\/\/discord\.com\//.test(j.url)) {
          const a = document.createElement('a');
          a.href = j.url;
          a.target = '_blank';
          a.rel = 'noopener';
          a.className = 'primary';
          a.textContent = 'Open the thread';
          a.style.cssText = 'padding:8px 14px;text-decoration:none';
          row.append(a);
        }
        const ok = document.createElement('button');
        ok.type = 'button';
        ok.className = 'ghost';
        ok.textContent = 'Back to the game';
        ok.onclick = done;
        row.append(ok);
      } catch (err) {
        msg.textContent = err.message;
        msg.style.color = '#ff8a7a';
        sendB.disabled = false;
      }
    };
    root.append(box);
    f.t.focus();
  }
  // The playtest's door (Sondre 2026-11-30: YouTube channel members only; the server checks the linked Discord's "YouTube Member"
  // role, server/adventure.mjs gated): what is missing, Join (the channel's membership page), Link Discord, and how members get the role
  // (Sondre 2026-12-02: "change it all to be referencing joining discord to find out how to become a playtester": no YouTube members
  // wording; who gets in is still the server's call, server/adventure.mjs gated)

  function lockedScreen(why) {
    document.getElementById('advLocked')?.remove();
    // (Teffsman 2026-12-06, "discord linked, youtube linked, subs paid, no access": Discord was linked on his other account. The
    //  account's name is said, and a missing role says where the role comes from)
    const acct = me()?.name ? `This account (${me().name})` : 'This account';
    const WHY = {
      nolink: `${acct} isn't linked to Discord yet. If you linked Discord on another Pixelmon Battle account, sign in to that one, or link this one too.`,
      notinserver: "Your linked Discord account isn't in the Pixelmon Battle Discord server yet.",
      notmember: `${acct} is linked to Discord, but that Discord account doesn't have the YouTube Member role yet. Discord gives it once your YouTube account is connected under Discord's Settings > Connections; it can take a few minutes after you join.`,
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
    box.querySelector('.why').textContent = WHY[why] || WHY.notmember;
    const row = box.querySelector('.lk-row'),
      btn = (label, primary, fn) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.style.cssText = `all:unset;box-sizing:border-box;min-height:44px;padding:8px 20px;border-radius:10px;border:3px solid transparent;background:${primary ? '#d6f531' : '#2a3044'};color:${primary ? '#151a06' : '#fff'};font:800 16px Nunito,system-ui,sans-serif;box-shadow:0 3px 0 ${primary ? '#7f930f' : 'rgba(0,0,0,.35)'};cursor:pointer;text-align:center`;
        b.onclick = fn;
        row.append(b);
      }; // (Asterra's own buttons: this box sits over the site's page, whose buttons are slanted)

    if (why === 'nolink' || !me()?.discord?.linked)
      btn('Link Discord', false, () => {
        box.remove();
        linkDiscord?.();
      });
    btn('Close', false, () => box.remove());
    document.body.append(box);
  }
  // The title (Sondre 2026-11-30): three save files, shown when the adventure opens. A file in use: Continue, or New Game over it.
  // A new game first commits the file to Adventure or Nuzlocke (it can't switch later), then Prof. Alden's welcome.
  let slotWaiter = null;
  const slotsNow = () =>
    new Promise((r) => {
      slotWaiter = r;
      sendMsg({ t: 'advSlots' });
      setTimeout(() => {
        if (slotWaiter === r) {
          slotWaiter = null;
          r(null);
        }
      }, 5000);
    });
  const clock = (ms) => {
    const t = Math.floor((ms || 0) / 60000);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  };
  const badgesTxt = (n) => `${n} badge${n === 1 ? '' : 's'}`;
  // (the title screen, 2026-12-06: the logo over the living town, "press start", then the files as cards: web/adventure/title.js.
  //  If that page fails to load, the files are the plain list they were.)
  // The backdrop: the camera drifts over Brackwater (camera()), its people about, the hour's light on it. Nothing of the save is
  // touched: the map, the player and the people here are set aside, and enter() brings the file's own place back.
  let titleV = null,
    titleSeen = false;
  function vistaOn() {
    const m = MAPS.brackwater;
    if (vista || !m) return;
    vista = { t0: frame };
    map = m;
    art = map.art ||= paintMap(map);
    ZOOM = 4;
    P = { x: 0, y: 0, face: 'down', dist: 0, moving: false, tile: [0, 0], told: null, surf: false, hide: true };
    people = (map.npcs || []).filter((n) => !n.trainer && personHere(n)).map(makePerson);
    boulders = new Set();
    nameT = 0;
    $('advName').hidden = true;
    sceneMusic = null;
    playTheme();
  }
  const titleView = async () => {
    if (titleV) return titleV;
    try {
      const { createTitle } = await import('/adventure/title.js');
      titleV = createTitle({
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
      titleV = null;
    }
    return titleV;
  };
  const titleClose = async () => {
    const v = titleV;
    titleV = null;
    if (v) {
      await v.cover();
      v.close();
    }
  }; // (to black, and the black lifts off whatever comes next)
  async function title() {
    busy = { kind: 'wait' };
    stage(null);
    vistaOn();
    const TV = await titleView();
    if (!TV) stage('dark');
    if (TV && !titleSeen) {
      choice = { key: (k) => TV.key(k) };
      await TV.press();
      choice = null;
      titleSeen = true;
    }
    const L = await slotsNow();
    if (!L) {
      await titleClose();
      stage(null);
      if (vista && save) enter(save.map, save.x, save.y, save.face);
      busy = null;
      toast('The save files could not be loaded. Try again.');
      return;
    }
    const opts = L.slots.map((sl) =>
      sl.empty
        ? { label: `File ${sl.slot}: empty`, sub: 'New Game' }
        : {
            label: `File ${sl.slot}: ${sl.name || me()?.name || 'Trainer'} · ${sl.mode === 'nuzlocke' ? (sl.lost ? 'Nuzlocke, lost' : 'Nuzlocke') : 'Adventure'}`,
            sub: `${fill(MAPS[sl.map]?.name || sl.map || '')} · ${badgesTxt(sl.badges)} · ${clock(sl.playMs)}${sl.mode === 'nuzlocke' ? ` · ${sl.fallen} fallen` : ''}`,
          },
    );
    const at = Math.max(
      0,
      L.slots.findIndex((sl) => sl.active && !sl.empty),
    );
    let i;
    if (TV) {
      choice = { key: (k) => TV.key(k) };
      i = await TV.files(
        L.slots.map((sl) => (sl.empty ? sl : { ...sl, name: sl.name || me()?.name || 'Trainer' })),
        at,
      );
      choice = null;
      if (i == null) {
        titleSeen = false;
        return title();
      }
    } // (B: back to the logo)
    else {
      i = await choose(opts, 'Asterra Adventure', at);
      if (i == null) return title();
    }
    const sl = L.slots[i];
    if (!sl.empty) {
      TV?.dim(true);
      const j = await choose(
        [
          { label: 'Continue', sub: opts[i].sub },
          { label: 'New Game', sub: 'Erase this file and start again', danger: true },
          { label: 'Back' },
        ],
        `File ${sl.slot}`,
      );
      if (j === 0) {
        sendMsg({ t: 'advSlot', slot: sl.slot });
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
      if (j !== 1) return title();
      TV?.bare(true);
      if (!(await yesNo(`Erase File ${sl.slot} and start a new game? It can't be undone.`, true))) return title();
    }
    TV?.bare(true);
    return newGame(sl.slot, L.defaults);
  }
  async function newGame(slot, defaults) {
    const k = await choose(
      [
        { label: 'Adventure', sub: 'The full journey. If your whole team faints, you wake up at the last Pokémon Center.' },
        { label: 'Nuzlocke', sub: 'One catch per area. Fainted Pokémon are gone for good.' },
        { label: 'Back' },
      ],
      `File ${slot}: what kind of game?`,
    );
    if (k == null || k === 2) return title();
    const mode = k === 1 ? 'nuzlocke' : 'adventure';
    if (
      !(await yesNo(
        `Start ${mode === 'nuzlocke' ? 'a Nuzlocke' : 'an Adventure'} in File ${slot}? A file can't switch between Adventure and Nuzlocke later.`,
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
    const R = { dupes: true, shiny: true, cap: true, ...(nzMeta?.defaults || {}), ...(defaults || {}) };
    const RULES = [
      ['dupes', 'Dupes clause', 'A species line you already own does not use up an area.'],
      ['shiny', 'Shiny clause', 'A shiny can always be caught, and does not use up the area.'],
    ]; // (the level cap is not a choice: always on in a Nuzlocke, Sondre 2026-11-30)
    for (let at = 0; ;) {
      const i = await choose(
        [
          ...RULES.map(([k, label, sub]) => ({ label: `${label}: ${R[k] ? 'ON' : 'OFF'}`, sub })),
          {
            label: 'Start the run',
            sub: "One catch per area. Fainted Pokémon are gone for good. No Pokémon levels past the next leader's ace.",
          },
        ],
        'Nuzlocke rules',
        at,
      );
      if (i == null) return null;
      if (i === RULES.length) return { ...R, cap: true };
      R[RULES[i][0]] = !R[RULES[i][0]];
      at = i;
    }
  }
  // the welcome's stage: a dark backdrop with one trainer standing in it, big ('dark': the backdrop alone; null: gone)
  let stageEl = null,
    stageSeq = 0;
  // a picture's flat backdrop (a trainer's face on its sky-blue square), flooded away from the edges in
  function cutFlat(g, w, h) {
    try {
      const im = g.getImageData(0, 0, w, h),
        d = im.data;
      if (d[3] < 255) return;
      const bg = [d[0], d[1], d[2]],
        is = (i) => d[i + 3] && d[i] === bg[0] && d[i + 1] === bg[1] && d[i + 2] === bg[2],
        q = [];
      for (let k = 0; k < w; k++) q.push(k, k + (h - 1) * w);
      for (let k = 0; k < h; k++) q.push(k * w, k * w + w - 1);
      while (q.length) {
        const n = q.pop(),
          i = n * 4;
        if (!is(i)) continue;
        d[i + 3] = 0;
        const x = n % w;
        if (x) q.push(n - 1);
        if (x < w - 1) q.push(n + 1);
        if (n >= w) q.push(n - w);
        if (n < (h - 1) * w) q.push(n + w);
      }
      g.putImageData(im, 0, 0);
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
    const K = innerHeight <= 520 ? 3 : 4;
    if (!stageEl) {
      stageEl = document.createElement('div');
      stageEl.style.cssText =
        'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 38%,#34446c 0 16%,#2a3859 16% 30%,#202c48 30% 46%,#172036 46% 64%,#0f1524 64% 82%,#0a0d17 82%)';
      const hold = document.createElement('div');
      hold.style.cssText = 'position:absolute;left:50%;top:37%;transform:translate(-50%,-50%);display:flex;align-items:flex-end';
      const floor = document.createElement('div');
      floor.style.cssText = `position:absolute;left:50%;bottom:${-3 * K}px;width:${96 * K}px;height:${9 * K}px;transform:translateX(-50%);border-radius:50%;background:rgba(150,180,230,.16);box-shadow:0 0 0 ${K}px rgba(150,180,230,.07)`;
      const f = document.createElement('canvas');
      f.className = 'st-face';
      f.width = f.height = 44;
      f.style.cssText = `position:relative;width:${44 * K}px;height:${44 * K}px;image-rendering:pixelated;border:${K}px solid #4a5a8c;outline:${K}px solid #0c1020;background:linear-gradient(#2c3a66,#182040)`; // (a navy card in the menus' hand, the portrait cut out of its sky-blue square: 'a screenshot thumbnail', the blind judges, round 4)
      const c = document.createElement('canvas');
      c.className = 'st-body';
      c.width = 32;
      c.height = 32;
      c.style.cssText = `position:relative;width:${32 * (K - 1)}px;height:${32 * (K - 1)}px;margin-left:${3 * K}px;margin-bottom:${-2 * K}px;image-rendering:pixelated;filter:drop-shadow(0 ${K}px 0 rgba(0,0,0,.35))`;
      hold.append(floor, f, c);
      stageEl.append(hold);
      const t = $('advText');
      t.parentNode.insertBefore(stageEl, t);
    }
    const c = stageEl.querySelector('.st-body'),
      g = c.getContext('2d'),
      f = stageEl.querySelector('.st-face'),
      fg = f.getContext('2d');
    g.clearRect(0, 0, 32, 32);
    fg.clearRect(0, 0, 44, 44);
    stageEl.firstChild.style.visibility = key === 'dark' ? 'hidden' : '';
    if (key === 'dark') return;
    const my = ++stageSeq,
      [face] = await Promise.all([noFace ? null : loadImg(`assets/trainers/${key}_face.png`), stripOf(key)]);
    const img = strips[key];
    if (!stageEl || my !== stageSeq) return;
    f.style.display = face ? '' : 'none';
    c.style.width = c.style.height = 32 * (face ? K - 1 : K + 2) + 'px';
    c.style.marginLeft = face ? 3 * K + 'px' : '0'; // (no face on file: the figure alone, larger)
    if (face) {
      fg.imageSmoothingEnabled = false;
      fg.drawImage(face, 0, 0, 44, 44);
      cutFlat(fg, 44, 44);
    }
    if (img) {
      g.imageSmoothingEnabled = false;
      g.drawImage(img, STRIP.down * 32, 0, 32, 32, 0, 0, 32, 32);
    }
  }
  // a line of text typed in (a name): Enter takes it, Esc gives '' back
  function askText(q, placeholder) {
    return new Promise((res) => {
      const box = document.createElement('div');
      box.className = 'hl-choice';
      box.style.cssText =
        'display:flex;flex-direction:column;gap:10px;padding:18px 22px;left:50%;top:62%;right:auto;bottom:auto;transform:translate(-50%,-50%);width:min(440px,92vw);box-sizing:border-box';
      box.innerHTML = `<b style="font-size:22px"></b><div class="hl-inrow"><input maxlength="12"><button type="button" class="hl-btn primary">OK</button><button type="button" class="hl-btn">Back</button></div>`;
      box.querySelector('b').textContent = q;
      const inp = box.querySelector('input');
      inp.placeholder = placeholder || '';
      $('advChoice').parentNode.append(box);
      inp.focus();
      {
        const [okB, backB] = box.querySelectorAll('button');
        okB.onclick = () => inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        backB.onclick = () => inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      }
      inp.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        const v =
          e.key === 'Enter'
            ? inp.value
                .replace(/[^\p{L}\p{N} '.-]/gu, '')
                .trim()
                .slice(0, 12)
            : '';
        box.remove();
        try {
          uiBlip();
        } catch {}
        res(v);
      });
    });
  }
  // Prof. Alden's welcome (Sondre 2026-11-30: "an intro sequence with the professor ... players get to choose their character and
  // name, it will have the option to default to their pixelmon battle character. They will get to name their rival if they want")
  async function intro() {
    busy = { kind: 'wait' };
    const own = me()?.trainer || 'red',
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
    let tr = null;
    for (;;) {
      await stage(tr || own);
      const j = await choose(
        [
          { label: 'This is me', sub: 'My Pixelmon Battle trainer' },
          { label: 'Someone else', sub: 'Pick another look' },
        ],
        'What do you look like?',
      );
      if (j !== 1) break;
      const list = (typeof trainers === 'function' ? trainers() : []) || [];
      if (!list.length) break;
      const t = await choose(
        list.map((x) => ({ label: x.name, img: x.face })),
        'Pick your look',
        Math.max(
          0,
          list.findIndex((x) => x.key === (tr || own)),
        ),
      );
      if (t == null) continue;
      tr = list[t].key === own ? null : list[t].key;
      await stage(tr || own);
      if (await yesNo('Is this you?')) break;
    }
    let name = null;
    for (;;) {
      const n = await choose(
        [
          { label: ownName, sub: 'My Pixelmon Battle name' },
          { label: 'Another name', sub: 'Type it in' },
        ],
        'And what is your name?',
      );
      if (n !== 1) {
        name = null;
        break;
      }
      const v = await askText('Your name?', ownName);
      if (v) {
        name = v;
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
      const r = await choose([{ label: 'Wren' }, { label: 'Another name', sub: 'Type it in' }], "Your rival's name?");
      if (r !== 1) {
        rival = null;
        break;
      }
      const v = await askText("Your rival's name?", 'Wren');
      if (v) {
        rival = v === 'Wren' ? null : v;
        break;
      }
    }
    sendMsg({ t: 'advHero', name, trainer: tr, rival });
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
    stage(null);
    save.flags.intro = true;
    persist();
    busy = null;
    say(['...', 'You wake up in your room in Brackwater. Mom is downstairs.']);
  }
  $('adv25Btn').onclick = (e) => {
    set25(!v25.on);
    e.currentTarget.blur();
  };
  set25(v25.on);
  addEventListener('hl25', (e) => set25(!!e.detail)); // (Options → View)
  if (/[?&]advdebug=1/.test(location.search))
    window.__adv = {
      get P() {
        return P;
      },
      set25,
      ready25: () => !!v25.view && v25.map === map,
      build25: () => v25.view?.buildMs,
      shot25: () => $('advCanvas25').toDataURL('image/jpeg', 0.9),
      shot2d: () => cv.toDataURL('image/jpeg', 0.9),
      openMenu: async (s) => {
        await ensureMenu();
        menu.open(s);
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
      badge: (B) => badgeScene(B),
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
      tile: () => [tileOf(P.x), tileOf(P.y), P.face],
      place: (tx, ty, face) => {
        P.x = tx * T + T / 2;
        P.y = ty * T + T - 3;
        P.face = face || P.face;
        P.tile = [tx, ty];
        followStep(true);
      },
      go: (id, tx, ty) => enter(id, tx, ty, 'down'),
      scene: (name) => (name === 'climax' ? climax() : runScene(name)),
      send: (m) => sendMsg(m),
      title: () => title(),
      tbc: () => toBeContinued(),
      get cap() {
        return capName;
      },
      step: (n) => {
        for (let i = 0; i < n; i++) frameStep();
      },
      press: (k) => {
        if (menu?.isOpen?.()) {
          menu.key({ code: k === 'a' ? 'KeyZ' : 'KeyX', key: '' });
          return;
        }
        if (choice) choice.key(k);
        else if (k === 'a') pressA = true;
        else pressB = true;
      },
    }; // (tests: an open menu box, a level-up card, takes the press too)
  return { open, update, result, save: () => save, items: () => W.ITEMS || {} };
}

function addStyle() {
  if (document.getElementById('advStyle')) return;
  const s = document.createElement('style');
  s.id = 'advStyle';
  s.textContent = `
  #adventure { position: fixed; inset: 0; background: #000; z-index: 1000; }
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
  #adventure.hl-inmenu :is(.hl-tr, .hl-name, .hl-goal, .hl-menubtn, .hl-flybtn, .hl-exit, .hl-pad), #adventure.hl-race .hl-tr { visibility: hidden; }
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
  .hl-got-pic { width: 64px; height: 64px; padding: 6px; border-radius: 10px; background: #10142a; box-shadow: inset 0 2px 0 rgba(0,0,0,.45); }
  .hl-got-pic canvas { display: block; width: 64px; height: 64px; image-rendering: pixelated; }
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
  .hl-rotate { display: none; position: absolute; left: 50%; top: 22%; transform: translateX(-50%); padding: 10px 18px; border-radius: 999px; background: rgba(11,13,22,.86); color: #fff; font: 800 15px Nunito, sans-serif; white-space: nowrap; pointer-events: none; }
  @media (pointer: coarse) and (orientation: portrait) { .hl-rotate { display: block; } }
  @media (max-width: 700px) { .hl-party { display: none; } }
  `;
  document.head.append(s);
}
