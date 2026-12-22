// Asterra's overworld in 2.5D (Sondre 2026-12-11: "Yes, do it here", a fresh look test of Brackwater and Route 1 on today's art; the
// 2026-11-29 3D look test on claude/adv-3d-slice rebuilt everything in code geometry and came before the 2D asset kit).
// It only DRAWS. Walking, collision, warps, encounters stay in ow.js on the same 16 px tiles: a step, a save or a battle is the same.
//
// The picture is the 2D art itself, laid out in depth:
//   - the ground: the painter's ground canvas (web/adventure/paint.js) with its flat things, laid flat
//   - everything that stands up (houses, the kit's sprites, trees, signs, fences...: the painter's art.items) is drawn ONCE into its
//     own canvas, trimmed, and stood up on a card at its foot, leaning back to face the camera, so it looks exactly as in 2D
//   - people, the player, the follower, pickups (ow.js dynItems) are cards too, redrawn each frame by the 2D draw functions
// World: X = map x, Z = map y, Y = up, one unit = one map pixel. Camera: the 3D battles' fixed side camera (fov 30, tilt 0.47 rad),
// aimed where the 2D camera is centred and as wide as the 2D view. Unlit materials: the colours are the 2D art's own.
import * as T3 from '/vendor/three/three.bundle.js';

const FOV = 20,
  PITCH = 0.47,
  PAD = 6; // (fov 20, not the battles' 30: at 30 a person near the bottom stood twice the size of one mid-screen)

