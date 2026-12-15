// Animation of the 3D Pokémon models (mons.js). Feel follows a fighter's 2D movement and the hits it takes and gives, for lean,
// sway and flinch. Rig plays the model's clips (idle, walk, run, fly, attacks, hurt, faint, 'sig:' clips for one move, 'sp:'
// clips that follow the 2D sprite animation) with weights and phases, adds hit stop and exaggeration (MOTION), and moves
// marked bones on top: head and neck look at the opponent, chains (tails, loose parts, wings) swing on springs, hands lag.

import * as THREE from '/vendor/three/three.bundle.js';
import { styleOf } from '/view3d/attackstyles.js';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value)),
  clamp01 = (value) => Math.max(0, Math.min(1, value)),
  smoothstep = (value) => value * value * (3 - 2 * value),
  wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)),
  // The kind of a 2D animation, by its name.
  KIND_PATTERNS = [
    [/^(Idle|Pose|Hover|FlapAround|Float|Nod|Blink|EventSleep|Wake|Eat)/, 'idle'],
    [/^(Walk|Run|Hop|Fly)/, 'walk'],
    [/^(Charge|DeepBreath|RearUp)/, 'wind'],
    [/^(Shoot|Special|SpAttack|Cringe|Emit|Withdraw|Roar|Sing|Sound)/, 'shoot'],
    [/^(Hurt|Pain|Tumble|Shock)/, 'hurt'],
    [/^(Faint|Sleep|Laying|LostBalance)/, 'faint'],
    [/./, 'attack'],
  ],
  kindCache = new Map(),
  kindOf = (name) => {
    let kind = kindCache.get(name);
    return (kind || kindCache.set(name, (kind = KIND_PATTERNS.find(([pattern]) => pattern.test(name || 'Idle'))[1])), kind);
  },
  // 2D animations where the Pokémon is in the air.
  AIR_ANIM = /^(Hover|FlapAround|Fly)/,
  // Where in a 2D animation its hit frame starts (0–1, from the frame durations), or null outside 0.1–0.85.
  hitPoint = (anim) => {
    if (anim?.hit == null || !anim.durations) return null;
    let sum = 0;
    for (let i = 0; i < anim.hit && i < anim.durations.length; i++) sum += anim.durations[i];
    const share = sum / Math.max(1, anim.total);
    return share > 0.1 && share < 0.85 ? share : null;
  };
/**
 * Follows one fighter, in its own frame (x to the side, z forward): smoothed velocity (lx, lz, vy) and acceleration (ax, az, ay),
 * turn rate, and a damped spring (fx, fz) that hits kick. got and dealt are this frame's damage shares taken and dealt (-1:
 * none); rx, rz, px, pz and py are the lean and offset it gives the model.
 */
class Feel {
  constructor() {
    (this.reset(), (this.hitId = -1), (this.k = 1));
  }
  reset() {
    ((this.x = this.y = this.z = null),
      (this.yaw = 0),
      (this.rawX = this.rawZ = 0),
      (this.lx = this.lz = this.vy = 0),
      (this.ax = this.az = this.ay = 0),
      (this.turn = 0),
      (this.fx = this.fz = this.fvx = this.fvz = 0),
      (this.hx = this.hz = 0),
      (this.rx = this.rz = this.px = this.pz = this.py = 0),
      (this.got = -1),
      (this.gotMiss = false),
      (this.dealt = -1),
      (this.since = 999),
      (this.speed = 0));
  }
  // (frame is not used.)
  update(fighter, frame, yaw, size, lean = 1) {
    const board = fighter.b,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      z = fighter.z || 0;
    (this.x == null || Math.hypot(fighter.x - this.x, fighter.y - this.y) > 40) &&
      ((this.x = fighter.x),
      (this.y = fighter.y),
      (this.z = z),
      (this.yaw = yaw),
      (this.lx = this.lz = this.vy = this.ax = this.az = this.ay = this.turn = 0),
      (this.h4 = []));
    {
      const dx = fighter.x - this.x,
        dy = fighter.y - this.y;
      ((this.rawX = dx * cos - dy * sin), (this.rawZ = dx * sin + dy * cos));
    }
    const history = (this.h4 ||= []);
    (history.push(fighter.x, fighter.y, z), history.length > 15 && history.splice(0, 3));
    const steps = Math.max(1, history.length / 3 - 1),
      vx = (fighter.x - history[0]) / steps,
      vy = (fighter.y - history[1]) / steps,
      vz = (z - history[2]) / steps,
      localX = vx * cos - vy * sin,
      localZ = vx * sin + vy * cos;
    ((this.x = fighter.x), (this.y = fighter.y), (this.z = z));
    const smoothing = 0.35,
      newX = this.lx + (localX - this.lx) * smoothing,
      newZ = this.lz + (localZ - this.lz) * smoothing,
      newY = this.vy + (vz - this.vy) * smoothing;
    ((this.ax += (newX - this.lx - this.ax) * 0.4),
      (this.az += (newZ - this.lz - this.az) * 0.4),
      (this.ay += (newY - this.vy - this.ay) * 0.4),
      (this.lx = newX),
      (this.lz = newZ),
      (this.vy = newY),
      (this.speed = Math.hypot(newX, newZ)),
      (this.turn += (wrapAngle(yaw - this.yaw) - this.turn) * 0.5),
      (this.yaw = yaw),
      (this.got = -1),
      (this.gotMiss = false),
      (this.dealt = -1),
      this.since++);
    const hits = board?.rkHits;
    if (this.hitId < 0) this.hitId = board?.rkHitN || 0;
    else if (hits)
      for (let i = 0; i < hits.length; i++) {
        const hit = hits[i];
        if (!(hit.id <= this.hitId))
          if (((this.hitId = hit.id), hit.t === fighter && !fighter.fainted)) {
            const attacker = hit.user && hit.user !== fighter ? hit.user : null;
            let dirX = attacker ? fighter.x - attacker.x : -Math.cos(fighter.ang),
              dirY = attacker ? fighter.y - attacker.y : -Math.sin(fighter.ang);
            const length = Math.hypot(dirX, dirY) || 1;
            ((dirX /= length), (dirY /= length));
            let pushX = dirX * cos - dirY * sin,
              pushZ = dirX * sin + dirY * cos;
            if (hit.miss) {
              this.gotMiss = true;
              const side = hit.id % 2 ? 1 : -1;
              this.kick(side * 0.75 + pushX * 0.2, pushZ * 0.3, 0.5);
              continue;
            }
            const share = (hit.d || 0) / Math.max(1, fighter.maxHp),
              recent = this.since < 9;
            (this.kick(pushX, pushZ, clamp(0.3 + share * 5, 0.3, 1.15) * (recent ? 0.45 : 1)),
              (this.got = Math.max(this.got, share)),
              (this.since = 0));
          } else hit.user === fighter && !hit.miss && (this.dealt = Math.max(this.dealt, (hit.d || 0) / Math.max(1, hit.t?.maxHp || 1)));
      }
    ((this.fvx += -this.fx * 0.085 - this.fvx * 0.3),
      (this.fvz += -this.fz * 0.085 - this.fvz * 0.3),
      (this.fx += this.fvx),
      (this.fz += this.fvz),
      (this.hx += (this.fx - this.hx) * 0.3),
      (this.hz += (this.fz - this.hz) * 0.3));
    const perSize = 1 / Math.max(20, size);
    ((this.rx = this.fz * 0.24 + clamp((this.lz * 1.1 + this.az * 8) * perSize, -0.16, 0.2) * lean * (fighter.tilt ? 0.3 : 1)),
      (this.rz = -this.fx * 0.26 + clamp(-(this.lx * 2.6 + this.ax * 8) * perSize - this.turn * 0.35, -0.3, 0.3) * lean),
      (this.px = this.fx * 0.1),
      (this.pz = this.fz * 0.12),
      (this.py = -Math.min(0.05, Math.hypot(this.fx, this.fz) * 0.035)));
  }
  /** Pushes the spring, x to the side and z forward. */
  kick(x, z, power) {
    ((power *= this.k),
      (this.fx += x * power * 0.55),
      (this.fz += z * power * 0.55),
      (this.fvx += x * power * 0.22),
      (this.fvz += z * power * 0.22));
  }
}
// The clips of each attack style (taken in turn); STYLE_FALLBACK is the style to try next when a model has none of them.
const STYLE_CLIPS = {
    punch: ['punchR', 'punchL'],
    slash: ['slashR', 'slashL'],
    kick: ['kick'],
    bite: ['bite'],
    tail: ['tail'],
    headbutt: ['headbutt'],
    breath: ['breath'],
    cast: ['cast'],
    slam: ['slam'],
    summon: ['summon'],
    powerup: ['powerup'],
    guard: ['guard'],
  },
  STYLE_FALLBACK = {
    punch: 'slash',
    slash: 'punch',
    kick: 'headbutt',
    bite: 'headbutt',
    tail: 'slash',
    slam: 'headbutt',
    summon: 'powerup',
    powerup: 'summon',
    cast: 'breath',
    breath: 'cast',
  },
  // Styles that are not melee.
  RANGED = {
    breath: 1,
    cast: 1,
    summon: 1,
    powerup: 1,
    guard: 1,
  },
  // Clip phases by clip name, in clip time 0–1: [end of wind-up, contact, end of follow-through, (unused), can hold].
  DEFAULT_PHASES = {
    attack: [0.34, 0.46, 0.62, 0.8, true],
    attack2: [0.34, 0.46, 0.62, 0.8, true],
    shoot: [0.36, 0.46, 0.8, 0.9, true],
    roar: [0.36, 0.46, 0.8, 0.9, true],
    hurt: [0, 0.3, 0.5, 0.5, false],
    hurtHeavy: [0.02, 0.16, 0.4, 0.75, false],
  },
  // Clips blended under the actions.
  BASE_CLIPS = {
    idle: 1,
    walk: 1,
    run: 1,
    fly: 1,
  },
  // How fast an action clip fades in and out, per frame.
  FADE_IN = 1 / 5,
  FADE_OUT = 1 / 7,
  // Chain springs by kind: [stiffness, damping, gain]; SPRING_MOTION is used when MOTION is on.
  SPRING = {
    tail: [0.085, 0.2, 1.5],
    loose: [0.15, 0.26, 1.3],
    wing: [0.11, 0.32, 0.45],
  },
  SPRING_MOTION = {
    tail: [0.07, 0.15, 1.8],
    loose: [0.1, 0.16, 1.8],
    wing: [0.1, 0.26, 0.55],
  },
  tmpVecA = new THREE.Vector3(),
  tmpVecB = new THREE.Vector3(),
  tmpQuat = new THREE.Quaternion(),
  tmpMatrix = new THREE.Matrix4(),
  parentQuat = new THREE.Quaternion(),
  deltaQuat = new THREE.Quaternion(),
  tmpAxis = new THREE.Vector3(),
  // Exaggeration and hit stop (view3d/index.js sets on from the motion setting, else on unless the URL has nomotion): ex is how far
  // past the blended pose to push, stop the [least, most] hit-stop frames; mons.js reads squash.
  MOTION = {
    on: false,
    ex: 0.6,
    stop: [2, 7],
    squash: 1,
  };
