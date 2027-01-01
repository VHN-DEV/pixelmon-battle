// The 3D move layer: Moves3D watches the 2D battle each frame and plays the 3D effect (a "def" from moves/table.js) of every
// move a fighter is using. view3d/index.js makes one Moves3D per battle view (a stub with update() and count() when its
// moves3d option is false) and calls update().
// How a def is driven: start(use, kit) when the fighter starts a move whose name has a def; hit(use, kit, hit) and
// miss(use, kit, hit) for each new entry of battle.rkHits; frame(use, kit) every frame while the use is kept; end(use, kit)
// when the fighter's action ends or changes. A use is kept for def.linger frames (DEFAULT_LINGER) after its end, so its effects
// can fade out. The view also asks which 2D visuals, particles, lights and ground marks to leave out because the 3D effect
// replaces them (skipVisual, skipParticle, skipLight, skipGround: the def's hide, keep, hideParticles, hideLights and
// hideGround). Errors thrown by a def are reported once per move name (warn) and never stop the battle.
// Which table: env.blocks (view3d/index.js sets it when its moves3d option is 'blocks') picks MOVES3D, else MOVES3D_V2.
// MOVES3D and kit.js's V are exported as well, but no file imports them from here.

import { Kit, V } from '/view3d/moves/kit.js';
import { MoveSpace } from '/view3d/moves/space.js';
import { MOVES3D, MOVES3D_V2 } from '/view3d/moves/table.js';
// Frames a use stays after its end when its def sets no linger.
const DEFAULT_LINGER = 150;
/** Whether Hoopa's rings send this move of the fighter's back (hyperspace-hole.js): it is drawn as in 2D, which they cut in two. */
function isSentBack(fighter, name) {
  const back = fighter?.pbSentBack;
  return !!back && back.name === name && (!fighter.action || fighter.action === back.action);
}
/**
 * The 3D move layer of one battle view.
 * this.b is the 2D battle; this.env the view's hooks (fx, vfx, lift3, anchor, recorder, blocks); this.K the Kit every def draws
 * with; this.space the space each use plays in (MoveSpace); this.uses the uses alive or lingering; this.byF each fighter's current use; this.lastUse each fighter's last ended use
 * ({ name, ended }); this.hitSeen the id of the last battle.rkHits entry handled; this.serial the next use id.
 */
