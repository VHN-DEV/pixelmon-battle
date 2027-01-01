// One Pokémon in 3D (Mon): loads its model (models3d/<key>.glb, listed in models3d/manifest.json, with points from
// models3d/anchors.json), recolours it (saturation, deep shades, shiny), adds outlines (toon look) and see-through copies (THRU),
// and poses it each frame from the 2D fighter: shadow, place, facing, the Rig's clips (or simple motion when there is no rig),
// squash, feet on the ground, fades, tints and the hit flash. Without a model the fighter shows as a card (view3d/index.js).

import * as THREE from '/vendor/three/three.bundle.js';
// The model stays where the 2D fighter is: overlapping fighters are not pushed apart and Feel's offsets (px, pz) are not used.
const PIN_TO_BOARD = true;
import { Feel, Rig, kindOf, MOTION } from '/view3d/anim.js';
import { SAT, SAT_DEFAULT, FLAME, BLUE_FIRE, NO_FIRE, DEEP } from '/view3d/colour.js';
import { SHINY3D } from '/view3d/shiny3d.js';
import { pal as paletteOf } from '/view3d/moves/kit.js';
// Look options: toon shading with outlines, shiny models and recolours, skin recolours.
const LOOK = {
    toon: false,
    shiny: false,
    skin: false,
  },
  // The toon shading (shade() with LOOK.toon): shadow colour, key light direction, soft light range, under side, mid tone, the
  // two cuts between light bands, rim light, final saturation (post), rim and lift of dark colours, what counts as dark, the
  // outline colour (line) and thickness (hull, times the fighter's height).
  TOON = {
    shadow: [0.44, 0.42, 0.7],
    key: [-0.62, 0.78, 0.1],
    soft: [0.74, 1.1],
    under: 0.84,
    mid: 0.84,
    cut: [0.42, 0.58],
    rim: [0.3, 0.25, 0.18],
    post: 1.12,
    darkRim: [0.2, 0.25, 0.38],
    darkLift: [0.03, 0.034, 0.052],
    dark: [0.07, 0.32],
    line: 1512234,
    hull: 0.0075,
  },
  // Luma weights, in GLSL.
  LUMA = 'vec3(0.2126, 0.7152, 0.0722)',
  // See-through copies of the model, drawn at opacity k and render order order (the model's meshes and outlines also go on layer
  // 2); view3d/index.js turns them off when the thru setting is false (thruOn).
  THRU = {
    on: true,
    k: 0.55,
    order: 16,
  },
  toUnit = (value) => value / 255,
  // At most 8 colour pairs for a shiny recolour.
  MAX_PAIRS = 8,
  // The recolour pairs as uniforms: A the model's colours, B the colours they become (unused slots far away), n the count.
  shinyUniforms = (pairs) => {
    const from = [],
      to = [];
    for (let i = 0; i < MAX_PAIRS; i++) {
      const pair = pairs[i];
      (from.push(pair ? new THREE.Vector3(toUnit(pair[0]), toUnit(pair[1]), toUnit(pair[2])) : new THREE.Vector3(-9, -9, -9)),
        to.push(pair ? new THREE.Vector3(toUnit(pair[3]), toUnit(pair[4]), toUnit(pair[5])) : new THREE.Vector3()));
    }
    return {
      A: from,
      B: to,
      n: Math.min(MAX_PAIRS, pairs.length),
    };
  },
  // Fragment chunk of the recolour: each texel moves toward the new colours of the pairs near its own hue (greys: near its
  // brightness), keeping its own shading.
  SHINY_GLSL = `{ vec3 c0 = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2)); vec3 h0 = pbRgb2hsv(c0); float ws = 0.0; vec3 acc = vec3(0.0); bool g0 = h0.y < 0.14;
  for (int i = 0; i < ${MAX_PAIRS}; i++) { if (i >= uShN) break; vec3 ha = pbRgb2hsv(uShA[i]), hb = pbRgb2hsv(uShB[i]); bool ga = ha.y < 0.14;
    float w; if (g0 != ga) w = 0.0; else if (g0) w = exp(-pow((h0.z - ha.z) / 0.25, 2.0)); else { float dh = abs(h0.x - ha.x); dh = min(dh, 1.0 - dh); w = exp(-pow(dh / 0.07, 2.0)) * exp(-pow((h0.z - ha.z) / 0.6, 2.0)); }   // (the pairs are the model's own colours: a texel's spread round them)
    vec3 o = vec3(hb.x, clamp(h0.y * (hb.y + 0.02) / (ha.y + 0.02), 0.0, 1.0), clamp(h0.z * (hb.z + 0.02) / (ha.z + 0.02), 0.0, 1.0));
    if (ga && !(hb.y < 0.14)) o.y = hb.y;   // (a grey that turns coloured: it takes the shiny colour's saturation)
    acc += w * pbHsv2rgb(o); ws += w; }
  if (ws > 0.001) diffuseColor.rgb = pow(mix(c0, acc / ws, clamp(ws * 6.0, 0.0, 1.0)), vec3(2.2)); }
`,
  // GLSL rgb to hsv and back.
  HSV_GLSL = `vec3 pbRgb2hsv(vec3 c) { vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x); }
vec3 pbHsv2rgb(vec3 c) { vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0); vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www); return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y); }
`,
  /**
   * Patches a model material's shader (again only when the look changes): saturation above 1 makes colours more vivid, deep
   * below 1 darkens dull dark colours, remap recolours (shiny or skin pairs); with LOOK.toon, standard materials get the toon
   * light bands.
   */
  shade = (material, saturation, deep = 1, remap = null) => {
    const toon = LOOK.toon && !!material.isMeshStandardMaterial,
      key = (saturation > 1 ? saturation : 1) + (toon ? 't' : '') + (deep < 1 ? 'd' + deep : '') + (remap ? 's' : '');
    material.userData.look !== key &&
      ((material.userData.look = key),
      toon && ((material.metalness = 0), (material.roughness = 1), (material.envMap = null)),
      (material.onBeforeCompile = (shader) => {
        if (
          ((shader.uniforms.uVivid = {
            value: saturation > 1 ? saturation : 1,
          }),
          remap)
        ) {
          const uniforms = shinyUniforms(remap);
          ((shader.uniforms.uShA = {
            value: uniforms.A,
          }),
            (shader.uniforms.uShB = {
              value: uniforms.B,
            }),
            (shader.uniforms.uShN = {
              value: uniforms.n,
            }));
        }
        let fragment =
          `uniform float uVivid;
` +
          (remap
            ? `uniform vec3 uShA[${MAX_PAIRS}]; uniform vec3 uShB[${MAX_PAIRS}]; uniform int uShN;
` + HSV_GLSL
            : '') +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
${
  deep < 1
    ? `{ float gl = dot(diffuseColor.rgb, ${LUMA}), gs = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        diffuseColor.rgb *= mix(${deep.toFixed(3)}, 1.0, max(smoothstep(0.05, 0.15, gs), smoothstep(0.3, 0.6, gl))); }
`
    : ''
}diffuseColor.rgb = max(mix(vec3(dot(diffuseColor.rgb, ${LUMA})), diffuseColor.rgb, uVivid), 0.0);`,
          );
        if (
          (remap &&
            (fragment = fragment.replace(
              '#include <color_fragment>',
              `#include <color_fragment>
` + SHINY_GLSL,
            )),
          toon)
        ) {
          const vec3Of = (values) => `vec3(${values.map((value) => value.toFixed(3)).join(', ')})`;
          fragment = fragment.replace(
            '#include <opaque_fragment>',
            `{
        float r = 0.5 + 0.5 * dot(normal, normalize(vec3(${TOON.key.join(', ')})));   // (a key light fixed to the camera: the same light and shadow side from both cameras)
        float mid = smoothstep(${(TOON.cut[0] - 0.04).toFixed(3)}, ${(TOON.cut[0] + 0.04).toFixed(3)}, r), hi = smoothstep(${(TOON.cut[1] - 0.04).toFixed(3)}, ${(TOON.cut[1] + 0.04).toFixed(3)}, r);
        vec3 c = diffuseColor.rgb * mix(${vec3Of(TOON.shadow)}, mix(vec3(${TOON.mid.toFixed(3)}), vec3(1.0), hi), mid) * mix(${TOON.under.toFixed(3)}, 1.0, smoothstep(-0.7, 0.35, normal.y)) * mix(${TOON.soft[0].toFixed(3)}, ${TOON.soft[1].toFixed(3)}, r);
        float fr = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        c += ${vec3Of(TOON.rim)} * smoothstep(0.55, 0.8, fr) * mid;
        float dk = 1.0 - smoothstep(${TOON.dark[0].toFixed(3)}, ${TOON.dark[1].toFixed(3)}, dot(diffuseColor.rgb, ${LUMA}));
        c += (${vec3Of(TOON.darkRim)} * smoothstep(0.5, 0.85, fr) * (0.6 + 0.4 * mid) + ${vec3Of(TOON.darkLift)} * (1.0 - mid)) * dk;
        c = max(mix(vec3(dot(c, ${LUMA})), c, ${TOON.post.toFixed(3)}), 0.0);
        outgoingLight = c + totalEmissiveRadiance;
      }
      #include <opaque_fragment>`,
          );
        }
        shader.fragmentShader = fragment;
      }),
      (material.customProgramCacheKey = () => 'look' + key),
      (material.needsUpdate = true));
  },
  // A material for flame meshes: their texture scrolled by flick (x brightness, y offset) and coloured as fire, blue for
  // BLUE_FIRE models; core is the bright inner flame.
  flameMaterial = (source, flick, core, blue = false) => {
    const material = new THREE.MeshBasicMaterial({
      map: source.map,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    return (
      (material.name = source.name),
      (material.onBeforeCompile = (shader) => {
        ((shader.uniforms.uFlick = flick),
          (shader.fragmentShader =
            `uniform vec2 uFlick;
` +
            shader.fragmentShader.replace(
              '#include <map_fragment>',
              `
      vec4 fl = texture2D(map, vMapUv + vec2(0.0, uFlick.y)) * 0.6 + texture2D(map, vMapUv * 0.8 + vec2(0.13, uFlick.y * 1.7)) * 0.4;
      float g = max(fl.r, max(fl.g, fl.b));
      diffuseColor.rgb = ${blue ? (core ? 'mix(vec3(0.3, 0.75, 1.0), vec3(0.85, 0.97, 1.0), smoothstep(0.6, 1.0, g))' : 'mix(vec3(0.05, 0.3, 0.95), vec3(0.25, 0.7, 1.0), smoothstep(0.45, 1.0, g))') : core ? 'mix(vec3(1.0, 0.5, 0.05), vec3(1.0, 0.82, 0.22), smoothstep(0.6, 1.0, g))' : 'mix(vec3(0.92, 0.2, 0.02), vec3(1.0, 0.58, 0.08), smoothstep(0.45, 1.0, g))'} * uFlick.x;
      diffuseColor.a *= smoothstep(0.12, 0.45, g) * ${core ? '0.85' : '0.95'};`,
            )));
      }),
      (material.customProgramCacheKey = () => 'flame' + (core ? 'c' : 'o') + (blue ? 'b' : '')),
      material
    );
  },
  // The outline of an opaque mesh (toon look): its back faces pushed out along the normals by thickness, in the line colour.
  hullMesh = (mesh, thickness) => {
    if (
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).some((material) => material.transparent || material.alphaTest > 0) ||
      !mesh.geometry?.attributes?.normal
    )
      return null;
    const outline = new THREE.MeshBasicMaterial({
      color: TOON.line,
      side: THREE.BackSide,
      fog: true,
    });
    ((outline.onBeforeCompile = (shader) => {
      ((shader.uniforms.uHull = thickness),
        (shader.vertexShader =
          `uniform float uHull;
` +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `#include <project_vertex>
      #if defined( USE_ENVMAP ) || defined( USE_SKINNING )
        vec3 hullN = objectNormal;
      #else
        vec3 hullN = normal;
      #endif
      mvPosition.xyz += normalize(normalMatrix * hullN) * uHull;
      gl_Position = projectionMatrix * mvPosition;`,
          )));
    }),
      (outline.customProgramCacheKey = () => 'hull'),
      THRU.on && (outline.transparent = true));
    const hull = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, outline) : new THREE.Mesh(mesh.geometry, outline);
    return (
      mesh.isSkinnedMesh && ((hull.bindMode = mesh.bindMode), hull.bind(mesh.skeleton, mesh.bindMatrix)),
      mesh.morphTargetInfluences && (hull.morphTargetInfluences = mesh.morphTargetInfluences),
      (hull.frustumCulled = false),
      (hull.raycast = () => {}),
      THRU.on && ((hull.renderOrder = THRU.order + 1), hull.layers.enable(2)),
      hull
    );
  },
  // A see-through copy of an opaque mesh (THRU), shaded the same; pairs links each material to its copy so colours follow.
  thruCopy = (mesh, saturation, remap = null) => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (materials.some((material) => material.transparent || material.alphaTest > 0)) return null;
    const copies = materials.map((material) => {
        const copy = material.clone();
        return (
          (copy.userData = {}),
          shade(copy, saturation, 1, remap),
          (copy.transparent = true),
          (copy.depthWrite = false),
          (copy.opacity = THRU.k),
          (copy.polygonOffset = true),
          (copy.polygonOffsetFactor = -1),
          (copy.polygonOffsetUnits = -4),
          copy
        );
      }),
      copyMaterial = Array.isArray(mesh.material) ? copies : copies[0],
      copyMesh = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, copyMaterial) : new THREE.Mesh(mesh.geometry, copyMaterial);
    return (
      mesh.isSkinnedMesh && ((copyMesh.bindMode = mesh.bindMode), copyMesh.bind(mesh.skeleton, mesh.bindMatrix)),
      mesh.morphTargetInfluences && (copyMesh.morphTargetInfluences = mesh.morphTargetInfluences),
      (copyMesh.renderOrder = THRU.order),
      (copyMesh.frustumCulled = false),
      (copyMesh.raycast = () => {}),
      {
        h: copyMesh,
        pairs: materials.map((material, i) => [material, copies[i]]),
      }
    );
  },
  // Model loads by key (promises); the manifest and the anchor points, loaded once.
  loader = new THREE.GLTFLoader(),
  loads = new Map();
