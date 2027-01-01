// The 3D battle view. app.js (and the demo's src/offline/js/main.js) import this module when the 3D view is on, check supported(), call
// make3DView(canvas, battle, engine, opts) and use the view it returns as the battle's renderer instead of the 2D view (app.js also keeps
// it as window.pb3d), until they call its dispose(). The 2D battle runs as before; every frame the view copies its state into a three.js
// scene: the floor (the 2D ground painted on a texture, or a 3D arena from arenas/), each fighter as a model (Mon) or a flat card,
// Falinks' troopers, the trainers (Trainer3D), weather, the 2D effects as cards or on a draped sheet (VisualCards), the 2D particles
// and lights (Fx3D), the 3D moves (Moves3D) and the effect system they draw with (Vfx). The 2D canvas stays on top for the HUD.
// Parts, in order: canvas and material helpers; then in make3DView: the settings, canvases and renderer; the floor (texture, surface
// shader, arenas, the Asterra backdrop); the floor effects layer; the ground line and the sheet; cards and the effect systems; weather;
// Falinks' troops; debug hitboxes; the camera (old and current aim, Mega Evolution close-up, shake, overlap and spread); the per-frame
// update; crates and light shafts; frozen fighters; dust; the HUD and impact frames; the model warm-up; frame pacing and the view's
// methods.

import * as THREE from '/vendor/three/three.bundle.js';
import { Mon, loadManifest, preload, LOOK, setCardsOnly } from '/view3d/mons.js';
import { MOTION } from '/view3d/anim.js';
import { ARENAS3D } from '/view3d/arenas/index.js';
import { CUT, setCut, setCentre, rngOf } from '/view3d/arenas/kit.js';
import { Fx3D } from '/view3d/fx3d.js';
import { Vfx, CELL } from '/view3d/vfx.js';
import { VisualCards, replay } from '/view3d/cards.js';
import { Patches } from '/view3d/patches.js';
import { watchDrawing } from '/view3d/recorder.js';
import { Moves3D } from '/view3d/moves/index.js';
import { hitWeight } from '/view3d/moves/kit.js';
import { Trainer3D, TRAINER_LOOK } from '/view3d/trainers.js';
// Whether WebGL works here: null until supported() has checked.
let webglAvailable = null;
/** Whether this browser can draw WebGL (2, else 1). Checked once with a throwaway canvas, whose context is then let go. */
const supported = () => {
    if (webglAvailable != null) return webglAvailable;
    try {
      const canvas = document.createElement('canvas'),
        gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      ((webglAvailable = !!gl), gl?.getExtension('WEBGL_lose_context')?.loseContext());
    } catch {
      webglAvailable = false;
    }
    return webglAvailable;
  },
  /**
   * A texture of a canvas: premultiplied alpha, and mipmaps when isPixelArt (for sharpPixels). It keeps the canvas's sRGB values, for a
   * material with DECODE_SRGB: the copy of a canvas into an sRGB texture goes through the processor on Windows (80 ms for the floor
   * effects, each frame).
   */
  makeCanvasTexture = (canvas, isPixelArt = false) => {
    const texture = new THREE.CanvasTexture(canvas);
    return (
      (texture.premultiplyAlpha = true),
      (texture.generateMipmaps = isPixelArt),
      (texture.minFilter = isPixelArt ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter),
      texture
    );
  },
  /**
   * For onBeforeCompile of a material with DECODE_SRGB: its map's pixels keep sharp edges however large they are shown, each edge one
   * pixel of the screen wide, and run together where they are smaller than those, instead of flickering.
   */
  sharpPixels = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `vec2 mapSize = vec2(textureSize(map, 0)), texel = vMapUv * mapSize, dx = dFdx(texel), dy = dFdy(texel), edge = floor(texel + 0.5);
      texel = edge + clamp((texel - edge) / max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), 1e-4), -0.5, 0.5);
      diffuseColor *= sRGBTransferEOTF(textureGrad(map, texel / mapSize, dx * 0.5 / mapSize, dy * 0.5 / mapSize));`, // (half: the next smaller mipmap only past two pixels in one)
    );
  },
  /** three.js's own switch for a texture whose sRGB values the shader turns linear (it has it for videos). */
  DECODE_SRGB = { defines: { DECODE_VIDEO_TEXTURE: '' } },
  /**
   * An unlit, transparent material for a premultiplied texture of makeCanvasTexture (blend One, OneMinusSrcAlpha), no depth writes;
   * overrides go last.
   */
  makePremultipliedMaterial = (texture, overrides = {}) =>
    Object.assign(
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        forceSinglePass: true, // (flat: three.js draws what is clear twice, its back first, and works out its shader anew each time)
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        toneMapped: false,
        fog: false, // (its colour would be added where the picture is clear: a white floor)
        ...overrides,
      }),
      DECODE_SRGB,
    ),
  /**
   * The same texture with its first row sent to the graphics card first, and shown the right way up: how a part of a picture that goes
   * up the other way round is counted is not the same everywhere.
   */
  standUpright = (texture) => ((texture.flipY = false), texture.repeat.set(1, -1), texture.offset.set(0, 1), texture),
  /** A canvas of width × height, rounded and at least 2 × 2. */
  makeCanvas = (width, height) => {
    const canvas = document.createElement('canvas');
    return ((canvas.width = Math.max(2, Math.round(width))), (canvas.height = Math.max(2, Math.round(height))), canvas);
  };
/**
 * Builds the 3D view of a battle under its 2D canvas.
 * @param hudCanvas the battle's 2D canvas: resized to the picture's size, marked over3d and drawn with the HUD each frame; the
 *   WebGL canvas (class c3d) is inserted just before it in the page
 * @param battleArg the 2D battle (fighters, teams, frame, tick, the W × H floor, visuals, rkHits, cam…)
 * @param engine the engine module: makeBridge3D, and FALINKS_TROOPS and troopPos for Falinks' troopers
 * @param opts the 2D view's options (the bridge reads viewer, plates, bannerText, winner and trainerHead, which this view sets) and:
 *   cardsOnly (no models, every fighter a card); toon, shiny3d, skin3d, trainerLook ('sprite' or 'blocks') and motion (the looks, each
 *   from the URL when unset: notoon, noshiny3d, skin3d, trainerblocks, nomotion); scale (below 1: the lite view, smaller and with fewer
 *   effects); across (the picture's width in pixels, the layout's times scale when unset); camera ('broadcast', else 'chase'); viewer()
 *   (the side the chase camera follows; 0 when unset or below 0); floorPixels (the floor's pixels sharp, as in 2D, without the surface
 *   shader: with cardsOnly unless false); floorSurf (the floor surface, else by theme); glow and thru (for Vfx; thru false
 *   also hides the models' see-through copies); moves3d (false: no 3D moves; 'blocks': the old table); trainers3d (false: trainers as
 *   cards); hitboxes (debug rings); and false to turn off veil (effects thinning over fighters), cut (seeing fighters through walls),
 *   spread, camFade, reveal (the Mega close-up), impact (impact frames), hud and warm (the warm-up). Debug and tuning: camOld (the
 *   old camera), camTurn (the broadcast camera turns with the fighters), camHook(camera, info), warmCap (ms ready() waits at most),
 *   now() (the clock) and perCall (one step per call). No file in src/ passes the debug and tuning ones.
 * @returns a promise of the view, once the model manifest is loaded: view() steps and draws a frame; is3d is true, steps counts the
 *   steps run, noDraw (set by the caller) skips the drawing; still, warmed, ready, camera, dispose, debug, steerDir, courtAt,
 *   screenOf and info are described where they are set at the end, as are mons, fxsys, scene and floorFx
 */