class Moves3D {
  /**
   * @param battle the 2D battle (fighters, frame, rkHits, rkHitN, beams, visuals, fx)
   * @param env the view's hooks: fx and vfx (the 3D drawers), lift3 (board point to 3D), anchor (a point on a fighter's model),
   *   recorder (records a 2D draw call to find its box) and blocks (use MOVES3D, not MOVES3D_V2). view3d/index.js also passes
   *   fighters, which this class does not read.
   */
  constructor(battle, env) {
    ((this.b = battle),
      (this.env = env),
      (this.uses = []),
      (this.byF = new Map()),
      (this.hitSeen = battle.rkHitN || 0),
      (this.serial = 1),
      (this.space = new MoveSpace(battle, {
        fx: env.fx,
        vfx: env.vfx,
        lift3: env.lift3,
        frame: () => battle.frame,
        anchor: env.anchor,
      })),
      (this.K = new Kit(this.space.env)),
      (this.lastUse = new Map()));
    // Whether a 2D visual (or particle) belongs to the move its owner is using now, or to the move the owner ended less than 45
    // frames ago.
    const fromCurrentMove = (visual) => {
      if (isSentBack(visual.own, visual.mv)) return false;
      const use = this.byF.get(visual.own);
      if (use && use.name === visual.mv) return true;
      const lastUse = this.lastUse.get(visual.own);
      return !!(lastUse && lastUse.name === visual.mv && this.b.frame - lastUse.ended < 45 && this.b.frame >= lastUse.ended);
    };
    // The view's filters. skipVisual: leave out a move's 2D visual (not on the ground layer) while that move or its 45-frame
    // tail plays in 3D, unless the def sets hide: false or its keep(visual, use) says to keep it. skipParticle, skipLight and
    // skipGround ask the def's hideParticles(particle, use), hideLights(light, use) and hideGround(visual); use is the owner's
    // current use, or undefined when the owner is not using a move.
    ((this.skipVisual = (visual) =>
      !!(
        visual.mv &&
        visual.layer !== 'ground' &&
        fromCurrentMove(visual) &&
        this.defOf(visual.mv, visual.own)?.hide !== false &&
        !this.defOf(visual.mv, visual.own)?.keep?.(visual, this.byF.get(visual.own))
      )),
      (this.skipParticle = (particle) =>
        !!(particle.mv && this.defOf(particle.mv, particle.own)?.hideParticles?.(particle, this.byF.get(particle.own)))),
      (this.skipLight = (light) => !!(light.mv && this.defOf(light.mv, light.own)?.hideLights?.(light, this.byF.get(light.own)))),
      (this.skipGround = (visual) => !!(visual.mv && this.defOf(visual.mv, visual.own)?.hideGround?.(visual))));
  }
  /**
   * The def of a move name in the table env.blocks picks, or null: none for a look of its `user`'s own that the 2.5D view shows as
   * the 2D view does (drawnFlat), nor for one that is sent back.
   */
  defOf(name, user) {
    if (isSentBack(user, name)) return null;
    const move = user?.lastMove;
    if (this.K.cards && move?.drawnFlat && move.name === name) return null;
    return (this.env.blocks ? MOVES3D : MOVES3D_V2)[name] || null;
  }
  /** Logs an error thrown by a def with console.warn, once per move name. */
  warn(name, error) {
    ((this.warned ||= new Set()), this.warned.has(name) || (this.warned.add(name), console.warn('[3d move]', name, error)));
  }
  /** Runs one of a use's hooks in the space its move is played in (its user's size: MoveSpace); what it throws is logged. */
  hook(use, name, ...args) {
    try {
      this.space.run(use.space, () => use.def[name]?.(use, this.K, ...args), use.move.pbTint);
    } catch (error) {
      this.warn(use.name, error);
    }
  }
  /**
   * One frame: ends and starts uses as the fighters' actions change, drops uses past their linger, hands new battle.rkHits
   * entries to the defs, runs every kept use's frame hook and then the Kit's timed effects (kit.run).
   */
  update() {
    const battle = this.b,
      frame = battle.frame;
    for (const fighter of battle.fighters) {
      if (!fighter) continue;
      // A fighter is using a move while it has an action that is a move, a last move, and is not fainted. A hidden fighter
      // (dug in, flown up…) counts only if its current def sets away and the action is the same one.
      const current = this.byF.get(fighter),
        usingMove = !!(
          fighter.action &&
          fighter.actionIsMove !== false &&
          fighter.lastMove &&
          (!fighter.hidden || (current?.def.away && current.action === fighter.action)) &&
          !fighter.fainted &&
          !isSentBack(fighter, fighter.lastMove.name)
        );
      // The move stopped, or a new action took its place: end the current use.
      if (current && (!usingMove || current.action !== fighter.action)) {
        ((current.ended = frame),
          (current.endAge = frame - current.start),
          this.byF.delete(fighter),
          this.lastUse.set(fighter, {
            name: current.name,
            ended: frame,
          }),
          this.hook(current, 'end'));
      }
      // A move with a def started: make its use. The target is the fighter's opp, else the first fighter of another side, else
      // the fighter itself. seed is (id + 1) × 7919, as serial has already moved on.
      if (usingMove && !this.byF.has(fighter)) {
        const def = this.defOf(fighter.lastMove.name, fighter);
        if (!def) continue;
        // The use every hook gets: f the user, t the target, data the def's own state; age, live, away, beam, hits, missed,
        // ended and endAge are filled in as the move goes on.
        const use = {
          id: this.serial++,
          f: fighter,
          t: fighter.opp || battle.fighters.find((other) => other && other.side !== fighter.side) || fighter,
          name: fighter.lastMove.name,
          move: fighter.lastMove,
          def: def,
          action: fighter.action,
          space: fighter.action.pbSpace || 1,
          start: frame,
          ended: null,
          hits: [],
          data: {},
          seed: this.serial * 7919,
          blobs: [],
          parts: [],
          beam: null,
          isCharging: !!fighter.lastMove.beam,
        };
        (this.byF.set(fighter, use), this.uses.push(use), this.hook(use, 'start'));
      }
    }
    // Keep uses that are live, or ended less than their linger ago (and not in the future, should the frame go back); not one that is
    // sent back.
    this.uses = this.uses.filter(
      (use) =>
        use.ended == null ||
        (frame - use.ended < (use.def.linger ?? DEFAULT_LINGER) && frame >= use.ended && use.action !== use.f.pbSentBack?.action),
    );
    // New hits and misses (ids above hitSeen). Each goes to the hitting fighter's last kept use of the same move name, else to its
    // last kept use of any move. A hit dated more than one frame ahead is skipped, and as hitSeen has already passed it, for good.
    const hits = battle.rkHits || [];
    for (const hit of hits) {
      if (hit.id <= this.hitSeen) continue;
      this.hitSeen = hit.id;
      let use = null,
        sameName = false;
      for (const candidate of this.uses)
        candidate.f === hit.user && (candidate.name === hit.name ? ((use = candidate), (sameName = true)) : sameName || (use = candidate));
      if (!use || hit.at > frame + 1) continue;
      if (hit.miss) {
        use.missed = true;
        this.hook(use, 'miss', hit);
        continue;
      }
      // hit.n counts the use's hits from 0.
      const numberedHit = {
        ...hit,
        n: use.hits.length,
      };
      use.hits.push(numberedHit);
      this.hook(use, 'hit', numberedHit);
    }
    // Every kept use: refresh age, live, away and beam (the user's longest live 2D beam), fill blobs and parts for defs that
    // track their 2D visuals, then run the frame hook.
    for (const use of this.uses) {
      ((use.age = frame - use.start), (use.live = use.ended == null), (use.away = !!use.f.hidden), (use.beam = null));
      for (const beam of battle.beams) beam.owner === use.f && beam.alive && (!use.beam || beam.len > use.beam.len) && (use.beam = beam);
      // (a few moves marked as beams draw a stream instead: those have fired once they hit or miss)
      use.isCharging &&= !use.beam && !use.hits.length && !use.missed;
      use.def.track && this.marks(use);
      this.hook(use, 'frame');
    }
    this.K.run();
  }
  /**
   * Fills use.blobs with the screen boxes of the move's own 2D visuals that the 3D effect hides (skipVisual), found by recording
   * each visual's draw call (env.recorder), and use.parts with the move's own 2D particles; ground-layer ones are left out, and what is
   * drawn beside the move's projectile and is none (pbAside). A visual that tells where its ball is (pbBall) is as big as that, without its glow.
   * A blob is { v: the visual, x0, y0, x1, y1, cx, cy (centre), w, h }; both are in the use's space (MoveSpace).
   */
  marks(use) {
    const battle = this.b;
    ((use.blobs.length = 0), (use.parts.length = 0));
    for (const visual of battle.visuals) {
      if (
        visual.own !== use.f ||
        visual.mv !== use.name ||
        visual.layer === 'ground' ||
        !visual.draw ||
        visual.dead ||
        visual.pbAside ||
        !this.skipVisual(visual)
      )
        continue;
      const ball = visual.pbBall?.(),
        box = ball
          ? [ball.x - ball.r, ball.y - ball.r, ball.x + ball.r, ball.y + ball.r]
          : this.env.recorder.record((context) => visual.draw(context, battle.frame, visual.age)).box?.map((edge) => edge / use.space);
      if (!box) continue;
      const [x0, y0, x1, y1] = box;
      use.blobs.push({
        v: visual,
        x0: x0,
        y0: y0,
        x1: x1,
        y1: y1,
        cx: (x0 + x1) / 2,
        cy: (y0 + y1) / 2,
        w: x1 - x0,
        h: y1 - y0,
      });
    }
    for (const particle of battle.fx.list)
      particle.own === use.f &&
        particle.mv === use.name &&
        particle.layer !== 'ground' &&
        use.parts.push(this.space.particle(particle, use.space));
  }
  /** How many uses are alive or lingering. */
  count() {
    return this.uses.length;
  }
}
export { MOVES3D, Moves3D, V };