let manifest = null;
const loadManifest = async () => (
  manifest ||
    ([manifest, anchors] = await Promise.all(
      ['manifest', 'anchors'].map((name) =>
        fetch(`/models3d/${name}.json`, {
          cache: 'no-cache',
        })
          .then((response) => (response.ok ? response.json() : null))
          .catch(() => null),
      ),
    )),
  (manifest ||= {
    models: {},
  }),
  (anchors ||= {}),
  manifest
);
let anchors = null;
const hasModel = (key) => !!manifest?.models?.[key],
  // Some models keep their clips packed (asset.extras.pbclips): per clip, per track, a node, a path (TRACK_PATHS), key times in
  // steps of duration / steps and values. Quaternions are packed as their three smallest components in 16 bits each (largest
  // dropped, its index in 2-bit flags, rebuilt from the unit length); positions and scales are plain floats.
  TRACK_PATHS = ['quaternion', 'position', 'scale'],
  QUAT_SCALE = 1 / (32767 * Math.SQRT2),
  unpackClips = async (gltf) => {
    const packed = gltf.parser?.json?.asset?.extras?.pbclips;
    if (!packed) return gltf;
    const buffer = await gltf.parser.getDependency('bufferView', packed.view),
      view = new DataView(buffer),
      bytes = new Uint8Array(buffer),
      names = (await Promise.all(packed.nodes.map((index) => gltf.parser.getDependency('node', index)))).map((node) => node.name);
    let offset = 0;
    for (const [name, duration, steps] of packed.clips) {
      const tracks = [],
        trackCount = view.getUint16(offset, true),
        timeStep = duration / steps;
      offset += 2;
      for (let track = 0; track < trackCount; track++) {
        const nodeIndex = view.getUint16(offset, true),
          path = bytes[offset + 2],
          keyCount = bytes[offset + 3];
        offset += 4;
        const times = new Float32Array(keyCount);
        for (let key = 0; key < keyCount; key++) times[key] = bytes[offset + key] * timeStep;
        offset += keyCount;
        let values;
        if (path === 0) {
          const largestAt = offset;
          ((offset += (keyCount + 3) >> 2), (values = new Float32Array(keyCount * 4)));
          for (let key = 0; key < keyCount; key++, offset += 6) {
            const largestIndex = (bytes[largestAt + (key >> 2)] >> (2 * (key & 3))) & 3,
              first = view.getInt16(offset, true) * QUAT_SCALE,
              second = view.getInt16(offset + 2, true) * QUAT_SCALE,
              third = view.getInt16(offset + 4, true) * QUAT_SCALE,
              largest = Math.sqrt(Math.max(0, 1 - first * first - second * second - third * third)),
              base = key * 4;
            ((values[base + (largestIndex === 0 ? 1 : 0)] = first),
              (values[base + (largestIndex <= 1 ? 2 : 1)] = second),
              (values[base + (largestIndex === 3 ? 2 : 3)] = third),
              (values[base + largestIndex] = largest));
          }
        } else {
          values = new Float32Array(keyCount * 3);
          for (let i = 0; i < keyCount * 3; i++, offset += 4) values[i] = view.getFloat32(offset, true);
        }
        names[nodeIndex] &&
          tracks.push(
            path === 0
              ? new THREE.QuaternionKeyframeTrack(names[nodeIndex] + '.quaternion', times, values)
              : new THREE.VectorKeyframeTrack(names[nodeIndex] + '.' + TRACK_PATHS[path], times, values),
          );
      }
      gltf.animations.push(new THREE.AnimationClip(name, duration, tracks));
    }
    return gltf;
  },
  tmpMatrix = new THREE.Matrix4(),
  tmpVec = new THREE.Vector3(),
  // Models that faint by rolling over (Rig.faintHold): the pose rolls the way that leaves them lowest (fallOf, ROLLS).
  FAINT_ROLL = new Set([
    '0038a',
    '0149',
    '0160',
    '0249',
    '0330',
    '0658',
    '0743',
    '0764',
    '0807',
    '0823',
    '0983',
    '0985',
    '0987',
    '0994',
    '0995',
  ]),
  ROLLS = {
    'x-': (pose, angle) => {
      pose.rotation.x -= angle;
    },
    'x+': (pose, angle) => {
      pose.rotation.x += angle;
    },
    'z+': (pose, angle) => {
      pose.rotation.z += angle;
    },
    'z-': (pose, angle) => {
      pose.rotation.z -= angle;
    },
  },
  // Loaded models by key; loadModel loads one once (and unpacks its clips).
  loaded = new Map(),
  loadModel = (key) => {
    let promise = loads.get(key);
    return (
      promise ||
        loads.set(
          key,
          (promise = loader
            .loadAsync(`/models3d/${key}.glb`)
            .then((gltf) => unpackClips(gltf).catch(() => gltf))
            .then((gltf) => (loaded.set(key, gltf), gltf))),
        ),
      promise
    );
  };