async function make3DView(hudCanvas, battleArg, engine, opts = {}) {
  // The looks are module-wide settings of mons.js, anim.js and trainers.js, shared by all views; each new view sets them again.
  (setCardsOnly(opts.cardsOnly),
    (LOOK.toon = opts.toon ?? !(typeof location < 'u' && new URLSearchParams(location.search).has('notoon'))),
    (LOOK.shiny = opts.shiny3d ?? !(typeof location < 'u' && new URLSearchParams(location.search).has('noshiny3d'))),
    (LOOK.skin = opts.skin3d ?? (typeof location < 'u' && new URLSearchParams(location.search).has('skin3d'))),
    (TRAINER_LOOK.mode =
      opts.trainerLook || (typeof location < 'u' && new URLSearchParams(location.search).has('trainerblocks') ? 'blocks' : 'sprite')),
    (MOTION.on = opts.motion ?? !(typeof location < 'u' && new URLSearchParams(location.search).has('nomotion'))));
  // The bridge is the engine's side of the 3D view: it draws the 2D floor, floor effects, cards, trainers and HUD on a given context
  // and runs frame(). floorPad is the margin of the 2D ground canvas around the floor; layout.W × layout.H the 2D view's size.
  const battle = battleArg,
    bridge = engine.makeBridge3D(battle, opts),
    { PAD: floorPad, L: layout } = bridge;
  await loadManifest();
  engine.inArena?.(battle); // (layout is the engine's own, of the battle it dealt with last: another one may have been made meanwhile)
  const isLite = (opts.scale || 1) < 1,
    scale = opts.across ? opts.across / layout.W : isLite ? opts.scale : 1,
    hasPixelFloor = opts.floorPixels ?? !!opts.cardsOnly;
  ((hudCanvas.width = Math.round(layout.W * scale)), (hudCanvas.height = Math.round(layout.H * scale)));
  // The HUD code draws in layout pixels: the context's own setTransform and resetTransform are replaced by ones that scale every
  // transform (pbFineness tells the engine how much: its patch 129).
  const hudContext = hudCanvas.getContext('2d'),
    setHudTransform = CanvasRenderingContext2D.prototype.setTransform.bind(hudContext),
    scaledTransform = (matrixOrScaleX, skewY, skewX, scaleY, translateX, translateY) =>
      typeof matrixOrScaleX == 'object'
        ? setHudTransform(matrixOrScaleX)
        : setHudTransform(matrixOrScaleX * scale, skewY * scale, skewX * scale, scaleY * scale, translateX * scale, translateY * scale);
  Object.assign(hudContext, {
    pbFineness: scale,
    setTransform: scaledTransform,
    resetTransform: () => setHudTransform(scale, 0, 0, scale, 0, 0),
  });
  // The WebGL canvas goes just before the 2D one; style.css stretches it over the stage (c3d) and keeps the 2D one on top (over3d).
  const glCanvas = document.createElement('canvas');
  ((glCanvas.className = 'c3d'),
    glCanvas.setAttribute('aria-hidden', 'true'),
    hudCanvas.parentNode.insertBefore(glCanvas, hudCanvas),
    hudCanvas.classList.add('over3d'));
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: !isLite,
    powerPreference: 'high-performance',
  });
  (renderer.setPixelRatio(1), renderer.setSize(Math.round(layout.W * scale), Math.round(layout.H * scale), false));
  // The board maps to the ground: board x is x, board y is z, and up is y. The floor is (0, 0) to (W, H).
  // skyColor is the background and the fog colour at first (0x9cc3ee); updateFloor and the arenas change them.
  const scene = new THREE.Scene(),
    floorWidth = battle.W,
    floorDepth = battle.H,
    skyColor = new THREE.Color(10273774);
  ((scene.background = skyColor),
    (scene.fog = new THREE.Fog(skyColor, 900, 2600)),
    scene.add(new THREE.HemisphereLight(16777215, 9080732, 1.9)));
  const sunLight = new THREE.DirectionalLight(16774368, 1.7);
  (sunLight.position.set(-0.5, 1, 0.8), scene.add(sunLight));
  // The floor: the 2D ground (with floorPad around it) painted on groundCanvas, shown on a flat mesh.
  const groundCanvas = makeCanvas(floorWidth + floorPad * 2, floorDepth + floorPad * 2),
    groundContext = groundCanvas.getContext('2d'),
    groundTexture = standUpright(makeCanvasTexture(groundCanvas, hasPixelFloor)),
    /** Adds a flat width × depth plane at height, centred on the origin (callers move it), and returns its mesh. */
    addFlatPlane = (width, depth, material, height, renderOrder) => {
      const geometry = new THREE.PlaneGeometry(width, depth);
      geometry.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geometry, material);
      return ((mesh.position.y = height), (mesh.renderOrder = renderOrder), scene.add(mesh), mesh);
    },
    floorMaterial = Object.assign(
      new THREE.MeshBasicMaterial({
        map: groundTexture,
        toneMapped: false,
      }),
      DECODE_SRGB,
    ),
    // The surface kind for the floor shader (uSurf): 0 plain, 1 ice, 2 stone, 3 grass, 4 polished. Set once in updateFloor.
    floorSurface = {
      value: 0,
    };
  // The surface shader: fine and broad value noise darkens and lightens the floor texture in world space; ice adds streaks and a
  // shine at grazing angles, stone seams and pits, grass blades and tufts, polished floors a grazing shine.
  if (hasPixelFloor) ((floorMaterial.onBeforeCompile = sharpPixels), (groundTexture.anisotropy = 8));
  else
    ((floorMaterial.onBeforeCompile = (shader) => {
      ((shader.uniforms.uSurf = floorSurface),
        (shader.vertexShader =
          `varying vec3 vGround;
` +
          shader.vertexShader.replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
vGround = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
          )),
        (shader.fragmentShader =
          `varying vec3 vGround; uniform float uSurf;
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
      ` +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
        vec2 gp = vGround.xz;
        float fine = gNoise(gp / 3.2) - 0.5, broad = gNoise(gp / 17.0) - 0.5;
        if (uSurf < 0.5) diffuseColor.rgb *= 1.0 + fine * 0.09 + broad * 0.08;
        else {
          vec3 vd = normalize(cameraPosition - vGround); float graze = pow(1.0 - clamp(vd.y, 0.0, 1.0), 3.0);
          if (uSurf < 1.5) {   // ice
            float streak = gNoise(vec2(gp.x * 0.012 + gp.y * 0.03, gp.y * 0.004)) ;
            diffuseColor.rgb *= 1.0 + fine * 0.035 + broad * 0.06;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 1.0), clamp(graze * 0.32 + smoothstep(0.62, 0.9, streak) * 0.07, 0.0, 0.4));
          } else if (uSurf < 2.5) {   // stone
            float seam = 1.0 - smoothstep(0.0, 0.05, abs(gNoise(gp / 26.0) - 0.5)) * 0.6 - smoothstep(0.0, 0.035, abs(gNoise(gp / 11.0 + 7.0) - 0.5)) * 0.3;
            float pit = smoothstep(0.78, 0.92, gNoise(gp / 1.6));
            diffuseColor.rgb *= (1.0 + fine * 0.13 + broad * 0.12) * mix(1.0, 0.86, 1.0 - seam) * (1.0 - pit * 0.1);
          } else if (uSurf < 3.5) {   // grass
            float blade = gNoise(gp / 0.9) - 0.5, tuft = gNoise(gp / 5.5) - 0.5;
            diffuseColor.rgb *= 1.0 + blade * 0.16 + tuft * 0.1 + broad * 0.1;
          } else {   // polished
            diffuseColor.rgb *= 1.0 + fine * 0.05 + broad * 0.05;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), graze * 0.14);
          }
        }`,
          )));
    }),
      (floorMaterial.customProgramCacheKey = () => 'floorSurf'));
  // The floor surface by arena theme (see floorSurface); other themes are plain.
  const FLOOR_SURFACE_BY_THEME = {
      mtsilver: 1,
      mtsilver2: 1,
      stevencave: 2,
      cerulean: 2,
      spearpillar: 2,
      nscastle: 2,
      areazero: 2,
      distortionworld: 2,
      route103: 3,
      route30: 3,
      belltower: 3,
      sootoisle: 3,
      unovaleague: 3,
      stadium: 4,
      championroom: 4,
      battletower: 4,
      aether: 4,
      aetherdeck: 4,
      lumiose: 4,
      lumiconf: 4,
      indigo: 4,
      wyndon: 4,
      silverconf: 4,
      lilyvalley: 4,
    },
    floorMesh = addFlatPlane(floorWidth + floorPad * 2, floorDepth + floorPad * 2, floorMaterial, 0, 0);
  floorMesh.position.set(floorWidth / 2, 0, floorDepth / 2);
  // A 9000 × 9000 plane just under the floor, to the horizon; updateFloor gives it the colour of the floor's edges.
  const groundPlane = addFlatPlane(
    9e3,
    9e3,
    new THREE.MeshBasicMaterial({
      color: 5595248,
    }),
    -0.6,
    0,
  );
  groundPlane.position.set(floorWidth / 2, -0.6, floorDepth / 2);
  // floorDrawnFrame: the battle frame the floor texture was last painted; isFloorSetUp: the first paint has picked the arena;
  // arena: the 3D arena built by ARENAS3D (margin, fog, update, maybe room, patch, floorWrap), or null.
  let floorDrawnFrame = -99,
    isFloorSetUp = false,
    arena = null;
  /** Battle frames from one painting of the floor to the next, and so many strips it goes to the graphics card in, one a frame: all of it
   *  at once, 15 MB, held up every sixth picture. */
  const FLOOR_FRAMES = 6,
    /** What is shown of the ground canvas: all of it, or the floor and its arena's margins. */
    shownFloor = new THREE.Box2(new THREE.Vector2(), new THREE.Vector2(groundCanvas.width, groundCanvas.height));
  let sentStrips = FLOOR_FRAMES;
  /** Sends the strips of the painted floor that have not gone yet, up to this many. */
  function sendFloor(strips) {
    if (strips <= sentStrips) return;
    const { min, max } = shownFloor,
      top = (strip) => Math.round(min.y + ((max.y - min.y) * strip) / FLOOR_FRAMES),
      box = new THREE.Box2(new THREE.Vector2(min.x, top(sentStrips)), new THREE.Vector2(max.x, top(strips)));
    // (its smaller copies, for the distance, are made once, when all of it is there)
    groundTexture.generateMipmaps = hasPixelFloor && strips === FLOOR_FRAMES;
    renderer.copyTextureToTexture(groundTexture, groundTexture, box, box.min);
    ((groundTexture.generateMipmaps = hasPixelFloor), (sentStrips = strips));
  }
  /** Copies the arena's patches on the floor texture: each [x, y, width, height, dx, dy] rectangle from dx, dy away. */
  function redrawFloorPatches() {
    for (const [x, y, width, height, dx, dy] of arena?.patch || [])
      groundContext.drawImage(groundCanvas, x + dx + floorPad, y + dy + floorPad, width, height, x, y, width, height);
  }
  /**
   * The backdrop of an Asterra battle (the adventure's arenas, key 'hl:place:kind'), added once the floor is first painted. Sets the
   * background and fog for the place; when the engine baked the place (battle.cerulean.rkAsterraBake), stands the baked back scenery
   * up as a wall behind the floor, lays the rest of the bake flat under it and gives the ground plane 60% of the bake's edge colour
   * (hiding it in the sky); and puts rows of the overworld's tree sprites beside the floor (and behind it without a bake) when the
   * place has trees. Errors are only logged.
   */
  async function buildAsterraBackdrop(sceneKey) {
    try {
      const bake = battle.cerulean?.rkAsterraBake?.(),
        [{ sceneOf: sceneOf }, { owTrees: owTrees }] = await Promise.all([import('/adventure/arenas.js'), import('/adventure/paint.js')]),
        asterraScene = bake?.S || sceneOf(sceneKey);
      if (!asterraScene || isDisposed) return;
      // Enclosed places (rooms, caves, night, walled or underground backs) get a dark background and nearer fog.
      const isEnclosed =
          asterraScene.ground !== 'air' &&
          asterraScene.kind !== 'sky' &&
          (!!asterraScene.room ||
            asterraScene.kind === 'cave' ||
            asterraScene.kind === 'night' ||
            /cave|void|night|wall|hall|gym|wreck|reef|pit|mine/.test(asterraScene.back || '')),
        isUnderwater = /sea|reef|wreck/.test(asterraScene.back || '') && asterraScene.ground === 'seabed',
        backColor = new THREE.Color(
          isUnderwater
            ? 928330
            : asterraScene.kind === 'sky' || asterraScene.ground === 'air'
              ? 9357556
              : isEnclosed
                ? 920596
                : /sky/.test(asterraScene.back || '')
                  ? 9357556
                  : 10933490,
        );
      ((scene.background = backColor), (scene.fog = new THREE.Fog(backColor, isEnclosed ? 600 : 900, isEnclosed ? 1800 : 2600)));
      const makePixelTexture = (source) => {
          const texture = new THREE.CanvasTexture(source);
          return (
            (texture.colorSpace = THREE.SRGBColorSpace),
            (texture.magFilter = THREE.NearestFilter),
            (texture.minFilter = THREE.NearestFilter),
            (texture.generateMipmaps = false),
            texture
          );
        },
        backdrop = new THREE.Group();
      if (((backdrop.name = 'asterraBack'), bake)) {
        // The bake: its canvas (cv, BW × BH) has its top left corner at ox, oy from the floor centre (cx0, cy0); backY(x) is the board
        // y where the back scenery meets the ground at x. The canvas is cut 6 rows below the lowest such point: the part above
        // stands as a wall, 1.25 times as large and leaning back a little, the part below lies on the ground.
        const { k: backBake, cx0: centreX, cy0: centreY, edge: edgeRgb } = bake,
          bakeLeft = centreX + backBake.ox,
          bakeTop = centreY + backBake.oy;
        let lowestBackY = -1e9;
        for (let bakeX = backBake.ox; bakeX < backBake.ox + backBake.BW; bakeX += 8)
          lowestBackY = Math.max(lowestBackY, backBake.backY(bakeX));
        const splitRow = Math.max(8, Math.min(backBake.BH - 8, Math.round(lowestBackY - backBake.oy) + 6)),
          wallCanvas = document.createElement('canvas');
        ((wallCanvas.width = backBake.BW),
          (wallCanvas.height = splitRow),
          wallCanvas.getContext('2d').drawImage(backBake.cv, 0, 0, backBake.BW, splitRow, 0, 0, backBake.BW, splitRow));
        const wallScale = 1.25,
          wallGeometry = new THREE.PlaneGeometry(backBake.BW * wallScale, splitRow * wallScale);
        wallGeometry.translate(0, (splitRow * wallScale) / 2, 0);
        const wallMesh = new THREE.Mesh(
          wallGeometry,
          new THREE.MeshBasicMaterial({
            map: makePixelTexture(wallCanvas),
            transparent: true,
            alphaTest: 0.02,
            side: THREE.DoubleSide,
            forceSinglePass: true,
          }),
        );
        ((wallMesh.rotation.x = -0.22),
          wallMesh.position.set(bakeLeft + backBake.BW / 2, -0.5, bakeTop + splitRow),
          backdrop.add(wallMesh));
        const groundPartCanvas = document.createElement('canvas');
        ((groundPartCanvas.width = backBake.BW),
          (groundPartCanvas.height = backBake.BH - splitRow),
          groundPartCanvas
            .getContext('2d')
            .drawImage(backBake.cv, 0, splitRow, backBake.BW, backBake.BH - splitRow, 0, 0, backBake.BW, backBake.BH - splitRow));
        const groundPartMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(backBake.BW, backBake.BH - splitRow).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            map: makePixelTexture(groundPartCanvas),
          }),
        );
        (groundPartMesh.position.set(bakeLeft + backBake.BW / 2, -0.3, bakeTop + splitRow + (backBake.BH - splitRow) / 2),
          backdrop.add(groundPartMesh),
          groundPlane.material.color.setRGB(
            (edgeRgb[0] / 255) * 0.6,
            (edgeRgb[1] / 255) * 0.6,
            (edgeRgb[2] / 255) * 0.6,
            THREE.SRGBColorSpace,
          ),
          (asterraScene.ground === 'air' || asterraScene.kind === 'sky') && (groundPlane.visible = false));
      }
      if (
        !asterraScene.room &&
        asterraScene.kind !== 'cave' &&
        asterraScene.kind !== 'sky' &&
        (/trees|forest|woods|canopy|hedge/.test(asterraScene.back || '') || (asterraScene.props || []).includes('trees'))
      ) {
        // Upright tree sprites (pines in snowy places), 1.7 times their pixel size give or take 15%, their foot 2 below the ground; the
        // places are random from a seed made from the scene key. They face +z, the broadcast camera's side.
        const treeSprites = owTrees(),
          treeCanvases = /snow|frost|pine/.test(asterraScene.palName + (asterraScene.back || '')) ? treeSprites.pines : treeSprites.trees,
          treeScale = 1.7,
          rng = rngOf([...sceneKey].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) | 0, 7) >>> 0 || 1),
          treeMaterials = treeCanvases.map(
            (treeCanvas) =>
              new THREE.MeshBasicMaterial({
                map: makePixelTexture(treeCanvas),
                transparent: true,
                alphaTest: 0.5,
                side: THREE.DoubleSide,
                forceSinglePass: true,
              }),
          ),
          addTree = (x, z) => {
            const spriteIndex = Math.floor(rng.range(0, treeMaterials.length)),
              sprite = treeCanvases[spriteIndex],
              size = treeScale * rng.range(0.9, 1.15),
              geometry = new THREE.PlaneGeometry(sprite.width * size, sprite.height * size);
            geometry.translate(0, (sprite.height * size) / 2 - 2, 0);
            const mesh = new THREE.Mesh(geometry, treeMaterials[spriteIndex]);
            (mesh.position.set(x, 0, z), backdrop.add(mesh));
          };
        // Rows 150 to 460 out from the west and east edges; without a bake, also rows 70 to 520 behind the north edge.
        for (const side of [-1, 1])
          for (let z = -20; z < floorDepth + 60; z += rng.range(34, 48))
            for (let distance = 150; distance < 460; distance += rng.range(44, 64))
              addTree(side < 0 ? -distance : floorWidth + distance, z);
        if (!bake)
          for (let z = -70; z > -520; z -= rng.range(26, 40))
            for (let x = -420; x < floorWidth + 420; x += rng.range(40, 60)) addTree(x + rng.range(-10, 10), z + rng.range(-8, 8));
      }
      scene.add(backdrop);
    } catch (error) {
      console.warn('[3d] asterra backdrop', error);
    }
  }
  /**
   * Repaints the floor texture from the 2D ground (bridge.floor, without the crowd; through the arena's floorWrap when
   * it has one) at most every FLOOR_FRAMES battle frames, then its patches. The first time it also sets up the floor: the surface kind, then
   * the 3D arena of the theme, if there is one and it builds; else the ground plane, sky and fog take the floor's edge colours and an
   * Asterra battle gets its backdrop.
   */
  function updateFloor() {
    const age = battle.frame - floorDrawnFrame,
      isStillNew = age >= 0 && age < FLOOR_FRAMES;
    sendFloor(isStillNew ? age : FLOOR_FRAMES);
    if (isStillNew) return;
    ((floorDrawnFrame = battle.frame), (sentStrips = 0), groundContext.setTransform(1, 0, 0, 1, floorPad, floorPad));
    const drawFloor = () =>
      bridge.floor(groundContext, {
        soft: !hasPixelFloor,
        noCrowd: true,
      });
    if ((arena?.floorWrap ? arena.floorWrap(drawFloor, battle) : drawFloor(), redrawFloorPatches(), !isFloorSetUp)) {
      ((isFloorSetUp = true), (groundTexture.needsUpdate = true), groundContext.setTransform(1, 0, 0, 1, 0, 0));
      // Its colours are read from a copy: a canvas that is read back leaves the graphics card for good, and the texture's upload then
      // takes 50 ms each time.
      const groundCopy = makeCanvas(groundCanvas.width, groundCanvas.height).getContext('2d', { willReadFrequently: true }),
        asterraKey = battle.cerulean?.rkAsterra || null,
        buildArena = asterraKey ? null : ARENAS3D[battle.theme];
      groundCopy.drawImage(groundCanvas, 0, 0);
      if (((floorSurface.value = opts.floorSurf ?? FLOOR_SURFACE_BY_THEME[battle.theme] ?? 0), buildArena))
        try {
          // The arena gets the average colour of a ring 12 px outside the floor (2 × 2 pixels every 18 px) and a seed made from the
          // theme name. Arenas give their own patches, so those are drawn again once it is built.
          let red = 0,
            green = 0,
            blue = 0,
            samples = 0;
          const sample = (x, y) => {
            const pixel = groundCopy.getImageData(Math.round(x + floorPad), Math.round(y + floorPad), 2, 2).data;
            ((red += pixel[0]), (green += pixel[1]), (blue += pixel[2]), samples++);
          };
          for (let x = -12; x <= floorWidth + 12; x += 18) (sample(x, -12), sample(x, floorDepth + 12));
          for (let y = 0; y <= floorDepth; y += 18) (sample(-12, y), sample(floorWidth + 12, y));
          const edgeColor = new THREE.Color()
              .setRGB(red / samples / 255, green / samples / 255, blue / samples / 255, THREE.SRGBColorSpace)
              .getHex(THREE.SRGBColorSpace),
            seed = [...battle.theme].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) | 0, 7) >>> 0 || 1;
          (setCentre(floorWidth / 2, floorDepth / 2),
            (arena = buildArena({
              T: THREE,
              scene: scene,
              W: floorWidth,
              H: floorDepth,
              edge: edgeColor,
              seed: seed,
            })),
            groundContext.setTransform(1, 0, 0, 1, floorPad, floorPad),
            redrawFloorPatches(),
            groundContext.setTransform(1, 0, 0, 1, 0, 0));
          // The floor mesh and its texture shrink from the whole ground canvas to the floor plus the arena's margins; the arena
          // replaces the ground plane, and its fog [colour, near, far] sets the background too.
          const margin = arena.margin ?? 22,
            [north, east, south, west] = Array.isArray(margin) ? margin : [margin, margin, margin, margin],
            groundWidth = floorWidth + floorPad * 2,
            groundDepth = floorDepth + floorPad * 2,
            coveredWidth = floorWidth + west + east,
            coveredDepth = floorDepth + north + south;
          (floorMesh.scale.set(coveredWidth / groundWidth, 1, coveredDepth / groundDepth),
            floorMesh.position.set((floorWidth + east - west) / 2, 0, (floorDepth + south - north) / 2),
            groundTexture.repeat.set(coveredWidth / groundWidth, -coveredDepth / groundDepth),
            groundTexture.offset.set((floorPad - west) / groundWidth, 1 - (floorPad - south) / groundDepth),
            shownFloor.min.set(floorPad - west, floorPad - north),
            shownFloor.max.set(floorPad + floorWidth + east, floorPad + floorDepth + south),
            (groundPlane.visible = false),
            (scene.background = new THREE.Color(arena.fog?.[0] ?? 13625083)),
            (scene.fog = new THREE.Fog(arena.fog?.[0] ?? 13625083, arena.fog?.[1] ?? 1200, arena.fog?.[2] ?? 4e3)));
          return;
        } catch (error) {
          (console.warn('[3d] arena', battle.theme, error), (arena = null));
        }
      // No arena: the ground plane takes the average of six pixels near the ground canvas's edges (corners and the middle of the top
      // and bottom), and the sky and fog that colour mixed 60% toward a pale blue (0xbfd8f6).
      try {
        let red = 0,
          green = 0,
          blue = 0,
          samples = 0;
        for (const [x, y] of [
          [4, 4],
          [groundCanvas.width - 5, 4],
          [4, groundCanvas.height - 5],
          [groundCanvas.width - 5, groundCanvas.height - 5],
          [groundCanvas.width >> 1, 4],
          [groundCanvas.width >> 1, groundCanvas.height - 5],
        ]) {
          const pixel = groundCopy.getImageData(x, y, 1, 1).data;
          ((red += pixel[0]), (green += pixel[1]), (blue += pixel[2]), samples++);
        }
        (groundPlane.material.color.setRGB(red / samples / 255, green / samples / 255, blue / samples / 255, THREE.SRGBColorSpace),
          skyColor.copy(groundPlane.material.color).lerp(new THREE.Color(12572918), 0.6),
          scene.fog.color.copy(skyColor));
      } catch {}
      asterraKey && buildAsterraBackdrop(asterraKey);
    }
  }
  // The floor effects layer: the 2D ground lights, particles and visuals (bridge.floorFx) on a canvas reaching 130 past the floor, at
  // twice the board's resolution (once in the lite view), on a plane just above the floor.
  const FLOOR_FX_MARGIN = 130,
    floorFxScale = isLite ? 1 : 2,
    floorFxCanvas = makeCanvas((floorWidth + FLOOR_FX_MARGIN * 2) * floorFxScale, (floorDepth + FLOOR_FX_MARGIN * 2) * floorFxScale),
    floorFxTexture = makeCanvasTexture(floorFxCanvas),
    floorFxPatches = new Patches(renderer, standUpright(floorFxTexture)),
    floorFxContext = watchDrawing(
      floorFxCanvas.getContext('2d'),
      (box, make) => (box ? floorFxPatches.mark(...box) : floorFxPatches.markAll(), make()),
    ),
    floorFxMesh = addFlatPlane(
      floorWidth + FLOOR_FX_MARGIN * 2,
      floorDepth + FLOOR_FX_MARGIN * 2,
      makePremultipliedMaterial(floorFxTexture),
      0.2,
      3,
    );
  floorFxMesh.position.set(floorWidth / 2, 0.2, floorDepth / 2);
  /** Repaints the floor effects layer, leaving out the ground visuals a 3D move replaces (moves3d.skipGround). */
  function drawFloorFx() {
    floorFxPatches.begin();
    floorFxContext.setTransform(floorFxScale, 0, 0, floorFxScale, FLOOR_FX_MARGIN * floorFxScale, FLOOR_FX_MARGIN * floorFxScale);
    bridge.floorFx(floorFxContext, {
      skip: moves3d.skipGround,
    });
    floorFxPatches.send();
    floorFxMesh.visible = !floorFxPatches.isBlank;
  }
  // The ground line: the fighters' feet ({x, y}, sorted by x, set each frame in updateScene). In 2D, what is drawn above the fighters
  // (a smaller y) is in the air, so a board point north of the line is lifted by how far north it is, up to maxLift (90, or more
  // for tall or high fighters) and placed on the line: it stands up on a wall through the fighters. Points south of it lie flat.
  let groundLinePoints = [],
    maxLift = 90;
  /** The board y of the ground line at x: straight lines between the points, flat past the ends; the floor's middle with none. */
  const groundLineAt = (x) => {
      const points = groundLinePoints;
      if (!points.length) return floorDepth / 2;
      if (x <= points[0].x) return points[0].y;
      const last = points[points.length - 1];
      if (x >= last.x) return last.y;
      for (let i = 1; i < points.length; i++)
        if (x <= points[i].x) {
          const previous = points[i - 1],
            next = points[i],
            share = (x - previous.x) / Math.max(1e-6, next.x - previous.x);
          return previous.y + (next.y - previous.y) * share;
        }
      return last.y;
    },
    /** How high a board point stands in 3D: how far north of the ground line it is, from 0 to maxLift. */
    liftAt = (x, y) => Math.max(0, Math.min(maxLift, groundLineAt(x) - y)),
    // The sheet: the 2D effects VisualCards cannot show as cards are painted, in board pixels (times sheetScale), on a canvas that
    // reaches 110 past the floor's sides, 230 behind it and 90 in front, on a 48 × 44 grid mesh draped like the lift: flat in front
    // of the ground line, standing up along it. It is drawn late (render order 20) and over what is already drawn (no depth test).
    SHEET_SIDES = 110,
    SHEET_BACK = 230,
    SHEET_FRONT = 90,
    sheetScale = isLite ? 1 : 2,
    SHEET_COLUMNS = 48,
    SHEET_ROWS = 44,
    sheetCanvas = makeCanvas((floorWidth + SHEET_SIDES * 2) * sheetScale, (floorDepth + SHEET_BACK + SHEET_FRONT) * sheetScale),
    sheetContext = sheetCanvas.getContext('2d'),
    sheetTexture = makeCanvasTexture(sheetCanvas),
    sheetPatches = new Patches(renderer, standUpright(sheetTexture)),
    sheetGeometry = new THREE.BufferGeometry(),
    sheetPositions = new Float32Array((SHEET_COLUMNS + 1) * (SHEET_ROWS + 1) * 3),
    sheetUvs = new Float32Array((SHEET_COLUMNS + 1) * (SHEET_ROWS + 1) * 2),
    sheetIndices = [];
  for (let row = 0; row <= SHEET_ROWS; row++)
    for (let column = 0; column <= SHEET_COLUMNS; column++) {
      const vertex = row * (SHEET_COLUMNS + 1) + column;
      ((sheetUvs[vertex * 2] = column / SHEET_COLUMNS),
        (sheetUvs[vertex * 2 + 1] = 1 - row / SHEET_ROWS),
        column < SHEET_COLUMNS &&
          row < SHEET_ROWS &&
          sheetIndices.push(
            vertex,
            vertex + SHEET_COLUMNS + 1,
            vertex + 1,
            vertex + 1,
            vertex + SHEET_COLUMNS + 1,
            vertex + SHEET_COLUMNS + 2,
          ));
    }
  (sheetGeometry.setAttribute('position', new THREE.BufferAttribute(sheetPositions, 3)),
    sheetGeometry.setAttribute('uv', new THREE.BufferAttribute(sheetUvs, 2)),
    sheetGeometry.setIndex(sheetIndices));
  const sheetMesh = new THREE.Mesh(
    sheetGeometry,
    makePremultipliedMaterial(sheetTexture, {
      depthTest: false,
      side: THREE.DoubleSide,
    }),
  );
  ((sheetMesh.frustumCulled = false), (sheetMesh.renderOrder = 20), scene.add(sheetMesh));
  /**
   * Drapes the sheet over this frame's ground line (0.4 above it) and repaints it: visualCards.collect draws the cards of this
   * frame's effects and returns those that stay flat, which are replayed on the sheet; it is hidden when there are none.
   */
  function updateSheet() {
    for (let row = 0; row <= SHEET_ROWS; row++)
      for (let column = 0; column <= SHEET_COLUMNS; column++) {
        const offset = (row * (SHEET_COLUMNS + 1) + column) * 3,
          x = -SHEET_SIDES + ((floorWidth + SHEET_SIDES * 2) * column) / SHEET_COLUMNS,
          y = -SHEET_BACK + ((floorDepth + SHEET_BACK + SHEET_FRONT) * row) / SHEET_ROWS,
          lift = liftAt(x, y);
        ((sheetPositions[offset] = x), (sheetPositions[offset + 1] = lift + 0.4), (sheetPositions[offset + 2] = y + lift));
      }
    sheetGeometry.attributes.position.needsUpdate = true;
    sheetPatches.begin();
    for (const { ops, boxes, unknown } of visualCards.collect(skipSheetVisual)) {
      if (unknown) sheetPatches.markAll();
      for (let i = 0; i < boxes.length; i += 4)
        sheetPatches.mark(
          (boxes[i] + SHEET_SIDES) * sheetScale,
          (boxes[i + 1] + SHEET_BACK) * sheetScale,
          (boxes[i + 2] + SHEET_SIDES) * sheetScale,
          (boxes[i + 3] + SHEET_BACK) * sheetScale,
        );
      replay(sheetContext, ops, [sheetScale, 0, 0, sheetScale, SHEET_SIDES * sheetScale, SHEET_BACK * sheetScale]);
    }
    sheetPatches.send();
    sheetMesh.visible = !sheetPatches.isBlank;
  }
  /**
   * A card: an upright width × height plane (faceCamera turns it) with a canvas at 3 pixels per unit (2 in the lite view). Its
   * draw(x, y, paint) puts it at board point x, y and has paint(context) draw in board coordinates, with x, y centred and belowFeet
   * above the card's bottom edge (the plane reaches that far below the ground). Returns { mesh, w, h, draw }.
   */
  const makeCard = (width, height, belowFeet) => {
      // A giant's pixels are large by themselves: its card needs fewer of its own, and as many would take long to upload every frame.
      const pixelRatio = Math.min(isLite ? 2 : 3, Math.sqrt((isLite ? 1.3e6 : 3e6) / (width * height))),
        canvas = makeCanvas(Math.round(width * pixelRatio), Math.round(height * pixelRatio)),
        context = canvas.getContext('2d'),
        texture = makeCanvasTexture(canvas, true),
        geometry = new THREE.PlaneGeometry(width, height, 1, 2),
        { position: corners, uv } = geometry.attributes;
      geometry.translate(0, height / 2 - belowFeet, 0);
      for (const middle of [2, 3]) (corners.setY(middle, 0), uv.setY(middle, belowFeet / height)); // (its middle row: where the feet stand)
      const mesh = new THREE.Mesh(
        geometry,
        makePremultipliedMaterial(texture, {
          alphaTest: 0.02,
          depthWrite: true,
          side: THREE.DoubleSide,
        }),
      );
      // What is drawn below the feet lies on the ground in front of them, as in 2D: at its depth, or the floor would hide it.
      mesh.material.onBeforeCompile = (shader) => {
        sharpPixels(shader);
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec3 corner = (modelMatrix * vec4(transformed, 1.0)).xyz;
          if (corner.y < 0.01) {
            vec3 onGround = mix(cameraPosition, corner, (cameraPosition.y - 0.5) / (cameraPosition.y - corner.y));
            vec4 near = projectionMatrix * viewMatrix * vec4(onGround, 1.0);
            gl_Position.z = near.z / near.w * gl_Position.w;
          }`,
        );
      };
      return (
        (mesh.renderOrder = 5),
        scene.add(mesh),
        {
          mesh: mesh,
          w: width,
          h: height,
          draw(x, y, paint) {
            (context.setTransform(1, 0, 0, 1, 0, 0),
              context.clearRect(0, 0, canvas.width, canvas.height),
              context.setTransform(pixelRatio, 0, 0, pixelRatio, (width / 2 - x) * pixelRatio, (height - belowFeet - y) * pixelRatio),
              (context.imageSmoothingEnabled = false),
              paint(context),
              (texture.needsUpdate = true),
              mesh.position.set(x, 0, y));
          },
        }
      );
    },
    // The effect systems: Vfx (textured sprites, meshes, trails, lights, glow), Fx3D (the 2D particles and lights in 3D; it uses
    // vfx for the veil, the glow layer and lights), VisualCards (the 2D effects as cards) and Moves3D (the moves' 3D effects, with a
    // do-nothing stand-in when opts.moves3d is false). Vfx reads the camera through a getter, as it is made further down.
    vfx = new Vfx(scene, renderer, {
      get camera() {
        return camera;
      },
      lite: isLite,
      glow: opts.glow,
      occlude: opts.thru,
    }),
    fx3d = new Fx3D(scene, battle, bridge, {
      lift: (x, y) => liftAt(x, y),
      fighters: () => fightersOnField().filter((fighter) => !fighter.fainted),
      lite: isLite,
      vfx: vfx,
    }),
    visualCards = new VisualCards(scene, battle, {
      lift3: (x, y, out) => {
        const lift = liftAt(x, y);
        return out.set(x, lift, y + lift);
      },
      groundLine: (x) => groundLineAt(x),
      fighters: () => fightersOnField().filter((fighter) => !fighter.fainted),
      lite: isLite,
      renderer,
    }),
    /** A board point in 3D, written to out: lifted by liftAt and placed on the ground line (z = y + lift); visualCards' lift3 too. */
    lift3 = (x, y, out) => {
      const lift = liftAt(x, y);
      return out.set(x, lift, y + lift);
    },
    moves3d =
      opts.moves3d === false
        ? {
            update() {},
            count: () => 0,
          }
        : new Moves3D(battle, {
            fx: fx3d,
            vfx: vfx,
            lift3: lift3,
            recorder: visualCards.rec,
            fighters: () => fightersOnField(),
            blocks: opts.moves3d === 'blocks',
            anchor: (fighter, name, out) => mons.get(fighter)?.anchor(name, out) ?? null,
          }),
    // Weather streaks by battle.rk.weather kind: n streaks (half in the lite view), speed vx, vy per frame (vy downward), streak
    // length len, height top, colour rgb and opacity a. Sand (the only one with top 40) blows sideways near the ground.
    WEATHER = {
      rain: {
        n: 260,
        vx: -1.2,
        vy: 7,
        len: 9,
        top: 130,
        rgb: 11192575,
        a: 0.5,
      },
      hail: {
        n: 160,
        vx: -0.9,
        vy: 3.2,
        len: 2.6,
        top: 120,
        rgb: 15464703,
        a: 0.85,
      },
      sand: {
        n: 160,
        vx: 4.2,
        vy: 0.6,
        len: 9,
        top: 40,
        rgb: 15124620,
        a: 0.55,
      },
    },
    MAX_WEATHER_STREAKS = 260,
    weatherPositions = new Float32Array(MAX_WEATHER_STREAKS * 6),
    weatherGeometry = new THREE.BufferGeometry();
  weatherGeometry.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3).setUsage(THREE.DynamicDrawUsage));
  const weatherMaterial = new THREE.LineBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: true,
    }),
    weatherLines = new THREE.LineSegments(weatherGeometry, weatherMaterial);
  ((weatherLines.frustumCulled = false), (weatherLines.renderOrder = 13), scene.add(weatherLines));
  /** A fixed pseudo-random number in [0, 1) for seed (the sine hash). */
  const hashNoise = (seed) => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  /**
   * Places the weather streaks for this frame, as line segments over the floor, 60 past its sides and 40 past its north and south
   * edges. Each streak has fixed random
   * numbers for its place and speed (0.7 to 1.3 times) and moves with the battle frame, wrapping around; rain and hail fall from top,
   * sand streaks keep their height and run along x. The weather fades in and out over 30 ticks.
   */
  function updateWeather() {
    const weather = battle.rk?.weather,
      style = weather && weather.until > battle.tick ? WEATHER[weather.kind] : null;
    if ((weatherGeometry.setDrawRange(0, 0), !style)) return;
    const strength = Math.min(1, (battle.tick - weather.at) / 30, (weather.until - battle.tick) / 30);
    if (strength <= 0) return;
    const count = Math.min(MAX_WEATHER_STREAKS, isLite ? style.n >> 1 : style.n),
      frame = battle.frame,
      minX = -60,
      spanX = floorWidth + 120,
      minZ = -40,
      spanZ = floorDepth + 80,
      top = style.top,
      speed = Math.hypot(style.vx, style.vy) || 1;
    for (let i = 0; i < count; i++) {
      const speedScale = 0.7 + hashNoise(i + 7) * 0.6,
        x = minX + ((((hashNoise(i) * spanX + frame * style.vx * speedScale) % spanX) + spanX) % spanX),
        z = minZ + hashNoise(i + 5) * spanZ,
        y =
          style.top === 40
            ? 2 + hashNoise(i + 3) * top
            : top - ((((hashNoise(i + 3) * top + frame * style.vy * speedScale) % top) + top) % top),
        length = style.len,
        offset = i * 6;
      ((weatherPositions[offset] = x),
        (weatherPositions[offset + 1] = y),
        (weatherPositions[offset + 2] = z),
        style.top === 40
          ? ((weatherPositions[offset + 3] = x - length), (weatherPositions[offset + 4] = y + 0.3), (weatherPositions[offset + 5] = z))
          : ((weatherPositions[offset + 3] = x - (style.vx / speed) * length),
            (weatherPositions[offset + 4] = y + (style.vy / speed) * length),
            (weatherPositions[offset + 5] = z)));
    }
    ((weatherGeometry.attributes.position.needsUpdate = true),
      weatherGeometry.setDrawRange(0, count * 2),
      weatherMaterial.color.setHex(style.rgb),
      (weatherMaterial.opacity = style.a * strength));
  }
  /** Of fighters that stand in one row, the one an effect is drawn nearest to. */
  const nearestTo = (visual, fighters) => {
    const { box } = visualCards.rec.record((context) => visual.draw(context, battle.frame, visual.age)),
      far = (fighter) => (box ? Math.abs((box[0] + box[2]) / 2 - fighter.x) : 0);
    return fighters.reduce((nearest, fighter) => (far(fighter) < far(nearest) ? fighter : nearest));
  };
  // The 3D move layer's filters (none with the stand-in). cardDrawnVisuals: the effects drawn on a fighter's card this frame.
  const skipVisual = moves3d.skipVisual || null,
    skipParticle = moves3d.skipParticle || null,
    cardDrawnVisuals = new Set(),
    /** The effects neither cards nor the sheet show: those on a fighter's card, sky effects while 3D weather falls, 3D moves'. */
    skipSheetVisual = (visual) =>
      cardDrawnVisuals.has(visual) || (visual.sky && !!WEATHER[battle.rk?.weather?.kind]) || !!skipVisual?.(visual),
    // By team: the trainer's card and Trainer3D. By fighter: its card, its Mon and Falinks' troopers.
    trainerCards = new Map(),
    trainers3d = new Map(),
    fighterCards = new Map(),
    mons = new Map(),
    troopMons = new Map(),
    // A stand-in canvas context that takes any call or property and does nothing (numbers read as 0), for running 2D draw code
    // only for what else it does.
    nullContext = (() => {
      const handler = {
          get: (target, key) => (key === Symbol.toPrimitive ? () => 0 : proxy),
          apply: () => proxy,
          set: () => true,
        },
        proxy = new Proxy(function () {}, handler);
      return proxy;
    })(),
    // A fighter that leads troopers → the troopers' model: Falinks (0870b) and its troopers (0870t).
    TROOP_DEX = {
      '0870b': '0870t',
    };
  /**
   * Falinks' troopers in 3D: one Mon per trooper (engine.FALINKS_TROOPS), posed from a stand-in fighter at engine.troopPos. The 2D
   * drawUnder of the spec runs on nullContext first, as it is what moves the troopers along. They copy the leader's move animation
   * when it uses a move outside the march formation, else walk or idle. A fighter that is not a troop leader (or an engine without
   * troops) has its troop Mons removed.
   */
  function updateTroops(fighter) {
    const troopDex = TROOP_DEX[fighter.spec?.dex],
      troopCount = engine.FALINKS_TROOPS || 0;
    if (!troopDex || !troopCount || !engine.troopPos || !fighter.spec.drawUnder) {
      const existing = troopMons.get(fighter);
      if (existing) {
        for (const { m: troopMon } of existing) troopMon.dispose(scene);
        troopMons.delete(fighter);
      }
      return;
    }
    const isShown = !fighter.hidden && !fighter.fainted && !(fighter.recallT > 0) && !(fighter.megaGlow > 0) && !fighter.underground;
    if (isShown)
      try {
        fighter.spec.drawUnder(nullContext, fighter);
      } catch {}
    const formation = fighter.troop39?.mode || 'march',
      isActing = formation !== 'march' && fighter.action && fighter.actionIsMove;
    let troops = troopMons.get(fighter);
    troops ||
      troopMons.set(
        fighter,
        (troops = Array.from(
          {
            length: troopCount,
          },
          () => ({
            m: new Mon(scene),
            t: {
              b: battle,
              spec: {
                dex: troopDex,
              },
              types: fighter.types,
              maxHp: 1,
              z: 0,
              animT: 0,
              animOpts: {
                loop: true,
              },
              anim_: () => ({
                total: 40,
              }),
              opp: null,
              sx: 1,
              sy: 1,
            },
          }),
        )),
      );
    for (let i = 0; i < troopCount; i++) {
      const { m: troopMon, t: standIn } = troops[i],
        place = engine.troopPos(fighter, i);
      if (
        ((standIn.x = place.x),
        (standIn.y = place.y),
        (standIn.ang = place.ang ?? fighter.ang),
        (standIn.side = fighter.side),
        (standIn.bodyH = (fighter.bodyH || 24) * 0.85),
        (standIn.radius = (fighter.radius || 12) * 0.7),
        (standIn.hidden = !isShown),
        (standIn.alpha = fighter.alpha ?? 1),
        (standIn.fainted = false),
        (standIn.flying = false),
        isActing)
      )
        ((standIn.anim = fighter.anim),
          (standIn.animT = fighter.animT),
          (standIn.animOpts = fighter.animOpts),
          (standIn.anim_ = fighter.anim_.bind(fighter)),
          (standIn.action = fighter.action),
          (standIn.actionIsMove = true),
          (standIn.actionSerial = fighter.actionSerial),
          (standIn.lastMove = fighter.lastMove));
      else {
        const anim = place.moving ? 'Walk' : 'Idle';
        (standIn.anim !== anim ? ((standIn.anim = anim), (standIn.animT = 0)) : standIn.animT++,
          (standIn.animOpts = {
            loop: true,
          }),
          (standIn.anim_ = () => ({
            total: 40,
          })),
          (standIn.action = null),
          (standIn.actionIsMove = false),
          (standIn.lastMove = null));
      }
      (troopMon.want(troopDex, !!fighter.rkShiny && !fighter.rkSkin), troopMon.update(standIn, battle.frame));
    }
  }
  // Debug hitboxes (opts.hitboxes), by fighter: a red ring of its radius on the ground, a blue ring 0.6 as wide at its top and a blue
  // post up to it, drawn over everything.
  const hitboxes = new Map(),
    hitboxRingMaterial = new THREE.LineBasicMaterial({
      color: 16724064,
      depthTest: false,
      transparent: true,
      opacity: 0.9,
    }),
    hitboxTopMaterial = new THREE.LineBasicMaterial({
      color: 4251903,
      depthTest: false,
      transparent: true,
      opacity: 0.8,
    }),
    /** A hitbox of unit size: { g: its group, ring, top, post }, scaled and placed in updateScene. */
    makeHitbox = () => {
      const group = new THREE.Group(),
        points = [],
        SEGMENTS = 40;
      for (let i = 0; i <= SEGMENTS; i++) {
        const angle = (i / SEGMENTS) * Math.PI * 2;
        points.push(new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)));
      }
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), hitboxRingMaterial),
        top = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), hitboxTopMaterial),
        post = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0)]),
          hitboxTopMaterial,
        );
      (group.add(ring, top, post), (group.renderOrder = 30));
      for (const child of group.children) child.renderOrder = 30;
      return (
        scene.add(group),
        {
          g: group,
          ring: ring,
          top: top,
          post: post,
        }
      );
    },
    /** Turns an upright object (a card) about y to face the camera. */
    faceCamera = (object) => {
      object.rotation.y = Math.atan2(camera.position.x - object.position.x, camera.position.z - object.position.z);
    },
    camera = new THREE.PerspectiveCamera(30, layout.W / layout.H, 4, 6600),
    // battle.dim darkens the scene (up to 0.9) with a dark violet plane carried 6 in front of the camera. Being transparent with
    // render order 5, it covers what is drawn before it, but not the transparent things with a higher order.
    dimMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(8 / 255, 2 / 255, 18 / 255, THREE.SRGBColorSpace),
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      fog: false,
    }),
    dimPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dimMaterial);
  ((dimPlane.renderOrder = 5),
    (dimPlane.frustumCulled = false),
    (dimPlane.visible = false),
    dimPlane.position.set(0, 0, -6),
    dimPlane.scale.set(80, 80, 1),
    camera.add(dimPlane),
    scene.add(camera));
  // The camera. aimCamera sets camGoal (pos, look, fov) and placeCamera eases camState's pos, look and fov toward it. camState also
  // keeps: spread (how far the chase camera widens when the fighters overlap, 1 to 2.4), yaw and yawT (the broadcast camera's turn
  // and its target), ysgn (the old camera's turn direction), occ (the overlap, 0 to 1), sgn (the side of the fighters' line the
  // chase camera stands on), D and Dt (the broadcast distance and its target), eff (the chase camera's eased gap between the
  // fighters), up (how high up tall ones the fixed broadcast camera looks, eased), mode ('chase' or 'broadcast'), set (placed once), dir
  // (the chase direction, from me toward foe) and, once seen, me and foe (the last pair, used while one is missing).
  const camState = {
      spread: 1,
      yaw: 0,
      yawT: 0,
      ysgn: 1,
      occ: 0,
      sgn: 0,
      D: 0,
      Dt: 0,
      eff: null,
      up: 0,
      mode: opts.camera === 'broadcast' ? 'broadcast' : 'chase',
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      fov: 30,
      set: false,
      dir: new THREE.Vector3(1, 0, 0),
    },
    camGoal = {
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      fov: 30,
    },
    /** The fighters out and not hidden, on sides 0 and 1. */
    fightersOnField = () => battle.fighters.filter((fighter) => fighter && !fighter.hidden && fighter.side < 2);
  /**
   * The old camera aim (opts.camOld), writing camGoal. Broadcast: from the south turned by camState.yaw, 0.47 rad above level,
   * looking between the first two fighters and the 2D camera, as wide as the 2D view at its zoom but no wider than their gap plus 230
   * (at least 300) unless battle.camWide. Chase: behind and beside the viewer's fighter, looking past it toward the foe; with no
   * pair yet, from beside the floor on the viewer's side. The camera stays in the arena's room (grown floor) when it has one.
   */
  function aimCameraOld() {
    const cam2d = battle.viewCam?.() || battle.cam,
      zoom = cam2d.z || 3.5;
    if (camState.mode === 'broadcast') {
      const fighters = fightersOnField(),
        gap = fighters.length > 1 ? Math.hypot(fighters[0].x - fighters[1].x, fighters[0].y - fighters[1].y) : 200,
        maxWidth = battle.camWide ? 1e9 : Math.max(300, gap + 230),
        pitch = 0.47,
        fov = 30,
        viewWidth = Math.min(layout.W / zoom, maxWidth),
        distance = viewWidth / (2 * Math.tan((fov * Math.PI) / 360) * (layout.W / layout.H)),
        lookHeight = 16,
        centreX = fighters.length > 1 && !battle.camWide ? (fighters[0].x + fighters[1].x) / 2 : cam2d.x,
        centreY = fighters.length > 1 && !battle.camWide ? (fighters[0].y + fighters[1].y) / 2 - lookHeight : cam2d.y;
      camGoal.look.set(
        centreX * 0.6 + cam2d.x * 0.4 - (cam2d.ox || 0),
        lookHeight,
        centreY * 0.6 + cam2d.y * 0.4 - (cam2d.oy || 0) + lookHeight - viewWidth * 0.07,
      );
      const horizontal = Math.cos(pitch) * distance;
      (camGoal.pos.set(
        camGoal.look.x + Math.sin(camState.yaw) * horizontal,
        lookHeight + Math.sin(pitch) * distance,
        camGoal.look.z + Math.cos(camState.yaw) * horizontal,
      ),
        (camGoal.fov = fov));
    } else {
      const viewerSide = Math.max(0, opts.viewer?.() ?? 0),
        fighters = fightersOnField(),
        me = fighters.find((fighter) => fighter.side === viewerSide) || camState.me,
        foe = fighters.find((fighter) => fighter.side !== viewerSide) || camState.foe;
      if (!me || !foe) {
        camState.set ||
          (camGoal.look.set(floorWidth / 2, 10, floorDepth / 2),
          camGoal.pos.set(viewerSide ? floorWidth + 120 : -120, 110, floorDepth / 2 + 90));
        return;
      }
      ((camState.me = me), (camState.foe = foe));
      const dx = foe.x - me.x,
        dy = foe.y - me.y,
        gap = Math.hypot(dx, dy);
      gap > 14 && camState.dir.set(dx / gap, 0, dy / gap);
      const dir = camState.dir,
        sideX = -dir.z,
        sideZ = dir.x,
        sideSign = sideZ >= 0 ? 1 : -1,
        tallest = Math.max(me.bodyH || 30, foe.bodyH || 30),
        minGap = 80 + tallest * 0.6,
        framedGap = Math.max(gap, minGap),
        back = 96 + tallest * 0.6 + framedGap * 0.2,
        height = 34 + tallest * 0.95 + framedGap * 0.06 + (me.z || 0) * 0.6 + (camState.spread - 1) * (14 + tallest * 0.3),
        sideOffset = (48 + framedGap * 0.1) * sideSign * camState.spread;
      camGoal.pos.set(me.x - dir.x * back + sideX * sideOffset, height, me.y - dir.z * back + sideZ * sideOffset);
      const lookAhead = Math.max(gap * 0.55, Math.min(gap, 30));
      (camGoal.look.set(me.x + dir.x * lookAhead, 18 + tallest * 0.3 + ((me.z || 0) + (foe.z || 0)) * 0.3, me.y + dir.z * lookAhead),
        (camGoal.fov = 48));
      const room = arena?.room;
      room &&
        ((camGoal.pos.x = Math.max(-room[3] + 8, Math.min(floorWidth + room[1] - 8, camGoal.pos.x))),
        (camGoal.pos.z = Math.max(-room[0] + 8, Math.min(floorDepth + room[2] - 8, camGoal.pos.z))));
    }
  }
  // The broadcast camera: how far it may turn from the south (rad, 0.6 of it in a room) and how far above level it looks down.
  const MAX_BROADCAST_YAW = 0.96,
    BROADCAST_PITCH = 0.47,
    // On an upright canvas: down more steeply, as the arena is deeper than wide, and as wide an angle across as a wide canvas has up
    // and down (else the camera stands so far off that the fog hides the fighters).
    isUpright = layout.H > layout.W,
    fixedPitch = isUpright ? 0.72 : BROADCAST_PITCH,
    fixedFov = isUpright ? (Math.atan((Math.tan(Math.PI / 12) * layout.H) / layout.W) * 360) / Math.PI : 30;
  /**
   * Sets camGoal for this frame (aimCameraOld with opts.camOld), then lets the Mega Evolution close-up take over.
   * Broadcast without opts.camTurn: straight from the south, framing the 2D camera's view at its zoom (at most 1.2 floor widths).
   * Broadcast with camTurn: frames the first two fighters, turning to look across the line between them; the turn target moves only
   * when off by more than 0.14 rad and the turn eases (5% a frame, at most 0.012 rad); the camera looks down more (up to 0.32 rad)
   * when one stands behind the other; the distance fits them across and in depth and eases, its target moving only when off by 6%.
   * Chase: behind the viewer's fighter (me) and to one side, looking toward the foe. Its direction turns toward the foe a little each
   * frame (3 times faster when the foe is off screen), it changes sides only when well past the line, and it widens with spread.
   * In an arena with a room the camera is kept inside it.
   */
  function aimCamera() {
    if (opts.camOld) {
      (aimCameraOld(), applyMegaReveal(), applySendOutCloseUp());
      return;
    }
    const cam2d = battle.viewCam?.() || battle.cam,
      fighters = fightersOnField().filter((fighter) => !fighter.fainted),
      // room: [north, east, south, west], how far past the floor the camera may go (it stays 8 inside that).
      room = arena?.room,
      clampToRoom = (point) => {
        room &&
          ((point.x = Math.max(-room[3] + 8, Math.min(floorWidth + room[1] - 8, point.x))),
          (point.z = Math.max(-room[0] + 8, Math.min(floorDepth + room[2] - 8, point.z))));
      },
      // Slides pos toward look until it is inside the room (keeping at least 35% of the way), lowering it with the share (to no less
      // than 75%), then clamps it.
      pullIntoRoom = (pos, look) => {
        if (!room) return;
        const minX = -room[3] + 8,
          maxX = floorWidth + room[1] - 8,
          minZ = -room[0] + 8,
          maxZ = floorDepth + room[2] - 8;
        let share = 1;
        const dx = pos.x - look.x,
          dz = pos.z - look.z;
        (pos.x < minX && dx < 0 && (share = Math.min(share, (minX - look.x) / dx)),
          pos.x > maxX && dx > 0 && (share = Math.min(share, (maxX - look.x) / dx)),
          pos.z < minZ && dz < 0 && (share = Math.min(share, (minZ - look.z) / dz)),
          pos.z > maxZ && dz > 0 && (share = Math.min(share, (maxZ - look.z) / dz)),
          (share = Math.max(0.35, share)),
          (pos.x = look.x + dx * share),
          (pos.z = look.z + dz * share),
          share < 1 && (pos.y = look.y + (pos.y - look.y) * Math.max(share, 0.75)),
          clampToRoom(pos));
      };
    if (camState.mode === 'broadcast' && !opts.camTurn) {
      const zoom = cam2d.z || 1,
        viewWidth = Math.min(layout.W / zoom, floorWidth * 1.2),
        fov = fixedFov,
        halfWidthPerDistance = (Math.tan((fov * Math.PI) / 360) * layout.W) / layout.H,
        distance = viewWidth / 2 / halfWidthPerDistance,
        // How far the 2D camera is up the bodies of tall ones, or after one in the air: that much height over the ground where they stand.
        // Taken for ground behind them, it had giants stand nearer than the look point, half of them past the picture's sides.
        up = Math.max(0, Math.min(...fighters.map((fighter) => fighter.y)) - cam2d.y);
      camState.up += ((fighters.length ? up : 0) - camState.up) * 0.08;
      const lookHeight = Math.max(18, camState.up);
      ((camState.yaw = camState.yawT = 0),
        camGoal.look.set(cam2d.x - (cam2d.ox || 0), lookHeight, cam2d.y - (cam2d.oy || 0) + camState.up + 9),
        camGoal.pos.set(camGoal.look.x, lookHeight + Math.sin(fixedPitch) * distance, camGoal.look.z + Math.cos(fixedPitch) * distance),
        pullIntoRoom(camGoal.pos, camGoal.look),
        // (as much nearer as the walls keep it, so much wider it sees: a large arena is wider than the room is deep)
        (camGoal.fov = (Math.atan((Math.tan((fov * Math.PI) / 360) * distance) / camGoal.pos.distanceTo(camGoal.look)) * 360) / Math.PI));
      return;
    }
    if (camState.mode === 'broadcast') {
      const hasPair = fighters.length > 1,
        first = fighters[0],
        second = fighters[1],
        midX = hasPair ? (first.x + second.x) / 2 : first ? first.x : cam2d.x,
        midY = hasPair ? (first.y + second.y) / 2 : first ? first.y : cam2d.y,
        dx = hasPair ? second.x - first.x : 1,
        dy = hasPair ? second.y - first.y : 0,
        gap = Math.hypot(dx, dy),
        tallest = Math.max(...fighters.map((fighter) => fighter.bodyH || 30), 30),
        highest = Math.max(0, ...fighters.map((fighter) => fighter.z || 0));
      // A yaw of -pairAngle puts the pair side by side on screen; of the turns that do (±π, ±2π) within 0.56π of south, the one
      // nearest the current target wins.
      if (hasPair && gap > 36) {
        const pairAngle = Math.atan2(dy, dx);
        let bestYaw = null;
        for (const candidate of [
          -pairAngle,
          -pairAngle + Math.PI,
          -pairAngle - Math.PI,
          -pairAngle + 2 * Math.PI,
          -pairAngle - 2 * Math.PI,
        ])
          Math.abs(candidate) <= Math.PI * 0.56 &&
            (bestYaw == null || Math.abs(candidate - camState.yawT) < Math.abs(bestYaw - camState.yawT)) &&
            (bestYaw = candidate);
        const maxYaw = room ? MAX_BROADCAST_YAW * 0.6 : MAX_BROADCAST_YAW;
        if (bestYaw != null) {
          const yaw = Math.max(-maxYaw, Math.min(maxYaw, bestYaw));
          Math.abs(yaw - camState.yawT) > 0.14 && (camState.yawT = yaw);
        }
      }
      camState.yaw += Math.max(-0.012, Math.min(0.012, (camState.yawT - camState.yaw) * 0.05));
      // The screen's right on the board (rightX, rightZ) splits the gap into across the screen and into it.
      const rightX = Math.cos(camState.yaw),
        rightZ = -Math.sin(camState.yaw),
        acrossGap = hasPair ? Math.abs(dx * rightX + dy * rightZ) : 0,
        depthGap = hasPair ? Math.sqrt(Math.max(0, gap * gap - acrossGap * acrossGap)) : 0,
        pitch = BROADCAST_PITCH + 0.32 * Math.min(1, depthGap / Math.max(60, gap + 1)) * Math.min(1, gap / 120),
        fov = 30,
        tanHalfFov = Math.tan((fov * Math.PI) / 360),
        tanHalfFovX = (tanHalfFov * layout.W) / layout.H,
        fitAcross = (acrossGap / 2 + tallest * 1.3 + 46) / tanHalfFovX,
        fitDepth = ((depthGap * Math.sin(pitch)) / 2 + tallest * 1.1 + highest * 0.5 + 40) / (tanHalfFov * 0.8);
      let distance = Math.max(fitAcross, fitDepth, 150 + tallest * 2.2);
      (battle.camWide && (distance = Math.max(distance, (floorWidth * 0.5) / tanHalfFovX)),
        (!camState.D || Math.abs(distance - camState.D) / camState.D > 0.06) && (camState.Dt = distance),
        (camState.D = (camState.D || distance) + ((camState.Dt || distance) - (camState.D || distance)) * 0.05));
      const lookHeight = 16 + tallest * 0.35 + highest * 0.4,
        smoothDistance = camState.D,
        horizontal = Math.cos(pitch) * smoothDistance;
      (camGoal.look.set(midX - (cam2d.ox || 0) * 0.3, lookHeight, midY - (cam2d.oy || 0) * 0.3),
        camGoal.pos.set(
          camGoal.look.x + Math.sin(camState.yaw) * horizontal,
          lookHeight + Math.sin(pitch) * smoothDistance,
          camGoal.look.z + Math.cos(camState.yaw) * horizontal,
        ),
        pullIntoRoom(camGoal.pos, camGoal.look),
        (camGoal.fov = fov));
    } else {
      const viewerSide = Math.max(0, opts.viewer?.() ?? 0),
        me = fighters.find((fighter) => fighter.side === viewerSide) || camState.me,
        foe = fighters.find((fighter) => fighter.side !== viewerSide) || camState.foe;
      if (!me || !foe) {
        camState.set ||
          (camGoal.look.set(floorWidth / 2, 10, floorDepth / 2),
          camGoal.pos.set(viewerSide ? floorWidth + 120 : -120, 110, floorDepth / 2 + 90));
        applySendOutCloseUp(); // (the show sends the sides out one at a time)
        return;
      }
      ((camState.me = me), (camState.foe = foe));
      const dx = foe.x - me.x,
        dy = foe.y - me.y,
        gap = Math.hypot(dx, dy);
      if (gap > 20) {
        const targetAngle = Math.atan2(dy, dx),
          currentAngle = Math.atan2(camState.dir.z, camState.dir.x);
        let turn = Math.atan2(Math.sin(targetAngle - currentAngle), Math.cos(targetAngle - currentAngle));
        // The foe off screen (behind the camera, or past 0.7 of the half width) triples the turn speed.
        screenPoint.set(foe.x, Math.max(0, foe.z || 0) + (foe.bodyH || 30) * 0.6, foe.y).project(camera);
        const turnBoost = camState.set && (screenPoint.z > 1 || Math.abs(screenPoint.x) > 0.7) ? 3 : 1,
          step = Math.sign(turn) * Math.min(Math.abs(turn), (0.004 + Math.abs(turn) * 0.07) * turnBoost, 0.16 * turnBoost),
          newAngle = currentAngle + step;
        camState.dir.set(Math.cos(newAngle), 0, Math.sin(newAngle));
      }
      const dir = camState.dir,
        sideX = -dir.z,
        sideZ = dir.x;
      // The camera's side of the line: at first the southern one (+z); it flips once that side points north by more than 0.35.
      camState.sgn ? sideZ * camState.sgn < -0.35 && (camState.sgn = -camState.sgn) : (camState.sgn = sideZ >= 0 ? 1 : -1);
      const tallest = Math.max(me.bodyH || 30, foe.bodyH || 30),
        minGap = 80 + tallest * 0.6;
      camState.eff = (camState.eff ?? Math.max(gap, minGap)) + (Math.max(gap, minGap) - (camState.eff ?? Math.max(gap, minGap))) * 0.06;
      const framedGap = camState.eff,
        back = 92 + tallest * 0.6 + framedGap * 0.22,
        height = 36 + tallest * 0.95 + framedGap * 0.07 + (me.z || 0) * 0.6 + (camState.spread - 1) * (14 + tallest * 0.3),
        sideOffset = back * 0.42 * camState.sgn * camState.spread;
      camGoal.pos.set(me.x - dir.x * back + sideX * sideOffset, height, me.y - dir.z * back + sideZ * sideOffset);
      const lookAhead = Math.max(Math.min(gap, framedGap) * 0.45, 26);
      (camGoal.look.set(
        me.x + dir.x * lookAhead + sideX * sideOffset * 0.12,
        12 + tallest * 0.22 + ((me.z || 0) + (foe.z || 0)) * 0.3,
        me.y + dir.z * lookAhead + sideZ * sideOffset * 0.12,
      ),
        (camGoal.fov = 48),
        clampToRoom(camGoal.pos));
    }
    (applyMegaReveal(), applySendOutCloseUp());
  }
  const lastDex = new Map(),
    revealPos = new THREE.Vector3(),
    revealLook = new THREE.Vector3();
  // The Mega Evolution close-up: lastDex is each fighter's dex last frame; megaReveal is { f: the fighter, at: the frame it began,
  // sgn: the side the camera swings to } or null.
  let megaReveal = null;
  /** Starts the close-up when a fighter's dex changes while it Mega Evolves (megaing), unless opts.reveal is false. */
  function watchMegaEvolutions() {
    for (const fighter of battle.fighters) {
      if (!fighter) continue;
      const dex = fighter.spec?.dex,
        previousDex = lastDex.get(fighter);
      (previousDex &&
        dex &&
        previousDex !== dex &&
        fighter.megaing &&
        opts.reveal !== false &&
        (megaReveal = {
          f: fighter,
          at: battle.frame,
        }),
        lastDex.set(fighter, dex));
    }
  }
  /**
   * Blends camGoal toward the close-up for 80 frames (in over 10, out over the last 22): from the Mega Evolving fighter toward its
   * opponent (or where it faces), swung 0.52 rad to the side the camera is on, 70 + 2.2 × its height away, looking at 0.6 of its
   * height with a fov of 40. Not with the fixed broadcast camera; dropped when the fighter faints or hides.
   */
  function applyMegaReveal() {
    if (camState.mode === 'broadcast' && !opts.camTurn) return;
    const reveal = megaReveal,
      age = reveal ? battle.frame - reveal.at : 1e9,
      DURATION = 80;
    if (!reveal || age < 0 || age >= DURATION) return;
    const fighter = reveal.f;
    if (fighter.fainted || fighter.hidden) {
      megaReveal = null;
      return;
    }
    const weight = Math.min(1, age / 10) * Math.min(1, (DURATION - age) / 22),
      height = fighter.bodyH || 30,
      altitude = Math.max(0, fighter.z || 0),
      opponent = fighter.opp && fighter.opp !== fighter && !fighter.opp.hidden ? fighter.opp : null;
    let dirX = opponent ? opponent.x - fighter.x : Math.cos(fighter.ang),
      dirY = opponent ? opponent.y - fighter.y : Math.sin(fighter.ang);
    const length = Math.hypot(dirX, dirY) || 1;
    ((dirX /= length),
      (dirY /= length),
      reveal.sgn == null && (reveal.sgn = dirX * (camState.pos.z - fighter.y) - dirY * (camState.pos.x - fighter.x) > 0 ? 1 : -1));
    aimCloseUp(fighter, altitude, height, dirX, dirY, 0.52 * reveal.sgn, revealPos, revealLook);
    (camGoal.pos.lerp(revealPos, weight), camGoal.look.lerp(revealLook, weight), (camGoal.fov += (40 - camGoal.fov) * weight));
  }
  /**
   * A close-up of a Pokémon standing at (at.x, at.y), as the Mega Evolution's: from (dirX, dirY), the way it looks (a unit vector),
   * swung `swing` rad, 70 + 2.2 × its height away, looking at 0.6 of its height; kept inside the arena's room. Fills pos and look.
   */
  function aimCloseUp(at, altitude, height, dirX, dirY, swing, pos, look) {
    const cosSwing = Math.cos(swing),
      sinSwing = Math.sin(swing),
      aimX = dirX * cosSwing - dirY * sinSwing,
      aimY = dirX * sinSwing + dirY * cosSwing,
      distance = 70 + height * 2.2;
    (pos.set(at.x + aimX * distance, altitude + height * 0.9 + 18, at.y + aimY * distance), look.set(at.x, altitude + height * 0.6, at.y));
    const room = arena?.room;
    room &&
      ((pos.x = Math.max(-room[3] + 8, Math.min(floorWidth + room[1] - 8, pos.x))),
      (pos.z = Math.max(-room[0] + 8, Math.min(floorDepth + room[2] - 8, pos.z))));
  }
  // The send-out show's close-up (engine patch 37, battle.pbSendOut), as the 2D camera's there: sendOut.weight eases in while a side
  // sends its Pokémon out and out after; sendOut.turn is the turn the swing (sgn, the side the camera was on) was taken for.
  const sendOut = { weight: 0, turn: -1, sgn: 1, pos: new THREE.Vector3(), look: new THREE.Vector3() };
  /**
   * Blends camGoal toward the close-up of the side whose turn it is in the send-out show: its Pokémon, or its spot before it is out,
   * seen from the other side's spot (its face). Not with the fixed broadcast camera, as the Mega Evolution's.
   */
  function applySendOutCloseUp() {
    const show = battle.pbSendOut,
      on = !!show && (show.stage === 'send' || show.stage === 'hold') && !(camState.mode === 'broadcast' && !opts.camTurn);
    sendOut.weight = on ? Math.min(1, sendOut.weight + 0.06) : Math.max(0, sendOut.weight - 0.04);
    if (!sendOut.weight) return;
    const team = on && battle.teams.find((t) => t.side === show.order[show.turn]),
      other = team && battle.teams.find((t) => t.side !== team.side);
    if (team && other) {
      const mon = battle.fighters[team.fi ?? team.side],
        out = mon && !mon.hidden,
        at = out ? mon : team.spawn;
      let dirX = other.spawn.x - at.x,
        dirY = other.spawn.y - at.y;
      const length = Math.hypot(dirX, dirY) || 1;
      ((dirX /= length), (dirY /= length));
      sendOut.turn !== show.turn &&
        ((sendOut.turn = show.turn), (sendOut.sgn = dirX * (camState.pos.z - at.y) - dirY * (camState.pos.x - at.x) > 0 ? 1 : -1));
      aimCloseUp(
        at,
        out ? Math.max(0, mon.z || 0) : 0,
        (out ? mon : team.mons[0]).bodyH || 30,
        dirX,
        dirY,
        0.35 * sendOut.sgn,
        sendOut.pos,
        sendOut.look,
      );
    }
    const weight = sendOut.weight * sendOut.weight * (3 - 2 * sendOut.weight); // (smoothstep)
    (camGoal.pos.lerp(sendOut.pos, weight), camGoal.look.lerp(sendOut.look, weight), (camGoal.fov += (40 - camGoal.fov) * weight));
  }
  // Camera shake: shakeKicks are { s: strength, at: frame }; hitSeen is the id of the last battle.rkHits entry looked at. camUp
  // holds the view direction first, then the camera's up.
  const shakeKicks = [];
  let hitSeen = battle.rkHitN || 0;
  const camRight = new THREE.Vector3(),
    camUp = new THREE.Vector3(),
    shakenLook = new THREE.Vector3();
  /**
   * Adds a kick for each new hit that weighs more than 0.18 (hitWeight; strength 0.15 + 0.85 × weight²) and takes the kicks Vfx was
   * asked for, drops kicks more than 50 frames old or 2 ahead, and returns the strongest shake (fading over about 6 frames) and punch
   * (rising over 3, fading over about 8), each at most 1.
   */
  function measureShake() {
    for (const hit of battle.rkHits || []) {
      if (hit.id <= hitSeen || ((hitSeen = hit.id), hit.miss || !hit.t)) continue;
      const weight = hitWeight(battle, hit);
      weight > 0.18 &&
        shakeKicks.push({
          s: 0.15 + 0.85 * weight * weight,
          at: hit.at,
        });
    }
    vfx.kicks.length && (shakeKicks.push(...vfx.kicks), (vfx.kicks.length = 0));
    let shake = 0,
      punch = 0;
    for (let i = shakeKicks.length - 1; i >= 0; i--) {
      const kick = shakeKicks[i],
        age = battle.frame - kick.at;
      if (age > 50 || age < -2) {
        shakeKicks.splice(i, 1);
        continue;
      }
      age < 0 ||
        ((shake = Math.max(shake, kick.s * Math.exp(-age / 6))),
        (punch = Math.max(punch, kick.s * (age < 2 ? (age + 1) / 3 : Math.exp(-(age - 2) / 8)))));
    }
    return {
      shake: Math.min(1, shake),
      punch: Math.min(1, punch),
    };
  }
  /**
   * Aims, then moves the camera: camState eases toward camGoal (the first time, and with the fixed broadcast camera, at once; 0.12
   * a frame for the turning broadcast camera, 0.09 for chase). The chase camera also moves by half the 2D camera's offset (ox, oy).
   * Then the shake: the camera and its look point wobble across the view by up to 1.1% of the distance between them. Last,
   * opts.camHook(camera, { b, T, cam, look }) may change the camera.
   */
  function placeCamera() {
    aimCamera();
    const ease = camState.set ? (camState.mode === 'broadcast' ? (opts.camTurn ? 0.12 : 1) : 0.09) : 1;
    ((camState.set = true),
      camState.pos.lerp(camGoal.pos, ease),
      camState.look.lerp(camGoal.look, ease),
      (camState.fov += (camGoal.fov - camState.fov) * ease));
    const cam2d = battle.cam,
      addsOffset = camState.mode === 'broadcast' ? 0 : 1;
    (camera.position.copy(camState.pos),
      addsOffset && ((camera.position.x += (cam2d.ox || 0) * 0.5), (camera.position.y += (cam2d.oy || 0) * 0.5)));
    // The fog of the arenas is laid out for a camera 900 from the fight; on a large arena it stands further, and the fog as much further.
    const fog = scene.fog,
      [near, far] = (fog.laidOut ??= [fog.near, fog.far]),
      further = Math.max(0, camera.position.distanceTo(camState.look) - 900);
    ((fog.near = near + further), (fog.far = far + further));
    // (punch only opens this block: the wobble is scaled by shake alone, so a punch without shake moves nothing.)
    const jolt = measureShake();
    if ((shakenLook.copy(camState.look), jolt.shake > 0.005 || jolt.punch > 0.005)) {
      const distance = camera.position.distanceTo(camState.look),
        frame = battle.frame;
      (camUp.subVectors(camState.look, camera.position).normalize(),
        camRight.crossVectors(camUp, camera.up).normalize(),
        camUp.crossVectors(camRight, camUp).normalize());
      const amplitude = distance * 0.011 * jolt.shake,
        wobbleX = Math.sin(frame * 1.7) * 0.7 + Math.sin(frame * 2.9 + 1.3) * 0.3,
        wobbleY = Math.cos(frame * 2.3 + 0.4) * 0.7 + Math.sin(frame * 3.7) * 0.3;
      (camera.position.addScaledVector(camRight, wobbleX * amplitude).addScaledVector(camUp, wobbleY * amplitude * 0.8),
        shakenLook.addScaledVector(camRight, wobbleX * amplitude * 0.35).addScaledVector(camUp, wobbleY * amplitude * 0.3));
    }
    ((camera.fov = camState.fov),
      camera.lookAt(shakenLook),
      opts.camHook &&
        opts.camHook(camera, {
          b: battle,
          T: THREE,
          cam: camState,
          look: shakenLook,
        }),
      camera.updateProjectionMatrix(),
      camera.updateMatrixWorld());
  }
  const projected = new THREE.Vector3(),
    toFighter = new THREE.Vector3();
  /**
   * How much the first two fighters (out, not hidden or underground) cover each other on screen: each is a circle at its body's
   * middle with a radius of 0.42 of its height. Returns { occ: 0 apart to 1 on top of each other, near: the nearer fighter, a and c:
   * the two } or null with fewer than two.
   */
  function measureOverlap() {
    const fighters = fightersOnField().filter((fighter) => !fighter.fainted && !fighter.hidden && !fighter.underground);
    if (fighters.length < 2) return null;
    const tanHalfFov = Math.tan((camera.fov * Math.PI) / 360),
      circles = fighters.slice(0, 2).map((fighter) => {
        const bodyHeight = fighter.bodyH || 30;
        projected.set(fighter.x, Math.max(0, fighter.z || 0) + bodyHeight * 0.5, fighter.y);
        const distance = toFighter.copy(projected).sub(camera.position).length();
        return (
          projected.project(camera),
          {
            f: fighter,
            x: projected.x * camera.aspect,
            y: projected.y,
            r: (bodyHeight * 0.42) / (distance * tanHalfFov),
            d: distance,
          }
        );
      }),
      [first, second] = circles,
      reach = (first.r + second.r) * 0.85,
      apart = Math.hypot(first.x - second.x, first.y - second.y);
    return {
      occ: Math.max(0, Math.min(1, 1 - apart / reach)),
      near: first.d < second.d ? first.f : second.f,
      a: first.f,
      c: second.f,
    };
  }
  /**
   * Reacts to the fighters covering each other (camState.occ). Chase: spread grows while they overlap (by 0.035 a frame, to 2.4) and
   * shrinks back once clear (0.008 a frame). Broadcast: nothing, unless opts.camOld, where it turns away (up to 0.44 rad). Then each
   * Mon's camFade: in chase, the viewer's fighter fades (to 0.45) while it is the nearer one and covers the other; and thruOn follows
   * opts.thru. With opts.spread false the function stops after occ, so camFade and thruOn are never set.
   */
  function updateSpread() {
    const overlap = measureOverlap(),
      occlusion = overlap?.occ || 0;
    if (((camState.occ = occlusion), opts.spread === false)) return;
    if (camState.mode === 'chase')
      ((camState.spread =
        occlusion > 0.2
          ? Math.min(2.4, camState.spread + 0.035)
          : occlusion < 0.03
            ? Math.max(1, camState.spread - 0.008)
            : camState.spread),
        opts.camOld && (camState.yaw *= 0.9));
    else if (opts.camOld) {
      if (occlusion > 0.2) {
        if (Math.abs(camState.yaw) < 0.01) {
          const dx = overlap.c.x - overlap.a.x,
            dy = overlap.c.y - overlap.a.y;
          camState.ysgn = dx * dy > 0 ? -1 : 1;
        }
        camState.yaw = camState.ysgn * Math.min(0.44, Math.abs(camState.yaw) + 0.012);
      } else occlusion < 0.03 && (camState.yaw *= 0.985);
      camState.spread += (1 - camState.spread) * 0.1;
    }
    const viewerSide = Math.max(0, opts.viewer?.() ?? 0);
    for (const [fighter, mon] of mons) {
      const fade =
        opts.camFade !== false &&
        camState.mode === 'chase' &&
        overlap &&
        overlap.near === fighter &&
        fighter.side === viewerSide &&
        occlusion > 0.25
          ? 1 - 0.55 * Math.min(1, (occlusion - 0.25) / 0.45)
          : 1;
      ((mon.camFade = (mon.camFade ?? 1) + (fade - (mon.camFade ?? 1)) * 0.2), (mon.thruOn = opts.thru !== false));
    }
  }
  const screenPoint = new THREE.Vector3(),
    /** Where a board point (lifted like lift3) is on the HUD, in layout pixels; the bridge's HUD places names and texts with it. */
    toScreen = (x, y) => {
      const lift = liftAt(x, y);
      return (
        screenPoint.set(x, lift, y + lift).project(camera),
        {
          x: (screenPoint.x * 0.5 + 0.5) * layout.W,
          y: (-screenPoint.y * 0.5 + 0.5) * layout.H,
        }
      );
    };
  /**
   * A step that is not drawn (when the view runs several steps for one draw): poses the Mons, turns their footfalls into dust (heavy
   * ones also into kicks), moves the 3D trainers and the camera. The footfall code is the same as in updateScene.
   */
  function stepWithoutDraw() {
    for (const fighter of battle.fighters) {
      const mon = fighter && mons.get(fighter);
      mon && mon.update(fighter, battle.frame);
    }
    for (const mon of mons.values())
      if (mon.plants.length) {
        for (const plant of mon.plants)
          (dustPuffs.push({
            ...plant,
            at: battle.frame,
            rot: (dustPuffs.length * 2.39) % 6.28,
          }),
            plant.heavy &&
              vfx.kicks.push({
                s: plant.heavy,
                at: battle.frame,
              }));
        mon.plants.length = 0;
      }
    for (const team of battle.teams || []) (team?.tr && trainers3d.get(team))?.update(battle, team, battle.frame, camera.position);
    (placeCamera(), updateSpread());
  }
  /**
   * Brings the scene up to the battle's state for a drawn step, in this order: weather; the ground line (fighters closer than 12 in x
   * merged) and maxLift; the Mega close-up; each fighter's Mon (with the type of a move that hit it in the last 30 frames, for the
   * hit flash), troopers and card; debug hitboxes; footfalls; Mons, troops and cards of fighters gone; trainers (3D, else a card);
   * the bodies Vfx keeps visible; crates, light shafts and the dim; the effect frame (fx3d, vfx, 3D moves, dust, ice, dodge trails);
   * the floor, floor effects and sheet; the camera; the see-through cut; the arena's update; and turning the cards to the camera.
   */
  function updateScene() {
    const fighters = fightersOnField();
    (updateWeather(),
      (groundLinePoints = fighters
        .filter((fighter) => !fighter.fainted)
        .map((fighter) => ({
          x: fighter.x,
          y: fighter.y,
        }))
        .sort((a, b) => a.x - b.x)));
    for (let i = groundLinePoints.length - 1; i > 0; i--)
      groundLinePoints[i].x - groundLinePoints[i - 1].x < 12 &&
        ((groundLinePoints[i - 1].y = (groundLinePoints[i - 1].y + groundLinePoints[i].y) / 2), groundLinePoints.splice(i, 1));
    maxLift = Math.max(90, ...fighters.map((fighter) => (fighter.z || 0) + (fighter.bodyH || 30) * 2.2 + 30));
    const present = new Set(),
      hitTypes = new Map();
    for (const hit of battle.rkHits || [])
      !hit.miss &&
        hit.t &&
        battle.frame - hit.at < 30 &&
        hitTypes.set(
          hit.t,
          hit.user?.lastMove?.name === hit.name
            ? hit.user.lastMove.type
            : hit.user?.moves?.find?.((move) => move?.name === hit.name)?.type || hit.user?.lastMove?.type,
        );
    // Depth-layer effects sorted just behind a card fighter (their y 0 to 1 above its y) belong to it: they are drawn on its card,
    // under its sprite, and left out of the effect cards and the sheet.
    (watchMegaEvolutions(), cardDrawnVisuals.clear());
    const cardVisuals = new Map();
    for (const visual of battle.visuals) {
      if (visual.layer !== 'depth' || !visual.draw || typeof visual.y != 'function') continue;
      const visualY = visual.y(),
        inFront = battle.fighters.filter(
          (fighter) =>
            fighter &&
            !fighter.hidden &&
            fighter.y - visualY > 0 &&
            fighter.y - visualY <= 1 &&
            (mons.get(fighter)?.isCard || !mons.get(fighter)?.model),
        ),
        owner = inFront.length > 1 ? nearestTo(visual, inFront) : inFront[0];
      owner && (cardDrawnVisuals.add(visual), (cardVisuals.get(owner) || cardVisuals.set(owner, []).get(owner)).push(visual));
    }
    const ink = impactNow()?.ink;
    for (const fighter of battle.fighters) {
      if (!fighter) continue;
      present.add(fighter);
      let mon = mons.get(fighter);
      (mon || mons.set(fighter, (mon = new Mon(scene))),
        (mon.hitType = hitTypes.get(fighter) || null),
        mon.want(
          fighter.spec?.dex,
          !!fighter.rkShiny && !fighter.rkSkin,
          fighter.rkSkin && fighter.sp?.pdex && fighter.sp.dex === fighter.spec?.dex ? fighter.sp.pdex : null,
        ),
        mon.update(fighter, battle.frame),
        updateTroops(fighter));
      // A fighter without a model (none, or not loaded yet) shows as a card at least 170 × 210, 16 or more of it below the feet: room for
      // all of a giant (a Primal Kyogre's fins) and what is round it, for all of Rayquaza's live body and for the storm over Eternamax. A
      // card that grows too small is replaced; its old mesh is freed 3 s later.
      let card = fighterCards.get(fighter);
      if ((mon.isCard || !mon.model) && !fighter.hidden) {
        const live = fighter.pbRq?.live?.a, // (engine patch 84-rayquaza-flight)
          reach = fighter.pbAura?.reach || 0, // (engine patch 92-legends-aura)
          widest = Math.max((fighter.bodyH || 30) * 2.6, live ? live.w * fighter.scale : 0, 2 * reach),
          cardWidth = Math.max(170, Math.ceil(widest / 10) * 10),
          cardHeight = Math.max(210, Math.ceil(((fighter.bodyH || 30) * 4.6 + 40) / 10) * 10);
        if (card && (card.w < cardWidth || card.h < cardHeight)) {
          const oldMesh = card.mesh;
          (scene.remove(oldMesh),
            setTimeout(() => {
              (oldMesh.geometry.dispose(), oldMesh.material.map?.dispose(), oldMesh.material.dispose());
            }, 3e3),
            (card = null));
        }
        (card || fighterCards.set(fighter, (card = makeCard(cardWidth, cardHeight, Math.max(16, Math.ceil((fighter.bodyH || 30) * 0.6))))),
          (card.mesh.visible = true));
        const visuals = !ink && cardVisuals.get(fighter);
        card.draw(fighter.x, fighter.y, (context) => {
          if (visuals)
            for (const visual of visuals) {
              context.save();
              try {
                visual.draw(context, battle.frame, visual.age);
              } catch {}
              context.restore();
            }
          bridge.card(context, fighter, ink);
        });
      } else card && (card.mesh.visible = false);
    }
    if (opts.hitboxes)
      for (const fighter of battle.fighters) {
        if (!fighter) continue;
        let hitbox = hitboxes.get(fighter);
        hitbox || hitboxes.set(fighter, (hitbox = makeHitbox()));
        const altitude = Math.max(0, fighter.z || 0),
          radius = fighter.radius || 12,
          height = fighter.bodyH || 30;
        ((hitbox.g.visible = !fighter.hidden && !fighter.fainted),
          hitbox.g.position.set(fighter.x, 0.5, fighter.y),
          hitbox.ring.scale.set(radius, 1, radius),
          hitbox.top.scale.set(radius * 0.6, 1, radius * 0.6),
          (hitbox.top.position.y = altitude + height),
          hitbox.post.scale.set(1, altitude + height, 1));
      }
    // Footfalls (where a Mon's feet came down) become dust puffs, each turned 2.39 rad from the last; heavy ones also kick the camera.
    for (const mon of mons.values())
      if (mon.plants.length) {
        for (const plant of mon.plants)
          (dustPuffs.push({
            ...plant,
            at: battle.frame,
            rot: (dustPuffs.length * 2.39) % 6.28,
          }),
            plant.heavy &&
              vfx.kicks.push({
                s: plant.heavy,
                at: battle.frame,
              }));
        mon.plants.length = 0;
      }
    for (const [fighter, troops] of troopMons)
      if (!present.has(fighter)) {
        for (const { m: troopMon } of troops) troopMon.dispose(scene);
        troopMons.delete(fighter);
      }
    for (const [fighter, mon] of mons)
      if (!present.has(fighter)) {
        (mon.dispose(scene), mons.delete(fighter));
        const card = fighterCards.get(fighter);
        card && (scene.remove(card.mesh), fighterCards.delete(fighter));
      }
    for (const team of battle.teams || []) {
      if (!team?.tr) continue;
      let trainer = trainers3d.get(team);
      (!trainer && opts.trainers3d !== false && trainers3d.set(team, (trainer = new Trainer3D(scene))),
        trainer?.update(battle, team, battle.frame, camera.position));
      let card = trainerCards.get(team);
      if (trainer?.ok) {
        card && (card.mesh.visible = false);
        continue;
      }
      (card || trainerCards.set(team, (card = makeCard(110, 110, 14))),
        card.draw(team.tr.x, team.tr.y, (context) => bridge.trainer(context, team)));
    }
    // The bodies Vfx thins effects over (its veil): each shown model's middle, with the frames since it was last hit.
    {
      const lastHitAt = new Map();
      for (const hit of battle.rkHits || []) !hit.miss && hit.t && (lastHitAt.get(hit.t) ?? -1e9) < hit.at && lastHitAt.set(hit.t, hit.at);
      const bodies = [];
      for (const [fighter, mon] of mons) {
        if (!mon.model || !mon.root.visible || fighter.fainted || fighter.hidden || opts.veil === false) continue;
        const height = mon.h || 30;
        bodies.push({
          x: mon.root.position.x,
          y: mon.root.position.y + height * 0.5,
          z: mon.root.position.z,
          r: height * 0.55,
          since: battle.frame - (lastHitAt.get(fighter) ?? -1e9),
        });
      }
      vfx.setBodies(bodies);
    }
    if (
      (updateCrates(),
      updateLightShafts(),
      (dimPlane.visible = (battle.dim || 0) > 0.01),
      (dimMaterial.opacity = Math.min(0.9, battle.dim || 0)),
      fx3d.begin(),
      vfx.begin(battle.frame),
      moves3d.update(),
      drawDust(),
      updateFrozen(),
      moves3d.K)
    ) {
      // A dashing (dodging) model leaves pale blue trails from its crown and tail, through the 3D moves' Kit.
      for (const [fighter, mon] of mons)
        if (mon.dashing && mon.model && !mon.isCard)
          for (const anchorName of ['crown', 'tail']) {
            const point = mon.anchor(anchorName);
            point &&
              moves3d.K.trail(
                `dodge${fighter.side}_${fighter.spec?.dex}_${anchorName}`,
                point,
                mon.h * 0.045,
                [226, 238, 255],
                [120, 150, 210],
                8,
              );
          }
    }
    (updateFloor(),
      drawFloorFx(),
      updateSheet(),
      fx3d.update(skipParticle, moves3d.skipLight),
      fx3d.end(),
      placeCamera(),
      updateSpread(),
      vfx.end());
    // The see-through cut (arenas/kit.js CUT): with the chase camera, walls are cut away 30 around the lines from the camera to the
    // middles of the first two shown models (the first twice when there is one).
    {
      const shown = [];
      for (const [fighter, mon] of mons)
        mon.root?.visible && !fighter.fainted && !fighter.hidden && shown.push([mon.root.position, mon.h || 30]);
      (CUT.cam.value.copy(camera.position),
        (CUT.r.value = camState.mode === 'chase' && shown.length && opts.cut !== false ? 30 : 0),
        setCut(CUT.r.value > 0));
      for (const [index, uniform] of [
        [0, CUT.a],
        [1, CUT.b],
      ]) {
        const entry = shown[index] || shown[0];
        entry && uniform.value.set(entry[0].x, entry[0].y + entry[1] * 0.5, entry[0].z);
      }
    }
    arena?.update?.(battle.frame, camera);
    // Trainer cards face the camera and hide within 95 of it. 3D trainers and crates fade out as the camera comes near: from 230 to
    // 130 away in chase, 130 to 60 in broadcast.
    for (const [team, card] of trainerCards)
      trainers3d.get(team)?.ok || (faceCamera(card.mesh), (card.mesh.visible = card.mesh.position.distanceTo(camera.position) > 95));
    const fadeRange = camState.mode === 'chase' ? [130, 230] : [60, 130],
      fadeAt = (position) =>
        Math.max(0, Math.min(1, (position.distanceTo(camera.position) - fadeRange[0]) / (fadeRange[1] - fadeRange[0])));
    for (const trainer of trainers3d.values()) trainer.fade = trainer.root ? fadeAt(trainer.root.position) : 1;
    if (crateMeshes)
      for (const crate of crateMeshes.filter(Boolean)) {
        const fade = fadeAt(crate.position);
        ((crate.material.transparent = fade < 0.99),
          (crate.material.opacity = fade),
          (crate.material.depthWrite = fade >= 0.99),
          fade < 0.02 && (crate.visible = false));
      }
    for (const card of fighterCards.values()) card.mesh.visible && faceCamera(card.mesh);
  }
  // The meshes of battle.props.crates, made once in updateCrates.
  let crateMeshes = null;
  /** An 18 × 18 pixel texture: a grey gravestone with a cross, or a wooden crate (planks, frame and a diagonal brace). */
  function makeCrateTexture(isGrave) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 18;
    const context = canvas.getContext('2d');
    if (isGrave)
      ((context.fillStyle = '#3a3a46'),
        context.fillRect(0, 0, 18, 18),
        (context.fillStyle = '#7c7c8c'),
        context.fillRect(1, 1, 16, 16),
        (context.fillStyle = '#9696a6'),
        context.fillRect(1, 1, 16, 2),
        (context.fillStyle = '#5c5c6c'),
        context.fillRect(5, 6, 8, 1),
        context.fillRect(8, 4, 2, 7));
    else {
      ((context.fillStyle = '#1e140c'),
        context.fillRect(0, 0, 18, 18),
        (context.fillStyle = '#9a6a3a'),
        context.fillRect(1, 1, 16, 16),
        (context.fillStyle = '#b8844c'));
      for (let y = 1; y < 16; y += 5) context.fillRect(1, y, 16, 1);
      context.fillStyle = '#6e4826';
      for (let y = 5; y < 16; y += 5) context.fillRect(1, y, 16, 1);
      ((context.fillStyle = '#5a3a1e'),
        context.fillRect(1, 1, 2, 16),
        context.fillRect(15, 1, 2, 16),
        context.fillRect(1, 1, 16, 2),
        context.fillRect(1, 15, 16, 2),
        (context.strokeStyle = '#5a3a1e'),
        (context.lineWidth = 2),
        context.beginPath(),
        context.moveTo(3, 3),
        context.lineTo(15, 15),
        context.stroke(),
        (context.fillStyle = '#d0a060'),
        context.fillRect(2, 2, 14, 1));
    }
    const texture = new THREE.CanvasTexture(canvas);
    return (
      (texture.magFilter = THREE.NearestFilter),
      (texture.minFilter = THREE.NearestFilter),
      (texture.colorSpace = THREE.SRGBColorSpace),
      texture
    );
  }
  // The light shafts of a cave arena, made once in updateLightShafts: { sh: the shaft, m: its beam, pool, lean }.
  let lightShafts = null;
  /**
   * The light shafts of battle.cave (when it has shafts and a court): each a beam, a 300 tall quad (1.2 × its width at the top, 3.4 ×
   * at the foot, leaning by its lean) with a texture that fades downward and to the sides, and a soft pool of light on the ground,
   * both additive. Each frame the beams turn to the camera and lean, and both pulse slowly with the shaft's phase.
   */
  function updateLightShafts() {
    const cave = battle.cave;
    if (!cave?.shafts?.length || !cave.court) return;
    if (!lightShafts) {
      const shaftCanvas = document.createElement('canvas');
      ((shaftCanvas.width = 32), (shaftCanvas.height = 128));
      const shaftContext = shaftCanvas.getContext('2d'),
        fadeDown = shaftContext.createLinearGradient(0, 0, 0, 128);
      (fadeDown.addColorStop(0, 'rgba(220,210,255,0.95)'),
        fadeDown.addColorStop(0.75, 'rgba(220,210,255,0.35)'),
        fadeDown.addColorStop(1, 'rgba(220,210,255,0)'),
        (shaftContext.fillStyle = fadeDown),
        shaftContext.fillRect(0, 0, 32, 128));
      const fadeSides = shaftContext.createLinearGradient(0, 0, 32, 0);
      (fadeSides.addColorStop(0, 'rgba(0,0,0,1)'),
        fadeSides.addColorStop(0.3, 'rgba(0,0,0,0)'),
        fadeSides.addColorStop(0.7, 'rgba(0,0,0,0)'),
        fadeSides.addColorStop(1, 'rgba(0,0,0,1)'),
        (shaftContext.globalCompositeOperation = 'destination-out'),
        (shaftContext.fillStyle = fadeSides),
        shaftContext.fillRect(0, 0, 32, 128));
      const shaftTexture = new THREE.CanvasTexture(shaftCanvas);
      shaftTexture.colorSpace = THREE.SRGBColorSpace;
      const poolCanvas = document.createElement('canvas');
      poolCanvas.width = poolCanvas.height = 64;
      {
        const poolContext = poolCanvas.getContext('2d'),
          glow = poolContext.createRadialGradient(32, 32, 0, 32, 32, 32);
        (glow.addColorStop(0, 'rgba(255,255,255,1)'),
          glow.addColorStop(1, 'rgba(255,255,255,0)'),
          (poolContext.fillStyle = glow),
          poolContext.fillRect(0, 0, 64, 64));
      }
      const poolTexture = new THREE.CanvasTexture(poolCanvas),
        shaftZ = (cave.court.y0 + cave.court.y1) * 0.55,
        SHAFT_HEIGHT = 300;
      lightShafts = cave.shafts.map((shaft) => {
        const geometry = new THREE.BufferGeometry(),
          topHalfWidth = shaft.w * 0.6,
          footHalfWidth = shaft.w * 1.7,
          lean = shaft.lean * SHAFT_HEIGHT;
        (geometry.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(
            [-topHalfWidth, SHAFT_HEIGHT, 0, topHalfWidth, SHAFT_HEIGHT, 0, -footHalfWidth, 0, 0, footHalfWidth, 0, 0],
            3,
          ),
        ),
          geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)),
          geometry.setIndex([0, 2, 1, 1, 2, 3]));
        const material = new THREE.MeshBasicMaterial({
            map: shaftTexture,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            forceSinglePass: true,
            fog: false,
            opacity: 0.5,
          }),
          beam = new THREE.Mesh(geometry, material),
          pool = new THREE.Mesh(
            new THREE.CircleGeometry(footHalfWidth * 1.2, 24),
            new THREE.MeshBasicMaterial({
              map: poolTexture,
              color: 14471935,
              transparent: true,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              opacity: 0.12,
              fog: false,
            }),
          );
        return (
          beam.position.set(shaft.x - lean * 0.5, 0, shaftZ),
          (beam.renderOrder = 4),
          (pool.rotation.x = -Math.PI / 2),
          pool.position.set(shaft.x - lean * 0.5, 0.7, shaftZ),
          pool.scale.set(1, 0.6, 1),
          scene.add(beam, pool),
          {
            sh: shaft,
            m: beam,
            pool: pool,
            lean: lean,
          }
        );
      });
    }
    const time = battle.frame / 60;
    for (const entry of lightShafts) {
      const strength = 0.085 + 0.03 * Math.sin(time * 0.7 + entry.sh.ph);
      ((entry.m.material.opacity = strength * 5),
        (entry.pool.material.opacity = strength * 2.2),
        entry.m.rotation.set(0, Math.atan2(camera.position.x - entry.m.position.x, camera.position.z - entry.m.position.z), 0),
        entry.m.rotateZ(-entry.sh.lean * 0.9));
    }
  }
  /**
   * The crates of battle.props (gravestones when props.graves): textured boxes made once, each turned a little by its place, hidden
   * once broken (alive false) and shaking sideways while crate.shake lasts.
   */
  function updateCrates() {
    const props = battle.props;
    updateThings(props?.crates || []);
    if (props?.crates) {
      if (!crateMeshes) {
        const isGrave = !!props.graves,
          geometry = isGrave ? new THREE.BoxGeometry(14, 19, 6) : new THREE.BoxGeometry(16, 16, 16),
          material = new THREE.MeshLambertMaterial({
            map: makeCrateTexture(isGrave),
          });
        crateMeshes = props.crates.map((crate) => {
          if (crate.kind) return null;
          const mesh = new THREE.Mesh(geometry, material.clone());
          return (
            mesh.position.set(crate.x, isGrave ? 9.5 : 8, crate.y),
            (mesh.rotation.y = ((crate.x * 7 + crate.y * 3) % 10) * 0.03),
            scene.add(mesh),
            mesh
          );
        });
      }
      props.crates.forEach((crate, index) => {
        const mesh = crateMeshes[index];
        if (mesh && ((mesh.visible = !!crate.alive), crate.alive)) {
          const shake = crate.shake > 0 ? Math.sin(battle.frame * 2.3) * Math.min(2, crate.shake * 0.3) : 0;
          mesh.position.x = crate.x + shake;
        }
      });
    }
  }
  // The trees, rocks and blocks of ice that stand among the crates (engine patch 82): a card each, by thing.
  const thingCards = new Map();
  function updateThings(crates) {
    for (const [thing, { mesh }] of thingCards) mesh.visible = thing.alive && crates.includes(thing);
    for (const [index, thing] of crates.entries()) {
      if (!thing.kind || !thing.alive) continue;
      let card = thingCards.get(thing);
      const isNew = !card,
        beside = thing.isLow ? 24 : 56; // (room for it to bend, and for its flames)
      card || thingCards.set(thing, (card = makeCard(thing.picture.wide + beside, thing.picture.high + 40, 14)));
      if (isNew || (battle.frame + index) % 3 === 0) card.draw(thing.x, thing.y, (context) => thing.draw(context)); // (by turns: there may be 60)
      faceCamera(card.mesh);
    }
  }
  // Frozen fighters: the ice colours (heart, edge) and, by fighter, { at: the frame it froze, seed }.
  const ICE_COLORS = [
      [206, 238, 255],
      [56, 132, 226],
    ],
    ICE_SHELL_COLORS = [
      [176, 220, 252],
      [70, 130, 214],
    ],
    // the Kit's four (main, light, hot, dark), in the colours of the ice
    ICE_SHARD_COLORS = [ICE_COLORS[0], ICE_COLORS[0], ICE_COLORS[0], ICE_COLORS[1]],
    frozenFighters = new Map(),
    scratchDir = new THREE.Vector3();
  /**
   * Ice on frozen fighters, drawn with the 3D moves' Kit (none with the stand-in): 7 spires rising around the feet (grown in 6
   * frames), a half-clear shell over the body (in 9), 6 spikes out of the body growing one after another, and a glint every 10
   * frames. The veil is off meanwhile, so the ice is not thinned over the fighter. When the fighter thaws, the ice bursts into shards.
   */
  function updateFrozen() {
    const kit = moves3d.K;
    if (kit)
      for (const fighter of battle.fighters) {
        if (!fighter) continue;
        const isFrozen = fighter.frozen > 0 && !fighter.fainted && !fighter.hidden;
        let frozen = frozenFighters.get(fighter);
        if (!isFrozen) {
          frozen &&
            (frozenFighters.delete(fighter),
            !fighter.fainted &&
              !fighter.hidden &&
              kit.shards?.(kit.body(fighter), 10, 3.6, ICE_SHARD_COLORS, 24, {
                size: 2.6,
              }));
          continue;
        }
        frozen ||
          frozenFighters.set(
            fighter,
            (frozen = {
              at: battle.frame,
              seed: 3 + (fighter.side || 0) * 5,
            }),
          );
        const age = battle.frame - frozen.at,
          grow = 1 - (1 - Math.min(1, age / 6)) ** 3,
          shellGrow = 1 - (1 - Math.min(1, age / 9)) ** 3,
          radius = fighter.radius || 12,
          height = kit.H(fighter),
          altitude = Math.max(0, fighter.z || 0),
          feet = kit.feet(fighter),
          seed = frozen.seed;
        vfx.veilOff = true;
        for (let i = 0; i < 7; i++) {
          const random = kit.rnd(seed, i),
            angle = i * 0.898 + random * 0.5,
            length = height * (0.42 + 0.5 * random) * grow,
            dir = scratchDir
              .set(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4)
              .normalize()
              .clone();
          kit.spire(
            new THREE.Vector3(feet.x + Math.cos(angle) * radius * 1.05, altitude - 0.5, feet.z + Math.sin(angle) * radius * 1.05),
            dir,
            length * 0.2 + 1.6,
            length,
            ICE_COLORS[0],
            ICE_COLORS[1],
            0.92,
            {
              seed: i * 0.31,
            },
          );
        }
        kit.shell(
          kit.body(fighter),
          [radius * 1.08, height * 0.56, radius * 1.08],
          ICE_SHELL_COLORS[0],
          ICE_SHELL_COLORS[1],
          0.5 * shellGrow,
          {
            add: false,
            erode: 0.5,
            scroll: 0.05,
            hot: 0,
            seed: (seed % 7) * 0.1,
          },
        );
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + seed * 0.7,
            rise = (0.25 + 0.6 * kit.rnd(seed, i + 20)) * height,
            dir = new THREE.Vector3(Math.cos(angle), 0.45 + 0.4 * kit.rnd(seed, i + 30), Math.sin(angle)).normalize(),
            length = radius * (0.55 + 0.45 * kit.rnd(seed, i + 40)) * (1 - (1 - Math.min(1, Math.max(0, (age - i) / 7))) ** 3);
          length > 0.5 &&
            kit.spire(
              new THREE.Vector3(feet.x + Math.cos(angle) * radius * 0.7, altitude + rise, feet.z + Math.sin(angle) * radius * 0.7),
              dir,
              length * 0.28,
              length,
              ICE_COLORS[0],
              ICE_COLORS[1],
              0.95,
              {
                seed: i * 0.21,
              },
            );
        }
        (age % 10 === 0 &&
          kit.part(
            'glint',
            kit.body(fighter).add(new THREE.Vector3(kit.srnd(age, 1) * radius, kit.srnd(age, 2) * height * 0.4, kit.srnd(age, 3) * radius)),
            5,
            [255, 255, 255],
            ICE_COLORS[0],
            0.9,
            {
              add: true,
              rot: age,
            },
          ),
          (vfx.veilOff = false));
      }
  }
  // Dust where feet came down: { x, z, r, heavy, at, rot }; the colours are worked out each frame from the ground plane's.
  const dustPuffs = [],
    dustColor = new THREE.Color(),
    dustLight = [0, 0, 0],
    dustDark = [0, 0, 0];
  /**
   * Draws each dust puff for 26 frames as three smoke sprites spreading out and rising from where the foot came down, fading away.
   * The colours are a light and a dark shade of the ground plane's colour. (The ground plane always exists, so the fallback colour
   * 0xb0a080 is never used.)
   */
  function drawDust() {
    if (!dustPuffs.length) return;
    dustColor.copy(groundPlane?.material?.color || dustColor.set(11575424));
    const rgb = {
      r: 0,
      g: 0,
      b: 0,
    };
    (dustColor.getRGB(rgb, THREE.SRGBColorSpace),
      (dustLight[0] = (rgb.r * 0.55 + 0.42) * 255),
      (dustLight[1] = (rgb.g * 0.55 + 0.4) * 255),
      (dustLight[2] = (rgb.b * 0.55 + 0.36) * 255),
      (dustDark[0] = rgb.r * 170),
      (dustDark[1] = rgb.g * 160),
      (dustDark[2] = rgb.b * 150));
    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const puff = dustPuffs[i],
        progress = (battle.frame - puff.at) / 26;
      if (progress >= 1 || progress < 0) {
        dustPuffs.splice(i, 1);
        continue;
      }
      for (let j = 0; j < 3; j++) {
        const angle = puff.rot + j * 2.1,
          reach = puff.r * (0.25 + 0.5 * progress),
          pos = {
            x: puff.x + Math.cos(angle) * reach,
            y: 1 + puff.r * (0.25 + 0.35 * progress),
            z: puff.z + Math.sin(angle) * reach,
          };
        vfx.sprite(
          CELL.smoke,
          false,
          pos,
          puff.r * (1 + 0.9 * progress),
          puff.r * (0.8 + 0.7 * progress),
          dustLight,
          dustDark,
          0.5 * (1 - progress) * (1 - progress),
          puff.rot + j,
          0.2 + 0.7 * progress,
        );
      }
    }
  }
  /** Clears the HUD canvas and draws the impact frame's speed lines, then the 2D HUD (unless opts.hud is false) placed by toScreen. */
  function drawHud() {
    (setHudTransform(1, 0, 0, 1, 0, 0),
      hudContext.clearRect(0, 0, hudCanvas.width, hudCanvas.height),
      setHudTransform(scale, 0, 0, scale, 0, 0),
      (hudContext.imageSmoothingEnabled = false));
    const impact = impactNow();
    (impact && drawSpeedLines(impact), opts.hud !== false && bridge.hud(hudContext, toScreen));
  }
  // Impact frames (battle.impact: { f: its first frame, x, y }): for 4 frames the picture becomes flat silhouettes of the fighters,
  // light on dark and dark on light by turns, with speed lines around the hit.
  const IMPACT_DARK = new THREE.Color(855058),
    IMPACT_LIGHT = new THREE.Color(16183782),
    impactMaterial = new THREE.MeshBasicMaterial({
      color: 855058,
      fog: false,
    }),
    /** The impact showing this frame, with dark (an odd frame of it: a dark background) and ink (the fighters' red, green, blue), or null. */
    impactNow = () => {
      const impact = battle.impact;
      if (!impact || battle.frame < impact.f || battle.frame - impact.f >= 4 || opts.impact === false) return null;
      const dark = (battle.frame - impact.f) % 2 === 1;
      return { ...impact, dark, ink: dark ? [246, 241, 230] : [13, 12, 18] };
    };
  /**
   * Draws the scene as an impact frame: only the fighters, in one flat colour, over the other colour; then puts it all back. The models get
   * that colour here, the cards were drawn in it (updateScene).
   */
  function renderImpactFrame(impact) {
    const visibility = new Map(scene.children.map((child) => [child, child.visible])),
      { background, fog } = scene,
      showOnly = (shown) => {
        for (const [child, visible] of visibility) child.visible = visible && shown.includes(child);
      };
    scene.fog = null;
    try {
      showOnly([...mons.values()].map((mon) => mon.root));
      scene.background = impact.dark ? IMPACT_DARK : IMPACT_LIGHT;
      impactMaterial.color.copy(impact.dark ? IMPACT_LIGHT : IMPACT_DARK);
      scene.overrideMaterial = impactMaterial;
      renderer.render(scene, camera);
      showOnly([...fighterCards.values()].map((card) => card.mesh));
      scene.background = scene.overrideMaterial = null;
      renderer.autoClear = false;
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = true;
      ((scene.overrideMaterial = null), (scene.background = background), (scene.fog = fog));
      for (const [child, visible] of visibility) child.visible = visible;
    }
  }
  /** 46 thin wedges on the HUD, from 90 to 220 px out from the hit to 2400 px, in the silhouettes' colour; random from the frame. */
  function drawSpeedLines(impact) {
    const centre = toScreen(impact.x, impact.y);
    let state = (impact.f * 2654435761) >>> 0;
    const random = (min, max) => (
      (state = (Math.imul(state ^ (state >>> 15), 2246822507) + 2654435769) >>> 0),
      min + (max - min) * (state / 4294967296)
    );
    (hudContext.save(), (hudContext.globalAlpha = 0.92), (hudContext.fillStyle = impact.dark ? '#f6f1e6' : '#0d0c12'));
    for (let i = 0; i < 46; i++) {
      const angle = random(0, Math.PI * 2),
        halfWidth = random(0.006, 0.022),
        inner = random(90, 220),
        outer = 2400;
      (hudContext.beginPath(),
        hudContext.moveTo(centre.x + Math.cos(angle) * inner, centre.y + Math.sin(angle) * inner),
        hudContext.lineTo(centre.x + Math.cos(angle - halfWidth) * outer, centre.y + Math.sin(angle - halfWidth) * outer),
        hudContext.lineTo(centre.x + Math.cos(angle + halfWidth) * outer, centre.y + Math.sin(angle + halfWidth) * outer),
        hudContext.closePath(),
        hudContext.fill());
    }
    hudContext.restore();
  }
  // The warm-up. modelLoads starts loading every model the battle may show: each team member and its Mega form, the fighters out,
  // shiny fighters' shiny models and Falinks' troopers. Then (unless opts.warm is false) warmUp poses a Mon of each model and look
  // (warmModels) twice in a scene of its own, the second time with its materials made transparent (as when a model fades), and
  // compiles their shaders, so a fighter's first appearance or fade does not stall a frame.
  const modelLoads = (battle.teams || [])
      .flatMap((team) => (team.mons || []).flatMap((mon) => [mon?.spec?.dex, mon?.spec?.mega && battle.speciesTable?.[mon.spec.mega]?.dex]))
      .concat(battle.fighters.map((fighter) => fighter?.spec?.dex))
      .filter((dex, index, list) => dex && list.indexOf(dex) === index)
      .map((dex) => preload(dex))
      .concat(
        (battle.fighters || [])
          .filter((fighter) => fighter?.rkShiny && fighter.spec?.dex)
          .map((fighter) => preload(fighter.spec.dex, true)),
      )
      .concat(
        (battle.teams || [])
          .flatMap((team) => (team.mons || []).map((mon) => TROOP_DEX[mon?.spec?.dex]))
          .filter(Boolean)
          .map((dex) => preload(dex)),
      ),
    warmScene = new THREE.Scene(),
    warmModels = new Map(),
    addWarmModel = (dex, shiny = false, skin = null) => {
      dex && warmModels.set(`${dex}|${shiny}|${skin}`, [dex, shiny, skin]);
    };
  for (const team of battle.teams || [])
    for (const mon of team.mons || []) {
      const shiny = !!mon?.rkShiny && !mon?.rkSkin,
        skin = mon?.rkSkin && mon.sp?.pdex && mon.sp.dex === mon.spec?.dex ? mon.sp.pdex : null,
        megaDex = mon?.spec?.mega && battle.speciesTable?.[mon.spec.mega]?.dex;
      (addWarmModel(mon?.spec?.dex, shiny, skin), addWarmModel(megaDex, shiny), addWarmModel(TROOP_DEX[mon?.spec?.dex], shiny));
    }
  for (const fighter of battle.fighters) fighter && addWarmModel(fighter.spec?.dex, !!fighter.rkShiny && !fighter.rkSkin);
  const warmUp =
    opts.warm === false
      ? Promise.resolve()
      : Promise.all(modelLoads)
          .then(async () => {
            const warmMons = [];
            for (const isTransparentPass of [false, true])
              for (const [dex, shiny, skin] of warmModels.values()) {
                const mon = new Mon(warmScene);
                (mon.want(dex, shiny, skin),
                  (mon.root.visible = true),
                  warmMons.push({
                    m: mon,
                    see: isTransparentPass,
                  }));
              }
            await Promise.all(warmMons.map((entry) => entry.m.loading).filter(Boolean));
            for (const { m: mon, see: isTransparentPass } of warmMons)
              isTransparentPass &&
                mon.root.traverse((node) => {
                  if (node.isMesh)
                    for (const material of Array.isArray(node.material) ? node.material : [node.material])
                      material.transparent || ((material.transparent = true), (material.needsUpdate = true));
                });
            (warmScene.updateMatrixWorld(true), isDisposed || (renderer.compile(warmScene, camera, scene), await shadersReady()));
          })
          .then(warmEffects)
          .catch((error) => console.warn('[3d] warm-up:', error));
  /** Waits until the shaders asked for are compiled, or the view is gone (three.js's compileAsync fails when it goes meanwhile). */
  async function shadersReady() {
    const { programs } = renderer.info;
    while (!isDisposed && !programs.every((program) => program.isReady())) await new Promise((resolve) => setTimeout(resolve, 20));
  }
  /**
   * Sets the scene up (the floor, its arena and the fighters' cards: a frame that is not drawn) and compiles the shaders of all the
   * effects. Each would otherwise stop the battle for up to half a second when its effect is first seen.
   */
  async function warmEffects() {
    if (isDisposed) return;
    const { noDraw } = view;
    ((view.noDraw = true), view(), (view.noDraw = noDraw), renderer.compile(scene, camera), vfx.compileGlow(scene, camera));
    await shadersReady();
    if (isDisposed) return;
    for (const program of renderer.info.programs) (program.getUniforms(), program.getAttributes()); // (asked for at the first use: a wait for the graphics card)
  }
  // Set by dispose(): view() and the late async work (the backdrop, the warm-up's compile) then do nothing.
  let isDisposed = false;
  // Frame pacing: lastFrame and lastTime are the battle frame and clock at the last call; pendingMs the time not yet stepped.
  const FRAME_MS = 1e3 / 60,
    MAX_STEPS = 4,
    now = opts.now || (() => performance.now());
  let lastFrame = null,
    lastTime = 0,
    pendingMs = 0;
  /**
   * How many steps this call runs: 1 the first time or with opts.perCall; as many as the battle frame moved on (at most 4; 1 if it
   * went back); with the battle frame unchanged (paused), one per 60th of a second of real time since the last call (at most 4,
   * maybe 0), so the scene keeps moving.
   */
  const stepsToRun = () => {
    const frame = battle.frame,
      time = now();
    let steps;
    if (lastFrame == null || opts.perCall) steps = 1;
    else if (frame !== lastFrame) ((steps = frame > lastFrame ? Math.min(frame - lastFrame, MAX_STEPS) : 1), (pendingMs = 0));
    else
      for (
        pendingMs = Math.min(pendingMs + (time - lastTime), FRAME_MS * MAX_STEPS), steps = 0;
        pendingMs >= FRAME_MS - 0.5 && steps < MAX_STEPS;
      )
        ((pendingMs -= FRAME_MS), steps++);
    return ((lastFrame = frame), (lastTime = time), steps);
  };
  /**
   * The view, called by the app each frame in place of the 2D view's render. Runs the steps due inside bridge.frame (which keeps
   * the battle's visual random numbers as they were): all but the last without drawing, the last with updateScene. Unless noDraw is
   * set, it then renders the scene (or the impact frame), the glow pass and the HUD, and copies the picture to the still canvas.
   */
  function view() {
    if (isDisposed) return;
    battle.pbIs3DView = opts.cardsOnly ? 'cards' : true; // (moves drawn anew for the 2D view keep their old drawing here: engine patch 43)
    const steps = stepsToRun();
    steps &&
      ((view.steps += steps),
      bridge.frame(() => {
        for (let i = 1; i < steps; i++) stepWithoutDraw();
        if ((updateScene(), view.noDraw)) {
          scene.updateMatrixWorld();
          return;
        }
        const impact = impactNow();
        (impact ? renderImpactFrame(impact) : (renderer.render(scene, camera), vfx.glow(scene, camera, glCanvas.width, glCanvas.height)),
          drawHud(),
          copyToStill());
      }));
  }
  // view.still() returns a canvas with the whole picture (3D and HUD), made on the first call; every drawn frame is copied to it.
  let stillCanvas = null;
  function copyToStill() {
    if (!stillCanvas) return;
    const context = stillCanvas.getContext('2d');
    (context.drawImage(glCanvas, 0, 0, stillCanvas.width, stillCanvas.height),
      context.drawImage(hudCanvas, 0, 0, stillCanvas.width, stillCanvas.height));
  }
  ((view.still = () =>
    (stillCanvas ||= Object.assign(document.createElement('canvas'), {
      width: hudCanvas.width,
      height: hudCanvas.height,
    }))),
    (view.is3d = true),
    (view.steps = 0));
  // The view's methods. warmed(): resolves once every model is loaded and warmed up. ready(): once they are loaded and warmed, or
  // warmCap ms (5000) after loading if the warm-up takes longer. camera(mode): switches between 'chase' and 'broadcast' (any other
  // mode is chase) and returns the mode; with no mode, only returns it. dispose(): frees the renderer, effects, meshes and textures,
  // removes the WebGL canvas and takes the over3d class and the transform overrides off the 2D canvas; later calls to view() do
  // nothing. debug(): a snapshot of the camera, the ground line and the fighters.
  const warmCap = opts.warmCap ?? 5e3;
  ((view.warmed = () => Promise.all(modelLoads).then(() => warmUp)),
    (view.ready = () => Promise.all(modelLoads).then(() => Promise.race([warmUp, new Promise((resolve) => setTimeout(resolve, warmCap))]))),
    (view.camera = (mode) => (mode && (camState.mode = mode === 'broadcast' ? 'broadcast' : 'chase'), camState.mode)),
    (view.dispose = () => {
      isDisposed ||
        ((isDisposed = true),
        (battle.pbIs3DView = false),
        vfx.dispose(),
        renderer.dispose(),
        renderer.forceContextLoss(),
        glCanvas.remove(),
        (stillCanvas = null),
        hudCanvas.classList.remove('over3d'),
        hudContext.setTransform === scaledTransform && (delete hudContext.setTransform, delete hudContext.resetTransform), // (not those of a later view)
        scene.traverse((object) => {
          object.geometry?.dispose?.();
          const materials = object.material;
          for (const material of Array.isArray(materials) ? materials : materials ? [materials] : [])
            (material.map?.dispose?.(), material.dispose?.());
        }));
    }),
    (view.debug = () => ({
      occ: +camState.occ.toFixed(2),
      spread: +camState.spread.toFixed(2),
      yaw: +camState.yaw.toFixed(2),
      theme: battle.theme,
      arena3d: !!arena,
      pos: camState.pos.toArray().map(Math.round),
      look: camState.look.toArray().map(Math.round),
      fov: Math.round(camState.fov),
      cam2d: {
        x: Math.round(battle.cam.x),
        y: Math.round(battle.cam.y),
        z: +(battle.cam.z || 0).toFixed(2),
      },
      W: floorWidth,
      H: floorDepth,
      anchors: groundLinePoints,
      fighters: battle.fighters.map((fighter) => ({
        dex: fighter.spec?.dex,
        x: Math.round(fighter.x),
        y: Math.round(fighter.y),
        z: Math.round(fighter.z || 0),
        bodyH: Math.round(fighter.bodyH),
        r: Math.round(fighter.radius),
        anim: fighter.anim,
        hidden: !!fighter.hidden,
        alpha: fighter.alpha,
        flashT: fighter.flashT,
        flashSoft: fighter.flashSoft,
        glowT: fighter.glowT,
        camFade: mons.get(fighter)?.camFade,
        emis: mons
          .get(fighter)
          ?.mats?.[0]?.m?.emissive?.toArray?.()
          .map((value) => +value.toFixed(3)),
        tint: +(mons.get(fighter)?.tint ?? 0).toFixed(3),
        phase: mons.get(fighter)?.rig?.act?.phase,
        act: mons.get(fighter)?.rig?.act?.kind,
        kind: mons.get(fighter)?.lastKind,
        opacity: mons.get(fighter)?.mats?.[0]?.m?.opacity,
        thru: !!mons.get(fighter)?.thru?.[0]?.visible,
      })),
    })));
  // More methods. steerDir(screenX, screenY): a stick or key direction on screen (y down) turned into a board direction, as the
  // camera looks. courtAt(x, y): the floor point under a layout pixel (clamped to the floor), or null when it is above the horizon.
  // opts.trainerHead(team): where the bridge's HUD puts a 3D trainer's name plate, 6 above its head in layout pixels, or null (no 3D
  // trainer, or behind the camera). screenOf(fighter): the middle of a fighter's body on screen, 0 to 1 across and down, and behind.
  // mons, fxsys ({ fx3d, vfx, moves }), scene and floorFx (the floor effects canvas) give access to the parts. info(): draw calls,
  // triangles, the camera mode and counts of effects, 3D moves, effect cards, flat effects, models and shown fighter cards.
  const raycaster = new THREE.Raycaster(),
    pointer = new THREE.Vector2(),
    FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    hitPoint = new THREE.Vector3(),
    viewDir = new THREE.Vector3();
  return (
    (view.steerDir = (screenX, screenY) => {
      camera.getWorldDirection(viewDir);
      const length = Math.hypot(viewDir.x, viewDir.z);
      if (length < 1e-6)
        return {
          x: screenX,
          y: screenY,
        };
      const forwardX = viewDir.x / length,
        forwardZ = viewDir.z / length;
      return {
        x: screenX * -forwardZ - screenY * forwardX,
        y: screenX * forwardX - screenY * forwardZ,
      };
    }),
    (view.courtAt = (x, y) => (
      pointer.set((x / layout.W) * 2 - 1, -((y / layout.H) * 2 - 1)),
      raycaster.setFromCamera(pointer, camera),
      raycaster.ray.intersectPlane(FLOOR_PLANE, hitPoint)
        ? {
            x: Math.max(0, Math.min(floorWidth, hitPoint.x)),
            y: Math.max(0, Math.min(floorDepth, hitPoint.z)),
          }
        : null
    )),
    (opts.trainerHead = (team) => {
      const trainer = trainers3d.get(team);
      return !trainer?.ok || !team?.tr
        ? null
        : (screenPoint.set(team.tr.x, (trainer.height || 32) + 6, team.tr.y).project(camera),
          screenPoint.z > 1
            ? null
            : {
                x: (screenPoint.x * 0.5 + 0.5) * layout.W,
                y: (-screenPoint.y * 0.5 + 0.5) * layout.H,
              });
    }),
    (view.screenOf = (fighter) => {
      const mon = mons.get(fighter),
        height = mon?.h || (fighter.bodyH || 30) * 1.25;
      return (
        screenPoint.set(fighter.x, Math.max(0, fighter.z || 0) + height * 0.5, fighter.y).project(camera),
        {
          x: screenPoint.x * 0.5 + 0.5,
          y: -screenPoint.y * 0.5 + 0.5,
          behind: screenPoint.z > 1,
        }
      );
    }),
    (view.mons = mons),
    (view.fxsys = {
      fx3d: fx3d,
      vfx: vfx,
      moves: moves3d,
    }),
    (view.scene = scene),
    (view.floorFx = floorFxCanvas),
    (view.info = () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      mode: camState.mode,
      fx: fx3d.count() + vfx.count(),
      moves: moves3d.count(),
      fxCards: visualCards.n,
      wide: visualCards.wide.length,
      models: [...mons.values()].filter((mon) => mon.model).length,
      cards: [...fighterCards.values()].filter((card) => card.mesh.visible).length,
    })),
    view
  );
}
export { make3DView, supported };
