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

export function supported() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function createOW25(canvas, lostCb) {
  const renderer = new T3.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: /[?&]advdebug=1/.test(location.search),
  });
  renderer.outputColorSpace = T3.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    onLost?.();
  }); // (the game goes back to 2D: ow.js)
  const onLost = lostCb;
  const camera = new T3.PerspectiveCamera(FOV, 16 / 9, 8, 6000);
  let scene = null,
    mapId = null,
    statics = null,
    dyn = null,
    W = 0,
    H = 0;
  const tex = (cv) => {
    const t = new T3.CanvasTexture(cv);
    t.colorSpace = T3.SRGBColorSpace;
    t.magFilter = T3.NearestFilter;
    t.minFilter = T3.NearestFilter;
    t.generateMipmaps = false;
    return t;
  };
  const cardMat = (t) => new T3.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5, depthWrite: true, side: T3.DoubleSide });
  const lean = (m) => {
    m.rotation.x = -PITCH;
    return m;
  }; // (a card leans back to face the camera: its picture reads as in 2D)

  // a card for a picture whose foot is at (fx, fy) in the map; ox, oy: the foot's place inside the picture
  function card(cv, fx, fy, ox, oy) {
    const g = new T3.PlaneGeometry(cv.width, cv.height);
    g.translate(cv.width / 2 - ox, oy - cv.height / 2, 0); // (the foot at the origin)
    const m = lean(new T3.Mesh(g, cardMat(tex(cv))));
    m.position.set(fx, 0, fy);
    return m;
  }
  // draw one painter item into a scratch canvas, trimmed to what it drew -> { cv, ox, oy } (the foot inside it) or null
  const scratch = document.createElement('canvas'),
    sx = scratch.getContext('2d', { willReadFrequently: true });
  function snap(it, frame, V) {
    const h = Math.ceil((it.oh || it.h || 80) + 40),
      w = Math.ceil(Math.max(it.w || 0, 32) + 80),
      x0 = Math.floor((it.x ?? 0) - w / 2),
      y0 = Math.floor(it.y - h),
      bw = it.x == null ? W : w,
      bx = it.x == null ? 0 : x0,
      bh = h + 24;
    if (scratch.width < bw || scratch.height < bh) {
      scratch.width = Math.max(scratch.width, bw);
      scratch.height = Math.max(scratch.height, bh);
    }
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.clearRect(0, 0, scratch.width, scratch.height);
    sx.imageSmoothingEnabled = false;
    sx.translate(-bx, -y0);
    try {
      it.draw(sx, frame, V);
    } catch {
      return null;
    }
    const d = sx.getImageData(0, 0, bw, bh).data;
    let l = bw,
      r = -1,
      t = bh,
      b = -1;
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++)
        if (d[(y * bw + x) * 4 + 3] > 8) {
          if (x < l) l = x;
          if (x > r) r = x;
          if (y < t) t = y;
          if (y > b) b = y;
        }
    if (r < 0) return null;
    const cv = document.createElement('canvas');
    cv.width = r - l + 1;
    cv.height = b - t + 1;
    cv.getContext('2d').drawImage(scratch, l, t, cv.width, cv.height, 0, 0, cv.width, cv.height);
    const fx = it.x ?? bx + (l + r) / 2;
    return { cv, fx, ox: fx - (bx + l), oy: it.y - (y0 + t) };
  }

  let buildMs = 0;
  function setMap(map, art) {
    const t0 = performance.now();
    dispose();
    mapId = map.id;
    W = map.w * 16;
    H = map.h * 16;
    scene = new T3.Scene();
    const indoor = !!map.indoor,
      sky = new T3.Color(indoor ? 0x0c0a09 : map.biome === 'beach' ? 0xa8d8f4 : 0x9ccff0);
    scene.background = sky;
    skyBase = sky.clone();
    edgeM = null;
    if (!indoor) scene.fog = new T3.Fog(sky.clone(), 700, 1900);
    const V = { x0: 0, y0: 0, x1: W, y1: H };
    // the ground, with the flat things on it
    const gc = document.createElement('canvas');
    gc.width = W;
    gc.height = H;
    const g = gc.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(art.ground, 0, 0);
    try {
      art.under?.(g, 0, V);
    } catch {}
    for (const it of art.items)
      if (it.y < 0) {
        try {
          it.draw(g, 0, V);
        } catch {}
      }
    // a room's back wall (its top rows of wall tiles, 'W': the cream wall with its clock and pictures) stands up at the floor's back edge
    let wallRows = 0;
    if (indoor)
      for (let y = 0; y < Math.min(4, map.h); y++) {
        let n = 0;
        for (let x = 0; x < map.w; x++) if (map.at(x, y) === 'W') n++;
        if (n * 2 > map.w) wallRows = y + 1;
        else break;
      }
    const ground = new T3.Mesh(
      new T3.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, 0, H / 2),
      new T3.MeshBasicMaterial({ map: tex(gc) }),
    );
    scene.add(ground);
    if (wallRows) {
      const wh = wallRows * 16,
        wc = document.createElement('canvas');
      wc.width = W;
      wc.height = wh;
      wc.getContext('2d').drawImage(gc, 0, 0, W, wh, 0, 0, W, wh);
      const g = new T3.PlaneGeometry(W, wh);
      g.translate(W / 2, wh / 2, 0);
      const wall = new T3.Mesh(g, new T3.MeshBasicMaterial({ map: tex(wc) }));
      wall.position.set(0, 0, wh);
      scene.add(wall);
      const sideC = new T3.Color(0x4c3826); // (the room's sides and top edge: the 2D room's outer wall colour)
      for (const x of [0, W]) {
        const sg = new T3.PlaneGeometry(H - wh, wh).rotateY(Math.PI / 2);
        sg.translate(x, wh / 2, wh + (H - wh) / 2);
        scene.add(new T3.Mesh(sg, new T3.MeshBasicMaterial({ color: sideC, side: T3.DoubleSide })));
      }
    }
    if (!indoor) {
      // past the map's edge: its border colour, so the far view never shows the void
      const px = g.getImageData(1, 1, 1, 1).data,
        edge = new T3.Color(`rgb(${px[0]},${px[1]},${px[2]})`);
      edgeM = new T3.Mesh(
        new T3.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2).translate(W / 2, -0.5, H / 2),
        new T3.MeshBasicMaterial({ color: edge }),
      );
      edgeM.userData.base = edge.clone();
      scene.add(edgeM);
    }
    // every standing thing, once: its picture packed into a shared atlas (a few 2048 sheets a map, not a texture each: a route's
    // thousand trees as a thousand textures lost the WebGL context), its card one quad of the atlas's single merged mesh
    statics = new T3.Group();
    scene.add(statics);
    const snaps = [];
    for (const it of art.items) {
      if (it.y < 0) continue;
      const S = snap(it, 0, V);
      if (S) snaps.push({ ...S, y: it.y });
    }
    buildAtlases(snaps);
    dyn = { group: new T3.Group(), pool: [] };
    scene.add(dyn.group);
    buildMs = Math.round(performance.now() - t0);
  }
  // pack the pictures (shelf by shelf, tallest first) into sheets of AT px; each sheet: one texture, one merged geometry of leaning quads
  const AT = 2048;
  function buildAtlases(snaps) {
    snaps.sort((a, b) => b.cv.height - a.cv.height);
    const sheets = [];
    let cur = null;
    const newSheet = () => {
      const cv = document.createElement('canvas');
      cv.width = AT;
      cv.height = AT;
      cur = { cv, c: cv.getContext('2d'), x: 1, y: 1, rowH: 0, quads: [] };
      sheets.push(cur);
    };
    newSheet();
    for (const S of snaps) {
      const w = S.cv.width,
        h = S.cv.height;
      if (w > AT - 2 || h > AT - 2) continue;
      if (cur.x + w + 1 > AT) {
        cur.x = 1;
        cur.y += cur.rowH + 1;
        cur.rowH = 0;
      }
      if (cur.y + h + 1 > AT) newSheet();
      cur.c.drawImage(S.cv, cur.x, cur.y);
      cur.quads.push({ S, u: cur.x, v: cur.y });
      cur.x += w + 1;
      cur.rowH = Math.max(cur.rowH, h);
    }
    const cs = Math.cos(-PITCH),
      sn = Math.sin(-PITCH);
    for (const sh of sheets) {
      if (!sh.quads.length) continue;
      const n = sh.quads.length,
        pos = new Float32Array(n * 12),
        uv = new Float32Array(n * 8),
        idx = new Uint32Array(n * 6);
      sh.quads.forEach(({ S, u, v }, i) => {
        const w = S.cv.width,
          h = S.cv.height,
          x0 = -S.ox,
          x1 = w - S.ox,
          yb = S.oy - h,
          yt = S.oy,
          fx = Math.round(S.fx),
          fz = S.y;
        const P = [
          [x0, yt],
          [x1, yt],
          [x0, yb],
          [x1, yb],
        ]; // (top-left, top-right, bottom-left, bottom-right; y up from the foot)
        P.forEach(([x, y], k) => {
          pos.set([fx + x, y * cs, fz + y * sn], i * 12 + k * 3);
        });
        const U0 = u / AT,
          U1 = (u + w) / AT,
          V0 = 1 - v / AT,
          V1 = 1 - (v + h) / AT;
        uv.set([U0, V0, U1, V0, U0, V1, U1, V1], i * 8);
        const b = i * 4;
        idx.set([b, b + 2, b + 1, b + 2, b + 3, b + 1], i * 6);
      });
      const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.BufferAttribute(pos, 3));
      g.setAttribute('uv', new T3.BufferAttribute(uv, 2));
      g.setIndex(new T3.BufferAttribute(idx, 1));
      const t = tex(sh.cv);
      t.flipY = true;
      statics.add(new T3.Mesh(g, cardMat(t)));
    }
  }
  // the things that change: a pool of canvases (one per item, reused frame to frame)
  function drawDyn(items, frame, V) {
    let n = 0;
    for (const it of items) {
      if (it.y < 0 || it.x == null) continue;
      const w = Math.ceil((it.w || 40) + PAD * 2),
        h = Math.ceil((it.h || 40) + PAD * 2),
        foot = PAD + 4;
      let D = dyn.pool[n];
      if (!D || D.cv.width !== w || D.cv.height !== h) {
        if (D) {
          dyn.group.remove(D.m);
          D.m.geometry.dispose();
          D.m.material.map.dispose();
          D.m.material.dispose();
        }
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        D = dyn.pool[n] = { cv, c: cv.getContext('2d'), m: card(cv, 0, 0, w / 2, h - foot) };
        D.m.material.color.setHex(tintNow);
        dyn.group.add(D.m);
        const sh = new T3.Mesh(
          new T3.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
          new T3.MeshBasicMaterial({ color: 0x183c20, transparent: true, opacity: 0.26, depthWrite: false }),
        );
        sh.scale.set(7, 1, 2.6);
        sh.position.y = 0.3;
        D.shadow = sh;
        dyn.group.add(sh);
      }
      const { c, cv } = D;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      c.imageSmoothingEnabled = false;
      c.translate(Math.round(w / 2 - it.x), Math.round(h - foot - it.y));
      try {
        it.draw(c, frame, V);
      } catch {}
      D.m.material.map.needsUpdate = true;
      D.m.position.set(Math.round(it.x), 0, it.y + 0.6);
      D.m.visible = true;
      D.shadow.visible = !!(it.me || it.person);
      D.shadow.position.set(it.x + 1, 0.3, it.y);
      n++;
    }
    for (let i = n; i < dyn.pool.length; i++) {
      dyn.pool[i].m.visible = false;
      dyn.pool[i].shadow.visible = false;
    }
  }
  // C: the 2D camera ({ cx, cy, vw, vh } in map pixels); items: ow.js dynItems for this frame
  // the night (ow.js night25): a sheet that darkens the ground, the lights laid on over it, the night colour on every card
  let nightM = null,
    tintNow = 0xffffff,
    edgeM = null,
    skyBase = null;
  function setNight(N) {
    if (!N) {
      if (nightM) nightM.visible = false;
      if (tintNow !== 0xffffff) tintAll(0xffffff);
      return;
    }
    if (!nightM) {
      const mk = (cv, y, blend) => {
        const m = new T3.Mesh(
          new T3.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, y, H / 2),
          new T3.MeshBasicMaterial({ map: tex(cv), transparent: true, depthWrite: false, fog: false, ...blend }),
        );
        m.renderOrder = 1;
        return m;
      };
      nightM = new T3.Group();
      nightM.add(
        mk(N.mul, 0.15, { blending: T3.CustomBlending, blendSrc: T3.DstColorFactor, blendDst: T3.ZeroFactor }),
        mk(N.add, 0.2, { blending: T3.AdditiveBlending }),
      );
      scene.add(nightM);
    }
    nightM.visible = true;
    if (N.dirty) for (const m of nightM.children) m.material.map.needsUpdate = true;
    const t = (N.tint[0] << 16) | (N.tint[1] << 8) | N.tint[2];
    if (t !== tintNow) tintAll(t);
  }
  function tintAll(t) {
    tintNow = t;
    const c = new T3.Color(t);
    if (skyBase && scene) {
      scene.background.copy(skyBase).multiply(c);
      scene.fog?.color.copy(skyBase).multiply(c);
    } // (the sky and the land past the map's edge darken with the night too)
    if (edgeM) edgeM.material.color.copy(edgeM.userData.base).multiply(c);
    for (const g of [statics, dyn?.group])
      g?.traverse((o) => {
        if (o.isMesh && o.material.map && o.material.alphaTest) o.material.color.copy(c);
      });
  }
  function render({ C, items, frame, cw, ch, V, night }) {
    if (renderer.domElement.width !== cw || renderer.domElement.height !== ch) {
      renderer.setSize(cw, ch, false);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
    }
    drawDyn(items, frame, V);
    setNight(night || null);
    const tx = C.cx + C.vw / 2,
      tz = C.cy + C.vh / 2 + 6,
      half = Math.tan(((FOV / 2) * Math.PI) / 180) * camera.aspect,
      d = C.vw / (2 * half);
    camera.position.set(tx, Math.sin(PITCH) * d, tz + Math.cos(PITCH) * d);
    camera.lookAt(tx, 0, tz);
    renderer.render(scene, camera);
  }
  // where a map point (x, y, up) lands on the canvas (for the speech bubbles drawn over it in 2D)
  function project(x, y, up = 0) {
    const v = new T3.Vector3(x, up, y).project(camera);
    return { ok: v.z < 1, x: ((v.x + 1) / 2) * renderer.domElement.width, y: ((1 - v.y) / 2) * renderer.domElement.height };
  }
  function dispose() {
    if (!scene) return;
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    scene = null;
    statics = null;
    dyn = null;
    nightM = null;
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