/**
 * new Rig(root, clips, meta, scale): meta is the model's data: anim (it has real attack clips), phases, styles, live (look, flinch,
 * hands, hang, bob, wave and gains by chain kind), species (sprite, idleTicks, heavyAt, lightAt, mass) and gait (walk and run
 * stride). A 'flap' clip is made from the wing tracks of 'fly'. mons.js calls update() each frame.
 */
class Rig {
  constructor(root, clips, meta, scale = 1) {
    ((this.mixer = new THREE.AnimationMixer(root)), (this.A = {}));
    for (const clip of clips) {
      const action = this.mixer.clipAction(clip);
      (action.play(),
        action.setEffectiveWeight(0),
        (this.A[clip.name] = {
          a: action,
          d: clip.duration,
          w: 0,
          name: clip.name,
          base: !!BASE_CLIPS[clip.name],
        }));
    }
    ((this.made = !!meta.anim),
      (this.phases = meta.phases || {}),
      (this.styles = meta.styles || {}),
      (this.live = meta.live || {}),
      (this.sp = meta.species || {}));
    const gait = meta.gait,
      actions = this.A;
    ((this.gait =
      gait?.walk > 0 && gait?.run > 0 && actions.walk && actions.run
        ? {
            walk: gait.walk * scale,
            run: gait.run * scale,
          }
        : null),
      (this.fresh = true),
      (this.act = null),
      (this.alt = 0),
      (this.stop = 0),
      (this.force = null),
      (this.speed = 0),
      (this.running = false),
      (this.gaitPhase = 0),
      (this.runMix = 0),
      (this.stepRate = 0),
      (this.wWalk = 0),
      (this.wAir = 0),
      (this.clock = 0),
      (this.anim0 = null),
      (this.animT0 = 0),
      (this.serial0 = -1),
      (this.action0 = false),
      (this.dodge0 = false),
      (this.lookY = 0),
      (this.lookX = 0),
      (this.dashed = -1),
      (this.gap0 = null),
      (this.shake = 0),
      (this.sprite = meta.species?.sprite || null),
      (this.idleTicks = meta.species?.idleTicks || 0),
      (this.spCur = null),
      (this.spPrev = null),
      (this.spW = 0),
      (this.spOut = 0),
      (this.spLast = null),
      (this.spin = false),
      this.marks(root));
    const flyClip = clips.find((clip) => clip.name === 'fly');
    if (flyClip) {
      const wingBones = new Set();
      for (const chain of this.chains) chain.kind === 'wing' && chain.list[0].o.traverse((node) => wingBones.add(node.name));
      const tracks = wingBones.size
        ? flyClip.tracks.filter((track) => wingBones.has(THREE.PropertyBinding.parseTrackName(track.name).nodeName))
        : [];
      if (tracks.length) {
        const action = this.mixer.clipAction(new THREE.AnimationClip('flap', flyClip.duration, tracks));
        (action.play(),
          action.setEffectiveWeight(0),
          (this.A.flap = {
            a: action,
            d: flyClip.duration,
            w: 0,
            name: 'flap',
            base: true,
          }));
      }
    }
    ((this.wFlap = 0),
      (this.ex = []),
      root.traverse((node) => {
        node.isBone &&
          this.ex.push({
            o: node,
            b: new THREE.Quaternion(),
            c: node.quaternion.clone(),
          });
      }),
      (this.hold = 0),
      (this.holdGot = 0));
  }
  /** Poses the model. With MOTION on, pushes the pose past the blend without the excluded clips, by exaggeration. */
  mix(excluded, exaggeration) {
    const boneStates = this.ex,
      actions = this.A;
    if (!MOTION.on || !boneStates.length) {
      this.mixer.update(0);
      return;
    }
    for (let i = 0; i < boneStates.length; i++) boneStates[i].o.quaternion.copy(boneStates[i].c);
    if (exaggeration > 0.01) {
      let total = 0;
      for (const key in actions) {
        const entry = actions[key];
        ((entry.w0 = entry.a.getEffectiveWeight()), excluded(entry) || (total += entry.w0));
      }
      if (total > 0.02) {
        for (const key in actions) {
          const entry = actions[key];
          entry.a.setEffectiveWeight(excluded(entry) ? 0 : entry.w0 / total);
        }
        this.mixer.update(0);
        for (let i = 0; i < boneStates.length; i++) boneStates[i].b.copy(boneStates[i].o.quaternion);
        for (const key in actions) actions[key].a.setEffectiveWeight(actions[key].w0);
      } else exaggeration = 0;
    }
    this.mixer.update(0);
    for (let i = 0; i < boneStates.length; i++) boneStates[i].c.copy(boneStates[i].o.quaternion);
    if (exaggeration > 0.01)
      for (let i = 0; i < boneStates.length; i++)
        boneStates[i].o.quaternion.slerpQuaternions(boneStates[i].b, boneStates[i].c, 1 + exaggeration);
  }
  /** Whether this frame is a hit-stop frame; a hit taken or dealt starts some, more for bigger hits. */
  stopFor(feel) {
    if (!MOTION.on) return ((this.hold = 0), false);
    const impact = Math.max(feel.got, feel.dealt);
    if (impact >= 0.012 && !feel.gotMiss) {
      const [minStop, maxStop] = MOTION.stop,
        frames = Math.round(clamp(minStop + impact * 45, minStop, maxStop));
      frames > this.hold && ((this.hold = frames), (this.holdGot = feel.got >= 0 ? frames : 0));
    }
    return this.hold > 0 ? (this.hold--, this.holdGot > 0 && this.holdGot--, true) : false;
  }
  /**
   * Finds the bones the model marks in userData.pb: r is a role (hand, jaw, head, neck…), or c, k, l and i put the bone in chain c
   * of kind k and length l, at place i. Sets up their springs, hang, bob and wave from meta.live.
   */
  marks(root) {
    (root.updateMatrixWorld(true), (this.bones = []), (this.chains = []), (this.hands = []));
    const chainsById = new Map(),
      mark = (bone) => {
        const elements = tmpMatrix.copy(bone.parent.matrixWorld).elements,
          determinant =
            elements[0] * (elements[5] * elements[10] - elements[6] * elements[9]) -
            elements[4] * (elements[1] * elements[10] - elements[2] * elements[9]) +
            elements[8] * (elements[1] * elements[6] - elements[2] * elements[5]);
        return {
          o: bone,
          x: new THREE.Vector3(elements[0], elements[4], elements[8]).normalize(),
          y: new THREE.Vector3(elements[1], elements[5], elements[9]).normalize(),
          z: new THREE.Vector3(elements[2], elements[6], elements[10]).normalize(),
          sg: determinant < 0 ? -1 : 1,
          cx: 0,
          cy: 0,
          cz: 0,
          cw: 1,
          ox: 2,
          oy: 0,
          oz: 0,
          ow: 0,
        };
      };
    root.traverse((node) => {
      const tag = node.userData?.pb;
      if (!tag || !node.parent) return;
      if (tag.r === 'hand') {
        this.live.hands &&
          this.hands.push({
            ...mark(node),
            prev: new THREE.Quaternion(),
            a: new THREE.Vector3(),
            v: new THREE.Vector3(),
            n: new THREE.Vector3(),
            ph: this.hands.length * 2.1,
            init: 0,
          });
        return;
      }
      if (tag.r) {
        tag.r !== 'jaw' &&
          this.bones.push({
            ...mark(node),
            role: tag.r,
            n: tag.n || 1,
          });
        return;
      }
      let chain = chainsById.get(tag.c);
      (chain ||
        (chainsById.set(
          tag.c,
          (chain = {
            kind: tag.k,
            len: tag.l || 0,
            list: [],
            d: new THREE.Vector3(),
            r: new THREE.Vector3(),
          }),
        ),
        this.chains.push(chain)),
        (chain.list[tag.i] = Object.assign(mark(node), {
          ax: 0,
          ay: 0,
          az: 0,
          vx: 0,
          vy: 0,
          vz: 0,
        })));
    });
    for (const chain of this.chains) {
      if (((chain.list = chain.list.filter(Boolean)), !chain.list.length)) continue;
      const first = chain.list[0].o,
        last = chain.list[chain.list.length - 1].o,
        tip = chain.list.length > 1 ? last : last.children[0];
      (first.getWorldPosition(tmpVecA),
        tip ? tip.getWorldPosition(tmpVecB) : tmpVecB.copy(tmpVecA).add(tmpVecA.set(0, 0, -1)),
        first.getWorldPosition(tmpVecA),
        chain.d.copy(tmpVecB).sub(tmpVecA),
        chain.d.lengthSq() < 1e-12 && chain.d.set(0, 0, -1),
        chain.d.normalize());
      const spring = (MOTION.on ? SPRING_MOTION : SPRING)[chain.kind] || (MOTION.on ? SPRING_MOTION : SPRING).loose,
        liveGain = this.live[chain.kind] ?? 1;
      ((chain.k = spring[0] * (chain.len > 0.6 ? 0.75 : 1)),
        (chain.c = spring[1]),
        (chain.gain = ((spring[2] * liveGain) / Math.max(1, chain.list.length)) * (chain.list.length > 1 ? 1.5 : 1)),
        (chain.max = Math.min(MOTION.on ? 0.62 : 0.5, (MOTION.on ? 1.6 : 1.3) / chain.list.length)));
    }
    this.chains = this.chains.filter((chain) => chain.list.length);
    for (const hand of this.hands) {
      const child = hand.o.children[0];
      (hand.o.getWorldPosition(tmpVecA),
        child ? child.getWorldPosition(tmpVecB) : tmpVecB.copy(tmpVecA).add(new THREE.Vector3(0, 0, 1)),
        tmpVecB.sub(tmpVecA),
        hand.n.crossVectors(tmpVecB, new THREE.Vector3(0, 1, 0)),
        hand.n.lengthSq() < 1e-12 && hand.n.set(1, 0, 0),
        hand.o.parent.getWorldQuaternion(tmpQuat),
        hand.n.applyQuaternion(tmpQuat.invert()).normalize());
    }
    const hangs = this.live.hang || {};
    for (const chain of this.chains) {
      const name = chain.list[0].o.name || '';
      let amount = 0;
      for (const [pattern, value] of Object.entries(hangs)) new RegExp(pattern).test(name) && (amount = value);
      ((chain.hang = amount), amount && (chain.n = new THREE.Vector3().crossVectors(chain.d, new THREE.Vector3(0, 1, 0)).normalize()));
    }
    for (const [index, chain] of this.chains.entries()) {
      const name = chain.list[0].o.name || '';
      let amount = 0;
      for (const [pattern, value] of Object.entries(this.live.bob || {})) new RegExp(pattern).test(name) && (amount = value);
      if (!amount) continue;
      const up = Math.abs(chain.d.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      ((chain.bob = {
        a: amount,
        ph: index * 2.39,
        s: 0.035 + 0.008 * (index % 3),
        n: new THREE.Vector3().crossVectors(chain.d, up).normalize(),
      }),
        (chain.bob.n2 = new THREE.Vector3().crossVectors(chain.d, chain.bob.n).normalize()));
    }
    const waves = this.live.wave || {};
    for (const chain of this.chains) {
      const name = chain.list[0].o.name || '';
      let settings = null;
      for (const [pattern, value] of Object.entries(waves)) new RegExp(pattern).test(name) && (settings = value);
      if (!settings) continue;
      const links = chain.list.length,
        span = 2 * Math.PI * (settings.waves ?? 1.5);
      chain.wave = {
        a: ((settings.amp ?? 0.12) * span * span) / links,
        k: span / links,
        s: settings.speed ?? 0.09,
        lag: settings.lag ?? 1.6,
        tw: settings.twist ?? 0.3,
        ph: Math.random() * 6.3,
        h: new Float32Array(3 * 64),
        hi: 0,
      };
      const up = Math.abs(chain.d.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      ((chain.n = chain.n || new THREE.Vector3().crossVectors(chain.d, up).normalize()),
        (chain.n2 = new THREE.Vector3().crossVectors(chain.d, chain.n).normalize()),
        (chain.max = Math.max(chain.max, 0.35)));
    }
  }
  /** The clip for an attack style (variant picks among its clips). */
  clipFor(style, variant) {
    const actions = this.A;
    let way = this.styles[style] || style;
    for (let tries = 0; tries < 3 && way; tries++, way = STYLE_FALLBACK[way]) {
      const names = STYLE_CLIPS[way];
      if (!names) break;
      const available = names.filter((name) => actions[name]);
      if (available.length) return available[variant % available.length];
    }
    return (RANGED[this.styles[style] || style] ? ['shoot', 'roar', 'attack'] : ['attack', 'shoot']).find((name) => actions[name]) || null;
  }
  /** Starts a clip as the current action. */
  play(name, kind, start, phase) {
    const clip = name && this.A[name];
    return clip
      ? (this.act = {
          r: clip,
          name: name,
          kind: kind,
          u: start,
          phase: phase,
          P: this.phases[name] || DEFAULT_PHASES[name] || DEFAULT_PHASES.attack,
          wt: 1,
          held: 0,
          serial: this.serial0,
          way: null,
          rewind: 0,
        })
      : null;
  }
  /** Starts an attack: the move's 'sig:' clip, or one for its style. */
  begin(style, kind, phase, moveName) {
    const signature = moveName && this.A['sig:' + moveName] ? 'sig:' + moveName : null,
      name = signature || this.clipFor(style, this.alt++),
      act = this.play(name, kind, 0, phase);
    return act
      ? ((act.way = style),
        (act.sig = signature),
        (act.melee = !RANGED[this.styles[style] || style]),
        phase === 'go' && (act.u = act.P[0] * 0.55),
        act)
      : null;
  }
  /** A second strike of the same attack: the next clip, or the same one wound back. */
  again() {
    const act = this.act;
    if (!act || act.phase === 'wind' || act.u < act.P[1] + 0.03) return;
    const nextName = act.sig
      ? this.A[act.sig + '/2']
        ? act.name === act.sig
          ? act.sig + '/2'
          : act.sig
        : act.name
      : this.clipFor(act.way, this.alt++);
    if (nextName && nextName !== act.name) {
      const serial = act.serial,
        kind = act.kind,
        way = act.way,
        signature = act.sig,
        nextAct = this.play(nextName, kind, 0, 'go');
      ((nextAct.serial = serial),
        (nextAct.way = way),
        (nextAct.sig = signature),
        (nextAct.melee = act.melee),
        (nextAct.u = nextAct.P[0] + (nextAct.P[1] - nextAct.P[0]) * 0.4));
    } else ((act.phase = 'go'), (act.rewind = 2), (act.held = 0), (act.wt = 1));
  }
  /** Plays the hurt (or hurtHeavy) clip, unless one at least as heavy has just started. */
  hurt(heavy) {
    const actions = this.A,
      act = this.act,
      name = heavy && actions.hurtHeavy ? 'hurtHeavy' : actions.hurt ? 'hurt' : actions.hurtHeavy ? 'hurtHeavy' : null;
    name &&
      ((act && act.kind === 'hurt' && act.u < 0.45 && (act.name === 'hurtHeavy' || name !== 'hurtHeavy')) ||
        this.play(name, 'hurt', 0, 'go'));
  }
  /** Where the 2D sprite animation is: [frame, fraction, frames, looping, wrapped, hold frame]. */
  spriteFrame(fighter, smoothLast = false) {
    const anim = fighter.anim_(fighter.anim),
      durations = anim?.durations;
    if (!durations || !durations.length) return [0, 0, 1, false];
    const frames = durations.length,
      opts = fighter.animOpts || {};
    if (fighter.freezeFrame != null) return [Math.min(fighter.freezeFrame, frames - 1), 0, frames, false];
    let time = fighter.animT,
      holdFrame = -1,
      wrapped = false,
      holdTo = -1;
    if (opts.loop) ((wrapped = time >= anim.total), (time = ((time % anim.total) + anim.total) % anim.total));
    else if (fighter.holding) {
      let holdStart = 0,
        holdEnd = 0;
      for (let frame = 0; frame < frames; frame++)
        (frame < opts.holdFrom && (holdStart += durations[frame]), frame <= opts.holdTo && (holdEnd += durations[frame]));
      (time >= holdEnd &&
        holdEnd > holdStart &&
        ((time = holdStart + ((time - holdStart) % (holdEnd - holdStart))), (wrapped = true), (holdTo = opts.holdTo)),
        (holdFrame = opts.holdTo));
    } else time = Math.min(time, anim.total - 1);
    let start = 0;
    for (let frame = 0; frame < frames; frame++) {
      if (time < start + durations[frame]) {
        const still = frame === holdFrame || (!smoothLast && !opts.loop && frame === frames - 1);
        return [frame, still ? 0 : (time - start) / durations[frame], frames, !!opts.loop, wrapped, holdTo];
      }
      start += durations[frame];
    }
    return [frames - 1, 0, frames, false];
  }
  /** update() for models whose clips follow the 2D sprite animation ('sp:' clips). */
  spriteUpdate(fighter, feel, scale, speed, frozen, fresh) {
    const actions = this.A,
      gait = this.gait,
      anim = fighter.anim_(fighter.anim),
      animName = (anim?.file || fighter.anim || 'Idle').replace('-Anim.png', ''),
      idleName = this.sprite.Idle || 'Idle',
      airborne = !!actions.fly && (fighter.flying || (AIR_ANIM.test(animName) && (fighter.z || 0) > 4)),
      plain = animName === idleName || animName === (this.sprite.Walk || 'Walk') || AIR_ANIM.test(animName),
      flapping = !!actions.flap && !airborne && AIR_ANIM.test(animName) && !fighter.fainted;
    frozen || this.clock++;
    let clip = null,
      progress = 0;
    if (((this.spCalm = 0), fighter.fainted && actions.faint))
      ((clip = actions.faint), (progress = this.faintHold ? 0 : clamp01((fighter.faintT ?? fighter.animT) / 50)));
    else if ((fighter.dodge || feel.dash) && (actions.dodgeL || actions.dodgeR)) {
      if (!this.dg) {
        let left;
        if (fighter.dodge) {
          const cos = Math.cos(fighter.dodge.a),
            sin = Math.sin(fighter.dodge.a);
          left = cos * Math.cos(feel.yaw) - sin * Math.sin(feel.yaw) > 0;
        } else left = feel.rawX > 0.3 ? true : feel.rawX < -0.3 ? false : this.clock % 2 === 0;
        ((this.dg = {
          r: actions[left ? 'dodgeL' : 'dodgeR'] || actions.dodgeL || actions.dodgeR,
          t0: fighter.dodge ? fighter.dodge.t + 1 : 13,
          n: 0,
        }),
          feel.kick(left ? 0.5 : -0.5, 0, 0.5));
      }
      ((clip = this.dg.r),
        this.dg.n++,
        (progress = fighter.dodge ? clamp01(1 - fighter.dodge.t / this.dg.t0) : clamp01(this.dg.n / this.dg.t0)));
    } else if (!plain && actions['sp:' + animName]) {
      clip = actions['sp:' + animName];
      const [frame, fraction, frames, looping, wrapped, holdTo] = this.spriteFrame(fighter, true);
      progress = (frame + fraction) / frames;
      const history = (this.pp ||= {
          cur: null,
          h: [],
          hold: -1,
          ser: -1,
        }),
        serial = fighter.actionSerial || 0,
        position = frame + fraction;
      if (
        ((history.cur !== clip || history.ser !== serial || (history.h.length && position < Math.min(...history.h) - 2)) &&
          ((history.cur = clip), (history.ser = serial), (history.h.length = 0), (history.hold = -1)),
        frozen || (history.h.push(position), history.h.length > 8 && history.h.shift()),
        !looping && history.h.length >= 4)
      ) {
        let turns = 0,
          lastSign = 0,
          lowest = frames,
          highest = -1;
        for (let i = 0; i < history.h.length; i++) {
          const value = history.h[i];
          if (((lowest = Math.min(lowest, value)), (highest = Math.max(highest, value)), i)) {
            const sign = Math.sign(value - history.h[i - 1]);
            (sign && lastSign && sign !== lastSign && turns++, sign && (lastSign = sign));
          }
        }
        turns >= 2 && highest - lowest <= 2.5 && (history.hold = Math.max(history.hold, highest));
      }
      if (
        (history.hold >= 0 && !looping && (position <= history.hold ? (progress = history.hold / frames) : (history.hold = -1)),
        (this.spCalm = 0),
        wrapped && !/Rotate|Twirl|Spin|Swing/.test(animName) && kindOf(animName) !== 'walk')
      )
        if (holdTo >= 0) progress = holdTo / frames;
        else {
          const total = Math.max(1, anim?.total || 1),
            calm = Math.min(1, total / 40);
          ((progress = ((total + (fighter.animT - total) * calm) % total) / total), (this.spCalm = 1));
        }
      if (kindOf(animName) === 'hurt' && ((fighter.stagger || 0) > 24 || this.holdOf === clip) && !fighter.fainted) {
        this.holdOf !== clip && ((this.holdOf = clip), (this.holdT = 0));
        const ticks = frozen ? this.holdT : ++this.holdT,
          ramp = clamp01(ticks / 14);
        progress = 0.4 * smoothstep(ramp) + (ramp >= 1 ? 0.03 * Math.sin((ticks - 14) * 0.07) : 0);
      } else this.holdOf = null;
    }
    if (clip !== this.spCur) {
      const previous = this.spCur || (this.spOut > 0.05 ? this.spLast : null),
        weight = this.spCur ? this.spW : this.spOut;
      (clip &&
        previous &&
        previous !== clip &&
        weight > 0.05 &&
        ((this.spPrev = previous), (this.spPrevW = weight), (this.spPrevT = previous.a.time)),
        (this.spCur = clip),
        (this.spW = clip ? 0 : this.spW));
    }
    (!fighter.dodge && !feel.dash && (this.dg = null),
      frozen ||
        (clip ? (this.spW = Math.min(1, this.spW + (fresh ? 1 : 0.34))) : (this.spOut = Math.max(0, (this.spOut ?? 0) - 0.2)),
        this.spPrev && ((this.spPrevW -= 0.34), this.spPrevW <= 0 && (this.spPrev = null))),
      clip && ((this.spOut = this.spW), (this.spLast = clip), frozen || (clip.a.time = Math.min(0.9999, progress) * clip.d)));
    const fading = clip ? null : this.spOut > 0 ? this.spLast : null,
      windDamp =
        clip && !fighter.dodge && !fighter.fainted && kindOf(animName) === 'wind' ? 1 - 0.5 * clamp01((this.speed - 1.2) / 0.8) : 1;
    this.spDamp = (this.spDamp ?? 1) + ((clip && this.spCalm ? 0.7 : 1) - (this.spDamp ?? 1)) * 0.1;
    const spriteWeight = (clip ? this.spW : fading ? this.spOut : 0) * windDamp * this.spDamp,
      prevWeight = this.spPrev && this.spPrev !== clip ? Math.min(this.spPrevW, 1 - spriteWeight) : 0;
    ((this.act = clip
      ? {
          name: clip.name,
          kind: fighter.fainted ? 'faint' : fighter.dodge || feel.dash ? 'dodge' : 'sprite',
          u: progress,
          phase: '',
          r: clip,
        }
      : null),
      (this.spin = !!clip && /Rotate|Twirl|Spin|Swing/.test(animName)),
      (this.speed += (Math.min(speed, 6) - this.speed) * 0.2),
      (this.running = this.speed > (this.running ? 1.05 : 1.5)));
    const walking = !!gait && !airborne && this.speed > 0.06 && !fighter.fainted;
    if (walking) {
      const walkLength = gait.walk * scale,
        runLength = gait.run * scale,
        runShare = smoothstep(clamp01(((this.speed * 60) / walkLength - 2.4) / 1.1));
      ((this.runMix = fresh ? runShare : this.runMix + (runShare - this.runMix) * 0.12),
        (this.stepRate = fresh ? Math.min(speed, 6) : this.stepRate + (Math.min(speed, 6) - this.stepRate) * 0.5),
        frozen ||
          (this.gaitPhase =
            (this.gaitPhase + Math.min(0.07, Math.max(0.01, this.stepRate / (walkLength + (runLength - walkLength) * this.runMix)))) % 1));
    }
    const walkTarget = gait && walking ? clamp01((this.speed - 0.06) / 0.3) : 0;
    ((this.wWalk = fresh ? walkTarget : this.wWalk + clamp(walkTarget - this.wWalk, -0.14, 0.2)),
      (this.wAir = fresh ? +airborne : this.wAir + clamp(+airborne - this.wAir, -0.12, 0.12)),
      (this.wFlap = fresh ? +flapping : this.wFlap + clamp(+flapping - this.wFlap, -0.12, 0.12)));
    const idleClip = actions['sp:' + idleName];
    if (idleClip && !frozen) {
      let phase;
      if (this.idleTicks) phase = (this.clock % this.idleTicks) / this.idleTicks;
      else if (animName === idleName && !fighter.fainted) {
        const [frame, fraction, frames] = this.spriteFrame(fighter);
        phase = (frame + fraction) / frames;
      } else {
        const idleAnim = fighter.anim_('Idle'),
          durations = idleAnim?.durations || [30],
          total = durations.reduce((sum, duration) => sum + duration, 0);
        let time = this.clock % total,
          index = 0;
        for (; index < durations.length - 1 && time >= durations[index];) time -= durations[index++];
        phase = (index + time / durations[index]) / durations.length;
      }
      idleClip.a.time = Math.min(0.9999, phase) * idleClip.d;
    }
    const rest = Math.max(0, 1 - spriteWeight - prevWeight),
      air = actions.fly ? this.wAir : 0,
      ground = (1 - air) * this.wWalk,
      runBlend = gait ? this.runMix : 0,
      runWeight = actions.run ? ground * runBlend : 0,
      walkWeight = actions.walk ? ground - runWeight : 0,
      idleWeight = Math.max(0, 1 - air - runWeight - walkWeight);
    for (const key in actions) actions[key].w = 0;
    (actions.fly && ((actions.fly.w = air * rest), (actions.fly.a.time = (this.clock / 60) % actions.fly.d)),
      actions.flap && ((actions.flap.w = this.wFlap * 3 * rest), (actions.flap.a.time = (this.clock / 60) % actions.flap.d)),
      actions.run && ((actions.run.w = runWeight * rest), (actions.run.a.time = this.gaitPhase * actions.run.d)),
      actions.walk && ((actions.walk.w = walkWeight * rest), (actions.walk.a.time = this.gaitPhase * actions.walk.d)),
      idleClip && (idleClip.w += idleWeight * rest));
    const active = clip || fading;
    (active && (active.w += spriteWeight), prevWeight > 0 && ((this.spPrev.w += prevWeight), (this.spPrev.a.time = this.spPrevT)));
    for (const key in actions) actions[key].a.setEffectiveWeight(actions[key].w);
    const previousClip = prevWeight > 0 ? this.spPrev : null;
    (this.mix(
      (entry) => entry === active || entry === previousClip,
      fighter.fainted ? 0 : MOTION.ex * Math.min(1, spriteWeight + prevWeight),
    ),
      (this.bones.length || this.chains.length || this.hands.length) && this.onTop(fighter, feel, scale, frozen));
  }
  /**
   * Picks and advances the action (guard, dodge, move wind-up and strike, hurt, faint, or the 2D animation's kind), blends it
   * over idle, walk, run, fly and flap, then moves the marked bones (onTop). frame is not used.
   */
  update(fighter, frame, feel, scale, speed) {
    const stopped = this.stopFor(feel);
    if (this.sprite && !this.force) {
      const first = this.fresh;
      return ((this.fresh = false), this.spriteUpdate(fighter, feel, scale, speed, fighter.frozen > 0 || stopped, first));
    }
    const actions = this.A,
      gait = this.gait,
      animName = fighter.anim || 'Idle',
      anim = fighter.anim_(animName),
      length = Math.max(1, anim?.total || 30),
      kind = fighter.fainted ? 'faint' : kindOf(animName),
      restarted = animName !== this.anim0 || (fighter.animT < 1.5 && this.animT0 > 3);
    ((this.anim0 = animName), (this.animT0 = fighter.animT));
    const serial = fighter.actionSerial || 0,
      acting = !!fighter.action,
      newAction = acting && (serial !== this.serial0 || !this.action0);
    ((this.serial0 = serial), (this.action0 = acting));
    const frozen = fighter.frozen > 0 || stopped,
      fresh = this.fresh;
    ((this.fresh = false), frozen || this.clock++);
    let act = this.act;
    if (this.force) {
      const clip = actions[this.force.name];
      ((act = this.act =
        clip ? (act && act.r === clip && act.kind === 'forced' ? act : this.play(this.force.name, 'forced', 0, 'forced')) : null),
        act && ((act.u = this.force.u), (act.wt = 1)));
    } else if (fighter.fainted)
      (!act || act.kind !== 'faint') &&
        (act = this.play(actions.faint ? 'faint' : actions.hurt ? 'hurt' : null, 'faint', 0, 'faint') || act);
    else if (this.made) {
      if ((act && act.kind === 'faint' && (act = this.act = null), fighter.guarding))
        (!act || act.kind !== 'guard') && (act = this.begin('guard', 'guard', 'go'));
      else if (fighter.dodge && !this.dodge0) {
        const cos = Math.cos(fighter.dodge.a),
          sin = Math.sin(fighter.dodge.a),
          left = cos * Math.cos(feel.yaw) - sin * Math.sin(feel.yaw) > 0,
          name = left ? 'dodgeL' : 'dodgeR';
        (actions[name] && (act = this.play(name, 'dodge', 0, 'plain')), feel.kick(left ? 0.5 : -0.5, 0, 0.5));
      } else if (newAction && fighter.actionIsMove && fighter.lastMove)
        act =
          this.begin(this.styles['#' + fighter.lastMove.name] || styleOf(fighter.lastMove), 'move', 'wind', fighter.lastMove.name) || act;
      else if (restarted && (kind === 'attack' || kind === 'shoot') && !(act && act.kind === 'guard'))
        act && act.kind === 'move' && acting && act.serial === serial
          ? act.phase !== 'wind' && this.again()
          : acting && fighter.actionIsMove && fighter.lastMove
            ? (act =
                this.begin(this.styles['#' + fighter.lastMove.name] || styleOf(fighter.lastMove), 'move', 'go', fighter.lastMove.name) ||
                act)
            : (act = this.begin(kind === 'shoot' ? 'cast' : 'basic', 'basic', 'go') || act);
      else if (
        acting &&
        !fighter.actionIsMove &&
        this.dashed !== serial &&
        !act &&
        ((Math.abs(feel.rawX) > 2.6 && Math.abs(feel.rawX) > Math.abs(feel.rawZ) * 0.8) || feel.dash)
      ) {
        this.dashed = serial;
        const name = feel.rawX > 0.3 ? 'dodgeL' : feel.rawX < -0.3 ? 'dodgeR' : this.alt++ % 2 ? 'dodgeL' : 'dodgeR';
        actions[name] && (act = this.play(name, 'dodge', 0, 'plain'));
      }
      if (((this.dodge0 = !!fighter.dodge), (act = this.act), act && act.kind === 'move' && act.phase === 'wind')) {
        const striking = kind === 'attack' || kind === 'shoot',
          opponent = fighter.opp;
        let close = false,
          closing = 0;
        if (opponent && !opponent.hidden) {
          const gap = Math.hypot(opponent.x - fighter.x, opponent.y - fighter.y) - (fighter.radius || 12) - (opponent.radius || 12);
          ((closing = this.gap0 == null ? 0 : this.gap0 - gap), (this.gap0 = gap), (close = gap <= 7 + Math.max(0, closing) * 4));
        } else this.gap0 = null;
        if ((striking && (act.struck = (act.struck || 0) + 1), !act.melee)) striking && (act.phase = 'go');
        else if (striking) {
          let untilHit = 0;
          if (anim?.hit != null && anim.durations) {
            for (let i = 0; i < anim.hit && i < anim.durations.length; i++) untilHit += anim.durations[i];
            untilHit -= fighter.animT;
          }
          (fighter.animOpts?.holdFrom != null ? close || act.struck > 45 : untilHit <= 4 || close) && (act.phase = 'go');
        } else close && closing > 0.8 && (act.phase = 'go');
      } else this.gap0 = null;
      if (feel.got >= 0 && !(acting && fighter.actionIsMove) && !fighter.guarding) {
        const species = this.sp,
          heavy = feel.got >= (species.heavyAt ?? 0.1) || fighter.stagger >= ((species.mass || 1) > 1.3 ? 34 : 20);
        (heavy || feel.got >= (species.lightAt ?? 0.025) || fighter.stagger > 0) && this.hurt(heavy);
      } else restarted && kind === 'hurt' && !acting && !(this.act && this.act.kind === 'hurt') && this.hurt(fighter.stagger >= 20);
      ((act = this.act),
        feel.dealt >= 0 && act && (act.kind === 'move' || act.kind === 'basic')
          ? (act.phase === 'wind' || (act.phase === 'go' && act.u < act.P[1])
              ? ((act.phase = 'go'), (act.u = act.P[1]), (act.r.w = Math.max(act.r.w, 0.75)), (this.stop = feel.dealt >= 0.08 ? 3 : 2))
              : act.u < act.P[1] + 0.03
                ? (this.stop = feel.dealt >= 0.08 ? 3 : 2)
                : this.again(),
            (act = this.act))
          : feel.dealt >= 0 &&
            !act &&
            acting &&
            fighter.actionIsMove &&
            fighter.lastMove &&
            ((act = this.begin(this.styles['#' + fighter.lastMove.name] || styleOf(fighter.lastMove), 'move', 'go', fighter.lastMove.name)),
            act && (act.melee ? ((act.u = act.P[1]), (this.stop = 2)) : (act = this.act = null))));
    } else {
      const name =
        kind === 'attack'
          ? actions.attack
            ? 'attack'
            : null
          : kind === 'shoot' || kind === 'wind'
            ? actions.shoot
              ? 'shoot'
              : actions.roar
                ? 'roar'
                : actions.attack
                  ? 'attack'
                  : null
            : kind === 'hurt' && actions.hurt
              ? 'hurt'
              : null;
      name
        ? (!act || act.name !== name || act.phase === 'drop') && (act = this.play(name, 'sprite', 0, 'sprite'))
        : act && (act.phase = 'drop');
    }
    if (act && !frozen) {
      const [windEnd, contact, followEnd, , holdable] = act.P,
        step = 1 / (act.r.d * 60),
        slowHold = !!holdable && followEnd - contact >= 0.2,
        holdStep = 0.1 / 13,
        holding =
          act.kind === 'guard'
            ? !!fighter.guarding
            : acting && (act.kind === 'basic' ? kind === 'attack' || kind === 'shoot' : act.serial === serial);
      if (act.kind !== 'forced') {
        if (act.kind === 'faint') ((act.u = this.faintHold ? 0 : clamp01((fighter.faintT ?? fighter.animT) / 50)), (act.wt = 1));
        else if (act.kind === 'sprite') {
          const looping = !!fighter.animOpts?.loop;
          let time = fighter.animT;
          if (!looping) {
            const history = (this.fl ||= {
              h: [],
              hold: -1,
              ser: -1,
            });
            if (
              ((history.ser !== serial || history.a !== act || (history.h.length && time < Math.min(...history.h) - 8)) &&
                ((history.ser = serial), (history.a = act), (history.h.length = 0), (history.hold = -1)),
              history.h.push(time),
              history.h.length > 8 && history.h.shift(),
              history.h.length >= 4)
            ) {
              let turns = 0,
                lastSign = 0,
                lowest = 1e9,
                highest = -1;
              for (let i = 0; i < history.h.length; i++) {
                const value = history.h[i];
                if (((lowest = Math.min(lowest, value)), (highest = Math.max(highest, value)), i)) {
                  const sign = Math.sign(value - history.h[i - 1]);
                  (sign && lastSign && sign !== lastSign && turns++, sign && (lastSign = sign));
                }
              }
              turns >= 2 && highest - lowest <= 8 && (history.hold = Math.max(history.hold, highest));
            }
            history.hold >= 0 && (time <= history.hold ? (time = history.hold) : (history.hold = -1));
          }
          const progress = looping ? (time % length) / length : clamp01(time / length);
          ((act.u = progress), (act.wt = 1));
          const hitAt = MOTION.on && !looping && (kind === 'attack' || kind === 'shoot') ? hitPoint(anim) : null;
          if (hitAt && progress < hitAt) {
            const share = progress / hitAt;
            act.u =
              hitAt *
              (share < 0.42
                ? 0.62 * (1 - (1 - share / 0.42) ** 2)
                : share < 0.86
                  ? 0.62 + (0.25 * (share - 0.42)) / 0.44
                  : 0.87 + 0.13 * smoothstep((share - 0.86) / 0.14));
          }
        } else if (this.stop > 0 && act.kind !== 'hurt') this.stop--;
        else if (act.rewind > 0) (act.rewind--, (act.u += (windEnd + (contact - windEnd) * 0.2 - act.u) * 0.65));
        else if (act.phase === 'wind')
          ((act.u = Math.min(windEnd, act.u + windEnd / 12)),
            act.held++,
            (act.wt = feel.speed > 0.9 ? 0.55 : 1),
            holding ? act.held > 200 && (act.phase = 'out') : (act.phase = 'drop'));
        else if (act.phase === 'go')
          ((act.wt = 1),
            act.u < windEnd - 0.02
              ? (act.u = Math.min(windEnd, act.u + windEnd / 3))
              : act.u < contact
                ? (act.u = Math.min(contact, act.u + (contact - windEnd) / 3))
                : ((act.u += slowHold ? holdStep : step * 1.5),
                  act.u >= followEnd && ((act.phase = holdable && holding ? 'hold' : 'out'), (act.held = 0))));
        else if (act.phase === 'hold')
          (act.held++,
            slowHold && (act.u = followEnd - 0.1 + ((act.u - (followEnd - 0.1) + holdStep) % 0.1)),
            (!holding || act.held > (slowHold ? 300 : 2)) && (act.phase = 'out'));
        else if (act.phase === 'out' || act.phase === 'plain') {
          act.u += step * (act.phase === 'out' ? 1.1 : act.kind === 'dodge' ? 1.5 : 1);
          const fadeFrom = holdable && act.phase === 'out' ? followEnd : 0.82;
          ((act.wt = 1 - smoothstep(clamp01(((act.u - fadeFrom) / (1 - fadeFrom)) * 1.1))), act.u >= 1 && (act = this.act = null));
        }
      }
      act && act.phase === 'drop' && ((act.wt = 0), act.r.w < 0.03 && (act = this.act = null));
    }
    act && (act.r.a.time = clamp(act.u, 0, 0.999) * act.r.d);
    const shakeTarget =
      act && act.P[4] && act.P[2] - act.P[1] >= 0.2 && !frozen && (act.phase === 'hold' || (act.phase === 'go' && act.u >= act.P[1]))
        ? act.kind === 'guard'
          ? 0.5
          : 1
        : 0;
    ((this.shake += (shakeTarget - this.shake) * 0.3),
      (this.speed += (Math.min(speed, 6) - this.speed) * 0.2),
      (this.running = this.speed > (this.running ? 1.05 : 1.5)));
    const airborne = !!actions.fly && (fighter.flying || (AIR_ANIM.test(animName) && (fighter.z || 0) > 4)),
      walking = !!gait && !airborne && this.speed > 0.06 && !fighter.fainted,
      flapping = !!actions.flap && !airborne && AIR_ANIM.test(animName) && !fighter.fainted;
    if (walking) {
      const walkLength = gait.walk * scale,
        runLength = gait.run * scale,
        runShare = smoothstep(clamp01(((this.speed * 60) / walkLength - 2.4) / 1.1));
      ((this.runMix = fresh ? runShare : this.runMix + (runShare - this.runMix) * 0.12),
        (this.stepRate = fresh ? Math.min(speed, 6) : this.stepRate + (Math.min(speed, 6) - this.stepRate) * 0.5),
        frozen ||
          (this.gaitPhase =
            (this.gaitPhase + Math.min(0.07, Math.max(0.01, this.stepRate / (walkLength + (runLength - walkLength) * this.runMix)))) % 1));
    }
    const walkTarget = gait ? (walking ? clamp01((this.speed - 0.06) / 0.3) : 0) : kind === 'walk' && !airborne ? 1 : 0;
    ((this.wWalk = fresh ? walkTarget : this.wWalk + clamp(walkTarget - this.wWalk, -0.14, 0.2)),
      (this.wAir = fresh ? +airborne : this.wAir + clamp(+airborne - this.wAir, -0.12, 0.12)),
      (this.wFlap = fresh ? +flapping : this.wFlap + clamp(+flapping - this.wFlap, -0.12, 0.12)));
    let total = 0;
    for (const key in actions) {
      const entry = actions[key];
      if (entry.base) continue;
      const target = act && act.r === entry ? act.wt : 0,
        rise = MOTION.on && act && act.r === entry && (act.kind === 'sprite' || act.kind === 'hurt') ? 0.5 : FADE_IN;
      ((entry.w = fresh ? target : entry.w + clamp(target - entry.w, -FADE_OUT, rise)),
        entry.w < 0.004 && target === 0 && (entry.w = 0),
        (total += entry.w));
    }
    const norm = total > 1 ? 1 / total : 1,
      rest = Math.max(0, 1 - total * norm);
    for (const key in actions) {
      const entry = actions[key];
      entry.base || entry.a.setEffectiveWeight(entry.w * norm);
    }
    const air = actions.fly ? this.wAir : 0,
      ground = (1 - air) * this.wWalk,
      runBlend = gait ? this.runMix : this.running && actions.run ? 1 : 0,
      runWeight = actions.run ? ground * runBlend : 0,
      walkWeight = actions.walk ? ground - runWeight : 0,
      idleWeight = Math.max(0, 1 - air - runWeight - walkWeight);
    (actions.fly && (actions.fly.a.setEffectiveWeight(air * rest), (actions.fly.a.time = (this.clock / 60) % actions.fly.d)),
      actions.flap &&
        (actions.flap.a.setEffectiveWeight(this.wFlap * 3 * rest), (actions.flap.a.time = (this.clock / 60) % actions.flap.d)),
      actions.run &&
        (actions.run.a.setEffectiveWeight(runWeight * rest),
        (actions.run.a.time = gait ? this.gaitPhase * actions.run.d : ((this.clock / 60) * 1.25) % actions.run.d)),
      actions.walk &&
        (actions.walk.a.setEffectiveWeight(walkWeight * rest),
        (actions.walk.a.time = gait ? this.gaitPhase * actions.walk.d : ((this.clock / 60) * 1.25) % actions.walk.d)),
      actions.idle && (actions.idle.a.setEffectiveWeight(idleWeight * rest), (actions.idle.a.time = (this.clock / 60) % actions.idle.d)),
      this.mix((entry) => !entry.base, act && act.kind !== 'faint' ? MOTION.ex * Math.min(1, total * norm) : 0),
      (this.bones.length || this.chains.length || this.hands.length) && this.onTop(fighter, feel, scale, frozen));
  }
  /** Moves the marked bones on top of the clips: look and flinch, chain springs with hang, bob and wave, hand lag. */
  onTop(fighter, feel, scale, frozen) {
    const act = this.act,
      opponent = fighter.opp,
      noLook =
        fighter.fainted ||
        this.spin ||
        (act && (act.name === 'tail' || act.kind === 'faint' || act.kind === 'dodge' || act.name === 'hurtHeavy'));
    let lookYaw = 0,
      lookPitch = 0;
    if (opponent && !opponent.fainted && !opponent.hidden && !noLook) {
      const dx = opponent.x - fighter.x,
        dy = opponent.y - fighter.y,
        distance = Math.hypot(dx, dy);
      distance > 6 &&
        ((lookYaw = clamp(wrapAngle(Math.PI / 2 - Math.atan2(dy, dx) - feel.yaw), -0.95, 0.95)),
        (lookPitch = clamp(-Math.atan2((opponent.z || 0) - (fighter.z || 0), distance), -0.45, 0.3)));
    }
    const lookGain = this.live.look ?? 0.75;
    ((this.lookY += (lookYaw * lookGain - this.lookY) * 0.16), (this.lookX += (lookPitch * lookGain - this.lookX) * 0.16));
    const jitter = this.shake > 0.02 ? Math.sin(this.clock * 2.1) * 0.014 * this.shake : 0,
      wobble = this.shake > 0.02 ? 0.07 * this.shake : 0,
      flinch = this.live.flinch ?? 1,
      pushZ = feel.hz * flinch,
      pushX = feel.hx * flinch,
      rawPushZ = feel.fz * flinch,
      rawPushX = feel.fx * flinch;
    for (let i = 0; i < this.bones.length; i++) {
      const bone = this.bones[i],
        links = bone.n,
        isHead = bone.role === 'head',
        isNeck = bone.role === 'neck',
        lookShare = isHead ? 0.5 : isNeck ? 0.3 : 0.2,
        pitch = isHead ? pushZ * 0.34 : isNeck ? pushZ * 0.22 : rawPushZ * 0.16,
        roll = isHead ? pushX * 0.28 : isNeck ? pushX * 0.18 : rawPushX * 0.14;
      (this.clean(bone),
        this.turn(bone, (this.lookX * lookShare + pitch) / links, (this.lookY * lookShare) / links, (isNeck ? 0 : jitter) - roll / links));
    }
    const perSize = 1 / Math.max(20, scale),
      swingX = -(feel.ax * 13 + feel.lx * 3.2) * perSize + feel.fvx * 1.6,
      swingY = -(feel.ay * 13 + feel.vy * 3.2) * perSize,
      swingZ = -(feel.az * 13 + feel.lz * 3.2) * perSize + feel.fvz * 1.6,
      twist = feel.turn * 1.15;
    for (let i = 0; i < this.chains.length; i++) {
      const chain = this.chains[i],
        dir = chain.d,
        up = dir.y,
        chainSwingY = chain.hang ? swingY - 0.2 * chain.hang : swingY;
      let torqueX = dir.y * swingZ - dir.z * chainSwingY + twist * dir.x * up,
        torqueY = dir.z * swingX - dir.x * swingZ - twist * (1 - up * up),
        torqueZ = dir.x * chainSwingY - dir.y * swingX + twist * dir.z * up;
      const torque = Math.hypot(torqueX, torqueY, torqueZ);
      if (torque > 0.6) {
        const cap = 0.6 / torque;
        ((torqueX *= cap), (torqueY *= cap), (torqueZ *= cap));
      }
      let targetX = torqueX * chain.gain,
        targetY = torqueY * chain.gain,
        targetZ = torqueZ * chain.gain;
      wobble && ((targetX += Math.sin(this.clock * 0.45 + i * 1.7) * wobble), (targetY += Math.cos(this.clock * 0.39 + i * 2.3) * wobble));
      const wave = chain.wave;
      wave &&
        !frozen &&
        ((wave.hi = (wave.hi + 1) & 63),
        (wave.h[3 * wave.hi] = targetX),
        (wave.h[3 * wave.hi + 1] = targetY),
        (wave.h[3 * wave.hi + 2] = targetZ),
        (wave.ph += wave.s * (1 + Math.min(2, Math.hypot(feel.fvx || 0, feel.fvz || 0) * 0.5))));
      let waveMean = 0,
        sideMean = 0;
      if (wave) {
        const links = chain.list.length;
        for (let index = 0; index < links; index++) {
          const weight = 0.3 + (0.7 * (index + 1)) / links,
            phase = wave.ph - index * wave.k;
          ((waveMean += weight * Math.sin(phase)), (sideMean += weight * Math.sin(phase * 0.83 + 1.3)));
        }
        ((waveMean *= 0.75 / links), (sideMean *= 0.75 / links));
      }
      for (let index = 0; index < chain.list.length; index++) {
        const link = chain.list[index];
        if (wave && index) {
          const slot = 3 * ((wave.hi - Math.min(63, Math.round(index * wave.lag)) + 64) & 63);
          ((targetX = wave.h[slot]), (targetY = wave.h[slot + 1]), (targetZ = wave.h[slot + 2]));
        }
        frozen ||
          ((link.vx += (targetX - link.ax) * chain.k - link.vx * chain.c),
          (link.vy += (targetY - link.ay) * chain.k - link.vy * chain.c),
          (link.vz += (targetZ - link.az) * chain.k - link.vz * chain.c),
          (link.ax = clamp(link.ax + link.vx, -chain.max, chain.max)),
          (link.ay = clamp(link.ay + link.vy, -chain.max, chain.max)),
          (link.az = clamp(link.az + link.vz, -chain.max, chain.max)));
        const links = chain.list.length;
        let bend = chain.hang
            ? (wave ? 0 : 0.045 * chain.hang * Math.sin(this.clock * 0.08 - index * 0.55)) -
              0.085 * chain.hang * ((links - index) / links) ** 1.5
            : 0,
          extraX = 0,
          extraY = 0,
          extraZ = 0;
        if (chain.bob && index === 0) {
          const bob = chain.bob,
            phase = this.clock * bob.s + bob.ph,
            swing1 = bob.a * Math.sin(phase),
            swing2 = bob.a * 0.7 * Math.sin(phase * 0.77 + 1.9);
          ((extraX += bob.n.x * swing1 + bob.n2.x * swing2),
            (extraY += bob.n.y * swing1 + bob.n2.y * swing2),
            (extraZ += bob.n.z * swing1 + bob.n2.z * swing2));
        }
        if (wave) {
          const weight = 0.3 + (0.7 * (index + 1)) / links,
            phase = wave.ph - index * wave.k,
            side = wave.a * 0.75 * (weight * Math.sin(phase * 0.83 + 1.3) - sideMean),
            roll = ((wave.tw * weight * Math.sin(phase + 0.6)) / links) * 2;
          ((bend += wave.a * (weight * Math.sin(phase) - waveMean)),
            (extraX = chain.n2.x * side + chain.d.x * roll),
            (extraY = chain.n2.y * side + chain.d.y * roll),
            (extraZ = chain.n2.z * side + chain.d.z * roll));
        }
        (this.clean(link),
          this.turn(
            link,
            link.ax + (bend && chain.n.x * bend) + extraX,
            link.ay + (bend && chain.n.y * bend) + extraY,
            link.az + (bend && chain.n.z * bend) + extraZ,
          ),
          (targetX = link.ax),
          (targetY = link.ay),
          (targetZ = link.az));
      }
    }
    const handGain = this.live.hands || 0;
    for (const hand of this.hands) {
      (this.clean(hand),
        hand.o.parent.getWorldQuaternion(parentQuat),
        hand.init || (hand.prev.copy(parentQuat), (hand.init = 1)),
        deltaQuat.copy(hand.prev).invert().premultiply(parentQuat),
        deltaQuat.w < 0 &&
          ((deltaQuat.x = -deltaQuat.x), (deltaQuat.y = -deltaQuat.y), (deltaQuat.z = -deltaQuat.z), (deltaQuat.w = -deltaQuat.w)));
      const sinHalf = Math.sqrt(Math.max(0, 1 - deltaQuat.w * deltaQuat.w)),
        angle = Math.min(0.5, 2 * Math.acos(Math.min(1, deltaQuat.w)));
      if (
        (sinHalf > 1e-6
          ? tmpAxis.set(deltaQuat.x / sinHalf, deltaQuat.y / sinHalf, deltaQuat.z / sinHalf).multiplyScalar(-angle * 1.6 * handGain)
          : tmpAxis.set(0, 0, 0),
        hand.prev.copy(parentQuat),
        !frozen)
      ) {
        ((hand.v.x += (tmpAxis.x - hand.a.x) * 0.14 - hand.v.x * 0.2),
          (hand.v.y += (tmpAxis.y - hand.a.y) * 0.14 - hand.v.y * 0.2),
          (hand.v.z += (tmpAxis.z - hand.a.z) * 0.14 - hand.v.z * 0.2),
          hand.a.add(hand.v));
        const length = hand.a.length();
        length > 0.65 && hand.a.multiplyScalar(0.65 / length);
      }
      tmpAxis.copy(hand.a).applyQuaternion(parentQuat.invert());
      const sway = 0.1 * handGain * Math.sin(this.clock * 0.045 + hand.ph);
      ((tmpAxis.x += hand.n.x * sway), (tmpAxis.y += hand.n.y * sway), (tmpAxis.z += hand.n.z * sway));
      const turnAngle = tmpAxis.length();
      turnAngle > 1e-5 &&
        (tmpQuat.setFromAxisAngle(tmpAxis.multiplyScalar(1 / turnAngle), turnAngle), hand.o.quaternion.premultiply(tmpQuat));
      const quat = hand.o.quaternion;
      ((hand.ox = quat.x), (hand.oy = quat.y), (hand.oz = quat.z), (hand.ow = quat.w));
    }
  }
  /** Turns a bone by x, y, z (radians) about its parent's axes. */
  turn(mark, x, y, z) {
    tmpVecA.set(
      mark.x.x * x + mark.y.x * y + mark.z.x * z,
      mark.x.y * x + mark.y.y * y + mark.z.y * z,
      mark.x.z * x + mark.y.z * y + mark.z.z * z,
    );
    const angle = tmpVecA.length();
    if (angle < 1e-5) return;
    const quat = mark.o.quaternion;
    (tmpQuat.setFromAxisAngle(tmpVecA.multiplyScalar(1 / angle), angle * mark.sg),
      quat.premultiply(tmpQuat),
      (mark.ox = quat.x),
      (mark.oy = quat.y),
      (mark.oz = quat.z),
      (mark.ow = quat.w));
  }
  /** Undoes the last turn() when no clip has moved the bone since, so turns do not add up; else keeps the new pose. */
  clean(mark) {
    const quat = mark.o.quaternion;
    quat.x === mark.ox && quat.y === mark.oy && quat.z === mark.oz && quat.w === mark.ow
      ? quat.set(mark.cx, mark.cy, mark.cz, mark.cw)
      : ((mark.cx = quat.x), (mark.cy = quat.y), (mark.cz = quat.z), (mark.cw = quat.w));
  }
}
export { Feel, MOTION, Rig, kindOf };