// With cards only, no model is loaded: every fighter shows as a card.
let cardsOnly = false;
const setCardsOnly = (on) => {
    cardsOnly = !!on;
  },
  // Starts loading a model; resolves with its glTF, or null when there is none.
  preload = (dex, shiny = false) => {
    const key = modelKey(dex, shiny);
    return !cardsOnly && hasModel(key) ? loadModel(key).catch(() => null) : Promise.resolve(null);
  },
  // The model to load: the shiny one (dex + '_r') when shiny models are on and there is one.
  modelKey = (dex, shiny) => (shiny && LOOK.shiny && dex && hasModel(dex + '_r') ? dex + '_r' : dex),
  smoothstep = (value) => value * value * (3 - 2 * value),
  clamp01 = (value) => Math.max(0, Math.min(1, value)),
  clamp = (value, min, max) => Math.max(min, Math.min(max, value)),
  // Bones that are never feet, by name.
  NOT_FOOT = /skin|lod\d|mesh|root|tail|feeler|hair|cloth|camera|gp_/i,
  tmpPos = new THREE.Vector3(),
  isAncestor = (ancestor, node) => {
    for (let parent = node.parent; parent; parent = parent.parent) if (parent === ancestor) return true;
    return false;
  },
  // How far some models sink into the ground (in model units).
  SINK = {
    '0094m': 0.2,
  };