/** Whether this browser can make a WebGL context (WebGL 2, else 1) for the 2.5D view. */
export function supported() {
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * The 2.5D drawer on a canvas: setMap(map, art) builds a map's scene from the painter's art, render(...) draws a frame,
 * project(x, y, up) finds a map point on the canvas, dispose() frees the scene. lostCb is called when the WebGL context is lost.
 */
export function createOW25(canvas, lostCb) {
  const renderer = new T3.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
    // ?advdebug=1 keeps the drawn frame readable after it is shown (for screenshots)
    preserveDrawingBuffer: /[?&]advdebug=1/.test(location.search),
  });
  renderer.outputColorSpace = T3.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    onLost?.();
  }); // (the game goes back to 2D: ow.js)
  const onLost = lostCb;
  const camera = new T3.PerspectiveCamera(FOV, 16 / 9, 8, 6000);
  let scene = null,
    mapId = null,
    statics = null,
    dynamicCards = null,
    W = 0,
    H = 0;
  // a canvas as a texture: sharp pixels (no smoothing, no mipmaps); cardMaterial cuts out its see-through pixels
  const canvasTexture = (source) => {
    const texture = new T3.CanvasTexture(source);
    texture.colorSpace = T3.SRGBColorSpace;
    texture.magFilter = T3.NearestFilter;
    texture.minFilter = T3.NearestFilter;
    texture.generateMipmaps = false;
    return texture;
  };
  const cardMaterial = (texture) =>
    new T3.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5, depthWrite: true, side: T3.DoubleSide });
  const lean = (mesh) => {
    mesh.rotation.x = -PITCH;
    return mesh;
  }; // (a card leans back to face the camera: its picture reads as in 2D)

  // a card for a picture whose foot is at (fx, fy) in the map; ox, oy: the foot's place inside the picture
  function card(picture, fx, fy, ox, oy) {
    const geometry = new T3.PlaneGeometry(picture.width, picture.height);
    geometry.translate(picture.width / 2 - ox, oy - picture.height / 2, 0); // (the foot at the origin)
    const mesh = lean(new T3.Mesh(geometry, cardMaterial(canvasTexture(picture))));
    mesh.position.set(fx, 0, fy);
    return mesh;
  }
  // draw one painter item into a scratch canvas, trimmed to what it drew -> { cv, ox, oy } (the foot inside it) or null
  const scratch = document.createElement('canvas'),
    scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
  function snap(item, frame, view) {
    // the box drawn into: 40 px over the item's height, 40 px each side of its width (at least 32), 24 px under its foot (an item
    // may draw past its size); an item with no x is as wide as the map
    const h = Math.ceil((item.oh || item.h || 80) + 40),
      w = Math.ceil(Math.max(item.w || 0, 32) + 80),
      x0 = Math.floor((item.x ?? 0) - w / 2),
      y0 = Math.floor(item.y - h),
      boxWidth = item.x == null ? W : w,
      boxX = item.x == null ? 0 : x0,
      boxHeight = h + 24;
    if (scratch.width < boxWidth || scratch.height < boxHeight) {
      scratch.width = Math.max(scratch.width, boxWidth);
      scratch.height = Math.max(scratch.height, boxHeight);
    }
    scratchCtx.setTransform(1, 0, 0, 1, 0, 0);
    scratchCtx.clearRect(0, 0, scratch.width, scratch.height);
    scratchCtx.imageSmoothingEnabled = false;
    scratchCtx.translate(-boxX, -y0);
    try {
      item.draw(scratchCtx, frame, view);
    } catch {
      return null;
    }
    const pixels = scratchCtx.getImageData(0, 0, boxWidth, boxHeight).data;
    // the box round every pixel it drew (alpha over 8)
    let left = boxWidth,
      right = -1,
      top = boxHeight,
      bottom = -1;
    for (let y = 0; y < boxHeight; y++)
      for (let x = 0; x < boxWidth; x++)
        if (pixels[(y * boxWidth + x) * 4 + 3] > 8) {
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
    if (right < 0) return null;
    const picture = document.createElement('canvas');
    picture.width = right - left + 1;
    picture.height = bottom - top + 1;
    picture.getContext('2d').drawImage(scratch, left, top, picture.width, picture.height, 0, 0, picture.width, picture.height);
    const fx = item.x ?? boxX + (left + right) / 2;
    return { cv: picture, fx, ox: fx - (boxX + left), oy: item.y - (y0 + top) };
  }

  let buildMs = 0;
  function setMap(map, art) {
    const startTime = performance.now();
    dispose();
    mapId = map.id;
    W = map.w * 16;
    H = map.h * 16;
    scene = new T3.Scene();
    const isIndoor = !!map.indoor,
      sky = new T3.Color(isIndoor ? 0x0c0a09 : map.biome === 'beach' ? 0xa8d8f4 : 0x9ccff0);
    scene.background = sky;
    skyBase = sky.clone();
    edgeMesh = null;
    if (!isIndoor) scene.fog = new T3.Fog(sky.clone(), 700, 1900);
    const view = { x0: 0, y0: 0, x1: W, y1: H };
    // the ground, with the flat things on it
    const groundCanvas = document.createElement('canvas');
    groundCanvas.width = W;
    groundCanvas.height = H;
    const groundCtx = groundCanvas.getContext('2d');
    groundCtx.imageSmoothingEnabled = false;
    groundCtx.drawImage(art.ground, 0, 0);
    try {
      art.under?.(groundCtx, 0, view);
    } catch {}
    for (const item of art.items)
      if (item.y < 0) {
        try {
          item.draw(groundCtx, 0, view);
        } catch {}
      }
    // a room's back wall (its top rows of wall tiles, 'W': the cream wall with its clock and pictures) stands up at the floor's back edge
    let wallRows = 0;
    if (isIndoor)
      for (let y = 0; y < Math.min(4, map.h); y++) {
        let wallTiles = 0;
        for (let x = 0; x < map.w; x++) if (map.at(x, y) === 'W') wallTiles++;
        if (wallTiles * 2 > map.w) wallRows = y + 1;
        else break;
      }
    const ground = new T3.Mesh(
      new T3.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, 0, H / 2),
      new T3.MeshBasicMaterial({ map: canvasTexture(groundCanvas) }),
    );
    scene.add(ground);
    if (wallRows) {
      const wallHeight = wallRows * 16,
        wallCanvas = document.createElement('canvas');
      wallCanvas.width = W;
      wallCanvas.height = wallHeight;
      wallCanvas.getContext('2d').drawImage(groundCanvas, 0, 0, W, wallHeight, 0, 0, W, wallHeight);
      const wallGeometry = new T3.PlaneGeometry(W, wallHeight);
      wallGeometry.translate(W / 2, wallHeight / 2, 0);
      const wall = new T3.Mesh(wallGeometry, new T3.MeshBasicMaterial({ map: canvasTexture(wallCanvas) }));
      wall.position.set(0, 0, wallHeight);
      scene.add(wall);
      const sideColor = new T3.Color(0x4c3826); // (the room's sides and top edge: the 2D room's outer wall colour)
      for (const x of [0, W]) {
        const sideGeometry = new T3.PlaneGeometry(H - wallHeight, wallHeight).rotateY(Math.PI / 2);
        sideGeometry.translate(x, wallHeight / 2, wallHeight + (H - wallHeight) / 2);
        scene.add(new T3.Mesh(sideGeometry, new T3.MeshBasicMaterial({ color: sideColor, side: T3.DoubleSide })));
      }
    }
    if (!isIndoor) {
      // past the map's edge, so the far view never shows the void: each side its own colour, the one most of that edge has (one
      // corner's grass for all of it put a green field past Brackwater's sea, "lake is green", Discord 2026-12-15)
      const edgeColor = (x0, y0, alongX, length) => {
        const data = groundCtx.getImageData(x0, y0, alongX ? length : 1, alongX ? 1 : length).data,
          tally = new Map();
        let best = null;
        // (every third pixel, binned by the top four bits of each channel; the winning bin's average)
        for (let i = 0; i < data.length; i += 4 * 3) {
          const bin = `${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`,
            entry = tally.get(bin) || { n: 0, r: 0, g: 0, b: 0 };
          entry.n++;
          entry.r += data[i];
          entry.g += data[i + 1];
          entry.b += data[i + 2];
          tally.set(bin, entry);
          if (!best || entry.n > best.n) best = entry;
        }
        return new T3.Color(`rgb(${Math.round(best.r / best.n)},${Math.round(best.g / best.n)},${Math.round(best.b / best.n)})`);
      };
      const FAR = 4000,
        plane = (width, depth, centerX, centerZ, y, color) => {
          const mesh = new T3.Mesh(
            new T3.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(centerX, y, centerZ),
            new T3.MeshBasicMaterial({ color }),
          );
          mesh.userData.base = color.clone();
          return mesh;
        };
      const north = edgeColor(0, 1, true, W),
        south = edgeColor(0, H - 2, true, W),
        west = edgeColor(1, 0, false, H),
        east = edgeColor(W - 2, 0, false, H);
      edgeMesh = new T3.Group();
      edgeMesh.add(
        plane(9000, 9000, W / 2, H / 2, -0.6, north.clone().lerp(south, 0.5)), // (the corners: under the four sides)
        plane(W + 2 * FAR, FAR, W / 2, -FAR / 2, -0.5, north),
        plane(W + 2 * FAR, FAR, W / 2, H + FAR / 2, -0.5, south),
        plane(FAR, H, -FAR / 2, H / 2, -0.5, west),
        plane(FAR, H, W + FAR / 2, H / 2, -0.5, east),
      );
      scene.add(edgeMesh);
    }
    // every standing thing, once: its picture packed into a shared atlas (a few 2048 sheets a map, not a texture each: a route's
    // thousand trees as a thousand textures lost the WebGL context), its card one quad of the atlas's single merged mesh
    statics = new T3.Group();
    scene.add(statics);
    const snaps = [];
    for (const item of art.items) {
      if (item.y < 0) continue;
      const snapped = snap(item, 0, view);
      if (snapped) snaps.push({ ...snapped, y: item.y });
    }
    buildAtlases(snaps);
    dynamicCards = { group: new T3.Group(), pool: [] };
    scene.add(dynamicCards.group);
    buildMs = Math.round(performance.now() - startTime);
  }
  // pack the pictures (shelf by shelf, tallest first) into sheets of AT px; each sheet: one texture, one merged geometry of leaning quads
  const AT = 2048;
  function buildAtlases(snaps) {
    snaps.sort((a, b) => b.cv.height - a.cv.height);
    const sheets = [];
    let current = null;
    const newSheet = () => {
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = AT;
      sheetCanvas.height = AT;
      current = { cv: sheetCanvas, c: sheetCanvas.getContext('2d'), x: 1, y: 1, rowH: 0, quads: [] };
      sheets.push(current);
    };
    newSheet();
    for (const snapped of snaps) {
      const w = snapped.cv.width,
        h = snapped.cv.height;
      if (w > AT - 2 || h > AT - 2) continue;
      if (current.x + w + 1 > AT) {
        current.x = 1;
        current.y += current.rowH + 1;
        current.rowH = 0;
      }
      if (current.y + h + 1 > AT) newSheet();
      current.c.drawImage(snapped.cv, current.x, current.y);
      current.quads.push({ S: snapped, u: current.x, v: current.y });
      current.x += w + 1;
      current.rowH = Math.max(current.rowH, h);
    }
    const cosPitch = Math.cos(-PITCH),
      sinPitch = Math.sin(-PITCH);
    for (const sheet of sheets) {
      if (!sheet.quads.length) continue;
      const quadCount = sheet.quads.length,
        positions = new Float32Array(quadCount * 12),
        uvs = new Float32Array(quadCount * 8),
        indices = new Uint32Array(quadCount * 6);
      sheet.quads.forEach(({ S: snapped, u: atlasX, v: atlasY }, i) => {
        const w = snapped.cv.width,
          h = snapped.cv.height,
          x0 = -snapped.ox,
          x1 = w - snapped.ox,
          yBottom = snapped.oy - h,
          yTop = snapped.oy,
          fx = Math.round(snapped.fx),
          fz = snapped.y;
        const corners = [
          [x0, yTop],
          [x1, yTop],
          [x0, yBottom],
          [x1, yBottom],
        ]; // (top-left, top-right, bottom-left, bottom-right; y up from the foot)
        corners.forEach(([x, y], k) => {
          positions.set([fx + x, y * cosPitch, fz + y * sinPitch], i * 12 + k * 3);
        });
        const uLeft = atlasX / AT,
          uRight = (atlasX + w) / AT,
          vTop = 1 - atlasY / AT,
          vBottom = 1 - (atlasY + h) / AT;
        uvs.set([uLeft, vTop, uRight, vTop, uLeft, vBottom, uRight, vBottom], i * 8);
        const firstVertex = i * 4;
        indices.set([firstVertex, firstVertex + 2, firstVertex + 1, firstVertex + 2, firstVertex + 3, firstVertex + 1], i * 6);
      });
      const geometry = new T3.BufferGeometry();
      geometry.setAttribute('position', new T3.BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new T3.BufferAttribute(uvs, 2));
      geometry.setIndex(new T3.BufferAttribute(indices, 1));
      const texture = canvasTexture(sheet.cv);
      texture.flipY = true;
      statics.add(new T3.Mesh(geometry, cardMaterial(texture)));
    }
  }
  // the things that change: a pool of canvases (one per item, reused frame to frame)
  function drawDyn(items, frame, view) {
    let used = 0;
    for (const item of items) {
      if (item.y < 0 || item.x == null) continue;
      const w = Math.ceil((item.w || 40) + PAD * 2),
        h = Math.ceil((item.h || 40) + PAD * 2),
        foot = PAD + 4;
      let slot = dynamicCards.pool[used];
      if (!slot || slot.cv.width !== w || slot.cv.height !== h) {
        if (slot) {
          dynamicCards.group.remove(slot.m);
          slot.m.geometry.dispose();
          slot.m.material.map.dispose();
          slot.m.material.dispose();
        }
        const slotCanvas = document.createElement('canvas');
        slotCanvas.width = w;
        slotCanvas.height = h;
        slot = dynamicCards.pool[used] = { cv: slotCanvas, c: slotCanvas.getContext('2d'), m: card(slotCanvas, 0, 0, w / 2, h - foot) };
        slot.m.material.color.setHex(tintNow);
        dynamicCards.group.add(slot.m);
        const shadow = new T3.Mesh(
          new T3.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
          new T3.MeshBasicMaterial({ color: 0x183c20, transparent: true, opacity: 0.26, depthWrite: false }),
        );
        shadow.scale.set(7, 1, 2.6);
        shadow.position.y = 0.3;
        slot.shadow = shadow;
        dynamicCards.group.add(shadow);
      }
      // (slotCanvas is not used below)
      const { c: ctx, cv: slotCanvas } = slot;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(w / 2 - item.x), Math.round(h - foot - item.y));
      try {
        item.draw(ctx, frame, view);
      } catch {}
      slot.m.material.map.needsUpdate = true;
      slot.m.position.set(Math.round(item.x), 0, item.y + 0.6);
      slot.m.visible = true;
      // (up in the air, free flight and Fly (ow.js dynItems top): over the trees and roofs, not hidden by what stands south of it)
      const top = !!item.top;
      if (slot.top !== top) {
        slot.top = top;
        slot.m.renderOrder = top ? 10 : 0;
        slot.m.material.depthTest = !top;
        slot.m.material.needsUpdate = true;
      }
      slot.shadow.visible = !!(item.me || item.person);
      slot.shadow.position.set(item.x + 1, 0.3, item.y);
      used++;
    }
    for (let i = used; i < dynamicCards.pool.length; i++) {
      dynamicCards.pool[i].m.visible = false;
      dynamicCards.pool[i].shadow.visible = false;
    }
  }
  // C: the 2D camera ({ cx, cy, vw, vh } in map pixels); items: ow.js dynItems for this frame
  // the night (ow.js night25): a sheet that darkens the ground, the lights laid on over it, the night colour on every card
  // tintNow: the colour every card is multiplied by now (0xffffff by day); skyBase: the sky colour before the night tint
  let nightGroup = null,
    tintNow = 0xffffff,
    edgeMesh = null,
    skyBase = null;
  function setNight(night) {
    if (!night) {
      if (nightGroup) nightGroup.visible = false;
      if (tintNow !== 0xffffff) tintAll(0xffffff);
      return;
    }
    if (!nightGroup) {
      const nightSheet = (source, y, blend) => {
        const mesh = new T3.Mesh(
          new T3.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, y, H / 2),
          new T3.MeshBasicMaterial({ map: canvasTexture(source), transparent: true, depthWrite: false, fog: false, ...blend }),
        );
        mesh.renderOrder = 1;
        return mesh;
      };
      nightGroup = new T3.Group();
      nightGroup.add(
        nightSheet(night.mul, 0.15, { blending: T3.CustomBlending, blendSrc: T3.DstColorFactor, blendDst: T3.ZeroFactor }),
        nightSheet(night.add, 0.2, { blending: T3.AdditiveBlending }),
      );
      scene.add(nightGroup);
    }
    nightGroup.visible = true;
    if (night.dirty) for (const sheet of nightGroup.children) sheet.material.map.needsUpdate = true;
    const tint = (night.tint[0] << 16) | (night.tint[1] << 8) | night.tint[2];
    if (tint !== tintNow) tintAll(tint);
  }
  function tintAll(tint) {
    tintNow = tint;
    const color = new T3.Color(tint);
    if (skyBase && scene) {
      scene.background.copy(skyBase).multiply(color);
      scene.fog?.color.copy(skyBase).multiply(color);
    } // (the sky and the land past the map's edge darken with the night too)
    edgeMesh?.traverse((object) => {
      if (object.isMesh) object.material.color.copy(object.userData.base).multiply(color);
    });
    for (const group of [statics, dynamicCards?.group])
      group?.traverse((object) => {
        if (object.isMesh && object.material.map && object.material.alphaTest) object.material.color.copy(color);
      });
  }
  function render({ C, items, frame, cw: canvasWidth, ch: canvasHeight, V: view, night }) {
    if (renderer.domElement.width !== canvasWidth || renderer.domElement.height !== canvasHeight) {
      renderer.setSize(canvasWidth, canvasHeight, false);
      camera.aspect = canvasWidth / canvasHeight;
      camera.updateProjectionMatrix();
    }
    drawDyn(items, frame, view);
    setNight(night || null);
    // the camera: aimed at the middle of the 2D view (6 px lower), far enough back that the view's width fills the canvas
    const tx = C.cx + C.vw / 2,
      tz = C.cy + C.vh / 2 + 6,
      halfSpan = Math.tan(((FOV / 2) * Math.PI) / 180) * camera.aspect,
      distance = C.vw / (2 * halfSpan);
    camera.position.set(tx, Math.sin(PITCH) * distance, tz + Math.cos(PITCH) * distance);
    camera.lookAt(tx, 0, tz);
    renderer.render(scene, camera);
  }
  // where a map point (x, y, up) lands on the canvas (for the speech bubbles drawn over it in 2D)
  function project(x, y, up = 0) {
    const point = new T3.Vector3(x, up, y).project(camera);
    return { ok: point.z < 1, x: ((point.x + 1) / 2) * renderer.domElement.width, y: ((1 - point.y) / 2) * renderer.domElement.height };
  }
  function dispose() {
    if (!scene) return;
    scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    });
    scene = null;
    statics = null;
    dynamicCards = null;
    nightGroup = null;
    tintNow = 0xffffff;
  }
  return {
    setMap,
    render,
    project,
    dispose,
    get mapId() {
      return mapId;
    },
    get buildMs() {
      return buildMs;
    },
    lost: () => renderer.getContext().isContextLost(),
  };
}