/**
 * new Mon(scene): one fighter's model and shadow. want(dex, shiny, skin) picks the model, update(fighter, frame) poses it each
 * frame and anchor(name) gives a point on it. view3d/index.js also reads isCard, model, rig, feel, plants (where feet came down),
 * dashing and mats, and sets hitType, camFade and thruOn.
 */
class Mon {
  constructor(scene) {
    ((this.root = new THREE.Group()),
      (this.pose = new THREE.Group()),
      (this.fit = new THREE.Group()),
      this.root.add(this.pose),
      this.pose.add(this.fit),
      scene.add(this.root),
      (this.shadow = new THREE.Mesh(
        new THREE.CircleGeometry(1, 24),
        new THREE.MeshBasicMaterial({
          color: 329228,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        }),
      )),
      (this.shadow.rotation.x = -Math.PI / 2),
      (this.shadow.renderOrder = 2),
      scene.add(this.shadow),
      (this.sprite = false),
      (this.dodgefx = null),
      (this.dex = null),
      (this.model = null),
      (this.rig = null),
      (this.mats = []),
      (this.loading = null),
      (this.feel = new Feel()),
      (this.lean = 1),
      (this.yaw = null),
      (this.offX = 0),
      (this.offZ = 0),
      (this.walkPhase = 0),
      (this.lastX = 0),
      (this.lastY = 0),
      (this.isCard = false),
      (this.h = 30),
      (this.feet = []),
      (this.lows = []),
      (this.lowRest = 0),
      (this.plants = []),
      (this.lift = 0),
      (this.tint = 0));
  }
  /** Switches to a model, loading it if needed; with none the Mon is a card. */
  want(dex, shiny = false, skin = null) {
    if (dex === this.dex && shiny === this.shiny && skin === this.skin) return;
    ((this.dex = dex), (this.shiny = shiny), (this.skin = skin));
    const key = (this.key = modelKey(dex, shiny));
    if ((this.clear(), (this.isCard = cardsOnly || !hasModel(key)), this.isCard)) return;
    if (loaded.has(key)) {
      ((this.loading = null), this.set(loaded.get(key), manifest.models[key]));
      return;
    }
    const loading = (this.loading = loadModel(key)
      .then((gltf) => {
        this.loading === loading && this.set(gltf, manifest.models[key]);
      })
      .catch(() => {
        this.loading === loading && (this.isCard = true);
      }));
  }
  /** The recolour pairs: by skin, or by dex for a shiny without its own model (only when those looks are on). */
  remap() {
    return this.key && this.key !== this.dex
      ? null
      : (this.skin ? (LOOK.skin ? SHINY3D[this.skin] : null) : this.shiny && LOOK.shiny ? SHINY3D[this.dex] : null) || null;
  }
  clear() {
    (this.model && this.fit.remove(this.model),
      (this.model = null),
      (this.rig = null),
      (this.mats = []),
      (this.feet = []),
      (this.lows = []),
      (this.lift = 0),
      (this.anc = {}));
  }
  get gaitPhase() {
    return this.rig?.gaitPhase ?? 0;
  }
  set gaitPhase(phase) {
    this.rig && (this.rig.gaitPhase = phase);
  }
  get mixer() {
    return this.rig?.mixer || null;
  }
  get actions() {
    return this.rig?.A || null;
  }
  get act() {
    return this.rig?.act || null;
  }
  /**
   * Sets up a loaded model: turned by meta.fix, scaled to height 1 (less when very wide; measured in meta.sizePose if any),
   * centred with its lowest point at 0; materials cloned and shaded, flame meshes swapped, outlines and see-through copies added,
   * and the Rig. For footing: up to four feet (low bones apart from each other) and the lowest point of each skinned bone. Then
   * the anchor points.
   */
  set(gltf, meta) {
    const model = new THREE.Group(),
      fix = meta?.fix,
      degree = Math.PI / 180;
    (model.add(THREE.cloneSkinned(gltf.scene)),
      fix && model.rotation.set((fix.rx || 0) * degree, (fix.ry || 0) * degree, (fix.rz || 0) * degree),
      model.updateMatrixWorld(true));
    let mixer = null;
    const sizeClip = meta?.sizePose && gltf.animations.find((clip) => clip.name === meta.sizePose),
      saved = [];
    sizeClip &&
      (model.traverse((node) => saved.push([node, node.position.clone(), node.quaternion.clone(), node.scale.clone()])),
      (mixer = new THREE.AnimationMixer(model)),
      mixer.clipAction(sizeClip).play(),
      mixer.update(0),
      model.updateMatrixWorld(true));
    const box = new THREE.Box3().setFromObject(model, !!sizeClip),
      size = box.getSize(new THREE.Vector3()),
      centre = box.getCenter(new THREE.Vector3());
    if (mixer) {
      (mixer.stopAllAction(), mixer.uncacheRoot(model));
      for (const [node, position, quaternion, scale] of saved)
        (node.position.copy(position), node.quaternion.copy(quaternion), node.scale.copy(scale));
      model.updateMatrixWorld(true);
    }
    const fitScale = 1 / Math.max(size.y, Math.max(size.x, size.z) / 1.7, 1e-6);
    (model.position.set(-centre.x * fitScale, -box.min.y * fitScale, -centre.z * fitScale),
      model.scale.multiplyScalar(fitScale),
      (this.unit = {
        w: Math.max(size.x, size.z) * fitScale,
        h: (size.y * fitScale) / (fix?.scale || 1),
      }));
    const meshes = [];
    ((this.hulls = []),
      (this.uHull = {
        value: 0.3,
      }),
      (this.uFlick = {
        value: new THREE.Vector2(1, 0),
      }));
    const flameNames = FLAME[this.dex] || [];
    if (
      (model.traverse((mesh) => {
        if (!mesh.isMesh) return;
        ((mesh.frustumCulled = false), meshes.push(mesh));
        const isFire = !Array.isArray(mesh.material) && /^(FireCore|FireSten|Eff$)/.test(mesh.material.name || '');
        if (isFire && NO_FIRE.has(this.dex)) {
          mesh.visible = false;
          return;
        }
        if (!Array.isArray(mesh.material) && (flameNames.includes(mesh.material.name) || isFire)) {
          const core = isFire
            ? /^FireCore/.test(mesh.material.name)
            : flameNames.length > 1 && flameNames.indexOf(mesh.material.name) === 0;
          ((mesh.material = flameMaterial(mesh.material, this.uFlick, core, BLUE_FIRE.has(this.dex))),
            (mesh.renderOrder = core ? 3 : 2),
            this.mats.push({
              m: mesh.material,
              opacity: 1,
              transparent: true,
              emissive: null,
              color: null,
            }));
          return;
        }
        const cloneMaterial = (material) => {
          const copy = material.clone();
          return ((copy.userData = {}), copy);
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneMaterial) : cloneMaterial(mesh.material);
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
          ('metalness' in material && ((material.metalness = 0), (material.roughness = Math.max(material.roughness ?? 1, 0.75))),
            material.map && (material.map.anisotropy = 4),
            shade(material, SAT[this.dex] ?? SAT[String(this.dex).slice(0, 4)] ?? SAT_DEFAULT, DEEP[this.dex] ?? 1, this.remap()),
            this.mats.push({
              m: material,
              opacity: material.opacity,
              transparent: material.transparent,
              emissive: material.emissive?.clone(),
              color: material.color?.clone(),
            }));
      }),
      LOOK.toon)
    )
      for (const mesh of meshes) {
        const hull = hullMesh(mesh, this.uHull);
        hull && (mesh.add(hull), this.hulls.push(hull));
      }
    if (((this.thru = []), (this.thruPairs = []), THRU.on)) for (const mesh of meshes) mesh.layers.enable(2);
    if (THRU.on)
      for (const mesh of meshes) {
        if (mesh.material?.name && flameNames.includes(mesh.material.name)) continue;
        const thru = thruCopy(mesh, SAT[this.dex] ?? SAT[String(this.dex).slice(0, 4)] ?? SAT_DEFAULT, this.remap());
        thru && (mesh.add(thru.h), this.thru.push(thru.h), this.thruPairs.push(...thru.pairs));
      }
    ((this.rig = meta?.clips?.length && gltf.animations.length ? new Rig(model, gltf.animations, meta, fix?.scale || 1) : null),
      (this.lean = meta?.live?.lean ?? 1),
      (this.sprite = !!meta?.species?.sprite),
      this.rig && (this.rig.faintHold = FAINT_ROLL.has(String(this.dex))),
      (this.feel.k = 1 / Math.sqrt(meta?.species?.mass || 1)),
      (this.dodgefx = meta?.species?.dodgefx || null),
      model.updateMatrixWorld(true));
    const candidates = [];
    model.traverse((node) => {
      if (node.isBone && node.parent?.isBone && !NOT_FOOT.test(node.name)) {
        node.getWorldPosition(tmpPos);
        let bones = 0;
        (node.traverse((child) => {
          child.isBone && bones++;
        }),
          bones <= 5 &&
            candidates.push({
              o: node,
              y: tmpPos.y,
              x: tmpPos.x,
              z: tmpPos.z,
            }));
      }
    });
    const lowest = Math.min(...candidates.map((candidate) => candidate.y)),
      lowCandidates = candidates.filter((candidate) => candidate.y < Math.min(0.16, lowest + 0.06)).sort((a, b) => a.y - b.y),
      related = (a, b) =>
        a.parent === b.parent || a.parent === b.parent?.parent || a.parent?.parent === b.parent || a.parent?.parent === b.parent?.parent;
    for (const candidate of lowCandidates) {
      if (this.feet.length >= 4) break;
      this.feet.some(
        (foot) =>
          Math.hypot(foot.x - candidate.x, foot.z - candidate.z) < 0.06 ||
          isAncestor(foot.o, candidate.o) ||
          isAncestor(candidate.o, foot.o) ||
          related(foot.o, candidate.o),
      ) ||
        this.feet.push({
          o: candidate.o,
          x: candidate.x,
          z: candidate.z,
          rest: Math.max(0, candidate.y),
          y0: null,
          cool: 0,
        });
    }
    ((this.lows = []), (this.lowRest = 0));
    {
      const lowestByBone = new Map(),
        point = new THREE.Vector3();
      for (const mesh of meshes) {
        if (!mesh.isSkinnedMesh || !mesh.geometry?.attributes?.skinWeight) continue;
        const positions = mesh.geometry.attributes.position,
          weights = mesh.geometry.attributes.skinWeight,
          indices = mesh.geometry.attributes.skinIndex,
          stride = Math.max(1, Math.floor(positions.count / 4e3));
        for (let vertex = 0; vertex < positions.count; vertex += stride) {
          let bestWeight = 0,
            bone = null;
          for (let slot = 0; slot < 4; slot++) {
            const weight = weights.getComponent(vertex, slot);
            weight > bestWeight && ((bestWeight = weight), (bone = mesh.skeleton.bones[indices.getComponent(vertex, slot)]));
          }
          if (!bone || bestWeight < 0.5) continue;
          (point.fromBufferAttribute(positions, vertex), mesh.applyBoneTransform(vertex, point), mesh.localToWorld(point));
          const known = lowestByBone.get(bone);
          (!known || point.y < known.y) &&
            lowestByBone.set(bone, {
              y: point.y,
              p: point.clone(),
            });
        }
      }
      for (const [bone, low] of lowestByBone)
        this.lows.push({
          o: bone,
          p: bone.worldToLocal(low.p.clone()),
        });
      this.lowRest = lowestByBone.size ? Math.min(...[...lowestByBone.values()].map((low) => low.y)) : 0;
    }
    this.anc = {};
    const anchorDefs = anchors?.[this.dex] || anchors?.[String(this.dex).slice(0, 4)];
    if (anchorDefs)
      for (const [name, def] of Object.entries(anchorDefs)) {
        if (!def?.p) continue;
        const node = def.b ? model.getObjectByName(def.b) : model;
        node &&
          (this.anc[name] = {
            o: node,
            p: new THREE.Vector3(...def.p),
          });
      }
    (this.fit.add(model), (this.model = model));
  }
  /**
   * Poses the model from the 2D fighter: shadow; place (quick back-and-forth steps smoothed out); facing (at the opponent while
   * dodging); Feel and the Rig, or simple motion by animation kind without a rig; the faint roll; squash (MOTION); footing; then
   * fades, a tint in the move's type colour while winding up, and the hit flash.
   */
  update(fighter, frame) {
    ((this.frame = frame), Mon.trace?.(fighter, frame, this));
    const visible = !fighter.hidden && !fighter.underground && (fighter.alpha ?? 1) > 0.02;
    ((this.root.visible = visible && !this.isCard && !!this.model), (this.shadow.visible = visible && !fighter.fainted));
    const height = (this.h = Math.max(14, (fighter.bodyH || 30) * 1.25)),
      radius = fighter.radius || 12,
      sink = fighter.sink || 0,
      altitude = Math.max(0, fighter.z || 0);
    this.shadow.position.set(fighter.x, 0.3, fighter.y);
    // (it grows with one coming out of its ball, and goes with one called back: engine patches 37 and 08)
    const lightSize = fighter.recallT > 0 ? fighter.recallT / 22 : (fighter.pbAppearLook?.[2] ?? 1),
      shadowSize = radius * 1.05 * Math.max(0.45, 1 - altitude / 220) * lightSize;
    if (
      (this.shadow.scale.set(shadowSize, shadowSize, 1),
      (this.shadow.material.opacity = 0.34 * Math.max(0.3, 1 - altitude / 260) * (fighter.alpha ?? 1)),
      !this.root.visible)
    )
      return;
    const opponent = fighter.opp;
    let pushX = 0,
      pushZ = 0;
    if (
      opponent &&
      opponent !== fighter &&
      !this.sprite &&
      !PIN_TO_BOARD &&
      !opponent.hidden &&
      !opponent.fainted &&
      !fighter.fainted &&
      Math.abs((opponent.z || 0) - altitude) < height
    ) {
      const dx = fighter.x - opponent.x,
        dy = fighter.y - opponent.y,
        distance = Math.hypot(dx, dy),
        minGap = Math.max(radius + (opponent.radius || 12), 0.6 * (height + Math.max(14, (opponent.bodyH || 30) * 1.25)));
      if (distance < minGap) {
        const overlap = (minGap - distance) * 0.5,
          dirX = distance > 0.5 ? dx / distance : -Math.cos(fighter.ang),
          dirY = distance > 0.5 ? dy / distance : -Math.sin(fighter.ang);
        ((pushX = dirX * overlap), (pushZ = dirY * overlap));
      }
    }
    ((this.offX += (pushX - this.offX) * 0.35), (this.offZ += (pushZ - this.offZ) * 0.35));
    const wobble = (this.tq ||= {
      h: [],
      k: 0,
    });
    (wobble.h.push(fighter.x, fighter.y), wobble.h.length > 8 && wobble.h.splice(0, 2));
    let reversals = 0,
      travel = 0,
      meanX = 0,
      meanY = 0;
    const samples = wobble.h.length / 2;
    for (let i = 0; i < samples; i++)
      if (((meanX += wobble.h[i * 2] / samples), (meanY += wobble.h[i * 2 + 1] / samples), i >= 2)) {
        const stepX = wobble.h[i * 2] - wobble.h[i * 2 - 2],
          stepY = wobble.h[i * 2 + 1] - wobble.h[i * 2 - 1],
          prevX = wobble.h[i * 2 - 2] - wobble.h[i * 2 - 4],
          prevY = wobble.h[i * 2 - 1] - wobble.h[i * 2 - 3];
        (stepX * prevX + stepY * prevY < 0 && reversals++, (travel += Math.hypot(stepX, stepY)));
      }
    wobble.k += ((reversals >= 1 && samples >= 4 && travel / (samples - 2) < 8 && !fighter.dodge ? 1 : 0) - wobble.k) * 0.3;
    const settleX = wobble.k * 0.6 * (meanX - fighter.x),
      settleZ = wobble.k * 0.6 * (meanY - fighter.y);
    // being recalled (engine patch 08-recall-beam): as the 2D sprite, red light shrinking to the middle of its body; or coming out of
    // its ball in the send-out show (engine patch 37, pbAppearLook: [colour, strength, size]), light of that colour growing to its size
    const appear = fighter.recallT > 0 ? null : fighter.pbAppearLook,
      recallSize = fighter.recallT > 0 ? clamp01(fighter.recallT / 22) : appear ? appear[2] : 1,
      recallLit = fighter.recallT > 0 ? (fighter.pbRecallTint ?? 0.85) : appear ? appear[1] : 0;
    this.root.position.set(
      fighter.x + this.offX + settleX,
      altitude - sink - (fighter.fainted ? 0 : (SINK[String(this.dex)] || 0) * this.fit.scale.y) + (1 - recallSize) * height * 0.5,
      fighter.y + this.offZ + settleZ,
    );
    const moved = Math.hypot(fighter.x - this.lastX, fighter.y - this.lastY);
    (fighter.action && !fighter.actionIsMove && moved > 2.3 && !fighter.fainted && (this.dashAct = fighter.action),
      (this.dashing = !fighter.fainted && !fighter.hidden && (!!fighter.dodge || (!!fighter.action && fighter.action === this.dashAct))),
      this.dashing ? (this.dodgeHold = 18) : this.dodgeHold > 0 && this.dodgeHold--,
      (this.feel.dash = this.dashing));
    let targetYaw =
      Math.PI / 2 -
      (this.dodgeHold > 0 && opponent && !opponent.hidden && opponent !== fighter
        ? Math.atan2(opponent.y - fighter.y, opponent.x - fighter.x)
        : fighter.ang);
    this.yaw == null && (this.yaw = targetYaw);
    let turn = targetYaw - this.yaw;
    ((turn = Math.atan2(Math.sin(turn), Math.cos(turn))), (this.yaw += turn * 0.3), (this.root.rotation.y = this.yaw));
    const anim = fighter.anim_(fighter.anim),
      length = Math.max(1, anim?.total || 30),
      kind = fighter.fainted ? 'faint' : kindOf(fighter.anim);
    this.lastKind = kind;
    const loops = !!fighter.animOpts?.loop,
      progress = loops ? (fighter.animT % length) / length : clamp01(fighter.animT / length),
      step = Math.hypot(fighter.x - this.lastX, fighter.y - this.lastY);
    ((this.lastX = fighter.x), (this.lastY = fighter.y), (this.walkPhase += Math.min(step, 6) * 0.2));
    const pose = this.pose;
    (pose.position.set(0, 0, 0), pose.rotation.set(0, 0, 0));
    const squash = (this.bsq ||= {
      x: fighter.sx || 1,
      y: fighter.sy || 1,
    });
    ((squash.x += ((fighter.sx || 1) - squash.x) * 0.22), (squash.y += ((fighter.sy || 1) - squash.y) * 0.22));
    let scaleXZ = squash.x,
      scaleY = squash.y;
    const scale = height / Math.max(this.unit?.h || 1, 0.35),
      feel = this.feel;
    if ((feel.update(fighter, frame, this.yaw, height, this.lean), this.rig))
      this.rig.update(fighter, frame, feel, scale * (this.unit?.h || 1), step);
    else {
      const breathe = Math.sin(frame * 0.07 + (fighter.side || 0) * 2) * 0.018;
      if (kind === 'idle')
        ((scaleY *= 1 + breathe),
          (scaleXZ *= 1 - breathe * 0.5),
          fighter.flying && (pose.position.y = Math.sin(frame * 0.09) * height * 0.04));
      else if (kind === 'walk') {
        const amount = Math.abs(Math.sin(this.walkPhase));
        ((pose.position.y = amount * height * (fighter.flying ? 0.03 : 0.1)),
          (pose.rotation.x = 0.1),
          (pose.rotation.z = Math.sin(this.walkPhase) * 0.06));
      } else if (kind === 'attack') {
        const amount =
          progress < 0.3
            ? smoothstep(progress / 0.3)
            : progress < 0.5
              ? 1 - smoothstep((progress - 0.3) / 0.2) * 2
              : -(1 - smoothstep(clamp01((progress - 0.5) / 0.5)));
        ((pose.rotation.x = -amount * 0.38),
          (pose.position.z = -amount * height * 0.22),
          (pose.position.y = progress > 0.3 && progress < 0.6 ? Math.sin(((progress - 0.3) / 0.3) * Math.PI) * height * 0.08 : 0));
      } else if (kind === 'shoot' || kind === 'wind') {
        const amount =
          progress < 0.35
            ? -smoothstep(progress / 0.35)
            : progress < 0.5
              ? -1 + smoothstep((progress - 0.35) / 0.15) * 1.7
              : 0.7 * (1 - smoothstep(clamp01((progress - 0.5) / 0.5)) * 0.6);
        pose.rotation.x = amount * 0.3;
        const swell = Math.max(0, -amount) * 0.08;
        ((scaleY *= 1 + swell), (scaleXZ *= 1 + swell * 0.6), progress >= 0.5 && (pose.position.x = Math.sin(frame * 1.7) * 0.4));
      } else if (kind === 'hurt') {
        const amount = Math.sin(clamp01(progress) * Math.PI);
        ((pose.rotation.x = -0.42 * amount),
          (pose.position.z = -height * 0.12 * amount),
          (pose.position.x = Math.sin(frame * 2.3) * 0.9 * amount),
          (scaleY *= 1 - 0.1 * amount),
          (scaleXZ *= 1 + 0.08 * amount));
      } else if (kind === 'faint') {
        const amount = smoothstep(clamp01((fighter.faintT ?? fighter.animT) / 34));
        ((pose.rotation.z = amount * 1.45), (pose.position.y = amount * height * 0.1));
      }
    }
    this.rzS = (this.rzS ?? 0) + (feel.rz - (this.rzS ?? 0)) * 0.3;
    const roll = this.dodgeHold > 0 ? this.rzS : feel.rz;
    if (
      (kind !== 'faint' &&
        ((pose.rotation.x += feel.rx),
        (pose.rotation.z += roll),
        PIN_TO_BOARD || ((pose.position.x += feel.px * height), (pose.position.z += feel.pz * height)),
        (pose.position.y += feel.py * height)),
      kind === 'faint' && this.rig?.faintHold)
    ) {
      const fallFrames = (this.fN = (this.fN || 0) + 1);
      if (fallFrames === 2) {
        const fall = this.fallOf(pose);
        ((this.fAx = fall?.ax || 'z+'), (this.fNeed = fall ? fall.ang : 1.3));
      }
      fallFrames >= 2 &&
        ((this.fRoll = (this.fRoll || 0) + (this.fNeed * smoothstep(clamp01((fallFrames - 1) / 8)) - (this.fRoll || 0)) * 0.45),
        ROLLS[this.fAx](pose, this.fRoll));
    } else fighter.fainted || ((this.fN = 0), (this.fRoll = 0), (this.fAx = null));
    if (
      (fighter.tilt && kind !== 'faint' && !(this.dodgeHold > 0) && (pose.rotation.x += fighter.tilt * 0.8), MOTION.on && kind !== 'faint')
    ) {
      const spring = (this.sq ||= {
        x: 0,
        v: 0,
        z0: 0,
        act: null,
      });
      (feel.got >= 0 && !feel.gotMiss && (spring.v -= Math.min(0.09, 0.03 + feel.got * 0.6)),
        feel.dealt >= 0 && (spring.v += 0.035),
        spring.z0 > 3 && altitude < 0.5 && (spring.v -= Math.min(0.08, spring.z0 * 0.004)),
        (spring.z0 = altitude));
      const actName = this.rig?.act?.name ?? fighter.anim;
      (actName !== spring.act &&
        ((kind === 'attack' || kind === 'shoot' || kind === 'wind') && (spring.v -= 0.025), (spring.act = actName)),
        (spring.v += -spring.x * 0.22 - spring.v * 0.2),
        (spring.x = clamp(spring.x + spring.v, -0.22, 0.18)),
        (scaleY *= 1 + spring.x * MOTION.squash),
        (scaleXZ *= 1 - spring.x * 0.45 * MOTION.squash),
        this.rig?.holdGot > 0 && (pose.position.x += Math.sin(frame * 2.9) * height * 0.014));
    }
    (this.fit.scale.set(scale * scaleXZ * recallSize, scale * scaleY * recallSize, scale * scaleXZ * recallSize),
      MOTION.on && (this.feet.length || this.lows.length) && this.model && this.footing(fighter, frame, height, altitude, kind));
    const act = this.rig?.act,
      dodgeU = this.dodgefx && act?.kind === 'dodge' ? clamp01(act.u) : -1,
      dodgeFade =
        dodgeU < 0
          ? 1
          : this.dodgefx === 'blink'
            ? 1 - 0.97 * clamp01(Math.min((dodgeU - 0.16) / 0.1, (0.74 - dodgeU) / 0.1))
            : 1 - 0.62 * Math.sin(Math.PI * dodgeU),
      alpha = (fighter.alpha ?? 1) * dodgeFade * (this.camFade ?? 1),
      flash = fighter.flashT > 0 ? (fighter.flashSoft ? 0.08 : 0.2) : 0,
      winding = MOTION.on && !fighter.fainted && (kind === 'wind' || this.rig?.act?.phase === 'wind');
    this.tint += ((winding ? 1 : 0) - this.tint) * (winding ? 0.2 : 0.12);
    let tintAmount = this.tint > 0.01 ? this.tint * (0.1 + 0.08 * Math.sin(frame * 0.45)) : 0;
    const tintColor = tintAmount ? paletteOf(fighter.lastMove?.type || fighter.types?.[0] || 'normal')[0] : null;
    tintColor && Math.min(...tintColor) > 115 && (tintAmount *= 0.35);
    const tintR = tintAmount ? (tintAmount * tintColor[0]) / 255 : 0,
      tintG = tintAmount ? (tintAmount * tintColor[1]) / 255 : 0,
      tintB = tintAmount ? (tintAmount * tintColor[2]) / 255 : 0,
      hitColor = flash && this.hitType ? paletteOf(this.hitType)[0] : null,
      HIT_MIX = 0.7,
      flashR = hitColor ? 1 - HIT_MIX + ((HIT_MIX * hitColor[0]) / 255) * 1.3 : 1,
      flashG = hitColor ? 1 - HIT_MIX + ((HIT_MIX * hitColor[1]) / 255) * 1.3 : 1,
      flashB = hitColor ? 1 - HIT_MIX + ((HIT_MIX * hitColor[2]) / 255) * 1.3 : 1;
    if (this.hulls?.length) {
      this.uHull.value = TOON.hull * height;
      for (const hull of this.hulls) hull.visible = alpha > 0.98;
    }
    if (this.thru?.length) {
      const show = alpha > 0.98 && this.thruOn !== false;
      for (const copy of this.thru) copy.visible = show;
    }
    this.uFlick && this.uFlick.value.set(0.92 + 0.1 * Math.sin(frame * 0.83) + 0.06 * Math.sin(frame * 2.1 + 1), -frame * 0.012);
    // recalled: its colour goes to the red of the recall light (the 2D sprite's [255, 70, 60]), which also lights it; its flames go out.
    // Coming out of its ball: the same in the light of the ball
    const RECALL_LIGHT = appear ? appear[0].map((value) => value / 255) : [1, 0.18, 0.15],
      toLight = (value, channel) => value + (RECALL_LIGHT[channel] - value) * recallLit;
    for (const entry of this.mats) {
      const opacity = entry.opacity * alpha * (entry.color || entry.emissive ? 1 : 1 - recallLit);
      ((entry.m.transparent = entry.transparent || opacity < 0.99), (entry.m.opacity = opacity));
      const bright = entry.color ? Math.max(entry.color.r, entry.color.g, entry.color.b) : 0.5,
        glow = flash * (1 - 0.75 * bright * bright);
      entry.emissive
        ? (entry.m.emissive.setRGB(
            entry.emissive.r + glow * flashR + tintR + RECALL_LIGHT[0] * 0.45 * recallLit,
            entry.emissive.g + glow * flashG + tintG + RECALL_LIGHT[1] * 0.45 * recallLit,
            entry.emissive.b + glow * flashB + tintB + RECALL_LIGHT[2] * 0.45 * recallLit,
          ),
          entry.color && entry.m.color.setRGB(toLight(entry.color.r, 0), toLight(entry.color.g, 1), toLight(entry.color.b, 2)))
        : entry.color &&
          entry.m.color.setRGB(
            toLight(entry.color.r * (1 + glow * flashR), 0),
            toLight(entry.color.g * (1 + glow * flashG), 1),
            toLight(entry.color.b * (1 + glow * flashB), 2),
          );
    }
    if (this.thruPairs?.length && this.thru[0]?.visible)
      for (const [source, copy] of this.thruPairs)
        (source.color && copy.color.copy(source.color), source.emissive && copy.emissive.copy(source.emissive));
  }
  /**
   * Keeps feet (or else the lowest points) out of the ground by lifting the model, and records a plant when a foot comes down
   * while moving or landing.
   */
  footing(fighter, frame, height, altitude, kind) {
    this.root.updateMatrixWorld(true);
    const fitScale = this.fit.scale.y,
      moving = this.feel.speed > 0.35;
    this.heavy = this.feel.k < 0.85 || height > 62;
    let lift = 0;
    for (const foot of this.feet) {
      foot.o.getWorldPosition(tmpPos);
      const rest = Math.min(foot.rest, 0.03) * fitScale,
        gap = tmpPos.y - (altitude - (fighter.sink || 0)) - rest;
      fighter.fainted || (lift = Math.max(lift, -gap));
      const near = 0.035 * height,
        drop = foot.y0 == null ? 0 : tmpPos.y - foot.y0;
      ((foot.y0 = tmpPos.y),
        foot.cool > 0 && foot.cool--,
        gap < near * 0.5 &&
          drop < -0.12 &&
          foot.cool === 0 &&
          (moving || this.landed > 0) &&
          !fighter.fainted &&
          altitude < 2 &&
          ((foot.cool = 10),
          this.plants.push({
            x: tmpPos.x,
            z: tmpPos.z,
            r: height * (this.heavy ? 0.24 : 0.16),
            heavy: this.heavy && this.landed <= 0 ? 0.07 : this.landed > 0 && this.heavy ? 0.14 : 0,
          })));
    }
    if (!fighter.fainted && this.lows.length) {
      const floor = -(fighter.sink || 0) + Math.min(0, this.lowRest) * fitScale;
      let lowest = 1 / 0;
      for (const low of this.lows) (tmpPos.copy(low.p).applyMatrix4(low.o.matrixWorld), tmpPos.y < lowest && (lowest = tmpPos.y));
      lift = Math.max(lift, floor - lowest - 0.01 * height);
    }
    (this.landed > 0 && this.landed--,
      (this.z0 ?? 0) > 3 && altitude < 0.5 && (this.landed = 4),
      (this.z0 = altitude),
      fighter.fainted || (lift -= (SINK[String(this.dex)] || 0) * fitScale),
      (this.lift = lift > this.lift ? lift : this.lift + (Math.max(0, lift) - this.lift) * 0.45),
      this.lift > 0.01 && (this.root.position.y += this.lift));
  }
  /** The roll (axis, angle) that brings the anchor points lowest. */
  fallOf(pose) {
    const now = this.topNow();
    if (!now) return null;
    const standing = now.top - Math.min(0, now.low);
    if (!(standing > 0)) return null;
    const rotX = pose.rotation.x,
      rotZ = pose.rotation.z;
    let best = null;
    for (const axis of Object.keys(ROLLS))
      for (const angle of [0.9, 1.15, 1.35, 1.55]) {
        ((pose.rotation.x = rotX), (pose.rotation.z = rotZ), ROLLS[axis](pose, angle));
        const after = this.topNow(),
          score = (after.top - Math.min(0, after.low)) / standing + 0.04 * angle;
        (!best || score < best.score) &&
          (best = {
            ax: axis,
            ang: angle,
            score: score,
          });
      }
    return ((pose.rotation.x = rotX), (pose.rotation.z = rotZ), best);
  }
  /** The highest and lowest anchor point now, in the root's frame. */
  topNow() {
    const points = Object.values(this.anc || {});
    if (!points.length || !this.model) return null;
    (this.pose.updateMatrix(), this.root.updateMatrixWorld(true), (this.ancFrame = -1));
    const inverse = tmpMatrix.copy(this.root.matrixWorld).invert();
    let top = -1 / 0,
      low = 1 / 0;
    for (const point of points)
      (tmpVec.copy(point.p).applyMatrix4(point.o.matrixWorld).applyMatrix4(inverse),
        tmpVec.y > top && (top = tmpVec.y),
        tmpVec.y < low && (low = tmpVec.y));
    return {
      top: top,
      low: low,
    };
  }
  /** A named point of the model in world space; null when it has none or is hidden. */
  anchor(name, out = new THREE.Vector3()) {
    const anchor = this.anc?.[name];
    return !anchor || !this.model || !this.root.visible
      ? null
      : (this.ancFrame !== this.frame && (this.root.updateMatrixWorld(true), (this.ancFrame = this.frame)),
        out.copy(anchor.p).applyMatrix4(anchor.o.matrixWorld));
  }
  dispose(scene) {
    (scene.remove(this.root), scene.remove(this.shadow));
  }
}
export { LOOK, Mon, THRU, hasModel, loadManifest, preload, setCardsOnly, shade };
